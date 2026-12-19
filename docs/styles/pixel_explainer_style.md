# Pixel 3D Explainer Style Blueprint (`pixel_explainer_style.md`)

**Observed Sources (via `/watch` skill + reference blueprint):**
1. **`120 BPM Beat-Sync Grid2.mp4` (~19.45s, 9:16 Vertical — Handcuff Ratchet Mechanism):** 2D/3D pixelated cel-shaded cutaway, mechanical semantic color coding (`#FFD700`/`#FFB000` amber active parts, `#A0AEC0` steel housing, `#4FD1C5`/`#2CE8F5` cyan key trigger), `▶ SLOW 14X` → `▶ REAL SPEED` HUD, 120 BPM chiptune percussion + metallic tooth-click SFX.
2. **`120 BPM Beat-Sync Grid3.mp4` (~19.00s, 9:16 Vertical — Pinky Toe Stub & Healing):** Retro 8-bit pixel cross-section (`~180x320` internal pixel grid scaled nearest-neighbor) + full-body blue wireframe/grid silhouette, hybrid stepped-art + smooth 60fps UI/nerve dots, dynamic time-dilation HUD (`12 HOURS` → `DAY 2` → `DAY 8` → `DAY 13` → `2 WEEKS`), pure synchronized SFX (no voiceover).
3. **Reference Engineering Spec (`pixel_explainer_style_blueprint.md`):** Consolidates Ref A (Bee Waggle Dance, 14s), Ref B (Handcuff Ratchet, 19s), and Ref C (Stubbed Toe & Nerves, 19s) into Three.js implementation parameters.

---

## 1. Pixel 3D Shader & Rendering Pipeline

* **Canvas Aspect Ratio & Output:** `9:16` vertical (`1080×1920` target stage).
* **Internal Render Resolution (Integer Upscale):**
  * **3D Mechanical Cutaway Mode (Ref B / `Grid2`):** `270×480` (`4×` integer upscale to `1080×1920`, or `pixelSize = 4` in `RenderPixelatedPass`) or `216×384` (`5×` upscale).
  * **2D/2.5D Anatomical Cross-Section Mode (Ref C / `Grid3`):** `180×320` (`6×` integer upscale).
* **Filtering & Anti-Aliasing:**
  * `WebGLRenderer({ antialias: false, powerPreference: "high-performance" })`
  * Strict `THREE.NearestFilter` for `minFilter` and `magFilter` on textures and gradient maps.
  * CSS `image-rendering: pixelated; image-rendering: crisp-edges;` on the DOM `<canvas>`.
* **Edge Outlines (`RenderPixelatedPass` Depth + Normal Edge Detection):**
  * **Thickness:** `1px` in low-res buffer space (`4px–5px` crisp pixel blocks at `1080×1920`).
  * **Settings:** `normalEdgeStrength` (`0.35–0.45`) for internal crease lines; `depthEdgeStrength` (`0.50–0.70`) for outer silhouettes.
  * **Tint:** Darkened base tint (`#0B0E14` / `baseColor * 0.25`) rather than harsh pure black on inner mechanical seams.
* **Shading, Palette & Dithering:**
  * **Toon Lighting:** 3-band stepped cel-shader (`MeshToonMaterial`) driven by a 3-texel `DataTexture` gradient map (`NearestFilter`): Shadow `0.45`, Midtone `0.85`, Highlight `1.0`.
  * **Quantized Palette:** `16–32` high-contrast colors per shot.
  * **4×4 Ordered Bayer Dither:** Reserved for loop/scene cross-fades (`0.50s` dissolve) and radial glow/bruise falloffs.
* **Background Options:**
  * **Option A (Daytime Arctic / Natural Blue Sky — Recommended for Outdoor & Creature Explainers):** Grid-free `270×480` (`NearestFilter`) 5-band Bayer-dithered blue sky (`#2A62AC` zenith → `#62AEEC` mid → `#D6EEFF` horizon mist) with dithered sun halo, pixel clouds, and upper-sky sparkle dots.
  * **Option B (Technical Blueprint Grid — Ref B/C Lab Style):** Deep navy backdrop (`#0D1522` / `#121A35` fill with `1px` `#1C2A40` grid lines every `16px` in low-res space).

---

## 2. 3D Cutaway Mechanics & Semantic Color Coding

* **Slicing & Exposure Method:**
  * **Mechanical Cutaway (`Grid2`):** Pre-split housing faceplate slides/fades out along `+Z` (`opacity: 1 → 0` over `0.25s`, then hidden to avoid depth/clipping artifacts) or uses local `THREE.Plane` clipping to expose internal moving assemblies.
  * **Anatomical / Signal Overlay (`Grid3`):** Clean cross-section plane paired with a high-contrast wireframe/silhouette shell (`#3B66B0`) for macro flow tracking.
