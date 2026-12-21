#!/usr/bin/env python3
"""Local HTTP static + Antigravity ConversationService bridge for Pixel Reels."""
from __future__ import annotations

import ipaddress
import json
import mimetypes
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT_DIR = Path(__file__).parent.resolve()
PROJECTS_DIR = (ROOT_DIR / "projects").resolve()
PROJECTS_DIR.mkdir(exist_ok=True)
STYLES_DIR = (ROOT_DIR / "docs" / "styles").resolve()
STYLES_DIR.mkdir(parents=True, exist_ok=True)
STYLE_REGISTRY_FILE = (STYLES_DIR / "registry.json").resolve()
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
PORT = int(os.environ.get("PIXEL_REELS_PORT", "4173"))
EXPORT_ROOT = (Path(tempfile.gettempdir()) / "pixeldance_exports").resolve()
EXPORT_ROOT.mkdir(exist_ok=True)
SESSION_ID_RE = re.compile(r"^[a-f0-9]{16,32}$")


def find_ffmpeg() -> str | None:
    """Return path to ffmpeg binary if installed (system PATH, Homebrew, or imageio-ffmpeg)."""
    for candidate in (shutil.which("ffmpeg"), "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"):
        if candidate and os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    try:
        import imageio_ffmpeg  # type: ignore

        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.isfile(exe) and os.access(exe, os.X_OK):
            return exe
    except Exception:
        pass
    return None

LS_ADDRESS = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
CSRF_TOKEN = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
PROJECT_ID = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()

ALLOWED_MODELS = {"pro", "flash", "flash_lite"}
ALLOWED_STYLES = {
    "pixel-explainer": "docs/styles/pixel_explainer_style.md",
    "hd-variable-pixel": "docs/styles/studio_variable_pixel_style.md",
    "3d-cartoon": "docs/styles/3d_cartoon_style.md",
    "2d-explainer": "docs/styles/2d_explainer_style.md",
    "2d-animation-infographic": "docs/styles/2d_animation_infographic_style.md",
    "zelva-previs": "docs/styles/zelva_previs_style.md",
}
DEFAULT_STYLE = "3d-cartoon"


