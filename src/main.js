import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPixelatedPass } from "three/addons/postprocessing/RenderPixelatedPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ============================================================================
// Constants & Deterministic 120 BPM Master Timeline (0.0s - 10.0s, Beats 1-20)
// ============================================================================
const STAGE_W = 1080;
const STAGE_H = 1920;
const PIXEL_SIZE = 4; // 1080x1920 / 4 = 270x480 low-res internal pixel buffer
const DURATION = 10.0;
const BPM = 120;
const BEAT_SEC = 60 / BPM; // 0.50s per beat (20 beats total)

const PALETTE = {
  bgDark: 0x5da9e9,
  bgGrid: 0x3b82c4,
  oceanDeep: 0x134273,
  oceanSurface: 0x2569a8,
  bearWhite: 0xf7fbff,
  bearCream: 0xeaf2fa,
  bearShadow: 0xb2cae0,
  furWhite: 0xe5f0fb,
  snowIce: 0xd4e7f7,
  iceWall: 0x4273a6,
  iceCyan: 0x72dcfa,
  cloudWhite: 0xf4faff,
  steelMuted: 0x4c6b8c,
  steelLight: 0x8ca3ba,
  darkSkin: 0x161f2e,
  amber: 0xffb000,
  amberBright: 0xffd24c,
  coral: 0xff4d33,
  cyan: 0x2ce8f5,
  obsidian: 0x0b0e14,
};

// ============================================================================
// DOM References & Individual Text Layer Toggles
// ============================================================================
const topicBannerEl = document.getElementById("topic-banner");
const telemetryPillEl = document.getElementById("telemetry-pill");
const rpmLadderEl = document.getElementById("rpm-ladder");
const canvas = document.getElementById("webgl-canvas");
const leaderSvg = document.getElementById("leader-svg");
const calloutLayer = document.getElementById("callout-layer");
const headlinePopEl = document.getElementById("headline-pop");
const voCaptionEl = document.getElementById("vo-caption");
const sleepBadgeEl = document.getElementById("sleep-badge");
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
  temp: true,
  pop: true,
  sleep: true,
  ladder: true,
  callout: true,
  captions: true,
};

const playBtn = document.getElementById("play-btn");
const resetBtn = document.getElementById("reset-btn");
const scrubSlider = document.getElementById("scrub-slider");
const beatTicksEl = document.getElementById("beat-ticks");
const timeReadoutEl = document.getElementById("time-readout");
const audioBtn = document.getElementById("audio-btn");
const cleanBtn = document.getElementById("clean-btn");
const exitCleanBtn = document.getElementById("exit-clean-btn");
const resBtns = Array.from(document.querySelectorAll(".res-btn"));
let selectedRenderRes = "1080p";
let scheduleAutosave = () => {};
for (const rb of resBtns) {
  rb.addEventListener("click", () => {
    if (isRenderingVideo) return;
    selectedRenderRes = rb.dataset.res || "1080p";
    for (const b of resBtns) b.classList.toggle("is-active", b === rb);
    scheduleAutosave();
  });
}
const renderBtn = document.getElementById("render-btn");
const renderOverlay = document.getElementById("render-overlay");
const renderStatus = document.getElementById("render-status");
const renderBarFill = document.getElementById("render-bar-fill");
const renderMeta = document.getElementById("render-meta");
const cancelRenderBtn = document.getElementById("cancel-render-btn");

for (let b = 0; b <= 20; b++) {
  const tick = document.createElement("span");
  tick.className = b % 4 === 0 ? "beat-tick major" : "beat-tick";
  tick.style.left = `${(b / 20) * 100}%`;
  beatTicksEl.appendChild(tick);
}

// ============================================================================
// 120 BPM Musical Chiptune Groove + Story-Synced SFX Synthesizer (16th Grid)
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

    // Pre-build 0.4s crisp white-noise buffer for snares, hats, ice crunches, whooshes
    const len = Math.floor(audioCtx.sampleRate * 0.4);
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

// D Minor Pentatonic / Arctic Chiptune Frequencies (Hz)
const BASS_LINE = [
  146.83, 0, 146.83, 0, 174.61, 0, 196.0, 0,
  220.0, 0, 196.0, 0, 174.61, 0, 130.81, 0,
];
const MELODY_ICE = [
  587.33, 0, 698.46, 0, 880.0, 0, 698.46, 587.33,
  523.25, 0, 587.33, 0, 698.46, 880.0, 1046.5, 0,
];
const MELODY_DEN = [
  440.0, 0, 523.25, 659.25, 783.99, 0, 659.25, 523.25,
  440.0, 0, 587.33, 0, 659.25, 0, 880.0, 0,
];
const MELODY_MACRO = [
  587.33, 880.0, 698.46, 880.0, 587.33, 1046.5, 880.0, 698.46,
  659.25, 987.77, 783.99, 987.77, 880.0, 1174.66, 1046.5, 880.0,
];
const MELODY_PAW = [
  587.33, 0, 698.46, 0, 783.99, 880.0, 1046.5, 0,
  880.0, 0, 1046.5, 0, 1174.66, 1396.91, 1567.98, 0,
];

function triggerStepAudio(stepIdx0) {
  if (!audioEnabled || audioUserMuted || !audioCtx || audioCtx.state !== "running") return;

  const stepInBar = stepIdx0 % 16; // 16 sixteenth-notes per 2.0s bar
  const beatInBar = Math.floor(stepInBar / 4); // 0..3
  const subStep = stepInBar % 4;
  const t = stepIdx0 * STEP_SEC;

  // 1. 4/4 Chiptune Drum Groove (Kick on 1 & 3, Snare on 2 & 4, Crisp Hats on 8ths/16ths)
  if (subStep === 0 && (beatInBar === 0 || beatInBar === 2)) {
    playTone({ freq: 145, endFreq: 42, type: "sine", dur: 0.13, vol: 0.24 });
    playTone({ freq: 240, endFreq: 65, type: "triangle", dur: 0.05, vol: 0.10 });
  }
  if (subStep === 0 && (beatInBar === 1 || beatInBar === 3)) {
    playNoise({ dur: 0.11, vol: 0.12, filterType: "highpass", freq: 1400, q: 0.8 });
    playTone({ freq: 210, endFreq: 95, type: "triangle", dur: 0.07, vol: 0.11 });
  }
  if (subStep === 2) {
    // Off-beat crisp hi-hat
    playNoise({ dur: 0.035, vol: 0.055, filterType: "highpass", freq: 6500, q: 1.2 });
  } else if (subStep === 3 && beatInBar === 3) {
    // Turnaround 16th hat ghost
    playNoise({ dur: 0.025, vol: 0.035, filterType: "highpass", freq: 7200, q: 1.2 });
  }

  // 2. Walking 8-Bit Bassline
  const bassFreq = BASS_LINE[stepInBar];
  if (bassFreq > 0) {
    playTone({
      freq: bassFreq,
      type: "sawtooth",
      dur: 0.18,
      vol: 0.085,
      filterFreq: 620,
    });
  }

  // 3. Act-Reactive Musical Arpeggio / Melody
  let arpTable = MELODY_ICE;
  let arpWave = "square";
  let arpVol = 0.045;
  if (t >= 2.0 && t < 3.25) {
    arpTable = MELODY_DEN;
    arpWave = "triangle";
    arpVol = 0.075;
  } else if (t >= 4.5 && t < 7.5) {
    arpTable = MELODY_MACRO;
    arpWave = "square";
    arpVol = 0.04;
  } else if (t >= 7.5) {
    arpTable = MELODY_PAW;
    arpWave = "square";
    arpVol = 0.05;
  }

  const melFreq = arpTable[stepInBar];
  if (melFreq > 0) {
    playTone({
      freq: melFreq,
      type: arpWave,
      dur: 0.11,
      vol: arpVol,
      filterFreq: 2600,
    });
  }

  // 4. Story-Synced Musical SFX Cues!
  // Icy snow-crunch footsteps on ice stride beats (0.0, 0.5, 1.5, 3.5, 4.0)
  if ((t < 2.0 || (t >= 3.25 && t < 4.5)) && subStep === 0) {
    playNoise({ dur: 0.06, vol: 0.055, filterType: "bandpass", freq: 2400, endFreq: 900, q: 2.0 });
  }

  // Step 8 (t = 1.00s, Beat 3): Red X slams over SLEEP icon -> buzzer + impact thud
  if (stepIdx0 === 8) {
    playTone({ freq: 340, endFreq: 110, type: "sawtooth", dur: 0.18, vol: 0.14, filterFreq: 1400 });
    playTone({ freq: 255, endFreq: 85, type: "square", dur: 0.18, vol: 0.10, delay: 0.03 });
  }

  // Step 16 (t = 2.00s, Beat 5): Cutaway snap to warm snow-drift den -> whoosh + warm bell chord
  if (stepIdx0 === 16) {
    playNoise({ dur: 0.18, vol: 0.11, filterType: "bandpass", freq: 700, endFreq: 3200, q: 1.4 });
    playTone({ freq: 523.25, type: "triangle", dur: 0.25, vol: 0.09, delay: 0.04 });
    playTone({ freq: 659.25, type: "triangle", dur: 0.25, vol: 0.08, delay: 0.08 });
  }

  // Step 26 (t = 3.25s): Whip pan back to active bear on ice
  if (stepIdx0 === 26) {
    playNoise({ dur: 0.14, vol: 0.11, filterType: "bandpass", freq: 3200, endFreq: 800, q: 1.6 });
    playTone({ freq: 587.33, endFreq: 880, type: "square", dur: 0.10, vol: 0.07 });
  }

  // Step 36 (t = 4.50s, Beat 10): Macro cross-section zoom + hollow fur scanner ping
  if (stepIdx0 === 36) {
    playTone({ freq: 784, endFreq: 1568, type: "sine", dur: 0.14, vol: 0.11 });
    playTone({ freq: 1174.66, type: "triangle", dur: 0.18, vol: 0.08, delay: 0.07 });
  }

  // Step 48 (t = 6.00s, Beat 13): 4" Blubber warmth pulse -> warm chord swell
  if (stepIdx0 === 48) {
    playTone({ freq: 293.66, type: "triangle", dur: 0.24, vol: 0.11 });
    playTone({ freq: 440.0, type: "triangle", dur: 0.24, vol: 0.09, delay: 0.03 });
    playTone({ freq: 587.33, type: "sine", dur: 0.26, vol: 0.08, delay: 0.06 });
  }

  // Step 60 (t = 7.50s, Beat 16): Paw underside cut + ice grip crunch
  if (stepIdx0 === 60) {
    playNoise({ dur: 0.12, vol: 0.12, filterType: "bandpass", freq: 3800, endFreq: 1200, q: 2.2 });
    playTone({ freq: 698.46, endFreq: 349.23, type: "square", dur: 0.11, vol: 0.08 });
  }

  // Step 68 (t = 8.50s, Beat 18): Curved claws lock into sea ice -> crisp metallic click + ice chime
  if (stepIdx0 === 68) {
    playTone({ freq: 1320, endFreq: 440, type: "square", dur: 0.07, vol: 0.10 });
    playTone({ freq: 1760, type: "triangle", dur: 0.16, vol: 0.08, delay: 0.04 });
  }

  // Step 76 (t = 9.50s, Beat 20): Loop pullback sparkle
  if (stepIdx0 === 76) {
    playTone({ freq: 880, type: "triangle", dur: 0.10, vol: 0.07 });
    playTone({ freq: 1174.66, type: "triangle", dur: 0.10, vol: 0.07, delay: 0.06 });
    playTone({ freq: 1567.98, type: "triangle", dur: 0.14, vol: 0.08, delay: 0.12 });
  }

  // Subtle typewriter UI pop blip on callout triggers
  if ([2, 16, 26, 36, 48, 60, 68].includes(stepIdx0)) {
    playTone({ freq: 1480, type: "square", dur: 0.035, vol: 0.04, delay: 0.02 });
  }
}

