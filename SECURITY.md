# Security Policy — PIXELDANCE

## Architecture & Threat Model

PIXELDANCE consists of:
1. **Static Three.js Frontend (`index.html`, `src/ui/styles.css`, `src/main.js`)** — runs entirely in the browser with no external telemetry or stored credentials.
2. **Optional Local Antigravity IDE Bridge (`server.py`)** — a local Python HTTP server that serves static assets and optionally forwards user-submitted prompts to the local Antigravity `ConversationService` using process-scoped environment variables (`ANTIGRAVITY_LS_ADDRESS`, `ANTIGRAVITY_CSRF_TOKEN`, `ANTIGRAVITY_PROJECT_ID`).

## Built-in Protections

- **No Secrets in Repository or Frontend:** Environment tokens remain strictly inside the `server.py` process and are never serialized to disk, HTML, JS, or API responses.
- **Loopback-Only Binding & IP Enforcement:** `server.py` rejects any non-loopback client IP (`403`).
- **DNS Rebinding & Anti-CSRF Guards:**
  - Validates the `Host` header against `localhost:<port>`, `127.0.0.1:<port>`, and `[::1]:<port>`.
  - Rejects cross-origin `POST` requests (`Origin` allowlist + required `X-PixelDance-Client: 1` custom header).
- **Safe Static File Serving:** Resolves paths strictly within the repository root and blocks dotfiles/hidden directories (`.git`, `.env`, `.agents`, `:references`).
- **Security Headers:** Serves responses with `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store`.
- **DOM Safety:** Dynamic server payloads are rendered via `textContent` rather than `innerHTML`.

## Important Deployment Note

- For **public static hosting** (GitHub Pages, Netlify, Vercel), deploy only `index.html`, `assets/`, `src/`, and `docs/styles/`. The 3D WebGL scene, `120 BPM` synth, and `720p`/`1080p`/`2K` video renderer all work 100% client-side without `server.py`.
- Only run `server.py` locally on a trusted developer machine.
