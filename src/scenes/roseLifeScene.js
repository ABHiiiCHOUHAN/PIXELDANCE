import * as THREE from "three";

export function createRoseLifeScene({
  toonGradientMap,
  textures,
  audio,
}) {
  const { texDitherMetal, texHalftoneFuel, texStippleAsphalt } = textures;
  const { playTone, playNoise, STEP_SEC } = audio;

  const PALETTE = {
    bgSky: 0x5da9e9,
    soilDark: 0x3b2416,
    soilMid: 0x5c3b26,
    gravelGrey: 0x7e8fa3,
    terracotta: 0xc25934,
    fenceWood: 0xdeb887,
    grassGreen: 0x2c7846,
    grassLight: 0x3c9458,
    stemGreen: 0x2d8a4e,
    leafBright: 0x45bd66,
    roseCrimson: 0xd92638,
    roseHighlight: 0xff5e6e,
    roseDeep: 0x991727,
    roseWilted: 0x7d323e,
    sunGold: 0xffd24c,
    waterCyan: 0x2ce8f5,
    steel: 0xb8cce0,
    handleAmber: 0xffb000,
    cloudWhite: 0xf4faff,
    white: 0xffffff,
  };

  const root = new THREE.Group();
  root.visible = false;

  function makeToonMat(colorHex, extra = {}) {
    return new THREE.MeshToonMaterial({
      color: colorHex,
      gradientMap: toonGradientMap,
      map: texDitherMetal,
      ...extra,
    });
  }

  const actionPointLight = new THREE.PointLight(PALETTE.sunGold, 0, 8.0, 1.2);
  root.add(actionPointLight);

  // ==========================================================================
  // Rich Garden Environment (Cutaway Raised Bed, Picket Fence, Hills, Clouds)
  // ==========================================================================
  const envGroup = new THREE.Group();
  root.add(envGroup);

  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 28),
    makeToonMat(PALETTE.grassGreen, { map: texStippleAsphalt }),
  );
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(0, -0.02, -2);
  envGroup.add(lawn);

  // Rolling distant garden hills
  const hillMat = makeToonMat(PALETTE.grassLight);
  for (const [hx, hy, hz, hw, hh] of [
    [-3.6, 0.45, -8.5, 4.5, 1.0],
    [0.4, 0.60, -9.2, 5.2, 1.3],
    [4.0, 0.40, -8.6, 4.2, 0.9],
  ]) {
    const hill = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 1.4), hillMat);
    hill.position.set(hx, hy, hz);
    envGroup.add(hill);
  }

  // White/Wood Pixel Garden Picket Fence in background
  const fenceMat = makeToonMat(PALETTE.fenceWood);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.10, 0.08), fenceMat);
  rail.position.set(0, 0.62, -3.4);
  envGroup.add(rail);
  for (let i = -6; i <= 6; i++) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.09), fenceMat);
    picket.position.set(i * 0.72, 0.46, -3.4);
    envGroup.add(picket);
  }

  // Drifting 3D Pixel Clouds high in sky
  const cloudClusters = [];
  const cloudMat = makeToonMat(PALETTE.cloudWhite);
  for (const [cx, cy, cz, cw, ch] of [
    [-2.4, 3.3, -9.5, 1.6, 0.42],
    [1.8, 3.6, -10.2, 1.9, 0.48],
    [-0.4, 2.9, -9.8, 1.2, 0.35],
  ]) {
    const puff = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.35), cloudMat);
    puff.position.set(cx, cy, cz);
    envGroup.add(puff);
    cloudClusters.push({ mesh: puff, baseX: cx });
  }

  // Cutaway Raised Garden Bed (shows gravel drainage layer + rich dark soil!)
  const bedFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.28, 1.35),
    makeToonMat(PALETTE.terracotta),
  );
  bedFrame.position.set(0, 0.12, -0.05);
  envGroup.add(bedFrame);

  const drainageLayer = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.09, 1.22),
    makeToonMat(PALETTE.gravelGrey, { map: texStippleAsphalt }),
  );
  drainageLayer.position.set(0, 0.06, 0.04);
  envGroup.add(drainageLayer);

  const soilBed = new THREE.Mesh(
    new THREE.BoxGeometry(1.96, 0.17, 1.22),
    makeToonMat(PALETTE.soilDark, { map: texStippleAsphalt }),
  );
  soilBed.position.set(0, 0.19, 0.02);
  envGroup.add(soilBed);

  const soilCrumbs = [];
  const crumbMat = makeToonMat(PALETTE.soilMid);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.13), crumbMat);
    c.position.set(Math.cos(ang) * 0.62, 0.29, Math.sin(ang) * 0.42);
    envGroup.add(c);
    soilCrumbs.push(c);
  }

  // Morning Sun Disc + Pulsing Rays (Tip 1 & Tip 3)
  const sunGroup = new THREE.Group();
  const sunDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12),
    new THREE.MeshBasicMaterial({ color: PALETTE.sunGold }),
  );
  sunDisc.rotation.x = Math.PI * 0.5;
  sunGroup.add(sunDisc);
  const sunRays = [];
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 1.05, 0.04),
      new THREE.MeshBasicMaterial({ color: PALETTE.sunGold, transparent: true, opacity: 0.42 }),
    );
    ray.position.set(-0.32 + i * 0.16, -0.72, 0);
    ray.rotation.z = -0.35;
    sunGroup.add(ray);
    sunRays.push(ray);
  }
  sunGroup.position.set(-0.92, 2.08, -0.45);
  envGroup.add(sunGroup);

  // ==========================================================================
  // Multi-Part 3D Pixel Rose Plant (Thorns, 5-Leaf Node, Sepals, Layered Petals)
  // ==========================================================================
  const plantGroup = new THREE.Group();
  plantGroup.position.set(0, 0.26, 0);
  root.add(plantGroup);

  const stemMat = makeToonMat(PALETTE.stemGreen);
  const leafMat = makeToonMat(PALETTE.leafBright);

  const lowerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.72, 8), stemMat);
  lowerStem.position.set(0, 0.36, 0);
  plantGroup.add(lowerStem);

  // Crisp pixel thorns along the stem
  for (let i = 0; i < 4; i++) {
    const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), stemMat);
    thorn.position.set((i % 2 === 0 ? 1 : -1) * 0.06, 0.22 + i * 0.24, 0);
    thorn.rotation.z = (i % 2 === 0 ? -1 : 1) * 1.1;
    plantGroup.add(thorn);
  }

  const upperStem = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.055, 0.64, 8), stemMat);
  upperStem.position.set(0, 1.04, 0);
  plantGroup.add(upperStem);

  // 5-Leaf Cluster Node at y = 0.68 (Tip 4 Deadheading target)
  const fiveLeafNode = new THREE.Group();
  fiveLeafNode.position.set(0, 0.68, 0);
  for (let i = 0; i < 5; i++) {
    const ang = -0.75 + i * 0.38;
    const leaflet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.11), leafMat);
    leaflet.position.set(0.20 + Math.cos(ang) * 0.15, 0.02, Math.sin(ang) * 0.17);
    leaflet.rotation.y = -ang;
    fiveLeafNode.add(leaflet);
  }
  plantGroup.add(fiveLeafNode);

  // Left opposite 3-leaf cluster
  const leftLeaves = new THREE.Group();
  leftLeaves.position.set(0, 0.48, 0);
  for (let i = 0; i < 3; i++) {
    const lf = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.032, 0.10), leafMat);
    lf.position.set(-0.20 - i * 0.06, 0.02, (i - 1) * 0.11);
    leftLeaves.add(lf);
  }
  plantGroup.add(leftLeaves);

  // Layered Rose Flower Head (Sepals + Outer 8 + Inner 5 Petals + Core)
  const flowerHead = new THREE.Group();
  flowerHead.position.set(0, 1.38, 0);
  plantGroup.add(flowerHead);

  const petalMat = makeToonMat(PALETTE.roseCrimson, { map: texHalftoneFuel });
  const innerMat = makeToonMat(PALETTE.roseHighlight, { map: texHalftoneFuel });
  const deepMat = makeToonMat(PALETTE.roseDeep);
  const roseCore = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), deepMat);
  flowerHead.add(roseCore);

  // Green calyx sepals under bud
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const sepal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.03), leafMat);
    sepal.position.set(Math.cos(ang) * 0.12, -0.05, Math.sin(ang) * 0.12);
    sepal.rotation.y = -ang;
    sepal.rotation.z = 0.65;
    flowerHead.add(sepal);
  }

  const petals = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.y = ang;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.25, 0.065), i % 2 === 0 ? petalMat : innerMat);
    petal.position.set(0, 0.08, 0.15);
    pivot.add(petal);
    flowerHead.add(pivot);
    petals.push({ pivot, petal, layer: 0 });
  }
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.3;
    const pivot = new THREE.Group();
    pivot.rotation.y = ang;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.055), innerMat);
    petal.position.set(0, 0.10, 0.09);
    pivot.add(petal);
    flowerHead.add(pivot);
    petals.push({ pivot, petal, layer: 1 });
  }

  // Fresh Regrowth Bud (pops up after deadheading in Tip 4!)
  const newBudGroup = new THREE.Group();
  newBudGroup.position.set(0.10, 0.72, 0.04);
  const newShoot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.32, 6), leafMat);
  newShoot.position.y = 0.16;
  newShoot.rotation.z = -0.30;
  const newBudHead = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), innerMat);
  newBudHead.position.set(0.09, 0.32, 0);
  newBudGroup.add(newShoot, newBudHead);
  newBudGroup.visible = false;
  plantGroup.add(newBudGroup);

  // ==========================================================================
  // Lively Garden Props: Butterflies, Watering Can + Splash, Pruning Shears
  // ==========================================================================
  const butterflies = [];
  for (let b = 0; b < 2; b++) {
    const bg = new THREE.Group();
    const wingMat = new THREE.MeshBasicMaterial({ color: b === 0 ? PALETTE.sunGold : PALETTE.waterCyan });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.02), wingMat);
    wingL.position.x = -0.06;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.02), wingMat);
    wingR.position.x = 0.06;
    bg.add(wingL, wingR);
    root.add(bg);
    butterflies.push({ bg, wingL, wingR });
  }

  const wateringGroup = new THREE.Group();
  const canBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.23, 0.36, 10),
    makeToonMat(PALETTE.waterCyan),
  );
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.38, 8), makeToonMat(PALETTE.waterCyan));
  spout.position.set(-0.26, -0.02, 0);
  spout.rotation.z = 0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 10), makeToonMat(PALETTE.steel));
  handle.position.set(0.22, 0.04, 0);
  wateringGroup.add(canBody, spout, handle);
  wateringGroup.position.set(0.68, 0.88, 0.1);
  wateringGroup.rotation.z = 0.35;
  wateringGroup.visible = false;
  root.add(wateringGroup);

  const waterDrops = [];
  const dropMat = new THREE.MeshBasicMaterial({ color: PALETTE.waterCyan });
  for (let i = 0; i < 8; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.055), dropMat);
    d.visible = false;
    root.add(d);
    waterDrops.push(d);
  }

  const rootSplashRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.024, 6, 12),
    new THREE.MeshBasicMaterial({ color: PALETTE.waterCyan, transparent: true, opacity: 0.7 }),
  );
  rootSplashRing.rotation.x = Math.PI * 0.5;
  rootSplashRing.position.set(0, 0.30, 0);
  rootSplashRing.visible = false;
  root.add(rootSplashRing);

  const shearsGroup = new THREE.Group();
  const bladeMat = makeToonMat(PALETTE.steel);
  const handleMat = makeToonMat(PALETTE.handleAmber);
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.03), bladeMat);
  bladeA.position.set(-0.17, 0.02, 0);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.03), bladeMat);
  bladeB.position.set(-0.17, -0.02, 0);
  const handleA = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.05), handleMat);
  handleA.position.set(0.16, 0.05, 0);
  const handleB = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.05), handleMat);
  handleB.position.set(0.16, -0.05, 0);
  shearsGroup.add(bladeA, bladeB, handleA, handleB);
  shearsGroup.position.set(0.45, 0.96, 0.14);
  shearsGroup.rotation.z = -Math.PI * 0.25;
  shearsGroup.visible = false;
  root.add(shearsGroup);

  // ==========================================================================
  // Anchors & Particles
  // ==========================================================================
  const anchorRose = new THREE.Object3D();
  anchorRose.position.set(0, 1.62, 0.25);
  root.add(anchorRose);

  const anchorRoots = new THREE.Object3D();
  anchorRoots.position.set(0, 0.32, 0.35);
  root.add(anchorRoots);

  const anchorCut = new THREE.Object3D();
  anchorCut.position.set(0.05, 1.00, 0.2);
  root.add(anchorCut);

  const anchorNode = new THREE.Object3D();
  anchorNode.position.set(0.16, 1.02, 0.2);
  root.add(anchorNode);

  const ANCHOR_MAP = {
    roseHead: anchorRose,
    roots: anchorRoots,
    cut45: anchorCut,
    leafNode: anchorNode,
  };

  const PARTICLE_COUNT = 40;
  const particleMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.06, 0.06, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    PARTICLE_COUNT,
  );
  root.add(particleMesh);

  const particleSeeds = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    phase: i / PARTICLE_COUNT,
    xOff: (((i * 23) % 100) / 100 - 0.5) * 3.0,
    yOff: (((i * 47) % 100) / 100) * 1.9 + 0.2,
    zOff: (((i * 67) % 100) / 100 - 0.5) * 1.6,
    speed: 0.28 + ((i * 11) % 7) * 0.03,
  }));
  const dummyObj = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const colGold = new THREE.Color(PALETTE.sunGold);
  const colPink = new THREE.Color(PALETTE.roseHighlight);
  const colCyan = new THREE.Color(PALETTE.waterCyan);

  function getCameraPose(t) {
    // Smooth, rock-solid framing (no sudden auto-zoom!) inside 996x1400 safe zone
    if (t < 3.5) {
      return { pos: [0.12, 2.05, 9.0], target: [0.10, 0.98, 0.0], fov: 26 };
    }
    if (t < 7.5) {
      return { pos: [0.14, 1.98, 9.2], target: [0.10, 0.88, 0.0], fov: 26 };
    }
    if (t < 11.5) {
      return { pos: [0.22, 1.65, 8.4], target: [0.12, 0.66, 0.0], fov: 26 };
    }
    if (t < 15.5) {
      return { pos: [0.20, 1.80, 8.5], target: [0.12, 0.96, 0.0], fov: 26 };
    }
    return { pos: [0.12, 1.95, 8.9], target: [0.10, 0.92, 0.0], fov: 26 };
  }

  // ==========================================================================
  // Soft Lo-Fi Piano / Acoustic Guitar Synth (Swells on Bloom, Calms on Fade)
  // ==========================================================================
  const CHORD_PAD = [261.63, 0, 329.63, 0, 392.0, 0, 493.88, 0, 220.0, 0, 261.63, 0, 329.63, 0, 392.0, 0];
  const PIANO_MELODY = [523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0, 440.0, 0, 392.0, 0];

  function triggerStepAudio(stepIdx0) {
    const stepInBar = stepIdx0 % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const subStep = stepInBar % 4;
    const t = stepIdx0 * STEP_SEC;

    if (subStep === 0 && beatInBar === 0) {
      playTone({ freq: 110, endFreq: 48, type: "sine", dur: 0.14, vol: 0.15 });
    }
    if (subStep === 0 && beatInBar === 2) {
      playNoise({ dur: 0.05, vol: 0.035, filterType: "bandpass", freq: 2400, q: 1.0 });
    }

    const isBloomSwell = t >= 11.5 && t < 15.5;
    const isFadeSlow = t >= 15.5;
    const padFreq = CHORD_PAD[stepInBar];
    if (padFreq > 0 && (!isFadeSlow || stepInBar % 4 === 0)) {
      playTone({
        freq: padFreq,
        type: "triangle",
        dur: isFadeSlow ? 0.38 : 0.24,
        vol: isBloomSwell ? 0.085 : 0.06,
      });
    }
    const melFreq = PIANO_MELODY[stepInBar];
    if (melFreq > 0 && (!isFadeSlow || stepInBar % 4 === 0)) {
      playTone({
        freq: melFreq,
        type: "sine",
        dur: isFadeSlow ? 0.32 : 0.18,
        vol: isBloomSwell ? 0.075 : 0.05,
      });
    }

    if (stepIdx0 === 0 || stepIdx0 === 16) {
      playNoise({ dur: 0.18, vol: 0.07, filterType: "bandpass", freq: 600, endFreq: 2200, q: 1.4 });
      playTone({ freq: 1200, endFreq: 650, type: "triangle", dur: 0.04, vol: 0.06, delay: 0.06 });
    }
    if (stepIdx0 === 28 || stepIdx0 === 44) {
      playNoise({ dur: 0.10, vol: 0.07, filterType: "bandpass", freq: 1100, q: 1.2 });
      playTone({ freq: 1760, endFreq: 2350, type: "sine", dur: 0.08, vol: 0.05, delay: 0.08 });
    }
    if (stepIdx0 >= 64 && stepIdx0 <= 88 && stepIdx0 % 6 === 0) {
      playNoise({ dur: 0.18, vol: 0.05, filterType: "bandpass", freq: 2800, q: 1.5 });
      playTone({ freq: 880, endFreq: 1240, type: "sine", dur: 0.06, vol: 0.04 });
    }
    if (stepIdx0 === 104 || stepIdx0 === 132) {
      playNoise({ dur: 0.05, vol: 0.11, filterType: "highpass", freq: 4200, q: 1.2 });
      playTone({ freq: 1850, endFreq: 950, type: "square", dur: 0.04, vol: 0.06 });
    }
    if (stepIdx0 === 144) {
      playTone({ freq: 783.99, type: "triangle", dur: 0.16, vol: 0.09 });
      playTone({ freq: 1046.5, type: "triangle", dur: 0.24, vol: 0.09, delay: 0.08 });
    }
  }

  function updateAtTime(clampedT, beatPulse, qT) {
    const isHook = clampedT < 3.5;
    const isFoundation = clampedT >= 3.5 && clampedT < 7.5;
    const isGrowth = clampedT >= 7.5 && clampedT < 11.5;
    const isBloom = clampedT >= 11.5 && clampedT < 15.5;
    const isReset = clampedT >= 15.5;

    for (let i = 0; i < cloudClusters.length; i++) {
      const c = cloudClusters[i];
      c.mesh.position.x = c.baseX + Math.sin(clampedT * 0.35 + i) * 0.35;
    }

    // Gentle living breeze sway on plant
    plantGroup.rotation.z = Math.sin(clampedT * 2.1) * 0.035;

    let openAmt = 0.85;
    let wiltAmt = 0.0;
    let plantScale = 1.0;

    if (isHook) {
      if (clampedT < 1.8) {
        openAmt = THREE.MathUtils.clamp(clampedT / 1.5, 0.15, 1.0);
      } else {
        wiltAmt = THREE.MathUtils.clamp((clampedT - 1.8) / 1.4, 0, 1);
        openAmt = 1.0 - wiltAmt * 0.3;
      }
    } else if (isFoundation) {
      const p = THREE.MathUtils.clamp((clampedT - 3.5) / 2.2, 0, 1);
      plantScale = 0.58 + p * 0.32;
      openAmt = 0.20;
      soilBed.scale.y = 1.0 + Math.sin(clampedT * 4) * 0.03;
    } else if (isGrowth) {
      const p = THREE.MathUtils.clamp((clampedT - 7.5) / 2.6, 0, 1);
      plantScale = 0.90 + p * 0.10;
      openAmt = 0.38 + p * 0.34;
    } else if (isBloom) {
      openAmt = THREE.MathUtils.lerp(0.72, 1.06, THREE.MathUtils.clamp((clampedT - 11.5) / 1.5, 0, 1));
    } else {
      wiltAmt = THREE.MathUtils.clamp((clampedT - 15.5) / 1.2, 0, 1);
      openAmt = 0.65;
    }

    plantGroup.scale.setScalar(plantScale);
    flowerHead.visible = !(isReset && clampedT >= 17.2);
    upperStem.visible = !(isReset && clampedT >= 17.2);
    flowerHead.rotation.z = -wiltAmt * 0.48;
    petalMat.color.setHex(wiltAmt > 0.4 ? PALETTE.roseWilted : PALETTE.roseCrimson);

    for (let i = 0; i < petals.length; i++) {
      const pt = petals[i];
      const dropY = isReset ? -wiltAmt * (0.28 + (i % 3) * 0.16) : 0;
      pt.pivot.rotation.x = openAmt * (pt.layer === 0 ? 0.68 : 0.45);
      pt.petal.position.y = (pt.layer === 0 ? 0.08 : 0.10) + dropY;
    }

    // Fluttering garden butterflies orbiting the bloom
    for (let b = 0; b < butterflies.length; b++) {
      const bf = butterflies[b];
      const ang = clampedT * (1.8 + b * 0.5) + b * 3.1;
      const rad = 0.55 + b * 0.25;
      bf.bg.position.set(Math.cos(ang) * rad, 1.48 + Math.sin(clampedT * 3 + b) * 0.18, Math.sin(ang) * 0.4);
      bf.bg.rotation.y = -ang;
      const flap = Math.sin(clampedT * 24 + b) * 0.7;
      bf.wingL.rotation.z = flap;
      bf.wingR.rotation.z = -flap;
    }

    sunGroup.visible = isFoundation || isBloom;
    for (let i = 0; i < sunRays.length; i++) {
      sunRays[i].material.opacity = 0.32 + beatPulse * 0.32;
    }

    wateringGroup.visible = isGrowth;
    rootSplashRing.visible = isGrowth;
    if (isGrowth) {
      const rp = (clampedT * 2.2) % 1.0;
      rootSplashRing.scale.setScalar(0.6 + rp * 1.1);
      rootSplashRing.material.opacity = (1 - rp) * 0.85;
    }
    for (let i = 0; i < waterDrops.length; i++) {
      const d = waterDrops[i];
      d.visible = isGrowth;
      if (isGrowth) {
        const dp = (clampedT * 2.0 + i * 0.125) % 1.0;
        d.position.set(0.28 - dp * 0.24, 0.84 - dp * 0.56, 0.08 + (i % 2) * 0.04);
      }
    }

    const showShears = (isBloom && clampedT >= 12.6 && clampedT <= 14.4) || (isReset && clampedT >= 16.4 && clampedT <= 17.6);
    shearsGroup.visible = showShears;
    if (showShears) {
      const cutY = isReset ? 1.02 : 0.84;
      const snip = isBloom ? Math.abs(clampedT - 13.2) < 0.20 : Math.abs(clampedT - 16.9) < 0.20;
      shearsGroup.position.set(snip ? 0.22 : 0.42, cutY, 0.14);
      bladeA.rotation.z = snip ? -0.05 : 0.18;
      bladeB.rotation.z = snip ? 0.05 : -0.18;
    }

    newBudGroup.visible = isReset && clampedT >= 17.2;
    if (newBudGroup.visible) {
      const pop = THREE.MathUtils.clamp((clampedT - 17.2) / 0.5, 0, 1);
      newBudGroup.scale.setScalar(0.35 + pop * 0.85 + beatPulse * 0.10);
    }

    actionPointLight.position.set(-0.2, 1.5, 0.9);
    actionPointLight.color.setHex(isGrowth ? PALETTE.waterCyan : PALETTE.sunGold);
    actionPointLight.intensity = 1.6 + beatPulse * 0.85;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const s = particleSeeds[i];
      const p = (s.phase + clampedT * s.speed) % 1.0;
      dummyObj.position.set(s.xOff, 0.2 + Math.abs(Math.sin(p * Math.PI)) * 1.45, s.zOff);
      dummyObj.scale.setScalar(0.65 + beatPulse * 0.25);
      tmpColor.copy(isGrowth ? colCyan : i % 2 === 0 ? colGold : colPink);
      dummyObj.updateMatrix();
      particleMesh.setMatrixAt(i, dummyObj.matrix);
      particleMesh.setColorAt(i, tmpColor);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    const modeText = isHook ? "01 HOOK" : isFoundation ? "02 PLANT" : isGrowth ? "03 WATER" : isBloom ? "04 45° CUT" : "05 REGROW";
    const modeClass = isHook ? "is-coral" : isFoundation ? "is-slow" : isGrowth ? "is-real" : isBloom ? "is-slow" : "is-real";
    const activeStage = isHook ? 0 : isFoundation ? 1 : isGrowth ? 2 : isBloom ? 3 : 4;

    return {
      modeText,
      modeClass,
      activeStage,
      reStars: 0,
      cbStars: 0,
      showBadge: false,
      badgeIcon: "🌹",
      badgeWord: "",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
    };
  }

  return {
    id: "rose-life",
    root,
    bayerBgColor: new THREE.Color(PALETTE.bgSky),
    anchorMap: ANCHOR_MAP,
    getCameraPose,
    updateAtTime,
    triggerStepAudio,
  };
}
