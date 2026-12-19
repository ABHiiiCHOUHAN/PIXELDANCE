import * as THREE from 'three';
import { mulberry32, lerp } from './motionMath.js';
import { createLifebuoyTexture, createWoodDeckTexture } from './textures.js';

function createWineGlass(liquidColor = 0x9b1b30) {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.15,
  });
  const liquidMat = new THREE.MeshStandardMaterial({
    color: liquidColor,
    emissive: new THREE.Color(liquidColor),
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.025, 14), glassMat);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 10), glassMat);
  stem.position.y = 0.12;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.045, 0.2, 14), glassMat);
  bowl.position.y = 0.31;
  const wine = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.042, 0.11, 14), liquidMat);
  wine.position.y = 0.27;
  g.add(base, stem, bowl, wine);
  return g;
}

function createCharacter({
  skinColor = 0xf2c9a8,
  hairColor = 0x3b2416,
  coatColor = 0x171a24,
  accentColor = 0xd4af37,
  isFemale = false,
  isFreezing = false,
  hasTopHat = false,
  hasGlasses = false,
}) {
  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: isFreezing ? 0.52 : 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.78 });
  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.74, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.85,
    roughness: 0.22,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: isFreezing ? 0.0 : 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: 0.65 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x151822 });
  const frostMat = new THREE.MeshStandardMaterial({
    color: 0xdff6ff,
    emissive: new THREE.Color(0x7fd4f2),
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });

  // Torso / Coat / Gown
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(isFemale ? 0.76 : 0.92, 1.15, 0.48),
    coatMat
  );
  torso.position.y = 0.58;
  torso.castShadow = true;
  root.add(torso);

  if (!isFemale) {
    // Crisp white shirt front + gold bow tie + waistcoat buttons
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, 0.04), whiteMat);
    shirt.position.set(0, 0.76, 0.24);
    const bowLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.05), goldMat);
    bowLeft.position.set(-0.07, 1.04, 0.26);
    const bowRight = bowLeft.clone();
    bowRight.position.x = 0.07;
    // Gold pocket watch chain draped across waistcoat
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 6, 12, Math.PI), goldMat);
    chain.rotation.z = Math.PI;
    chain.position.set(-0.08, 0.62, 0.27);
    const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12), goldMat);
    watch.rotation.x = Math.PI / 2;
    watch.position.set(0.1, 0.6, 0.28);
    root.add(shirt, bowLeft, bowRight, chain, watch);
  } else {
    // Silk shawl + pearl & gold necklace
    const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.54), whiteMat);
    shawl.position.set(0, 1.02, 0);
    root.add(shawl);
    for (let i = -3; i <= 3; i++) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), i === 0 ? goldMat : whiteMat);
      pearl.position.set(i * 0.07, 1.12 - Math.abs(i) * 0.018, 0.24);
      root.add(pearl);
    }
  }

  // Head & Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 10), skinMat);
  neck.position.y = 1.2;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.52), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  root.add(neck, head);

  // Face features: eyes, eyebrows, nose, mouth
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), eyeMat);
  eyeL.position.set(-0.12, 1.58, 0.26);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.04), hairMat);
  browL.position.set(-0.12, 1.66, 0.265);
  browL.rotation.z = isFreezing ? 0.22 : -0.05;
  const browR = browL.clone();
  browR.position.x = 0.12;
  browR.rotation.z = isFreezing ? -0.22 : 0.05;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.08), skinMat);
  nose.position.set(0, 1.52, 0.28);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.03, 0.04),
    new THREE.MeshBasicMaterial({ color: isFreezing ? 0x5c7c99 : 0x8f3a3a })
  );
  mouth.position.set(0, 1.4, 0.26);
  root.add(eyeL, eyeR, browL, browR, nose, mouth);

  // Optional gold wire-rim glasses
  if (hasGlasses) {
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 14), goldMat);
    rimL.position.set(-0.12, 1.58, 0.285);
    const rimR = rimL.clone();
    rimR.position.x = 0.12;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.014), goldMat);
    bridge.position.set(0, 1.59, 0.285);
    root.add(rimL, rimR, bridge);
  }

  // Sculpted Hair
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.58), hairMat);
  hairTop.position.set(0, 1.84, -0.02);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.42, 0.18), hairMat);
  hairBack.position.set(0, 1.62, -0.24);
  root.add(hairTop, hairBack);

  if (isFemale) {
    // Elegant Edwardian updo bun + gold hairpin
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), hairMat);
    bun.position.set(0, 1.92, -0.26);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), goldMat);
    pin.position.set(0.08, 1.94, -0.24);
    pin.rotation.z = -0.65;
    root.add(bun, pin);
  } else {
    // Side hair + neat mustache
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), hairMat);
    stache.position.set(0, 1.45, 0.27);
    root.add(stache);
    if (hasTopHat) {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 16), coatMat);
      brim.position.y = 1.95;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.48, 16), coatMat);
      crown.position.y = 2.2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.07, 16), goldMat);
      band.position.y = 2.02;
      root.add(brim, crown, band);
    }
  }

  // Frost crystals clinging to shoulders & hair for freezing close-up
  if (isFreezing) {
    const fSpots = [
      [-0.28, 1.18, 0.14],
      [0.3, 1.18, 0.12],
      [-0.18, 1.93, 0.1],
      [0.2, 1.91, 0.08],
      [0.0, 1.96, 0.16],
    ];
    fSpots.forEach(([fx, fy, fz]) => {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), frostMat);
      c.position.set(fx, fy, fz);
      root.add(c);
    });
  }

  // Articulated Arms
  const armGeo = new THREE.BoxGeometry(0.22, 0.72, 0.22);
  const armL = new THREE.Group();
  armL.position.set(isFemale ? -0.48 : -0.56, 1.0, 0);
  const armLMesh = new THREE.Mesh(armGeo, coatMat);
  armLMesh.position.y = -0.28;
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), skinMat);
  handL.position.y = -0.66;
  armL.add(armLMesh, handL);

  const armR = new THREE.Group();
  armR.position.set(isFemale ? 0.48 : 0.56, 1.0, 0);
  const armRMesh = new THREE.Mesh(armGeo, coatMat);
  armRMesh.position.y = -0.28;
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), skinMat);
  handR.position.y = -0.66;
  armR.add(armRMesh, handR);

  root.add(armL, armR);
  return { root, armL, armR, handL, handR, head };
}

