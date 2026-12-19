# HD Variable Pixel Style Blueprint (`HD variable pixel.md`)

General-purpose production specification for building **realistic-yet-pixelated cinematic 9:16 vertical videos** from scratch code in Three.js (`hd-variable-pixel`). Synthesized from live testing, visual inspection, and export parity fixes in PIXELDANCE Studio.

> **Companion files:**
> - [studio_variable_pixel_style.md](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/docs/styles/studio_variable_pixel_style.md) (short summary linked by the Studio UI)
> - [pixel_explainer_style.md](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/docs/styles/pixel_explainer_style.md) (classic uniform `270×480` cutaway style)

---

## 1. Renderer, Pipeline & Export Lock

| Setting | Value | Why |
| --- | --- | --- |
| **Aspect / Logical Stage** | `9:16` (`1080×1920`) | Standard Reels/Shorts stage coordinate space |
| **Render Target** | `720p` / `1080p` / **`2K` (`1440×2560`)** | `2K` preferred for crisp variable-density detail |
| **`devicePixelRatio`** | **`1`** (locked during export) | Prevents HiDPI/Retina auto-zoom crop bug |
| **`antialias`** | **`false`** | Preserves razor-sharp nearest-neighbor pixel edges |
| **Post-Processing** | `RenderPass` → `OutputPass` (**bypass** `RenderPixelatedPass` & `bayerPass`) | Uniform screen pixelation smears variable object densities |
| **`toneMapping`** | **`THREE.ACESFilmicToneMapping`** (`exposure: 1.08`) | Cinematic highlight rolloff for fire, glass, daylight & dusk |
| **Scene Flag** | `useVariablePixelPipeline: true` | Tells `src/main.js` to switch to `RenderPass` + `ACESFilmic` |
| **Canvas Export Loop** | `ctx.setTransform(1, 0, 0, 1, 0, 0)` + 9-arg `ctx.drawImage()` + sequential `setTimeout` | Prevents compounding `ctx.scale()` and overlapping frame renders |
| **Camera Far Plane** | `camera.far >= 900` | Avoids clipping tall architecture and isolated sub-worlds (`z = 200..400`) |

---

## 2. Per-Object Variable Pixel Density & Materials

Use `createVariablePixelMaterial()` in [studioPixelMaterials.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/shaders/studioPixelMaterials.js):

- **Hero subjects (`pixelDensity: 256.0`):** Main vehicles, hero architecture, close-up characters, cockpit avionics, chalkboards, flags, impact zones.
- **Midground (`pixelDensity: 128.0`):** Trees, street vehicles, secondary buildings, pedestrians, parking lots, helipad, courtyard pavilions.
- **Background (`pixelDensity: 64.0`):** Distant skylines, ground asphalt/lawn planes, rivers, horizon blocks.
- **Texture Blending:** Procedural canvas detail textures blended at **`textureOpacity: 0.5`** (`0.85–0.96` reserved for crisp readable signage, flags, dials, and chalkboards).
- **Color Quantization & Micro-Dither:** Per-shader `32`-level quantization + constant-branch `studioBayer4x4` micro-dither (`0.032`).
- **Three.js r186 Compatibility Rules:**
  - Always assign `detailMap` to `mat.map` (so `USE_MAP` and `vMapUv` are defined).
  - Never use dynamic array indexing (`m[idx]`) inside GLSL — use constant `if (idx == ...)` branches.
  - Always set `customProgramCacheKey` per `(hasMap, pixelDensity, textureOpacity)`.

---

## 3. World Architecture & Geometry Quality Rules

