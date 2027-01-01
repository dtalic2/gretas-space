// ---------- Planes, drones and boats ----------
// The police plane, the drone (with its net) and one getaway boat for every crook.
// Like everything else they are built from the kit and face +z.

import * as THREE from 'three';
import { Kit, shade } from './kit.js';
import { L } from './textures.js';
import { uber } from './materials.js';
import { wood, metal, paint, matte, present } from './furniture.js';
import { flatText } from './characters.js';

const PI = Math.PI;
const NAVY = 0x2350a8,
  WHITE = 0xf6f8fc,
  YELLOW = 0xffd21f,
  GOLD = 0xffc23a;
export const rideMat = uber({ hero: true });

const mesh = (fn, lite) => {
  const k = new Kit();
  k.lite = !!lite;
  fn(k);
  const m = new THREE.Mesh(k.build(), rideMat);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
};
const glass = (color, opacity, o = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o });
const lamp = (c, r = 0.09) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: c }));
  m.userData.c = new THREE.Color(c);
  m.frustumCulled = false;
  return m;
};
const star = (r, n = 0.42) =>
  [...Array(10)].map((_, i) => {
    const a = (i * PI) / 5,
      q = i % 2 ? r * n : r;
    return [Math.sin(a) * q, Math.cos(a) * q];
  });

