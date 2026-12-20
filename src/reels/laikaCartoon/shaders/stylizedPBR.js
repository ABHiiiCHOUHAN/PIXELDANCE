import * as THREE from 'three';

export function enhanceStylizedPBR(
  material,
  {
    rimColor = new THREE.Color(0x9ce2ff),
    rimStrength = 0.42,
    rimPower = 3.0,
    sssColor = new THREE.Color(0xffaa7a),
    sssStrength = 0.2,
    groundDarken = 0.14,
    groundHeight = 1.6,
  } = {}
) {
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
         float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
         gl_FragColor.rgb += uRimColor * fresnel * uRimStrength;

         float wrap = clamp(dot(N, normalize(vec3(0.5, 0.8, 0.4))) * 0.5 + 0.5, 0.0, 1.0);
         gl_FragColor.rgb += uSssColor * pow(1.0 - wrap, 2.0) * uSssStrength;

         float gMask = clamp(max(vWorldPos.y, 0.0) / max(uGroundHeight, 0.001), 0.0, 1.0);
         gl_FragColor.rgb *= mix(1.0 - uGroundDarken, 1.0, gMask);
         #include <dithering_fragment>`
      );
  };
  return material;
}

export function createAtmosphereSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSpaceMix: { value: 0.0 },
      uDeepFade: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uSpaceMix;
      uniform float uDeepFade;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 moscow = mix(vec3(0.24, 0.28, 0.44), vec3(0.10, 0.14, 0.28), pow(h, 0.65));
        vec3 spaceMid = mix(vec3(0.08, 0.09, 0.18), vec3(0.04, 0.05, 0.11), h);
        vec3 spaceDeep = mix(vec3(0.02, 0.025, 0.055), vec3(0.008, 0.01, 0.028), h);
        vec3 spaceCol = mix(spaceMid, spaceDeep, uDeepFade);
        gl_FragColor = vec4(mix(moscow, spaceCol, uSpaceMix), 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(260, 48, 32), mat);
}

export function createRocketExhaustMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uThrottle: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float flutter = sin(p.y * 2.5 - uTime * 34.0) * 0.18 * (1.0 - uv.y);
        p.x += flutter;
        p.z += cos(p.y * 2.5 - uTime * 30.0) * 0.18 * (1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uThrottle;
      varying vec2 vUv;
      void main() {
        vec3 core = vec3(1.45, 1.15, 0.58);
        vec3 outer = vec3(1.05, 0.36, 0.08);
        vec3 col = mix(outer, core, pow(vUv.y, 1.2));
        float alpha = smoothstep(0.02, 0.45, vUv.y) * uThrottle;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
