// Scenery: every tree, rock, crystal and candy cane, built from primitive shapes.
// Props are placed one by one, then merged into a handful of meshes per realm so
// a forest of 200 trees costs a couple of dozen draw calls.

import * as THREE from '../vendor/three.module.js';

// ── Shared materials and geometry ──────────────────────────────────────────

const matCache = new Map();
export function M(color, o = {}) {
  const key = color + '|' + (o.emissive || '') + '|' + (o.ei ?? '') + '|' + (o.opacity ?? '') + '|' + (o.smooth ? 1 : 0) + '|' + (o.basic ? 1 : 0);
  let m = matCache.get(key);
  if (!m) {
    if (o.basic) {
      m = new THREE.MeshBasicMaterial({ color });
    } else {
      m = new THREE.MeshLambertMaterial({ color, flatShading: !o.smooth });
      if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 0.8; }
    }
    if (o.opacity != null) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    matCache.set(key, m);
  }
  return m;
}

export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.IcosahedronGeometry(1, 1),
  ball: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cylTaper: new THREE.CylinderGeometry(0.7, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone5: new THREE.ConeGeometry(1, 1, 5),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.22, 6, 18),
  torusHalf: new THREE.TorusGeometry(1, 0.18, 6, 14, Math.PI),
  hemi: new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
  disc: new THREE.CylinderGeometry(1, 1, 0.06, 18),
};