// ---------- the police plane ----------
function planeBody(k, [BODY, NAVY, YELLOW] = [WHITE, 0x2350a8, 0xffd21f]) {
  const belly = { ...paint(BODY, { r: 0.2 }), n: 28 };
  // body, nose and tail cone, spun round the z axis
  k.lathe(
    [[0.001, -1.72], [0.09, -1.7], [0.17, -1.35], [0.3, -0.85], [0.45, -0.3], [0.53, 0.25], [0.53, 0.75], [0.5, 0.95]],
    { ...belly, rot: [PI / 2, 0, 0], pos: [0, 0.45, 0] },
  );
  k.lathe([[0.5, 0.94], [0.545, 0.96], [0.55, 1.18], [0.5, 1.3], [0.34, 1.36], [0.001, 1.37]], { ...paint(NAVY, { r: 0.18 }), n: 28, rot: [PI / 2, 0, 0], pos: [0, 0.45, 0] });
  // chequered band round the body
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * PI * 2;
k.box(0.172, 0.02, 0.13, { ...matte((i + r) % 2 ? NAVY : 0xffffff, { r: 0.4 }), pos: [Math.sin(a) * 0.532, 0.45 + Math.cos(a) * 0.532, 0.72 + r * 0.13], rot: [0, 0, -a] });
    }
  // cockpit: a dark well, a padded rim and a windscreen
  k.sph(0.4, { ...matte(0x15161c), n: 22, pos: [0, 0.8, -0.12], sc: [0.92, 0.42, 1.25] });
  k.torus(0.36, 0.055, { c: 0x7a4a28, r: 0.55, n: 28, m: 10, pos: [0, 0.93, -0.12], rot: [PI / 2, 0, 0], sc: [1, 1.28, 1] });
  k.at(0, 0.98, 0.42, 0, q => {
    q.slab([[-0.33, 0], [0.33, 0], [0.24, 0.3], [-0.24, 0.3]], 0.03, { c: 0xbfe6ff, r: 0.04, me: 0.3 });
    q.tube([[-0.34, 0, 0], [-0.25, 0.31, 0], [0.25, 0.31, 0], [0.34, 0, 0]], 0.022, { ...metal(0xdfe6ee), n: 6 });
  }, -0.5);
  // wings: navy, with a yellow and blue squares along the back edge
  const W = [[-1.85, -0.18], [-1.72, 0.3], [-0.4, 0.46], [0.4, 0.46], [1.72, 0.3], [1.85, -0.18], [1.75, -0.36], [-1.75, -0.36]];
  k.slab(W, 0.11, { ...paint(NAVY, { r: 0.22 }), bevel: 0.035, pos: [0, 0.3, 0.3], rot: [PI / 2, 0, 0] });
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) k.box(0.3, 0.124, 0.2, { ...matte(i % 2 ? shade(NAVY, 1.35) : YELLOW, { r: 0.35 }), pos: [s * (0.68 + i * 0.3), 0.3, 0.05] });
  for (const s of [-1, 1]) k.cap(0.07, 0.42, { ...paint(YELLOW), n: 10, pos: [s * 1.83, 0.3, 0.24], rot: [PI / 2, 0, 0] });
  // tail
  k.slab([[-0.72, -0.12], [-0.62, 0.2], [0.62, 0.2], [0.72, -0.12], [0.6, -0.24], [-0.6, -0.24]], 0.08, { ...paint(YELLOW), bevel: 0.025, pos: [0, 0.55, -1.48], rot: [PI / 2, 0, 0] });
  k.at(0, 0.5, -1.45, -PI / 2, q => {
    q.slab([[-0.32, 0], [0.42, 0], [0.12, 0.72], [-0.02, 0.84], [-0.28, 0.84], [-0.38, 0.7]], 0.1, { ...paint(NAVY, { r: 0.22 }), bevel: 0.03 });
    q.slab(star(0.19), 0.13, { ...metal(GOLD), pos: [-0.12, 0.5, 0] });
  });
  // wheels in little spats
  for (const s of [-1, 1]) {
    k.tube([[s * 0.35, 0.18, 0.45], [s * 0.6, -0.14, 0.5]], 0.045, { ...metal(0xaab4c0), n: 7 });
    k.cyl(0.17, 0.17, 0.12, { ...matte(0x15161a), n: 18, pos: [s * 0.62, -0.18, 0.5], rot: [0, 0, PI / 2] });
    k.sph(0.2, { ...paint(YELLOW), n: 14, pos: [s * 0.62, -0.12, 0.47], sc: [0.55, 0.75, 1.3] });
  }
  for (const s of [-1, 1]) k.tube([[s * 0.4, 0.4, 1.1], [s * 0.6, 0.33, 0.95], [s * 0.66, 0.3, 0.62]], 0.04, { ...metal(0x8a929c), n: 7 });
}
function propeller(k) {
  for (let i = 0; i < 3; i++)
    k.at(0, 0, 0, 0, q => {
      q.rbox(0.15, 0.66, 0.045, 0.02, { ...wood(0x8a5a30), r: 0.35, pos: [0, 0.36, 0], rot: [0, 0.35, 0] });
      q.rbox(0.155, 0.14, 0.05, 0.02, { ...paint(YELLOW), pos: [0, 0.64, 0], rot: [0, 0.35, 0] });
    }, 0, (i * PI * 2) / 3);
  k.sph(0.16, { ...paint(0xe8323f, { r: 0.15 }), n: 16, sc: [1, 1, 1.25] });
}
export function makePlane(colours) {
  const root = new THREE.Group(),
    prop = new THREE.Group(),
    blades = mesh(propeller),
    blur = new THREE.Mesh(new THREE.CircleGeometry(0.74, 28), glass(0xffffff, 0.08));
  blur.frustumCulled = false;
  prop.position.set(0, 0.45, 1.42);
  prop.add(blades, blur);
  root.add(mesh(k => planeBody(k, colours)), prop);
  for (const s of [-1, 1]) {
    const t = flatText('POLICE', 0.95, 0.3);
    // lies on the wing and reads from behind
    t.matrixAutoUpdate = false;
    t.matrix.makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)).setPosition(s * 1.12, 0.367, 0.36);
    root.add(t);
  }
  const lights = [lamp(0xff2020, 0.1), lamp(0x2050ff, 0.1)];
  lights.forEach((l, i) => {
    l.position.set(i ? -1.83 : 1.83, 0.42, 0.24);
    root.add(l);
  });
  root.visible = false;
  return { root, prop, lights };
}