// =========================================================
// 1. LAVISH FIRST-CLASS GALA SCENE (Isolated at x = 140)
// =========================================================
export function buildGalaScene() {
  const group = new THREE.Group();
  const CENTER = new THREE.Vector3(140, 0, 0);
  group.position.copy(CENTER);

  const woodWallMat = new THREE.MeshStandardMaterial({ color: 0x3a2015, roughness: 0.62 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5c,
    metalness: 0.85,
    roughness: 0.24,
  });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.88 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x4b121b, roughness: 0.92 });

  // Cozy paneled dining room backdrop
  const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.4, 10), carpetMat);
  floor.position.set(0, -1.6, 0);
  floor.receiveShadow = true;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 0.4), woodWallMat);
  backWall.position.set(0, 3.2, -3.4);
  group.add(floor, backWall);

  // Gold wall moldings
  for (let x = -4.5; x <= 4.5; x += 3.0) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.24, 9.2, 0.5), goldTrimMat);
    pil.position.set(x, 3.2, -3.22);
    group.add(pil);
  }
  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 0.55), goldTrimMat);
  wainscot.position.set(0, 1.0, -3.2);
  group.add(wainscot);

  // Starry night porthole behind them (foreshadowing!)
  const portRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.12, 12, 24), goldTrimMat);
  portRing.position.set(0, 3.3, -3.12);
  const portNight = new THREE.Mesh(
    new THREE.CircleGeometry(1.08, 24),
    new THREE.MeshBasicMaterial({ color: 0x051020 })
  );
  portNight.position.set(0, 3.3, -3.14);
  const pRand = mulberry32(771912);
  for (let i = 0; i < 16; i++) {
    const a = pRand() * Math.PI * 2;
    const r = Math.sqrt(pRand()) * 0.92;
    const st = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.02),
      new THREE.MeshBasicMaterial({ color: 0xeaf4ff })
    );
    st.position.set(Math.cos(a) * r, 3.3 + Math.sin(a) * r, -3.125);
    group.add(st);
  }
  group.add(portRing, portNight);

  // Grand Chandelier overhead
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 4.9, 0);
  const chStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 10), goldTrimMat);
  const chRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 10, 24), goldTrimMat);
  chRing.rotation.x = Math.PI / 2;
  chRing.position.y = -0.55;
  chandelier.add(chStem, chRing);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bulbMat);
    bulb.position.set(Math.cos(ang) * 1.35, -0.45, Math.sin(ang) * 1.35);
    chandelier.add(bulb);
  }
  group.add(chandelier);

  // First-Class Dining Table
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.18, 24), clothMat);
  tableTop.position.set(0, 0.1, 0.45);
  tableTop.receiveShadow = true;
  const tableSkirt = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.85, 1.6, 24), clothMat);
  tableSkirt.position.set(0, -0.75, 0.45);
  group.add(tableTop, tableSkirt);

  // Champagne bottle + silver ice bucket + open gold pocket watch + candlesticks
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.18, 0.42, 14),
    new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.9, roughness: 0.2 })
  );
  bucket.position.set(-0.22, 0.38, 0.32);
  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.11, 0.65, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.25, metalness: 0.2 })
  );
  bottle.position.set(-0.22, 0.62, 0.32);
  bottle.rotation.z = 0.22;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.065, 0.18, 12), goldTrimMat);
  foil.position.set(-0.29, 0.88, 0.32);
  foil.rotation.z = 0.22;

  const candleStick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.55, 12), goldTrimMat);
  candleStick.position.set(0.35, 0.44, 0.35);
  const candleFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd166 })
  );
  candleFlame.position.set(0.35, 0.78, 0.35);

  const tableWatch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 16), goldTrimMat);
  tableWatch.position.set(0.18, 0.21, 1.05);
  group.add(bucket, bottle, foil, candleStick, candleFlame, tableWatch);

  // Hero Couple Toasting
  const gent = createCharacter({
    skinColor: 0xf1c29f,
    hairColor: 0x3b2314,
    coatColor: 0x141720,
    accentColor: 0xf0c14b,
    isFemale: false,
    hasTopHat: true,
    hasGlasses: true,
  });
  gent.root.position.set(-1.35, -0.4, -0.1);
  gent.root.rotation.y = 0.38;
  const gentGlass = createWineGlass(0x9b1b30);
  gentGlass.position.set(0, -0.62, 0.22);
  gent.armR.add(gentGlass);

  const lady = createCharacter({
    skinColor: 0xf5d0b5,
    hairColor: 0x4f2c1d,
    coatColor: 0x7b1e3a,
    accentColor: 0xf5d76e,
    isFemale: true,
  });
  lady.root.position.set(1.35, -0.45, -0.05);
  lady.root.rotation.y = -0.38;
  const ladyGlass = createWineGlass(0xf4c44e);
  ladyGlass.position.set(0, -0.62, 0.22);
  lady.armL.add(ladyGlass);

  group.add(gent.root, lady.root);

  // Warm Golden Gala Lights (balanced to avoid bloom blowout)
  const warmMain = new THREE.PointLight(0xffcb7a, 9.5, 16, 1.8);
  warmMain.position.set(0, 3.6, 2.5);
  const candleLight = new THREE.PointLight(0xff9e3d, 4.2, 7, 1.8);
  candleLight.position.set(0.35, 1.15, 0.7);
  const rimCool = new THREE.DirectionalLight(0x7fb3e8, 0.55);
  rimCool.position.set(0, 4, -5);
  group.add(warmMain, candleLight, rimCool);

  function updateGala(t, localP) {
    // Smooth celebratory toast raising wine glasses
    const toast = Math.sin(localP * Math.PI);
    gent.armR.rotation.x = -0.95 - toast * 0.45;
    gent.armR.rotation.z = 0.15 + toast * 0.18;
    gent.armL.rotation.x = -0.25;
    gent.head.rotation.y = Math.sin(t * 1.4) * 0.08;

    lady.armL.rotation.x = -0.9 - toast * 0.48;
    lady.armL.rotation.z = -0.15 - toast * 0.18;
    lady.armR.rotation.x = -0.22;
    lady.head.rotation.y = -Math.sin(t * 1.4 + 0.5) * 0.08;

    candleFlame.scale.setScalar(0.9 + Math.sin(t * 18) * 0.12);
    candleLight.intensity = 3.8 + Math.sin(t * 18) * 0.65;
  }

  return { group, center: CENTER, updateGala };
}

