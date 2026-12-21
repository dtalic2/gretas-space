// The Sunken Deep: scenery for the nine realms under the sea, and the sea
// itself round them: a bright rippling surface far above, sunbeams slanting
// down through the water, and shoals of little fish circling the pit.
//
// The props, rims and ground scatter are added to the same tables as the
// Hollow's (PROPS, RIMS, DECOR_EXTRA, HANGING_EXTRA in props.js), so the
// realm builder in hollow.js doesn't need to know which world it's in.

import * as THREE from '../vendor/three.module.js';
import { G, GlowSet, glow, glowSprite, toon, mulberry32, clamp } from './toon.js';
import { PROPS, RIMS, DECOR_EXTRA, HANGING_EXTRA, LP, shade, pick } from './props.js';
import { REALMS, PER_WORLD } from './data.js';

const TAU = Math.PI * 2;

// Add with yaw applied last, so tilts are relative to the way a thing faces.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function addY(b, geo, color, x, y, z, sx, sy, sz, rx, ry, rz, kind = 'toon') {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  b.addMatrix(geo, color, _m, kind);
}
// (lx, lz) turned by yaw, as an offset from (x, z).
const turn = (yaw, lx, lz) => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];

// A wavy strand of kelp from (x, y, z), returning nothing to bump into.
function kelpStrand(b, gl, x, y, z, height, rng, { stem = '#6a8a3a', leaves = ['#8aa84a', '#a0b84a', '#7a9a3e'], bulb = '#c8b84a', glowBulbs = false, thick = 0.08 } = {}) {
  const segs = Math.max(3, Math.round(height / 1.1));
  const len = height / segs;
  const ph = rng() * TAU, yaw = rng() * TAU;
  let px = x, py = y, pz = z;
  for (let k = 0; k < segs; k++) {
    const lx = Math.sin(k * 0.8 + ph) * 0.22, lz = Math.cos(k * 0.6 + ph) * 0.22;
    b.add(LP.cyl6, stem, px, py, pz, thick, len + 0.05, thick, lx, 0, lz);
    const vx = -Math.sin(lz), vy = Math.cos(lz) * Math.cos(lx), vz = Math.cos(lz) * Math.sin(lx);
    px += vx * len; py += vy * len; pz += vz * len;
    if (k > 0) {
      const a = yaw + k * 2.1;
      const [ox, oz] = turn(a, 0.35, 0);
      addY(b, LP.ball, pick(rng, leaves), px + ox, py - 0.15, pz + oz, 0.42, 0.05, 0.14, 0, a, -0.5);
      if (k % 2) {
        b.add(LP.ball, bulb, px + ox * 0.3, py - 0.05, pz + oz * 0.3, 0.1, 0.12, 0.1, 0, 0, 0, glowBulbs ? 'glow' : 'toon');
        if (glowBulbs && gl && rng() < 0.4) gl.add(px, py, pz, bulb, 1.4);
      }
    }
  }
  addY(b, LP.ball, pick(rng, leaves), px, py + 0.2, pz, 0.12, 0.5, 0.06, 0, yaw, 0.2);
}

function seashell(b, x, y, z, size, yaw, c) {
  for (let i = 0; i < 7; i++) {
    const a = -1.05 + i * (2.1 / 6);
    const [ox, oz] = turn(yaw, Math.sin(a) * 0.3 * size, 0);
    addY(b, LP.ball, i % 2 ? c : shade(c, -0.1), x + ox, y + 0.12 * size + Math.cos(a) * 0.3 * size, z + oz, 0.15 * size, 0.42 * size, 0.1 * size, -0.25, yaw, -a);
  }
  for (const s of [-1, 1]) {
    const [ox, oz] = turn(yaw, s * 0.12 * size, 0);
    b.add(LP.ball, shade(c, -0.15), x + ox, y + 0.08 * size, z + oz, 0.09 * size);
  }
}

function anemoneAt(b, gl, x, y, z, s, rng, col, tipCol, glowTips) {
  b.add(LP.cyl, shade(col, -0.25), x, y, z, 0.32 * s, 0.4 * s, 0.32 * s);
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rng() * 0.2;
    const lean = 0.35 + rng() * 0.45;
    const h = (0.6 + rng() * 0.35) * s;
    const [ox, oz] = turn(a, 0, 0.2 * s);
    addY(b, LP.cone6, col, x + ox, y + 0.35 * s, z + oz, 0.07 * s, h, 0.07 * s, lean, a, 0);
    const tx = x + ox + Math.sin(a) * Math.sin(lean) * h, ty = y + 0.35 * s + Math.cos(lean) * h, tz = z + oz + Math.cos(a) * Math.sin(lean) * h;
    b.add(LP.ball, tipCol, tx, ty, tz, 0.07 * s, 0.07 * s, 0.07 * s, 0, 0, 0, glowTips ? 'glow' : 'toon');
  }
  if (glowTips && gl) gl.add(x, y + 0.8 * s, z, tipCol, 3 * s);
}

function coralBranch(b, gl, x, y, z, s, rng, col, tipCol, glowTips, depth = 0) {
  const n = depth ? 2 : 4 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, lean = (depth ? 0.5 : 0.2) + rng() * 0.4, h = (depth ? 0.5 : 0.9 + rng() * 0.6) * s;
    addY(b, LP.cyl6, col, x, y, z, 0.1 * s * (depth ? 0.7 : 1), h, 0.1 * s * (depth ? 0.7 : 1), lean, a, 0);
    const tx = x + Math.sin(a) * Math.sin(lean) * h, ty = y + Math.cos(lean) * h, tz = z + Math.cos(a) * Math.sin(lean) * h;
    if (!depth && rng() < 0.7) coralBranch(b, gl, tx, ty, tz, s, rng, col, tipCol, glowTips, 1);
    else {
      b.add(LP.ball, tipCol, tx, ty, tz, 0.14 * s, 0.14 * s, 0.14 * s, 0, 0, 0, glowTips ? 'glow' : 'toon');
      if (glowTips && gl && rng() < 0.3) gl.add(tx, ty, tz, tipCol, 1.6 * s);
    }
  }
}

function jellyAt(b, gl, x, y, z, s, col, rng) {
  b.add(LP.hemi, col, x, y, z, 0.8 * s, 0.7 * s, 0.8 * s, 0, 0, 0, 'glow');
  b.add(LP.hemi, '#ffffff', x, y + 0.05, z, 0.45 * s, 0.4 * s, 0.45 * s, 0, 0, 0, 'glow');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const len = (1.2 + rng() * 1.4) * s;
    b.add(LP.cyl6, col, x + Math.cos(a) * 0.5 * s, y - len, z + Math.sin(a) * 0.5 * s, 0.035 * s, len, 0.035 * s, (rng() - 0.5) * 0.2, 0, (rng() - 0.5) * 0.2, 'glow');
  }
  if (gl) gl.add(x, y + 0.2 * s, z, col, 5 * s);
}