export function part(parent, geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// ── Prop builders ──────────────────────────────────────────────────────────
// Each returns { g: Group, r: collider radius (0 = walk through) }.

function tree(rng, leaves, trunk = '#8a5a35') {
  const g = new THREE.Group();
  const h = 1.6 + rng() * 1.3;
  part(g, G.cylTaper, M(trunk), 0, h / 2, 0, 0.3, h, 0.3);
  const n = 1 + Math.floor(rng() * 3);
  const col = pick(rng, leaves);
  for (let i = 0; i < n; i++) {
    const r = 1.1 + rng() * 0.8;
    part(g, G.sphere, M(col), (rng() - 0.5) * 1.3, h + r * 0.55 + i * 0.45, (rng() - 0.5) * 1.3, r, r * 0.9, r, 0, rng() * 3, 0);
  }
  return { g, r: 0.5 };
}

function pineTree(rng, snowy) {
  const g = new THREE.Group();
  const s = 0.8 + rng() * 0.6;
  part(g, G.cyl, M('#6e4a2e'), 0, 0.6 * s, 0, 0.22 * s, 1.2 * s, 0.22 * s);
  const greens = ['#2f7a3f', '#3a8a48', '#2a6e3a'];
  const col = snowy ? '#3f7a5a' : pick(rng, greens);
  const tiers = [[1.7, 1.9, 1.6], [1.3, 1.7, 2.7], [0.9, 1.5, 3.7]];
  for (const [r, h, y] of tiers) {
    part(g, G.cone, M(col), 0, y * s, 0, r * s, h * s, r * s, 0, rng(), 0);
    if (snowy) part(g, G.cone, M('#ffffff'), 0, (y + h * 0.28) * s, 0, r * 0.55 * s, h * 0.45 * s, r * 0.55 * s);
  }
  return { g, r: 0.45 * s };
}

function rock(rng, colors, scale = 1) {
  const g = new THREE.Group();
  const s = (0.6 + rng() * 1.0) * scale;
  part(g, G.dodeca, M(pick(rng, colors)), 0, s * 0.35, 0, s, s * (0.55 + rng() * 0.4), s * (0.8 + rng() * 0.4), rng(), rng() * 3, rng() * 0.3);
  if (rng() < 0.4) part(g, G.dodeca, M(pick(rng, colors)), s * 0.8, s * 0.2, s * 0.3, s * 0.45, s * 0.4, s * 0.45, rng(), rng(), 0);
  return { g, r: s * 0.85 };
}

const B = {
  roundTree: (rng) => tree(rng, ['#4fae4a', '#5cbf55', '#3f9a42', '#6cc45a']),
  cherry: (rng) => tree(rng, ['#ffb8d2', '#ffc8dc', '#ff9ec2'], '#6a3a2a'),
  nightTree: (rng) => tree(rng, ['#1f4a4a', '#2a5a50', '#244050'], '#3a2a2a'),
  pine: (rng) => pineTree(rng, false),
  snowPine: (rng) => pineTree(rng, true),

  bush(rng) {
    const g = new THREE.Group();
    const col = pick(rng, ['#4a9e42', '#56ab4a', '#3f8f3a']);
    const n = 2 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const r = 0.55 + rng() * 0.35;
      part(g, G.sphere, M(col), (rng() - 0.5) * 1.1, r * 0.7, (rng() - 0.5) * 1.1, r);
    }
    if (rng() < 0.5) for (let i = 0; i < 4; i++) part(g, G.sphere, M(pick(rng, ['#ff5a6a', '#ffffff', '#ffd23f'])), (rng() - 0.5) * 1.4, 0.6 + rng() * 0.6, (rng() - 0.5) * 1.4, 0.1);
    return { g, r: 0.75 };
  },

  rock: (rng) => rock(rng, ['#9aa0a6', '#8a9096', '#a8adb2']),
  sandRock: (rng) => rock(rng, ['#d79a5c', '#c98a4e', '#e0aa6a'], 1.2),
  iceRock: (rng) => rock(rng, ['#bfe6ff', '#a8d8f8', '#d8f0ff']),
  moonRock: (rng) => rock(rng, ['#9a9da5', '#7f828a', '#b0b3ba']),
  lavaRock(rng) {
    const r = rock(rng, ['#2a2422', '#3a302c', '#1f1a18'], 1.1);
    const s = r.r;
    for (let i = 0; i < 3; i++) part(r.g, G.octa, M('#ff6a1f', { emissive: '#ff5a10', ei: 1 }), (rng() - 0.5) * s, s * 0.5 + rng() * s * 0.3, (rng() - 0.5) * s, 0.12, 0.12, 0.12);
    return r;
  },

  log(rng) {
    const g = new THREE.Group();
    const len = 2 + rng() * 1.5;
    part(g, G.cyl, M('#7a5232'), 0, 0.38, 0, 0.38, len, 0.38, 0, 0, Math.PI / 2);
    part(g, G.disc, M('#d8b07a'), len / 2 + 0.01, 0.38, 0, 0.33, 1, 0.33, 0, 0, Math.PI / 2);
    part(g, G.disc, M('#d8b07a'), -len / 2 - 0.01, 0.38, 0, 0.33, 1, 0.33, 0, 0, Math.PI / 2);
    return { g, r: 0.7 };
  },

  stump(rng) {
    const g = new THREE.Group();
    const r = 0.45 + rng() * 0.2;
    part(g, G.cylTaper, M('#7a5232'), 0, 0.3, 0, r, 0.6, r);
    part(g, G.disc, M('#d8b07a'), 0, 0.61, 0, r * 0.75, 1, r * 0.75);
    return { g, r: r + 0.1 };
  },

  bigMushroom(rng) {
    const g = new THREE.Group();
    const h = 1.8 + rng() * 2.2;
    const cr = 1.3 + rng() * 1.1;
    const cap = pick(rng, ['#e2483d', '#4f8cff', '#ffb02e', '#b06ae0', '#ff6aa8']);
    part(g, G.cylTaper, M('#f3e6cc'), 0, h / 2, 0, 0.32 + cr * 0.1, h, 0.32 + cr * 0.1);
    part(g, G.hemi, M(cap), 0, h - 0.1, 0, cr, cr * 0.7, cr);
    part(g, G.disc, M('#f6ecd6'), 0, h - 0.12, 0, cr * 0.92, 1, cr * 0.92);
    const spots = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < spots; i++) {
      const a = rng() * Math.PI * 2;
      const el = 0.3 + rng() * 0.9;
      const x = Math.cos(a) * Math.cos(el) * cr, z = Math.sin(a) * Math.cos(el) * cr, y = Math.sin(el) * cr * 0.7;
      part(g, G.sphere, M('#ffffff'), x, h - 0.1 + y, z, 0.16 + rng() * 0.1, 0.07, 0.16 + rng() * 0.1, el - Math.PI / 2, -a, 0);
    }
    return { g, r: 0.5 };
  },

  glowShroom(rng) {
    const g = new THREE.Group();
    const col = pick(rng, ['#6af0ff', '#ff7af0', '#b8ff6a']);
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const h = 0.3 + rng() * 0.6, x = (rng() - 0.5) * 1.2, z = (rng() - 0.5) * 1.2;
      part(g, G.cyl, M('#e8e0f0'), x, h / 2, z, 0.06, h, 0.06);
      part(g, G.hemi, M(col, { emissive: col, ei: 0.9 }), x, h, z, 0.25, 0.2, 0.25);
    }
    return { g, r: 0 };
  },

  cactus(rng) {
    const g = new THREE.Group();
    const h = 1.8 + rng() * 1.6;
    const col = pick(rng, ['#4f9a4a', '#5aa852', '#468a42']);
    part(g, G.cyl, M(col), 0, h / 2, 0, 0.35, h, 0.35);
    part(g, G.sphere, M(col), 0, h, 0, 0.35);
    const arms = Math.floor(rng() * 3);
    for (let i = 0; i < arms; i++) {
      const side = i % 2 ? -1 : 1;
      const y = h * (0.35 + rng() * 0.3);
      const ah = 0.6 + rng() * 0.6;
      part(g, G.cyl, M(col), side * 0.55, y, 0, 0.18, 0.5, 0.18, 0, 0, Math.PI / 2);
      part(g, G.cyl, M(col), side * 0.8, y + ah / 2, 0, 0.2, ah, 0.2);
      part(g, G.sphere, M(col), side * 0.8, y + ah, 0, 0.2);
    }
    if (rng() < 0.5) part(g, G.sphere, M('#ff7ab0'), 0, h + 0.35, 0, 0.16);
    return { g, r: 0.45 };
  },

  bones(rng) {
    const g = new THREE.Group();
    const m = M('#f4ecd8');
    for (let i = 0; i < 4; i++) part(g, G.torusHalf, m, i * 0.45 - 0.7, 0.05, 0, 0.6, 0.6, 0.6, 0, Math.PI / 2, 0);
    part(g, G.cyl, m, 0, 0.1, 0, 0.08, 2.2, 0.08, 0, 0, Math.PI / 2);
    part(g, G.sphere, m, 1.4, 0.25, 0, 0.35, 0.3, 0.3);
    return { g, r: 0 };
  },

  mesa(rng) {
    const g = new THREE.Group();
    const r = 1.6 + rng() * 2.4;
    const h = 4 + rng() * 6;
    const bands = ['#c46a3a', '#d9844f', '#b85f34', '#e09a64'];
    let y = 0;
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const bh = h / n;
      const br = r * (1 - i * 0.06);
      part(g, G.cyl6, M(bands[i % bands.length]), 0, y + bh / 2, 0, br, bh, br, 0, rng(), 0);
      y += bh;
    }
    return { g, r: r * 0.95 };
  },

  deadBush(rng) {
    const g = new THREE.Group();
    const m = M('#8a6a4a');
    for (let i = 0; i < 5; i++) {
      const a = rng() * Math.PI * 2;
      part(g, G.cyl, m, Math.cos(a) * 0.2, 0.35, Math.sin(a) * 0.2, 0.04, 0.8, 0.04, Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6);
    }
    return { g, r: 0 };
  },

  deadTree(rng, charred) {
    const g = new THREE.Group();
    const m = M(charred ? '#2a2422' : '#5a4a3e');
    const h = 2.6 + rng() * 2;
    part(g, G.cylTaper, m, 0, h / 2, 0, 0.3, h, 0.3);
    const n = 2 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const y = h * (0.5 + rng() * 0.45);
      const a = rng() * Math.PI * 2;
      const len = 0.9 + rng();
      part(g, G.cyl, m, Math.cos(a) * len * 0.4, y + 0.3, Math.sin(a) * len * 0.4, 0.09, len, 0.09, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      if (charred) part(g, G.octa, M('#ff6a1f', { emissive: '#ff5a10', ei: 1 }), Math.cos(a) * len * 0.8, y + 0.6, Math.sin(a) * len * 0.8, 0.09);
    }
    if (!charred && rng() < 0.6) part(g, G.sphere, M('#7a9a5a', { opacity: 0.85 }), 0, h * 0.8, 0, 0.6, 0.9, 0.6);
    return { g, r: 0.4 };
  },
  charTree: (rng) => B.deadTree(rng, true),

  pond(rng, realm) {
    const g = new THREE.Group();
    const r = 2 + rng() * 2.5;
    const water = realm && realm.id === 'lagoon' ? '#46c8d8' : '#4a8a9a';
    part(g, G.disc, M('#5a4a3a'), 0, 0.02, 0, r + 0.3, 1, r + 0.3);
    part(g, G.disc, M(water, { smooth: true }), 0, 0.06, 0, r, 1, r);
    const pads = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < pads; i++) {
      const a = rng() * Math.PI * 2, d = rng() * r * 0.75;
      part(g, G.disc, M('#5aa84a'), Math.cos(a) * d, 0.1, Math.sin(a) * d, 0.35, 1, 0.35);
      if (rng() < 0.3) part(g, G.sphere, M('#ffb8d8'), Math.cos(a) * d, 0.18, Math.sin(a) * d, 0.1);
    }
    return { g, r: 0 };
  },

  snowman(rng) {
    const g = new THREE.Group();
    const w = M('#ffffff', { smooth: true });
    part(g, G.ball, w, 0, 0.6, 0, 0.65);
    part(g, G.ball, w, 0, 1.45, 0, 0.48);
    part(g, G.ball, w, 0, 2.1, 0, 0.34);
    part(g, G.cone, M('#ff8a2a'), 0, 2.1, 0.42, 0.07, 0.35, 0.07, Math.PI / 2, 0, 0);
    for (const x of [-0.12, 0.12]) part(g, G.sphere, M('#2a2a2a'), x, 2.2, 0.3, 0.05);
    part(g, G.cyl, M('#2a2a2a'), 0, 2.5, 0, 0.25, 0.35, 0.25);
    part(g, G.cyl, M('#d0342c'), 0, 1.82, 0, 0.36, 0.12, 0.36);
    return { g, r: 0.7 };
  },

  palm(rng) {
    const g = new THREE.Group();
    const segs = 6;
    const lean = (rng() - 0.5) * 0.5;
    let x = 0, y = 0;
    for (let i = 0; i < segs; i++) {
      part(g, G.cylTaper, M(i % 2 ? '#a07a4a' : '#8a6a3e'), x, y + 0.35, 0, 0.22 - i * 0.015, 0.75, 0.22 - i * 0.015, 0, 0, -lean);
      x += Math.sin(lean) * 0.7;
      y += 0.7;
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rng();
      const leaf = part(g, G.cone5, M(pick(rng, ['#3fa84a', '#4ab852'])), x + Math.cos(a) * 1.1, y - 0.15, Math.sin(a) * 1.1, 0.35, 2.4, 0.12);
      leaf.rotation.set(0, -a, 0);
      leaf.rotateZ(Math.PI / 2 + 0.35);
    }
    for (let i = 0; i < 3; i++) part(g, G.sphere, M('#6a4a2a'), x + (rng() - 0.5) * 0.4, y - 0.3, (rng() - 0.5) * 0.4, 0.17);
    return { g, r: 0.4 };
  },

  coral(rng) {
    const g = new THREE.Group();
    const col = pick(rng, ['#ff7a8a', '#ffa04a', '#c07aff', '#ff5aa8']);
    const n = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const h = 0.6 + rng() * 1.2;
      const a = rng() * Math.PI * 2;
      part(g, G.cyl, M(col), Math.cos(a) * 0.3, h / 2, Math.sin(a) * 0.3, 0.12, h, 0.12, Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
      part(g, G.sphere, M(col), Math.cos(a) * (0.3 + h * 0.2), h, Math.sin(a) * (0.3 + h * 0.2), 0.16);
    }
    return { g, r: 0.5 };
  },

  lavaPool(rng) {
    const g = new THREE.Group();
    const r = 1.5 + rng() * 2;
    part(g, G.disc, M('#1f1a18'), 0, 0.03, 0, r + 0.4, 1, r + 0.4);
    part(g, G.disc, M('#ff6a1f', { emissive: '#ff4a10', ei: 1 }), 0, 0.07, 0, r, 1, r);
    part(g, G.disc, M('#ffc23f', { emissive: '#ffb02e', ei: 1 }), 0, 0.09, 0, r * 0.45, 1, r * 0.45);
    return { g, r: r * 0.8 };
  },

  crystal(rng) {
    const g = new THREE.Group();
    const col = pick(rng, ['#6af0ff', '#ff7af0', '#b89aff', '#7affc0']);
    const mat = M(col, { emissive: col, ei: 0.45 });
    const n = 1 + Math.floor(rng() * 4);
    let maxR = 0.4;
    for (let i = 0; i < n; i++) {
      const h = 1 + rng() * 2.5;
      const w = 0.3 + rng() * 0.35;
      const a = rng() * Math.PI * 2;
      const d = i ? 0.3 + rng() * 0.5 : 0;
      part(g, G.octa, mat, Math.cos(a) * d, h * 0.45, Math.sin(a) * d, w, h, w, Math.sin(a) * 0.3 * (i ? 1 : 0), rng(), Math.cos(a) * 0.3 * (i ? 1 : 0));
      maxR = Math.max(maxR, d + w);
    }
    return { g, r: maxR * 0.9 };
  },

  cloudPuff(rng) {
    const g = new THREE.Group();
    const m = M('#ffffff', { smooth: true });
    const n = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const r = 0.7 + rng() * 1.1;
      part(g, G.ball, m, (rng() - 0.5) * 2.4, r * 0.6 + rng() * 0.6, (rng() - 0.5) * 2.4, r);
    }
    return { g, r: 1.3 };
  },

  column(rng, realm) {
    const g = new THREE.Group();
    const stone = realm && realm.id === 'gears' ? '#b0a68e' : '#f4f0ea';
    const broken = rng() < 0.4;
    const h = broken ? 1.2 + rng() * 1.8 : 3.5 + rng() * 1.5;
    part(g, G.box, M(stone), 0, 0.2, 0, 1.3, 0.4, 1.3);
    part(g, G.cyl, M(stone), 0, 0.4 + h / 2, 0, 0.45, h, 0.45);
    if (!broken) part(g, G.box, M(stone), 0, 0.55 + h, 0, 1.2, 0.3, 1.2);
    else part(g, G.cyl, M(stone), 1.2, 0.3, 0.3, 0.45, 1.4, 0.45, 0, rng(), Math.PI / 2);
    return { g, r: 0.65 };
  },

  rainbow(rng) {
    const g = new THREE.Group();
    const cols = ['#ff5a5a', '#ffa03a', '#ffe03a', '#5ad85a', '#4aa8ff', '#9a6aff'];
    const R = 7 + rng() * 2;
    cols.forEach((c, i) => part(g, G.torusHalf, M(c, { emissive: c, ei: 0.25 }), 0, 0, 0, R - i * 0.4, R - i * 0.4, 1.2));
    for (const x of [-R + 1, R - 1]) B.cloudPuff(rng).g.children.slice().forEach((m) => { m.position.x += x; g.add(m); });
    return { g, r: 0 };
  },

  lollipop(rng) {
    const g = new THREE.Group();
    const h = 1.8 + rng() * 1.4;
    const r = 0.7 + rng() * 0.6;
    const cols = ['#ff4a8a', '#4ad0ff', '#ffe23f', '#7aff8a', '#b77bff'];
    const c1 = pick(rng, cols);
    part(g, G.cyl, M('#ffffff'), 0, h / 2, 0, 0.07, h, 0.07);
    const disc = new THREE.Group();
    disc.position.set(0, h + r * 0.8, 0);
    disc.rotation.y = rng() * Math.PI;
    part(disc, G.cyl, M(c1), 0, 0, 0, r, 0.25, r, Math.PI / 2, 0, 0);
    part(disc, G.torus, M('#ffffff'), 0, 0, 0.13, r * 0.65, r * 0.65, 0.4);
    part(disc, G.torus, M('#ffffff'), 0, 0, -0.13, r * 0.65, r * 0.65, 0.4);
    part(disc, G.torus, M('#ffffff'), 0, 0, 0.13, r * 0.3, r * 0.3, 0.4);
    g.add(disc);
    return { g, r: 0.3 };
  },

  candyCane(rng) {
    const g = new THREE.Group();
    const h = 2.4 + rng() * 1.2;
    const n = 8;
    for (let i = 0; i < n; i++) part(g, G.cyl, M(i % 2 ? '#ffffff' : '#e8323a'), 0, (i + 0.5) * (h / n), 0, 0.16, h / n, 0.16);
    part(g, G.torusHalf, M('#e8323a'), 0.45, h, 0, 0.45, 0.45, 0.9);
    g.rotation.y = rng() * Math.PI * 2;
    return { g, r: 0.3 };
  },

  gumdrop(rng) {
    const g = new THREE.Group();
    const r = 0.6 + rng() * 0.8;
    part(g, G.hemi, M(pick(rng, ['#ff4a5a', '#4ad07a', '#ffb02e', '#b77bff', '#4ab0ff']), { smooth: true }), 0, 0, 0, r, r * 1.1, r);
    return { g, r: r * 0.9 };
  },

  gear(rng) {
    const g = new THREE.Group();
    const col = pick(rng, ['#c8a050', '#8a8a92', '#b07a3a']);
    const m = M(col);
    const R = 0.9 + rng() * 0.9;
    const upright = rng() < 0.6;
    const gg = new THREE.Group();
    part(gg, G.cyl, m, 0, 0, 0, R, 0.3, R);
    part(gg, G.cyl, M('#5a5a5a'), 0, 0, 0, R * 0.3, 0.4, R * 0.3);
    const teeth = 10;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      part(gg, G.box, m, Math.cos(a) * R, 0, Math.sin(a) * R, 0.4, 0.3, 0.4, 0, -a, 0);
    }
    if (upright) { gg.rotation.x = Math.PI / 2; gg.position.y = R + 0.1; } else gg.position.y = 0.15;
    g.add(gg);
    return { g, r: upright ? R * 0.6 : 0 };
  },

  pipe(rng) {
    const g = new THREE.Group();
    const len = 3 + rng() * 3;
    const col = pick(rng, ['#8a8a92', '#b07a3a', '#6a7480']);
    part(g, G.cyl, M(col), 0, 0.5, 0, 0.4, len, 0.4, 0, 0, Math.PI / 2);
    for (const x of [-len / 2, 0, len / 2]) part(g, G.cyl, M('#5a5a5a'), x, 0.5, 0, 0.5, 0.2, 0.5, 0, 0, Math.PI / 2);
    part(g, G.cyl, M(col), len / 2, 1.2, 0, 0.4, 1.4, 0.4);
    return { g, r: 0.8 };
  },

  bamboo(rng) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) {
      const h = 4 + rng() * 4;
      const x = (rng() - 0.5) * 1.3, z = (rng() - 0.5) * 1.3;
      const col = pick(rng, ['#6ab84a', '#7ac85a', '#5aa83e']);
      part(g, G.cyl, M(col), x, h / 2, z, 0.12, h, 0.12);
      for (let y = 1; y < h; y += 1.1) part(g, G.cyl, M('#4a8a32'), x, y, z, 0.14, 0.08, 0.14);
      part(g, G.cone5, M('#5ab84a'), x + 0.3, h - 0.4, z, 0.2, 1, 0.06, 0, 0, -1);
    }
    return { g, r: 0.6 };
  },

  lanternPost(rng) {
    const g = new THREE.Group();
    part(g, G.box, M('#3a2a22'), 0, 1.3, 0, 0.18, 2.6, 0.18);
    part(g, G.box, M('#3a2a22'), 0.35, 2.5, 0, 0.8, 0.12, 0.12);
    part(g, G.box, M('#ffcf6a', { emissive: '#ffb84a', ei: 1.2 }), 0.65, 2.1, 0, 0.35, 0.5, 0.35);
    part(g, G.cone, M('#a8322a'), 0.65, 2.45, 0, 0.32, 0.25, 0.32, 0, Math.PI / 4, 0);
    return { g, r: 0.25 };
  },

  crater(rng) {
    const g = new THREE.Group();
    const r = 1.5 + rng() * 2.5;
    part(g, G.torus, M('#8f929a'), 0, 0.05, 0, r, r, 1.6, Math.PI / 2, 0, 0);
    part(g, G.disc, M('#6f727a'), 0, 0.02, 0, r, 1, r);
    return { g, r: 0 };
  },

  antenna(rng) {
    const g = new THREE.Group();
    part(g, G.cyl, M('#c8ccd4'), 0, 2, 0, 0.12, 4, 0.12);
    const dish = part(g, G.hemi, M('#e8ecf2', { smooth: true }), 0, 4, 0, 1.2, 0.5, 1.2, Math.PI * 0.75, 0, 0);
    dish.rotation.y = rng() * 6;
    part(g, G.sphere, M('#ff3a3a', { emissive: '#ff2a2a', ei: 1.2 }), 0, 4.4, 0, 0.12);
    return { g, r: 0.4 };
  },

  dome(rng) {
    const g = new THREE.Group();
    const r = 2.2 + rng();
    part(g, G.cyl, M('#c8ccd4'), 0, 0.2, 0, r + 0.2, 0.4, r + 0.2);
    part(g, G.hemi, M('#9ad8ff', { opacity: 0.55, smooth: true }), 0, 0.35, 0, r, r * 0.9, r);
    part(g, G.box, M('#4af0ff', { emissive: '#4af0ff', ei: 1 }), 0, 0.42, r + 0.21, 0.8, 0.08, 0.05);
    return { g, r: r + 0.1 };
  },

  asteroid(rng) {
    const g = new THREE.Group();
    const s = 0.8 + rng() * 2;
    part(g, G.dodeca, M(pick(rng, ['#6a5a7a', '#5a4a6a', '#7a6a8a'])), 0, 0, 0, s, s * 0.8, s);
    if (rng() < 0.5) part(g, G.octa, M('#ff7af0', { emissive: '#ff7af0', ei: 0.6 }), s * 0.6, s * 0.5, 0, 0.3, 0.6, 0.3);
    g.userData.dynamic = true;
    g.userData.float = { base: 5 + rng() * 10, spin: (rng() - 0.5) * 0.6, bob: rng() * 6 };
    return { g, r: 0 };
  },

  crate(rng) {
    const g = new THREE.Group();
    const s = 0.9 + rng() * 0.6;
    part(g, G.box, M(pick(rng, ['#5a6a7a', '#6a7a8a', '#4a5a6a'])), 0, s / 2, 0, s, s, s, 0, rng(), 0);
    part(g, G.box, M('#ffb02e'), 0, s * 0.75, 0, s * 1.02, s * 0.12, s * 1.02, 0, g.children[0].rotation.y, 0);
    if (rng() < 0.4) part(g, G.box, M('#7a8a9a'), 0, s * 1.3, 0, s * 0.6, s * 0.6, s * 0.6, 0, rng(), 0);
    return { g, r: s * 0.75 };
  },

  console(rng) {
    const g = new THREE.Group();
    part(g, G.box, M('#4a5a6a'), 0, 0.5, 0, 1.4, 1, 0.8);
    part(g, G.box, M('#2a3a4a'), 0, 1.1, -0.1, 1.4, 0.3, 0.7, -0.5, 0, 0);
    const col = pick(rng, ['#4af0ff', '#7aff8a', '#ffb02e']);
    part(g, G.box, M(col, { emissive: col, ei: 1 }), 0, 1.15, 0.05, 1.1, 0.05, 0.45, -0.5, 0, 0);
    g.rotation.y = rng() * Math.PI * 2;
    return { g, r: 0.8 };
  },

  lightPillar(rng) {
    const g = new THREE.Group();
    const h = 3 + rng() * 2;
    part(g, G.cyl6, M('#7a8490'), 0, h / 2, 0, 0.35, h, 0.35);
    part(g, G.box, M('#4af0ff', { emissive: '#4af0ff', ei: 1.2 }), 0, h / 2, 0.33, 0.1, h * 0.8, 0.06);
    part(g, G.cyl6, M('#5a6470'), 0, h + 0.1, 0, 0.45, 0.2, 0.45);
    return { g, r: 0.45 };
  },
};

