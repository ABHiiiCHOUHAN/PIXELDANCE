// ============================================================================
// LAIKA (1957) — Tender & Hopeful Orchestral WebAudio Score (F Major / D Minor)
// Synthesizes concert-hall reverb, warm strings, celesta/piano melody,
// rocket ignition rumble, subtle ECG heartbeat blip & orbital shimmer.
// ============================================================================
import { createSeededRandom } from './animation/motionMath.js';

let reverbNode = null;
let reverbCtx = null;

function ensureReverb(audioCtx, masterGain) {
  if (reverbNode && reverbCtx === audioCtx) return reverbNode;
  reverbCtx = audioCtx;
  const sr = audioCtx.sampleRate;
  const len = Math.floor(sr * 2.6);
  const impulse = audioCtx.createBuffer(2, len, sr);
  const rand = createSeededRandom(19571103);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      data[i] = (rand() * 2 - 1) * Math.pow(1 - i / len, 2.3);
    }
  }
  reverbNode = audioCtx.createConvolver();
  reverbNode.buffer = impulse;
  const g = audioCtx.createGain();
  g.gain.value = 0.52;
  reverbNode.connect(g);
  g.connect(masterGain);
  return reverbNode;
}

function playPad(audioCtx, masterGain, reverb, freqs, dur, vol = 0.062, cutoff = 1150, attack = 0.5) {
  const t0 = audioCtx.currentTime;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(cutoff * 0.65, t0);
  flt.frequency.linearRampToValueAtTime(cutoff, t0 + attack);
  flt.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.5), t0 + dur);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + attack);
  env.gain.setValueAtTime(vol * 0.85, t0 + Math.max(attack, dur * 0.6));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  flt.connect(env);
  env.connect(masterGain);
  env.connect(reverb);

  [-6, 0, 6].forEach((cents) => {
    freqs.forEach((freq) => {
      const osc = audioCtx.createOscillator();
      osc.type = cents === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(cents, t0);
      const vg = audioCtx.createGain();
      vg.gain.value = cents === 0 ? 0.5 : 0.2;
      osc.connect(vg);
      vg.connect(flt);
      osc.start(t0);
      osc.stop(t0 + dur + 0.08);
    });
  });
}

function playPiano(audioCtx, masterGain, reverb, freq, dur = 1.6, vol = 0.145, delay = 0) {
  const t0 = audioCtx.currentTime + delay;
  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(vol * 0.3, t0 + 0.3);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc1 = audioCtx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t0);
  const osc2 = audioCtx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, t0);
  const g2 = audioCtx.createGain();
  g2.gain.value = 0.24;

  osc1.connect(env);
  osc2.connect(g2);
  g2.connect(env);
  env.connect(masterGain);
  env.connect(reverb);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.08);
  osc2.stop(t0 + dur + 0.08);
}

function playRumble(audioCtx, masterGain, fStart = 72, fEnd = 34, dur = 1.2, vol = 0.2) {
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(fStart, t0);
  osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + 0.05);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env);
  env.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.06);
}

const N = {
  D3: 146.83, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63,
  D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25,
  D5: 587.33, E5: 659.25, F5: 698.46, A5: 880.0,
};

