import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { enhanceStylizedPBR } from '../shaders/stylizedPBR.js';
import { createDogIrisTexture } from '../textures/proceduralTextures.js';
import { applySquashStretch, getBlinkAmount } from '../animation/motionMath.js';

export function buildLaikaCharacter(roughnessMap) {
  const rootGroup = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.62;
  rootGroup.add(pelvisGroup);

  const furCreamMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xdccab2,
      roughness: 0.84,
      roughnessMap,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xe8d9c5),
      sheenRoughness: 0.8,
    }),
    { sssColor: new THREE.Color(0xd99b6c), sssStrength: 0.1 }
  );

  const furSableMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0x523828,
      roughness: 0.86,
      roughnessMap,
      sheen: 0.35,
      sheenRoughness: 0.82,
    }),
    { sssStrength: 0.08 }
  );

  const harnessMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9d2c3, // Historically accurate soft canvas flight vest
      roughness: 0.86,
      roughnessMap,
      sheen: 0.65,
    })
  );

  const leatherMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0x6e5d49, // Olive-tan leather webbing straps
      roughness: 0.72,
      roughnessMap,
    })
  );

  const sensorMetalMat = new THREE.MeshPhysicalMaterial({ color: 0xb9c2c6, metalness: 0.9, roughness: 0.28 });
  const wireMat = new THREE.MeshPhysicalMaterial({ color: 0x454a4d, roughness: 0.82 });
  const brassMat = new THREE.MeshPhysicalMaterial({ color: 0xc9a24c, metalness: 0.9, roughness: 0.28 });
  const noseMat = new THREE.MeshPhysicalMaterial({ color: 0x221b26, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.06 });

  // --- TORSO & CHEST FLUFF ---
  const torsoGroup = new THREE.Group();
  pelvisGroup.add(torsoGroup);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.58, 24, 36), furCreamMat);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  torsoGroup.add(body);

  const saddlePatch = new THREE.Mesh(new THREE.SphereGeometry(0.325, 32, 24), furSableMat);
  saddlePatch.scale.set(1.02, 0.88, 1.35);
  saddlePatch.position.set(0, 0.06, -0.04);
  torsoGroup.add(saddlePatch);

  const chestFluff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 24), furCreamMat);
  chestFluff.position.set(0, -0.02, 0.34);
  torsoGroup.add(chestFluff);

  // --- HISTORICALLY ACCURATE CANVAS & LEATHER HARNESS + MEDICAL SENSORS ---
  const harnessGroup = new THREE.Group();
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.345, 0.42, 32), harnessMat);
  vest.rotation.x = Math.PI / 2;
  vest.position.z = 0.04;
  const strapFront = new THREE.Mesh(new THREE.TorusGeometry(0.342, 0.032, 14, 36), leatherMat);
  strapFront.position.z = 0.16;
  const strapBack = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.03, 14, 36), leatherMat);
  strapBack.position.z = -0.14;
  const topBridge = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.055, 0.42, 3, 0.025), leatherMat);
  topBridge.position.set(0, 0.34, 0.01);
  const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 12, 24), brassMat);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.set(0, 0.38, 0.01);

  // Brushed-silver medical telemetry electrode discs + thin braided wires
  const electrodeL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 16), sensorMetalMat);
  electrodeL.rotation.z = Math.PI / 2;
  electrodeL.position.set(-0.345, 0.02, 0.06);
  const electrodeR = electrodeL.clone();
  electrodeR.position.x = 0.345;
  const sensorWireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.02, 0.06),
    new THREE.Vector3(-0.36, -0.12, -0.05),
    new THREE.Vector3(-0.28, -0.22, -0.28),
  ]);
  const sensorWire = new THREE.Mesh(new THREE.TubeGeometry(sensorWireCurve, 16, 0.01, 8, false), wireMat);
  const chainL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 8), sensorMetalMat);
  chainL.position.set(-0.24, -0.18, -0.12);
  const chainR = chainL.clone();
  chainR.position.x = 0.24;

  const telemetryLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0x5fd9a6 })
  );
  telemetryLed.position.set(0.05, 0.37, 0.14);
  harnessGroup.add(vest, strapFront, strapBack, topBridge, brassRing, electrodeL, electrodeR, sensorWire, chainL, chainR, telemetryLed);
  torsoGroup.add(harnessGroup);

  // --- FOUR ARTICULATED LEGS & PAWS ---
  const legs = [];
  [
    [-0.18, 0.28],
    [0.18, 0.28],
    [-0.19, -0.28],
    [0.19, -0.28],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, -0.16, lz);
    const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.3, 16, 24), furCreamMat);
    limb.position.y = -0.2;
    limb.castShadow = true;
    const paw = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.12, 0.24, 4, 0.05), furCreamMat);
    paw.position.set(0, -0.4, 0.04);
    paw.castShadow = true;
    leg.add(limb, paw);
    pelvisGroup.add(leg);
    legs.push(leg);
  });

  // --- CURVED WAGGING TAIL (TubeGeometry + solid rounded tip cap) ---
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.12, -0.44);
  const tailEnd = new THREE.Vector3(0, 0.5, 0.06);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.19, -0.24),
    new THREE.Vector3(0, 0.44, -0.14),
    tailEnd,
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 24, 0.08, 16, false), furSableMat);
  tailMesh.castShadow = true;
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 16), furSableMat);
  tailTip.position.copy(tailEnd);
  tailGroup.add(tailMesh, tailTip);
  torsoGroup.add(tailGroup);

  // --- NECK & EXPRESSIVE HEAD ---
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.22, 0.36);
  torsoGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.26, 0.12);
  neckGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 36), furCreamMat);
  cranium.scale.set(1.04, 1.0, 1.05);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.366, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.48), furSableMat);
  mask.rotation.x = -0.25;
  headGroup.add(mask);

  const snout = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.2, 0.34, 4, 0.09), furCreamMat);
  snout.position.set(0, -0.08, 0.34);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.078, 24, 24), noseMat);
  nose.scale.set(1.25, 0.88, 0.9);
  nose.position.set(0, -0.02, 0.51);
  headGroup.add(snout, nose);

  const leftEar = new THREE.Group();
  leftEar.position.set(-0.24, 0.28, -0.02);
  const earMeshL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 24), furSableMat);
  earMeshL.position.y = 0.12;
  earMeshL.rotation.z = 0.22;
  leftEar.add(earMeshL);

  const rightEar = new THREE.Group();
  rightEar.position.set(0.24, 0.28, -0.02);
  const earMeshR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 24), furSableMat);
  earMeshR.position.y = 0.1;
  earMeshR.rotation.z = -0.42;
  earMeshR.rotation.x = 0.25;
  rightEar.add(earMeshR);
  headGroup.add(leftEar, rightEar);

  // --- MULTI-LAYERED PIXAR DOG EYES ---
  const irisTex = createDogIrisTexture();
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xfdfbf7, roughness: 0.14, clearcoat: 0.9 });
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTex, roughness: 0.1, clearcoat: 1.0 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x141224 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xfcfaf5,
    transparent: true,
    opacity: 0.16,
    roughness: 0.02,
    clearcoat: 1.0,
    ior: 1.5,
  });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xfcfaf5 });
  const browMat = new THREE.MeshPhysicalMaterial({ color: 0x452d20, roughness: 0.85 });

  const eyelids = [];
  const eyebrows = [];
  [-1, 1].forEach((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.15, 0.07, 0.31);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.095, 32, 32), scleraMat);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.064, 32), irisMat);
    iris.position.z = 0.092;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.036, 24), pupilMat);
    pupil.position.z = 0.095;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 32), corneaMat);

    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 12), catchMat);
    catch1.position.set(0.028, 0.032, 0.102);
    const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 12), catchMat);
    catch2.position.set(-0.022, -0.02, 0.102);

    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.104, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      furSableMat
    );
    lid.rotation.x = -0.95;
    eyelids.push(lid);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.085, 8, 16), browMat);
    brow.rotation.z = Math.PI / 2 + side * 0.18;
    brow.position.set(side * 0.15, 0.2, 0.34);
    eyebrows.push(brow);

    eye.add(sclera, iris, pupil, cornea, catch1, catch2, lid);
    headGroup.add(eye, brow);
  });

  // Historically accurate: NO glass bubble helmet on Laika
  function update(t, { inSpace = false, showHarness = false, wonder = 0, sad = 0 } = {}) {
    harnessGroup.visible = showHarness;

    const breath = Math.sin(t * 2.8) * 0.025;
    applySquashStretch(torsoGroup, 1.0 + breath);

    if (inSpace) {
      pelvisGroup.position.y = 0.72 + Math.sin(t * 1.9) * 0.12;
      pelvisGroup.rotation.z = Math.sin(t * 1.3) * 0.08;
      legs[1].rotation.x = -0.95 + Math.sin(t * 2.2) * 0.08;
      legs[0].rotation.x = -0.35 + Math.cos(t * 1.8) * 0.1;
      legs[2].rotation.x = 0.25 + Math.sin(t * 1.6) * 0.1;
      legs[3].rotation.x = 0.3 + Math.cos(t * 1.5) * 0.1;
    } else {
      pelvisGroup.position.y = 0.62;
      pelvisGroup.rotation.z = 0;
      legs.forEach((l) => (l.rotation.x = 0));
    }

    headGroup.rotation.z = Math.sin(t * 1.2) * 0.12 + wonder * 0.12 - sad * 0.08;
    headGroup.rotation.x = -0.06 - wonder * 0.14 + sad * 0.22;
    leftEar.rotation.z = Math.sin((t - 0.1) * 3.2) * 0.06 + sad * 0.34;
    rightEar.rotation.z = -Math.sin((t - 0.12) * 3.2) * 0.08 - sad * 0.34;

    tailGroup.rotation.y = Math.sin(t * (inSpace ? 5.0 : Math.max(2.0, 9.0 - sad * 6.5))) * (0.45 - sad * 0.28);

    const blink = getBlinkAmount(t);
    eyelids.forEach((lid) => (lid.rotation.x = THREE.MathUtils.lerp(-0.95, 0.15, blink)));
    eyebrows.forEach((b, i) => {
      const side = i === 0 ? -1 : 1;
      b.position.y = 0.2 + wonder * 0.035 - sad * 0.015;
      b.rotation.z = Math.PI / 2 + side * (0.18 - sad * 0.42);
    });
  }

  return { rootGroup, update };
}
