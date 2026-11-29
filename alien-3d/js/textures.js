// ---------- Painted-in-code planet skins ----------
//
// No image files: every planet surface is drawn onto a canvas from 3D noise
// sampled on the sphere, so there is no seam where the texture wraps round.

import * as THREE from 'three';
import { rng, hash } from './universe.js';

function makeNoise(seed){
  const r = rng(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const val = new Float32Array(256);
  for (let i = 0; i < 256; i++) val[i] = r();
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const h = (x, y, z) => val[perm[perm[perm[x & 255] + (y & 255)] + (z & 255)]];
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const a = lerp(lerp(h(xi, yi, zi), h(xi + 1, yi, zi), xf), lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf);
    const b = lerp(lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf);
    return lerp(a, b, zf);
  };
}

function fbm(n, x, y, z, oct = 5){
  let amp = 0.5, f = 1, s = 0, norm = 0;
  for (let i = 0; i < oct; i++){
    s += amp * n(x * f, y * f, z * f);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return s / norm;
}

const hex = (h) => { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

function bandColor(bands, t){
  const n = bands.length;
  const x = ((t % 1) + 1) % 1 * n;
  const i = Math.floor(x);
  return mix(bands[i % n], bands[(i + 1) % n], smooth(0, 1, x - i));
}

/** Random-but-fixed colours for exoplanets, by type. */
function exoStyle(b){
  const r = rng(hash(b.id));
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  switch (b.type){
    case 'lava': return { style: 'lava', c1: pick(['#3a2a26', '#2d2a2a', '#40302a']), glow: pick(['#ff7a1a', '#ff5a1f', '#ffb02e']) };
    case 'ocean': return { style: 'ocean', c1: pick(['#1d4fa8', '#145a8c', '#1f3f9a']), c2: pick(['#3fa36b', '#8a7a4c', '#c9b27a']) };
    case 'frozen': return { style: 'frozen', c1: pick(['#e8f3ff', '#dbe9f4', '#f1f6ff']), c2: pick(['#8fb6d6', '#9fc0cf', '#a3b3e0']) };
    case 'gas': {
      const sets = [
        ['#e9d9bd', '#c99a6b', '#f3e6cc', '#a8774f', '#e2c8a0'],
        ['#d8e2f0', '#9fb4d8', '#e8eef8', '#7f95c4', '#c4d2ea'],
        ['#f0d6c4', '#d89a7a', '#f6e4d6', '#b86e54', '#e8c0a8'],
        ['#e4e8c8', '#b8c28c', '#f0f2dc', '#98a46c', '#d2d8a8'],
      ];
      return { style: 'gas', bands: pick(sets) };
    }
    case 'icegiant': return { style: 'ice', c1: pick(['#7fd0e8', '#6f9cf0', '#8ae0d0']), c2: pick(['#4f9ec8', '#3f6fd0', '#5ab8b0']) };
    default: return { style: 'rocky', c1: pick(['#a09080', '#8c8c94', '#b0957a', '#9a8070']), c2: pick(['#5a5048', '#4a4a52', '#6a5040']), c3: '#c8c0b4' };
  }
}

/**
 * Returns { map, emissive?, clouds? } CanvasTextures for a planet body.
 */
export function planetTextures(b){
  const tex = b.tex || exoStyle(b);
  const W = b.size > 2 ? 384 : 256, H = W / 2;
  const n = makeNoise(hash(b.id + 'n'));
  const n2 = makeNoise(hash(b.id + 'm'));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  let glowImg = null, glowD = null, glowCanvas = null;
  if (tex.style === 'lava'){
    glowCanvas = document.createElement('canvas');
    glowCanvas.width = W; glowCanvas.height = H;
    glowImg = glowCanvas.getContext('2d').createImageData(W, H);
    glowD = glowImg.data;
  }
  let cloudCanvas = null, cloudD = null, cloudImg = null;
  if (tex.style === 'earth' || tex.style === 'ocean'){
    cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = W; cloudCanvas.height = H;
    cloudImg = cloudCanvas.getContext('2d').createImageData(W, H);
    cloudD = cloudImg.data;
  }

  const C = (h) => hex(h);
  const bands = tex.bands ? tex.bands.map(C) : null;
  const pal = {
    c1: tex.c1 ? C(tex.c1) : null, c2: tex.c2 ? C(tex.c2) : null, c3: tex.c3 ? C(tex.c3) : null,
    glow: tex.glow ? C(tex.glow) : null, spot: tex.spot ? C(tex.spot) : null,
  };

  for (let y = 0; y < H; y++){
    const lat = (y / H - 0.5) * Math.PI;          // -π/2 .. π/2
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++){
      const lon = (x / W) * Math.PI * 2;
      const px = cl * Math.cos(lon), py = sl, pz = cl * Math.sin(lon);
      let col;
      switch (tex.style){
        case 'rocky': {
          const v = fbm(n, px * 3 + 9, py * 3, pz * 3);
          const m = fbm(n2, px * 6, py * 6, pz * 6, 3);
          col = mix(pal.c2, pal.c1, smooth(0.3, 0.7, v));
          col = mix(col, pal.c3, smooth(0.62, 0.8, m) * 0.5);
          break;
        }
        case 'venus': {
          const v = fbm(n, px * 2.5, py * 5, pz * 2.5);
          col = bandColor([C('#f4dca0'), C('#e6b96a'), C('#f8e8c0'), C('#d9a356')], sl * 1.6 + v * 1.4);
          break;
        }
        case 'earth': {
          const v = fbm(n, px * 2.2 + 3, py * 2.2, pz * 2.2);
          const m = fbm(n2, px * 4, py * 4, pz * 4, 3);
          if (v > 0.52){
            col = mix(C('#3f8f3a'), C('#a08a5a'), smooth(0.45, 0.7, m) * (1 - Math.abs(sl)) + Math.abs(sl) * 0.2);
            if (Math.abs(sl) < 0.3 && m > 0.6) col = mix(col, C('#d6c08a'), 0.6);
          } else {
            col = mix(C('#0b2f6b'), C('#2a7bc8'), smooth(0.3, 0.52, v));
          }
          if (Math.abs(sl) > 0.9 + (m - 0.5) * 0.1) col = C('#f2f6fa');
          break;
        }
        case 'mars': {
          const v = fbm(n, px * 3, py * 3, pz * 3);
          const m = fbm(n2, px * 2, py * 2, pz * 2, 4);
          col = mix(C('#7a3a22'), C('#d0693c'), smooth(0.35, 0.65, v));
          col = mix(col, C('#5a2c1c'), smooth(0.55, 0.7, m) * 0.6);
          if (Math.abs(sl) > 0.93 + (v - 0.5) * 0.08) col = C('#f4ecea');
          break;
        }
        case 'gas': {
          const turb = fbm(n, px * 3, py * 10, pz * 3, 4);
          col = bandColor(bands, sl * 2.4 + turb * 0.55);
          if (pal.spot){
            const dl = (lon - 4.2), dy = (lat + 0.38);
            const e = (dl * dl) / 0.09 + (dy * dy) / 0.012;
            if (e < 1) col = mix(col, pal.spot, smooth(1, 0.3, e));
          }
          break;
        }
        case 'ice': {
          const turb = fbm(n, px * 2, py * 7, pz * 2, 4);
          col = mix(pal.c2, pal.c1, smooth(0.25, 0.75, 0.5 + Math.sin(sl * 9 + turb * 3) * 0.25 + (turb - 0.5) * 0.5));
          if (pal.spot){
            const dl = (lon - 2.4), dy = (lat + 0.3);
            const e = (dl * dl) / 0.05 + (dy * dy) / 0.01;
            if (e < 1) col = mix(col, pal.spot, smooth(1, 0.2, e));
          }
          break;
        }
        case 'lava': {
          const v = fbm(n, px * 3.5, py * 3.5, pz * 3.5);
          const crack = 1 - smooth(0, 0.045, Math.abs(v - 0.5));
          const m = fbm(n2, px * 5, py * 5, pz * 5, 3);
          col = mix(pal.c1, mix(pal.c1, [20, 16, 16], 0.5), m);
          col = mix(col, pal.glow, crack);
          const gi = (y * W + x) * 4;
          glowD[gi] = pal.glow[0] * crack; glowD[gi + 1] = pal.glow[1] * crack; glowD[gi + 2] = pal.glow[2] * crack; glowD[gi + 3] = 255;
          break;
        }
        case 'ocean': {
          const v = fbm(n, px * 2.5, py * 2.5, pz * 2.5);
          col = v > 0.62 ? mix(pal.c2, C('#e8e0c0'), smooth(0.62, 0.75, v) * 0.3)
            : mix(mix(pal.c1, [6, 20, 60], 0.5), pal.c1, smooth(0.3, 0.62, v));
          if (Math.abs(sl) > 0.88) col = C('#eef4fa');
          break;
        }
        case 'frozen': {
          const v = fbm(n, px * 3, py * 3, pz * 3);
          const crack = 1 - smooth(0, 0.03, Math.abs(v - 0.5));
          col = mix(pal.c1, pal.c2, smooth(0.4, 0.8, fbm(n2, px * 2, py * 2, pz * 2, 3)) * 0.5);
          col = mix(col, pal.c2, crack * 0.8);
          break;
        }
        default: col = [128, 128, 128];
      }
      const i = (y * W + x) * 4;
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
      if (cloudD){
        const c = fbm(n2, px * 3 + 17, py * 4, pz * 3, 5);
        const a = smooth(0.52, 0.72, c);
        cloudD[i] = 255; cloudD[i + 1] = 255; cloudD[i + 2] = 255; cloudD[i + 3] = a * 235;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Craters on airless rocky worlds.
  if (tex.style === 'rocky'){
    const r = rng(hash(b.id + 'craters'));
    for (let k = 0; k < 70; k++){
      const cx = r() * W, cy = H * 0.12 + r() * H * 0.76, rad = 1 + Math.pow(r(), 3) * 10;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - rad * 0.2, cy - rad * 0.2, rad * 0.8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = Math.max(0.6, rad * 0.25);
      ctx.stroke();
    }
  }

  const wrap = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const out = { map: wrap(canvas) };
  if (glowCanvas){ glowCanvas.getContext('2d').putImageData(glowImg, 0, 0); out.emissive = wrap(glowCanvas); }
  if (cloudCanvas){ cloudCanvas.getContext('2d').putImageData(cloudImg, 0, 0); out.clouds = wrap(cloudCanvas); }
  return out;
}

let _glow = null;
/** A soft white blob; tinted per use with the sprite colour. */
export function glowTexture(){
  if (_glow) return _glow;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.65)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(c);
  _glow.colorSpace = THREE.SRGBColorSpace;
  return _glow;
}

let _ring = null;
/** A thin circle, used to mark the selected world. */
export function selectTexture(){
  if (_ring) return _ring;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 4;
  g.setLineDash([18, 12]);
  g.beginPath();
  g.arc(128, 128, 120, 0, Math.PI * 2);
  g.stroke();
  _ring = new THREE.CanvasTexture(c);
  _ring.colorSpace = THREE.SRGBColorSpace;
  return _ring;
}

/** Radial bands for planetary rings; the u coordinate runs inner → outer edge. */
export function ringTexture(color, alpha, seed){
  const c = document.createElement('canvas');
  c.width = 512; c.height = 4;
  const g = c.getContext('2d');
  const r = rng(hash('ring' + seed));
  const base = new THREE.Color(color);
  for (let x = 0; x < 512; x++){
    const t = x / 512;
    let a = alpha * (0.35 + 0.65 * r());
    if (t > 0.55 && t < 0.6) a *= 0.12;                 // a gap, like Cassini's
    a *= Math.min(1, t * 8) * Math.min(1, (1 - t) * 6);
    const k = 0.75 + r() * 0.35;
    g.fillStyle = `rgba(${Math.round(base.r * 255 * k)},${Math.round(base.g * 255 * k)},${Math.round(base.b * 255 * k)},${a})`;
    g.fillRect(x, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
