import * as THREE from 'three';
import { createSeededRandom } from '../animation/motionMath.js';

export function createSoftBrushRoughnessMap(seed = 57, minV = 120, maxV = 195) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const mid = Math.floor((minV + maxV) * 0.5);
  ctx.fillStyle = `rgb(${mid},${mid},${mid})`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const v = Math.floor(minV + rand() * (maxV - minV));
    ctx.fillStyle = `rgba(${v},${v},${v},0.15)`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 6 + rand() * 20, 3 + rand() * 10, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createDogIrisTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 48, 256, 256, 240);
  grad.addColorStop(0.0, '#141016');
  grad.addColorStop(0.32, '#8f5524');
  grad.addColorStop(0.78, '#4e2912');
  grad.addColorStop(1.0, '#1e100a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(256, 256);
  for (let i = 0; i < 96; i++) {
    ctx.rotate((Math.PI * 2) / 96);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,215,155,0.16)' : 'rgba(20,10,8,0.22)';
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

// 1. Quilted Diamond-Stitched Cabin Padding with Brass Grommets
export function createCapsulePanelTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = createSeededRandom(5711);

  ctx.fillStyle = '#c8beab';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle fabric grain
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65,56,48,0.06)' : 'rgba(255,248,232,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 3, 2);
  }

  // Diamond quilted seams
  ctx.strokeStyle = 'rgba(72, 60, 48, 0.34)';
  ctx.lineWidth = 3;
  const step = 64;
  for (let i = -512; i <= 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 512);
    ctx.lineTo(i + 512, 0);
    ctx.stroke();
  }

  // Brass grommets at diamond intersections
  for (let x = 32; x < 512; x += step) {
    for (let y = 32; y < 512; y += step) {
      ctx.fillStyle = '#8b7450';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbb07c';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 2. Hammer-Tone Grey-Blue Soviet Enamel Metal
export function createHammertoneTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = createSeededRandom(19572);

  ctx.fillStyle = '#5c696d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const shade = Math.floor((rand() - 0.5) * 34);
    ctx.fillStyle = `rgba(${94 + shade}, ${106 + shade}, ${110 + shade}, 0.28)`;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 512, 3 + rand() * 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Panel rivets & faint edge wear
  ctx.strokeStyle = 'rgba(30,36,40,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 496);
  for (let p = 28; p < 500; p += 56) {
    [20, 492].forEach((edge) => {
      ctx.fillStyle = '#8b999d';
      ctx.beginPath();
      ctx.arc(p, edge, 4, 0, Math.PI * 2);
      ctx.arc(edge, p, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 3. R-7 Rocket Olive-Drab Aluminum Hull with White LOX Frost Bands
export function createRocketHullTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = createSeededRandom(871);

  ctx.fillStyle = '#6d7569';
  ctx.fillRect(0, 0, 512, 512);

  // Vertical riveted aluminum seams
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(34,38,32,0.45)';
    ctx.fillRect(x, 0, 2, 512);
    ctx.fillStyle = 'rgba(180,190,175,0.28)';
    for (let y = 12; y < 512; y += 20) {
      ctx.fillRect(x + 5, y, 2, 2);
      ctx.fillRect(x - 6, y, 2, 2);
    }
  }

  // Horizontal rings
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(28,32,26,0.5)';
    ctx.fillRect(0, y, 512, 4);
  }

  // Patchy white LOX frost band across middle tanks
  const frostGrad = ctx.createLinearGradient(0, 140, 0, 390);
  frostGrad.addColorStop(0.0, 'rgba(232,240,248,0.0)');
  frostGrad.addColorStop(0.3, 'rgba(232,240,248,0.72)');
  frostGrad.addColorStop(0.7, 'rgba(232,240,248,0.68)');
  frostGrad.addColorStop(1.0, 'rgba(232,240,248,0.0)');
  ctx.fillStyle = frostGrad;
  ctx.fillRect(0, 140, 512, 250);

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(242,248,255,${rand() * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, 160 + rand() * 210, 8 + rand() * 26, 4 + rand() * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 4. Wet Moscow Granite Cobblestones + Packed Snow
export function createCobblestoneSnowTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = createSeededRandom(19573);

  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 32) {
    const off = (y / 32) % 2 === 0 ? 0 : 24;
    for (let x = -24; x < 512; x += 48) {
      const shade = Math.floor((rand() - 0.5) * 28);
      ctx.fillStyle = `rgb(${56 + shade}, ${62 + shade}, ${74 + shade})`;
      ctx.fillRect(x + off + 2, y + 2, 44, 28);
    }
  }

  // Packed snow patches peeking over stones
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = `rgba(220,230,242,${0.2 + rand() * 0.48})`;
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 14 + rand() * 38, 10 + rand() * 26, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

// 5. Iconic Soviet CCCP + Sharp Hammer & Sickle Backdrop Texture
export function createSovietCCCPTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createRadialGradient(256, 210, 30, 256, 256, 360);
  grad.addColorStop(0.0, '#183c66');
  grad.addColorStop(1.0, '#071426');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Clean gold/silver frame lines
  ctx.strokeStyle = 'rgba(220, 235, 248, 0.22)';
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 22, 468, 468);

  // Crisp 5-pointed star above emblem
  ctx.save();
  ctx.translate(256, 86);
  ctx.strokeStyle = '#e6c56e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const a2 = a1 + Math.PI / 5;
    if (i === 0) ctx.moveTo(Math.cos(a1) * 26, Math.sin(a1) * 26);
    else ctx.lineTo(Math.cos(a1) * 26, Math.sin(a1) * 26);
    ctx.lineTo(Math.cos(a2) * 11, Math.sin(a2) * 11);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Sharp Hammer & Sickle
  ctx.save();
  ctx.translate(256, 200);
  ctx.fillStyle = '#e4eff9';
  ctx.strokeStyle = '#e4eff9';
  ctx.lineCap = 'butt';

  // Sickle crescent
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(4, -6, 62, Math.PI * 0.62, Math.PI * 1.92);
  ctx.stroke();

  // Sickle wooden handle
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-40, 44);
  ctx.lineTo(-68, 72);
  ctx.stroke();

  // Hammer handle
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(-36, -42);
  ctx.lineTo(54, 54);
  ctx.stroke();

  // Hammer head
  ctx.translate(-34, -40);
  ctx.rotate(-0.76);
  ctx.fillRect(-34, -14, 62, 26);
  ctx.restore();

  // Crisp USSR Cyrillic stencil lettering
  ctx.font = 'bold 88px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e4eff9';
  ctx.fillText('СССР', 256, 362);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 6. Crisp Soviet Red Flag Texture (5-point gold star + sharp hammer & sickle)
export function createSovietFlagTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a81919';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle woven fabric fold shading
  for (let x = 0; x < 512; x += 64) {
    const g = ctx.createLinearGradient(x, 0, x + 64, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.18)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 64, 320);
  }

  // Hollow gold 5-point star
  ctx.save();
  ctx.translate(88, 52);
  ctx.strokeStyle = '#f2c94c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const a2 = a1 + Math.PI / 5;
    if (i === 0) ctx.moveTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
    else ctx.lineTo(Math.cos(a1) * 18, Math.sin(a1) * 18);
    ctx.lineTo(Math.cos(a2) * 7.5, Math.sin(a2) * 7.5);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Sharp crossed gold hammer & sickle
  ctx.save();
  ctx.translate(88, 114);
  ctx.strokeStyle = '#f2c94c';
  ctx.fillStyle = '#f2c94c';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(2, -4, 30, Math.PI * 0.62, Math.PI * 1.9);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-18, -20);
  ctx.lineTo(26, 26);
  ctx.stroke();
  ctx.translate(-16, -18);
  ctx.rotate(-0.76);
  ctx.fillRect(-16, -7, 30, 13);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 7. Moscow Blue-and-White Enamel Street Sign (УЛИЦА)
export function createStreetSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b3e6e';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#eef2f6';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#f2f5f8';
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('УЛИЦА 1957', 128, 50);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 8. Retro Bakelite Telemetry Dial Face (ECG + Cyrillic Label)
export function createTelemetryDialTexture(label = 'ПУСК') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#151c19';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#4ad19e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 102, Math.PI * 0.75, Math.PI * 1.9);
  ctx.stroke();

  // Red warning zone
  ctx.strokeStyle = '#d14338';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 102, Math.PI * 1.9, Math.PI * 2.25);
  ctx.stroke();

  // ECG heartbeat pulse wave
  ctx.strokeStyle = '#6fe8b6';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(36, 134);
  ctx.lineTo(84, 134);
  ctx.lineTo(104, 84);
  ctx.lineTo(126, 168);
  ctx.lineTo(148, 114);
  ctx.lineTo(170, 134);
  ctx.lineTo(220, 134);
  ctx.stroke();

  // Cyrillic stencil label
  ctx.fillStyle = '#e5dcc5';
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStylizedEarthTexture(seed = 1957) {
  const rand = createSeededRandom(seed);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#d8eef7');
  grad.addColorStop(0.14, '#2466a8');
  grad.addColorStop(0.5, '#1d5696');
  grad.addColorStop(0.86, '#2466a8');
  grad.addColorStop(1.0, '#d8eef7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const landColors = ['#4d8c57', '#6da665', '#c9ae74'];
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = landColors[i % landColors.length];
    ctx.beginPath();
    ctx.ellipse(
      80 + rand() * 860,
      90 + rand() * 330,
      28 + rand() * 75,
      18 + rand() * 44,
      (rand() - 0.5) * 0.9,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(250, 248, 244, 0.34)';
    ctx.beginPath();
    ctx.ellipse(rand() * 1024, 60 + rand() * 390, 35 + rand() * 90, 8 + rand() * 18, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
