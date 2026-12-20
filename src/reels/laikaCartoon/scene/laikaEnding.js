import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { enhanceStylizedPBR } from '../shaders/stylizedPBR.js';
import { createRocketHullTexture } from '../textures/proceduralTextures.js';
import { createSeededRandom, smoothstep, springStep } from '../animation/motionMath.js';

function createMemorialPlaqueTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#3a2e22');
  grad.addColorStop(0.5, '#4d3d2b');
  grad.addColorStop(1, '#2d2319');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#d9b15f';
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 480, 160);

  ctx.fillStyle = '#f2d388';
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px "Courier New", monospace';
  ctx.fillText('ЛАЙКА', 256, 92);
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.fillText('3 · XI · 1957', 256, 144);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNebulaTexture(innerHex, midHex, seed = 101) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  for (let i = 0; i < 18; i++) {
    const x = 140 + rand() * 232;
    const y = 140 + rand() * 232;
    const r = 70 + rand() * 115;
    const g = ctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, innerHex);
    g.addColorStop(0.45, midHex);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGasGiantTexture(seed = 808) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const bands = ['#c8ab86', '#9e7d5a', '#e0ccb0', '#7e634b', '#b5946d', '#6e5847', '#d1b99a'];
  for (let y = 0; y < 256; y += 8) {
    ctx.fillStyle = bands[Math.floor((y / 8 + rand() * 1.4) % bands.length)];
    ctx.fillRect(0, y, 512, 9);
    ctx.fillStyle = `rgba(255,245,230,${rand() * 0.14})`;
    ctx.fillRect(0, y + 2, 512, 3);
  }
  // Storm oval
  ctx.fillStyle = 'rgba(150, 74, 52, 0.55)';
  ctx.beginPath();
  ctx.ellipse(290, 148, 42, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrateredPlanetTexture(base = '#6f7884', dark = '#454c57', seed = 909) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r = 4 + rand() * 22;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,228,236,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAsteroidGeometry(radius, seed) {
  const rand = createSeededRandom(seed);
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const ox = rand() * 6.28;
  const oy = rand() * 6.28;
  const oz = rand() * 6.28;
  // Use smooth continuous position-based noise so shared vertices stay welded (zero cracks!)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d1 = Math.sin(x * 2.3 + ox) * Math.cos(y * 2.1 + oy);
    const d2 = Math.sin(z * 2.7 + oz) * 0.6;
    const n = 0.84 + (d1 + d2) * 0.14;
    pos.setXYZ(i, x * n * 1.16, y * n * 0.88, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function createRedPlanetTexture(seed = 1971) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Rich Martian rust-ochre base gradient with subtle pale polar ice caps
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#e8dfd5');
  grad.addColorStop(0.08, '#c96f48');
  grad.addColorStop(0.38, '#b34d30');
  grad.addColorStop(0.65, '#8f3a24');
  grad.addColorStop(0.92, '#bf6442');
  grad.addColorStop(1.0, '#e2d8ce');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Dark basaltic plains & canyon streaks
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 34, 22, 0.36)' : 'rgba(218, 128, 84, 0.24)';
    ctx.beginPath();
    ctx.ellipse(
      rand() * 512,
      26 + rand() * 204,
      18 + rand() * 62,
      8 + rand() * 24,
      (rand() - 0.5) * 0.5,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Impact craters
  for (let i = 0; i < 48; i++) {
    const cx = rand() * 512;
    const cy = 24 + rand() * 208;
    const r = 3 + rand() * 14;
    ctx.fillStyle = 'rgba(72, 28, 18, 0.38)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 168, 124, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStylizedVisitor(coatColor, hatColor, roughnessMap) {
  const person = new THREE.Group();

  const coatMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: coatColor, roughness: 0.86, roughnessMap, sheen: 0.6 }),
    { rimColor: new THREE.Color(0xffd299), rimStrength: 0.25 }
  );
  const skinMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0xf0be9f, roughness: 0.65 }),
    { sssColor: new THREE.Color(0xff8c66), sssStrength: 0.18 }
  );
  const hatMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: hatColor, roughness: 0.92, sheen: 0.72 })
  );
  const bootMat = new THREE.MeshPhysicalMaterial({ color: 0x221d24, roughness: 0.55 });

  [-0.14, 0.14].forEach((bx) => {
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.16, 0.3, 3, 0.05), bootMat);
    boot.position.set(bx, 0.08, 0.04);
    boot.castShadow = true;
    person.add(boot);
  });

  const coatProfile = [
    new THREE.Vector2(0.01, 0.14),
    new THREE.Vector2(0.36, 0.16),
    new THREE.Vector2(0.3, 0.72),
    new THREE.Vector2(0.26, 1.12),
    new THREE.Vector2(0.17, 1.22),
  ];
  const coat = new THREE.Mesh(new THREE.LatheGeometry(coatProfile, 32), coatMat);
  coat.castShadow = true;
  person.add(coat);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 14, 28), hatMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.22;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 32), skinMat);
  head.position.y = 1.42;
  head.castShadow = true;

  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58), hatMat);
  hat.position.y = 1.48;

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.4, 12, 20), coatMat);
    arm.position.set(side * 0.32, 0.9, 0.08);
    arm.rotation.x = -0.35;
    arm.rotation.z = side * 0.18;
    person.add(arm);
  });

  person.add(scarf, head, hat);
  return person;
}