def load_style_registry() -> dict:
    """Load custom style metadata (labels, blueprints, fonts) from docs/styles/registry.json."""
    if not STYLE_REGISTRY_FILE.is_file():
        return {}
    try:
        data = json.loads(STYLE_REGISTRY_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def resolve_style_blueprint(style_id: str) -> tuple[str, Path]:
    """Return (relative_blueprint_path, resolved_Path) for a built-in or custom style."""
    reg = load_style_registry()
    if style_id in reg and isinstance(reg[style_id], dict) and reg[style_id].get("blueprint"):
        rel = str(reg[style_id]["blueprint"])
    elif style_id in ALLOWED_STYLES:
        rel = ALLOWED_STYLES[style_id]
    else:
        rel = ALLOWED_STYLES[DEFAULT_STYLE]
    fp = (ROOT_DIR / rel).resolve()
    if STYLES_DIR not in fp.parents and fp.parent != STYLES_DIR:
        raise ValueError("Blueprint path outside docs/styles/")
    return rel, fp
CURRENT_SESSION_MODEL = "Gemini 4 Hydrogen (High)"

MODEL_CATALOG = [
    {
        "id": "hydrogen",
        "name": "Gemini 4 Hydrogen (High)",
        "dispatch": "flash",
        "tier": "All Plans",
        "role": "Current session model · Fast, quota-efficient",
        "current": True,
    },
    {
        "id": "neon",
        "name": "Gemini 4 Neon",
        "dispatch": "pro",
        "tier": "Pro / Ultra / Team",
        "role": "Frontier reasoning & multi-step 3D builds",
        "current": False,
    },
    {
        "id": "carbon",
        "name": "Gemini 4 Carbon",
        "dispatch": "pro",
        "tier": "Pro / Ultra / Team",
        "role": "Deep architecture & complex refactors",
        "current": False,
    },
    {
        "id": "flash_lite",
        "name": "Gemini Flash Lite",
        "dispatch": "flash_lite",
        "tier": "All Plans",
        "role": "Ultra-lightweight quick edits",
        "current": False,
    },
]


def open_antigravity_ide() -> None:
    """Bring Antigravity IDE to the foreground on macOS (fallback to Antigravity)."""
    res = subprocess.run(["open", "-a", "Antigravity IDE"], capture_output=True)
    if res.returncode != 0:
        subprocess.Popen(["open", "-a", "Antigravity"])


def call_antigravity(method: str, payload: dict) -> dict:
    """Invoke Connect HTTP+JSON ConversationService method on the local Antigravity server."""
    if not LS_ADDRESS or not CSRF_TOKEN:
        raise RuntimeError(
            "Antigravity bridge environment variables are not available in this server process."
        )
    url = f"http://{LS_ADDRESS}/product.v1.ConversationService/{method}"
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Connect-Protocol-Version": "1",
            "x-antigravity-csrf-token": CSRF_TOKEN,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Antigravity HTTP {exc.code}: {detail[:240]}") from exc
    except Exception as exc:
        raise RuntimeError(f"Antigravity connection error: {exc}") from exc


def serialize_conversation(conv: dict) -> dict:
    """Return safe, non-sensitive conversation summary fields for the browser UI."""
    ann = conv.get("annotations") or {}
    st = conv.get("state") or {}
    return {
        "id": conv.get("id", ""),
        "title": ann.get("title") or st.get("summary") or "Untitled Task",
        "summary": st.get("summary") or "",
        "runState": st.get("runState") or "RUN_STATE_IDLE",
        "updateTime": st.get("updateTime") or "",
    }


def build_agent_prompt(topic: str, mode: str, style: str = DEFAULT_STYLE, font_family: str = "") -> str:
    """Build a structured workspace prompt anchored to the selected style blueprint .md file."""
    reg = load_style_registry()
    style_id = style if (style in ALLOWED_STYLES or style in reg) else DEFAULT_STYLE
    blueprint, _ = resolve_style_blueprint(style_id)
    font_note = f" Use `{font_family}` for HUD/caption typography." if font_family else ""

    if mode == "refine":
        return (
            f"In the workspace {ROOT_DIR}, apply this edit request to the live scene "
            f"following `{blueprint}` and preserving the 120 BPM timeline, Instagram Reels "
            f"996x1400 safe zones, individual text toggles, 720p/1080p/2K video renderer, "
            f"and Antigravity chat bridge.{font_note}\n\n"
            f"USER REQUEST:\n{topic}"
        )

    if style_id == "3d-cartoon":
        return (
            f"In the workspace {ROOT_DIR}, build a NEW vertical (9:16, 1080x1920) Three.js 3D Cartoon "
            f"reel from scratch code (never as an overlay) to explain the following topic:\n\n"
            f"TOPIC: {topic}\n\n"
            f"Follow `{blueprint}` as a 1:1 zero-compromise master spec:\n"
            f"- Renderer: Dedicated antialias: true, AgXToneMapping (exposure 1.08), PCFSoftShadowMap, "
            f"devicePixelRatio = 1, 1080x1920 preserveDrawingBuffer: true.\n"
            f"- Post-processing: HalfFloatType EffectComposer (RenderPass -> GTAOPass -> UnrealBloomPass "
            f"-> VignetteGrainShader -> OutputPass).\n"
            f"- Materials & Assets: Rounded/beveled geometry only (RoundedBoxGeometry, LatheGeometry, "
            f"TubeGeometry), MeshPhysicalMaterial with Fresnel rim + fake SSS + grounding, 512x512 procedural "
            f"canvas textures, and RoomEnvironment PMREM.\n"
            f"- Motion: Deterministic Mulberry32 PRNG, spring physics, squash-and-stretch, blinks, and "
            f"smooth 60fps camera choreography from renderFrame(frameIndex, 60).\n"
            f"- Register in `src/main.js` and save a matching `.pdpv` file in `projects/` with "
            f"`settings.pixelStyle: \"3d-cartoon\"`.\n"
            f"- Verify syntax with `node --check` after editing."
        )

    if style_id == "hd-variable-pixel":
        return (
            f"In the workspace {ROOT_DIR}, build a NEW vertical (9:16, 1080x1920) Three.js scene "
            f"module from scratch code (do NOT fake it with a post-process overlay) to explain "
            f"the following topic:\n\n"
            f"TOPIC: {topic}\n\n"
            f"Follow `{blueprint}` as a 1:1 technical and aesthetic spec:\n"
            f"- Per-Object Variable Pixel Density: Use `createVariablePixelMaterial` from "
            f"`src/shaders/studioPixelMaterials.js` with `textureOpacity: 0.5` (`256` hero / "
            f"`128` midground / `64` background).\n"
            f"- Pipeline: Set `useVariablePixelPipeline: true` on the scene return object so it "
            f"renders with `RenderPass`, `ACESFilmicToneMapping` (exposure `1.08`), `antialias: false`, "
            f"`devicePixelRatio = 1`, and locked `1080x1920` output.\n"
            f"- Volumetric Effects & Motion: Use `createVolumetricPlumeMaterial` / FBM smoke & fire "
            f"and deterministic ballistic shards where applicable. Never add rising orange square waves "
            f"or flat single-sphere explosions. Drive camera and animation smoothly at 60fps with "
            f"`CatmullRomCurve3` and `THREE.MathUtils.smoothstep` from deterministic `clampedT`.\n"
            f"- Register the new scene module in `src/main.js` and save a matching `.pdpv` file in "
            f"`projects/` with `settings.pixelStyle: \"hd-variable-pixel\"`.\n"
            f"- Verify syntax with `node --check src/main.js` and the new scene module after editing."
        )

    return (
        f"In the workspace {ROOT_DIR}, build a NEW 10-second vertical (9:16, 1080x1920) Three.js "
        f"Pixel 3D Explainer scene module from scratch code (do NOT apply a runtime overlay) to "
        f"explain the following new topic:\n\n"
        f"TOPIC: {topic}\n\n"
        f"Follow `{blueprint}` as a 1:1 technical and aesthetic spec:\n"
        f"- Renderer: WebGLRenderer (antialias: false) + RenderPixelatedPass(4) (270x480 internal grid, "
        f"1px outlines) + 3-band NearestFilter MeshToonMaterial + Bayer dither/halftone/dot/star textures.\n"
        f"- Framing & Environment: Detailed multi-part 3D cutaway scene centered inside the Instagram Reels "
        f"996x1400 safe zone (do not zoom too close), rich surrounding environment, zero mesh clipping.\n"
        f"- 120 BPM Sync: Deterministic 0.0s-10.0s (Beats 1-20, 0.5s beats) timeline with beat-synced cuts, "
        f"part highlights, 3D-projected leader-line callouts, 2-line voiceover captions above the 320px bottom "
        f"dead zone, large top topic title, compact mode ladder, and 120 BPM musical chiptune + SFX synth.\n"
        f"- Register the new scene module in `src/main.js` and save a matching `.pdpv` file in "
        f"`projects/` with `settings.pixelStyle: \"pixel-explainer\"`.\n"
        f"- Keep all existing controls intact: play/pause/scrub, Clean Mode (H), individual text layer toggles, "
        f"Safe Zone guide, 720p/1080p/2K video renderer, and the Antigravity Topic Chat bridge.\n"
        f"- Verify syntax with `node --check src/main.js` after editing."
    )


class DualStackServer(ThreadingHTTPServer):
    address_family = socket.AF_INET6

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


ALLOWED_HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}", f"[::1]:{PORT}"}
ALLOWED_ORIGINS = {f"http://localhost:{PORT}", f"http://127.0.0.1:{PORT}", f"http://[::1]:{PORT}"}