function column(b, x, y, z, s, rng, broken) {
  const h = broken ? (1.4 + rng() * 2) * s : 4.4 * s;
  b.add(LP.box, '#d8d4cc', x, y + 0.15 * s, z, 1.2 * s, 0.3 * s, 1.2 * s, 0, 0, 0, 'flat');
  b.add(LP.cyl, '#eeeae2', x, y + 0.3 * s, z, 0.42 * s, h, 0.42 * s, 0, 0, 0, 'flat', 0.05);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.add(LP.cyl6, '#d0ccc4', x + Math.cos(a) * 0.4 * s, y + 0.3 * s, z + Math.sin(a) * 0.4 * s, 0.05 * s, h, 0.05 * s);
  }
  if (!broken) {
    b.add(LP.box, '#e0dcd4', x, y + 0.3 * s + h, z, 1.1 * s, 0.3 * s, 1.1 * s, 0, 0, 0, 'flat');
    b.add(LP.torus, '#ffd23f', x, y + 0.25 * s + h, z, 0.45 * s, 0.45 * s, 1.2 * s, Math.PI / 2);
  } else {
    b.add(LP.rock2, '#e8e4dc', x, y + 0.3 * s + h, z, 0.45 * s, 0.25 * s, 0.45 * s, rng(), rng(), rng(), 'flat');
  }
}

