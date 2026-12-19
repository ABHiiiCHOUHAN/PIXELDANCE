export function createSeededRandom(seed = 1337) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(x) {
  return Math.max(0, Math.min(1, x));
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutBack(x) {
  const t = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Analytical damped harmonic oscillator (0 -> 1 with natural overshoot & settle)
 */
export function springStep(t, triggerTime, stiffness = 180, damping = 14) {
  const dt = t - triggerTime;
  if (dt <= 0) return 0;
  const omega = Math.sqrt(stiffness);
  const zeta = damping / (2 * omega);
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * dt) * (Math.cos(wd * dt) + ((zeta * omega) / wd) * Math.sin(wd * dt));
  }
  return 1 - Math.exp(-omega * dt) * (1 + omega * dt);
}

/**
 * Volume-preserving squash & stretch
 */
export function applySquashStretch(object3D, sy, baseScale = 1) {
  const safeSy = Math.max(0.45, Math.min(1.85, sy));
  const sxz = 1 / Math.sqrt(safeSy);
  object3D.scale.set(sxz * baseScale, safeSy * baseScale, sxz * baseScale);
}

/**
 * Natural blink envelope (returns 0 = open, 1 = closed)
 */
export function getBlinkAmount(t, period = 3.4, offset = 0.7) {
  const local = (t + offset) % period;
  if (local < 0.06) return local / 0.06; // 2-3 frames close
  if (local < 0.09) return 1.0;          // 1 frame hold
  if (local < 0.18) return 1.0 - (local - 0.09) / 0.09; // 3-4 frames open
  return 0.0;
}
