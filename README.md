<p align="center">
  <img src="./assets/pixeldance-logo.png" alt="PIXELDANCE Logo" width="220" />
</p>

# PIXELDANCE — 120 BPM Pixel 3D Explainer Studio

**PIXELDANCE** is a vertical `9:16` (`1080×1920`) Three.js Pixel-3D explainer studio and video exporter built on a deterministic `120 BPM` beat-sync grid, Instagram Reels safe zones (`996×1400`), textured cel-shading (Bayer dither, halftones, stipple dots), a synthesized `120 BPM` chiptune + SFX engine, and an optional local **Antigravity IDE** live topic chat bridge.

---

## Features

- **Crisp Pixel 3D Pipeline (`RenderPixelatedPass`):**
  - Renders at `1080×1920` via a `270×480` internal low-res buffer (`pixelSize = 4`) with `1px` normal/depth silhouette outlines, `antialias: false`, and `image-rendering: pixelated`.
  - Uses 3-band `NearestFilter` `MeshToonMaterial` shading combined with procedural `8×8` dither/halftone/stipple pattern textures and a post-process `4×4` Bayer dither shadow & halftone highlight pass.
  - Grid-free 5-band Bayer-dithered Arctic daytime blue sky with pixel sun, drifting clouds, and horizon icebergs.
- **Deterministic `120 BPM` Timeline (`0.0s – 10.0s`, Beats `01 – 20`):**
  - Pure time-driven `updateSceneAtTime(t)` state so scrubbing, stepping, pausing, and video exporting are 100% frame-accurate.
  - Includes 3D-projected `1px` leader-line callouts, beat-3 `SLEEP ✕` stamp, 2-line voiceover captions, and a 4-stage mode ladder.
- **Instagram Reels Safe-Zone Compliance (`996 × 1400 px`):**
  - Keeps all active HUD text, 2-line captions, and centered 3D subjects clear of the `108 px` top, `310–320 px` bottom, `60 px` left, and `84–120 px` right dead zones, with a toggleable `SAFE ZONE` visual overlay.
- **Studio Controls & Individual Layer Toggles:**
  - Toggle every text/HUD layer individually (`BANNER`, `SPEED`, `TEMP`, `POP TEXT`, `SLEEP ✕`, `LADDER`, `CALLOUT`, `CAPTIONS`, or `ALL OFF`/`ON`).
  - `CLEAN [H]` hides all transport, settings, and chat panels for distraction-free viewing or screen recording.
- **`720P` / `1080P` / `2K` Video Render (`MediaRecorder`):**
  - Composites the nearest-neighbor upscaled WebGL stage, active HUD/captions, and `120 BPM` WebAudio soundtrack into a downloadable `.mp4` or `.webm` at `720×1280`, `1080×1920`, or `1440×2560`.
- **Antigravity IDE Live Bridge (`server.py`):**
  - Displays current session model (`Gemini 4 Hydrogen (High)`), selectable model catalog, live workspace task counts, and a live topic chat box that launches Antigravity IDE tasks directly in this workspace using [`pixel_explainer_style.md`](./pixel_explainer_style.md).

---

## Default Demo Storyboard (Polar Bear Survival · 120 BPM)

| Time | Beats | On-Screen Text Pop | Voiceover (2-Line) | 3D Cutaway Scene |
| :--- | :--- | :--- | :--- | :--- |
| `0.0s – 2.0s` | `1–4` | `NO HIBERNATION` | *"Polar bears don't / actually hibernate."* | Isometric striding bear on sea ice; red `✕` snaps over `SLEEP` on Beat 3 |
| `2.0s – 4.5s` | `5–9` | `DENS: MOMS ONLY` · `ICE: ACTIVE` | *"Only pregnant females den in snow— / the rest hunt on ice."* | Sliced snow-drift den with warm mother + cubs, whipping back to active ice bear |
| `4.5s – 7.5s` | `10–15` | `2-LAYER FUR` · `4" BLUBBER` | *"Two-layer fur and 4" blubber / lock in body heat."* | Torso cross-section: hollow guard hairs + trapped cyan air, then pulsing `10 cm` blubber |
| `7.5s – 10.0s` | `16–20` | `GRIP PADS` · `BUILT FOR ICE` | *"And snowshoe paws / grip the freeze."* | Paw underside papillae & curved claws locking onto ice ridges; Beat 20 pullback loop |

---

## Quick Start

### Option 1: Full Studio (with Local Antigravity IDE Bridge)

Run inside an Antigravity IDE terminal (where `ANTIGRAVITY_LS_ADDRESS` and `ANTIGRAVITY_CSRF_TOKEN` are set):

```bash
python3 server.py
```

Then open [http://localhost:4173/](http://localhost:4173/).

### Option 2: Pure Static Mode (No Antigravity Bridge)

All 3D rendering, audio synthesis, layer toggles, and `720p`/`1080p`/`2K` video export work standalone on any static server:

```bash
python3 -m http.server 4173
```

---

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `M` | Mute / Unmute `120 BPM` Musical SFX |
| `H` | Toggle Clean Canvas Mode |
| `←` / `→` | Step `-0.5s` / `+0.5s` (1 beat) |
| `Cmd/Ctrl + Enter` | Submit topic in Antigravity Chat |
| `Esc` | Cancel active video render |

---

## Project Structure

- [`index.html`](./index.html) — 3-column Studio layout, `9:16` stage, HUD layers, setting cards, and Antigravity IDE panel
- [`src/styles.css`](./src/styles.css) — Pixel-art Studio styling, safe-zone overlays, and responsive layout
- [`src/main.js`](./src/main.js) — Three.js scene rigs, `RenderPixelatedPass`, Bayer/halftone shaders, `120 BPM` audio synth, `720p`/`1080p`/`2K` exporter, and chat client
- [`server.py`](./server.py) — Hardened loopback-only static + Antigravity `ConversationService` bridge
- [`pixel_explainer_style.md`](./pixel_explainer_style.md) — Complete visual, shader, safe-zone, and `120 BPM` timing blueprint
- [`SECURITY.md`](./SECURITY.md) — Threat model and security controls