// ============================================================================
// Renderer, Scene, Camera & Pixelation Post-Processing Pipeline
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: "high-performance",
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(STAGE_W, STAGE_H, false);
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

function createArcticSkyTexture(w = 270, h = 480) {
  const data = new Uint8Array(w * h * 4);
  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  // Crisp 5-band Arctic daytime blue sky palette (bottom horizon -> top zenith)
  const skyBands = [
    [214, 238, 255], // pale icy horizon mist
    [154, 212, 250], // light Arctic blue
    [98, 174, 236],  // bright mid sky blue
    [62, 134, 208],  // crisp cerulean blue
    [42, 98, 172],   // deep upper Arctic blue
  ];

  const setPixel = (x, y, r, g, b) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 4;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  };

  // 1. Clean Bayer-dithered blue sky bands (zero grid lines!)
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

  // 2. Crisp Pixel Arctic Sun (soft dithered warm halo in upper-left sky)
  const sunX = 56;
  const sunY = 398;
  for (let dy = -16; dy <= 16; dy++) {
    for (let dx = -16; dx <= 16; dx++) {
      const dist = Math.hypot(dx, dy);
      const px = sunX + dx;
      const py = sunY + dy;
      if (dist <= 7.5) {
        setPixel(px, py, 255, 250, 220);
      } else if (dist <= 14.5) {
        const dither = bayer4[py & 3][px & 3] / 16.0;
        if (1 - (dist - 7.5) / 7.0 > dither) {
          setPixel(px, py, 232, 246, 255);
        }
      }
    }
  }

  // 3. Pixel-Art Clouds with Dithered Underside Shading (upper sky)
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
            if (dither > 0.35) setPixel(px, py, 200, 228, 252);
          } else {
            setPixel(px, py, 246, 252, 255);
          }
        }
      }
    }
  };
  drawPixelCloud(208, 370, 32, 11);
  drawPixelCloud(112, 336, 26, 9);
  drawPixelCloud(228, 286, 22, 8);

  // 4. Subtle Atmospheric Star/Sparkle Dots in top zenith
  let seed = 9021;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let s = 0; s < 18; s++) {
    const sx = Math.floor(10 + rand() * (w - 20));
    const sy = Math.floor(380 + rand() * (h - 392));
    setPixel(sx, sy, 235, 248, 255);
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

scene.background = createArcticSkyTexture();

// Procedural Nearest-Neighbor Pixel Pattern Textures (Dither, Halftone, Stipple Dots)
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

// Dithered fur/snow weave texture (subtle contrast for crisp pixel surface feel)
const texDitherFur = createPixelPatternTexture(
  8,
  (x, y) => ((x + y) % 2 === 0 ? 255 : (x % 4 === 0 && y % 4 === 0 ? 218 : 242)),
  3,
);

// Halftone dot texture for fat/blubber & warm highlights
const texHalftoneBlubber = createPixelPatternTexture(
  8,
  (x, y) => {
    const dx = (x % 4) - 1.5;
    const dy = (y % 4) - 1.5;
    return dx * dx + dy * dy < 1.2 ? 255 : 212;
  },
  3,
);

// Stipple dot & crystal texture for sea ice, icebergs, and paw pads
const texStippleIce = createPixelPatternTexture(
  8,
  (x, y) => ((x % 4 === 1 && y % 4 === 1) || (x % 4 === 3 && y % 4 === 3) ? 205 : 255),
  4,
);

const camera = new THREE.PerspectiveCamera(25, STAGE_W / STAGE_H, 0.1, 80);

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
    map: texDitherFur,
    ...extra,
  });
}

// Lights tuned for crisp daytime Arctic blue sky + cel-shaded polar bear
scene.add(new THREE.HemisphereLight(0xffffff, 0x4b77a8, 1.35));

const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
keyLight.position.set(4.5, 7.5, 5.5);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8be9ff, 0.85);
rimLight.position.set(-5.5, 3.0, -4.0);
scene.add(rimLight);

const warmCoreLight = new THREE.PointLight(PALETTE.coral, 0, 5.5, 1.4);
scene.add(warmCoreLight);

// Composer: RenderPixelatedPass (270x480 + 1px edges) -> Bayer Dither -> OutputPass
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(STAGE_W, STAGE_H);

const pixelatedPass = new RenderPixelatedPass(PIXEL_SIZE, scene, camera);
pixelatedPass.normalEdgeStrength = 0.5;
pixelatedPass.depthEdgeStrength = 0.72;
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

      // Ordered Bayer Dither & Halftone Dot texture on 3D shadows and highlights
      float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = tex.rgb;

      // Shadow dither dots on shaded 3D geometry + halftone dots on bright highlights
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
// Geometry & Sculpting Helpers
// ============================================================================
function createArchGeometry(innerR, outerR, depth, startAngle = 0, endAngle = Math.PI, segs = 16) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startAngle, endAngle, false);
  shape.absarc(0, 0, innerR, endAngle, startAngle, true);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: segs });
}

// Detailed Multi-Part Pixel Polar Bear Sculpt
function buildDetailedPolarBear({
  scale = 1,
  furMain = PALETTE.bearCream,
  furShade = PALETTE.bearShadow,
  glowing = false,
} = {}) {
  const g = new THREE.Group();
  const mainMat = makeToonMat(
    furMain,
    glowing
      ? { emissive: new THREE.Color(PALETTE.amber), emissiveIntensity: 0.35 }
      : {},
  );
  const shadeMat = makeToonMat(
    furShade,
    glowing
      ? { emissive: new THREE.Color(PALETTE.coral), emissiveIntensity: 0.25 }
      : {},
  );
  const darkMat = makeToonMat(PALETTE.obsidian);
  const padMat = makeToonMat(PALETTE.darkSkin);
  const clawMat = makeToonMat(PALETTE.steelLight);
  const eyeHighlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // 1. Torso Assembly: barrel chest + sloped shoulder hump + rounded rump + shaded belly
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.78, 0.84), mainMat);
  chest.position.set(-0.24, 0.76, 0);
  g.add(chest);

  const shoulderHump = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.72), mainMat);
  shoulderHump.position.set(-0.30, 1.20, 0);
  g.add(shoulderHump);

  const rump = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.74, 0.82), mainMat);
  rump.position.set(0.46, 0.78, 0);
  g.add(rump);

  // Shaded underbelly & fur tufts so bear stands out starkly from white ice!
  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 0.72), shadeMat);
  belly.position.set(0.10, 0.39, 0);
  g.add(belly);

  // Fluffy dorsal & flank fur ridges
  const spineTuft = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.12, 0.56), mainMat);
  spineTuft.position.set(0.38, 1.17, 0);
  g.add(spineTuft);

  const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.20), mainMat);
  tailBase.position.set(0.91, 0.92, 0);
  g.add(tailBase);
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.14), shadeMat);
  tailTip.position.set(0.98, 0.87, 0);
  g.add(tailTip);

  // 2. Muscular Neck + Detailed Head (cheek tufts, brow, tapered snout, wet nose, eyes, ears)
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.62), mainMat);
  neck.position.set(-0.74, 0.92, 0);
  neck.rotation.z = 0.16;
  g.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(-1.10, 1.04, 0);
  g.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.52), mainMat);
  headGroup.add(cranium);

  const cheekTufts = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.60), shadeMat);
  cheekTufts.position.set(0.06, -0.08, 0);
  headGroup.add(cheekTufts);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.46), mainMat);
  browRidge.position.set(-0.14, 0.20, 0);
  headGroup.add(browRidge);

  const snoutBridge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.34), mainMat);
  snoutBridge.position.set(-0.42, -0.06, 0);
  headGroup.add(snoutBridge);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.28), shadeMat);
  jaw.position.set(-0.38, -0.20, 0);
  headGroup.add(jaw);

  // Wet black nose + nostrils
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.16), darkMat);
  nose.position.set(-0.62, 0.01, 0);
  headGroup.add(nose);

  // Rounded Ears with dark inner pockets & Glossy Pixel Eyes
  for (const side of [-1, 1]) {
    const earOuter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.12), mainMat);
    earOuter.position.set(0.12, 0.28, side * 0.21);
    headGroup.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), padMat);
    earInner.position.set(0.07, 0.27, side * 0.21);
    headGroup.add(earInner);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.05), darkMat);
    eye.position.set(-0.24, 0.07, side * 0.25);
    headGroup.add(eye);

    const eyeGlint = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), eyeHighlightMat);
    eyeGlint.position.set(-0.25, 0.09, side * 0.27);
    headGroup.add(eyeGlint);
  }

  // 3. Articulated 2-Segment Limbs + Broad Snowshoe Paws + Claws
  // Hip pivots at y = 0.44; leg height reaches cleanly down to y = 0.00
  const legs = [];
  const legSpecs = [
    { x: -0.44, y: 0.44, z: 0.34, front: true },
    { x: -0.44, y: 0.44, z: -0.34, front: true },
    { x: 0.54, y: 0.44, z: 0.34, front: false },
    { x: 0.54, y: 0.44, z: -0.34, front: false },
  ];

  for (const spec of legSpecs) {
    const legPivot = new THREE.Group();
    legPivot.position.set(spec.x, spec.y, spec.z);

    // Muscular upper shoulder/thigh
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.28), mainMat);
    upper.position.set(0, -0.10, 0);
    legPivot.add(upper);

    // Lower limb + shaded ankle
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.24), shadeMat);
    lower.position.set(0, -0.28, 0);
    legPivot.add(lower);

    // Broad Snowshoe Paw + 3 visible toe blocks + dark claws
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.30), mainMat);
    paw.position.set(-0.05, -0.39, 0);
    legPivot.add(paw);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.26), padMat);
    sole.position.set(-0.05, -0.44, 0);
    legPivot.add(sole);

    for (const tz of [-0.09, 0, 0.09]) {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.05), clawMat);
      claw.position.set(-0.24, -0.41, tz);
      legPivot.add(claw);
    }

    g.add(legPivot);
    legs.push(legPivot);
  }

  g.scale.setScalar(scale);
  return { group: g, legs, mainMat, shadeMat, headGroup };
}

// Helper: Build Jagged Pixel Iceberg (with stipple ice texture)
function buildIceberg(width, height, depth, colorTop = PALETTE.bearWhite, colorSide = PALETTE.iceWall) {
  const g = new THREE.Group();
  const spire1 = new THREE.Mesh(
    new THREE.ConeGeometry(width * 0.55, height, 5),
    makeToonMat(colorSide, { map: texStippleIce }),
  );
  spire1.position.y = height * 0.5;
  g.add(spire1);

  const spire2 = new THREE.Mesh(
    new THREE.ConeGeometry(width * 0.38, height * 0.72, 5),
    makeToonMat(colorTop, { map: texDitherFur }),
  );
  spire2.position.set(width * 0.28, height * 0.36, depth * 0.15);
  g.add(spire2);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.65, width * 0.75, 0.35, 6),
    makeToonMat(PALETTE.iceCyan, { map: texStippleIce }),
  );
  base.position.y = 0.12;
  g.add(base);
  return g;
}

