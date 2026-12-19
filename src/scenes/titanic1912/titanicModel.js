import * as THREE from 'three';
import { mulberry32, lerp } from './motionMath.js';
import {
  createHullTexture,
  createWoodDeckTexture,
  createTitanicNameTexture,
  createRustTexture,
} from './textures.js';

export function buildVoxelTitanic() {
  const shipRoot = new THREE.Group();
  const bowGroup = new THREE.Group();
  const sternGroup = new THREE.Group();
  shipRoot.add(bowGroup, sternGroup);

  const rand = mulberry32(19120414);
  const hullTex = createHullTexture();
  const deckTex = createWoodDeckTexture();
  const rustTex = createRustTexture();
  const nameTexClean = createTitanicNameTexture(false);
  const nameTexRusted = createTitanicNameTexture(true);

  // Textured Voxel Materials
  const hullBlackMat = new THREE.MeshStandardMaterial({
    map: hullTex,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.24,
  });
  const hullRedMat = new THREE.MeshStandardMaterial({ color: 0x7c1f24, roughness: 0.78, metalness: 0.12 });
  const stripeGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.35,
    metalness: 0.75,
    emissive: new THREE.Color(0x6b4f12),
    emissiveIntensity: 0.25,
  });
  const rustMat = new THREE.MeshStandardMaterial({ map: rustTex, roughness: 0.94, metalness: 0.08 });
  const rustDarkMat = new THREE.MeshStandardMaterial({ map: rustTex, color: 0x6f5544, roughness: 0.97, metalness: 0.05 });
  const deckWhiteMat = new THREE.MeshStandardMaterial({ color: 0xece8dc, roughness: 0.68 });
  const deckWoodMat = new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.82 });
  const funnelOchreMat = new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.58 });
  const funnelTopMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.85 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xc29863, roughness: 0.76 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x526072, roughness: 0.75, metalness: 0.45 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.25 });

  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: new THREE.Color(0xffca5a),
    emissiveIntensity: 1.4,
    roughness: 0.2,
    metalness: 0.1,
  });

  const portholeMat = new THREE.MeshStandardMaterial({
    color: 0xffe07d,
    emissive: new THREE.Color(0xffc845),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const mastheadLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: new THREE.Color(0xffe599),
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });

  const navStarboardMat = new THREE.MeshStandardMaterial({
    color: 0x38ef7d,
    emissive: new THREE.Color(0x22c55e),
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });

  const navPortMat = new THREE.MeshStandardMaterial({
    color: 0xff4d5a,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });

  const namePlateMat = new THREE.MeshStandardMaterial({
    map: nameTexClean,
    emissiveMap: nameTexClean,
    emissive: new THREE.Color(0xffd275),
    emissiveIntensity: 0.7,
    roughness: 0.35,
    metalness: 0.45,
  });

  const breachMat = new THREE.MeshStandardMaterial({
    color: 0xff2a3c,
    emissive: new THREE.Color(0xff1a2b),
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.0,
    roughness: 0.3,
  });

  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    transparent: true,
    opacity: 0.42,
    roughness: 1.0,
    depthWrite: false,
  });

  function addBox(parent, w, h, d, x, y, z, mat) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addCable(parent, x1, y1, z1, x2, y2, z2) {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dist = p1.distanceTo(p2);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, dist, 6), cableMat);
    cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    parent.add(cyl);
    return cyl;
  }

  // =========================================================
  // BOW HALF (x: 0 to +9.6)
  // =========================================================
  addBox(bowGroup, 7.2, 1.1, 2.2, 3.6, -0.55, 0, hullRedMat);
  addBox(bowGroup, 7.6, 1.4, 2.25, 3.8, 0.7, 0, hullBlackMat);
  addBox(bowGroup, 7.65, 0.09, 2.29, 3.8, 1.32, 0, stripeGoldMat);

  // Tapered voxel prow steps
  addBox(bowGroup, 1.4, 1.1, 1.6, 7.8, -0.55, 0, hullRedMat);
  addBox(bowGroup, 1.6, 1.45, 1.65, 8.1, 0.72, 0, hullBlackMat);
  addBox(bowGroup, 1.0, 1.0, 0.9, 8.8, -0.5, 0, hullRedMat);
  addBox(bowGroup, 1.1, 1.5, 0.95, 9.1, 0.75, 0, hullBlackMat);
  addBox(bowGroup, 0.5, 1.5, 0.4, 9.65, 0.78, 0, hullBlackMat);

  // Iconic GOLD "TITANIC" Nameplates on Starboard & Port Bow
  const plateGeo = new THREE.PlaneGeometry(2.65, 0.62);
  const namePlateStbd = new THREE.Mesh(plateGeo, namePlateMat);
  namePlateStbd.position.set(6.2, 0.95, 1.16);
  const namePlatePort = new THREE.Mesh(plateGeo, namePlateMat);
  namePlatePort.position.set(6.2, 0.95, -1.16);
  namePlatePort.rotation.y = Math.PI;
  bowGroup.add(namePlateStbd, namePlatePort);

  // Foredeck wood & white forecastle + railings
  addBox(bowGroup, 7.4, 0.2, 2.15, 3.7, 1.45, 0, deckWoodMat);
  addBox(bowGroup, 2.6, 0.45, 1.85, 7.6, 1.65, 0, deckWhiteMat);
  addBox(bowGroup, 7.2, 0.08, 0.05, 3.6, 1.68, 1.06, railMat);
  addBox(bowGroup, 7.2, 0.08, 0.05, 3.6, 1.68, -1.06, railMat);

  // Twin Anchors & Hawsepipes + Forward Cargo Crane
  addBox(bowGroup, 0.22, 0.42, 0.14, 8.55, 0.98, 0.92, cableMat);
  addBox(bowGroup, 0.36, 0.12, 0.14, 8.55, 0.78, 0.92, cableMat);
  addBox(bowGroup, 0.22, 0.42, 0.14, 8.55, 0.98, -0.92, cableMat);
  addBox(bowGroup, 0.36, 0.12, 0.14, 8.55, 0.78, -0.92, cableMat);
  addBox(bowGroup, 0.16, 0.95, 0.16, 7.1, 2.3, 0.45, deckWhiteMat);
  addCable(bowGroup, 7.1, 2.75, 0.45, 8.0, 2.45, 0.45);

  // White Superstructure (A, B, C Decks + Bridge + Grand Staircase Skylight Dome)
  addBox(bowGroup, 5.6, 0.85, 1.95, 2.8, 1.95, 0, deckWhiteMat);
  addBox(bowGroup, 4.8, 0.65, 1.75, 2.4, 2.65, 0, deckWhiteMat);
  addBox(bowGroup, 1.1, 0.45, 2.35, 4.6, 3.15, 0, deckWhiteMat); // Navigation Bridge wings
  addBox(bowGroup, 0.82, 0.18, 0.82, 2.75, 3.06, 0, domeMat); // Grand staircase glowing glass dome

  // Navigation running lights on bridge wings
  addBox(bowGroup, 0.16, 0.16, 0.16, 4.75, 3.25, 1.22, navStarboardMat);
  addBox(bowGroup, 0.16, 0.16, 0.16, 4.75, 3.25, -1.22, navPortMat);

  // Forward Mast + Crow's Nest + Masthead Light + Rigging Stays
  addBox(bowGroup, 0.16, 4.4, 0.16, 6.2, 3.6, 0, mastMat);
  addBox(bowGroup, 0.4, 0.28, 0.4, 6.28, 4.2, 0, deckWhiteMat);
  addBox(bowGroup, 0.18, 0.18, 0.18, 6.2, 5.88, 0, mastheadLightMat);
  addCable(bowGroup, 6.2, 5.75, 0, 9.45, 1.55, 0);
  addCable(bowGroup, 6.2, 5.75, 0, 3.85, 4.85, 0);

  // Compartments Breach Overlay (Starboard underwater bow)
  const breachGlow = addBox(bowGroup, 3.8, 0.95, 2.38, 6.0, -0.45, 0, breachMat);

  // Practical warm light above bow superstructure & pulsing breach alarm light
  const bowDeckLight = new THREE.PointLight(0xffcb66, 7.2, 16, 1.5);
  bowDeckLight.position.set(3.2, 3.8, 2.2);
  bowGroup.add(bowDeckLight);

  const bowNameSpot = new THREE.PointLight(0xffe09c, 6.0, 8, 1.6);
  bowNameSpot.position.set(6.4, 1.4, 3.1);
  bowGroup.add(bowNameSpot);

  const breachLight = new THREE.PointLight(0xff2438, 0, 12, 1.5);
  breachLight.position.set(6.1, -0.4, 2.4);
  bowGroup.add(breachLight);

  // =========================================================
  // STERN HALF (x: -9.5 to 0)
  // =========================================================
  addBox(sternGroup, 7.2, 1.1, 2.2, -3.6, -0.55, 0, hullRedMat);
  addBox(sternGroup, 7.6, 1.4, 2.25, -3.8, 0.7, 0, hullBlackMat);
  addBox(sternGroup, 7.65, 0.09, 2.29, -3.8, 1.32, 0, stripeGoldMat);

  // Tapered voxel stern + rudder + brass twin propellers
  addBox(sternGroup, 1.6, 1.1, 1.65, -7.8, -0.55, 0, hullRedMat);
  addBox(sternGroup, 1.8, 1.4, 1.75, -8.1, 0.7, 0, hullBlackMat);
  addBox(sternGroup, 0.9, 1.35, 1.15, -9.1, 0.68, 0, hullBlackMat);
  addBox(sternGroup, 0.45, 0.9, 0.16, -8.85, -0.65, 0, hullRedMat);
  const propL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 6), brassMat);
  propL.rotation.z = Math.PI / 2;
  propL.position.set(-8.65, -0.82, 0.56);
  const propR = propL.clone();
  propR.position.z = -0.56;
  sternGroup.add(propL, propR);

  // Aft deck & superstructure + railings
  addBox(sternGroup, 7.4, 0.2, 2.15, -3.7, 1.45, 0, deckWoodMat);
  addBox(sternGroup, 5.4, 0.85, 1.95, -2.7, 1.95, 0, deckWhiteMat);
  addBox(sternGroup, 4.4, 0.65, 1.75, -2.2, 2.65, 0, deckWhiteMat);
  addBox(sternGroup, 2.2, 0.45, 1.8, -7.8, 1.65, 0, deckWhiteMat); // Poop deck
  addBox(sternGroup, 7.2, 0.08, 0.05, -3.6, 1.68, 1.06, railMat);
  addBox(sternGroup, 7.2, 0.08, 0.05, -3.6, 1.68, -1.06, railMat);

  // Aft Mast + Rear Masthead Light + Rigging Stays
  addBox(sternGroup, 0.16, 4.1, 0.16, -6.4, 3.45, 0, mastMat);
  addBox(sternGroup, 0.16, 0.16, 0.16, -6.4, 5.58, 0, mastheadLightMat);
  addCable(sternGroup, -6.4, 5.45, 0, -9.2, 1.45, 0);
  addCable(sternGroup, -6.4, 5.45, 0, -1.4, 4.85, 0);

  // Practical warm light above stern superstructure
  const sternDeckLight = new THREE.PointLight(0xffc966, 6.2, 15, 1.5);
  sternDeckLight.position.set(-3.0, 3.6, 2.2);
  sternGroup.add(sternDeckLight);

  // =========================================================
  // 4 ICONIC FUNNELS (3 on Bow, 1 on Stern for realistic split)
  // =========================================================
  const activeFunnelPositions = [];
  function addFunnel(parent, x, emitsSmoke) {
    const fGroup = new THREE.Group();
    fGroup.position.set(x, 3.1, 0);
    fGroup.rotation.z = 0.14;
    addBox(fGroup, 0.72, 1.65, 0.62, 0, 0.82, 0, funnelOchreMat);
    addBox(fGroup, 0.74, 0.45, 0.64, 0, 1.85, 0, funnelTopMat);
    // Thin steam whistle pipe on front of funnel
    addBox(fGroup, 0.06, 1.4, 0.06, 0.39, 0.9, 0, brassMat);
    parent.add(fGroup);
    if (emitsSmoke) activeFunnelPositions.push(x);
    return fGroup;
  }
  addFunnel(bowGroup, 3.5, true);
  addFunnel(bowGroup, 1.8, true);
  addFunnel(bowGroup, 0.45, true);
  addFunnel(sternGroup, -1.35, false);

  // Coal Smoke Puffs trailing from Funnels 1–3
  const puffsPerFunnel = 8;
  const smokeGeo = new THREE.BoxGeometry(0.55, 0.45, 0.52);
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, activeFunnelPositions.length * puffsPerFunnel);
  const smokeDummy = new THREE.Object3D();
  const smokeSeeds = [];
  for (let fi = 0; fi < activeFunnelPositions.length; fi++) {
    for (let pi = 0; pi < puffsPerFunnel; pi++) {
      smokeSeeds.push({
        fx: activeFunnelPositions[fi] - 0.25,
        phase: pi / puffsPerFunnel + rand() * 0.08,
        driftZ: (rand() - 0.5) * 0.8,
        size: 0.75 + rand() * 0.6,
      });
    }
  }
  bowGroup.add(smokeInst);

  function updateSmoke(t, intensity = 1.0) {
    if (intensity <= 0.01) {
      smokeInst.visible = false;
      return;
    }
    smokeInst.visible = true;
    smokeMat.opacity = 0.36 * intensity;
    for (let i = 0; i < smokeSeeds.length; i++) {
      const s = smokeSeeds[i];
      const age = (s.phase + t * 0.42) % 1.0;
      const sx = s.fx - age * 4.2;
      const sy = 5.15 + age * 2.5 + Math.sin(t * 2.0 + i) * 0.14;
      const sz = s.driftZ * age * 1.4;
      const sc = s.size * (0.55 + age * 1.65) * (1.0 - Math.max(0, age - 0.78) * 3.2);
      smokeDummy.position.set(sx, sy, sz);
      smokeDummy.rotation.set(age * 0.6, age * 1.1, -age * 0.3);
      smokeDummy.scale.set(Math.max(0.01, sc), Math.max(0.01, sc * 0.85), Math.max(0.01, sc));
      smokeDummy.updateMatrix();
      smokeInst.setMatrixAt(i, smokeDummy.matrix);
    }
    smokeInst.instanceMatrix.needsUpdate = true;
  }

  // =========================================================
  // GLOWING PORTHOLES (Instanced per half)
  // =========================================================
  function buildPortholes(parent, xStart, xEnd) {
    const positions = [];
    for (let x = xStart; x <= xEnd; x += 0.52) {
      positions.push([x, 1.05, 1.15], [x, 1.05, -1.15]);
      if (Math.abs(x) < 5.2) {
        positions.push([x, 1.95, 1.0], [x, 1.95, -1.0]);
        positions.push([x, 2.65, 0.9], [x, 2.65, -0.9]);
      }
    }
    const geo = new THREE.BoxGeometry(0.18, 0.16, 0.08);
    const inst = new THREE.InstancedMesh(geo, portholeMat, positions.length);
    const dummy = new THREE.Object3D();
    positions.forEach((p, i) => {
      dummy.position.set(p[0], p[1], p[2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    parent.add(inst);
    return inst;
  }
  buildPortholes(bowGroup, 0.3, 4.7);
  buildPortholes(sternGroup, -7.2, -0.3);

  // =========================================================
  // MULTI-PART DECK PASSENGERS (Bodies + Heads for readable silhouettes)
  // =========================================================
  function buildPassengers(parent, xMin, xMax, count) {
    const bodyGeo = new THREE.BoxGeometry(0.13, 0.24, 0.11);
    const headGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf2e9dc, roughness: 0.8 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf2c9a8, roughness: 0.7 });
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, count);
    const heads = new THREE.InstancedMesh(headGeo, headMat, count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0xdedbd2, 0x2c3556, 0x7b1e3a, 0x1b4332, 0xe07a5f, 0xf2cc8f];
    for (let i = 0; i < count; i++) {
      const px = lerp(xMin, xMax, rand());
      const pz = (rand() > 0.5 ? 1 : -1) * (0.7 + rand() * 0.28);
      const py = Math.abs(px) < 4.5 ? 3.1 : 1.66;
      dummy.position.set(px, py, pz);
      dummy.updateMatrix();
      bodies.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[Math.floor(rand() * palette.length)]);
      bodies.setColorAt(i, color);

      dummy.position.set(px, py + 0.17, pz);
      dummy.updateMatrix();
      heads.setMatrixAt(i, dummy.matrix);
    }
    parent.add(bodies, heads);
  }
  buildPassengers(bowGroup, 0.2, 6.8, 52);
  buildPassengers(sternGroup, -7.2, -0.2, 64);

  // =========================================================
  // LIFEBOATS + DAVIT CABLES (Lowering during evacuation)
  // =========================================================
  const lifeboats = [];
  const boatXPositions = [2.6, 1.2, -0.8, -2.5];
  const boatMat = new THREE.MeshStandardMaterial({ color: 0xf7f5eb, roughness: 0.68 });
  boatXPositions.forEach((bx) => {
    const boat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.3), boatMat);
    boat.position.set(bx, 3.05, 1.18);
    boat.castShadow = true;
    shipRoot.add(boat);

    const cableLeft = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.0, 0.03), cableMat);
    const cableRight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.0, 0.03), cableMat);
    cableLeft.visible = false;
    cableRight.visible = false;
    shipRoot.add(cableLeft, cableRight);

    lifeboats.push({ mesh: boat, cableLeft, cableRight, baseX: bx, baseY: 3.05, baseZ: 1.18 });
  });

  // Switch bow to rusted seabed silhouette
  function setRustedMode(isRusted) {
    namePlateMat.map = isRusted ? nameTexRusted : nameTexClean;
    namePlateMat.emissiveIntensity = isRusted ? 0.12 : 0.72;
    namePlateMat.needsUpdate = true;

    let idx = 0;
    bowGroup.traverse((child) => {
      if (
        child.isMesh &&
        child !== breachGlow &&
        child !== smokeInst &&
        child !== namePlateStbd &&
        child !== namePlatePort
      ) {
        if (!child.userData.origMat) child.userData.origMat = child.material;
        child.material = isRusted ? (idx % 3 === 0 ? rustDarkMat : rustMat) : child.userData.origMat;
        idx += 1;
      }
    });
  }

  return {
    shipRoot,
    bowGroup,
    sternGroup,
    portholeMat,
    mastheadLightMat,
    navStarboardMat,
    navPortMat,
    domeMat,
    breachMat,
    bowDeckLight,
    bowNameSpot,
    sternDeckLight,
    breachLight,
    lifeboats,
    updateSmoke,
    setRustedMode,
  };
}
