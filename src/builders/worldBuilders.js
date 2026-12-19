import * as THREE from "three";
import { createVariablePixelMaterial, createVolumetricPlumeMaterial } from "../shaders/studioPixelMaterials.js";

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ============================================================================
// Procedural Canvas Textures (Blended at 50% Opacity via createVariablePixelMaterial)
// ============================================================================
export function makeSkyTexture(topHex, midHex, botHex, { smokeColor = null, sun = null, seed = 101 } = {}) {
  const w = 180;
  const h = 320;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.58, midHex);
  grad.addColorStop(1.0, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const r = seededRand(seed);
  if (sun) {
    const [sx, sy, sr] = sun;
    const rg = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 2.4);
    rg.addColorStop(0.0, "rgba(255,248,210,0.95)");
    rg.addColorStop(0.35, "rgba(255,205,110,0.55)");
    rg.addColorStop(1.0, "rgba(255,140,40,0.0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (smokeColor) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = smokeColor;
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(
        Math.floor(r() * w - 20),
        Math.floor(h * (0.06 + r() * 0.68)),
        Math.floor(24 + r() * 64),
        Math.floor(4 + r() * 14),
      );
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeTowerFacadeTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7e8791";
  ctx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = "#c0c8d2";
    ctx.fillRect(x, 0, 2, 512);
    ctx.fillStyle = "#161f29";
    ctx.fillRect(x + 2, 0, 4, 512);
  }
  ctx.fillStyle = "#202730";
  ctx.fillRect(0, 168, 256, 18);
  ctx.fillRect(0, 336, 256, 18);
  const r = seededRand(808);
  for (let i = 0; i < 760; i++) {
    ctx.fillStyle = r() > 0.55 ? "#e3cf91" : "#4a5d73";
    ctx.fillRect(Math.floor(r() * 42) * 6 + 2, Math.floor(r() * 128) * 4, 3, 2);
  }
  return new THREE.CanvasTexture(c);
}

function makePentagonFacadeTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#c8c2b3";
  ctx.fillRect(0, 0, 256, 96);
  const r = seededRand(909);
  for (let y = 0; y < 96; y += 6) {
    ctx.fillStyle = r() > 0.5 ? "#d6d0c2" : "#aba391";
    ctx.fillRect(0, y, 256, 2);
  }
  for (let row = 0; row < 5; row++) {
    for (let x = 4; x < 252; x += 10) {
      ctx.fillStyle = "#25303b";
      ctx.fillRect(x, 8 + row * 17, 6, 10);
    }
  }
  return new THREE.CanvasTexture(c);
}

function makeJetTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#dce2ea";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#aeb8c4";
  for (let x = 0; x < 256; x += 16) ctx.fillRect(x, 0, 1, 128);
  ctx.fillStyle = "#c9202a";
  ctx.fillRect(0, 58, 256, 6);
  ctx.fillStyle = "#1c4a8c";
  ctx.fillRect(0, 66, 256, 8);
  for (let x = 18; x < 238; x += 10) {
    ctx.fillStyle = "#121a26";
    ctx.fillRect(x, 42, 5, 7);
  }
  return new THREE.CanvasTexture(c);
}

function makeAsphaltTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#1c222b";
  ctx.fillRect(0, 0, 128, 128);
  const r = seededRand(505);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = r() > 0.5 ? "#2f3745" : "#10141a";
    ctx.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 3, 3);
  }
  return new THREE.CanvasTexture(c);
}

function makeTaxiTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2b800";
  ctx.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? "#11161f" : "#ffffff";
    ctx.fillRect(x, 30, 8, 8);
  }
  return new THREE.CanvasTexture(c);
}

function makeChalkboardTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#16211a";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#d9cf66";
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 244);
  ctx.fillStyle = "#eef4f0";
  ctx.font = "bold 28px monospace";
  ctx.fillText("READING", 50, 68);
  ctx.fillText("MAKES", 64, 110);
  ctx.fillText("A", 112, 148);
  ctx.fillText("COUNTRY", 46, 186);
  ctx.fillText("GREAT!", 58, 224);
  return new THREE.CanvasTexture(c);
}

function makeFlashCardsTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f2f4f7";
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = "#1f4788";
  ctx.font = "bold 18px monospace";
  ctx.fillText("FLASH", 16, 28);
  ctx.fillText("CARDS", 16, 48);
  return new THREE.CanvasTexture(c);
}

function makeWallClockTexture(timeStr = "09:05") {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f4f6f8";
  ctx.beginPath();
  ctx.arc(48, 48, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1e2631";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = "#11161d";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.fillRect(46 + Math.cos(a) * 32, 46 + Math.sin(a) * 32, 4, 4);
  }
  // 9:05 hands
  ctx.strokeStyle = "#11161d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(48, 48);
  ctx.lineTo(24, 48);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(48, 48);
  ctx.lineTo(66, 20);
  ctx.stroke();
  ctx.fillStyle = "#c9202a";
  ctx.font = "bold 12px monospace";
  ctx.fillText(timeStr, 28, 72);
  return new THREE.CanvasTexture(c);
}

function makeCockpitDashTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#10161f";
  ctx.fillRect(0, 0, 256, 128);
  const colors = ["#2ce89a", "#2ce8f5", "#ffb000", "#2ce8f5", "#2ce89a"];
  colors.forEach((col, i) => {
    const gx = 10 + i * 48;
    ctx.fillStyle = "#060a10";
    ctx.fillRect(gx, 14, 40, 40);
    ctx.strokeStyle = "#51647a";
    ctx.lineWidth = 2;
    ctx.strokeRect(gx, 14, 40, 40);
    if (i === 0 || i === 4) {
      // Artificial horizon PFD
      ctx.fillStyle = "#1e75c9";
      ctx.fillRect(gx + 3, 17, 34, 17);
      ctx.fillStyle = "#7a4a21";
      ctx.fillRect(gx + 3, 34, 34, 17);
      ctx.fillStyle = "#ffd24c";
      ctx.fillRect(gx + 10, 33, 20, 2);
    } else if (i === 2) {
      // Green weather radar arc
      ctx.strokeStyle = "#2ce89a";
      ctx.beginPath();
      ctx.arc(gx + 20, 48, 16, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#ff3333";
      ctx.fillRect(gx + 18, 28, 6, 5);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(gx + 6, 30, 28, 4);
      ctx.fillRect(gx + 14, 22, 12, 3);
    }
  });
  const r = seededRand(777);
  for (let y = 70; y < 118; y += 9) {
    for (let x = 12; x < 244; x += 12) {
      const v = r();
      ctx.fillStyle = v > 0.84 ? "#ff3333" : v > 0.64 ? "#ffb000" : v > 0.36 ? "#2ce89a" : "#2f3d4f";
      ctx.fillRect(x, y, 7, 5);
    }
  }
  return new THREE.CanvasTexture(c);
}

