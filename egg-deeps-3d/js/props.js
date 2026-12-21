// Scenery for the Hollow's nine realms (the Sunken Deep's is in sea.js).
// Every prop is baked into its realm's merged meshes through a Baker (see
// toon.js), so a realm full of trees and crystals still draws in three calls.
// A prop returns the radius of the circle the player bumps into, or 0 if you
// can walk through it.

import * as THREE from '../vendor/three.module.js';
import { G } from './toon.js';

const TAU = Math.PI * 2;

function shade(hex, k) {
  const c = new THREE.Color(hex);
  return '#' + (k > 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString();
}
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// Low-poly geometry for scenery (fewer triangles than the character set).
const LP = {
  sphere: new THREE.SphereGeometry(1, 12, 9),
  ball: new THREE.SphereGeometry(1, 8, 6),
  hemi: new THREE.SphereGeometry(1, 14, 6, 0, TAU, 0, Math.PI / 2),
  cone: new THREE.ConeGeometry(1, 1, 9).translate(0, 0.5, 0),
  cone6: new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0),
  taper: new THREE.CylinderGeometry(0.62, 1, 1, 9).translate(0, 0.5, 0),
  rock: new THREE.DodecahedronGeometry(1, 0),
  rock2: new THREE.IcosahedronGeometry(1, 0),
  box: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.12, 6, 18),
  arc: new THREE.TorusGeometry(1, 0.09, 6, 16, Math.PI),
  disc: new THREE.CylinderGeometry(1, 1, 0.06, 20),
};

function crystal(b, gl, x, y, z, r, h, rx, rz, color, glowIt = true) {
  b.add(G.crystal(), color, x, y, z, r, h, r, rx, 0, rz, glowIt ? 'glow' : 'flat');
  if (glowIt && gl) gl.add(x + Math.sin(rz) * -h * 0.5, y + h * 0.6, z + Math.sin(rx) * h * 0.5, color, h * 1.6);
}