// ============================================================================
// Persistent Arctic Circle Backdrop (Sea, Distant Floes, Icebergs, Aurora)
// ============================================================================
const arcticEnv = new THREE.Group();
scene.add(arcticEnv);

// Deep Arctic Sea Plane (y = -0.38 so ice floe edges & waterlines sit cleanly above it)
const seaPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 46),
  makeToonMat(PALETTE.oceanDeep),
);
seaPlane.rotation.x = -Math.PI * 0.5;
seaPlane.position.set(0, -0.48, -4);
arcticEnv.add(seaPlane);

// Pixel Water Sheen Strips (ice lead reflections)
const sheenMat = new THREE.MeshBasicMaterial({ color: PALETTE.oceanSurface });
for (let i = 0; i < 6; i++) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(3.5 + (i % 3) * 1.4, 0.02, 0.35), sheenMat);
  strip.position.set(-4.5 + i * 1.9, -0.46, -2.5 - (i % 3) * 2.2);
  arcticEnv.add(strip);
}

// Surrounding Drifting Sea-Ice Floes
const floeConfigs = [
  [-3.8, -0.32, -2.4, 1.35, 0.28],
  [3.6, -0.34, -2.1, 1.25, 0.26],
  [-4.4, -0.35, 1.6, 1.05, 0.24],
  [3.9, -0.35, 1.8, 0.95, 0.24],
  [-1.8, -0.33, -5.2, 1.80, 0.32],
  [2.5, -0.33, -5.8, 1.55, 0.30],
];
for (const [fx, fy, fz, fr, fh] of floeConfigs) {
  const floeGroup = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(fr, fr * 1.06, fh * 0.45, 7),
    makeToonMat(PALETTE.snowIce),
  );
  top.position.y = fh * 0.25;
  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(fr * 1.05, fr * 0.94, fh * 0.55, 7),
    makeToonMat(PALETTE.iceWall),
  );
  edge.position.y = -fh * 0.25;
  floeGroup.add(top, edge);
  floeGroup.position.set(fx, fy, fz);
  arcticEnv.add(floeGroup);
}

// Distant Arctic Icebergs along the Horizon
const bergSpecs = [
  [-5.2, -0.48, -8.5, 1.9, 3.2, 1.8],
  [-1.6, -0.48, -10.5, 2.5, 4.4, 2.2],
  [3.4, -0.48, -9.2, 2.1, 3.6, 2.0],
  [6.2, -0.48, -7.8, 1.5, 2.5, 1.4],
];
for (const [bx, by, bz, bw, bh, bd] of bergSpecs) {
  const berg = buildIceberg(bw, bh, bd);
  berg.position.set(bx, by, bz);
  arcticEnv.add(berg);
}

// Drifting 3D Pixel Clouds high in the Arctic Sky (replaces night aurora)
const cloudClusters = [];
const cloudGroup = new THREE.Group();
cloudGroup.position.set(0, 3.4, -11.5);
arcticEnv.add(cloudGroup);
const cloudMat = makeToonMat(PALETTE.cloudWhite, { map: texDitherFur });
const cloudSpecs = [
  [-3.8, 0.4, 0.0, 1.5, 0.48],
  [-3.1, 0.65, 0.1, 0.9, 0.42],
  [0.6, -0.1, -0.5, 1.7, 0.50],
  [1.2, 0.2, -0.4, 1.0, 0.40],
  [4.0, 0.5, 0.2, 1.4, 0.45],
];
for (const [cx, cy, cz, cw, ch] of cloudSpecs) {
  const puff = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.35), cloudMat);
  puff.position.set(cx, cy, cz);
  cloudGroup.add(puff);
  cloudClusters.push({ mesh: puff, baseX: cx, baseY: cy });
}

// ============================================================================
// RIG A: Sea Ice Striding Polar Bear + Ice Pressure Ridge (0.0s-2.0s, 3.25s-4.5s, 9.5s-10.0s)
// ============================================================================
const rigIce = new THREE.Group();
scene.add(rigIce);

// Main Sea-Ice Floe with faceted blue ice wall & snow cornice ridges
const mainFloeTop = new THREE.Mesh(
  new THREE.CylinderGeometry(2.65, 2.82, 0.22, 9),
  makeToonMat(PALETTE.snowIce),
);
mainFloeTop.position.set(0, -0.11, 0);
rigIce.add(mainFloeTop);

const mainFloeWall = new THREE.Mesh(
  new THREE.CylinderGeometry(2.80, 2.52, 0.40, 9),
  makeToonMat(PALETTE.iceWall),
);
mainFloeWall.position.set(0, -0.40, 0);
rigIce.add(mainFloeWall);

// Jagged Ice Ridge & Snow Hummocks on edge of main floe (clear of bear path)
const ridgeBlocks = [
  [-1.95, 0.12, -1.15, 0.65, 0.42, 0.55],
  [-1.55, 0.08, -1.45, 0.52, 0.28, 0.44],
  [1.85, 0.15, -1.25, 0.72, 0.48, 0.58],
  [2.15, 0.08, -0.75, 0.42, 0.24, 0.40],
];
for (const [rx, ry, rz, rw, rh, rd] of ridgeBlocks) {
  const chunk = new THREE.Mesh(
    new THREE.BoxGeometry(rw, rh, rd),
    makeToonMat(PALETTE.iceCyan),
  );
  chunk.position.set(rx, ry, rz);
  chunk.rotation.y = rx * 0.4;
  rigIce.add(chunk);
}

const walkBear = buildDetailedPolarBear({ scale: 0.96 });
walkBear.group.position.set(0.10, 0.0, 0.15);
rigIce.add(walkBear.group);

// Exhaled breath frost puffs from bear snout (adds living Arctic cold feedback)
const breathPuffs = [];
for (let i = 0; i < 4; i++) {
  const puff = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.09, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xebf6ff, transparent: true, opacity: 0.75 }),
  );
  rigIce.add(puff);
  breathPuffs.push(puff);
}

const anchorWalkBear = new THREE.Object3D();
anchorWalkBear.position.set(0.05, 0.85, 0.15);
rigIce.add(anchorWalkBear);

// ============================================================================
// RIG B: Sliced Snow-Drift Den Cutaway with Mother + Cubs (2.0s - 3.25s)
// ============================================================================
const rigDen = new THREE.Group();
scene.add(rigDen);

// Thick Arctic Snow Bank Floor & Surrounding Drift Mounds
const denFloor = new THREE.Mesh(
  new THREE.CylinderGeometry(2.95, 3.25, 0.34, 12),
  makeToonMat(PALETTE.snowIce),
);
denFloor.position.set(0, -1.17, 0);
rigDen.add(denFloor);

const denWallBase = new THREE.Mesh(
  new THREE.CylinderGeometry(3.22, 2.95, 0.30, 12),
  makeToonMat(PALETTE.iceWall),
);
denWallBase.position.set(0, -1.48, 0);
rigDen.add(denWallBase);

// Sliced Snow-Drift Arch (top floor y = -1.00)
const denArch = new THREE.Mesh(
  createArchGeometry(1.82, 2.48, 1.45, 0, Math.PI, 16),
  makeToonMat(PALETTE.bearWhite),
);
denArch.position.set(0, -1.00, -1.45);
rigDen.add(denArch);

const denSliceRim = new THREE.Mesh(
  createArchGeometry(1.82, 2.48, 0.06, 0, Math.PI, 16),
  makeToonMat(PALETTE.steelLight),
);
denSliceRim.position.set(0, -1.00, 0.0);
rigDen.add(denSliceRim);

// Warm glowing thermal dome backdrop inside snow cave
const denWarmMat = new THREE.MeshBasicMaterial({
  color: PALETTE.coral,
  transparent: true,
  opacity: 0.28,
});
const denWarmCore = new THREE.Mesh(
  new THREE.CylinderGeometry(1.55, 1.55, 0.08, 14, 1, false, 0, Math.PI),
  denWarmMat,
);
denWarmCore.rotation.x = Math.PI * 0.5;
denWarmCore.rotation.z = Math.PI * 0.5;
denWarmCore.position.set(0, -0.96, -1.36);
rigDen.add(denWarmCore);

// Exterior Ice Crystals & Wind-Carved Snow Cornice flanking den
for (const side of [-1, 1]) {
  const drift = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 0.95, 5),
    makeToonMat(PALETTE.iceCyan),
  );
  drift.position.set(side * 2.55, -0.58, -0.35);
  rigDen.add(drift);
}

// Detailed Mother Bear + Two Detailed Cubs glowing warm inside
const momBear = buildDetailedPolarBear({
  scale: 0.72,
  furMain: 0xffe6c7,
  furShade: 0xffb878,
  glowing: true,
});
momBear.group.position.set(-0.20, -0.96, -0.48);
rigDen.add(momBear.group);

const cub1 = buildDetailedPolarBear({
  scale: 0.34,
  furMain: 0xffd5a6,
  furShade: 0xff9f59,
  glowing: true,
});
cub1.group.position.set(0.75, -0.96, 0.16);
cub1.group.rotation.y = Math.PI * 0.18;
rigDen.add(cub1.group);

const cub2 = buildDetailedPolarBear({
  scale: 0.32,
  furMain: 0xffd5a6,
  furShade: 0xff9f59,
  glowing: true,
});
cub2.group.position.set(-0.62, -0.96, 0.20);
cub2.group.rotation.y = -Math.PI * 0.15;
rigDen.add(cub2.group);

const anchorDenMoms = new THREE.Object3D();
anchorDenMoms.position.set(0.05, -0.25, 0.10);
rigDen.add(anchorDenMoms);

// ============================================================================
// RIG C: Anatomical Torso Cross-Section (2-Layer Fur + Air + 4" Blubber, 4.5s-7.5s)
// ============================================================================
const rigTorso = new THREE.Group();
scene.add(rigTorso);

// Deep Muscle Core + Rib Bone Cross-Sections (37°C coral core)
const coreMat = makeToonMat(PALETTE.coral, {
  emissive: new THREE.Color(PALETTE.coral),
  emissiveIntensity: 0.45,
});
const coreSlab = new THREE.Mesh(new THREE.BoxGeometry(2.90, 0.52, 1.38), coreMat);
coreSlab.position.set(0, -1.04, 0);
rigTorso.add(coreSlab);

// 4 Rib Bone Cross-Sections embedded along front face of muscle core
const ribMat = makeToonMat(PALETTE.bearWhite);
for (let i = 0; i < 4; i++) {
  const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), ribMat);
  rib.rotation.x = Math.PI * 0.5;
  rib.position.set(-1.05 + i * 0.70, -0.96, 0.66);
  rigTorso.add(rib);
}

// 4-Inch (10 cm) Thick Blubber Wall (chunky double-row fat lobules with halftone dot texture!)
const blubberBlocks = [];
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 5; col++) {
    const bMat = makeToonMat(PALETTE.amber, {
      map: texHalftoneBlubber,
      emissive: new THREE.Color(PALETTE.amber),
      emissiveIntensity: 0.12,
    });
    const lobule = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.31, 1.34), bMat);
    lobule.position.set(-1.14 + col * 0.57, -0.58 + row * 0.34, 0);
    rigTorso.add(lobule);
    blubberBlocks.push(lobule);
  }
}