function makeUSFlagTexture() {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 56;
  const ctx = c.getContext("2d");
  for (let s = 0; s < 13; s++) {
    ctx.fillStyle = s % 2 === 0 ? "#b8232d" : "#f4f4f4";
    ctx.fillRect(0, s * (56 / 13), 96, Math.ceil(56 / 13));
  }
  ctx.fillStyle = "#193366";
  ctx.fillRect(0, 0, 40, 30);
  ctx.fillStyle = "#ffffff";
  for (let sy = 4; sy < 28; sy += 6) {
    for (let sx = 4; sx < 36; sx += 8) ctx.fillRect(sx, sy, 2, 2);
  }
  return new THREE.CanvasTexture(c);
}

// ============================================================================
// Polygon Variety Library (Trees, Flags, Vehicles, Street Props, Birds)
// ============================================================================
export function buildDetailedTree(scale = 1.0, kind = "oak") {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.34, 2.2, 8),
    createVariablePixelMaterial({ baseColor: 0x4d3423, pixelDensity: 128.0, roughness: 0.9 }),
  );
  trunk.position.y = 1.1;
  g.add(trunk);

  if (kind === "pine") {
    const pineShades = [0x1c4a26, 0x266133, 0x327841];
    [
      [1.8, 1.85, 1.55],
      [2.85, 1.4, 1.35],
      [3.8, 0.95, 1.15],
    ].forEach(([y, r, h], i) => {
      const tier = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        createVariablePixelMaterial({ baseColor: pineShades[i], pixelDensity: 128.0, roughness: 0.85 }),
      );
      tier.position.y = y;
      g.add(tier);
    });
  } else {
    const shades = [0x2b6e35, 0x3b8c44, 0x205228, 0x4f994a];
    [
      [0, 2.6, 0, 1.15, "dodeca"],
      [-0.75, 2.1, 0.3, 0.85, "icosa"],
      [0.75, 2.2, -0.25, 0.85, "octa"],
      [0.15, 3.3, 0.2, 0.78, "dodeca"],
    ].forEach(([x, y, z, r, shape], i) => {
      const geo = shape === "octa"
        ? new THREE.OctahedronGeometry(r, 1)
        : shape === "icosa"
          ? new THREE.IcosahedronGeometry(r, 0)
          : new THREE.DodecahedronGeometry(r, 1);
      const crown = new THREE.Mesh(
        geo,
        createVariablePixelMaterial({ baseColor: shades[i], pixelDensity: 128.0, roughness: 0.85 }),
      );
      crown.position.set(x, y, z);
      g.add(crown);
    });
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildWavingUSFlag(flagTex, poleHeight = 7.5, flagW = 2.6, flagH = 1.5) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, poleHeight, 8),
    createVariablePixelMaterial({ baseColor: 0xd8e0ea, pixelDensity: 128.0, metalness: 0.75, roughness: 0.3 }),
  );
  pole.position.y = poleHeight * 0.5;
  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.19, 0),
    createVariablePixelMaterial({ baseColor: 0xffd24c, pixelDensity: 128.0, metalness: 0.8 }),
  );
  finial.position.y = poleHeight + 0.14;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(flagW, flagH, 8, 2),
    createVariablePixelMaterial({
      detailMap: flagTex,
      baseColor: 0xffffff,
      pixelDensity: 256.0,
      textureOpacity: 0.96,
      side: THREE.DoubleSide,
    }),
  );
  cloth.position.set(flagW * 0.5, poleHeight - flagH * 0.56, 0);
  cloth.userData.basePositions = new Float32Array(cloth.geometry.attributes.position.array);
  g.add(pole, finial, cloth);
  g.userData.cloth = cloth;
  return g;
}

export function buildDetailedTaxi(texTaxi, variant = "taxi") {
  const g = new THREE.Group();
  const bodyColor =
    variant === "police" ? 0xe8edf2
    : variant === "ambulance" ? 0xf2f5f8
    : variant === "bus" ? 0x1e5ca8
    : variant === "sedan" ? 0x7b2d26
    : 0xf2b800;

  const isTall = variant === "ambulance" || variant === "bus";
  const len = variant === "bus" ? 7.2 : variant === "ambulance" ? 4.8 : 4.1;
  const width = variant === "bus" ? 2.4 : 2.1;

  const bodyMat = variant === "taxi"
    ? createVariablePixelMaterial({ detailMap: texTaxi, baseColor: 0xf2b800, pixelDensity: 128.0, textureOpacity: 0.5 })
    : createVariablePixelMaterial({ baseColor: bodyColor, pixelDensity: 128.0, roughness: 0.42, metalness: 0.35 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, isTall ? 1.55 : 0.52, len), bodyMat);
  body.position.y = isTall ? 1.12 : 0.58;
  g.add(body);

  if (!isTall) {
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.52, 2.2),
      createVariablePixelMaterial({ baseColor: 0x263445, pixelDensity: 128.0, roughness: 0.35, metalness: 0.4 }),
    );
    cab.position.set(0, 1.06, -0.15);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.12, 2.24),
      createVariablePixelMaterial({ baseColor: bodyColor, pixelDensity: 128.0 }),
    );
    roof.position.set(0, 1.32, -0.15);
    g.add(cab, roof);
  } else {
    // Window strip for bus / ambulance
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.05, 0.55, len - 0.8),
      createVariablePixelMaterial({ baseColor: 0x1a2838, pixelDensity: 128.0, roughness: 0.2 }),
    );
    win.position.set(0, 1.48, 0.1);
    g.add(win);
  }

  let sirenL = null;
  let sirenR = null;
  if (variant === "police" || variant === "ambulance") {
    const sy = isTall ? 1.98 : 1.46;
    sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), new THREE.MeshBasicMaterial({ color: 0x2299ff }));
    sirenL.position.set(-0.28, sy, isTall ? -1.4 : -0.1);
    sirenR.position.set(0.28, sy, isTall ? -1.4 : -0.1);
    g.add(sirenL, sirenR);
  } else if (variant === "taxi") {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff2a6 }));
    sign.position.set(0, 1.46, -0.1);
    g.add(sign);
  }

  // Headlights
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff7c2 });
  for (const lx of [-width * 0.34, width * 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), lampMat);
    hl.position.set(lx, 0.62, len * 0.5 + 0.02);
    g.add(hl);
  }

  const wzList = variant === "bus" ? [-2.4, 2.4] : [-1.25, 1.25];
  for (const wz of wzList) {
    for (const wx of [-width * 0.49, width * 0.49]) {
      const w = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10),
        createVariablePixelMaterial({ baseColor: 0x11151d, pixelDensity: 128.0 }),
      );
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.36, wz);
      g.add(w);
    }
  }
  g.userData = { variant, sirenL, sirenR, speed: variant === "bus" ? 3.2 : variant === "ambulance" ? 7.5 : 5.2 };
  return g;
}