export const PROPS = {
  // ── Sunny Shelf ──────────────────────────────────────────────────────────
  tree(b, gl, x, y, z, s, rng, th) {
    const h = 2.2 * s;
    b.add(LP.taper, '#8a5a3a', x, y, z, 0.32 * s, h, 0.32 * s);
    const greens = ['#5fbf4a', '#6fcf52', '#4fae46', '#7ad65a'];
    for (let i = 0; i < 4; i++) {
      const a = rng() * TAU, d = i ? 0.8 * s : 0;
      b.add(LP.sphere, pick(rng, greens), x + Math.cos(a) * d, y + h + (i ? 0.2 : 0.9) * s, z + Math.sin(a) * d, (1.45 - i * 0.12) * s);
    }
    if (rng() < 0.5) for (let i = 0; i < 4; i++) b.add(LP.ball, '#ff6a6a', x + (rng() - 0.5) * 2.4 * s, y + h + rng() * 1.6 * s, z + (rng() - 0.5) * 2.4 * s, 0.14 * s);
    return 0.55 * s;
  },
  bush(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#5cb84a', '#69c454', '#4ea644']);
    b.add(LP.sphere, c, x, y + 0.45 * s, z, 0.85 * s, 0.7 * s, 0.85 * s);
    b.add(LP.sphere, shade(c, 0.1), x + 0.55 * s, y + 0.35 * s, z + 0.2 * s, 0.55 * s);
    b.add(LP.sphere, shade(c, -0.08), x - 0.5 * s, y + 0.3 * s, z - 0.25 * s, 0.6 * s, 0.5 * s, 0.6 * s);
    if (rng() < 0.6) for (let i = 0; i < 5; i++) b.add(LP.ball, pick(rng, ['#ffffff', '#ffd6e6', '#fff07a']), x + (rng() - 0.5) * 1.6 * s, y + (0.5 + rng() * 0.5) * s, z + (rng() - 0.5) * 1.6 * s, 0.09 * s);
    return 0.9 * s;
  },
  rock(b, gl, x, y, z, s, rng, th) {
    const c = th.rockColor || '#9a9a9e';
    b.add(LP.rock, c, x, y + 0.35 * s, z, 0.9 * s, 0.7 * s, 0.8 * s, rng(), rng() * TAU, rng(), 'flat', 0.12);
    if (rng() < 0.5) b.add(LP.rock, shade(c, -0.1), x + 0.8 * s, y + 0.2 * s, z + 0.3 * s, 0.45 * s, 0.4 * s, 0.4 * s, rng(), rng(), rng(), 'flat');
    return 0.9 * s;
  },
  sunflower(b, gl, x, y, z, s, rng) {
    const h = 1.6 * s;
    b.add(LP.cyl6, '#4f9a3c', x, y, z, 0.05 * s, h, 0.05 * s);
    b.add(LP.sphere, '#5fb84a', x + 0.18 * s, y + h * 0.5, z, 0.2 * s, 0.06 * s, 0.12 * s, 0, 0, 0.5);
    b.add(LP.disc, '#ffcf2e', x, y + h, z + 0.05 * s, 0.42 * s, 1, 0.42 * s, 1.25);
    b.add(LP.disc, '#7a4a1a', x, y + h + 0.03 * s, z + 0.09 * s, 0.2 * s, 1.6, 0.2 * s, 1.25);
    return 0.25 * s;
  },
  flowerbed(b, gl, x, y, z, s, rng, th) {
    for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, d = rng() * 1.3 * s;
      const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d, h = (0.35 + rng() * 0.25) * s;
      b.add(LP.cyl6, '#4f9a3c', fx, y, fz, 0.025, h, 0.025);
      b.add(LP.ball, pick(rng, th.decor.colors), fx, y + h, fz, 0.13 * s, 0.09 * s, 0.13 * s);
    }
    return 0;
  },
  oak(b, gl, x, y, z, s, rng) {
    b.add(LP.taper, '#7a4a2a', x, y, z, 1.4, 7, 1.4);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      b.add(LP.cyl6, '#7a4a2a', x + Math.cos(a) * 1.2, y, z + Math.sin(a) * 1.2, 0.45, 1.0, 0.45, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    const greens = ['#5fbf4a', '#6fcf52', '#4fae46', '#7ad65a', '#58b84c'];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rng(), d = i ? 3 : 0;
      b.add(LP.sphere, pick(rng, greens), x + Math.cos(a) * d, y + 8 + (i ? rng() * 1.5 : 2.5), z + Math.sin(a) * d, i ? 2.8 : 3.6);
    }
    // A swing.
    b.add(LP.cyl6, '#c9a46a', x + 2.6, y + 1.2, z + 0.6, 0.04, 5.4, 0.04);
    b.add(LP.cyl6, '#c9a46a', x + 2.6, y + 1.2, z - 0.6, 0.04, 5.4, 0.04);
    b.add(LP.box, '#a0683a', x + 2.6, y + 1.15, z, 0.5, 0.1, 1.5);
    b.add(LP.cyl6, '#7a4a2a', x + 2.6, y + 6.55, z, 0.25, 3.2, 0.25, Math.PI / 2);
    return 1.8;
  },

  // ── Whispering Woods ─────────────────────────────────────────────────────
  pine(b, gl, x, y, z, s, rng, th, snowy = false) {
    const h = (5 + rng() * 3) * s;
    b.add(LP.cyl6, '#6a4a32', x, y, z, 0.28 * s, h * 0.35, 0.28 * s);
    const g = snowy ? ['#3f7a5a', '#4a8a64'] : ['#2f7a3c', '#3a8a44', '#2a6e36'];
    for (let i = 0; i < 4; i++) {
      const r = (1.9 - i * 0.38) * s;
      const yy = y + h * (0.22 + i * 0.19);
      b.add(LP.cone, pick(rng, g), x, yy, z, r, h * 0.36, r, 0, rng() * TAU, 0, 'flat');
      if (snowy) b.add(LP.cone, '#f4faff', x, yy + h * 0.2, z, r * 0.62, h * 0.17, r * 0.62, 0, rng() * TAU, 0, 'flat');
    }
    return 0.5 * s;
  },
  stump(b, gl, x, y, z, s) {
    b.add(LP.cyl, '#7a5236', x, y, z, 0.6 * s, 0.6 * s, 0.6 * s);
    b.add(LP.disc, '#d8b27a', x, y + 0.6 * s, z, 0.55 * s, 1, 0.55 * s);
    b.add(LP.hemi, '#e8405a', x + 0.3 * s, y + 0.6 * s, z + 0.1 * s, 0.18 * s, 0.12 * s, 0.18 * s);
    return 0.65 * s;
  },
  log(b, gl, x, y, z, s, rng) {
    const r = rng() * TAU;
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 3.2, 10), '#7a5236', x, y + 0.4 * s, z, s, s, s, 0, r, Math.PI / 2);
    b.add(LP.ball, '#5fa848', x, y + 0.85 * s, z, 0.3 * s, 0.15 * s, 0.3 * s);
    return 1.1 * s;
  },
  toadstool(b, gl, x, y, z, s, rng) {
    for (let i = 0; i < 3; i++) {
      const fx = x + (rng() - 0.5) * 1.2, fz = z + (rng() - 0.5) * 1.2, h = (0.25 + rng() * 0.25) * s;
      b.add(LP.cyl6, '#fff0dc', fx, y, fz, 0.06 * s, h, 0.06 * s);
      b.add(LP.hemi, '#e8405a', fx, y + h, fz, 0.22 * s, 0.15 * s, 0.22 * s);
    }
    return 0;
  },
  bigpine(b, gl, x, y, z, s, rng) {
    b.add(LP.taper, '#6a4a32', x, y, z, 1.3, 9, 1.3);
    for (let i = 0; i < 6; i++) {
      const r = 6.2 - i * 0.95;
      b.add(LP.cone, i % 2 ? '#2f7a3c' : '#358a42', x, y + 3 + i * 2.6, z, r, 5.2, r, 0, i, 0, 'flat');
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      gl.add(x + Math.cos(a) * 4.5, y + 4 + (i % 3) * 3, z + Math.sin(a) * 4.5, '#e2ff7a', 1.4);
    }
    gl.add(x, y + 19.5, z, '#fff4a0', 3);
    b.add(G.star(), '#fff07a', x, y + 19.5, z, 0.8, 0.8, 0.8, 0, 0, 0, 'glow');
    return 1.6;
  },

  // ── Toadstool Hollow ─────────────────────────────────────────────────────
  bigshroom(b, gl, x, y, z, s, rng, th) {
    const h = (2.6 + rng() * 2.4) * s;
    const caps = ['#e8405a', '#a46aff', '#4fb0ff', '#ff8a3a', '#ff6ad0'];
    const cap = pick(rng, caps);
    const tilt = (rng() - 0.5) * 0.3;
    b.add(LP.taper, '#f4e6d0', x, y, z, 0.42 * s, h, 0.42 * s, tilt, 0, tilt);
    const r = (1.6 + rng() * 0.8) * s;
    const cx = x + Math.sin(tilt) * h, cz = z - Math.sin(tilt) * h * 0;
    b.add(LP.disc, '#ffe6f0', cx, y + h - 0.05, cz, r * 0.92, 1, r * 0.92);
    b.add(LP.hemi, cap, cx, y + h, cz, r, r * 0.6, r);
    for (let i = 0; i < 6; i++) {
      const a = rng() * TAU, e = 0.3 + rng() * 0.9;
      b.add(LP.ball, '#ffffff', cx + Math.cos(a) * Math.cos(e) * r, y + h + Math.sin(e) * r * 0.6, cz + Math.sin(a) * Math.cos(e) * r, 0.16 * s, 0.08 * s, 0.16 * s, 0, 0, 0, 'glow');
    }
    gl.add(cx, y + h - 0.4, cz, cap, r * 2.4);
    return 0.55 * s;
  },
  shroomcluster(b, gl, x, y, z, s, rng, th) {
    for (let i = 0; i < 5; i++) {
      const fx = x + (rng() - 0.5) * 1.6, fz = z + (rng() - 0.5) * 1.6, h = (0.3 + rng() * 0.5) * s;
      const c = pick(rng, th.decor.colors);
      b.add(LP.cyl6, '#f4e6d0', fx, y, fz, 0.07 * s, h, 0.07 * s);
      b.add(LP.hemi, c, fx, y + h, fz, 0.26 * s, 0.18 * s, 0.26 * s, 0, 0, 0, 'glow');
      if (i < 2) gl.add(fx, y + h, fz, c, 1.2 * s);
    }
    return 0;
  },
  puffball(b, gl, x, y, z, s, rng) {
    b.add(LP.sphere, '#f6e6d6', x, y + 0.6 * s, z, 0.75 * s, 0.65 * s, 0.75 * s);
    for (let i = 0; i < 8; i++) {
      const a = rng() * TAU, e = rng() * 1.2;
      b.add(LP.ball, '#d8b8a0', x + Math.cos(a) * Math.cos(e) * 0.74 * s, y + 0.6 * s + Math.sin(e) * 0.64 * s, z + Math.sin(a) * Math.cos(e) * 0.74 * s, 0.07 * s);
    }
    return 0.75 * s;
  },
  grandshroom(b, gl, x, y, z, s, rng) {
    b.add(LP.taper, '#f4e6d0', x, y, z, 1.6, 11, 1.6);
    b.add(LP.torus, '#e6d4b8', x, y + 7, z, 1.6, 1.6, 2.2, Math.PI / 2);
    b.add(LP.disc, '#ffe0f0', x, y + 10.9, z, 7.2, 1, 7.2);
    b.add(LP.hemi, '#c050ff', x, y + 11, z, 7.8, 4.4, 7.8);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + rng() * 0.3, e = 0.2 + rng() * 1.1;
      const px = x + Math.cos(a) * Math.cos(e) * 7.8, py = y + 11 + Math.sin(e) * 4.4, pz = z + Math.sin(a) * Math.cos(e) * 7.8;
      b.add(LP.ball, '#ffe6ff', px, py, pz, 0.7, 0.35, 0.7, 0, 0, 0, 'glow');
      gl.add(px, py, pz, '#ffb0ff', 3);
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      gl.add(x + Math.cos(a) * 5, y + 10.4, z + Math.sin(a) * 5, '#7ef9ff', 3.2);
    }
    return 1.9;
  },

  // ── Rumble Ledge ─────────────────────────────────────────────────────────
  mesa(b, gl, x, y, z, s, rng, th) {
    const layers = ['#c46a3a', '#d8864a', '#b85a32', '#e09a5a'];
    let yy = y, r = (1.6 + rng() * 0.8) * s;
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const h = (1 + rng() * 1.2) * s;
      b.add(LP.taper, layers[i % layers.length], x, yy, z, r, h, r * (0.9 + rng() * 0.2), 0, rng() * TAU, 0, 'flat', 0.08);
      yy += h;
      r *= 0.82;
    }
    return 1.7 * s;
  },
  boulder(b, gl, x, y, z, s, rng) {
    b.add(LP.rock2, pick(rng, ['#c47a4a', '#b46a3a', '#a86040']), x, y + 0.6 * s, z, 1.1 * s, 0.85 * s, 1 * s, rng(), rng() * TAU, rng(), 'flat', 0.12);
    return 1.0 * s;
  },
  cactus(b, gl, x, y, z, s, rng) {
    const h = (1.6 + rng()) * s;
    b.add(LP.cyl, '#5aa84a', x, y, z, 0.3 * s, h, 0.3 * s);
    b.add(LP.ball, '#5aa84a', x, y + h, z, 0.3 * s);
    for (const side of [-1, 1]) {
      if (rng() < 0.75) {
        const ay = y + h * (0.35 + rng() * 0.3);
        b.add(LP.cyl, '#5aa84a', x + side * 0.3 * s, ay, z, 0.42 * s, 0.18 * s, 0.18 * s, 0, 0, side * -Math.PI / 2);
        b.add(LP.cyl, '#5aa84a', x + side * 0.62 * s, ay, z, 0.17 * s, 0.6 * s, 0.17 * s);
        b.add(LP.ball, '#5aa84a', x + side * 0.62 * s, ay + 0.6 * s, z, 0.17 * s);
      }
    }
    b.add(LP.ball, '#ff7ab0', x, y + h + 0.3 * s, z, 0.14 * s);
    return 0.4 * s;
  },
  amber(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#8a5a3a', x, y + 0.2 * s, z, 0.7 * s, 0.4 * s, 0.7 * s, 0, rng(), 0, 'flat');
    for (let i = 0; i < 4; i++) crystal(b, gl, x + (rng() - 0.5) * 0.8 * s, y + 0.1, z + (rng() - 0.5) * 0.8 * s, 0.22 * s, (0.7 + rng() * 0.8) * s, (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.6, pick(rng, ['#ffae3a', '#ffc85a', '#ff9a2a']));
    return 0.7 * s;
  },
  bones(b, gl, x, y, z, s, rng) {
    const r = rng() * TAU;
    for (let i = 0; i < 3; i++) {
      const a = r + i * 0.8, bx = x + Math.cos(a) * 0.6 * s, bz = z + Math.sin(a) * 0.6 * s;
      b.add(LP.cyl6, '#f4ead8', bx, y + 0.12, bz, 0.08 * s, 1.1 * s, 0.08 * s, Math.PI / 2, a, 0);
      b.add(LP.ball, '#f4ead8', bx, y + 0.12, bz, 0.16 * s);
    }
    return 0;
  },
  ribcage(b, gl, x, y, z, s, rng) {
    // An enormous old skeleton you can walk underneath.
    b.add(new THREE.CylinderGeometry(0.55, 0.55, 14, 8), '#f0e2c8', x, y + 6.2, z, 1, 1, 1, 0, 0.6, Math.PI / 2);
    const dx = Math.cos(0.6), dz = -Math.sin(0.6);
    for (let i = 0; i < 6; i++) {
      const t = (i - 2.5) * 2.1;
      b.add(LP.arc, '#f4e6cc', x + dx * t, y, z + dz * t, 5.2 - Math.abs(i - 2.5) * 0.4, 6.2, 5.2, 0, 0.6, 0);
    }
    b.add(LP.rock2, '#f0e2c8', x + dx * 9, y + 5.4, z + dz * 9, 2.4, 1.8, 2.0, 0, 0.6, 0, 'flat');
    b.add(LP.ball, '#3a2a1a', x + dx * 9.8, y + 5.9, z + dz * 9.8 + 0.9, 0.5);
    b.add(LP.ball, '#3a2a1a', x + dx * 9.8, y + 5.9, z + dz * 9.8 - 0.9, 0.5);
    return 0;
  },

  // ── Glowpool Grotto ──────────────────────────────────────────────────────
  glowplant(b, gl, x, y, z, s, rng, th) {
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const h = (1 + rng() * 1.6) * s, a = rng() * TAU, lean = 0.25 * rng();
      const tx = x + Math.cos(a) * Math.sin(lean) * h, tz = z + Math.sin(a) * Math.sin(lean) * h;
      b.add(LP.cyl6, '#2a6a5a', x, y, z, 0.05 * s, h, 0.05 * s, Math.sin(a) * lean, 0, -Math.cos(a) * lean);
      const c = pick(rng, th.decor.colors);
      b.add(LP.sphere, c, tx, y + h, tz, 0.22 * s, 0.3 * s, 0.22 * s, 0, 0, 0, 'glow');
      gl.add(tx, y + h, tz, c, 1.8 * s);
    }
    for (let i = 0; i < 3; i++) b.add(LP.sphere, '#2f8a6a', x + (rng() - 0.5), y + 0.1, z + (rng() - 0.5), 0.4 * s, 0.12 * s, 0.25 * s, 0, rng() * TAU, 0);
    return 0.3 * s;
  },
  stalagmite(b, gl, x, y, z, s, rng, th) {
    const c = th.rockColor || '#5a6a7a';
    const h = (2 + rng() * 2.5) * s;
    b.add(LP.cone6, c, x, y - 0.1, z, 0.75 * s, h, 0.75 * s, 0, rng() * TAU, 0, 'flat', 0.1);
    if (rng() < 0.6) b.add(LP.cone6, shade(c, 0.08), x + 0.7 * s, y - 0.1, z + 0.3 * s, 0.4 * s, h * 0.5, 0.4 * s, 0, rng() * TAU, 0, 'flat');
    return 0.75 * s;
  },
  pool(b, gl, x, y, z, s, rng, th) {
    const r = (1.6 + rng() * 1.2) * s;
    b.add(LP.disc, '#5ff2e6', x, y + 0.04, z, r, 1, r, 0, 0, 0, 'glow');
    b.add(LP.disc, '#2fb8c8', x, y + 0.06, z, r * 0.7, 1, r * 0.7, 0, 0, 0, 'glow');
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      b.add(LP.rock, '#3a4c5c', x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r, 0.35, 0.22, 0.35, rng(), rng(), rng(), 'flat');
    }
    for (let i = 0; i < 3; i++) b.add(LP.disc, '#4fc84a', x + (rng() - 0.5) * r, y + 0.09, z + (rng() - 0.5) * r, 0.35, 1, 0.35);
    gl.add(x, y + 0.6, z, '#5ff2e6', r * 3);
    return 0;
  },
  coral(b, gl, x, y, z, s, rng) {
    const c = pick(rng, ['#ff7a9a', '#ffa64a', '#c87aff']);
    for (let i = 0; i < 5; i++) {
      const a = rng() * TAU, lean = 0.3 + rng() * 0.4, h = (0.8 + rng()) * s;
      b.add(LP.cyl6, c, x, y, z, 0.09 * s, h, 0.09 * s, Math.sin(a) * lean, 0, Math.cos(a) * lean);
      b.add(LP.ball, shade(c, 0.2), x - Math.cos(a) * Math.sin(lean) * h, y + Math.cos(lean) * h, z + Math.sin(a) * Math.sin(lean) * h, 0.14 * s, 0.14 * s, 0.14 * s, 0, 0, 0, 'glow');
    }
    return 0.4 * s;
  },
  lotuspool(b, gl, x, y, z, s, rng) {
    b.add(LP.disc, '#3fe0d8', x, y + 0.04, z, 6.4, 1, 6.4, 0, 0, 0, 'glow');
    b.add(LP.disc, '#1f9ab0', x, y + 0.06, z, 4.6, 1, 4.6, 0, 0, 0, 'glow');
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      b.add(LP.rock, '#3a4c5c', x + Math.cos(a) * 6.5, y + 0.1, z + Math.sin(a) * 6.5, 0.6, 0.4, 0.6, rng(), rng(), rng(), 'flat');
    }
    // The lotus.
    for (let ring = 0; ring < 3; ring++) {
      const n = 8 - ring * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.4;
        const r = 1.5 - ring * 0.45, tilt = 0.9 - ring * 0.3;
        b.add(LP.sphere, ring === 2 ? '#ffffff' : ring ? '#ffd6f6' : '#ff9ae6', x + Math.cos(a) * r, y + 0.6 + ring * 0.35, z + Math.sin(a) * r, 0.5, 0.18, 1.1 - ring * 0.2, tilt * Math.sin(a), -a + Math.PI / 2, 0, 'glow');
      }
    }
    b.add(LP.sphere, '#fff4a0', x, y + 1.3, z, 0.5, 0.5, 0.5, 0, 0, 0, 'glow');
    gl.add(x, y + 1.5, z, '#ffb0f6', 9);
    gl.add(x, y + 0.5, z, '#5ff2e6', 16);
    return 1.8;
  },

  // ── Crystal Caverns ──────────────────────────────────────────────────────
  crystalcluster(b, gl, x, y, z, s, rng, th) {
    b.add(LP.rock, '#3c2c5c', x, y, z, 0.9 * s, 0.4 * s, 0.9 * s, 0, rng(), 0, 'flat');
    const c = pick(rng, th.decor.colors);
    const n = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      crystal(b, i < 2 ? gl : null, x + (rng() - 0.5) * 0.9 * s, y + 0.05, z + (rng() - 0.5) * 0.9 * s, (0.25 + rng() * 0.2) * s, (1.0 + rng() * 2.2) * s, (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7, i % 3 === 2 ? shade(c, 0.4) : c);
    }
    return 0.8 * s;
  },
  geode(b, gl, x, y, z, s, rng) {
    b.add(LP.hemi, '#5a4a6a', x, y, z, 1.3 * s, 1.0 * s, 1.3 * s, 0, 0, 0, 'flat');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      crystal(b, i === 0 ? gl : null, x + Math.cos(a) * 0.6 * s, y + 0.7 * s, z + Math.sin(a) * 0.6 * s, 0.18 * s, 0.7 * s, Math.sin(a) * 0.5, -Math.cos(a) * 0.5, '#ff8ae0');
    }
    return 1.2 * s;
  },
  spire(b, gl, x, y, z, s, rng) {
    crystal(b, gl, x, y - 0.5, z, 2.4, 17, 0, 0, '#c08aff');
    crystal(b, gl, x + 2.4, y - 0.3, z + 0.8, 1.2, 9, 0.2, -0.35, '#ff8ae0');
    crystal(b, gl, x - 2.2, y - 0.3, z - 0.6, 1.3, 10, -0.2, 0.35, '#8ad8ff');
    crystal(b, gl, x + 0.4, y - 0.3, z - 2.5, 1.0, 7, -0.4, 0.1, '#c08aff');
    crystal(b, gl, x - 0.8, y - 0.3, z + 2.4, 0.9, 6, 0.4, 0.1, '#ffffff');
    gl.add(x, y + 9, z, '#c08aff', 16);
    return 3.2;
  },

  // ── Frostdeep ────────────────────────────────────────────────────────────
  snowpine(b, gl, x, y, z, s, rng, th) { return PROPS.pine(b, gl, x, y, z, s, rng, th, true); },
  icespike(b, gl, x, y, z, s, rng) {
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const h = (1.4 + rng() * 2.6) * s;
      b.add(LP.cone6, pick(rng, ['#bfe8ff', '#d6f2ff', '#9ad8ff']), x + (rng() - 0.5) * 1.1, y - 0.1, z + (rng() - 0.5) * 1.1, 0.4 * s, h, 0.4 * s, (rng() - 0.5) * 0.4, rng(), (rng() - 0.5) * 0.4, 'flat');
    }
    gl.add(x, y + 1.5 * s, z, '#9ae6ff', 2.2 * s);
    return 0.7 * s;
  },
  snowman(b, gl, x, y, z, s, rng) {
    const r = rng() * TAU;
    b.add(LP.sphere, '#ffffff', x, y + 0.6, z, 0.7);
    b.add(LP.sphere, '#ffffff', x, y + 1.5, z, 0.5);
    b.add(LP.sphere, '#ffffff', x, y + 2.15, z, 0.36);
    b.add(LP.cone6, '#ff8a2a', x + Math.sin(r) * 0.32, y + 2.15, z + Math.cos(r) * 0.32, 0.07, 0.35, 0.07, Math.PI / 2, r, 0);
    for (const sd of [-1, 1]) b.add(LP.ball, '#1a1a2a', x + Math.sin(r + sd * 0.35) * 0.32, y + 2.28, z + Math.cos(r + sd * 0.35) * 0.32, 0.05);
    b.add(LP.torus, '#ff4a5a', x, y + 1.85, z, 0.38, 0.38, 0.9, Math.PI / 2);
    b.add(LP.cyl, '#2a2a3a', x, y + 2.42, z, 0.28, 0.4, 0.28);
    return 0.7;
  },
  snowrock(b, gl, x, y, z, s, rng) {
    b.add(LP.rock, '#7a8aa8', x, y + 0.35 * s, z, 0.9 * s, 0.7 * s, 0.8 * s, rng(), rng() * TAU, rng(), 'flat');
    b.add(LP.hemi, '#ffffff', x, y + 0.7 * s, z, 0.75 * s, 0.3 * s, 0.65 * s);
    return 0.9 * s;
  },
  icespire(b, gl, x, y, z, s, rng) {
    b.add(LP.cone6, '#cfeeff', x, y - 0.5, z, 3.2, 16, 3.2, 0, 0.2, 0, 'flat');
    b.add(LP.cone6, '#9ad8ff', x + 3, y - 0.5, z + 1, 1.6, 8, 1.6, 0.1, 0.5, -0.25, 'flat');
    b.add(LP.cone6, '#e6f8ff', x - 2.8, y - 0.5, z - 1, 1.8, 10, 1.8, -0.1, 0.1, 0.25, 'flat');
    b.add(LP.cone6, '#bfe8ff', x + 0.5, y - 0.5, z - 3, 1.4, 7, 1.4, -0.3, 0.3, 0, 'flat');
    for (let i = 0; i < 6; i++) gl.add(x + (rng() - 0.5) * 5, y + 2 + rng() * 10, z + (rng() - 0.5) * 5, '#9ae6ff', 3);
    return 3.3;
  },

  // ── Ember Deep ───────────────────────────────────────────────────────────
  obsidian(b, gl, x, y, z, s, rng) {
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const h = (0.8 + rng() * 2) * s;
      b.add(G.crystal(), pick(rng, ['#2a1e2e', '#3a2a3e', '#1e161e']), x + (rng() - 0.5) * 1.2, y - 0.1, z + (rng() - 0.5) * 1.2, 0.45 * s, h, 0.45 * s, (rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5, 'flat');
    }
    return 0.8 * s;
  },
  lavapool(b, gl, x, y, z, s, rng) {
    const r = (1.5 + rng()) * s;
    b.add(LP.disc, '#ff6a1a', x, y + 0.05, z, r, 1, r, 0, 0, 0, 'glow');
    b.add(LP.disc, '#ffb43a', x, y + 0.07, z, r * 0.55, 1, r * 0.55, 0, 0, 0, 'glow');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      b.add(LP.rock, '#2a1a1a', x + Math.cos(a) * r, y + 0.1, z + Math.sin(a) * r, 0.42, 0.3, 0.42, rng(), rng(), rng(), 'flat');
    }
    gl.add(x, y + 0.8, z, '#ff7a2a', r * 3.2);
    return r + 0.2;
  },
  vent(b, gl, x, y, z, s, rng) {
    b.add(LP.taper, '#3a2626', x, y, z, 0.9 * s, 1.4 * s, 0.9 * s, 0, rng(), 0, 'flat');
    b.add(LP.disc, '#ffb43a', x, y + 1.42 * s, z, 0.5 * s, 1, 0.5 * s, 0, 0, 0, 'glow');
    gl.add(x, y + 1.8 * s, z, '#ff8a2a', 3 * s);
    return 0.9 * s;
  },
  charred(b, gl, x, y, z, s, rng) {
    const h = (2.5 + rng() * 1.5) * s;
    b.add(LP.taper, '#2a1e1e', x, y, z, 0.3 * s, h, 0.3 * s);
    for (let i = 0; i < 3; i++) {
      const a = rng() * TAU, yy = y + h * (0.5 + i * 0.15);
      b.add(LP.cyl6, '#2a1e1e', x, yy, z, 0.08 * s, 1.1 * s, 0.08 * s, Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9);
      const tx = x - Math.cos(a) * 0.85 * s, tz = z + Math.sin(a) * 0.85 * s;
      b.add(LP.ball, '#ff8a2a', tx, yy + 0.5 * s, tz, 0.08 * s, 0.08 * s, 0.08 * s, 0, 0, 0, 'glow');
      gl.add(tx, yy + 0.5 * s, tz, '#ff7a2a', 0.8);
    }
    return 0.35 * s;
  },
  magma(b, gl, x, y, z, s, rng) {
    b.add(LP.rock2, '#3a2222', x, y + 0.5 * s, z, 0.9 * s, 0.75 * s, 0.85 * s, rng(), rng(), rng(), 'flat');
    for (let i = 0; i < 4; i++) {
      const a = rng() * TAU;
      b.add(LP.box, '#ff8a2a', x + Math.cos(a) * 0.6 * s, y + 0.5 * s + (rng() - 0.5) * 0.5, z + Math.sin(a) * 0.6 * s, 0.06, 0.5 * s, 0.4 * s, rng(), a, rng(), 'glow');
    }
    gl.add(x, y + 0.7 * s, z, '#ff6a2a', 2.4 * s);
    return 0.9 * s;
  },
  volcano(b, gl, x, y, z, s, rng) {
    b.add(new THREE.CylinderGeometry(2.2, 7.5, 9, 14, 3, true), '#3a2626', x, y + 4.4, z, 1, 1, 1, 0, 0, 0, 'flat', 0.1);
    b.add(LP.disc, '#ffb43a', x, y + 8.6, z, 2.1, 1, 2.1, 0, 0, 0, 'glow');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      b.add(LP.box, '#ff7a2a', x + Math.cos(a) * 4.8, y + 4.3, z + Math.sin(a) * 4.8, 0.5, 8.8, 0.25, 0, -a + Math.PI / 2, 0.55, 'glow');
      gl.add(x + Math.cos(a) * 5, y + 3, z + Math.sin(a) * 5, '#ff6a1a', 4);
    }
    gl.add(x, y + 10, z, '#ff9a3a', 14);
    return 7.2;
  },

  // ── The Starcore ─────────────────────────────────────────────────────────
  floatrock(b, gl, x, y, z, s, rng) {
    const h = 1.5 + rng() * 3;
    b.add(LP.rock2, '#3a2c6c', x, y + h, z, 0.8 * s, 0.6 * s, 0.8 * s, rng(), rng(), rng(), 'flat');
    b.add(LP.cone6, '#2c2054', x, y + h - 0.2 * s, z, 0.6 * s, 1.2 * s, 0.6 * s, Math.PI, 0, 0, 'flat');
    crystal(b, gl, x, y + h + 0.3 * s, z, 0.16 * s, 0.6 * s, 0, 0, pick(rng, ['#fff4a0', '#b4e6ff', '#ffd6ff']));
    return 0;
  },
  starcrystal(b, gl, x, y, z, s, rng) {
    for (let i = 0; i < 3; i++) crystal(b, i === 0 ? gl : null, x + (rng() - 0.5) * 0.9, y, z + (rng() - 0.5) * 0.9, 0.3 * s, (1.2 + rng() * 2) * s, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5, pick(rng, ['#ffffff', '#fff4a0', '#b4e6ff', '#ffb4f6']));
    return 0.6 * s;
  },
  orb(b, gl, x, y, z, s, rng) {
    b.add(LP.cyl6, '#2c2054', x, y, z, 0.45, 1.1, 0.45, 0, 0, 0, 'flat');
    const c = pick(rng, ['#b4e6ff', '#ffd6ff', '#fff4a0']);
    b.add(LP.sphere, c, x, y + 1.6, z, 0.45, 0.45, 0.45, 0, 0, 0, 'glow');
    gl.add(x, y + 1.6, z, c, 4);
    return 0.5;
  },
  ring(b, gl, x, y, z, s, rng) {
    const a = rng() * TAU;
    b.add(LP.torus, '#b49aff', x, y + 2.6, z, 2.6, 2.6, 2.6, 0, a, 0, 'glow');
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU;
      gl.add(x + Math.cos(t) * 2.6 * Math.cos(a), y + 2.6 + Math.sin(t) * 2.6, z - Math.cos(t) * 2.6 * Math.sin(a), '#d6c6ff', 1.6);
    }
    return 0;
  },
  heart(b, gl, x, y, z, s, rng) {
    // The rainbow crystal at the very bottom of the Hollow. The rings that
    // spin round it are added by the world, because they move.
    const cols = ['#ff6a8a', '#ffd23f', '#6aff9a', '#6ad8ff', '#b46aff', '#ff6ad8'];
    b.add(LP.cyl6, '#2c2054', x, y, z, 3.4, 1.2, 3.4, 0, 0, 0, 'flat');
    crystal(b, gl, x, y + 1, z, 1.8, 9, 0, 0, '#ffffff');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      crystal(b, gl, x + Math.cos(a) * 2.1, y + 0.9, z + Math.sin(a) * 2.1, 0.8, 4 + (i % 2) * 1.5, Math.sin(a) * 0.4, -Math.cos(a) * 0.4, cols[i]);
    }
    gl.add(x, y + 6, z, '#ffffff', 18);
    return 4;
  },
};