- **Multi-World Isolation:** Separate distinct locations far apart in world space so cuts are instant and fog/lighting never leak between sets (e.g., main exterior at `(0,0,0)`, vehicle/cabin interior at `(0,0,200)`, indoor room at `(0,0,300)`, aerial diorama at `(400,0,400)`).
- **Watertight Extruded Shapes (No Misaligned Roofs):**
  - Never pair `CylinderGeometry(..., openEnded=true)` with `RingGeometry` for polygonal buildings — their vertex start angles differ by `90°`, producing floating broken roofs.
  - Always use **`THREE.ExtrudeGeometry(outerShapeWithHole)`** rotated `rotateX(-Math.PI / 2)` with `[roofMat, wallMat]` so flat roofs and vertical inner/outer walls align `0.00°`.
- **Rich Polygon Variety:** Combine `Box`, `Cylinder`, `Cone`, `Octahedron`, `Icosahedron`, `Dodecahedron`, `Torus`, `ExtrudeGeometry`, and subdivided waving `PlaneGeometry` across trees (oak vs pine), domes, spires, dishes, fountains, vehicles, and props.
- **Living Surroundings (Always Animate):**
  - Vehicles along multi-lane roads with flashing emergency lightbars where appropriate.
  - Waving cloth/flags via vertex `sin(t * speed - x * freq)` displacement.
  - Circling birds/helicopters/clouds, spinning plaza landmarks, blinking warning beacons.
  - Pre-damage states hidden until the exact impact timestamp (`isHit && collapseProg < ...`).

---

## 4. Character Sculpting, Hair & Facial Expressions

- **Anti-Z-Fighting Clearance Rule:** Never place hair, glasses, ties, lapels, or eye planes coplanar with the skull/torso! Offset every layered detail by at least **`+0.015` to `+0.025`** units outside the parent face:
  - Example skull (`0.39 × 0.42 × 0.37`): front face = `+0.185`, sides = `±0.195`.
  - Hair crown front = **`+0.209`**, sideburns = **`±0.214`**, temple waves = **`±0.222`**, glasses = **`+0.210`** (`opacity: 0.22` so dark pupils stay crisp).
- **Multi-Layer Hair:** Crown cap + back-of-head shell + raised side-part ridge + highlight tuft + angled forehead lock/bangs + tapered sideburns in a two-tone palette.
- **Expressive Faces:** Separate white sclera, colored/dark pupils (or glowing red for antagonists), independent `browL`/`browR` (tilt & raise), `mouth` (`scale.x`/`scale.y` for calm → shouting/screaming), 3D nose, and ears.
- **Character Spacing With Tilt:** When leaning Character A (`rotation.z = θ`) toward Character B, compute the displaced head center `headX = baseX + sin(|θ|) * (headY * scale)` and verify at least **`0.10–0.15` world-unit clearance** between face edges so characters never merge.

---

## 5. Volumetric Effects & Realistic Destruction

- **Forbidden Effects:**
  - Never add rising orange-square wave effects.
  - Never use flat single-sphere explosions.
- **Volumetric FBM Plumes:** Use `createVolumetricPlumeMaterial()` with clustered displaced `IcosahedronGeometry` billows (layered incandescent fire cores + rising soot smoke) + flickering `PointLight`.
- **Deterministic Debris Physics:** Use `InstancedMesh` (`~1,200` shards) positioned directly from `localT = t - impactStartTime` (`p0 + v0 * dt - 0.5 * g * dt²`), never incremental `dt` accumulation, so timeline scrubbing and video export remain 100% reproducible.
- **Progressive Telescoping Collapse (No Accordion Squashing):**
  - Never shrink a textured skyscraper with `tower.scale.y` alone — it stretches window textures horribly.
  - Split into `lowerBody` + `upperSection` (with parapet, penthouse, spire) + expanding `collapseDust` pyroclastic ring. Tilt and drop `upperSection` with gravity acceleration (`prog²`) while keeping facade textures sharp, and swallow `lowerBody` inside the expanding ash cloud.

---

## 6. 9:16 Vertical Framing & Smooth 60 FPS Camera

