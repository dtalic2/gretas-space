// Eggs: one look per realm, painted onto a canvas and wrapped round a lathed
// egg shape. Hatching cracks them in the colour of whatever is inside.

import * as THREE from '../vendor/three.module.js';
import { REALMS } from './data.js';
import { gradientMap, outline, glowSprite, mulberry32 } from './toon.js';

const TAU = Math.PI * 2;

function profile(steps, from = 0, to = 1) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + (to - from) * (i / steps);
    const th = t * Math.PI;
    const y = -Math.cos(th) * 0.62 + 0.62;
    const r = Math.sin(th) * 0.44 * (1 + 0.12 * Math.cos(th));
    pts.push(new THREE.Vector2(Math.max(0.0001, r), y));
  }
  return pts;
}

let eggGeo = null;
export function eggGeometry() {
  if (!eggGeo) eggGeo = new THREE.LatheGeometry(profile(22), 28);
  return eggGeo;
}

// Pieces for the pop: a cup that stays and a cap that flies off.
let cupGeo = null, capGeo = null;
export function shellGeometries() {
  if (!cupGeo) {
    cupGeo = new THREE.LatheGeometry(profile(14, 0, 0.58), 28);
    capGeo = new THREE.LatheGeometry(profile(10, 0.58, 1), 28);
  }
  return { cup: cupGeo, cap: capGeo };
}

