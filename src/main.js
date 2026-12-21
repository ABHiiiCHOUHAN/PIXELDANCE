import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { RenderPixelatedPass } from "three/addons/postprocessing/RenderPixelatedPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  DEFAULT_SCENE_METADATA,
  PDPV_SCHEMA,
  slugifyProjectName,
  validatePdpvProject,
} from "./pdpv.js";
import { createPolarBearScene } from "./scenes/polarBearScene.js";
import { createOstrichEggScene } from "./scenes/ostrichEggScene.js";
import { createRoseLifeScene } from "./scenes/roseLifeScene.js";
import { createMinutes102Scene } from "./scenes/minutes102Scene.js";
import { createMinutes24Scene } from "./scenes/minutes24Scene.js";
import { initVolcanoCartoonReel } from "./reels/volcanoCartoon/volcanoCartoonMain.js";
import { initLaikaCartoonReel } from "./reels/laikaCartoon/laikaCartoonMain.js";
import { initTitanicReel } from "./scenes/titanic1912/titanicScene.js";
import { getBeatAtTime as getTitanicBeat } from "./scenes/titanic1912/hudOverlay.js";
import {
  DEFAULT_PIXEL_STYLE_ID,
  PIXEL_STYLES,
  STYLE_FONT_PRESETS,
  getAllStyles,
  getPixelStyleById,
  isValidPixelStyleId,
  upsertStyleDef,
} from "./styles/pixelStyles.js";

// ============================================================================
// Constants & Deterministic 120 BPM Master Timeline (Beats synced to Duration)
// ============================================================================
const STAGE_W = 1080;
const STAGE_H = 1920;
const PIXEL_SIZE = 4; // 1080x1920 / 4 = 270x480 low-res internal pixel buffer
let DURATION = 24.0;
const BPM = 120;
const BEAT_SEC = 60 / BPM; // 0.50s per beat

const PALETTE = {
  bgDark: 0x3b73b9,
  bgGrid: 0x1e3a6e,
  asphalt: 0x1b2333,
  asphaltDark: 0x121824,
  roadShoulder: 0x264c45,
  horizonCity: 0x23385c,
  reGreen: 0x1e5c3b,
  reTankGold: 0xffd24c,
  reLeather: 0x8a4b22,
  cbBlue: 0x1a4f9e,
  cbCrimson: 0xe6352b,
  chrome: 0xdceaf7,
  steelMuted: 0x5c7a99,
  steelLight: 0x8ca3ba,
  darkSkin: 0x161f2e,
  amber: 0xffb000,
  amberBright: 0xffd24c,
  coral: 0xff4d33,
  cyan: 0x2ce8f5,
  cloudWhite: 0xf4faff,
  obsidian: 0x0b0e14,
};

// ============================================================================
// DOM References & Individual Text Layer Toggles
// ============================================================================
const topicBannerEl = document.getElementById("topic-banner");
const telemetryPillEl = document.getElementById("telemetry-pill");
const scoreReStarsEl = document.getElementById("score-re-stars");
const scoreCbStarsEl = document.getElementById("score-cb-stars");
const rpmLadderEl = document.getElementById("rpm-ladder");
const canvas = document.getElementById("webgl-canvas");
const leaderSvg = document.getElementById("leader-svg");
const calloutLayer = document.getElementById("callout-layer");
const headlinePopEl = document.getElementById("headline-pop");
const voCaptionEl = document.getElementById("vo-caption");
const sleepBadgeEl = document.getElementById("sleep-badge");
const sleepIconEl = document.getElementById("sleep-icon");
const sleepWordEl = document.getElementById("sleep-word");
const sleepXEl = document.getElementById("sleep-x");
const speedPill = document.getElementById("speed-pill");
const speedLabel = document.getElementById("speed-label");
const bpmReadoutEl = document.getElementById("bpm-readout");
const beatDotEl = document.getElementById("beat-dot");
const rungEls = Array.from(document.querySelectorAll(".ladder-rung"));
const layerBtns = Array.from(document.querySelectorAll(".layer-btn"));
const toggleAllTextBtn = document.getElementById("toggle-all-text-btn");
const safeZoneBtn = document.getElementById("safe-zone-btn");
const safeZoneGuideEl = document.getElementById("safe-zone-guide");

const layerVisibility = {
  banner: true,
  speed: true,
  temp: true, // 8-bit RE vs HONDA scoreboard
  pop: true,
  sleep: true, // VS / SELECT badge
  ladder: true,
  callout: true,
  captions: true,
};

const TEXT_TRANSFORM_KEYS = ["banner", "speed", "temp", "pop", "sleep", "ladder", "callout", "captions"];
function createDefaultTextTransforms() {
  const out = {};
  for (const k of TEXT_TRANSFORM_KEYS) {
    out[k] = { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
  }
  return out;
}
const textTransforms = createDefaultTextTransforms();

const textTargetSelectEl = document.getElementById("text-target-select");
const selectedLayerNameEl = document.getElementById("selected-layer-name");
const textScaleSliderEl = document.getElementById("text-scale-slider");
const textXSliderEl = document.getElementById("text-x-slider");
const textYSliderEl = document.getElementById("text-y-slider");
const textOpacitySliderEl = document.getElementById("text-opacity-slider");
const boxOpacitySliderEl = document.getElementById("box-opacity-slider");
const textScaleValEl = document.getElementById("text-scale-val");
const textXValEl = document.getElementById("text-x-val");
const textYValEl = document.getElementById("text-y-val");
const textOpacityValEl = document.getElementById("text-opacity-val");
const boxOpacityValEl = document.getElementById("box-opacity-val");
const textResetBtnEl = document.getElementById("text-reset-btn");

const TEXT_TRANSFORM_ELEMENTS = {
  banner: topicBannerEl,
  speed: speedPill,
  temp: telemetryPillEl,
  pop: headlinePopEl,
  sleep: sleepBadgeEl,
  ladder: rpmLadderEl,
  callout: null, // Applied dynamically to .callout-box each frame
  captions: voCaptionEl,
};

function clampTextTransform(raw) {
  const scale = THREE.MathUtils.clamp(Number(raw?.scale ?? 1) || 1, 0.5, 2.0);
  const x = THREE.MathUtils.clamp(Number(raw?.x ?? 0) || 0, -45, 45);
  const y = THREE.MathUtils.clamp(Number(raw?.y ?? 0) || 0, -45, 45);
  const rawTextOp = raw?.textOpacity;
  const rawBoxOp = raw?.boxOpacity;
  const textOpacity = THREE.MathUtils.clamp(
    rawTextOp === undefined || rawTextOp === null || rawTextOp === "" ? 1 : Number(rawTextOp),
    0,
    1,
  );
  const boxOpacity = THREE.MathUtils.clamp(
    rawBoxOp === undefined || rawBoxOp === null || rawBoxOp === "" ? 1 : Number(rawBoxOp),
    0,
    1,
  );
  return {
    scale: Number(scale.toFixed(2)),
    x: Math.round(x),
    y: Math.round(y),
    textOpacity: Number.isFinite(textOpacity) ? Number(textOpacity.toFixed(2)) : 1,
    boxOpacity: Number.isFinite(boxOpacity) ? Number(boxOpacity.toFixed(2)) : 1,
  };
}

const TEXT_TRANSFORM_BASE = {
  banner: "translateX(-50%)",
  speed: "",
  temp: "",
  pop: "translateX(-50%)",
  sleep: "translate(-50%, -50%)",
  ladder: "",
  callout: "translate(-50%, -50%)",
  captions: "translateX(-50%)",
};

function applyTransformToElement(el, key) {
  if (!el) return;
  const tf = textTransforms[key] || { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
  const base = TEXT_TRANSFORM_BASE[key] || "";
  // Always clear individual translate/scale properties so CSS never multiplies base translate(-50%) by scale!
  el.style.translate = "";
  el.style.scale = "";
  const isDefaultPos = tf.scale === 1 && tf.x === 0 && tf.y === 0;
  if (isDefaultPos) {
    el.style.transform = "";
  } else {
    // Right-to-left order matches Canvas withTextTransform: scale around center -> base center offset -> stage % shift
    el.style.transform = `translate(${tf.x}cqw, ${tf.y}cqh) ${base} scale(${tf.scale})`.replace(/\s+/g, " ").trim();
  }
  el.style.setProperty("--hud-text-alpha", String(tf.textOpacity ?? 1));
  el.style.setProperty("--hud-box-alpha", String(tf.boxOpacity ?? 1));
}

const LAYER_DISPLAY_NAMES = {
  banner: "Banner (Title)",
  speed: "Status Pill",
  temp: "Scoreboard",
  pop: "Pop Chips",
  sleep: "VS / Badge",
  ladder: "Stage Ladder",
  callout: "Callout Box",
  captions: "Captions",
};

let inspectedLayerKey = "banner";

function applyInspectHighlight() {
  for (const k of TEXT_TRANSFORM_KEYS) {
    const el = k === "callout" ? calloutLayer.querySelector(".callout-box") : TEXT_TRANSFORM_ELEMENTS[k];
    if (!el) continue;
    const isSel = k === inspectedLayerKey;
    el.classList.toggle("is-inspect-selected", isSel);
    if (isSel) {
      el.setAttribute("data-inspect-label", LAYER_DISPLAY_NAMES[k] || k);
    } else {
      el.removeAttribute("data-inspect-label");
    }
  }
}

function selectInspectLayer(key, { switchTab = false } = {}) {
  if (!TEXT_TRANSFORM_KEYS.includes(key)) return;
  inspectedLayerKey = key;
  if (textTargetSelectEl) textTargetSelectEl.value = key;
  if (selectedLayerNameEl) selectedLayerNameEl.textContent = LAYER_DISPLAY_NAMES[key] || key;
  syncTextTransformControls();
  applyInspectHighlight();
  if (switchTab && typeof activateInspectorTab === "function") {
    activateInspectorTab("overlays");
  }
}

function applyAllTextTransforms() {
  for (const key of TEXT_TRANSFORM_KEYS) {
    if (key === "callout") {
      const box = calloutLayer.querySelector(".callout-box");
      if (box) applyTransformToElement(box, "callout");
    } else {
      applyTransformToElement(TEXT_TRANSFORM_ELEMENTS[key], key);
    }
  }
  applyInspectHighlight();
}

function syncTextTransformControls() {
  const key = textTargetSelectEl?.value || "banner";
  const tf = textTransforms[key] || { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
  if (textScaleSliderEl) textScaleSliderEl.value = String(tf.scale);
  if (textXSliderEl) textXSliderEl.value = String(tf.x);
  if (textYSliderEl) textYSliderEl.value = String(tf.y);
  if (textOpacitySliderEl) textOpacitySliderEl.value = String(tf.textOpacity ?? 1);
  if (boxOpacitySliderEl) boxOpacitySliderEl.value = String(tf.boxOpacity ?? 1);
  if (textScaleValEl) textScaleValEl.textContent = `${Math.round(tf.scale * 100)}%`;
  if (textXValEl) textXValEl.textContent = `${tf.x}%`;
  if (textYValEl) textYValEl.textContent = `${tf.y}%`;
  if (textOpacityValEl) textOpacityValEl.textContent = `${Math.round((tf.textOpacity ?? 1) * 100)}%`;
  if (boxOpacityValEl) boxOpacityValEl.textContent = `${Math.round((tf.boxOpacity ?? 1) * 100)}%`;
}

if (textTargetSelectEl) {
  textTargetSelectEl.addEventListener("change", () => {
    selectInspectLayer(textTargetSelectEl.value, { switchTab: false });
  });
}

// Direct click-to-inspect on any overlay inside the 9:16 stage
const stageFrameForInspect = document.getElementById("stage-frame");
if (stageFrameForInspect) {
  stageFrameForInspect.addEventListener("click", (e) => {
    if (document.body.classList.contains("clean-mode") || isRenderingVideo) return;
    const hitCallout = e.target.closest(".callout-box");
    if (hitCallout) {
      e.stopPropagation();
      selectInspectLayer("callout", { switchTab: true });
      return;
    }
    const hitLayer = e.target.closest("[data-hud-layer]");
    if (hitLayer && hitLayer.dataset.hudLayer) {
      e.stopPropagation();
      selectInspectLayer(hitLayer.dataset.hudLayer, { switchTab: true });
      return;
    }
    // Clicking empty canvas space clears the inspect outline
    inspectedLayerKey = null;
    if (selectedLayerNameEl) selectedLayerNameEl.textContent = "None (click preview)";
    applyInspectHighlight();
  });
}
const onTextTransformInput = () => {
  const key = textTargetSelectEl?.value || "banner";
  textTransforms[key] = clampTextTransform({
    scale: textScaleSliderEl?.value,
    x: textXSliderEl?.value,
    y: textYSliderEl?.value,
    textOpacity: textOpacitySliderEl?.value,
    boxOpacity: boxOpacitySliderEl?.value,
  });
  syncTextTransformControls();
applyInspectHighlight();
  applyAllTextTransforms();
  scheduleAutosave();
};
if (textScaleSliderEl) textScaleSliderEl.addEventListener("input", onTextTransformInput);
if (textXSliderEl) textXSliderEl.addEventListener("input", onTextTransformInput);
if (textYSliderEl) textYSliderEl.addEventListener("input", onTextTransformInput);
if (textOpacitySliderEl) textOpacitySliderEl.addEventListener("input", onTextTransformInput);
if (boxOpacitySliderEl) boxOpacitySliderEl.addEventListener("input", onTextTransformInput);
if (textResetBtnEl) {
  textResetBtnEl.addEventListener("click", () => {
    const key = textTargetSelectEl?.value || "banner";
    textTransforms[key] = { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
    syncTextTransformControls();
applyInspectHighlight();
    applyAllTextTransforms();
    scheduleAutosave();
  });
}
syncTextTransformControls();
applyInspectHighlight();

const playBtn = document.getElementById("play-btn");
const resetBtn = document.getElementById("reset-btn");
const scrubSlider = document.getElementById("scrub-slider");
const beatTicksEl = document.getElementById("beat-ticks");
const timeReadoutEl = document.getElementById("time-readout");
const audioBtn = document.getElementById("audio-btn");
const cleanBtn = document.getElementById("clean-btn");
const exitCleanBtn = document.getElementById("exit-clean-btn");
const resBtns = Array.from(document.querySelectorAll(".res-btn"));
const durBtns = Array.from(document.querySelectorAll(".dur-btn"));
const durationBadgeEl = document.getElementById("duration-badge");
const pixelStyleSelectEl = document.getElementById("pixel-style-select");
const pixelStyleBadgeEl = document.getElementById("pixel-style-badge");
const pixelStyleDescEl = document.getElementById("pixel-style-desc");
const editStyleCodeBtn = document.getElementById("edit-style-code-btn");
const newStyleBtn = document.getElementById("new-style-btn");
const newStyleForm = document.getElementById("new-style-form");
const newStyleNameInput = document.getElementById("new-style-name");
const createStyleConfirmBtn = document.getElementById("create-style-confirm");
const createStyleCancelBtn = document.getElementById("create-style-cancel");
const styleFontSelectEl = document.getElementById("style-font-select");
const styleCustomFontInputEl = document.getElementById("style-custom-font-input");

const LS_PIXEL_STYLE_KEY = "pixeldance_pixel_style_v1";
const LS_STYLE_FONTS_KEY = "pixeldance_style_fonts_v1";
const LS_STYLE_CODES_KEY = "pixeldance_style_codes_v1";

const styleFontsMap = (() => {
  try {
    const raw = localStorage.getItem(LS_STYLE_FONTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
})();

const styleCodesMap = (() => {
  try {
    const raw = localStorage.getItem(LS_STYLE_CODES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
})();

let selectedPixelStyle = (() => {
  try {
    const saved = localStorage.getItem(LS_PIXEL_STYLE_KEY);
    return isValidPixelStyleId(saved) ? saved : DEFAULT_PIXEL_STYLE_ID;
  } catch {
    return DEFAULT_PIXEL_STYLE_ID;
  }
})();
let selectedRenderRes = "1080p";
let scheduleAutosave = () => {};

function getActiveStyleFont(styleId = selectedPixelStyle) {
  const override = styleFontsMap[styleId];
  if (override && typeof override === "string" && override.trim()) return override.trim();
  const def = getPixelStyleById(styleId);
  return def.font || '"Inter", -apple-system, sans-serif';
}

function applyStageFont(fontFamily) {
  const hudLayerEl = document.getElementById("hud-layer");
  if (hudLayerEl && fontFamily) {
    hudLayerEl.style.setProperty("--stage-hud-font", fontFamily);
  }
}

function populateStyleSelect() {
  if (!pixelStyleSelectEl) return;
  pixelStyleSelectEl.replaceChildren();
  for (const styleDef of getAllStyles()) {
    const opt = document.createElement("option");
    opt.value = styleDef.id;
    opt.textContent = styleDef.label;
    pixelStyleSelectEl.appendChild(opt);
  }
}

function populateFontSelect() {
  if (!styleFontSelectEl) return;
  styleFontSelectEl.replaceChildren();
  for (const f of STYLE_FONT_PRESETS) {
    const opt = document.createElement("option");
    opt.value = f.css;
    opt.textContent = f.label;
    styleFontSelectEl.appendChild(opt);
  }
  const customOpt = document.createElement("option");
  customOpt.value = "__custom__";
  customOpt.textContent = "Custom font-family...";
  styleFontSelectEl.appendChild(customOpt);
}

function syncStyleFontUI() {
  const activeFont = getActiveStyleFont(selectedPixelStyle);
  applyStageFont(activeFont);
  if (!styleFontSelectEl) return;
  const matched = STYLE_FONT_PRESETS.find((f) => f.css === activeFont);
  if (matched) {
    styleFontSelectEl.value = matched.css;
    if (styleCustomFontInputEl) styleCustomFontInputEl.hidden = true;
  } else {
    styleFontSelectEl.value = "__custom__";
    if (styleCustomFontInputEl) {
      styleCustomFontInputEl.hidden = false;
      styleCustomFontInputEl.value = activeFont;
    }
  }
}

function syncPixelStyleUI() {
  const styleDef = getPixelStyleById(selectedPixelStyle);
  if (pixelStyleSelectEl && pixelStyleSelectEl.value !== selectedPixelStyle) {
    pixelStyleSelectEl.value = selectedPixelStyle;
  }
  if (pixelStyleBadgeEl) {
    pixelStyleBadgeEl.textContent = styleDef.badge;
  }
  if (pixelStyleDescEl) {
    pixelStyleDescEl.textContent = styleDef.description;
  }
  const pixelStyleInfoEl = document.getElementById("pixel-style-info");
  if (pixelStyleInfoEl) {
    pixelStyleInfoEl.setAttribute("title", `${styleDef.blueprint}: ${styleDef.description}`);
  }
  syncStyleFontUI();
}

function setPixelStyle(styleId, { persist = true } = {}) {
  selectedPixelStyle = isValidPixelStyleId(styleId) ? styleId : DEFAULT_PIXEL_STYLE_ID;
  syncPixelStyleUI();
  if (persist) {
    try {
      localStorage.setItem(LS_PIXEL_STYLE_KEY, selectedPixelStyle);
    } catch {
      // Ignore storage quota errors
    }
    scheduleAutosave();
  }
}

async function saveActiveStyleFont(fontCss) {
  const trimmed = String(fontCss || "").trim();
  if (!trimmed) return;
  styleFontsMap[selectedPixelStyle] = trimmed;
  upsertStyleDef({ id: selectedPixelStyle, font: trimmed });
  try {
    localStorage.setItem(LS_STYLE_FONTS_KEY, JSON.stringify(styleFontsMap));
  } catch {
    // Ignore storage errors
  }
  applyStageFont(trimmed);
  try {
    await fetch("/api/styles/save", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-PixelDance-Client": "1" },
      body: JSON.stringify({ id: selectedPixelStyle, font: trimmed }),
    });
  } catch {
    // Static fallback uses localStorage
  }
}

populateStyleSelect();
populateFontSelect();
syncPixelStyleUI();

if (pixelStyleSelectEl) {
  pixelStyleSelectEl.addEventListener("change", (e) => {
    if (isRenderingVideo) return;
    setPixelStyle(e.target.value, { persist: true });
    if (typeof codeEditorMode !== "undefined" && codeEditorMode === "style" && typeof openStyleCodeInEditor === "function") {
      openStyleCodeInEditor(selectedPixelStyle);
    }
  });
}

if (styleFontSelectEl) {
  styleFontSelectEl.addEventListener("change", (e) => {
    const val = e.target.value;
    if (val === "__custom__") {
      if (styleCustomFontInputEl) {
        styleCustomFontInputEl.hidden = false;
        styleCustomFontInputEl.value = getActiveStyleFont(selectedPixelStyle);
        styleCustomFontInputEl.focus();
      }
      return;
    }
    if (styleCustomFontInputEl) styleCustomFontInputEl.hidden = true;
    saveActiveStyleFont(val);
  });
}

if (styleCustomFontInputEl) {
  styleCustomFontInputEl.addEventListener("change", () => {
    saveActiveStyleFont(styleCustomFontInputEl.value);
  });
}

if (newStyleBtn && newStyleForm) {
  newStyleBtn.addEventListener("click", () => {
    newStyleForm.hidden = !newStyleForm.hidden;
    if (!newStyleForm.hidden && newStyleNameInput) {
      newStyleNameInput.value = "";
      newStyleNameInput.focus();
    }
  });
}
if (createStyleCancelBtn && newStyleForm) {
  createStyleCancelBtn.addEventListener("click", () => {
    newStyleForm.hidden = true;
  });
}
if (createStyleConfirmBtn && newStyleNameInput) {
  createStyleConfirmBtn.addEventListener("click", async () => {
    const label = newStyleNameInput.value.trim();
    if (!label) {
      newStyleNameInput.focus();
      return;
    }
    const id = slugifyProjectName(label);
    const blueprint = `docs/styles/${id}_style.md`;
    const starterCode = `# ${label} Style Blueprint\n\n- Aspect: 9:16 (1080x1920)\n- FPS: 60\n- Safe Zone: 996x1400\n- Visual Direction:\n  Describe camera, lighting, shaders, and motion here.\n`;
    upsertStyleDef({
      id,
      label,
      badge: `${id.toUpperCase()}.MD`,
      blueprint,
      font: getActiveStyleFont(selectedPixelStyle),
      code: starterCode,
    });
    styleCodesMap[id] = starterCode;
    try {
      localStorage.setItem(LS_STYLE_CODES_KEY, JSON.stringify(styleCodesMap));
    } catch {
      // Ignore
    }
    try {
      await fetch("/api/styles/save", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-PixelDance-Client": "1" },
        body: JSON.stringify({ id, label, font: getActiveStyleFont(selectedPixelStyle), code: starterCode }),
      });
    } catch {
      // Static fallback
    }
    newStyleForm.hidden = true;
    populateStyleSelect();
    setPixelStyle(id, { persist: true });
    if (typeof openStyleCodeInEditor === "function") {
      openStyleCodeInEditor(id);
    }
  });
}

(async () => {
  try {
    const resp = await fetch("/api/styles/list");
    if (!resp.ok) return;
    const data = await resp.json();
    if (data?.ok && data.styles) {
      for (const [sid, s] of Object.entries(data.styles)) {
        upsertStyleDef({
          id: sid,
          label: s.label,
          blueprint: s.blueprint,
          font: s.font || undefined,
          code: s.code,
        });
        if (s.font) styleFontsMap[sid] = s.font;
        if (typeof s.code === "string") styleCodesMap[sid] = s.code;
      }
      populateStyleSelect();
      syncPixelStyleUI();
    }
  } catch {
    // Offline/static mode uses built-in styles + localStorage
  }
})();
for (const rb of resBtns) {
  rb.addEventListener("click", () => {
    if (isRenderingVideo) return;
    selectedRenderRes = rb.dataset.res || "1080p";
    for (const b of resBtns) b.classList.toggle("is-active", b === rb);
    scheduleAutosave();
  });
}
const exportModeBtns = Array.from(document.querySelectorAll(".export-mode-btn"));
const ffmpegModeBtn = document.getElementById("ffmpeg-mode-btn");
const LS_EXPORT_MODE_KEY = "pixeldance_export_mode_v1";
let selectedExportMode = (() => {
  try {
    const saved = localStorage.getItem(LS_EXPORT_MODE_KEY);
    return saved === "browser" || saved === "ffmpeg" ? saved : "ffmpeg";
  } catch {
    return "ffmpeg";
  }
})();
let serverFfmpegAvailable = false;

function syncExportModeUI() {
  for (const btn of exportModeBtns) {
    btn.classList.toggle("is-active", btn.dataset.exportMode === selectedExportMode);
  }
  if (ffmpegModeBtn) {
    ffmpegModeBtn.classList.toggle("is-unavailable", !serverFfmpegAvailable);
    ffmpegModeBtn.title = serverFfmpegAvailable
      ? "PNG Sequence + Local FFmpeg H.264 MP4"
      : "FFmpeg not installed — run: brew install ffmpeg && restart server.py";
  }
}

for (const btn of exportModeBtns) {
  btn.addEventListener("click", () => {
    if (isRenderingVideo) return;
    selectedExportMode = btn.dataset.exportMode === "ffmpeg" ? "ffmpeg" : "browser";
    try {
      localStorage.setItem(LS_EXPORT_MODE_KEY, selectedExportMode);
    } catch {
      // Ignore storage errors
    }
    syncExportModeUI();
  });
}

(async () => {
  try {
    const resp = await fetch("/api/export/capabilities");
    if (resp.ok) {
      const data = await resp.json();
      serverFfmpegAvailable = Boolean(data.ffmpegAvailable);
      if (!serverFfmpegAvailable && selectedExportMode === "ffmpeg") {
        selectedExportMode = "browser";
      }
    }
  } catch {
    serverFfmpegAvailable = false;
    selectedExportMode = "browser";
  }
  syncExportModeUI();
})();

const renderBtn = document.getElementById("render-btn");
const renderOverlay = document.getElementById("render-overlay");
const renderStatus = document.getElementById("render-status");
const renderBarFill = document.getElementById("render-bar-fill");
const renderMeta = document.getElementById("render-meta");
const cancelRenderBtn = document.getElementById("cancel-render-btn");

function renderBeatTicks() {
  beatTicksEl.replaceChildren();
  const totalBeats = Math.max(1, Math.round(DURATION / BEAT_SEC));
  scrubSlider.max = String(DURATION);
  if (durationBadgeEl) {
    durationBadgeEl.textContent = `${Math.round(DURATION)}S · ${totalBeats}B`;
  }
  for (const db of durBtns) {
    db.classList.toggle("is-active", Number(db.dataset.dur) === Math.round(DURATION));
  }
  for (let b = 0; b <= totalBeats; b++) {
    const tick = document.createElement("span");
    tick.className = b % 4 === 0 ? "beat-tick major" : "beat-tick";
    tick.style.left = `${(b / totalBeats) * 100}%`;
    beatTicksEl.appendChild(tick);
  }
}
renderBeatTicks();

function scaleCueArray(list, ratio) {
  if (!Array.isArray(list)) return;
  for (const cue of list) {
    cue.start = Number((cue.start * ratio).toFixed(3));
    cue.end = Number((cue.end * ratio).toFixed(3));
  }
}

function setProjectDuration(newSec) {
  const targetSec = Math.max(5, Math.min(60, Number(newSec) || 20));
  const oldSec = DURATION || 20;
  if (Math.abs(targetSec - oldSec) < 0.01) return;
  const ratio = targetSec / oldSec;
  DURATION = targetSec;
  scaleCueArray(VOICEOVER_CUES, ratio);
  scaleCueArray(POP_CUES, ratio);
  scaleCueArray(CALLOUT_CUES, ratio);
  if (activeSceneMeta && Array.isArray(activeSceneMeta.timelineSegments)) {
    scaleCueArray(activeSceneMeta.timelineSegments, ratio);
  }
  currentTime = Math.min(DURATION - 0.01, currentTime * ratio);
  lastStepIdx = -1;
  renderBeatTicks();
  updateSceneAtTime(currentTime, false);
  scheduleAutosave();
}

for (const db of durBtns) {
  db.addEventListener("click", () => {
    if (isRenderingVideo) return;
    setProjectDuration(Number(db.dataset.dur));
  });
}

// ============================================================================
// 120 BPM Arcade Chiptune Groove + Story-Synced SFX Synthesizer (16th Grid)
// ============================================================================
const STEP_SEC = BEAT_SEC / 4; // 0.125s per 16th-note (80 steps in 10.0s)
let audioEnabled = true;
let audioUserMuted = false;
let audioCtx = null;
let noiseBuffer = null;
let masterGain = null;
let audioDest = null;

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    masterGain.connect(audioCtx.destination);
    if (audioCtx.createMediaStreamDestination) {
      audioDest = audioCtx.createMediaStreamDestination();
      masterGain.connect(audioDest);
    }

    const len = Math.floor(audioCtx.sampleRate * 0.45);
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const ch = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
  }
  if (audioCtx && audioCtx.state === "suspended" && !audioUserMuted) {
    audioCtx.resume();
  }
}

function playTone({
  freq,
  endFreq = null,
  type = "square",
  dur = 0.1,
  vol = 0.12,
  delay = 0,
  filterFreq = null,
}) {
  if (!audioCtx || audioCtx.state !== "running" || !masterGain) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  if (filterFreq) {
    const flt = audioCtx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(filterFreq, t0);
    osc.connect(flt);
    flt.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function playNoise({
  dur = 0.08,
  vol = 0.08,
  filterType = "bandpass",
  freq = 3000,
  endFreq = null,
  q = 1.5,
  delay = 0,
}) {
  if (!audioCtx || audioCtx.state !== "running" || !noiseBuffer || !masterGain) return;
  const t0 = audioCtx.currentTime + delay;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;

  const flt = audioCtx.createBiquadFilter();
  flt.type = filterType;
  flt.frequency.setValueAtTime(freq, t0);
  if (endFreq !== null) {
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + dur);
  }
  flt.Q.value = q;

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(flt);
  flt.connect(g);
  g.connect(masterGain);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

// High-energy 16-bit Arcade VS Chiptune Frequencies (E minor / G major)
const BASS_LINE = [
  164.81, 0, 164.81, 0, 196.0, 0, 220.0, 0,
  246.94, 0, 220.0, 0, 196.0, 0, 146.83, 0,
];
const MELODY_VS = [
  659.25, 0, 783.99, 0, 987.77, 0, 783.99, 659.25,
  587.33, 0, 659.25, 0, 783.99, 987.77, 1318.51, 0,
];
const MELODY_POWER = [
  659.25, 987.77, 783.99, 987.77, 880.0, 1174.66, 987.77, 783.99,
  659.25, 987.77, 1046.5, 1318.51, 1174.66, 1318.51, 1567.98, 0,
];
const MELODY_RACE = [
  783.99, 0, 987.77, 1174.66, 1318.51, 0, 1174.66, 987.77,
  880.0, 0, 1046.5, 1318.51, 1567.98, 0, 1318.51, 0,
];
const MELODY_FINALE = [
  659.25, 783.99, 987.77, 1318.51, 1174.66, 987.77, 1046.5, 1318.51,
  1567.98, 0, 1318.51, 0, 1567.98, 1975.53, 2093.0, 0,
];

function triggerStepAudio(stepIdx0) {
  if (!audioEnabled || audioUserMuted || !audioCtx || audioCtx.state !== "running") return;

  const stepInBar = stepIdx0 % 16;
  const beatInBar = Math.floor(stepInBar / 4);
  const subStep = stepInBar % 4;
  const t = stepIdx0 * STEP_SEC;

  // 1. 4/4 Arcade Chiptune Drums
  if (subStep === 0 && (beatInBar === 0 || beatInBar === 2)) {
    playTone({ freq: 150, endFreq: 42, type: "sine", dur: 0.13, vol: 0.24 });
    playTone({ freq: 245, endFreq: 68, type: "triangle", dur: 0.05, vol: 0.1 });
  }
  if (subStep === 0 && (beatInBar === 1 || beatInBar === 3)) {
    playNoise({ dur: 0.11, vol: 0.12, filterType: "highpass", freq: 1450, q: 0.8 });
    playTone({ freq: 215, endFreq: 92, type: "triangle", dur: 0.07, vol: 0.11 });
  }
  if (subStep === 2) {
    playNoise({ dur: 0.035, vol: 0.055, filterType: "highpass", freq: 6500, q: 1.2 });
  } else if (subStep === 3 && beatInBar === 3) {
    playNoise({ dur: 0.025, vol: 0.035, filterType: "highpass", freq: 7200, q: 1.2 });
  }

  // 2. Driving 8-Bit Bassline
  const bassFreq = BASS_LINE[stepInBar];
  if (bassFreq > 0) {
    playTone({
      freq: bassFreq,
      type: "sawtooth",
      dur: 0.16,
      vol: 0.085,
      filterFreq: 680,
    });
  }

  // 3. Round-Reactive Chiptune Lead
  let arpTable = MELODY_VS;
  let arpWave = "square";
  let arpVol = 0.042;
  if (t >= 1.5 && t < 4.5) {
    arpTable = MELODY_POWER;
    arpVol = 0.045;
  } else if (t >= 4.5 && t < 8.0) {
    arpTable = MELODY_RACE;
    arpWave = "triangle";
    arpVol = 0.065;
  } else if (t >= 8.0) {
    arpTable = MELODY_FINALE;
    arpVol = 0.05;
  }

  const melFreq = arpTable[stepInBar];
  if (melFreq > 0) {
    playTone({
      freq: melFreq,
      type: arpWave,
      dur: 0.1,
      vol: arpVol,
      filterFreq: 2800,
    });
  }

  // 4. Story-Synced Arcade & Bike Foley SFX
  // Step 0 (0.00s): Arcade Coin Insert + Heavy Engine Rev
  if (stepIdx0 === 0) {
    playTone({ freq: 987.77, type: "square", dur: 0.08, vol: 0.12 });
    playTone({ freq: 1318.51, type: "square", dur: 0.22, vol: 0.13, delay: 0.07 });
    playTone({ freq: 62, endFreq: 138, type: "sawtooth", dur: 0.42, vol: 0.11, delay: 0.05, filterFreq: 420 });
  }
  // Step 4 (0.50s): VS FIGHT! Slam + Engine Blip
  if (stepIdx0 === 4) {
    playTone({ freq: 185, endFreq: 55, type: "sawtooth", dur: 0.18, vol: 0.14, filterFreq: 850 });
    playTone({ freq: 92, endFreq: 175, type: "sawtooth", dur: 0.22, vol: 0.09, delay: 0.06, filterFreq: 520 });
  }
  // Step 12 (1.50s): Round 1 Power — 8-Bit Power-Up Chime
  if (stepIdx0 === 12) {
    playTone({ freq: 523.25, type: "square", dur: 0.08, vol: 0.09 });
    playTone({ freq: 659.25, type: "square", dur: 0.08, vol: 0.09, delay: 0.06 });
    playTone({ freq: 783.99, type: "square", dur: 0.08, vol: 0.09, delay: 0.12 });
    playTone({ freq: 1046.5, type: "square", dur: 0.18, vol: 0.11, delay: 0.18 });
  }
  // Step 24 (3.00s): Round 2 Weight — Heavy Thud (Classic 350 195 kg)
  if (stepIdx0 === 24) {
    playTone({ freq: 120, endFreq: 36, type: "sine", dur: 0.22, vol: 0.22 });
    playNoise({ dur: 0.14, vol: 0.14, filterType: "lowpass", freq: 600, q: 1.0 });
  }
  // Step 28 (3.50s): Round 2 Weight — Light Spring Bounce (CB350 181-186 kg)
  if (stepIdx0 === 28) {
    playTone({ freq: 240, endFreq: 560, type: "triangle", dur: 0.14, vol: 0.13 });
    playTone({ freq: 560, endFreq: 380, type: "sine", dur: 0.1, vol: 0.09, delay: 0.1 });
  }
  // Step 36 (4.50s): Round 3 Mileage — Retro Turbo Swoosh
  if (stepIdx0 === 36) {
    playNoise({ dur: 0.26, vol: 0.13, filterType: "bandpass", freq: 500, endFreq: 4200, q: 1.6 });
    playTone({ freq: 330, endFreq: 880, type: "sawtooth", dur: 0.22, vol: 0.08, filterFreq: 1600 });
  }
  // Steps 40, 42, 44, 46 (5.00s - 5.75s): Fuel Beep Ticks on RE fuel bar drop
  if (stepIdx0 === 40 || stepIdx0 === 42 || stepIdx0 === 44 || stepIdx0 === 46) {
    playTone({ freq: 980, endFreq: 760, type: "square", dur: 0.055, vol: 0.065 });
  }
  // Steps 51, 54, 57, 60 (6.375s - 7.50s): Round 4 Tech — Rapid Item-Collect Chimes
  if (stepIdx0 === 51 || stepIdx0 === 54 || stepIdx0 === 57 || stepIdx0 === 60) {
    const base = 783.99 + ((stepIdx0 - 51) / 3) * 180;
    playTone({ freq: base, type: "square", dur: 0.06, vol: 0.085 });
    playTone({ freq: base * 1.5, type: "triangle", dur: 0.11, vol: 0.09, delay: 0.05 });
  }
  // Steps 64, 66, 68 (8.00s - 8.50s): Final Round Price — Coin Stack Clinks
  if (stepIdx0 === 64 || stepIdx0 === 66 || stepIdx0 === 68) {
    playTone({ freq: 1318.51, type: "square", dur: 0.05, vol: 0.075 });
    playTone({ freq: 1760.0, type: "triangle", dur: 0.09, vol: 0.08, delay: 0.04 });
  }
  // Scoreboard Star Earned Dings (2.50s, 4.25s, 6.00s, 7.75s, 8.75s)
  if ([20, 34, 48, 62, 70].includes(stepIdx0)) {
    playTone({ freq: 1174.66, type: "triangle", dur: 0.09, vol: 0.1 });
    playTone({ freq: 1567.98, type: "square", dur: 0.14, vol: 0.07, delay: 0.05 });
  }
  // Step 72 (9.00s): Arcade Victory Fanfare
  if (stepIdx0 === 72) {
    playTone({ freq: 523.25, type: "square", dur: 0.09, vol: 0.1 });
    playTone({ freq: 659.25, type: "square", dur: 0.09, vol: 0.1, delay: 0.08 });
    playTone({ freq: 783.99, type: "square", dur: 0.09, vol: 0.1, delay: 0.16 });
    playTone({ freq: 1046.5, type: "square", dur: 0.32, vol: 0.12, delay: 0.24 });
    playTone({ freq: 1318.51, type: "triangle", dur: 0.32, vol: 0.1, delay: 0.24 });
  }
  // Subtle cursor toggle blip on Beat 19.5 / 20
  if (stepIdx0 === 75 || stepIdx0 === 78) {
    playTone({ freq: 1480, type: "square", dur: 0.035, vol: 0.045 });
  }
}

// ============================================================================
// Renderer, Scene, Camera & Pixelation Post-Processing Pipeline
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(STAGE_W, STAGE_H, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

let exportFrameIndex = 0;
let isWebglContextLost = false;
const boundContextLossCanvases = new WeakSet();

function attachContextLossHandlers(targetCanvas) {
  if (!targetCanvas || boundContextLossCanvases.has(targetCanvas)) return;
  boundContextLossCanvases.add(targetCanvas);
  targetCanvas.addEventListener("webglcontextlost", (ev) => {
    ev.preventDefault();
    isWebglContextLost = true;
    console.warn(`[PIXELDANCE] webglcontextlost at exportFrameIndex=${exportFrameIndex}`);
    if (isRenderingVideo && renderStatus) {
      renderStatus.textContent = `WebGL context lost at frame ${exportFrameIndex} — waiting to restore...`;
    }
  });
  targetCanvas.addEventListener("webglcontextrestored", () => {
    isWebglContextLost = false;
    console.info(`[PIXELDANCE] webglcontextrestored — resuming from frame ${exportFrameIndex}`);
    if (isRenderingVideo && renderStatus) {
      renderStatus.textContent = `Context restored — resuming export...`;
    }
  });
}
attachContextLossHandlers(canvas);

const scene = new THREE.Scene();

function createArcadeSkyTexture(w = 270, h = 480) {
  const data = new Uint8Array(w * h * 4);
  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  // Crisp 5-band Bayer-dithered 16-bit Arcade Highway Sky (horizon -> zenith)
  const skyBands = [
    [216, 236, 255], // bright icy horizon mist
    [128, 198, 245], // light sky cyan-blue
    [59, 115, 185],  // arcade cobalt blue
    [38, 76, 144],   // upper dusk blue
    [22, 44, 96],    // deep arcade zenith
  ];

  const setPixel = (x, y, r, g, b) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 4;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  };

  for (let y = 0; y < h; y++) {
    const tSky = y / (h - 1);
    const scaled = tSky * (skyBands.length - 1);
    const bandA = Math.min(skyBands.length - 1, Math.floor(scaled));
    const bandB = Math.min(skyBands.length - 1, bandA + 1);
    const frac = scaled - bandA;
    const bRow = bayer4[y & 3];
    for (let x = 0; x < w; x++) {
      const dither = bRow[x & 3] / 16.0;
      const col = frac > dither ? skyBands[bandB] : skyBands[bandA];
      setPixel(x, y, col[0], col[1], col[2]);
    }
  }

  // Pixel Arcade Sun Halo (upper-left sky)
  const sunX = 62;
  const sunY = 392;
  for (let dy = -16; dy <= 16; dy++) {
    for (let dx = -16; dx <= 16; dx++) {
      const dist = Math.hypot(dx, dy);
      const px = sunX + dx;
      const py = sunY + dy;
      if (dist <= 7.5) {
        setPixel(px, py, 255, 240, 175);
      } else if (dist <= 14.5) {
        const dither = bayer4[py & 3][px & 3] / 16.0;
        if (1 - (dist - 7.5) / 7.0 > dither) {
          setPixel(px, py, 255, 210, 140);
        }
      }
    }
  }

  // Pixel Clouds
  const drawPixelCloud = (cx, cy, rx, ry) => {
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const nx = dx / rx;
        const ny = dy / ry;
        const bump = Math.sin(nx * 3.2) * 0.16;
        if (nx * nx + (ny - bump) * (ny - bump) <= 1.0) {
          const px = cx + dx;
          const py = cy + dy;
          if (dy < -Math.floor(ry * 0.25)) {
            const dither = bayer4[py & 3][px & 3] / 16.0;
            if (dither > 0.35) setPixel(px, py, 195, 224, 252);
          } else {
            setPixel(px, py, 245, 250, 255);
          }
        }
      }
    }
  };
  drawPixelCloud(204, 366, 30, 10);
  drawPixelCloud(114, 332, 24, 8);
  drawPixelCloud(226, 286, 20, 7);

  // Subtle Arcade Stars in Zenith
  let seed = 3501;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let s = 0; s < 22; s++) {
    const sx = Math.floor(10 + rand() * (w - 20));
    const sy = Math.floor(380 + rand() * (h - 390));
    setPixel(sx, sy, 255, 244, 196);
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const defaultArcadeSkyTex = createArcadeSkyTexture();
scene.background = defaultArcadeSkyTex;

// Procedural Nearest-Neighbor Pixel Pattern Textures (Dither, Halftone, Stipple)
function createPixelPatternTexture(size, drawFn, repeat = 4) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const shade = drawFn(x, y, size);
      const i = (y * size + x) * 4;
      data[i] = shade;
      data[i + 1] = shade;
      data[i + 2] = shade;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const texDitherMetal = createPixelPatternTexture(
  8,
  (x, y) => ((x + y) % 2 === 0 ? 255 : x % 4 === 0 && y % 4 === 0 ? 216 : 240),
  3,
);

const texHalftoneFuel = createPixelPatternTexture(
  8,
  (x, y) => {
    const dx = (x % 4) - 1.5;
    const dy = (y % 4) - 1.5;
    return dx * dx + dy * dy < 1.2 ? 255 : 210;
  },
  3,
);

const texStippleAsphalt = createPixelPatternTexture(
  8,
  (x, y) => ((x % 4 === 1 && y % 4 === 1) || (x % 4 === 3 && y % 4 === 3) ? 198 : 255),
  6,
);

const camera = new THREE.PerspectiveCamera(26, STAGE_W / STAGE_H, 0.1, 900);

// 3-Band Stepped Toon Gradient Map (Shadow 0.45, Midtone 0.85, Highlight 1.0)
const toonSteps = new Uint8Array([115, 217, 255]);
const toonGradientMap = new THREE.DataTexture(toonSteps, 3, 1, THREE.RedFormat);
toonGradientMap.minFilter = THREE.NearestFilter;
toonGradientMap.magFilter = THREE.NearestFilter;
toonGradientMap.generateMipmaps = false;
toonGradientMap.needsUpdate = true;

function makeToonMat(colorHex, extra = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: toonGradientMap,
    map: texDitherMetal,
    ...extra,
  });
}

// Lights tuned for crisp cel-shaded scenes & dynamic per-clip weather mood overrides
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b5880, 1.35);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.25);
keyLight.position.set(4.5, 8.0, 6.0);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8be9ff, 0.9);
rimLight.position.set(-5.5, 3.5, -4.0);
scene.add(rimLight);