* **Strict Semantic Palette:**
  * **Static Housing / Structure:** Muted steel blue-grey (`#5C7A99`, `#8CA3BA`, ice white `#DCEAF7`).
  * **Primary Active Moving Part:** High-saturation amber/yellow (`#FFB000` / `#FFD700`) — active gear, turbine, fuel cells, highlight rings.
  * **Thermal / Tension / Danger:** Coral red-orange (`#FF4D33`) — core heat, coiled spring tension, slow pain / heat reservoir.
  * **External Trigger / Cold / Airflow:** Bright cyan (`#2CE8F5` / `#4FD1C5`) — key, airflow intake, cold blizzard wind, healing particles.
* **Camera Discipline:**
  * **Projection:** Low-FOV `PerspectiveCamera` (`fov: 24°–28°`) for 3D mechanical cutaways to retain clean isometric-like proportions with depth; `OrthographicCamera` for flat 2D diagrams.
  * **Motion:** Hard snap-cuts on beats (`0.50s` / `1.00s` intervals) or fast damped zoom tracking (`lerp` `0.15–0.22`) locked onto the active mechanism contact point. Brief `X/Y` pixel-snapped camera shake (`±2px` low-res) on hard mechanical/impact hits.

---

## 3. 120 BPM Beat-Sync Grid (Observed Reference Timings)

Master rhythmic grid: **`120 BPM` (`1 beat = 0.50s`, `1 half-beat = 0.25s`, `1 bar = 2.00s`)**.
Every major camera cut, zoom impulse, callout box pop-in, and part highlight triggers cleanly on a `0.25s` or `0.50s` grid tick.

### Reference A (`120 BPM Beat-Sync Grid2.mp4` — Handcuff Ratchet, ~19.45s)

| Time | Beat | Visual / Camera Event | Part Highlight / HUD Trigger | Audio Cue |
| :--- | :--- | :--- | :--- | :--- |
| `0.00s` | `0.0` | Wide establishing shot; hand enters cuff | Top-left HUD initializes | 120 BPM 4/4 chiptune beat starts |
| `0.50s` | `1.0` | Hold wide framing | Dashed yellow circle highlights ratchet hinge | Kick beat 1 |
| `1.00s` | `2.0` | Cuff snaps shut; zoom-in starts | Mechanical clamp hit | Metallic cuff snap |
| `1.50s` | `3.0` | **Hard Cut** to internal cross-section | Cutaway shell removed | Beat transient |
| `2.00s` | `4.0` | Cross-section settles | `▶ SLOW 14X` HUD badge appears (top-left) | Bar 2 downbeat |
| `2.50s` | `5.0` | Ratchet arm swings into frame | Callout `RATCHET ARM SWINGS IN` + blue entry arrow; yellow arm highlight (`2.75s`) | Beat hit |
| `5.25s` | `10.5` | Micro-zoom onto ratchet teeth | Callout `TEETH LIKE RAMPS` pops (`5.25s`); yellow teeth highlight (`5.50s`) | Half-beat lead-in + tooth click |
| `7.75s` | `15.5` | Pawl rides over angled ramp | Callout `PAWL RIDES UP` (`7.75s`); yellow pawl highlight + upward arrow (`8.00s`) | Metallic "tink" |
| `10.50s` | `21.0` | Spring snaps pawl into tooth valley | Yellow spring highlight + downward arrow + `SPRING SNAPS DOWN` (`10.50s–10.75s`) | Sharp spring snap |
| `13.00s` | `26.0` | Reversal lock demonstration | `PULL BACK PAWL BLOCKS` callout (`13.00s–13.25s`); white collision line | Lock clack |
| `15.50s` | `31.0` | Key enters and lifts pawl | Cyan key highlight + `KEY LIFTS PAWL` callout + yellow upward arrow | Unlock click |
| `17.75s` | `35.5` | **Snap Zoom-Out** to wide view (`17.75s–18.00s`) | HUD switches to `▶ REAL SPEED`; rapid full-cycle rattle (`18.50s`) | Rapid "zip" finale |

### Reference B (`120 BPM Beat-Sync Grid3.mp4` — Pinky Toe & Healing, ~19.00s)