// 4" / 10 cm Architectural Ruler Bracket
const rulerMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
const rulerStem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.68, 0.04), rulerMat);
rulerStem.position.set(1.58, -0.41, 0.69);
rigTorso.add(rulerStem);
for (const ty of [-0.07, -0.75]) {
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), rulerMat);
  cap.position.set(1.52, ty, 0.69);
  rigTorso.add(cap);
}

// Black Heat-Trap Skin Layer
const skinLayer = new THREE.Mesh(
  new THREE.BoxGeometry(2.90, 0.18, 1.38),
  makeToonMat(PALETTE.darkSkin),
);
skinLayer.position.set(0, 0.04, 0);
rigTorso.add(skinLayer);

// Layer 1A: Dense Crimped Underfur + Trapped Air Pockets
const underfurMat = makeToonMat(PALETTE.bearShadow, {
  emissive: new THREE.Color(0x000000),
  emissiveIntensity: 0,
});
const underfurLayer = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.36, 1.32), underfurMat);
underfurLayer.position.set(0, 0.32, 0);
rigTorso.add(underfurLayer);

const airPockets = [];
const pocketGeo = new THREE.BoxGeometry(0.15, 0.15, 0.14);
for (let i = 0; i < 10; i++) {
  const pMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan });
  const pocket = new THREE.Mesh(pocketGeo, pMat);
  pocket.position.set(-1.16 + i * 0.258, 0.32 + (i % 2 === 0 ? 0.06 : -0.06), 0.69);
  rigTorso.add(pocket);
  airPockets.push(pocket);
}

// Layer 1B: Outer Hollow Guard Hairs (9 tilted hollow shafts showing open tips)
const guardHairs = [];
const hairWallGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.88, 8, 1, true);
const hairCapGeo = new THREE.RingGeometry(0.052, 0.105, 8);
for (let i = 0; i < 9; i++) {
  const hGroup = new THREE.Group();
  const hMat = makeToonMat(PALETTE.bearWhite, {
    side: THREE.DoubleSide,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const tube = new THREE.Mesh(hairWallGeo, hMat);
  const topRing = new THREE.Mesh(hairCapGeo, hMat);
  topRing.rotation.x = -Math.PI * 0.5;
  topRing.position.y = 0.44;
  const bore = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 8),
    new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
  );
  bore.rotation.x = -Math.PI * 0.5;
  bore.position.y = 0.435;

  hGroup.add(tube, topRing, bore);
  hGroup.position.set(-1.20 + i * 0.30, 0.90, (i % 2 === 0 ? 0.28 : -0.18));
  hGroup.rotation.z = -0.18;
  rigTorso.add(hGroup);
  guardHairs.push({ group: hGroup, mat: hMat, bore });
}

// 3D Cold-Deflect Arrows (above guard hairs) & Heat-Trap Arrows (inside core)
function buildPixelArrow(colorHex) {
  const ag = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.07), mat);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), mat);
  head.position.y = 0.18;
  head.rotation.y = Math.PI * 0.25;
  ag.add(stem, head);
  return ag;
}

const coldDeflectArrows = [];
for (let i = 0; i < 3; i++) {
  const arr = buildPixelArrow(PALETTE.cyan);
  arr.position.set(-0.75 + i * 0.75, 1.56, 0.35);
  rigTorso.add(arr);
  coldDeflectArrows.push(arr);
}

const heatTrapArrows = [];
for (let i = 0; i < 3; i++) {
  const arr = buildPixelArrow(PALETTE.amberBright);
  arr.rotation.z = Math.PI; // points downward back into core
  arr.position.set(-0.75 + i * 0.75, -0.82, 0.75);
  rigTorso.add(arr);
  heatTrapArrows.push(arr);
}

const anchorFurLayer = new THREE.Object3D();
anchorFurLayer.position.set(-0.35, 0.72, 0.42);
rigTorso.add(anchorFurLayer);

const anchorBlubberLayer = new THREE.Object3D();
anchorBlubberLayer.position.set(0.35, -0.40, 0.68);
rigTorso.add(anchorBlubberLayer);

// ============================================================================
// RIG D: Detailed Snowshoe Paw Underside + Ice Ridges (7.5s-9.5s)
// ============================================================================
const rigPaw = new THREE.Group();
scene.add(rigPaw);

// Fractured Sea-Ice Floor + Jagged Ice Ridges (with stipple ice texture)
const pawIceFloor = new THREE.Mesh(
  new THREE.BoxGeometry(3.8, 0.36, 2.8),
  makeToonMat(PALETTE.iceWall, { map: texStippleIce }),
);
pawIceFloor.position.set(0, -1.00, 0);
rigPaw.add(pawIceFloor);

for (let i = 0; i < 5; i++) {
  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.11, 2.2),
    makeToonMat(PALETTE.iceCyan, { map: texStippleIce }),
  );
  ridge.position.set(-1.05 + i * 0.52, -0.77, 0);
  rigPaw.add(ridge);
}

const pawAssembly = new THREE.Group();
pawAssembly.position.set(0.10, 0.52, 0.0);
pawAssembly.rotation.set(0.28, -0.25, 0.0);
rigPaw.add(pawAssembly);

// Broad furry snowshoe paw base + wrist fur cuff
const pawBase = new THREE.Mesh(
  new THREE.CylinderGeometry(1.18, 1.28, 0.44, 10),
  makeToonMat(PALETTE.bearCream),
);
pawAssembly.add(pawBase);

const wristCuff = new THREE.Mesh(
  new THREE.CylinderGeometry(0.85, 1.05, 0.34, 8),
  makeToonMat(PALETTE.bearShadow),
);
wristCuff.position.set(0.38, 0.30, 0);
pawAssembly.add(wristCuff);

// Inter-digital fur tufts + Heel Pad + 4 Digital Toe Pads
const padMat = makeToonMat(PALETTE.darkSkin);
const heelPad = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.12, 8), padMat);
heelPad.position.set(0.15, -0.26, 0.05);
pawAssembly.add(heelPad);

const toePadOffsets = [
  [-0.78, -0.26, -0.45],
  [-0.94, -0.26, -0.15],
  [-0.94, -0.26, 0.18],
  [-0.76, -0.26, 0.48],
];
for (const [tx, ty, tz] of toePadOffsets) {
  const toeFlesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.28, 8), makeToonMat(PALETTE.bearWhite));
  toeFlesh.position.set(tx, -0.12, tz);
  pawAssembly.add(toeFlesh);

  const tPad = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.12, 8), padMat);
  tPad.position.set(tx, ty, tz);
  pawAssembly.add(tPad);
}

// Micro Friction Bumps (Papillae) across heel & toe pads
const papillaMat = makeToonMat(PALETTE.amber, {
  emissive: new THREE.Color(PALETTE.amber),
  emissiveIntensity: 0.38,
});
const papillaGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
const papillae = [];
for (let ix = -2; ix <= 2; ix++) {
  for (let iz = -2; iz <= 2; iz++) {
    if (ix * ix + iz * iz > 5) continue;
    const bump = new THREE.Mesh(papillaGeo, papillaMat);
    bump.position.set(0.15 + ix * 0.17, -0.34, 0.05 + iz * 0.17);
    pawAssembly.add(bump);
    papillae.push(bump);
  }
}

// 4 Heavy Curved Claws
const clawShape = new THREE.Shape();
clawShape.moveTo(0, 0);
clawShape.lineTo(-0.44, -0.05);
clawShape.lineTo(-0.58, -0.38);
clawShape.lineTo(-0.34, -0.27);
clawShape.lineTo(-0.08, -0.12);
clawShape.closePath();

const clawGeo = new THREE.ExtrudeGeometry(clawShape, { depth: 0.11, bevelEnabled: false });
const clawMat = makeToonMat(PALETTE.steelLight, {
  emissive: new THREE.Color(PALETTE.cyan),
  emissiveIntensity: 0.15,
});
const claws = [];
const gripSparks = [];
for (const [tx, , tz] of toePadOffsets) {
  const clawPivot = new THREE.Group();
  clawPivot.position.set(tx - 0.16, -0.15, tz - 0.055);
  const clawMesh = new THREE.Mesh(clawGeo, clawMat);
  clawPivot.add(clawMesh);
  pawAssembly.add(clawPivot);
  claws.push(clawPivot);

  const spark = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.10, 0.10),
    new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
  );
  spark.position.set(tx - 0.62, -0.62, tz);
  rigPaw.add(spark);
  gripSparks.push(spark);
}

const anchorPawPads = new THREE.Object3D();
anchorPawPads.position.set(0.15, -0.35, 0.25);
pawAssembly.add(anchorPawPads);

const anchorClaws = new THREE.Object3D();
anchorClaws.position.set(-1.12, -0.32, 0.18);
pawAssembly.add(anchorClaws);

// ============================================================================
// Shared Instanced Particles: Arctic Blizzard Snowflakes & Warm Glow
// ============================================================================
const PARTICLE_COUNT = 56;
const particleMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.08, 0.055, 0.055),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
  PARTICLE_COUNT,
);
scene.add(particleMesh);

const particleSeeds = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
  phase: i / PARTICLE_COUNT,
  xOff: (((i * 31) % 100) / 100 - 0.5) * 5.0,
  yOff: (((i * 59) % 100) / 100) * 3.0 - 0.5,
  zOff: (((i * 73) % 100) / 100 - 0.5) * 3.2,
  speed: 0.42 + ((i * 17) % 9) * 0.035,
}));

const dummyObj = new THREE.Object3D();
const tmpColor = new THREE.Color();
const colCyan = new THREE.Color(PALETTE.cyan);
const colSnow = new THREE.Color(PALETTE.bearWhite);
const colAmber = new THREE.Color(PALETTE.amberBright);
const colCoral = new THREE.Color(PALETTE.coral);

// ============================================================================
// Deterministic 120 BPM Camera & Storyboard Engine
// ============================================================================
const ANCHOR_MAP = {
  walkBear: anchorWalkBear,
  denMoms: anchorDenMoms,
  furLayer: anchorFurLayer,
  blubberLayer: anchorBlubberLayer,
  pawPads: anchorPawPads,
  claws: anchorClaws,
};

const DEFAULT_VOICEOVER_CUES = [
  {
    start: 0.0,
    end: 2.0,
    lines: ["\"Polar bears don't", "actually hibernate.\""],
  },
  {
    start: 2.0,
    end: 4.5,
    lines: ["\"Only pregnant females den in snow—", "the rest hunt on ice.\""],
  },
  {
    start: 4.5,
    end: 7.5,
    lines: ["\"Two-layer fur and 4\" blubber", "lock in body heat.\""],
  },
  {
    start: 7.5,
    end: 10.0,
    lines: ["\"And snowshoe paws", "grip the freeze.\""],
  },
];