export function buildArticulatedCharacter({ isHijacker = false, isBush = false, isCard = false, seed = 1 } = {}) {
  const char = new THREE.Group();
  const r = seededRand(seed);
  const density = isBush || isCard || isHijacker ? 256.0 : 128.0;

  const skinMat = createVariablePixelMaterial({
    baseColor: isHijacker ? 0xc49066 : isBush ? 0xe5b08f : 0xddb094,
    pixelDensity: density,
  });
  const suitColors = [0x263242, 0x3b2832, 0x2a3b30, 0x453d34, 0x2d323b, 0x4f3b28, 0x2c4259];
  const suitColor = isBush
    ? 0x161f2e
    : isCard
      ? 0x1e2532
      : isHijacker
        ? 0x1b1c21
        : suitColors[Math.floor(r() * suitColors.length)];
  const clothMat = createVariablePixelMaterial({ baseColor: suitColor, pixelDensity: density });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.76, 0.34), clothMat);
  torso.position.y = 1.1;
  const head = new THREE.Group();
  head.position.y = 1.70;

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.42, 0.37), skinMat);
  head.add(skull);

  // Ears & sculpted 3D nose
  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.08), skinMat);
  earL.position.set(-0.21, 0.0, 0.0);
  const earR = earL.clone();
  earR.position.x = 0.21;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.10, 0.09), skinMat);
  nose.position.set(0, -0.02, 0.205);
  head.add(earL, earR, nose);

  // Hair with procedural strand texture & zero z-fighting (all layers >= 0.02 clear of skull)
  const hairBaseHex = isBush ? 0x6f6a63 : isCard ? 0x5c5852 : isHijacker ? 0x120d0a : 0x2c1d13;
  const hairHiHex = isBush ? 0xa39e96 : isCard ? 0x8f8b85 : isHijacker ? 0x261d18 : 0x4a3324;
  const hairMat = createVariablePixelMaterial({ baseColor: hairBaseHex, pixelDensity: density, roughness: 0.88 });
  const hairHiMat = createVariablePixelMaterial({ baseColor: hairHiHex, pixelDensity: density, roughness: 0.85 });

  // Skull front = +0.185, back = -0.185, sides = ±0.195, top = +0.210
  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.436, 0.12, 0.426), hairMat);
  hairCrown.position.set(0, 0.215, -0.004); // front = +0.209 (clear of +0.185!)
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.434, 0.26, 0.13), hairMat);
  hairBack.position.set(0, 0.09, -0.165); // sits behind skull neatly
  const hairPart = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.41), hairHiMat);
  hairPart.position.set(isBush ? 0.055 : -0.03, 0.285, 0.0);
  hairPart.rotation.z = isBush ? -0.09 : 0.06;
  const hairFrontLock = new THREE.Mesh(
    new THREE.BoxGeometry(isBush ? 0.24 : 0.34, 0.055, 0.055),
    isBush ? hairHiMat : hairMat,
  );
  hairFrontLock.position.set(isBush ? 0.07 : 0.0, 0.155, 0.208); // clear in front of skull (+0.185)!
  hairFrontLock.rotation.z = isBush ? -0.06 : 0.0;
  const hairTuftL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.34), hairHiMat);
  hairTuftL.position.set(-0.155, 0.275, -0.01);
  head.add(hairCrown, hairBack, hairPart, hairFrontLock, hairTuftL);

  if (!isHijacker) {
    // Tapered sideburns cleanly outside skull edges (±0.195 -> inner edge ±0.197)
    const burnGeo = new THREE.BoxGeometry(0.038, 0.16, 0.10);
    const burnL = new THREE.Mesh(burnGeo, isBush ? hairHiMat : hairMat);
    burnL.position.set(-0.214, 0.095, 0.06);
    const burnR = burnL.clone();
    burnR.position.x = 0.214;
    head.add(burnL, burnR);
  }

  // Detailed facial features: sclera, pupils/red eyes, expressive eyebrows, mouth
  const eyeMat = new THREE.MeshBasicMaterial({ color: isHijacker ? 0xff1e1e : 0x0b0e14 });
  const scleraMat = new THREE.MeshBasicMaterial({ color: isHijacker ? 0x3b0808 : 0xf4f6f8 });
  const browMat = createVariablePixelMaterial({
    baseColor: isBush ? 0x5e5850 : isCard ? 0x45413c : 0x15100c,
    pixelDensity: density,
  });

  const scleraL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.02), scleraMat);
  scleraL.position.set(-0.085, 0.04, 0.186);
  const scleraR = scleraL.clone();
  scleraR.position.x = 0.085;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(isHijacker ? 0.055 : 0.042, isHijacker ? 0.036 : 0.042, 0.025), eyeMat);
  eyeL.position.set(-0.085, 0.04, 0.194);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.085;

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.035), browMat);
  browL.position.set(-0.088, 0.095, 0.195);
  const browR = browL.clone();
  browR.position.x = 0.088;

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(isHijacker ? 0.14 : 0.12, isHijacker ? 0.055 : 0.03, 0.03),
    new THREE.MeshBasicMaterial({ color: isHijacker ? 0x360808 : 0x522823 }),
  );
  mouth.position.set(0, -0.115, 0.188);
  head.add(scleraL, scleraR, eyeL, eyeR, browL, browR, mouth);

  if (isHijacker) {
    // Angry slanted brows + long layered beard + mustache + red bandana
    browL.rotation.z = -0.38;
    browR.rotation.z = 0.38;
    const bandana = new THREE.Mesh(
      new THREE.BoxGeometry(0.43, 0.11, 0.42),
      createVariablePixelMaterial({ baseColor: 0xb81414, pixelDensity: 256.0 }),
    );
    bandana.position.set(0, 0.14, 0);
    const beardMat = createVariablePixelMaterial({ baseColor: 0x16110e, pixelDensity: 256.0, roughness: 0.92 });
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.045, 0.06), beardMat);
    mustache.position.set(0, -0.075, 0.195);
    const beardUpper = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.18, 0.15), beardMat);
    beardUpper.position.set(0, -0.17, 0.13);
    const beardLong = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.14), beardMat);
    beardLong.position.set(0, -0.32, 0.14);
    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 4), beardMat);
    beardTip.rotation.x = Math.PI;
    beardTip.rotation.y = Math.PI * 0.25;
    beardTip.position.set(0, -0.47, 0.14);
    head.add(bandana, mustache, beardUpper, beardLong, beardTip);

    // Tactical vest + weapon
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.61, 0.56, 0.37),
      createVariablePixelMaterial({ baseColor: 0x2f2f2b, pixelDensity: 256.0 }),
    );
    vest.position.set(0, 1.15, 0);
    const weapon = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.14, 0.72),
      createVariablePixelMaterial({ baseColor: 0x16191f, pixelDensity: 256.0, metalness: 0.85, roughness: 0.3 }),
    );
    weapon.position.set(0.38, 1.22, 0.36);
    char.add(vest, weapon);
  }

  if (isBush || isCard) {
    // Detailed suit lapels, shirt collar, tie, pocket square, US flag lapel pin
    const collar = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.30, 0.355),
      createVariablePixelMaterial({ baseColor: isBush ? 0xc2d4ea : 0xf0f4f8, pixelDensity: 256.0 }),
    );
    collar.position.set(0, 1.24, 0);
    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.44, 0.045),
      createVariablePixelMaterial({ baseColor: isBush ? 0x991b22 : 0x5c1a24, pixelDensity: 256.0 }),
    );
    tie.position.set(0, 1.10, 0.185);
    const lapelPin = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.032, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xffd24c }),
    );
    lapelPin.position.set(0.18, 1.28, 0.182);
    const pocketSq = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.035, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xf4f6f8 }),
    );
    pocketSq.position.set(0.17, 1.12, 0.182);
    char.add(collar, tie, lapelPin, pocketSq);

    if (isBush) {
      // Subtle sculpted grey temple wave above sideburns (zero z-fight!)
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.10, 0.22), hairHiMat);
      sideL.position.set(-0.222, 0.165, -0.04);
      const sideR = sideL.clone();
      sideR.position.x = 0.222;
      head.add(sideL, sideR);
    }
    if (isCard) {
      // Subtle gold-rimmed glasses tint (keeps dark pupils sharp!)
      const glassMat = new THREE.MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.22 });
      const gL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.012), glassMat);
      gL.position.set(-0.085, 0.04, 0.210);
      const gR = gL.clone();
      gR.position.x = 0.085;
      head.add(gL, gR);
    }
  }

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.16), clothMat);
  leftArm.position.set(-0.38, 1.15, 0);
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.16), clothMat);
  rightArm.position.set(0.38, 1.15, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.72, 0.20), clothMat);
  leftLeg.position.set(-0.15, 0.36, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.72, 0.20), clothMat);
  rightLeg.position.set(0.15, 0.36, 0);

  char.add(torso, head, leftArm, rightArm, leftLeg, rightLeg);
  char.userData = { leftArm, rightArm, leftLeg, rightLeg, head, browL, browR, mouth, eyeL, eyeR, phase: r() * Math.PI * 2 };
  return char;
}