| Time | Beat | Visual / Camera Event | Part Highlight / HUD Trigger | Audio Cue |
| :--- | :--- | :--- | :--- | :--- |
| `0.00s` | `0.0` | Side view; bare foot approaches bed leg | `PINKY TOE` / `BED LEG` setup | Silence / approach |
| `1.00s` | `2.0` | **Impact + X/Y Camera Shake** | Simultaneous callout boxes `BED LEG` & `PINKY TOE` (`1.25s`) | Heavy wood thud SFX |
| `2.00s` | `4.0` | **Hard Cut** to toe cross-section | `SKIN CRUSHES` callout (`2.25s`) with 1px white leader line | Squish / UI blip |
| `3.00s` | `6.0` | Zoom-in pulse on phalanx | White bone outlines flash; `BONE FLEXES` callout pops | Blip SFX |
| `4.00s` | `8.0` | **Hard Cut** to full-body blue wireframe | Fast yellow nerve dot shoots up spine | Rising synth ping |
| `4.50s` | `9.0` | Signal arrives at brain | Red circular head flash + `SHARP 'OW'` callout | Sharp alert beep |
| `5.50s–6.00s` | `11.0–12.0` | Spinal reflex loop | `FAST NERVE` (`5.50s`), `SPINE ORDERS` (`6.00s`), yellow return pulse | Dual UI blips |
| `7.00s–10.00s` | `14.0–20.0` | Slow pain buildup on leg zoom | Red slow-nerve signal climbs (`7.00s`); head flashes red + `DEEP THROB` (`10.00s`) | Rising pitch drone |
| `11.00s` | `22.0` | **Hard Cut** back to foot | Hand enters rubbing toe (`RUBBING TURNS OFF PAIN`) | Stepped rub SFX |
| `12.00s–18.00s` | `24.0–36.0` | Time-lapse bruise montage (`1.0s` / 2-beat snaps) | `12 HOURS` (`12.00s`) → `DAY 2` Purple (`13.00s`) → `DAY 6` (`14.00s`) → `DAY 8` Green (`15.00s`) → `DAY 13` Yellow (`16.00s`) → `2 WEEKS` Clear (`17.50s`) + `GOOD AS NEW` (`18.00s`) | Rhythmic snap clicks + final chime |

---

## 4. Animation Physics, HUD & Retention Formula

* **Hybrid Framerate Feel:**
  * Mechanical / anatomical sprites & rotating internals can run either at crisp stepped motion (`15–20 FPS` quantized time `Math.floor(t * 15) / 15`) or sharp pixel-aligned transforms, while HUD leader lines, glowing flow dots, and particles run smoothly at `60 FPS` for clean modern-retro contrast.
  * Collisions/snaps use **instant deceleration + overshoot/elastic bounce** on spring-loaded parts and **1-frame squash/stretch or X/Y shake** on impacts.
* **Callout Boxes & Leader Lines:**
  * **Box:** Sharp 90-degree corners, `1px` crisp white or black border, solid `#000000` fill with white `#FFFFFF` / amber `#FFD24C` text (or high-contrast `#FFD700` fill with `#000000` text as in `Grid2`).
  * **Leader Line:** `1px` white line (`#FFFFFF`) anchored to a `3px` hollow square or dot projected from a 3D world-space vertex (`vec.project(camera)`).
  * **Reveal:** Fast typewriter text pop (`15–25ms/char`) + `0.15s` `easeOutCubic` line extension on beat ticks.
* **Top-Left Time-Scale & Side RPM/Speed Ladder HUD:**
  * Top-left safe zone (`x: 6%`, `y: 10–12%`): `▶ REAL SPEED` / `▶ SLOW 4X` pill with beat-synced blinking icon.
  * Right safe zone (`x: 88–94%`): Stepped vertical speed/RPM bar (`100%` → `50%` → `25%` → `10%`) showing real-time metabolic/mechanical throttling synced to `0.50s` beats.
* **3-Act Micro-Explainer Formula:**
  1. **Hook (`0–20%`):** Recognizable external tension/action (`-40°C` blizzard, locked cuff, toe stub) followed by an immediate cutaway snap at Beat 3–4 (`1.5s–2.0s`).
  2. **Mechanism & Escalation (`20–80%`):** `2–4` beat modular reveals alternating between part highlights (`#FFB000`), force/heat/airflow vectors (`#2CE8F5` / `#FF4D33`), and time/RPM scaling.
  3. **Payoff & Loop (`80–100%`):** Return to `▶ REAL SPEED` or healed/exit state + `0.50s` `4×4` Bayer dither dissolve back to `0.00s`.

---

## 5. Production Reels Standard (Safe Zones, Textures, Framing & Musical Audio)

Synthesized production overrides implemented in `index.html` / `src/main.js` / `src/ui/styles.css`:

### A. Instagram Reels Safe Zone (`1080×1920` Canvas → `996×1400` Safe Area)