const bikeRoot = new THREE.Group();
scene.add(bikeRoot);

const actionPointLight = new THREE.PointLight(PALETTE.amber, 0, 5.5, 1.4);
bikeRoot.add(actionPointLight);

// Composer: RenderPass (variable pixel pipeline) OR RenderPixelatedPass (retro cutaway) -> Bayer -> OutputPass
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(STAGE_W, STAGE_H);

const renderPass = new RenderPass(scene, camera);
renderPass.enabled = false;
composer.addPass(renderPass);

const pixelatedPass = new RenderPixelatedPass(PIXEL_SIZE, scene, camera);
pixelatedPass.normalEdgeStrength = 0.46;
pixelatedPass.depthEdgeStrength = 0.68;
composer.addPass(pixelatedPass);

const BayerDitherShader = {
  uniforms: {
    tDiffuse: { value: null },
    uFade: { value: 0.0 },
    uPixelSize: { value: PIXEL_SIZE },
    uBgColor: { value: new THREE.Color(PALETTE.bgDark) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFade;
    uniform float uPixelSize;
    uniform vec3 uBgColor;
    varying vec2 vUv;

    float bayer4x4(vec2 p) {
      int x = int(mod(p.x, 4.0));
      int y = int(mod(p.y, 4.0));
      int idx = y * 4 + x;
      if (idx == 0) return 0.0 / 16.0;
      if (idx == 1) return 8.0 / 16.0;
      if (idx == 2) return 2.0 / 16.0;
      if (idx == 3) return 10.0 / 16.0;
      if (idx == 4) return 12.0 / 16.0;
      if (idx == 5) return 4.0 / 16.0;
      if (idx == 6) return 14.0 / 16.0;
      if (idx == 7) return 6.0 / 16.0;
      if (idx == 8) return 3.0 / 16.0;
      if (idx == 9) return 11.0 / 16.0;
      if (idx == 10) return 1.0 / 16.0;
      if (idx == 11) return 9.0 / 16.0;
      if (idx == 12) return 15.0 / 16.0;
      if (idx == 13) return 7.0 / 16.0;
      if (idx == 14) return 13.0 / 16.0;
      return 5.0 / 16.0;
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec2 pixCoord = floor(gl_FragCoord.xy / uPixelSize);
      float threshold = bayer4x4(pixCoord);

      if (uFade > 0.001 && uFade > threshold) {
        gl_FragColor = vec4(uBgColor, 1.0);
        return;
      }

      float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = tex.rgb;

      if (luma > 0.08 && luma < 0.34) {
        float ditherMask = step(threshold, 0.42);
        col = mix(col * 0.88, col * 1.07, ditherMask);
      } else if (luma > 0.86) {
        vec2 cell = mod(pixCoord, 3.0);
        float dotHit = step(length(cell - vec2(1.0)), 0.82);
        col = mix(col * 0.96, min(vec3(1.0), col * 1.05), dotHit);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const bayerPass = new ShaderPass(BayerDitherShader);
composer.addPass(bayerPass);
composer.addPass(new OutputPass());

// ============================================================================
// Detailed Multi-Part 3D Pixel Motorcycle Sculpt Builder
// ============================================================================
function buildPixelMotorcycle({ isClassic = true, scale = 0.72 } = {}) {
  const root = new THREE.Group();
  const chassis = new THREE.Group(); // Allows suspension bounce / rev vibration without sinking tires
  root.add(chassis);

  const tireMat = makeToonMat(PALETTE.obsidian, { map: texStippleAsphalt });
  const rimMat = makeToonMat(isClassic ? PALETTE.chrome : PALETTE.darkSkin);
  const spokeMat = makeToonMat(isClassic ? PALETTE.chrome : PALETTE.steelLight);
  const frameMat = makeToonMat(PALETTE.darkSkin);
  const chromeMat = makeToonMat(PALETTE.chrome);
  const tankMat = makeToonMat(isClassic ? PALETTE.reGreen : PALETTE.cbBlue, {
    map: texHalftoneFuel,
  });
  const stripeMat = makeToonMat(isClassic ? PALETTE.reTankGold : PALETTE.cbCrimson);
  const seatMat = makeToonMat(isClassic ? PALETTE.reLeather : PALETTE.darkSkin);
  const engineBlockMat = makeToonMat(isClassic ? PALETTE.steelLight : PALETTE.steelMuted);
  const engineGlowMat = makeToonMat(PALETTE.coral, {
    emissive: new THREE.Color(PALETTE.amber),
    emissiveIntensity: 0.0,
  });
  const lampLensMat = new THREE.MeshBasicMaterial({
    color: isClassic ? 0xffe49e : 0xbcf8ff,
  });
  const discMat = makeToonMat(PALETTE.chrome);
  const caliperMat = makeToonMat(PALETTE.amber, {
    emissive: new THREE.Color(PALETTE.cyan),
    emissiveIntensity: 0.0,
  });

  // 1. Wheels (Radius 0.26 -> centered at y = 0.26 so bottom touches y = 0.00 cleanly)
  const wheels = [];
  const wheelXs = [-0.62, 0.62]; // rear, front
  for (let w = 0; w < 2; w++) {
    const wg = new THREE.Group();
    wg.position.set(wheelXs[w], 0.26, 0);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.13, 12), tireMat);
    tire.rotation.x = Math.PI * 0.5;
    wg.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.145, 10), rimMat);
    rim.rotation.x = Math.PI * 0.5;
    wg.add(rim);

    // Spokes (Classic = thin radial spokes, CB350 = chunky alloy Y-bars + crimson accent ring)
    const spokeCount = isClassic ? 4 : 3;
    for (let s = 0; s < spokeCount; s++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, isClassic ? 0.025 : 0.048, 0.155),
        spokeMat,
      );
      spoke.rotation.z = (s / spokeCount) * Math.PI;
      wg.add(spoke);
    }

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 8), chromeMat);
    hub.rotation.x = Math.PI * 0.5;
    wg.add(hub);

    // Front brake disc is mounted via frontDiscAssembly so it always faces the camera
    root.add(wg);
    wheels.push(wg);
  }

  // Front brake disc + caliper assembly (swaps z-side so 310mm disc always faces camera)
  const frontDiscAssembly = new THREE.Group();
  const frontDiscMat = discMat;
  const frontDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(isClassic ? 0.12 : 0.17, isClassic ? 0.12 : 0.17, 0.026, 12),
    frontDiscMat,
  );
  frontDisc.rotation.x = Math.PI * 0.5;
  frontDisc.position.set(0.62, 0.26, 0.095);
  frontDiscAssembly.add(frontDisc);

  const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.115, 0.06), caliperMat);
  frontCaliper.position.set(0.54, 0.33, 0.105);
  frontDiscAssembly.add(frontCaliper);

  // Subtle dark disc inner carrier ring for crisp pixel silhouette
  const discCarrier = new THREE.Mesh(
    new THREE.CylinderGeometry(isClassic ? 0.065 : 0.09, isClassic ? 0.065 : 0.09, 0.032, 8),
    frameMat,
  );
  discCarrier.rotation.x = Math.PI * 0.5;
  discCarrier.position.set(0.62, 0.26, 0.095);
  frontDiscAssembly.add(discCarrier);
  root.add(frontDiscAssembly);

  // Ground contact shadow pad (prevents floating look on asphalt & scales)
  const contactShadow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 0.01, 12),
    new THREE.MeshBasicMaterial({ color: 0x090d14, transparent: true, opacity: 0.45 }),
  );
  contactShadow.scale.set(1.12, 1, 0.36);
  contactShadow.position.set(0, 0.005, 0);
  root.add(contactShadow);

  // 2. Tubular Frame, Swingarm & Twin Rear Shocks
  const swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.065, 0.18), frameMat);
  swingarm.position.set(-0.29, 0.28, 0);
  chassis.add(swingarm);

  const cradleBottom = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.22), frameMat);
  cradleBottom.position.set(0.06, 0.22, 0);
  chassis.add(cradleBottom);

  const backbone = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.16), frameMat);
  backbone.position.set(0.02, 0.58, 0);
  backbone.rotation.z = -0.18;
  chassis.add(backbone);

  const neckTube = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.14), frameMat);
  neckTube.position.set(0.36, 0.65, 0);
  neckTube.rotation.z = 0.38;
  chassis.add(neckTube);

  for (const side of [-1, 1]) {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), chromeMat);
    shock.position.set(-0.46, 0.43, side * 0.125);
    shock.rotation.z = -0.32;
    chassis.add(shock);
  }

  // 3. Front Telescopic Forks, Fender, Headlamp & Handlebars
  for (const side of [-1, 1]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.64, 6), chromeMat);
    fork.position.set(0.49, 0.51, side * 0.095);
    fork.rotation.z = 0.40;
    chassis.add(fork);
  }

  const frontFender = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.065, 0.17),
    isClassic ? tankMat : makeToonMat(PALETTE.darkSkin),
  );
  frontFender.position.set(0.62, 0.52, 0);
  frontFender.rotation.z = -0.25;
  chassis.add(frontFender);

  const rearFender = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.07, 0.19),
    isClassic ? tankMat : makeToonMat(PALETTE.darkSkin),
  );
  rearFender.position.set(-0.62, 0.53, 0);
  rearFender.rotation.z = 0.32;
  chassis.add(rearFender);

  // Round Headlamp Assembly (Casquette + Visor for Classic 350 vs LED Halo for CB350)
  const headlampHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.095, 0.14, 10),
    isClassic ? chromeMat : frameMat,
  );
  headlampHousing.rotation.z = -Math.PI * 0.5;
  headlampHousing.position.set(0.55, 0.74, 0);
  chassis.add(headlampHousing);

  const headlampLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.03, 10),
    lampLensMat,
  );
  headlampLens.rotation.z = -Math.PI * 0.5;
  headlampLens.position.set(0.62, 0.74, 0);
  chassis.add(headlampLens);

  if (isClassic) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.18), chromeMat);
    visor.position.set(0.59, 0.84, 0);
    chassis.add(visor);
  } else {
    const drlRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.016, 6, 10),
      new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
    );
    drlRing.rotation.y = Math.PI * 0.5;
    drlRing.position.set(0.635, 0.74, 0);
    chassis.add(drlRing);
  }

  // Handlebars, Grips & Mirrors
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6), chromeMat);
  bar.rotation.x = Math.PI * 0.5;
  bar.position.set(0.36, 0.84, 0);
  chassis.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 6), frameMat);
    grip.rotation.x = Math.PI * 0.5;
    grip.position.set(0.36, 0.84, side * 0.27);
    chassis.add(grip);

    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.025), chromeMat);
    mirrorStem.position.set(0.38, 0.92, side * 0.22);
    chassis.add(mirrorStem);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.09), chromeMat);
    mirrorHead.position.set(0.38, 0.99, side * 0.22);
    chassis.add(mirrorHead);
  }

  // 4. 350cc Air-Cooled Single-Cylinder Engine + Glowing Power Core
  const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.27), engineBlockMat);
  crankcase.position.set(0.01, 0.31, 0);
  chassis.add(crankcase);

  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.105, 0.25, 8), engineBlockMat);
  cylinder.position.set(0.05, 0.51, 0);
  cylinder.rotation.z = -0.1;
  chassis.add(cylinder);

  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.025, 0.25), chromeMat);
    fin.position.set(0.05, 0.43 + f * 0.052, 0);
    chassis.add(fin);
  }

  const engineCore = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.16, 0.29), engineGlowMat);
  engineCore.position.set(0.05, 0.50, 0);
  chassis.add(engineCore);

  // Instrument Cluster (Twin Retro Analog Pods vs Sleek Digital-Round Meter)
  if (isClassic) {
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.055, 8), chromeMat);
      pod.position.set(0.42, 0.90, side * 0.055);
      pod.rotation.z = 0.35;
      chassis.add(pod);
    }
  } else {
    const meterPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.05, 8), frameMat);
    meterPod.position.set(0.43, 0.90, 0);
    meterPod.rotation.z = 0.42;
    chassis.add(meterPod);

    const meterScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.015, 0.065),
      new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
    );
    meterScreen.position.set(0.42, 0.928, 0);
    meterScreen.rotation.z = 0.42;
    chassis.add(meterScreen);
  }

  // Tail Lamp Pod
  const tailLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.075, 0.11),
    new THREE.MeshBasicMaterial({ color: PALETTE.coral }),
  );
  tailLamp.position.set(-0.80, 0.59, 0);
  chassis.add(tailLamp);

  // Exhaust Header + Distinct Exhaust Pipe inside swappable group (always visible from camera)
  const exhaustGroup = new THREE.Group();
  const headerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), chromeMat);
  headerPipe.position.set(0.20, 0.38, 0.13);
  headerPipe.rotation.z = 0.55;
  exhaustGroup.add(headerPipe);

  if (isClassic) {
    const peashooter = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.88, 8), chromeMat);
    peashooter.rotation.z = Math.PI * 0.5;
    peashooter.position.set(-0.24, 0.21, 0.14);
    exhaustGroup.add(peashooter);
  } else {
    const midPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 8), chromeMat);
    midPipe.rotation.z = Math.PI * 0.5;
    midPipe.position.set(-0.04, 0.22, 0.14);
    exhaustGroup.add(midPipe);

    const upsweptCan = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.044, 0.52, 8), chromeMat);
    upsweptCan.rotation.z = Math.PI * 0.5 - 0.30;
    upsweptCan.position.set(-0.46, 0.31, 0.15);
    exhaustGroup.add(upsweptCan);
  }
  chassis.add(exhaustGroup);

  const setCameraSide = (sideSign) => {
    // sideSign = 1 means local +Z faces camera; -1 flips exhaust & disc to local -Z
    const s = sideSign < 0 ? -1 : 1;
    exhaustGroup.scale.z = s;
    frontDiscAssembly.scale.z = s;
  };

  // 5. Fuel Tank (Teardrop Classic vs Broad 15L CB350) & Retro/Stepped Saddle
  const tank = new THREE.Mesh(
    new THREE.BoxGeometry(isClassic ? 0.50 : 0.56, isClassic ? 0.24 : 0.27, isClassic ? 0.29 : 0.34),
    tankMat,
  );
  tank.position.set(0.16, 0.71, 0);
  tank.rotation.z = isClassic ? -0.10 : -0.05;
  chassis.add(tank);

  const tankTop = new THREE.Mesh(
    new THREE.BoxGeometry(isClassic ? 0.38 : 0.44, 0.07, isClassic ? 0.22 : 0.26),
    tankMat,
  );
  tankTop.position.set(0.16, 0.84, 0);
  chassis.add(tankTop);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(isClassic ? 0.42 : 0.48, 0.045, isClassic ? 0.305 : 0.355),
    stripeMat,
  );
  stripe.position.set(0.16, 0.71, 0);
  stripe.rotation.z = isClassic ? -0.10 : -0.05;
  chassis.add(stripe);

  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 8), chromeMat);
  fuelCap.position.set(0.22, 0.88, 0);
  chassis.add(fuelCap);

  // Saddle
  if (isClassic) {
    const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.26), seatMat);
    riderSeat.position.set(-0.22, 0.64, 0);
    chassis.add(riderSeat);

    const pillionPad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.22), seatMat);
    pillionPad.position.set(-0.54, 0.66, 0);
    chassis.add(pillionPad);
  } else {
    const roadsterSeat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.095, 0.25), seatMat);
    roadsterSeat.position.set(-0.34, 0.63, 0);
    roadsterSeat.rotation.z = 0.08;
    chassis.add(roadsterSeat);

    const grabRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.24), chromeMat);
    grabRail.position.set(-0.66, 0.67, 0);
    chassis.add(grabRail);
  }

  root.scale.setScalar(scale);
  return {
    root,
    chassis,
    wheels,
    engineGlowMat,
    caliperMat,
    lampLensMat,
    contactShadow,
    setCameraSide,
  };
}

