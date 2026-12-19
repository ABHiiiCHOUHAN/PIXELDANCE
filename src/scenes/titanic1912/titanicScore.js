// ============================================================================
// RMS Titanic 1912 — Dramatic & Sad Orchestral WebAudio Score (D Minor)
// Synthesizes lush detuned string pads, expressive hall-reverb piano,
// deep cello bass, cinematic impact booms, icy wind & quiet sonar ping.
// ============================================================================
import { mulberry32 } from './motionMath.js';

let reverbNode = null;
let reverbCtx = null;

function ensureReverb(audioCtx, masterGain) {
  if (reverbNode && reverbCtx === audioCtx) return reverbNode;
  reverbCtx = audioCtx;
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * 2.8);
  const impulse = audioCtx.createBuffer(2, length, sampleRate);
  const rand = mulberry32(19120415);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const decay = Math.pow(1 - i / length, 2.35);
      data[i] = (rand() * 2 - 1) * decay;
    }
  }
  reverbNode = audioCtx.createConvolver();
  reverbNode.buffer = impulse;
  const reverbGain = audioCtx.createGain();
  reverbGain.gain.value = 0.42;
  reverbNode.connect(reverbGain);
  reverbGain.connect(masterGain);
  return reverbNode;
}

function playStringPad(audioCtx, masterGain, reverb, freqs, dur, vol = 0.045, cutoff = 1100, attack = 0.45) {
  const t0 = audioCtx.currentTime;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(cutoff * 0.65, t0);
  flt.frequency.linearRampToValueAtTime(cutoff, t0 + attack);
  flt.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.5), t0 + dur);
  flt.Q.value = 0.8;

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + attack);
  env.gain.setValueAtTime(vol * 0.88, t0 + Math.max(attack, dur * 0.62));
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  flt.connect(env);
  env.connect(masterGain);
  env.connect(reverb);

  // Subtle ensemble detuning per chord tone
  const detunes = [-7, 0, 7];
  freqs.forEach((freq) => {
    detunes.forEach((cents) => {
      const osc = audioCtx.createOscillator();
      osc.type = cents === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(cents, t0);
      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = cents === 0 ? 0.55 : 0.22;
      osc.connect(voiceGain);
      voiceGain.connect(flt);
      osc.start(t0);
      osc.stop(t0 + dur + 0.08);
    });
  });
}

function playPianoNote(audioCtx, masterGain, reverb, freq, dur = 1.6, vol = 0.11, delay = 0) {
  const t0 = audioCtx.currentTime + delay;
  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + 0.28);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(Math.min(3600, freq * 6.5), t0);
  flt.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.8), t0 + dur);

  const osc1 = audioCtx.createOscillator();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, t0);

  const osc2 = audioCtx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, t0);
  const g2 = audioCtx.createGain();
  g2.gain.value = 0.28;

  osc1.connect(flt);
  osc2.connect(g2);
  g2.connect(flt);
  flt.connect(env);
  env.connect(masterGain);
  env.connect(reverb);

  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + dur + 0.08);
  osc2.stop(t0 + dur + 0.08);
}

function playCelloNote(audioCtx, masterGain, reverb, freq, dur = 2.0, vol = 0.095) {
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, t0);

  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.setValueAtTime(360, t0);
  flt.frequency.linearRampToValueAtTime(520, t0 + 0.35);
  flt.frequency.exponentialRampToValueAtTime(180, t0 + dur);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + 0.22);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(flt);
  flt.connect(env);
  env.connect(masterGain);
  env.connect(reverb);
  osc.start(t0);
  osc.stop(t0 + dur + 0.08);
}

function playSubBoom(audioCtx, masterGain, freqStart = 88, freqEnd = 28, dur = 1.1, vol = 0.24) {
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, t0);
  osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  osc.connect(env);
  env.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.06);
}

// Note frequency helpers (D minor palette)
const N = {
  D2: 73.42, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81,
  D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63,
  D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25,
  D5: 587.33, E5: 659.25, F5: 698.46, A5: 880.0,
};

