import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { enhanceStylizedPBR, createStylizedMagmaMaterial } from '../shaders/stylizedPBR.js';
import {
  createClayStrataTexture,
  createMeadowTexture,
  createVolcanoRockTexture,
} from '../textures/proceduralTextures.js';
import { createSeededRandom, smoothstep, springStep } from '../animation/motionMath.js';

/**
 * Helper to create an organic lumpy ash/cloud puff (NO plain billiard-ball spheres!)
 */
function createLumpyPuffGeo(baseR, seed, detail = 2) {
  const rand = createSeededRandom(seed);
  const geo = new THREE.IcosahedronGeometry(baseR, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.86 + 0.28 * Math.sin(x * 1.4 + seed) * Math.cos(y * 1.2 + seed * 0.5) * 0.5 + (rand() - 0.5) * 0.12;
    pos.setXYZ(i, x * n, y * n * 0.92, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a random dark organic subterranean rock blob (NO sharp rectangles!)
 */
function createOrganicRockBlob(rx, ry, rz, seed, detail = 2) {
  const rand = createSeededRandom(seed);
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const warp =
      0.78 +
      0.22 * Math.sin(x * 2.8 + seed) +
      0.18 * Math.cos(y * 3.2 - seed * 0.7) +
      0.16 * Math.sin(z * 2.5 + seed * 1.3) +
      (rand() - 0.5) * 0.1;
    pos.setXYZ(i, x * rx * warp, y * ry * warp, z * rz * warp);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-tier stylized cartoon pine tree (trunk + 3 overlapping tapered cones)
 */
function buildLayeredPine(rand, barkMat, foliageMat) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.4, 12), barkMat);
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  g.add(trunk);

  const tiers = [
    [1.6, 1.35, 1.85],
    [2.65, 1.05, 1.6],
    [3.55, 0.68, 1.35],
  ];
  tiers.forEach(([y, r, h]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), foliageMat);
    cone.position.y = y;
    cone.rotation.y = rand() * Math.PI;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  });
  return g;
}

/**
 * Scientific field seismograph tripod & alert beacon next to the Geologist
 */
function buildSeismographStation() {
  const g = new THREE.Group();
  const metalMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x3b4958, metalness: 0.72, roughness: 0.34 })
  );
  const yellowMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0xffc83d, roughness: 0.28, clearcoat: 0.8 })
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.6, 8), metalMat);
    leg.position.set(Math.cos(a) * 0.35, 0.75, Math.sin(a) * 0.35);
    leg.rotation.z = Math.cos(a) * 0.28;
    leg.rotation.x = -Math.sin(a) * 0.28;
    leg.castShadow = true;
    g.add(leg);
  }
  const box = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.42, 0.46, 3, 0.06), yellowMat);
  box.position.y = 1.55;
  box.castShadow = true;
  const solar = new THREE.Mesh(
    new RoundedBoxGeometry(0.75, 0.06, 0.52, 2, 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0x1a3e6b, metalness: 0.65, roughness: 0.2, clearcoat: 1.0 })
  );
  solar.position.set(0, 1.92, -0.05);
  solar.rotation.x = 0.38;
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), beaconMat);
  beacon.position.set(0.24, 1.84, 0.14);
  g.add(box, solar, beacon);
  g.userData = { beacon };
  return g;
}

