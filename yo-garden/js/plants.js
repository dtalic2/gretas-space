// The plants, drawn from scratch at any point in their lives.
//
// buildPlant(id, g, seed, ctx) makes one mesh for a plant that is g of the way
// (0 to 1) to its first harvest. The same seed always makes the same plant, so
// as g creeps up the stems lengthen, new stems and leaves appear, buds swell,
// flowers open and fruit colours up, the way the time-lapses show it.
// Each kind follows its real shape: a sunflower's single hairy stalk, a
// tomato's side shoots and trusses, a lavender's dome and spikes, a
// strawberry's three-leaflet leaves and runners, vines that spill over the pot
// and wander across the ground, trees that thicken and blossom.

import * as THREE from '../vendor/three.module.js';
import { Builder, leafGeo, G, rng, seg, smooth, clamp, lerp, hexMix, dirFrom } from './util.js';
import { PLANTS } from './data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const DOWN = V(0, -1, 0);
const TAU = Math.PI * 2;

// ── Geometry helpers ───────────────────────────────────────────────────────

function basis(d) {
  const n = d.clone().normalize();
  const a = Math.abs(n.y) < 0.9 ? UP : V(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(n, a).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  return { n, u, v };
}

const _M = new THREE.Matrix4();
function leafAt(B, base, dir, len, width, color, shape = 'oval', curl = 0.3, fold = 0.18, face = UP, cup = 0) {
  if (len < 0.002) return;
  const d = dir.clone().normalize();
  let f = face.clone().sub(d.clone().multiplyScalar(face.dot(d)));
  if (f.lengthSq() < 1e-5) f = basis(d).u;
  f.normalize();
  const x = new THREE.Vector3().crossVectors(d, f).normalize();
  _M.makeBasis(x.multiplyScalar(width), d.multiplyScalar(len), f.multiplyScalar(width));
  _M.setPosition(base);
  B.add(leafGeo(shape, curl, fold, cup), _M, color);
}

// A curve that starts along dir and bends towards pull.
function curve(base, dir, len, n, pull, bend) {
  const pts = [base.clone()];
  const d = dir.clone().normalize();
  let p = base.clone();
  const step = len / n;
  for (let i = 0; i < n; i++) {
    d.addScaledVector(pull, bend / n).normalize();
    p = p.clone().addScaledVector(d, step);
    pts.push(p);
  }
  return pts;
}

class Path {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    this.length = this.cum[this.cum.length - 1];
  }
  at(f) {
    const L = clamp(f) * this.length;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < L) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const segLen = this.cum[i] - this.cum[i - 1] || 1;
    const t = clamp((L - this.cum[i - 1]) / segLen);
    return { p: a.clone().lerp(b, t), t: b.clone().sub(a).normalize() };
  }
  // the first f of the path, as a new point list
  cut(f) {
    if (f >= 1) return this.pts.map((p) => p.clone());
    const L = clamp(f) * this.length;
    const out = [this.pts[0].clone()];
    for (let i = 1; i < this.pts.length; i++) {
      if (this.cum[i] <= L) out.push(this.pts[i].clone());
      else {
        const t = (L - this.cum[i - 1]) / (this.cum[i] - this.cum[i - 1] || 1);
        out.push(this.pts[i - 1].clone().lerp(this.pts[i], t));
        break;
      }
    }
    if (out.length < 2) out.push(out[0].clone().add(V(0, 0.001, 0)));
    return out;
  }
}

function stem(B, pts, r0, r1, color, sides = 5) {
  const n = pts.length;
  B.tube(pts, pts.map((_, i) => lerp(r0, r1, i / (n - 1))), color, sides);
}

function shade(hex, r, amt = 0.12) {
  return hexMix(hex, r() < 0.5 ? '#ffffff' : '#103010', r() * amt);
}

// ── Flowers ────────────────────────────────────────────────────────────────

function bud(B, p, dir, r, color, sepal = '#4a8a3a') {
  const { n } = basis(dir);
  B.shape(G.sphere(10, 8), p.clone().addScaledVector(n, r * 0.7), n, r * 0.5, r * 0.85, r * 0.5, color);
  const { u, v } = basis(n);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    leafAt(B, p, o.clone().multiplyScalar(0.5).addScaledVector(n, 1), r * 1.1, r * 0.5, sepal, 'oval', 0.4, 0.1, o.clone().negate());
  }
}

// A daisy-type head: a centre and a ring of petals that open from upright to flat.
function daisyHead(B, p, dir, r, petal, center, open, n = 14, opts = {}) {
  const { n: d, u, v } = basis(dir);
  const dome = opts.dome ?? 0.25;
  B.shape(G.sphere(12, 8), p.clone().addScaledVector(d, r * 0.04), d, r * 0.34, r * dome, r * 0.34, center);
  const tilt = lerp(0.15, opts.flat ?? 1.45, open);
  const rings = opts.rings || 1;
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < n; i++) {
      const a = ((i + k * 0.5) / n) * TAU;
      const o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const t = tilt - k * 0.18;
      const pd = o.clone().multiplyScalar(Math.sin(t)).addScaledVector(d, Math.cos(t));
      leafAt(B, p.clone().addScaledVector(o, r * 0.22), pd, r * (opts.len || 1) * (1 - k * 0.12), r * (opts.width || 0.34), petal, opts.shape || 'petal', opts.curl ?? 0.12, 0.05, d);
    }
  }
}

// A cup of petals in rings (tulip, rose).
function cupFlower(B, p, dir, r, color, open, rings, perRing, opts = {}) {
  const { n: d, u, v } = basis(dir);
  for (let k = 0; k < rings; k++) {
    const kk = rings === 1 ? 1 : k / (rings - 1);
    const t = lerp(opts.t0 ?? 0.08, opts.t1 ?? 0.45, open) * (0.4 + kk * 0.9) + (opts.spread ?? 0) * kk;
    for (let i = 0; i < perRing; i++) {
      const a = ((i + k * 0.5) / perRing) * TAU + k * 0.7;
      const o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      const pd = o.clone().multiplyScalar(Math.sin(t)).addScaledVector(d, Math.cos(t));
      const col = opts.inner ? hexMix(opts.inner, color, kk) : color;
      leafAt(B, p.clone().addScaledVector(o, r * 0.08 * (1 + kk)), pd, r * (opts.len ?? 1) * (0.7 + 0.35 * kk), r * (opts.width ?? 0.8) * (0.75 + 0.3 * kk), col, opts.shape || 'wide', opts.curl ?? -0.15, 0.04, o.clone().negate(), opts.cup ?? 0.3);
    }
  }
}

// Five-petal stars (tomato, strawberry, jasmine, apple, raspberry, citrus).
function starFlower(B, p, dir, r, petal, center, open, n = 5, shape = 'round') {
  const { n: d, u, v } = basis(dir);
  B.shape(G.sphere(8, 6), p, d, r * 0.25, r * 0.18, r * 0.25, center);
  const t = lerp(0.25, 1.35, open);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    const pd = o.clone().multiplyScalar(Math.sin(t)).addScaledVector(d, Math.cos(t));
    leafAt(B, p, pd, r, r * 0.62, petal, shape, 0.1, 0.03, d);
  }
}

// ── Fruit ──────────────────────────────────────────────────────────────────

let pumpkinGeo = null;
function ribbedGeo() {
  if (pumpkinGeo) return pumpkinGeo;
  const g = new THREE.SphereGeometry(1, 32, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 0.9 + 0.1 * Math.pow(Math.abs(Math.cos(a * 4)), 0.6);
    const top = y > 0.55 ? 1 - (y - 0.55) * 0.5 : 1;
    p.setXYZ(i, x * rib, y * 0.72 * top, z * rib);
  }
  g.computeVertexNormals();
  pumpkinGeo = g;
  return g;
}