export function triggerTitanicScoreStep(stepIdx0, ctx) {
  const { audioCtx, masterGain, playNoise, STEP_SEC } = ctx || {};
  if (!audioCtx || !masterGain || audioCtx.state !== 'running') return;
  const reverb = ensureReverb(audioCtx, masterGain);
  const tSec = stepIdx0 * (STEP_SEC || 0.25);
  const beatInPhrase = stepIdx0 % 16; // 4-second phrase @ 120 BPM

  // 0.0 – 3.0s | GRAND SOLEMN BOW REVEAL ("TITANIC")
  if (tSec < 3.0) {
    if (stepIdx0 === 0) {
      playStringPad(audioCtx, masterGain, reverb, [N.D3, N.A3, N.D4, N.F4], 3.1, 0.06, 980, 0.85);
      playCelloNote(audioCtx, masterGain, reverb, N.D2, 3.0, 0.12);
      playPianoNote(audioCtx, masterGain, reverb, N.D4, 2.2, 0.11, 0.15);
    } else if (stepIdx0 === 4) {
      playPianoNote(audioCtx, masterGain, reverb, N.A4, 2.0, 0.1, 0);
    } else if (stepIdx0 === 8) {
      playPianoNote(audioCtx, masterGain, reverb, N.F4, 2.1, 0.1, 0);
      playPianoNote(audioCtx, masterGain, reverb, N.E4, 1.8, 0.08, 0.35);
    }
    return;
  }

  // 3.0 – 6.5s | BITTERSWEET FIRST-CLASS GALA WALTZ
  if (tSec < 6.5) {
    const localStep = Math.floor((tSec - 3.0) / (STEP_SEC || 0.25));
    const waltz = [N.F4, N.A4, N.D5, N.C5, N.Bb4, N.A4, N.G4, N.E4];
    if (localStep % 6 === 0) {
      const isSecond = localStep >= 6;
      playStringPad(
        audioCtx, masterGain, reverb,
        isSecond ? [N.Bb2, N.F3, N.Bb3, N.D4] : [N.D3, N.A3, N.D4, N.F4],
        1.8, 0.042, 1050, 0.35
      );
      playCelloNote(audioCtx, masterGain, reverb, isSecond ? N.Bb2 : N.D2, 1.6, 0.075);
    }
    if (localStep % 2 === 0) {
      const note = waltz[(localStep / 2) % waltz.length];
      playPianoNote(audioCtx, masterGain, reverb, note, 1.4, 0.095);
    }
    return;
  }

  // 6.5 – 9.5s | OMINOUS ARCTIC CRUISE (11:39 PM)
  if (tSec < 9.5) {
    const localStep = Math.floor((tSec - 6.5) / (STEP_SEC || 0.25));
    if (localStep === 0 || localStep === 6) {
      const chord = localStep === 0 ? [N.G3, N.Bb3, N.D4] : [N.A3, N.C4, N.E4];
      playStringPad(audioCtx, masterGain, reverb, chord, 2.0, 0.048, 860, 0.45);
      playCelloNote(audioCtx, masterGain, reverb, localStep === 0 ? N.G2 : N.A2, 1.8, 0.09);
    }
    if (localStep % 4 === 0) {
      playPianoNote(audioCtx, masterGain, reverb, localStep === 4 ? N.A4 : N.D4, 1.6, 0.085);
    }
    return;
  }

  // 9.5 – 12.5s | ICEBERG IMPACT (11:40 PM)
  if (tSec < 12.5) {
    const localStep = Math.floor((tSec - 9.5) / (STEP_SEC || 0.25));
    if (localStep === 0) {
      playSubBoom(audioCtx, masterGain, 95, 26, 1.35, 0.28);
      if (typeof playNoise === 'function') {
        playNoise({ dur: 0.45, vol: 0.16, filterType: 'bandpass', freq: 650, endFreq: 180, q: 1.2 });
      }
      playStringPad(audioCtx, masterGain, reverb, [N.D3, N.F3, N.Bb3, N.E4], 2.6, 0.068, 1280, 0.08);
    } else if (localStep % 4 === 0) {
      playSubBoom(audioCtx, masterGain, 68, 30, 0.65, 0.16);
      playPianoNote(audioCtx, masterGain, reverb, N.D4, 1.4, 0.09);
    }
    return;
  }

  // 12.5 – 16.0s | EVACUATION & DISTRESS FLARES (1:15 AM)
  if (tSec < 16.0) {
    const localStep = Math.floor((tSec - 12.5) / (STEP_SEC || 0.25));
    if (localStep === 0 || localStep === 8) {
      playStringPad(
        audioCtx, masterGain, reverb,
        localStep === 0 ? [N.Bb2, N.D3, N.F3, N.Bb3] : [N.G2, N.Bb2, N.D3, N.G3],
        2.4, 0.06, 1180, 0.35
      );
      playCelloNote(audioCtx, masterGain, reverb, localStep === 0 ? N.Bb2 : N.G2, 2.0, 0.11);
    }
    if (localStep === 2 && typeof playNoise === 'function') {
      playNoise({ dur: 0.4, vol: 0.065, filterType: 'highpass', freq: 1800, endFreq: 650, q: 1.0 });
    }
    const weeping = [N.F5, N.E5, N.D5, N.C5, N.Bb4, N.A4];
    if (localStep % 2 === 0) {
      playPianoNote(audioCtx, masterGain, reverb, weeping[(localStep / 2) % weeping.length], 1.5, 0.1);
    }
    if (localStep % 4 === 0) {
      playSubBoom(audioCtx, masterGain, 64, 34, 0.42, 0.14);
    }
    return;
  }

  // 16.0 – 19.5s | BREAKUP CRESCENDO (2:18 AM)
  if (tSec < 19.5) {
    const localStep = Math.floor((tSec - 16.0) / (STEP_SEC || 0.25));
    if (localStep === 0) {
      playStringPad(audioCtx, masterGain, reverb, [N.A2, N.E3, N.A3, N.C4, N.E4], 2.2, 0.072, 1550, 0.35);
      playCelloNote(audioCtx, masterGain, reverb, N.A2, 2.0, 0.13);
    }
    if (localStep === 7) {
      // Dramatic midship hull snap!
      playSubBoom(audioCtx, masterGain, 110, 22, 1.5, 0.3);
      if (typeof playNoise === 'function') {
        playNoise({ dur: 0.45, vol: 0.18, filterType: 'lowpass', freq: 1400, endFreq: 140, q: 0.9 });
      }
      playStringPad(audioCtx, masterGain, reverb, [N.D3, N.F3, N.A3, N.D4], 2.2, 0.058, 820, 0.15);
    }
    if (localStep < 7 && localStep % 2 === 0) {
      playPianoNote(audioCtx, masterGain, reverb, [N.E4, N.G4, N.Bb4, N.D5][localStep / 2], 1.1, 0.1);
    }
    return;
  }

  // 19.5 – 23.0s | FREEZING WATER ELEGY (28°F)
  if (tSec < 23.0) {
    const localStep = Math.floor((tSec - 19.5) / (STEP_SEC || 0.25));
    if (localStep === 0) {
      playStringPad(audioCtx, masterGain, reverb, [N.D3, N.A3, N.F4], 3.4, 0.044, 720, 0.7);
      playCelloNote(audioCtx, masterGain, reverb, N.D2, 3.2, 0.09);
    }
    if (localStep % 4 === 0 && typeof playNoise === 'function') {
      playNoise({ dur: 0.45, vol: 0.032, filterType: 'bandpass', freq: 1100, endFreq: 420, q: 2.2 });
    }
    // Fragile lonely high piano tears
    if (localStep === 2) playPianoNote(audioCtx, masterGain, reverb, N.A5, 2.4, 0.075);
    if (localStep === 6) playPianoNote(audioCtx, masterGain, reverb, N.F5, 2.4, 0.07);
    if (localStep === 10) playPianoNote(audioCtx, masterGain, reverb, N.E5, 2.5, 0.065);
    return;
  }

  // 23.0 – 26.5s | SINKING TO THE ABYSS (Artifacts Elegy)
  if (tSec < 26.5) {
    const localStep = Math.floor((tSec - 23.0) / (STEP_SEC || 0.25));
    const bassDesc = [N.D2, N.C3, N.Bb2, N.A2];
    if (localStep % 4 === 0) {
      const idx = Math.min(3, Math.floor(localStep / 4));
      playCelloNote(audioCtx, masterGain, reverb, bassDesc[idx], 2.2, 0.11);
      playStringPad(
        audioCtx, masterGain, reverb,
        [bassDesc[idx] * 2, N.F3, N.A3],
        2.2, 0.046, 620, 0.4
      );
      playPianoNote(audioCtx, masterGain, reverb, [N.D4, N.C4, N.Bb3, N.A3][idx], 2.1, 0.095);
    }
    return;
  }

  // 26.5 – 30.0s | 12,500 FT SEABED — FINAL FAREWELL & SONAR PING
  const localStep = Math.floor((tSec - 26.5) / (STEP_SEC || 0.25));
  if (localStep === 0) {
    playStringPad(audioCtx, masterGain, reverb, [N.D3, N.A3, N.D4], 3.5, 0.04, 560, 0.7);
    playCelloNote(audioCtx, masterGain, reverb, N.D2, 3.4, 0.085);
    playPianoNote(audioCtx, masterGain, reverb, N.F4, 2.8, 0.085);
  }
  if (localStep === 6) {
    playPianoNote(audioCtx, masterGain, reverb, N.D4, 2.9, 0.08);
    // Quiet eerie ROV sonar ping
    playPianoNote(audioCtx, masterGain, reverb, N.A5, 2.0, 0.032, 0.2);
  }
  if (beatInPhrase === 12) {
    playPianoNote(audioCtx, masterGain, reverb, N.D3, 2.6, 0.06);
  }
}