export function buildLaikaEndingZones(scene, roughnessMap) {
  const rand = createSeededRandom(2008);
  const dummy = new THREE.Object3D();

  // =========================================================================
  // ZONE D (0, 220, 0): VAST SPACE — TECHNICAL SPUTNIK 2, RED PLANET, ASTEROIDS
  // =========================================================================
  const vastSpaceGroup = new THREE.Group();
  vastSpaceGroup.position.set(0, 220, 0);

  // Highly Detailed Technical Sputnik 2 Spacecraft
  const craftGroup = new THREE.Group();
  const hullTex = createRocketHullTexture();
  const alloyMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ map: hullTex, color: 0xb7c0ba, metalness: 0.68, roughness: 0.34 }),
    { rimColor: new THREE.Color(0x7be0ff), rimStrength: 0.52 }
  );
  const darkMetalMat = new THREE.MeshPhysicalMaterial({ color: 0x2d3339, metalness: 0.78, roughness: 0.38 });
  const goldFoilMat = new THREE.MeshPhysicalMaterial({ color: 0xd4a442, metalness: 0.88, roughness: 0.28 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xb53228, roughness: 0.48 });

  // Conical Nose Payload Fairing (riveted aluminum)
  const coneBody = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.05, 40), alloyMat);
  coneBody.rotation.x = Math.PI / 2;
  coneBody.position.z = 0.55;

  // Soviet red telemetry band around fairing
  const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.61, 0.16, 40), redStripeMat);
  redBand.rotation.x = Math.PI / 2;
  redBand.position.z = -0.18;

  // Bolted interstage flange collar
  const flangeFront = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.045, 12, 40), darkMetalMat);
  flangeFront.position.z = -0.46;

  // Pressurized Service Module cylinder wrapped with gold MLI thermal band
  const aftRing = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 0.92, 40), alloyMat);
  aftRing.rotation.x = Math.PI / 2;
  aftRing.position.z = -0.92;
  const foilBand = new THREE.Mesh(new THREE.CylinderGeometry(0.695, 0.695, 0.26, 40), goldFoilMat);
  foilBand.rotation.x = Math.PI / 2;
  foilBand.position.z = -0.78;

  // 8 Exterior Radiator Cooling Fins & RCS Attitude Thruster Pods
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.78), darkMetalMat);
    rib.position.set(Math.cos(a) * 0.69, Math.sin(a) * 0.69, -0.96);
    rib.rotation.z = a;
    craftGroup.add(rib);
    if (i % 2 === 0) {
      const pod = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 10), darkMetalMat);
      pod.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, -1.24);
      pod.rotation.x = -Math.PI / 2;
      craftGroup.add(pod);
    }
  }

  // 4 Swept Sputnik-style Radio Whip Antennas
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 2.35, 8), antennaMat);
    ant.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, -0.88);
    ant.rotation.x = Math.PI / 2 + 0.28;
    ant.rotation.z = Math.cos(a) * 0.22;
    craftGroup.add(ant);
  }

  // Sculpted Aft Rocket Engine Bell (LatheGeometry) + subtle faint glow
  const bellProfile = [
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.24, -0.22),
    new THREE.Vector2(0.42, -0.58),
    new THREE.Vector2(0.46, -0.68),
  ];
  const engineBell = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 32), darkMetalMat);
  engineBell.rotation.x = Math.PI / 2;
  engineBell.position.z = -1.36;
  const bellInner = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshBasicMaterial({ color: 0x3b6c9e })
  );
  bellInner.position.z = -1.96;
  bellInner.rotation.y = Math.PI;

  // Recessed Brass Cabin Porthole Window + Warm Interior Glint
  const portFrame = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.036, 12, 24), goldFoilMat);
  portFrame.position.set(0.36, 0.24, 0.34);
  portFrame.rotation.y = 0.65;
  const warmPorthole = new THREE.Mesh(
    new THREE.CircleGeometry(0.2, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.0, 0.55) })
  );
  warmPorthole.position.set(0.37, 0.24, 0.35);
  warmPorthole.rotation.y = 0.65;

  const vanishStarGlint = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.32, 0.95) })
  );
  vanishStarGlint.scale.setScalar(0.001);
  craftGroup.add(
    coneBody, redBand, flangeFront, aftRing, foilBand,
    engineBell, bellInner, portFrame, warmPorthole, vanishStarGlint
  );
  vastSpaceGroup.add(craftGroup);

  // Realistic Mars-like RED PLANET (replaces black hole!)
  const redPlanetGroup = new THREE.Group();
  redPlanetGroup.position.set(-11, 10, -58);
  const redPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 48, 36),
    enhanceStylizedPBR(
      new THREE.MeshStandardMaterial({
        map: createRedPlanetTexture(1971),
        roughness: 0.88,
        metalness: 0.04,
      }),
      { rimColor: new THREE.Color(0xe88a5a), rimStrength: 0.52, rimPower: 2.8 }
    )
  );
  redPlanetGroup.add(redPlanet);
  vastSpaceGroup.add(redPlanetGroup);

  // Realistic Ringed Gas Giant Planet (upper-right cosmic depth)
  const ringedGroup = new THREE.Group();
  ringedGroup.position.set(14, -4, -56);
  ringedGroup.rotation.set(0.32, 0.2, 0.26);
  const gasPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 48, 36),
    new THREE.MeshStandardMaterial({
      map: createGasGiantTexture(808),
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const planetRing = new THREE.Mesh(
    new THREE.RingGeometry(8.2, 12.6, 64),
    new THREE.MeshBasicMaterial({
      color: 0xcbb696,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    })
  );
  planetRing.rotation.x = Math.PI / 2;
  ringedGroup.add(gasPlanet, planetRing);
  vastSpaceGroup.add(ringedGroup);

  // Realistic Cratered Rocky Moon / Planet (lower-left foreground depth)
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 36, 28),
    new THREE.MeshStandardMaterial({
      map: createCrateredPlanetTexture('#737c88', '#424954', 909),
      roughness: 0.92,
      metalness: 0.08,
    })
  );
  moonMesh.position.set(-10.5, -10.5, -38);
  vastSpaceGroup.add(moonMesh);

  // Realistic Sculpted Rocky Asteroids Belt drifting past the camera
  const asteroidMat = new THREE.MeshStandardMaterial({
    map: createCrateredPlanetTexture('#5c5751', '#35312d', 404),
    roughness: 0.94,
    metalness: 0.14,
    flatShading: true,
  });
  const asteroids = [];
  for (let i = 0; i < 20; i++) {
    const r = 0.28 + rand() * 0.72;
    const ast = new THREE.Mesh(createAsteroidGeometry(r, 1000 + i), asteroidMat);
    const ax = (rand() - 0.5) * 24;
    const ay = (rand() - 0.5) * 18;
    const az = -4 - rand() * 44;
    ast.position.set(ax, ay, az);
    vastSpaceGroup.add(ast);
    asteroids.push({
      mesh: ast,
      baseX: ax,
      rotSpeed: [(rand() - 0.5) * 0.7, (rand() - 0.5) * 0.8],
      drift: (rand() - 0.5) * 0.8,
    });
  }

  // Shimmering Layered Nebulae Clouds
  const nebSpecs = [
    { x: 16, y: 12, z: -85, s: 48, inner: 'rgba(124, 77, 198, 0.24)', mid: 'rgba(42, 82, 168, 0.11)', seed: 11 },
    { x: -18, y: -10, z: -92, s: 56, inner: 'rgba(38, 166, 178, 0.2)', mid: 'rgba(22, 68, 128, 0.1)', seed: 22 },
    { x: 4, y: -4, z: -104, s: 64, inner: 'rgba(196, 86, 118, 0.18)', mid: 'rgba(72, 42, 112, 0.09)', seed: 33 },
  ];
  const nebulae = [];
  nebSpecs.forEach((n, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: createNebulaTexture(n.inner, n.mid, n.seed),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.82,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(n.s, n.s), mat);
    mesh.position.set(n.x, n.y, n.z);
    vastSpaceGroup.add(mesh);
    nebulae.push({ mesh, mat, baseX: n.x, idx });
  });

  // 480 Twinkling Deep-Field Parallax Stars
  const starCount = 480;
  const deepStars = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.11, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfcf8ec }),
    starCount
  );
  const starSeeds = [];
  const starColor = new THREE.Color();
  const starPalette = [0xffffff, 0xffe4b5, 0xcbe8ff, 0x9bd6ff, 0xf7d1e8];
  for (let i = 0; i < starCount; i++) {
    const x = (rand() - 0.5) * 150;
    const y = (rand() - 0.5) * 140;
    const z = -10 - rand() * 145;
    const s = 0.35 + rand() * 1.25;
    const phase = rand() * Math.PI * 2;
    starSeeds.push({ x, y, z, s, phase });
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    deepStars.setMatrixAt(i, dummy.matrix);
    starColor.setHex(starPalette[Math.floor(rand() * starPalette.length)]);
    deepStars.setColorAt(i, starColor);
  }
  // 5 Animated Shooting Stars streaking diagonally across the cosmos
  const shooters = [];
  for (let i = 0; i < 5; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: 0xeef6ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const streak = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.09, 0.09), sMat);
    streak.rotation.z = -0.52;
    vastSpaceGroup.add(streak);
    shooters.push({
      mesh: streak,
      mat: sMat,
      trigger: 18.7 + i * 0.92,
      startX: -16 + i * 6.5,
      startY: 14 - (i % 3) * 5.0,
      z: -32 - i * 8,
    });
  }

  vastSpaceGroup.add(deepStars);
  scene.add(vastSpaceGroup);

  // =========================================================================
  // ZONE E (-80, 0, 0): MOSCOW LAIKA MEMORIAL — COMPACT BASE, HERO DOG FOCUS!
  // =========================================================================
  const memorialGroup = new THREE.Group();
  memorialGroup.position.set(-80, 0, 0);

  const plazaMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0xdce4ef, roughness: 0.78, roughnessMap, sheen: 0.35 }),
    { rimColor: new THREE.Color(0x9bcaff), rimStrength: 0.28 }
  );
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 0.6, 48), plazaMat);
  plaza.position.y = -0.3;
  plaza.receiveShadow = true;
  memorialGroup.add(plaza);

  // COMPACT LOW GRANITE BASE (keeps the bronze dog as the unmistakable star!)
  const graniteMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x353742, roughness: 0.45, roughnessMap, clearcoat: 0.2 })
  );
  const step1 = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.22, 3.2, 4, 0.06), graniteMat);
  step1.position.y = 0.11;
  step1.receiveShadow = true;
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.56, 1.9, 4, 0.08), graniteMat);
  plinth.position.y = 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const plaque = new THREE.Mesh(
    new RoundedBoxGeometry(1.32, 0.44, 0.05, 3, 0.02),
    new THREE.MeshPhysicalMaterial({
      map: createMemorialPlaqueTexture(),
      metalness: 0.75,
      roughness: 0.32,
    })
  );
  plaque.position.set(0, 0.5, 0.96);
  memorialGroup.add(step1, plinth, plaque);

  // --- OVERSIZED HERO BRONZE LAIKA STATUE (CUPPED HAND + ROCKET STEM) ---
  const bronzeMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xb88549,
      metalness: 0.86,
      roughness: 0.32,
      roughnessMap,
    }),
    { rimColor: new THREE.Color(0xffdba0), rimStrength: 0.52, rimPower: 2.6 }
  );

  const statueGroup = new THREE.Group();
  statueGroup.position.y = 0.78;

  // Compact sculpted rocket-to-hand base under the big hero dog
  const rocketStemProfile = [
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.42, 0.35),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.56, 1.05),
    new THREE.Vector2(0.01, 1.1),
  ];
  const rocketStem = new THREE.Mesh(new THREE.LatheGeometry(rocketStemProfile, 48), bronzeMat);
  rocketStem.castShadow = true;
  statueGroup.add(rocketStem);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.48, 0.36, 3, 0.03), bronzeMat);
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    fin.position.set(Math.cos(ang) * 0.46, 0.24, Math.sin(ang) * 0.46);
    fin.rotation.y = -ang;
    fin.castShadow = true;
    statueGroup.add(fin);
  }

  for (let f = -2; f <= 2; f++) {
    const tipPos = new THREE.Vector3(f * 0.16, 1.48, -0.34);
    const fingerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(f * 0.14, 0.98, -0.26),
      new THREE.Vector3(f * 0.18, 1.24, -0.46),
      tipPos,
    ]);
    const finger = new THREE.Mesh(new THREE.TubeGeometry(fingerCurve, 16, 0.06, 12, false), bronzeMat);
    const fingerCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), bronzeMat);
    fingerCap.position.copy(tipPos);
    statueGroup.add(finger, fingerCap);
  }

  // Scaled-up proud Hero Bronze Laika (main focal point!)
  const bronzeDog = new THREE.Group();
  bronzeDog.position.set(0, 1.08, 0.08);
  bronzeDog.scale.setScalar(1.85);

  const bTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 16, 28), bronzeMat);
  bTorso.rotation.x = Math.PI / 2 - 0.15;
  bTorso.position.y = 0.32;
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.185, 32, 24), bronzeMat);
  bHead.position.set(0, 0.62, 0.24);
  const bSnout = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.1, 0.19, 3, 0.04), bronzeMat);
  bSnout.position.set(0, 0.6, 0.4);
  bSnout.rotation.x = -0.25;
  [-0.1, 0.1].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.17, 16), bronzeMat);
    ear.position.set(ex, 0.78, 0.22);
    bronzeDog.add(ear);
  });
  [
    [-0.1, 0.16],
    [0.1, 0.16],
    [-0.11, -0.16],
    [0.11, -0.16],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 10, 16), bronzeMat);
    leg.position.set(lx, 0.15, lz);
    bronzeDog.add(leg);
  });
  const bTailEnd = new THREE.Vector3(0, 0.62, -0.2);
  const bTail = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.36, -0.22),
        new THREE.Vector3(0, 0.54, -0.32),
        bTailEnd,
      ]),
      16,
      0.042,
      12,
      false
    ),
    bronzeMat
  );
  const bTailCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), bronzeMat);
  bTailCap.position.copy(bTailEnd);
  bronzeDog.add(bTorso, bHead, bSnout, bTail, bTailCap);
  statueGroup.add(bronzeDog);
  memorialGroup.add(statueGroup);

  // Red Carnations & Glowing Candles neatly around the compact base
  const flowerMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0xc82e31, roughness: 0.72, sheen: 0.4 }));
  const stemMat = new THREE.MeshPhysicalMaterial({ color: 0x2d5938, roughness: 0.8 });
  const waxMat = new THREE.MeshPhysicalMaterial({ color: 0xede4d5, roughness: 0.52, sheen: 0.3 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.96, 0.4) });

  const candleFlames = [];
  for (let i = 0; i < 12; i++) {
    const ang = -Math.PI * 0.4 + (i / 11) * Math.PI * 0.8;
    const rad = 1.38 + (i % 2) * 0.2;
    const cx = Math.sin(ang) * rad;
    const cz = Math.cos(ang) * rad;

    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.18 + (i % 3) * 0.05, 16), waxMat);
    candle.position.set(cx, 0.31, cz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 12), flameMat);
    flame.position.set(cx, 0.45 + (i % 3) * 0.025, cz);
    memorialGroup.add(candle, flame);
    candleFlames.push({ flame, baseY: flame.position.y, phase: i * 1.1 });

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), stemMat);
    stem.rotation.z = Math.PI / 2;
    stem.rotation.y = ang + 0.3;
    stem.position.set(cx * 0.92, 0.24, cz * 0.92);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 16), flowerMat);
    bloom.position.set(cx * 0.88, 0.28, cz * 0.98);
    memorialGroup.add(stem, bloom);
  }

  // Focused uplight on the bronze dog statue herself
  const memorialGlow = new THREE.PointLight(0xffbe70, 26, 16, 2);
  memorialGlow.position.set(0.4, 2.2, 2.8);
  memorialGroup.add(memorialGlow);

  const visitors = [];
  const visitorSpecs = [
    { x: -2.4, z: 2.3, rot: 0.65, coat: 0x35495e, hat: 0x7a3e3e },
    { x: 2.3, z: 2.1, rot: -0.68, coat: 0x5c3d46, hat: 0xd6c7b2 },
    { x: -1.45, z: 3.4, rot: 0.35, coat: 0x3f594d, hat: 0x2a2e38 },
    { x: 1.55, z: 3.3, rot: -0.4, coat: 0x4b465c, hat: 0xc27d48 },
  ];
  visitorSpecs.forEach((v) => {
    const person = buildStylizedVisitor(v.coat, v.hat, roughnessMap);
    person.position.set(v.x, 0, v.z);
    person.rotation.y = v.rot;
    memorialGroup.add(person);
    visitors.push(person);
  });

  const mSnowCount = 120;
  const mSnow = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.04, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xebf1f8 }),
    mSnowCount
  );
  const mSnowSeeds = Array.from({ length: mSnowCount }, () => ({
    x: (rand() - 0.5) * 14,
    y: rand() * 9,
    z: (rand() - 0.5) * 14,
    speed: 0.7 + rand() * 0.6,
  }));
  memorialGroup.add(mSnow);
  scene.add(memorialGroup);

  function update(t) {
    // 1. Vast Space Vanish
    const vanishU = smoothstep(18.5, 23.2, t);
    craftGroup.position.set(vanishU * 2.0, vanishU * 3.0, -vanishU * 48.0);
    craftGroup.rotation.z = t * 0.22;
    craftGroup.rotation.y = 0.55 + vanishU * 0.7;
    const shrink = 1.0 - vanishU * 0.82;
    craftGroup.scale.setScalar(shrink);

    const starPulse = smoothstep(20.8, 22.4, t) * (1.0 - smoothstep(22.9, 23.5, t));
    vanishStarGlint.scale.setScalar(Math.max(0.001, starPulse * (1.1 + Math.sin(t * 14) * 0.2)));

    // Animate Red Planet, Gas Giant, Moon, Asteroids & Nebulae
    redPlanet.rotation.y = t * 0.06;
    gasPlanet.rotation.y = t * 0.08;
    moonMesh.rotation.y = t * 0.05;
    asteroids.forEach((a) => {
      a.mesh.rotation.x = t * a.rotSpeed[0];
      a.mesh.rotation.y = t * a.rotSpeed[1];
      a.mesh.position.x = a.baseX + Math.sin(t * 0.5 + a.drift * 5) * 0.45;
    });
    nebulae.forEach((n) => {
      n.mesh.position.x = n.baseX + Math.sin(t * 0.25 + n.idx) * 1.4;
      n.mat.opacity = 0.72 + Math.sin(t * 1.1 + n.idx * 1.7) * 0.14;
    });

    for (let i = 0; i < starCount; i++) {
      const s = starSeeds[i];
      const tw = 0.78 + 0.28 * Math.sin(t * 2.4 + s.phase);
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(s.s * tw);
      dummy.updateMatrix();
      deepStars.setMatrixAt(i, dummy.matrix);
    }
    deepStars.instanceMatrix.needsUpdate = true;

    // Shooting stars streaking cleanly across vast space
    shooters.forEach((sh) => {
      const dt = t - sh.trigger;
      if (dt < 0 || dt > 1.15) {
        sh.mat.opacity = 0;
        return;
      }
      const p = dt / 1.15;
      sh.mesh.position.set(sh.startX + p * 22.0, sh.startY - p * 12.5, sh.z);
      sh.mat.opacity = Math.sin(p * Math.PI) * 0.85;
    });

    // 2. Memorial Candle Flicker & Statue Pop
    memorialGlow.intensity = 24 + Math.sin(t * 9.0) * 3.0;
    candleFlames.forEach((cf) => {
      cf.flame.scale.set(1, 0.9 + Math.sin(t * 12 + cf.phase) * 0.16, 1);
    });
    visitors.forEach((p, idx) => {
      p.scale.y = 1.0 + Math.sin(t * 2.0 + idx) * 0.015;
    });

    const statScale = 0.96 + springStep(t, 23.5, 90, 14) * 0.04;
    statueGroup.scale.setScalar(statScale);

    for (let i = 0; i < mSnowCount; i++) {
      const s = mSnowSeeds[i];
      const y = 9 - ((s.y + t * s.speed) % 9);
      dummy.position.set(s.x + Math.sin(t * 1.4 + i) * 0.22, y, s.z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mSnow.setMatrixAt(i, dummy.matrix);
    }
    mSnow.instanceMatrix.needsUpdate = true;
  }

  return { vastSpaceGroup, memorialGroup, update };
}
