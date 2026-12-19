# 3D Cartoon Style Blueprint (`3d_cartoon_style.md`)

**Status:** `ACTIVE MASTER SPEC — Zero-Compromise Premium 3D Pipeline`

Future standalone generation style built from scratch in Three.js (never as a post-process overlay on another style). Once finalized, register this style in [pixelStyles.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/styles/pixelStyles.js) and [server.py](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/server.py).

---

## 0. Agent Execution Mandate (Antigravity IDE & Zero-Token-Limit Policy)

**CRITICAL DIRECTIVE FOR ALL AI AGENTS & SUBAGENTS:**
**THERE IS NO TOKEN LIMIT.** Never truncate code, never summarize geometry, never leave `// ... add more details here` placeholders, and never simplify a scene to save output tokens. Always write the full, exhaustive, production-grade implementation with maximum visual density, micro-details, custom shaders, procedural textures, and layered animation. If a single file becomes massive, split it cleanly into modular files (`scene/`, `characters/`, `props/`, `shaders/`, `animation/`, `textures/`) rather than cutting corners.

### Antigravity IDE Integration & Multi-Agent Workflow
- **Rule Persistence:** Place a pointer to this blueprint inside `.agents/rules/3d-cartoon-style.md` (with valid YAML frontmatter) or `AGENTS.md` so Antigravity automatically injects these standards into every session.
- **Modular Subagent Execution:** For complex scenes, decompose work across Antigravity subagents:
  - **Scene & Asset Architect:** Builds high-detail procedural characters, props, and environment layers in isolated ES modules.
  - **Look-Dev & Shader Artist:** Configures lighting rigs, procedural canvas textures, `PMREMGenerator` reflections, custom GLSL rim/SSS shaders, and `EffectComposer` post-processing.
  - **Animation & Camera Director:** Implements deterministic frame-locked physics, squash-and-stretch rigs, secondary motion, and cinematic camera curves.
  - **Visual QA Reviewer (Browser Subagent):** Uses Antigravity's built-in browser to render live frames at `1080×1920`, inspect silhouettes, shadow grounding, safe-zone framing, and visual richness, and loop back fixes until the frame looks like a feature-film still.
- **Detail-First Rule:** Every hero object must have at least **8–15+ distinct sub-components** (bevels, seams, rivets, collars, straps, trims, highlights). Every environment must have foreground, midground, and background depth layers populated with instanced micro-props.

---

## 1. Observed Reference Sources

