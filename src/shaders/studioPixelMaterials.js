import * as THREE from "three";

/**
 * Per-Object Pixel Density Material with 50% Opacity Procedural Texture Blending.
 * Safe across WebGL1/WebGL2 & Three.js r186 (uses USE_MAP when detailMap is set,
 * constant-branch Bayer 4x4, and customProgramCacheKey).
 */
export function createVariablePixelMaterial({
  detailMap = null,
  baseColor = 0xffffff,
  pixelDensity = 128.0,
  textureOpacity = 0.5,
  roughness = 0.75,
  metalness = 0.15,
  emissive = 0x000000,
  emissiveIntensity = 0.0,
  side = THREE.FrontSide,
} = {}) {
  if (detailMap) {
    detailMap.magFilter = THREE.NearestFilter;
    detailMap.minFilter = THREE.NearestFilter;
    detailMap.generateMipmaps = false;
    detailMap.wrapS = THREE.RepeatWrapping;
    detailMap.wrapT = THREE.RepeatWrapping;
    detailMap.colorSpace = THREE.SRGBColorSpace;
    detailMap.needsUpdate = true;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    map: detailMap || null,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    side,
  });

  const hasMap = Boolean(detailMap);
  mat.customProgramCacheKey = () =>
    `studioVarPix_${hasMap ? 1 : 0}_${Math.round(pixelDensity)}_${Math.round(textureOpacity * 100)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPixelDensity = { value: pixelDensity };
    shader.uniforms.uTextureOpacity = { value: textureOpacity };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uPixelDensity;
         uniform float uTextureOpacity;

         float studioBayer4x4(vec2 p) {
           int x = int(mod(floor(p.x), 4.0));
           int y = int(mod(floor(p.y), 4.0));
           int idx = y * 4 + x;
           if (idx == 0) return 0.0 / 16.0;
           if (idx == 1) return 8.0 / 16.0;
           if (idx == 2) return 2.0 / 16.0;
           if (idx == 3) return 10.0 / 16.0;
           if (idx == 4) return 12.0 / 16.0;
           if (idx == 5) return 4.0 / 16.0;
           if (idx == 6) return 14.0 / 16.0;
           if (idx == 7) return 6.0 / 16.0;
           if (idx == 8) return 3.0 / 16.0;
           if (idx == 9) return 11.0 / 16.0;
           if (idx == 10) return 1.0 / 16.0;
           if (idx == 11) return 9.0 / 16.0;
           if (idx == 12) return 15.0 / 16.0;
           if (idx == 13) return 7.0 / 16.0;
           if (idx == 14) return 13.0 / 16.0;
           return 5.0 / 16.0;
         }`,
      )
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
           vec2 qUv = floor(vMapUv * uPixelDensity) / uPixelDensity;
           vec4 texel = texture2D(map, qUv);
           diffuseColor.rgb = mix(diffuseColor.rgb, texel.rgb, clamp(uTextureOpacity, 0.0, 1.0) * texel.a);
         #endif`,
      )
      .replace(
        "#include <dithering_fragment>",
        `float dither = (studioBayer4x4(gl_FragCoord.xy * 0.5) - 0.5) * 0.032;
         gl_FragColor.rgb = floor(max(gl_FragColor.rgb + dither, vec3(0.0)) * 32.0) / 32.0;`,
      );
  };

  return mat;
}

/**
 * Volumetric FBM Fire & Billowing Black Smoke Shader.
 * Replaces flat sphere blasts and rising orange squares permanently.
 */
export function createVolumetricPlumeMaterial({ isFire = false, pixelDensity = 96.0, intensity = 1.0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uIsFire: { value: isFire ? 1.0 : 0.0 },
      uPixelDensity: { value: pixelDensity },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIsFire;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying float vDisp;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float vnoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        float speed = mix(0.9, 2.6, uIsFire);
        float n1 = vnoise(p * 0.52 - vec3(uTime * 0.35, uTime * speed, uTime * 0.25));
        float n2 = vnoise(p * 1.15 + vec3(uTime * 0.2, -uTime * speed * 1.35, 0.0)) * 0.55;
        float n3 = vnoise(p * 2.40 - vec3(0.0, uTime * speed * 1.9, uTime * 0.3)) * 0.25;
        vDisp = n1 + n2 + n3;
        float amp = mix(2.2, 1.55, uIsFire);
        p += normal * (vDisp - 0.8) * amp;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uIsFire;
      uniform float uPixelDensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying float vDisp;

      void main() {
        vec2 qUv = floor(vUv * uPixelDensity) / uPixelDensity;
        float core = smoothstep(0.32, 1.48, vDisp);
        float rim = 1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)));

        // Realistic dense soot smoke vs incandescent jet-fuel fire
        vec3 sootDeep = vec3(0.04, 0.04, 0.05);
        vec3 sootMid  = vec3(0.18, 0.17, 0.19);
        vec3 sootLit  = vec3(0.36, 0.33, 0.30);

        vec3 fireEdge = vec3(0.16, 0.03, 0.01);
        vec3 fireMid  = vec3(0.95, 0.30, 0.03);
        vec3 fireCore = vec3(1.0, 0.90, 0.52);

        float sunLit = max(dot(normalize(vNormal), normalize(vec3(0.6, 0.8, 0.45))), 0.0);
        vec3 smokeCol = mix(sootDeep, sootMid, core * 0.85 + rim * 0.25);
        smokeCol = mix(smokeCol, sootLit, sunLit * 0.42);

        vec3 fireCol = mix(fireEdge, mix(fireMid, fireCore, smoothstep(0.55, 0.94, core)), core);

        vec3 col = mix(smokeCol, fireCol, uIsFire);
        float alpha = smoothstep(0.18, 0.62, core) * uIntensity * (1.0 - qUv.y * 0.24);
        if (alpha < 0.05) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
  });
}