const DEFAULT_POP_CUES = [
  { start: 0.0, end: 2.0, chips: [{ text: "NO HIBERNATION", cls: "is-coral" }] },
  {
    start: 2.0,
    end: 3.25,
    chips: [
      { text: "DENS: MOMS ONLY", cls: "" },
      { text: "WARM SNOW DRIFT", cls: "is-black" },
    ],
  },
  {
    start: 3.25,
    end: 4.5,
    chips: [
      { text: "ICE: ACTIVE", cls: "is-cyan" },
      { text: "HUNTING YEAR-ROUND", cls: "is-black" },
    ],
  },
  {
    start: 4.5,
    end: 6.0,
    chips: [
      { text: "2-LAYER FUR", cls: "is-cyan" },
      { text: "HOLLOW HAIRS + AIR", cls: "is-black" },
    ],
  },
  {
    start: 6.0,
    end: 7.5,
    chips: [
      { text: "4\" BLUBBER", cls: "" },
      { text: "10 CM HEAT LOCK", cls: "is-coral" },
    ],
  },
  {
    start: 7.5,
    end: 9.5,
    chips: [
      { text: "GRIP PADS", cls: "" },
      { text: "BUILT FOR ICE", cls: "is-cyan" },
    ],
  },
  {
    start: 9.5,
    end: 10.0,
    chips: [{ text: "BUILT FOR ICE", cls: "is-cyan" }],
  },
];

const DEFAULT_CALLOUT_CUES = [
  {
    start: 0.25,
    end: 2.0,
    title: "ACTIVE METABOLISM",
    sub: "STRIDING ACROSS SEA ICE",
    boxX: 430,
    boxY: 1360,
    accent: "accent-cyan",
    anchorKey: "walkBear",
  },
  {
    start: 2.0,
    end: 3.25,
    title: "SLICED SNOW DRIFT",
    sub: "MOTHER + CUBS WARM INSIDE",
    boxX: 430,
    boxY: 1350,
    accent: "accent-coral",
    anchorKey: "denMoms",
  },
  {
    start: 3.25,
    end: 4.5,
    title: "ACTIVE ON SEA ICE",
    sub: "NO WINTER SLEEP MODE",
    boxX: 430,
    boxY: 1360,
    accent: "accent-cyan",
    anchorKey: "walkBear",
  },
  {
    start: 4.5,
    end: 6.0,
    title: "HOLLOW GUARD HAIRS",
    sub: "TRAPS INSULATING AIR",
    boxX: 410,
    boxY: 610,
    accent: "accent-cyan",
    anchorKey: "furLayer",
  },
  {
    start: 6.0,
    end: 7.5,
    title: "10 CM BLUBBER WALL",
    sub: "PULSES WARM TO LOCK HEAT",
    boxX: 430,
    boxY: 1350,
    accent: "accent-amber",
    anchorKey: "blubberLayer",
  },
  {
    start: 7.5,
    end: 8.5,
    title: "FRICTION PAPILLAE",
    sub: "MICRO BUMPS GRIP ICE",
    boxX: 420,
    boxY: 610,
    accent: "accent-amber",
    anchorKey: "pawPads",
  },
  {
    start: 8.5,
    end: 9.5,
    title: "CURVED ICE CLAWS",
    sub: "LOCKS INTO SEA ICE",
    boxX: 420,
    boxY: 1350,
    accent: "accent-cyan",
    anchorKey: "claws",
  },
];

let activeProjectId = "polar-bear-survival";
let activeProjectName = "Polar Bear Survival";
let activeTopicBanner = "POLAR BEAR SURVIVAL";
let VOICEOVER_CUES = structuredClone(DEFAULT_VOICEOVER_CUES);
let POP_CUES = structuredClone(DEFAULT_POP_CUES);
let CALLOUT_CUES = structuredClone(DEFAULT_CALLOUT_CUES);

function getCameraPose(t) {
  // Centered framing with generous safe margins (never zoomed too close)
  if (t < 2.0) {
    return { pos: [5.4, 3.2, 7.6], target: [0.05, 0.35, 0], fov: 26 };
  }
  if (t < 3.25) {
    return { pos: [0.35, 0.45, 7.8], target: [0.1, -0.35, -0.1], fov: 26 };
  }
  if (t < 4.5) {
    const whip = THREE.MathUtils.clamp((t - 3.25) / 0.22, 0, 1);
    const e = 1 - Math.pow(1 - whip, 3);
    return {
      pos: [
        THREE.MathUtils.lerp(0.35, 5.1, e),
        THREE.MathUtils.lerp(0.45, 3.0, e),
        THREE.MathUtils.lerp(7.8, 7.2, e),
      ],
      target: [0.05, 0.35, 0],
      fov: 26,
    };
  }
  if (t < 7.5) {
    // Pulled back so full cross-section + ruler + hollow hairs sit cleanly centered
    const zoomToBlubber = t >= 6.0 ? THREE.MathUtils.clamp((t - 6.0) / 0.25, 0, 1) : 0;
    const e = 1 - Math.pow(1 - zoomToBlubber, 3);
    return {
      pos: [1.0, THREE.MathUtils.lerp(0.45, 0.1, e), 7.3],
      target: [0.12, THREE.MathUtils.lerp(0.05, -0.18, e), 0.0],
      fov: 25,
    };
  }
  if (t < 9.5) {
    // Pulled back so entire snowshoe paw, claws, and ice ridges stay centered
    return { pos: [1.55, -0.55, 6.45], target: [0.05, -0.25, 0.0], fov: 25 };
  }
  const pull = THREE.MathUtils.clamp((t - 9.5) / 0.35, 0, 1);
  const e = 1 - Math.pow(1 - pull, 3);
  return {
    pos: [
      THREE.MathUtils.lerp(1.55, 5.4, e),
      THREE.MathUtils.lerp(-0.55, 3.2, e),
      THREE.MathUtils.lerp(6.45, 7.6, e),
    ],
    target: [
      THREE.MathUtils.lerp(0.05, 0.05, e),
      THREE.MathUtils.lerp(-0.25, 0.35, e),
      0,
    ],
    fov: 26,
  };
}

// ============================================================================
// Deterministic Scene + HUD Updater
// ============================================================================
const projVec = new THREE.Vector3();
let lastStepIdx = -1;