// =========================================================
// 2. FREEZING COLD SURVIVORS CLOSE-UP (Isolated at x = -140)
// =========================================================
export function buildFreezingScene() {
  const group = new THREE.Group();
  const CENTER = new THREE.Vector3(-140, 0, 0);
  group.position.copy(CENTER);
  const rand = mulberry32(991912);

  // Dark icy water surface
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(20, 1.0, 16),
    new THREE.MeshStandardMaterial({ color: 0x051526, roughness: 0.18, metalness: 0.45 })
  );
  water.position.set(0, -0.85, 0);
  group.add(water);

  // Floating carved wooden debris plank
  const woodTex = createWoodDeckTexture();
  const plank = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.24, 1.65),
    new THREE.MeshStandardMaterial({ map: woodTex, color: 0x705845, roughness: 0.72 })
  );
  plank.position.set(-0.2, -0.22, 0.2);
  plank.rotation.z = 0.03;
  group.add(plank);

  // RMS TITANIC Lifebuoy Ring
  const buoyTex = createLifebuoyTexture();
  const buoy = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.2, 12, 24),
    new THREE.MeshStandardMaterial({ map: buoyTex, roughness: 0.55 })
  );
  buoy.position.set(1.45, -0.1, 0.55);
  buoy.rotation.x = Math.PI / 2 - 0.18;
  buoy.rotation.z = 0.4;
  group.add(buoy);

  // Pale Freezing Survivors clutching wood & lifebuoy
  const surv1 = createCharacter({
    skinColor: 0xaec8d9,
    hairColor: 0x2c2420,
    coatColor: 0x1e2633,
    isFemale: false,
    isFreezing: true,
    hasGlasses: true,
  });
  surv1.root.position.set(-0.85, -1.05, 0.0);
  surv1.root.rotation.y = 0.22;
  surv1.armL.rotation.x = -0.85;
  surv1.armR.rotation.x = -0.9;

  const surv2 = createCharacter({
    skinColor: 0xb6d0e0,
    hairColor: 0x3b261e,
    coatColor: 0x36222c,
    isFemale: true,
    isFreezing: true,
  });
  surv2.root.position.set(0.95, -1.1, 0.15);
  surv2.root.rotation.y = -0.28;
  surv2.armL.rotation.x = -0.88;
  surv2.armR.rotation.x = -0.85;
  group.add(surv1.root, surv2.root);

  // Jagged shapeless ice chunks floating in foreground & background
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0xc2ecff,
    emissive: new THREE.Color(0x165f87),
    emissiveIntensity: 0.25,
    flatShading: true,
    roughness: 0.3,
  });
  for (let i = 0; i < 8; i++) {
    const geo = new THREE.IcosahedronGeometry(0.42 + rand() * 0.65, 1);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const n = 0.72 + rand() * 0.55;
      pos.setXYZ(v, vx * n * 1.25, vy * n * 0.62, vz * n);
    }
    geo.computeVertexNormals();
    const chunk = new THREE.Mesh(geo, iceMat);
    const side = i % 2 === 0 ? -1 : 1;
    chunk.position.set(side * (2.1 + rand() * 2.8), -0.25, lerp(-3.5, 2.5, rand()));
    group.add(chunk);
  }

  // Rising cold breath vapor puffs
  const breathGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const breathMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const breathPuffs = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(breathGeo, breathMat.clone());
    group.add(p);
    breathPuffs.push({ mesh: p, owner: i < 3 ? -0.8 : 0.9, phase: (i % 3) / 3 });
  }

  // Cold Freezing Moonlight Rig
  const coldKey = new THREE.PointLight(0x90d5f5, 28, 16, 1.3);
  coldKey.position.set(-2.5, 3.2, 3.6);
  const coldRim = new THREE.PointLight(0x48cae4, 22, 16, 1.3);
  coldRim.position.set(3.2, 2.4, -2.5);
  group.add(coldKey, coldRim);

  function updateFreezing(t, localP) {
    // Shivering tremor + slow bobbing in icy water
    const shiver = Math.sin(t * 42) * 0.032;
    surv1.root.position.y = -1.05 + Math.sin(t * 2.1) * 0.06;
    surv1.root.position.x = -0.85 + shiver;
    surv2.root.position.y = -1.1 + Math.sin(t * 2.1 + 1.1) * 0.06;
    surv2.root.position.x = 0.95 - shiver;

    // Slight sinking/exhaustion near end of shot
    const slump = Math.max(0, localP - 0.55) * 0.35;
    surv1.head.rotation.x = 0.14 + slump;
    surv2.head.rotation.x = 0.18 + slump;

    plank.rotation.z = 0.03 + Math.sin(t * 1.9) * 0.04;
    buoy.position.y = -0.1 + Math.sin(t * 2.3 + 0.6) * 0.05;

    breathPuffs.forEach((bp) => {
      const age = (bp.phase + t * 0.58) % 1.0;
      bp.mesh.position.set(bp.owner + age * 0.55, 0.32 + age * 0.58, 0.35 + age * 0.25);
      bp.mesh.scale.setScalar(0.55 + age * 1.65);
      bp.mesh.material.opacity = (1.0 - age) * 0.42;
    });
  }

  return { group, center: CENTER, updateFreezing };
}