export function buildProp(kind, rng, realm) {
  const f = B[kind] || B.rock;
  return f(rng, realm);
}

// ── Instanced ground scatter ───────────────────────────────────────────────

const stemGeo = new THREE.BoxGeometry(0.03, 0.3, 0.03);
const bladeGeo = (() => {
  const geo = new THREE.ConeGeometry(0.05, 0.4, 3);
  geo.translate(0, 0.2, 0);
  return geo;
})();
const tuftGeo = (() => {
  // three blades fanned out, merged by hand
  const parts = [[-0.06, -0.3], [0, 0], [0.06, 0.3]].map(([x, rz]) => {
    const g = bladeGeo.clone();
    g.rotateZ(rz);
    g.translate(x, 0, 0);
    return g.toNonIndexed();
  });
  const pos = [];
  for (const p of parts) pos.push(...p.attributes.position.array);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
})();

// Each kind is one or more layers sharing the same spot.
// s: [min, max] uniform scale; y: height offset; yr: random extra height
const DECOR = {
  flower: [{ geo: stemGeo, color: '#4f9a3a', y: 0.15, s: [1, 1.3] }, { geo: G.sphere, y: 0.32, s: [0.08, 0.12], tint: true }],
  tuft: [{ geo: tuftGeo, y: 0, s: [0.8, 1.5], tint: true }],
  mushroom: [{ geo: G.cyl, color: '#f3e6cc', y: 0.1, s: [0.05, 0.08], sy: 2.6 }, { geo: G.hemi, y: 0.22, s: [0.14, 0.22], sy: 0.8, tint: true }],
  pebble: [{ geo: G.dodeca, y: 0.03, s: [0.08, 0.22], sy: 0.5, tint: true }],
  reed: [{ geo: G.cyl, color: '#6a7a3a', y: 0.6, s: [0.025, 0.03], sy: 45, tint: true }, { geo: G.cyl, color: '#6a4a2a', y: 1.15, s: [0.06, 0.06], sy: 3.5 }],
  shell: [{ geo: G.hemi, y: 0, s: [0.08, 0.15], sy: 0.6, tint: true }],
  ember: [{ geo: G.octa, y: 0.05, s: [0.05, 0.1], tint: true, glow: true }],
  gem: [{ geo: G.octa, y: 0.15, s: [0.07, 0.14], sy: 1.8, tint: true, glow: true }],
  puff: [{ geo: G.ball, y: 0.1, s: [0.2, 0.45], sy: 0.6, tint: true }],
  sprinkle: [{ geo: G.box, y: 0.03, s: [0.05, 0.05], sx: 4, sy: 1, tint: true, tilt: true }],
  bolt: [{ geo: G.cyl6, y: 0.04, s: [0.06, 0.12], sy: 0.6, tint: true }],
  petal: [{ geo: G.disc, y: 0.02, s: [0.06, 0.1], tint: true, tilt: true }],
  firefly: [{ geo: G.octa, y: 0.6, yr: 2.2, s: [0.04, 0.06], tint: true, glow: true }],
};