// ============================================================================
// 1. LOWER MANHATTAN (0, 0, 0) — Spired Twin Towers + Live City Surroundings
// ============================================================================
export function buildLowerManhattan(parent) {
  const group = new THREE.Group();
  const towerTex = makeTowerFacadeTexture();
  const asphaltTex = makeAsphaltTexture();
  const taxiTex = makeTaxiTexture();
  const flagTex = makeUSFlagTexture();

  // Ground asphalt & plaza with crosswalks
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    createVariablePixelMaterial({ detailMap: asphaltTex, baseColor: 0x1b212a, pixelDensity: 64.0, textureOpacity: 0.5, roughness: 0.92 }),
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  const plaza = new THREE.Mesh(
    new THREE.BoxGeometry(58, 0.3, 46),
    createVariablePixelMaterial({ baseColor: 0x626b75, pixelDensity: 64.0, roughness: 0.85 }),
  );
  plaza.position.set(0, 0.15, 22);
  group.add(plaza);

  // White crosswalk stripes
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe6ebf0 });
  for (let i = -5; i <= 5; i++) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.2), stripeMat);
    sw.rotation.x = -Math.PI / 2;
    sw.position.set(i * 2.2, 0.08, 49);
    group.add(sw);
  }

  // Plaza circular fountain with shimmering water ring
  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(5.2, 5.6, 0.8, 12),
    createVariablePixelMaterial({ baseColor: 0x8d96a0, pixelDensity: 128.0 }),
  );
  fountainBase.position.set(0, 0.55, 22);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(4.5, 4.5, 0.2, 12),
    new THREE.MeshBasicMaterial({ color: 0x2ea8d6 }),
  );
  water.position.set(0, 0.88, 22);
  const globe = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.8, 1),
    createVariablePixelMaterial({ baseColor: 0xd4a448, pixelDensity: 128.0, metalness: 0.82, roughness: 0.28 }),
  );
  globe.position.set(0, 2.3, 22);
  group.add(fountainBase, water, globe);

  const towerMat = createVariablePixelMaterial({
    detailMap: towerTex,
    baseColor: 0x8f99a6,
    pixelDensity: 256.0,
    textureOpacity: 0.5,
    metalness: 0.55,
    roughness: 0.4,
  });

  // Multi-section tower rig for realistic progressive telescoping collapse (NO ugly squash!)
  function createTower(x, z, hasAntenna) {
    const tGroup = new THREE.Group();
    const gashY = hasAntenna ? 75 : 64;

    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(14, gashY, 14), towerMat);
    lowerBody.position.y = gashY * 0.5;
    tGroup.add(lowerBody);

    // Upper falling block (slides down inside lowerBody during collapse, keeping textures crisp!)
    const upperH = 92 - gashY;
    const upperSection = new THREE.Group();
    upperSection.position.set(0, gashY, 0);

    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(14, upperH, 14), towerMat);
    upperBody.position.y = upperH * 0.5;
    upperSection.add(upperBody);

    // Rooftop parapet rim & mechanical penthouse
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 1.3, 14.6),
      createVariablePixelMaterial({ baseColor: 0xaab4bf, pixelDensity: 256.0, metalness: 0.65 }),
    );
    parapet.position.y = upperH + 0.65;
    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 2.4, 6.2),
      createVariablePixelMaterial({ baseColor: 0x5c6672, pixelDensity: 256.0 }),
    );
    penthouse.position.set(0, upperH + 1.8, 0);
    upperSection.add(parapet, penthouse);

    // Iconic tall multi-tier lattice antenna mast on North Tower + small relay spike on South Tower
    if (hasAntenna) {
      const mastMat = createVariablePixelMaterial({ baseColor: 0xe6edf5, pixelDensity: 256.0, metalness: 0.85, roughness: 0.25 });
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.9, 5.5, 8), mastMat);
      ped.position.y = upperH + 3.8;
      const midMast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 14.5, 6), mastMat);
      midMast.position.y = upperH + 13.5;
      const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.32, 11, 6), mastMat);
      topSpike.position.y = upperH + 26.0;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      beacon.position.y = upperH + 31.6;
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.35, 0.7, 8), mastMat);
      dish.rotation.x = Math.PI * 0.35;
      dish.position.set(1.6, upperH + 9.5, 0);
      upperSection.add(ped, midMast, topSpike, beacon, dish);
    } else {
      // South Tower rooftop observation deck rails + corner spires
      const deckRail = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 0.9, 11.4),
        createVariablePixelMaterial({ baseColor: 0xd0d8e2, pixelDensity: 256.0, metalness: 0.7 }),
      );
      deckRail.position.y = upperH + 1.5;
      upperSection.add(deckRail);
      for (const [cx, cz] of [[-5.8, -5.8], [5.8, -5.8], [-5.8, 5.8], [5.8, 5.8]]) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 3.6, 5), createVariablePixelMaterial({ baseColor: 0xcbd3dc, pixelDensity: 256.0 }));
        sp.position.set(cx, upperH + 2.8, cz);
        upperSection.add(sp);
      }
    }

    // Recessed charred burning impact gash
    const gashMat = createVariablePixelMaterial({
      baseColor: 0x0c0806,
      emissive: 0xff3b00,
      emissiveIntensity: 2.0,
      pixelDensity: 256.0,
    });
    const gash = new THREE.Mesh(new THREE.BoxGeometry(14.3, 7.2, 6.5), gashMat);
    gash.position.set(0, gashY, 4.1);
    tGroup.add(upperSection, gash);

    // Expanding ground-level pyroclastic collapse dust ring
    const dustMat = createVolumetricPlumeMaterial({ isFire: false, pixelDensity: 96.0, intensity: 0.9 });
    const collapseDust = new THREE.Group();
    collapseDust.visible = false;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(7.2, 2), dustMat);
      puff.position.set(Math.cos(a) * 8, 5 + (i % 3) * 6, Math.sin(a) * 8);
      collapseDust.add(puff);
    }
    tGroup.add(collapseDust);

    tGroup.position.set(x, 0, z);
    tGroup.userData = { upperSection, lowerBody, gash, gashY, collapseDust, dustMat };
    return tGroup;
  }

  const northTower = createTower(-11, -10, true);
  const southTower = createTower(11, 2, false);
  group.add(northTower, southTower);

  // Foreground World Financial Center with copper-green dome
  const wfcMat = createVariablePixelMaterial({
    detailMap: towerTex,
    baseColor: 0x9fa6ab,
    pixelDensity: 128.0,
    textureOpacity: 0.5,
  });
  const wfcBase = new THREE.Mesh(new THREE.BoxGeometry(16, 30, 16), wfcMat);
  wfcBase.position.set(-28, 15, 22);
  const wfcDome = new THREE.Mesh(
    new THREE.SphereGeometry(6.8, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.5),
    createVariablePixelMaterial({ baseColor: 0x45695b, pixelDensity: 128.0, roughness: 0.48 }),
  );
  wfcDome.position.set(-28, 30, 22);
  group.add(wfcBase, wfcDome);

  // Empire State Building stepped foreground silhouette
  const esbMat = createVariablePixelMaterial({
    detailMap: towerTex,
    baseColor: 0x8e8c84,
    pixelDensity: 128.0,
    textureOpacity: 0.5,
  });
  const esb = new THREE.Group();
  const esbBase = new THREE.Mesh(new THREE.BoxGeometry(12, 34, 12), esbMat); esbBase.position.y = 17;
  const esbMid = new THREE.Mesh(new THREE.BoxGeometry(8, 22, 8), esbMat); esbMid.position.y = 45;
  const esbTop = new THREE.Mesh(new THREE.BoxGeometry(4.5, 10, 4.5), esbMat); esbTop.position.y = 61;
  const esbSpire = new THREE.Mesh(new THREE.ConeGeometry(0.85, 18, 6), createVariablePixelMaterial({ baseColor: 0xcbd3dc, pixelDensity: 128.0 }));
  esbSpire.position.y = 75;
  esb.add(esbBase, esbMid, esbTop, esbSpire);
  esb.position.set(24, 0, 58);
  group.add(esb);

  // Background skyline
  const bgMat = createVariablePixelMaterial({
    detailMap: towerTex,
    baseColor: 0x464e59,
    pixelDensity: 64.0,
    textureOpacity: 0.5,
  });
  const r = seededRand(4242);
  for (let i = 0; i < 48; i++) {
    const h = 14 + r() * 38;
    const w = 6 + r() * 9;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bgMat);
    const angle = (i / 48) * Math.PI * 2;
    const radius = 40 + r() * 52;
    b.position.set(Math.cos(angle) * radius, h / 2, Math.sin(angle) * radius);
    group.add(b);
  }

  // Waving American flags along plaza!
  const flags = [];
  for (const [fx, fz] of [[-18, 28], [18, 28], [-9, 44], [9, 44]]) {
    const fl = buildWavingUSFlag(flagTex, 8.2, 2.8, 1.6);
    fl.position.set(fx, 0, fz);
    group.add(fl);
    flags.push(fl);
  }

  // Animated street vehicles (taxis, police, ambulance, bus, sedan)
  const vehicles = [];
  const vehicleSpecs = [
    ["taxi", -36, 48.5, Math.PI * 0.5],
    ["taxi", 6, 48.5, Math.PI * 0.5],
    ["police", -18, 53.5, -Math.PI * 0.5],
    ["ambulance", 26, 53.5, -Math.PI * 0.5],
    ["bus", -24, 48.5, Math.PI * 0.5],
    ["sedan", 18, 53.5, -Math.PI * 0.5],
    ["taxi", -4, 58.2, Math.PI * 0.5],
  ];
  for (const [type, vx, vz, ry] of vehicleSpecs) {
    const v = buildDetailedTaxi(taxiTex, type);
    v.position.set(vx, 0, vz);
    v.rotation.y = ry;
    v.userData.baseX = vx;
    v.userData.dir = Math.sin(ry) >= 0 ? 1 : -1;
    group.add(v);
    vehicles.push(v);
  }

  // Mixed polygon trees (oak + pine) & streetlamps
  for (const [tx, tz, kind] of [
    [-20, 32, "oak"], [20, 32, "pine"], [-14, 42, "pine"], [14, 42, "oak"],
    [-24, 39, "oak"], [24, 39, "oak"], [-8, 34, "pine"], [8, 34, "pine"],
  ]) {
    const tr = buildDetailedTree(1.3, kind);
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // Streetlamps lining avenue
  const lampPoleMat = createVariablePixelMaterial({ baseColor: 0x2c3642, pixelDensity: 128.0 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  for (const lx of [-24, -12, 12, 24]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6), lampPoleMat);
    pole.position.set(lx, 3.1, 45.2);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), lampBulbMat);
    bulb.position.set(lx, 6.3, 45.2);
    group.add(pole, bulb);
  }

  // Larger, livelier crowd of 28 pedestrians with expressive faces
  const crowd = [];
  for (let i = 0; i < 28; i++) {
    const ped = buildArticulatedCharacter({ seed: 300 + i });
    const row = Math.floor(i / 14);
    const col = i % 14;
    ped.position.set(-22 + col * 3.4, 0, 31 + row * 8.5 + (i % 3) * 1.4);
    ped.scale.setScalar(1.25);
    group.add(ped);
    crowd.push(ped);
  }

  // Distant circling skybirds / news chopper silhouettes for life
  const flyers = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 1.4, 4),
      new THREE.MeshBasicMaterial({ color: 0x161b24 }),
    );
    b.rotation.z = Math.PI * 0.5;
    b.userData = { radius: 34 + i * 9, height: 68 + i * 7, speed: 0.45 + i * 0.12, phase: i * 1.3 };
    group.add(b);
    flyers.push(b);
  }

  parent.add(group);
  return { group, northTower, southTower, crowd, vehicles, flags, flyers, globe };
}

