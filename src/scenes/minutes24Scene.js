import * as THREE from "three";
import {
  buildLowerManhattan,
  buildBoeing767,
  buildHijackCabin,
  buildBushClassroom,
  buildPentagonDiorama,
  buildRealisticBlastSystem,
  makeSkyTexture,
} from "../builders/worldBuilders.js";
import {
  createFlightCurves,
  animateScreamingCrowd,
  getCinematicFrameState,
} from "../director/timelineDirector.js";

/**
 * 102 Minutes in 24 Seconds — High-Budget Studio Refactor
 * - NO rising orange square waves
 * - NO flat single-sphere explosions
 * - Multi-tier spired Twin Towers + realistic telescoping progressive collapse + pyroclastic dust wall
 * - Full cockpit avionics (yokes, throttle, radar, PFD), waving U.S. flags, live traffic, circling birds
 * - Bearded angry red-eyed hijackers, expressive crowd & Bush/Andy Card facial reactions
 */
export function createMinutes24Scene({ audio }) {
  const { playTone, playNoise, STEP_SEC } = audio;

  const root = new THREE.Group();
  root.visible = false;

  const skyTextures = {
    morning: makeSkyTexture("#1a3e78", "#4d86c4", "#f0c892", { sun: [135, 92, 16], seed: 11 }),
    cabin: makeSkyTexture("#090d14", "#152030", "#223045", { seed: 22 }),
    aerial: makeSkyTexture("#163b73", "#3f7eb8", "#b8d6ee", { sun: [40, 82, 15], seed: 33 }),
    smoke: makeSkyTexture("#1d2430", "#4f4a48", "#c97a4b", { smokeColor: "#26282e", sun: [42, 108, 12], seed: 44 }),
    classroom: makeSkyTexture("#2b231b", "#4f3e2e", "#78624b", { seed: 55 }),
    pentagon: makeSkyTexture("#264f85", "#6593c2", "#ccc8bc", { smokeColor: "#42464f", sun: [140, 84, 15], seed: 66 }),
    aftermath: makeSkyTexture("#2a1612", "#8f3a19", "#ffae36", { smokeColor: "#2d2a28", sun: [90, 238, 22], seed: 77 }),
  };

  const manhattan = buildLowerManhattan(root);
  const { cabin, hj1, hj2, transponderWarn, yokeL, yokeR, throttleLever } = buildHijackCabin();
  root.add(cabin);
  const { room: bushRoom, bush, card, standFlag } = buildBushClassroom();
  root.add(bushRoom);
  const pentagon = buildPentagonDiorama();
  root.add(pentagon);

  const { northDive, southDive, pentDive } = createFlightCurves();
  const jetNorth = buildBoeing767();
  const jetSouth = buildBoeing767();
  const jetPent = buildBoeing767();
  root.add(jetNorth, jetSouth, jetPent);

  const northBlast = buildRealisticBlastSystem(new THREE.Vector3(-11, 75, -6), 8.95);
  const southBlast = buildRealisticBlastSystem(new THREE.Vector3(11, 64, 6), 12.15);
  const pentBlast = buildRealisticBlastSystem(new THREE.Vector3(382, 4, 412), 18.75);
  root.add(northBlast.system, southBlast.system, pentBlast.system);

  const anchorDefault = new THREE.Object3D();
  anchorDefault.position.set(0, 60, 0);
  root.add(anchorDefault);
  const ANCHOR_MAP = { clip: anchorDefault };

  let lastFrameState = getCinematicFrameState(0, skyTextures);

  function animateFlag(flagGroup, t) {
    const cloth = flagGroup?.userData?.cloth;
    if (!cloth || !cloth.userData.basePositions) return;
    const pos = cloth.geometry.attributes.position;
    const base = cloth.userData.basePositions;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const edge = (bx + 1.4) / 2.8;
      pos.array[i * 3 + 2] = Math.sin(t * 5.2 - bx * 2.1 + by * 0.6) * 0.22 * Math.max(0.05, edge);
    }
    pos.needsUpdate = true;
  }

  function applyTelescopingCollapse(tower, collapseProg, tiltSign = 1, t = 0, isHit = false) {
    const ud = tower.userData;
    if (!ud) return;
    const { upperSection, lowerBody, gash, gashY, collapseDust, dustMat } = ud;
    if (collapseProg <= 0.001) {
      upperSection.position.set(0, gashY, 0);
      upperSection.rotation.set(0, 0, 0);
      upperSection.visible = true;
      lowerBody.position.y = gashY * 0.5;
      lowerBody.scale.y = 1.0;
      gash.visible = isHit;
      collapseDust.visible = false;
      return;
    }

    // Realistic gravity acceleration (ease-in squared) — crisp textures, zero accordion squash!
    const fall = collapseProg * collapseProg;
    const dropY = gashY - fall * (gashY + 12);
    upperSection.position.y = Math.max(-12, dropY);
    // Slight realistic initial tilt as upper block shears off
    const tilt = Math.sin(Math.min(1, collapseProg * 1.4) * Math.PI * 0.5) * 0.16 * tiltSign * (1 - collapseProg * 0.4);
    upperSection.rotation.z = tilt;
    upperSection.visible = dropY > -10;

    // Lower core progressively vanishes beneath rising pyroclastic dust wall once upper block hits it
    const lowerRatio = Math.max(0.06, 1.0 - Math.max(0, (collapseProg - 0.18) / 0.82) * 0.94);
    lowerBody.scale.y = lowerRatio;
    lowerBody.position.y = (gashY * lowerRatio) * 0.5;
    gash.visible = collapseProg < 0.28;

    // Expanding ground-level pyroclastic ash & dust surge
    collapseDust.visible = true;
    dustMat.uniforms.uTime.value = t * 1.25;
    const dustScale = 0.65 + THREE.MathUtils.smoothstep(collapseProg, 0.0, 0.95) * 2.4;
    collapseDust.scale.set(dustScale, 0.6 + dustScale * 0.75, dustScale);
  }

  function getCameraPose(t) {
    lastFrameState = getCinematicFrameState(t, skyTextures);
    return lastFrameState.pose;
  }

  /**
   * Detects the dramatic emotional arc of the active scene timestamp (`0.0 - 24.0s`).
   */
  function detectSceneEmotion(t) {
    if (t < 3.5) return "calm-foreboding";    // 08:45 AM NYC morning -> approaching shadow
    if (t < 6.8) return "panic-urgent";       // Hijack cabin / transponder cut
    if (t < 10.2) return "shock-impact";      // Flight 11 dives -> North Tower strike
    if (t < 13.8) return "dread-escalating";  // Flight 175 live TV -> South Tower strike
    if (t < 16.8) return "stunned-silence";   // Bush & Andy Card classroom whisper
    if (t < 20.4) return "relentless-march";  // Pentagon strike
    return "grief-aftermath";                 // Collapse & solemn ash aftermath
  }

  function playChord(freqs, { type = "triangle", dur = 0.9, vol = 0.055, filterFreq = 900 } = {}) {
    for (const f of freqs) {
      playTone({ freq: f, type, dur, vol, filterFreq });
    }
  }

  function triggerStepAudio(stepIdx0) {
    const stepInBar = stepIdx0 % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const subStep = stepInBar % 4;
    const t = stepIdx0 * STEP_SEC;
    const emotion = detectSceneEmotion(t);

    // D minor cinematic frequency tables
    const panicBass = [73.42, 73.42, 77.78, 73.42, 73.42, 87.31, 82.41, 77.78]; // D2 / Eb2 Phrygian tension
    const marchBass = [73.42, 0, 73.42, 65.41, 58.27, 0, 55.0, 0];             // D2 - C2 - Bb1 - A1
    const sorrowNotes = [587.33, 0, 523.25, 0, 466.16, 0, 440.0, 0];           // D5 - C5 - Bb4 - A4
    const morningBell = [587.33, 659.25, 698.46, 880.0];                       // D5 - E5 - F5 - A5

    if (emotion === "calm-foreboding") {
      // Soft fragile morning piano/bell pad + quiet rising sub-drone
      if (stepInBar === 0 || stepInBar === 8) {
        playChord([146.83, 220.0, 261.63], { type: "triangle", dur: 0.95, vol: 0.05, filterFreq: 850 });
        playTone({ freq: 73.42, endFreq: 69.3, type: "sine", dur: 0.9, vol: 0.09 });
      }
      if (subStep === 0 && beatInBar % 2 === 1) {
        playTone({ freq: morningBell[beatInBar % morningBell.length], type: "sine", dur: 0.45, vol: 0.04 });
      }
      if (t >= 2.0 && subStep === 2) {
        // Subtle shadow unease heartbeat
        playTone({ freq: 55, endFreq: 42, type: "sine", dur: 0.14, vol: 0.11 });
      }
    } else if (emotion === "panic-urgent") {
      // Driving 16th-note Phrygian bass ostinato + crisp hi-hat ticks + transponder warning chirp
      const bf = panicBass[stepInBar % panicBass.length];
      playTone({ freq: bf, type: "sawtooth", dur: 0.11, vol: 0.095, filterFreq: 520 });
      if (subStep === 0) {
        playTone({ freq: 112, endFreq: 42, type: "sine", dur: 0.13, vol: 0.18 });
      }
      if (subStep === 2) {
        playNoise({ dur: 0.04, vol: 0.06, filterType: "highpass", freq: 3800, q: 1.4 });
      }
      if (stepInBar === 6 || stepInBar === 14) {
        playTone({ freq: 987.77, endFreq: 698.46, type: "square", dur: 0.06, vol: 0.05 }); // Dissonant tritone ping
      }
    } else if (emotion === "shock-impact") {
      // Rising tension swell into North Tower strike -> dark brass drone & fire crackle
      if (t < 8.95) {
        const rise = THREE.MathUtils.clamp((t - 6.8) / 2.15, 0, 1);
        if (subStep === 0) {
          playTone({ freq: 110 + rise * 280, type: "sawtooth", dur: 0.24, vol: 0.075, filterFreq: 950 });
          playTone({ freq: 65 + rise * 45, endFreq: 38, type: "sine", dur: 0.18, vol: 0.18 });
        }
      } else {
        if (stepInBar % 8 === 0) {
          playChord([73.42, 110.0, 146.83], { type: "sawtooth", dur: 0.85, vol: 0.06, filterFreq: 420 });
        }
        if (subStep === 2) {
          playNoise({ dur: 0.14, vol: 0.055, filterType: "bandpass", freq: 1400, q: 0.9 }); // Crackling debris/fire
        }
      }
    } else if (emotion === "dread-escalating") {
      // Syncopated war-drum heartbeat + tragic soaring minor string motif
      if (subStep === 0 || (beatInBar === 2 && subStep === 2)) {
        playTone({ freq: 88, endFreq: 34, type: "sine", dur: 0.19, vol: 0.22 });
      }
      if (subStep === 0) {
        const nf = [440.0, 466.16, 440.0, 349.23][beatInBar % 4];
        playTone({ freq: nf, type: "triangle", dur: 0.36, vol: 0.065, filterFreq: 1600 });
        playTone({ freq: 73.42, type: "sawtooth", dur: 0.26, vol: 0.07, filterFreq: 380 });
      }
      if (t >= 12.15 && stepInBar % 8 === 4) {
        // Distant haunting siren glide
        playTone({ freq: 620, endFreq: 480, type: "sine", dur: 0.48, vol: 0.032 });
      }
    } else if (emotion === "stunned-silence") {
      // Dramatic drop to near-silence: crisp classroom clock tick + fragile high piano notes
      if (subStep === 0) {
        playTone({ freq: beatInBar % 2 === 0 ? 1720 : 1480, type: "square", dur: 0.018, vol: 0.055 });
      }
      if (stepInBar === 0 || stepInBar === 8) {
        const note = stepInBar === 0 ? 587.33 : 523.25;
        playTone({ freq: note, type: "sine", dur: 0.85, vol: 0.042 });
        playTone({ freq: 73.42, type: "sine", dur: 0.9, vol: 0.045 });
      }
    } else if (emotion === "relentless-march") {
      // Milituristic brass ostinato + crisp snare march into Pentagon strike
      const mf = marchBass[stepInBar % marchBass.length];
      if (mf > 0) {
        playTone({ freq: mf, type: "sawtooth", dur: 0.22, vol: 0.11, filterFreq: 560 });
      }
      if (subStep === 0 && (beatInBar === 1 || beatInBar === 3)) {
        playNoise({ dur: 0.09, vol: 0.11, filterType: "highpass", freq: 1800, q: 0.9 });
      } else if (subStep === 0) {
        playTone({ freq: 118, endFreq: 38, type: "sine", dur: 0.16, vol: 0.2 });
      }
      if (t >= 17.5 && t < 18.75 && subStep === 2) {
        playNoise({ dur: 0.16, vol: 0.09, filterType: "bandpass", freq: 700, endFreq: 2600, q: 1.5 }); // Jet approach
      }
    } else {
      // grief-aftermath: deep collapse rumble -> mournful Requiem chords fading into ash silence
      if (t < 22.8 && stepInBar % 2 === 0) {
        playNoise({ dur: 0.32, vol: 0.085, filterType: "lowpass", freq: 260, q: 0.7 });
      }
      if (stepInBar === 0) {
        const barChord = t < 22.2 ? [146.83, 174.61, 220.0] : [116.54, 146.83, 220.0]; // Dm -> Bbmaj7
        playChord(barChord, { type: "triangle", dur: 1.45, vol: t < 23.4 ? 0.068 : 0.025, filterFreq: 720 });
      }
      if (subStep === 0 && t < 23.5) {
        const sn = sorrowNotes[beatInBar * 2];
        if (sn > 0) playTone({ freq: sn, type: "sine", dur: 0.55, vol: 0.048 });
      }
    }

    // Precision impact booms synced to exact plane strikes (8.95s, 12.15s, 18.75s)
    if (stepIdx0 === 71 || stepIdx0 === 97 || stepIdx0 === 150) {
      playNoise({ dur: 0.62, vol: 0.26, filterType: "lowpass", freq: 680, q: 0.9 });
      playNoise({ dur: 0.35, vol: 0.16, filterType: "bandpass", freq: 2200, endFreq: 600, q: 1.2 }); // Shattering glass
      playTone({ freq: 108, endFreq: 26, type: "sine", dur: 0.58, vol: 0.32 });
    }
  }

  function updateAtTime(clampedT) {
    const state = getCinematicFrameState(clampedT, skyTextures);
    lastFrameState = state;

    // 1. Live city: screaming crowd, moving traffic, flashing sirens, waving US flags, globe & birds
    animateScreamingCrowd(manhattan.crowd, clampedT, 1.15);
    manhattan.globe.rotation.y = clampedT * 0.35;

    for (const v of manhattan.vehicles) {
      const span = 120;
      const offset = ((clampedT * v.userData.speed * v.userData.dir) + v.userData.baseX + 60) % span;
      v.position.x = (offset < 0 ? offset + span : offset) - 60;
      if (v.userData.sirenL && v.userData.sirenR) {
        const flash = Math.floor(clampedT * 10) % 2 === 0;
        v.userData.sirenL.visible = flash;
        v.userData.sirenR.visible = !flash;
      }
    }
    for (const fl of manhattan.flags) animateFlag(fl, clampedT);
    animateFlag(standFlag, clampedT * 0.65);
    if (pentagon.userData?.flags) {
      for (const fl of pentagon.userData.flags) animateFlag(fl, clampedT);
    }
    if (pentagon.userData?.vehicles) {
      for (const v of pentagon.userData.vehicles) {
        const span = 160;
        const off = ((clampedT * v.userData.speed * v.userData.dir) + v.userData.baseZ + 80) % span;
        v.position.z = (off < 0 ? off + span : off) - 80;
        if (v.userData.sirenL && v.userData.sirenR) {
          const flash = Math.floor(clampedT * 10) % 2 === 0;
          v.userData.sirenL.visible = flash;
          v.userData.sirenR.visible = !flash;
        }
      }
    }

    for (const b of manhattan.flyers) {
      const a = clampedT * b.userData.speed + b.userData.phase;
      b.position.set(
        Math.cos(a) * b.userData.radius,
        b.userData.height + Math.sin(a * 2.0) * 2.5,
        Math.sin(a) * b.userData.radius,
      );
      b.rotation.y = -a;
    }

    // 2. Smooth CatmullRomCurve3 Boeing 767 dives (with banking roll on 2nd plane!)
    const nU = THREE.MathUtils.clamp((clampedT - 6.8) / 2.15, 0, 1);
    jetNorth.visible = clampedT >= 6.8 && clampedT < 9.02;
    if (jetNorth.visible) {
      const p = northDive.getPointAt(nU);
      const next = northDive.getPointAt(Math.min(1, nU + 0.02));
      jetNorth.position.copy(p);
      jetNorth.lookAt(next);
      jetNorth.rotateZ(-0.32 * nU);
    }

    const sU = THREE.MathUtils.clamp((clampedT - 10.2) / 1.95, 0, 1);
    jetSouth.visible = clampedT >= 10.2 && clampedT < 12.22;
    if (jetSouth.visible) {
      const p = southDive.getPointAt(sU);
      const next = southDive.getPointAt(Math.min(1, sU + 0.02));
      jetSouth.position.copy(p);
      jetSouth.lookAt(next);
      jetSouth.rotateZ(0.68 * THREE.MathUtils.smoothstep(sU, 0.1, 0.9));
    }

    const pU = THREE.MathUtils.clamp((clampedT - 16.8) / 1.95, 0, 1);
    jetPent.visible = clampedT >= 16.8 && clampedT < 18.82;
    if (jetPent.visible) {
      const p = pentDive.getPointAt(pU);
      const next = pentDive.getPointAt(Math.min(1, pU + 0.02));
      jetPent.position.copy(p);
      jetPent.lookAt(next);
    }

    // 3. Hijack cabin & animated cockpit controls (3.5 - 6.8s)
    if (clampedT >= 3.5 && clampedT < 6.8) {
      const u = THREE.MathUtils.smoothstep(clampedT, 3.5, 6.8);
      hj1.position.z = THREE.MathUtils.lerp(1.5, -4.5, u);
      hj2.position.z = THREE.MathUtils.lerp(3.5, -2.5, u);
      hj1.userData.rightArm.rotation.x = -1.1 + Math.sin(clampedT * 10) * 0.25;
      hj2.userData.leftArm.rotation.x = -0.9 + Math.cos(clampedT * 9) * 0.2;
      hj1.userData.mouth.scale.y = 1.6 + Math.abs(Math.sin(clampedT * 11)) * 1.1;
      yokeL.rotation.z = THREE.MathUtils.lerp(0, 0.55, u);
      yokeR.rotation.z = THREE.MathUtils.lerp(0, 0.55, u);
      throttleLever.position.z = THREE.MathUtils.lerp(-6.0, -6.38, u);
      transponderWarn.visible = Math.floor(clampedT * 10) % 2 === 0;
    }

    // 4. Bush classroom whisper & facial expression shift (NO clipping into Bush's head!)
    if (clampedT >= 13.8 && clampedT < 16.8) {
      const whisper = THREE.MathUtils.smoothstep(clampedT, 14.0, 15.6);
      card.position.x = THREE.MathUtils.lerp(-1.25, -0.56, whisper);
      bush.userData.head.rotation.y = THREE.MathUtils.lerp(0.0, 0.14, whisper);
      bush.userData.browL.rotation.z = THREE.MathUtils.lerp(0.0, -0.22, whisper);
      bush.userData.browR.rotation.z = THREE.MathUtils.lerp(0.0, 0.22, whisper);
      bush.userData.mouth.scale.y = THREE.MathUtils.lerp(0.9, 1.8, whisper);
      bush.userData.mouth.scale.x = THREE.MathUtils.lerp(1.1, 0.85, whisper);
    }

    // 5. Realistic telescoping progressive collapse (gash hidden until each plane actually hits!)
    const southCollapse = THREE.MathUtils.clamp((clampedT - 20.5) / 2.6, 0, 1);
    const northCollapse = THREE.MathUtils.clamp((clampedT - 21.5) / 2.5, 0, 1);
    applyTelescopingCollapse(manhattan.southTower, southCollapse, 1, clampedT, clampedT >= 12.15);
    applyTelescopingCollapse(manhattan.northTower, northCollapse, -1, clampedT, clampedT >= 8.95);

    // 6. Volumetric FBM blasts & 1,200 deterministic ballistic debris shards
    northBlast.update(clampedT);
    southBlast.update(clampedT);
    pentBlast.update(clampedT);

    return {
      modeText: state.clock,
      modeClass: state.modeClass,
      activeStage: state.activeStage,
      reStars: 0,
      cbStars: 0,
      showBadge: state.showBadge,
      badgeIcon: state.activeStage === 3 ? "★" : "⚠",
      badgeWord: state.badgeWord,
      badgeFight: state.badgeWord === "LIVE BROADCAST" || state.badgeWord === "TRANSPONDER: OFF",
      badgeSelect: false,
      badgeXHidden: true,
      badgeXText: "",
      starEarned: false,
      bgTexture: state.bgTexture,
      fog: state.fog,
      lighting: state.lighting,
      shake: state.shake,
      hudBorderColor: state.badgeWord === "LIVE BROADCAST" ? "#ff3333" : "",
      useVariablePixelPipeline: true,
    };
  }

  return {
    id: "102-minutes-24s",
    root,
    bayerBgColor: new THREE.Color(0x162233),
    anchorMap: ANCHOR_MAP,
    getCameraPose,
    updateAtTime,
    triggerStepAudio,
  };
}
