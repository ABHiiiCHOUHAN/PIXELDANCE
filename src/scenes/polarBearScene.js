import * as THREE from "three";

export function createPolarBearScene({
  toonGradientMap,
  textures,
  audio,
}) {
  const { texDitherMetal: texDitherFur, texHalftoneFuel: texHalftoneBlubber, texStippleAsphalt: texStippleIce } = textures;
  const { playTone, playNoise, STEP_SEC } = audio;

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

  const root = new THREE.Group();
  root.visible = false;

  function makeToonMat(colorHex, extra = {}) {
    return new THREE.MeshToonMaterial({
      color: colorHex,
      gradientMap: toonGradientMap,
      map: texDitherFur,
      ...extra,
    });
  }

  const actionPointLight = new THREE.PointLight(PALETTE.amber, 0, 5.5, 1.4);
  root.add(actionPointLight);

  // Use a local scene proxy so extracted rig code adds to `root` instead of global `scene`
  const scene = root;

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

const ANCHOR_MAP = {
  walkBear: anchorWalkBear,
  denMoms: anchorDenMoms,
  furLayer: anchorFurLayer,
  blubberLayer: anchorBlubberLayer,
  pawPads: anchorPawPads,
  claws: anchorClaws,
};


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


  // Audio buffers/helpers are provided via ctx.audio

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
  // Audio gate is already checked by main.js before calling triggerStepAudio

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


  function updateAtTime(clampedT, beatPulse, qT) {
    const showDen = clampedT >= 2.0 && clampedT < 3.25;
    const showTorso = clampedT >= 4.5 && clampedT < 7.5;
    const showPaw = clampedT >= 7.5 && clampedT < 9.5;
    const showIce = !showDen && !showTorso && !showPaw;

    rigIce.visible = showIce;
    rigDen.visible = showDen;
    rigTorso.visible = showTorso;
    rigPaw.visible = showPaw;
    arcticEnv.visible = !showTorso;

    if (arcticEnv.visible) {
      for (let i = 0; i < cloudClusters.length; i++) {
        const c = cloudClusters[i];
        c.mesh.position.x = c.baseX + Math.sin(clampedT * Math.PI * 0.2 + i) * 0.25;
      }
    }

    if (showIce) {
      const stridePhase = qT * Math.PI * 2;
      const swing = Math.sin(stridePhase) * 0.40;
      walkBear.legs[0].rotation.z = swing;
      walkBear.legs[3].rotation.z = swing;
      walkBear.legs[1].rotation.z = -swing;
      walkBear.legs[2].rotation.z = -swing;
      walkBear.group.position.y = 0.02 + Math.abs(Math.cos(stridePhase)) * 0.035;
      walkBear.group.position.x = 0.10 + Math.sin(qT * Math.PI * 0.5) * 0.14;
      walkBear.headGroup.rotation.z = Math.sin(stridePhase * 0.5) * 0.06;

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

    if (showDen) {
      const glow = 0.35 + beatPulse * 0.45;
      momBear.mainMat.emissiveIntensity = glow;
      cub1.mainMat.emissiveIntensity = glow + 0.1;
      cub2.mainMat.emissiveIntensity = glow + 0.1;
      denWarmMat.opacity = 0.22 + beatPulse * 0.20;
      actionPointLight.position.set(0.0, -0.5, -0.1);
      actionPointLight.color.setHex(PALETTE.coral);
      actionPointLight.intensity = 2.6 + beatPulse * 1.0;
    } else {
      actionPointLight.intensity = 0;
    }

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
        dummyObj.scale.setScalar(0.85);
        tmpColor.copy(i % 4 === 0 ? colAmber : colCoral);
      } else {
        const x = THREE.MathUtils.lerp(2.5, -2.5, p);
        const y = s.yOff - p * 0.55;
        dummyObj.position.set(x, y, s.zOff);
        dummyObj.scale.setScalar(0.85);
        tmpColor.copy(colSnow);
      }
      dummyObj.rotation.set(0, 0, 0);
      dummyObj.updateMatrix();
      particleMesh.setMatrixAt(i, dummyObj.matrix);
      particleMesh.setColorAt(i, tmpColor);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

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
      modeClass = "is-real";
      activeStage = 3;
    }

    return {
      modeText,
      modeClass,
      activeStage,
      reStars: 0,
      cbStars: 0,
      showBadge: clampedT < 2.0,
      badgeIcon: "☾",
      badgeWord: "SLEEP",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: clampedT < 1.0,
      badgeXText: "✕",
      starEarned: false,
    };
  }

  return {
    id: "polar-bear-survival",
    root,
    bayerBgColor: new THREE.Color(PALETTE.bgDark),
    anchorMap: ANCHOR_MAP,
    getCameraPose,
    updateAtTime,
    triggerStepAudio,
  };
}
