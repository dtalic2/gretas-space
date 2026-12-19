// Small shared pieces: maths, a seeded random, the cartoon materials, canvas
// textures, and a Builder that merges many little shapes (leaves, petals,
// stems) into one mesh with the colours baked into its vertices, so a whole
// plant or shelf draws in a single call.

import * as THREE from '../vendor/three.module.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const seg = (g, a, b) => (b <= a ? (g >= a ? 1 : 0) : clamp((g - a) / (b - a)));
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * (1 - Math.exp(-k * dt));
}

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
  return f;
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ── Materials ──────────────────────────────────────────────────────────────

let gradient = null;
export function gradientMap() {
  if (gradient) return gradient;
  const data = new Uint8Array([105, 105, 105, 255, 175, 175, 175, 255, 232, 232, 232, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const cache = new Map();
export function toon(color, opts = {}) {
  const key = `${color}|${opts.side || 0}|${opts.opacity || 1}|${opts.emissive || ''}|${opts.map ? opts.map.uuid : ''}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap() });
    if (opts.side) m.side = opts.side;
    if (opts.map) m.map = opts.map;
    if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.ei ?? 0.5; }
    if (opts.opacity && opts.opacity < 1) { m.transparent = true; m.opacity = opts.opacity; m.depthWrite = false; }
    cache.set(key, m);
  }
  return m;
}

let vtx = null;
export function vertexToon() {
  if (!vtx) vtx = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradientMap(), side: THREE.DoubleSide });
  return vtx;
}

export function basic(color, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color, ...opts });
  return m;
}

// ── Shared unit geometry ───────────────────────────────────────────────────

const geos = new Map();
function geo(key, make) {
  let g = geos.get(key);
  if (!g) { g = make(); geos.set(key, g); }
  return g;
}
export const G = {
  sphere: (w = 16, h = 12) => geo(`s${w}x${h}`, () => new THREE.SphereGeometry(1, w, h)),
  ico: (d = 1) => geo(`i${d}`, () => new THREE.IcosahedronGeometry(1, d)),
  cyl: (n = 12, top = 1) => geo(`c${n}|${top}`, () => new THREE.CylinderGeometry(top, 1, 1, n)),
  cone: (n = 12) => geo(`k${n}`, () => new THREE.ConeGeometry(1, 1, n)),
  box: () => geo('b', () => new THREE.BoxGeometry(1, 1, 1)),
  capsule: () => geo('cap', () => new THREE.CapsuleGeometry(1, 1, 6, 12)),
  torus: (t = 0.25, n = 16) => geo(`t${t}|${n}`, () => new THREE.TorusGeometry(1, t, 6, n)),
  plane: () => geo('p', () => new THREE.PlaneGeometry(1, 1)),
};

// One mesh, positioned and scaled, added to a parent.
export function part(parent, geometry, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

// ── Canvas textures ────────────────────────────────────────────────────────

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, "Segoe UI", sans-serif';

// ── Builder: merge parts into one vertex-coloured mesh ─────────────────────

const _m = new THREE.Matrix4();
const _n = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

const flatCache = new WeakMap();
function flat(g) {
  let f = flatCache.get(g);
  if (!f) {
    f = g.index ? g.toNonIndexed() : g;
    if (!f.attributes.normal) f.computeVertexNormals();
    flatCache.set(g, f);
  }
  return f;
}

export class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
  }

  // Add a geometry through a matrix, in one colour (or a function of the
  // vertex's local position, for stripes and blushes).
  add(geometry, matrix, color) {
    const g = flat(geometry);
    const p = g.attributes.position.array;
    const nn = g.attributes.normal.array;
    _n.getNormalMatrix(matrix);
    const e = matrix.elements;
    const ne = _n.elements;
    const fn = typeof color === 'function' ? color : null;
    if (!fn) _c.set(color);
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      this.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const a = nn[i], b = nn[i + 1], c = nn[i + 2];
      let nx = ne[0] * a + ne[3] * b + ne[6] * c, ny = ne[1] * a + ne[4] * b + ne[7] * c, nz = ne[2] * a + ne[5] * b + ne[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1;
      this.nor.push(nx / l, ny / l, nz / l);
      if (fn) { _c.set(fn(x, y, z)); }
      this.col.push(_c.r, _c.g, _c.b);
    }
  }

  // Place a unit shape at p, pointing its +Y along dir, scaled (sx, sy, sz).
  shape(geometry, p, dir, sx, sy, sz, color, spin = 0) {
    _q.setFromUnitVectors(UP, _v.copy(dir).normalize());
    if (spin) _q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
    _s.set(sx, sy ?? sx, sz ?? sx);
    _m.compose(p, _q, _s);
    this.add(geometry, _m, color);
  }

  ball(p, r, color, sy = 1, geom = G.sphere(10, 8)) {
    _m.compose(p, _q.identity(), _s.set(r, r * sy, r));
    this.add(geom, _m, color);
  }

  // A tapering tube through points, with radii per point.
  tube(points, radii, color, sides = 5) {
    if (points.length < 2) return;
    _c.set(color);
    const r = _c.r, g = _c.g, b = _c.b;
    const rings = [];
    let prevN = null;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const t = new THREE.Vector3().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
      let n = prevN ? prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))) : new THREE.Vector3(1, 0, 0).sub(t.clone().multiplyScalar(t.x));
      if (n.lengthSq() < 1e-6) n = new THREE.Vector3(0, 0, 1).sub(t.clone().multiplyScalar(t.z));
      n.normalize();
      prevN = n;
      const bn = new THREE.Vector3().crossVectors(t, n);
      const ring = [];
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const d = n.clone().multiplyScalar(Math.cos(a)).add(bn.clone().multiplyScalar(Math.sin(a)));
        ring.push({ p: p.clone().addScaledVector(d, radii[i]), n: d });
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const a = rings[i][k], b2 = rings[i][(k + 1) % sides], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % sides];
        for (const v of [a, c, b2, b2, c, d]) {
          this.pos.push(v.p.x, v.p.y, v.p.z);
          this.nor.push(v.n.x, v.n.y, v.n.z);
          this.col.push(r, g, b);
        }
      }
    }
  }

  get empty() { return this.pos.length === 0; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }

  mesh(material = vertexToon()) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}

// ── Leaf and petal shapes ──────────────────────────────────────────────────
// Each lies along +Y from its base (so Builder.shape can point it), width on
// X, face towards +Z, with a fold down the middle and a gentle curl back.

const PROFILES = {
  oval: (t) => 0.5 * Math.pow(Math.sin(Math.PI * t), 0.85),
  heart: (t) => 0.55 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.8),
  narrow: (t) => 0.16 * Math.pow(Math.sin(Math.PI * t), 0.7),
  strap: (t) => 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.5) * (1 - 0.35 * t),
  round: (t) => 0.55 * Math.pow(Math.sin(Math.PI * t), 0.55),
  petal: (t) => 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.9),
  wide: (t) => 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.6),
  spoon: (t) => 0.42 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.6)), 0.8),
  tooth: (t) => 0.5 * Math.pow(Math.sin(Math.PI * t), 0.7) * (1 + 0.12 * Math.sin(t * 40)),
};

export function leafGeo(shape = 'oval', curl = 0.25, fold = 0.18, cup = 0) {
  const key = `leaf|${shape}|${curl.toFixed(2)}|${fold.toFixed(2)}|${cup.toFixed(2)}`;
  return geo(key, () => {
    const prof = PROFILES[shape] || PROFILES.oval;
    const N = 8;
    const pos = [];
    const pt = (t, s) => {
      const w = prof(t) * s;
      const z = (1 - Math.abs(s)) * fold * prof(t) * 2 + Math.abs(s) * cup * prof(t) * 2;
      const bend = curl * t * t;
      // curl bends the leaf backwards (towards -Z) as it goes up
      return [w, t * Math.cos(bend) , z - Math.sin(bend) * t * 0.9];
    };
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      for (const [sa, sb] of [[-1, 0], [0, 1]]) {
        const a = pt(t0, sa), b = pt(t0, sb), c = pt(t1, sa), d = pt(t1, sb);
        pos.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

// A rotation that points +Y along dir and turns the leaf's face to look "up"
// as much as possible (leaves face the sky).
const _ax = new THREE.Vector3();
export function leafMatrix(base, dir, len, width, roll = 0) {
  const d = _v.copy(dir).normalize();
  // face (+Z) should point towards world up projected away from d
  const up = new THREE.Vector3(0, 1, 0);
  let face = up.clone().sub(d.clone().multiplyScalar(up.dot(d)));
  if (face.lengthSq() < 1e-4) face.set(0, 0, 1);
  face.normalize();
  if (roll) face.applyAxisAngle(d, roll);
  const x = _ax.crossVectors(d, face).normalize();
  const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(width), d.clone().multiplyScalar(len), face.multiplyScalar(width));
  m.setPosition(base);
  return m;
}

export function dirFrom(yaw, pitch) {
  // pitch: 0 = straight up, PI/2 = horizontal
  return new THREE.Vector3(Math.sin(pitch) * Math.cos(yaw), Math.cos(pitch), Math.sin(pitch) * Math.sin(yaw));
}

export function hexMix(a, b, t) {
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  return '#' + ca.lerp(cb, clamp(t)).getHexString();
}

export function fmtMoney(n) { return '$' + Math.round(n).toLocaleString(); }

export function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
}
