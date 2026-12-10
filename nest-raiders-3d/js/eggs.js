// Eggs: one look per rarity, and the dice that decide what a nest lays.

import * as THREE from '../vendor/three.module.js';
import { RARITIES } from './data.js';

const LOOK = [
  { base: '#f6efe0', ink: '#a07a52', pattern: 'speckle' },
  { base: '#c4f2cc', ink: '#3fae5a', pattern: 'spots' },
  { base: '#c4e2ff', ink: '#2f7ae0', pattern: 'zigzag' },
  { base: '#e6ccff', ink: '#8a3fe0', pattern: 'swirl' },
  { base: '#ffd85a', ink: '#ff8a1f', pattern: 'stars', glow: '#ffb02e' },
];

function eggTexture(look) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = look.base;
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = look.ink;
  g.strokeStyle = look.ink;
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  if (look.pattern === 'speckle') {
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * 256, r() * 128, 1 + r() * 2.5, 0, 7); g.fill(); }
  } else if (look.pattern === 'spots') {
    for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(r() * 256, 15 + r() * 98, 6 + r() * 8, 0, 7); g.fill(); }
  } else if (look.pattern === 'zigzag') {
    g.lineWidth = 9;
    for (const y of [42, 78]) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 16) g.lineTo(x, y + ((x / 16) % 2 ? -9 : 9));
      g.stroke();
    }
  } else if (look.pattern === 'swirl') {
    g.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      const cx = (i / 7) * 256 + 18, cy = 30 + (i % 3) * 32;
      g.beginPath();
      for (let a = 0; a < 9; a += 0.3) g.lineTo(cx + Math.cos(a) * a * 1.8, cy + Math.sin(a) * a * 1.8);
      g.stroke();
    }
  } else if (look.pattern === 'stars') {
    for (let i = 0; i < 14; i++) {
      const cx = r() * 256, cy = 14 + r() * 100, s = 6 + r() * 7;
      g.fillStyle = i % 3 ? look.ink : '#ffffff';
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = k % 2 ? s * 0.45 : s;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let eggGeo = null;
const eggMats = [];

function geometry() {
  if (eggGeo) return eggGeo;
  eggGeo = new THREE.SphereGeometry(1, 22, 16);
  const p = eggGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 - 0.13 * y;
    p.setXYZ(i, p.getX(i) * k, y * (y > 0 ? 1.35 : 1.0), p.getZ(i) * k);
  }
  eggGeo.translate(0, 1, 0);       // sit on its bottom
  eggGeo.computeVertexNormals();
  return eggGeo;
}

function material(rarity) {
  if (!eggMats[rarity]) {
    const look = LOOK[rarity];
    const m = new THREE.MeshLambertMaterial({ map: eggTexture(look) });
    if (look.glow) { m.emissive = new THREE.Color(look.glow); m.emissiveIntensity = 0.35; }
    eggMats[rarity] = m;
  }
  return eggMats[rarity];
}

// An egg about 0.75 m tall, its origin at the bottom.
export function buildEgg(rarity, size = 0.32) {
  const mesh = new THREE.Mesh(geometry(), material(rarity));
  mesh.scale.setScalar(size);
  mesh.castShadow = true;
  mesh.userData.rarity = rarity;
  return mesh;
}

export const eggColor = (rarity) => RARITIES[rarity].color;
export const eggBase = (rarity) => LOOK[rarity].base;

// A nest further from the pen, or a luckier player, lays rarer eggs.
const BASE = [60, 26, 10, 3.5, 0.5];
export function rarityWeights(depth, luck) {
  return BASE.map((b, r) => b * Math.exp(r * (0.22 * depth + 0.05 * luck)));
}

export function rollRarity(depth, luck, rng = Math.random) {
  const w = rarityWeights(depth, luck);
  let x = rng() * w.reduce((a, b) => a + b, 0);
  for (let r = 0; r < w.length; r++) {
    x -= w[r];
    if (x <= 0) return r;
  }
  return w.length - 1;
}