function calyx(B, p, dir, r, color = '#3a8a2a', n = 5) {
  const { n: d, u, v } = basis(dir);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
    leafAt(B, p, o.clone().addScaledVector(d, 0.35), r, r * 0.35, color, 'oval', 0.4, 0.05, d);
  }
}

function ripeColor(def, t) {
  if (def.model === 'blueberry') return t < 0.5 ? hexMix(def.unripe, '#d86a8a', t * 2) : hexMix('#d86a8a', def.fruit, (t - 0.5) * 2);
  if (def.model === 'strawberry') return t < 0.45 ? hexMix(def.unripe, '#f4f0d8', t / 0.45) : hexMix('#f4f0d8', def.fruit, (t - 0.45) / 0.55);
  if (def.model === 'tomato') return t < 0.5 ? hexMix(def.unripe, '#ffb03a', t * 2) : hexMix('#ffb03a', def.fruit, (t - 0.5) * 2);
  return hexMix(def.unripe, def.fruit, smooth(t));
}

function fruit(B, def, p, r, t) {
  const col = ripeColor(def, t);
  switch (def.model) {
    case 'tomato':
      B.ball(p, r, col, 0.82, G.sphere(14, 10));
      calyx(B, p.clone().add(V(0, r * 0.8, 0)), UP, r * 0.6);
      break;
    case 'strawberry':
      B.shape(G.sphere(12, 9), p, DOWN, r, r * 1.3, r, col);
      calyx(B, p.clone().add(V(0, r * 0.35, 0)), UP, r * 0.9, '#3a9a2a', 6);
      break;
    case 'blueberry':
      B.ball(p, r, col, 0.9);
      B.ball(p.clone().add(V(0, -r * 0.85, 0)), r * 0.35, hexMix(col, '#1a1a3a', 0.4), 0.4);
      break;
    case 'raspberry':
      B.shape(G.ico(1), p, DOWN, r, r * 1.2, r, col);
      break;
    case 'lemon':
      B.shape(G.sphere(12, 9), p, DOWN, r * 0.78, r * 1.08, r * 0.78, col);
      B.ball(p.clone().add(V(0, -r * 1.05, 0)), r * 0.2, col);
      break;
    case 'orange':
      B.ball(p, r, col, 0.96, G.sphere(14, 10));
      break;
    case 'apple':
      B.ball(p, r, (x, y) => (y > 0.2 && t > 0.6 ? hexMix(col, '#ffd23a', 0.15) : col), 0.9, G.sphere(14, 10));
      B.tube([p.clone().add(V(0, r * 0.7, 0)), p.clone().add(V(0.01, r * 1.25, 0))], [0.005, 0.004], '#6a4a2a', 4);
      break;
    case 'pumpkin': {
      _M.compose(p, new THREE.Quaternion(), V(r, r, r));
      B.add(ribbedGeo(), _M, col);
      B.tube([p.clone().add(V(0, r * 0.6, 0)), p.clone().add(V(0.02, r * 0.95, 0.01))], [r * 0.1, r * 0.08], '#6a7a3a', 5);
      break;
    }
    case 'watermelon': {
      const dark = hexMix(col, '#0a3a0a', 0.45);
      const light = hexMix(col, '#c8f0a0', t * 0.35 + 0.1);
      B.shape(G.sphere(18, 12), p, V(1, 0.05, 0.3), r, r * 1.4, r * 0.95, (x, y, z) => (Math.sin(Math.atan2(z, x) * 7 + Math.sin(y * 5) * 0.7) > 0.1 ? dark : light));
      break;
    }
    default:
      B.ball(p, r, col);
  }
}

// ── Seeds and seedlings ────────────────────────────────────────────────────

function germinate(B, def, k, r) {
  // k: 0..1 through the sprouting stage
  if (k < 0.65) B.shape(G.sphere(8, 6), V(0.012, 0.008, 0.004), V(0.4, 1, 0.1), 0.016 * (1 + k * 0.4), 0.009, 0.012, '#a8804a');
  if (k > 0.2) {
    const h = 0.012 + 0.05 * smooth((k - 0.2) / 0.8);
    const hook = 1 - smooth((k - 0.45) / 0.4);
    const pts = [V(0, 0, 0), V(0, h * 0.5, 0), V(hook * 0.008, h * (1 - hook * 0.15), 0), V(hook * 0.02, h - hook * 0.012, 0)];
    stem(B, pts, 0.0045, 0.0035, '#b8d88a', 4);
    if (k > 0.55) {
      const s = smooth((k - 0.55) / 0.45) * (def.model === 'sunflower' || def.model === 'pumpkin' ? 0.05 : 0.032);
      const top = pts[pts.length - 1];
      for (const side of [-1, 1]) leafAt(B, top, V(side, 0.6, 0.05 * side), s, s * 0.75, '#8ac85a', 'oval', 0.2, 0.08);
    }
  }
}

function cotyledons(B, top, size, color = '#8ac85a') {
  if (size <= 0.002) return;
  for (const side of [-1, 1]) leafAt(B, top, V(side, 0.55, 0.1 * side), size, size * 0.72, color, 'oval', 0.25, 0.08);
}

// ── A generic branching skeleton (bushes and trees) ────────────────────────

function skeleton(r, P) {
  const br = [];
  for (let i = 0; i < P.stems; i++) {
    br.push({
      par: -1, at: 0, depth: 0,
      yaw: (i / P.stems) * TAU + r.range(-0.5, 0.5),
      pitch: P.pitch0 + r() * P.pitchVar,
      len: P.h * r.range(0.75, 1.0) * (P.stems > 1 && i === 0 ? 1 : r.range(0.8, 1)),
      born: (P.born0 || 0) + i * (P.stagger ?? 0.06),
      dur: P.dur ?? 0.55,
      off: P.off ?? 0.02,
    });
  }
  const mains = br.length;
  for (let level = 0; level < (P.levels ?? 1); level++) {
    const from = br.length;
    const start = level === 0 ? 0 : from - (br.length - mains);
    const parents = br.filter((b) => b.depth === level);
    for (const pb of parents) {
      const pi = br.indexOf(pb);
      const n = level === 0 ? P.side : P.side2 ?? 2;
      for (let j = 0; j < n; j++) {
        const at = lerp(P.atMin ?? 0.3, P.atMax ?? 0.85, n === 1 ? 0.5 : j / (n - 1)) + r.range(-0.05, 0.05);
        br.push({
          par: pi, at, depth: level + 1,
          yaw: pb.yaw + (j % 2 ? 1 : -1) * r.range(0.6, 1.6),
          pitch: clamp(pb.pitch + r.range(0.25, 0.6) * (P.sideTilt ?? 1), 0, 1.5),
          len: pb.len * r.range(P.sideMin ?? 0.35, P.sideMax ?? 0.6),
          born: pb.born + at * pb.dur * 0.85,
          dur: pb.dur * 0.75,
        });
      }
    }
    void start;
  }
  return br;
}

// Grow the skeleton to gs (0..1) and draw its stems. Returns drawn branches
// with .path, .gb (how grown it is) and .tip.
function drawSkeleton(B, br, gs, P) {
  for (const b of br) {
    b.path = null;
    const gb = seg(gs, b.born, b.born + b.dur);
    if (gb <= 0) continue;
    let start;
    if (b.par < 0) start = V(Math.cos(b.yaw) * b.off, 0, Math.sin(b.yaw) * b.off);
    else {
      const pb = br[b.par];
      if (!pb.path) continue;
      start = pb.path.at(b.at * Math.min(1, 1)).p;
    }
    const L = b.len * Math.pow(gb, 0.85) * (P.scale ? P.scale(gs) : 1);
    const dir = dirFrom(b.yaw, b.pitch);
    const pull = P.droop ? V(0, -1, 0) : UP;
    const pts = curve(start, dir, Math.max(0.004, L), P.segs ?? 5, pull, (P.droop ?? P.bend ?? 0.3) * (b.depth ? 1.2 : 1));
    const r0 = (b.depth ? P.rad * 0.6 : P.rad) * (0.35 + 0.65 * gb) * (P.thick ? P.thick(gs) : 1);
    stem(B, pts, r0, r0 * 0.45, P.stemColor(b, gs), P.sides ?? 5);
    b.path = new Path(pts);
    b.gb = gb;
    b.L = L;
    const last = b.path.at(1);
    b.tip = { p: last.p, d: last.t, t: last.t };
  }
  return br.filter((b) => b.path);
}

