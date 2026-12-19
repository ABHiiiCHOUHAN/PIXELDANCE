import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildVoxelTitanic } from './titanicModel.js';
import { buildTitanicEnvironment } from './environment.js';
import { buildGalaScene, buildFreezingScene, buildSinkingArtifacts } from './peopleModels.js';
import { triggerTitanicScoreStep } from './titanicScore.js';
import { createHudOverlay } from './hudOverlay.js';
import { lerp, smoothstep, easeInOutCubic, easeInQuad, getBeatPulse } from './motionMath.js';

export const TITANIC_DURATION = 30.0;

export function initTitanicReel(container = document.body, options = {}) {
  const WIDTH = 1080;
  const HEIGHT = 1920;
  const { autoMountHud = container === document.body } = options;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = container === document.body ? 'stage-canvas' : 'cartoon-canvas';
  if (container !== document.body) {
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'none';
    renderer.domElement.style.zIndex = '2';
  }
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyFogColor = new THREE.Color(0x061021);
  const galaFogColor = new THREE.Color(0x1f110a);
  const freezeFogColor = new THREE.Color(0x041322);
  const deepFogColor = new THREE.Color(0x030b18);
  const abyssFogColor = new THREE.Color(0x041224);
  scene.background = skyFogColor.clone();
  scene.fog = new THREE.FogExp2(0x061021, 0.016);

  // Portrait 9:16 camera (slightly wider FOV so ship/people sit cleanly in center safe zone)
  const camera = new THREE.PerspectiveCamera(46, WIDTH / HEIGHT, 0.1, 180);

  // Cinematic Multi-Point Night Ocean Lighting
  const hemiLight = new THREE.HemisphereLight(0x6c91c9, 0x08182e, 0.95);
  const moonKey = new THREE.DirectionalLight(0xcbe8ff, 2.35);
  moonKey.position.set(-12, 20, 14);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.near = 2;
  moonKey.shadow.camera.far = 70;
  moonKey.shadow.camera.left = -22;
  moonKey.shadow.camera.right = 22;
  moonKey.shadow.camera.top = 18;
  moonKey.shadow.camera.bottom = -28;
  moonKey.shadow.bias = -0.0005;

  const rimLight = new THREE.DirectionalLight(0x48cae4, 1.55);
  rimLight.position.set(14, 10, -14);

  const underGlowLight = new THREE.DirectionalLight(0x0b4f6c, 0.65);
  underGlowLight.position.set(0, -14, 10);

  scene.add(hemiLight, moonKey, rimLight, underGlowLight);

  // Post-Processing Stack
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.36, 0.48, 0.84);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Build Assets
  const titanic = buildVoxelTitanic();
  scene.add(titanic.shipRoot);
  const env = buildTitanicEnvironment(scene);
  const gala = buildGalaScene();
  scene.add(gala.group);
  const freezing = buildFreezingScene();
  scene.add(freezing.group);
  const artifacts = buildSinkingArtifacts();
  scene.add(artifacts.group);

  const hud = autoMountHud ? createHudOverlay(container) : null;

  function updateLifeboatCables(boatObj, drop) {
    if (drop <= 0.01) {
      boatObj.cableLeft.visible = false;
      boatObj.cableRight.visible = false;
      return;
    }
    const curY = boatObj.mesh.position.y;
    const curZ = boatObj.mesh.position.z;
    const len = Math.max(0.1, boatObj.baseY - curY);
    const midY = (boatObj.baseY + curY) * 0.5;
    const midZ = (boatObj.baseZ + curZ) * 0.5;
    boatObj.cableLeft.visible = true;
    boatObj.cableRight.visible = true;
    boatObj.cableLeft.scale.set(1, len, 1);
    boatObj.cableRight.scale.set(1, len, 1);
    boatObj.cableLeft.position.set(boatObj.baseX - 0.25, midY, midZ);
    boatObj.cableRight.position.set(boatObj.baseX + 0.25, midY, midZ);
  }

  function resetShipPose() {
    titanic.shipRoot.position.set(0, 0, 0);
    titanic.shipRoot.rotation.set(0, 0, 0);
    titanic.bowGroup.position.set(0, 0, 0);
    titanic.bowGroup.rotation.set(0, 0, 0);
    titanic.sternGroup.position.set(0, 0, 0);
    titanic.sternGroup.rotation.set(0, 0, 0);
    titanic.lifeboats.forEach((b) => {
      b.mesh.position.set(b.baseX, b.baseY, b.baseZ);
      updateLifeboatCables(b, 0);
    });
  }

  // Deterministic Frame Renderer (1800 frames @ 60fps = 30.0s)
  function renderFrame(frameIndex, fps = 60) {
    const t = ((frameIndex / fps) % TITANIC_DURATION + TITANIC_DURATION) % TITANIC_DURATION;
    const pulse = getBeatPulse(t, 4.0);
    if (hud) hud.updateHud(t);

    // Reset dynamic state each frame for 100% determinism
    titanic.setRustedMode(false);
    titanic.shipRoot.visible = true;
    titanic.sternGroup.visible = true;
    gala.group.visible = false;
    freezing.group.visible = false;
    artifacts.group.visible = false;
    env.seabedGroup.visible = false;
    bloomPass.strength = 0.34;
    bloomPass.threshold = 0.86;
    env.rovLight.intensity = 0;
    env.seabedFillLight.intensity = 0;
    env.updateFlare(-1);
    titanic.breachMat.opacity = 0;
    titanic.breachMat.emissiveIntensity = 0;
    titanic.breachLight.intensity = 0;
    titanic.portholeMat.emissiveIntensity = 2.0 + pulse * 0.4;
    titanic.mastheadLightMat.emissiveIntensity = 2.6 + pulse * 0.35;
    titanic.domeMat.emissiveIntensity = 1.4 + pulse * 0.2;
    titanic.navStarboardMat.emissiveIntensity = 2.4;
    titanic.navPortMat.emissiveIntensity = 2.4;
    titanic.bowDeckLight.intensity = 7.2;
    titanic.bowNameSpot.intensity = 6.0;
    titanic.sternDeckLight.intensity = 6.2;
    scene.background.copy(skyFogColor);
    scene.fog.color.copy(skyFogColor);
    scene.fog.density = 0.016;
    moonKey.intensity = 2.35;
    hemiLight.intensity = 0.95;

    if (t < 3.0) {
      // 0.0 – 3.0s | Dramatic Bow Sweep REVEALING Gold "TITANIC" Nameplate
      const p = t / 3.0;
      const e = easeInOutCubic(p);
      resetShipPose();
      titanic.shipRoot.position.y = Math.sin(t * 2.2) * 0.07;
      env.icebergGroup.position.set(22, 0, -2);
      titanic.updateSmoke(t, 0.9);
      env.updateAtmosphere(t, 0.85, true);
      env.updateSparks(-1);
      env.updateBubbles(t, false);

      // Reveal sweep from prow right across glowing gold TITANIC lettering
      titanic.bowNameSpot.intensity = 8.5 + pulse * 2.2;
      camera.position.set(lerp(10.6, 5.4, e), lerp(2.1, 1.35, e), lerp(9.8, 10.6, e));
      camera.lookAt(lerp(7.6, 6.2, e), 0.95, 0.8);
    } else if (t < 6.5) {
      // 3.0 – 6.5s | LAVISH FIRST-CLASS GALA CLOSE-UP (Wine, Gold, Watch, Glasses)
      const p = (t - 3.0) / 3.5;
      gala.group.visible = true;
      titanic.shipRoot.visible = false;
      bloomPass.strength = 0.14;
      bloomPass.threshold = 1.05;
      scene.background.copy(galaFogColor);
      scene.fog.color.copy(galaFogColor);
      scene.fog.density = 0.015;
      moonKey.intensity = 0.18;
      hemiLight.intensity = 0.28;

      gala.updateGala(t, p);
      // Warm centered portrait push-in on the toasting couple
      const camZ = lerp(8.4, 7.2, easeInOutCubic(p));
      camera.position.set(gala.center.x + lerp(-0.35, 0.25, p), 1.65, camZ);
      camera.lookAt(gala.center.x, 1.0, 0.0);
    } else if (t < 9.5) {
      // 6.5 – 9.5s | Full Ship Cruising — 11:39 PM (Centered Portrait View)
      const p = (t - 6.5) / 3.0;
      resetShipPose();
      titanic.shipRoot.position.set(lerp(-1.2, 0.4, p), Math.sin(t * 2.4) * 0.08, 0);
      env.icebergGroup.position.set(lerp(20, 12.2, p), 0, 1.5);
      titanic.updateSmoke(t, 1.0);
      env.updateAtmosphere(t, 0.95, true);
      env.updateSparks(-1);
      env.updateBubbles(t, false);

      // Pull back vertically centered so full hull fits cleanly inside 9:16 frame
      camera.position.set(lerp(0.8, 0.0, p), 3.6, lerp(28.5, 27.0, p));
      camera.lookAt(0, 1.2, 0);
    } else if (t < 12.5) {
      // 9.5 – 12.5s | Iceberg Impact — 11:40 PM (Shapeless Ice Cutaway!)
      const p = (t - 9.5) / 3.0;
      const shake = p < 0.35 ? Math.sin(t * 58) * 0.2 * (1 - p / 0.35) : 0;
      resetShipPose();
      titanic.shipRoot.position.set(lerp(0.2, 1.1, p), shake * 0.4, 0);
      env.icebergGroup.position.set(lerp(12.2, 6.8, p), 0, 1.3);

      const breachFlash = smoothstep(0.05, 0.25, p);
      titanic.breachMat.opacity = breachFlash * (0.55 + pulse * 0.35);
      titanic.breachMat.emissiveIntensity = breachFlash * (2.6 + pulse * 2.0);
      titanic.breachLight.intensity = breachFlash * (11 + pulse * 14);
      titanic.updateSmoke(t, 0.9);
      env.updateAtmosphere(t, 1.4, true);
      env.updateSparks(t - 9.55);
      env.updateBubbles(t, true, -2.0, 2.4);

      scene.fog.density = 0.02;
      camera.position.set(
        lerp(3.5, 6.4, easeInOutCubic(p)) + shake,
        lerp(2.1, -1.35, easeInOutCubic(p)),
        lerp(21, 15.8, easeInOutCubic(p))
      );
      camera.lookAt(6.0, -0.4, 0.2);
    } else if (t < 16.0) {
      // 12.5 – 16.0s | Evacuation & Distress Flare (1:15 AM)
      const p = (t - 12.5) / 3.5;
      const bowDip = easeInOutCubic(p);
      resetShipPose();
      titanic.shipRoot.position.set(0, lerp(0, -1.4, bowDip), 0);
      titanic.shipRoot.rotation.set(0, 0, lerp(0, -0.24, bowDip));
      env.icebergGroup.position.set(20, 0, -4);
      env.updateSparks(-1);
      env.updateBubbles(t, true, -2.6, 2.8);
      env.updateFlare((p - 0.06) / 0.88);
      titanic.updateSmoke(t, lerp(0.85, 0.45, p));
      env.updateAtmosphere(t, 1.25, false);

      titanic.lifeboats.forEach((b, idx) => {
        const drop = smoothstep(idx * 0.12, 0.95, p);
        b.mesh.position.set(b.baseX, lerp(b.baseY, 0.1, drop), lerp(b.baseZ, 2.8 + idx * 0.3, drop));
        updateLifeboatCables(b, drop);
      });

      camera.position.set(lerp(4.0, 0.0, p), lerp(2.0, 4.0, p), lerp(22, 26.5, p));
      camera.lookAt(0, 1.2, 0);
    } else if (t < 19.5) {
      // 16.0 – 19.5s | Tilting Stern & Clean Midship Split (2:18 AM)
      const p = (t - 16.0) / 3.5;
      const tilt = smoothstep(0, 0.55, p);
      const split = smoothstep(0.55, 1.0, p);

      const powerOn = p < 0.5 ? (Math.sin(t * 42) > 0 ? 1.0 : 0.16) : 0.0;
      titanic.portholeMat.emissiveIntensity = 1.9 * powerOn;
      titanic.mastheadLightMat.emissiveIntensity = 2.2 * powerOn;
      titanic.domeMat.emissiveIntensity = 1.3 * powerOn;
      titanic.navStarboardMat.emissiveIntensity = 2.0 * powerOn;
      titanic.navPortMat.emissiveIntensity = 2.0 * powerOn;
      titanic.bowDeckLight.intensity = 6.5 * powerOn;
      titanic.bowNameSpot.intensity = 4.5 * powerOn;
      titanic.sternDeckLight.intensity = 5.5 * powerOn;

      titanic.shipRoot.position.set(0, lerp(-1.4, -2.6, tilt), 0);
      titanic.shipRoot.rotation.set(0, 0, 0);

      titanic.bowGroup.position.set(lerp(0, 1.4, split), lerp(0, -2.2, split), 0);
      titanic.bowGroup.rotation.z = lerp(-0.24, -0.58, tilt) - split * 0.25;

      titanic.sternGroup.position.set(lerp(0, -1.6, split), lerp(0, 0.4, split), 0);
      titanic.sternGroup.rotation.z = lerp(-0.24, -0.62, tilt) + split * 0.42;

      titanic.lifeboats.forEach((b) => {
        b.mesh.position.set(b.baseX, 0.1, 3.0);
        updateLifeboatCables(b, 0);
      });

      titanic.updateSmoke(t, lerp(0.4, 0.0, p));
      env.updateAtmosphere(t, 1.55, false);
      env.updateSparks(-1);
      env.updateBubbles(t, true, -3.5, 4.0);

      camera.position.set(0, lerp(3.8, 2.8, p), lerp(26.5, 24.5, p));
      camera.lookAt(0, 0.4, 0);
    } else if (t < 23.0) {
      // 19.5 – 23.0s | FREEZING WATER SURVIVORS CLOSE-UP (28°F Cold!)
      const p = (t - 19.5) / 3.5;
      freezing.group.visible = true;
      titanic.shipRoot.visible = false;
      scene.background.copy(freezeFogColor);
      scene.fog.color.copy(freezeFogColor);
      scene.fog.density = 0.025;
      moonKey.intensity = 0.85;
      hemiLight.intensity = 0.45;

      freezing.updateFreezing(t, p);
      // Intimate centered portrait shot of pale shivering survivors + breath vapor + lifebuoy
      camera.position.set(
        freezing.center.x + lerp(0.2, -0.15, p),
        lerp(1.25, 0.95, easeInOutCubic(p)),
        lerp(6.8, 5.8, easeInOutCubic(p))
      );
      camera.lookAt(freezing.center.x + 0.05, 0.15, 0.2);
    } else if (t < 26.5) {
      // 23.0 – 26.5s | Sinking Vertically into the Deep Abyss
      const p = (t - 23.0) / 3.5;
      const sink = easeInQuad(p);
      titanic.portholeMat.emissiveIntensity = 0.0;
      titanic.mastheadLightMat.emissiveIntensity = 0.0;
      titanic.domeMat.emissiveIntensity = 0.0;
      titanic.navStarboardMat.emissiveIntensity = 0.0;
      titanic.navPortMat.emissiveIntensity = 0.0;
      titanic.bowDeckLight.intensity = 0;
      titanic.bowNameSpot.intensity = 0;
      titanic.sternDeckLight.intensity = 0;

      scene.background.lerpColors(skyFogColor, deepFogColor, sink);
      scene.fog.color.copy(scene.background);
      scene.fog.density = lerp(0.018, 0.028, sink);
      moonKey.intensity = lerp(2.0, 0.55, sink);
      hemiLight.intensity = lerp(0.85, 0.45, sink);

      titanic.shipRoot.position.set(0, 0, 0);
      titanic.bowGroup.position.set(lerp(1.4, 3.2, sink), lerp(-2.2, -16.5, sink), 0);
      titanic.bowGroup.rotation.z = lerp(-0.83, -0.35, sink);

      titanic.sternGroup.position.set(lerp(-1.6, -4.5, sink), lerp(0.4, -15.5, sink), 0);
      titanic.sternGroup.rotation.z = lerp(-0.2, 0.45, sink);

      titanic.updateSmoke(t, 0);
      env.updateAtmosphere(t, 0.85, false);
      env.updateSparks(-1);
      env.updateBubbles(t, true, lerp(-4.5, -17.0, sink), 7.5);
      artifacts.updateSinking(t, p);

      camera.position.set(0, lerp(2.0, -11.0, sink), 25.5);
      camera.lookAt(0, lerp(-1.0, -13.0, sink), 0);
    } else {
      // 26.5 – 30.0s | Quiet Aftermath (12,500 ft Seabed + ROV Spotlight on Rusted TITANIC Bow)
      const p = (t - 26.5) / 3.5;
      titanic.setRustedMode(true);
      titanic.sternGroup.visible = false;
      titanic.bowDeckLight.intensity = 0;
      titanic.bowNameSpot.intensity = 0;
      titanic.sternDeckLight.intensity = 0;
      titanic.portholeMat.emissiveIntensity = 0.0;
      titanic.mastheadLightMat.emissiveIntensity = 0.0;
      titanic.domeMat.emissiveIntensity = 0.0;
      titanic.navStarboardMat.emissiveIntensity = 0.0;
      titanic.navPortMat.emissiveIntensity = 0.0;

      scene.background.copy(abyssFogColor);
      scene.fog.color.copy(abyssFogColor);
      scene.fog.density = 0.025;
      moonKey.intensity = 0.35;
      hemiLight.intensity = 0.35;

      env.seabedGroup.visible = true;
      artifacts.placeOnSeabed();
      titanic.shipRoot.position.set(0, 0, 0);
      titanic.bowGroup.position.set(-2.5, -22.2, 0);
      titanic.bowGroup.rotation.set(0, 0.25, -0.05);

      const sweepX = lerp(-4.8, 5.8, easeInOutCubic(p));
      env.rovGroup.position.set(sweepX - 0.6, -13.8, 4.6);
      env.rovBeam.position.set(sweepX, -17.6, 3.2);
      env.rovBeam.rotation.z = lerp(0.32, -0.18, p);
      env.rovLight.intensity = 86;
      env.rovLight.target.position.set(sweepX, -22.0, 0);
      env.rovLight.target.updateMatrixWorld();
      env.seabedFillLight.intensity = 9.0;

      titanic.updateSmoke(t, 0);
      env.updateAtmosphere(t, 0.4, false);
      env.updateSparks(-1);
      env.updateBubbles(t, false);

      camera.position.set(1.2, -19.2, 17.5);
      camera.lookAt(1.8, -21.5, 0);
    }

    composer.render();
  }

  // Deterministic 120 BPM dramatic & sad orchestral score (D minor)
  function triggerStepAudio(stepIdx0, ctx = {}) {
    triggerTitanicScoreStep(stepIdx0, ctx);
  }

  // Expose deterministic hook for server.py / headless FFmpeg capture
  window.renderFrame = renderFrame;
  renderFrame(0, 60);

  return {
    domElement: renderer.domElement,
    renderer,
    renderFrame,
    triggerStepAudio,
  };
}