Object.assign(PROPS, {
  // ── Shell Beach ──────────────────────────────────────────────────────────
  seashell(b, gl, x, y, z, s, rng) {
    const size = (1.4 + rng() * 1.3) * s;
    seashell(b, x, y, z, size, rng() * TAU, pick(rng, ['#ffd6e0', '#fff0e0', '#ffc8a8', '#f8e0ff', '#ffe8c0']));
    return 0.45 * size;
  },
  seagrass(b, gl, x, y, z, s, rng) {
    const greens = ['#5aa84a', '#6ab84a', '#4a9a3a', '#8ac85a'];
    for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, d = rng() * 0.5 * s;
      const [ox, oz] = turn(a, d, 0);
      addY(b, LP.cone6, pick(rng, greens), x + ox, y, z + oz, 0.07 * s, (0.8 + rng() * 1.1) * s, 0.025 * s, 0.15 + rng() * 0.35, a, 0);
    }
    return 0;
  },
  starfishprop(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#ff8a4a', '#ff6a6a', '#ffb04a', '#c87aff']);
    const yaw = rng() * TAU, sz = (0.8 + rng() * 0.5) * s;
    b.add(LP.sphere, c, x, y + 0.06, z, 0.2 * sz, 0.08 * sz, 0.2 * sz);
    for (let k = 0; k < 5; k++) addY(b, LP.cone, c, x, y + 0.06, z, 0.06 * sz, 0.5 * sz, 0.14 * sz, 0, yaw + (k * TAU) / 5, -Math.PI / 2);
    for (let k = 0; k < 6; k++) b.add(LP.ball, shade(c, 0.4), x + (rng() - 0.5) * 0.3 * sz, y + 0.13, z + (rng() - 0.5) * 0.3 * sz, 0.03);
    return 0;
  },
  sandcastle(b, gl, x, y, z, s, rng) {
    const c = '#e8c88a', d = '#d8b478';
    b.add(LP.box, c, x, y, z, 2.2 * s, 0.9 * s, 2.2 * s, 0, rng(), 0, 'flat', 0.06);
    b.add(LP.cyl, d, x, y + 0.9 * s, z, 0.55 * s, 0.9 * s, 0.55 * s, 0, 0, 0, 'flat');
    b.add(LP.cone6, c, x, y + 1.8 * s, z, 0.62 * s, 0.7 * s, 0.62 * s, 0, 0, 0, 'flat');
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      const tx = x + Math.cos(a) * 1.15 * s, tz = z + Math.sin(a) * 1.15 * s;
      b.add(LP.cyl, d, tx, y, tz, 0.38 * s, 1.3 * s, 0.38 * s, 0, 0, 0, 'flat');
      b.add(LP.cone6, c, tx, y + 1.3 * s, tz, 0.44 * s, 0.5 * s, 0.44 * s, 0, 0, 0, 'flat');
    }
    b.add(LP.cyl6, '#7a5a3a', x, y + 2.4 * s, z, 0.03, 0.9 * s, 0.03);
    b.add(LP.box, '#ff5a6a', x + 0.2 * s, y + 3.1 * s, z, 0.4 * s, 0.25 * s, 0.03);
    return 1.4 * s;
  },
  conch(b, gl, x, y, z) {
    // A giant spiral shell, big enough to hide a giant.
    const bands = ['#ffe8d0', '#ffc8b0', '#fff4e6', '#f8b0a0'];
    for (let t = 0; t < 70; t++) {
      const a = t * 0.34, r = 3.0 - t * 0.04, h = t * 0.1;
      const sz = 1.45 - t * 0.018;
      b.add(LP.sphere, bands[Math.floor(t / 6) % bands.length], x + Math.cos(a) * r * 0.55, y + 0.8 + h, z + Math.sin(a) * r * 0.55, sz, sz * 0.9, sz);
      if (t % 5 === 0) b.add(LP.cone6, '#fff4e6', x + Math.cos(a) * (r * 0.55 + sz * 0.8), y + 0.8 + h, z + Math.sin(a) * (r * 0.55 + sz * 0.8), 0.25, 0.7, 0.25, 0, -a, Math.PI / 2 + 0.3);
    }
    b.add(LP.cone, '#ffe8d0', x, y + 7.5, z, 0.6, 1.6, 0.6);
    // The pink mouth of the shell.
    b.add(LP.sphere, '#ff9ab0', x + 2.2, y + 1.1, z + 0.4, 1.3, 1.0, 1.6, 0, 0.3, 0);
    b.add(LP.sphere, '#ffd6e0', x + 2.6, y + 1.0, z + 0.6, 1.2, 0.8, 1.4, 0, 0.3, 0);
    gl.add(x, y + 4, z, '#7ff0ff', 6);
    return 3.6;
  },

  // ── Kelp Forest ──────────────────────────────────────────────────────────
  kelp(b, gl, x, y, z, s, rng) {
    kelpStrand(b, gl, x, y, z, (5 + rng() * 7) * s, rng);
    if (rng() < 0.6) kelpStrand(b, gl, x + 0.4, y, z + 0.3, (3 + rng() * 5) * s, rng);
    b.add(LP.rock, '#6a7a50', x, y + 0.1, z, 0.5, 0.3, 0.5, rng(), rng(), rng(), 'flat');
    return 0.4;
  },
  urchin(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#4a2a6a', '#6a2a4a', '#2a2a4a']);
    b.add(LP.sphere, c, x, y + 0.35 * s, z, 0.4 * s);
    for (let i = 0; i < 22; i++) {
      const u = rng() * 2 - 1, a = rng() * TAU, r = Math.sqrt(1 - u * u);
      const dir = new THREE.Vector3(Math.cos(a) * r, Math.abs(u) * 0.9 + 0.1, Math.sin(a) * r).normalize();
      _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      _m.compose(_p.set(x + dir.x * 0.3 * s, y + 0.35 * s + dir.y * 0.3 * s, z + dir.z * 0.3 * s), _q, _s.set(0.05 * s, 0.6 * s, 0.05 * s));
      b.addMatrix(LP.cone6, shade(c, 0.2), _m);
    }
    return 0.5 * s;
  },
  kelptower(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#5a6a44', x, y + 0.6, z, 2.6, 1.4, 2.6, 0.2, 0.4, 0.1, 'flat', 0.1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + rng() * 0.3, r = 0.6 + rng() * 1.5;
      kelpStrand(b, gl, x + Math.cos(a) * r, y + 1, z + Math.sin(a) * r, 14 + rng() * 9, rng, { stem: '#7a9a3a', leaves: ['#a0c04a', '#8ab040', '#c0d060'], bulb: '#e8ff8a', glowBulbs: true, thick: 0.14 });
    }
    gl.add(x, y + 10, z, '#c8ff7a', 10);
    return 2.6;
  },

  // ── Coral Gardens ────────────────────────────────────────────────────────
  braincoral(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#e8a0c0', '#f0c080', '#a8d870', '#c8a0f0']);
    const r = (0.8 + rng() * 0.6) * s;
    b.add(LP.hemi, c, x, y - 0.05, z, r, r * 0.75, r);
    for (let k = 0; k < 3; k++) b.add(LP.torus, shade(c, -0.15), x, y + r * (0.15 + k * 0.2), z, r * (0.97 - k * 0.22), r * (0.97 - k * 0.22), 1.6, Math.PI / 2, 0, 0);
    return r;
  },
  fancoral(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#c84a8a', '#a050e0', '#ff6a5a', '#ffa64a']);
    const yaw = rng() * TAU, h = (1.6 + rng()) * s;
    for (let i = 0; i < 11; i++) {
      const a = -1.0 + i * 0.2;
      const len = h * (0.75 + 0.25 * Math.cos(a));
      addY(b, LP.cyl6, c, x, y, z, 0.04 * s, len, 0.04 * s, 0, yaw, -a);
      const [ox, oz] = turn(yaw, Math.sin(a) * len * 0.7, 0);
      addY(b, LP.cyl6, shade(c, 0.15), x + ox, y + Math.cos(a) * len * 0.7, z + oz, 0.03 * s, len * 0.4, 0.03 * s, 0, yaw, -a * 1.5);
    }
    return 0.3;
  },
  tubecoral(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#ffa64a', '#ffd23f', '#ff7a6a', '#5ad8c8']);
    for (let i = 0; i < 6; i++) {
      const a = rng() * TAU, d = rng() * 0.5 * s, h = (0.8 + rng() * 1.4) * s;
      const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      b.add(LP.cyl, c, tx, y, tz, 0.17 * s, h, 0.17 * s);
      b.add(LP.disc, shade(c, -0.45), tx, y + h + 0.01, tz, 0.12 * s, 1, 0.12 * s);
    }
    return 0.6 * s;
  },
  anemone(b, gl, x, y, z, s, rng) {
    const pairs = [['#ff8ab0', '#ffe066'], ['#7ad86a', '#ff8ab0'], ['#b47bff', '#fff4a0'], ['#ffa64a', '#ffffff']];
    const [c, t] = pick(rng, pairs);
    anemoneAt(b, gl, x, y, z, (0.9 + rng() * 0.5) * s, rng, c, t, false);
    return 0.5 * s;
  },
  reeftower(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#c8888a', x, y + 0.6, z, 2.8, 1.5, 2.8, 0.2, 0.4, 0.1, 'flat', 0.1);
    b.add(LP.taper, '#e87a9a', x, y + 1, z, 0.9, 5, 0.9);
    const cols = [['#ff7a9a', '#ffe066'], ['#ffa64a', '#ffffff'], ['#c87aff', '#7af0ff'], ['#5ad8c8', '#ffd6f2']];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, r = 1.6 + rng() * 1.2, hh = 1 + rng() * 5;
      const [c, t] = cols[i % cols.length];
      coralBranch(b, gl, x + Math.cos(a) * r * (hh > 3 ? 0.4 : 1), y + hh, z + Math.sin(a) * r * (hh > 3 ? 0.4 : 1), 1.6, rng, c, t, true);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.4;
      b.add(LP.hemi, pick(rng, ['#e8a0c0', '#f0c080', '#a8d870']), x + Math.cos(a) * 2.6, y + 0.3, z + Math.sin(a) * 2.6, 1, 0.7, 1);
    }
    gl.add(x, y + 6, z, '#ff9ad0', 12);
    return 3;
  },

  // ── Shipwreck Shelf ──────────────────────────────────────────────────────
  barrel(b, gl, x, y, z, s, rng) {
    const lying = rng() < 0.4, yaw = rng() * TAU;
    if (lying) {
      addY(b, LP.cyl, '#8a5a32', x, y + 0.5 * s, z, 0.5 * s, 1.1 * s, 0.5 * s, Math.PI / 2, yaw, 0);
      for (const k of [-0.35, 0.35]) {
        const [ox, oz] = turn(yaw, 0, k * s);
        addY(b, LP.torus, '#3a3a40', x + ox, y + 0.5 * s, z + oz, 0.52 * s, 0.52 * s, 1, 0, yaw, 0);
      }
    } else {
      b.add(LP.cyl, '#8a5a32', x, y, z, 0.5 * s, 1.1 * s, 0.5 * s);
      for (const k of [0.2, 0.9]) b.add(LP.torus, '#3a3a40', x, y + k * s, z, 0.52 * s, 0.52 * s, 1, Math.PI / 2);
      b.add(LP.disc, '#6a4424', x, y + 1.11 * s, z, 0.46 * s, 1, 0.46 * s);
    }
    return 0.6 * s;
  },
  crate(b, gl, x, y, z, s, rng) {
    const yaw = rng() * TAU, w = 1.1 * s;
    addY(b, LP.box, '#a0784a', x, y + w / 2, z, w, w, w, 0, yaw, 0, 'flat');
    for (const k of [-1, 1]) for (const k2 of [-1, 1]) {
      const [ox, oz] = turn(yaw, k * w * 0.48, k2 * w * 0.48);
      addY(b, LP.box, '#6a4a2a', x + ox, y + w / 2, z + oz, 0.12 * s, w * 1.02, 0.12 * s, 0, yaw, 0);
    }
    if (rng() < 0.5) addY(b, LP.box, '#a0784a', x, y + w * 1.3, z, w * 0.6, w * 0.6, w * 0.6, 0, yaw + 0.6, 0, 'flat');
    return 0.75 * s;
  },
  mast(b, gl, x, y, z, s, rng) {
    const yaw = rng() * TAU, lean = 0.3 + rng() * 0.3, h = 6 * s;
    addY(b, LP.cyl6, '#7a5232', x, y, z, 0.18 * s, h, 0.18 * s, lean, yaw, 0);
    const tx = x + Math.sin(yaw) * Math.sin(lean) * h * 0.7, ty = y + Math.cos(lean) * h * 0.7, tz = z + Math.cos(yaw) * Math.sin(lean) * h * 0.7;
    addY(b, LP.cyl6, '#7a5232', tx, ty, tz, 0.1 * s, 3 * s, 0.1 * s, lean, yaw + Math.PI / 2, Math.PI / 2);
    addY(b, LP.box, '#e8dcc0', tx, ty - 1.0 * s, tz, 2.2 * s, 1.8 * s, 0.04, lean * 0.6, yaw + Math.PI / 2, 0.2);
    b.add(LP.rock, '#6a6070', x, y + 0.2, z, 0.7, 0.4, 0.7, rng(), rng(), rng(), 'flat');
    return 0.5;
  },
  chest(b, gl, x, y, z, s, rng) {
    const yaw = rng() * TAU;
    addY(b, LP.box, '#8a5a32', x, y + 0.35 * s, z, 1.2 * s, 0.7 * s, 0.8 * s, 0, yaw, 0, 'flat');
    const [lx, lz] = turn(yaw, 0, -0.4 * s);
    addY(b, LP.cyl, '#9a6a3a', x + lx, y + 0.7 * s, z + lz, 0.4 * s, 1.2 * s, 0.4 * s, -1.1, yaw, Math.PI / 2);
    for (const k of [-0.4, 0.4]) {
      const [ox, oz] = turn(yaw, k * s, 0);
      addY(b, LP.box, '#ffd23f', x + ox, y + 0.36 * s, z + oz, 0.1 * s, 0.72 * s, 0.82 * s, 0, yaw, 0);
    }
    for (let i = 0; i < 9; i++) b.add(LP.disc, '#ffd23f', x + (rng() - 0.5) * 0.9 * s, y + 0.72 * s + rng() * 0.12, z + (rng() - 0.5) * 0.5 * s, 0.12 * s, 1, 0.12 * s, rng() - 0.5, 0, rng() - 0.5, 'glow');
    gl.add(x, y + 1, z, '#ffd27a', 3.5 * s);
    return 0.8 * s;
  },
  anchorprop(b, gl, x, y, z, s, rng) {
    const yaw = rng() * TAU, col = '#4a4a56';
    addY(b, LP.cyl6, col, x, y - 0.3, z, 0.18 * s, 3.4 * s, 0.18 * s, 0.15, yaw, 0);
    const [tx, tz] = turn(yaw, 0, Math.sin(0.15) * 3 * s);
    addY(b, LP.box, col, x + tx, y + 2.6 * s, z + tz, 1.6 * s, 0.2 * s, 0.2 * s, 0, yaw, 0);
    addY(b, LP.torus, col, x + tx * 1.15, y + 3.25 * s, z + tz * 1.15, 0.35 * s, 0.35 * s, 2, 0, yaw, 0);
    addY(b, new THREE.TorusGeometry(1, 0.13, 6, 16, Math.PI), col, x, y + 0.3, z, 1.2 * s, 1.2 * s, 1.2 * s, 0, yaw, Math.PI);
    return 0.6 * s;
  },
  shipwreck(b, gl, x, y, z, s, rng) {
    // An old ship lying on its side, broken in the middle.
    const yaw = 0.7, roll = 0.4;
    const wood = '#7a5232', wood2 = '#8a6040', dark = '#4a3220';
    const hull = new THREE.SphereGeometry(1, 18, 10, 0, TAU, Math.PI / 2, Math.PI / 2);
    addY(b, hull, wood, x, y + 2.2, z, 2.8, 2.6, 7.5, 0, yaw, roll);
    // Planks along the hull.
    for (let k = -6; k <= 6; k++) {
      const [ox, oz] = turn(yaw, 0, k * 0.9);
      addY(b, LP.box, k % 2 ? wood2 : dark, x + ox + Math.cos(yaw) * 0.0, y + 2.2, z + oz, 5.4 * Math.sqrt(Math.max(0.1, 1 - (k / 7.5) ** 2)), 0.12, 0.8, 0, yaw, roll);
    }
    // A broken mast and its sail.
    const [mx, mz] = turn(yaw, -0.6, 1.4);
    addY(b, LP.cyl6, wood, x + mx, y + 2, z + mz, 0.22, 7.5, 0.22, 0, yaw, -roll - 0.25);
    addY(b, LP.box, '#d8ccb0', x + mx - 1.2, y + 6, z + mz, 0.05, 3, 2.6, 0.1, yaw, -roll - 0.25);
    addY(b, LP.cyl, wood, x + mx - 2.6, y + 9.4, z + mz, 0.6, 0.5, 0.6, 0, yaw, -roll - 0.25);
    // Portholes glowing.
    for (let k = -2; k <= 2; k++) {
      const [ox, oz] = turn(yaw, 2.4, k * 1.6);
      b.add(LP.ball, '#ffd27a', x + ox, y + 1.4, z + oz, 0.25, 0.25, 0.25, 0, 0, 0, 'glow');
      gl.add(x + ox, y + 1.4, z + oz, '#ffd27a', 2.2);
    }
    // The broken-off stern.
    const [sx, sz] = turn(yaw, 1.5, -9.5);
    addY(b, LP.box, wood, x + sx, y + 1.3, z + sz, 3.2, 2.6, 2.4, 0.2, yaw + 0.5, -0.3, 'flat');
    addY(b, LP.box, dark, x + sx, y + 2.8, z + sz, 3.4, 0.3, 2.6, 0.2, yaw + 0.5, -0.3);
    for (let i = 0; i < 6; i++) b.add(LP.rock, '#6a6070', x + (rng() - 0.5) * 9, y + 0.3, z + (rng() - 0.5) * 9, 0.7 + rng() * 0.6, 0.5, 0.8, rng(), rng(), rng(), 'flat');
    gl.add(x, y + 5, z, '#ffd27a', 9);
    return 4.6;
  },

  // ── Pearl Grotto ─────────────────────────────────────────────────────────
  clam(b, gl, x, y, z, s, rng) {
    const yaw = rng() * TAU, c = pick(rng, ['#a8b8e8', '#c8b0e8', '#b0d0e8']);
    const sz = (0.8 + rng() * 0.4) * s;
    addY(b, LP.hemi, c, x, y + 0.45 * sz, z, 1.0 * sz, 0.45 * sz, 0.9 * sz, Math.PI, yaw, 0);
    // The top shell, hinged at its back edge and open.
    const [hx, hz] = turn(yaw, 0, -0.21 * sz);
    addY(b, LP.hemi, shade(c, 0.1), x + hx, y + 1.03 * sz, z + hz, 1.0 * sz, 0.5 * sz, 0.9 * sz, -0.7, yaw, 0);
    const [px, pz] = turn(yaw, 0, 0.1 * sz);
    b.add(LP.sphere, '#ffffff', x + px, y + 0.62 * sz, z + pz, 0.3 * sz, 0.3 * sz, 0.3 * sz, 0, 0, 0, 'glow');
    gl.add(x + px, y + 0.7 * sz, z + pz, '#f0f0ff', 3 * sz);
    return 0.95 * sz;
  },
  pearlpile(b, gl, x, y, z, s, rng) {
    for (let i = 0; i < 7; i++) {
      const a = rng() * TAU, d = rng() * 0.5;
      b.add(LP.ball, pick(rng, ['#ffffff', '#ffe6f6', '#e6f0ff', '#fff6d8']), x + Math.cos(a) * d, y + 0.15 + (i > 4 ? 0.22 : 0), z + Math.sin(a) * d, 0.18, 0.18, 0.18, 0, 0, 0, 'glow');
    }
    gl.add(x, y + 0.4, z, '#ffffff', 2.4);
    return 0;
  },
  pearlclam(b, gl, x, y, z) {
    b.add(LP.cyl6, '#3a4070', x, y, z, 3.4, 0.6, 3.4, 0, 0, 0, 'flat');
    const c = '#b8c4f0';
    b.add(LP.hemi, c, x, y + 1.9, z, 4.0, 1.8, 3.6, Math.PI, 0.4, 0);
    const [hx, hz] = turn(0.4, 0, -1.36);
    addY(b, LP.hemi, shade(c, 0.12), x + hx, y + 4.72, z + hz, 4.0, 2.0, 3.6, -0.9, 0.4, 0);
    for (let k = 0; k < 9; k++) {
      const a = -1.2 + k * 0.3;
      const [ox, oz] = turn(0.4, Math.sin(a) * 3.8, Math.cos(a) * 3.4);
      b.add(LP.ball, '#e0e6ff', x + ox, y + 1.9, z + oz, 0.25);
    }
    b.add(LP.sphere, '#f4f0ff', x, y + 3.1, z, 1.5, 1.5, 1.5, 0, 0, 0, 'glow');
    gl.add(x, y + 3.1, z, '#b8a8ff', 9);
    gl.add(x, y + 3.1, z, '#e8e0ff', 5);
    return 3.6;
  },

  // ── Twilight Reef ────────────────────────────────────────────────────────
  glowcoral(b, gl, x, y, z, s, rng) {
    const [c, t] = pick(rng, [['#2a5a9a', '#5ff2ff'], ['#3a3a8a', '#b47bff'], ['#1a6a7a', '#7affc8']]);
    coralBranch(b, gl, x, y, z, (1 + rng() * 0.5) * s, rng, c, t, true);
    return 0.4;
  },
  glowanemone(b, gl, x, y, z, s, rng) {
    const [c, t] = pick(rng, [['#2a4a8a', '#5ff2ff'], ['#4a2a8a', '#ff8af0'], ['#1a5a5a', '#7affc8']]);
    anemoneAt(b, gl, x, y, z, (1 + rng() * 0.6) * s, rng, c, t, true);
    return 0.5 * s;
  },
  tubeworm(b, gl, x, y, z, s, rng, th) {
    const hot = th.id === 'vents';
    for (let i = 0; i < 7; i++) {
      const a = rng() * TAU, d = rng() * 0.5 * s, h = (0.8 + rng() * 1.6) * s;
      const tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d, lean = (rng() - 0.5) * 0.3;
      b.add(LP.cyl6, '#f0e8e0', tx, y, tz, 0.07 * s, h, 0.07 * s, lean, 0, lean);
      const tip = hot ? '#ff3a3a' : pick(rng, ['#5ff2ff', '#ff8af0', '#7affc8']);
      b.add(LP.sphere, tip, tx - Math.sin(lean) * h, y + h, tz + Math.sin(lean) * h, 0.13 * s, 0.2 * s, 0.13 * s, 0, 0, 0, hot ? 'toon' : 'glow');
    }
    if (!hot) gl.add(x, y + 1.6, z, '#7affff', 2.5);
    return 0.4 * s;
  },
  glowtree(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#152a50', x, y + 0.5, z, 2.4, 1.2, 2.4, 0.2, 0.4, 0.1, 'flat');
    b.add(LP.taper, '#2a3a7a', x, y + 0.6, z, 0.8, 6, 0.8);
    const tips = ['#5ff2ff', '#7affc8', '#b47bff', '#7ab8ff'];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + rng() * 0.3;
      const h = 3.5 + rng() * 3;
      coralBranch(b, gl, x + Math.cos(a) * 0.4, y + h, z + Math.sin(a) * 0.4, 2.2, rng, '#2a4a9a', tips[i % tips.length], true);
    }
    gl.add(x, y + 8, z, '#5ff2ff', 14);
    return 2.2;
  },

  // ── Jellyfish Dark ───────────────────────────────────────────────────────
  jellyprop(b, gl, x, y, z, s, rng) {
    jellyAt(b, gl, x, y + 3 + rng() * 5, z, (0.6 + rng() * 0.6) * s, pick(rng, ['#ff8af0', '#b08aff', '#8ad8ff', '#ffb0d0']), rng);
    return 0;
  },
  jellyking(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#1c1238', x, y + 0.4, z, 2, 0.9, 2, 0.2, 0.4, 0.1, 'flat');
    jellyAt(b, gl, x, y + 11, z, 4, '#d6a8ff', rng);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      jellyAt(b, gl, x + Math.cos(a) * 6, y + 6 + (i % 3) * 2, z + Math.sin(a) * 6, 1.1, pick(rng, ['#ff8af0', '#8ad8ff', '#ffb0d0']), rng);
    }
    gl.add(x, y + 11, z, '#ff8af0', 18);
    return 2;
  },

  // ── Smoker Vents ─────────────────────────────────────────────────────────
  chimney(b, gl, x, y, z, s, rng) {
    const h = (2.5 + rng() * 3) * s;
    let px = x, pz = z, py = y, r = 0.7 * s;
    for (let k = 0; k < 4; k++) {
      const seg = h / 4;
      b.add(LP.taper, k % 2 ? '#2a2020' : '#3a2a28', px, py, pz, r, seg + 0.1, r, 0, rng(), 0, 'flat', 0.15);
      py += seg; px += (rng() - 0.5) * 0.25; pz += (rng() - 0.5) * 0.25; r *= 0.8;
    }
    b.add(LP.disc, '#ff7a2a', px, py + 0.02, pz, r * 0.7, 1, r * 0.7, 0, 0, 0, 'glow');
    for (let k = 0; k < 4; k++) {
      const r2 = (0.5 + k * 0.18) * s;
      b.add(LP.sphere, k % 2 ? '#3a3434' : '#4a4444', px + (rng() - 0.5) * 0.6, py + 0.6 + k * 0.7, pz + (rng() - 0.5) * 0.6, r2, r2, r2, 0, 0, 0, 'flat');
    }
    for (let k = 0; k < 3; k++) {
      const a = rng() * TAU;
      b.add(LP.box, '#ff7a2a', x + Math.cos(a) * 0.6 * s, y + 0.5, z + Math.sin(a) * 0.6 * s, 0.08, 0.9, 0.08, 0, a, 0.3, 'glow');
    }
    gl.add(x, y + 0.6, z, '#ff6a1a', 3 * s);
    return 0.8 * s;
  },
  bigsmoker(b, gl, x, y, z, s, rng) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      PROPS.chimney(b, gl, x + Math.cos(a) * 1.6, y, z + Math.sin(a) * 1.6, 2.6 - i * 0.3, rng);
    }
    b.add(LP.disc, '#ff8a2a', x, y + 0.05, z, 3.6, 1, 3.6, 0, 0, 0, 'glow');
    b.add(LP.disc, '#ffd23f', x, y + 0.07, z, 2.2, 1, 2.2, 0, 0, 0, 'glow');
    gl.add(x, y + 2, z, '#ff7a2a', 16);
    return 3.8;
  },

  // ── The Sunken Crown ─────────────────────────────────────────────────────
  column(b, gl, x, y, z, s, rng) {
    if (rng() < 0.25) {
      // Fallen over.
      const yaw = rng() * TAU;
      addY(b, LP.cyl, '#eeeae2', x, y + 0.4 * s, z, 0.4 * s, 3.6 * s, 0.4 * s, Math.PI / 2, yaw, 0, 'flat');
      return 0.6 * s;
    }
    column(b, x, y, z, s, rng, rng() < 0.6);
    return 0.6 * s;
  },
  statue(b, gl, x, y, z, s, rng) {
    const m = '#e8e4dc', yaw = rng() * TAU;
    b.add(LP.cyl6, '#c8c4bc', x, y, z, 0.9 * s, 1.0 * s, 0.9 * s, 0, 0, 0, 'flat');
    b.add(LP.sphere, m, x, y + 1.9 * s, z, 0.55 * s, 0.8 * s, 0.5 * s);
    b.add(LP.sphere, m, x, y + 2.95 * s, z, 0.36 * s);
    // A curling fish tail.
    const [tx, tz] = turn(yaw, 0, -0.5 * s);
    addY(b, LP.cone, m, x + tx, y + 1.1 * s, z + tz, 0.3 * s, 0.9 * s, 0.25 * s, -2.2, yaw, 0);
    // A golden trident.
    const [hx, hz] = turn(yaw, 0.6 * s, 0.2 * s);
    b.add(LP.cyl6, '#ffd23f', x + hx, y + 1.0 * s, z + hz, 0.05 * s, 3.0 * s, 0.05 * s);
    for (const k of [-1, 0, 1]) {
      const [kx, kz] = turn(yaw, k * 0.2 * s, 0);
      b.add(LP.cone6, '#ffd23f', x + hx + kx, y + 3.9 * s, z + hz + kz, 0.06 * s, 0.4 * s, 0.06 * s, 0, 0, 0, 'glow');
    }
    b.add(LP.sphere, '#ffd23f', x, y + 3.3 * s, z, 0.32 * s, 0.1 * s, 0.32 * s, 0, 0, 0, 'glow');
    return 1.0 * s;
  },
  palace(b, gl, x, y, z, s, rng) {
    // A round drowned temple: steps, a ring of columns, a golden dome.
    b.add(LP.cyl, '#c8c4bc', x, y - 0.2, z, 7.2, 0.5, 7.2, 0, 0, 0, 'flat');
    b.add(LP.cyl, '#d8d4cc', x, y + 0.3, z, 6.4, 0.4, 6.4, 0, 0, 0, 'flat');
    b.add(LP.cyl, '#e8e4dc', x, y + 0.7, z, 5.6, 0.3, 5.6, 0, 0, 0, 'flat');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      column(b, x + Math.cos(a) * 4.8, y + 1.0, z + Math.sin(a) * 4.8, 1.2, rng, i === 3 || i === 7);
    }
    b.add(new THREE.TorusGeometry(1, 0.06, 6, 40), '#ffd23f', x, y + 6.8, z, 4.9, 4.9, 4.0, Math.PI / 2, 0, 0, 'glow');
    b.add(LP.cyl, '#e0dcd4', x, y + 6.4, z, 5.4, 0.5, 5.4, 0, 0, 0, 'flat');
    b.add(LP.hemi, '#ffd23f', x, y + 6.9, z, 4.2, 3.2, 4.2);
    b.add(LP.cone6, '#ffd23f', x, y + 10, z, 0.3, 1.6, 0.3, 0, 0, 0, 'glow');
    // A throne inside.
    b.add(LP.box, '#3a7aa8', x, y + 1.5, z - 1.2, 1.6, 1.6, 0.8, 0, 0, 0, 'flat');
    b.add(LP.box, '#3a7aa8', x, y + 2.6, z - 1.5, 1.6, 2.4, 0.3, 0, 0, 0, 'flat');
    gl.add(x, y + 3, z, '#ffe27a', 12);
    return 6.2;
  },
});