function leavesAlong(B, b, r, count, place) {
  for (let i = 0; i < count; i++) {
    const f = (i + 0.6) / count;
    const show = seg(b.gb, f * 0.92, f * 0.92 + 0.3);
    if (show <= 0) continue;
    const at = b.path.at(f * (b.gb > 0 ? 1 : 0));
    place(at.p, at.t, show, i, f);
  }
}

function outward(t, yaw, pitch = 1.1) {
  const d = dirFrom(yaw, pitch);
  return d.addScaledVector(t, 0.3).normalize();
}

// ── The plants ─────────────────────────────────────────────────────────────

const MODELS = {
  daisy(B, def, g, r) {
    const gs = seg(g, def.st.germ, 0.7);
    cotyledons(B, V(0, 0.03, 0), 0.032 * (1 - seg(gs, 0.1, 0.3)));
    const n = 3 + Math.floor(gs * 13);
    for (let i = 0; i < n; i++) {
      const born = i / 16;
      const ls = seg(gs, born, born + 0.25);
      const yaw = i * 2.4 + r() * 0.3;
      const pitch = lerp(0.55, 1.25, i / 16) + r() * 0.15;
      leafAt(B, V(0, 0.01, 0), dirFrom(yaw, pitch), 0.17 * ls * r.range(0.85, 1.1), 0.17 * ls * 0.42, shade(def.leaf, r), 'spoon', 0.55, 0.2);
    }
    const stalks = 5;
    for (let i = 0; i < stalks; i++) {
      const sh = seg(g, 0.52 + i * 0.03, 0.78 + i * 0.02);
      if (sh <= 0) continue;
      const yaw = i * 1.3 + r() * 0.5;
      const h = def.height * r.range(0.75, 1) * smooth(sh);
      const pts = curve(V(0, 0.01, 0), dirFrom(yaw, 0.15 + r() * 0.15), h, 6, UP, 0.15);
      stem(B, pts, 0.006, 0.004, '#4a8a3a', 5);
      const path = new Path(pts);
      for (const f of [0.3, 0.55]) {
        const a = path.at(f);
        leafAt(B, a.p, outward(a.t, yaw + f * 4, 1.0), 0.07 * sh, 0.02 * sh, def.leaf, 'narrow', 0.3, 0.1);
      }
      const top = path.at(1);
      const op = seg(g, def.st.flower - 0.06 + i * 0.015, 0.98);
      if (op <= 0) bud(B, top.p, top.t, 0.012 + 0.006 * seg(g, def.st.bud - 0.1, def.st.bud), '#6aa84a');
      else daisyHead(B, top.p, top.t.clone().add(V(0, 0.4, 0)), 0.05 * lerp(0.5, 1, op), def.petal, def.center, op, 18);
    }
  },

  tulip(B, def, g, r) {
    const color = r.pick(def.petal);
    // a pointed shoot, sleeping in the cold
    B.shape(G.sphere(10, 8), V(0, -0.005, 0), UP, 0.035, 0.03, 0.035, '#c8a070');
    const wake = seg(g, 0.38, 0.62);
    const shoot = 0.02 + 0.035 * seg(g, 0, 0.4);
    if (wake <= 0) {
      B.shape(G.cone(8), V(0, shoot / 2, 0), UP, 0.012, shoot, 0.012, '#7ab87a');
      return;
    }
    const nl = 3;
    for (let i = 0; i < nl; i++) {
      const ls = seg(wake, i * 0.15, 0.7 + i * 0.1);
      const yaw = (i / nl) * TAU + r() * 0.4;
      leafAt(B, V(0, 0.005, 0), dirFrom(yaw, 0.25 + i * 0.12), (0.25 - i * 0.03) * Math.max(0.15, ls), 0.09 * Math.max(0.3, ls), shade(def.leaf, r, 0.08), 'strap', 0.9 * ls, 0.25, UP, 0.2);
    }
    const st = seg(g, 0.6, 0.76);
    if (st <= 0) return;
    const h = def.height * smooth(st);
    const pts = curve(V(0, 0.01, 0), V(r.range(-0.05, 0.05), 1, 0.05), h, 5, UP, 0.05);
    stem(B, pts, 0.008, 0.006, '#5a9a5a', 6);
    const top = pts[pts.length - 1];
    const col = hexMix('#7ab85a', color, seg(g, 0.74, 0.88));
    const open = seg(g, def.st.flower, 1) * 0.75;
    const size = 0.04 + 0.03 * seg(g, 0.7, 0.86);
    cupFlower(B, top.clone().add(V(0, -0.005, 0)), UP, size, col, open, 2, 3, { t0: 0.05, t1: 0.7, len: 1.25, width: 0.95, shape: 'wide', cup: 0.35, curl: -0.25, inner: hexMix(col, '#fff4c0', 0.2) });
  },

  sunflower(B, def, g, r) {
    const gs = seg(g, def.st.germ, 0.78);
    const H = def.height * lerp(0.04, 1, Math.pow(gs, 1.15));
    const lean = V(r.range(-0.05, 0.05), 1, r.range(-0.05, 0.05));
    const pts = curve(V(0, 0, 0), lean, H, 8, UP, 0.05);
    const thick = lerp(0.005, 0.028, smooth(gs));
    stem(B, pts, thick, thick * 0.6, '#5a9a3a', 7);
    const path = new Path(pts);
    cotyledons(B, path.at(gs < 0.1 ? 1 : 0.04).p, 0.05 * (1 - seg(gs, 0.15, 0.35)), '#7ab84a');
    const nl = 4 + Math.floor(gs * 14);
    for (let i = 0; i < nl; i++) {
      const f = 0.08 + 0.85 * (i / 18);
      if (f > 0.95) break;
      const at = path.at(f / Math.max(0.2, 1));
      const ls = seg(gs, i / 20, i / 20 + 0.25);
      const yaw = i < 4 ? (i % 2) * Math.PI + Math.floor(i / 2) * 1.57 : i * 2.4;
      const size = 0.26 * ls * lerp(1.05, 0.5, i / 18);
      const base = at.p;
      const dir = dirFrom(yaw, 1.05 + i * 0.01);
      const tip = base.clone().addScaledVector(dir, 0.06 * ls);
      B.tube([base, tip], [0.006, 0.004], '#5a9a3a', 4);
      leafAt(B, tip, dirFrom(yaw, 1.3), size, size * 0.85, shade(def.leaf, r), 'heart', 0.6, 0.15);
    }
    const top = path.at(1);
    const bs = seg(g, def.st.bud - 0.12, def.st.bud + 0.05);
    if (bs <= 0) return;
    const op = seg(g, def.st.flower - 0.04, 1);
    const face = V(0.15, lerp(1, 0.55, bs), lerp(0.1, 0.9, bs)).normalize(); // follows the sun, ends up facing east (towards you)
    const R = lerp(0.035, 0.13, smooth(seg(g, def.st.bud - 0.12, def.st.flower)));
    if (op <= 0) {
      bud(B, top.p, face, R * 0.8, '#6aa83a', '#4a8a2a');
      return;
    }
    // back of the head: green bracts
    const { n: d } = basis(face);
    B.shape(G.sphere(16, 10), top.p.clone().addScaledVector(d, -R * 0.15), d, R * 0.7, R * 0.3, R * 0.7, '#4a8a2a');
    daisyHead(B, top.p, face, R, def.petal, def.center, op, 22, { rings: 2, len: 0.95, width: 0.3, dome: 0.18, flat: 1.5, shape: 'petal' });
    // little florets ring
    B.shape(G.torus(0.25, 20), top.p.clone().addScaledVector(d, R * 0.06), d, R * 0.25, R * 0.25, R * 0.25, '#8a5a1a');
  },

  rose(B, def, g, r) {
    const color = r.pick(def.petal);
    const gs = seg(g, 0, def.st.bud);
    const P = {
      stems: 4, side: 2, h: def.height * 0.85, pitch0: 0.1, pitchVar: 0.35, rad: 0.011, born0: 0, stagger: 0.12, dur: 0.6,
      bend: 0.15, stemColor: () => '#5a7a2a', sides: 5, scale: (x) => lerp(0.35, 1, x),
    };
    // bare-root bush: woody stubs from the start
    for (let i = 0; i < 4; i++) {
      const yaw = i * 1.6;
      stem(B, curve(V(0, 0, 0), dirFrom(yaw, 0.25), 0.12, 3, UP, 0.1), 0.014, 0.01, '#6a5a3a', 5);
    }
    const br = drawSkeleton(B, skeleton(r, P), gs, P);
    for (const b of br) {
      // thorns
      for (let i = 1; i < 4; i++) {
        const a = b.path.at(i / 4);
        B.shape(G.cone(5), a.p, outward(a.t, i * 2.1, 1.4), 0.004, 0.012, 0.004, '#8a5a3a');
      }
      leavesAlong(B, b, r, b.depth ? 3 : 5, (p, t, show, i) => {
        const d = outward(t, i * 2.4 + b.yaw, 1.0);
        compoundLeaf(B, p, d, 0.1 * show, 2, 'oval', 0.045 * show, shade(def.leaf, r), '#4a6a2a', 0.5);
      });
      const tip = b.tip;
      const bs = seg(g, def.st.bud - 0.1 + b.depth * 0.04, def.st.bud + 0.04);
      if (bs <= 0) continue;
      const op = seg(g, def.st.flower - 0.06 + b.depth * 0.03 + r() * 0.03, 1);
      if (op <= 0) bud(B, tip.p, tip.t, 0.012 + 0.012 * bs, hexMix('#6a9a3a', color, seg(g, def.st.bud, def.st.flower)));
      else {
        calyx(B, tip.p, tip.t, 0.02, '#4a7a2a', 5);
        cupFlower(B, tip.p.clone().addScaledVector(tip.t, 0.006), tip.t, 0.032 + 0.012 * op, color, op, 4, 5, { t0: 0.1, t1: 0.6, spread: 0.6 * op, len: 1, width: 0.95, shape: 'round', cup: 0.4, curl: -0.3 * op, inner: hexMix(color, '#3a0010', 0.25) });
      }
    }
  },

  lavender(B, def, g, r) {
    const gs = seg(g, 0, def.st.bud);
    const shoots = 10 + Math.floor(gs * 12);
    // woody base
    for (let i = 0; i < 5; i++) stem(B, curve(V(0, 0, 0), dirFrom(i * 1.3, 0.45), 0.06, 3, UP, 0.2), 0.008, 0.006, '#7a6a4a', 4);
    for (let i = 0; i < shoots; i++) {
      const born = i / 26;
      const s = seg(gs, born, born + 0.35);
      if (s <= 0) continue;
      const yaw = i * 2.4 + r() * 0.3;
      const pts = curve(V(Math.cos(yaw) * 0.02, 0.02, Math.sin(yaw) * 0.02), dirFrom(yaw, r.range(0.25, 0.85)), (0.08 + 0.12 * s) * r.range(0.8, 1.1), 4, UP, 0.25);
      stem(B, pts, 0.004, 0.003, '#7a9a6a', 4);
      const path = new Path(pts);
      for (let k = 0; k < 4; k++) {
        const a = path.at(0.3 + k * 0.2);
        for (const side of [-1, 1]) leafAt(B, a.p, outward(a.t, yaw + side * 1.57 + k * 0.8, 0.8), 0.05 * s, 0.009, shade(def.leaf, r, 0.08), 'narrow', 0.2, 0.15);
      }
    }
    const spikes = 16;
    for (let i = 0; i < spikes; i++) {
      const s = seg(g, def.st.bud - 0.16 + (i / spikes) * 0.1, def.st.bud + 0.06);
      if (s <= 0) continue;
      const yaw = i * 2.4 + r() * 0.5;
      const base = V(Math.cos(yaw) * 0.03, 0.1, Math.sin(yaw) * 0.03);
      const H = (def.height - 0.1) * r.range(0.8, 1.05) * smooth(s);
      const pts = curve(base, dirFrom(yaw, r.range(0.05, 0.3)), H, 4, UP, 0.05);
      stem(B, pts, 0.0028, 0.002, '#8aaa6a', 4);
      const path = new Path(pts);
      const whorls = 7;
      for (let w = 0; w < whorls; w++) {
        const f = 0.74 + (w / whorls) * 0.26;
        const a = path.at(f);
        const grown = seg(g, def.st.bud - 0.08 + i * 0.003, def.st.bud + 0.06);
        const openW = seg(g, def.st.flower - 0.08 + (w / whorls) * 0.12, def.st.flower + 0.1 + (w / whorls) * 0.06); // bottom opens first
        const col = hexMix('#8aa0a0', openW > 0 ? def.petal : def.center, Math.max(grown * 0.6, openW));
        const rad = 0.008 * grown * (1 + openW * 0.4) * (1 - w * 0.06);
        if (rad <= 0.001) continue;
        for (let k = 0; k < 4; k++) {
          const ang = k * 1.57 + w * 0.7;
          B.ball(a.p.clone().add(V(Math.cos(ang) * rad * 0.9, 0, Math.sin(ang) * rad * 0.9)), rad, col, 1.3, G.sphere(6, 5));
        }
      }
    }
  },

  marigold(B, def, g, r) {
    const gs = seg(g, def.st.germ, def.st.bud);
    cotyledons(B, V(0, 0.025, 0), 0.03 * (1 - seg(gs, 0.15, 0.35)));
    const P = {
      stems: 4, side: 2, h: def.height * 0.85, pitch0: 0.2, pitchVar: 0.5, rad: 0.006, stagger: 0.08, dur: 0.6,
      bend: 0.35, stemColor: () => '#5a8a3a', sides: 4,
    };
    const br = drawSkeleton(B, skeleton(r, P), gs, P);
    for (const b of br) {
      leavesAlong(B, b, r, b.depth ? 3 : 5, (p, t, show, i) => {
        compoundLeaf(B, p, outward(t, i * 2.4 + b.yaw, 1.15), 0.08 * show, 4, 'narrow', 0.026 * show, shade(def.leaf, r), '#4a7a32', 0.4);
      });
      const bs = seg(g, def.st.bud - 0.1 + b.depth * 0.05, def.st.bud);
      if (bs <= 0) continue;
      const tip = b.tip;
      const op = seg(g, def.st.flower - 0.06 + b.depth * 0.04, 1);
      const R = 0.025 + 0.02 * op;
      if (op <= 0) { B.shape(G.sphere(8, 6), tip.p, tip.t, 0.012 * bs + 0.004, 0.018 * bs + 0.004, 0.012 * bs + 0.004, '#5a9a3a'); continue; }
      const col = r() < 0.4 ? '#ffc21a' : def.petal;
      B.shape(G.sphere(10, 8), tip.p.clone().addScaledVector(tip.t, R * 0.25), tip.t, R * 0.6, R * 0.45, R * 0.6, hexMix(col, def.center, 0.3));
      daisyHead(B, tip.p, tip.t, R, col, hexMix(col, def.center, 0.5), op * 0.85, 12, { rings: 3, len: 0.85, width: 0.55, shape: 'round', dome: 0.5, flat: 1.2, curl: -0.2 });
    }
  },

  chamomile(B, def, g, r) {
    const gs = seg(g, def.st.germ, def.st.bud);
    cotyledons(B, V(0, 0.02, 0), 0.022 * (1 - seg(gs, 0.15, 0.35)));
    const P = {
      stems: 5, side: 3, h: def.height, pitch0: 0.08, pitchVar: 0.35, rad: 0.0035, stagger: 0.07, dur: 0.6,
      bend: 0.25, stemColor: () => '#6aa04a', sides: 4, atMin: 0.35, atMax: 0.8,
    };
    const br = drawSkeleton(B, skeleton(r, P), gs, P);
    for (const b of br) {
      leavesAlong(B, b, r, b.depth ? 2 : 4, (p, t, show, i) => {
        compoundLeaf(B, p, outward(t, i * 2.4 + b.yaw, 1.0), 0.07 * show, 5, 'narrow', 0.012 * show, shade(def.leaf, r), '#6aa04a', 0.3);
      });
      const bs = seg(g, def.st.bud - 0.08 + b.depth * 0.03, def.st.bud + 0.02);
      if (bs <= 0) continue;
      const op = seg(g, def.st.flower - 0.06 + r() * 0.06, 1);
      const tip = b.tip;
      if (op <= 0) { B.ball(tip.p, 0.007 * bs + 0.002, '#9ac86a'); continue; }
      daisyHead(B, tip.p, tip.t.clone().add(V(0, 0.5, 0)), 0.022, def.petal, def.center, op, 13, { dome: 0.6, width: 0.3 });
    }
  },

  tomato(B, def, g, r) {
    const gs = seg(g, def.st.germ, def.st.flower);
    cotyledons(B, V(0, 0.035, 0), 0.035 * (1 - seg(gs, 0.15, 0.4)), '#7ab84a');
    // the stake
    if (gs > 0.2) {
      stem(B, [V(0.05, -0.05, -0.03), V(0.05, def.height * 1.02, -0.03)], 0.007, 0.006, '#c8a46a', 5);
    }
    const P = {
      stems: 1, side: 5, h: def.height * 0.95, pitch0: 0.03, pitchVar: 0.05, rad: 0.009, stagger: 0, dur: 0.85,
      bend: 0.1, stemColor: () => '#5a9a3a', sides: 5, atMin: 0.18, atMax: 0.82, sideMin: 0.35, sideMax: 0.5, levels: 1, sideTilt: 1.6,
    };
    const sk = skeleton(r, P);
    sk[0].off = 0;
    const br = drawSkeleton(B, sk, gs, P);
    let truss = 0;
    for (const b of br) {
      leavesAlong(B, b, r, b.depth ? 2 : 6, (p, t, show, i) => {
        compoundLeaf(B, p, outward(t, i * 2.6 + 0.5, 1.15), 0.2 * show * (b.depth ? 0.8 : 1), 3, 'tooth', 0.055 * show, shade(def.leaf, r), '#5a9a3a', 0.6);
      });
      if (b.depth === 0) continue;
      // a truss of flowers then fruit on each side shoot
      truss++;
      const at = b.path.at(0.5);
      const bs = seg(g, def.st.bud - 0.06 + truss * 0.02, def.st.bud + 0.04);
      if (bs <= 0) continue;
      const hang = at.p.clone().add(V(0, -0.02, 0)).addScaledVector(dirFrom(b.yaw + 0.8, 1.4), 0.06);
      B.tube([at.p, hang], [0.003, 0.0025], '#5a9a3a', 4);
      const fr = seg(g, def.st.fruit - 0.04 + truss * 0.015, def.st.fruit + 0.04);
      for (let k = 0; k < 4; k++) {
        const fp = hang.clone().add(V(Math.cos(k * 1.7) * 0.035, -0.03 - k * 0.012, Math.sin(k * 1.7) * 0.035));
        B.tube([hang, fp], [0.0018, 0.0015], '#5a9a3a', 3);
        if (fr <= 0) {
          const op = seg(g, def.st.flower - 0.04 + k * 0.01, def.st.flower + 0.04);
          if (op <= 0) B.ball(fp, 0.006 * bs, '#8ac84a');
          else starFlower(B, fp, DOWN.clone().add(V(0.3, 0, 0)), 0.018, def.petal, def.center, op, 5, 'oval');
        } else {
          const ripe = seg(g, 0.74 + k * 0.04 + truss * 0.01, 0.97);
          const fs = seg(g, def.st.fruit - 0.04, 0.85);
          fruit(B, def, fp.clone().add(V(0, -0.025 * fs, 0)), 0.012 + 0.028 * fs * r.range(0.85, 1.1), ripe);
        }
      }
    }
  },

  blueberry(B, def, g, r) {
    const gs = seg(g, 0, def.st.bud);
    const P = {
      stems: 6, side: 3, h: def.height, pitch0: 0.12, pitchVar: 0.4, rad: 0.009, stagger: 0.05, dur: 0.7,
      bend: 0.2, stemColor: (b) => (b.depth ? '#8a5a3a' : '#7a5a3a'), sides: 5, scale: (x) => lerp(0.35, 1, x), atMin: 0.4, atMax: 0.85,
    };
    const br = drawSkeleton(B, skeleton(r, P), Math.max(gs, 0.25), P);
    let cl = 0;
    for (const b of br) {
      leavesAlong(B, b, r, b.depth ? 5 : 7, (p, t, show, i) => {
        leafAt(B, p, outward(t, i * 2.4 + b.yaw, 1.1), 0.065 * Math.max(show, seg(gs, 0, 0.3)), 0.032, shade(def.leaf, r), 'oval', 0.25, 0.12);
      });
      if (!b.depth) continue;
      cl++;
      const bs = seg(g, def.st.bud - 0.06 + cl * 0.005, def.st.bud + 0.03);
      if (bs <= 0) continue;
      const at = b.path.at(0.7);
      const fr = seg(g, def.st.fruit - 0.04, def.st.fruit + 0.03);
      for (let k = 0; k < 5; k++) {
        const fp = at.p.clone().add(V(Math.cos(k * 1.3 + cl) * 0.025, -0.02 - (k % 3) * 0.012, Math.sin(k * 1.3 + cl) * 0.025));
        B.tube([at.p, fp], [0.0015, 0.0012], '#7a6a3a', 3);
        if (fr <= 0) {
          const op = seg(g, def.st.flower - 0.04, def.st.flower + 0.04);
          B.shape(G.sphere(8, 6), fp, DOWN, 0.007 + 0.003 * op, 0.011 + 0.002 * op, 0.007 + 0.003 * op, hexMix('#e0f0c0', def.petal, op));
        } else {
          const ripe = seg(g, 0.68 + ((k * 7 + cl * 3) % 10) * 0.025, 0.98);
          fruit(B, def, fp, 0.008 + 0.006 * seg(g, def.st.fruit, 0.8), ripe);
        }
      }
    }
  },

  raspberry(B, def, g, r) {
    const gs = seg(g, 0, def.st.bud);
    const canes = 5;
    let cl = 0;
    for (let c = 0; c < canes; c++) {
      const cs = seg(gs, c * 0.1, c * 0.1 + 0.6);
      if (cs <= 0) continue;
      const yaw = c * 1.256 + r() * 0.4;
      const H = def.height * r.range(0.8, 1) * lerp(0.15, 1, cs);
      const pts = curve(V(Math.cos(yaw) * 0.03, 0, Math.sin(yaw) * 0.03), dirFrom(yaw, r.range(0.04, 0.18)), H, 6, V(Math.cos(yaw), -0.3, Math.sin(yaw)), 0.25);
      stem(B, pts, 0.008, 0.005, c % 2 ? '#8a4a3a' : '#7a5a3a', 5);
      const path = new Path(pts);
      for (let i = 1; i < 7; i++) {
        const a = path.at(i / 7);
        B.shape(G.cone(4), a.p, outward(a.t, i * 2.0, 1.4), 0.002, 0.008, 0.002, '#b86a5a');
      }
      const nl = 6;
      for (let i = 0; i < nl; i++) {
        const f = 0.2 + 0.75 * (i / nl);
        if (f > cs + 0.15) continue;
        const a = path.at(f);
        const show = seg(cs, f * 0.8, f * 0.8 + 0.3);
        trifoliate(B, a.p, outward(a.t, yaw + i * 2.4, 1.0), 0.06 * show, 0.075 * show, shade(def.leaf, r), 'tooth');
      }
      // fruiting side shoots in the top half
      for (let k = 0; k < 2; k++) {
        cl++;
        const bs = seg(g, def.st.bud - 0.06 + cl * 0.008, def.st.bud + 0.04);
        if (bs <= 0) continue;
        const a = path.at(0.6 + k * 0.22);
        const fr = seg(g, def.st.fruit - 0.04, def.st.fruit + 0.03);
        for (let j = 0; j < 3; j++) {
          const fp = a.p.clone().addScaledVector(dirFrom(yaw + j * 2.1 + k, 1.4), 0.03).add(V(0, -0.02 - j * 0.006, 0));
          B.tube([a.p, fp], [0.0015, 0.0012], '#6a8a3a', 3);
          if (fr <= 0) {
            const op = seg(g, def.st.flower - 0.04, def.st.flower + 0.04);
            if (op <= 0) B.ball(fp, 0.006, '#9ac86a');
            else starFlower(B, fp, V(0.2, -1, 0.1), 0.014, def.petal, def.center, op, 5, 'round');
          } else {
            const ripe = seg(g, 0.82 + ((j + cl) % 4) * 0.035, 0.99);
            fruit(B, def, fp, 0.008 + 0.008 * seg(g, def.st.fruit, 0.85), ripe);
          }
        }
      }
    }
  },

  strawberry(B, def, g, r) {
    const gs = seg(g, 0, def.st.bud);
    B.shape(G.sphere(10, 8), V(0, 0.005, 0), UP, 0.03, 0.02, 0.03, '#7a5a3a');
    const nl = 3 + Math.floor(gs * 7);
    for (let i = 0; i < nl; i++) {
      const s = seg(gs, i / 12, i / 12 + 0.3) * 0.75 + 0.25 * (i < 3 ? 1 : 0);
      const yaw = i * 2.4 + r() * 0.3;
      const tip = V(Math.cos(yaw) * 0.08, 0.13, Math.sin(yaw) * 0.08).multiplyScalar(lerp(0.4, 1, s) * r.range(0.85, 1.1));
      const pts = curve(V(0, 0.01, 0), tip.clone().normalize(), tip.length(), 4, V(Math.cos(yaw), -0.6, Math.sin(yaw)), 0.4);
      stem(B, pts, 0.003, 0.0022, '#6aa04a', 4);
      const end = pts[pts.length - 1];
      trifoliate(B, end, dirFrom(yaw, 1.15), 0.06 * s, 0.075 * s, shade(def.leaf, r), 'tooth');
    }
    // flower stalks arch out; berries hang over the pot edge
    for (let k = 0; k < 3; k++) {
      const bs = seg(g, def.st.bud - 0.08 + k * 0.03, def.st.bud + 0.02);
      if (bs <= 0) continue;
      const yaw = k * 2.1 + 0.5;
      const fr = seg(g, def.st.fruit - 0.04 + k * 0.02, def.st.fruit + 0.04);
      const droop = lerp(0.2, 1.2, fr);
      const pts = curve(V(0, 0.01, 0), dirFrom(yaw, 0.5), 0.12 + 0.06 * bs, 5, V(Math.cos(yaw), -1, Math.sin(yaw)).normalize(), droop);
      stem(B, pts, 0.0025, 0.002, '#7aa84a', 4);
      const end = pts[pts.length - 1];
      for (let j = 0; j < 2; j++) {
        const fp = end.clone().add(V(Math.cos(yaw + j * 1.2) * 0.02, -0.01 - j * 0.01, Math.sin(yaw + j * 1.2) * 0.02));
        B.tube([end, fp], [0.0018, 0.0015], '#7aa84a', 3);
        if (fr <= 0) {
          const op = seg(g, def.st.flower - 0.04 + j * 0.02, def.st.flower + 0.03);
          if (op <= 0) B.ball(fp, 0.005, '#9ac86a');
          else starFlower(B, fp, dirFrom(yaw, 0.9), 0.016, def.petal, def.center, op, 5, 'round');
        } else {
          const ripe = seg(g, 0.75 + j * 0.06 + k * 0.03, 0.97);
          fruit(B, def, fp.clone().add(V(0, -0.012, 0)), 0.008 + 0.012 * seg(g, def.st.fruit, 0.82), ripe);
        }
      }
    }
    // runners with baby plants
    const run = seg(g, 0.72, 0.95);
    if (run > 0) {
      const yaw = 4.4;
      const pts = curve(V(0, 0.01, 0), dirFrom(yaw, 1.2), 0.3 * run, 6, V(Math.cos(yaw), -0.8, Math.sin(yaw)), 0.6);
      stem(B, pts, 0.0018, 0.0016, '#c85a4a', 3);
      const end = pts[pts.length - 1];
      for (let i = 0; i < 3; i++) trifoliate(B, end, dirFrom(i * 2.1, 0.8), 0.03 * run, 0.035 * run, def.leaf, 'tooth');
    }
  },

  jasmine(B, def, g, r) {
    const gs = seg(g, 0, def.st.bud);
    const H = def.height;
    // a bamboo obelisk to climb
    const tipP = V(0, H * 1.02, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      stem(B, [V(Math.cos(a) * 0.15, -0.04, Math.sin(a) * 0.15), tipP], 0.005, 0.004, '#c8a46a', 4);
    }
    for (const h of [0.3, 0.62]) {
      const ring = [];
      const rr = 0.15 * (1 - h / 1.02);
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU; ring.push(V(Math.cos(a) * rr, H * h, Math.sin(a) * rr)); }
      stem(B, ring, 0.0025, 0.0025, '#c8a46a', 3);
    }
    for (let v = 0; v < 2; v++) {
      const pts = [];
      const N = 40;
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const rr = lerp(0.14, 0.03, s) + 0.012;
        const a = s * TAU * 2.2 + v * Math.PI;
        pts.push(V(Math.cos(a) * rr, s * H * 0.97, Math.sin(a) * rr));
      }
      const path = new Path(pts);
      const grown = lerp(0.1, 1, smooth(seg(gs, v * 0.1, 0.9)));
      const vis = new Path(path.cut(grown));
      stem(B, vis.pts, 0.004, 0.0025, '#5a8a3a', 4);
      const nl = Math.floor(22 * grown);
      for (let i = 0; i < nl; i++) {
        const f = (i + 0.5) / 22;
        const a = path.at(f);
        const show = seg(grown, f, f + 0.12);
        const out = V(a.p.x, 0, a.p.z).normalize();
        compoundLeaf(B, a.p, out.clone().add(V(0, 0.4, 0)).add(a.t.clone().multiplyScalar(0.3)), 0.11 * show, 2, 'oval', 0.05 * show, shade(def.leaf, r), '#4a7a3a', 0.25);
      }
      for (let c = 0; c < 8; c++) {
        const f = 0.25 + c * 0.09;
        if (f > grown) continue;
        const bs = seg(g, def.st.bud - 0.08 + c * 0.01, def.st.bud + 0.03);
        if (bs <= 0) continue;
        const a = path.at(f);
        const out = V(a.p.x, 0, a.p.z).normalize();
        const base = a.p.clone().addScaledVector(out, 0.03);
        for (let k = 0; k < 4; k++) {
          const fp = base.clone().add(V(Math.cos(k * 1.6 + c) * 0.032, 0.02 * (k % 2), Math.sin(k * 1.6 + c) * 0.032)).addScaledVector(out, 0.015);
          const op = seg(g, def.st.flower - 0.06 + k * 0.02 + c * 0.005, def.st.flower + 0.04);
          if (op <= 0) B.shape(G.sphere(6, 5), fp, out.clone().add(V(0, 0.5, 0)), 0.006, 0.018, 0.006, hexMix('#ffffff', '#ff8ab0', 0.6));
          else starFlower(B, fp, out.clone().add(V(0, 0.4, 0)), 0.03, def.petal, def.center, op, 5, 'oval');
        }
      }
    }
  },

  pumpkin: (B, def, g, r, ctx) => vine(B, def, g, r, ctx, { runners: 2, len: 1.7, leaf: 0.16, lobes: 5, leafShape: 'wide', fruitR: 0.17, fruits: 2, flowerR: 0.06 }),
  watermelon: (B, def, g, r, ctx) => vine(B, def, g, r, ctx, { runners: 3, len: 1.4, leaf: 0.1, lobes: 5, leafShape: 'oval', fruitR: 0.11, fruits: 2, flowerR: 0.025, lacy: true }),

  lemon: (B, def, g, r) => tree(B, def, g, r, { leaf: 'oval', leafLen: 0.085, round: 0.8, fruitR: 0.04, flowerR: 0.018, fruits: 8 }),
  orange: (B, def, g, r) => tree(B, def, g, r, { leaf: 'oval', leafLen: 0.08, round: 1, fruitR: 0.045, flowerR: 0.018, fruits: 9 }),
  apple: (B, def, g, r) => tree(B, def, g, r, { leaf: 'tooth', leafLen: 0.08, round: 1.1, fruitR: 0.045, flowerR: 0.022, fruits: 9, pink: true }),
};