// ============================================================================
// 2. DETAILED BOEING 767 (Hero Density = 256)
// ============================================================================
export function buildBoeing767() {
  const plane = new THREE.Group();
  const metalMat = createVariablePixelMaterial({
    detailMap: makeJetTexture(),
    baseColor: 0xd8dee6,
    pixelDensity: 256.0,
    textureOpacity: 0.5,
    metalness: 0.78,
    roughness: 0.25,
  });
  const darkMat = createVariablePixelMaterial({ baseColor: 0x1a2028, pixelDensity: 256.0 });
  const stripeMat = createVariablePixelMaterial({ baseColor: 0x1b468c, pixelDensity: 256.0 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 13.5, 14), metalMat);
  fuselage.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.9, 14), metalMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 8.2;
  const cockpitGlass = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.36, 0.95), darkMat);
  cockpitGlass.position.set(0, 0.45, 7.25);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.18, 2.7), metalMat);
  wings.position.set(0, -0.2, 0.8);
  [-3.5, 3.5].forEach((x) => {
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 2.3, 12), darkMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(x, -0.78, 1.85);
    plane.add(eng);
  });

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 2.6), stripeMat);
  tailFin.position.set(0, 1.95, -5.8);
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 1.4), metalMat);
  hStab.position.set(0, 0.3, -6.0);

  plane.add(fuselage, nose, cockpitGlass, wings, tailFin, hStab);
  return plane;
}