Object.assign(RIMS, {
  shellrim(b, gl, x, y, z, s, rng) {
    if (rng() < 0.45) seashell(b, x, y, z, (0.7 + rng() * 0.6) * s, rng() * TAU, pick(rng, ['#ffd6e0', '#fff0e0', '#ffc8a8']));
    else b.add(LP.rock, pick(rng, ['#e8d0a8', '#d8c098', '#f0dcc0']), x, y + 0.3 * s, z, 0.85 * s, 0.6 * s, 0.8 * s, rng(), rng(), rng(), 'flat');
  },
  kelprim(b, gl, x, y, z, s, rng) {
    if (rng() < 0.4) kelpStrand(b, gl, x, y, z, 2 + rng() * 3, rng);
    else b.add(LP.rock, pick(rng, ['#6a7a50', '#5a6a44']), x, y + 0.35 * s, z, 0.9 * s, 0.7 * s, 0.85 * s, rng(), rng(), rng(), 'flat');
  },
  coralrim(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#ff7a9a', '#ffa64a', '#c87aff', '#5ad8c8', '#ffe066']);
    if (rng() < 0.5) b.add(LP.hemi, c, x, y - 0.05, z, 0.8 * s, 0.6 * s, 0.8 * s);
    else coralBranch(b, null, x, y, z, 0.8 * s, rng, c, shade(c, 0.4), false);
  },
  planks(b, gl, x, y, z, s, rng) {
    if (rng() < 0.5) b.add(LP.box, pick(rng, ['#7a5232', '#8a6040', '#6a4a2a']), x, y + 0.5 * s, z, 0.3, (0.8 + rng() * 0.9) * s, 0.12, (rng() - 0.5) * 0.5, rng() * TAU, (rng() - 0.5) * 0.5);
    else b.add(LP.rock, '#6a6070', x, y + 0.35 * s, z, 0.9 * s, 0.6 * s, 0.85 * s, rng(), rng(), rng(), 'flat');
  },
  glowrim(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#152a50', x, y + 0.35 * s, z, 0.85 * s, 0.65 * s, 0.8 * s, rng(), rng(), rng(), 'flat');
    if (rng() < 0.35) {
      const c = pick(rng, ['#5ff2ff', '#7affc8', '#b47bff']);
      b.add(LP.ball, c, x, y + 0.8 * s, z, 0.14, 0.14, 0.14, 0, 0, 0, 'glow');
      if (rng() < 0.5) gl.add(x, y + 0.8 * s, z, c, 1.6);
    }
  },
  darkrocks(b, gl, x, y, z, s, rng) {
    b.add(LP.rock2, pick(rng, ['#2a1c4a', '#1c1238', '#341f5a']), x, y + 0.4 * s, z, 0.9 * s, 0.75 * s, 0.85 * s, rng(), rng(), rng(), 'flat');
    if (rng() < 0.25) { b.add(LP.ball, '#ff8af0', x, y + 0.95 * s, z, 0.1, 0.1, 0.1, 0, 0, 0, 'glow'); gl.add(x, y + 0.95 * s, z, '#ff8af0', 1.4); }
  },
  columns(b, gl, x, y, z, s, rng) {
    if (rng() < 0.4) column(b, x, y, z, 0.5 * s, rng, true);
    else b.add(LP.rock, pick(rng, ['#c8c4bc', '#d8d4cc', '#2a3a5a']), x, y + 0.3 * s, z, 0.8 * s, 0.55 * s, 0.75 * s, rng(), rng(), rng(), 'flat');
  },
});

