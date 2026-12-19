# Studio Variable Pixel Style (`studio_variable_pixel_style.md`)

Saved companion animation style blueprint alongside the original [pixel_explainer_style.md](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/docs/styles/pixel_explainer_style.md) cutaway style. Selected from the **NEW VIDEO STYLE** menu in the studio UI (style ID: `hd-variable-pixel` in [pixelStyles.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/styles/pixelStyles.js)).

Used when generating a **new scene from scratch code** — never as a post-process overlay on existing scenes.

---

## 1. Visual Identity & Comparison

| Dimension | Pixel Explainer (`pixel-explainer`) | HD Variable Pixel (`hd-variable-pixel`) |
| --- | --- | --- |
| **Pixel Grid** | Uniform screen-space `270×480` (`pixelSize = 4`) | Per-object UV pixel density: **256px hero / 128px mid / 64px bg** |
| **Textures** | `8×8` procedural pattern tint overlays | Procedural detail textures blended at **`textureOpacity: 0.5`** (`USE_MAP`) |
| **Shading & Color** | 3-band `MeshToonMaterial` + `NoToneMapping` | PBR `MeshStandardMaterial` + **`ACESFilmicToneMapping` (`exposure: 1.08`)** |
| **Quantization / Dither** | Post-process `4×4` Bayer shadows + `3×3` highlight dots | Per-shader `32`-level color quantization + `4×4` Bayer micro-dither (`0.032`) |
| **Outlines** | `RenderPixelatedPass` `1px` normal/depth ink edges | Bypassed (`RenderPass`) so variable object densities stay razor-sharp |
| **Effects & Smoke** | Box/pixel burst sprites | Volumetric 3D-noise **FBM billowing smoke/fire** + `1,200` deterministic ballistic debris shards + flickering `PointLight` |
| **Motion** | Stepped `15–20 FPS` mechanical quantization | Smooth **60 FPS** `THREE.MathUtils.smoothstep` & `CatmullRomCurve3` camera/vehicle tracks |
| **Best For** | Mechanical cutaways, retro VS battles, bold infographics | Realistic-yet-pixelated cinematic documentaries, dramatic weather lighting, crowd/architecture shots |

---

## 2. Core Implementation Modules

- **Style Registry:** [pixelStyles.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/styles/pixelStyles.js) (`STUDIO_VARIABLE_PIXEL_SPEC`, `PIXEL_STYLES`)
- **Materials & Volumetric Shaders:** [studioPixelMaterials.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/shaders/studioPixelMaterials.js) (`createVariablePixelMaterial`, `createVolumetricPlumeMaterial`)
- **Detailed World Builders:** [worldBuilders.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/builders/worldBuilders.js)
- **Timeline & Camera Director:** [timelineDirector.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/director/timelineDirector.js)
- **Reference Scene:** [minutes24Scene.js](file:///Users/abhiii/Documents/web_dev_draft/VIDEO%20SKILL/PIXEL%20REELS/src/scenes/minutes24Scene.js) (`useVariablePixelPipeline: true`)

---

## 3. Guardrails & Export Lock

- **Never use** rising orange-square wave effects or flat single-sphere explosions in this style.
- **Deterministic scrubbing/export:** Drive debris and crowd animation strictly from `clampedT` (not mutable `dt` accumulation) so scrubbing and video rendering stay frame-accurate.
- **Shader compatibility:** Always attach `detailMap` to `mat.map` (enabling `USE_MAP` / `vMapUv` in Three.js r186), use constant-branch `studioBayer4x4`, and set `customProgramCacheKey` per density/opacity pair.
- **Export lock:** `1080×1920`, `devicePixelRatio = 1`, `antialias: false`, `ACESFilmicToneMapping`.
- **From-scratch generation only:** When building a new video in this style, author its scene module with `createVariablePixelMaterial`, `createVolumetricPlumeMaterial`, smooth curves, and `useVariablePixelPipeline: true`. Do not fake it with a screen-space filter on top of another style.