// ============================================================================
// Persistent 16-Bit Arcade Highway Environment (Road, Kerbs, Skyline, Clouds)
// ============================================================================
const highwayEnv = new THREE.Group();
scene.add(highwayEnv);

// Terrain Shoulders (flanking the road)
const shoulderMat = makeToonMat(PALETTE.roadShoulder, { map: texStippleAsphalt });
const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(46, 36), shoulderMat);
groundPlane.rotation.x = -Math.PI * 0.5;
groundPlane.position.set(0, -0.04, -4);
highwayEnv.add(groundPlane);

// 16-Bit Asphalt Road (top at y = 0.00)
const roadMesh = new THREE.Mesh(
  new THREE.BoxGeometry(28, 0.14, 3.3),
  makeToonMat(PALETTE.asphalt, { map: texStippleAsphalt }),
);
roadMesh.position.set(0, -0.07, 0);
highwayEnv.add(roadMesh);

// Pixel Kerb Blocks along front & back edges of road (animated scrolling in Round 3)
const kerbBlocks = [];
const kerbMatA = makeToonMat(PALETTE.amber);
const kerbMatB = makeToonMat(PALETTE.obsidian);
for (let i = -8; i <= 8; i++) {
  for (const kz of [-1.72, 1.72]) {
    const kerb = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.07, 0.18),
      i % 2 === 0 ? kerbMatA : kerbMatB,
    );
    kerb.position.set(i * 1.2, 0.02, kz);
    highwayEnv.add(kerb);
    kerbBlocks.push({ mesh: kerb, baseX: i * 1.2 });
  }
}

// Center Dashed Yellow Lane Stripes (animated scrolling in Round 3)
const roadDashes = [];
const dashMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
for (let i = -7; i <= 7; i++) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.014, 0.10), dashMat);
  dash.position.set(i * 1.35, 0.008, 0);
  highwayEnv.add(dash);
  roadDashes.push({ mesh: dash, baseX: i * 1.35 });
}

// Roadside Pixel Trees, Streetlamps & Kilometer Posts (highway motion parallax in Round 3)
const roadsideProps = [];
const trunkMat = makeToonMat(PALETTE.reLeather);
const leafMat = makeToonMat(0x28784c);
const lampPoleMat = makeToonMat(PALETTE.steelMuted);
const lampGlowMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
const kmPostMat = makeToonMat(PALETTE.chrome);
for (let i = -4; i <= 4; i++) {
  const bx = i * 2.4 + 0.6;
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), trunkMat);
  trunk.position.y = 0.26;
  const crown1 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.54), leafMat);
  crown1.position.y = 0.68;
  const crown2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.30, 0.38), leafMat);
  crown2.position.y = 1.00;
  tree.add(trunk, crown1, crown2);
  tree.position.set(bx, -0.02, -2.55);
  highwayEnv.add(tree);
  roadsideProps.push({ mesh: tree, baseX: bx });

  // Alternating pixel highway lamppost and kilometer marker post
  if (i % 2 === 0) {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.08), lampPoleMat);
    pole.position.y = 0.92;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.08), lampPoleMat);
    arm.position.set(0, 1.82, 0.18);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.14), lampGlowMat);
    bulb.position.set(0, 1.75, 0.32);
    lamp.add(pole, arm, bulb);
    const lx = bx + 1.15;
    lamp.position.set(lx, -0.02, -2.05);
    highwayEnv.add(lamp);
    roadsideProps.push({ mesh: lamp, baseX: lx });
  } else {
    const kmPost = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.12), kmPostMat);
    base.position.y = 0.14;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.12), makeToonMat(PALETTE.amber));
    cap.position.y = 0.33;
    kmPost.add(base, cap);
    const kx = bx + 1.1;
    kmPost.position.set(kx, -0.02, -1.96);
    highwayEnv.add(kmPost);
    roadsideProps.push({ mesh: kmPost, baseX: kx });
  }
}

// Distant 16-Bit City / Mountain Horizon Silhouettes with Lit Pixel Windows
const skylineMat = makeToonMat(PALETTE.horizonCity);
const winAmberMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
const winCyanMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan });
const skylineSpecs = [
  [-6.2, 1.1, -10.5, 1.4, 2.2, 1.2],
  [-4.4, 1.5, -11.0, 1.2, 3.0, 1.1],
  [-2.6, 0.9, -10.2, 1.5, 1.8, 1.2],
  [-0.8, 1.7, -11.2, 1.3, 3.4, 1.2],
  [1.1, 1.2, -10.4, 1.4, 2.4, 1.2],
  [2.9, 1.8, -11.0, 1.3, 3.6, 1.2],
  [4.8, 1.0, -10.3, 1.5, 2.0, 1.2],
  [6.6, 1.4, -10.8, 1.2, 2.8, 1.1],
];
for (let bi = 0; bi < skylineSpecs.length; bi++) {
  const [sx, sy, sz, sw, sh, sd] = skylineSpecs[bi];
  const bldg = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), skylineMat);
  bldg.position.set(sx, sy - 0.04, sz);
  highwayEnv.add(bldg);
  const rows = Math.max(2, Math.floor(sh / 0.6));
  for (let r = 0; r < rows; r++) {
    for (const wx of [-0.28, 0.28]) {
      if ((bi + r + (wx > 0 ? 1 : 0)) % 3 === 0) continue;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.06),
        (bi + r) % 2 === 0 ? winAmberMat : winCyanMat,
      );
      win.position.set(sx + wx, 0.35 + r * 0.56, sz + sd * 0.5 + 0.02);
      highwayEnv.add(win);
    }
  }
}

// Drifting 3D Pixel Clouds high in the Sky
const cloudClusters = [];
const cloudGroup = new THREE.Group();
cloudGroup.position.set(0, 3.35, -11.5);
highwayEnv.add(cloudGroup);
const cloudMat = makeToonMat(PALETTE.cloudWhite, { map: texDitherMetal });
const cloudSpecs = [
  [-3.8, 0.4, 0.0, 1.5, 0.45],
  [-3.1, 0.65, 0.1, 0.9, 0.40],
  [0.6, -0.1, -0.5, 1.7, 0.48],
  [1.2, 0.2, -0.4, 1.0, 0.38],
  [4.0, 0.5, 0.2, 1.4, 0.42],
];
for (const [cx, cy, cz, cw, ch] of cloudSpecs) {
  const puff = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.35), cloudMat);
  puff.position.set(cx, cy, cz);
  cloudGroup.add(puff);
  cloudClusters.push({ mesh: puff, baseX: cx, baseY: cy });
}

// ============================================================================
// Hero Motorcycle Instances (Left: Royal Enfield Classic 350, Right: Honda CB350)
// ============================================================================
const reBike = buildPixelMotorcycle({ isClassic: true, scale: 0.72 });
scene.add(reBike.root);

const cbBike = buildPixelMotorcycle({ isClassic: false, scale: 0.72 });
scene.add(cbBike.root);

// Exhaust Rev Puffs for Intro / Power / Race
const exhaustPuffs = [];
for (let i = 0; i < 6; i++) {
  const puff = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.07, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xdceaf7, transparent: true, opacity: 0.75 }),
  );
  scene.add(puff);
  exhaustPuffs.push(puff);
}

// ============================================================================
// Round-Specific 3D Props (VS, Power Bars, Weight Scales, Mileage Bars, Tech Cubes, Coins)
// ============================================================================

// --- INTRO: 3D Arcade VS Emblem (0.00s - 1.50s) ---
const vsPropGroup = new THREE.Group();
vsPropGroup.position.set(0, 1.08, 0.05);
scene.add(vsPropGroup);

const vsBackingRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.28, 0.045, 6, 8),
  makeToonMat(PALETTE.amberBright, { emissive: new THREE.Color(PALETTE.amber), emissiveIntensity: 0.35 }),
);
vsPropGroup.add(vsBackingRing);

const vsCore = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.18, 0),
  makeToonMat(PALETTE.coral, { emissive: new THREE.Color(PALETTE.coral), emissiveIntensity: 0.45 }),
);
vsCore.position.z = 0.05;
vsPropGroup.add(vsCore);

const vsBoltL = new THREE.Mesh(
  new THREE.BoxGeometry(0.06, 0.34, 0.05),
  new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
);
vsBoltL.position.set(-0.08, 0, -0.02);
vsBoltL.rotation.z = -0.35;
const vsBoltR = new THREE.Mesh(
  new THREE.BoxGeometry(0.06, 0.34, 0.05),
  new THREE.MeshBasicMaterial({ color: PALETTE.amberBright }),
);
vsBoltR.position.set(0.08, 0, -0.02);
vsBoltR.rotation.z = 0.35;
vsPropGroup.add(vsBoltL, vsBoltR);

// --- ROUND 1: Horizontal 3D Dyno Power Stat Bars above bikes (zero clipping!) ---
const powerPropGroup = new THREE.Group();
scene.add(powerPropGroup);

const barTrackMat = makeToonMat(PALETTE.obsidian);
const reBarTrack = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.17, 0.08), barTrackMat);
reBarTrack.position.set(0, 1.44, -0.08);
const cbBarTrack = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.17, 0.08), barTrackMat);
cbBarTrack.position.set(0, 1.16, -0.08);
powerPropGroup.add(reBarTrack, cbBarTrack);

const rePowerSegs = [];
const cbPowerSegs = [];
const reBarMat = makeToonMat(PALETTE.amber, { emissive: new THREE.Color(PALETTE.amber), emissiveIntensity: 0.28 });
const cbBarMat = makeToonMat(PALETTE.cyan, { emissive: new THREE.Color(PALETTE.cyan), emissiveIntensity: 0.38 });

// RE stops at 8/10 (~20.2 bhp / 27 Nm); CB350 surges to 10/10 (21 bhp / 30 Nm)
for (let i = 0; i < 8; i++) {
  const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.115, 0.12), reBarMat);
  seg.position.set(-0.90 + i * 0.195, 1.44, -0.03);
  powerPropGroup.add(seg);
  rePowerSegs.push(seg);
}
for (let i = 0; i < 10; i++) {
  const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.115, 0.12), cbBarMat);
  seg.position.set(-0.90 + i * 0.195, 1.16, -0.03);
  powerPropGroup.add(seg);
  cbPowerSegs.push(seg);
}

const pullArrow = new THREE.Group();
const pullMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
const pullStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.06), pullMat);
const pullHead = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.14, 4), pullMat);
pullHead.position.y = 0.14;
pullHead.rotation.y = Math.PI * 0.25;
pullArrow.add(pullStem, pullHead);
pullArrow.position.set(1.08, 1.18, 0.04);
powerPropGroup.add(pullArrow);

// --- ROUND 2: 3D Digital Weighbridge Scales + Dynamic Springs + 15L Tank Icon ---
const weightPropGroup = new THREE.Group();
scene.add(weightPropGroup);

function buildDigitalScale(xPos, accentHex) {
  const sg = new THREE.Group();
  sg.position.set(xPos, 0, 0);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.62), makeToonMat(PALETTE.darkSkin));
  base.position.y = 0.03; // bottom 0.00, top 0.06
  sg.add(base);

  // Unit-height springs scaled dynamically to fit EXACTLY between base top (0.06) and plate bottom
  const springGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6);
  const springMat = makeToonMat(PALETTE.steelLight);
  const springL = new THREE.Mesh(springGeo, springMat);
  springL.position.set(-0.34, 0.10, 0);
  const springR = new THREE.Mesh(springGeo, springMat);
  springR.position.set(0.34, 0.10, 0);
  sg.add(springL, springR);

  const plateGroup = new THREE.Group();
  const plateMat = makeToonMat(PALETTE.chrome);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.56), plateMat);
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.038, 0.05),
    new THREE.MeshBasicMaterial({ color: accentHex }),
  );
  ledStrip.position.set(0, 0, 0.285);
  plateGroup.add(plate, ledStrip);
  plateGroup.position.y = 0.19; // bottom 0.16, top 0.22
  sg.add(plateGroup);

  const setPlateHeight = (py) => {
    const clampedPy = Math.max(0.11, py); // plate bottom >= 0.08 (> base top 0.06)
    plateGroup.position.y = clampedPy;
    const plateBottom = clampedPy - 0.03;
    const gap = Math.max(0.02, plateBottom - 0.06);
    springL.scale.y = gap;
    springR.scale.y = gap;
    springL.position.y = 0.06 + gap * 0.5;
    springR.position.y = 0.06 + gap * 0.5;
  };
  setPlateHeight(0.19);

  weightPropGroup.add(sg);
  return { sg, plateGroup, setPlateHeight };
}

const reScale = buildDigitalScale(-0.76, PALETTE.coral);
const cbScale = buildDigitalScale(0.76, PALETTE.cyan);

// Floating 3D 15L Fuel Tank Icon cleanly above CB350 mirrors
const tank15Icon = new THREE.Group();
const tank15Body = new THREE.Mesh(
  new THREE.BoxGeometry(0.28, 0.30, 0.18),
  makeToonMat(PALETTE.amber, { map: texHalftoneFuel, emissive: new THREE.Color(PALETTE.amber), emissiveIntensity: 0.28 }),
);
const tank15Nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.08), makeToonMat(PALETTE.cyan));
tank15Nozzle.position.set(0.08, 0.19, 0);
const tank15Ring = new THREE.Mesh(
  new THREE.TorusGeometry(0.25, 0.025, 6, 10),
  new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
);
tank15Icon.add(tank15Body, tank15Nozzle, tank15Ring);
tank15Icon.position.set(0.76, 1.28, 0.02);
weightPropGroup.add(tank15Icon);

// --- ROUND 3: 3D Floating Highway Fuel Bars + Speed Streaks (4.50s - 6.25s) ---
const mileagePropGroup = new THREE.Group();
scene.add(mileagePropGroup);

function buildFuelGaugeGroup(fillHex) {
  const fg = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.08), makeToonMat(PALETTE.obsidian));
  fg.add(frame);
  const segs = [];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.085, 0.095),
      new THREE.MeshBasicMaterial({ color: fillHex }),
    );
    seg.position.set(-0.24 + i * 0.12, 0, 0.01);
    fg.add(seg);
    segs.push(seg);
  }
  mileagePropGroup.add(fg);
  return { fg, segs };
}

const reFuelGauge = buildFuelGaugeGroup(PALETTE.coral);
const cbFuelGauge = buildFuelGaugeGroup(PALETTE.cyan);

const speedStreaks = [];
for (let i = 0; i < 5; i++) {
  const streak = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.03, 0.03),
    new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
  );
  mileagePropGroup.add(streak);
  speedStreaks.push(streak);
}

// --- ROUND 4: Tech Power-Up Cubes + Ground Retro Halo (zero tank clipping!) ---
const techPropGroup = new THREE.Group();
scene.add(techPropGroup);

const retroHalo = new THREE.Mesh(
  new THREE.TorusGeometry(0.66, 0.032, 6, 14),
  new THREE.MeshBasicMaterial({ color: PALETTE.amberBright }),
);
retroHalo.rotation.x = Math.PI * 0.5;
retroHalo.position.set(-0.76, 0.025, 0);
techPropGroup.add(retroHalo);

const retroCrest = new THREE.Mesh(
  new THREE.TorusGeometry(0.16, 0.028, 6, 10),
  makeToonMat(PALETTE.amberBright, { emissive: new THREE.Color(PALETTE.amber), emissiveIntensity: 0.35 }),
);
retroCrest.position.set(-0.76, 1.18, 0.02);
techPropGroup.add(retroCrest);

const techCubes = [];
const techColors = [PALETTE.cyan, PALETTE.amberBright, 0x72dcfa, PALETTE.coral];
const techTargets = [
  [0.36, 1.18, 0.06], // Traction Control
  [0.72, 1.32, -0.02], // Slipper Clutch
  [1.08, 1.18, 0.06], // Bluetooth
  [0.26, 0.42, 0.32], // 310mm Front Disc highlight (faces camera cleanly, clears wheel)
];
for (let i = 0; i < 4; i++) {
  const cubeGroup = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    makeToonMat(techColors[i], { emissive: new THREE.Color(techColors[i]), emissiveIntensity: 0.35 }),
  );
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.04, 0.22),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  cubeGroup.add(box, rim);
  techPropGroup.add(cubeGroup);
  techCubes.push({ group: cubeGroup, target: techTargets[i] });
}

// --- FINAL ROUND: Pixel Gold Coin Stacks + Split-Screen Select Cursor (8.00s - 10.00s) ---
const pricePropGroup = new THREE.Group();
scene.add(pricePropGroup);

const coinGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.052, 10);
const coinMatA = makeToonMat(PALETTE.amberBright, {
  emissive: new THREE.Color(PALETTE.amber),
  emissiveIntensity: 0.22,
});
const coinMatB = makeToonMat(PALETTE.amber, {
  emissive: new THREE.Color(PALETTE.coral),
  emissiveIntensity: 0.1,
});
const reCoins = [];
const cbCoins = [];
for (let i = 0; i < 7; i++) {
  const c = new THREE.Mesh(coinGeo, i % 2 === 0 ? coinMatA : coinMatB);
  c.position.set(-0.24, 0.03 + i * 0.058, 0.56);
  pricePropGroup.add(c);
  reCoins.push(c);
}
for (let i = 0; i < 9; i++) {
  const c = new THREE.Mesh(coinGeo, i % 2 === 0 ? coinMatA : coinMatB);
  c.position.set(0.24, 0.03 + i * 0.058, 0.56);
  pricePropGroup.add(c);
  cbCoins.push(c);
}

const splitDivider = new THREE.Mesh(
  new THREE.BoxGeometry(0.038, 1.85, 0.038),
  new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
);
splitDivider.position.set(0, 0.90, 0.35);
pricePropGroup.add(splitDivider);