// A compound leaf: a stalk with pairs of leaflets and one on the end.
function compoundLeaf(B, base, dir, len, pairs, shape, size, color, stalk = '#4a7a32', droop = 0.4) {
  if (len < 0.003) return;
  const pts = curve(base, dir, len, 4, DOWN, droop);
  stem(B, pts, Math.max(0.0012, len * 0.025), Math.max(0.0008, len * 0.012), stalk, 3);
  const path = new Path(pts);
  for (let i = 0; i < pairs; i++) {
    const f = 0.3 + 0.6 * (i / pairs);
    const a = path.at(f);
    const side = new THREE.Vector3().crossVectors(a.t, UP);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    for (const s of [-1, 1]) {
      const d = side.clone().multiplyScalar(s).addScaledVector(a.t, 0.6).add(V(0, 0.15, 0)).normalize();
      leafAt(B, a.p, d, size * (0.75 + 0.25 * f), size * 0.45, color, shape, 0.25, 0.12);
    }
  }
  const end = path.at(1);
  leafAt(B, end.p, end.t.clone().add(V(0, 0.2, 0)), size, size * 0.45, color, shape, 0.25, 0.12);
}

function trifoliate(B, base, dir, size, width, color, shape) {
  if (size < 0.003) return;
  const d = dir.clone().normalize();
  const side = new THREE.Vector3().crossVectors(d, UP);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  for (const s of [-0.9, 0, 0.9]) {
    const ld = d.clone().addScaledVector(side, s).add(V(0, 0.15, 0)).normalize();
    leafAt(B, base, ld, size, width * 0.75, color, shape, 0.2, 0.15);
  }
}

