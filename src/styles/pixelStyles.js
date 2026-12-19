/**
 * PIXELDANCE Generation Style Registry
 *
 * Styles are used when generating a NEW video scene from scratch code
 * (sent to `/api/antigravity/start` alongside the matching `.md` blueprint).
 * They do NOT apply post-process overlays on top of existing scenes.
 *
 * Future draft blueprints (not yet wired until references are added):
 * - docs/styles/2d_animation_infographic_style.md
 * - docs/styles/2d_explainer_style.md
 */

export const DEFAULT_PIXEL_STYLE_ID = "pixel-explainer";

export const STUDIO_VARIABLE_PIXEL_SPEC = {
  densities: {
    hero: 256,
    midground: 128,
    background: 64,
  },
  textureOpacity: 0.5,
  quantizeLevels: 32,
  ditherStrength: 0.032,
  explosionMode: "volumetric-fbm-plus-ballistic-shards",
  forbiddenEffects: ["rising-orange-square-waves", "flat-single-sphere-explosions"],
  cameraMotion: "smooth-60fps-catmull-rom-and-smoothstep",
  toneMapping: "ACESFilmic",
  toneMappingExposure: 1.08,
};

export const PIXEL_STYLES = [
  {
    id: "pixel-explainer",
    label: "Pixel Explainer (3D Cutaway)",
    badge: "PIXEL_EXPLAINER.MD",
    blueprint: "docs/styles/pixel_explainer_style.md",
    description: "Original 270×480 RenderPixelatedPass, 1px outlines, 3-band toon & Bayer dither.",
  },
  {
    id: "hd-variable-pixel",
    label: "HD Variable Pixel (Studio)",
    badge: "HD_STUDIO.MD",
    blueprint: "docs/styles/studio_variable_pixel_style.md",
    description: "256/128/64 per-object density, 50% tex, ACESFilmic, FBM smoke & smooth 60fps.",
    spec: STUDIO_VARIABLE_PIXEL_SPEC,
  },
  {
    id: "3d-cartoon",
    label: "3D Cartoon (AgX PBR)",
    badge: "3D_CARTOON.MD",
    blueprint: "docs/styles/3d_cartoon_style.md",
    description: "Antialiased AgXToneMapping, MeshPhysicalMaterial, Fresnel/SSS, GTAOPass & Bloom.",
  },
];

const STYLE_MAP = new Map(PIXEL_STYLES.map((s) => [s.id, s]));

export function isValidPixelStyleId(id) {
  return typeof id === "string" && STYLE_MAP.has(id);
}

export function getPixelStyleById(id) {
  return STYLE_MAP.get(id) || STYLE_MAP.get(DEFAULT_PIXEL_STYLE_ID);
}