// ============================================================================
// 3. HIJACK CABIN & FULL AVIONICS COCKPIT AT (0, 0, 200)
// ============================================================================
export function buildHijackCabin() {
  const cabin = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 18, 16, 1, true),
    createVariablePixelMaterial({ baseColor: 0xcbd5e1, pixelDensity: 128.0, side: THREE.BackSide }),
  );
  shell.rotation.x = Math.PI / 2;
  shell.position.y = 1.6;
  cabin.add(shell);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.2, 18),
    createVariablePixelMaterial({ baseColor: 0x1b3358, pixelDensity: 128.0 }),
  );
  floor.position.y = -0.1;
  cabin.add(floor);

  // Red emergency aisle floor strips
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  for (const sx of [-0.62, 0.62]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 16), stripMat);
    strip.position.set(sx, 0.03, 0);
    cabin.add(strip);
  }

  for (let r = 0; r < 5; r++) {
    const rz = 6 - r * 2.8;
    for (const sx of [-1.75, 1.75]) {
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.3, 0.7),
        createVariablePixelMaterial({ baseColor: 0x224375, pixelDensity: 128.0 }),
      );
      seat.position.set(sx, 0.65, rz);
      cabin.add(seat);
    }
  }

  // Oval glowing cabin windows + overhead luggage bins
  const winMat = new THREE.MeshBasicMaterial({ color: 0x9bd2ff });
  for (let w = 0; w < 5; w++) {
    const wz = 6 - w * 2.8;
    for (const sx of [-3.65, 3.65]) {
      const win = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 8), winMat);
      win.rotation.z = Math.PI / 2;
      win.position.set(sx, 1.85, wz);
      cabin.add(win);
    }
  }

  // Full Avionics Cockpit Panel (256px) + Dual Yokes + Throttle Quadrant + Overhead Panel
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 1.85, 0.8),
    createVariablePixelMaterial({ detailMap: makeCockpitDashTexture(), baseColor: 0x1e2836, pixelDensity: 256.0, textureOpacity: 0.92 }),
  );
  dash.position.set(0, 1.32, -7.2);

  const overhead = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.38, 1.6),
    createVariablePixelMaterial({ detailMap: makeCockpitDashTexture(), baseColor: 0x18202c, pixelDensity: 256.0, textureOpacity: 0.65 }),
  );
  overhead.position.set(0, 3.45, -6.4);

  const yokeL = new THREE.Group();
  yokeL.position.set(-1.15, 1.05, -6.25);
  const barL = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 6, 12, Math.PI), createVariablePixelMaterial({ baseColor: 0x181c22, pixelDensity: 256.0 }));
  const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 6), createVariablePixelMaterial({ baseColor: 0x2c3440, pixelDensity: 256.0 }));
  colL.position.y = -0.35;
  yokeL.add(barL, colL);
  const yokeR = yokeL.clone();
  yokeR.position.x = 1.15;

  const throttleBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.65, 1.0),
    createVariablePixelMaterial({ baseColor: 0x191f28, pixelDensity: 256.0 }),
  );
  throttleBase.position.set(0, 0.55, -6.15);
  const throttleLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.14),
    createVariablePixelMaterial({ baseColor: 0x111418, pixelDensity: 256.0 }),
  );
  throttleLever.position.set(0, 0.96, -6.1);

  const transponderWarn = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.32, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xff2222 }),
  );
  transponderWarn.position.set(0.95, 1.92, -6.7);

  cabin.add(dash, overhead, yokeL, yokeR, throttleBase, throttleLever, transponderWarn);

  const hj1 = buildArticulatedCharacter({ isHijacker: true, seed: 81 });
  hj1.position.set(-0.38, 0, -1.2);
  hj1.scale.setScalar(1.38);
  const hj2 = buildArticulatedCharacter({ isHijacker: true, seed: 82 });
  hj2.position.set(0.48, 0, 1.2);
  hj2.scale.setScalar(1.38);
  cabin.add(hj1, hj2);

  cabin.position.set(0, 0, 200);
  return { cabin, hj1, hj2, transponderWarn, yokeL, yokeR, throttleLever };
}

// ============================================================================
// 4. BUSH & ANDY CARD FLORIDA CLASSROOM AT (0, 0, 300)
// ============================================================================
export function buildBushClassroom() {
  const room = new THREE.Group();
  const wallMat = createVariablePixelMaterial({ baseColor: 0xc9cdd1, pixelDensity: 128.0, roughness: 0.88 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 6.4, 0.3), wallMat);
  backWall.position.set(0, 2.7, -1.8);

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.6),
    createVariablePixelMaterial({ detailMap: makeChalkboardTexture(), baseColor: 0xffffff, pixelDensity: 256.0, textureOpacity: 0.92 }),
  );
  board.position.set(1.9, 2.15, -1.62);

  const clock = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 16),
    new THREE.MeshBasicMaterial({ map: makeWallClockTexture("09:05") }),
  );
  clock.position.set(0.0, 3.65, -1.61);

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.65), wallMat);
  shelf.position.set(-2.2, 2.15, -1.4);
  const flashCards = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.44, 0.4),
    createVariablePixelMaterial({ detailMap: makeFlashCardsTexture(), baseColor: 0xffffff, pixelDensity: 256.0, textureOpacity: 0.92 }),
  );
  flashCards.position.set(-1.55, 2.45, -1.35);

  const flagTex = makeUSFlagTexture();
  const wallFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.88),
    createVariablePixelMaterial({ detailMap: flagTex, baseColor: 0xffffff, pixelDensity: 256.0, textureOpacity: 0.95 }),
  );
  wallFlag.position.set(-3.1, 3.6, -1.6);

  const standFlag = buildWavingUSFlag(flagTex, 4.4, 1.35, 0.8);
  standFlag.position.set(3.2, 0, -1.1);

  // Classroom chair + colorful books on shelf
  const bookColors = [0xc9202a, 0x2068c9, 0x289948, 0xe8b220, 0x7b3bc9];
  for (let i = 0; i < 5; i++) {
    const bk = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.45 + (i % 2) * 0.1, 0.34),
      createVariablePixelMaterial({ baseColor: bookColors[i], pixelDensity: 128.0 }),
    );
    bk.position.set(-3.4 + i * 0.28, 2.46, -1.38);
    room.add(bk);
  }

  const bush = buildArticulatedCharacter({ isBush: true, seed: 91 });
  bush.position.set(0.65, 0, 0.20);
  bush.scale.setScalar(1.30);
  const card = buildArticulatedCharacter({ isCard: true, seed: 92 });
  card.position.set(-1.25, 0.14, -0.08);
  card.scale.setScalar(1.30);
  card.rotation.z = -0.26;
  card.rotation.y = 0.22; // Slight turn toward Bush's right ear (zero mesh merge!)

  room.add(backWall, board, clock, shelf, flashCards, wallFlag, standFlag, bush, card);
  room.position.set(0, 0, 300);
  return { room, bush, card, standFlag };
}