Object.assign(DECOR_EXTRA, {
  shellbit(b, gl, x, y, z, rng, c) {
    if (rng() < 0.5) b.add(LP.sphere, c, x, y + 0.03, z, 0.12, 0.05, 0.1, 0, rng() * TAU, 0);
    else b.add(LP.cone6, c, x, y, z, 0.06, 0.16, 0.06, 1.3, rng() * TAU, 0);
  },
  seagrass(b, gl, x, y, z, rng, c) {
    for (let i = 0; i < 3; i++) addY(b, LP.cone6, c, x + (rng() - 0.5) * 0.15, y, z + (rng() - 0.5) * 0.15, 0.04, 0.35 + rng() * 0.35, 0.015, 0.2 + rng() * 0.3, rng() * TAU, 0);
  },
  coralbit(b, gl, x, y, z, rng, c) {
    for (let i = 0; i < 3; i++) b.add(LP.ball, c, x + (rng() - 0.5) * 0.2, y + 0.05 + rng() * 0.08, z + (rng() - 0.5) * 0.2, 0.06 + rng() * 0.04);
  },
  pearlbit(b, gl, x, y, z, rng, c) {
    b.add(LP.ball, c, x, y + 0.05, z, 0.06, 0.06, 0.06, 0, 0, 0, 'glow');
    if (rng() < 0.1) gl.add(x, y + 0.1, z, c, 0.6);
  },
});