function updateSceneAtTime(t, triggerAudio = false) {
  const clampedT = ((t % DURATION) + DURATION) % DURATION;
  const beatIdx0 = Math.floor(clampedT / BEAT_SEC);
  const beatNum1 = beatIdx0 + 1;
  const beatFrac = clampedT / BEAT_SEC - beatIdx0;
  const beatPulse = beatFrac < 0.24 ? 1 - beatFrac / 0.24 : 0;

  const stepIdx0 = Math.floor(clampedT / STEP_SEC) % 80;
  if (triggerAudio && stepIdx0 !== lastStepIdx) {
    triggerStepAudio(stepIdx0);
  }
  lastStepIdx = stepIdx0;

  // 1. Active Scene Rig Isolation
  const showDen = clampedT >= 2.0 && clampedT < 3.25;
  const showTorso = clampedT >= 4.5 && clampedT < 7.5;
  const showPaw = clampedT >= 7.5 && clampedT < 9.5;
  const showIce = !showDen && !showTorso && !showPaw;

  rigIce.visible = showIce;
  rigDen.visible = showDen;
  rigTorso.visible = showTorso;
  rigPaw.visible = showPaw;
  arcticEnv.visible = !showTorso; // full Arctic Circle horizon visible on outdoor & den shots

  // Gentle pixel cloud drift across Arctic sky
  if (arcticEnv.visible) {
    for (let i = 0; i < cloudClusters.length; i++) {
      const c = cloudClusters[i];
      c.mesh.position.x = c.baseX + Math.sin(clampedT * Math.PI * 0.2 + i) * 0.25;
    }
  }

  // 2. Rig A: Detailed Striding Polar Bear
  if (showIce) {
    const qT = Math.floor(clampedT * 20) / 20;
    const stridePhase = qT * Math.PI * 2;
    const swing = Math.sin(stridePhase) * 0.40;
    walkBear.legs[0].rotation.z = swing;
    walkBear.legs[3].rotation.z = swing;
    walkBear.legs[1].rotation.z = -swing;
    walkBear.legs[2].rotation.z = -swing;
    walkBear.group.position.y = 0.02 + Math.abs(Math.cos(stridePhase)) * 0.035;
    walkBear.group.position.x = 0.10 + Math.sin(qT * Math.PI * 0.5) * 0.14;
    walkBear.headGroup.rotation.z = Math.sin(stridePhase * 0.5) * 0.06;

    // Breath frost puffs exhaled from bear nose
    for (let i = 0; i < breathPuffs.length; i++) {
      const bp = (clampedT * 1.1 + i * 0.25) % 1.0;
      const puff = breathPuffs[i];
      puff.position.set(
        walkBear.group.position.x - 1.72 - bp * 0.72,
        1.02 + bp * 0.34,
        0.15 + Math.sin(bp * 6 + i) * 0.08,
      );
      puff.scale.setScalar((1 - bp * 0.65) * (0.8 + i * 0.12));
      puff.material.opacity = (1 - bp) * 0.8;
    }
  }

  // 3. Rig B: Snow Drift Den Cutaway Warmth
  if (showDen) {
    const glow = 0.35 + beatPulse * 0.45;
    momBear.mainMat.emissiveIntensity = glow;
    cub1.mainMat.emissiveIntensity = glow + 0.1;
    cub2.mainMat.emissiveIntensity = glow + 0.1;
    denWarmMat.opacity = 0.22 + beatPulse * 0.20;
    warmCoreLight.position.set(0.0, -0.5, -0.1);
    warmCoreLight.color.setHex(PALETTE.coral);
    warmCoreLight.intensity = 2.6 + beatPulse * 1.0;
  } else {
    warmCoreLight.intensity = 0;
  }

  // 4. Rig C: Torso Cross-Section
  if (showTorso) {
    const furPhase = clampedT < 6.0;
    const blubberPhase = clampedT >= 6.0;

    underfurMat.emissive.setHex(PALETTE.cyan);
    underfurMat.emissiveIntensity = furPhase ? 0.12 + beatPulse * 0.28 : 0.04;
    for (const h of guardHairs) {
      h.mat.emissive.setHex(PALETTE.cyan);
      h.mat.emissiveIntensity = furPhase ? 0.18 + beatPulse * 0.32 : 0.05;
    }
    for (let i = 0; i < airPockets.length; i++) {
      const pulse = furPhase ? 1.0 + 0.35 * Math.sin(clampedT * 10 + i) : 0.85;
      airPockets[i].scale.setScalar(pulse);
    }

    for (let i = 0; i < coldDeflectArrows.length; i++) {
      const arr = coldDeflectArrows[i];
      arr.visible = furPhase;
      arr.position.y = 1.56 + Math.abs(Math.sin(clampedT * 5 + i)) * 0.18;
      arr.scale.setScalar(0.95 + beatPulse * 0.22);
    }
    for (let i = 0; i < heatTrapArrows.length; i++) {
      const arr = heatTrapArrows[i];
      arr.visible = blubberPhase;
      arr.position.y = -0.82 - Math.abs(Math.sin(clampedT * 5 + i)) * 0.16;
      arr.scale.setScalar(0.95 + beatPulse * 0.25);
    }

    const warmMix = blubberPhase
      ? 0.45 + 0.55 * Math.abs(Math.sin((clampedT - 6.0) * Math.PI * 2))
      : 0;
    for (const blk of blubberBlocks) {
      blk.material.color.setHex(PALETTE.amber).lerp(colCoral, warmMix * 0.65);
      blk.material.emissive.setHex(PALETTE.coral);
      blk.material.emissiveIntensity = blubberPhase ? 0.2 + warmMix * 0.55 : 0.05;
    }
    coreMat.emissiveIntensity = 0.45 + (blubberPhase ? 0.45 : 0.15) + beatPulse * 0.2;
  }

  // 5. Rig D: Snowshoe Paw Underside
  if (showPaw) {
    const lockAlpha = THREE.MathUtils.clamp((clampedT - 7.5) / 0.8, 0, 1);
    const pressDown = Math.sin(lockAlpha * Math.PI * 0.5);
    pawAssembly.position.y = 0.52 - pressDown * 0.24;

    const papillaPhase = clampedT < 8.5;
    papillaMat.emissiveIntensity = papillaPhase ? 0.45 + beatPulse * 0.55 : 0.25;
    for (let i = 0; i < papillae.length; i++) {
      papillae[i].scale.setScalar(papillaPhase ? 1.0 + beatPulse * 0.28 : 1.0);
    }

    const clawAngle = pressDown * 0.45;
    for (const c of claws) {
      c.rotation.z = clawAngle;
    }
    clawMat.emissiveIntensity = clampedT >= 8.5 ? 0.3 + beatPulse * 0.55 : 0.1;

    for (let i = 0; i < gripSparks.length; i++) {
      const sp = gripSparks[i];
      sp.visible = clampedT >= 8.25;
      sp.scale.setScalar(0.75 + beatPulse * 0.85);
      sp.rotation.z = clampedT * 4 + i;
    }
  }

  // 6. Instanced Particles (Snowfall / Blizzard Streaks / Den Warmth)
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const s = particleSeeds[i];
    const p = (s.phase + clampedT * s.speed) % 1.0;

    if (showDen && i % 2 === 0) {
      const ang = p * Math.PI * 2 + i;
      const rad = 0.45 + (i % 5) * 0.22;
      dummyObj.position.set(
        Math.cos(ang) * rad,
        -0.85 + p * 1.15,
        Math.sin(ang) * 0.35 - 0.2,
      );
      dummyObj.scale.setScalar(0.85 + beatPulse * 0.35);
      tmpColor.copy(colCoral).lerp(colAmber, p);
    } else if (showTorso && clampedT >= 6.0 && i % 2 === 0) {
      const bounceY = -0.95 + Math.abs(Math.sin(p * Math.PI)) * 0.65;
      dummyObj.position.set(s.xOff * 0.5, bounceY, 0.72);
      dummyObj.scale.setScalar(0.95 + beatPulse * 0.3);
      tmpColor.copy(colCoral).lerp(colAmber, 0.4);
    } else {
      const x = THREE.MathUtils.lerp(-4.0, 4.0, p);
      let y = s.yOff + (showTorso ? 1.25 : 0.7);
      if (showTorso && y < 0.98) y = 1.08 + Math.abs(Math.sin(x)) * 0.3;
      dummyObj.position.set(x, y, s.zOff);
      if (i % 3 === 0) {
        dummyObj.scale.set(0.9, 0.9, 0.9);
        tmpColor.copy(colSnow);
      } else {
        dummyObj.scale.set(1.45, 0.75, 0.75);
        tmpColor.copy(colCyan);
      }
    }

    dummyObj.rotation.set(0, 0, 0);
    dummyObj.updateMatrix();
    particleMesh.setMatrixAt(i, dummyObj.matrix);
    particleMesh.setColorAt(i, tmpColor);
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  // 7. Camera Pose + Beat-Synced Impact Shake
  const pose = getCameraPose(clampedT);
  const isBeatHit =
    (clampedT >= 1.0 && clampedT < 1.14) ||
    (clampedT >= 2.0 && clampedT < 2.14) ||
    (clampedT >= 3.25 && clampedT < 3.39) ||
    (clampedT >= 4.5 && clampedT < 4.64) ||
    (clampedT >= 6.0 && clampedT < 6.14) ||
    (clampedT >= 7.5 && clampedT < 7.64);
  const shakeX = isBeatHit ? Math.sin(clampedT * 150) * 0.045 : 0;
  const shakeY = isBeatHit ? Math.cos(clampedT * 180) * 0.045 : 0;

  if (camera.fov !== pose.fov) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.set(pose.pos[0] + shakeX, pose.pos[1] + shakeY, pose.pos[2]);
  camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
  camera.updateMatrixWorld();

  // 9. Bayer 4x4 Loop Dissolve
  let ditherFade = 0;
  if (clampedT < 0.12) {
    ditherFade = 1 - clampedT / 0.12;
  } else if (clampedT > 9.75) {
    ditherFade = (clampedT - 9.75) / 0.25;
  }
  bayerPass.uniforms.uFade.value = THREE.MathUtils.clamp(ditherFade, 0, 1);

  // 10. Sync HUD Elements + Individual Layer Toggles
  let modeText = "REAL SPEED";
  let modeClass = "is-real";
  let activeStage = 0;
  if (showDen) {
    modeText = "SNOW DEN";
    modeClass = "is-coral";
    activeStage = 1;
  } else if (showTorso) {
    modeText = "MACRO 2X";
    modeClass = "is-slow";
    activeStage = 2;
  } else if (showPaw) {
    modeText = "PAW GRIP";
    modeClass = "is-slow";
    activeStage = 3;
  }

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

  for (const el of rungEls) {
    const st = Number(el.dataset.stage);
    const active = st === activeStage;
    el.classList.toggle("active", active);
    el.classList.toggle("cold", active && st === 0);
    el.classList.toggle("warm", active && st === 1);
    el.classList.toggle("beat-pop", active && beatPulse > 0.45);
  }

  const showSleep = layerVisibility.sleep && clampedT < 2.0;
  sleepBadgeEl.hidden = !showSleep;
  sleepXEl.hidden = !(showSleep && clampedT >= 1.0);

  const popCue = layerVisibility.pop
    ? POP_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (popCue) {
    headlinePopEl.innerHTML = popCue.chips
      .map((ch) => `<div class="pop-chip ${ch.cls}">${ch.text}</div>`)
      .join("");
  } else {
    headlinePopEl.innerHTML = "";
  }

  const voCue = layerVisibility.captions
    ? VOICEOVER_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (voCue) {
    voCaptionEl.innerHTML = voCue.lines
      .map((line) => `<span class="vo-line">${line}</span>`)
      .join("");
  } else {
    voCaptionEl.innerHTML = "";
  }

  const activeCallout = layerVisibility.callout
    ? CALLOUT_CUES.find((c) => clampedT >= c.start && clampedT < c.end)
    : null;
  if (activeCallout) {
    const localElapsed = clampedT - activeCallout.start;
    const typeProgress = THREE.MathUtils.clamp(localElapsed / 0.22, 0, 1);
    const lineProgress = THREE.MathUtils.clamp(localElapsed / 0.15, 0, 1);
    const easeLine = 1 - Math.pow(1 - lineProgress, 3);

    const visibleTitle = activeCallout.title.slice(
      0,
      Math.max(1, Math.floor(activeCallout.title.length * typeProgress)),
    );

    const anchorObj = ANCHOR_MAP[activeCallout.anchorKey] || anchorWalkBear;
    anchorObj.getWorldPosition(projVec);
    projVec.project(camera);
    const ax = (projVec.x * 0.5 + 0.5) * STAGE_W;
    const ay = (-projVec.y * 0.5 + 0.5) * STAGE_H;

    const bx = activeCallout.boxX;
    const by = activeCallout.boxY;
    const lx = THREE.MathUtils.lerp(ax, bx, easeLine);
    const ly = THREE.MathUtils.lerp(ay, by, easeLine);

    calloutLayer.innerHTML = `
      <div class="callout-box ${activeCallout.accent}" style="left:${(bx / STAGE_W) * 100}%; top:${(by / STAGE_H) * 100}%;">
        <div class="callout-title">${visibleTitle}</div>
        <div class="callout-sub">${activeCallout.sub}</div>
      </div>
    `;

    leaderSvg.innerHTML = `
      <line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#FFFFFF" stroke-width="3" />
      <rect x="${(ax - 7).toFixed(1)}" y="${(ay - 7).toFixed(1)}" width="14" height="14" fill="#000000" stroke="#FFB000" stroke-width="3" />
    `;
  } else {
    calloutLayer.innerHTML = "";
    leaderSvg.innerHTML = "";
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
  composer.render();
}

renderer.setAnimationLoop(renderFrame);

// Unlock WebAudio cleanly on first user pointer/key gesture unless muted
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
  audioBtn.querySelector("span:last-child").textContent = audioEnabled ? "SFX ON" : "SFX OFF";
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
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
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
  const beatFrac = clampedT / BEAT_SEC - beatIdx0;
  const beatPulse = beatFrac < 0.24 ? 1 - beatFrac / 0.24 : 0;

  const showDen = clampedT >= 2.0 && clampedT < 3.25;
  const showTorso = clampedT >= 4.5 && clampedT < 7.5;
  const showPaw = clampedT >= 7.5 && clampedT < 9.5;

  ctx.save();
  ctx.scale(exportW / STAGE_W, exportH / STAGE_H);
  ctx.textBaseline = "middle";
  const fontFamily = '"Press Start 2P", "Courier New", monospace';

  // Helper for sharp pixel box
  const drawBox = (x, y, w, h, fill, stroke, strokeW = 3) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = strokeW;
      ctx.strokeRect(x, y, w, h);
    }
  };

  // 1. Topic Title Banner (top: 6.6%, centered around x=47.2% = 510)
  if (layerVisibility.banner) {
    const bw = 842;
    const bh = 62;
    const bx = 510 - bw / 2;
    const by = 127;
    drawBox(bx + 5, by + 5, bw, bh, "#000000", null);
    drawBox(bx, by, bw, bh, "rgba(0,0,0,0.92)", "#FFB000", 3);
    ctx.fillStyle = "#FFD24C";
    ctx.font = `26px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(activeTopicBanner, 510, by + bh / 2 + 2);
  }

  // 2. Speed Pill (left: 6.5% = 70, top: 12.2% = 234)
  if (layerVisibility.speed) {
    let modeText = "▶ REAL SPEED";
    let borderCol = "#2CE8F5";
    if (showDen) {
      modeText = "▶ SNOW DEN";
      borderCol = "#FF4D33";
    } else if (showTorso) {
      modeText = "▶ MACRO 2X";
      borderCol = "#FFB000";
    } else if (showPaw) {
      modeText = "▶ PAW GRIP";
      borderCol = "#FFB000";
    }
    drawBox(70, 234, 210, 38, "#000000", borderCol, 2.5);
    ctx.fillStyle = borderCol;
    ctx.font = `14px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillText(modeText, 84, 254);
  }

  // 3. Telemetry Pill (right: 11.8% -> right edge 952, top: 234)
  if (layerVisibility.temp) {
    drawBox(774, 234, 178, 56, "#000000", "#2B4263", 2.5);
    ctx.font = `12px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillStyle = "#8CA3BA";
    ctx.fillText("ICE", 786, 252);
    ctx.fillText("CORE", 786, 274);
    ctx.textAlign = "right";
    ctx.fillStyle = "#2CE8F5";
    ctx.fillText("-40°C", 940, 252);
    ctx.fillStyle = "#FF4D33";
    ctx.fillText("37°C", 940, 274);
  }

  // 4. Mode Ladder (right edge 952, top: 445)
  if (layerVisibility.ladder) {
    const lx = 768;
    const ly = 445;
    const lw = 184;
    drawBox(lx, ly, lw, 178, "rgba(0,0,0,0.88)", "#2B4263", 2.5);
    ctx.fillStyle = "#8CA3BA";
    ctx.font = `11px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText("MODE", lx + lw / 2, ly + 18);

    const stages = [
      { label: "ACTIVE", col: "#2CE8F5", bg: "#061D24" },
      { label: "SNOW DEN", col: "#FF4D33", bg: "#240905" },
      { label: "FUR+4\"FAT", col: "#FFB000", bg: "#1F1704" },
      { label: "PAW GRIP", col: "#FFB000", bg: "#1F1704" },
    ];
    const activeStage = showDen ? 1 : showTorso ? 2 : showPaw ? 3 : 0;
    for (let i = 0; i < stages.length; i++) {
      const ry = ly + 34 + i * 29;
      const on = i === activeStage;
      const st = stages[i];
      drawBox(lx + 8, ry, lw - 16, 24, on ? st.bg : "#080D16", on ? st.col : "#1E2E47", 1.5);
      ctx.fillStyle = on ? st.col : "#1C2A40";
      ctx.fillRect(lx + 14, ry + 7, 10, 10);
      ctx.fillStyle = on ? st.col : "#5C7A99";
      ctx.font = `10px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.fillText(st.label, lx + 30, ry + 13);
    }
    ctx.fillStyle = "#FFB000";
    ctx.font = `11px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.fillText(`BEAT ${String(beatNum1).padStart(2, "0")}`, lx + lw / 2, ly + 162);
  }

  // 5. On-Screen Text Pop Chips (top: 326)
  if (layerVisibility.pop) {
    const popCue = POP_CUES.find((c) => clampedT >= c.start && clampedT < c.end);
    if (popCue) {
      ctx.font = `16px ${fontFamily}`;
      let totalW = 0;
      const widths = popCue.chips.map((ch) => {
        const w = ctx.measureText(ch.text).width + 28;
        totalW += w + 10;
        return w;
      });
      let cx = 510 - (totalW - 10) / 2;
      for (let i = 0; i < popCue.chips.length; i++) {
        const ch = popCue.chips[i];
        const cw = widths[i];
        const bg =
          ch.cls === "is-coral" ? "#FF4D33" :
          ch.cls === "is-cyan" ? "#2CE8F5" :
          ch.cls === "is-black" ? "#000000" : "#FFB000";
        const fg =
          ch.cls === "is-coral" ? "#FFFFFF" :
          ch.cls === "is-black" ? "#FFD24C" : "#000000";
        const border = ch.cls === "is-black" ? "#FFFFFF" : "#000000";
        drawBox(cx + 3, 329, cw, 38, "#000000", null);
        drawBox(cx, 326, cw, 38, bg, border, 2.5);
        ctx.fillStyle = fg;
        ctx.textAlign = "center";
        ctx.fillText(ch.text, cx + cw / 2, 346);
        cx += cw + 10;
      }
    }
  }

  // 6. Beat 3 SLEEP Badge + Red X
  if (layerVisibility.sleep && clampedT < 2.0) {
    drawBox(145, 466, 184, 48, "#000000", "#5C7A99", 3);
    ctx.font = `16px ${fontFamily}`;
    ctx.textAlign = "left";
    ctx.fillStyle = "#2CE8F5";
    ctx.fillText("☾", 160, 491);
    ctx.fillStyle = "#DCEAF7";
    ctx.fillText("SLEEP", 190, 491);
    if (clampedT >= 1.0) {
      ctx.fillStyle = "rgba(255, 77, 51, 0.22)";
      ctx.fillRect(145, 466, 184, 48);
      ctx.fillStyle = "#FF4D33";
      ctx.font = `36px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText("✕", 237, 493);
    }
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

      const anchorObj = ANCHOR_MAP[activeCallout.anchorKey] || anchorWalkBear;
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
      drawBox(bx - boxW / 2, by - boxH / 2, boxW, boxH, "#000000", borderCol, 2.5);
      ctx.textAlign = "center";
      ctx.fillStyle = borderCol;
      ctx.font = `14px ${fontFamily}`;
      ctx.fillText(visibleTitle, bx, by - 10);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `10px ${fontFamily}`;
      ctx.fillText(activeCallout.sub, bx, by + 13);
    }
  }

  // 8. 2-Line Voiceover Captions (above 320px bottom dead zone)
  if (layerVisibility.captions) {
    const voCue = VOICEOVER_CUES.find((c) => clampedT >= c.start && clampedT < c.end);
    if (voCue) {
      const cw = 842;
      const ch = 78;
      const cx = 510 - cw / 2;
      const cy = 1920 - 350 - ch;
      drawBox(cx, cy, cw, ch, "rgba(0,0,0,0.92)", "#2B4263", 2.5);
      ctx.fillStyle = "#E6F2FF";
      ctx.font = `14px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.fillText(voCue.lines[0], 510, cy + 25);
      ctx.fillText(voCue.lines[1], 510, cy + 53);
    }
  }

  // 9. Beat Pulse Dot
  drawBox(70, 1554, 12, 12, beatPulse > 0.35 ? "#FFB000" : "#1C2A40", "#FFFFFF", 1.5);

  ctx.restore();
}