// ---------- the drone, in its own little police cap ----------
function droneBody(k) {
  k.rbox(0.62, 0.2, 0.7, 0.09, { ...paint(WHITE, { r: 0.18 }), seg: 3 });
  k.rbox(0.64, 0.08, 0.72, 0.03, { ...paint(NAVY), pos: [0, -0.02, 0] });
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 1 : -1,
      z = i < 2 ? 1 : -1;
    k.tube([[x * 0.22, 0.02, z * 0.22], [x * 0.56, 0.1, z * 0.52]], 0.045, { ...paint(NAVY), n: 8 });
    k.cyl(0.085, 0.1, 0.16, { ...matte(0x1a1c22), n: 14, pos: [x * 0.56, 0.12, z * 0.52] });
    k.torus(0.31, 0.024, { ...paint(YELLOW), n: 26, m: 6, pos: [x * 0.56, 0.2, z * 0.52], rot: [PI / 2, 0, 0] });
    k.box(0.05, 0.03, 0.05, { c: x > 0 ? 0xff2a2a : 0x2a6aff, e: 5, pos: [x * 0.56, 0.03, z * 0.52] });
  }
  for (const s of [-1, 1]) k.tube([[s * 0.2, -0.06, 0.24], [s * 0.28, -0.26, 0.24], [s * 0.28, -0.26, -0.24], [s * 0.2, -0.06, -0.24]], 0.022, { ...matte(0x1a1c22), n: 6 });
  k.sph(0.13, { ...matte(0x101218, { r: 0.2 }), n: 16, pos: [0, -0.12, 0.26] });
  k.sph(0.075, { c: 0x7fe0ff, e: 4, n: 12, pos: [0, -0.15, 0.35] });
  // cap
  k.cyl(0.2, 0.19, 0.09, { c: 0xffffff, r: 0.6, n: 20, pos: [0, 0.14, 0] });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    k.box(0.078, 0.045, 0.012, { ...matte(0x14264f), pos: [Math.sin(a) * 0.198, 0.118 + (i % 2) * 0.045, Math.cos(a) * 0.198], rot: [0, a, 0] });
  }
  k.lathe([[0.001, 0.3], [0.16, 0.3], [0.27, 0.25], [0.28, 0.215], [0.2, 0.18]], { c: NAVY, r: 0.8, l: L.fabric, n: 24 });
  k.sph(0.2, { ...matte(0x0e1018, { r: 0.15 }), n: 16, pos: [0, 0.1, 0.11], sc: [0.95, 0.12, 0.95] });
  k.slab(star(0.075), 0.03, { ...metal(GOLD), pos: [0, 0.225, 0.262] });
}
export function makeDrone() {
  const root = new THREE.Group(),
    body = new THREE.Group();
  body.add(mesh(droneBody));
  const blurG = new THREE.CircleGeometry(0.29, 20),
    blurM = glass(0xffffff, 0.22),
    bladeG = new THREE.PlaneGeometry(0.56, 0.05),
    bladeM = glass(0x20242c, 0.75),
    rotors = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.position.set((i % 2 ? 1 : -1) * 0.56, 0.21, (i < 2 ? 1 : -1) * 0.52);
    for (const [geo, mat] of [[blurG, blurM], [bladeG, bladeM]]) {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -PI / 2;
      m.frustumCulled = false;
      g.add(m);
    }
    body.add(g);
    rotors.push(g);
  }
  body.scale.setScalar(1.25);
  root.add(body);
  // searchlight: a cone one metre tall, stretched to reach the ground, and a pool of light
  const add = { blending: THREE.AdditiveBlending };
  const cg = new THREE.CylinderGeometry(0.1, 1, 1, 28, 1, true);
  cg.translate(0, -0.5, 0);
  const beam = new THREE.Mesh(cg, glass(0x8fd0ff, 0.2, add)),
    pool = new THREE.Mesh(new THREE.CircleGeometry(1, 28), glass(0x9fd8ff, 0.34, add));
  pool.rotation.x = -PI / 2;
  beam.frustumCulled = pool.frustumCulled = false;
  root.add(beam, pool);
  root.visible = false;
  return { root, body, rotors, beam, pool };
}
/** A rope net, draped like a bell. */
export function makeNet() {
  const rope = { c: 0xf4ead0, r: 0.9, e: 0.12, n: 5 };
  const prof = [[0.05, 2.12], [0.34, 2.02], [0.52, 1.6], [0.62, 1.0], [0.74, 0.42], [0.92, 0.06]];
  const m = mesh(k => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      k.tube(prof.map(([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r]), 0.022, rope);
      k.sph(0.06, { ...metal(0x6a727c), n: 8, pos: [Math.sin(a) * 0.92, 0.06, Math.cos(a) * 0.92] });
    }
    for (const [r, y] of prof.slice(1)) k.torus(r, 0.022, { ...rope, n: 24, m: 5, pos: [0, y, 0], rot: [PI / 2, 0, 0] });
  });
  m.visible = false;
  return m;
}

