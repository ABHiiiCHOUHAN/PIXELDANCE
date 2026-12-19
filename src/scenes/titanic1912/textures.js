import * as THREE from 'three';
import { mulberry32 } from './motionMath.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createHullTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(19121);

  ctx.fillStyle = '#151923';
  ctx.fillRect(0, 0, c.width, c.height);

  // Horizontal steel plating seams
  for (let y = 0; y < c.height; y += 32) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, y, c.width, 2);
    ctx.fillStyle = 'rgba(130,155,195,0.08)';
    ctx.fillRect(0, y + 2, c.width, 2);

    // Vertical seams + rivets
    const offset = (y / 32) % 2 === 0 ? 0 : 48;
    for (let x = offset; x < c.width; x += 96) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, y, 2, 32);
      ctx.fillStyle = 'rgba(160,180,210,0.14)';
      for (let ry = y + 6; ry < y + 30; ry += 8) {
        ctx.fillRect(x + 5, ry, 2, 2);
        ctx.fillRect(x - 6, ry, 2, 2);
      }
    }
  }

  // Subtle weathered surface grain
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = `rgba(${180 + Math.floor(rand() * 40)}, ${195 + Math.floor(rand() * 40)}, 220, ${rand() * 0.045})`;
    ctx.fillRect(rand() * c.width, rand() * c.height, 2 + rand() * 4, 2 + rand() * 14);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodDeckTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rand = mulberry32(19122);

  ctx.fillStyle = '#996a41';
  ctx.fillRect(0, 0, c.width, c.height);

  for (let y = 0; y < c.height; y += 16) {
    const shade = Math.floor((rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${152 + shade}, ${106 + Math.floor(shade * 0.7)}, ${65 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, y, c.width, 15);
    ctx.fillStyle = 'rgba(42,24,12,0.55)';
    ctx.fillRect(0, y + 15, c.width, 1);
    for (let x = Math.floor(rand() * 40); x < c.width; x += 64 + Math.floor(rand() * 28)) {
      ctx.fillStyle = 'rgba(42,24,12,0.3)';
      ctx.fillRect(x, y, 2, 15);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTitanicNameTexture(rusted = false) {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  const rand = mulberry32(19123);

  ctx.clearRect(0, 0, c.width, c.height);

  if (!rusted) {
    ctx.fillStyle = 'rgba(20, 24, 34, 0.86)';
    ctx.fillRect(0, 0, c.width, c.height);
    // Thin gold pin-border
    ctx.strokeStyle = '#e7b95b';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

    ctx.font = 'bold 76px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255, 210, 100, 0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffe08a';
    ctx.fillText('T I T A N I C', c.width / 2, c.height / 2 + 4);
  } else {
    ctx.fillStyle = 'rgba(66, 40, 26, 0.92)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.font = 'bold 76px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(186, 150, 88, 0.72)';
    ctx.fillText('T I T A N I C', c.width / 2, c.height / 2 + 4);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(92, 48, 24, ${0.25 + rand() * 0.45})`;
      ctx.fillRect(rand() * c.width, rand() * c.height, 4 + rand() * 14, 10 + rand() * 44);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRustTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(19124);

  ctx.fillStyle = '#4e2f1e';
  ctx.fillRect(0, 0, c.width, c.height);

  for (let i = 0; i < 1400; i++) {
    const r = 70 + Math.floor(rand() * 88);
    const g = 34 + Math.floor(rand() * 42);
    const b = 18 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${r},${g},${b},${0.16 + rand() * 0.25})`;
    ctx.fillRect(rand() * c.width, rand() * c.height, 4 + rand() * 22, 8 + rand() * 58);
  }

  // Pale silt & rusticle streaks
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(145, 118, 92, ${0.08 + rand() * 0.14})`;
    ctx.fillRect(rand() * c.width, rand() * c.height, 2 + rand() * 5, 22 + rand() * 90);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIceTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  const rand = mulberry32(19125);

  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, '#eef9ff');
  grad.addColorStop(0.55, '#b8e6fa');
  grad.addColorStop(1, '#5bb8e0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Crystalline fracture lines & frost facets
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(20,95,155,0.22)';
    ctx.lineWidth = 1 + rand() * 3;
    const x1 = rand() * c.width;
    const y1 = rand() * c.height;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + (rand() - 0.5) * 140, y1 + (rand() - 0.5) * 140);
    ctx.stroke();
  }

  // Snow patches
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.08 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(rand() * c.width, rand() * c.height, 4 + rand() * 18, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLifebuoyTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f5ec';
  ctx.fillRect(0, 0, 256, 256);
  // Red maritime bands
  ctx.fillStyle = '#c8282b';
  ctx.fillRect(0, 20, 256, 36);
  ctx.fillRect(0, 148, 256, 36);
  // Dark text band
  ctx.fillStyle = '#182230';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('RMS TITANIC', 128, 108);
  ctx.fillText('LIVERPOOL', 128, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