export function buildVolcanoDiorama(scene, roughnessMap) {
  const rand = createSeededRandom(2026);
  const diorama = new THREE.Group();
  const strataTex = createClayStrataTexture(99);
  const meadowTex = createMeadowTexture(202);
  const rockTex = createVolcanoRockTexture(303);

  // --- 1. SOLID CAPPED STRATOVOLCANO CUTAWAY (Faces +Z straight toward camera!) ---
  const profile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(18.5, 0),
    new THREE.Vector2(15.2, 4.0),
    new THREE.Vector2(11.6, 8.6),
    new THREE.Vector2(7.6, 13.4),
    new THREE.Vector2(4.5, 17.4),
    new THREE.Vector2(2.7, 18.8),
    new THREE.Vector2(1.4, 17.2),
  ];
  // Back half shell facing +Z (phiStart = Math.PI/2, phiLength = Math.PI -> clean open cross-section on Z = 0!)
  const mountainGeo = new THREE.LatheGeometry(profile, 64, Math.PI * 0.5, Math.PI);
  const mountainMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0x6f5a52,
      map: rockTex,
      roughness: 0.78,
      roughnessMap,
      sheen: 0.22,
      side: THREE.DoubleSide,
    }),
    { groundHeight: 7.0, groundDarken: 0.18 }
  );
  const mountain = new THREE.Mesh(mountainGeo, mountainMat);
  mountain.castShadow = true;
  mountain.receiveShadow = true;
  diorama.add(mountain);

  // SOLID Geological Strata Cross-Section Wall (7 distinct thick sedimentary/volcanic layers!)
  const strataDefs = [
    [0, 3.2, 18.5, 15.8, 0x453b3a],
    [3.2, 6.2, 15.8, 13.4, 0x7a5c4f],
    [6.2, 9.2, 13.4, 11.0, 0x564844],
    [9.2, 12.2, 11.0, 8.6, 0x8d6958],
    [12.2, 14.8, 8.6, 6.5, 0x4c403e],
    [14.8, 17.2, 6.5, 4.6, 0x6e5950],
    [17.2, 18.8, 4.6, 2.7, 0xefeae3],
  ];
  strataDefs.forEach(([y0, y1, w0, w1, colorHex]) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w0, y0);
    sh.lineTo(w0, y0);
    sh.lineTo(w1, y1);
    sh.lineTo(-w1, y1);
    sh.closePath();
    const capGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
    const capMat = enhanceStylizedPBR(
      new THREE.MeshPhysicalMaterial({ color: colorHex, map: strataTex, roughness: 0.84, roughnessMap }),
      { groundHeight: 4.0, groundDarken: 0.14 }
    );
    const layer = new THREE.Mesh(capGeo, capMat);
    layer.position.z = -0.62;
    layer.receiveShadow = true;
    diorama.add(layer);
  });

  // Soft snow collar on exterior summit
  const snowProfile = [
    new THREE.Vector2(6.0, 15.0),
    new THREE.Vector2(4.55, 17.45),
    new THREE.Vector2(2.75, 18.88),
  ];
  const snowCap = new THREE.Mesh(
    new THREE.LatheGeometry(snowProfile, 64, Math.PI * 0.5, Math.PI),
    enhanceStylizedPBR(
      new THREE.MeshPhysicalMaterial({ color: 0xf4f2ee, roughness: 0.62, sheen: 0.42 }),
      { rimColor: new THREE.Color(0xc4e8ff), rimStrength: 0.52 }
    )
  );
  diorama.add(snowCap);

  // --- 2. ORGANIC DARK SUBTERRANEAN ROCK BLOBS (NO rectangular slabs!) ---
  const darkRockMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x2b2428, map: rockTex, roughness: 0.92, roughnessMap }),
    { rimColor: new THREE.Color(0x523b3b), rimStrength: 0.14 }
  );
  const deepRockMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x1e1920, roughness: 0.95 }),
    { rimColor: new THREE.Color(0x452d2d), rimStrength: 0.12 }
  );

  const underGroundGroup = new THREE.Group();
  const blobSpecs = [
    [-11.5, -5.8, -4.5, 9.8, 5.2, 6.8, 11],
    [11.8, -5.6, -4.2, 9.5, 5.0, 6.5, 22],
    [-16.5, -10.5, -3.5, 7.2, 4.4, 5.8, 33],
    [16.2, -10.8, -3.2, 7.4, 4.5, 5.6, 44],
    [-4.8, -14.8, -4.0, 8.2, 4.0, 5.5, 55],
    [5.6, -15.2, -3.8, 8.5, 4.2, 5.4, 66],
    [-11.2, -15.5, -2.5, 6.8, 3.6, 5.2, 77],
    [12.0, -15.0, -2.4, 6.4, 3.5, 5.0, 88],
    [0.0, -17.6, -4.8, 15.0, 4.5, 5.8, 99],
  ];
  blobSpecs.forEach(([x, y, z, rx, ry, rz, seed], i) => {
    const blob = new THREE.Mesh(
      createOrganicRockBlob(rx, ry, rz, 700 + seed, 2),
      i % 2 === 0 ? darkRockMat : deepRockMat
    );
    blob.position.set(x, y, z);
    underGroundGroup.add(blob);
  });

  // Subducting organic oceanic slab (irregular rock wedge grinding downward)
  const subductingSlab = new THREE.Mesh(createOrganicRockBlob(7.8, 2.2, 4.6, 912, 2), deepRockMat);
  subductingSlab.position.set(-8.2, -12.8, -1.8);
  subductingSlab.rotation.z = -0.48;
  underGroundGroup.add(subductingSlab);

  // Glowing Asthenosphere mantle blob behind rock cavern (hidden during calm opening!)
  const magmaMat = createStylizedMagmaMaterial();
  const mantleBackdrop = new THREE.Mesh(
    createOrganicRockBlob(19.5, 6.8, 2.2, 955, 2),
    magmaMat
  );
  mantleBackdrop.position.set(0, -14.6, -4.6);
  underGroundGroup.add(mantleBackdrop);
  diorama.add(underGroundGroup);

  // Scientific H₂O dehydration droplets rising from subducting slab into hot mantle wedge
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x5be7ff,
    emissive: 0x1ca3d4,
    emissiveIntensity: 1.3,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const h2oDrops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 16, 16), waterMat, 18);
  const h2oSeeds = Array.from({ length: 18 }, () => ({
    x: -7.5 + rand() * 6.5,
    y: -14.5 + rand() * 6.0,
    z: 0.8 + (rand() - 0.5) * 0.8,
    speed: 1.6 + rand() * 1.4,
  }));
  diorama.add(h2oDrops);

  // Glowing magma convection arrows underneath plates
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd24c });
  const convArrows = [];
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 9.5, -15.5, 1.6),
      new THREE.Vector3(side * 5.2, -13.8, 1.6),
      new THREE.Vector3(side * 2.0, -10.8, 1.6),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.14, 10, false), arrowMat);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 12), arrowMat);
    tip.position.set(side * 2.0, -10.8, 1.6);
    tip.rotation.z = side * 0.65;
    diorama.add(tube, tip);
    convArrows.push(tip);
  });

  // --- 3. MULTI-BRANCH MAGMA CHAMBER, CONDUIT, SIDE VENT & LAVA RIVERS ---
  const chamber = new THREE.Mesh(new THREE.SphereGeometry(5.6, 48, 36), magmaMat);
  chamber.scale.set(1.6, 0.72, 0.85);
  chamber.position.set(0, -9.2, 0.4);
  diorama.add(chamber);

  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -8.5, 0.35),
    new THREE.Vector3(-0.7, 0.0, 0.35),
    new THREE.Vector3(0.6, 9.5, 0.35),
    new THREE.Vector3(0, 18.4, 0.25),
  ]);
  const conduit = new THREE.Mesh(new THREE.TubeGeometry(conduitCurve, 48, 1.42, 24, false), magmaMat);
  diorama.add(conduit);

  // Branching magma dike & parasitic side vent (scientific realism!)
  const dikeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.4, 3.8, 0.35),
    new THREE.Vector3(4.5, 6.2, 0.35),
    new THREE.Vector3(8.2, 9.4, 0.35),
  ]);
  const dike = new THREE.Mesh(new THREE.TubeGeometry(dikeCurve, 24, 0.55, 14, false), magmaMat);
  diorama.add(dike);

  // Exterior branching DANGER LAVA rivers pouring down flanks (HIDDEN before blast!)
  const lavaRivers = [];
  const riverPaths = [
    [new THREE.Vector3(1.0, 18.0, 0.2), new THREE.Vector3(3.4, 15.0, 2.2), new THREE.Vector3(6.2, 11.2, 4.4), new THREE.Vector3(9.4, 7.0, 6.6), new THREE.Vector3(12.6, 1.4, 8.8)],
    [new THREE.Vector3(-1.2, 18.0, 0.2), new THREE.Vector3(-3.8, 14.8, 2.0), new THREE.Vector3(-6.8, 10.6, 4.0), new THREE.Vector3(-10.2, 6.2, 5.8), new THREE.Vector3(-13.2, 1.2, 7.6)],
    [new THREE.Vector3(0.0, 18.0, 0.5), new THREE.Vector3(0.6, 14.4, 2.6), new THREE.Vector3(-0.4, 9.8, 5.2), new THREE.Vector3(0.8, 5.2, 7.4), new THREE.Vector3(1.2, 0.8, 10.2)],
  ];
  riverPaths.forEach((pts) => {
    const lr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.78, 14, false), magmaMat);
    lr.visible = false;
    diorama.add(lr);
    lavaRivers.push(lr);
  });

  // Molten danger lava pool expanding around volcano base AFTER eruption
  const lavaPool = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.2, 0.35, 32), magmaMat);
  lavaPool.position.set(0, 0.14, 9.6);
  lavaPool.visible = false;
  diorama.add(lavaPool);

  // Summit lava dome (strictly HIDDEN until 11.2s — NO lava before blast!)
  const lavaDome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 32, 24), magmaMat);
  lavaDome.position.set(0, 18.0, 0.1);
  lavaDome.visible = false;
  diorama.add(lavaDome);

  // 48 Glossy rising gas bubbles inside conduit
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe484,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.5,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 16, 16), bubbleMat, 48);
  const bubbleSeeds = Array.from({ length: 48 }, () => ({
    x: (rand() - 0.5) * 1.6,
    y: -10 + rand() * 27,
    z: 0.8 + (rand() - 0.5) * 0.6,
    speed: 3.6 + rand() * 4.2,
    scale: 0.45 + rand() * 0.85,
  }));
  diorama.add(bubbles);

  // Practical warm magma PointLight (decay: 2)
  const magmaLight = new THREE.PointLight(0xff6b2b, 180, 44, 2);
  magmaLight.position.set(0, -6.5, 5.2);
  const craterLight = new THREE.PointLight(0xff842b, 0, 56, 2);
  craterLight.position.set(0, 21.0, 2.0);
  diorama.add(magmaLight, craterLight);

  // --- 4. LUSH SURROUNDINGS: TEXTURED MEADOW, ROLLING HILLS, LAYERED PINES, CAMP ---
  const ground = new THREE.Mesh(
    new THREE.CylinderGeometry(78, 78, 1.0, 64),
    enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: meadowTex, roughness: 0.88, roughnessMap }))
  );
  ground.position.set(0, -0.5, -24);
  ground.receiveShadow = true;
  diorama.add(ground);

  // Rolling distant cartoon hills enclosing horizon
  const hillMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x4b7851, roughness: 0.88, sheen: 0.25 }),
    { rimColor: new THREE.Color(0xdcf0ff), rimStrength: 0.25 }
  );
  [
    [-38, -58, 28, 14],
    [32, -62, 32, 16],
    [-4, -72, 40, 18],
    [-58, -32, 24, 11],
    [54, -36, 26, 12],
  ].forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(hr, 32, 24), hillMat);
    hill.scale.set(1.2, hh / hr, 0.9);
    hill.position.set(hx, -2.0, hz);
    diorama.add(hill);
  });

  // Layered multi-tier cartoon pines around volcano base & flanks
  const barkMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x523728, roughness: 0.9 }));
  const pineMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x346b47, roughness: 0.78, sheen: 0.3 }),
    { sssColor: new THREE.Color(0x8be67c), sssStrength: 0.26 }
  );
  for (let i = 0; i < 42; i++) {
    const ang = Math.PI + (i / 42) * Math.PI;
    const rad = 19.5 + (i % 4) * 5.2 + rand() * 3.0;
    const tree = buildLayeredPine(rand, barkMat, pineMat);
    tree.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    tree.scale.setScalar(0.8 + rand() * 0.7);
    diorama.add(tree);
  }

  // Ground boulders & tufted grass blades (InstancedMesh)
  const boulderMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x6b6360, map: rockTex, roughness: 0.85 }));
  const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.95, 1), boulderMat, 28);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 14 + rand() * 20;
    dummy.position.set(Math.cos(ang) * rad, 0.32, Math.sin(ang) * rad + 2);
    dummy.scale.set(0.6 + rand() * 1.1, 0.4 + rand() * 0.65, 0.6 + rand() * 1.1);
    dummy.rotation.set(rand(), rand(), rand());
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
  boulders.castShadow = true;
  diorama.add(boulders);

  const grassMat = new THREE.MeshPhysicalMaterial({ color: 0x6db058, roughness: 0.85 });
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.85, 5), grassMat, 300);
  for (let i = 0; i < 300; i++) {
    const gx = (rand() - 0.5) * 46;
    const gz = 3 + rand() * 24;
    dummy.position.set(gx, 0.36, gz);
    dummy.scale.setScalar(0.7 + rand() * 0.85);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI, (rand() - 0.5) * 0.25);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
  }
  diorama.add(grass);

  // Colorful wildflower blossoms scattered across the meadow
  const flowerColors = [0xffd84d, 0xff7b7b, 0x8ae2ff, 0xfcf6ee];
  const flowerGeo = new THREE.DodecahedronGeometry(0.18, 0);
  flowerColors.forEach((hex, fi) => {
    const fm = new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.65 });
    const inst = new THREE.InstancedMesh(flowerGeo, fm, 18);
    for (let i = 0; i < 18; i++) {
      const fx = (rand() - 0.5) * 32;
      const fz = 7 + rand() * 16;
      dummy.position.set(fx, 0.48, fz);
      dummy.scale.setScalar(0.75 + rand() * 0.55);
      dummy.rotation.set(rand(), rand(), rand());
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    diorama.add(inst);
  });

  // Small blue mountain pond in foreground left
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.4, 0.14, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x3b9ed6, roughness: 0.12, clearcoat: 1.0 })
  );
  pond.scale.set(1.3, 1.0, 0.78);
  pond.position.set(-7.6, 0.04, 15.2);
  diorama.add(pond);

  // Stylized cartoon wildlife: 3 Mountain Deer (calm -> fleeing on eruption!)
  const deerList = [];
  const deerBodyMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0xb57b4c, roughness: 0.8 }), { rimStrength: 0.12 });
  const antlerMat = new THREE.MeshPhysicalMaterial({ color: 0x5c3e26, roughness: 0.85 });
  const buildDeer = () => {
    const d = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.68, 1.55, 3, 0.2), deerBodyMat);
    body.position.y = 1.05;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.72, 10), deerBodyMat);
    neck.position.set(0, 1.52, 0.65);
    neck.rotation.x = 0.35;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), deerBodyMat);
    head.scale.set(0.9, 0.88, 1.25);
    head.position.set(0, 1.88, 0.86);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0xf4f0e8 }));
    tail.position.set(0, 1.2, -0.82);
    const antL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.48, 6), antlerMat);
    antL.position.set(-0.16, 2.22, 0.82);
    antL.rotation.z = 0.35;
    const antR = antL.clone();
    antR.position.x = 0.16;
    antR.rotation.z = -0.35;
    const legs = [];
    for (const [lx, lz] of [[-0.26, 0.52], [0.26, 0.52], [-0.26, -0.52], [0.26, -0.52]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.9, 8), deerBodyMat);
      leg.position.set(lx, 0.45, lz);
      d.add(leg);
      legs.push(leg);
    }
    d.add(body, neck, head, tail, antL, antR);
    d.userData = { legs };
    return d;
  };
  [
    [-8.5, 11.2, 0.9, -1],
    [-4.2, 13.6, 0.72, -1],
    [7.4, 10.6, 0.95, 1],
  ].forEach(([dx, dz, ry, fleeDir], idx) => {
    const deer = buildDeer();
    deer.position.set(dx, 0, dz);
    deer.rotation.y = ry;
    deer.userData.baseX = dx;
    deer.userData.baseZ = dz;
    deer.userData.fleeDir = fleeDir;
    deer.userData.phase = idx * 1.4;
    diorama.add(deer);
    deerList.push(deer);
  });

  // 2 Fluffy Cartoon Bunnies hopping gently near the pond
  const bunnies = [];
  const bunnyMat = new THREE.MeshPhysicalMaterial({ color: 0xeee6dc, roughness: 0.9 });
  [[-3.2, 16.5], [-5.2, 14.8]].forEach(([bx, bz], i) => {
    const bn = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), bunnyMat);
    bBody.position.y = 0.28;
    const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), bunnyMat);
    bHead.position.set(0, 0.56, 0.16);
    const eL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 6, 8), bunnyMat);
    eL.position.set(-0.09, 0.82, 0.12);
    const eR = eL.clone();
    eR.position.x = 0.09;
    bn.add(bBody, bHead, eL, eR);
    bn.position.set(bx, 0, bz);
    bn.userData = { baseX: bx, baseZ: bz, phase: i * 2.1 };
    diorama.add(bn);
    bunnies.push(bn);
  });

  // 6 Animated soaring birds circling summit (scatter on eruption!)
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x262936 });
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const wL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.28), birdMat);
    wL.position.x = -0.45;
    const wR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.28), birdMat);
    wR.position.x = 0.45;
    bg.add(wL, wR);
    bg.userData = { radius: 9.5 + i * 2.4, height: 22.0 + (i % 3) * 3.0, phase: i * 1.05, wL, wR };
    diorama.add(bg);
    birds.push(bg);
  }

  // Field camp seismograph station + wooden crate right next to the Geologist
  const seismo = buildSeismographStation();
  seismo.position.set(-0.4, 0, 14.0);
  seismo.rotation.y = 0.22;
  const crate = new THREE.Mesh(
    new RoundedBoxGeometry(1.1, 0.78, 0.85, 3, 0.08),
    enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x9c6d41, roughness: 0.82 }), { rimStrength: 0.1 })
  );
  crate.position.set(4.5, 0.39, 14.2);
  crate.rotation.y = -0.35;
  crate.castShadow = true;
  diorama.add(seismo, crate);

  // --- 5. REALISTIC PLINIAN ERUPTION: BILLOWING MUSHROOM PLUME + 120 BALLISTIC BOMBS + LIGHTNING ---
  const ashMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x45404e, roughness: 0.94, sheen: 0.55, sheenColor: new THREE.Color(0xffb48a) }),
    { rimColor: new THREE.Color(0xff9c59), rimStrength: 0.65 }
  );
  const ashPuffs = [];
  for (let i = 0; i < 28; i++) {
    const isAnvil = i >= 16;
    const puff = new THREE.Mesh(createLumpyPuffGeo(isAnvil ? 3.2 + rand() * 1.4 : 2.1 + rand() * 1.1, 500 + i), ashMat);
    const a = (i / 12) * Math.PI * 2;
    const baseY = isAnvil ? 31.0 + rand() * 5.0 : 19.0 + i * 0.9;
    const targetX = isAnvil ? Math.cos(a) * (6.5 + rand() * 6.5) : (rand() - 0.5) * 3.8;
    const targetZ = isAnvil ? Math.sin(a) * (4.5 + rand() * 4.5) : (rand() - 0.5) * 2.8;
    puff.scale.setScalar(0.001);
    diorama.add(puff);
    ashPuffs.push({ mesh: puff, baseY, targetX, targetZ, idx: i, isAnvil });
  }

  // Pyroclastic surge ring rolling radially outward from crater
  const surgeRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 1.35, 16, 40),
    ashMat
  );
  surgeRing.rotation.x = Math.PI / 2;
  surgeRing.position.set(0, 18.6, 0.2);
  surgeRing.visible = false;
  diorama.add(surgeRing);

  // 120 Ballistic Glowing Lava Bombs (deterministic parabolic gravity physics!)
  const bombCount = 120;
  const bombMat = new THREE.MeshPhysicalMaterial({
    color: 0xffb347,
    emissive: 0xff4d0a,
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });
  const lavaBombs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.36, 0), bombMat, bombCount);
  const bombSeeds = Array.from({ length: bombCount }, () => {
    const a = rand() * Math.PI * 2;
    const spd = 4.5 + rand() * 13.5;
    return {
      delay: rand() * 4.8,
      vx: Math.cos(a) * spd,
      vy: 14.0 + rand() * 15.0,
      vz: Math.sin(a) * spd * 0.72,
      rot: rand() * 6,
      sc: 0.55 + rand() * 1.15,
    };
  });
  diorama.add(lavaBombs);

  // Volcanic Lightning Bolts flashing inside the ash plume!
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xbef5ff });
  const boltCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.5, 31.5, 1.4),
    new THREE.Vector3(-0.6, 27.8, 1.8),
    new THREE.Vector3(-3.2, 24.4, 1.5),
    new THREE.Vector3(-1.4, 21.0, 1.6),
  ]);
  const bolt1 = new THREE.Mesh(new THREE.TubeGeometry(boltCurve, 16, 0.14, 6, false), boltMat);
  bolt1.visible = false;
  const bolt2 = bolt1.clone();
  bolt2.scale.x = -1;
  bolt2.position.set(3.2, 1.8, 0.2);
  bolt2.visible = false;
  diorama.add(bolt1, bolt2);

  // 220 Drifting Falling Ash Flakes & Embers
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffd18c });
  const embers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11, 0), emberMat, 220);
  const emberSeeds = Array.from({ length: 220 }, () => ({
    x: (rand() - 0.5) * 44,
    y: rand() * 38,
    z: (rand() - 0.5) * 26 + 4,
    speed: 1.5 + rand() * 2.8,
  }));
  diorama.add(embers);

  // --- 6. BACKGROUND SOFT LUMPY CLOUDS ---
  const cloudMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0xfaf6f0, roughness: 0.85, sheen: 0.4 }),
    { rimColor: new THREE.Color(0xffdfb8), rimStrength: 0.35 }
  );
  const clouds = new THREE.Group();
  [
    [-26, 30, -44],
    [24, 34, -50],
    [0, 38, -58],
  ].forEach(([cx, cy, cz], ci) => {
    const cGroup = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Mesh(createLumpyPuffGeo(2.8 + (k === 2 ? 1.2 : 0), 800 + ci * 10 + k, 1), cloudMat);
      s.position.set((k - 2) * 2.2, Math.sin(k) * 0.7, (k % 2) * 0.6);
      cGroup.add(s);
    }
    cGroup.position.set(cx, cy, cz);
    clouds.add(cGroup);
  });
  diorama.add(clouds);

  scene.add(diorama);

  function update(t) {
    magmaMat.uniforms.uTime.value = t;
    magmaMat.uniforms.uCooling.value = smoothstep(20.5, 23.8, t);

    // STRICTLY NO LAVA visible at the start (0.0 - 3.5s)!
    const showUndergroundScience = t >= 3.5;
    chamber.visible = showUndergroundScience;
    conduit.visible = showUndergroundScience;
    dike.visible = showUndergroundScience;
    bubbles.visible = showUndergroundScience;
    mantleBackdrop.visible = showUndergroundScience;
    h2oDrops.visible = t >= 3.5 && t < 12.5;
    convArrows.forEach((tip) => { tip.visible = t >= 3.5 && t < 12.5; });

    // Seismograph alert beacon blinks faster as pressure builds
    const blinkHz = t >= 10.0 ? 12 : t >= 4.0 ? 5 : 2;
    seismo.userData.beacon.visible = Math.floor(t * blinkHz) % 2 === 0;

    // Subducting plate grinds & H₂O bubbles dehydrate into molten magma wedge
    const grind = smoothstep(3.5, 8.0, t);
    subductingSlab.position.x = -8.2 + grind * 2.1;
    subductingSlab.position.y = -12.8 - grind * 1.4;

    for (let i = 0; i < 18; i++) {
      const w = h2oSeeds[i];
      const wy = -14.5 + ((w.y + 14.5 + t * w.speed) % 6.5);
      dummy.position.set(w.x + Math.sin(t * 3 + i) * 0.25, wy, w.z);
      dummy.scale.setScalar(0.7 + Math.sin(t * 5 + i) * 0.2);
      dummy.updateMatrix();
      h2oDrops.setMatrixAt(i, dummy.matrix);
    }
    h2oDrops.instanceMatrix.needsUpdate = true;

    convArrows.forEach((tip, i) => {
      const pulse = 1.0 + Math.sin(t * 6 + i * 2) * 0.18;
      tip.scale.setScalar(pulse);
    });

    // Summit magma dome STRICTLY HIDDEN until right before eruption (no lava before blast!)
    const showDome = t >= 11.2;
    lavaDome.visible = showDome;
    if (showDome) {
      const swell = smoothstep(11.2, 12.45, t) * (1.0 - smoothstep(12.5, 13.8, t));
      lavaDome.scale.set(0.6 + swell * 0.85, 0.45 + swell * 0.9, 0.6 + swell * 0.85);
    }

    // Keep magma light OFF in peaceful opening shot, flare dramatically on eruption!
    magmaLight.intensity = t < 3.5 ? 0 : t < 12.5 ? 165 : 240;

    // Rising bouncy gas bubbles
    for (let i = 0; i < 48; i++) {
      const b = bubbleSeeds[i];
      const y = -10 + ((b.y + 10 + t * b.speed) % 27);
      dummy.position.set(b.x + Math.sin(t * 3.5 + i) * 0.2, y, b.z);
      dummy.scale.setScalar(b.scale * (0.85 + Math.sin(t * 6 + i) * 0.15));
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;

    // Animate frightened wildlife: calm graze -> TURN & SPRINT hard away from lava!
    const fleeU = smoothstep(12.5, 17.5, t);
    const isRunning = fleeU > 0.02;
    deerList.forEach((deer) => {
      const ud = deer.userData;
      deer.position.x = ud.baseX + fleeU * 26.0 * ud.fleeDir;
      deer.position.z = ud.baseZ + fleeU * 5.0;
      deer.rotation.y = isRunning ? (ud.fleeDir > 0 ? Math.PI * 0.45 : -Math.PI * 0.45) : 0.85;
      deer.position.y = Math.abs(Math.sin(t * (isRunning ? 15.0 : 2.0) + ud.phase)) * (isRunning ? 0.82 : 0.04);
      ud.legs.forEach((leg, li) => {
        leg.rotation.x = Math.sin(t * (isRunning ? 16.0 : 2.2) + ud.phase + li * 1.6) * (isRunning ? 0.92 : 0.06);
      });
    });
    bunnies.forEach((bn) => {
      const ud = bn.userData;
      bn.rotation.y = isRunning ? -Math.PI * 0.48 : 0.35;
      bn.position.y = Math.abs(Math.sin(t * (isRunning ? 12.0 : 4.5) + ud.phase)) * (isRunning ? 0.72 : 0.25);
      bn.position.x = ud.baseX - fleeU * 18.0;
    });
    birds.forEach((bg) => {
      const ud = bg.userData;
      const a = t * 0.65 + ud.phase;
      const scatter = fleeU * 28.0;
      bg.position.set(
        Math.cos(a) * (ud.radius + scatter),
        ud.height + scatter * 0.45 + Math.sin(a * 2.0) * 1.2,
        Math.sin(a) * (ud.radius + scatter) * 0.55
      );
      bg.rotation.y = -a;
      const flap = Math.sin(t * (isRunning ? 22.0 : 14.0) + ud.phase) * 0.52;
      ud.wL.rotation.z = flap;
      ud.wR.rotation.z = -flap;
    });

    // DANGER LAVA rivers & pooling base lake STRICTLY appear AFTER the blast (t >= 12.55s)
    const riverProg = smoothstep(12.55, 17.8, t);
    lavaRivers.forEach((lr) => {
      lr.visible = riverProg > 0.01;
      if (lr.visible) lr.scale.setScalar(riverProg);
    });
    lavaPool.visible = t >= 14.2;
    if (lavaPool.visible) {
      const poolS = smoothstep(14.2, 20.0, t);
      lavaPool.scale.set(0.35 + poolS * 1.0, 1.0, 0.35 + poolS * 0.85);
    }

    // Plinian eruption plume + mushrooming anvil cloud
    const eruptT = Math.max(0, t - 12.5);
    craterLight.intensity = t >= 12.5 ? (210 + Math.sin(t * 28) * 60) * (1 - smoothstep(20.5, 24.0, t) * 0.65) : 0;

    ashPuffs.forEach((p) => {
      const pop = springStep(t, 12.5 + p.idx * 0.06, 115, 13);
      const spread = smoothstep(0, 4.5, eruptT);
      const fade = 1.0 - smoothstep(21.0, 24.0, t) * 0.35;
      p.mesh.scale.setScalar(Math.max(0.001, pop * fade));
      p.mesh.position.set(
        p.targetX * spread,
        p.baseY + (p.isAnvil ? Math.sin(t * 1.4 + p.idx) * 0.8 : eruptT * 0.9),
        p.targetZ * spread
      );
      p.mesh.rotation.y = t * 0.15 + p.idx;
    });

    // Pyroclastic surge ring expanding radially outward down flanks
    const surgeU = smoothstep(12.5, 16.5, t);
    surgeRing.visible = t >= 12.5 && t < 18.5;
    if (surgeRing.visible) {
      surgeRing.scale.set(1 + surgeU * 5.8, 1 + surgeU * 5.8, 1 + surgeU * 1.8);
      surgeRing.position.y = 18.6 - surgeU * 11.5;
    }

    // 120 Ballistic glowing lava bombs flying in parabolic arcs!
    for (let i = 0; i < bombCount; i++) {
      const b = bombSeeds[i];
      const bt = t - (12.5 + b.delay);
      if (bt <= 0 || bt > 5.5) {
        dummy.scale.setScalar(0.001);
        dummy.position.set(0, -100, 0);
      } else {
        const y = 18.6 + b.vy * bt - 4.9 * bt * bt;
        if (y < 0.2) {
          dummy.scale.setScalar(0.001);
          dummy.position.set(0, -100, 0);
        } else {
          dummy.position.set(b.vx * bt, y, b.vz * bt);
          dummy.rotation.set(b.rot + bt * 5, b.rot + bt * 4, 0);
          dummy.scale.setScalar(b.sc);
        }
      }
      dummy.updateMatrix();
      lavaBombs.setMatrixAt(i, dummy.matrix);
    }
    lavaBombs.instanceMatrix.needsUpdate = true;

    // Volcanic lightning snaps during peak eruption
    const lt = Math.sin(t * 23.0) * Math.cos(t * 37.0);
    bolt1.visible = t >= 13.0 && t < 17.5 && lt > 0.72;
    bolt2.visible = t >= 13.6 && t < 18.0 && lt < -0.74;

    // Drifting ash flakes / embers
    const showEmbers = t >= 12.6;
    embers.visible = showEmbers;
    if (showEmbers) {
      for (let i = 0; i < 220; i++) {
        const e = emberSeeds[i];
        const ey = 38 - (((38 - e.y) + eruptT * e.speed) % 38);
        dummy.position.set(e.x + Math.sin(t * 1.4 + i) * 1.4, ey, e.z);
        dummy.scale.setScalar(0.7 + Math.sin(t * 7 + i) * 0.3);
        dummy.updateMatrix();
        embers.setMatrixAt(i, dummy.matrix);
      }
      embers.instanceMatrix.needsUpdate = true;
    }

    clouds.position.x = Math.sin(t * 0.12) * 3.0;
  }

  return { diorama, update };
}
