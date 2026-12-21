#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const isGlobal = process.argv.includes('--global');
const baseDir = isGlobal
  ? path.join(os.homedir(), '.gemini', 'config', 'skills')
  : path.join(process.cwd(), '.agents', 'skills');

// ---------------------------------------------------------------------------
// 1. Definitions for all 12 camera moves from the video
// ---------------------------------------------------------------------------
const CAMERA_MOVES = [
  {
    slug: 'vertical-arc',
    tag: '/VerticalArc',
    fnName: 'verticalArc',
    title: 'Vertical Arc',
    description:
      'Arcs the camera vertically from an overhead bird’s-eye view down to eye level in Three.js or WebGL.',
    params: '{ radius = 8, startPhi = 0.18, endPhi = Math.PI / 2.1, fov = 45 }',
    mathNote: 'Interpolates spherical polar angle phi from zenith down to horizon.',
  },
  {
    slug: '180-arc',
    tag: '/180Arc',
    fnName: 'arc180',
    title: '180-Degree Arc',
    description:
      'Orbits the camera horizontally 180 degrees around the subject in Three.js or WebGL.',
    params: '{ radius = 6, height = 1.8, startAngle = 0, fov = 45 }',
    mathNote: 'Sweeps azimuth angle theta from startAngle to startAngle + Math.PI.',
  },
  {
    slug: 'fpv',
    tag: '/FPV',
    fnName: 'fpv',
    title: 'FPV Drone Fly-Through',
    description:
      'Fast diving first-person drone camera with wide FOV and dynamic Z-axis roll banking in Three.js or WebGL.',
    params: '{ startDist = 18, endDist = 3.5, startHeight = 9, endHeight = 1.6, bank = 0.28, fov = 75 }',
    mathNote: 'Curved dive path with sinusoidal roll banking and wide 75deg FOV.',
  },
  {
    slug: 'pov',
    tag: '/POV',
    fnName: 'pov',
    title: 'Point of View (POV)',
    description:
      'Eye-level first-person walking camera with subtle head-bob moving forward through a Three.js or WebGL scene.',
    params: '{ startZ = 10, endZ = 2, eyeHeight = 1.65, bobAmp = 0.07, steps = 6, fov = 60 }',
    mathNote: 'Translates forward along -Z with sinusoidal Y head-bob.',
  },
  {
    slug: 'backward-tracking',
    tag: '/BackwardTracking',
    fnName: 'backwardTracking',
    title: 'Backward Tracking',
    description:
      'Pulls the camera steadily backward in front of a forward-moving subject in Three.js or WebGL.',
    params: '{ startZ = 3, endZ = 12, height = 1.7, fov = 45 }',
    mathNote: 'Smooth dolly-out along +Z keeping target framed at eye level.',
  },
  {
    slug: 'pendulum-swing',
    tag: '/PendulumSwing',
    fnName: 'pendulumSwing',
    title: 'Pendulum Swing',
    description:
      'Swings the camera smoothly side-to-side along a curved pendulum arc for parallax in Three.js or WebGL.',
    params: '{ radius = 7, height = 2.0, maxAngle = 0.75, dip = 0.6, fov = 45 }',
    mathNote: 'Sinusoidal horizontal arc with subtle vertical dip at center.',
  },
  {
    slug: 'crane-down',
    tag: '/CraneDown',
    fnName: 'craneDown',
    title: 'Crane Down',
    description:
      'Smooth vertical crane descent from a high overview down to eye level in Three.js or WebGL.',
    params: '{ distance = 8, startHeight = 10, endHeight = 1.7, fov = 45 }',
    mathNote: 'Eased Y-axis descent while pitching to track target.',
  },
  {
    slug: '360-arc',
    tag: '/360Arc',
    fnName: 'arc360',
    title: '360-Degree Orbit',
    description:
      'Full 360-degree continuous horizontal orbit around the subject in Three.js or WebGL.',
    params: '{ radius = 6.5, height = 1.8, startAngle = 0, fov = 45 }',
    mathNote: 'Sweeps azimuth angle theta across a full 2 * Math.PI revolution.',
  },
  {
    slug: 'selfie',
    tag: '/Selfie',
    fnName: 'selfie',
    title: 'Selfie Camera',
    description:
      'Arm’s-length wide-angle front-facing shot locked onto the character’s face with subtle handheld sway in Three.js or WebGL.',
    params: '{ radius = 1.35, faceHeight = 1.65, sway = 0.08, fov = 68 }',
    mathNote: 'Close front offset with wide FOV and gentle dual-axis handheld motion.',
  },
  {
    slug: 'close-up',
    tag: '/Close-up',
    fnName: 'closeUp',
    title: 'Close-Up',
    description:
      'Tight telephoto framing on the character’s face and shoulders with a subtle push-in in Three.js or WebGL.',
    params: '{ startDist = 2.6, endDist = 2.1, faceHeight = 1.68, fov = 32 }',
    mathNote: 'Narrow 32deg telephoto FOV with slight forward drift.',
  },
  {
    slug: 'side-tracking',
    tag: '/SideTracking',
    fnName: 'sideTracking',
    title: 'Side Tracking',
    description:
      'Lateral trucking shot moving parallel to the subject across the frame in Three.js or WebGL.',
    params: '{ span = 12, distance = 6, height = 1.7, fov = 45 }',
    mathNote: 'Linear X-axis translation from -span/2 to +span/2 at fixed Z distance.',
  },
  {
    slug: 'drone',
    tag: '/Drone',
    fnName: 'drone',
    title: 'Drone Aerial Pullback',
    description:
      'High-altitude ascending pullback revealing the full environment in Three.js or WebGL.',
    params: '{ startDist = 8, endDist = 32, startHeight = 4, endHeight = 20, fov = 55 }',
    mathNote: 'Simultaneous +Y climb and +Z pullback for an establishing shot.',
  },
];