// Under the islands: seaweed, ropes, glowing strands.
Object.assign(HANGING_EXTRA, {
  shells(b, gl, realm, x, y, z, rng) { const len = 1 + rng() * 3; b.add(LP.cyl6, '#6aa84a', x, y - len, z, 0.06, len, 0.06); b.add(LP.ball, '#8ac85a', x, y - len, z, 0.18); },
  kelp(b, gl, realm, x, y, z, rng) { const len = 2 + rng() * 5; b.add(LP.cyl6, '#6a8a3a', x, y - len, z, 0.07, len, 0.07); b.add(LP.ball, '#c8b84a', x, y - len, z, 0.2); },
  reef(b, gl, realm, x, y, z, rng) { b.add(LP.cone6, pick(rng, ['#ff7a9a', '#ffa64a', '#c87aff']), x, y + 0.2, z, 0.35, 1 + rng() * 2, 0.35, Math.PI, 0, 0); },
  wreck(b, gl, realm, x, y, z, rng) {
    const len = 1.5 + rng() * 3;
    b.add(LP.cyl6, '#8a7050', x, y - len, z, 0.04, len, 0.04);
    if (rng() < 0.4) { b.add(LP.ball, '#ffd27a', x, y - len, z, 0.2, 0.2, 0.2, 0, 0, 0, 'glow'); gl.add(x, y - len, z, '#ffd27a', 2); }
  },
  pearl(b, gl, realm, x, y, z, rng) { const len = 1.5 + rng() * 3; b.add(G.crystal(), '#e6f0ff', x, y + 0.2, z, 0.3, len, 0.3, Math.PI, 0, 0, 'glow'); gl.add(x, y - len * 0.5, z, '#f0f0ff', 2.5); },
  twilight(b, gl, realm, x, y, z, rng) {
    const len = 2 + rng() * 4, c = pick(rng, ['#5ff2ff', '#7affc8', '#b47bff']);
    b.add(LP.cyl6, c, x, y - len, z, 0.04, len, 0.04, 0, 0, 0, 'glow');
    b.add(LP.ball, c, x, y - len, z, 0.16, 0.16, 0.16, 0, 0, 0, 'glow');
    if (rng() < 0.5) gl.add(x, y - len, z, c, 1.8);
  },
  jellies(b, gl, realm, x, y, z, rng) {
    const len = 2 + rng() * 4, c = pick(rng, ['#ff8af0', '#b08aff']);
    for (let k = 0; k < 3; k++) b.add(LP.cyl6, c, x + (k - 1) * 0.15, y - len, z, 0.03, len, 0.03, 0, 0, 0, 'glow');
    if (rng() < 0.4) gl.add(x, y - len, z, c, 1.6);
  },
  vents(b, gl, realm, x, y, z, rng) {
    const len = 1.5 + rng() * 3;
    b.add(LP.cone6, '#2a1a1a', x, y + 0.2, z, 0.4, len * 0.7, 0.4, Math.PI, 0, 0, 'flat');
    if (rng() < 0.4) { b.add(LP.ball, '#ff8a2a', x, y - len * 0.7, z, 0.15, 0.25, 0.15, 0, 0, 0, 'glow'); gl.add(x, y - len * 0.7, z, '#ff7a2a', 2); }
  },
  crown(b, gl, realm, x, y, z, rng) {
    const len = 1.5 + rng() * 3;
    b.add(LP.cone6, '#1a2a4a', x, y + 0.2, z, 0.4, len, 0.4, Math.PI, 0, 0, 'flat');
    if (rng() < 0.35) { b.add(LP.ball, '#ffe27a', x, y - len, z, 0.18, 0.18, 0.18, 0, 0, 0, 'glow'); gl.add(x, y - len, z, '#ffe27a', 2); }
  },
});