- **Target Aesthetic:** Modern stylized 3D cinema (Pixar / DreamWorks / Illumination / Blender Cycles stylized motion graphics). Soft tactile surfaces ("clay-meets-vinyl-meets-fabric"), rich warm-vs-cool lighting contrast, expressive oversized silhouettes, and crisp contact shadows.
- **Video Tutorial Reference:** [Stylized Cartoon Shader In THREE.JS](https://www.youtube.com/watch?v=V5UllFImvoE) — practical walkthrough on structuring custom GLSL lighting, shadows, Fresnel rim lighting, and stylized surfaces from scratch.
- **Local Renderer Reference:** `/Users/abhiii/Downloads/gemini-code-1797706305448.js` (captured verbatim in §2.1 below).
- *(Drop specific reference video/image paths, links, and frame-by-frame notes here.)*

---

## 2. Three.js Rendering Pipeline (Scratch Build)

### 2.1 Renderer & Canvas Configuration
- **Target Canvas:** `9:16` vertical (`1080×1920`, `devicePixelRatio = 1` for deterministic 1:1 pixel output during headless capture).
- **WebGLRenderer Setup** (from `gemini-code-1797706305448.js`):

```javascript
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true, // Required for deterministic frame extraction
});
renderer.setSize(1080, 1920, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping; // Superior highlight roll-off & vibrant cartoon saturation
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
```

- **Deterministic Rendering:** Never rely on `performance.now()` or `requestAnimationFrame` deltas for final renders. Drive the entire scene from a single deterministic `renderFrame(frameIndex, fps)` clock (`t = frameIndex / fps`) so `server.py` / FFmpeg captures silky, jitter-free 60fps video.

### 2.2 Shading Model & Stylized PBR Materials
Do not use flat `MeshBasicMaterial` or cheap unlit toon shaders. Achieve a premium 3D cartoon look by combining **Stylized PBR** with subtle custom shader injections:

- **Primary Material:** `THREE.MeshPhysicalMaterial` for hero characters and focal props.
  - **Skin / Soft Vinyl / Clay:** `roughness: 0.55–0.72`, `metalness: 0.0`, `sheen: 0.35`, `sheenRoughness: 0.6`, `sheenColor` tinted slightly warmer than albedo.
  - **Glossy Eyes / Glass / Candy / Enamel:** `roughness: 0.05–0.15`, `clearcoat: 1.0`, `clearcoatRoughness: 0.05`, `ior: 1.5`.
  - **Stylized Metals (Gold, Brass, Chrome):** `metalness: 0.85–0.95`, `roughness: 0.22–0.38` (never pure mirror `0.0`—slightly brushed looks more tactile and expensive).
  - **Fabrics / Felt / Plush:** `roughness: 0.85–0.95`, `sheen: 0.7`, `sheenRoughness: 0.8`, paired with a procedural canvas bump/roughness weave texture.
- **Custom Shader Enhancements (`onBeforeCompile`):**
  - **Fresnel Rim Glow:** Inject a view-dependent Fresnel term (`pow(1.0 - max(dot(N, V), 0.0), 3.0)`) to wrap characters in a crisp, colored rim light that separates them from the background.
  - **Fake Subsurface Scattering (SSS):** For ears, noses, leaves, and lampshades, wrap diffuse lighting (`dot(N, L) * 0.5 + 0.5`) and tint the shadow terminator with a warm saturated hue (e.g., peach/orange for skin, bright emerald for foliage) so shadows never look muddy gray.
  - **Vertical Gradient Grounding:** Subtle world-space Y-gradient darkening near the bottom of props and characters to anchor them to the floor.

### 2.3 Cinematic Lighting Rig (Never Flat)
Every scene must use a **4-layer studio/cinematic lighting architecture**:

1. **Environment Map (`PMREMGenerator`):** Generate a soft studio environment using `RoomEnvironment` or a custom procedural gradient equirectangular canvas so metallic and clearcoat surfaces have realistic, soft-box specular highlights.
2. **Key Light (`DirectionalLight`):** Warm-tinted (`#fff4e0`), intensity `2.2–3.0`, positioned `35°–45°` off-camera and elevated.
   - Shadow map: `2048×2048` (or `4096×4096` for hero close-ups), tight frustum around the active stage (`left`/`right`/`top`/`bottom` fitted closely to prevent shadow aliasing), `shadow.bias = -0.0004`, `shadow.normalBias = 0.02`, `shadow.radius = 3.5`.
3. **Fill / Sky Bounce (`HemisphereLight`):** Cool sky tint (`#b8dcff`) + warm/colored ground bounce (`#ffdfc4` or matched to floor albedo), intensity `0.7–1.1`. Eliminates harsh black shadows.
4. **Rim / Back Light (`DirectionalLight` or `SpotLight`):** Cool cyan, electric magenta, or golden sunset tint positioned behind the subject to carve out a razor-sharp silhouette against the background.
5. **Practical Accent Lights (`PointLight` with `decay: 2`):** Local lights inside lamps, screens, campfires, or neon signs to cast colored pools of light onto nearby geometry.

### 2.4 Post-Processing Stack (`EffectComposer`)
Use `EffectComposer` with `HalfFloatType` render targets to preserve HDR color precision:

1. **`RenderPass`** — Base scene render.
2. **`GTAOPass` (or `SSAOPass`)** — Mandatory for premium quality. Adds soft ambient occlusion in crevices, under shoes, and where props meet surfaces. Keep radius small and subtle so it grounds objects without dirtying the colors.
3. **`UnrealBloomPass`** — High threshold (`0.92–1.05`), low strength (`0.18–0.32`), soft radius (`0.45`). Only emissive accents, specular glints, and magic particles should bloom—never the whole scene.
4. **`ShaderPass` (Custom Color Grade & Subtle Vignette)** — Adds a gentle `8–12%` edge vignette, micro film-grain (`0.015` opacity) to prevent gradient banding in MP4 compression, and slight contrast/saturation polish.
5. **`OutputPass`** — Applies `AgXToneMapping` and sRGB conversion cleanly at the end of the pipeline.

---

## 3. Character, Prop & Environment Modeling (Procedural Craftsmanship)

### 3.1 Anti-Primitive Rule (No Raw Box/Sphere Slop)
Raw `BoxGeometry` with sharp `90°` edges immediately looks like amateur WebGL. Every modeled asset must feel sculpted and tactile:

- **Rounded Everything:** Use `RoundedBoxGeometry` (`three/addons/geometries/RoundedBoxGeometry.js`), `ExtrudeGeometry` with `bevelEnabled: true` (`bevelThickness`, `bevelSize`, `bevelSegments: 4–6`), `LatheGeometry` for organic bodies/cups/lamps/trees, and `TubeGeometry` along `CatmullRomCurve3` for limbs, cables, hair strands, and pipes.
- **High Segment Counts:** Use **`32–64` radial segments** on spheres, cylinders, and lathes so silhouettes are silky smooth at `1080×1920`.
- **Proportion & Appeal:** Follow cartoon design ratios—slightly oversized heads (`1:2.5` to `1:3.5` head-to-body ratio), tapered limbs, chunky hands/feet for grounded readability, and clear asymmetry in hair, clothing, or accessories.

### 3.2 Expressive Character Anatomy & Rigging
Build every character as a clean, nested `THREE.Group` hierarchy so every part can animate independently:

`rootGroup → pelvisGroup → torsoGroup → neckGroup → headGroup`

- **Multi-Layered Eyes (The Soul of 3D Cartoons):**
  - Sclera sphere (warm off-white `#fdfbf7`, never pure `#ffffff`).
  - Recessed/curved iris disc with a procedurally painted radial gradient + fiber texture on an offscreen `HTMLCanvasElement`.
  - Pupil disc (animatable scale for excitement/focus).
  - Outer cornea dome (`MeshPhysicalMaterial`, `transparent: true`, `opacity: 0.15`, `clearcoat: 1.0`, `roughness: 0.02`) + **2 crisp emissive specular catchlight spheres** (one large primary, one tiny secondary) parented to the eye so they always sparkle.
  - Upper and lower curved eyelids (`SphereGeometry` partial theta) for smooth blinking and emotional squinting (happy, skeptical, surprised).
  - Floating/sculpted 3D eyebrows (`TubeGeometry` or `CapsuleGeometry`) for instant emotional readability.
- **Hands, Clothing & Secondary Details:** Add cuffs, collars, buttons, shoelaces, belt buckles, glasses, or backpacks. Even tiny bevelled details catch rim light and elevate the render from "demo" to "studio quality."

### 3.3 Procedural Canvas Textures (Zero Untextured Plastic)
Generate high-resolution (`512×512` to `1024×1024`) `THREE.CanvasTexture` maps procedurally at startup (`colorSpace = THREE.SRGBColorSpace` for albedo, linear for roughness/bump):

- **Subtle Surface Imperfection:** Overlay soft Perlin/simplex noise or painterly brush dabs onto roughness maps (`roughness: 0.4–0.7`) so light breaks up organically across flat surfaces.
- **Material-Specific Generators** (`textures/proceduralTextures.js`):
  - Stylized wood grain with soft knots and planks
  - Woven fabric / denim / knit patterns
  - Brushed metal / speckled ceramic / terrazzo
  - Soft radial gradients, polka dots, stripes, and graphic decals (stickers, posters, labels)
- Set `anisotropy = renderer.capabilities.getMaxAnisotropy()` on all floor and wall textures.

---

## 4. Scene Making, Composition & Environmental Storytelling

### 4.1 The 3-Plane Depth Architecture (`9:16` Vertical Cinema)
Never place a character in an empty void. Stage every scene like a miniature diorama with **3 distinct depth planes**:

1. **Foreground (Framing & Parallax):** Softly blurred or silhouetted elements near the camera edges (hanging leaves, desk corner, bokeh dust motes, blurred railing) that move faster during camera pans to create instant 3D parallax.
2. **Midground (Hero Stage):** The primary character(s), main interactive props, and hero furniture/terrain. Must sit cleanly inside the Reels **`996×1400` safe zone** (centered, avoiding the bottom `320px`, top `180px`, and right `120px` UI areas).
3. **Background (World & Atmosphere):** Stylized sky dome (`ShaderMaterial` with a 3-stop zenith/horizon/nadir gradient), volumetric-style layered clouds (clustered soft spheres with warm top/cool bottom shading), distant rolling hills or stylized city silhouettes, and `THREE.FogExp2` tinted to match the horizon color for atmospheric depth.

### 4.2 Environmental Storytelling & Micro-Props
Populate environments with story-driven micro-details using `THREE.InstancedMesh` where repeated:

- **Interior Scenes:** Baseboards, rugs with fringes, stacked books, steaming coffee mugs, framed wall art (procedural canvas drawings), power cords, plants in terracotta pots, floating dust motes catching a sunbeam.
- **Exterior Scenes:** Clustered grass blades (`InstancedMesh` swaying in vertex shader wind), pebbles, mossy rocks, stylized flowers, wooden fences, lanterns, drifting pollen/fireflies/snowflakes.
- **Grounding Rule:** Every object resting on a surface must have its bounding box bottom (`min.y`) mathematically aligned to the surface height—zero floating props, zero accidental clipping.

### 4.3 Color Harmony & Palette Discipline (`60-30-10`)
- **60% Dominant Environment:** Muted, harmonious mid-tones so the background never fights the hero.
- **30% Secondary Props & Architecture:** Complementary supporting hues.
- **10% Hero Focal Accents:** High-saturation pops (bright coral, electric teal, warm marigold) reserved for the character, key props, and emissive highlights.

---

## 5. Animation Physics & Camera Grammar

### 5.1 Motion Principles (Disney's 12 Principles in Code)
Linear interpolation (`lerp`) feels robotic. Build a dedicated `animation/motionMath.js` library with:

- **Spring Physics (Damped Harmonic Oscillator):** Analytical spring equations for bouncy pop-ins, head turns, and prop impacts (tunable stiffness and damping for natural overshoot and settle).
- **Volume-Preserving Squash & Stretch:** Whenever scaling vertically by `sy`, automatically set `sx = sz = 1 / Math.sqrt(sy)` so the character feels rubbery and alive rather than distorted.
- **Anticipation & Follow-Through:** Before jumping or moving forward, dip down/back for `4–6` frames. Give hair, ears, capes, ties, and antennas a `2–4` frame phase delay (`t - lag`) relative to the head/torso.
- **Living Idle Loops:** Layer continuous micro-motions:
  - Chest breathing (`sin(t * 2.2)`)
  - Subtle weight shifting & head micro-tilts
  - Natural blink cycles (quick close in `2` frames, hold `1` frame, open in `3` frames, every `2.5–4.5` seconds, occasionally double-blinking)
  - Eye darts (quick saccades between focal points)

### 5.2 Frame Feel
- **Default:** Smooth `60fps` (`fps = 60`) for ultra-fluid modern 3D motion graphics.
- **Optional Stylized Mode:** Stepped `24fps` "on twos" (quantizing character bone transforms to `12Hz` while keeping camera movement smooth at `60fps`) for Spider-Verse / stop-motion claymation energy when requested.

### 5.3 Camera Grammar (Vertical `9:16` Cinematography)
- **Focal Length:** `PerspectiveCamera` with `fov = 36–42` (`~50–65mm` cinematic lens equivalent). Avoid wide `60–75` FOV unless intentionally shooting a dramatic extreme close-up.
- **Camera Rig:** Parent the camera to a `cameraRig` group with separate controls for orbit, dolly, crane height, and subtle handheld breathing (Perlin/sin micro-drift of `±0.015` units).
- **Shot Choreography:** Structure every Reel into distinct beats (**Hook `0–2s` → Reveal/Action `2–8s` → Hero Climax/Payoff `8–14s` → Loop/Outro**) using smooth cubic-bezier or `CatmullRomCurve3` camera rails, punchy push-ins on beat drops, and clean match-cuts.

---

## 6. Audio, HUD & Typography

- **HUD Style & Saved Storybook Font:** Use **`"Fredoka", "Nunito", ui-rounded, sans-serif`** (`wght@500;600;700`, loaded in `index.html`) — warm, chunky, kid-storybook rounded typography — with `border-radius: 14px` (pills `999px`), thick `#ffd24c` warm accent borders, dark purple-tinted box backgrounds (`rgba(22, 18, 40, 0.92)`), and soft drop shadows kept strictly inside the `996×1400` safe zone.
- **3D Sprite Callout Labels:** Always render with `ctx.clearRect()`, `alphaTest: 0.45`, `depthWrite: false`, `depthTest: false`, `toneMapped: false`, and `renderOrder: 25` so `GTAOPass` and `AgXToneMapping` never leave dark rectangular corners around rounded labels.
- **Audio / SFX:** Tactile cartoon foley (soft pops, wooden clacks, rubbery boings, gentle whooshes on camera whips, ambient room tone/nature bed) layered over upbeat, warm instrumental tracks (`105–128 BPM`).

---

## 7. Strict Guardrails / Do-Not-Use

- **NO Token-Saving Shortcuts:** Never output partial code, `// TODO: add props`, or low-detail placeholder meshes. Write every vertex helper, texture generator, and animation curve in full.
- **NO Flat / Unlit Primitives:** Never drop raw `BoxGeometry` or `SphereGeometry` with `MeshBasicMaterial` into a scene. Always bevel, layer, texture, and light properly.
- **NO Pure Black (`#000000`) or Pure White (`#ffffff`):** Clamp darkest shadows to deep tinted tones (e.g., `#141224`) and brightest highlights to warm/cool off-whites (`#fcfaf5`) so lighting and bloom have headroom.
- **NO Floating or Intersecting Geometry:** Verify ground contact heights mathematically; use `GTAOPass`/`SSAOPass` and soft shadows to anchor every object.
- **NO Safe-Zone Violations:** Never place hero faces, key props, or HUD text in the bottom `320px`, top `180px`, or right `120px` Reels UI overlay zones.
- **NO Frame-Rate Dependent Physics:** Never use `Date.now()` or unseeded `Math.random()` inside the render loop. Use a seeded PRNG (e.g., Mulberry32) and deterministic `frameIndex / fps` time so every render is 100% reproducible.

---

## 8. PIXELDANCE Studio Integration Notes (Analysis)

Key technical details to keep in mind when wiring `3d-cartoon` into this repository (`Three.js r186` CDN import map):

1. **Import Map Paths (`three/addons/`):**
   - `three/addons/geometries/RoundedBoxGeometry.js`
   - `three/addons/environments/RoomEnvironment.js`
   - `three/addons/postprocessing/GTAOPass.js` (or `SSAOPass.js`)
   - `three/addons/postprocessing/UnrealBloomPass.js`
   - `three/addons/postprocessing/OutputPass.js`
2. **Renderer `antialias` Conflict:** The shared renderer in [main.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/main.js) is initialized with `antialias: false` for the pixel styles (`pixel-explainer`, `hd-variable-pixel`). Because `antialias` cannot be toggled on an existing WebGL context, `3d-cartoon` will need either a dedicated `antialias: true` canvas/renderer swap or an FXAA/SMAA post-processing pass when running inside the same page.
3. **Composer & Tone Mapping:** Ensure `EffectComposer` switches cleanly to `HalfFloatType` render targets + `AgXToneMapping` (`exposure: 1.08`) + `PCFSoftShadowMap` when `3d-cartoon` scenes are active, without affecting pixel scenes (`NoToneMapping` / `ACESFilmicToneMapping`).
4. **Safe-Zone Difference:** This style uses a taller top margin (`180px`) than `pixel_explainer_style.md` (`108px`). Keep HUD text strictly below `180px`, above `bottom: 320px`, and clear of `right: 120px`.
5. **Deterministic Export & HUD Parity:** Reuse the studio's locked `1080×1920`, `devicePixelRatio = 1`, `ctx.setTransform(1,0,0,1,0,0)` export loop, single composed CSS `transform` rule, `maxWidth` Canvas clamping, and split `TEXT α` / `BOX α` controls.
6. **Future Registration:** When ready to enable in the **NEW VIDEO STYLE** menu, add `3d-cartoon` to [pixelStyles.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/styles/pixelStyles.js) and `ALLOWED_STYLES` in [server.py](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/server.py).