const selectCursor = new THREE.Mesh(
  new THREE.ConeGeometry(0.14, 0.22, 4),
  new THREE.MeshBasicMaterial({ color: PALETTE.amberBright }),
);
selectCursor.rotation.z = Math.PI;
selectCursor.rotation.y = Math.PI * 0.25;
selectCursor.position.set(-0.76, 1.18, 0.1);
pricePropGroup.add(selectCursor);

// --- 3D Pixel Star Burst (pops over round winner when scoreboard star lights up) ---
const starBurstGroup = new THREE.Group();
const starBarMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
const starCoreA = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), starBarMat);
const starCoreB = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), starBarMat);
starCoreB.rotation.z = Math.PI * 0.25;
starCoreB.rotation.x = Math.PI * 0.25;
starBurstGroup.add(starCoreA, starCoreB);
starBurstGroup.visible = false;
scene.add(starBurstGroup);

// ============================================================================
// 3D Projection Anchors for Leader-Line Callouts
// ============================================================================
const anchorReBike = new THREE.Object3D();
anchorReBike.position.set(-0.76, 0.52, 0.12);
scene.add(anchorReBike);

const anchorCbPower = new THREE.Object3D();
anchorCbPower.position.set(0.86, 1.16, 0.04);
scene.add(anchorCbPower);

const anchorCbScale = new THREE.Object3D();
anchorCbScale.position.set(0.76, 0.68, 0.15);
scene.add(anchorCbScale);

const anchorCbMileage = new THREE.Object3D();
anchorCbMileage.position.set(0.42, 1.02, 0.55);
scene.add(anchorCbMileage);

const anchorCbTech = new THREE.Object3D();
anchorCbTech.position.set(0.26, 0.42, 0.32);
scene.add(anchorCbTech);

const anchorReCoins = new THREE.Object3D();
anchorReCoins.position.set(-0.24, 0.40, 0.56);
scene.add(anchorReCoins);

const anchorSelectSplit = new THREE.Object3D();
anchorSelectSplit.position.set(0.0, 0.90, 0.35);
scene.add(anchorSelectSplit);

const ANCHOR_MAP = {
  reBike: anchorReBike,
  cbPower: anchorCbPower,
  cbScale: anchorCbScale,
  cbMileage: anchorCbMileage,
  cbTech: anchorCbTech,
  reCoins: anchorReCoins,
  selectSplit: anchorSelectSplit,
};

// ============================================================================
// Shared Instanced Particles (Arcade Sparks, Exhaust Flashes, Power Sparkles)
// ============================================================================
const PARTICLE_COUNT = 48;
const particleMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.065, 0.065, 0.065),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
  PARTICLE_COUNT,
);
scene.add(particleMesh);

const particleSeeds = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
  phase: i / PARTICLE_COUNT,
  xOff: (((i * 31) % 100) / 100 - 0.5) * 3.6,
  yOff: (((i * 59) % 100) / 100) * 2.2 + 0.1,
  zOff: (((i * 73) % 100) / 100 - 0.5) * 2.2,
  speed: 0.45 + ((i * 17) % 9) * 0.04,
}));

const dummyObj = new THREE.Object3D();
const tmpColor = new THREE.Color();
const colCyan = new THREE.Color(PALETTE.cyan);
const colAmber = new THREE.Color(PALETTE.amberBright);
const colCoral = new THREE.Color(PALETTE.coral);
const colWhite = new THREE.Color(0xffffff);

// ============================================================================
// Deterministic 120 BPM Storyboard Cues & Camera Rig
// ============================================================================
const DEFAULT_VOICEOVER_CUES = [
  {
    start: 0.0,
    end: 1.5,
    lines: ["\"Classic 350 vs. Honda CB350—", "who actually wins on paper?\""],
  },
  {
    start: 1.5,
    end: 3.0,
    lines: ["\"R1 Engine: Honda edges ahead—", "21 bhp, 30 Nm & low-end pull.\""],
  },
  {
    start: 3.0,
    end: 4.5,
    lines: ["\"R2 Weight: Classic is 195 kg;", "CB350 is lighter + 15L tank.\""],
  },
  {
    start: 4.5,
    end: 6.25,
    lines: ["\"R3 Mileage: Honda stretches", "every liter to 40-44 km/l.\""],
  },
  {
    start: 6.25,
    end: 8.0,
    lines: ["\"R4 Tech: Classic stays retro;", "Honda packs TC, slipper & BT.\""],
  },
  {
    start: 8.0,
    end: 10.0,
    lines: ["\"RE starts cheaper at ₹1.87L—", "retro charm or modern spec?\""],
  },
];

const DEFAULT_POP_CUES = [
  { start: 0.0, end: 0.5, chips: [{ text: "CLASSIC 350 vs CB350", cls: "is-cyan" }] },
  {
    start: 0.5,
    end: 1.5,
    chips: [
      { text: "350CC BATTLE", cls: "" },
      { text: "FIGHT!", cls: "is-coral" },
    ],
  },
  {
    start: 1.5,
    end: 3.0,
    chips: [
      { text: "RE: 20.2 BHP / 27 Nm", cls: "is-black" },
      { text: "CB: 21 BHP / 30 Nm", cls: "is-cyan" },
      { text: "+LOW-END PULL", cls: "" },
    ],
  },
  {
    start: 3.0,
    end: 4.5,
    chips: [
      { text: "RE: 195 KG · 805MM", cls: "is-coral" },
      { text: "CB: 181-186 KG · 15L", cls: "is-cyan" },
    ],
  },
  {
    start: 4.5,
    end: 6.25,
    chips: [
      { text: "RE: 33-37 KM/L", cls: "is-coral" },
      { text: "CB350: 40-44 KM/L", cls: "is-cyan" },
    ],
  },
  {
    start: 6.25,
    end: 7.125,
    chips: [
      { text: "RE: DUAL ABS + LED", cls: "" },
      { text: "CB: TRACTION + SLIPPER", cls: "is-cyan" },
    ],
  },
  {
    start: 7.125,
    end: 8.0,
    chips: [
      { text: "PURE RETRO FRAME", cls: "is-black" },
      { text: "BLUETOOTH + 310MM DISC", cls: "is-cyan" },
    ],
  },
  {
    start: 8.0,
    end: 9.0,
    chips: [
      { text: "RE: ₹1.87L–2.24L", cls: "" },
      { text: "CB: ₹1.95L–2.00L", cls: "is-black" },
    ],
  },
  {
    start: 9.0,
    end: 10.0,
    chips: [
      { text: "SELECT YOUR BIKE", cls: "is-cyan" },
      { text: "COMMENT BELOW!", cls: "is-coral" },
    ],
  },
];

const DEFAULT_CALLOUT_CUES = [
  {
    start: 0.25,
    end: 1.5,
    title: "CLASSIC 350 (LEFT)",
    sub: "VS HONDA CB350 (RIGHT)",
    boxX: 470,
    boxY: 1345,
    accent: "accent-amber",
    anchorKey: "reBike",
  },
  {
    start: 1.5,
    end: 3.0,
    title: "21 BHP / 30 Nm",
    sub: "+LOW-END PULL SURGE",
    boxX: 470,
    boxY: 1345,
    accent: "accent-cyan",
    anchorKey: "cbPower",
  },
  {
    start: 3.0,
    end: 4.5,
    title: "181-186 KG · 800MM",
    sub: "LIGHTER + 15L TANK",
    boxX: 470,
    boxY: 1345,
    accent: "accent-cyan",
    anchorKey: "cbScale",
  },
  {
    start: 4.5,
    end: 6.25,
    title: "40-44 KM/L CRUISER",
    sub: "STRETCHES EVERY LITER",
    boxX: 470,
    boxY: 1345,
    accent: "accent-cyan",
    anchorKey: "cbMileage",
  },
  {
    start: 6.25,
    end: 8.0,
    title: "TC + SLIPPER + BT",
    sub: "310MM FRONT DISC",
    boxX: 470,
    boxY: 1345,
    accent: "accent-cyan",
    anchorKey: "cbTech",
  },
  {
    start: 8.0,
    end: 9.0,
    title: "STARTS AT ₹1.87L",
    sub: "LOWER ENTRY PRICE",
    boxX: 470,
    boxY: 1345,
    accent: "accent-amber",
    anchorKey: "reCoins",
  },
  {
    start: 9.0,
    end: 10.0,
    title: "RETRO VS MODERN",
    sub: "SELECT YOUR BIKE!",
    boxX: 470,
    boxY: 1345,
    accent: "accent-coral",
    anchorKey: "selectSplit",
  },
];

let activeProjectId = "102-minutes-24s";
let activeProjectName = "102 Minutes in 24 Seconds";
let activeTopicBanner = "102 MINUTES IN 24 SECONDS";
let activeSceneId = "102-minutes-24s";
let VOICEOVER_CUES = structuredClone(DEFAULT_VOICEOVER_CUES);
let POP_CUES = structuredClone(DEFAULT_POP_CUES);
let CALLOUT_CUES = structuredClone(DEFAULT_CALLOUT_CUES);

const polarBearScene = createPolarBearScene({
  toonGradientMap,
  textures: { texDitherMetal, texHalftoneFuel, texStippleAsphalt },
  audio: { playTone, playNoise, STEP_SEC },
});
scene.add(polarBearScene.root);

const ostrichEggScene = createOstrichEggScene({
  toonGradientMap,
  textures: { texDitherMetal, texHalftoneFuel, texStippleAsphalt },
  audio: { playTone, playNoise, STEP_SEC },
});
scene.add(ostrichEggScene.root);

const roseLifeScene = createRoseLifeScene({
  toonGradientMap,
  textures: { texDitherMetal, texHalftoneFuel, texStippleAsphalt },
  audio: { playTone, playNoise, STEP_SEC },
});
scene.add(roseLifeScene.root);

const minutes102Scene = createMinutes102Scene({
  toonGradientMap,
  textures: { texDitherMetal, texHalftoneFuel, texStippleAsphalt },
  audio: { playTone, playNoise, STEP_SEC },
});
scene.add(minutes102Scene.root);

const minutes24Scene = createMinutes24Scene({
  toonGradientMap,
  textures: { texDitherMetal, texHalftoneFuel, texStippleAsphalt },
  audio: { playTone, playNoise, STEP_SEC },
});
scene.add(minutes24Scene.root);

// Dedicated antialias:true AgXToneMapping renderer for 3D Cartoon style (lazy-initialized)
let volcanoCartoonReel = null;
function ensureVolcanoCartoonReel() {
  if (!volcanoCartoonReel) {
    const stageEl = document.getElementById("stage-frame");
    volcanoCartoonReel = initVolcanoCartoonReel(stageEl || document.body);
  }
  return volcanoCartoonReel;
}

// Dedicated antialias:true AgXToneMapping renderer for Titanic 1912 Voxel Reel (lazy-initialized)
let titanicReel = null;
function ensureTitanicReel() {
  if (!titanicReel) {
    const stageEl = document.getElementById("stage-frame");
    titanicReel = initTitanicReel(stageEl || document.body, { autoMountHud: false });
  }
  return titanicReel;
}

// Dedicated antialias:true AgXToneMapping renderer for Laika 3D Cartoon Reel (lazy-initialized)
let laikaCartoonReel = null;
function ensureLaikaCartoonReel() {
  if (!laikaCartoonReel) {
    const stageEl = document.getElementById("stage-frame");
    laikaCartoonReel = initLaikaCartoonReel(stageEl || document.body);
  }
  return laikaCartoonReel;
}

// Move all bike-compare scene children into bikeRoot so switching .pdpv projects swaps 3D worlds cleanly
for (const child of [...scene.children]) {
  if (
    child !== bikeRoot &&
    child !== polarBearScene.root &&
    child !== ostrichEggScene.root &&
    child !== roseLifeScene.root &&
    child !== minutes102Scene.root &&
    child !== minutes24Scene.root &&
    !child.isLight
  ) {
    bikeRoot.add(child);
  }
}

function getScoreboardState(t) {
  let reStars = 0;
  let cbStars = 0;
  if (t >= 2.5) cbStars = 1;
  if (t >= 4.25) cbStars = 2;
  if (t >= 6.0) cbStars = 3;
  if (t >= 7.75) cbStars = 4;
  if (t >= 8.75) reStars = 1;
  return { reStars, cbStars };
}

function getCameraPose(t) {
  // Centered symmetrically inside Instagram Reels 996x1400 safe zone (x=0 -> 510px)
  if (t < 1.5) {
    return { pos: [0.12, 2.35, 13.8], target: [0.12, 0.55, 0.0], fov: 26 };
  }
  if (t < 3.0) {
    const ease = THREE.MathUtils.clamp((t - 1.5) / 0.25, 0, 1);
    const e = 1 - Math.pow(1 - ease, 3);
    return {
      pos: [
        THREE.MathUtils.lerp(0.12, 0.55, e),
        THREE.MathUtils.lerp(2.35, 2.15, e),
        THREE.MathUtils.lerp(13.8, 13.4, e),
      ],
      target: [0.12, THREE.MathUtils.lerp(0.55, 0.62, e), 0.0],
      fov: 26,
    };
  }
  if (t < 4.5) {
    return { pos: [0.12, 2.25, 13.6], target: [0.12, 0.56, 0.0], fov: 26 };
  }
  if (t < 6.25) {
    // Side-scrolling 3/4 highway race camera
    const whip = THREE.MathUtils.clamp((t - 4.5) / 0.25, 0, 1);
    const e = 1 - Math.pow(1 - whip, 3);
    return {
      pos: [
        THREE.MathUtils.lerp(0.12, 1.45, e),
        THREE.MathUtils.lerp(2.25, 2.38, e),
        THREE.MathUtils.lerp(13.6, 13.4, e),
      ],
      target: [0.12, 0.50, 0.0],
      fov: 26,
    };
  }
  if (t < 8.0) {
    return { pos: [-0.2, 2.2, 13.5], target: [0.12, 0.58, 0.0], fov: 26 };
  }
  return { pos: [0.12, 2.32, 13.8], target: [0.12, 0.55, 0.0], fov: 26 };
}

// ============================================================================
// Deterministic Scene + HUD Updater
// ============================================================================
const projVec = new THREE.Vector3();
let lastStepIdx = -1;

function renderStarString(containerEl, earned, total = 4) {
  if (containerEl.dataset.earned === String(earned)) return;
  containerEl.dataset.earned = String(earned);
  const nodes = [];
  for (let i = 0; i < total; i++) {
    const span = document.createElement("span");
    span.className = i < earned ? "star-on" : "star-off";
    span.textContent = i < earned ? "★" : "☆";
    nodes.push(span);
  }
  containerEl.replaceChildren(...nodes);
}