// Vines spill over the rim of the pot and wander across the ground.
function vine(B, def, g, r, ctx, P) {
  const gs = seg(g, def.st.germ, def.st.bud + 0.05);
  const potR = ctx.potR ?? 0.3, potH = ctx.potH ?? 0.3;
  cotyledons(B, V(0, 0.03, 0), (def.model === 'pumpkin' ? 0.06 : 0.04) * (1 - seg(gs, 0.15, 0.35)), '#7ab84a');
  const baseYaw = ctx.outYaw ?? r() * TAU;
  let fruitsLeft = P.fruits;
  for (let k = 0; k < P.runners; k++) {
    const yaw = baseYaw + (k - (P.runners - 1) / 2) * 1.1 + r.range(-0.2, 0.2);
    const out = V(Math.cos(yaw), 0, Math.sin(yaw));
    const side = V(-out.z, 0, out.x);
    const pts = [V(0, 0.01, 0), out.clone().multiplyScalar(potR * 0.5).add(V(0, 0.07, 0)), out.clone().multiplyScalar(potR + 0.04).add(V(0, 0.04, 0)), out.clone().multiplyScalar(potR + 0.1).add(V(0, -potH * 0.55, 0)), out.clone().multiplyScalar(potR + 0.18).add(V(0, -potH + 0.02, 0))];
    let p = pts[pts.length - 1].clone();
    let wob = r() * 6;
    const groundLen = P.len - 0.2 - potR;
    for (let i = 0; i < 8; i++) {
      wob += 0.7;
      p = p.clone().addScaledVector(out, groundLen / 8).addScaledVector(side, Math.sin(wob) * 0.05);
      p.y = -potH + 0.02;
      pts.push(p);
    }
    const path = new Path(pts);
    const grown = lerp(0.08, 1, smooth(seg(gs, k * 0.08, 0.85)));
    const vis = path.cut(grown);
    stem(B, vis, 0.007, 0.004, '#5a9a3a', 5);
    const nl = 9;
    for (let i = 0; i < nl; i++) {
      const f = (i + 0.4) / nl;
      if (f > grown) continue;
      const show = seg(grown, f, f + 0.15);
      const a = path.at(f);
      const pet = a.p.clone().add(V(0, 0.08 * show + 0.02, 0)).addScaledVector(side, ((i % 2) * 2 - 1) * 0.03);
      B.tube([a.p, pet], [0.004, 0.003], '#6aa84a', 4);
      const ls = P.leaf * show * r.range(0.85, 1.15);
      const ld = dirFrom(yaw + ((i % 2) * 2 - 1) * 1.2, 1.25);
      for (let l = 0; l < P.lobes; l++) {
        const sp = (l - (P.lobes - 1) / 2) * (P.lacy ? 0.55 : 0.42);
        const d = ld.clone().applyAxisAngle(UP, sp).add(V(0, 0.15, 0)).normalize();
        leafAt(B, pet, d, ls * (1 - Math.abs(sp) * 0.25), ls * (P.lacy ? 0.32 : 0.7), shade(def.leaf, r), P.leafShape, 0.35, 0.12);
      }
      // tendril
      if (i % 3 === 1) {
        const tp = [];
        for (let t = 0; t <= 8; t++) tp.push(a.p.clone().add(V(Math.cos(t * 1.4) * 0.015, 0.01 + t * 0.004, Math.sin(t * 1.4) * 0.015)).addScaledVector(side, 0.04));
        stem(B, tp, 0.0012, 0.001, '#8ac85a', 3);
      }
    }
    // flowers, then fruit sitting on the ground
    for (let i = 0; i < 2; i++) {
      const f = 0.55 + i * 0.25;
      if (f > grown) continue;
      const a = path.at(f);
      const isFruit = i === 0 && fruitsLeft > 0;
      const bs = seg(g, def.st.bud - 0.06, def.st.bud + 0.04);
      if (bs <= 0) continue;
      const fr = seg(g, def.st.fruit - 0.04, def.st.fruit + 0.04);
      if (isFruit && fr > 0) {
        const fs = seg(g, def.st.fruit - 0.04, 0.9);
        const R = P.fruitR * lerp(0.15, 1, smooth(fs)) * (k === 0 ? 1 : 0.85);
        const fp = a.p.clone().addScaledVector(side, 0.12 + R * 0.6).add(V(0, R * 0.7 - 0.01, 0));
        fruit(B, def, fp, R, seg(g, 0.75, 0.98));
        continue;
      }
      const op = seg(g, def.st.flower - 0.04 + i * 0.03, def.st.flower + 0.05);
      const fp = a.p.clone().add(V(0, 0.03, 0)).addScaledVector(side, -0.03);
      if (op <= 0 || (fr > 0.8 && !isFruit && g > 0.8)) { B.ball(fp, 0.01 * bs, '#9ac85a', 1.6); continue; }
      const R = P.flowerR * op;
      B.shape(G.cone(10), fp.clone().add(V(0, R * 0.6, 0)), DOWN, R * 0.45, R * 1.2, R * 0.45, def.petal);
      starFlower(B, fp.clone().add(V(0, R * 1.15, 0)), UP, R * 0.8, def.petal, def.center, op, 5, 'round');
    }
    if (fruitsLeft > 0) fruitsLeft--;
  }
}