export function triggerLaikaScoreStep(stepIdx0, ctx) {
  const { audioCtx, masterGain, playNoise, STEP_SEC } = ctx || {};
  if (!audioCtx || !masterGain || audioCtx.state !== 'running') return;
  const reverb = ensureReverb(audioCtx, masterGain);
  const tSec = stepIdx0 * (STEP_SEC || 0.25);

  // 0.0 – 4.5s | SNOWY MOSCOW STREET (Tender, wintry music-box piano)
  if (tSec < 4.5) {
    const ls = stepIdx0;
    if (ls === 0 || ls === 8) {
      playPad(audioCtx, masterGain, reverb, ls === 0 ? [N.D3, N.A3, N.F4] : [N.Bb3, N.D4, N.F4], 2.4, 0.036, 860, 0.6);
    }
    const mel = [N.A4, N.F4, N.E4, N.D4, N.F4, N.G4, N.A4, N.C5];
    if (ls % 2 === 0) playPiano(audioCtx, masterGain, reverb, mel[(ls / 2) % mel.length], 1.7, 0.08);
    return;
  }

  // 4.5 – 10.5s | BAIKONUR R-7 LAUNCH (Rising rumble + heroic fifths)
  if (tSec < 10.5) {
    const ls = Math.floor((tSec - 4.5) / (STEP_SEC || 0.25));
    if (ls === 0 || ls === 10) {
      playPad(audioCtx, masterGain, reverb, ls === 0 ? [N.F3, N.C4, N.F4, N.A4] : [N.C4, N.G4, N.C5], 3.0, 0.055, 1380, 0.55);
    }
    if (ls >= 2 && ls % 3 === 0) {
      playRumble(audioCtx, masterGain, 76, 32, 0.85, 0.16);
      if (typeof playNoise === 'function') {
        playNoise({ dur: 0.42, vol: 0.09, filterType: 'lowpass', freq: 520, endFreq: 180, q: 0.8 });
      }
    }
    if (ls % 4 === 0) playPiano(audioCtx, masterGain, reverb, ls >= 12 ? N.C5 : N.F4, 1.5, 0.085);
    return;
  }

  // 10.5 – 18.5s | INSIDE SPUTNIK 2 (Weightless shimmer + ECG heartbeat ping)
  if (tSec < 18.5) {
    const ls = Math.floor((tSec - 10.5) / (STEP_SEC || 0.25));
    if (ls === 0 || ls === 16) {
      playPad(audioCtx, masterGain, reverb, ls === 0 ? [N.F3, N.A3, N.C4, N.E4] : [N.D3, N.F3, N.A3, N.C4], 4.2, 0.044, 920, 0.9);
    }
    if (ls % 4 === 0) {
      playPiano(audioCtx, masterGain, reverb, [N.C5, N.A4, N.F4, N.G4][(ls / 4) % 4], 2.1, 0.08);
      // Soft telemetry ECG blip
      playPiano(audioCtx, masterGain, reverb, N.A5, 0.35, 0.022, 0.12);
    }
    return;
  }

  // 18.5 – 23.5s | VAST SPACE VANISH (Floating cosmic pad + drifting starlight)
  if (tSec < 23.5) {
    const ls = Math.floor((tSec - 18.5) / (STEP_SEC || 0.25));
    if (ls === 0) {
      playPad(audioCtx, masterGain, reverb, [N.D3, N.A3, N.D4, N.F4], 5.0, 0.048, 980, 1.0);
      playPiano(audioCtx, masterGain, reverb, N.A5, 2.6, 0.065);
    }
    if (ls === 6) playPiano(audioCtx, masterGain, reverb, N.F5, 2.6, 0.06);
    if (ls === 12) playPiano(audioCtx, masterGain, reverb, N.E5, 2.8, 0.055);
    return;
  }

  // 23.5 – 30.0s | MOSCOW MEMORIAL (Warm tender resolution & lasting tribute)
  const ls = Math.floor((tSec - 23.5) / (STEP_SEC || 0.25));
  if (ls === 0) {
    playPad(audioCtx, masterGain, reverb, [N.F3, N.C4, N.F4, N.A4, N.C5], 6.4, 0.05, 1120, 1.1);
    playPiano(audioCtx, masterGain, reverb, N.C5, 2.8, 0.09);
  }
  if (ls === 6) playPiano(audioCtx, masterGain, reverb, N.A4, 2.6, 0.085);
  if (ls === 12) playPiano(audioCtx, masterGain, reverb, N.G4, 2.6, 0.08);
  if (ls === 18) playPiano(audioCtx, masterGain, reverb, N.F4, 3.5, 0.09);
}
