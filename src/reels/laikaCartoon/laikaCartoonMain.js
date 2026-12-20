import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createSoftBrushRoughnessMap } from './textures/proceduralTextures.js';
import { createAtmosphereSkyDome } from './shaders/stylizedPBR.js';
import { buildLaikaCharacter } from './characters/laikaCharacter.js';
import { buildLaikaWorld } from './scene/laikaWorld.js';
import { buildLaikaEndingZones } from './scene/laikaEnding.js';
import { smoothstep } from './animation/motionMath.js';
import { triggerLaikaScoreStep } from './laikaScore.js';

const VignetteGrainShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    float bayer4x4(vec2 p) {
      int x = int(mod(p.x, 4.0));
      int y = int(mod(p.y, 4.0));
      int idx = x + y * 4;
      if (idx == 0) return 0.0/16.0;   if (idx == 1) return 8.0/16.0;
      if (idx == 2) return 2.0/16.0;   if (idx == 3) return 10.0/16.0;
      if (idx == 4) return 12.0/16.0;  if (idx == 5) return 4.0/16.0;
      if (idx == 6) return 14.0/16.0;  if (idx == 7) return 6.0/16.0;
      if (idx == 8) return 3.0/16.0;   if (idx == 9) return 11.0/16.0;
      if (idx == 10) return 1.0/16.0;  if (idx == 11) return 9.0/16.0;
      if (idx == 12) return 15.0/16.0; if (idx == 13) return 7.0/16.0;
      if (idx == 14) return 13.0/16.0;
      return 5.0/16.0;
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));

      // Subtle 4x4 Bayer dither texture across shadows & midtones
      vec2 grid = floor(vUv * vec2(270.0, 480.0));
      float dither = (bayer4x4(grid) - 0.5) * 0.055;

      // Subtle halftone dot screen in darker tones for graphic documentary feel
      vec2 cell = fract(vUv * vec2(180.0, 320.0)) - 0.5;
      float dotMask = smoothstep(0.38 * (1.0 - lum), 0.18 * (1.0 - lum), length(cell));
      float halftone = mix(1.0, 0.9, dotMask * (1.0 - smoothstep(0.15, 0.65, lum)));

      float vig = smoothstep(0.86, 0.34, distance(vUv, vec2(0.5)));
      col.rgb = (col.rgb + dither) * halftone * mix(0.85, 1.0, vig);
      col.rgb += (hash(vUv * 512.0 + uTime) - 0.5) * 0.02;
      gl_FragColor = col;
    }
  `,
};

export function initLaikaCartoonReel(container = document.body) {
  const WIDTH = 1080;
  const HEIGHT = 1920;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const domEl = renderer.domElement;
  domEl.className = 'cartoon-canvas';
  if (container !== document.body) {
    domEl.style.position = 'absolute';
    domEl.style.inset = '0';
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'none';
    domEl.style.zIndex = '2';
  }
  container.appendChild(domEl);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1f263b, 0.014);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const keyLight = new THREE.DirectionalLight(0xf6ead6, 1.38);
  keyLight.position.set(14, 24, 18);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3.5;

  const hemiLight = new THREE.HemisphereLight(0x9fb8d8, 0x2d2936, 0.55);
  const rimLight = new THREE.DirectionalLight(0x69b8e0, 0.85);
  rimLight.position.set(-16, 12, -18);
  scene.add(keyLight, hemiLight, rimLight);

  const camera = new THREE.PerspectiveCamera(38, WIDTH / HEIGHT, 0.15, 420);

  const roughnessMap = createSoftBrushRoughnessMap(57);
  const skyDome = createAtmosphereSkyDome();
  scene.add(skyDome);

  const world = buildLaikaWorld(scene, roughnessMap);
  const endingZones = buildLaikaEndingZones(scene, roughnessMap);
  const laika = buildLaikaCharacter(roughnessMap);
  scene.add(laika.rootGroup);

  const renderTarget = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));

  const gtaoPass = new GTAOPass(scene, camera, WIDTH, HEIGHT);
  gtaoPass.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.0 });
  composer.addPass(gtaoPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.11, 0.35, 1.08);
  composer.addPass(bloomPass);

  const vignettePass = new ShaderPass(VignetteGrainShader);
  composer.addPass(vignettePass);
  composer.addPass(new OutputPass());

  function renderFrame(frameIndex, fps = 60) {
    const t = Math.max(0, Math.min(30.0, frameIndex / fps));
    world.update(t);
    endingZones.update(t);
    vignettePass.uniforms.uTime.value = t;

    const inSpace = t >= 10.5 && t < 23.5;
    skyDome.material.uniforms.uSpaceMix.value = inSpace
      ? smoothstep(8.5, 11.0, t)
      : 1.0 - smoothstep(23.5, 24.2, t);
    // Smoothly darken the cosmos deeper as Laika drifts farther from Earth
    skyDome.material.uniforms.uDeepFade.value = smoothstep(11.0, 23.0, t);
    scene.fog.density = inSpace ? 0.0005 : 0.013;

    if (t < 4.5) {
      laika.rootGroup.visible = true;
      laika.rootGroup.position.set(0.2, 0.0, 0.0);
      laika.rootGroup.rotation.y = 0.25;
      laika.update(t, { inSpace: false, showHarness: false, wonder: 0.2, sad: 0 });
    } else if (t >= 10.5 && t < 18.5) {
      // Mandatory window-stare shot: Earth shrinks in the porthole, Laika gradually gets sad
      const sadAmt = smoothstep(12.2, 18.0, t);
      laika.rootGroup.visible = true;
      laika.rootGroup.position.set(-0.08, 119.58, -0.1);
      laika.rootGroup.rotation.y = 0.72;
      laika.update(t, { inSpace: false, showHarness: true, wonder: 0.45 * (1 - sadAmt), sad: sadAmt });
    } else {
      laika.rootGroup.visible = false;
    }

    const driftX = Math.sin(t * 1.1) * 0.012;
    const driftY = Math.cos(t * 1.4) * 0.012;

    if (t < 4.5) {
      // Vertical portrait framing showing Laika, lamppost, УЛИЦА sign, Pobeda car & snowy street
      const u = smoothstep(0, 4.5, t);
      camera.position.set(
        THREE.MathUtils.lerp(1.3, 0.45, u) + driftX,
        THREE.MathUtils.lerp(1.6, 1.25, u) + driftY,
        THREE.MathUtils.lerp(6.4, 4.2, u)
      );
      camera.lookAt(0.25, 1.15, -0.8);
    } else if (t < 10.5) {
      // Full vertical portrait showing R-7 rocket, 4 Tulip arms, gantry tower & plume
      const u = smoothstep(4.5, 10.5, t);
      const shake = smoothstep(5.2, 6.2, t) * (1.0 - smoothstep(8.5, 10.5, t)) * 0.16;
      const rocketY = Math.pow(smoothstep(6.2, 10.5, t), 2.4) * 44;
      camera.position.set(
        60 + THREE.MathUtils.lerp(11, 14, u) + Math.sin(t * 60) * shake,
        THREE.MathUtils.lerp(6.2, 14.0, u) + Math.cos(t * 52) * shake,
        THREE.MathUtils.lerp(32, 38, u)
      );
      camera.lookAt(60, 8.8 + rocketY * 0.85, 0);
    } else if (t < 18.5) {
      // Mandatory Window Stare: framed vertically with Laika + glowing Earth porthole + CCCP backdrop
      const u = smoothstep(10.5, 18.5, t);
      camera.position.set(
        THREE.MathUtils.lerp(-0.55, 0.15, u) + driftX,
        120.72 + driftY,
        THREE.MathUtils.lerp(4.6, 3.85, u)
      );
      camera.lookAt(0.32, 120.75, -1.2);
    } else if (t < 23.5) {
      // Beat 4: Vast Space Vanish — black hole, ringed planet, cratered moon, asteroids & nebulae
      const u = smoothstep(18.5, 23.5, t);
      camera.position.set(
        THREE.MathUtils.lerp(0.6, 0.0, u),
        220.6 + u * 1.1,
        THREE.MathUtils.lerp(4.8, 12.2, u)
      );
      camera.lookAt(u * 1.2, 220 + u * 2.4, -u * 38.0);
    } else if (t < 25.8) {
      // Beat 5A: First reveal the engraved statue plaque (ЛАЙКА · 3 · XI · 1957) & warm candles
      const u = smoothstep(23.5, 25.8, t);
      camera.position.set(
        -80 + THREE.MathUtils.lerp(-0.22, 0.0, u),
        THREE.MathUtils.lerp(0.55, 0.72, u),
        THREE.MathUtils.lerp(2.75, 3.1, u)
      );
      camera.lookAt(-80, THREE.MathUtils.lerp(0.5, 0.62, u), 0.9);
    } else {
      // Beat 5B: Smooth crane up to reveal the proud HERO bronze Laika statue!
      const u = smoothstep(25.8, 30.0, t);
      camera.position.set(
        -80 + THREE.MathUtils.lerp(0.0, 0.5, u) + Math.sin(t * 0.9) * 0.012,
        THREE.MathUtils.lerp(0.75, 2.75, u),
        THREE.MathUtils.lerp(3.2, 6.5, u)
      );
      camera.lookAt(-80, THREE.MathUtils.lerp(0.95, 2.45, u), 0);
    }

    composer.render();
  }

  function triggerStepAudio(stepIdx0, ctx = {}) {
    triggerLaikaScoreStep(stepIdx0, ctx);
  }

  renderFrame(0, 60);

  return { domElement: domEl, renderFrame, triggerStepAudio, renderer, scene, camera, composer };
}