// ---------- boats ----------
/** Curved hull, bow towards +z, keel at y = 0. Sections run stern to bow. */
function hull(k, { len = 3.1, w = 0.82, h = 0.78, c, l = L.planks, r = 0.6, inner = 0x9a6a3c, rim, rimO = {}, bow = 0.34 }) {
  const N = 18,
    M = 14;
  const half = t => w * (t < 0.4 ? 0.8 + 0.2 * Math.sin((t / 0.4) * (PI / 2)) : Math.pow(Math.cos(Math.pow((t - 0.4) / 0.6, 1.7) * (PI / 2)), 0.85) + 0.02),
    keel = t => (t > 0.55 ? h * 0.75 * Math.pow((t - 0.55) / 0.45, 2.2) : 0),
    sheer = t => h * (1 + bow * Math.pow(t, 3) + 0.08 * Math.pow(1 - t, 3)),
    zed = t => (t - 0.5) * len;
  const skin = (sw, lift, out) => {
    const p = [],
      u = [],
      ix = [];
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const t = i / N,
          a = (j / M) * PI,
          ca = Math.cos(a),
          sa = Math.sin(a),
          y1 = sheer(t),
          y0 = Math.min(y1 - 0.02, keel(t) + lift);
        p.push(Math.sign(ca) * Math.pow(Math.abs(ca), 0.62) * half(t) * sw, y1 - (y1 - y0) * Math.pow(sa, 0.75), zed(t));
        u.push(t * len, (j / M) * 2);
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j,
          b = a + 1,
          d = a + M + 1,
          e = d + 1;
        out ? ix.push(a, b, d, b, e, d) : ix.push(a, d, b, b, d, e);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    let n = Array.from(g.attributes.normal.array);
    const mid = (Math.round(N * 0.4) * (M + 1) + 2) * 3; // a point on the +x side: which way does it face?
    if (n[mid] > 0 !== out) {
      n = n.map(v => -v);
      for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    }
    return { p, n, u, i: ix };
  };
  k.push(skin(1, 0, true), { c, l, r });
  k.push(skin(0.9, 0.12, false), { c: inner, l: L.planks, r: 0.8 });
  // flat stern
  const ts = [];
  for (let j = 0; j <= M; j++) {
    const a = (j / M) * PI,
      ca = Math.cos(a);
    ts.push([Math.sign(ca) * Math.pow(Math.abs(ca), 0.62) * half(0), sheer(0) - sheer(0) * Math.pow(Math.sin(a), 0.75)]);
  }
  k.slab(ts.reverse(), 0.1, { c, l, r, pos: [0, 0, zed(0)] });
  // rubbing strip along the top
  for (const s of [-1, 1]) k.tube([...Array(10)].map((_, i) => [s * half(i / 9), sheer(i / 9), zed(i / 9)]), 0.055, { c: rim, r: 0.4, n: 8, seg: 26, ...rimO });
  k.cap(0.055, half(0) * 2, { c: rim, r: 0.4, n: 8, ...rimO, pos: [0, sheer(0), zed(0)], rot: [0, 0, PI / 2] });
  k.box(w * 1.6, 0.05, len * 0.6, { ...wood(inner), pos: [0, 0.24, -0.25] });
}
/** A puffed-out striped sail across the boat. */
function sail(k, { w = 1.7, top = 1.25, h = 1.7, y = 1.35, z = 0.62, cols, n = 6, puff = 0.32 }) {
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n,
      ww = w + (top - w) * ((a + b) / 2),
      za = Math.sin(a * PI) * puff,
      zb = Math.sin(b * PI) * puff,
      len = Math.hypot(h / n, zb - za);
    k.box(ww, len + 0.012, 0.035, { c: cols[i % cols.length], r: 0.9, l: L.fabric, pos: [0, y + ((a + b) / 2) * h, z + (za + zb) / 2], rot: [Math.atan2(zb - za, h / n), 0, 0] });
  }
  for (const [yy, ww] of [[y, w], [y + h, top]]) k.cap(0.045, ww + 0.1, { ...wood(0x7a4e2c), n: 8, pos: [0, yy, z], rot: [0, 0, PI / 2] });
}
function spoked(k, r, c, tyre) {
  k.torus(r - 0.03, 0.045, { ...matte(tyre), n: 24, m: 8, rot: [0, PI / 2, 0] });
  for (let i = 0; i < 4; i++) k.box(0.035, r * 1.9, 0.045, { c, r: 0.4, rot: [(i * PI) / 4, 0, 0] });
  k.sph(0.075, { ...metal(GOLD), n: 10, sc: [1.2, 1, 1] });
}
const doughnut = (k, x, y, z, s, rx = 0) =>
  k.at(x, y, z, 0, q => {
    q.torus(0.3, 0.14, { c: 0xdb9a52, r: 0.75, n: 24, m: 10 });
    for (const d of [1, -1]) q.torus(0.3, 0.125, { c: 0xff7fb5, r: 0.25, n: 24, m: 10, pos: [0, 0, d * 0.035] });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      for (const d of [1, -1]) q.box(0.07, 0.025, 0.02, { c: [0xffffff, 0xffe14a, 0x59d8ff, 0x7be05a][i % 4], pos: [Math.cos(a) * (0.27 + (i % 3) * 0.035), Math.sin(a) * (0.27 + (i % 3) * 0.035), d * 0.155], rot: [0, 0, a * 2] });
    }
  }, rx, 0, s);

