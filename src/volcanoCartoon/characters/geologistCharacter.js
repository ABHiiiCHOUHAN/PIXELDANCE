import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { enhanceStylizedPBR } from '../shaders/stylizedPBR.js';
import { createPaintedIrisTexture } from '../textures/proceduralTextures.js';
import { applySquashStretch, getBlinkAmount } from '../animation/motionMath.js';

export function buildGeologistCharacter(roughnessMap) {
  const rootGroup = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.y = 0.95;
  rootGroup.add(pelvisGroup);

  const skinMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4bfa0,
      roughness: 0.68,
      roughnessMap,
      sheen: 0.2,
      sheenColor: new THREE.Color(0xffd6bd),
      sheenRoughness: 0.72,
    }),
    { sssColor: new THREE.Color(0xff7f50), sssStrength: 0.10, rimStrength: 0.12 }
  );

  const jacketMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xe86138, // 10% hero focal accent coral
      roughness: 0.88,
      roughnessMap,
      sheen: 0.35,
      sheenRoughness: 0.85,
    }),
    { rimStrength: 0.14, sssStrength: 0.08 }
  );

  const pantsMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x2f4159, roughness: 0.9, roughnessMap }),
    { rimStrength: 0.10, sssStrength: 0.05 }
  );

  const bootMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({ color: 0x3b2c26, roughness: 0.58 }),
    { rimStrength: 0.10, sssStrength: 0.04 }
  );

  const helmetMat = enhanceStylizedPBR(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8b63a,
      roughness: 0.36,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    }),
    { rimStrength: 0.14, sssStrength: 0.04 }
  );

  // --- PELVIS & CHUNKY BOOTS ---
  const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.32, 0.48, 4, 0.12), pantsMat);
  pelvis.castShadow = true;
  pelvisGroup.add(pelvis);

  function makeLeg(side) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.2, -0.1, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 16, 32), pantsMat);
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.26, 0.48, 4, 0.1), bootMat);
    boot.position.set(0, -0.72, 0.08);
    boot.castShadow = true;
    const sole = new THREE.Mesh(
      new RoundedBoxGeometry(0.35, 0.08, 0.52, 3, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0x1c1926, roughness: 0.9 })
    );
    sole.position.set(0, -0.82, 0.08);
    legGroup.add(thigh, boot, sole);
    return legGroup;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  pelvisGroup.add(leftLeg, rightLeg);

  // --- TORSO, COLLAR, BELT, BACKPACK & ARMS ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.14;
  pelvisGroup.add(torsoGroup);

  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.88, 0.54, 5, 0.18), jacketMat);
  torso.position.y = 0.44;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Brass belt buckle & strap
  const belt = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.12, 0.58, 3, 0.04), bootMat);
  belt.position.y = 0.08;
  const buckle = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.14, 0.08, 3, 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0xe6b84c, metalness: 0.9, roughness: 0.26 })
  );
  buckle.position.set(0, 0.08, 0.29);
  torsoGroup.add(belt, buckle);

  // Stylized teal field backpack
  const packMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x2a9d8f, roughness: 0.82, roughnessMap }));
  const backpack = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.72, 0.34, 4, 0.12), packMat);
  backpack.position.set(0, 0.46, -0.38);
  backpack.castShadow = true;
  torsoGroup.add(backpack);

  // Scarf with dangling tail (for follow-through lag)
  const scarfMat = enhanceStylizedPBR(new THREE.MeshPhysicalMaterial({ color: 0x233d4d, roughness: 0.9, sheen: 0.7 }));
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 16, 32), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.9;
  const scarfTail = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.52, 0.08, 3, 0.04), scarfMat);
  scarfTail.position.set(0.24, 0.65, 0.24);
  torsoGroup.add(scarfRing, scarfTail);

  function makeArm(side) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.46, 0.74, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.44, 16, 32), jacketMat);
    sleeve.position.y = -0.26;
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 24), skinMat);
    hand.position.y = -0.56;
    arm.add(sleeve, hand);
    return arm;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  // --- NECK & EXPRESSIVE HEAD (1:2.6 Cartoon Ratio) ---
  const neckGroup = new THREE.Group();
  neckGroup.position.y = 0.92;
  torsoGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.42;
  neckGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.48, 48, 48), skinMat);
  headMesh.scale.set(1.02, 1.06, 0.98);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Sculpted button nose, ears & expressive cartoon mouth
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 24), skinMat);
  nose.position.set(0, -0.02, 0.48);
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x3b1822 })
  );
  mouth.scale.set(1.25, 0.25, 0.5);
  mouth.position.set(0, -0.18, 0.44);
  headGroup.add(nose, mouth);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), skinMat);
    ear.position.set(side * 0.47, 0.0, -0.02);
    headGroup.add(ear);
  });

  // --- MULTI-LAYERED PIXAR EYES ---
  const irisTex = createPaintedIrisTexture('#24828c', '#82ece0');
  const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xfdfbf7, roughness: 0.14, clearcoat: 0.8 });
  const irisMat = new THREE.MeshPhysicalMaterial({ map: irisTex, roughness: 0.12, clearcoat: 1.0 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x141224 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xfcfaf5,
    transparent: true,
    opacity: 0.16,
    roughness: 0.02,
    clearcoat: 1.0,
    ior: 1.5,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xfcfaf5 });
  const browMat = new THREE.MeshPhysicalMaterial({ color: 0x3b261e, roughness: 0.85 });

  const eyelids = [];
  const eyebrows = [];
  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.17, 0.08, 0.41);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.115, 32, 32), scleraMat);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.068, 32), irisMat);
    iris.position.z = 0.112;
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.036, 24), pupilMat);
    pupil.position.z = 0.115;
    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 32), corneaMat);

    // 2 crisp specular catchlights
    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), catchlightMat);
    catch1.position.set(0.032, 0.036, 0.122);
    const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 12), catchlightMat);
    catch2.position.set(-0.026, -0.024, 0.122);

    // Upper eyelid dome for blinking
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(0.124, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    lid.rotation.x = -0.95; // Open state
    eyelids.push(lid);

    // 3D sculpted eyebrow
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.11, 8, 16), browMat);
    brow.rotation.z = Math.PI / 2 - side * 0.12;
    brow.position.set(side * 0.17, 0.23, 0.45);
    eyebrows.push(brow);

    eyeGroup.add(sclera, iris, pupil, cornea, catch1, catch2, lid);
    headGroup.add(eyeGroup, brow);
  });

  // Safety helmet + glowing headlamp (practical emissive accent)
  const helmetDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  helmetDome.position.y = 0.12;
  const helmetBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.06, 48), helmetMat);
  helmetBrim.position.set(0, 0.12, 0.06);
  const lampBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.18, 0.12, 0.12, 3, 0.03),
    new THREE.MeshPhysicalMaterial({ color: 0x262936, roughness: 0.4 })
  );
  lampBody.position.set(0, 0.3, 0.51);
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.048, 24),
    new THREE.MeshBasicMaterial({ color: 0xd9cb8b })
  );
  lampLens.position.set(0, 0.3, 0.575);
  headGroup.add(helmetDome, helmetBrim, lampBody, lampLens);

  // Align feet cleanly to y = 0 (Grounding Rule)
  rootGroup.position.y = 0;

  function update(t, shockFactor = 0, runFactor = 0) {
    // Living idle breathing -> frantic running squash/stretch bounce
    const breath = Math.sin(t * 2.4) * 0.025;
    const runBounce = Math.abs(Math.sin(t * 14.0)) * 0.14 * runFactor;
    applySquashStretch(torsoGroup, 1.0 + breath + shockFactor * 0.08 + runBounce);

    // Expressive head tilt, forward panic lean, eyebrow raise & wide O-gasp mouth
    torsoGroup.rotation.x = runFactor * 0.28;
    headGroup.rotation.x = -0.16 - shockFactor * 0.22 + Math.sin(t * 1.4) * 0.04;
    headGroup.rotation.y = runFactor > 0.1 ? Math.sin(t * 10.0) * 0.22 : Math.sin(t * 0.9) * 0.12;
    mouth.scale.set(
      1.25 - shockFactor * 0.22,
      0.24 + shockFactor * 1.15 + Math.abs(Math.sin(t * 14.0)) * 0.25 * runFactor,
      0.55
    );

    // Natural blink cycle (stays wide open in terror!)
    const blink = getBlinkAmount(t) * (1.0 - shockFactor);
    eyelids.forEach((lid) => {
      lid.rotation.x = THREE.MathUtils.lerp(-0.95, 0.15, blink);
    });
    eyebrows.forEach((b, bi) => {
      b.position.y = 0.23 + shockFactor * 0.095;
      b.rotation.z = (Math.PI / 2) + (bi === 0 ? 1 : -1) * (0.12 + shockFactor * 0.24);
    });

    // Rapid running leg stride + flailing panicked arms + streaming scarf!
    const stride = Math.sin(t * 14.0) * 0.92 * runFactor;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    scarfTail.rotation.z = Math.sin((t - 0.12) * (runFactor > 0.1 ? 12.0 : 3.8)) * (0.12 + shockFactor * 0.45);
    scarfTail.rotation.x = runFactor * 0.55;
    leftArm.rotation.z = 0.18 + shockFactor * 1.45;
    rightArm.rotation.z = -0.18 - shockFactor * 1.45;
    leftArm.rotation.x = -stride * 0.75;
    rightArm.rotation.x = stride * 0.75;

    // Physical hop during sprint
    rootGroup.position.y = Math.abs(Math.sin(t * 14.0)) * 0.48 * runFactor;
  }

  return { rootGroup, update };
}
