import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { enhanceStylizedPBR, createRocketExhaustMaterial } from '../shaders/stylizedPBR.js';
import {
  createCapsulePanelTexture,
  createHammertoneTexture,
  createRocketHullTexture,
  createCobblestoneSnowTexture,
  createSovietCCCPTexture,
  createSovietFlagTexture,
  createStreetSignTexture,
  createTelemetryDialTexture,
  createStylizedEarthTexture,
} from '../textures/proceduralTextures.js';
import { createSeededRandom, smoothstep, springStep } from '../animation/motionMath.js';

export function buildLaikaWorld(scene, roughnessMap) {
  const rand = createSeededRandom(1957);
  const dummy = new THREE.Object3D();

  // ==========================================================
  // ZONE A (0, 0, 0): SNOWY MOSCOW STREET (0:00 - 0:04.5)
  // ==========================================================
  const moscowGroup = new THREE.Group();

  const cobbleTex = createCobblestoneSnowTexture();
  const streetMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      map: cobbleTex,
      roughness: 0.62,
      roughnessMap,
      clearcoat: 0.18,
    }),
    { rimColor: new THREE.Color(0x9bd2ff), rimStrength: 0.25 }
  );
  const streetGround = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.6, 48), streetMat);
  streetGround.position.y = -0.3;
  streetGround.receiveShadow = true;
  moscowGroup.add(streetGround);

  // Dark-green wrought-iron Soviet streetlamp with curved neck & warm amber globe
  const ironGreenMat = new THREE.MeshPhysicalMaterial({ color: 0x1f332c, metalness: 0.72, roughness: 0.42 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 5.2, 20), ironGreenMat);
  pole.position.set(-2.1, 2.6, -1.6);
  pole.castShadow = true;
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 10, 20, Math.PI), ironGreenMat);
  neck.position.set(-1.65, 5.2, -1.6);
  const lanternGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4cc7a })
  );
  lanternGlass.position.set(-1.2, 5.05, -1.6);
  const lampLight = new THREE.PointLight(0xffb55a, 18, 16, 2);
  lampLight.position.set(-1.2, 4.9, -1.5);
  moscowGroup.add(pole, neck, lanternGlass, lampLight);

  // Enamel Cyrillic street sign (УЛИЦА 1957) mounted on lamppost
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.36, 0.06),
    new THREE.MeshStandardMaterial({ map: createStreetSignTexture(), roughness: 0.35 })
  );
  signMesh.position.set(-1.7, 3.65, -1.48);
  moscowGroup.add(signMesh);

  // Snow-dusted wooden park bench
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4f3828, roughness: 0.86 });
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.52), woodMat);
  benchSeat.position.set(2.3, 0.45, -1.9);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.48, 0.08), woodMat);
  benchBack.position.set(2.3, 0.72, -2.14);
  benchBack.rotation.x = -0.15;
  const benchSnow = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.06, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xdfe7f2, roughness: 0.82 })
  );
  benchSnow.position.set(2.3, 0.52, -1.9);
  moscowGroup.add(benchSeat, benchBack, benchSnow);

  // Chunky 1957 GAZ-M20 Pobeda Sedan parked along the curb
  const carGroup = new THREE.Group();
  const carPaint = new THREE.MeshPhysicalMaterial({ color: 0x2f434a, metalness: 0.45, roughness: 0.4, clearcoat: 0.55 });
  const carBody = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.72, 1.45, 4, 0.16), carPaint);
  carBody.position.y = 0.62;
  const carCabin = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.58, 1.32, 4, 0.2), carPaint);
  carCabin.position.set(-0.2, 1.2, 0);
  const carSnow = new THREE.Mesh(
    new RoundedBoxGeometry(1.65, 0.12, 1.22, 3, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xe3ebf5, roughness: 0.8 })
  );
  carSnow.position.set(-0.2, 1.52, 0);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.9 });
  [[-0.95, 0.68], [0.95, 0.68], [-0.95, -0.68], [0.95, -0.68]].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), wheelMat);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(wx, 0.32, wz);
    carGroup.add(wh);
  });
  const headLightMat = new THREE.MeshBasicMaterial({ color: 0xf7dca0 });
  const hlL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), headLightMat);
  hlL.rotation.z = Math.PI / 2;
  hlL.position.set(1.6, 0.65, 0.45);
  const hlR = hlL.clone();
  hlR.position.z = -0.45;
  carGroup.add(carBody, carCabin, carSnow, hlL, hlR);
  carGroup.position.set(3.4, 0, -4.6);
  carGroup.rotation.y = 0.28;
  moscowGroup.add(carGroup);

  // Stalinist ochre & terracotta apartment facades with cornices, warm windows & Soviet flag
  const ochreMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x9b7952, roughness: 0.88, roughnessMap }));
  const terraMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x7c4f44, roughness: 0.88, roughnessMap }));
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b4, roughness: 0.82 });
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xe6b974 });
  const flagTex = createSovietFlagTexture();

  [-6.6, 0.2, 7.0].forEach((bx, idx) => {
    const h = 8.4 + idx * 1.2;
    const bldg = new THREE.Mesh(new RoundedBoxGeometry(5.8, h, 4.4, 4, 0.12), idx % 2 === 0 ? ochreMat : terraMat);
    bldg.position.set(bx, h / 2, -9.2);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.35, 4.7), corniceMat);
    cornice.position.set(bx, h - 0.15, -9.2);
    moscowGroup.add(bldg, cornice);

    // Warm lit double-pane apartment windows
    for (let row = 0; row < 3; row++) {
      for (let col = -1; col <= 1; col++) {
        if ((row + col + idx) % 2 === 0) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.15), warmWinMat);
          win.position.set(bx + col * 1.55, 2.1 + row * 2.1, -6.97);
          moscowGroup.add(win);
        }
      }
    }
  });

  // Red Soviet flag hanging on Stalinist facade
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.3),
    new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.85, side: THREE.DoubleSide })
  );
  flagMesh.position.set(0.2, 4.4, -6.85);
  moscowGroup.add(flagMesh);

  // Overhead trolleybus wires crisscrossing the night sky
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x202630 });
  [-0.6, 0.6].forEach((oz) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 22, 6), wireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 6.4, -2.5 + oz);
    moscowGroup.add(w);
  });

  // 160 Instanced falling snowflakes
  const snowCount = 160;
  const flakes = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.042, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xe6eef7 }),
    snowCount
  );
  const flakeSeeds = Array.from({ length: snowCount }, () => ({
    x: (rand() - 0.5) * 15,
    y: rand() * 8.5,
    z: (rand() - 0.5) * 10,
    speed: 0.85 + rand() * 0.85,
  }));
  moscowGroup.add(flakes);
  scene.add(moscowGroup);

  // ==========================================================
  // ZONE B (60, 0, 0): BAIKONUR SITE 1 (4 "TULIP" ARMS + GANTRY)
  // ==========================================================
  const padGroup = new THREE.Group();
  padGroup.position.set(60, 0, 0);

  const concreteMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x626769, roughness: 0.9, roughnessMap }));
  const snowFieldMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0xcbd2d8, roughness: 0.88, roughnessMap }));
  const padField = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 0.5, 48), snowFieldMat);
  padField.position.y = -0.6;
  padGroup.add(padField);

  // Concrete Flame Trench Ring
  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.5, 1.4, 48), concreteMat);
  padBase.position.y = -0.1;
  padBase.receiveShadow = true;
  const trenchPit = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 4.8, 1.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x16181c })
  );
  trenchPit.position.y = -0.05;
  padGroup.add(padBase, trenchPit);

  // Steel Service Gantry Truss Tower wrapping the rocket
  const gantrySteelMat = new THREE.MeshPhysicalMaterial({ color: 0x3b3532, metalness: 0.72, roughness: 0.58 });
  const gantryGroup = new THREE.Group();
  [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]].forEach(([gx, gz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 15.5, 0.28), gantrySteelMat);
    col.position.set(gx, 8.2, gz);
    gantryGroup.add(col);
  });
  for (let gy = 4.0; gy <= 14.5; gy += 3.5) {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.14, 6, 4), gantrySteelMat);
    frame.rotation.x = Math.PI / 2;
    frame.rotation.z = Math.PI / 4;
    frame.position.y = gy;
    gantryGroup.add(frame);
  }
  padGroup.add(gantryGroup);

  // 4 Giant Counterweighted "Tulip" Support Truss Arms (swing outward at liftoff!)
  const tulipArms = [];
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(ang) * 4.2, 0.6, Math.sin(ang) * 4.2);
    pivot.rotation.y = -ang;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.2, 0.65), gantrySteelMat);
    arm.position.set(-1.35, 3.8, 0);
    arm.rotation.z = -0.32;
    const counterweight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 1.1), gantrySteelMat);
    counterweight.position.set(0.95, 0.4, 0);
    pivot.add(arm, counterweight);
    padGroup.add(pivot);
    tulipArms.push({ pivot });
  }

  // Olive-drab & LOX-frosted R-7 Sputnik 2 Rocket
  const rocketGroup = new THREE.Group();
  const r7Tex = createRocketHullTexture();
  const hullMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ map: r7Tex, roughness: 0.48, metalness: 0.42 })
  );
  const coneMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x5c6358, roughness: 0.44, metalness: 0.5 })
  );
  const redBandMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0xa62e26, roughness: 0.5 }));

  const coreStage = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 13.6, 36), hullMat);
  coreStage.position.y = 8.0;
  coreStage.castShadow = true;
  // Conical Sputnik 2 payload fairing (4m silhouette)
  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(1.02, 4.2, 36), coneMat);
  noseCone.position.y = 16.9;
  const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.97, 0.85, 36), redBandMat);
  redBand.position.y = 14.3;
  rocketGroup.add(coreStage, noseCone, redBand);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const booster = new THREE.Mesh(new THREE.ConeGeometry(0.76, 7.8, 28), hullMat);
    booster.position.set(Math.cos(ang) * 1.38, 4.6, Math.sin(ang) * 1.38);
    booster.castShadow = true;
    rocketGroup.add(booster);
  }

  // Minecraft / Voxel-style layered rocket fire cubes (replaces flat cone!)
  const fireCount = 44;
  const fireGeo = new THREE.BoxGeometry(0.48, 0.48, 0.48);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const voxelFire = new THREE.InstancedMesh(fireGeo, fireMat, fireCount);
  const fireColor = new THREE.Color();
  const fireSeeds = Array.from({ length: fireCount }, (_, i) => {
    const isCore = i < 16;
    const isMid = i >= 16 && i < 32;
    return {
      phase: (i / fireCount) + rand() * 0.15,
      ox: (rand() - 0.5) * (isCore ? 0.65 : isMid ? 1.55 : 2.2),
      oz: (rand() - 0.5) * (isCore ? 0.65 : isMid ? 1.55 : 2.2),
      speed: 1.6 + rand() * 1.2,
      baseScale: isCore ? 1.15 : isMid ? 0.92 : 0.72,
      hex: isCore ? 0xfff3a8 : isMid ? 0xff8c1a : 0xd63618,
    };
  });
  fireSeeds.forEach((f, i) => {
    fireColor.setHex(f.hex);
    voxelFire.setColorAt(i, fireColor);
  });
  voxelFire.visible = false;
  const exhaustLight = new THREE.PointLight(0xff8a3d, 0, 42, 2);
  exhaustLight.position.y = -1.5;

  // Booster tail fins & glowing engine nozzles
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x2a2f35, metalness: 0.8, roughness: 0.35 });
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.65, 16), nozzleMat);
    noz.position.set(Math.cos(ang) * 1.38, 0.55, Math.sin(ang) * 1.38);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.85), redBandMat);
    fin.position.set(Math.cos(ang) * 1.85, 1.3, Math.sin(ang) * 1.85);
    fin.rotation.y = -ang + Math.PI / 2;
    rocketGroup.add(noz, fin);
  }
  rocketGroup.add(voxelFire, exhaustLight);
  padGroup.add(rocketGroup);

  // Baikonur Floodlight Towers flanking the pad
  [[-10.5, 4.5], [10.5, 4.5]].forEach(([tx, tz]) => {
    const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 12.5, 10), gantrySteelMat);
    tPole.position.set(tx, 6.2, tz);
    const tHead = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff0cc }));
    tHead.position.set(tx, 12.5, tz);
    padGroup.add(tPole, tHead);
  });

  // Soviet Ground Crew Silhouettes (sheepskin tulup coats + ushanka hats)
  const crewCoatMat = new THREE.MeshStandardMaterial({ color: 0x3b332c, roughness: 0.9 });
  [[-6.2, 5.4], [-5.2, 6.2], [5.8, 5.9]].forEach(([cx, cz]) => {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 8, 12), crewCoatMat);
    body.position.set(cx, 1.25, cz);
    const hat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), new THREE.MeshStandardMaterial({ color: 0x26211d }));
    hat.position.set(cx, 1.9, cz);
    padGroup.add(body, hat);
  });

  // Billowing stylized LOX & launch steam clouds
  const steamMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0xe3dfd8, roughness: 0.88, sheen: 0.35 }),
    { rimColor: new THREE.Color(0xff9c54), rimStrength: 0.45 }
  );
  const steamPuffs = [];
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + rand() * 0.9, 20, 20), steamMat);
    puff.position.set(Math.cos(ang) * 3.2, 1.0, Math.sin(ang) * 3.2);
    puff.scale.setScalar(0.001);
    padGroup.add(puff);
    steamPuffs.push({ mesh: puff, ang, i });
  }
  scene.add(padGroup);

  // ==========================================================
  // ZONE C (0, 120, 0): AUTHENTIC SPUTNIK 2 KENNEL + CCCP BACKDROP
  // ==========================================================
  const orbitGroup = new THREE.Group();
  orbitGroup.position.set(0, 120, 0);

  const hammerTex = createHammertoneTexture();
  const hammerMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      map: hammerTex,
      roughness: 0.44,
      metalness: 0.55,
      clearcoat: 0.32,
    }),
    { rimColor: new THREE.Color(0x9ac8e8), rimStrength: 0.3 }
  );

  const panelTex = createCapsulePanelTexture();
  const cabinWallMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      map: panelTex,
      roughness: 0.88,
      roughnessMap,
      side: THREE.BackSide,
    })
  );

  // Iconic deep-blue Soviet CCCP + Hammer & Sickle Backdrop behind capsule
  const cccpBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 9.6),
    new THREE.MeshBasicMaterial({ map: createSovietCCCPTexture() })
  );
  cccpBackdrop.position.set(0, 1.25, -4.6);
  orbitGroup.add(cccpBackdrop);

  // Small red Soviet flag accent mounted on left wall
  const cabinFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.85),
    new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.82 })
  );
  cabinFlag.position.set(-2.35, 2.45, -3.2);
  cabinFlag.rotation.y = 0.25;
  orbitGroup.add(cabinFlag);

  // Cylindrical Sputnik 2 pressurized kennel/capsule (hammer-tone grey-blue enamel!)
  const capsuleOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 2.4, 40, 1, true), hammerMat);
  capsuleOuter.rotation.x = Math.PI / 2;
  capsuleOuter.position.set(0, 0.38, -0.55);
  const capsuleInner = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.26, 2.38, 40, 1, true), cabinWallMat);
  capsuleInner.rotation.x = Math.PI / 2;
  capsuleInner.position.set(0, 0.38, -0.55);
  orbitGroup.add(capsuleOuter, capsuleInner);

  // Thick riveted front flange arch framing Laika + Side Porthole Window looking out at Earth
  const frontFlange = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.12, 16, 40), hammerMat);
  frontFlange.position.set(0, 0.38, 0.62);
  orbitGroup.add(frontFlange);

  // Brass Porthole Window positioned clearly beside Laika for the mandatory window-stare shot
  const brassWindowMat = new THREE.MeshPhysicalMaterial({ color: 0xc99c46, metalness: 0.88, roughness: 0.28 });
  const windowRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.11, 16, 36), brassWindowMat);
  windowRing.position.set(1.28, 1.48, -1.65);
  windowRing.rotation.y = -0.35;
  const windowGlassBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 32),
    new THREE.MeshBasicMaterial({ color: 0x050d1e })
  );
  windowGlassBack.position.set(1.28, 1.48, -1.72);
  windowGlassBack.rotation.y = -0.35;
  // Mini luminous Earth arc glowing inside the porthole window
  const miniEarth = new THREE.Mesh(
    new THREE.CircleGeometry(0.76, 32, Math.PI * 0.12, Math.PI * 1.1),
    new THREE.MeshBasicMaterial({ color: 0x3b9eff })
  );
  miniEarth.position.set(1.38, 1.24, -1.69);
  miniEarth.rotation.y = -0.35;
  orbitGroup.add(windowRing, windowGlassBack, miniEarth);

  // Life-Support Hardware: Gelatin Food Dispenser, Ribbed Air Canister & Electric Cooling Fan
  const dispenser = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.38, 0.42, 3, 0.04), hammerMat);
  dispenser.position.set(0.0, -0.22, 0.72);
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 16), hammerMat);
  canister.position.set(1.18, 0.15, 0.25);
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-1.12, 0.65, 0.32);
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 10, 20), hammerMat);
  const fanBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: 0x262c30 }));
  fanGroup.add(fanRing, fanBlade);
  orbitGroup.add(dispenser, canister, fanGroup);

  // Bakelite Telemetry Console with Cyrillic dials (ПУСК & ДАВЛЕНИЕ)
  const bakeliteMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1513, roughness: 0.2, clearcoat: 0.85 });
  const dialLeft = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 28),
    new THREE.MeshBasicMaterial({ map: createTelemetryDialTexture('ПУСК') })
  );
  dialLeft.position.set(-1.18, -0.05, 0.75);
  dialLeft.rotation.y = 0.45;
  const dialRight = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 28),
    new THREE.MeshBasicMaterial({ map: createTelemetryDialTexture('ДАВЛ') })
  );
  dialRight.position.set(1.18, -0.25, 0.78);
  dialRight.rotation.y = -0.45;
  const dialBezelL = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.04, 10, 28), bakeliteMat);
  dialBezelL.position.copy(dialLeft.position);
  dialBezelL.rotation.copy(dialLeft.rotation);
  const dialBezelR = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.04, 10, 28), bakeliteMat);
  dialBezelR.position.copy(dialRight.position);
  dialBezelR.rotation.copy(dialRight.rotation);
  const dialLight = new THREE.PointLight(0x52c79a, 3.0, 5, 2);
  dialLight.position.set(-1.0, 0.1, 1.0);
  orbitGroup.add(dialLeft, dialRight, dialBezelL, dialBezelR, dialLight);

  // High-segment Curved Earth (visible in final orbital payoff 18.5-24s)
  const earthTex = createStylizedEarthTexture(1957);
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(22, 64, 48),
    enhanceStylizedPBR(
      new THREE.MeshPhysicalMaterial({ map: earthTex, roughness: 0.62, clearcoat: 0.2 }),
      { rimColor: new THREE.Color(0x4ebcf0), rimStrength: 0.78, rimPower: 2.8 }
    )
  );
  earthMesh.position.set(-4, -14, -36);
  earthMesh.visible = false;
  orbitGroup.add(earthMesh);

  const starCount = 240;
  const stars = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xebe6d8 }),
    starCount
  );
  for (let i = 0; i < starCount; i++) {
    dummy.position.set((rand() - 0.5) * 110, (rand() - 0.5) * 90, -25 - rand() * 75);
    dummy.scale.setScalar(0.45 + rand() * 1.0);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  stars.visible = false;
  orbitGroup.add(stars);
  scene.add(orbitGroup);

  function update(t) {
    // 1. Falling snow in Moscow
    for (let i = 0; i < snowCount; i++) {
      const f = flakeSeeds[i];
      const y = 8.5 - ((f.y + t * f.speed) % 8.5);
      dummy.position.set(f.x + Math.sin(t * 1.8 + i) * 0.25, y, f.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      flakes.setMatrixAt(i, dummy.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;

    // 2. Baikonur Rocket Ignition, Minecraft Voxel Fire, Tulip Arms Opening & Liftoff
    const throttle = smoothstep(5.0, 6.2, t) * (1.0 - smoothstep(10.2, 11.0, t));
    exhaustLight.intensity = throttle * 75;
    voxelFire.visible = throttle > 0.02;
    if (voxelFire.visible) {
      for (let i = 0; i < fireCount; i++) {
        const f = fireSeeds[i];
        const age = (f.phase + t * f.speed) % 1.0;
        const fy = 0.2 - age * 7.8;
        const spread = 1.0 + age * 0.85;
        const sc = f.baseScale * throttle * (1.15 - age * 0.78);
        dummy.position.set(f.ox * spread, fy, f.oz * spread);
        dummy.rotation.set(t * 4 + i, t * 5, 0);
        dummy.scale.setScalar(Math.max(0.01, sc));
        dummy.updateMatrix();
        voxelFire.setMatrixAt(i, dummy.matrix);
      }
      voxelFire.instanceMatrix.needsUpdate = true;
    }

    const tulipOpen = smoothstep(5.9, 7.1, t);
    tulipArms.forEach((a) => {
      a.pivot.rotation.z = tulipOpen * 0.72;
    });

    const lift = Math.pow(smoothstep(6.2, 10.5, t), 2.4) * 44;
    rocketGroup.position.y = lift;

    steamPuffs.forEach((p) => {
      const pop = springStep(t, 5.2 + p.i * 0.04, 110, 12);
      const spread = smoothstep(5.2, 10.0, t) * 7.5;
      p.mesh.scale.setScalar(Math.max(0.001, pop));
      p.mesh.position.set(Math.cos(p.ang) * (3.2 + spread), 1.0 + spread * 0.35, Math.sin(p.ang) * (3.2 + spread));
    });

    // 3. Spin cabin cooling fan & toggle CCCP documentary backdrop vs orbital Earth
    fanBlade.rotation.z = t * 14.0;
    const isOrbitalPayoff = t >= 18.5;
    cccpBackdrop.visible = !isOrbitalPayoff;
    cabinFlag.visible = !isOrbitalPayoff;
    windowRing.visible = !isOrbitalPayoff;
    windowGlassBack.visible = !isOrbitalPayoff;
    miniEarth.visible = !isOrbitalPayoff;
    // Shrink Earth reflection inside the porthole window as Laika drifts farther away!
    const earthShrink = 1.0 - smoothstep(10.5, 18.2, t) * 0.72;
    miniEarth.scale.setScalar(earthShrink);
    miniEarth.position.y = 1.24 + (1.0 - earthShrink) * 0.24;
    earthMesh.visible = isOrbitalPayoff;
    stars.visible = isOrbitalPayoff;
    earthMesh.rotation.y = t * 0.045;
  }

  return { moscowGroup, padGroup, orbitGroup, update };
}