const texCache = new Map();
function eggTextures(realm) {
  if (texCache.has(realm.id)) return texCache.get(realm.id);
  const W = 256, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const g = c.getContext('2d'), ge = e.getContext('2d');
  const rng = mulberry32(realm.index * 101 + 7);
  const { base, spot, pattern } = realm.egg;
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  let emissive = false;
  const dot = (ctx, x, y, r, col) => {
    ctx.fillStyle = col;
    for (const dx of [-W, 0, W]) { ctx.beginPath(); ctx.arc(x + dx, y, r, 0, TAU); ctx.fill(); }
  };
  if (pattern === 'speckle') {
    for (let i = 0; i < 160; i++) dot(g, rng() * W, rng() * H, 1.5 + rng() * 3.5, rng() < 0.7 ? spot : '#c9a46a');
  } else if (pattern === 'leaf') {
    g.save();
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = 20 + rng() * (H - 40), a = rng() * TAU;
      g.fillStyle = i % 3 ? spot : '#7ac85a';
      g.save(); g.translate(x, y); g.rotate(a);
      g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, TAU); g.fill();
      g.restore();
    }
    g.restore();
  } else if (pattern === 'dots') {
    for (let i = 0; i < 18; i++) dot(g, rng() * W, 30 + rng() * (H - 60), 9 + rng() * 9, spot);
    for (let i = 0; i < 18; i++) dot(g, rng() * W, 30 + rng() * (H - 60), 3 + rng() * 3, '#ffffff');
  } else if (pattern === 'stone') {
    for (let i = 0; i < 40; i++) dot(g, rng() * W, rng() * H, 6 + rng() * 16, `rgba(120,80,50,${0.15 + rng() * 0.2})`);
    g.strokeStyle = spot; g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { let x = rng() * W, y = rng() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rng() - 0.5) * 30; y += rng() * 22; g.lineTo(x, y); } g.stroke(); }
  } else if (pattern === 'glow') {
    emissive = true;
    for (let i = 0; i < 5; i++) {
      const y = 40 + i * 42;
      for (const ctx of [g, ge]) {
        ctx.strokeStyle = ctx === g ? spot : (realm.egg.shine || '#5ff2e6'); ctx.lineWidth = 6;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin((x / W) * TAU * 3 + i) * 10);
        ctx.stroke();
      }
    }
  } else if (pattern === 'facet') {
    g.strokeStyle = spot; g.lineWidth = 3;
    for (let i = -8; i < 16; i++) {
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, H); g.stroke();
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 128, H); g.stroke();
    }
    emissive = true;
    for (let i = 0; i < 24; i++) dot(ge, rng() * W, rng() * H, 3, '#c08aff');
  } else if (pattern === 'ice') {
    g.strokeStyle = '#ffffff'; g.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const x = rng() * W, y = rng() * H;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); g.stroke(); }
    }
    for (let i = 0; i < 40; i++) dot(g, rng() * W, rng() * H, 2 + rng() * 3, spot);
  } else if (pattern === 'lava') {
    emissive = true;
    for (const ctx of [g, ge]) {
      ctx.strokeStyle = spot; ctx.lineWidth = 5; ctx.lineJoin = 'round';
      const r2 = mulberry32(55);
      for (let i = 0; i < 9; i++) {
        let x = r2() * W, y = 0;
        ctx.beginPath(); ctx.moveTo(x, y);
        while (y < H) { x += (r2() - 0.5) * 40; y += 14 + r2() * 20; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
  } else if (pattern === 'waves') {
    // Scalloped bands like a seashell, with a few sandy flecks.
    for (let i = 0; i < 7; i++) {
      const y = 22 + i * 34;
      g.strokeStyle = i % 2 ? spot : '#ffd0a8'; g.lineWidth = 5;
      g.beginPath();
      for (let x = 0; x <= W; x += 4) g.lineTo(x, y + Math.abs(Math.sin((x / W) * TAU * 4)) * -12);
      g.stroke();
    }
    for (let i = 0; i < 50; i++) dot(g, rng() * W, rng() * H, 1.2 + rng() * 2, '#c8a070');
  } else if (pattern === 'pearl') {
    // Soft rainbow sheen, like the inside of a shell, and a few glints.
    emissive = true;
    for (let i = 0; i < 14; i++) {
      const x = rng() * W, y = rng() * H, r = 30 + rng() * 50;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const col = ['rgba(255,190,230,0.45)', 'rgba(180,220,255,0.45)', 'rgba(220,255,230,0.4)', 'rgba(255,240,200,0.4)'][i % 4];
      grd.addColorStop(0, col); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 30; i++) { const x = rng() * W, y = rng() * H; dot(g, x, y, 1.6, '#ffffff'); dot(ge, x, y, 1.6, '#c8c0ff'); }
  } else if (pattern === 'royal') {
    // Gold bands and a row of diamonds, glinting.
    emissive = true;
    for (const ctx of [g, ge]) {
      ctx.fillStyle = spot;
      for (const y of [70, 186]) ctx.fillRect(0, y, W, 10);
      for (let i = 0; i < 8; i++) {
        const x = i * 32 + 16, y = 128;
        ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 16); ctx.lineTo(x - 11, y); ctx.closePath(); ctx.fill();
      }
    }
    for (let i = 0; i < 40; i++) { const x = rng() * W, y = rng() * H; dot(g, x, y, 1.4, '#ffffff'); }
  } else if (pattern === 'galaxy') {
    emissive = true;
    for (let i = 0; i < 9; i++) {
      const x = rng() * W, y = rng() * H, r = 30 + rng() * 40;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const col = ['rgba(180,120,255,0.55)', 'rgba(255,120,220,0.45)', 'rgba(120,200,255,0.45)'][i % 3];
      grd.addColorStop(0, col); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 90; i++) {
      const x = rng() * W, y = rng() * H, r = 0.8 + rng() * 1.8;
      dot(g, x, y, r, '#ffffff');
      dot(ge, x, y, r, '#ffffff');
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const emap = emissive ? new THREE.CanvasTexture(e) : null;
  if (emap) { emap.colorSpace = THREE.SRGBColorSpace; emap.wrapS = THREE.RepeatWrapping; }
  const out = { map, emap };
  texCache.set(realm.id, out);
  return out;
}

const matCache = new Map();
export function eggMaterial(realmIndex) {
  if (matCache.has(realmIndex)) return matCache.get(realmIndex);
  const realm = REALMS[realmIndex];
  const { map, emap } = eggTextures(realm);
  const m = new THREE.MeshToonMaterial({ map, gradientMap: gradientMap() });
  if (emap) { m.emissiveMap = emap; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 1; }
  matCache.set(realmIndex, m);
  return m;
}

// An egg as an object you can put in a nest or carry.
export function buildEgg(realmIndex, { golden = false } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(eggGeometry(), eggMaterial(realmIndex));
  m.castShadow = true;
  g.add(m);
  outline(g, 0.025);
  if (golden) {
    const s = glowSprite('#ffd23f', 2.2, 0.5);
    s.position.y = 0.6;
    g.add(s);
    g.userData.sparkle = s;
  }
  g.userData.mesh = m;
  g.userData.realm = realmIndex;
  return g;
}

// A crack texture for hatching: white zigzags on black, used as an emissive
// map that brightens as the egg is about to pop.
let crackTex = null;
export function crackTexture() {
  if (crackTex) return crackTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'miter';
  const rng = mulberry32(3);
  g.beginPath();
  let x = 0;
  g.moveTo(0, 150);
  while (x < 256) { x += 16; g.lineTo(x, 150 + (Math.floor(x / 16) % 2 ? -18 : 14)); }
  g.stroke();
  for (let i = 0; i < 7; i++) {
    let px = rng() * 256, py = 140;
    g.beginPath(); g.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (rng() - 0.5) * 30; py += (rng() < 0.5 ? -1 : 1) * (14 + rng() * 14); g.lineTo(px, py); }
    g.stroke();
  }
  crackTex = new THREE.CanvasTexture(c);
  crackTex.wrapS = THREE.RepeatWrapping;
  return crackTex;
}