function updateSceneAtTime(t, triggerAudio = false) {
  const clampedT = ((t % DURATION) + DURATION) % DURATION;
  const beatIdx0 = Math.floor(clampedT / BEAT_SEC);
  const beatNum1 = beatIdx0 + 1;
  const beatFrac = clampedT / BEAT_SEC - beatIdx0;
  const beatPulse = beatFrac < 0.24 ? 1 - beatFrac / 0.24 : 0;

  const isPolarBear = activeSceneId === "polar-bear-survival";
  const isOstrichEgg = activeSceneId === "ostrich-egg";
  const isRoseLife = activeSceneId === "rose-life";
  const is102Minutes = activeSceneId === "102-minutes";
  const is24Minutes = activeSceneId === "102-minutes-24s";
  const isVolcanoCartoon = activeSceneId === "volcano-cartoon";
  const isTitanic = activeSceneId === "titanic-1912";
  const isLaika = activeSceneId === "laika-space-dog";
  const isCustomScene = isPolarBear || isOstrichEgg || isRoseLife || is102Minutes || is24Minutes || isVolcanoCartoon || isTitanic || isLaika;

  bikeRoot.visible = !isCustomScene;
  polarBearScene.root.visible = isPolarBear;
  ostrichEggScene.root.visible = isOstrichEgg;
  roseLifeScene.root.visible = isRoseLife;
  minutes102Scene.root.visible = is102Minutes;
  minutes24Scene.root.visible = is24Minutes;
  if (isVolcanoCartoon) {
    const vc = ensureVolcanoCartoonReel();
    vc.domElement.style.display = "block";
    if (titanicReel) titanicReel.domElement.style.display = "none";
    if (laikaCartoonReel) laikaCartoonReel.domElement.style.display = "none";
    canvas.style.display = "none";
    document.body.classList.add("cartoon-ui");
  } else if (isLaika) {
    const lk = ensureLaikaCartoonReel();
    lk.domElement.style.display = "block";
    if (volcanoCartoonReel) volcanoCartoonReel.domElement.style.display = "none";
    if (titanicReel) titanicReel.domElement.style.display = "none";
    canvas.style.display = "none";
    document.body.classList.remove("cartoon-ui");
  } else if (isTitanic) {
    const tr = ensureTitanicReel();
    tr.domElement.style.display = "block";
    if (volcanoCartoonReel) volcanoCartoonReel.domElement.style.display = "none";
    if (laikaCartoonReel) laikaCartoonReel.domElement.style.display = "none";
    canvas.style.display = "none";
    document.body.classList.remove("cartoon-ui");
  } else {
    if (volcanoCartoonReel) volcanoCartoonReel.domElement.style.display = "none";
    if (titanicReel) titanicReel.domElement.style.display = "none";
    if (laikaCartoonReel) laikaCartoonReel.domElement.style.display = "none";
    canvas.style.display = "block";
    document.body.classList.remove("cartoon-ui");
  }
  bayerPass.uniforms.uBgColor.value.copy(
    isPolarBear
      ? polarBearScene.bayerBgColor
      : isOstrichEgg
        ? ostrichEggScene.bayerBgColor
        : isRoseLife
          ? roseLifeScene.bayerBgColor
          : is102Minutes
            ? minutes102Scene.bayerBgColor
            : is24Minutes
              ? minutes24Scene.bayerBgColor
              : new THREE.Color(PALETTE.bgDark),
  );

  // Map timeline cleanly to each scene's native duration so 10/15/20/24/45s stretching flows smoothly
  const nativeDur = isTitanic ? 30.0 : isLaika ? 30.0 : isVolcanoCartoon ? 24.0 : is24Minutes ? 24.0 : is102Minutes ? 45.0 : isRoseLife ? 20.0 : isOstrichEgg ? 15.0 : 10.0;

  const totalSteps = Math.max(1, Math.round(DURATION / STEP_SEC));
  const stepIdx0 = Math.floor(clampedT / STEP_SEC) % totalSteps;
  if (triggerAudio && stepIdx0 !== lastStepIdx) {
    if (isTitanic) {
      if (audioEnabled && !audioUserMuted && audioCtx && audioCtx.state === "running") {
        const tr = ensureTitanicReel();
        const nativeSteps = Math.max(1, Math.round(nativeDur / STEP_SEC));
        const mappedStep = Math.floor((stepIdx0 / totalSteps) * nativeSteps);
        tr.triggerStepAudio(mappedStep, { audioCtx, masterGain, playTone, playNoise, STEP_SEC });
      }
    } else if (isLaika) {
      if (audioEnabled && !audioUserMuted && audioCtx && audioCtx.state === "running") {
        const lk = ensureLaikaCartoonReel();
        const nativeSteps = Math.max(1, Math.round(nativeDur / STEP_SEC));
        const mappedStep = Math.floor((stepIdx0 / totalSteps) * nativeSteps);
        lk.triggerStepAudio(mappedStep, { audioCtx, masterGain, playTone, playNoise, STEP_SEC });
      }
    } else if (isVolcanoCartoon) {
      if (audioEnabled && !audioUserMuted && audioCtx && audioCtx.state === "running") {
        const vc = ensureVolcanoCartoonReel();
        const nativeSteps = Math.max(1, Math.round(nativeDur / STEP_SEC));
        const mappedStep = Math.floor((stepIdx0 / totalSteps) * nativeSteps);
        vc.triggerStepAudio(mappedStep, { playTone, playNoise, STEP_SEC });
      }
    } else if (isCustomScene) {
      if (audioEnabled && !audioUserMuted && audioCtx && audioCtx.state === "running") {
        const activeMod = isPolarBear
          ? polarBearScene
          : isOstrichEgg
            ? ostrichEggScene
            : isRoseLife
              ? roseLifeScene
              : is102Minutes
                ? minutes102Scene
                : minutes24Scene;
        const nativeSteps = Math.max(1, Math.round(nativeDur / STEP_SEC));
        const mappedStep = Math.floor((stepIdx0 / totalSteps) * nativeSteps);
        activeMod.triggerStepAudio(mappedStep);
      }
    } else {
      triggerStepAudio(stepIdx0);
    }
  }
  lastStepIdx = stepIdx0;

  const sceneT = (clampedT / DURATION) * nativeDur;
  let polarHud = null;
  if (isTitanic) {
    const tr = ensureTitanicReel();
    tr.renderFrame(sceneT * 60, 60);
    const beat = getTitanicBeat(sceneT);
    const stageIdx = sceneT < 6.5 ? 0 : sceneT < 12.5 ? 1 : sceneT < 16.0 ? 2 : sceneT < 23.0 ? 3 : 4;
    polarHud = {
      modeText: beat.mode,
      modeClass: (sceneT >= 9.5 && sceneT < 12.5) || (sceneT >= 16.0 && sceneT < 19.5) ? "is-coral" : "is-real",
      activeStage: stageIdx,
      reStars: 0,
      cbStars: 0,
      showBadge: false,
      badgeIcon: "★",
      badgeWord: "",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
      hudBorderColor: beat.accent,
    };
  } else if (isVolcanoCartoon) {
    const vc = ensureVolcanoCartoonReel();
    vc.renderFrame(sceneT * 60, 60);
    polarHud = {
      modeText: sceneT < 3.5 ? "HOOK" : sceneT < 8.0 ? "SUBDUCTION" : sceneT < 12.5 ? "MAGMA RISE" : sceneT < 18.0 ? "ERUPTION!" : "AFTERMATH",
      modeClass: sceneT >= 12.5 && sceneT < 18.0 ? "is-coral" : "is-real",
      activeStage: sceneT < 3.5 ? 0 : sceneT < 8.0 ? 1 : sceneT < 12.5 ? 2 : sceneT < 18.0 ? 3 : 4,
      reStars: 0,
      cbStars: 0,
      showBadge: false,
      badgeIcon: "★",
      badgeWord: "",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
      hudBorderColor: "",
    };
  } else if (isLaika) {
    const lk = ensureLaikaCartoonReel();
    lk.renderFrame(sceneT * 60, 60);
    polarHud = {
      modeText: sceneT < 4.5 ? "MOSCOW 1957" : sceneT < 10.5 ? "LAUNCH!" : sceneT < 18.5 ? "SPUTNIK 2" : sceneT < 23.5 ? "THE STARS" : "MEMORIAL",
      modeClass: sceneT >= 4.5 && sceneT < 10.5 ? "is-coral" : "is-real",
      activeStage: sceneT < 4.5 ? 0 : sceneT < 10.5 ? 1 : sceneT < 18.5 ? 2 : sceneT < 23.5 ? 3 : 4,
      reStars: 0,
      cbStars: 0,
      showBadge: false,
      badgeIcon: "★",
      badgeWord: "",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
      hudBorderColor: "#7bffcc",
    };
  } else if (isCustomScene) {
    const activeMod = isPolarBear
      ? polarBearScene
      : isOstrichEgg
        ? ostrichEggScene
        : isRoseLife
          ? roseLifeScene
          : is102Minutes
            ? minutes102Scene
            : minutes24Scene;
    const qTScene = Math.floor(sceneT * 20) / 20;
    polarHud = activeMod.updateAtTime(sceneT, beatPulse, qTScene);
  }

  // Determine active round (only runs for classic-350-vs-cb350 using sceneT)
  const isVs = !isCustomScene && sceneT < 1.5;
  const isPower = !isCustomScene && sceneT >= 1.5 && sceneT < 3.0;
  const isWeight = !isCustomScene && sceneT >= 3.0 && sceneT < 4.5;
  const isMileage = !isCustomScene && sceneT >= 4.5 && sceneT < 6.25;
  const isTech = !isCustomScene && sceneT >= 6.25 && sceneT < 8.0;
  const isPrice = !isCustomScene && sceneT >= 8.0;

  vsPropGroup.visible = isVs;
  powerPropGroup.visible = isPower;
  weightPropGroup.visible = isWeight;
  mileagePropGroup.visible = isMileage;
  techPropGroup.visible = isTech;
  pricePropGroup.visible = isPrice;

  // Pixel cloud drift
  for (let i = 0; i < cloudClusters.length; i++) {
    const c = cloudClusters[i];
    c.mesh.position.x = c.baseX + Math.sin(clampedT * Math.PI * 0.2 + i) * 0.28;
  }

  // Highway scrolling motion (active during Round 3 Mileage; stationary otherwise)
  const scrollOffset = isMileage ? ((clampedT - 4.5) * 4.8) % 2.4 : 0;
  for (const d of roadDashes) {
    let x = d.baseX - scrollOffset * 1.125;
    while (x < -9.5) x += 20.25;
    d.mesh.position.x = x;
  }
  for (const k of kerbBlocks) {
    let x = k.baseX - scrollOffset;
    while (x < -9.6) x += 20.4;
    k.mesh.position.x = x;
  }
  for (const prop of roadsideProps) {
    let x = prop.baseX - scrollOffset;
    while (x < -10.8) x += 21.6;
    prop.mesh.position.x = x;
  }

  // Quantized stepped engine/wheel motion (frozen at 9.0s+ SELECT YOUR BIKE screen)
  const isSelectFreeze = !isPolarBear && !isOstrichEgg && clampedT >= 9.0;
  const qT = isSelectFreeze ? 9.0 : Math.floor(clampedT * 20) / 20;

  // Default Bike Transforms (VS / Power / Tech / Price)
  reBike.root.position.set(-0.76, 0.0, 0.0);
  reBike.root.rotation.set(0, 0.38, 0);
  cbBike.root.position.set(0.76, 0.0, 0.0);
  cbBike.root.rotation.set(0, Math.PI - 0.38, 0);
  reBike.setCameraSide(1);
  cbBike.setCameraSide(-1); // keeps 310mm disc + megaphone exhaust facing camera
  reBike.chassis.position.y = 0;
  cbBike.chassis.position.y = 0;
  reBike.engineGlowMat.emissiveIntensity = 0;
  cbBike.engineGlowMat.emissiveIntensity = 0;
  cbBike.caliperMat.emissiveIntensity = 0;

  // 1. INTRO VS. SCREEN (0.00s - 1.50s)
  if (isVs) {
    const revVib = Math.sin(qT * 52) * 0.012;
    reBike.chassis.position.y = Math.abs(revVib);
    cbBike.chassis.position.y = Math.abs(Math.cos(qT * 56) * 0.012);
    for (const w of reBike.wheels) w.rotation.z = -qT * 3.5;
    for (const w of cbBike.wheels) w.rotation.z = -qT * 4.2;

    const slamScale = clampedT < 0.5 ? 0.5 + (clampedT / 0.5) * 0.5 : 1.0 + beatPulse * 0.18;
    vsPropGroup.scale.setScalar(slamScale);
    vsBackingRing.rotation.z = clampedT * 2.5;
    vsCore.rotation.y = clampedT * 3.2;

    actionPointLight.position.set(0, 1.08, 0.4);
    actionPointLight.color.setHex(PALETTE.amber);
    actionPointLight.intensity = 1.6 + beatPulse * 1.4;
  }

  // 2. ROUND 1: POWER (1.50s - 3.00s)
  else if (isPower) {
    const barProgress = THREE.MathUtils.clamp((clampedT - 1.5) / 0.65, 0, 1);
    const reCount = Math.ceil(barProgress * 8);
    const cbCount = Math.ceil(THREE.MathUtils.clamp((clampedT - 1.58) / 0.72, 0, 1) * 10);

    for (let i = 0; i < rePowerSegs.length; i++) {
      rePowerSegs[i].visible = i < reCount;
    }
    for (let i = 0; i < cbPowerSegs.length; i++) {
      cbPowerSegs[i].visible = i < cbCount;
      cbPowerSegs[i].scale.setScalar(i === cbCount - 1 ? 1.05 + beatPulse * 0.16 : 1.0);
    }

    pullArrow.visible = clampedT >= 2.12;
    pullArrow.position.y = 1.18 + Math.abs(Math.sin(clampedT * 9)) * 0.14;

    reBike.engineGlowMat.emissive.setHex(PALETTE.amber);
    reBike.engineGlowMat.emissiveIntensity = 0.42 + beatPulse * 0.35;
    cbBike.engineGlowMat.emissive.setHex(PALETTE.cyan);
    cbBike.engineGlowMat.emissiveIntensity = 0.58 + beatPulse * 0.55;
    reBike.chassis.position.y = Math.abs(Math.sin(qT * 58)) * 0.015;
    cbBike.chassis.position.y = Math.abs(Math.cos(qT * 64)) * 0.018;

    actionPointLight.position.set(0.5, 1.1, 0.3);
    actionPointLight.color.setHex(PALETTE.cyan);
    actionPointLight.intensity = 2.0 + beatPulse * 1.2;
  }

  // 3. ROUND 2: WEIGHT (3.00s - 4.50s)
  else if (isWeight) {
    // Classic 350 slams down at 3.00s (heavy compression, tires flush on plate top)
    const reDropAlpha = THREE.MathUtils.clamp((clampedT - 3.0) / 0.18, 0, 1);
    const reBounce = clampedT >= 3.18 ? Math.sin((clampedT - 3.18) * 14) * Math.exp(-(clampedT - 3.18) * 6) * 0.025 : 0;
    const rePlateY = 0.19 - reDropAlpha * 0.075 + reBounce;
    reScale.setPlateHeight(rePlateY);
    const rePlateTop = reScale.plateGroup.position.y + 0.03;
    const reBikeY = reDropAlpha < 1 ? THREE.MathUtils.lerp(0.88, rePlateTop, reDropAlpha * reDropAlpha) : rePlateTop;
    reBike.root.position.set(-0.76, reBikeY, 0.0);

    // CB350 lands lighter at 3.35s (gentle elastic bounce, springs compress cleanly)
    const cbLocal = clampedT - 3.35;
    let cbPlateY = 0.19;
    let cbBikeY = 0.96;
    if (cbLocal > 0) {
      const fall = THREE.MathUtils.clamp(cbLocal / 0.2, 0, 1);
      const bounce = cbLocal > 0.2 ? Math.abs(Math.sin((cbLocal - 0.2) * 12)) * Math.exp(-(cbLocal - 0.2) * 4.5) * 0.10 : 0;
      cbPlateY = 0.19 - fall * 0.032 + bounce * 0.12;
      cbScale.setPlateHeight(cbPlateY);
      const cbPlateTop = cbScale.plateGroup.position.y + 0.03;
      cbBikeY = fall < 1 ? THREE.MathUtils.lerp(0.96, cbPlateTop, fall * fall) : cbPlateTop + bounce;
    } else {
      cbScale.setPlateHeight(0.19);
    }
    cbBike.root.position.set(0.76, cbBikeY, 0.0);

    tank15Icon.visible = clampedT >= 3.75;
    tank15Icon.position.y = 1.28 + Math.sin(clampedT * 5) * 0.05;
    tank15Icon.rotation.y = clampedT * 2.4;

    actionPointLight.position.set(0.76, 1.0, 0.3);
    actionPointLight.color.setHex(PALETTE.amber);
    actionPointLight.intensity = 1.5 + beatPulse * 1.0;
  }

  // 4. ROUND 3: MILEAGE (4.50s - 6.25s)
  else if (isMileage) {
    const raceProg = THREE.MathUtils.clamp((clampedT - 4.5) / 1.75, 0, 1);
    const reX = THREE.MathUtils.lerp(-0.34, -0.72, raceProg);
    const cbX = THREE.MathUtils.lerp(-0.14, 0.56, raceProg);

    reBike.root.position.set(reX, 0.0, -0.58);
    reBike.root.rotation.set(0, 0.0, 0);
    cbBike.root.position.set(cbX, 0.0, 0.58);
    cbBike.root.rotation.set(0, 0.0, 0);
    cbBike.setCameraSide(1); // facing right in side-scroll race

    for (const w of reBike.wheels) w.rotation.z = -qT * 10.0;
    for (const w of cbBike.wheels) w.rotation.z = -qT * 13.5;
    reBike.chassis.position.y = Math.abs(Math.sin(qT * 36)) * 0.014;
    cbBike.chassis.position.y = Math.abs(Math.sin(qT * 42)) * 0.012;

    // Update anchor positions for Mileage callout
    anchorReBike.position.set(reX, 0.52, -0.58);
    anchorCbMileage.position.set(cbX, 1.02, 0.58);

    reFuelGauge.fg.position.set(reX, 1.02, -0.58);
    cbFuelGauge.fg.position.set(cbX, 1.02, 0.58);
    const reFuelBars = Math.max(1, 5 - Math.floor(raceProg * 3.6));
    const cbFuelBars = raceProg > 0.75 ? 4 : 5;
    for (let i = 0; i < 5; i++) {
      reFuelGauge.segs[i].visible = i < reFuelBars;
      cbFuelGauge.segs[i].visible = i < cbFuelBars;
    }

    for (let i = 0; i < speedStreaks.length; i++) {
      const sp = (clampedT * 3.2 + i * 0.2) % 1.0;
      speedStreaks[i].position.set(cbX - 0.5 - sp * 1.1, 0.22 + (i % 3) * 0.18, 0.58 + (i % 2 === 0 ? 0.12 : -0.12));
      speedStreaks[i].scale.x = 1.0 - sp * 0.5;
    }

    actionPointLight.position.set(cbX, 0.85, 0.85);
    actionPointLight.color.setHex(PALETTE.cyan);
    actionPointLight.intensity = 1.8 + beatPulse * 1.1;
  }

  // 5. ROUND 4: TECH (6.25s - 8.00s)
  else if (isTech) {
    reBike.root.position.set(-0.76, 0.0, 0.0);
    reBike.root.rotation.set(0, 0.40, 0);
    cbBike.root.position.set(0.74, 0.0, 0.0);
    cbBike.root.rotation.set(0, Math.PI - 0.52, 0);

    retroHalo.scale.setScalar(1.0 + Math.sin(clampedT * 4) * 0.04);
    retroCrest.position.y = 1.18 + Math.sin(clampedT * 4.5) * 0.05;
    retroCrest.rotation.y = clampedT * 2.2;

    const dropTimes = [6.375, 6.75, 7.125, 7.5];
    for (let i = 0; i < 4; i++) {
      const dtLocal = clampedT - dropTimes[i];
      const cg = techCubes[i].group;
      if (dtLocal < 0) {
        cg.visible = false;
      } else {
        cg.visible = true;
        const dropAlpha = THREE.MathUtils.clamp(dtLocal / 0.18, 0, 1);
        const ease = 1 - Math.pow(1 - dropAlpha, 3);
        const [tx, ty, tz] = techTargets[i];
        cg.position.set(tx, THREE.MathUtils.lerp(ty + 0.95, ty, ease), tz);
        cg.rotation.y = clampedT * 2.6 + i;
        cg.scale.setScalar(1.0 + beatPulse * 0.14);
      }
    }

    cbBike.caliperMat.emissive.setHex(PALETTE.cyan);
    cbBike.caliperMat.emissiveIntensity = clampedT >= 7.5 ? 0.65 + beatPulse * 0.65 : 0.15;

    actionPointLight.position.set(0.55, 0.95, 0.45);
    actionPointLight.color.setHex(PALETTE.cyan);
    actionPointLight.intensity = 1.9 + beatPulse * 1.2;
  }

  // 6. FINAL ROUND: PRICE & SELECT YOUR BIKE (8.00s - 10.00s)
  else if (isPrice) {
    const stackProg = THREE.MathUtils.clamp((clampedT - 8.0) / 0.75, 0, 1);
    const reCount = Math.ceil(stackProg * 7);
    const cbCount = Math.ceil(stackProg * 9);
    const coinSpinT = isSelectFreeze ? 9.0 : clampedT;
    for (let i = 0; i < reCoins.length; i++) {
      reCoins[i].visible = i < reCount;
      reCoins[i].rotation.y = coinSpinT * 2.0 + i * 0.2;
    }
    for (let i = 0; i < cbCoins.length; i++) {
      cbCoins[i].visible = i < cbCount;
      cbCoins[i].rotation.y = -coinSpinT * 2.0 + i * 0.2;
    }

    const selectActive = clampedT >= 9.0;
    splitDivider.visible = selectActive;
    selectCursor.visible = selectActive;
    if (selectActive) {
      const toggleLeft = Math.floor((clampedT - 9.0) * 4) % 2 === 0;
      selectCursor.position.x = toggleLeft ? -0.76 : 0.76;
      selectCursor.position.y = 1.18 + Math.abs(Math.sin(clampedT * 10)) * 0.08;
      splitDivider.scale.x = 1.0 + beatPulse * 0.45;
    }

    actionPointLight.position.set(0, 0.9, 0.6);
    actionPointLight.color.setHex(PALETTE.amberBright);
    actionPointLight.intensity = 2.0 + beatPulse * 1.2;
  }

  // 3D Pixel Star Burst over round winner when scoreboard star lights up
  const starEvents = [
    { t: 2.5, x: 0.76, color: PALETTE.cyan },
    { t: 4.25, x: 0.76, color: PALETTE.cyan },
    { t: 6.0, x: 0.56, color: PALETTE.cyan },
    { t: 7.75, x: 0.74, color: PALETTE.cyan },
    { t: 8.75, x: -0.76, color: PALETTE.amberBright },
  ];
  const activeStar = !isPolarBear && !isOstrichEgg
    ? starEvents.find((ev) => clampedT >= ev.t && clampedT < ev.t + 0.55)
    : null;
  if (activeStar) {
    const sp = (clampedT - activeStar.t) / 0.55;
    starBurstGroup.visible = true;
    starBarMat.color.setHex(activeStar.color);
    starBurstGroup.position.set(activeStar.x, 1.05 + sp * 0.55, 0.25);
    starBurstGroup.rotation.y = sp * Math.PI * 3.0;
    const sc = sp < 0.25 ? sp / 0.25 * 1.3 : 1.3 * (1 - (sp - 0.25) / 0.75);
    starBurstGroup.scale.setScalar(Math.max(0.01, sc));
  } else {
    starBurstGroup.visible = false;
  }

  // Reset static anchors when not in mileage
  if (!isMileage) {
    anchorReBike.position.set(-0.76, 0.52, 0.12);
    anchorCbMileage.position.set(0.76, 1.02, 0.12);
  }

  // Exhaust Rev Puffs (active in VS, Power, and Mileage)
  const showExhaust = isVs || isPower || isMileage;
  for (let i = 0; i < exhaustPuffs.length; i++) {
    const puff = exhaustPuffs[i];
    puff.visible = showExhaust;
    if (!showExhaust) continue;
    const isLeft = i % 2 === 0;
    const baseBike = isLeft ? reBike.root : cbBike.root;
    const p = (clampedT * 1.6 + i * 0.18) % 1.0;
    const dir = isMileage ? -1 : isLeft ? -1 : 1;
    puff.position.set(
      baseBike.position.x + dir * (0.62 + p * 0.55),
      0.20 + p * 0.24,
      baseBike.position.z + (isLeft ? 0.12 : -0.12),
    );
    puff.scale.setScalar((1 - p * 0.55) * 0.95);
    puff.material.opacity = (1 - p) * 0.72;
  }

  // Instanced Arcade Sparks & Speed Particles (paused on SELECT YOUR BIKE freeze)
  const pTime = isSelectFreeze ? 9.0 : clampedT;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const s = particleSeeds[i];
    const p = (s.phase + pTime * s.speed) % 1.0;
    if (isMileage) {
      const x = THREE.MathUtils.lerp(2.4, -2.4, p);
      dummyObj.position.set(x, s.yOff, s.zOff);
      dummyObj.scale.set(1.6, 0.55, 0.55);
      tmpColor.copy(i % 2 === 0 ? colCyan : colWhite);
    } else if (isPower || isTech) {
      const ang = p * Math.PI * 2 + i;
      const rad = 0.55 + (i % 4) * 0.22;
      dummyObj.position.set(
        (isTech ? 0.74 : 0.0) + Math.cos(ang) * rad,
        0.15 + p * 1.35,
        Math.sin(ang) * 0.35,
      );
      dummyObj.scale.setScalar(0.85 + beatPulse * 0.35);
      tmpColor.copy(i % 2 === 0 ? colCyan : colAmber);
    } else {
      dummyObj.position.set(s.xOff, 0.12 + Math.abs(Math.sin(p * Math.PI)) * 1.4, s.zOff);
      dummyObj.scale.setScalar(0.75 + beatPulse * 0.3);
      tmpColor.copy(i % 3 === 0 ? colCoral : i % 3 === 1 ? colAmber : colCyan);
    }
    dummyObj.rotation.set(0, 0, 0);
    dummyObj.updateMatrix();
    particleMesh.setMatrixAt(i, dummyObj.matrix);
    particleMesh.setColorAt(i, tmpColor);
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  // Camera Pose + Beat-Synced Impact Shake
  const pose = isPolarBear
    ? polarBearScene.getCameraPose(sceneT)
    : isOstrichEgg
      ? ostrichEggScene.getCameraPose(sceneT)
      : isRoseLife
        ? roseLifeScene.getCameraPose(sceneT)
        : is102Minutes
          ? minutes102Scene.getCameraPose(sceneT)
          : is24Minutes
            ? minutes24Scene.getCameraPose(sceneT)
            : isVolcanoCartoon || isTitanic || isLaika
              ? { pos: [0, 0, 10], target: [0, 0, 0], fov: 38 }
              : getCameraPose(sceneT);
  // Apply per-clip environment overrides (sky, fog, lighting, pixel density, edge strength)
  if (polarHud && polarHud.bgTexture) {
    if (scene.background !== polarHud.bgTexture) scene.background = polarHud.bgTexture;
  } else if (scene.background !== defaultArcadeSkyTex) {
    scene.background = defaultArcadeSkyTex;
  }

  if (polarHud && polarHud.fog) {
    if (!scene.fog || !scene.fog.isFogExp2) {
      scene.fog = new THREE.FogExp2(polarHud.fog.color, polarHud.fog.density);
    } else {
      scene.fog.color.setHex(polarHud.fog.color);
      scene.fog.density = polarHud.fog.density;
    }
  } else if (scene.fog) {
    scene.fog = null;
  }

  if (polarHud && polarHud.lighting) {
    const L = polarHud.lighting;
    hemiLight.color.setHex(L.hemiSky);
    hemiLight.groundColor.setHex(L.hemiGround);
    hemiLight.intensity = L.hemiInt;
    keyLight.color.setHex(L.keyColor);
    keyLight.intensity = L.keyInt;
    keyLight.position.set(L.keyPos[0], L.keyPos[1], L.keyPos[2]);
    rimLight.color.setHex(L.rimColor);
    rimLight.intensity = L.rimInt;
    rimLight.position.set(L.rimPos[0], L.rimPos[1], L.rimPos[2]);
  } else {
    hemiLight.color.setHex(0xffffff);
    hemiLight.groundColor.setHex(0x3b5880);
    hemiLight.intensity = 1.35;
    keyLight.color.setHex(0xfffaf0);
    keyLight.intensity = 2.25;
    keyLight.position.set(4.5, 8.0, 6.0);
    rimLight.color.setHex(0x8be9ff);
    rimLight.intensity = 0.9;
    rimLight.position.set(-5.5, 3.5, -4.0);
  }

  // Each scene always uses its own native pipeline (no runtime overlay from the New Video Style menu).
  const useVarPix = Boolean(polarHud && polarHud.useVariablePixelPipeline);
  renderPass.enabled = useVarPix;
  pixelatedPass.enabled = !useVarPix;
  bayerPass.enabled = !useVarPix;
  renderer.toneMapping = useVarPix ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = useVarPix ? 1.08 : 1.0;

  const targetPx = (polarHud && polarHud.pixelSize) ? polarHud.pixelSize : PIXEL_SIZE;
  if (bayerPass.uniforms.uPixelSize.value !== targetPx) {
    bayerPass.uniforms.uPixelSize.value = targetPx;
    if (typeof pixelatedPass.setPixelSize === "function") {
      pixelatedPass.setPixelSize(targetPx);
    }
  }
  const targetNormalEdge = (polarHud && polarHud.edgeStrength) ? polarHud.edgeStrength.normal : 0.46;
  const targetDepthEdge = (polarHud && polarHud.edgeStrength) ? polarHud.edgeStrength.depth : 0.68;
  pixelatedPass.normalEdgeStrength = targetNormalEdge;
  pixelatedPass.depthEdgeStrength = targetDepthEdge;

  const stageFrameEl = document.getElementById("stage-frame");
  if (stageFrameEl) {
    stageFrameEl.style.borderColor = (polarHud && polarHud.hudBorderColor) ? polarHud.hudBorderColor : "";
  }

  const isBeatHit = !isCustomScene && (
    (clampedT >= 0.5 && clampedT < 0.64) ||
    (clampedT >= 1.5 && clampedT < 1.64) ||
    (clampedT >= 3.0 && clampedT < 3.16) ||
    (clampedT >= 4.5 && clampedT < 4.64) ||
    (clampedT >= 6.25 && clampedT < 6.39) ||
    (clampedT >= 8.0 && clampedT < 8.14) ||
    (clampedT >= 9.0 && clampedT < 9.14)
  );
  const shakeAmt = clampedT >= 3.0 && clampedT < 3.16 ? 0.065 : 0.042;
  const shakeX = (polarHud && polarHud.shake) ? polarHud.shake.x : (isBeatHit ? Math.sin(clampedT * 155) * shakeAmt : 0);
  const shakeY = (polarHud && polarHud.shake) ? polarHud.shake.y : (isBeatHit ? Math.cos(clampedT * 185) * shakeAmt : 0);

  if (camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(pose.pos[0] + shakeX, pose.pos[1] + shakeY, pose.pos[2]);
  camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
  camera.updateMatrixWorld();

  // Bayer 4x4 Loop Dissolve
  let ditherFade = 0;
  if (clampedT < 0.12) {
    ditherFade = 1 - clampedT / 0.12;
  } else if (clampedT > DURATION - 0.25) {
    ditherFade = (clampedT - (DURATION - 0.25)) / 0.25;
  }
  bayerPass.uniforms.uFade.value = THREE.MathUtils.clamp(ditherFade, 0, 1);

  // Sync HUD Elements + 8-Bit Scoreboard + Layer Toggles
  let modeText = polarHud ? polarHud.modeText : "350CC VS.";
  let modeClass = polarHud ? polarHud.modeClass : "is-coral";
  let activeStage = polarHud ? polarHud.activeStage : -1;
  if (!polarHud) {
    if (isPower) {
      modeText = "R1: POWER";
      modeClass = "is-slow";
      activeStage = 0;
    } else if (isWeight) {
      modeText = "R2: WEIGHT";
      modeClass = "is-coral";
      activeStage = 1;
    } else if (isMileage) {
      modeText = "R3: MILEAGE";
      modeClass = "is-real";
      activeStage = 2;
    } else if (isTech) {
      modeText = "R4: TECH";
      modeClass = "is-real";
      activeStage = 3;
    } else if (isPrice) {
      modeText = "FINAL: PRICE";
      modeClass = "is-slow";
      activeStage = 4;
    }
  }

  const { reStars, cbStars } = polarHud
    ? { reStars: polarHud.reStars, cbStars: polarHud.cbStars }
    : getScoreboardState(clampedT);
  renderStarString(scoreReStarsEl, reStars, 4);
  renderStarString(scoreCbStarsEl, cbStars, 4);
  telemetryPillEl.classList.toggle("beat-pop", beatPulse > 0.45);
  telemetryPillEl.classList.toggle("star-earned", !polarHud && Boolean(activeStar));

  topicBannerEl.textContent = activeTopicBanner;
  topicBannerEl.style.display = layerVisibility.banner ? "" : "none";
  speedPill.style.display = layerVisibility.speed ? "" : "none";
  telemetryPillEl.style.display = layerVisibility.temp ? "" : "none";
  rpmLadderEl.style.display = layerVisibility.ladder ? "" : "none";
  headlinePopEl.style.display = layerVisibility.pop ? "" : "none";
  voCaptionEl.style.display = layerVisibility.captions ? "" : "none";

  speedLabel.textContent = modeText;
  speedPill.className = `speed-pill ${modeClass}${beatPulse > 0.35 ? " beat-flash" : ""}`;
  beatDotEl.classList.toggle("on", beatPulse > 0.35);
  bpmReadoutEl.textContent = `BEAT ${String(beatNum1).padStart(2, "0")}`;

  const ladderLabels = isPolarBear
    ? ["ACTIVE", "SNOW DEN", "FUR+4\"FAT", "PAW GRIP"]
    : isOstrichEgg
      ? ["01 HOOK", "02 WILD", "03 DRILL", "04 24 EGGS"]
      : isRoseLife
        ? ["01 HOOK", "02 PLANT", "03 WATER", "04 45° CUT", "05 REGROW"]
        : is102Minutes || is24Minutes
          ? ["F11 · 08:46", "F175 · 09:03", "F77 · 09:37", "F93 · 10:03", "10:28 FALL"]
          : isVolcanoCartoon
            ? ["01 HOOK", "02 PLATES", "03 MAGMA", "04 ERUPT!", "05 COOLING"]
            : isTitanic
              ? ["TITANIC", "GALA", "IMPACT", "FREEZING", "12,500 FT"]
              : isLaika
                ? ["MOSCOW", "LAUNCH!", "SPUTNIK 2", "THE STARS", "MEMORIAL"]
                : ["R1 POWER", "R2 WEIGHT", "R3 MILEAGE", "R4 TECH", "R5 PRICE"];

  for (const el of rungEls) {
    const st = Number(el.dataset.stage);
    const labelText = ladderLabels[st];
    el.style.display = labelText ? "" : "none";
    if (labelText) {
      const txtEl = el.querySelector(".rung-text");
      if (txtEl && txtEl.textContent !== labelText) txtEl.textContent = labelText;
    }
    const active = st === activeStage;
    el.classList.toggle("active", active);
    el.classList.toggle("cold", active && (st === 2 || st === 3));
    el.classList.toggle("warm", active && st === 1);
    el.classList.toggle("beat-pop", active && beatPulse > 0.45);
  }

  // VS. FIGHT! / SELECT YOUR BIKE / SLEEP badge (layerVisibility.sleep)
  if (polarHud) {
    sleepBadgeEl.hidden = !(layerVisibility.sleep && polarHud.showBadge);
    sleepBadgeEl.classList.remove("is-select", "is-fight");
    sleepIconEl.textContent = polarHud.badgeIcon;
    sleepWordEl.textContent = polarHud.badgeWord;
    sleepXEl.hidden = polarHud.badgeXHidden;
    sleepXEl.textContent = polarHud.badgeXText;
  } else {
    const showVsBadge = layerVisibility.sleep && isVs;
    const showSelectBadge = layerVisibility.sleep && clampedT >= 9.0;
    sleepBadgeEl.hidden = !(showVsBadge || showSelectBadge);
    if (showVsBadge) {
      sleepBadgeEl.classList.remove("is-select");
      sleepBadgeEl.classList.toggle("is-fight", clampedT >= 0.5);
      sleepIconEl.textContent = "⚡";
      sleepWordEl.textContent = clampedT >= 0.5 ? "350CC BATTLE — FIGHT!" : "ARCADE VS.";
      sleepXEl.hidden = !(clampedT >= 0.5 && clampedT < 0.72);
      sleepXEl.textContent = "FIGHT!";
    } else if (showSelectBadge) {
      sleepBadgeEl.classList.remove("is-fight");
      sleepBadgeEl.classList.add("is-select");
      const cursorOn = Math.floor((clampedT - 9.0) * 4) % 2 === 0;
      sleepIconEl.textContent = cursorOn ? "▶" : "▷";
      sleepWordEl.textContent = "SELECT YOUR BIKE";
      sleepXEl.hidden = true;
    }
  }

  const popCue = layerVisibility.pop
    ? POP_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (popCue && Array.isArray(popCue.chips)) {
    const SAFE_CHIP_CLASSES = new Set(["", "is-coral", "is-black", "is-cyan"]);
    const nodes = popCue.chips.map((ch) => {
      const div = document.createElement("div");
      const rawCls = String(ch?.cls || "").trim();
      div.className = SAFE_CHIP_CLASSES.has(rawCls) && rawCls ? `pop-chip ${rawCls}` : "pop-chip";
      div.textContent = String(ch?.text ?? "");
      return div;
    });
    headlinePopEl.replaceChildren(...nodes);
  } else {
    headlinePopEl.replaceChildren();
  }

  const voCue = layerVisibility.captions
    ? VOICEOVER_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (voCue && Array.isArray(voCue.lines)) {
    const lineNodes = voCue.lines.map((line) => {
      const span = document.createElement("span");
      span.className = "vo-line";
      span.textContent = String(line ?? "");
      return span;
    });
    voCaptionEl.replaceChildren(...lineNodes);
  } else {
    voCaptionEl.replaceChildren();
  }

  const activeCallout = layerVisibility.callout
    ? CALLOUT_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (activeCallout) {
    const localElapsed = clampedT - activeCallout.start;
    const typeProgress = THREE.MathUtils.clamp(localElapsed / 0.22, 0, 1);
    const lineProgress = THREE.MathUtils.clamp(localElapsed / 0.15, 0, 1);
    const easeLine = 1 - Math.pow(1 - lineProgress, 3);

    const rawTitle = String(activeCallout.title || "");
    const visibleTitle = rawTitle.slice(
      0,
      Math.max(1, Math.floor(rawTitle.length * typeProgress)),
    );

    const activeAnchorMap = isPolarBear
      ? polarBearScene.anchorMap
      : isOstrichEgg
        ? ostrichEggScene.anchorMap
        : isRoseLife
          ? roseLifeScene.anchorMap
          : is102Minutes
            ? minutes102Scene.anchorMap
            : is24Minutes
              ? minutes24Scene.anchorMap
              : ANCHOR_MAP;
    const anchorObj = activeAnchorMap[activeCallout.anchorKey] || activeAnchorMap.reBike || Object.values(activeAnchorMap)[0];
    anchorObj.getWorldPosition(projVec);
    projVec.project(camera);
    const ax = (projVec.x * 0.5 + 0.5) * STAGE_W;
    const ay = (-projVec.y * 0.5 + 0.5) * STAGE_H;

    const bx = Number(activeCallout.boxX) || 470;
    const by = Number(activeCallout.boxY) || 1345;
    const lx = THREE.MathUtils.lerp(ax, bx, easeLine);
    const ly = THREE.MathUtils.lerp(ay, by, easeLine);

    const SAFE_ACCENTS = new Set(["accent-cyan", "accent-coral", "accent-amber"]);
    const rawAccent = String(activeCallout.accent || "").trim();
    const accentCls = SAFE_ACCENTS.has(rawAccent) ? rawAccent : "accent-cyan";

    const box = document.createElement("div");
    box.className = `callout-box ${accentCls}`;
    box.style.left = `${(bx / STAGE_W) * 100}%`;
    box.style.top = `${(by / STAGE_H) * 100}%`;
    applyTransformToElement(box, "callout");

    const titleEl = document.createElement("div");
    titleEl.className = "callout-title";
    titleEl.textContent = visibleTitle;

    const subEl = document.createElement("div");
    subEl.className = "callout-sub";
    subEl.textContent = String(activeCallout.sub || "");

    box.append(titleEl, subEl);
    calloutLayer.replaceChildren(box);

    const svgNs = "http://www.w3.org/2000/svg";
    const line = document.createElementNS(svgNs, "line");
    line.setAttribute("x1", ax.toFixed(1));
    line.setAttribute("y1", ay.toFixed(1));
    line.setAttribute("x2", lx.toFixed(1));
    line.setAttribute("y2", ly.toFixed(1));
    line.setAttribute("stroke", "#FFFFFF");
    line.setAttribute("stroke-width", "3");

    const anchorRect = document.createElementNS(svgNs, "rect");
    anchorRect.setAttribute("x", (ax - 7).toFixed(1));
    anchorRect.setAttribute("y", (ay - 7).toFixed(1));
    anchorRect.setAttribute("width", "14");
    anchorRect.setAttribute("height", "14");
    anchorRect.setAttribute("fill", "#000000");
    anchorRect.setAttribute("stroke", "#FFB000");
    anchorRect.setAttribute("stroke-width", "3");

    leaderSvg.replaceChildren(line, anchorRect);
  } else {
    calloutLayer.replaceChildren();
    leaderSvg.replaceChildren();
  }

  scrubSlider.value = clampedT.toFixed(2);
  timeReadoutEl.textContent = `${clampedT.toFixed(2).padStart(5, "0")}s · B${String(beatNum1).padStart(2, "0")}`;
}

// ============================================================================
// Playback Loop & Controls
// ============================================================================
let currentTime = 0;
let isPlaying = true;
const timer = new THREE.Timer();
timer.connect(document);

function renderFrame() {
  timer.update();
  if (isRenderingVideo) return;
  const dt = Math.min(timer.getDelta(), 0.1);
  if (isPlaying) {
    currentTime = (currentTime + dt) % DURATION;
  }
  updateSceneAtTime(currentTime, isPlaying);
  if (activeSceneId !== "volcano-cartoon" && activeSceneId !== "titanic-1912" && activeSceneId !== "laika-space-dog") {
    composer.render();
  }
}

renderer.setAnimationLoop(renderFrame);

function unlockAudioOnGesture() {
  if (!audioUserMuted) {
    ensureAudioContext();
  }
}
window.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });
window.addEventListener("keydown", unlockAudioOnGesture, { passive: true });