/** What each crook sails: how it looks, how high he stands, what the pieces look like when it breaks. */
const BOATS = {
  stan: {
    seat: 0.5, lift: 0.3, wheel: [0.3, 0xe8e2d4, 0x24262c], at: [[0.74, 0.8], [0.78, -1.0]], chips: [0xc0443a, 0xfff1d8, 0xb9783f, 0xff7fb5],
    make(k) {
      hull(k, { c: 0xc0443a, rim: 0xfff1d8 });
      k.cyl(0.05, 0.06, 2.9, { ...wood(0x9a6a3c), n: 10, pos: [0, 1.65, 0.66] });
      sail(k, { cols: [0xfff4e0, 0xffd9e6] });
      doughnut(k, 0, 2.28, 0.86, 1.35);
      doughnut(k, 0, 0.5, -1.64, 0.95);
      k.slab([[0, 0], [-0.55, 0.16], [0, 0.32]], 0.02, { c: 0xe0304a, r: 0.8, l: L.fabric, pos: [0, 3.05, 0.66] });
    },
  },
  crook: {
    seat: 0.5, lift: 0.3, wheel: [0.32, 0x8a5a30, 0x3a2415], at: [[0.76, 0.75], [0.8, -1.0]], chips: [0x5a3820, 0xffc23a, 0x1a1a22, 0x8a5a34],
    make(k) {
      hull(k, { c: 0x6b4226, rim: GOLD, rimO: { me: 0.9, r: 0.3 }, bow: 0.55, h: 0.84 });
      k.cyl(0.06, 0.075, 3.0, { ...wood(0x7a4e2c), n: 10, pos: [0, 1.75, 0.66] });
      sail(k, { cols: [0x1c1d26, 0x1c1d26, 0xb3242f], w: 1.85, top: 1.4, h: 1.75, y: 1.4 });
      // skull and crossed bones, on both sides
      for (const d of [1, -1])
        k.at(0, 2.3, 0.94, d > 0 ? 0 : PI, q => {
          for (const s of [-1, 1]) q.cap(0.05, 0.75, { c: 0xffffff, r: 0.7, e: 0.15, n: 8, pos: [0, -0.1, 0.03], rot: [0, 0, s * 0.95] });
          q.sph(0.27, { c: 0xffffff, r: 0.6, e: 0.15, n: 18, pos: [0, 0.08, 0.05], sc: [1, 0.92, 0.35] });
          q.rbox(0.26, 0.16, 0.12, 0.04, { c: 0xffffff, r: 0.6, e: 0.15, pos: [0, -0.18, 0.06] });
          for (const s of [-1, 1]) q.sph(0.075, { ...matte(0x15151c), n: 10, pos: [s * 0.1, 0.06, 0.13], sc: [1, 1.15, 0.5] });
        });
      // lit cabin windows in the stern, and a cannon each side
      for (const s of [-1, 0, 1]) {
        k.box(0.3, 0.26, 0.04, { ...metal(GOLD), pos: [s * 0.37, 0.52, -1.6] });
        k.box(0.23, 0.19, 0.05, { c: 0xffcf6a, e: 2.2, pos: [s * 0.37, 0.52, -1.605] });
      }
      for (const s of [-1, 1]) {
        k.cyl(0.085, 0.11, 0.55, { ...matte(0x20232a, { r: 0.35 }), n: 14, pos: [s * 0.95, 0.72, -0.2], rot: [0, 0, PI / 2] });
        k.sph(0.09, { c: 0xffd98a, e: 4, n: 10, pos: [s * 0.62, 1.2, -1.52] });
        k.cyl(0.02, 0.02, 0.4, { ...metal(GOLD), n: 6, pos: [s * 0.62, 1.0, -1.52] });
      }
    },
  },
  frost: {
    seat: 0.46, lift: 0.26, chips: [0x9fdcff, 0xffffff, 0xe0303f, 0x2f9a5a],
    make(k) {
      hull(k, { c: 0x8fd2f7, l: L.snow, r: 0.18, rim: 0xffffff, inner: 0xd8efff });
      for (const s of [-1, 1]) {
        k.tube([[s * 0.62, -0.22, -1.6], [s * 0.62, -0.24, 0.6], [s * 0.62, -0.16, 1.35], [s * 0.6, 0.18, 1.72]], 0.05, { ...metal(GOLD), n: 8 });
        for (const z of [-0.95, 0.65]) k.tube([[s * 0.5, 0.2, z], [s * 0.62, -0.22, z]], 0.035, { ...metal(GOLD), n: 6 });
      }
      for (let i = 0; i < 12; i++) k.cyl(0.075, 0.075, 0.25, { c: i % 2 ? 0xffffff : 0xe0303f, r: 0.3, n: 12, pos: [0, 0.45 + i * 0.25, 0.66] });
      sail(k, { cols: [0xe0303f, 0xffffff, 0x2f9a5a, 0xffffff], n: 8 });
      for (const d of [1, -1]) k.slab(star(0.34), 0.05, { ...metal(GOLD), e: 0.4, pos: [0, 2.25, 0.95 + d * 0.04] });
      k.at(-0.28, 0.3, 1.0, 0.3, q => present(q, 0.4, 0.42, 0.4, 0xe0303f, 0xffffff));
      k.at(0.26, 0.3, 0.95, -0.2, q => present(q, 0.38, 0.36, 0.38, 0x2f7fe0, 0xffc93c));
      for (let i = 0; i < 9; i++) k.cone(0.045, 0.16 + (i % 3) * 0.07, { c: 0xdff4ff, r: 0.08, n: 7, pos: [-0.55 + i * 0.137, 0.72, -1.6], rot: [PI, 0, 0] });
    },
  },
  light: {
    seat: 0.42, lift: 0.42, chips: [0x2a2048, 0xff4fd8, 0x3affe0, 0x14101f],
    make(k) {
      hull(k, { c: 0x241c44, l: 0, r: 0.12, rim: 0xff4fd8, rimO: { e: 3.2 }, inner: 0x18132c, len: 3.7, w: 0.8, h: 0.68, bow: 0.18 });
      for (const s of [-1, 1]) {
        k.tube([[s * 0.72, 0.36, -1.8], [s * 0.84, 0.38, -0.4], [s * 0.6, 0.48, 0.9], [s * 0.1, 0.66, 1.78]], 0.028, { c: 0x3affe0, e: 4, n: 6 });
        k.cyl(0.2, 0.24, 0.6, { ...metal(0x4a4468), n: 18, pos: [s * 0.42, 0.42, -1.95], rot: [PI / 2, 0, 0] });
        k.cyl(0.165, 0.165, 0.04, { c: 0x7ffaff, e: 6, n: 18, pos: [s * 0.42, 0.42, -2.27], rot: [PI / 2, 0, 0] });
        k.torus(0.19, 0.03, { c: 0xff4fd8, e: 3, n: 20, m: 6, pos: [s * 0.42, 0.42, -2.26] });
        k.slab([[-0.1, 0], [0.18, 0], [0.05, 0.62], [-0.12, 0.62]], 0.05, { ...paint(0x241c44, { r: 0.12 }), pos: [s * 0.62, 0.68, -1.62], rot: [0, -PI / 2, 0] });
        k.torus(0.42, 0.045, { c: 0x3affe0, e: 3.2, n: 24, m: 6, pos: [0, -0.12, s * 0.95], rot: [PI / 2, 0, 0], sc: [1.35, 1, 1] });
      }
      k.rbox(1.6, 0.06, 0.34, 0.025, { ...paint(0x241c44, { r: 0.12 }), pos: [0, 1.32, -1.66] });
      k.box(1.5, 0.03, 0.03, { c: 0xff4fd8, e: 4, pos: [0, 1.32, -1.84] });
      k.slab([[-0.6, 0], [0.6, 0], [0.42, 0.42], [-0.42, 0.42]], 0.03, { c: 0x6fd8ff, r: 0.03, me: 0.4, e: 0.25, pos: [0, 0.78, 0.62], rot: [-0.75, 0, 0] });
      k.sph(0.12, { c: 0xffffff, e: 5, n: 10, pos: [0, 0.62, 1.78] });
    },
  },
  prank: {
    seat: 0.52, lift: 0.2, wheel: [0.27, 0x3aa9ff, 0xe0304a], at: [[0.78, 0.75], [0.78, -0.85]], chips: [0xffd52e, 0xff8a1f, 0xffe680, 0xe0304a],
    make(k) {
      const y = { c: 0xffd52e, r: 0.22, n: 28 };
      k.sph(0.95, { ...y, m: 20, pos: [0, 0.62, -0.1], sc: [0.98, 0.66, 1.5] });
      k.sph(0.62, { ...matte(0x8a5a14), n: 24, pos: [0, 1.12, -0.25], sc: [0.95, 0.22, 1.35] });
      k.torus(0.62, 0.1, { ...y, n: 32, m: 10, pos: [0, 1.17, -0.25], rot: [PI / 2, 0, 0], sc: [0.95, 1.35, 1] });
      k.at(0, 1.0, -1.32, 0, q => q.cone(0.42, 0.9, { ...y, sc: [1.1, 1, 0.6] }), -0.85);
      for (const s of [-1, 1]) k.sph(0.5, { ...y, c: 0xffc31a, pos: [s * 0.86, 0.72, -0.25], sc: [0.3, 0.62, 1.25], rot: [0.25, 0, s * 0.15] });
      k.sph(0.36, { ...y, pos: [0, 1.25, 1.02], sc: [1, 1.2, 0.95] });
      k.sph(0.6, { ...y, pos: [0, 1.98, 1.15] });
      k.sph(0.34, { c: 0xff8a1f, r: 0.3, n: 20, pos: [0, 1.88, 1.78], sc: [1.05, 0.38, 0.9] });
      for (const s of [-1, 1]) {
        k.sph(0.15, { c: 0xffffff, r: 0.12, n: 16, pos: [s * 0.24, 2.16, 1.62], sc: [0.9, 1.15, 0.6] });
        k.sph(0.085, { c: 0x101014, r: 0.08, n: 12, pos: [s * 0.23, 2.15, 1.71], sc: [1, 1.15, 0.5] });
      }
      for (let i = 0; i < 3; i++) k.sph(0.14 - i * 0.02, { ...y, n: 12, pos: [(i - 1) * 0.12, 2.58 + (i === 1 ? 0.08 : 0), 1.1], sc: [0.6, 1.4, 0.8] });
      k.torus(0.37, 0.07, { c: 0xe0304a, r: 0.6, l: L.fabric, n: 26, m: 8, pos: [0, 1.5, 1.05], rot: [PI / 2, 0, 0] });
      for (const s of [-1, 1]) k.slab([[0, -0.04], [0.32, -0.18], [0.32, 0.18], [0, 0.04]], 0.1, { c: 0xe0304a, r: 0.6, bevel: 0.03, pos: [0, 1.48, 1.45], rot: [0, s < 0 ? PI : 0, 0] });
    },
  },
};
export function makeBoat(id) {
  const b = BOATS[id],
    root = new THREE.Group(),
    body = new THREE.Group(),
    wheels = [];
  body.add(mesh(k => b.make(k)));
  body.position.y = b.lift;
  root.add(body);
  if (b.wheel) {
    const [r, c, tyre] = b.wheel,
      proto = mesh(k => spoked(k, r, c, tyre));
    for (const [x, z] of b.at)
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(proto.geometry, rideMat);
        w.castShadow = true;
        w.frustumCulled = false;
        w.position.set(s * x, r, z);
        root.add(w);
        wheels.push(w);
      }
  }
  root.visible = false;
  return { root, body, wheels, r: b.wheel?.[0] || 1, seat: b.seat + b.lift - 0.12, chips: b.chips, id };
}

// ---------- the pick-ups: toy versions inside a glowing ring ----------
const toy = (fn, s, y, ring) => {
  const k = new Kit();
  k.lite = true;
  k.at(0, y, 0, 0, fn, 0, 0, s);
  k.torus(0.52, 0.035, { c: ring, e: 2.2, n: 40, m: 7 });
  return k.build();
};
export const planePick = () => toy(q => { planeBody(q); q.at(0, 0.45, 1.42, 0, propeller); }, 0.24, -0.12, 0xffd21f);
export const dronePick = () => toy(droneBody, 0.52, -0.03, 0x59d8ff);