// Edge decorations, set all round an island's rim.
export const RIMS = {
  hedge(b, gl, x, y, z, s, rng) { b.add(LP.sphere, pick(rng, ['#5cb84a', '#4ea644', '#69c454']), x, y + 0.45 * s, z, 0.95 * s, 0.8 * s, 0.95 * s); },
  fern(b, gl, x, y, z, s, rng) {
    if (rng() < 0.3) { b.add(LP.rock, '#7a7a6e', x, y + 0.3, z, 0.8 * s, 0.6 * s, 0.8 * s, rng(), rng(), rng(), 'flat'); return; }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      b.add(LP.sphere, '#3f8a3c', x + Math.cos(a) * 0.4 * s, y + 0.35 * s, z + Math.sin(a) * 0.4 * s, 0.6 * s, 0.12 * s, 0.22 * s, 0, -a, 0.5);
    }
  },
  shroomlets(b, gl, x, y, z, s, rng, th) {
    const h = (0.4 + rng() * 0.6) * s;
    const c = pick(rng, th.decor.colors);
    b.add(LP.cyl6, '#f4e6d0', x, y, z, 0.12 * s, h, 0.12 * s);
    b.add(LP.hemi, c, x, y + h, z, 0.5 * s, 0.32 * s, 0.5 * s, 0, 0, 0, rng() < 0.5 ? 'glow' : 'toon');
    b.add(LP.sphere, '#6aa87a', x + 0.4, y + 0.1, z, 0.5 * s, 0.25 * s, 0.4 * s);
  },
  boulders(b, gl, x, y, z, s, rng) { b.add(LP.rock2, pick(rng, ['#c47a4a', '#b46a3a', '#a86040']), x, y + 0.4 * s, z, 0.9 * s, 0.7 * s, 0.8 * s, rng(), rng(), rng(), 'flat'); },
  stalagmites(b, gl, x, y, z, s, rng) {
    b.add(LP.cone6, '#3a4c5c', x, y - 0.1, z, 0.6 * s, (1 + rng() * 1.4) * s, 0.6 * s, 0, rng(), 0, 'flat');
    if (rng() < 0.3) gl.add(x, y + 0.4, z, '#5ff2e6', 1.4);
  },
  crystals(b, gl, x, y, z, s, rng, th) { crystal(b, rng() < 0.25 ? gl : null, x, y - 0.1, z, 0.3 * s, (0.8 + rng() * 1.2) * s, (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.6, pick(rng, th.decor.colors)); },
  icespikes(b, gl, x, y, z, s, rng) { b.add(LP.cone6, pick(rng, ['#bfe8ff', '#e6f6ff']), x, y - 0.1, z, 0.45 * s, (0.9 + rng() * 1.3) * s, 0.45 * s, (rng() - 0.5) * 0.4, rng(), (rng() - 0.5) * 0.4, 'flat'); },
  obsidian(b, gl, x, y, z, s, rng) {
    b.add(G.crystal(), '#2a1e2e', x, y - 0.1, z, 0.4 * s, (0.7 + rng()) * s, 0.4 * s, (rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5, 'flat');
    if (rng() < 0.3) { b.add(LP.ball, '#ff8a2a', x + 0.3, y + 0.05, z, 0.2, 0.08, 0.2, 0, 0, 0, 'glow'); gl.add(x + 0.3, y + 0.3, z, '#ff7a2a', 1.4); }
  },
  starstones(b, gl, x, y, z, s, rng) {
    b.add(LP.rock2, '#3a2c6c', x, y + 0.3, z, 0.6 * s, 0.5 * s, 0.6 * s, rng(), rng(), rng(), 'flat');
    if (rng() < 0.4) crystal(b, gl, x, y + 0.4, z, 0.12, 0.5, 0, 0, pick(rng, ['#fff4a0', '#b4e6ff', '#ffd6ff']));
  },
};

// Extra ground scatter and under-island hangings, filled in by sea.js.
export const DECOR_EXTRA = {};
export const HANGING_EXTRA = {};

// Small things scattered over the ground: flowers, ferns, pebbles, shards.
export function decor(b, gl, kind, x, y, z, rng, colors) {
  const c = pick(rng, colors);
  if (DECOR_EXTRA[kind]) { DECOR_EXTRA[kind](b, gl, x, y, z, rng, c); return; }
  switch (kind) {
    case 'flower': {
      const h = 0.18 + rng() * 0.2;
      b.add(LP.cyl6, '#4f9a3c', x, y, z, 0.02, h, 0.02);
      b.add(LP.ball, c, x, y + h, z, 0.1, 0.07, 0.1);
      b.add(LP.ball, '#ffe066', x, y + h + 0.04, z, 0.04);
      break;
    }
    case 'fern':
      for (let i = 0; i < 3; i++) b.add(LP.sphere, c, x, y + 0.15, z, 0.35, 0.06, 0.12, 0, rng() * TAU, 0.4);
      break;
    case 'tinyshroom':
      b.add(LP.cyl6, '#f4e6d0', x, y, z, 0.03, 0.14, 0.03);
      b.add(LP.hemi, c, x, y + 0.14, z, 0.1, 0.07, 0.1, 0, 0, 0, 'glow');
      break;
    case 'pebble':
      b.add(LP.rock, c, x, y + 0.04, z, 0.14 + rng() * 0.12, 0.08, 0.14, rng(), rng(), rng(), 'flat');
      break;
    case 'glowsprout':
      b.add(LP.cyl6, '#2a6a5a', x, y, z, 0.02, 0.3, 0.02);
      b.add(LP.ball, c, x, y + 0.3, z, 0.07, 0.07, 0.07, 0, 0, 0, 'glow');
      if (rng() < 0.15) gl.add(x, y + 0.3, z, c, 0.7);
      break;
    case 'shard':
      b.add(G.crystal(), c, x, y - 0.02, z, 0.08, 0.25 + rng() * 0.3, 0.08, (rng() - 0.5) * 0.6, 0, (rng() - 0.5) * 0.6, 'glow');
      break;
    case 'icebit':
      b.add(LP.cone6, c, x, y - 0.02, z, 0.08, 0.3 + rng() * 0.3, 0.08, (rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5, 'flat');
      break;
    case 'emberbit':
      b.add(LP.ball, c, x, y + 0.02, z, 0.08, 0.04, 0.08, 0, 0, 0, 'glow');
      break;
    case 'starbit':
      b.add(LP.ball, c, x, y + 0.03, z, 0.05, 0.05, 0.05, 0, 0, 0, 'glow');
      if (rng() < 0.12) gl.add(x, y + 0.1, z, c, 0.6);
      break;
  }
}

// Things that hang from the rocky root under each island.
export function hanging(b, gl, realm, x, y, z, rng) {
  const id = realm.id;
  if (HANGING_EXTRA[id]) { HANGING_EXTRA[id](b, gl, realm, x, y, z, rng); return; }
  const len = 1.5 + rng() * 4;
  if (id === 'sunny' || id === 'woods' || id === 'toadstool') {
    b.add(LP.cyl6, id === 'toadstool' ? '#8a6a9a' : '#6a5a3a', x, y - len, z, 0.08, len, 0.08);
    if (id === 'toadstool') { b.add(LP.ball, '#ff9ae6', x, y - len, z, 0.25, 0.25, 0.25, 0, 0, 0, 'glow'); gl.add(x, y - len, z, '#ff9ae6', 2.5); }
    else b.add(LP.ball, '#5fae46', x, y - len, z, 0.35);
  } else if (id === 'grotto' || id === 'crystal' || id === 'core') {
    const c = pick(rng, realm.decor.colors);
    b.add(G.crystal(), c, x, y + 0.2, z, 0.35, len * 0.8, 0.35, Math.PI, 0, 0, 'glow');
    gl.add(x, y - len * 0.5, z, c, 3);
  } else if (id === 'frost') {
    b.add(LP.cone6, '#cfeeff', x, y + 0.2, z, 0.35, len, 0.35, Math.PI, 0, 0, 'flat');
  } else if (id === 'ember') {
    b.add(LP.cone6, '#2a1a1a', x, y + 0.2, z, 0.4, len * 0.7, 0.4, Math.PI, 0, 0, 'flat');
    if (rng() < 0.4) { b.add(LP.ball, '#ff8a2a', x, y - len * 0.7, z, 0.15, 0.25, 0.15, 0, 0, 0, 'glow'); gl.add(x, y - len * 0.7, z, '#ff7a2a', 2); }
  } else {
    b.add(LP.cone6, realm.cliff, x, y + 0.2, z, 0.4, len, 0.4, Math.PI, 0, 0, 'flat');
  }
}

export { LP, shade, pick };
