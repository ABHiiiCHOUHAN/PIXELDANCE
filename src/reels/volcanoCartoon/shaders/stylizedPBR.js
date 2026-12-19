import * as THREE from 'three';

export function enhanceStylizedPBR(
  material,
  {
    rimColor = new THREE.Color(0x9be7ff),
    rimStrength = 0.42,
    rimPower = 3.0,
    sssColor = new THREE.Color(0xff9b71),
    sssStrength = 0.22,
    groundDarken = 0.16,
    groundHeight = 2.0,
  } = {}
) {
  material.customProgramCacheKey = () =>
    `stylizedPBR_${rimColor.getHexString()}_${Math.round(rimStrength * 100)}_${sssColor.getHexString()}_${Math.round(sssStrength * 100)}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimColor };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uRimPower = { value: rimPower };
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: sssStrength };
    shader.uniforms.uGroundDarken = { value: groundDarken };
    shader.uniforms.uGroundHeight = { value: groundHeight };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uRimColor;
         uniform float uRimStrength;
         uniform float uRimPower;
         uniform vec3 uSssColor;
         uniform float uSssStrength;
         uniform float uGroundDarken;
         uniform float uGroundHeight;
         varying vec3 vWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 N = normalize(vNormal);
         vec3 V = normalize(vViewPosition);
         // 1. Crisp view-dependent Fresnel rim light
         float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
         gl_FragColor.rgb += uRimColor * fresnel * uRimStrength;

         // 2. Warm fake Subsurface Scattering wrap
         float wrap = clamp(dot(N, normalize(vec3(0.6, 0.7, 0.5))) * 0.5 + 0.5, 0.0, 1.0);
         gl_FragColor.rgb += uSssColor * pow(1.0 - wrap, 2.0) * uSssStrength;

         // 3. Subtle vertical gradient grounding near floor
         float gMask = clamp(vWorldPos.y / max(uGroundHeight, 0.001), 0.0, 1.0);
         gl_FragColor.rgb *= mix(1.0 - uGroundDarken, 1.0, gMask);
         #include <dithering_fragment>`
      );
  };
  return material;
}

export function createSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x4b79c9) },
      uHorizon: { value: new THREE.Color(0xf6c9a8) },
      uNadir: { value: new THREE.Color(0x2a243b) },
      uStorm: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform float uStorm;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 base = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.6));
        vec3 stormCol = mix(vec3(0.32, 0.16, 0.14), vec3(0.11, 0.10, 0.17), clamp(h * 0.5 + 0.5, 0.0, 1.0));
        gl_FragColor = vec4(mix(base, stormCol, uStorm), 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(220, 48, 32), mat);
}

export function createStylizedMagmaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCooling: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        vNormal = normalize(normalMatrix * normal);
        float bulge = sin(position.y * 1.4 - uTime * 3.6) * 0.08 + cos(position.x * 2.1 + uTime * 2.8) * 0.04;
        vec3 p = position + normal * bulge;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCooling;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPos;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p *= 2.07;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 flowUv = vUv * vec2(3.8, 5.2) - vec2(0.0, uTime * 0.42);
        float n1 = fbm(flowUv);
        float n2 = fbm(flowUv * 1.9 + vec2(n1 * 1.4, -uTime * 0.25));
        float vein = 1.0 - abs(n2 * 2.0 - 1.0); // Crisp glowing lava cracks!
        vein = pow(clamp(vein, 0.0, 1.0), 1.85);

        vec3 obsidianCrust = vec3(0.11, 0.09, 0.14);
        vec3 deepRed       = vec3(0.72, 0.08, 0.02);
        vec3 brightOrange  = vec3(1.18, 0.36, 0.04);
        vec3 whiteGold     = vec3(1.55, 1.18, 0.45); // Triggers selective UnrealBloomPass!

        float coolMask = smoothstep(0.18 + uCooling * 0.65, 0.92, vein * 0.85 + n1 * 0.32);
        vec3 lavaCol = mix(obsidianCrust, deepRed, smoothstep(0.05, 0.35, coolMask));
        lavaCol = mix(lavaCol, brightOrange, smoothstep(0.32, 0.68, coolMask));
        lavaCol = mix(lavaCol, whiteGold, smoothstep(0.72, 0.98, coolMask));

        // Subtle pulse breathing
        float pulse = 0.94 + 0.09 * sin(uTime * 4.5 + vPos.y * 0.6);
        gl_FragColor = vec4(lavaCol * pulse, 1.0);
      }
    `,
  });
}