// ---------------------------------------------------------------------------
// 2. Shared Parametric Camera Math (used by both Three.js and WebGL rigs)
// ---------------------------------------------------------------------------
const CORE_MATH_JS = `// Core parametric camera trajectory library (Y-up, right-handed)
// t is normalized timeline progress in [0, 1].

export const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const lerp = (a, b, t) => a + (b - a) * t;

export const CAMERA_MOVES = {
  verticalArc(t, target = [0, 1.5, 0], opts = {}) {
    const { radius = 8, startPhi = 0.18, endPhi = Math.PI / 2.1, fov = 45 } = opts;
    const e = easeInOutCubic(t);
    const phi = lerp(startPhi, endPhi, e);
    return {
      position: [
        target[0],
        target[1] + radius * Math.cos(phi),
        target[2] + radius * Math.sin(phi),
      ],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  arc180(t, target = [0, 1.5, 0], opts = {}) {
    const { radius = 6, height = 1.8, startAngle = 0, fov = 45 } = opts;
    const theta = startAngle + Math.PI * easeInOutCubic(t);
    return {
      position: [
        target[0] + Math.sin(theta) * radius,
        height,
        target[2] + Math.cos(theta) * radius,
      ],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  fpv(t, target = [0, 1.5, 0], opts = {}) {
    const {
      startDist = 18,
      endDist = 3.5,
      startHeight = 9,
      endHeight = 1.6,
      bank = 0.28,
      fov = 75,
    } = opts;
    const e = easeInOutCubic(t);
    const swayX = Math.sin(t * Math.PI * 2) * (1 - e) * 3.5;
    return {
      position: [
        target[0] + swayX,
        lerp(startHeight, endHeight, e),
        target[2] + lerp(startDist, endDist, e),
      ],
      lookAt: target,
      fov,
      roll: Math.sin(t * Math.PI * 2) * bank * (1 - t * 0.4),
    };
  },

  pov(t, target = [0, 1.65, -10], opts = {}) {
    const { startZ = 10, endZ = 2, eyeHeight = 1.65, bobAmp = 0.07, steps = 6, fov = 60 } = opts;
    const z = lerp(startZ, endZ, t);
    const bobY = Math.abs(Math.sin(t * Math.PI * steps)) * bobAmp;
    const swayX = Math.cos(t * Math.PI * (steps / 2)) * (bobAmp * 0.6);
    return {
      position: [swayX, eyeHeight + bobY, z],
      lookAt: [target[0], eyeHeight, target[2]],
      fov,
      roll: 0,
    };
  },

  backwardTracking(t, target = [0, 1.5, 0], opts = {}) {
    const { startZ = 3, endZ = 12, height = 1.7, fov = 45 } = opts;
    return {
      position: [target[0], height, target[2] + lerp(startZ, endZ, t)],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  pendulumSwing(t, target = [0, 1.5, 0], opts = {}) {
    const { radius = 7, height = 2.0, maxAngle = 0.75, dip = 0.6, fov = 45 } = opts;
    const angle = Math.sin(t * Math.PI * 2) * maxAngle;
    const yDip = (1 - Math.cos(angle)) * dip;
    return {
      position: [
        target[0] + Math.sin(angle) * radius,
        height + yDip,
        target[2] + Math.cos(angle) * radius,
      ],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  craneDown(t, target = [0, 1.5, 0], opts = {}) {
    const { distance = 8, startHeight = 10, endHeight = 1.7, fov = 45 } = opts;
    const e = easeInOutCubic(t);
    return {
      position: [target[0], lerp(startHeight, endHeight, e), target[2] + distance],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  arc360(t, target = [0, 1.5, 0], opts = {}) {
    const { radius = 6.5, height = 1.8, startAngle = 0, fov = 45 } = opts;
    const theta = startAngle + Math.PI * 2 * t;
    return {
      position: [
        target[0] + Math.sin(theta) * radius,
        height,
        target[2] + Math.cos(theta) * radius,
      ],
      lookAt: target,
      fov,
      roll: 0,
    };
  },

  selfie(t, target = [0, 1.65, 0], opts = {}) {
    const { radius = 1.35, faceHeight = 1.65, sway = 0.08, fov = 68 } = opts;
    const angle = Math.sin(t * Math.PI * 2) * 0.35;
    return {
      position: [
        target[0] + Math.sin(angle) * radius,
        faceHeight + Math.sin(t * Math.PI * 4) * sway,
        target[2] + Math.cos(angle) * radius,
      ],
      lookAt: [target[0], faceHeight, target[2]],
      fov,
      roll: Math.sin(t * Math.PI * 2) * 0.04,
    };
  },

  closeUp(t, target = [0, 1.68, 0], opts = {}) {
    const { startDist = 2.6, endDist = 2.1, faceHeight = 1.68, fov = 32 } = opts;
    const e = easeInOutCubic(t);
    return {
      position: [target[0], faceHeight, target[2] + lerp(startDist, endDist, e)],
      lookAt: [target[0], faceHeight, target[2]],
      fov,
      roll: 0,
    };
  },

  sideTracking(t, target = [0, 1.5, 0], opts = {}) {
    const { span = 12, distance = 6, height = 1.7, fov = 45 } = opts;
    const x = lerp(-span / 2, span / 2, t);
    return {
      position: [target[0] + x, height, target[2] + distance],
      lookAt: [target[0] + x, target[1], target[2]],
      fov,
      roll: 0,
    };
  },

  drone(t, target = [0, 1.5, 0], opts = {}) {
    const { startDist = 8, endDist = 32, startHeight = 4, endHeight = 20, fov = 55 } = opts;
    const e = easeInOutCubic(t);
    return {
      position: [target[0], lerp(startHeight, endHeight, e), target[2] + lerp(startDist, endDist, e)],
      lookAt: target,
      fov,
      roll: 0,
    };
  },
};
`;