// ============================================================================
// 5. DETAILED SOLID PENTAGON + ARLINGTON / D.C. SURROUNDINGS AT (400, 0, 400)
// ============================================================================
function makeHelipadTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#b0aca0";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#f2c12e";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(42, 34, 12, 60);
  ctx.fillRect(74, 34, 12, 60);
  ctx.fillRect(42, 58, 44, 12);
  return new THREE.CanvasTexture(c);
}

function makePentagonRoofTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#6c6f75";
  ctx.fillRect(0, 0, 128, 128);
  const r = seededRand(616);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = r() > 0.5 ? "#7b7f86" : "#595c61";
    ctx.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 4, 4);
  }
  return new THREE.CanvasTexture(c);
}

export function buildPentagonDiorama() {
  const group = new THREE.Group();
  const pentTex = makePentagonFacadeTexture();
  const roofTex = makePentagonRoofTexture();
  const asphaltTex = makeAsphaltTexture();
  const taxiTex = makeTaxiTexture();

  const limestoneMat = createVariablePixelMaterial({
    detailMap: pentTex,
    baseColor: 0xd0cbbd,
    pixelDensity: 128.0,
    textureOpacity: 0.5,
    roughness: 0.85,
  });
  const roofMat = createVariablePixelMaterial({
    detailMap: roofTex,
    baseColor: 0x73767d,
    pixelDensity: 128.0,
    textureOpacity: 0.5,
    roughness: 0.9,
  });
  const lawnMat = createVariablePixelMaterial({ baseColor: 0x3b6130, pixelDensity: 64.0, roughness: 0.95 });
  const concreteMat = createVariablePixelMaterial({ baseColor: 0xbcb7aa, pixelDensity: 128.0, roughness: 0.85 });

  // Ground lawn
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), lawnMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Distant Potomac River strip in background
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 44),
    createVariablePixelMaterial({ baseColor: 0x26547c, pixelDensity: 64.0, roughness: 0.25, metalness: 0.2 }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0.04, -82);
  group.add(river);

  // Distant D.C. skyline blocks on far bank
  const dcMat = createVariablePixelMaterial({ baseColor: 0x5c6673, pixelDensity: 64.0 });
  const r = seededRand(9011);
  for (let i = 0; i < 18; i++) {
    const bw = 6 + r() * 8;
    const bh = 8 + r() * 18;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), dcMat);
    b.position.set(-78 + i * 9.5, bh * 0.5, -110 - r() * 10);
    group.add(b);
  }

  // Helper to create exact watertight extruded pentagonal rings (NO misalignment!)
  const makePentagonRing = (outerR, innerR, height) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const hole = new THREE.Path();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      if (i === 0) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    hole.closePath();
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2); // Maps shape (x, y) -> world (x, -y), depth -> +Y cleanly!
    return geo;
  };

  // 5 Authentic Concentric Solid Pentagon Rings (E, D, C, B, A rings)
  const rings = [
    [29.0, 26.2, 5.2],
    [24.4, 21.8, 5.0],
    [20.0, 17.5, 4.9],
    [15.7, 13.4, 4.8],
    [11.6, 9.4, 4.8],
  ];
  rings.forEach(([outerR, innerR, h]) => {
    const mesh = new THREE.Mesh(makePentagonRing(outerR, innerR, h), [roofMat, limestoneMat]);
    group.add(mesh);
  });

  // 10 Radial Connecting Corridors + Center Courtyard Walkways & Cafe Pavilion
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.8, 17.5), [limestoneMat, limestoneMat, roofMat, roofMat, limestoneMat, limestoneMat]);
    bridge.position.set(Math.cos(a) * 19.0, 1.9, Math.sin(a) * 19.0);
    bridge.rotation.y = -a + Math.PI / 2;
    group.add(bridge);

    if (i % 2 === 0) {
      const path = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 8.8), concreteMat);
      path.rotation.x = -Math.PI / 2;
      path.rotation.z = -a;
      path.position.set(Math.cos(a) * 4.4, 0.08, Math.sin(a) * 4.4);
      group.add(path);
    }
  }

  // Center Courtyard Pentagonal Pavilion (Ground Zero Cafe)
  const cafe = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 1.8, 5),
    limestoneMat,
  );
  cafe.position.y = 0.9;
  const cafeRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.5, 1.0, 5),
    roofMat,
  );
  cafeRoof.position.y = 2.3;
  group.add(cafe, cafeRoof);

  // West-side charred impact breach pocket (matches Flight 77 impact at (382, 4, 412))
  const breach = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 4.6, 5.2),
    createVariablePixelMaterial({ baseColor: 0x0d0907, emissive: 0xff3b00, emissiveIntensity: 1.8, pixelDensity: 128.0 }),
  );
  breach.position.set(-18.5, 2.3, 12.0);
  breach.rotation.y = 0.55;
  group.add(breach);

  // Rooftop HVAC units scattered neatly on outer E-ring
  const hvacMat = createVariablePixelMaterial({ baseColor: 0x9aa3ad, pixelDensity: 128.0 });
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2;
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 1.2), hvacMat);
    hvac.position.set(Math.cos(a) * 26.8, 5.55, Math.sin(a) * 26.8);
    group.add(hvac);
  }

  // Authentic Painted Helipad ("H")
  const helipad = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 9.5),
    new THREE.MeshBasicMaterial({ map: makeHelipadTexture() }),
  );
  helipad.rotation.x = -Math.PI / 2;
  helipad.position.set(-34, 0.1, 22);
  group.add(helipad);

  // Surrounding Parking Lots + Parked Pixel Cars
  const lotMat = createVariablePixelMaterial({ detailMap: asphaltTex, baseColor: 0x2a303a, pixelDensity: 64.0, textureOpacity: 0.5 });
  const northLot = new THREE.Mesh(new THREE.PlaneGeometry(46, 22), lotMat);
  northLot.rotation.x = -Math.PI / 2;
  northLot.position.set(22, 0.06, -42);
  const southLot = new THREE.Mesh(new THREE.PlaneGeometry(48, 22), lotMat);
  southLot.rotation.x = -Math.PI / 2;
  southLot.position.set(18, 0.06, 44);
  group.add(northLot, southLot);

  const carColors = [0xd9e0e8, 0x2b3e59, 0x8f2424, 0x3b4d3f, 0x1b1e24, 0xc9b468];
  for (let i = 0; i < 24; i++) {
    const lotZ = i < 12 ? -42 + ((i % 2) * 8 - 4) : 44 + ((i % 2) * 8 - 4);
    const col = carColors[i % carColors.length];
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.0, 3.6),
      createVariablePixelMaterial({ baseColor: col, pixelDensity: 128.0 }),
    );
    car.position.set(2 + (i % 6) * 5.8 + (i >= 12 ? -2 : 0), 0.5, lotZ);
    group.add(car);
  }

  // Multi-lane Highway (Route 27 / Washington Blvd) + Moving Traffic Vehicles
  const hwy = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 220),
    createVariablePixelMaterial({ detailMap: asphaltTex, baseColor: 0x1c222b, pixelDensity: 64.0, textureOpacity: 0.5 }),
  );
  hwy.rotation.x = -Math.PI / 2;
  hwy.position.set(-48, 0.06, 0);
  group.add(hwy);

  // Yellow highway center dashes
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf2c12e });
  for (let z = -90; z <= 90; z += 12) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 5.2), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-48, 0.09, z);
    group.add(dash);
  }

  // Highway light poles (iconic Flight 77 approach!)
  const poleMat = createVariablePixelMaterial({ baseColor: 0x8f99a6, pixelDensity: 128.0 });
  for (let z = -70; z <= 70; z += 22) {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 8.5, 6), poleMat);
    lp.position.set(-40.5, 4.25, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.18), poleMat);
    arm.position.set(-41.5, 8.4, z);
    group.add(lp, arm);
  }

  // Green highway exit sign gantry
  const gantry = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 2.2, 0.4),
    createVariablePixelMaterial({ baseColor: 0x1c6b3b, pixelDensity: 128.0 }),
  );
  gantry.position.set(-48, 9.2, 26);
  group.add(gantry);

  const pentVehicles = [];
  const pSpecs = [
    ["taxi", -45, -35, 0],
    ["sedan", -45, 10, 0],
    ["police", -51, 35, Math.PI],
    ["ambulance", -51, -15, Math.PI],
  ];
  for (const [type, vx, vz, ry] of pSpecs) {
    const v = buildDetailedTaxi(taxiTex, type);
    v.position.set(vx, 0, vz);
    v.rotation.y = ry;
    v.userData.baseZ = vz;
    v.userData.dir = Math.cos(ry) >= 0 ? 1 : -1;
    group.add(v);
    pentVehicles.push(v);
  }

  // Waving U.S. Flags
  const flagTex = makeUSFlagTexture();
  const flag1 = buildWavingUSFlag(flagTex, 12.5, 4.2, 2.4);
  flag1.position.set(22, 0, -24);
  const flag2 = buildWavingUSFlag(flagTex, 10.5, 3.6, 2.1);
  flag2.position.set(-28, 0, -26);
  group.add(flag1, flag2);

  // Rich ring of 24 mixed oak & pine trees encircling the Pentagon
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rad = 35 + (i % 3) * 6;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    if (tx < -37 && Math.abs(tz) < 95) continue; // Keep highway clear
    const tr = buildDetailedTree(1.35 + (i % 3) * 0.3, i % 2 === 0 ? "oak" : "pine");
    tr.position.set(tx, 0, tz);
    group.add(tr);
  }

  // Courtyard inner trees
  for (const [cx, cz] of [[-4.8, -3.5], [4.8, -3.2], [-3.8, 4.5], [4.2, 4.2]]) {
    const tr = buildDetailedTree(0.9, "oak");
    tr.position.set(cx, 0, cz);
    group.add(tr);
  }

  group.userData = { flags: [flag1, flag2], vehicles: pentVehicles };
  group.position.set(400, 0, 400);
  return group;
}