// ── The sea round the Sunken Deep ──────────────────────────────────────────

const WALL_R = 250;

export function seaBackdrop(hollow, root, ls) {
  const ox = ls[0].ox;
  const H = 13;
  // Looking up: bright water near the surface, deep blue round the sides.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color('#c8faff') }, mid: { value: new THREE.Color('#1a6aa0') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(mid, top, pow(h, 1.6)), 1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.position.x = ox;
  sky.renderOrder = -10;
  root.add(sky);

  // The surface of the sea far overhead, rippling.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, 256, 256);
  const rng = mulberry32(99);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 46; i++) {
    const x = rng() * 256, y = rng() * 256, r = 10 + rng() * 26;
    g.beginPath();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * TAU;
      const rr = r * (0.75 + 0.25 * Math.sin(a * 3 + i));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  }
  const ripples = new THREE.CanvasTexture(c);
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.repeat.set(5, 5);
  const surf = new THREE.Mesh(new THREE.CircleGeometry(WALL_R * 1.4, 64), new THREE.MeshBasicMaterial({ map: ripples, color: '#e8ffff', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  surf.rotation.x = Math.PI / 2;
  surf.position.set(ox, 92, 0);
  root.add(surf);
  const sun = glowSprite('#fffbe0', 260, 0.55);
  sun.material.fog = false;
  sun.position.set(ox - 60, 200, -40);
  root.add(sun);

  // The wall: sandy at the top, then reef, then dark rock with things glowing.
  const segs = 120, rows = 64, top = 75, bottom = -260;
  const geo = new THREE.CylinderGeometry(WALL_R, WALL_R, top - bottom, segs, rows, true);
  geo.translate(0, (top + bottom) / 2, 0);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cc = new THREE.Color(), c2 = new THREE.Color();
  const cliffs = REALMS.slice(PER_WORLD, PER_WORLD * 2).map((r) => new THREE.Color(r.cliff));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const th = Math.atan2(z, x);
    const bump = 1 + 0.04 * Math.sin(th * 19 + y * 0.07) + 0.03 * Math.sin(th * 47 - y * 0.13) + 0.02 * Math.sin(y * 0.4 + th * 7);
    pos.setX(i, x * bump + ox);
    pos.setZ(i, z * bump);
    const d = clamp(-y / H, 0, 8.9);
    const a = Math.floor(d), f = d - a;
    cc.copy(cliffs[a]).lerp(cliffs[Math.min(8, a + 1)], f);
    const band = 0.84 + 0.1 * Math.sin(y * 0.7 + Math.sin(th * 4) * 2) + 0.06 * Math.sin(y * 2.3);
    cc.multiplyScalar(band * (0.6 + 0.4 * clamp(1 + y / 160, 0.25, 1)));
    if (y > top - 6) c2.set('#e8d0a0'), cc.lerp(c2, 0.7);
    col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  root.add(new THREE.Mesh(geo.toNonIndexed(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  // Things glowing in the wall, more of them deeper down.
  const gs = new GlowSet();
  for (let i = 0; i < 480; i++) {
    const y = -6 - Math.pow(rng(), 0.6) * 240;
    const th = rng() * TAU;
    const r = WALL_R * 0.98;
    const realm = REALMS[PER_WORLD + Math.min(8, Math.round(clamp(-y / H, 0, 8)))];
    gs.add(ox + Math.cos(th) * r, y, Math.sin(th) * r, realm.glow, 4 + rng() * 6);
  }
  gs.build(root);

  // A teal glow far below.
  const c3 = document.createElement('canvas');
  c3.width = c3.height = 256;
  const g3 = c3.getContext('2d');
  const grd = g3.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(200,255,250,0.9)');
  grd.addColorStop(0.3, 'rgba(60,200,220,0.5)');
  grd.addColorStop(1, 'rgba(10,40,90,0)');
  g3.fillStyle = grd;
  g3.fillRect(0, 0, 256, 256);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  deep.rotation.x = -Math.PI / 2;
  deep.position.set(ox, -230, 0);
  root.add(deep);

  // Sunbeams slanting down through the water.
  const bc = document.createElement('canvas');
  bc.width = 4; bc.height = 128;
  const bg = bc.getContext('2d');
  const bgrd = bg.createLinearGradient(0, 0, 0, 128);
  bgrd.addColorStop(0, 'rgba(255,255,255,0.9)');
  bgrd.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  bgrd.addColorStop(1, 'rgba(255,255,255,0)');
  bg.fillStyle = bgrd;
  bg.fillRect(0, 0, 4, 128);
  const beamTex = new THREE.CanvasTexture(bc);
  const beams = [];
  for (let i = 0; i < 14; i++) {
    const a = rng() * TAU, r = 30 + rng() * 170, len = 150 + rng() * 120;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(4 + rng() * 6, 10 + rng() * 12, len, 12, 1, true).translate(0, -len / 2, 0), new THREE.MeshBasicMaterial({ map: beamTex, color: '#d8fbff', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    m.position.set(ox + Math.cos(a) * r, 88, Math.sin(a) * r);
    m.rotation.set(0.18, 0, 0.12);
    m.userData.ph = rng() * TAU;
    root.add(m);
    beams.push(m);
  }

  // Shoals of little fish circling the pit.
  const bodyGeo = new THREE.SphereGeometry(1, 8, 6);
  const tailGeo = new THREE.ConeGeometry(1, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, -1.2);
  const shoals = [];
  const fishCols = [['#ffd23f', '#ff9a2e'], ['#5ad8ff', '#2a8ad8'], ['#ff8ab0', '#ff5a8a'], ['#c8ffef', '#5ad8c8'], ['#b08aff', '#7a5ad8']];
  fishCols.forEach(([body, tail], k) => {
    const N = 34;
    const mb = new THREE.InstancedMesh(bodyGeo, toon(body), N);
    const mt = new THREE.InstancedMesh(tailGeo, toon(tail), N);
    mb.frustumCulled = mt.frustumCulled = false;
    root.add(mb, mt);
    const fish = Array.from({ length: N }, () => ({ dx: (rng() - 0.5) * 9, dy: (rng() - 0.5) * 5, dz: (rng() - 0.5) * 9, ph: rng() * TAU, s: 0.7 + rng() * 0.5 }));
    shoals.push({ mb, mt, fish, R: 60 + k * 32, y: -8 - k * 24, w: (k % 2 ? -1 : 1) * (0.05 + rng() * 0.03), a0: rng() * TAU });
  });
  const obj = new THREE.Object3D();
  hollow.animated.push((t) => {
    if (!root.visible) return;
    ripples.offset.set(Math.sin(t * 0.05) * 0.3, t * 0.02);
    for (const m of beams) m.material.opacity = 0.07 + 0.04 * Math.sin(t * 0.5 + m.userData.ph);
    for (const sh of shoals) {
      const a = sh.a0 + t * sh.w;
      const cx = ox + Math.cos(a) * sh.R, cz = Math.sin(a) * sh.R;
      const yaw = Math.atan2(-Math.sin(a) * sh.w, Math.cos(a) * sh.w);
      sh.fish.forEach((f, i) => {
        const wig = Math.sin(t * 6 + f.ph);
        obj.position.set(cx + f.dx + Math.sin(t * 0.7 + f.ph) * 0.8, sh.y + f.dy + Math.sin(t * 0.9 + f.ph) * 0.5, cz + f.dz);
        obj.rotation.set(0, yaw + wig * 0.15, 0);
        obj.scale.set(0.18 * f.s, 0.28 * f.s, 0.5 * f.s);
        obj.updateMatrix();
        sh.mb.setMatrixAt(i, obj.matrix);
        obj.rotation.y = yaw - wig * 0.35;
        obj.updateMatrix();
        sh.mt.setMatrixAt(i, obj.matrix);
      });
      sh.mb.instanceMatrix.needsUpdate = true;
      sh.mt.instanceMatrix.needsUpdate = true;
    }
  });
}

// Over the drowned palace at the bottom: a giant pearl, slowly turning gold
// rings, and a fountain of bubbles.
export function palaceCrown(hollow, group, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y + 13, z);
  group.add(g);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 20), glow('#ffffff'));
  g.add(pearl);
  const halo = glowSprite('#ffe8ff', 14, 0.5);
  g.add(halo);
  const rings = ['#ffd23f', '#5ae0ff', '#ffd23f'].map((c, i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + i * 0.7, 0.08, 8, 80), glow(c, 0.9));
    r.rotation.x = Math.PI / 2 + (i - 1) * 0.45;
    g.add(r);
    return r;
  });
  hollow.animated.push((t) => {
    g.position.y = y + 13 + Math.sin(t * 0.8) * 0.5;
    rings.forEach((r, i) => { r.rotation.z = t * (0.3 + i * 0.15) * (i % 2 ? -1 : 1); });
    halo.material.opacity = 0.42 + Math.sin(t * 1.4) * 0.08;
  });
}