export function buildDecor(kind, count, palette, rng, place) {
  const spec = DECOR[kind];
  if (!spec) return [];
  const spots = [];
  for (let i = 0; i < count; i++) {
    const p = place();
    if (p) spots.push({ p, k: rng(), ry: rng() * Math.PI * 2, rx: (rng() - 0.5) * 0.6, c: pick(rng, palette), yr: rng() });
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();
  return spec.map((layer) => {
    const mat = layer.glow ? new THREE.MeshBasicMaterial({ color: '#ffffff' }) : new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
    const im = new THREE.InstancedMesh(layer.geo, mat, Math.max(1, spots.length));
    im.count = spots.length;
    spots.forEach((sp, i) => {
      const k = layer.s[0] + (layer.s[1] - layer.s[0]) * sp.k;
      v.set(sp.p.x, sp.p.y + layer.y + (layer.yr ? sp.yr * layer.yr : 0), sp.p.z);
      e.set(layer.tilt ? sp.rx * 3 : 0, sp.ry, layer.tilt ? sp.rx : 0);
      q.setFromEuler(e);
      s.set(k * (layer.sx || 1), k * (layer.sy || 1), k);
      m4.compose(v, q, s);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, col.set(layer.tint ? sp.c : layer.color));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    return im;
  });
}

// ── Static merge ───────────────────────────────────────────────────────────
// Bakes every non-dynamic mesh under `root` into one geometry per material.

export function mergeStatic(root, shadows = true) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  const remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let a = o; a && a !== root; a = a.parent) if (a.userData.dynamic) return;
    if (o.material.map) return;
    let entry = groups.get(o.material.uuid);
    if (!entry) { entry = { mat: o.material, geos: [] }; groups.set(o.material.uuid, entry); }
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    entry.geos.push(geo);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  const out = new THREE.Group();
  for (const { mat, geos } of groups.values()) {
    let total = 0;
    for (const g of geos) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    let off = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, off * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3);
      off += g.attributes.position.count;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = shadows && !mat.transparent;
    mesh.receiveShadow = true;
    mesh.userData.merged = true;
    out.add(mesh);
  }
  return out;
}
