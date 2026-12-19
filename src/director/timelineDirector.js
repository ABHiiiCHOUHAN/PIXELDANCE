import * as THREE from "three";

/**
 * Smooth CatmullRomCurve3 flight path for Boeing 767 diving into South Tower (10.2 - 12.15s)
 * and North Tower (6.8 - 8.95s).
 */
export function createFlightCurves() {
  const northDive = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-88, 118, 96),
    new THREE.Vector3(-48, 98, 50),
    new THREE.Vector3(-24, 83, 14),
    new THREE.Vector3(-11, 75, -10),
  ]);
  const southDive = new THREE.CatmullRomCurve3([
    new THREE.Vector3(105, 108, 78),
    new THREE.Vector3(62, 88, 42),
    new THREE.Vector3(30, 73, 16),
    new THREE.Vector3(11, 64, 2),
  ]);
  const pentDive = new THREE.CatmullRomCurve3([
    new THREE.Vector3(315, 22, 468),
    new THREE.Vector3(346, 12, 442),
    new THREE.Vector3(372, 5.5, 420),
    new THREE.Vector3(382, 3.2, 412),
  ]);
  return { northDive, southDive, pentDive };
}

/**
 * Smooth 60fps articulated crowd animation (running/looking up/screaming facial expressions)
 * with ZERO choppy stepping.
 */
export function animateScreamingCrowd(crowd, t, panicStart = 1.1) {
  const panic = THREE.MathUtils.smoothstep(t, panicStart, panicStart + 0.65);
  for (let i = 0; i < crowd.length; i++) {
    const ch = crowd[i];
    const ud = ch.userData;
    if (!ud) continue;
    const ph = ud.phase || 0;
    const walkWave = Math.sin(t * 6.5 + ph);
    const panicWave = Math.sin(t * 11.5 + ph);
    ud.leftLeg.rotation.x = THREE.MathUtils.lerp(walkWave * 0.32, panicWave * 0.55, panic);
    ud.rightLeg.rotation.x = THREE.MathUtils.lerp(-walkWave * 0.32, -panicWave * 0.55, panic);
    ud.leftArm.rotation.x = THREE.MathUtils.lerp(-walkWave * 0.2, -2.35 + panicWave * 0.28, panic);
    ud.rightArm.rotation.x = THREE.MathUtils.lerp(walkWave * 0.2, -2.25 - panicWave * 0.28, panic);
    ud.head.rotation.x = THREE.MathUtils.lerp(0.0, -0.52, panic);
    if (ud.mouth) {
      ud.mouth.scale.y = THREE.MathUtils.lerp(1.0, 2.9 + Math.abs(panicWave) * 0.8, panic);
      ud.mouth.scale.x = THREE.MathUtils.lerp(1.0, 1.35, panic);
    }
    if (ud.browL && ud.browR) {
      ud.browL.position.y = THREE.MathUtils.lerp(0.095, 0.118, panic);
      ud.browR.position.y = THREE.MathUtils.lerp(0.095, 0.118, panic);
      ud.browL.rotation.z = THREE.MathUtils.lerp(0.0, 0.28, panic);
      ud.browR.rotation.z = THREE.MathUtils.lerp(0.0, -0.28, panic);
    }
    ch.position.y = Math.abs(Math.sin(t * 9.0 + ph)) * 0.16 * panic;
  }
}

/**
 * Smooth 24-second cinematic camera & tense weather lighting director.
 * Vertical 9:16 framing pulled back so full Twin Towers + North Tower spire + blasts stay inside frame.
 */
