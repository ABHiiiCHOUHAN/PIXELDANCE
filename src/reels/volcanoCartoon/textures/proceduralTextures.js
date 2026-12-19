import * as THREE from 'three';
import { createSeededRandom } from '../animation/motionMath.js';

export function createPainterlyRoughnessMap(seed = 42, minVal = 115, maxVal = 185) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const mid = Math.floor((minVal + maxVal) * 0.5);
  ctx.fillStyle = `rgb(${mid},${mid},${mid})`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 6 + rand() * 26;
    const v = Math.floor(minVal + rand() * (maxVal - minVal));
    ctx.fillStyle = `rgba(${v},${v},${v},0.14)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createClayStrataTexture(seed = 101) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const bands = ['#5c4c47', '#735b52', '#4c3e3b', '#87685a', '#534541'];
  const bandH = 512 / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = bands[i % bands.length];
    ctx.fillRect(0, i * bandH, 512, bandH + 2);
    // Soft wavy clay seam
    ctx.strokeStyle = 'rgba(28, 22, 26, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const y = i * bandH + Math.sin(x * 0.03 + i) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Tactile clay speckles
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(252,245,235,0.08)' : 'rgba(20,18,36,0.12)';
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 512, 1.5 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPaintedIrisTexture(primaryHex = '#2e8b8c', innerHex = '#7ce0d6') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 240);
  grad.addColorStop(0.0, '#141224');
  grad.addColorStop(0.35, innerHex);
  grad.addColorStop(0.82, primaryHex);
  grad.addColorStop(1.0, '#182b3a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Radial iris fibers
  ctx.save();
  ctx.translate(256, 256);
  for (let i = 0; i < 96; i++) {
    ctx.rotate((Math.PI * 2) / 96);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(252,250,245,0.16)' : 'rgba(20,18,36,0.18)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(65, 0);
    ctx.lineTo(220, 0);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMeadowTexture(seed = 202) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4e7e49';
  ctx.fillRect(0, 0, 512, 512);

  // Soft mossy patches & warm sunlit soil variation
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 10 + rand() * 38;
    const palette = ['#5c9252', '#426d3d', '#6ca15b', '#768d4a', '#5a6e43'];
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.45 ? '#7fb863' : '#2f522d';
    ctx.fillRect(x, y, 2, 5 + rand() * 6);
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createVolcanoRockTexture(seed = 303) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a4e4c';
  ctx.fillRect(0, 0, 512, 512);

  // Rugged basalt ridge streaks flowing downslope
  for (let i = 0; i < 140; i++) {
    const x = rand() * 512;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(135,112,102,0.28)' : 'rgba(28,22,28,0.34)';
    ctx.lineWidth = 4 + rand() * 14;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 40, 170, x + (rand() - 0.5) * 40, 340, x + (rand() - 0.5) * 24, 512);
    ctx.stroke();
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,198,176,0.09)' : 'rgba(18,16,26,0.16)';
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 512, 1 + rand() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