- **Deterministic Motion:** Drive all cameras, vehicles, and crowds from `clampedT` with `THREE.MathUtils.smoothstep` and `CatmullRomCurve3` — zero choppy frame-stepping.
- **No-Crop Pullback:** Tall vertical structures (`height ~90–120` units) require `z ≈ 114–162` at `fov: 36–38` in `9:16` so spires, incoming trajectories, and full blasts stay inside the viewport with sky breathing room.
- **Dynamic Multi-Phase Impact Cameras:** Track the moving subject into impact → push in + exponential recoil shake (`exp(-dt * k)`) → pull back smoothly to reveal the full aftermath.
- **Weather & Lighting Arc:** Shift sky texture, `FogExp2`, hemisphere/key/rim lights across beats to reinforce narrative tension (e.g., bright golden morning → dark claustrophobic interior → smoky amber overcast → desaturated ash/sunset gloom).

---

## 7. Minimalist Cinematic HUD & Exact Export Parity

Recommended default **`.pdpv` settings** for clean documentary reels (verified from `projects/102-minutes-24s.pdpv`):

```json
{
  "renderResolution": "2k",
  "pixelStyle": "hd-variable-pixel",
  "duration": 45,
  "safeZoneVisible": false,
  "layerVisibility": {
    "banner": true,
    "speed": false,
    "temp": false,
    "pop": true,
    "sleep": false,
    "ladder": false,
    "callout": false,
    "captions": true
  }
}
```

- **Banner & Caption Rules:**
  - Keep `.topic-banner` single-line (`white-space: nowrap`) so DOM preview matches Canvas export.
  - Use the **TEXT TRANSFORM** menu (`SIZE`, `MOVE X`, `MOVE Y`, `TEXT α`, `BOX α`) for per-element tuning; defaults are `scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1`.
  - **CSS ↔ Canvas Transform Parity:** Never mix individual CSS `el.style.translate` / `el.style.scale` with CSS `transform: translateX(-50%)` (CSS multiplies `-50%` by `scale`, causing preview/export drift). Always compose one `transform` string:
    ```css
    transform: translate(Xcqw, Ycqh) translateX(-50%) scale(S);
    ```
  - Always pass `maxWidth` to Canvas `ctx.fillText()` so scaled captions never clip past the `1080px` frame edge.
  - Separate text alpha (`--hud-text-alpha`) from box background/border/shadow alpha (`--hud-box-alpha`) using `color-mix()` in CSS and `activeTextAlpha` / `activeBoxAlpha` in Canvas export.

---

## 8. Emotion-Driven Procedural Music & SFX

Map every scene segment explicitly via a `detectSceneEmotion(t)` function routed through Web Audio (`playTone` / `playNoise` → `masterGain` → speakers + `audioDest` video export track):

| Emotion State | Musical Recipe |
| --- | --- |
| **`calm-foreboding`** | Soft minor/major triad pads, sparse distant bell chimes, quiet rising low sub-drone, subtle heartbeat pulse as threat nears |
| **`panic-urgent`** | Driving 16th-note Phrygian bass ostinato, tight kick/hi-hat ticks, dissonant tritone alert pings |
| **`shock-impact`** | Rising turbine/string swell → layered impact boom (sub-drop + lowpass rumble + bandpass glass/debris shatter) → dark brass drone |
| **`dread-escalating`** | Syncopated war-drum heartbeat, soaring minor string motif, distant gliding siren |
| **`stunned-silence`** | Sharp drop to near-silence + crisp clock tick-tock + isolated high minor notes over hollow sub-hum |
| **`relentless-march`** | Low brass ostinato + crisp snare march hits + incoming motion whoosh |
| **`grief-aftermath`** | Deep sub-rumble settling into slow mournful minor/maj7 chords + descending melody fading cleanly to silence for looping |

Because audio steps map proportionally to native scene duration inside `src/main.js`, changing `TIMELINE DURATION` (`10S / 15S / 20S / 24S / 45S`) keeps every emotional shift and impact boom locked to its visual cut.