// ---------------------------------------------------------------------------
// 3. Three.js Adapter Rig
// ---------------------------------------------------------------------------
const THREEJS_RIG_JS = `import { CAMERA_MOVES } from './camera-math.js';

/**
 * Applies any of the 12 cinematic camera moves to a THREE.PerspectiveCamera.
 * @param {THREE.PerspectiveCamera} camera
 * @param {keyof typeof CAMERA_MOVES} moveName
 * @param {number} t - Normalized progress [0, 1]
 * @param {[number, number, number]} target - [x, y, z] focus point
 * @param {object} opts - Optional move overrides
 */
export function applyThreeCameraMove(camera, moveName, t, target = [0, 1.5, 0], opts = {}) {
  const fn = CAMERA_MOVES[moveName];
  if (!fn) throw new Error(\`Unknown camera move: \${moveName}\`);

  const state = fn(Math.min(1, Math.max(0, t)), target, opts);
  camera.position.set(...state.position);
  camera.lookAt(...state.lookAt);

  if (state.roll) {
    camera.rotateZ(state.roll);
  }
  if (camera.fov !== state.fov) {
    camera.fov = state.fov;
    camera.updateProjectionMatrix();
  }
  return state;
}
`;

// ---------------------------------------------------------------------------
// 4. Raw WebGL Adapter Rig (Zero Dependencies — Pure Float32Array mat4)
// ---------------------------------------------------------------------------
const WEBGL_RIG_JS = `import { CAMERA_MOVES } from './camera-math.js';

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function mat4Perspective(fovDeg, aspect, near = 0.1, far = 200) {
  const f = 1.0 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

export function mat4LookAt(eye, center, roll = 0) {
  const up = [Math.sin(roll), Math.cos(roll), 0];
  const z = normalize([eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]]);
  const x = normalize(cross(up, z));
  const y = cross(z, x);

  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]);
}

/**
 * Computes WebGL viewMatrix & projectionMatrix (Float32Array[16]) for any move.
 */
export function getWebGLCameraMatrices(moveName, t, aspect, target = [0, 1.5, 0], opts = {}) {
  const fn = CAMERA_MOVES[moveName];
  if (!fn) throw new Error(\`Unknown camera move: \${moveName}\`);

  const state = fn(Math.min(1, Math.max(0, t)), target, opts);
  return {
    viewMatrix: mat4LookAt(state.position, state.lookAt, state.roll),
    projectionMatrix: mat4Perspective(state.fov, aspect, opts.near ?? 0.1, opts.far ?? 200),
    state,
  };
}
`;

