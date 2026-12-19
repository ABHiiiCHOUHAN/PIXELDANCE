import * as THREE from "three";

export function createMinutes102Scene({
  toonGradientMap,
  textures,
  audio,
}) {
  const { texDitherMetal, texHalftoneFuel, texStippleAsphalt } = textures;
  const { playTone, playNoise, STEP_SEC } = audio;

  // Strict 4-color tactical radar palette: deep charcoal, radar green, warning amber, alert red
  const PALETTE = {
    charcoalBg: 0x090e17,
    charcoalMid: 0x131d2e,
    charcoalLight: 0x22324a,
    radarGreen: 0x2ce89a,
    radarGreenDim: 0x136e48,
    amber: 0xffb000,
    amberBright: 0xffd24c,
    red: 0xff3333,
    redBright: 0xff594d,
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

  const actionPointLight = new THREE.PointLight(PALETTE.amber, 0, 8.5, 1.2);
  root.add(actionPointLight);

  // ==========================================================================
  // Tactical Radar Base Grid (Hexagonal Rings + Crosshairs + Rotating Sweep)
  // ==========================================================================
  const radarEnv = new THREE.Group();
  root.add(radarEnv);

  const floorPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 26),
    makeToonMat(PALETTE.charcoalBg, { map: texStippleAsphalt }),
  );
  floorPlane.rotation.x = -Math.PI * 0.5;
  floorPlane.position.set(0, -0.04, -1);
  radarEnv.add(floorPlane);

  // Concentric hexagonal tactical rings (background, low contrast)
  const ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.radarGreenDim, transparent: true, opacity: 0.45 });
  for (const rad of [0.85, 1.55, 2.25]) {
    const hexRing = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.015, 4, 6), ringMat);
    hexRing.rotation.x = Math.PI * 0.5;
    hexRing.position.set(0, -0.01, 0);
    radarEnv.add(hexRing);
  }

  const sweepArm = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.014, 0.03),
    new THREE.MeshBasicMaterial({ color: PALETTE.radarGreen, transparent: true, opacity: 0.65 }),
  );
  sweepArm.position.set(1.15, 0.0, 0);
  const sweepPivot = new THREE.Group();
  sweepPivot.add(sweepArm);
  radarEnv.add(sweepPivot);

  // ==========================================================================
  // ACT 1 & ACT 6 (0-5s, 37-45s): U.S. Radar Blips (120 Green + 4 Red Hijacked)
  // ==========================================================================
  const rigRadar = new THREE.Group();
  root.add(rigRadar);

  // Pixelated U.S. Continental Silhouette Plate (multi-block tactical map)
  const usMat = makeToonMat(PALETTE.charcoalMid);
  for (const [ux, uz, uw, ud] of [
    [-0.1, 0.0, 2.5, 1.3],
    [-1.1, -0.25, 0.85, 0.95],
    [1.05, -0.35, 0.65, 0.75],
    [0.85, 0.65, 0.35, 0.55], // Florida
  ]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(uw, 0.06, ud), usMat);
    block.position.set(ux, 0.01, uz);
    rigRadar.add(block);
  }

  // 120 Green Civilian Radar Blips (small background traffic)
  const BLIP_COUNT = 120;
  const greenBlips = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.03, 6),
    new THREE.MeshBasicMaterial({ color: PALETTE.radarGreen }),
    BLIP_COUNT,
  );
  rigRadar.add(greenBlips);

  const blipSeeds = Array.from({ length: BLIP_COUNT }, (_, i) => ({
    x: (((i * 37) % 100) / 100 - 0.5) * 2.6,
    z: (((i * 61) % 100) / 100 - 0.5) * 1.4,
    vx: (((i * 19) % 10) - 4.5) * 0.015,
    vz: (((i * 29) % 10) - 4.5) * 0.008,
    vanishAt: 37.5 + (i / BLIP_COUNT) * 6.0,
  }));

  // 4 High-Detail Red Hijacked Plane Triangles + Expanding Shockwaves
  const redPlanes = [];
  const redShockwaves = [];
  const redMat = new THREE.MeshBasicMaterial({ color: PALETTE.red });
  const redStarts = [
    [1.05, -0.45], // F11 Boston
    [0.95, -0.25], // F175 Boston
    [0.72, 0.08],  // F77 Dulles
    [0.88, -0.18], // F93 Newark
  ];
  for (let i = 0; i < 4; i++) {
    const pGroup = new THREE.Group();
    const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 3), redMat);
    fuselage.rotation.x = Math.PI * 0.5;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.05), redMat);
    pGroup.add(fuselage, wings);
    pGroup.position.set(redStarts[i][0], 0.12, redStarts[i][1]);
    rigRadar.add(pGroup);
    redPlanes.push(pGroup);

    const wave = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 4, 6),
      new THREE.MeshBasicMaterial({ color: PALETTE.redBright, transparent: true, opacity: 0.85 }),
    );
    wave.rotation.x = Math.PI * 0.5;
    wave.position.set(redStarts[i][0], 0.08, redStarts[i][1]);
    rigRadar.add(wave);
    redShockwaves.push(wave);
  }

  // ==========================================================================
  // ACT 2 (5-13s): East Coast Map + 4 Curved U-Turn Flight Arcs (TubeGeometry)
  // ==========================================================================
  const rigEastCoast = new THREE.Group();
  root.add(rigEastCoast);

  const coastBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.08, 2.2),
    makeToonMat(PALETTE.charcoalMid),
  );
  coastBase.position.set(0, 0.0, 0);
  rigEastCoast.add(coastBase);

  // City Marker Nodes (Boston, Newark, NYC, D.C.)
  const cityMat = new THREE.MeshBasicMaterial({ color: PALETTE.amberBright });
  for (const [cx, cz] of [
    [0.75, -0.75], // Boston
    [0.45, -0.35], // Newark / NYC
    [0.10, 0.25],  // Washington D.C.
  ]) {
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6), cityMat);
    marker.position.set(cx, 0.06, cz);
    rigEastCoast.add(marker);
  }

  // 4 Curved Flight-Path Arcs launching West then U-turning East
  const arcMat = new THREE.MeshBasicMaterial({ color: PALETTE.red });
  const arcConfigs = [
    [[0.75, 0.08, -0.75], [0.15, 0.35, -0.82], [-0.45, 0.38, -0.58], [0.45, 0.14, -0.35]], // F11
    [[0.75, 0.08, -0.75], [0.10, 0.32, -0.45], [-0.30, 0.32, -0.20], [0.45, 0.14, -0.35]], // F175
    [[0.10, 0.08, 0.25], [-0.55, 0.35, 0.15], [-0.85, 0.32, 0.38], [0.10, 0.14, 0.25]],   // F77
    [[0.45, 0.08, -0.35], [-0.35, 0.36, -0.30], [-0.65, 0.28, -0.05], [-0.20, 0.14, 0.10]], // F93
  ];
  const uTurnArcs = [];
  for (const pts of arcConfigs) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.024, 6, false), arcMat);
    rigEastCoast.add(tube);
    uTurnArcs.push(tube);
  }

  // ==========================================================================
  // ACT 3 (13-21s): Lower Manhattan Skyline + Twin Towers + Planes
  // ==========================================================================
  const rigNYC = new THREE.Group();
  root.add(rigNYC);

  const bldgDarkMat = makeToonMat(PALETTE.charcoalLight);
  // Small surrounding skyline buildings (background detail)
  for (const [bx, bh, bz, bw] of [
    [-0.95, 0.65, -0.35, 0.32],
    [-0.62, 0.85, 0.20, 0.28],
    [0.65, 0.75, -0.25, 0.30],
    [0.98, 0.55, 0.18, 0.28],
  ]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), bldgDarkMat);
    b.position.set(bx, bh * 0.5, bz);
    rigNYC.add(b);
  }

  // High-detail Twin Towers (North Tower with spire + South Tower)
  const towerMat = makeToonMat(PALETTE.charcoalLight);
  const columnMat = new THREE.MeshBasicMaterial({ color: PALETTE.amber, transparent: true, opacity: 0.45 });
  function buildTwinTower(xPos, zPos, hasSpire) {
    const tg = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.75, 0.36), towerMat);
    core.position.y = 0.875;
    tg.add(core);
    // Vertical facade rib stripes for detailed architectural silhouette
    for (const rx of [-0.12, 0, 0.12]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.76, 0.38), columnMat);
      rib.position.set(rx, 0.88, 0);
      tg.add(rib);
    }
    if (hasSpire) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.42, 6), columnMat);
      spire.position.y = 1.96;
      tg.add(spire);
    }
    tg.position.set(xPos, 0, zPos);
    rigNYC.add(tg);
    return tg;
  }

  buildTwinTower(-0.26, -0.08, true);  // North Tower
  buildTwinTower(0.28, 0.12, false);   // South Tower

  const nycImpactLight1 = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: PALETTE.red }),
  );
  nycImpactLight1.position.set(-0.26, 1.42, 0.12);
  nycImpactLight1.visible = false;
  rigNYC.add(nycImpactLight1);

  const nycImpactLight2 = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: PALETTE.amberBright }),
  );
  nycImpactLight2.position.set(0.28, 1.18, 0.30);
  nycImpactLight2.visible = false;
  rigNYC.add(nycImpactLight2);

  // ==========================================================================
  // ACT 4 (21-29s): Pentagon (5-Sided) + Flight 93 PA Field & Phone Icon
  // ==========================================================================
  const rigDC = new THREE.Group();
  root.add(rigDC);

  // 5-Sided Pentagon Architecture (outer + inner courtyard)
  const pentGroup = new THREE.Group();
  const pentOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.68, 0.20, 5),
    makeToonMat(PALETTE.charcoalLight),
  );
  pentOuter.position.y = 0.10;
  const pentInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.22, 5),
    makeToonMat(PALETTE.charcoalBg),
  );
  pentInner.position.y = 0.11;
  pentGroup.add(pentOuter, pentInner);
  pentGroup.position.set(-0.55, 0, 0.15);
  rigDC.add(pentGroup);

  const pentStrike = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: PALETTE.red }),
  );
  pentStrike.position.set(-0.85, 0.22, 0.35);
  rigDC.add(pentStrike);

  // Pennsylvania Ridge + Stopped Flight 93 Arc + Phone Call Icon
  const paGroup = new THREE.Group();
  const paField = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.12, 0.85),
    makeToonMat(PALETTE.radarGreenDim),
  );
  paField.position.y = 0.06;
  const phoneBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.28, 0.08),
    new THREE.MeshBasicMaterial({ color: PALETTE.amberBright }),
  );
  phoneBox.position.set(0, 0.45, 0);
  paGroup.add(paField, phoneBox);
  paGroup.position.set(0.65, 0, -0.15);
  rigDC.add(paGroup);

  // ==========================================================================
  // ACT 5 (29-37s): Architectural Twin Tower Cross-Section + Thermal Steel Core
  // ==========================================================================
  const rigCollapse = new THREE.Group();
  root.add(rigCollapse);

  function buildCutawayTower(xPos) {
    const cg = new THREE.Group();
    const shellL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.80, 0.36), towerMat);
    shellL.position.set(-0.18, 0.90, 0);
    const shellR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.80, 0.36), towerMat);
    shellR.position.set(0.18, 0.90, 0);
    const steelCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.76, 0.18),
      makeToonMat(PALETTE.amber, { emissive: new THREE.Color(PALETTE.red), emissiveIntensity: 0.2 }),
    );
    steelCore.position.set(0, 0.88, 0);
    cg.add(shellL, shellR, steelCore);
    // Floor truss plates
    for (let f = 0; f < 8; f++) {
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.32), columnMat);
      fl.position.set(0, 0.2 + f * 0.21, 0);
      cg.add(fl);
    }
    cg.position.set(xPos, 0, 0);
    rigCollapse.add(cg);
    return { cg, steelCore };
  }

  const cutNorth = buildCutawayTower(-0.42);
  const cutSouth = buildCutawayTower(0.42);

  // ==========================================================================
  // Anchors & Weather / Thermal Particles
  // ==========================================================================
  const anchorRadar = new THREE.Object3D();
  anchorRadar.position.set(0.85, 0.25, -0.25);
  root.add(anchorRadar);

  const anchorArcs = new THREE.Object3D();
  anchorArcs.position.set(-0.35, 0.38, -0.45);
  root.add(anchorArcs);

  const anchorNYC = new THREE.Object3D();
  anchorNYC.position.set(0.28, 1.18, 0.30);
  root.add(anchorNYC);

  const anchorPA = new THREE.Object3D();
  anchorPA.position.set(0.65, 0.45, -0.15);
  root.add(anchorPA);

  const anchorCore = new THREE.Object3D();
  anchorCore.position.set(0.42, 1.10, 0.15);
  root.add(anchorCore);

  const ANCHOR_MAP = {
    radar: anchorRadar,
    arcs: anchorArcs,
    nyc: anchorNYC,
    pa: anchorPA,
    core: anchorCore,
  };

  const PARTICLE_COUNT = 36;
  const particleMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.055),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    PARTICLE_COUNT,
  );
  root.add(particleMesh);

  const particleSeeds = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    phase: i / PARTICLE_COUNT,
    xOff: (((i * 29) % 100) / 100 - 0.5) * 3.0,
    yOff: (((i * 53) % 100) / 100) * 1.6 + 0.1,
    zOff: (((i * 71) % 100) / 100 - 0.5) * 1.6,
    speed: 0.32 + ((i * 13) % 7) * 0.04,
  }));
  const dummyObj = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const colGreen = new THREE.Color(PALETTE.radarGreen);
  const colAmber = new THREE.Color(PALETTE.amberBright);
  const colRed = new THREE.Color(PALETTE.red);

  function getCameraPose(t) {
    if (t < 5.0 || t >= 37.0) {
      return { pos: [0.12, 3.6, 8.8], target: [0.10, 0.15, 0.0], fov: 26 };
    }
    if (t < 13.0) {
      return { pos: [0.12, 3.4, 8.6], target: [0.10, 0.15, 0.0], fov: 26 };
    }
    if (t < 21.0) {
      return { pos: [0.12, 1.95, 9.2], target: [0.10, 0.92, 0.0], fov: 26 };
    }
    if (t < 29.0) {
      return { pos: [0.12, 2.8, 8.8], target: [0.10, 0.28, 0.0], fov: 26 };
    }
    return { pos: [0.12, 1.9, 9.0], target: [0.10, 0.88, 0.0], fov: 26 };
  }

  // ==========================================================================
  // Tense Pulsing Synth Bassline + Radar Ping + Ticking Clock SFX
  // ==========================================================================
  const BASS_SEQ = [110.0, 0, 110.0, 0, 116.54, 0, 110.0, 0, 130.81, 0, 116.54, 0, 110.0, 0, 98.0, 0];

  function triggerStepAudio(stepIdx0) {
    const stepInBar = stepIdx0 % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const subStep = stepInBar % 4;
    const t = stepIdx0 * STEP_SEC;

    // Ticking clock on every beat (0.50s)
    if (subStep === 0) {
      playTone({ freq: beatInBar % 2 === 0 ? 1850 : 1450, type: "square", dur: 0.025, vol: 0.05 });
    }
    // Pulsing tense synth bassline (quiet on final empty airspace 37-45s)
    if (t < 39.0) {
      const bf = BASS_SEQ[stepInBar];
      if (bf > 0) {
        playTone({ freq: bf, type: "sawtooth", dur: 0.14, vol: 0.085, filterFreq: 520 });
      }
    }
    // Rhythmic radar ping every 2 seconds (bar downbeat)
    if (stepInBar === 0) {
      playTone({ freq: 1318.51, type: "sine", dur: 0.28, vol: 0.085 });
    }
    // Impact / alert cues
    if (stepIdx0 === 116 || stepIdx0 === 140 || stepIdx0 === 180) {
      playNoise({ dur: 0.20, vol: 0.13, filterType: "lowpass", freq: 700, q: 1.0 });
      playTone({ freq: 110, endFreq: 38, type: "sine", dur: 0.22, vol: 0.18 });
    }
  }

  function updateAtTime(clampedT, beatPulse) {
    const isHook = clampedT < 5.0;
    const isSetup = clampedT >= 5.0 && clampedT < 13.0;
    const isNYC = clampedT >= 13.0 && clampedT < 21.0;
    const isDC = clampedT >= 21.0 && clampedT < 29.0;
    const isCollapse = clampedT >= 29.0 && clampedT < 37.0;
    const isAftermath = clampedT >= 37.0;

    rigRadar.visible = isHook || isAftermath;
    rigEastCoast.visible = isSetup;
    rigNYC.visible = isNYC;
    rigDC.visible = isDC;
    rigCollapse.visible = isCollapse;

    sweepPivot.rotation.y = -clampedT * 1.4;

    if (isHook || isAftermath) {
      for (let i = 0; i < BLIP_COUNT; i++) {
        const b = blipSeeds[i];
        const visible = isHook || clampedT < b.vanishAt;
        if (!visible) {
          dummyObj.scale.setScalar(0.0001);
        } else {
          const px = ((b.x + clampedT * b.vx + 1.3) % 2.6) - 1.3;
          const pz = ((b.z + clampedT * b.vz + 0.7) % 1.4) - 0.7;
          dummyObj.position.set(px, 0.06, pz);
          dummyObj.scale.setScalar(1.0);
        }
        dummyObj.updateMatrix();
        greenBlips.setMatrixAt(i, dummyObj.matrix);
      }
      greenBlips.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 4; i++) {
        redPlanes[i].visible = isHook;
        redShockwaves[i].visible = isHook && clampedT >= 1.5;
        if (isHook) {
          const veer = THREE.MathUtils.clamp((clampedT - 1.2) / 2.8, 0, 1);
          redPlanes[i].position.set(redStarts[i][0] - veer * 0.45, 0.12, redStarts[i][1] + (i % 2 === 0 ? -0.15 : 0.15) * veer);
          redPlanes[i].rotation.y = veer * 2.2;
          const wp = (clampedT * 1.6 + i * 0.25) % 1.0;
          redShockwaves[i].position.copy(redPlanes[i].position);
          redShockwaves[i].scale.setScalar(0.7 + wp * 1.8);
          redShockwaves[i].material.opacity = 1 - wp;
        }
      }
      actionPointLight.color.setHex(isAftermath ? PALETTE.radarGreen : PALETTE.red);
      actionPointLight.intensity = 1.4 + beatPulse * 0.8;
    } else if (isSetup) {
      for (let i = 0; i < uTurnArcs.length; i++) {
        uTurnArcs[i].visible = clampedT >= 5.5 + i * 0.6;
      }
      actionPointLight.color.setHex(PALETTE.red);
      actionPointLight.intensity = 1.8 + beatPulse * 0.9;
    } else if (isNYC) {
      nycImpactLight1.visible = clampedT >= 14.5;
      nycImpactLight2.visible = clampedT >= 17.5;
      nycImpactLight1.scale.setScalar(1.0 + beatPulse * 0.4);
      nycImpactLight2.scale.setScalar(1.0 + beatPulse * 0.4);
      actionPointLight.position.set(0, 1.3, 0.6);
      actionPointLight.color.setHex(PALETTE.red);
      actionPointLight.intensity = 2.0 + beatPulse * 1.0;
    } else if (isDC) {
      pentStrike.visible = clampedT >= 22.5;
      pentStrike.scale.setScalar(1.0 + beatPulse * 0.4);
      phoneBox.visible = clampedT >= 25.5;
      phoneBox.position.y = 0.45 + Math.sin(clampedT * 6) * 0.05;
      actionPointLight.color.setHex(PALETTE.amber);
      actionPointLight.intensity = 1.8 + beatPulse * 0.9;
    } else if (isCollapse) {
      const heat = THREE.MathUtils.clamp((clampedT - 29.0) / 3.0, 0, 1);
      cutSouth.steelCore.material.emissiveIntensity = 0.25 + heat * 0.85;
      cutNorth.steelCore.material.emissiveIntensity = 0.25 + heat * 0.85;
      const southFall = THREE.MathUtils.clamp((clampedT - 32.5) / 1.4, 0, 1);
      const northFall = THREE.MathUtils.clamp((clampedT - 35.0) / 1.4, 0, 1);
      cutSouth.cg.scale.y = Math.max(0.12, 1 - southFall * 0.88);
      cutNorth.cg.scale.y = Math.max(0.12, 1 - northFall * 0.88);
      actionPointLight.color.setHex(PALETTE.red);
      actionPointLight.intensity = 2.2 + beatPulse * 1.1;
    }

    // Scene-specific atmospheric / thermal particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const s = particleSeeds[i];
      const p = (s.phase + clampedT * s.speed) % 1.0;
      dummyObj.position.set(s.xOff, (isCollapse ? 0.2 + p * 1.8 : 0.1 + s.yOff), s.zOff);
      dummyObj.scale.setScalar(isAftermath ? 0.001 : 0.75 + beatPulse * 0.2);
      tmpColor.copy(isCollapse ? (i % 2 === 0 ? colRed : colAmber) : isHook ? colGreen : colAmber);
      dummyObj.updateMatrix();
      particleMesh.setMatrixAt(i, dummyObj.matrix);
      particleMesh.setColorAt(i, tmpColor);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

    // Oversized ticking digital clock (08:46 AM -> 10:28 AM)
    const clockStr =
      clampedT < 14.5 ? "08:46 AM" :
      clampedT < 21.0 ? "09:03 AM" :
      clampedT < 25.0 ? "09:37 AM" :
      clampedT < 29.0 ? "10:03 AM" :
      clampedT < 34.5 ? "09:59 AM" : "10:28 AM";

    const modeClass = isAftermath ? "is-real" : isDC ? "is-slow" : "is-coral";
    const activeStage = isHook ? 0 : isSetup ? 1 : isNYC ? 2 : isDC ? 3 : 4;

    return {
      modeText: clockStr,
      modeClass,
      activeStage,
      reStars: 0,
      cbStars: 0,
      showBadge: isSetup && clampedT >= 8.0,
      badgeIcon: "⚠",
      badgeWord: "TRANSPONDER: OFF",
      badgeFight: true,
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
    };
  }

  return {
    id: "102-minutes",
    root,
    bayerBgColor: new THREE.Color(PALETTE.charcoalBg),
    anchorMap: ANCHOR_MAP,
    getCameraPose,
    updateAtTime,
    triggerStepAudio,
  };
}