// Trees: a trunk that thickens, branches that split, leaf clusters, blossom
// and fruit.
function tree(B, def, g, r, P) {
  const gs = seg(g, 0, def.st.bud + 0.1);
  const H = def.height;
  const trunkH = H * 0.48 * lerp(0.45, 1, smooth(gs));
  const lean = V(r.range(-0.06, 0.06), 1, r.range(-0.06, 0.06));
  const tp = curve(V(0, 0, 0), lean, trunkH, 5, UP, 0.05);
  const tr = lerp(0.012, 0.04, smooth(gs));
  stem(B, tp, tr, tr * 0.7, '#7a5a3a', 7);
  const trunk = new Path(tp);
  const prim = 5;
  const spots = [];
  for (let i = 0; i < prim; i++) {
    const bg = seg(gs, i * 0.05, 0.45 + i * 0.07);
    const yaw = i * 2.4 + r() * 0.5;
    const at = trunk.at(0.62 + (i / prim) * 0.38);
    if (bg <= 0) { spots.push({ p: trunk.at(1).p.clone().add(V(Math.cos(yaw) * 0.03, 0.02 * i, Math.sin(yaw) * 0.03)), d: dirFrom(yaw, 0.5), grow: 0.4 }); continue; }
    const len = H * 0.32 * P.round * r.range(0.8, 1.1) * lerp(0.2, 1, bg);
    const bp = curve(at.p, dirFrom(yaw, r.range(0.55, 0.85)), len, 4, UP, 0.35);
    stem(B, bp, tr * 0.55, tr * 0.25, '#7a5a3a', 5);
    const path = new Path(bp);
    spots.push({ p: path.at(1).p, d: path.at(1).t, grow: bg });
    for (let j = 0; j < 2; j++) {
      const sg = seg(gs, 0.25 + i * 0.05 + j * 0.08, 0.75 + j * 0.1);
      const a = path.at(0.45 + j * 0.3);
      if (sg <= 0) { spots.push({ p: a.p, d: a.t, grow: 0.3 }); continue; }
      const syaw = yaw + (j ? 1 : -1) * r.range(0.6, 1.2);
      const sp = curve(a.p, dirFrom(syaw, r.range(0.7, 1.1)), len * 0.6 * lerp(0.3, 1, sg), 3, UP, 0.4);
      stem(B, sp, tr * 0.3, tr * 0.15, '#7a5a3a', 4);
      const spath = new Path(sp);
      spots.push({ p: spath.at(1).p, d: spath.at(1).t, grow: sg });
      spots.push({ p: spath.at(0.5).p, d: spath.at(0.5).t, grow: sg * 0.8 });
    }
  }
  // leaf clusters
  for (const s of spots) {
    const n = 12;
    for (let k = 0; k < n; k++) {
      const d = dirFrom(k * 2.4 + r() * 0.4, r.range(0.3, 1.6)).addScaledVector(s.d, 0.4).normalize();
      const sz = P.leafLen * 1.35 * lerp(0.45, 1, s.grow) * r.range(0.85, 1.15);
      leafAt(B, s.p, d, sz, sz * 0.48, shade(def.leaf, r, 0.1), P.leaf, 0.25, 0.14);
    }
  }
  // blossom, then fruit hanging under the clusters
  const bs = seg(g, def.st.bud - 0.06, def.st.bud + 0.03);
  if (bs <= 0) return;
  const fr = seg(g, def.st.fruit - 0.04, def.st.fruit + 0.04);
  const order = spots.map((s, i) => ({ s, k: (i * 7) % spots.length })).sort((a, b) => a.k - b.k).map((o) => o.s);
  const n = Math.min(order.length, P.fruits);
  for (let i = 0; i < order.length; i++) {
    const s = order[i];
    const below = s.p.clone().add(V(0, -0.03, 0)).addScaledVector(s.d, 0.01);
    if (fr > 0 && i < n) {
      const fs = seg(g, def.st.fruit - 0.04 + i * 0.01, 0.85);
      const R = P.fruitR * 1.3 * lerp(0.2, 1, smooth(fs));
      B.tube([s.p, below.clone().add(V(0, -R * 0.4, 0))], [0.002, 0.0015], '#5a6a2a', 3);
      fruit(B, def, below.clone().add(V(0, -R * 1.1, 0)), R, seg(g, 0.7 + i * 0.02, 0.97));
      continue;
    }
    if (fr > 0.6) continue;
    const op = seg(g, def.st.flower - 0.05 + (i % 4) * 0.02, def.st.flower + 0.05);
    for (let k = 0; k < 3; k++) {
      const fp = s.p.clone().add(V(Math.cos(k * 2.1 + i) * 0.03, 0.015, Math.sin(k * 2.1 + i) * 0.03));
      if (op <= 0) B.ball(fp, 0.006 * bs + 0.002, P.pink ? '#ff9ab8' : '#d8b0d8', 1.3, G.sphere(6, 5));
      else starFlower(B, fp, V(Math.cos(k * 2.1 + i), 1, Math.sin(k * 2.1 + i)), P.flowerR, P.pink ? hexMix(def.petal, '#ff9ab8', 0.4 * (1 - op)) : def.petal, def.center, op, 5, 'round');
    }
  }
}

