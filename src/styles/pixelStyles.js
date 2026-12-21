/**
 * Multi-Style Video Generator Registry
 *
 * Each style has an editable blueprint (.md) and its own configurable typography font.
 * Users can edit any style's blueprint code or font directly in the Studio UI.
 */

export const DEFAULT_PIXEL_STYLE_ID = "3d-cartoon";

export const STYLE_FONT_PRESETS = [
  { id: "inter", label: "Inter (Clean Modern)", css: '"Inter", -apple-system, sans-serif' },
  { id: "space-grotesk", label: "Space Grotesk (Editorial)", css: '"Space Grotesk", "Inter", sans-serif' },
  { id: "fredoka", label: "Fredoka (3D Cartoon)", css: '"Fredoka", "Nunito", ui-rounded, sans-serif' },
  { id: "press-start", label: "Press Start 2P (Pixel / Retro)", css: '"Press Start 2P", "Courier New", monospace' },
  { id: "bebas", label: "Bebas Neue (Bold Reel)", css: '"Bebas Neue", "Impact", sans-serif' },
  { id: "playfair", label: "Playfair Display (Documentary)", css: '"Playfair Display", Georgia, serif' },
  { id: "jetbrains", label: "JetBrains Mono (Terminal)", css: '"JetBrains Mono", ui-monospace, monospace' },
  { id: "syne", label: "Syne (Kinetic Poster)", css: '"Syne", "Inter", sans-serif' },
];

export const STUDIO_VARIABLE_PIXEL_SPEC = {
  densities: { hero: 256, midground: 128, background: 64 },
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
    id: "3d-cartoon",
    label: "3D Cartoon (AgX PBR)",
    badge: "3D_CARTOON.MD",
    blueprint: "docs/styles/3d_cartoon_style.md",
    font: '"Fredoka", "Nunito", ui-rounded, sans-serif',
    description: "Antialiased AgXToneMapping, MeshPhysicalMaterial, Fresnel/SSS, GTAOPass & Bloom.",
  },
  {
    id: "hd-variable-pixel",
    label: "HD Variable Pixel (Studio)",
    badge: "HD_STUDIO.MD",
    blueprint: "docs/styles/studio_variable_pixel_style.md",
    font: '"Space Grotesk", "Inter", sans-serif',
    description: "256/128/64 per-object density, 50% tex, ACESFilmic, FBM smoke & smooth 60fps.",
    spec: STUDIO_VARIABLE_PIXEL_SPEC,
  },
  {
    id: "pixel-explainer",
    label: "Pixel Explainer (3D Cutaway)",
    badge: "PIXEL_EXPLAINER.MD",
    blueprint: "docs/styles/pixel_explainer_style.md",
    font: '"Press Start 2P", "Courier New", monospace',
    description: "270×480 RenderPixelatedPass, 1px outlines, 3-band toon & Bayer dither.",
  },
  {
    id: "2d-explainer",
    label: "2D Explainer",
    badge: "2D_EXPLAINER.MD",
    blueprint: "docs/styles/2d_explainer_style.md",
    font: '"Space Grotesk", "Inter", sans-serif',
    description: "Flat vector-style 2D motion graphics & kinetic typography.",
  },
  {
    id: "2d-animation-infographic",
    label: "2D Infographic",
    badge: "2D_INFOGRAPHIC.MD",
    blueprint: "docs/styles/2d_animation_infographic_style.md",
    font: '"Bebas Neue", "Impact", sans-serif',
    description: "Data-driven animated charts, callouts, and editorial infographics.",
  },
  {
    id: "zelva-previs",
    label: "Zelva 3D Previs (Flow)",
    badge: "ZELVA_PREVIS.MD",
    blueprint: "docs/styles/zelva_previs_style.md",
    font: '"Space Grotesk", "Inter", sans-serif',
    description: "3D camera previs, locked BG proxies, dual-pass HUD/clean plates & FFmpeg handoff.",
  },
];

const STYLE_MAP = new Map(PIXEL_STYLES.map((s) => [s.id, { ...s }]));

export function getAllStyles() {
  return Array.from(STYLE_MAP.values());
}

export function upsertStyleDef(def) {
  if (!def || !def.id) return null;
  const prev = STYLE_MAP.get(def.id) || {};
  const merged = {
    id: def.id,
    label: def.label || prev.label || def.id,
    badge: def.badge || prev.badge || `${def.id.toUpperCase()}.MD`,
    blueprint: def.blueprint || prev.blueprint || `docs/styles/${def.id}_style.md`,
    font: def.font || prev.font || '"Inter", -apple-system, sans-serif',
    description: def.description || prev.description || "Custom editable video style blueprint.",
    ...(def.code !== undefined ? { code: def.code } : prev.code !== undefined ? { code: prev.code } : {}),
  };
  STYLE_MAP.set(def.id, merged);
  return merged;
}

export function isValidPixelStyleId(id) {
  return typeof id === "string" && STYLE_MAP.has(id);
}

export function getPixelStyleById(id) {
  return STYLE_MAP.get(id) || STYLE_MAP.get(DEFAULT_PIXEL_STYLE_ID);
}