// =========================================================
// 3. SINKING LUXURY ARTIFACTS (Jewelry, Wine Glasses, Specs, Wardrobes)
//    Floats downward in 23.0–26.5s and rests on seabed in 26.5–30.0s
// =========================================================
export function buildSinkingArtifacts() {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be5c,
    metalness: 0.88,
    roughness: 0.22,
    emissive: new THREE.Color(0x523c10),
    emissiveIntensity: 0.25,
  });
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, metalness: 0.2 });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.3,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4a2618, roughness: 0.78 });
  const darkFabricMat = new THREE.MeshStandardMaterial({ color: 0x181c28, roughness: 0.85 });

  function createSpecs() {
    const g = new THREE.Group();
    const rimL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 8, 18), goldMat);
    rimL.position.x = -0.38;
    const rimR = rimL.clone();
    rimR.position.x = 0.38;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), goldMat);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.65), goldMat);
    armL.position.set(-0.7, 0, -0.32);
    const armR = armL.clone();
    armR.position.x = 0.7;
    g.add(rimL, rimR, bridge, armL, armR);
    return g;
  }

  function createNecklace() {
    const g = new THREE.Group();
    const count = 14;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), i === 0 ? goldMat : pearlMat);
      bead.position.set(Math.cos(ang) * 0.56, Math.sin(ang) * 0.66, 0);
      g.add(bead);
    }
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), gemMat);
    pendant.position.set(0.76, 0, 0);
    g.add(pendant);
    return g;
  }

  function createPocketWatch() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18), goldMat);
    body.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 18),
      new THREE.MeshBasicMaterial({ color: 0xf4eee0 })
    );
    face.position.z = 0.056;
    const handH = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.02), darkFabricMat);
    handH.position.set(0.05, 0.06, 0.06);
    handH.rotation.z = -0.65;
    const handM = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.02), darkFabricMat);
    handM.position.set(-0.04, 0.08, 0.06);
    handM.rotation.z = 0.5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12), goldMat);
    ring.position.set(0, 0.42, 0);
    g.add(body, face, handH, handM, ring);
    return g;
  }

  function createWardrobeTrunk() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.0, 0.95), leatherMat);
    box.castShadow = true;
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.04, 0.99), goldMat);
    strapL.position.x = -0.45;
    const strapR = strapL.clone();
    strapR.position.x = 0.45;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.12), goldMat);
    lock.position.set(0, 0.06, 0.5);
    g.add(box, strapL, strapR, lock);
    return g;
  }

  function createTopHat() {
    const g = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 16), darkFabricMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.62, 16), darkFabricMat);
    crown.position.y = 0.33;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.405, 0.405, 0.09, 16), goldMat);
    band.position.y = 0.1;
    g.add(brim, crown, band);
    return g;
  }

  const artifacts = [
    {
      mesh: createNecklace(),
      sx: -1.8, sy: -2.0, sz: 11.5, ex: -2.2, ey: -11.5, ez: 13.0,
      seabed: [1.6, -22.9, 4.2, -Math.PI / 2, 0.4, 0.2],
      spin: [0.6, 0.9, 0.4],
      scale: 1.05,
    },
    {
      mesh: createWineGlass(0x9b1b30),
      sx: 1.6, sy: -1.0, sz: 12.2, ex: 2.1, ey: -11.0, ez: 13.5,
      seabed: [3.3, -23.0, 3.6, 1.35, 0.5, 0.8],
      spin: [1.2, 0.7, 0.9],
      scale: 2.35,
    },
    {
      mesh: createSpecs(),
      sx: 0.2, sy: -0.4, sz: 12.6, ex: -0.5, ey: -10.0, ez: 13.8,
      seabed: [0.2, -23.05, 5.1, -Math.PI / 2, 0.1, -0.35],
      spin: [0.5, 1.1, 0.7],
      scale: 1.1,
    },
    {
      mesh: createPocketWatch(),
      sx: -1.2, sy: 0.4, sz: 13.0, ex: -0.9, ey: -8.6, ez: 14.0,
      seabed: [2.4, -23.05, 5.3, -Math.PI / 2, 0.2, 0.5],
      spin: [0.8, 0.6, 1.1],
      scale: 1.0,
    },
    {
      mesh: createWardrobeTrunk(),
      sx: 2.4, sy: -2.6, sz: 9.8, ex: 3.1, ey: -13.0, ez: 10.6,
      seabed: [4.8, -22.7, 2.2, 0.08, -0.65, 0.18],
      spin: [0.3, 0.45, 0.25],
      scale: 1.0,
    },
    {
      mesh: createTopHat(),
      sx: -2.8, sy: -1.5, sz: 10.4, ex: -3.2, ey: -12.4, ez: 11.4,
      seabed: [-1.1, -22.95, 4.9, 0.12, 0.4, 2.6],
      spin: [0.45, 0.7, 0.6],
      scale: 1.05,
    },
  ];

  artifacts.forEach((a) => {
    a.mesh.scale.setScalar(a.scale);
    group.add(a.mesh);
  });

  const artifactLight = new THREE.PointLight(0x90e0ef, 0, 20, 1.3);
  artifactLight.position.set(0, -5, 16);
  group.add(artifactLight);

  group.visible = false;

  function updateSinking(t, localP) {
    group.visible = true;
    artifactLight.intensity = 16;
    artifactLight.position.y = lerp(-1.5, -10.5, localP);
    artifacts.forEach((a, i) => {
      a.mesh.position.set(
        lerp(a.sx, a.ex, localP) + Math.sin(t * 1.4 + i) * 0.25,
        lerp(a.sy, a.ey, localP),
        lerp(a.sz, a.ez, localP)
      );
      a.mesh.rotation.set(
        t * a.spin[0] + i,
        t * a.spin[1] + i * 0.7,
        t * a.spin[2]
      );
    });
  }

  function placeOnSeabed() {
    group.visible = true;
    artifactLight.intensity = 0;
    artifacts.forEach((a) => {
      a.mesh.position.set(a.seabed[0], a.seabed[1], a.seabed[2]);
      a.mesh.rotation.set(a.seabed[3], a.seabed[4], a.seabed[5]);
    });
  }

  return { group, updateSinking, placeOnSeabed };
}