// ---------------------------------------------------------------------------
// 5. Skill File Writers
// ---------------------------------------------------------------------------
function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content.trimStart(), 'utf8');
}

// Install the 2 umbrella skills (Three.js + WebGL) with executable scripts
const threeDir = path.join(baseDir, 'threejs-camera-director');
writeFile(path.join(threeDir, 'scripts', 'camera-math.js'), CORE_MATH_JS);
writeFile(path.join(threeDir, 'scripts', 'threejs-camera-rig.js'), THREEJS_RIG_JS);
writeFile(
  path.join(threeDir, 'SKILL.md'),
  `---
name: threejs-camera-director
description: Sets up and animates 12 cinematic video camera moves (VerticalArc, 180Arc, FPV, POV, BackwardTracking, PendulumSwing, CraneDown, 360Arc, Selfie, Close-up, SideTracking, Drone) in Three.js scenes.
---

# Three.js Camera Director

Use this skill whenever the user asks to add cinematic camera movements, video shot sequencing, or camera rigs in Three.js.

## Available Moves
\`verticalArc\`, \`arc180\`, \`fpv\`, \`pov\`, \`backwardTracking\`, \`pendulumSwing\`, \`craneDown\`, \`arc360\`, \`selfie\`, \`closeUp\`, \`sideTracking\`, \`drone\`.

## Implementation Protocol
1. Copy \`scripts/camera-math.js\` and \`scripts/threejs-camera-rig.js\` into the user's project (e.g., \`src/camera/\`).
2. Import \`applyThreeCameraMove\` inside the \`requestAnimationFrame\` loop or video frame-capture loop.
3. Pass normalized progress \`t\` (\`0\` to \`1\`), the target \`[x, y, z]\`, and any requested overrides.
4. For multi-shot videos, map elapsed time across an array of \`{ move, duration, target, opts }\` shots.
`
);

const webglDir = path.join(baseDir, 'webgl-camera-director');
writeFile(path.join(webglDir, 'scripts', 'camera-math.js'), CORE_MATH_JS);
writeFile(path.join(webglDir, 'scripts', 'webgl-camera-rig.js'), WEBGL_RIG_JS);
writeFile(
  path.join(webglDir, 'SKILL.md'),
  `---
name: webgl-camera-director
description: Sets up raw WebGL viewMatrix and projectionMatrix uniforms for 12 cinematic video camera moves (VerticalArc, 180Arc, FPV, POV, BackwardTracking, PendulumSwing, CraneDown, 360Arc, Selfie, Close-up, SideTracking, Drone) with zero dependencies.
---

# WebGL Camera Director

Use this skill whenever the user asks to animate a raw WebGL or WebGL2 camera without Three.js.

## Implementation Protocol
1. Copy \`scripts/camera-math.js\` and \`scripts/webgl-camera-rig.js\` into the user's project.
2. Call \`getWebGLCameraMatrices(moveName, t, gl.canvas.width / gl.canvas.height, target, opts)\` each frame.
3. Upload \`viewMatrix\` and \`projectionMatrix\` via \`gl.uniformMatrix4fv(loc, false, matrix)\`.
`
);

// Install each of the 12 camera angles as its own dedicated skill
for (const move of CAMERA_MOVES) {
  const skillDir = path.join(baseDir, move.slug);
  const skillMd = `---
name: ${move.slug}
description: ${move.description} Use when the user requests ${move.tag} or a ${move.title} shot for Three.js or WebGL video rendering.
---

# ${move.title} (${move.tag})

**Trajectory Logic:** ${move.mathNote}

## Three.js Usage
Use \`applyThreeCameraMove(camera, '${move.fnName}', t, target, ${move.params})\` from the \`threejs-camera-director/scripts/threejs-camera-rig.js\` module.

## WebGL Usage
Use \`getWebGLCameraMatrices('${move.fnName}', t, aspect, target, ${move.params})\` from the \`webgl-camera-director/scripts/webgl-camera-rig.js\` module and bind \`viewMatrix\` and \`projectionMatrix\` to your vertex shader uniforms.

## Constraints
- Always normalize \`t\` between \`0\` and \`1\` based on shot duration.
- Preserve existing scene lighting and subject transforms; only mutate camera pose and FOV.
`;
  writeFile(path.join(skillDir, 'SKILL.md'), skillMd);
}

console.log(`Installed 14 skills (12 camera moves + Three.js & WebGL directors) into:\n  ${baseDir}`);