playBtn.addEventListener("click", () => {
  isPlaying = !isPlaying;
  playBtn.textContent = isPlaying ? "PAUSE" : "PLAY";
  if (audioEnabled && !audioUserMuted) ensureAudioContext();
});

resetBtn.addEventListener("click", () => {
  currentTime = 0;
  lastStepIdx = -1;
  updateSceneAtTime(0, false);
});

const stepBackBtn = document.getElementById("step-back-btn");
const stepFwdBtn = document.getElementById("step-fwd-btn");
if (stepBackBtn) {
  stepBackBtn.addEventListener("click", () => {
    isPlaying = false;
    playBtn.textContent = "PLAY";
    currentTime = ((currentTime - BEAT_SEC) % DURATION + DURATION) % DURATION;
    updateSceneAtTime(currentTime, false);
  });
}
if (stepFwdBtn) {
  stepFwdBtn.addEventListener("click", () => {
    isPlaying = false;
    playBtn.textContent = "PLAY";
    currentTime = (currentTime + BEAT_SEC) % DURATION;
    updateSceneAtTime(currentTime, false);
  });
}

scrubSlider.addEventListener("input", (e) => {
  isPlaying = false;
  playBtn.textContent = "PLAY";
  currentTime = parseFloat(e.target.value) || 0;
  updateSceneAtTime(currentTime, false);
});

audioBtn.addEventListener("click", () => {
  audioEnabled = !audioEnabled;
  audioUserMuted = !audioEnabled;
  if (audioEnabled) {
    ensureAudioContext();
  } else if (audioCtx && audioCtx.state === "running") {
    audioCtx.suspend();
  }
  audioBtn.querySelector("span:last-child").textContent = audioEnabled ? "SFX" : "MUTE";
  audioBtn.classList.toggle("is-active", audioEnabled);
  scheduleAutosave();
});

function toggleCleanMode() {
  const active = document.body.classList.toggle("clean-mode");
  cleanBtn.classList.toggle("is-active", active);
}

cleanBtn.addEventListener("click", toggleCleanMode);
exitCleanBtn.addEventListener("click", toggleCleanMode);

function syncLayerButtons() {
  let anyVisible = false;
  for (const btn of layerBtns) {
    const key = btn.dataset.layer;
    const on = Boolean(layerVisibility[key]);
    btn.classList.toggle("is-active", on);
    if (on) anyVisible = true;
  }
  toggleAllTextBtn.textContent = anyVisible ? "ALL OFF" : "ALL ON";
}

for (const btn of layerBtns) {
  btn.addEventListener("click", () => {
    const key = btn.dataset.layer;
    layerVisibility[key] = !layerVisibility[key];
    syncLayerButtons();
    updateSceneAtTime(currentTime, false);
    scheduleAutosave();
  });
}

toggleAllTextBtn.addEventListener("click", () => {
  const anyVisible = Object.values(layerVisibility).some(Boolean);
  const next = !anyVisible;
  for (const key of Object.keys(layerVisibility)) {
    layerVisibility[key] = next;
  }
  syncLayerButtons();
  updateSceneAtTime(currentTime, false);
  scheduleAutosave();
});

safeZoneBtn.addEventListener("click", () => {
  const show = safeZoneGuideEl.hidden;
  safeZoneGuideEl.hidden = !show;
  safeZoneBtn.classList.toggle("is-active", show);
  scheduleAutosave();
});

syncLayerButtons();

// ============================================================================
// Video Render / Export Pipeline (720p, 1080p, 2K — WebGL + Active HUD + Audio)
// ============================================================================
const RENDER_PRESETS = {
  "720p": { w: 720, h: 1280, bps: 6_000_000, label: "720P" },
  "1080p": { w: 1080, h: 1920, bps: 12_000_000, label: "1080P" },
  "2k": { w: 1440, h: 2560, bps: 20_000_000, label: "2K" },
};

let isRenderingVideo = false;
let activeRecorder = null;
let renderTimerId = null;

function pickVideoMimeType() {
  // Prefer VP9/VP8 WebM before H.264 MP4 in MediaRecorder (macOS VideoToolbox avc1 + captureStream often outputs black frames)
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return "";
}

