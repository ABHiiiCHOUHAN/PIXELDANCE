import * as THREE from 'three';
import { mulberry32, lerp, clamp } from './motionMath.js';
import { createIceTexture } from './textures.js';

function createOrganicIceGeo(radius, detail, scaleX, scaleY, scaleZ, rand, sharpenTop = false) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Deterministic organic asymmetric sculpting
    const wave =
      Math.sin(x * 2.1 + y * 1.4) * 0.22 +
      Math.cos(z * 1.9 - x * 1.3) * 0.18 +
      (rand() - 0.5) * 0.24;
    const factor = 0.85 + wave;
    x *= scaleX * factor;
    y *= scaleY * factor;
    z *= scaleZ * factor;
    if (sharpenTop && y > 0) {
      const taper = 1.0 - Math.min(0.75, y / (radius * scaleY * 1.45));
      x *= taper;
      z *= taper;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildTitanicEnvironment(scene) {
  const rand = mulberry32(4141912);
  const dummy = new THREE.Object3D();
  const iceTex = createIceTexture();

  // =========================================================
  // 1. NIGHT SKY: Twinkling Pixel Stars, Moon & Halo
  // =========================================================
  const starCount = 340;
  const starGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const starData = [];
  for (let i = 0; i < starCount; i++) {
    const x = lerp(-40, 40, rand());
    const y = lerp(3.5, 34, rand());
    const z = lerp(-36, -15, rand());
    const baseScale = 0.45 + rand() * 1.15;
    const phase = rand() * Math.PI * 2;
    const speed = 1.6 + rand() * 2.4;
    starData.push({ x, y, z, baseScale, phase, speed });
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(baseScale);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  scene.add(stars);

  // Pale Arctic Moon + Soft Atmospheric Halo
  const moonGroup = new THREE.Group();
  const moonDisc = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0xeaf4ff })
  );
  const moonHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(12.5, 12.5),
    new THREE.MeshBasicMaterial({
      color: 0x7fb3e8,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  moonHalo.position.z = -0.3;
  moonGroup.add(moonDisc, moonHalo);
  moonGroup.position.set(-7.5, 16.5, -28);
  scene.add(moonGroup);

  // Subtle Northern Lights (Aurora Borealis) Ribbon Curtains
  const auroraGroup = new THREE.Group();
  const auroraCols = 24;
  const auroraBars = [];
  for (let i = 0; i < auroraCols; i++) {
    const barMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x2dd4bf : 0x38bdf8,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 8.0), barMat);
    const bx = lerp(-24, 24, i / (auroraCols - 1));
    bar.position.set(bx, 18.5 + Math.sin(i * 0.45) * 1.6, -26 - Math.cos(i * 0.35) * 2.5);
    auroraGroup.add(bar);
    auroraBars.push({ mesh: bar, mat: barMat, idx: i, baseY: bar.position.y });
  }
  scene.add(auroraGroup);

  // Wispy High-Altitude Clouds drifting past the moon
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x243b55,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const cGeo = createOrganicIceGeo(1.0, 1, 3.2 + rand() * 3.0, 0.5 + rand() * 0.3, 0.6, rand, false);
    const cloud = new THREE.Mesh(cGeo, cloudMat);
    const cx = lerp(-28, 28, rand());
    const cy = lerp(11.5, 22, rand());
    const cz = lerp(-24, -17, rand());
    cloud.position.set(cx, cy, cz);
    cloudGroup.add(cloud);
    clouds.push({ mesh: cloud, baseX: cx, speed: 0.35 + rand() * 0.35 });
  }
  scene.add(cloudGroup);

  // =========================================================
  // 2. DISTANT SURROUNDINGS: Organic Horizon Icebergs & SS Californian
  // =========================================================
  const distantIceMat = new THREE.MeshStandardMaterial({
    map: iceTex,
    color: 0x4b749f,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.08,
  });
  const distantIceGroup = new THREE.Group();
  const horizonSpecs = [
    [-25, 0.8, -19, 3.2, 2.2, 2.4],
    [-17, 0.5, -21, 2.5, 1.5, 1.9],
    [-9.5, 0.4, -22, 1.9, 1.2, 1.5],
    [11, 0.6, -21, 2.3, 1.6, 1.8],
    [19, 1.1, -19, 3.6, 2.8, 2.6],
    [27, 0.7, -18, 2.8, 1.9, 2.2],
  ];
  horizonSpecs.forEach(([x, y, z, sx, sy, sz]) => {
    const m = new THREE.Mesh(createOrganicIceGeo(1.4, 1, sx, sy, sz, rand, true), distantIceMat);
    m.position.set(x, y, z);
    m.rotation.y = rand() * Math.PI;
    distantIceGroup.add(m);
  });
  scene.add(distantIceGroup);

  // Distant Ship Silhouette (SS Californian on the far horizon)
  const distantShip = new THREE.Group();
  const silMat = new THREE.MeshBasicMaterial({ color: 0x0d1b2a });
  const silHull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.6), silMat);
  const silLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xffeb99 })
  );
  silLight.position.set(0.3, 0.65, 0.2);
  distantShip.add(silHull, silLight);
  distantShip.position.set(-15.5, 0.25, -16.5);
  scene.add(distantShip);

  // =========================================================
  // 3. OCEAN SURFACE, WAVE CAPS, WAKE FOAM & ORGANIC ICE FLOES
  // =========================================================
  const waterSurfaceMat = new THREE.MeshStandardMaterial({
    color: 0x0b2545,
    roughness: 0.22,
    metalness: 0.38,
    transparent: true,
    opacity: 0.88,
  });
  const waterSurface = new THREE.Mesh(new THREE.BoxGeometry(90, 0.2, 46), waterSurfaceMat);
  waterSurface.position.set(0, -0.1, -4);
  waterSurface.receiveShadow = true;
  scene.add(waterSurface);

  // Animated Ocean Wave Caps
  const waveCount = 72;
  const waveGeo = new THREE.BoxGeometry(1.4, 0.12, 0.32);
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0x90d5f5,
    transparent: true,
    opacity: 0.32,
  });
  const waveCaps = new THREE.InstancedMesh(waveGeo, waveMat, waveCount);
  const waveData = Array.from({ length: waveCount }, () => ({
    x: lerp(-24, 24, rand()),
    z: lerp(-12, 10, rand()),
    speed: 0.8 + rand() * 1.4,
    phase: rand() * Math.PI * 2,
    scaleX: 0.6 + rand() * 1.3,
  }));
  scene.add(waveCaps);

  // Ship Wake Foam Trail behind hull
  const wakeCount = 26;
  const wakeGeo = new THREE.BoxGeometry(0.65, 0.08, 0.55);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xdff6ff,
    transparent: true,
    opacity: 0.52,
  });
  const wakeInst = new THREE.InstancedMesh(wakeGeo, wakeMat, wakeCount);
  const wakeData = Array.from({ length: wakeCount }, (_, i) => ({
    side: i % 2 === 0 ? 1 : -1,
    offset: i / wakeCount,
    jitterZ: (rand() - 0.5) * 0.4,
  }));
  scene.add(wakeInst);

  // Floating Organic Shapeless Sea-Ice Floes / Growlers
  const floeMat = new THREE.MeshStandardMaterial({
    map: iceTex,
    color: 0xdbf3ff,
    flatShading: true,
    roughness: 0.36,
  });
  const floeCount = 16;
  const floes = [];
  for (let i = 0; i < floeCount; i++) {
    const floeGeo = createOrganicIceGeo(
      0.55 + rand() * 0.45,
      1,
      1.1 + rand() * 0.9,
      0.28 + rand() * 0.25,
      0.9 + rand() * 0.8,
      rand,
      false
    );
    const floe = new THREE.Mesh(floeGeo, floeMat);
    const fx = lerp(-20, 22, rand());
    const fz = rand() > 0.35 ? lerp(3.4, 9.5, rand()) : lerp(-11, -4.2, rand());
    floe.position.set(fx, 0.06, fz);
    floe.rotation.y = rand() * Math.PI;
    scene.add(floe);
    floes.push({
      mesh: floe,
      baseX: fx,
      baseY: 0.06,
      z: fz,
      speed: 0.45 + rand() * 0.6,
      phase: rand() * Math.PI * 2,
    });
  }

  // Deep Underwater Cutaway Volume
  const deepWaterMat = new THREE.MeshBasicMaterial({
    color: 0x051428,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const deepWaterVolume = new THREE.Mesh(new THREE.BoxGeometry(90, 34, 40), deepWaterMat);
  deepWaterVolume.position.set(0, -17.2, -4);
  scene.add(deepWaterVolume);

  // =========================================================
  // 4. WEATHER: Low Arctic Sea Mist & Falling Sleet Flurries
  // =========================================================
  const mistGroup = new THREE.Group();
  const mistLayers = [];
  for (let i = 0; i < 10; i++) {
    const mMat = new THREE.MeshBasicMaterial({
      color: 0x89c2e8,
      transparent: true,
      opacity: 0.08 + rand() * 0.05,
      depthWrite: false,
    });
    const mGeo = createOrganicIceGeo(1.0, 1, 3.8 + rand() * 3.0, 0.55, 1.0, rand, false);
    const mMesh = new THREE.Mesh(mGeo, mMat);
    const mx = lerp(-20, 20, rand());
    const my = 0.5 + rand() * 1.4;
    const mz = lerp(-8, 6.5, rand());
    mMesh.position.set(mx, my, mz);
    mistGroup.add(mMesh);
    mistLayers.push({ mesh: mMesh, baseX: mx, speed: 0.7 + rand() * 0.8, phase: rand() * Math.PI * 2 });
  }
  scene.add(mistGroup);

  // Falling Sleet / Ice Crystal Flurries
  const snowCount = 150;
  const snowGeo = new THREE.BoxGeometry(0.08, 0.14, 0.08);
  const snowMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.58,
  });
  const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  const snowData = Array.from({ length: snowCount }, () => ({
    x: lerp(-22, 22, rand()),
    y: lerp(0.5, 22, rand()),
    z: lerp(-8, 14, rand()),
    speedY: 1.8 + rand() * 2.2,
    driftX: -0.9 - rand() * 0.9,
    phase: rand() * Math.PI * 2,
  }));
  scene.add(snowInst);

  // =========================================================
  // 5. HERO SHAPELESS SCULPTED ICEBERG (Zero Rectangles!)
  // =========================================================
  const icebergGroup = new THREE.Group();
  const iceWhiteMat = new THREE.MeshStandardMaterial({
    map: iceTex,
    color: 0xeaf8ff,
    flatShading: true,
    roughness: 0.34,
    metalness: 0.06,
  });
  const iceCyanMat = new THREE.MeshStandardMaterial({
    map: iceTex,
    color: 0x48cae4,
    emissive: new THREE.Color(0x0077b6),
    emissiveIntensity: 0.45,
    flatShading: true,
    roughness: 0.28,
  });

  // Jagged sculpted above-water glacial peaks
  const mainPeak = new THREE.Mesh(createOrganicIceGeo(2.0, 2, 1.05, 1.55, 0.95, rand, true), iceWhiteMat);
  mainPeak.position.set(0.3, 1.65, 0);
  mainPeak.castShadow = true;
  mainPeak.receiveShadow = true;

  const sidePeakL = new THREE.Mesh(createOrganicIceGeo(1.35, 2, 0.9, 1.25, 0.85, rand, true), iceWhiteMat);
  sidePeakL.position.set(-1.1, 0.95, 0.45);
  sidePeakL.rotation.z = 0.22;
  sidePeakL.castShadow = true;

  const sidePeakR = new THREE.Mesh(createOrganicIceGeo(1.1, 2, 1.0, 1.0, 0.9, rand, true), iceWhiteMat);
  sidePeakR.position.set(1.55, 0.72, -0.35);
  sidePeakR.rotation.z = -0.18;
  sidePeakR.castShadow = true;

  // Massive asymmetric underwater sculpted ice shelf (scrapes hull!)
  const underMain = new THREE.Mesh(createOrganicIceGeo(2.6, 2, 1.35, 1.15, 1.15, rand, false), iceCyanMat);
  underMain.position.set(-0.35, -1.75, 0.25);

  const underSpur = new THREE.Mesh(createOrganicIceGeo(1.8, 2, 1.3, 0.75, 1.05, rand, false), iceCyanMat);
  underSpur.position.set(-2.15, -1.1, 0.4);
  underSpur.rotation.z = 0.3;

  const underDeep = new THREE.Mesh(createOrganicIceGeo(1.9, 2, 1.1, 1.1, 0.95, rand, false), iceCyanMat);
  underDeep.position.set(0.75, -3.55, -0.15);

  icebergGroup.add(mainPeak, sidePeakL, sidePeakR, underMain, underSpur, underDeep);
  icebergGroup.position.set(16, 0, 1.2);
  scene.add(icebergGroup);

  // =========================================================
  // 6. EFFECTS: Impact Shards, Distress Flare, Bubbles & Marine Snow
  // =========================================================
  const sparkCount = 54;
  const sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xcaf0f8 });
  const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
  const sparkData = Array.from({ length: sparkCount }, () => ({
    vx: lerp(-3.5, 1.5, rand()),
    vy: lerp(-1.5, 3.5, rand()),
    vz: lerp(0.5, 3.0, rand()),
    offset: rand() * 0.4,
  }));
  sparks.visible = false;
  scene.add(sparks);

  // Distress Rocket Flare
  const flareGroup = new THREE.Group();
  const flareCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffede0 })
  );
  const flareGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff5a36,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flareLight = new THREE.PointLight(0xff6a45, 0, 28, 1.35);
  flareGroup.add(flareCore, flareGlow, flareLight);
  flareGroup.visible = false;
  scene.add(flareGroup);

  // Underwater Rising Bubbles
  const bubbleCount = 92;
  const bubbleGeo = new THREE.SphereGeometry(0.1, 6, 6);
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0xbef2ff,
    transparent: true,
    opacity: 0.65,
  });
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  const bubbleData = Array.from({ length: bubbleCount }, () => ({
    ox: lerp(-3.5, 6.8, rand()),
    oz: lerp(-1.5, 2.2, rand()),
    phase: rand(),
    speed: 0.45 + rand() * 0.55,
    scale: 0.55 + rand() * 1.15,
  }));
  bubbles.visible = false;
  scene.add(bubbles);

  // Suspended Deep-Sea Marine Snow
  const marineCount = 130;
  const marineGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const marineMat = new THREE.MeshBasicMaterial({
    color: 0x90e0ef,
    transparent: true,
    opacity: 0.36,
  });
  const marineSnow = new THREE.InstancedMesh(marineGeo, marineMat, marineCount);
  const marineData = Array.from({ length: marineCount }, () => ({
    x: lerp(-18, 18, rand()),
    y: lerp(-25, -1.2, rand()),
    z: lerp(-8, 10, rand()),
    speedY: 0.18 + rand() * 0.3,
    phase: rand() * Math.PI * 2,
  }));
  scene.add(marineSnow);

  // =========================================================
  // 7. OCEAN FLOOR SEABED, DEBRIS FIELD & ROV SUBMERSIBLE
  // =========================================================
  const seabedGroup = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0x0b1f36, roughness: 0.96 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x102840, roughness: 0.95, flatShading: true });
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x4b2f21, roughness: 0.95 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(64, 1.8, 34), sandMat);
  floor.position.set(0, -24.1, 0);
  floor.receiveShadow = true;
  seabedGroup.add(floor);

  // Organic rocky seabed ridges
  const ridgeSpecs = [
    [-11, -23.2, -6, 3.2, 1.0, 2.2],
    [9, -23.1, -5.5, 3.5, 1.2, 2.5],
    [5.5, -23.2, 2.2, 1.6, 0.7, 1.4],
    [-8.5, -23.3, 3.0, 1.9, 0.65, 1.5],
  ];
  ridgeSpecs.forEach(([x, y, z, sx, sy, sz]) => {
    const r = new THREE.Mesh(createOrganicIceGeo(1.6, 1, sx, sy, sz, rand, false), ridgeMat);
    r.position.set(x, y, z);
    r.receiveShadow = true;
    seabedGroup.add(r);
  });

  // Scattered wreckage debris field around the bow
  for (let i = 0; i < 18; i++) {
    const dw = 0.4 + rand() * 1.1;
    const dh = 0.14 + rand() * 0.25;
    const dd = 0.35 + rand() * 0.9;
    const piece = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), debrisMat);
    piece.position.set(lerp(1.2, 7.2, rand()), -23.12 + dh * 0.5, lerp(-2.5, 4.5, rand()));
    piece.rotation.set(rand() * 0.25, rand() * Math.PI, rand() * 0.25);
    piece.castShadow = true;
    piece.receiveShadow = true;
    seabedGroup.add(piece);
  }

  // Miniature ROV Explorer Submersible + Dual Headlamp Glow
  const rovGroup = new THREE.Group();
  const rovBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.52, 0.62),
    new THREE.MeshStandardMaterial({ color: 0xf4b400, roughness: 0.45, metalness: 0.2 })
  );
  const rovLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.14, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xcaf0f8 })
  );
  rovLamp.position.set(0.32, -0.18, 0.3);
  rovGroup.add(rovBody, rovLamp);
  rovGroup.position.set(-4, -15.5, 4.5);
  seabedGroup.add(rovGroup);

  // Volumetric ROV Spotlight Beam
  const rovConeMat = new THREE.MeshBasicMaterial({
    color: 0x90e0ef,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rovBeam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 13.5, 24, 1, true), rovConeMat);
  rovBeam.position.set(0, -17.5, 4);
  rovBeam.rotation.z = 0.28;
  seabedGroup.add(rovBeam);

  const rovLight = new THREE.SpotLight(0x90e0ef, 0, 32, Math.PI / 5.5, 0.55, 1.15);
  rovLight.position.set(-4, -13.5, 8.2);
  seabedGroup.add(rovLight, rovLight.target);

  const seabedFillLight = new THREE.PointLight(0x1d4e89, 0, 26, 1.4);
  seabedFillLight.position.set(2, -18.5, 8);
  seabedGroup.add(seabedFillLight);

  seabedGroup.visible = false;
  scene.add(seabedGroup);

  // =========================================================
  // DETERMINISTIC UPDATERS
  // =========================================================
  function updateAtmosphere(t, weatherIntensity = 1.0, showWake = true) {
    for (let i = 0; i < starCount; i++) {
      const s = starData[i];
      const twinkle = 0.72 + 0.32 * Math.sin(t * s.speed + s.phase);
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(s.baseScale * twinkle);
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.instanceMatrix.needsUpdate = true;

    auroraBars.forEach((b) => {
      const wave = Math.sin(t * 0.9 + b.idx * 0.42);
      b.mesh.position.y = b.baseY + wave * 0.55;
      b.mat.opacity = 0.05 + 0.055 * (0.5 + 0.5 * Math.sin(t * 1.15 + b.idx * 0.5));
    });

    clouds.forEach((c) => {
      c.mesh.position.x = ((c.baseX + t * c.speed + 32) % 64) - 32;
    });

    for (let i = 0; i < waveCount; i++) {
      const w = waveData[i];
      const wx = ((w.x - t * w.speed * weatherIntensity + 24) % 48) - 24;
      const wy = -0.02 + Math.sin(t * 2.2 + w.phase) * 0.04;
      dummy.position.set(wx, wy, w.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w.scaleX, 1, 1);
      dummy.updateMatrix();
      waveCaps.setMatrixAt(i, dummy.matrix);
    }
    waveCaps.instanceMatrix.needsUpdate = true;

    wakeInst.visible = showWake;
    if (showWake) {
      for (let i = 0; i < wakeCount; i++) {
        const wk = wakeData[i];
        const age = (wk.offset + t * 0.45) % 1.0;
        const wx = -9.2 - age * 11.5;
        const wz = wk.side * (0.85 + age * 2.6) + wk.jitterZ;
        const sc = (0.7 + age * 1.1) * (1.0 - age * 0.72);
        dummy.position.set(wx, 0.02, wz);
        dummy.rotation.set(0, age * 0.3, 0);
        dummy.scale.set(sc * 1.4, 1, sc);
        dummy.updateMatrix();
        wakeInst.setMatrixAt(i, dummy.matrix);
      }
      wakeInst.instanceMatrix.needsUpdate = true;
    }

    floes.forEach((f) => {
      f.mesh.position.x = ((f.baseX - t * f.speed + 22) % 44) - 22;
      f.mesh.position.y = f.baseY + Math.sin(t * 1.8 + f.phase) * 0.06;
    });

    mistLayers.forEach((m) => {
      m.mesh.position.x = ((m.baseX - t * m.speed + 24) % 48) - 24;
      m.mesh.position.y = 0.55 + Math.sin(t * 0.8 + m.phase) * 0.14;
    });

    for (let i = 0; i < snowCount; i++) {
      const sn = snowData[i];
      const sy = ((sn.y - t * sn.speedY * weatherIntensity) % 22 + 22) % 22 + 0.2;
      const sx = ((sn.x + t * sn.driftX * weatherIntensity + 22) % 44) - 22;
      dummy.position.set(sx, sy, sn.z);
      dummy.rotation.set(0, 0, -0.28);
      dummy.scale.setScalar(0.85 + 0.35 * Math.sin(t * 3 + sn.phase));
      dummy.updateMatrix();
      snowInst.setMatrixAt(i, dummy.matrix);
    }
    snowInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < marineCount; i++) {
      const ms = marineData[i];
      const my = -1.2 - ((((-ms.y - 1.2) + t * ms.speedY) % 23.5) + 23.5) % 23.5;
      const mx = ms.x + Math.sin(t * 0.9 + ms.phase) * 0.35;
      dummy.position.set(mx, my, ms.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      marineSnow.setMatrixAt(i, dummy.matrix);
    }
    marineSnow.instanceMatrix.needsUpdate = true;
  }

  function updateSparks(dt) {
    if (dt < 0 || dt > 1.8) {
      sparks.visible = false;
      return;
    }
    sparks.visible = true;
    for (let i = 0; i < sparkCount; i++) {
      const s = sparkData[i];
      const localT = Math.max(0, dt - s.offset);
      const scale = Math.max(0, 1 - localT * 1.1);
      dummy.position.set(
        6.2 + s.vx * localT,
        -0.3 + s.vy * localT - 2.4 * localT * localT,
        1.2 + s.vz * localT
      );
      dummy.rotation.set(localT * 4, localT * 3, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }

  function updateBubbles(t, active, originY = -1.5, spreadY = 6.0) {
    bubbles.visible = active;
    if (!active) return;
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleData[i];
      const age = (b.phase + t * b.speed) % 1.0;
      const by = originY + age * spreadY;
      const bx = b.ox + Math.sin(t * 3.0 + i) * 0.28;
      const sc = b.scale * Math.sin(age * Math.PI);
      dummy.position.set(bx, Math.min(-0.15, by), b.oz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(Math.max(0.01, sc));
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }

  function updateFlare(progress) {
    if (progress < 0 || progress > 1) {
      flareGroup.visible = false;
      flareLight.intensity = 0;
      return;
    }
    flareGroup.visible = true;
    const p = clamp(progress, 0, 1);
    const fx = lerp(2.2, 4.8, p);
    const fy = lerp(3.4, 12.2, 1 - Math.pow(1 - p, 2.2));
    const fz = lerp(0.8, -1.2, p);
    flareGroup.position.set(fx, fy, fz);
    const flash = p < 0.15 ? p / 0.15 : 1.0 - (p - 0.15) * 0.72;
    flareGlow.scale.setScalar(0.8 + flash * 1.45);
    flareLight.intensity = 28 * Math.max(0, flash);
  }

  return {
    stars,
    moonGroup,
    auroraGroup,
    cloudGroup,
    waterSurface,
    deepWaterVolume,
    icebergGroup,
    seabedGroup,
    rovGroup,
    rovBeam,
    rovLight,
    seabedFillLight,
    updateAtmosphere,
    updateSparks,
    updateBubbles,
    updateFlare,
  };
}
