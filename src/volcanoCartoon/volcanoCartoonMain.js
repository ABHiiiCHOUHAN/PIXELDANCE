import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createPainterlyRoughnessMap } from './textures/proceduralTextures.js';
import { createSkyDome } from './shaders/stylizedPBR.js';
import { buildGeologistCharacter } from './characters/geologistCharacter.js';
import { buildVolcanoDiorama } from './scene/volcanoDiorama.js';
import { smoothstep } from './animation/motionMath.js';

const VignetteGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      float dist = distance(vUv, vec2(0.5));
      float vig = smoothstep(0.82, 0.32, dist);
      col.rgb *= mix(0.88, 1.0, vig); // Subtle 12% edge vignette
      float grain = (hash(vUv * 512.0 + uTime) - 0.5) * 0.015;
      col.rgb += grain;
      gl_FragColor = col;
    }
  `,
};

export function initVolcanoCartoonReel(container = document.body) {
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
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const domEl = renderer.domElement;
  domEl.className = 'cartoon-canvas';
  domEl.style.position = 'absolute';
  domEl.style.inset = '0';
  domEl.style.width = '100%';
  domEl.style.height = '100%';
  domEl.style.display = 'none';
  domEl.style.zIndex = '2';
  container.appendChild(domEl);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xf6c9a8, 0.0055);

  // 1. Soft Studio PMREM Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // 2. 4-Layer Cinematic Lighting Rig
  const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.6);
  keyLight.position.set(22, 34, 26);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -26;
  keyLight.shadow.camera.right = 26;
  keyLight.shadow.camera.top = 28;
  keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 3.5;

  const hemiLight = new THREE.HemisphereLight(0xb8dcff, 0xffdfc4, 0.9);
  const rimLight = new THREE.DirectionalLight(0x7be0ff, 1.35);
  rimLight.position.set(-24, 18, -22);
  scene.add(keyLight, hemiLight, rimLight);

  // 3. Camera Rig (slightly wider 44 FOV so full volcano + wildlife + character stay centered in 9:16!)
  const cameraRig = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(44, WIDTH / HEIGHT, 0.2, 400);
  cameraRig.add(camera);
  scene.add(cameraRig);

  // 4. World, Sky Dome & Expressive Geologist Hero (placed cleanly in lower-center foreground)
  const roughnessMap = createPainterlyRoughnessMap(77);
  const skyDome = createSkyDome();
  scene.add(skyDome);

  const diorama = buildVolcanoDiorama(scene, roughnessMap);
  const geologist = buildGeologistCharacter(roughnessMap);
  geologist.rootGroup.position.set(2.4, 0.0, 14.5);
  geologist.rootGroup.rotation.y = -0.22;
  scene.add(geologist.rootGroup);

  // 5. Post-Processing Stack (HalfFloatType HDR Composer — higher threshold keeps glow strictly on lava/lightning!)
  const renderTarget = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));

  const gtaoPass = new GTAOPass(scene, camera, WIDTH, HEIGHT);
  gtaoPass.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.0 });
  composer.addPass(gtaoPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.18, 0.4, 1.08);
  composer.addPass(bloomPass);

  const vignettePass = new ShaderPass(VignetteGrainShader);
  composer.addPass(vignettePass);
  composer.addPass(new OutputPass());

  // 6. Deterministic Frame-Locked Render Function
  function renderFrame(frameIndex, fps = 60) {
    const t = Math.max(0, Math.min(24.0, frameIndex / fps));
    const shock = smoothstep(12.4, 13.0, t) * (1.0 - smoothstep(20.5, 23.0, t));
    const run = smoothstep(12.5, 13.1, t) * (1.0 - smoothstep(18.5, 19.6, t));

    diorama.update(t);
    // Geologist stands calmly -> spins around & SPRINTS away terrified as lava erupts!
    const fleeGeo = smoothstep(12.6, 17.6, t);
    geologist.rootGroup.position.x = 2.4 + fleeGeo * 14.5;
    geologist.rootGroup.position.z = 14.5 + fleeGeo * 3.5;
    geologist.rootGroup.rotation.y = fleeGeo > 0.02 ? 1.32 : -0.22;
    geologist.update(t, shock, run);

    const storm = smoothstep(12.5, 15.0, t) * (1.0 - smoothstep(20.5, 24.0, t) * 0.7);
    skyDome.material.uniforms.uStorm.value = storm;
    scene.fog.color.lerpColors(new THREE.Color(0xf6c9a8), new THREE.Color(0x3a2422), storm);
    vignettePass.uniforms.uTime.value = t;

    const driftX = Math.sin(t * 1.1) * 0.015;
    const driftY = Math.cos(t * 1.5) * 0.015;

    if (t < 3.5) {
      // Beat 1: Centered hero shot showing full volcano, Geologist, wildlife, pond & grass
      const u = smoothstep(0, 3.5, t);
      camera.position.set(THREE.MathUtils.lerp(1.5, 0.0, u) + driftX, THREE.MathUtils.lerp(6.8, 7.6, u) + driftY, THREE.MathUtils.lerp(42.0, 36.5, u));
      camera.lookAt(0, 8.2, 0);
    } else if (t < 8.0) {
      // Beat 2: Centered underground tectonic plate subduction & H2O cutaway
      const u = smoothstep(3.5, 8.0, t);
      camera.position.set(THREE.MathUtils.lerp(0.5, 0.0, u), THREE.MathUtils.lerp(-1.5, -8.5, u), THREE.MathUtils.lerp(42.0, 38.0, u));
      camera.lookAt(0, -8.5, -2.0);
    } else if (t < 12.5) {
      // Beat 3: Centered vertical climb up magma conduit & gas bubbles
      const u = smoothstep(8.0, 12.5, t);
      camera.position.set(0, THREE.MathUtils.lerp(-6.0, 14.5, u), THREE.MathUtils.lerp(36.0, 34.0, u));
      camera.lookAt(0, THREE.MathUtils.lerp(-4.0, 14.0, u), 0);
    } else if (t < 18.0) {
      // Beat 4: Centered full eruption pullback (anvil plume + lightning + danger lava + fleeing deer!)
      const u = smoothstep(12.5, 18.0, t);
      const shake = (1.0 - smoothstep(12.5, 15.0, t)) * 0.42;
      camera.position.set(
        Math.sin(t * 55) * shake,
        THREE.MathUtils.lerp(14.5, 13.0, u) + Math.cos(t * 48) * shake,
        THREE.MathUtils.lerp(42.0, 56.0, u)
      );
      camera.lookAt(0, 14.5, 0);
    } else {
      // Beat 5: Centered aftermath hero shot with Geologist, wildlife & glowing danger lava
      const u = smoothstep(18.0, 24.0, t);
      camera.position.set(THREE.MathUtils.lerp(2.0, 0.0, u) + driftX, THREE.MathUtils.lerp(11.0, 8.0, u) + driftY, THREE.MathUtils.lerp(52.0, 44.0, u));
      camera.lookAt(0, 9.0, 0);
    }

    composer.render();
  }

  function triggerStepAudio(stepIdx0, audio) {
    const { playTone, playNoise, STEP_SEC } = audio;
    const t = stepIdx0 * STEP_SEC;
    const stepInBar = stepIdx0 % 16;
    const beatInBar = Math.floor(stepInBar / 4);
    const subStep = stepInBar % 4;

    if (t < 3.5) {
      // Wonder / discovery chords (F major -> C major)
      if (stepInBar === 0 || stepInBar === 8) {
        const notes = stepInBar === 0 ? [174.61, 220.0, 261.63] : [196.0, 246.94, 293.66];
        for (const f of notes) playTone({ freq: f, type: 'triangle', dur: 0.75, vol: 0.045, filterFreq: 1200 });
      }
    } else if (t < 8.0) {
      // Deep tectonic grinding rumble
      if (subStep === 0) {
        playTone({ freq: 58, endFreq: 42, type: 'sine', dur: 0.25, vol: 0.16 });
      }
      if (stepInBar % 4 === 2) {
        playNoise({ dur: 0.22, vol: 0.06, filterType: 'lowpass', freq: 280, q: 1.0 });
      }
    } else if (t < 12.5) {
      // Rising bubbly pressure build-up
      if (subStep === 0) {
        const rise = smoothstep(8.0, 12.5, t);
        playTone({ freq: 95 + rise * 220, type: 'sawtooth', dur: 0.18, vol: 0.06, filterFreq: 850 });
        playTone({ freq: 320 + Math.sin(stepIdx0 * 1.9) * 140, endFreq: 580, type: 'sine', dur: 0.07, vol: 0.045 });
      }
    } else if (t < 18.0) {
      // Dramatic eruption boom + active rumble
      if (stepIdx0 === 100) {
        playNoise({ dur: 0.75, vol: 0.28, filterType: 'lowpass', freq: 720, q: 0.9 });
        playTone({ freq: 110, endFreq: 28, type: 'sine', dur: 0.65, vol: 0.34 });
      }
      if (subStep === 0) {
        playTone({ freq: 73.42, endFreq: 48, type: 'sine', dur: 0.22, vol: 0.2 });
        if (beatInBar === 1 || beatInBar === 3) {
          playNoise({ dur: 0.14, vol: 0.09, filterType: 'lowpass', freq: 900, q: 0.8 });
        }
      }
    } else {
      // Warm cooling resolve
      if (stepInBar === 0) {
        for (const f of [146.83, 220.0, 293.66]) {
          playTone({ freq: f, type: 'triangle', dur: 1.2, vol: 0.045, filterFreq: 950 });
        }
      }
    }
  }

  // Pre-compile all shaders (including hidden magma/cutaway shaders) so t=0s and t=3.5s never drop black frames!
  renderer.compile(scene, camera);
  composer.render();

  return { renderFrame, triggerStepAudio, renderer, domElement: domEl, scene, camera, composer };
}