function drawHudToExportCanvas(ctx, exportW, exportH, t) {
  const clampedT = ((t % DURATION) + DURATION) % DURATION;
  const beatIdx0 = Math.floor(clampedT / BEAT_SEC);
  const beatNum1 = beatIdx0 + 1;

  const isPolarBear = activeSceneId === "polar-bear-survival";
  const isOstrichEgg = activeSceneId === "ostrich-egg";
  const isRoseLife = activeSceneId === "rose-life";
  const is102Minutes = activeSceneId === "102-minutes";
  const is24Minutes = activeSceneId === "102-minutes-24s";
  const isVolcanoCartoon = activeSceneId === "volcano-cartoon";
  const isTitanic = activeSceneId === "titanic-1912";
  const isLaika = activeSceneId === "laika-space-dog";
  const isCustomScene = isPolarBear || isOstrichEgg || isRoseLife || is102Minutes || is24Minutes || isVolcanoCartoon || isTitanic || isLaika;
  const nativeDur = isTitanic ? 30.0 : isLaika ? 30.0 : isVolcanoCartoon ? 24.0 : is24Minutes ? 24.0 : is102Minutes ? 45.0 : isRoseLife ? 20.0 : isOstrichEgg ? 15.0 : 10.0;
  const sceneT = (clampedT / DURATION) * nativeDur;

  const isVs = !isCustomScene && sceneT < 1.5;
  const isPower = !isCustomScene && sceneT >= 1.5 && sceneT < 3.0;
  const isWeight = !isCustomScene && sceneT >= 3.0 && sceneT < 4.5;
  const isMileage = !isCustomScene && sceneT >= 4.5 && sceneT < 6.25;
  const isTech = !isCustomScene && sceneT >= 6.25 && sceneT < 8.0;
  const isPrice = !isCustomScene && sceneT >= 8.0;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(exportW / STAGE_W, exportH / STAGE_H);
  try {
  ctx.textBaseline = "middle";
  const fontFamily = getActiveStyleFont(selectedPixelStyle);

  let activeTextAlpha = 1;
  let activeBoxAlpha = 1;

  const drawBox = (x, y, w, h, fill, stroke, strokeW = 3, radius = 0) => {
    if (activeBoxAlpha <= 0.001) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * activeBoxAlpha;
    ctx.fillStyle = fill;
    if (radius > 0 && typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeW;
        ctx.stroke();
      }
    } else {
      ctx.fillRect(x, y, w, h);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeW;
        ctx.strokeRect(x, y, w, h);
      }
    }
    ctx.globalAlpha = prevAlpha;
  };

  const drawText = (text, x, y, maxWidth = undefined) => {
    if (activeTextAlpha <= 0.001) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * activeTextAlpha;
    if (typeof maxWidth === "number" && maxWidth > 0) {
      ctx.fillText(text, x, y, maxWidth);
    } else {
      ctx.fillText(text, x, y);
    }
    ctx.globalAlpha = prevAlpha;
  };

  const withTextTransform = (key, pivotX, pivotY, fn) => {
    const tf = textTransforms[key] || { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
    const prevTextAlpha = activeTextAlpha;
    const prevBoxAlpha = activeBoxAlpha;
    activeTextAlpha = tf.textOpacity ?? 1;
    activeBoxAlpha = tf.boxOpacity ?? 1;
    ctx.save();
    if (tf.scale !== 1 || tf.x !== 0 || tf.y !== 0) {
      let dx = (tf.x / 100) * STAGE_W;
      let dy = (tf.y / 100) * STAGE_H;
      if (key === "captions") {
        // Keep caption center strictly inside safe stage margins during export
        const maxShift = Math.max(0, (STAGE_W * 0.5) - 240);
        dx = THREE.MathUtils.clamp(pivotX + dx, STAGE_W * 0.5 - maxShift, STAGE_W * 0.5 + maxShift) - pivotX;
      }
      ctx.translate(pivotX + dx, pivotY + dy);
      ctx.scale(tf.scale, tf.scale);
      ctx.translate(-pivotX, -pivotY);
    }
    try {
      fn();
    } finally {
      ctx.restore();
      activeTextAlpha = prevTextAlpha;
      activeBoxAlpha = prevBoxAlpha;
    }
  };

  // 1. Topic Title Banner
  if (layerVisibility.banner) {
    const bw = 842;
    const bh = isVolcanoCartoon ? 78 : 62;
    const bx = 510 - bw / 2;
    const by = 127;
    withTextTransform("banner", 510, by + bh / 2, () => {
      if (!isVolcanoCartoon) {
        drawBox(bx + 5, by + 5, bw, bh, "#000000", null);
      }
      drawBox(
        bx,
        by,
        bw,
        bh,
        isVolcanoCartoon ? "rgba(24,18,42,0.92)" : "rgba(0,0,0,0.92)",
        isVolcanoCartoon ? "#FFD24C" : "#FFB000",
        isVolcanoCartoon ? 4 : 3,
        isVolcanoCartoon ? 22 : 0,
      );
      ctx.fillStyle = "#FFD24C";
      ctx.font = isVolcanoCartoon ? `700 44px ${fontFamily}` : `26px ${fontFamily}`;
      ctx.textAlign = "center";
      drawText(activeTopicBanner, 510, by + bh / 2 + 2, bw - 36);
    });
  }

  // 2. Top-Left Round/Speed Pill
  if (layerVisibility.speed) {
    let modeText = "▶ 350CC VS.";
    let borderCol = "#FF4D33";
    if (isRoseLife) {
      if (sceneT < 3.5) { modeText = "▶ 01 HOOK"; borderCol = "#FF4D33"; }
      else if (sceneT < 7.5) { modeText = "▶ 02 PLANT"; borderCol = "#FFB000"; }
      else if (sceneT < 11.5) { modeText = "▶ 03 WATER"; borderCol = "#2CE8F5"; }
      else if (sceneT < 15.5) { modeText = "▶ 04 45° CUT"; borderCol = "#FFB000"; }
      else { modeText = "▶ 05 REGROW"; borderCol = "#2CE8F5"; }
    } else if (isOstrichEgg) {
      if (sceneT < 3.0) { modeText = "▶ 01 HOOK"; borderCol = "#FF4D33"; }
      else if (sceneT < 7.0) { modeText = "▶ 02 STORY"; borderCol = "#FFB000"; }
      else if (sceneT < 11.0) { modeText = "▶ 03 TWIST"; borderCol = "#2CE8F5"; }
      else { modeText = "▶ 04 QUESTION"; borderCol = "#FFB000"; }
    } else if (is24Minutes) {
      modeText =
        sceneT < 3.5 ? "▶ 08:45 AM" :
        sceneT < 10.2 ? "▶ 08:46 AM" :
        sceneT < 13.8 ? "▶ 09:03 AM" :
        sceneT < 16.8 ? "▶ 09:05 AM" :
        sceneT < 20.4 ? "▶ 09:37 AM" : "▶ 10:28 AM";
      borderCol = sceneT >= 20.4 ? "#FFB000" : sceneT >= 13.8 && sceneT < 16.8 ? "#2CE8F5" : "#FF3333";
    } else if (is102Minutes) {
      modeText =
        sceneT < 14.5 ? "▶ 08:46 AM" :
        sceneT < 21.0 ? "▶ 09:03 AM" :
        sceneT < 25.0 ? "▶ 09:37 AM" :
        sceneT < 29.0 ? "▶ 10:03 AM" :
        sceneT < 34.5 ? "▶ 09:59 AM" : "▶ 10:28 AM";
      borderCol = sceneT >= 37.0 ? "#2CE8F5" : "#FF3333";
    } else if (isPolarBear) {
      if (sceneT >= 2.0 && sceneT < 3.25) { modeText = "▶ SNOW DEN"; borderCol = "#FF4D33"; }
      else if (sceneT >= 4.5 && sceneT < 7.5) { modeText = "▶ MACRO 2X"; borderCol = "#FFB000"; }
      else if (sceneT >= 7.5 && sceneT < 9.5) { modeText = "▶ PAW GRIP"; borderCol = "#2CE8F5"; }
      else { modeText = "▶ REAL SPEED"; borderCol = "#2CE8F5"; }
    } else {
      if (isPower) { modeText = "▶ R1: POWER"; borderCol = "#FFB000"; }
      else if (isWeight) { modeText = "▶ R2: WEIGHT"; borderCol = "#FF4D33"; }
      else if (isMileage) { modeText = "▶ R3: MILEAGE"; borderCol = "#2CE8F5"; }
      else if (isTech) { modeText = "▶ R4: TECH"; borderCol = "#2CE8F5"; }
      else if (isPrice) { modeText = "▶ FINAL: PRICE"; borderCol = "#FFB000"; }
    }
    withTextTransform("speed", 70 + 128, 234 + 19, () => {
      drawBox(70, 234, 256, 38, "#000000", borderCol, 2.5);
      ctx.fillStyle = borderCol;
      ctx.font = `13px ${fontFamily}`;
      ctx.textAlign = "left";
      drawText(modeText, 84, 254);
    });
  }

  // 3. Top-Right 8-Bit Scoreboard (Bike Compare only)
  if (layerVisibility.temp && !isCustomScene) {
    const { reStars, cbStars } = getScoreboardState(sceneT);
    const starHighlight =
      (sceneT >= 2.5 && sceneT < 3.05) ||
      (sceneT >= 4.25 && sceneT < 4.8) ||
      (sceneT >= 6.0 && sceneT < 6.55) ||
      (sceneT >= 7.75 && sceneT < 8.3) ||
      (sceneT >= 8.75 && sceneT < 9.3);
    withTextTransform("temp", 744 + 104, 234 + 36, () => {
      drawBox(744, 234, 208, 72, "rgba(0,0,0,0.92)", starHighlight ? "#2CE8F5" : "#FFB000", 2.5);
      ctx.font = `10px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFD24C";
      drawText("SCORE ★", 850, 249);
      ctx.font = `12px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFD24C";
      drawText("RE", 760, 272);
      ctx.fillStyle = "#2CE8F5";
      drawText("CB", 760, 293);

      const drawStars = (count, y, litColor) => {
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i < count ? litColor : "#2F4563";
          drawText(i < count ? "★" : "☆", 830 + i * 28, y);
        }
      };
      drawStars(reStars, 272, "#FFD24C");
      drawStars(cbStars, 293, "#2CE8F5");
    });
  }

  // 4. Right-Side Mode/Round Ladder
  if (layerVisibility.ladder) {
    const lx = 762;
    const ly = 470;
    const lw = 190;
    const stages = is102Minutes || is24Minutes
      ? [
          { label: "F11 · 08:46", col: "#FF3333", bg: "#240905" },
          { label: "F175 · 09:03", col: "#FF3333", bg: "#240905" },
          { label: "F77 · 09:37", col: "#FFB000", bg: "#1F1704" },
          { label: "F93 · 10:03", col: "#FFB000", bg: "#1F1704" },
          { label: "10:28 FALL", col: "#FF3333", bg: "#240905" },
        ]
      : isRoseLife
      ? [
          { label: "01 HOOK", col: "#FF4D33", bg: "#240905" },
          { label: "02 PLANT", col: "#FFB000", bg: "#1F1704" },
          { label: "03 WATER", col: "#2CE8F5", bg: "#061D24" },
          { label: "04 45° CUT", col: "#FFB000", bg: "#1F1704" },
          { label: "05 REGROW", col: "#2CE8F5", bg: "#061D24" },
        ]
      : isOstrichEgg
        ? [
            { label: "01 HOOK", col: "#FF4D33", bg: "#240905" },
            { label: "02 WILD", col: "#FFB000", bg: "#1F1704" },
            { label: "03 DRILL", col: "#2CE8F5", bg: "#061D24" },
            { label: "04 24 EGGS", col: "#FFB000", bg: "#1F1704" },
          ]
        : isPolarBear
          ? [
              { label: "ACTIVE", col: "#2CE8F5", bg: "#061D24" },
              { label: "SNOW DEN", col: "#FF4D33", bg: "#240905" },
              { label: "FUR+4\"FAT", col: "#FFB000", bg: "#1F1704" },
              { label: "PAW GRIP", col: "#2CE8F5", bg: "#061D24" },
            ]
          : [
              { label: "R1 POWER", col: "#FFB000", bg: "#1F1704" },
              { label: "R2 WEIGHT", col: "#FF4D33", bg: "#240905" },
              { label: "R3 MILEAGE", col: "#2CE8F5", bg: "#061D24" },
              { label: "R4 TECH", col: "#2CE8F5", bg: "#061D24" },
              { label: "R5 PRICE", col: "#FFB000", bg: "#1F1704" },
            ];
    const boxH = 56 + stages.length * 29;
    withTextTransform("ladder", lx + lw / 2, ly + boxH / 2, () => {
      drawBox(lx, ly, lw, boxH, "rgba(0,0,0,0.88)", "#2B4263", 2.5);
      ctx.fillStyle = "#8CA3BA";
      ctx.font = `11px ${fontFamily}`;
      ctx.textAlign = "center";
      drawText(isCustomScene ? "STAGE" : "ROUND", lx + lw / 2, ly + 18);

      let activeStage = -1;
      if (is24Minutes) {
        activeStage = sceneT < 3.5 ? 0 : sceneT < 6.8 ? 1 : sceneT < 13.8 ? 2 : sceneT < 20.4 ? 3 : 4;
      } else if (is102Minutes) {
        activeStage = sceneT < 5.0 ? 0 : sceneT < 13.0 ? 1 : sceneT < 21.0 ? 2 : sceneT < 29.0 ? 3 : 4;
      } else if (isRoseLife) {
        activeStage = sceneT < 3.5 ? 0 : sceneT < 7.5 ? 1 : sceneT < 11.5 ? 2 : sceneT < 15.5 ? 3 : 4;
      } else if (isOstrichEgg) {
        activeStage = sceneT < 3.0 ? 0 : sceneT < 7.0 ? 1 : sceneT < 11.0 ? 2 : 3;
      } else if (isPolarBear) {
        activeStage = sceneT >= 2.0 && sceneT < 3.25 ? 1 : sceneT >= 4.5 && sceneT < 7.5 ? 2 : sceneT >= 7.5 && sceneT < 9.5 ? 3 : 0;
      } else {
        activeStage = isPower ? 0 : isWeight ? 1 : isMileage ? 2 : isTech ? 3 : isPrice ? 4 : -1;
      }

      for (let i = 0; i < stages.length; i++) {
        const ry = ly + 34 + i * 29;
        const on = i === activeStage;
        const st = stages[i];
        drawBox(lx + 8, ry, lw - 16, 24, on ? st.bg : "#080D16", on ? st.col : "#1E2E47", 1.5);
        if (activeBoxAlpha > 0.001) {
          const prevA = ctx.globalAlpha;
          ctx.globalAlpha = prevA * activeBoxAlpha;
          ctx.fillStyle = on ? st.col : "#1C2A40";
          ctx.fillRect(lx + 14, ry + 7, 10, 10);
          ctx.globalAlpha = prevA;
        }
        ctx.fillStyle = on ? st.col : "#5C7A99";
        ctx.font = `10px ${fontFamily}`;
        ctx.textAlign = "left";
        drawText(st.label, lx + 30, ry + 13);
      }
      ctx.fillStyle = "#FFB000";
      ctx.font = `11px ${fontFamily}`;
      ctx.textAlign = "center";
      drawText(`BEAT ${String(beatNum1).padStart(2, "0")}`, lx + lw / 2, ly + boxH - 14);
    });
  }

  // 5. On-Screen Text Pop Chips
  if (layerVisibility.pop) {
    const popCue = POP_CUES.find((c) => clampedT >= c.start && clampedT < c.end);
    if (popCue) {
      ctx.font = isVolcanoCartoon ? `700 28px ${fontFamily}` : `14px ${fontFamily}`;
      const padX = isVolcanoCartoon ? 44 : 24;
      const chipH = isVolcanoCartoon ? 56 : 36;
      const gap = isVolcanoCartoon ? 16 : 10;
      const widths = popCue.chips.map((ch) => ctx.measureText(ch.text).width + padX);
      const maxRowW = 940;

      // Wrap chips neatly across centered rows so 2-3 science info pills never clip off-screen!
      const rows = [];
      let curRow = [];
      let curW = 0;
      for (let i = 0; i < popCue.chips.length; i++) {
        const cw = widths[i];
        if (curRow.length > 0 && curW + gap + cw > maxRowW) {
          rows.push({ items: curRow, totalW: curW });
          curRow = [];
          curW = 0;
        }
        curRow.push({ ch: popCue.chips[i], cw });
        curW += (curRow.length > 1 ? gap : 0) + cw;
      }
      if (curRow.length > 0) rows.push({ items: curRow, totalW: curW });

      withTextTransform("pop", 510, 344, () => {
        for (let rIdx = 0; rIdx < rows.length; rIdx++) {
          const row = rows[rIdx];
          let cx = 510 - row.totalW / 2;
          const ry = 326 + rIdx * (chipH + 12);
          for (const { ch, cw } of row.items) {
            const bg = isVolcanoCartoon
              ? (ch.cls === "is-coral" ? "#E8452A" :
                 ch.cls === "is-cyan" ? "#3FD4F5" :
                 ch.cls === "is-black" ? "#181428" : "#FFD24C")
              : (ch.cls === "is-coral" ? "#FF4D33" :
                 ch.cls === "is-cyan" ? "#2CE8F5" :
                 ch.cls === "is-black" ? "#000000" : "#FFB000");
            const fg = isVolcanoCartoon
              ? (ch.cls === "is-coral" || ch.cls === "is-black" ? "#FFFAF0" : "#141224")
              : (ch.cls === "is-coral" ? "#FFFFFF" :
                 ch.cls === "is-black" ? "#FFD24C" : "#000000");
            const border = isVolcanoCartoon
              ? (ch.cls === "is-black" ? "#FFD24C" : "#141224")
              : (ch.cls === "is-black" ? "#FFFFFF" : "#000000");
            if (!isVolcanoCartoon) {
              drawBox(cx + 3, ry + 3, cw, chipH, "#000000", null);
            }
            drawBox(cx, ry, cw, chipH, bg, border, isVolcanoCartoon ? 4 : 2.5, isVolcanoCartoon ? chipH / 2 : 0);
            ctx.fillStyle = fg;
            ctx.textAlign = "center";
            drawText(ch.text, cx + cw / 2, ry + chipH / 2 + 1);
            cx += cw + gap;
          }
        }
      });
    }
  }

  // 6. Arcade VS. / Select Your Bike Badge
  if (layerVisibility.sleep && (isVs || clampedT >= 9.0)) {
    const isSel = clampedT >= 9.0;
    const isFight = isVs && clampedT >= 0.5;
    const fightFlash = isFight && Math.floor(clampedT * 8) % 2 === 1;
    const text = isSel
      ? `${Math.floor((clampedT - 9.0) * 4) % 2 === 0 ? "▶" : "▷"} SELECT YOUR BIKE`
      : isFight
        ? "⚡ 350CC BATTLE — FIGHT!"
        : "⚡ ARCADE VS.";
    const bw = isFight ? 420 : 350;
    withTextTransform("sleep", 510, 468, () => {
      drawBox(
        510 - bw / 2,
        444,
        bw,
        48,
        fightFlash ? "rgba(45,10,4,0.95)" : "rgba(0,0,0,0.94)",
        isSel ? "#2CE8F5" : fightFlash ? "#FF4D33" : "#FFB000",
        3,
      );
      ctx.font = `14px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillStyle = isSel ? "#FFFFFF" : "#FFD24C";
      drawText(text, 510, 469);
    });
  }

  // 7. Callout Box + 3D Leader Line
  if (layerVisibility.callout) {
    const activeCallout = CALLOUT_CUES.find((c) => clampedT >= c.start && clampedT < c.end);
    if (activeCallout) {
      const localElapsed = clampedT - activeCallout.start;
      const typeProgress = THREE.MathUtils.clamp(localElapsed / 0.22, 0, 1);
      const lineProgress = THREE.MathUtils.clamp(localElapsed / 0.15, 0, 1);
      const easeLine = 1 - Math.pow(1 - lineProgress, 3);
      const visibleTitle = activeCallout.title.slice(
        0,
        Math.max(1, Math.floor(activeCallout.title.length * typeProgress)),
      );

      const activeAnchorMap = isPolarBear
      ? polarBearScene.anchorMap
      : isOstrichEgg
        ? ostrichEggScene.anchorMap
        : isRoseLife
          ? roseLifeScene.anchorMap
          : is102Minutes
            ? minutes102Scene.anchorMap
            : is24Minutes
              ? minutes24Scene.anchorMap
              : ANCHOR_MAP;
    const anchorObj = activeAnchorMap[activeCallout.anchorKey] || activeAnchorMap.reBike || Object.values(activeAnchorMap)[0];
      anchorObj.getWorldPosition(projVec);
      projVec.project(camera);
      const ax = (projVec.x * 0.5 + 0.5) * STAGE_W;
      const ay = (-projVec.y * 0.5 + 0.5) * STAGE_H;
      const bx = activeCallout.boxX;
      const by = activeCallout.boxY;
      const lx = THREE.MathUtils.lerp(ax, bx, easeLine);
      const ly = THREE.MathUtils.lerp(ay, by, easeLine);

      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      drawBox(ax - 7, ay - 7, 14, 14, "#000000", "#FFB000", 3);

      const boxW = 350;
      const boxH = 58;
      const borderCol =
        activeCallout.accent === "accent-cyan" ? "#2CE8F5" :
        activeCallout.accent === "accent-coral" ? "#FF4D33" : "#FFB000";
      withTextTransform("callout", bx, by, () => {
        drawBox(bx - boxW / 2, by - boxH / 2, boxW, boxH, "#000000", borderCol, 2.5);
        ctx.textAlign = "center";
        ctx.fillStyle = borderCol;
        ctx.font = `14px ${fontFamily}`;
        drawText(visibleTitle, bx, by - 10);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `10px ${fontFamily}`;
        drawText(activeCallout.sub, bx, by + 13);
      });
    }
  }

  // 8. 2-Line Voiceover Captions (above 320px bottom dead zone)
  if (layerVisibility.captions) {
    const voCue = VOICEOVER_CUES.find((c) => clampedT >= c.start && clampedT < c.end);
    if (voCue) {
      const cw = isVolcanoCartoon ? 886 : 842;
      const ch = isVolcanoCartoon ? 112 : 78;
      const cx = 510 - cw / 2;
      const cy = 1920 - 350 - ch;
      withTextTransform("captions", 510, cy + ch / 2, () => {
        drawBox(
          cx,
          cy,
          cw,
          ch,
          isVolcanoCartoon ? "rgba(22,18,40,0.92)" : "rgba(0,0,0,0.92)",
          isVolcanoCartoon ? "#FFD24C" : "#2B4263",
          isVolcanoCartoon ? 4.5 : 2.5,
          isVolcanoCartoon ? 24 : 0,
        );
        ctx.fillStyle = isVolcanoCartoon ? "#FFFAF0" : "#E6F2FF";
        ctx.font = isVolcanoCartoon ? `700 32px ${fontFamily}` : `14px ${fontFamily}`;
        ctx.textAlign = "center";
        const tfCap = textTransforms.captions || { scale: 1, x: 0 };
        const maxCapW = Math.max(200, (STAGE_W - 64) / Math.max(0.5, tfCap.scale));
        drawText(voCue.lines[0], 510, cy + (isVolcanoCartoon ? 36 : 25), Math.min(cw - 36, maxCapW));
        drawText(voCue.lines[1], 510, cy + (isVolcanoCartoon ? 78 : 53), Math.min(cw - 36, maxCapW));
      });
    }
  }

  // 9. Beat Pulse Dot
  const beatFrac = clampedT / BEAT_SEC - beatIdx0;
  const beatPulse = beatFrac < 0.24 ? 1 - beatFrac / 0.24 : 0;
  drawBox(70, 1554, 12, 12, beatPulse > 0.35 ? "#FFB000" : "#1C2A40", "#FFFFFF", 1.5);
  } finally {
    ctx.restore();
  }
}

function finishRenderUI({ keepErrorModal = false } = {}) {
  isRenderingVideo = false;
  if (renderTimerId !== null) {
    clearTimeout(renderTimerId);
    renderTimerId = null;
  }
  if (!keepErrorModal) {
    renderOverlay.hidden = true;
    if (cancelRenderBtn) cancelRenderBtn.textContent = "Cancel";
  } else if (cancelRenderBtn) {
    cancelRenderBtn.textContent = "Close";
  }
  renderBtn.disabled = false;
  for (const rb of resBtns) rb.disabled = false;
}

function showExportErrorInModal(title, detail) {
  console.error(`[PIXELDANCE Export] ${title}: ${detail}`);
  renderOverlay.hidden = false;
  renderStatus.textContent = title;
  renderMeta.textContent = detail;
  finishRenderUI({ keepErrorModal: true });
}

function cancelVideoRender() {
  if (!isRenderingVideo) {
    // Allow "Close" button to dismiss an error modal after export stopped
    finishRenderUI({ keepErrorModal: false });
    isPlaying = true;
    playBtn.textContent = "PAUSE";
    return;
  }
  if (activeRecorder && activeRecorder.state !== "inactive") {
    activeRecorder.onstop = null;
    activeRecorder.stop();
  }
  activeRecorder = null;
  finishRenderUI({ keepErrorModal: false });
  isPlaying = true;
  playBtn.textContent = "PAUSE";
}

async function startVideoRender() {
  if (isRenderingVideo) return;
  const presetKey = selectedRenderRes;
  const preset = RENDER_PRESETS[presetKey] || RENDER_PRESETS["1080p"];

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  if (audioEnabled && !audioUserMuted) {
    ensureAudioContext();
  }

  // Check if local server has FFmpeg available when FFmpeg mode is selected
  let ffmpegAvailable = false;
  if (selectedExportMode === "ffmpeg") {
    try {
      const capResp = await fetch("/api/export/capabilities");
      if (capResp.ok) {
        const capData = await capResp.json();
        ffmpegAvailable = Boolean(capData.ffmpegAvailable);
        serverFfmpegAvailable = ffmpegAvailable;
        syncExportModeUI();
      }
    } catch {
      ffmpegAvailable = false;
    }
    if (!ffmpegAvailable) {
      alert("FFmpeg is not installed on this Mac.\n\nRun: brew install ffmpeg\nand restart server.py — or switch the toggle to Browser mode.");
      return;
    }
  }

  const mimeType = pickVideoMimeType();
  if (!ffmpegAvailable && !mimeType) {
    alert("Neither local FFmpeg nor MediaRecorder is available.");
    return;
  }

  isRenderingVideo = true;
  isPlaying = false;
  playBtn.textContent = "PLAY";
  renderBtn.disabled = true;
  for (const rb of resBtns) rb.disabled = true;
  renderOverlay.hidden = false;
  renderStatus.textContent = `Warming shaders for ${preset.label} (${preset.w}×${preset.h})...`;
  renderBarFill.style.width = "0%";
  renderMeta.textContent = `0.00s / ${DURATION.toFixed(2)}s`;

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = preset.w;
  exportCanvas.height = preset.h;
  const ctx = exportCanvas.getContext("2d", { alpha: false, willReadFrequently: true });

  const fps = 30;
  const totalFrames = Math.round(DURATION * fps);

  const getDedicatedReel = () => {
    if (activeSceneId === "titanic-1912") return ensureTitanicReel();
    if (activeSceneId === "laika-space-dog") return ensureLaikaCartoonReel();
    if (activeSceneId === "volcano-cartoon") return ensureVolcanoCartoonReel();
    return null;
  };

  // Ensure scene background + context loss listener + shader warmup before Frame 0
  if (!scene.background) scene.background = defaultArcadeSkyTex;
  const warmDedicated = getDedicatedReel();
  if (warmDedicated?.domElement) attachContextLossHandlers(warmDedicated.domElement);
  try {
    if (warmDedicated?.renderer && warmDedicated?.scene && warmDedicated?.camera) {
      warmDedicated.renderer.compile(warmDedicated.scene, warmDedicated.camera);
    } else {
      renderer.compile(scene, camera);
    }
  } catch {
    // Continue gracefully if a custom scene manages compilation internally
  }

  lastStepIdx = -1;
  currentTime = 0;
  exportFrameIndex = 0;

  const paintFrameAt = (tSec) => {
    currentTime = Math.min(DURATION - 0.001, Math.max(0, tSec));
    renderer.setPixelRatio(1);
    if (camera.aspect !== STAGE_W / STAGE_H) {
      camera.aspect = STAGE_W / STAGE_H;
      camera.updateProjectionMatrix();
    }
    updateSceneAtTime(currentTime, audioEnabled && !audioUserMuted);
    const dedicatedReel = getDedicatedReel();
    const isDedicatedExport = Boolean(dedicatedReel);
    if (!isDedicatedExport) {
      composer.render();
    } else if (dedicatedReel.domElement) {
      attachContextLossHandlers(dedicatedReel.domElement);
    }

    const activeRenderer = dedicatedReel ? dedicatedReel.renderer : renderer;
    const srcCanvas = dedicatedReel ? dedicatedReel.domElement : canvas;
    if (activeRenderer && activeRenderer.domElement !== srcCanvas) {
      throw new Error("Canvas mismatch: activeRenderer.domElement !== captured srcCanvas");
    }
    if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) {
      throw new Error(`Invalid source canvas dimensions (${srcCanvas?.width}x${srcCanvas?.height})`);
    }

    const glCtx = activeRenderer.getContext();
    if (glCtx && typeof glCtx.finish === "function") {
      glCtx.finish(); // Guarantee GPU completes all passes before readback
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = isDedicatedExport;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, preset.w, preset.h);
    ctx.drawImage(srcCanvas, 0, 0, srcCanvas.width, srcCanvas.height, 0, 0, preset.w, preset.h);

    // Verify at least one non-black pixel was copied from WebGL (catch silent black-frame readbacks)
    const samplePts = [
      [0.5, 0.5],
      [0.25, 0.25],
      [0.75, 0.25],
      [0.25, 0.75],
      [0.75, 0.75],
    ];
    let maxLuma = 0;
    for (const [nx, ny] of samplePts) {
      const px = ctx.getImageData(Math.floor(preset.w * nx), Math.floor(preset.h * ny), 1, 1).data;
      maxLuma = Math.max(maxLuma, px[0], px[1], px[2]);
    }
    if (maxLuma === 0 && exportFrameIndex === 0) {
      console.warn(`[PIXELDANCE Export] Frame ${exportFrameIndex} sampled 0x000000 from ${srcCanvas.className || srcCanvas.id}`);
    }

    drawHudToExportCanvas(ctx, preset.w, preset.h, currentTime);
    ctx.getImageData(0, 0, 1, 1);
  };

  const waitWhileContextLost = async () => {
    while (isWebglContextLost && isRenderingVideo) {
      await new Promise((r) => setTimeout(r, 150));
    }
  };

  const awaitAnimationFrame = () =>
    new Promise((resolve) => requestAnimationFrame(() => resolve()));

  const canvasToPngBlob = (targetCanvas) =>
    new Promise((resolve) => targetCanvas.toBlob((blob) => resolve(blob), "image/png"));

  const readErrorPayload = async (resp, fallbackMsg) => {
    let detail = fallbackMsg;
    try {
      const txt = await resp.text();
      try {
        const parsed = JSON.parse(txt);
        if (parsed?.error) detail = parsed.error;
      } catch {
        if (txt) detail = txt.slice(0, 200);
      }
    } catch {
      // Keep fallbackMsg
    }
    console.error(`[PIXELDANCE Export] ${resp.url} -> HTTP ${resp.status}: ${detail}`);
    return `HTTP ${resp.status}: ${detail}`;
  };

  // Warm up Frame 0 before capture begins
  try {
    paintFrameAt(0);
    await awaitAnimationFrame();
  } catch (err) {
    showExportErrorInModal("Export Warmup Failed", err.message);
    return;
  }

  // Mode A: Frame-by-frame PNG upload + local FFmpeg H.264/MP4 mux
  if (ffmpegAvailable) {
    renderStatus.textContent = `Offline Rendering ${preset.label} (FFmpeg)...`;
    let sessionId = null;
    try {
      const startResp = await fetch("/api/export/start", {
        method: "POST",
        headers: { "X-PixelDance-Client": "1" },
      });
      if (!startResp.ok) {
        throw new Error(await readErrorPayload(startResp, "Failed to start export"));
      }
      const startData = await startResp.json();
      if (!startData.ok || !startData.sessionId) {
        throw new Error(startData.error || "Missing export sessionId");
      }
      sessionId = startData.sessionId;

      for (let frame = 0; frame < totalFrames; frame += 1) {
        if (!isRenderingVideo) return;
        await waitWhileContextLost();
        exportFrameIndex = frame;
        const tSec = frame / fps;
        paintFrameAt(tSec);
        await awaitAnimationFrame();
        const pngBlob = await canvasToPngBlob(exportCanvas);
        if (!pngBlob || pngBlob.size === 0) {
          throw new Error(`Frame ${frame} PNG encode returned empty blob`);
        }

        const upResp = await fetch(`/api/export/frame?id=${encodeURIComponent(sessionId)}&frame=${frame}`, {
          method: "POST",
          headers: { "X-PixelDance-Client": "1", "Content-Type": "application/octet-stream" },
          body: pngBlob,
        });
        if (!upResp.ok) {
          throw new Error(await readErrorPayload(upResp, `Frame ${frame} upload failed`));
        }

        const pct = Math.min(100, ((frame + 1) / totalFrames) * 100);
        renderBarFill.style.width = `${pct.toFixed(1)}%`;
        renderMeta.textContent = `Frame ${frame + 1} / ${totalFrames} · ${tSec.toFixed(2)}s`;
      }

      renderStatus.textContent = "Muxing H.264 MP4 with FFmpeg...";
      const finResp = await fetch(
        `/api/export/finish?id=${encodeURIComponent(sessionId)}&fps=${fps}`,
        { method: "POST", headers: { "X-PixelDance-Client": "1" } },
      );
      if (!finResp.ok) {
        throw new Error(await readErrorPayload(finResp, "FFmpeg mux failed"));
      }
      const mp4Blob = await finResp.blob();
      if (!mp4Blob || mp4Blob.size === 0) {
        throw new Error("Server returned empty MP4 file");
      }
      const url = URL.createObjectURL(mp4Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeProjectId}-${presetKey}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      finishRenderUI({ keepErrorModal: false });
      isPlaying = true;
      playBtn.textContent = "PAUSE";
    } catch (err) {
      showExportErrorInModal("FFmpeg Export Failed", err.message);
    }
    return;
  }

  // Mode B: Offline Manual Frame-by-Frame Capture (captureStream(0) + requestFrame)
  renderStatus.textContent = `Offline Rendering ${preset.label} (${preset.w}×${preset.h})...`;
  const stream = exportCanvas.captureStream(0);
  const videoTrack = stream.getVideoTracks()[0];
  if (!videoTrack || typeof videoTrack.requestFrame !== "function") {
    showExportErrorInModal(
      "Browser Capture Unsupported",
      "CanvasCaptureMediaStreamTrack.requestFrame() is not supported in this browser. Switch to FFmpeg mode.",
    );
    return;
  }

  if (audioEnabled && !audioUserMuted && audioDest) {
    for (const track of audioDest.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
  }

  const chunks = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: preset.bps,
  });
  activeRecorder = recorder;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onerror = (ev) => {
    const errMsg = ev?.error?.message || "MediaRecorder encoding error";
    activeRecorder = null;
    showExportErrorInModal("Browser Export Failed", errMsg);
  };

  recorder.onstop = () => {
    if (chunks.length === 0) {
      activeRecorder = null;
      showExportErrorInModal("Browser Export Failed", "Recorder stopped with 0 encoded video chunks.");
      return;
    }
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeProjectId}-120bpm-${presetKey}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    activeRecorder = null;
    finishRenderUI({ keepErrorModal: false });
    isPlaying = true;
    playBtn.textContent = "PAUSE";
  };

  recorder.start(250);

  try {
    for (let frame = 0; frame < totalFrames; frame += 1) {
      if (!isRenderingVideo) return;
      await waitWhileContextLost();
      exportFrameIndex = frame;
      const tSec = frame / fps;
      paintFrameAt(tSec);
      // Emit frame immediately after synchronous 2D draw before yielding to RAF/timer
      videoTrack.requestFrame();
      await awaitAnimationFrame();

      const pct = Math.min(100, ((frame + 1) / totalFrames) * 100);
      renderBarFill.style.width = `${pct.toFixed(1)}%`;
      renderMeta.textContent = `Frame ${frame + 1} / ${totalFrames} · ${tSec.toFixed(2)}s`;

      await new Promise((r) => {
        renderTimerId = setTimeout(r, 1000 / fps);
      });
    }
  } catch (err) {
    if (recorder.state !== "inactive") {
      recorder.onstop = null;
      recorder.stop();
    }
    activeRecorder = null;
    showExportErrorInModal("Browser Export Failed", err.message);
    return;
  }

  renderTimerId = null;
  if (recorder.state !== "inactive") recorder.stop();
}

renderBtn.addEventListener("click", startVideoRender);
cancelRenderBtn.addEventListener("click", cancelVideoRender);

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isRenderingVideo) {
    cancelVideoRender();
    return;
  }
  const tag = e.target?.tagName;
  if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") {
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    playBtn.click();
  } else if (e.key === "m" || e.key === "M") {
    audioBtn.click();
  } else if (e.key === "h" || e.key === "H") {
    toggleCleanMode();
  } else if (e.key === "ArrowRight") {
    isPlaying = false;
    playBtn.textContent = "PLAY";
    currentTime = Math.min(DURATION - 0.01, currentTime + 0.5);
    updateSceneAtTime(currentTime, false);
  } else if (e.key === "ArrowLeft") {
    isPlaying = false;
    playBtn.textContent = "PLAY";
    currentTime = Math.max(0, currentTime - 0.5);
    updateSceneAtTime(currentTime, false);
  }
});

// ============================================================================
// Antigravity Live Topic Chat Bridge (Local ConversationService Integration)
// ============================================================================
const agChatPanel = document.getElementById("ag-chat-panel");
const toggleChatBtn = document.getElementById("toggle-chat-btn");
const agHideBtn = document.getElementById("ag-hide-btn");
const agOpenAppBtn = document.getElementById("ag-open-app-btn");
const agStatusDot = document.getElementById("ag-status-dot");
const agModelSelect = document.getElementById("ag-model-select");
const agChatLog = document.getElementById("ag-chat-log");
const agTopicInput = document.getElementById("ag-topic-input");
const agStartBtn = document.getElementById("ag-start-btn");
const agCurrentModelEl = document.getElementById("ag-current-model");
const agQuotaNoteEl = document.getElementById("ag-quota-note");

let agPollTimer = null;

function appendChatMessage({ kind = "agent", role = "ANTIGRAVITY", text = "", meta = "", state = "" }) {
  const card = document.createElement("div");
  card.className = `ag-msg ag-msg-${kind}`;

  const roleRow = document.createElement("div");
  roleRow.className = "ag-msg-head";

  const roleEl = document.createElement("div");
  roleEl.className = "ag-msg-role";
  roleEl.textContent = role;

  const badgeEl = document.createElement("span");
  badgeEl.className = "ag-msg-badge";
  if (state === "loading") {
    badgeEl.classList.add("is-loading");
    badgeEl.textContent = "Loading response...";
  } else if (state === "done") {
    badgeEl.classList.add("is-done");
    badgeEl.textContent = "Process Done";
  } else {
    badgeEl.hidden = true;
  }

  roleRow.append(roleEl, badgeEl);

  const textEl = document.createElement("div");
  textEl.className = "ag-msg-text";
  textEl.textContent = text;

  card.append(roleRow, textEl);

  const actionsEl = document.createElement("div");
  actionsEl.className = "ag-msg-actions";
  actionsEl.hidden = kind !== "agent" || !state;

  const openFullBtn = document.createElement("button");
  openFullBtn.type = "button";
  openFullBtn.className = "ui-btn ui-btn-ghost ui-btn-xs ag-open-full-btn";
  openFullBtn.textContent = "See full response in Antigravity ↗";
  openFullBtn.addEventListener("click", async () => {
    try {
      await fetch("/api/antigravity/focus", {
        method: "POST",
        headers: { "X-PixelDance-Client": "1" },
      });
    } catch {
      // Ignore if server unreachable
    }
  });

  const reloadStageBtn = document.createElement("button");
  reloadStageBtn.type = "button";
  reloadStageBtn.className = "ui-btn ui-btn-cta-green ui-btn-xs ag-reload-btn";
  reloadStageBtn.textContent = "Reload Stage";
  reloadStageBtn.hidden = state !== "done";
  reloadStageBtn.addEventListener("click", () => window.location.reload());

  actionsEl.append(openFullBtn, reloadStageBtn);
  card.appendChild(actionsEl);

  let metaEl = null;
  if (meta) {
    metaEl = document.createElement("div");
    metaEl.className = "ag-msg-meta";
    metaEl.textContent = meta;
    card.appendChild(metaEl);
  }

  agChatLog.appendChild(card);
  agChatLog.scrollTop = agChatLog.scrollHeight;
  return { card, textEl, metaEl, badgeEl, actionsEl, reloadStageBtn };
}

async function checkAntigravityHealth() {
  try {
    const resp = await fetch("/api/antigravity/health");
    const data = await resp.json();
    if (data.currentModel) {
      agCurrentModelEl.textContent = data.currentModel;
    }
    if (data.quota) {
      const running = data.quota.runningTasks ?? 0;
      const total = data.quota.projectConversations ?? 0;
      agQuotaNoteEl.textContent = `${running} active · ${total} workspace tasks`;
    }
    if (data.connected) {
      agStatusDot.classList.add("online");
      agStatusDot.title = "Connected to local Antigravity IDE server";
    } else {
      agStatusDot.classList.remove("online");
      agStatusDot.title = data.error || "Antigravity IDE bridge unavailable";
    }
  } catch {
    agStatusDot.classList.remove("online");
    agStatusDot.title = "Start server.py to enable Antigravity IDE chat";
    agQuotaNoteEl.textContent = "Server offline (run server.py)";
  }
}

function stopAgPolling() {
  if (agPollTimer !== null) {
    clearInterval(agPollTimer);
    agPollTimer = null;
  }
}

function pollConversationStatus(convId, statusMsg, startedAtMs) {
  stopAgPolling();
  agStatusDot.classList.add("running");

  const tick = async () => {
    try {
      const resp = await fetch(`/api/antigravity/status?id=${encodeURIComponent(convId)}`);
      const data = await resp.json();
      if (!data.ok || !data.conversation) return;
      const conv = data.conversation;
      const elapsedSec = Math.max(0, Math.round((Date.now() - startedAtMs) / 1000));

      if (conv.runState === "RUN_STATE_RUNNING") {
        if (statusMsg.badgeEl) {
          statusMsg.badgeEl.hidden = false;
          statusMsg.badgeEl.className = "ag-msg-badge is-loading";
          statusMsg.badgeEl.textContent = `Loading response · ${elapsedSec}s`;
        }
        if (statusMsg.actionsEl) statusMsg.actionsEl.hidden = false;
        if (statusMsg.reloadStageBtn) statusMsg.reloadStageBtn.hidden = true;
        statusMsg.textEl.textContent = conv.summary
          ? `Working: ${conv.summary}`
          : "Loading Antigravity response — building scene in workspace...";
        if (statusMsg.metaEl) {
          statusMsg.metaEl.textContent = `ID: ${conv.id.slice(0, 8)} · RUNNING · ${elapsedSec}s`;
        }
      } else {
        stopAgPolling();
        agStatusDot.classList.remove("running");
        agStartBtn.disabled = false;
        agStartBtn.textContent = "Generate";
        if (statusMsg.badgeEl) {
          statusMsg.badgeEl.hidden = false;
          statusMsg.badgeEl.className = "ag-msg-badge is-done";
          statusMsg.badgeEl.textContent = "Process Done";
        }
        if (statusMsg.actionsEl) statusMsg.actionsEl.hidden = false;
        if (statusMsg.reloadStageBtn) statusMsg.reloadStageBtn.hidden = false;
        statusMsg.textEl.textContent = conv.summary
          ? `${conv.summary}`
          : "Process done! Your scene updates are ready.";
        if (statusMsg.metaEl) {
          statusMsg.metaEl.textContent = `ID: ${conv.id.slice(0, 8)} · DONE · ${elapsedSec}s`;
        }
        if (typeof initProjectMenu === "function") {
          initProjectMenu().catch(() => {});
        }
      }
    } catch {
      // Keep polling silently on transient local hiccup
    }
  };

  agPollTimer = setInterval(tick, 2000);
}

async function startAntigravityJob() {
  const topic = agTopicInput.value.trim();
  if (!topic) {
    agTopicInput.focus();
    return;
  }

  agStartBtn.disabled = true;
  agStartBtn.textContent = "SENDING...";

  appendChatMessage({
    kind: "user",
    role: "YOU",
    text: topic,
  });

  const activeStyleDef = getPixelStyleById(selectedPixelStyle);
  const statusMsg = appendChatMessage({
    kind: "agent",
    role: "ANTIGRAVITY",
    state: "loading",
    text: `Loading Antigravity response (${activeStyleDef.label})...`,
    meta: `Model: ${agModelSelect.value.toUpperCase()} · Style: ${activeStyleDef.blueprint}`,
  });

  try {
    const resp = await fetch("/api/antigravity/start", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-PixelDance-Client": "1",
      },
      body: JSON.stringify({
        topic,
        mode: "new_topic",
        style: selectedPixelStyle,
        font: getActiveStyleFont(selectedPixelStyle),
        model: agModelSelect.value,
        redirectApp: true,
      }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    const conv = data.conversation || {};
    agTopicInput.value = "";
    agStartBtn.textContent = "Loading...";
    statusMsg.textEl.textContent = `Loading Antigravity response (${conv.title || "Pixel Reel"})...`;
    if (statusMsg.actionsEl) statusMsg.actionsEl.hidden = false;
    if (statusMsg.metaEl) {
      statusMsg.metaEl.textContent = `ID: ${(conv.id || "").slice(0, 8)} · ${conv.runState || "RUNNING"}`;
    }

    if (conv.id) {
      pollConversationStatus(conv.id, statusMsg, Date.now());
    } else {
      agStartBtn.disabled = false;
      agStartBtn.textContent = "Generate";
    }
  } catch (err) {
    agStartBtn.disabled = false;
    agStartBtn.textContent = "Generate";
    statusMsg.card.className = "ag-msg ag-msg-err";
    if (statusMsg.badgeEl) statusMsg.badgeEl.hidden = true;
    statusMsg.textEl.textContent = `Could not start Antigravity task: ${err.message}`;
  }
}

agStartBtn.addEventListener("click", startAntigravityJob);
agTopicInput.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
    e.preventDefault();
    startAntigravityJob();
  }
});

agOpenAppBtn.addEventListener("click", async () => {
  try {
    await fetch("/api/antigravity/focus", {
      method: "POST",
      headers: { "X-PixelDance-Client": "1" },
    });
  } catch {
    // Ignore if server not reachable
  }
});

// Inspector Dock Tab Switching (Scene / Overlays / AI Prompt / Code)
const inspectorTabs = Array.from(document.querySelectorAll(".inspector-tabs .tab-btn"));
const inspectorPanels = Array.from(document.querySelectorAll(".inspector-body .tab-panel"));
function activateInspectorTab(tabId) {
  for (const btn of inspectorTabs) {
    const isTarget = btn.dataset.tab === tabId;
    btn.classList.toggle("is-active", isTarget);
    btn.setAttribute("aria-selected", String(isTarget));
  }
  for (const panel of inspectorPanels) {
    const isTarget = panel.dataset.panel === tabId;
    panel.classList.toggle("is-active", isTarget);
    panel.hidden = !isTarget;
  }
  if (tabId === "code" && typeof openCodeModal === "function") {
    openCodeModal();
  }
}
for (const btn of inspectorTabs) {
  btn.addEventListener("click", () => activateInspectorTab(btn.dataset.tab));
}

function setChatVisible(visible) {
  if (visible) {
    activateInspectorTab("ai");
  } else {
    activateInspectorTab("scene");
  }
  if (toggleChatBtn) toggleChatBtn.classList.toggle("is-active", visible);
}
if (toggleChatBtn) {
  toggleChatBtn.addEventListener("click", () => setChatVisible(agChatPanel.hidden));
}
if (agHideBtn) {
  agHideBtn.addEventListener("click", () => setChatVisible(false));
}

checkAntigravityHealth();

// ============================================================================
// Project (.pdpv) Open, Play, Autosave & Source Inspector
// ============================================================================
const LS_PROJECTS_KEY = "pixeldance_projects_v1";
const LS_ACTIVE_ID_KEY = "pixeldance_active_project_v1";
const LS_UI_THEME_KEY = "pixeldance_ui_theme_v1";

const themeBtn = document.getElementById("theme-btn");

function setDarkUiMode(isDark) {
  document.body.classList.toggle("dark-ui", isDark);
  if (themeBtn) {
    themeBtn.setAttribute("aria-pressed", String(isDark));
    themeBtn.setAttribute("title", isDark ? "Switch to Light UI (D)" : "Switch to Dark UI (D)");
    themeBtn.classList.toggle("is-active", isDark);
  }
  try {
    localStorage.setItem(LS_UI_THEME_KEY, isDark ? "dark" : "light");
  } catch {
    // Ignore storage quota errors
  }
}

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    setDarkUiMode(!document.body.classList.contains("dark-ui"));
  });
}

(() => {
  try {
    if (localStorage.getItem(LS_UI_THEME_KEY) === "dark") {
      setDarkUiMode(true);
    }
  } catch {
    // Ignore
  }
})();

const projectSelectEl = document.getElementById("project-select");
const newProjectBtn = document.getElementById("new-project-btn");
const newProjectForm = document.getElementById("new-project-form");
const newProjectNameInput = document.getElementById("new-project-name");
const createProjectConfirmBtn = document.getElementById("create-project-confirm");
const createProjectCancelBtn = document.getElementById("create-project-cancel");
const openPdpvBtn = document.getElementById("open-pdpv-btn");
const openPdpvInput = document.getElementById("open-pdpv-input");
const autosaveBadgeEl = document.getElementById("autosave-badge");
const openCodeBtn = document.getElementById("open-code-btn");
const saveFileBtn = document.getElementById("save-file-btn");
const projectFilePathEl = document.getElementById("project-file-path");

const codeModalEl = document.getElementById("code-modal");
const codeModalTitleEl = document.getElementById("code-modal-title");
const codeEditorEl = document.getElementById("code-editor");
const codeErrorEl = document.getElementById("code-error");
const codeCopyBtn = document.getElementById("code-copy-btn");
const codeDlJsonBtn = document.getElementById("code-dl-json-btn");
const codeDlJsBtn = document.getElementById("code-dl-js-btn");
const codeApplyBtn = document.getElementById("code-apply-btn");
const codeCloseBtn = document.getElementById("code-close-btn");
const codeCancelBtn = document.getElementById("code-cancel-btn");

let autosaveTimerId = null;
let knownProjects = [];
let activeSceneMeta = structuredClone(DEFAULT_SCENE_METADATA);

function serializeActiveProject() {
  return {
    schema: PDPV_SCHEMA,
    id: activeProjectId,
    name: activeProjectName,
    bpm: BPM,
    duration: DURATION,
    topicBanner: activeTopicBanner,
    scene: structuredClone(activeSceneMeta),
    updatedAt: new Date().toISOString(),
    settings: {
      audioEnabled,
      renderResolution: selectedRenderRes,
      pixelStyle: selectedPixelStyle,
      safeZoneVisible: !safeZoneGuideEl.hidden,
      layerVisibility: { ...layerVisibility },
      textTransforms: structuredClone(textTransforms),
    },
    storyboard: {
      voiceoverCues: structuredClone(VOICEOVER_CUES),
      popCues: structuredClone(POP_CUES),
      calloutCues: structuredClone(CALLOUT_CUES),
    },
  };
}

function readLocalStoreProjects() {
  try {
    const raw = localStorage.getItem(LS_PROJECTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalStoreProject(proj) {
  try {
    const all = readLocalStoreProjects();
    all[proj.id] = proj;
    localStorage.setItem(LS_PROJECTS_KEY, JSON.stringify(all));
    localStorage.setItem(LS_ACTIVE_ID_KEY, proj.id);
  } catch {
    // Ignore storage quota errors
  }
}

function applyProjectData(rawProj) {
  const proj = validatePdpvProject(rawProj);
  activeProjectId = proj.id;
  activeProjectName = proj.name;
  activeTopicBanner = proj.topicBanner;
  activeSceneMeta = structuredClone(proj.scene);
  activeSceneId =
    proj.scene?.id === "polar-bear-survival"
      ? "polar-bear-survival"
      : proj.scene?.id === "ostrich-egg"
        ? "ostrich-egg"
        : proj.scene?.id === "rose-life"
          ? "rose-life"
          : proj.scene?.id === "102-minutes"
            ? "102-minutes"
            : proj.scene?.id === "102-minutes-24s"
              ? "102-minutes-24s"
              : proj.scene?.id === "volcano-cartoon"
                ? "volcano-cartoon"
                : proj.scene?.id === "titanic-1912"
                  ? "titanic-1912"
                  : proj.scene?.id === "laika-space-dog"
                    ? "laika-space-dog"
                    : "classic-350-vs-cb350";
  DURATION = Number(proj.duration || 10.0);
  renderBeatTicks();

  const st = proj.settings || {};
  if (typeof st.audioEnabled === "boolean") {
    audioEnabled = st.audioEnabled;
    audioUserMuted = !audioEnabled;
    audioBtn.querySelector("span:last-child").textContent = audioEnabled ? "SFX" : "MUTE";
    audioBtn.classList.toggle("is-active", audioEnabled);
  }
  if (st.renderResolution && RENDER_PRESETS[st.renderResolution]) {
    selectedRenderRes = st.renderResolution;
    for (const rb of resBtns) {
      rb.classList.toggle("is-active", rb.dataset.res === selectedRenderRes);
    }
  }
  if (st.pixelStyle && isValidPixelStyleId(st.pixelStyle)) {
    selectedPixelStyle = st.pixelStyle;
    syncPixelStyleUI();
  }
  if (typeof st.safeZoneVisible === "boolean") {
    safeZoneGuideEl.hidden = !st.safeZoneVisible;
    safeZoneBtn.classList.toggle("is-active", st.safeZoneVisible);
  }
  if (st.layerVisibility && typeof st.layerVisibility === "object") {
    for (const k of Object.keys(layerVisibility)) {
      if (typeof st.layerVisibility[k] === "boolean") {
        layerVisibility[k] = st.layerVisibility[k];
      }
    }
    syncLayerButtons();
  }
  const savedTransforms = st.textTransforms && typeof st.textTransforms === "object"
    ? st.textTransforms
    : null;
  for (const k of TEXT_TRANSFORM_KEYS) {
    textTransforms[k] = savedTransforms && savedTransforms[k]
      ? clampTextTransform(savedTransforms[k])
      : { scale: 1, x: 0, y: 0, textOpacity: 1, boxOpacity: 1 };
  }
  syncTextTransformControls();
applyInspectHighlight();
  applyAllTextTransforms();

  VOICEOVER_CUES = structuredClone(proj.storyboard.voiceoverCues);
  POP_CUES = structuredClone(proj.storyboard.popCues);
  CALLOUT_CUES = structuredClone(proj.storyboard.calloutCues);

  projectFilePathEl.textContent = `projects/${activeProjectId}.pdpv`;
  updateSceneAtTime(currentTime, false);
  return proj;
}

function renderProjectDropdown() {
  projectSelectEl.replaceChildren();
  const seen = new Set();
  const list = [...knownProjects];
  if (!list.some((p) => p.id === activeProjectId)) {
    list.unshift({ id: activeProjectId, name: activeProjectName });
  }
  for (const p of list) {
    if (!p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.name || p.id;
    if (p.id === activeProjectId) opt.selected = true;
    projectSelectEl.appendChild(opt);
  }
}

async function saveActiveProject() {
  const proj = serializeActiveProject();
  writeLocalStoreProject(proj);
  autosaveBadgeEl.textContent = "SAVING...";

  if (!knownProjects.some((p) => p.id === proj.id)) {
    knownProjects.unshift({ id: proj.id, name: proj.name, updatedAt: proj.updatedAt });
  } else {
    knownProjects = knownProjects.map((p) =>
      p.id === proj.id ? { ...p, name: proj.name, updatedAt: proj.updatedAt } : p,
    );
  }
  renderProjectDropdown();

  try {
    const resp = await fetch("/api/projects/save", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-PixelDance-Client": "1",
      },
      body: JSON.stringify({ project: proj }),
    });
    const data = await resp.json();
    if (resp.ok && data.ok) {
      projectFilePathEl.textContent = data.file;
      autosaveBadgeEl.textContent = "SAVED .PDPV";
      return;
    }
  } catch {
    // Static mode fallback: localStorage saved above
  }
  autosaveBadgeEl.textContent = "LOCAL SAVED";
}

scheduleAutosave = () => {
  if (autosaveTimerId !== null) clearTimeout(autosaveTimerId);
  autosaveBadgeEl.textContent = "AUTOSAVING...";
  autosaveTimerId = setTimeout(() => {
    autosaveTimerId = null;
    saveActiveProject();
  }, 450);
};

async function switchProjectById(slug, autoPlay = false) {
  if (!slug) return;
  try {
    const resp = await fetch(`/api/projects/load?id=${encodeURIComponent(slug)}`);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && data.project) {
        applyProjectData(data.project);
        writeLocalStoreProject(data.project);
        renderProjectDropdown();
        if (autoPlay) {
          currentTime = 0;
          isPlaying = true;
          playBtn.textContent = "PAUSE";
          autosaveBadgeEl.textContent = "PLAYING .PDPV";
        } else {
          autosaveBadgeEl.textContent = "LOADED";
        }
        return;
      }
    }
  } catch {
    // Fall back to localStorage
  }
  const localAll = readLocalStoreProjects();
  if (localAll[slug]) {
    applyProjectData(localAll[slug]);
    renderProjectDropdown();
    autosaveBadgeEl.textContent = autoPlay ? "PLAYING .PDPV" : "LOADED";
  }
}

async function openAndPlayPdpvObject(rawObj) {
  const normalized = applyProjectData(rawObj);
  currentTime = 0;
  isPlaying = true;
  playBtn.textContent = "PAUSE";
  updateSceneAtTime(0, false);
  composer.render();
  await saveActiveProject();
  autosaveBadgeEl.textContent = "PLAYING .PDPV";
  return normalized;
}

function downloadProjectFile(ext = "pdpv") {
  const proj = serializeActiveProject();
  let content = JSON.stringify(proj, null, 2) + "\n";
  let mime = "application/json;charset=utf-8";
  let filename = `${proj.id}.pdpv`;

  if (ext === "js") {
    content =
      `// PIXELDANCE 120 BPM .pdpv Project Module\n` +
      `export const PIXELDANCE_PROJECT = ${JSON.stringify(proj, null, 2)};\n`;
    mime = "text/javascript;charset=utf-8";
    filename = `${proj.id}.pdpv.js`;
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const codeModeProjectBtn = document.getElementById("code-mode-project");
const codeModeStyleBtn = document.getElementById("code-mode-style");
let codeEditorMode = "project";

function syncCodeModeUI() {
  if (codeModeProjectBtn) codeModeProjectBtn.classList.toggle("is-active", codeEditorMode === "project");
  if (codeModeStyleBtn) codeModeStyleBtn.classList.toggle("is-active", codeEditorMode === "style");
  if (codeDlJsonBtn) codeDlJsonBtn.hidden = codeEditorMode !== "project";
  if (codeDlJsBtn) codeDlJsBtn.hidden = codeEditorMode !== "project";
  if (codeApplyBtn) {
    codeApplyBtn.textContent = codeEditorMode === "style" ? "Save Style Code" : "Apply & Save";
  }
}

async function openStyleCodeInEditor(styleId = selectedPixelStyle) {
  codeEditorMode = "style";
  syncCodeModeUI();
  const styleDef = getPixelStyleById(styleId);
  if (codeModalTitleEl) codeModalTitleEl.textContent = styleDef.blueprint;
  if (codeErrorEl) codeErrorEl.hidden = true;

  let codeText = styleCodesMap[styleId] ?? styleDef.code ?? "";
  if (!codeText && styleDef.blueprint) {
    try {
      const resp = await fetch(`/${styleDef.blueprint}`);
      if (resp.ok) codeText = await resp.text();
    } catch {
      // Fallback to cached text
    }
  }
  if (codeEditorEl) codeEditorEl.value = codeText;
  if (inspectorPanels.length > 0) {
    for (const btn of inspectorTabs) {
      const isCode = btn.dataset.tab === "code";
      btn.classList.toggle("is-active", isCode);
      btn.setAttribute("aria-selected", String(isCode));
    }
    for (const panel of inspectorPanels) {
      const isCode = panel.dataset.panel === "code";
      panel.classList.toggle("is-active", isCode);
      panel.hidden = !isCode;
    }
  }
}

if (editStyleCodeBtn) {
  editStyleCodeBtn.addEventListener("click", () => openStyleCodeInEditor(selectedPixelStyle));
}
if (codeModeProjectBtn) {
  codeModeProjectBtn.addEventListener("click", () => {
    codeEditorMode = "project";
    openCodeModal();
  });
}
if (codeModeStyleBtn) {
  codeModeStyleBtn.addEventListener("click", () => openStyleCodeInEditor(selectedPixelStyle));
}

function openCodeModal() {
  codeEditorMode = "project";
  syncCodeModeUI();
  const proj = serializeActiveProject();
  if (codeModalTitleEl) codeModalTitleEl.textContent = `${proj.id}.pdpv`;
  if (codeEditorEl) codeEditorEl.value = JSON.stringify(proj, null, 2);
  if (codeErrorEl) codeErrorEl.hidden = true;
  if (inspectorPanels.length > 0) {
    for (const btn of inspectorTabs) {
      const isCode = btn.dataset.tab === "code";
      btn.classList.toggle("is-active", isCode);
      btn.setAttribute("aria-selected", String(isCode));
    }
    for (const panel of inspectorPanels) {
      const isCode = panel.dataset.panel === "code";
      panel.classList.toggle("is-active", isCode);
      panel.hidden = !isCode;
    }
  } else if (codeModalEl) {
    codeModalEl.hidden = false;
  }
}

function closeCodeModal() {
  if (inspectorPanels.length > 0) {
    activateInspectorTab("scene");
  } else if (codeModalEl) {
    codeModalEl.hidden = true;
  }
}

projectSelectEl.addEventListener("change", (e) => {
  switchProjectById(e.target.value, true);
});

newProjectBtn.addEventListener("click", () => {
  newProjectForm.hidden = !newProjectForm.hidden;
  if (!newProjectForm.hidden) {
    newProjectNameInput.value = "";
    newProjectNameInput.focus();
  }
});

createProjectCancelBtn.addEventListener("click", () => {
  newProjectForm.hidden = true;
});

async function createNewProject() {
  const rawName = newProjectNameInput.value.trim();
  if (!rawName) {
    newProjectNameInput.focus();
    return;
  }
  const slug = slugifyProjectName(rawName);
  activeProjectId = slug;
  activeProjectName = rawName;
  activeTopicBanner = rawName.toUpperCase().slice(0, 36);
  newProjectForm.hidden = true;
  await saveActiveProject();
  updateSceneAtTime(currentTime, false);
}

createProjectConfirmBtn.addEventListener("click", createNewProject);
newProjectNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    createNewProject();
  } else if (e.key === "Escape") {
    newProjectForm.hidden = true;
  }
});

