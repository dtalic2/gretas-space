// The place: a cottage with its garden, a path, and Yo Market down the road.
// Static scenery is merged into a few vertex-coloured meshes. Everything you
// bump into is a collider (boxes and circles on the ground plane).

import * as THREE from '../vendor/three.module.js';
import { Builder, G, toon, canvasTex, roundRect, FONT, rng, vertexToon, part } from './util.js';
import { AISLES } from './data.js';

export const GX0 = -16, GZ0 = -6;                 // the garden's north-west corner
export const MARKET = { x0: 26, x1: 50, z0: -12, z1: 12, door: 2.2, wallH: 3.6 };
export const AISLE_X0 = 35.2, AISLE_X1 = 45.2;      // shelf runs
export const AISLE_Z = [-9, -4.5, 0, 4.5, 9];
export const SHELF_OFF = 1.55;                      // shelf front from aisle centre
export const SHELF_DEPTH = 0.6;
export const SHELF_LEVELS = [0.14, 0.66, 1.18, 1.7];
export const SPOTS = {
  spawn: { x: -9, z: -9 },
  kitchen: { x: -17.2, z: -10.6 },
  perfume: { x: -1.6, z: -10.6 },
  tap: { x: -18.2, z: -4.2 },
  dig: { x: 0.6, z: -6.4 },
  trolleyBay: { x: 28.6, z: 5.6 },
  checkout: { x: 31.5, z: 8.6 },
  sell: { x: 31.5, z: -8.6 },
  door: { x: MARKET.x0, z: 0 },
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function box(B, x, y, z, sx, sy, sz, color, ry = 0) {
  _q.setFromEuler(_e.set(0, ry, 0));
  _m.compose(V(x, y, z), _q, V(sx, sy, sz));
  B.add(G.box(), _m, color);
}
function cyl(B, x, y, z, r, h, color, n = 12, top = 1) {
  _m.compose(V(x, y, z), _q.identity(), V(r, h, r));
  B.add(G.cyl(n, top), _m, color);
}
function ball(B, x, y, z, r, color, sy = 1, geo = G.ico(1)) {
  _m.compose(V(x, y, z), _q.identity(), V(r, r * sy, r));
  B.add(geo, _m, color);
}

export function signTexture(text, sub, bg, fg = '#ffffff', w = 512, h = 160) {
  return canvasTex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    roundRect(ctx, 4, 4, w - 8, h - 8, 28);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${sub ? h * 0.36 : h * 0.46}px ${FONT}`;
    ctx.fillText(text, w / 2, sub ? h * 0.4 : h / 2 + 4);
    if (sub) { ctx.font = `700 ${h * 0.2}px ${FONT}`; ctx.globalAlpha = 0.9; ctx.fillText(sub, w / 2, h * 0.76); }
  });
}

function grassTexture() {
  const t = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7cc45a';
    ctx.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(60,140,50,0.35)' : 'rgba(170,220,110,0.35)';
      const x = r() * w, y = r() * h;
      ctx.fillRect(x, y, 2, 5 + r() * 5);
    }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = r() < 0.5 ? '#ffffff' : '#ffe14a';
      ctx.beginPath(); ctx.arc(r() * w, r() * h, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(40, 26);
  return t;
}

function floorTexture() {
  const t = canvasTex(256, 256, (ctx, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#f4efe4' : '#e4ddd0';
      ctx.fillRect(i * w / n, j * h / n, w / n, h / n);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}

function pathTexture() {
  const t = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d8c8a4';
    ctx.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = ['#e8dcc0', '#c8b48a', '#efe6d2'][i % 3];
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 14 + r() * 14, 10 + r() * 10, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.boxes = [];      // { x0, x1, z0, z1 }
    this.circles = [];    // { x, z, r }
    this.walls = [];      // market wall meshes (faded when in the way)
    this.anchors = {};
    this.build();
  }

  collideBox(x0, z0, x1, z1) { this.boxes.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) }); }

  build() {
    const s = this.scene;
    // ground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 104), new THREE.MeshToonMaterial({ map: grassTexture(), gradientMap: toon('#fff').gradientMap }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(15, 0, 0);
    ground.receiveShadow = true;
    s.add(ground);
    this.ground = ground;

    // the path from the garden to the market
    const pt = pathTexture();
    const pathMat = new THREE.MeshToonMaterial({ map: pt, gradientMap: toon('#fff').gradientMap });
    const pathPts = [[-9, -12.2], [-9, -8.4], [2, -8.4], [14, -8.4], [20, -2.4], [27, 0]];
    for (let i = 0; i < pathPts.length - 1; i++) {
      const [ax, az] = pathPts[i], [bx, bz] = pathPts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const geo = new THREE.PlaneGeometry(len + 2.4, 2.4);
      const tex = pt.clone();
      tex.needsUpdate = true;
      tex.repeat.set((len + 2.4) / 3, 0.8);
      const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: tex, gradientMap: pathMat.gradientMap }));
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -Math.atan2(bz - az, bx - ax);
      m.position.set((ax + bx) / 2, 0.012 + i * 0.001, (az + bz) / 2);
      m.receiveShadow = true;
      s.add(m);
    }

    const B = new Builder();
    this.buildHouse(B);
    this.buildYard(B);
    this.buildScenery(B);
    const statics = B.mesh();
    statics.castShadow = true;
    statics.receiveShadow = true;
    s.add(statics);

    this.buildMarket();
    this.buildSigns();
  }

  buildHouse(B) {
    // a cottage north of the garden, facing south
    const hx = -9, hz = -15;
    box(B, hx, 1.5, hz, 7.4, 3, 4.6, '#fff1d8');
    box(B, hx, 0.15, hz, 7.7, 0.3, 4.9, '#c8b090');
    // gable roof: two slabs
    for (const s2 of [-1, 1]) {
      _q.setFromEuler(_e.set(s2 * 0.62, 0, 0));
      _m.compose(V(hx, 3.85, hz + s2 * 1.35), _q, V(8.2, 0.22, 3.4));
      B.add(G.box(), _m, '#d8584a');
    }
    // gable ends
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0], 3));
    tri.computeVertexNormals();
    for (const s2 of [-1, 1]) {
      _m.compose(V(hx + s2 * 3.69, 3, hz), _q.setFromEuler(_e.set(0, Math.PI / 2, 0)), V(2.3, 1.55, 1));
      B.add(tri, _m, '#fff1d8');
    }
    box(B, hx + 2.2, 4.6, hz - 0.8, 0.6, 1.4, 0.6, '#b8604a');
    // door, windows, porch
    box(B, hx, 1.05, hz + 2.31, 1.1, 2.0, 0.08, '#6a9ad8');
    ball(B, hx + 0.38, 1.05, hz + 2.37, 0.05, '#ffd23f', 1, G.sphere(8, 6));
    for (const wx of [-2.4, 2.4]) {
      box(B, hx + wx, 1.7, hz + 2.31, 1.3, 1.05, 0.06, '#bfe6ff');
      box(B, hx + wx, 1.7, hz + 2.33, 1.42, 0.08, 0.08, '#ffffff');
      box(B, hx + wx, 1.7, hz + 2.33, 0.08, 1.15, 0.08, '#ffffff');
      box(B, hx + wx, 1.12, hz + 2.45, 1.4, 0.18, 0.25, '#8a5a3a');
      for (let i = 0; i < 5; i++) ball(B, hx + wx - 0.55 + i * 0.27, 1.27, hz + 2.45, 0.1, ['#ff6f91', '#ffd93b', '#ffffff', '#b06aff', '#ff9f43'][i], 1, G.sphere(8, 6));
    }
    box(B, hx, 0.08, hz + 3.0, 2.6, 0.16, 1.4, '#c8a884');
    this.collideBox(hx - 3.9, hz - 2.5, hx + 3.9, hz + 2.6);

    // outdoor kitchen: a bench, a mixing bowl and a brick oven
    const k = SPOTS.kitchen;
    box(B, k.x, 0.45, k.z - 0.9, 2.4, 0.9, 0.8, '#c8935a');
    box(B, k.x, 0.92, k.z - 0.9, 2.55, 0.08, 0.9, '#f4ead8');
    ball(B, k.x - 0.5, 1.03, k.z - 0.9, 0.22, '#7ac8ff', 0.5, G.sphere(16, 10));
    ball(B, k.x - 0.5, 1.09, k.z - 0.9, 0.18, '#fff6e8', 0.25, G.sphere(16, 10));
    cyl(B, k.x + 1.7, 0.45, k.z - 0.9, 0.62, 0.9, '#b8604a', 16);
    ball(B, k.x + 1.7, 0.9, k.z - 0.9, 0.62, '#c8705a', 0.85, G.sphere(16, 10));
    box(B, k.x + 1.7, 0.95, k.z - 0.32, 0.5, 0.42, 0.08, '#2a1a1a');
    cyl(B, k.x + 1.7, 1.55, k.z - 1.0, 0.1, 0.5, '#8a8a8a', 8);
    // pantry shelf with free ingredients
    box(B, k.x - 1.6, 0.8, k.z - 1.2, 0.7, 1.6, 0.35, '#a8743a');
    for (let i = 0; i < 3; i++) {
      box(B, k.x - 1.6, 0.35 + i * 0.5, k.z - 1.05, 0.68, 0.04, 0.3, '#c8935a');
      ball(B, k.x - 1.75, 0.48 + i * 0.5, k.z - 1.02, 0.09, ['#ffffff', '#f4e8c8', '#ffe8a0'][i], 1.3, G.sphere(8, 6));
      ball(B, k.x - 1.45, 0.48 + i * 0.5, k.z - 1.02, 0.09, ['#f4c890', '#ffffff', '#d8a860'][i], 1.1, G.sphere(8, 6));
    }
    this.collideBox(k.x - 2.0, k.z - 1.45, k.x + 2.35, k.z - 0.4);

    // perfume table with a copper still and bottles
    const p = SPOTS.perfume;
    box(B, p.x, 0.42, p.z - 0.9, 2.0, 0.84, 0.9, '#8a6ab8');
    box(B, p.x, 0.87, p.z - 0.9, 2.1, 0.07, 1.0, '#f4eaff');
    ball(B, p.x - 0.4, 1.15, p.z - 0.95, 0.24, '#d8884a', 1, G.sphere(16, 10));
    cyl(B, p.x - 0.4, 1.45, p.z - 0.95, 0.06, 0.3, '#d8884a', 10);
    for (let i = 0; i < 4; i++) ball(B, p.x + 0.35 + i * 0.18, 0.97, p.z - 0.7, 0.06, ['#ff8fb4', '#b48aff', '#fff28a', '#ffb860'][i], 1.4, G.sphere(10, 8));
    this.collideBox(p.x - 1.05, p.z - 1.4, p.x + 1.05, p.z - 0.4);

    // water barrel
    const t = SPOTS.tap;
    cyl(B, t.x, 0.5, t.z, 0.45, 1.0, '#8a5a3a', 14);
    cyl(B, t.x, 1.0, t.z, 0.4, 0.04, '#5ab8ff', 14);
    for (const y of [0.2, 0.8]) cyl(B, t.x, y, t.z, 0.47, 0.06, '#5a5a6a', 14);
    this.circles.push({ x: t.x, z: t.z, r: 0.55 });
  }

  buildYard(B) {
    // a letterbox and the dig sign
    const d = SPOTS.dig;
    box(B, d.x, 0.7, d.z, 0.12, 1.4, 0.12, '#8a5a3a');
    box(B, d.x, 1.35, d.z + 0.07, 1.3, 0.6, 0.06, '#f4e2b0');
    this.circles.push({ x: d.x, z: d.z, r: 0.35 });
    // a little pile of shovels next to it
    box(B, d.x + 0.9, 0.06, d.z + 0.2, 0.9, 0.12, 0.6, '#8a6a4a');
  }

  buildScenery(B) {
    const r = rng(42);
    const tree = (x, z, s = 1) => {
      cyl(B, x, 1.1 * s, z, 0.22 * s, 2.2 * s, '#8a5a3a', 8, 0.75);
      const greens = ['#4aa84a', '#5ab85a', '#3a984a', '#6ac85a'];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + r();
        ball(B, x + Math.cos(a) * 0.7 * s, (2.6 + r() * 0.8) * s, z + Math.sin(a) * 0.7 * s, (0.9 + r() * 0.3) * s, r.pick(greens));
      }
      ball(B, x, 3.4 * s, z, 1.05 * s, r.pick(greens));
      this.circles.push({ x, z, r: 0.45 * s });
    };
    const bush = (x, z, s = 1, flowers = false) => {
      for (let i = 0; i < 3; i++) ball(B, x + (r() - 0.5) * 0.8 * s, 0.35 * s, z + (r() - 0.5) * 0.8 * s, (0.45 + r() * 0.2) * s, r.pick(['#4aa84a', '#5ab85a', '#3a984a']));
      if (flowers) for (let i = 0; i < 7; i++) ball(B, x + (r() - 0.5) * 1.1 * s, 0.6 * s + r() * 0.2, z + (r() - 0.5) * 1.1 * s, 0.09, r.pick(['#ff6f91', '#ffd93b', '#ffffff', '#b06aff']), 1, G.sphere(6, 5));
    };
    // round the cottage and garden
    for (const [x, z, sc] of [[-22, -16, 1.2], [-24, -8, 1.1], [-23, 2, 1.3], [-21, 10, 1], [-4, -19, 1.1], [-17, -19, 1], [3, 12, 1.2], [-12, 13, 1.1], [8, -15, 1.2], [14, -16, 1.0], [10, 6, 1.1], [18, 10, 1.3], [19, -14, 1.1], [22, 14, 1]]) tree(x, z, sc);
    for (const [x, z] of [[-20, -12], [-20.5, -4], [-6, -17.3], [-16, -17.3], [5, -12], [8, -4], [12, 2], [-20, 6], [4, 4], [16, -11]]) bush(x, z, 1, r() < 0.6);
    // round the market
    for (const [x, z, sc] of [[54, -14, 1.2], [55, 0, 1.1], [54, 14, 1.3], [38, -16, 1], [44, 16, 1.1], [30, 16, 1], [32, -16, 1.2]]) tree(x, z, sc);
    for (const [x, z] of [[25, -4.5], [25, 4.5], [25, -9], [25, 9]]) bush(x, z, 0.9, true);
    // a few far hills
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ball(B, 15 + Math.cos(a) * 75, -6, Math.sin(a) * 50, 16 + r() * 8, r.pick(['#8ad06a', '#7ac85a', '#9ad87a']), 0.7, G.sphere(16, 10));
    }
    // edges of the world
    this.bounds = { x0: -30, x1: 62, z0: -24, z1: 22 };
  }

  buildMarket() {
    const M = MARKET;
    const s = this.scene;
    const cx = (M.x0 + M.x1) / 2, cz = (M.z0 + M.z1) / 2, W = M.x1 - M.x0, D = M.z1 - M.z0;
    // floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshToonMaterial({ map: floorTexture(), gradientMap: toon('#fff').gradientMap }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.02, cz);
    floor.receiveShadow = true;
    s.add(floor);
    // walls (each its own mesh so it can fade when it's between you and the camera)
    const wallMat = () => new THREE.MeshToonMaterial({ color: '#fff6e6', gradientMap: toon('#fff').gradientMap, transparent: true });
    const T = 0.3, H = M.wallH;
    const addWall = (x0, z0, x1, z1, color) => {
      const w = Math.max(T, Math.abs(x1 - x0)), d = Math.max(T, Math.abs(z1 - z0));
      const m = new THREE.Mesh(G.box(), wallMat());
      if (color) m.material.color.set(color);
      m.scale.set(w, H, d);
      m.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      s.add(m);
      this.walls.push(m);
      this.collideBox(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2);
      // a stripe of colour along the bottom
      const stripe = new THREE.Mesh(G.box(), new THREE.MeshToonMaterial({ color: '#3ab88a', gradientMap: toon('#fff').gradientMap, transparent: true }));
      stripe.scale.set(w + 0.02, 0.6, d + 0.02);
      stripe.position.set((x0 + x1) / 2, 0.3, (z0 + z1) / 2);
      s.add(stripe);
      this.walls.push(stripe);
    };
    addWall(M.x0, M.z0, M.x1, M.z0);
    addWall(M.x0, M.z1, M.x1, M.z1);
    addWall(M.x1, M.z0, M.x1, M.z1);
    addWall(M.x0, M.z0, M.x0, -M.door);
    addWall(M.x0, M.door, M.x0, M.z1);
    // over the door
    const lintel = new THREE.Mesh(G.box(), wallMat());
    lintel.scale.set(T, 0.9, M.door * 2);
    lintel.position.set(M.x0, H - 0.45, 0);
    s.add(lintel);
    this.walls.push(lintel);
    // roof (hidden while you're inside)
    const roof = new THREE.Group();
    const slab = part(roof, G.box(), toon('#3ab88a'), cx, H + 0.15, cz, W + 1.2, 0.3, D + 1.2);
    slab.receiveShadow = false;
    part(roof, G.box(), toon('#2a9a72'), cx, H + 0.45, cz, W - 2, 0.3, D - 2);
    // awning over the door
    for (let i = 0; i < 8; i++) {
      const a = part(roof, G.box(), toon(i % 2 ? '#ffffff' : '#ff6f91'), M.x0 - 0.9, H - 0.35, -2.6 + i * 0.75, 1.9, 0.08, 0.76);
      a.rotation.z = -0.35;
    }
    s.add(roof);
    this.roof = roof;

    // static market furniture, merged
    const B = new Builder();
    // shelf units: two per aisle, facing in
    for (const az of AISLE_Z) {
      for (const side of [-1, 1]) {
        const zf = az + side * SHELF_OFF;           // front edge
        const zc = zf + side * SHELF_DEPTH / 2;     // centre
        const len = AISLE_X1 - AISLE_X0;
        const xc = (AISLE_X0 + AISLE_X1) / 2;
        box(B, xc, 1.05, zf + side * SHELF_DEPTH, len, 2.1, 0.06, '#f4f0e8');
        for (const x of [AISLE_X0, AISLE_X1]) box(B, x, 1.05, zc, 0.07, 2.1, SHELF_DEPTH, '#e8e0d0');
        for (const y of SHELF_LEVELS) {
          box(B, xc, y - 0.03, zc, len, 0.05, SHELF_DEPTH, '#ffffff');
          box(B, xc, y - 0.04, zf - side * 0.01, len, 0.08, 0.03, '#3ab88a');
        }
        box(B, xc, 2.2, zc, len, 0.2, SHELF_DEPTH + 0.02, '#3ab88a');
        this.collideBox(AISLE_X0 - 0.05, zf, AISLE_X1 + 0.05, zf + side * SHELF_DEPTH);
      }
    }
    // checkout
    const c = SPOTS.checkout;
    box(B, c.x, 0.48, c.z + 1.0, 3.2, 0.96, 0.9, '#3a4a6a');
    box(B, c.x, 0.98, c.z + 1.0, 3.3, 0.06, 1.0, '#f4f0e8');
    box(B, c.x - 0.6, 1.02, c.z + 0.95, 1.6, 0.03, 0.6, '#2a2a2a');
    box(B, c.x + 1.0, 1.2, c.z + 1.05, 0.5, 0.35, 0.4, '#5a5a6a');
    box(B, c.x + 1.0, 1.45, c.z + 0.95, 0.4, 0.25, 0.05, '#8ad8ff');
    this.collideBox(c.x - 1.65, c.z + 0.5, c.x + 1.65, c.z + 1.5);
    // the "we buy" counter
    const b = SPOTS.sell;
    box(B, b.x, 0.48, b.z - 1.0, 3.2, 0.96, 0.9, '#c8693a');
    box(B, b.x, 0.98, b.z - 1.0, 3.3, 0.06, 1.0, '#f4f0e8');
    for (let i = 0; i < 3; i++) box(B, b.x - 1 + i * 0.7, 1.12, b.z - 1.0, 0.5, 0.22, 0.4, '#a8743a');
    ball(B, b.x - 1, 1.25, b.z - 1.0, 0.1, '#ff6f91', 1, G.sphere(8, 6));
    ball(B, b.x - 0.3, 1.25, b.z - 1.0, 0.1, '#ffd93b', 1, G.sphere(8, 6));
    ball(B, b.x + 0.4, 1.25, b.z - 1.0, 0.12, '#ff9a1a', 0.8, G.sphere(8, 6));
    this.collideBox(b.x - 1.65, b.z - 1.5, b.x + 1.65, b.z - 0.5);
    // trolley bay rail
    const t = SPOTS.trolleyBay;
    box(B, t.x, 0.5, t.z + 1.3, 2.2, 0.06, 0.06, '#8a8a9a');
    for (const dx of [-1.1, 1.1]) box(B, t.x + dx, 0.25, t.z + 1.3, 0.06, 0.5, 0.06, '#8a8a9a');
    // plant displays by the door
    for (const [x, z] of [[27.2, -3.2], [27.2, 3.2]]) {
      cyl(B, x, 0.3, z, 0.35, 0.6, '#c8693a', 14, 1.2);
      for (let i = 0; i < 6; i++) ball(B, x + Math.cos(i) * 0.25, 0.8 + (i % 2) * 0.15, z + Math.sin(i) * 0.25, 0.2, ['#4aa84a', '#5ab85a'][i % 2]);
      for (let i = 0; i < 5; i++) ball(B, x + Math.cos(i * 1.3) * 0.3, 0.95, z + Math.sin(i * 1.3) * 0.3, 0.07, ['#ff6f91', '#ffd93b', '#ffffff'][i % 3], 1, G.sphere(6, 5));
      this.circles.push({ x, z, r: 0.45 });
    }
    const furn = B.mesh();
    s.add(furn);
  }

  buildSigns() {
    const s = this.scene;
    const M = MARKET;
    const plane = (tex, w, h, x, y, z, ry, double = true) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: double ? THREE.DoubleSide : THREE.FrontSide }));
      m.position.set(x, y, z);
      m.rotation.y = ry;
      s.add(m);
      return m;
    };
    // the shop front
    plane(signTexture('YO MARKET', 'plants · pots · potting mix · tiles', '#ff6f91', '#fff', 768, 200), 7, 1.8, M.x0 - 0.2, M.wallH + 1.3, 0, -Math.PI / 2, false);
    // aisle signs hanging at the front of each aisle
    this.aisleSigns = [];
    AISLE_Z.forEach((az, i) => {
      const a = AISLES[i];
      const tex = signTexture(`${i + 1}  ${a.name}`, null, a.color, '#fff', 512, 120);
      // two one-sided faces, so it reads the right way round from both sides
      const m = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      for (const ry of [-Math.PI / 2, Math.PI / 2]) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.54), mat);
        f.rotation.y = ry;
        f.position.x = ry < 0 ? -0.005 : 0.005;
        m.add(f);
      }
      m.position.set(AISLE_X0 - 0.6, 3.05, az);
      m.userData.mat = mat;
      s.add(m);
      for (const dz of [-0.95, 0.95]) {
        const rod = new THREE.Mesh(G.cyl(6), toon('#8a8a9a'));
        rod.scale.set(0.02, 0.5, 0.02);
        rod.position.set(AISLE_X0 - 0.6, 3.57, az + dz);
        s.add(rod);
      }
      this.aisleSigns.push(m);
    });
    // counters
    plane(signTexture('CHECKOUT', 'pay here', '#3a4a6a'), 2.4, 0.75, SPOTS.checkout.x, 2.45, SPOTS.checkout.z + 1.55, Math.PI);
    plane(signTexture('WE BUY!', 'harvests · baking · perfume', '#c8693a'), 2.4, 0.75, SPOTS.sell.x, 2.45, SPOTS.sell.z - 1.55, 0);
    plane(signTexture('TROLLEYS', null, '#8a8a9a', '#fff', 512, 120), 1.6, 0.4, SPOTS.trolleyBay.x, 1.4, SPOTS.trolleyBay.z + 1.35, Math.PI);
    // the dig sign
    const d = SPOTS.dig;
    plane(signTexture('DIG IT BIGGER', 'ask Digby', '#a8743a', '#fff', 512, 220), 1.25, 0.54, d.x, 1.35, d.z + 0.11, 0, false);
    // kitchen and perfume
    const k = SPOTS.kitchen;
    plane(signTexture('KITCHEN', 'free flour, sugar, milk…', '#ff9f43'), 1.7, 0.53, k.x, 2.05, k.z - 1.35, 0, false);
    const p = SPOTS.perfume;
    plane(signTexture('PERFUME', 'good plants only', '#8a6ab8'), 1.7, 0.53, p.x, 2.05, p.z - 1.35, 0, false);
    for (const q of [k, p]) {
      const post = new THREE.Mesh(G.cyl(6), toon('#8a5a3a'));
      post.scale.set(0.04, 1.9, 0.04);
      post.position.set(q.x - 0.9, 0.95, q.z - 1.38);
      s.add(post);
      const post2 = post.clone();
      post2.position.x = q.x + 0.9;
      s.add(post2);
    }
  }

  inMarket(x, z) {
    const M = MARKET;
    return x > M.x0 && x < M.x1 && z > M.z0 && z < M.z1;
  }

  // push a circle out of everything solid
  resolve(p, r) {
    for (const b of this.boxes) {
      const cx = Math.max(b.x0, Math.min(p.x, b.x1));
      const cz = Math.max(b.z0, Math.min(p.z, b.z1));
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * r;
          p.z = cz + (dz / d) * r;
        } else {
          // centre inside the box: push out the shortest way
          const opts = [[p.x - b.x0 + r, -1, 0], [b.x1 - p.x + r, 1, 0], [p.z - b.z0 + r, 0, -1], [b.z1 - p.z + r, 0, 1]].sort((a, c) => a[0] - c[0]);
          p.x += opts[0][1] * opts[0][0];
          p.z += opts[0][2] * opts[0][0];
        }
      }
    }
    for (const c of this.circles.concat(this.dynamic || [])) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d < min && d > 1e-6) {
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    const bd = this.bounds;
    p.x = Math.max(bd.x0, Math.min(bd.x1, p.x));
    p.z = Math.max(bd.z0, Math.min(bd.z1, p.z));
  }
}