// ============================================================================
// 6. VOLUMETRIC MULTI-LAYER BLAST + 1,200 DETERMINISTIC BALLISTIC SHARDS
// ============================================================================
export function buildRealisticBlastSystem(origin, impactStartTime = 0) {
  const system = new THREE.Group();
  system.position.copy(origin);

  const fireMat = createVolumetricPlumeMaterial({ isFire: true, pixelDensity: 128.0 });
  const smokeMat = createVolumetricPlumeMaterial({ isFire: false, pixelDensity: 96.0 });

  const r = seededRand(Math.round(Math.abs(origin.x * 17 + origin.y * 31 + origin.z * 13)) + 5);
  const plumes = [];
  for (let i = 0; i < 14; i++) {
    const isFire = i < 5;
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(isFire ? 3.2 : 5.6, 3),
      isFire ? fireMat : smokeMat,
    );
    mesh.position.set(
      (r() - 0.5) * 6.5,
      i * (isFire ? 0.9 : 2.8),
      (r() - 0.5) * 6.0 + i * 1.45,
    );
    mesh.scale.setScalar(0.75 + i * 0.16);
    system.add(mesh);
    plumes.push(mesh);
  }

  const count = 1200;
  const shardGeo = new THREE.BoxGeometry(0.20, 0.44, 0.05);
  const shardMat = createVariablePixelMaterial({ baseColor: 0xc8d2dc, pixelDensity: 128.0, metalness: 0.72, roughness: 0.3 });
  const instanced = new THREE.InstancedMesh(shardGeo, shardMat, count);
  const seeds = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    seeds.push({
      p0: new THREE.Vector3((r() - 0.5) * 4, (r() - 0.5) * 4, (r() - 0.5) * 4),
      v0: new THREE.Vector3((r() - 0.5) * 20, r() * 15, (r() - 0.2) * 24),
      rot: new THREE.Vector3(r() * 6, r() * 6, r() * 6),
      spin: new THREE.Vector3(r() * 5 + 1.5, r() * 4 + 1.0, r() * 3),
    });
  }
  system.add(instanced);

  const fireLight = new THREE.PointLight(0xff5a14, 140, 88, 1.6);
  system.add(fireLight);

  return {
    system,
    update(t) {
      const localT = t - impactStartTime;
      const active = localT >= 0;
      system.visible = active;
      if (!active) return;

      fireMat.uniforms.uTime.value = localT;
      smokeMat.uniforms.uTime.value = localT * 0.72;
      fireLight.intensity = 115 + Math.sin(localT * 28.0) * 32 + Math.cos(localT * 43.0) * 18;

      const grow = THREE.MathUtils.smoothstep(localT, 0, 1.4);
      plumes.forEach((p, idx) => {
        p.scale.setScalar((0.35 + grow * 0.85) * (0.8 + idx * 0.14));
      });

      const dtSim = Math.min(localT, 6.0);
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        dummy.position.set(
          s.p0.x + s.v0.x * dtSim,
          Math.max(-65, s.p0.y + s.v0.y * dtSim - 4.9 * dtSim * dtSim),
          s.p0.z + s.v0.z * dtSim,
        );
        dummy.rotation.set(
          s.rot.x + s.spin.x * dtSim,
          s.rot.y + s.spin.y * dtSim,
          s.rot.z + s.spin.z * dtSim,
        );
        dummy.updateMatrix();
        instanced.setMatrixAt(i, dummy.matrix);
      }
      instanced.instanceMatrix.needsUpdate = true;
    },
  };
}