if (openPdpvBtn && openPdpvInput) {
  openPdpvBtn.addEventListener("click", () => {
    openPdpvInput.value = "";
    openPdpvInput.click();
  });
  openPdpvInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await openAndPlayPdpvObject(parsed);
    } catch (err) {
      autosaveBadgeEl.textContent = "INVALID .PDPV";
      openCodeModal();
      codeErrorEl.textContent = `Could not open ${file.name}: ${err.message}`;
      codeErrorEl.hidden = false;
    }
  });
}

saveFileBtn.addEventListener("click", () => downloadProjectFile("pdpv"));
if (openCodeBtn) openCodeBtn.addEventListener("click", openCodeModal);

if (codeCloseBtn) codeCloseBtn.addEventListener("click", closeCodeModal);
if (codeCancelBtn) codeCancelBtn.addEventListener("click", closeCodeModal);
codeDlJsonBtn.addEventListener("click", () => downloadProjectFile("pdpv"));
codeDlJsBtn.addEventListener("click", () => downloadProjectFile("js"));

codeCopyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeEditorEl.value);
    codeCopyBtn.textContent = "Copied";
    setTimeout(() => {
      codeCopyBtn.textContent = "Copy";
    }, 1200);
  } catch {
    // Clipboard unavailable
  }
});

codeApplyBtn.addEventListener("click", async () => {
  if (codeEditorMode === "style") {
    const codeText = codeEditorEl.value;
    const styleDef = getPixelStyleById(selectedPixelStyle);
    styleCodesMap[selectedPixelStyle] = codeText;
    upsertStyleDef({ id: selectedPixelStyle, code: codeText });
    try {
      localStorage.setItem(LS_STYLE_CODES_KEY, JSON.stringify(styleCodesMap));
    } catch {
      // Ignore storage errors
    }
    try {
      const resp = await fetch("/api/styles/save", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-PixelDance-Client": "1" },
        body: JSON.stringify({
          id: selectedPixelStyle,
          label: styleDef.label,
          font: getActiveStyleFont(selectedPixelStyle),
          code: codeText,
        }),
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${resp.status}`);
      }
      codeErrorEl.hidden = true;
      if (autosaveBadgeEl) autosaveBadgeEl.textContent = "Style Saved";
    } catch (err) {
      codeErrorEl.textContent = `Style Save Error: ${err.message}`;
      codeErrorEl.hidden = false;
    }
    return;
  }

  try {
    const parsed = JSON.parse(codeEditorEl.value);
    codeErrorEl.hidden = true;
    await openAndPlayPdpvObject(parsed);
    closeCodeModal();
  } catch (err) {
    codeErrorEl.textContent = `.pdpv Error: ${err.message}`;
    codeErrorEl.hidden = false;
  }
});

window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    saveActiveProject();
  } else if (
    e.key.toLowerCase() === "d" &&
    !["TEXTAREA", "INPUT", "SELECT"].includes(e.target?.tagName)
  ) {
    setDarkUiMode(!document.body.classList.contains("dark-ui"));
  } else if (e.key === "Escape" && !codeModalEl.hidden) {
    closeCodeModal();
  }
});

async function initProjectMenu() {
  const localAll = readLocalStoreProjects();
  const merged = new Map();
  for (const [id, p] of Object.entries(localAll)) {
    merged.set(id, { id, name: p.name || id, updatedAt: p.updatedAt || "" });
  }

  try {
    const resp = await fetch("/api/projects/list");
    const data = await resp.json();
    if (resp.ok && data.ok && Array.isArray(data.projects)) {
      for (const p of data.projects) {
        merged.set(p.id, p);
      }
    }
  } catch {
    // Static mode
  }

  knownProjects = Array.from(merged.values());
  const savedActiveId = (() => {
    try {
      return localStorage.getItem(LS_ACTIVE_ID_KEY) || "";
    } catch {
      return "";
    }
  })();

  if (!merged.has(activeProjectId)) {
    await saveActiveProject();
  } else if (savedActiveId === activeProjectId || !savedActiveId) {
    await switchProjectById(activeProjectId, false);
  } else if (merged.has(savedActiveId)) {
    await switchProjectById(savedActiveId, false);
  } else {
    await saveActiveProject();
  }
  renderProjectDropdown();
}

initProjectMenu();

window.__PIXEL_DEMO__ = {
  seek(sec) {
    isPlaying = false;
    playBtn.textContent = "PLAY";
    currentTime = ((sec % DURATION) + DURATION) % DURATION;
    updateSceneAtTime(currentTime, false);
    composer.render();
    return currentTime;
  },
  loadPdpv(rawObj) {
    return openAndPlayPdpvObject(rawObj);
  },
  setPixelStyle(styleId) {
    setPixelStyle(styleId, { persist: true });
    return selectedPixelStyle;
  },
  getProject() {
    return serializeActiveProject();
  },
  getState() {
    return {
      currentTime,
      isPlaying,
      cleanMode: document.body.classList.contains("clean-mode"),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      pixelSize: bayerPass.uniforms.uPixelSize.value,
      pixelStyle: selectedPixelStyle,
      drawCalls: renderer.info.render.calls,
    };
  },
};