export function getCinematicFrameState(t, skyTextures) {
  // 0.0 - 3.5s: Lower Manhattan Street Hook (shows plaza, waving flags, moving traffic, FULL towers + spire!)
  if (t < 3.5) {
    const u = THREE.MathUtils.smoothstep(t, 0, 3.5);
    return {
      pose: {
        pos: [THREE.MathUtils.lerp(-14, 10, u), THREE.MathUtils.lerp(16, 22, u), THREE.MathUtils.lerp(148, 128, u)],
        target: [0, 56, -4],
        fov: 38,
      },
      clock: "08:45 AM",
      modeClass: "is-slow",
      activeStage: 0,
      bgTexture: skyTextures.morning,
      fog: { color: 0x99b3cc, density: 0.0028 },
      lighting: {
        hemiSky: 0xffe8c2, hemiGround: 0x26344a, hemiInt: 1.2,
        keyColor: 0xffe0ad, keyInt: 2.55, keyPos: [55, 85, 75],
        rimColor: 0x7cb0e8, rimInt: 0.95, rimPos: [-55, 45, -35],
      },
      shake: { x: 0, y: 0 },
      showBadge: false,
      badgeWord: "",
    };
  }
  // 3.5 - 6.8s: Hijack Cabin & Full Avionics Cockpit at (0, 0, 200)
  if (t < 6.8) {
    const u = THREE.MathUtils.smoothstep(t, 3.5, 6.8);
    return {
      pose: {
        pos: [Math.sin(t * 2.4) * 0.28, 2.25 + Math.cos(t * 1.9) * 0.14, THREE.MathUtils.lerp(208.2, 199.6, u)],
        target: [0, 1.45, 192.6],
        fov: 38,
      },
      clock: "08:46 AM",
      modeClass: "is-coral",
      activeStage: 1,
      bgTexture: skyTextures.cabin,
      fog: { color: 0x111722, density: 0.028 },
      lighting: {
        hemiSky: 0x5c7391, hemiGround: 0x111722, hemiInt: 0.9,
        keyColor: 0xd0e4ff, keyInt: 1.65, keyPos: [6, 12, 206],
        rimColor: 0xff3333, rimInt: 1.5, rimPos: [0, 6, 190],
      },
      shake: { x: Math.sin(t * 18) * 0.045, y: Math.cos(t * 22) * 0.045 },
      showBadge: true,
      badgeWord: "TRANSPONDER: OFF",
    };
  }
  // 6.8 - 10.2s: North Tower Impact (pulled back so plane + full spire + ENTIRE blast fit in 9:16!)
  if (t < 10.2) {
    const u = THREE.MathUtils.smoothstep(t, 6.8, 10.2);
    const hit = t >= 8.95 ? Math.exp(-(t - 8.95) * 4.0) : 0;
    return {
      pose: {
        pos: [THREE.MathUtils.lerp(-86, -64, u), THREE.MathUtils.lerp(106, 94, u), THREE.MathUtils.lerp(128, 114, u)],
        target: [-6, 72, -6],
        fov: 36,
      },
      clock: "08:46 AM",
      modeClass: "is-coral",
      activeStage: 2,
      bgTexture: skyTextures.aerial,
      fog: { color: 0x729bc4, density: 0.0028 },
      lighting: {
        hemiSky: 0xdcebff, hemiGround: 0x263242, hemiInt: 1.15,
        keyColor: 0xfff0d6, keyInt: 2.4, keyPos: [65, 105, 60],
        rimColor: 0xff6b22, rimInt: hit > 0 ? 1.9 : 0.85, rimPos: [-40, 82, 16],
      },
      shake: { x: Math.sin(t * 120) * hit * 1.25, y: Math.cos(t * 145) * hit * 1.25 },
      showBadge: false,
      badgeWord: "",
    };
  }
  // 10.2 - 13.8s: Dynamic 2nd Plane Crash Camera (tracks jet in -> whip-pan -> impact push-in -> recoil pullback!)
  if (t < 13.8) {
    const trackU = THREE.MathUtils.smoothstep(t, 10.2, 12.15);
    const recoilU = THREE.MathUtils.smoothstep(t, 12.15, 13.8);
    const hit = t >= 12.15 ? Math.exp(-(t - 12.15) * 3.5) : 0;

    let posX, posY, posZ, tgtX, tgtY, tgtZ, fov;
    if (t < 12.15) {
      // Sweeping arc tracking Flight 175 from right sky straight into the South Tower
      posX = THREE.MathUtils.lerp(86, 18, trackU);
      posY = THREE.MathUtils.lerp(96, 68, trackU);
      posZ = THREE.MathUtils.lerp(144, 112, trackU);
      tgtX = THREE.MathUtils.lerp(42, 8, trackU);
      tgtY = THREE.MathUtils.lerp(82, 64, trackU);
      tgtZ = THREE.MathUtils.lerp(28, 2, trackU);
      fov = THREE.MathUtils.lerp(38, 35, trackU);
    } else {
      // Recoil pullback revealing both burning towers + WFC dome + full uncropped blast!
      posX = THREE.MathUtils.lerp(18, -58, recoilU);
      posY = THREE.MathUtils.lerp(68, 62, recoilU);
      posZ = THREE.MathUtils.lerp(112, 134, recoilU);
      tgtX = THREE.MathUtils.lerp(8, -2, recoilU);
      tgtY = THREE.MathUtils.lerp(64, 62, recoilU);
      tgtZ = THREE.MathUtils.lerp(2, -2, recoilU);
      fov = THREE.MathUtils.lerp(35, 38, recoilU);
    }
    return {
      pose: { pos: [posX, posY, posZ], target: [tgtX, tgtY, tgtZ], fov },
      clock: "09:03 AM",
      modeClass: "is-coral",
      activeStage: 2,
      bgTexture: skyTextures.smoke,
      fog: { color: 0x5c5754, density: 0.0038 },
      lighting: {
        hemiSky: 0xb8a391, hemiGround: 0x201d1c, hemiInt: 0.98,
        keyColor: 0xffcf94, keyInt: 2.15, keyPos: [45, 85, 70],
        rimColor: 0xff5a1f, rimInt: 1.55, rimPos: [12, 70, 28],
      },
      shake: { x: Math.sin(t * 118) * hit * 1.35, y: Math.cos(t * 142) * hit * 1.35 },
      showBadge: true,
      badgeWord: "LIVE BROADCAST",
    };
  }
  // 13.8 - 16.8s: President George W. Bush & Andy Card Classroom (framed cleanly for BOTH faces!)
  if (t < 16.8) {
    const u = THREE.MathUtils.smoothstep(t, 13.8, 16.8);
    return {
      pose: {
        pos: [THREE.MathUtils.lerp(-0.15, 0.12, u), THREE.MathUtils.lerp(2.48, 2.34, u), THREE.MathUtils.lerp(308.6, 306.8, u)],
        target: [0.18, 2.04, 299.8],
        fov: 30,
      },
      clock: "09:05 AM",
      modeClass: "is-real",
      activeStage: 3,
      bgTexture: skyTextures.classroom,
      fog: { color: 0x2b241c, density: 0.022 },
      lighting: {
        hemiSky: 0xffebd1, hemiGround: 0x2e241b, hemiInt: 1.12,
        keyColor: 0xffe4bc, keyInt: 2.25, keyPos: [4, 7, 308],
        rimColor: 0xffaa44, rimInt: 0.9, rimPos: [-5, 4, 298],
      },
      shake: { x: 0, y: 0 },
      showBadge: true,
      badgeWord: "SARASOTA, FL · 09:05",
    };
  }
  // 16.8 - 20.4s: Pentagon Aerial Diorama at (400, 0, 400)
  if (t < 20.4) {
    const u = THREE.MathUtils.smoothstep(t, 16.8, 20.4);
    const hit = t >= 18.75 ? Math.exp(-(t - 18.75) * 4.0) : 0;
    return {
      pose: {
        pos: [THREE.MathUtils.lerp(348, 364, u), THREE.MathUtils.lerp(66, 56, u), THREE.MathUtils.lerp(492, 474, u)],
        target: [400, 6, 400],
        fov: 32,
      },
      clock: "09:37 AM",
      modeClass: "is-coral",
      activeStage: 3,
      bgTexture: skyTextures.pentagon,
      fog: { color: 0x7b838c, density: 0.0032 },
      lighting: {
        hemiSky: 0xdce6f0, hemiGround: 0x283622, hemiInt: 1.05,
        keyColor: 0xfff4de, keyInt: 2.35, keyPos: [450, 90, 440],
        rimColor: 0xff6b22, rimInt: hit > 0 ? 1.85 : 0.75, rimPos: [380, 12, 412],
      },
      shake: { x: Math.sin(t * 115) * hit * 1.15, y: Math.cos(t * 140) * hit * 1.15 },
      showBadge: false,
      badgeWord: "",
    };
  }
  // 20.4 - 24.0s: Progressive Collapse & Pyroclastic Ash Wall (full towers + spire uncropped!)
  const u = THREE.MathUtils.smoothstep(t, 20.4, 24.0);
  const rumble = Math.sin(t * 58) * 0.45 * THREE.MathUtils.smoothstep(t, 20.6, 21.8);
  return {
    pose: {
      pos: [THREE.MathUtils.lerp(28, 42, u), THREE.MathUtils.lerp(54, 72, u), THREE.MathUtils.lerp(136, 162, u)],
      target: [0, 50, -4],
      fov: 38,
    },
    clock: "10:28 AM",
    modeClass: "is-slow",
    activeStage: 4,
    bgTexture: skyTextures.aftermath,
    fog: { color: 0x454341, density: 0.0052 },
    lighting: {
      hemiSky: 0x8a7d72, hemiGround: 0x1a1816, hemiInt: 0.88,
      keyColor: 0xffa85c, keyInt: 1.7, keyPos: [55, 42, 48],
      rimColor: 0x5c5b59, rimInt: 0.65, rimPos: [-45, 50, -35],
    },
    shake: { x: rumble, y: rumble * 0.6 },
    showBadge: false,
    badgeWord: "",
  };
}
