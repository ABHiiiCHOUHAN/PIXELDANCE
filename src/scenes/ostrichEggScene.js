import * as THREE from "three";

export function createOstrichEggScene({
  toonGradientMap,
  textures,
  audio,
}) {
  const { texDitherMetal, texHalftoneFuel, texStippleAsphalt } = textures;
  const { playTone, playNoise, STEP_SEC } = audio;

  const PALETTE = {
    bgSavanna: 0x4b8fd6,
    bgKitchen: 0x162238,
    eggCream: 0xf6eedc,
    eggShade: 0xd8cbb2,
    yolkGold: 0xffb800,
    yolkBright: 0xffe047,
    bootBrown: 0x5c361d,
    bootSole: 0x181f29,
    savannaSand: 0xd4a46a,
    savannaDirt: 0x9c6b3b,
    ostrichBlack: 0x161b24,
    ostrichPink: 0xe69c88,
    acaciaGreen: 0x3b7a47,
    skilletDark: 0x1b222e,
    drillCyan: 0x2ce8f5,
    steelLight: 0x9bb2c9,
    amber: 0xffb000,
    amberBright: 0xffd24c,
    coral: 0xff4d33,
    cyan: 0x2ce8f5,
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

  const actionPointLight = new THREE.PointLight(PALETTE.amber, 0, 6.5, 1.3);
  root.add(actionPointLight);

  // ==========================================================================
  // Shared Gravel / Savanna / Counter Environment
  // ==========================================================================
  const envGroup = new THREE.Group();
  root.add(envGroup);

  const groundMat = makeToonMat(PALETTE.savannaSand, { map: texStippleAsphalt });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(36, 28), groundMat);
  groundPlane.rotation.x = -Math.PI * 0.5;
  groundPlane.position.set(0, 0, -2);
  envGroup.add(groundPlane);

  const gravelDots = [];
  const gravelMat = makeToonMat(PALETTE.savannaDirt);
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), gravelMat);
    g.position.set(((i * 37) % 24) / 6 - 2.0, 0.02, ((i * 53) % 16) / 6 - 1.2);
    envGroup.add(g);
    gravelDots.push(g);
  }

  // Distant Acacia / Horizon Silhouettes (visible in Act 2 Story)
  const savannaHorizon = new THREE.Group();
  envGroup.add(savannaHorizon);
  const mesaMat = makeToonMat(0x7c5b46);
  for (const [mx, my, mz, mw, mh] of [
    [-4.2, 0.55, -8.5, 2.8, 1.1],
    [0.5, 0.42, -9.2, 3.6, 0.84],
    [4.4, 0.65, -8.8, 2.6, 1.3],
  ]) {
    const mesa = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, 1.2), mesaMat);
    mesa.position.set(mx, my, mz);
    savannaHorizon.add(mesa);
  }
  const treeMat = makeToonMat(PALETTE.acaciaGreen);
  const trunkMat = makeToonMat(PALETTE.bootBrown);
  for (const tx of [-2.4, 2.1]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), trunkMat);
    tr.position.set(tx, 0.42, -4.5);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.24, 0.7), treeMat);
    top.position.set(tx, 0.92, -4.5);
    savannaHorizon.add(tr, top);
  }

  // ==========================================================================
  // Rig 1 (0.0s - 3.0s): Hook — Heavy Boot Stepping on Massive Ostrich Egg
  // ==========================================================================
  const rigHook = new THREE.Group();
  root.add(rigHook);

  const eggMat = makeToonMat(PALETTE.eggCream, { map: texHalftoneFuel });
  const hookEgg = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), eggMat);
  hookEgg.scale.set(0.92, 1.18, 0.92);
  hookEgg.position.set(0, 0.54, 0); // bottom ~0.00, top ~1.08
  rigHook.add(hookEgg);

  const eggShadow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.012, 12),
    new THREE.MeshBasicMaterial({ color: 0x2a1d12, transparent: true, opacity: 0.42 }),
  );
  eggShadow.position.set(0, 0.006, 0);
  rigHook.add(eggShadow);

  // Heavy Work Boot + Leg
  const bootGroup = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.32), makeToonMat(PALETTE.bootSole));
  sole.position.set(0.06, 0.045, 0);
  const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.29), makeToonMat(PALETTE.bootBrown));
  bootUpper.position.set(0.04, 0.20, 0);
  const ankle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.25), makeToonMat(0x284770));
  ankle.position.set(-0.08, 0.55, 0);
  bootGroup.add(sole, bootUpper, ankle);
  bootGroup.position.set(0, 1.08, 0);
  rigHook.add(bootGroup);

  const shockRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.032, 6, 14),
    new THREE.MeshBasicMaterial({ color: PALETTE.amberBright, transparent: true, opacity: 0.85 }),
  );
  shockRing.rotation.x = Math.PI * 0.5;
  shockRing.position.set(0, 0.04, 0);
  rigHook.add(shockRing);

  // ==========================================================================
  // Rig 2 (3.0s - 7.0s): Story — Striding Ostrich + Egg in Savanna Dirt Scrape
  // ==========================================================================
  const rigStory = new THREE.Group();
  root.add(rigStory);

  const ostrichGroup = new THREE.Group();
  const plumeMat = makeToonMat(PALETTE.ostrichBlack);
  const plumeWhiteMat = makeToonMat(PALETTE.eggCream);
  const skinMat = makeToonMat(PALETTE.ostrichPink);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.56), plumeMat);
  body.position.set(0, 0.92, 0);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.42), plumeWhiteMat);
  tail.position.set(-0.52, 0.96, 0);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.14), skinMat);
  neck.position.set(0.38, 1.46, 0);
  neck.rotation.z = -0.15;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), skinMat);
  head.position.set(0.48, 1.86, 0);
  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.10), makeToonMat(PALETTE.amber));
  beak.position.set(0.66, 1.84, 0);
  ostrichGroup.add(body, tail, neck, head, beak);

  const ostrichLegs = [];
  for (const lz of [-0.15, 0.15]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.68, 0.10), skinMat);
    leg.position.set(0, 0.34, lz);
    ostrichGroup.add(leg);
    ostrichLegs.push(leg);
  }
  ostrichGroup.position.set(-0.35, 0, -0.3);
  rigStory.add(ostrichGroup);

  const nestEggGroup = new THREE.Group();
  const dirtRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.10, 6, 12),
    makeToonMat(PALETTE.savannaDirt),
  );
  dirtRim.rotation.x = Math.PI * 0.5;
  dirtRim.position.y = 0.06;
  const wildEgg = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), eggMat);
  wildEgg.scale.set(0.92, 1.18, 0.92);
  wildEgg.position.y = 0.42;
  nestEggGroup.add(dirtRim, wildEgg);
  nestEggGroup.position.set(0.55, 0, 0.25);
  rigStory.add(nestEggGroup);

  const stampedeRings = [];
  for (let i = 0; i < 2; i++) {
    const sr = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.03, 6, 12),
      new THREE.MeshBasicMaterial({ color: PALETTE.coral }),
    );
    sr.rotation.x = Math.PI * 0.5;
    sr.position.set(0.55, 0.05, 0.25);
    rigStory.add(sr);
    stampedeRings.push(sr);
  }

  // ==========================================================================
  // Rig 3 (7.0s - 11.0s): Twist — Power Drill + Pouring 24-Egg Yolk into Skillet
  // ==========================================================================
  const rigTwist = new THREE.Group();
  root.add(rigTwist);

  const twistEgg = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), eggMat);
  twistEgg.scale.set(0.92, 1.18, 0.92);
  twistEgg.position.set(-0.55, 0.52, 0);
  rigTwist.add(twistEgg);

  // Power Drill
  const drillGroup = new THREE.Group();
  const drillBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.36, 0.22),
    makeToonMat(PALETTE.drillCyan),
  );
  drillBody.position.y = 0.32;
  const drillHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.14),
    makeToonMat(PALETTE.skilletDark),
  );
  drillHandle.position.set(-0.22, 0.36, 0);
  const drillBit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.012, 0.24, 8),
    makeToonMat(PALETTE.steelLight),
  );
  drillBit.position.y = 0.04;
  drillGroup.add(drillBody, drillHandle, drillBit);
  drillGroup.position.set(-0.55, 1.05, 0);
  rigTwist.add(drillGroup);

  // Giant Cast-Iron Skillet + Massive Golden Yolk
  const skilletGroup = new THREE.Group();
  const panBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.64, 0.18, 14),
    makeToonMat(PALETTE.skilletDark),
  );
  panBody.position.y = 0.09;
  const panHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.08, 0.14),
    makeToonMat(PALETTE.skilletDark),
  );
  panHandle.position.set(0.92, 0.14, 0);
  const eggWhitePool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.60, 0.60, 0.05, 14),
    makeToonMat(PALETTE.white),
  );
  eggWhitePool.position.y = 0.18;
  const megaYolk = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    makeToonMat(PALETTE.yolkGold, {
      emissive: new THREE.Color(PALETTE.yolkBright),
      emissiveIntensity: 0.35,
    }),
  );
  megaYolk.scale.set(1.1, 0.65, 1.1);
  megaYolk.position.y = 0.24;
  skilletGroup.add(panBody, panHandle, eggWhitePool, megaYolk);
  skilletGroup.position.set(0.45, 0, 0.12);
  rigTwist.add(skilletGroup);

  // ==========================================================================
  // Rig 4 (11.0s - 15.0s): Question — Giant Omelet Platter + 2-Hour Boiled Egg
  // ==========================================================================
  const rigQuestion = new THREE.Group();
  root.add(rigQuestion);

  const platter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.78, 0.10, 14),
    makeToonMat(PALETTE.white),
  );
  platter.position.set(0, 0.05, 0);
  rigQuestion.add(platter);

  const giantOmelet = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.30, 0.78),
    makeToonMat(PALETTE.yolkGold, {
      map: texHalftoneFuel,
      emissive: new THREE.Color(PALETTE.amber),
      emissiveIntensity: 0.25,
    }),
  );
  giantOmelet.position.set(0, 0.26, 0);
  rigQuestion.add(giantOmelet);

  const boiledEgg = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10),
    makeToonMat(PALETTE.eggCream),
  );
  boiledEgg.scale.set(0.92, 1.18, 0.92);
  boiledEgg.position.set(0, 0.66, 0);
  rigQuestion.add(boiledEgg);

  const timerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.032, 6, 16),
    new THREE.MeshBasicMaterial({ color: PALETTE.cyan }),
  );
  timerRing.position.set(0, 0.72, -0.2);
  rigQuestion.add(timerRing);

  // ==========================================================================
  // Projection Anchors & Instanced Particles
  // ==========================================================================
  const anchorHookEgg = new THREE.Object3D();
  anchorHookEgg.position.set(0, 0.65, 0.42);
  root.add(anchorHookEgg);

  const anchorWildEgg = new THREE.Object3D();
  anchorWildEgg.position.set(0.55, 0.55, 0.42);
  root.add(anchorWildEgg);

  const anchorSkillet = new THREE.Object3D();
  anchorSkillet.position.set(0.45, 0.35, 0.5);
  root.add(anchorSkillet);

  const anchorOmelet = new THREE.Object3D();
  anchorOmelet.position.set(0, 0.55, 0.45);
  root.add(anchorOmelet);

  const ANCHOR_MAP = {
    hookEgg: anchorHookEgg,
    wildEgg: anchorWildEgg,
    skillet: anchorSkillet,
    omelet: anchorOmelet,
  };

  const PARTICLE_COUNT = 42;
  const particleMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.065, 0.065, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    PARTICLE_COUNT,
  );
  root.add(particleMesh);

  const particleSeeds = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    phase: i / PARTICLE_COUNT,
    xOff: (((i * 29) % 100) / 100 - 0.5) * 3.0,
    yOff: (((i * 53) % 100) / 100) * 1.6 + 0.1,
    zOff: (((i * 71) % 100) / 100 - 0.5) * 1.8,
    speed: 0.45 + ((i * 13) % 7) * 0.05,
  }));
  const dummyObj = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const colGold = new THREE.Color(PALETTE.yolkBright);
  const colCyan = new THREE.Color(PALETTE.cyan);
  const colCoral = new THREE.Color(PALETTE.coral);

  function getCameraPose(t) {
    if (t < 3.0) {
      return { pos: [0.12, 1.55, 7.6], target: [0.10, 0.62, 0.0], fov: 26 };
    }
    if (t < 5.0) {
      return { pos: [0.15, 2.05, 9.6], target: [0.12, 0.68, 0.0], fov: 26 };
    }
    if (t < 7.0) {
      const z = THREE.MathUtils.clamp((t - 5.0) / 0.4, 0, 1);
      const e = 1 - Math.pow(1 - z, 3);
      return {
        pos: [THREE.MathUtils.lerp(0.15, 0.55, e), THREE.MathUtils.lerp(2.05, 1.65, e), THREE.MathUtils.lerp(9.6, 7.5, e)],
        target: [THREE.MathUtils.lerp(0.12, 0.50, e), THREE.MathUtils.lerp(0.68, 0.46, e), 0.15],
        fov: 26,
      };
    }
    if (t < 11.0) {
      return { pos: [0.12, 2.15, 8.8], target: [0.12, 0.52, 0.0], fov: 26 };
    }
    return { pos: [0.12, 1.95, 8.2], target: [0.12, 0.48, 0.0], fov: 26 };
  }

  // ==========================================================================
  // 120 BPM Fast-Tempo Beat + Sudden Beat Drop at 0:03 (Step 24) + Foley SFX
  // ==========================================================================
  const BASS_DROP = [146.83, 0, 146.83, 146.83, 174.61, 0, 196.0, 0, 220.0, 0, 196.0, 0, 174.61, 0, 130.81, 0];
  const LEAD_HOOK = [587.33, 0, 0, 0, 698.46, 0, 0, 0, 880.0, 0, 0, 0, 698.46, 0, 587.33, 0];
  const LEAD_DROP = [587.33, 880.0, 1046.5, 880.0, 1174.66, 0, 1046.5, 880.0, 587.33, 880.0, 1318.51, 0, 1174.66, 1046.5, 880.0, 0];

  function triggerStepAudio(stepIdx0) {
    const stepInBar = stepIdx0 % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const subStep = stepInBar % 4;
    const t = stepIdx0 * STEP_SEC;

    // Tension riser before 0:03 beat drop, then full fast-tempo groove!
    if (t >= 3.0) {
      if (subStep === 0 && (beatInBar === 0 || beatInBar === 2)) {
        playTone({ freq: 155, endFreq: 42, type: "sine", dur: 0.13, vol: 0.25 });
      }
      if (subStep === 0 && (beatInBar === 1 || beatInBar === 3)) {
        playNoise({ dur: 0.10, vol: 0.12, filterType: "highpass", freq: 1500, q: 0.8 });
      }
      if (subStep === 2) {
        playNoise({ dur: 0.03, vol: 0.05, filterType: "highpass", freq: 6500, q: 1.2 });
      }
      const bf = BASS_DROP[stepInBar];
      if (bf > 0) {
        playTone({ freq: bf, type: "sawtooth", dur: 0.15, vol: 0.09, filterFreq: 720 });
      }
      const mf = LEAD_DROP[stepInBar];
      if (mf > 0) {
        playTone({ freq: mf, type: "square", dur: 0.09, vol: 0.045, filterFreq: 2800 });
      }
    } else {
      // Sparse tense pulse in 0:00 - 0:03 hook
      if (subStep === 0 && beatInBar === 0) {
        playTone({ freq: 120, endFreq: 45, type: "sine", dur: 0.15, vol: 0.2 });
      }
      const hf = LEAD_HOOK[stepInBar];
      if (hf > 0) {
        playTone({ freq: hf, type: "triangle", dur: 0.09, vol: 0.06 });
      }
    }

    // Story-Synced Foley SFX
    if (stepIdx0 === 3 || stepIdx0 === 11) {
      // Gravel crunch + heavy thud
      playNoise({ dur: 0.14, vol: 0.14, filterType: "bandpass", freq: 900, q: 1.0 });
      playTone({ freq: 115, endFreq: 38, type: "sine", dur: 0.18, vol: 0.22 });
    }
    if (stepIdx0 === 24) {
      // 0:03 Wind swoosh + beat drop impact!
      playNoise({ dur: 0.28, vol: 0.14, filterType: "bandpass", freq: 450, endFreq: 3600, q: 1.4 });
    }
    if (stepIdx0 >= 56 && stepIdx0 <= 64 && stepIdx0 % 2 === 0) {
      // 7.0s-8.0s Power drill whirring
      playTone({ freq: 240, endFreq: 420, type: "sawtooth", dur: 0.11, vol: 0.075, filterFreq: 1600 });
    }
    if (stepIdx0 >= 68 && stepIdx0 < 88 && stepIdx0 % 4 === 0) {
      // 8.5s-11.0s Sizzling pan
      playNoise({ dur: 0.22, vol: 0.08, filterType: "highpass", freq: 3800, q: 0.7 });
    }
    if (stepIdx0 === 88) {
      // 11.0s Rewind zip sound
      playTone({ freq: 920, endFreq: 340, type: "sawtooth", dur: 0.16, vol: 0.10, filterFreq: 2400 });
    }
    if (stepIdx0 === 96 || stepIdx0 === 112) {
      // Question dings
      playTone({ freq: 1046.5, type: "triangle", dur: 0.14, vol: 0.11 });
      playTone({ freq: 1318.51, type: "square", dur: 0.16, vol: 0.07, delay: 0.06 });
    }
  }

  function updateAtTime(clampedT, beatPulse, qT) {
    const isHook = clampedT < 3.0;
    const isStory = clampedT >= 3.0 && clampedT < 7.0;
    const isTwist = clampedT >= 7.0 && clampedT < 11.0;
    const isQuestion = clampedT >= 11.0;

    rigHook.visible = isHook;
    rigStory.visible = isStory;
    rigTwist.visible = isTwist;
    rigQuestion.visible = isQuestion;
    savannaHorizon.visible = isStory;

    if (isHook) {
      // Boot slams down at 0.375s & 1.375s onto egg top (y = 1.08), never cracks!
      const slam1 = clampedT < 0.375 ? THREE.MathUtils.lerp(1.9, 1.08, clampedT / 0.375) : 1.08;
      const bounce = clampedT >= 0.375 ? Math.abs(Math.sin((clampedT - 0.375) * 4.2)) * 0.16 : 0;
      bootGroup.position.y = slam1 + bounce;
      hookEgg.scale.set(0.92 + beatPulse * 0.04, 1.18 - beatPulse * 0.05, 0.92 + beatPulse * 0.04);
      shockRing.scale.setScalar(1.0 + ((clampedT * 1.4) % 1.0) * 1.3);
      shockRing.material.opacity = 1.0 - ((clampedT * 1.4) % 1.0);
      actionPointLight.position.set(0, 1.1, 0.6);
      actionPointLight.color.setHex(PALETTE.amber);
      actionPointLight.intensity = 1.8 + beatPulse * 1.0;
    } else if (isStory) {
      const stride = qT * Math.PI * 4.0;
      ostrichLegs[0].rotation.z = Math.sin(stride) * 0.45;
      ostrichLegs[1].rotation.z = -Math.sin(stride) * 0.45;
      ostrichGroup.position.x = -0.8 + ((clampedT - 3.0) / 4.0) * 1.1;
      ostrichGroup.position.y = Math.abs(Math.cos(stride)) * 0.05;
      for (let i = 0; i < stampedeRings.length; i++) {
        const sp = (clampedT * 1.3 + i * 0.5) % 1.0;
        stampedeRings[i].scale.setScalar(0.8 + sp * 1.4);
      }
      actionPointLight.position.set(0.5, 1.0, 0.6);
      actionPointLight.color.setHex(PALETTE.coral);
      actionPointLight.intensity = 1.6 + beatPulse * 0.9;
    } else if (isTwist) {
      const drillPhase = clampedT < 8.4;
      drillGroup.visible = drillPhase;
      if (drillPhase) {
        const plunge = THREE.MathUtils.clamp((clampedT - 7.0) / 0.35, 0, 1);
        drillGroup.position.y = THREE.MathUtils.lerp(1.65, 1.02, plunge);
        drillBit.rotation.y = clampedT * 28.0;
      }
      const pour = THREE.MathUtils.clamp((clampedT - 8.4) / 1.2, 0, 1);
      megaYolk.scale.setScalar(0.35 + pour * 0.85);
      megaYolk.scale.y = (0.35 + pour * 0.85) * 0.65;
      twistEgg.rotation.z = pour > 0 ? -0.45 : 0;
      actionPointLight.position.set(0.45, 0.9, 0.5);
      actionPointLight.color.setHex(PALETTE.yolkBright);
      actionPointLight.intensity = 2.0 + beatPulse * 1.1;
    } else {
      giantOmelet.rotation.y = Math.sin(clampedT * 1.5) * 0.25;
      boiledEgg.position.y = 0.66 + Math.sin(clampedT * 4.0) * 0.04;
      timerRing.rotation.z = clampedT * 2.2;
      actionPointLight.position.set(0, 1.0, 0.7);
      actionPointLight.color.setHex(PALETTE.cyan);
      actionPointLight.intensity = 1.8 + beatPulse * 1.0;
    }

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const s = particleSeeds[i];
      const p = (s.phase + clampedT * s.speed) % 1.0;
      dummyObj.position.set(s.xOff, 0.1 + Math.abs(Math.sin(p * Math.PI)) * 1.2, s.zOff);
      dummyObj.scale.setScalar(0.75 + beatPulse * 0.3);
      tmpColor.copy(i % 3 === 0 ? colGold : i % 3 === 1 ? colCyan : colCoral);
      dummyObj.updateMatrix();
      particleMesh.setMatrixAt(i, dummyObj.matrix);
      particleMesh.setColorAt(i, tmpColor);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    const modeText = isHook ? "01 HOOK" : isStory ? "02 STORY" : isTwist ? "03 TWIST" : "04 QUESTION";
    const modeClass = isHook ? "is-coral" : isStory ? "is-slow" : isTwist ? "is-real" : "is-slow";
    const activeStage = isHook ? 0 : isStory ? 1 : isTwist ? 2 : 3;

    return {
      modeText,
      modeClass,
      activeStage,
      reStars: 0,
      cbStars: 0,
      showBadge: false,
      badgeIcon: "🥚",
      badgeWord: "",
      badgeFight: false,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
    };
  }

  return {
    id: "ostrich-egg",
    root,
    bayerBgColor: new THREE.Color(PALETTE.bgSavanna),
    anchorMap: ANCHOR_MAP,
    getCameraPose,
    updateAtTime,
    triggerStepAudio,
  };
}