class PixelReelsHandler(BaseHTTPRequestHandler):
    def _send_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "no-referrer")

    def _ensure_local_origin(self, require_post_guard: bool = False) -> bool:
        raw_ip = self.client_address[0].split("%")[0]
        is_loop = False
        try:
            addr = ipaddress.ip_address(raw_ip)
            if addr.ipv4_mapped:
                addr = addr.ipv4_mapped
            is_loop = addr.is_loopback
        except ValueError:
            is_loop = False

        if not is_loop:
            self.send_error(403, "Loopback access only")
            return False

        host = (self.headers.get("Host") or "").strip()
        if host and host not in ALLOWED_HOSTS:
            self.send_error(403, "Invalid Host header")
            return False

        if require_post_guard:
            origin = (self.headers.get("Origin") or "").strip()
            if origin and origin not in ALLOWED_ORIGINS:
                self.send_error(403, "Cross-origin POST rejected")
                return False
            if self.headers.get("X-PixelDance-Client") != "1":
                self.send_error(403, "Missing anti-CSRF header")
                return False

        return True

    def log_message(self, format: str, *args) -> None:
        # Keep logs concise without leaking request bodies
        sys.stderr.write(f"[server] {self.address_string()} - {format % args}\n")

    def _send_json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self._send_security_headers()
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _read_json_body(self, max_bytes: int = 262144) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > max_bytes:
            raise ValueError("Invalid request body size.")
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self) -> None:
        if not self._ensure_local_origin(require_post_guard=False):
            return
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == "/api/projects/list":
            items = []
            seen_ids = set()
            for pattern, ext in [("*.pdpv", ".pdpv"), ("*.pixeldance.json", ".pixeldance.json")]:
                for fp in sorted(PROJECTS_DIR.glob(pattern)):
                    slug = fp.name.removesuffix(ext)
                    if slug in seen_ids:
                        continue
                    try:
                        data = json.loads(fp.read_text(encoding="utf-8"))
                        seen_ids.add(slug)
                        items.append(
                            {
                                "id": slug,
                                "name": str(data.get("name") or slug),
                                "topicBanner": str(data.get("topicBanner") or ""),
                                "updatedAt": str(data.get("updatedAt") or ""),
                                "file": f"projects/{fp.name}",
                            }
                        )
                    except Exception:
                        continue
            items.sort(key=lambda x: x["updatedAt"], reverse=True)
            self._send_json(200, {"ok": True, "projects": items})
            return

        if parsed.path == "/api/projects/load":
            qs = urllib.parse.parse_qs(parsed.query)
            slug = (qs.get("id") or [""])[0].strip().lower()
            if not SLUG_RE.match(slug):
                self._send_json(400, {"ok": False, "error": "Invalid project id."})
                return
            fp = (PROJECTS_DIR / f"{slug}.pdpv").resolve()
            if not fp.is_file():
                fp = (PROJECTS_DIR / f"{slug}.pixeldance.json").resolve()
            if fp.parent != PROJECTS_DIR or not fp.is_file():
                self._send_json(404, {"ok": False, "error": "Project file not found."})
                return
            try:
                data = json.loads(fp.read_text(encoding="utf-8"))
                self._send_json(200, {"ok": True, "project": data, "file": f"projects/{fp.name}"})
            except Exception as exc:
                self._send_json(500, {"ok": False, "error": str(exc)})
            return

        if parsed.path == "/api/styles/list":
            reg = load_style_registry()
            out = {}
            all_ids = list(ALLOWED_STYLES.keys()) + [k for k in reg.keys() if k not in ALLOWED_STYLES]
            for sid in all_ids:
                try:
                    rel, fp = resolve_style_blueprint(sid)
                    meta = reg.get(sid) if isinstance(reg.get(sid), dict) else {}
                    out[sid] = {
                        "id": sid,
                        "label": meta.get("label") or sid,
                        "blueprint": rel,
                        "font": meta.get("font") or "",
                        "code": fp.read_text(encoding="utf-8") if fp.is_file() else "",
                    }
                except Exception:
                    continue
            self._send_json(200, {"ok": True, "styles": out})
            return

        if parsed.path == "/api/export/capabilities":
            ffmpeg_bin = find_ffmpeg()
            self._send_json(200, {"ok": True, "ffmpegAvailable": bool(ffmpeg_bin)})
            return

        if parsed.path == "/api/antigravity/health":
            connected = bool(LS_ADDRESS and CSRF_TOKEN)
            recent = []
            running_count = 0
            error = None
            if connected:
                try:
                    res = call_antigravity(
                        "ListConversations",
                        {"pageSize": 20, **({"projectId": PROJECT_ID} if PROJECT_ID else {})},
                    )
                    all_convs = [serialize_conversation(c) for c in res.get("conversations", [])]
                    running_count = sum(1 for c in all_convs if c["runState"] == "RUN_STATE_RUNNING")
                    recent = all_convs[:6]
                except Exception as exc:
                    connected = False
                    error = str(exc)
            self._send_json(
                200,
                {
                    "ok": True,
                    "connected": connected,
                    "projectLinked": bool(PROJECT_ID),
                    "currentModel": CURRENT_SESSION_MODEL,
                    "models": MODEL_CATALOG,
                    "quota": {
                        "liveApiAvailable": False,
                        "runningTasks": running_count,
                        "projectConversations": len(recent),
                        "note": "Check exact % in Antigravity IDE -> Settings > Models & Usage",
                    },
                    "recent": recent,
                    **({"error": error} if error else {}),
                },
            )
            return

        if parsed.path == "/api/antigravity/status":
            qs = urllib.parse.parse_qs(parsed.query)
            conv_id = (qs.get("id") or [""])[0].strip()
            if not conv_id:
                self._send_json(400, {"ok": False, "error": "Missing conversation id."})
                return
            try:
                conv = call_antigravity("GetConversation", {"conversationId": conv_id})
                self._send_json(200, {"ok": True, "conversation": serialize_conversation(conv)})
            except Exception as exc:
                self._send_json(502, {"ok": False, "error": str(exc)})
            return

        # Serve static files strictly under ROOT_DIR (block dotfiles & private dirs)
        rel = urllib.parse.unquote(parsed.path.lstrip("/"))
        if not rel or rel == "/":
            rel = "index.html"
        parts = Path(rel).parts
        if any(p.startswith(".") or p.startswith(":") for p in parts):
            self.send_error(403, "Forbidden")
            return
        target = (ROOT_DIR / rel).resolve()
        if ROOT_DIR not in target.parents and target != ROOT_DIR:
            self.send_error(403, "Forbidden")
            return
        if not target.is_file():
            self.send_error(404, "Not Found")
            return

        mime, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Cache-Control", "no-store")
        self._send_security_headers()
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self) -> None:
        if not self._ensure_local_origin(require_post_guard=True):
            return
        parsed = urllib.parse.urlparse(self.path)

        if parsed.path == "/api/antigravity/start":
            try:
                body = self._read_json_body()
            except Exception as exc:
                self._send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})
                return

            topic = str(body.get("topic") or "").strip()
            if not topic or len(topic) > 8000:
                self._send_json(400, {"ok": False, "error": "Please enter a topic or edit prompt (1-8000 chars)."})
                return

            mode = "refine" if body.get("mode") == "refine" else "new_topic"
            model = body.get("model") if body.get("model") in ALLOWED_MODELS else "pro"
            reg = load_style_registry()
            raw_style = str(body.get("style") or DEFAULT_STYLE)
            style = raw_style if (raw_style in ALLOWED_STYLES or raw_style in reg) else DEFAULT_STYLE
            font_family = str(body.get("font") or "").strip()[:120]
            short_title = topic.splitlines()[0][:56]
            title = (f"Edit: {short_title}" if mode == "refine" else f"Reel: {short_title}").strip()

            payload = {
                "title": title,
                "model": model,
                "tags": ["video-studio-ui", style],
                "prompt": [{"text": build_agent_prompt(topic, mode, style, font_family)}],
            }
            if PROJECT_ID:
                payload["projectId"] = PROJECT_ID

            try:
                res = call_antigravity("CreateConversation", payload)
                conv = serialize_conversation(res.get("conversation") or {})
                if body.get("redirectApp"):
                    open_antigravity_ide()
                self._send_json(200, {"ok": True, "conversation": conv})
            except Exception as exc:
                self._send_json(502, {"ok": False, "error": str(exc)})
            return

        if parsed.path == "/api/projects/save":
            try:
                body = self._read_json_body()
            except Exception as exc:
                self._send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})
                return
            proj = body.get("project")
            if not isinstance(proj, dict):
                self._send_json(400, {"ok": False, "error": "Missing project object."})
                return
            slug = str(proj.get("id") or "").strip().lower()
            if not SLUG_RE.match(slug):
                self._send_json(400, {"ok": False, "error": "Invalid project slug (a-z, 0-9, -, _)."})
                return

            now_iso = datetime.now(timezone.utc).isoformat()
            proj["id"] = slug
            proj["updatedAt"] = now_iso
            fp = (PROJECTS_DIR / f"{slug}.pdpv").resolve()
            if fp.parent != PROJECTS_DIR:
                self._send_json(403, {"ok": False, "error": "Forbidden path."})
                return

            serialized = json.dumps(proj, indent=2) + "\n"
            fd, tmp_path = tempfile.mkstemp(prefix=".pd-", suffix=".tmp", dir=str(PROJECTS_DIR))
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    f.write(serialized)
                os.replace(tmp_path, fp)
            except Exception as exc:
                if os.path.exists(tmp_path):
                    os.unlink(tmp_path)
                self._send_json(500, {"ok": False, "error": str(exc)})
                return

            self._send_json(
                200,
                {"ok": True, "id": slug, "file": f"projects/{fp.name}", "updatedAt": now_iso},
            )
            return

        if parsed.path == "/api/export/start":
            if not find_ffmpeg():
                sys.stderr.write("[export] /api/export/start -> 501 ffmpeg not installed\n")
                self._send_json(501, {"ok": False, "error": "ffmpeg not installed on host."})
                return
            sid = uuid.uuid4().hex
            session_dir = (EXPORT_ROOT / sid).resolve()
            if session_dir.parent != EXPORT_ROOT:
                sys.stderr.write("[export] /api/export/start -> 403 invalid export path\n")
                self._send_json(403, {"ok": False, "error": "Invalid export path."})
                return
            session_dir.mkdir(parents=True, exist_ok=True)
            self._send_json(200, {"ok": True, "sessionId": sid})
            return

        if parsed.path == "/api/export/frame":
            qs = urllib.parse.parse_qs(parsed.query)
            sid = (qs.get("id") or [""])[0].strip()
            frame_str = (qs.get("frame") or [""])[0].strip()
            if not SESSION_ID_RE.match(sid) or not frame_str.isdigit():
                sys.stderr.write(f"[export] /api/export/frame -> 400 bad sid/frame ({sid!r}, {frame_str!r})\n")
                self._send_json(400, {"ok": False, "error": "Invalid sessionId or frame index."})
                return
            frame_idx = int(frame_str)
            if frame_idx < 0 or frame_idx > 20000:
                sys.stderr.write(f"[export] /api/export/frame -> 400 frame out of bounds ({frame_idx})\n")
                self._send_json(400, {"ok": False, "error": "Frame index out of bounds."})
                return
            session_dir = (EXPORT_ROOT / sid).resolve()
            if session_dir.parent != EXPORT_ROOT or not session_dir.is_dir():
                sys.stderr.write(f"[export] /api/export/frame -> 404 session not found ({sid})\n")
                self._send_json(404, {"ok": False, "error": "Export session not found."})
                return
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 25 * 1024 * 1024:
                sys.stderr.write(f"[export] /api/export/frame -> 400 invalid payload size ({length})\n")
                self._send_json(400, {"ok": False, "error": f"Invalid frame payload size ({length} bytes)."})
                return
            raw_png = self.rfile.read(length)
            frame_path = session_dir / f"frame_{frame_idx:05d}.png"
            frame_path.write_bytes(raw_png)
            self._send_json(200, {"ok": True, "frame": frame_idx})
            return

        if parsed.path == "/api/export/finish":
            ffmpeg_bin = find_ffmpeg()
            if not ffmpeg_bin:
                sys.stderr.write("[export] /api/export/finish -> 501 ffmpeg not installed\n")
                self._send_json(501, {"ok": False, "error": "ffmpeg not installed on host."})
                return
            qs = urllib.parse.parse_qs(parsed.query)
            sid = (qs.get("id") or [""])[0].strip()
            fps_str = (qs.get("fps") or ["30"])[0].strip()
            fps = int(fps_str) if fps_str.isdigit() and 1 <= int(fps_str) <= 60 else 30
            if not SESSION_ID_RE.match(sid):
                sys.stderr.write(f"[export] /api/export/finish -> 400 invalid sid ({sid!r})\n")
                self._send_json(400, {"ok": False, "error": "Invalid sessionId."})
                return
            session_dir = (EXPORT_ROOT / sid).resolve()
            if session_dir.parent != EXPORT_ROOT or not session_dir.is_dir():
                sys.stderr.write(f"[export] /api/export/finish -> 404 session not found ({sid})\n")
                self._send_json(404, {"ok": False, "error": "Export session not found."})
                return
            out_mp4 = session_dir / "output.mp4"
            cmd = [
                ffmpeg_bin,
                "-y",
                "-framerate", str(fps),
                "-i", str(session_dir / "frame_%05d.png"),
                "-c:v", "libx264",
                "-pix_fmt", "yuv420p",
                "-crf", "18",
                "-movflags", "+faststart",
                str(out_mp4),
            ]
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
            if res.returncode != 0 or not out_mp4.is_file():
                err_tail = (res.stderr or "").strip()[-240:] or "ffmpeg failed"
                sys.stderr.write(f"[export] /api/export/finish -> 500 {err_tail}\n")
                shutil.rmtree(session_dir, ignore_errors=True)
                self._send_json(500, {"ok": False, "error": err_tail})
                return
            mp4_bytes = out_mp4.read_bytes()
            shutil.rmtree(session_dir, ignore_errors=True)
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Cache-Control", "no-store")
            self._send_security_headers()
            self.send_header("Content-Length", str(len(mp4_bytes)))
            self.end_headers()
            self.wfile.write(mp4_bytes)
            return

        if parsed.path == "/api/styles/save":
            try:
                body = self._read_json_body(max_bytes=524288)
            except Exception as exc:
                self._send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})
                return
            sid = str(body.get("id") or "").strip().lower()
            if not SLUG_RE.match(sid):
                self._send_json(400, {"ok": False, "error": "Invalid style id (a-z, 0-9, -, _)."})
                return
            reg = load_style_registry()
            existing = reg.get(sid) if isinstance(reg.get(sid), dict) else {}
            rel = existing.get("blueprint") or ALLOWED_STYLES.get(sid) or f"docs/styles/{sid}_style.md"
            fp = (ROOT_DIR / rel).resolve()
            if STYLES_DIR not in fp.parents and fp.parent != STYLES_DIR:
                self._send_json(403, {"ok": False, "error": "Forbidden blueprint path."})
                return
            if "code" in body and body["code"] is not None:
                code_text = str(body["code"])
                fd, tmp_path = tempfile.mkstemp(prefix=".st-", suffix=".tmp", dir=str(STYLES_DIR))
                try:
                    with os.fdopen(fd, "w", encoding="utf-8") as f:
                        f.write(code_text)
                    os.replace(tmp_path, fp)
                except Exception as exc:
                    if os.path.exists(tmp_path):
                        os.unlink(tmp_path)
                    self._send_json(500, {"ok": False, "error": str(exc)})
                    return

            label = str(body.get("label") or existing.get("label") or sid).strip()[:64]
            font = str(body.get("font") if "font" in body else existing.get("font") or "").strip()[:120]
            reg[sid] = {"label": label, "blueprint": rel, "font": font}
            fd, tmp_reg = tempfile.mkstemp(prefix=".reg-", suffix=".tmp", dir=str(STYLES_DIR))
            try:
                with os.fdopen(fd, "w", encoding="utf-8") as f:
                    f.write(json.dumps(reg, indent=2) + "\n")
                os.replace(tmp_reg, STYLE_REGISTRY_FILE)
            except Exception as exc:
                if os.path.exists(tmp_reg):
                    os.unlink(tmp_reg)
                self._send_json(500, {"ok": False, "error": str(exc)})
                return

            self._send_json(200, {"ok": True, "id": sid, "blueprint": rel, "label": label, "font": font})
            return

        if parsed.path == "/api/antigravity/focus":
            try:
                open_antigravity_ide()
                self._send_json(200, {"ok": True})
            except Exception as exc:
                self._send_json(500, {"ok": False, "error": str(exc)})
            return

        self.send_error(404, "Not Found")


if __name__ == "__main__":
    server = DualStackServer(("::", PORT), PixelReelsHandler)
    print(f"Serving Pixel Reels + Antigravity bridge on http://localhost:{PORT}/", flush=True)
    server.serve_forever()