Keep **all** HUD badges, callout boxes, 2-line captions, and primary 3D subjects inside the safe zone:

* **Top Dead Zone:** `108 px` (`5.625%`) — place nothing important above `y = 108 px`.
* **Bottom Dead Zone:** `310–320 px` (`16.67%`) — keep voiceover captions and beat indicators strictly above `bottom: 18.0%` (`~346 px` from bottom).
* **Left Dead Zone:** `60 px` (`5.56%`) — keep left HUD pills at `left >= 6.0%`.
* **Right Dead Zone:** `84–120 px` (`11.11%`) — clear Instagram Reels Like/Comment/Share buttons by placing right-side telemetry & mode ladders at `right >= 11.8%`.

### B. Typography Hierarchy & Individual Layer Controls

* **Big Topic Title:** Centered inside the upper safe zone (`top: 6.6%`, below `108 px`), prominent pixel header (`clamp(11px, 1.85vh, 18px)`, high-contrast amber-on-black badge).
* **Compact Secondary HUD:** Scale down speed pill, telemetry pill, mode ladder, pop chips, and callout boxes (`clamp(5px–11px)`) so they never compete with the 3D subject.
* **2-Line Voiceover Captions:** Always format captions as **two balanced lines** (`.vo-line` blocks) sitting at `bottom: 18.2%`.
* **Individual Text Toggles & Clean Canvas Mode:** Provide per-layer visibility switches (`BANNER`, `SPEED`, `TEMP`, `POP`, `SLEEP`, `LADDER`, `CALLOUT`, `CAPTIONS`, plus `ALL OFF/ON` and `SAFE ZONE` guide) hidden automatically in `CLEAN MODE` (`H`) for screen recording.

### C. Centered Framing & Detailed Pixel Environment

* **Center & Breathing Room:** Always keep the primary 3D hero centered vertically and horizontally in the `996×1400` safe zone; **never zoom too close**—leave full-silhouette margins around cross-sections, anatomical rulers, and paws.
* **Multi-Part Character Sculpt & Contrast:** Build multi-part pixel-voxel anatomy (shoulder hump, cheek tufts, brow ridge, snout/jaw, cupped ears, eye glints, articulated limbs, snowshoe toes + claws) and separate white characters from snow/ice using cool shadow underbellies (`#B2CAE0`) plus `RenderPixelatedPass` `1px` edge outlines (`normalEdgeStrength: 0.50`, `depthEdgeStrength: 0.72`).
* **Environmental Storytelling:** Surround outdoor subjects with Arctic ocean planes (`#134273`), ice-lead sheen strips, drifting stepped sea-ice floes, jagged horizon icebergs, pressure ridges, drifting 3D pixel clouds, and falling snow/wind particles.

### D. Textured Highlights & Shadows (Dither, Halftones, Dots & Stars)

* **Material Pattern Textures (`8×8`, `NearestFilter`, `RepeatWrapping`):**
  * **Dither Weave (`texDitherFur`):** Crisp pixel grain across fur, snow caps, and clouds.
  * **Halftone Dots (`texHalftoneBlubber`):** Staggered circular dot matrices on adipose/blubber and warm energy layers.
  * **Stipple Dots (`texStippleIce`):** Crisp staggered stipple dots on sea-ice walls, icebergs, and paw pads.
* **Post-Process Dither & Halftone Shader:** After `RenderPixelatedPass`, run a linear-space `ShaderPass` on the `270×480` pixel grid (`floor(gl_FragCoord.xy / 4.0)`) applying `4×4` Ordered Bayer dither dots across shadow bands (`0.08 < luma < 0.34`) and `3×3` halftone dot sparkles across bright highlights (`luma > 0.86`), plus a sky-matched (`#5DA9E9`) `4×4` Bayer loop dissolve at `0.00s–0.12s` / `9.75s–10.00s`.

### E. 120 BPM Musical Chiptune & Story-Synced SFX

* **16th-Note Sequencer (`0.125s` step, 80 steps / 10s):**
  * **4/4 Chiptune Groove:** Kick (Beats 1 & 3), filtered noise snare (Beats 2 & 4), off-beat 8th/16th hi-hats, low-pass sawtooth bassline, and act-reactive square/triangle arpeggios.
  * **Story-Synced Foley & UI Cues:** Icy footstep crunches on stride beats, dual-tone buzzer-snap on impact/rejection beats, filtered whooshes + chords on cutaway transitions, scanner pings on macro zoom, warm chord swells on thermal highlights, metallic clicks on mechanical locks, and ascending turnaround chimes on loop reset.