function finishRenderUI() {
  isRenderingVideo = false;
  if (renderTimerId !== null) {
    clearInterval(renderTimerId);
    renderTimerId = null;
  }
  renderOverlay.hidden = true;
  renderBtn.disabled = false;
  for (const rb of resBtns) rb.disabled = false;
}

function cancelVideoRender() {
  if (!isRenderingVideo) return;
  if (activeRecorder && activeRecorder.state !== "inactive") {
    activeRecorder.onstop = null;
    activeRecorder.stop();
  }
  activeRecorder = null;
  finishRenderUI();
  isPlaying = true;
  playBtn.textContent = "PAUSE";
}

async function startVideoRender() {
  if (isRenderingVideo) return;
  const presetKey = selectedRenderRes;
  const preset = RENDER_PRESETS[presetKey] || RENDER_PRESETS["1080p"];
  const mimeType = pickVideoMimeType();
  if (!mimeType) {
    alert("MediaRecorder is not supported in this browser.");
    return;
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  if (audioEnabled && !audioUserMuted) {
    ensureAudioContext();
  }

  isRenderingVideo = true;
  isPlaying = false;
  playBtn.textContent = "PLAY";
  renderBtn.disabled = true;
  for (const rb of resBtns) rb.disabled = true;
  renderOverlay.hidden = false;
  renderStatus.textContent = `RENDERING ${preset.label} (${preset.w}×${preset.h})...`;
  renderBarFill.style.width = "0%";
  renderMeta.textContent = "0.00s / 10.00s";

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = preset.w;
  exportCanvas.height = preset.h;
  const ctx = exportCanvas.getContext("2d");

  const fps = 30;
  const totalFrames = Math.round(DURATION * fps);
  const stream = exportCanvas.captureStream(fps);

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

  recorder.onstop = () => {
    const ext = mimeType.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(chunks, { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `polar-bear-120bpm-${presetKey}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    activeRecorder = null;
    finishRenderUI();
    isPlaying = true;
    playBtn.textContent = "PAUSE";
  };

  lastStepIdx = -1;
  currentTime = 0;
  let frame = 0;

  const paintFrameAt = (tSec) => {
    currentTime = Math.min(DURATION - 0.001, tSec);
    updateSceneAtTime(currentTime, audioEnabled && !audioUserMuted);
    composer.render();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, preset.w, preset.h);
    ctx.drawImage(canvas, 0, 0, preset.w, preset.h);
    drawHudToExportCanvas(ctx, preset.w, preset.h, currentTime);
  };

  paintFrameAt(0);
  recorder.start(250);

  renderTimerId = setInterval(() => {
    if (!isRenderingVideo) return;
    frame += 1;
    const tSec = frame / fps;
    const pct = Math.min(100, (tSec / DURATION) * 100);
    renderBarFill.style.width = `${pct.toFixed(1)}%`;
    renderMeta.textContent = `${Math.min(DURATION, tSec).toFixed(2)}s / ${DURATION.toFixed(2)}s`;

    if (frame >= totalFrames) {
      clearInterval(renderTimerId);
      renderTimerId = null;
      if (recorder.state !== "inactive") recorder.stop();
      return;
    }
    paintFrameAt(tSec);
  }, 1000 / fps);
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
const agModeBtns = Array.from(document.querySelectorAll(".ag-mode-btn"));
const agModelSelect = document.getElementById("ag-model-select");
const agChips = Array.from(document.querySelectorAll(".ag-chip"));
const agChatLog = document.getElementById("ag-chat-log");
const agTopicInput = document.getElementById("ag-topic-input");
const agRedirectChk = document.getElementById("ag-redirect-chk");
const agAutoreloadChk = document.getElementById("ag-autoreload-chk");
const agStartBtn = document.getElementById("ag-start-btn");
const agReloadBtn = document.getElementById("ag-reload-btn");
const agCurrentModelEl = document.getElementById("ag-current-model");
const agDispatchBadgeEl = document.getElementById("ag-dispatch-badge");
const agModelListEl = document.getElementById("ag-model-list");
const agQuotaTasksEl = document.getElementById("ag-quota-tasks");
const agQuotaNoteEl = document.getElementById("ag-quota-note");

let agMode = "new_topic";
let agPollTimer = null;
let selectedCatalogId = "neon";

function syncDispatchBadge() {
  const val = agModelSelect.value;
  agDispatchBadgeEl.textContent =
    val === "flash_lite" ? "FLASH LITE" : val.toUpperCase();
}

function renderModelCatalog(models) {
  if (!Array.isArray(models) || !models.length) return;
  agModelListEl.replaceChildren();
  for (const m of models) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `ag-model-item${m.id === selectedCatalogId ? " selected" : ""}`;

    const top = document.createElement("div");
    top.className = "ag-model-top";

    const nameEl = document.createElement("span");
    nameEl.className = "ag-model-name";
    nameEl.textContent = String(m.name || "");

    const tagEl = document.createElement("span");
    tagEl.className = `ag-model-tag ${m.current ? "is-current" : ""}`;
    tagEl.textContent = m.current ? "CURRENT" : String(m.dispatch || "").toUpperCase();

    top.append(nameEl, tagEl);

    const descEl = document.createElement("div");
    descEl.className = "ag-model-desc";
    descEl.textContent = `${m.tier || ""} · ${m.role || ""}`;

    item.append(top, descEl);
    item.addEventListener("click", () => {
      selectedCatalogId = m.id;
      agModelSelect.value = m.dispatch;
      syncDispatchBadge();
      renderModelCatalog(models);
    });
    agModelListEl.appendChild(item);
  }
}

agModelSelect.addEventListener("change", () => {
  syncDispatchBadge();
});

function appendChatMessage({ kind = "agent", role = "ANTIGRAVITY", text = "", meta = "" }) {
  const card = document.createElement("div");
  card.className = `ag-msg ag-msg-${kind}`;

  const roleEl = document.createElement("div");
  roleEl.className = "ag-msg-role";
  roleEl.textContent = role;

  const textEl = document.createElement("div");
  textEl.className = "ag-msg-text";
  textEl.textContent = text;

  card.append(roleEl, textEl);
  let metaEl = null;
  if (meta) {
    metaEl = document.createElement("div");
    metaEl.className = "ag-msg-meta";
    metaEl.textContent = meta;
    card.appendChild(metaEl);
  }

  agChatLog.appendChild(card);
  agChatLog.scrollTop = agChatLog.scrollHeight;
  return { card, textEl, metaEl };
}

async function checkAntigravityHealth() {
  try {
    const resp = await fetch("/api/antigravity/health");
    const data = await resp.json();
    if (data.currentModel) {
      agCurrentModelEl.textContent = data.currentModel;
    }
    if (Array.isArray(data.models)) {
      renderModelCatalog(data.models);
    }
    if (data.quota) {
      const running = data.quota.runningTasks ?? 0;
      const total = data.quota.projectConversations ?? 0;
      agQuotaTasksEl.textContent = `${running} running · ${total} in project`;
      if (data.quota.note) {
        agQuotaNoteEl.textContent = data.quota.note;
      }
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
    agQuotaTasksEl.textContent = "Server offline";
  }
}

syncDispatchBadge();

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
        statusMsg.textEl.textContent = conv.summary
          ? `Working: ${conv.summary}`
          : "Antigravity is building your updated 120 BPM 9:16 scene...";
        if (statusMsg.metaEl) {
          statusMsg.metaEl.textContent = `ID: ${conv.id.slice(0, 8)} · RUNNING · ${elapsedSec}s`;
        }
      } else {
        stopAgPolling();
        agStatusDot.classList.remove("running");
        agStartBtn.disabled = false;
        agStartBtn.textContent = "START ▶";
        statusMsg.textEl.textContent = conv.summary
          ? `Done: ${conv.summary}`
          : "Finished! Updated files are ready.";
        if (statusMsg.metaEl) {
          statusMsg.metaEl.textContent = `ID: ${conv.id.slice(0, 8)} · ${conv.runState} · ${elapsedSec}s`;
        }
        if (agAutoreloadChk.checked && !isRenderingVideo) {
          statusMsg.textEl.textContent += " Reloading stage...";
          setTimeout(() => window.location.reload(), 1200);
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
    role: agMode === "new_topic" ? "YOU · NEW TOPIC" : "YOU · EDIT SCENE",
    text: topic,
  });

  const statusMsg = appendChatMessage({
    kind: "agent",
    role: "ANTIGRAVITY",
    text: "Starting live Antigravity conversation...",
    meta: `Model: ${agModelSelect.value.toUpperCase()}`,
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
        mode: agMode,
        model: agModelSelect.value,
        redirectApp: agRedirectChk.checked,
      }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    const conv = data.conversation || {};
    agTopicInput.value = "";
    agStartBtn.textContent = "RUNNING...";
    statusMsg.textEl.textContent = `Live agent started (${conv.title || "Pixel Reel"}). Making changes in workspace...`;
    if (statusMsg.metaEl) {
      statusMsg.metaEl.textContent = `ID: ${(conv.id || "").slice(0, 8)} · ${conv.runState || "RUNNING"}`;
    }

    if (conv.id) {
      pollConversationStatus(conv.id, statusMsg, Date.now());
    } else {
      agStartBtn.disabled = false;
      agStartBtn.textContent = "START ▶";
    }
  } catch (err) {
    agStartBtn.disabled = false;
    agStartBtn.textContent = "START ▶";
    statusMsg.card.className = "ag-msg ag-msg-err";
    statusMsg.textEl.textContent = `Could not start Antigravity task: ${err.message}`;
  }
}

for (const btn of agModeBtns) {
  btn.addEventListener("click", () => {
    agMode = btn.dataset.agMode || "new_topic";
    for (const b of agModeBtns) {
      b.classList.toggle("is-active", b === btn);
    }
    agTopicInput.placeholder =
      agMode === "new_topic"
        ? "Paste any topic (e.g. 'How lightning forms') to rebuild the 10s reel..."
        : "Describe an edit to the current scene (e.g. 'Make the blubber glow brighter')...";
  });
}

for (const chip of agChips) {
  chip.addEventListener("click", () => {
    agTopicInput.value = chip.dataset.topic || "";
    agTopicInput.focus();
  });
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

agReloadBtn.addEventListener("click", () => window.location.reload());

function setChatVisible(visible) {
  agChatPanel.hidden = !visible;
  toggleChatBtn.classList.toggle("is-active", visible);
}
toggleChatBtn.addEventListener("click", () => setChatVisible(agChatPanel.hidden));
agHideBtn.addEventListener("click", () => setChatVisible(false));

checkAntigravityHealth();

// ============================================================================
// Project Menu, Disk + Local Autosave & Code File Editor (.pixeldance.json)
// ============================================================================
const LS_PROJECTS_KEY = "pixeldance_projects_v1";
const LS_ACTIVE_ID_KEY = "pixeldance_active_project_v1";
const LS_UI_THEME_KEY = "pixeldance_ui_theme_v1";

const themeBtn = document.getElementById("theme-btn");

function setDarkUiMode(isDark) {
  document.body.classList.toggle("dark-ui", isDark);
  if (themeBtn) {
    themeBtn.textContent = isDark ? "LIGHT UI" : "DARK UI";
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
const saveProjectBtn = document.getElementById("save-project-btn");
const autosaveBtn = document.getElementById("autosave-btn");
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

let autosaveEnabled = true;
let autosaveTimerId = null;
let knownProjects = [];

function slugifyProjectName(name) {
  const cleaned = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || `reel-${Date.now().toString(36)}`;
}

function serializeActiveProject() {
  return {
    schema: "pixeldance.reel.v1",
    id: activeProjectId,
    name: activeProjectName,
    bpm: BPM,
    duration: DURATION,
    topicBanner: activeTopicBanner,
    updatedAt: new Date().toISOString(),
    settings: {
      audioEnabled,
      renderResolution: selectedRenderRes,
      safeZoneVisible: !safeZoneGuideEl.hidden,
      layerVisibility: { ...layerVisibility },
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

function applyProjectData(proj) {
  if (!proj || typeof proj !== "object") return;
  activeProjectId = slugifyProjectName(proj.id || proj.name || "polar-bear-survival");
  activeProjectName = String(proj.name || activeProjectId);
  activeTopicBanner = String(proj.topicBanner || activeProjectName.toUpperCase()).slice(0, 48);

  const st = proj.settings || {};
  if (typeof st.audioEnabled === "boolean") {
    audioEnabled = st.audioEnabled;
    audioUserMuted = !audioEnabled;
    audioBtn.querySelector("span:last-child").textContent = audioEnabled ? "SFX ON" : "SFX OFF";
    audioBtn.classList.toggle("is-active", audioEnabled);
  }
  if (st.renderResolution && RENDER_PRESETS[st.renderResolution]) {
    selectedRenderRes = st.renderResolution;
    for (const rb of resBtns) {
      rb.classList.toggle("is-active", rb.dataset.res === selectedRenderRes);
    }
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

  const sb = proj.storyboard || {};
  if (Array.isArray(sb.voiceoverCues)) VOICEOVER_CUES = structuredClone(sb.voiceoverCues);
  if (Array.isArray(sb.popCues)) POP_CUES = structuredClone(sb.popCues);
  if (Array.isArray(sb.calloutCues)) CALLOUT_CUES = structuredClone(sb.calloutCues);

  projectFilePathEl.textContent = `projects/${activeProjectId}.pixeldance.json`;
  updateSceneAtTime(currentTime, false);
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
      const hhmmss = new Date().toTimeString().slice(0, 8);
      autosaveBadgeEl.textContent = `SAVED ${hhmmss}`;
      return;
    }
  } catch {
    // Static mode fallback: localStorage saved above
  }
  autosaveBadgeEl.textContent = "LOCAL SAVED";
}

scheduleAutosave = () => {
  if (!autosaveEnabled) {
    autosaveBadgeEl.textContent = "UNSAVED";
    return;
  }
  if (autosaveTimerId !== null) clearTimeout(autosaveTimerId);
  autosaveBadgeEl.textContent = "PENDING...";
  autosaveTimerId = setTimeout(() => {
    autosaveTimerId = null;
    saveActiveProject();
  }, 450);
};

async function switchProjectById(slug) {
  if (!slug) return;
  try {
    const resp = await fetch(`/api/projects/load?id=${encodeURIComponent(slug)}`);
    if (resp.ok) {
      const data = await resp.json();
      if (data.ok && data.project) {
        applyProjectData(data.project);
        writeLocalStoreProject(data.project);
        renderProjectDropdown();
        autosaveBadgeEl.textContent = "LOADED";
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
    autosaveBadgeEl.textContent = "LOADED";
  }
}

function downloadProjectFile(ext = "json") {
  const proj = serializeActiveProject();
  let content = JSON.stringify(proj, null, 2) + "\n";
  let mime = "application/json;charset=utf-8";
  let filename = `${proj.id}.pixeldance.json`;

  if (ext === "js") {
    content =
      `// PIXELDANCE 120 BPM Reel Project File\n` +
      `export const PIXELDANCE_PROJECT = ${JSON.stringify(proj, null, 2)};\n`;
    mime = "text/javascript;charset=utf-8";
    filename = `${proj.id}.pixeldance.js`;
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

function openCodeModal() {
  const proj = serializeActiveProject();
  codeModalTitleEl.textContent = `CODE FILE · ${proj.id}.pixeldance.json`;
  codeEditorEl.value = JSON.stringify(proj, null, 2);
  codeErrorEl.hidden = true;
  codeModalEl.hidden = false;
  codeEditorEl.focus();
}

function closeCodeModal() {
  codeModalEl.hidden = true;
}

projectSelectEl.addEventListener("change", (e) => {
  switchProjectById(e.target.value);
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

saveProjectBtn.addEventListener("click", saveActiveProject);
saveFileBtn.addEventListener("click", () => downloadProjectFile("json"));
openCodeBtn.addEventListener("click", openCodeModal);

autosaveBtn.addEventListener("click", () => {
  autosaveEnabled = !autosaveEnabled;
  autosaveBtn.classList.toggle("is-active", autosaveEnabled);
  autosaveBadgeEl.textContent = autosaveEnabled ? "AUTOSAVE ON" : "AUTOSAVE OFF";
  if (autosaveEnabled) saveActiveProject();
});

codeCloseBtn.addEventListener("click", closeCodeModal);
codeCancelBtn.addEventListener("click", closeCodeModal);
codeDlJsonBtn.addEventListener("click", () => downloadProjectFile("json"));
codeDlJsBtn.addEventListener("click", () => downloadProjectFile("js"));

codeCopyBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(codeEditorEl.value);
    codeCopyBtn.textContent = "COPIED";
    setTimeout(() => {
      codeCopyBtn.textContent = "COPY";
    }, 1200);
  } catch {
    // Clipboard unavailable
  }
});

codeApplyBtn.addEventListener("click", async () => {
  try {
    const parsed = JSON.parse(codeEditorEl.value);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Root value must be a JSON object.");
    }
    codeErrorEl.hidden = true;
    applyProjectData(parsed);
    await saveActiveProject();
    closeCodeModal();
  } catch (err) {
    codeErrorEl.textContent = `JSON Error: ${err.message}`;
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

  let serverProjects = [];
  try {
    const resp = await fetch("/api/projects/list");
    const data = await resp.json();
    if (resp.ok && data.ok && Array.isArray(data.projects)) {
      serverProjects = data.projects;
      for (const p of serverProjects) {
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

  if (knownProjects.length === 0) {
    await saveActiveProject();
  } else if (savedActiveId && merged.has(savedActiveId)) {
    await switchProjectById(savedActiveId);
  } else {
    await switchProjectById(knownProjects[0].id);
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
  getState() {
    return {
      currentTime,
      isPlaying,
      cleanMode: document.body.classList.contains("clean-mode"),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      pixelSize: PIXEL_SIZE,
      drawCalls: renderer.info.render.calls,
    };
  },
};