// ── Public ─────────────────────────────────────────────────────────────────

export function buildPlant(id, g, seed, ctx = {}) {
  const def = PLANTS[id];
  const B = new Builder();
  const r = rng(seed);
  g = clamp(g);
  if (def.start === 'seeds' && g < def.st.germ) {
    germinate(B, def, g / def.st.germ, r);
  } else {
    MODELS[def.model](B, def, g, r, ctx);
  }
  return B;
}

export function plantMesh(id, g, seed, ctx) {
  const B = buildPlant(id, g, seed, ctx);
  if (B.empty) return null;
  return B.mesh();
}

export function stageName(id, g) {
  const def = PLANTS[id];
  const s = def.st;
  if (g >= 1) return def.kind.includes('Fruit') ? 'Ripe, ready to pick!' : 'In full bloom, ready to pick!';
  if (g < s.germ) return def.start === 'seeds' ? 'Sprouting' : def.start === 'a bulb' ? 'Waking up' : 'Settling in';
  if (def.model === 'tulip' && g < 0.38) return 'Sleeping in the cold (that’s normal!)';
  if (g < s.bud - 0.1) {
    const k = (g - s.germ) / (s.bud - 0.1 - s.germ);
    if (def.model === 'pumpkin' || def.model === 'watermelon') return k < 0.4 ? 'Growing leaves' : 'Vines spreading';
    if (def.model === 'jasmine') return 'Climbing';
    if (def.model === 'sunflower') return k < 0.4 ? 'Growing leaves' : 'Shooting up';
    return k < 0.4 ? 'Growing leaves' : 'Growing more stems';
  }
  if (g < s.flower) return 'Budding';
  if (s.fruit && g >= s.fruit) return 'Fruit ripening';
  return 'Flowering';
}
