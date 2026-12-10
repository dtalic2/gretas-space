// ---------- Every building, drawn out of boxes ----------
//
// One function per building id, each returning a Group whose origin is the
// centre of its footprint and whose base sits on y = 0. Anything that moves
// hangs a `userData.tick(dt, time)` off the group; town.js calls it.
//
// Flat shading and a small shared palette are deliberate: the whole township has
// to stay readable at a distance, at dusk, on a phone. Materials are module
// level so a hundred buildings still cost a handful of draw materials.
import * as THREE from 'three';
import { CELL, BUILDINGS, CROPS } from './econ.js';
import { makeTree, makeBush } from './world.js';

const lam = (c, flat = true) => new THREE.MeshLambertMaterial({ color: c, flatShading: flat });

const M = {
  cream:  lam(0xf2e6cd),
  plaster:lam(0xe8dcc0),
  white:  lam(0xfaf6ec),
  timber: lam(0xa9793f),
  wood:   lam(0x8a5f33),
  dark:   lam(0x5d4327),
  red:    lam(0xc0503f),
  barnred:lam(0xb0453a),
  blue:   lam(0x4c7ca8),
  green:  lam(0x4e8a56),
  slate:  lam(0x6c7480),
  thatch: lam(0xd9b166),
  stone:  lam(0x9aa0a6),
  brick:  lam(0xa9543f),
  gold:   lam(0xe8b33c),
  pink:   lam(0xe07a8c),
  purple: lam(0x8a6bb0),
  grass:  lam(0x6aa246),
  soil:   lam(0x6d4c33),
  soilDk: lam(0x5c3f29),
  metal:  lam(0xb8bec6),
  black:  lam(0x2e3238),
  water:  new THREE.MeshLambertMaterial({ color: 0x49a5cf, flatShading: true, transparent: true, opacity: 0.88 }),
};

/** Windows glow after dark. One shared material, one place to switch it on. */
export const WINDOW = new THREE.MeshLambertMaterial({ color: 0x33404e, emissive: 0x000000, flatShading: true });
const LAMP = new THREE.MeshLambertMaterial({ color: 0xfff0c4, emissive: 0x000000 });

export function setNight(f){
  WINDOW.emissive.setRGB(0.95 * f, 0.72 * f, 0.30 * f);
  LAMP.emissive.setRGB(1.0 * f, 0.85 * f, 0.45 * f);
}

// ---------------------------------------------------------------- primitives
function box(w, h, d, mat, x = 0, y = 0, z = 0){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function ball(r, mat, x = 0, y = 0, z = 0, detail = 1){
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** A gable roof: a triangle extruded along Z. */
function gable(w, h, d, mat, x = 0, y = 0, z = 0){
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** A pyramid roof — a four-sided cone, turned so the ridges face the corners. */
function hip(r, h, mat, x = 0, y = 0, z = 0){
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), mat);
  m.rotation.y = Math.PI / 4;
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

function win(w, h, x, y, z, ry = 0){
  const m = box(w, h, 0.1, WINDOW, x, y, z);
  m.rotation.y = ry;
  m.castShadow = false;
  return m;
}

/** A run of fence posts and rails between two points. */
function fenceRun(x1, z1, x2, z2, mat = M.wood, h = 0.62){
  const g = new THREE.Group();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 0.9));
  for (let i = 0; i <= n; i++){
    const t = i / n;
    g.add(box(0.08, h, 0.08, mat, x1 + (x2 - x1) * t, h / 2, z1 + (z2 - z1) * t));
  }
  const rail = box(len, 0.07, 0.06, mat, (x1 + x2) / 2, h * 0.72, (z1 + z2) / 2);
  rail.rotation.y = Math.atan2(z1 - z2, x2 - x1);
  g.add(rail);
  const rail2 = rail.clone();
  rail2.position.y = h * 0.4;
  g.add(rail2);
  return g;
}

/** A dirt or paved pad under a building, so it doesn't look dropped on the lawn. */
function pad(w, d, mat = M.soil){
  const m = box(w, 0.08, d, mat, 0, 0.04, 0);
  m.castShadow = false;
  return m;
}

// ---------------------------------------------------------------- smoke
const PUFF_GEO = new THREE.IcosahedronGeometry(0.34, 0);
const PUFF_MAT = new THREE.MeshLambertMaterial({ color: 0xdadfe4, transparent: true, opacity: 0.6, flatShading: true });

/**
 * A chimney's worth of smoke. Puffs rise, swell, shrink to nothing and restart —
 * scale does the fading, so every puff in the game shares one material.
 */
function smoke(x, y, z){
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const puffs = [];
  for (let i = 0; i < 5; i++){
    const m = new THREE.Mesh(PUFF_GEO, PUFF_MAT);
    m.userData.t = i / 5;
    g.add(m);
    puffs.push(m);
  }
  g.visible = false;
  g.userData.isSmoke = true;
  g.userData.tick = (dt) => {
    for (const p of puffs){
      p.userData.t = (p.userData.t + dt * 0.42) % 1;
      const t = p.userData.t;
      p.position.set(Math.sin(t * 5 + p.id) * 0.35 * t, t * 2.6, Math.cos(t * 4 + p.id) * 0.3 * t);
      const s = Math.sin(t * Math.PI) * (0.5 + t);
      p.scale.setScalar(Math.max(0.001, s));
    }
  };
  return g;
}

// ---------------------------------------------------------------- animals
/**
 * Something small that potters about inside a radius. Returns the group; the
 * caller adds it and the returned tick keeps it moving.
 */
function wanderer(mesh, radius, speed = 0.5, seed = 0){
  const g = new THREE.Group();
  g.add(mesh);
  let a = seed * 2.1, target = new THREE.Vector2(0, 0), wait = 0;
  const pos = new THREE.Vector2((Math.random() - 0.5) * radius, (Math.random() - 0.5) * radius);
  g.position.set(pos.x, 0, pos.y);
  g.userData.tick = (dt, time) => {
    wait -= dt;
    if (wait <= 0){
      a = Math.random() * Math.PI * 2;
      target.set(Math.cos(a) * radius * Math.random(), Math.sin(a) * radius * Math.random());
      wait = 1.5 + Math.random() * 3;
    }
    const dx = target.x - g.position.x, dz = target.y - g.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.05){
      g.position.x += (dx / d) * speed * dt;
      g.position.z += (dz / d) * speed * dt;
      g.rotation.y = Math.atan2(dx, dz);
      mesh.position.y = Math.abs(Math.sin(time * 6 + seed)) * 0.04;
    }
  };
  return g;
}

function chicken(){
  const g = new THREE.Group();
  g.add(ball(0.17, M.white, 0, 0.2, 0, 0));
  g.add(ball(0.1, M.white, 0, 0.34, 0.12, 0));
  g.add(box(0.05, 0.07, 0.05, M.red, 0, 0.43, 0.12));
  g.add(box(0.05, 0.04, 0.08, M.gold, 0, 0.33, 0.21));
  g.add(box(0.04, 0.1, 0.04, M.gold, 0.05, 0.05, 0));
  g.add(box(0.04, 0.1, 0.04, M.gold, -0.05, 0.05, 0));
  return g;
}

function cow(){
  const g = new THREE.Group();
  const body = box(0.55, 0.5, 1.0, M.white, 0, 0.62, 0);
  g.add(body);
  g.add(box(0.3, 0.24, 0.5, M.black, 0.14, 0.72, -0.1));
  g.add(box(0.42, 0.38, 0.34, M.white, 0, 0.72, 0.62));
  g.add(box(0.2, 0.14, 0.1, M.pink, 0, 0.64, 0.8));
  for (const s of [-1, 1]) g.add(box(0.08, 0.14, 0.08, M.dark, s * 0.16, 0.94, 0.68));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]){
    g.add(box(0.13, 0.4, 0.13, M.dark, sx * 0.2, 0.2, sz * 0.34));
  }
  return g;
}

function sheep(){
  const g = new THREE.Group();
  const w = ball(0.4, M.white, 0, 0.52, 0, 1);
  w.scale.set(1.15, 0.9, 1.35);
  g.add(w);
  g.add(box(0.24, 0.26, 0.24, M.black, 0, 0.56, 0.48));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]){
    g.add(box(0.09, 0.28, 0.09, M.black, sx * 0.15, 0.14, sz * 0.22));
  }
  return g;
}

function duck(){
  const g = new THREE.Group();
  const b = ball(0.16, M.white, 0, 0.1, 0, 0);
  b.scale.set(1, 0.8, 1.3);
  g.add(b);
  g.add(ball(0.09, M.white, 0, 0.22, 0.14, 0));
  g.add(box(0.06, 0.04, 0.08, M.gold, 0, 0.21, 0.24));
  return g;
}

// ---------------------------------------------------------------- fields
/**
 * A ploughed square. `setCrop` swaps the plants, `setGrowth` scales them and
 * pops the fruit on at the end — no geometry is rebuilt while a crop grows.
 */
export function makeField(){
  const g = new THREE.Group();
  const w = CELL - 0.25;
  const soil = box(w, 0.22, w, M.soil, 0, 0.11, 0);
  g.add(soil);
  for (let i = -1; i <= 1; i++){
    const f = box(w - 0.3, 0.06, 0.28, M.soilDk, 0, 0.23, i * 0.75);
    f.castShadow = false;
    g.add(f);
  }
  // A low kerb so a bare field still reads as a *field* and not a mud patch.
  for (const [x, z, ww, dd] of [[0, -w / 2, w, 0.14], [0, w / 2, w, 0.14], [-w / 2, 0, 0.14, w], [w / 2, 0, 0.14, w]]){
    g.add(box(ww, 0.16, dd, M.wood, x, 0.2, z));
  }

  const plants = new THREE.Group();
  plants.position.y = 0.22;
  g.add(plants);

  let fruits = [];
  g.userData.setCrop = (cropId) => {
    plants.clear();
    fruits = [];
    if (!cropId) return;
    const rows = 3;
    for (let i = 0; i < rows; i++){
      for (let j = 0; j < rows; j++){
        const p = plant(cropId, fruits);
        p.position.set((i - 1) * 0.78 + (Math.random() - 0.5) * 0.18,
                       0,
                       (j - 1) * 0.78 + (Math.random() - 0.5) * 0.18);
        p.rotation.y = Math.random() * 3;
        plants.add(p);
      }
    }
  };
  g.userData.setGrowth = (f) => {
    const s = 0.18 + 0.82 * f;
    plants.scale.set(0.7 + 0.3 * f, s, 0.7 + 0.3 * f);
    for (const fr of fruits) fr.visible = f > 0.72;
  };
  g.userData.tick = (dt, time) => {
    // A breeze. Cheap: lean the whole planting rather than each stalk.
    plants.rotation.z = Math.sin(time * 1.6 + g.position.x) * 0.035;
  };
  return g;
}

/** One plant of a given crop. Fruit meshes are collected so they can be hidden. */
function plant(cropId, fruits){
  const c = CROPS[cropId];
  const g = new THREE.Group();
  const stalk = lam(c.color);

  if (cropId === 'wheat'){
    for (let i = 0; i < 4; i++){
      const h = c.tall * (0.8 + Math.random() * 0.4);
      const s = box(0.045, h, 0.045, stalk, (Math.random() - 0.5) * 0.2, h / 2, (Math.random() - 0.5) * 0.2);
      g.add(s);
      const ear = box(0.1, 0.28, 0.1, M.gold, s.position.x, h + 0.13, s.position.z);
      fruits.push(ear); g.add(ear);
    }
  } else if (cropId === 'corn'){
    const h = c.tall;
    g.add(box(0.09, h, 0.09, stalk, 0, h / 2, 0));
    for (let i = 0; i < 3; i++){
      const leaf = box(0.5, 0.05, 0.14, stalk, 0.22, h * (0.4 + i * 0.2), 0);
      leaf.rotation.z = -0.5 + i * 0.2;
      leaf.rotation.y = i * 2;
      g.add(leaf);
    }
    const cob = cyl(0.09, 0.07, 0.34, 6, M.gold, 0.13, h * 0.62, 0);
    cob.rotation.z = -0.35;
    fruits.push(cob); g.add(cob);
  } else if (cropId === 'carrot'){
    for (let i = 0; i < 5; i++){
      const a = (i / 5) * Math.PI * 2;
      const l = box(0.06, c.tall, 0.06, stalk, Math.cos(a) * 0.1, c.tall / 2, Math.sin(a) * 0.1);
      l.rotation.z = Math.cos(a) * 0.4; l.rotation.x = -Math.sin(a) * 0.4;
      g.add(l);
    }
    const top = cyl(0.11, 0.02, 0.2, 6, lam(0xe08b3a), 0, 0.1, 0);
    fruits.push(top); g.add(top);
  } else if (cropId === 'tomato'){
    const h = c.tall;
    g.add(box(0.07, h, 0.07, stalk, 0, h / 2, 0));
    for (let i = 0; i < 4; i++){
      const a = (i / 4) * Math.PI * 2;
      g.add(ball(0.16, stalk, Math.cos(a) * 0.2, h * (0.45 + (i % 2) * 0.25), Math.sin(a) * 0.2, 0));
      const t = ball(0.1, M.red, Math.cos(a) * 0.26, h * (0.4 + (i % 2) * 0.25), Math.sin(a) * 0.26, 0);
      fruits.push(t); g.add(t);
    }
  } else if (cropId === 'cane'){
    for (let i = 0; i < 5; i++){
      const h = c.tall * (0.8 + Math.random() * 0.35);
      const x = (Math.random() - 0.5) * 0.3, z = (Math.random() - 0.5) * 0.3;
      const s = cyl(0.05, 0.06, h, 5, stalk, x, h / 2, z);
      s.rotation.z = (Math.random() - 0.5) * 0.16;
      g.add(s);
      const tip = box(0.24, 0.3, 0.05, lam(0xd8e8a0), x, h, z);
      tip.rotation.y = Math.random() * 3;
      fruits.push(tip); g.add(tip);
    }
  } else {   // berry
    for (let i = 0; i < 4; i++){
      const a = (i / 4) * Math.PI * 2;
      const leaf = box(0.3, 0.05, 0.24, stalk, Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16);
      leaf.rotation.y = a;
      leaf.rotation.z = 0.2;
      g.add(leaf);
      const b = ball(0.09, M.red, Math.cos(a + 0.7) * 0.18, 0.12, Math.sin(a + 0.7) * 0.18, 0);
      fruits.push(b); g.add(b);
    }
  }
  return g;
}

// ---------------------------------------------------------------- buildings
const MAKERS = {};

// ---- the three you start with -------------------------------------------
MAKERS.hall = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.4, M.stone));
  g.add(box(7.4, 0.4, 4.6, M.stone, 0, 0.28, 0));
  g.add(box(6.8, 2.9, 4.0, M.cream, 0, 1.9, 0));
  g.add(gable(7.4, 1.5, 4.4, M.red, 0, 3.35, 0));
  // Portico
  for (const x of [-2.2, -0.75, 0.75, 2.2]) g.add(cyl(0.2, 0.22, 2.4, 8, M.white, x, 1.65, 2.15));
  g.add(box(5.4, 0.35, 0.6, M.white, 0, 3.0, 2.15));
  g.add(box(1.3, 2.0, 0.14, M.wood, 0, 1.45, 2.05));
  for (const x of [-2.4, -1.4, 1.4, 2.4]) g.add(win(0.7, 1.0, x, 2.2, 2.03));

  // Clock tower — the hands are wired to the day clock in town.js.
  g.add(box(2.0, 3.2, 2.0, M.cream, 0, 5.1, -0.6));
  g.add(hip(1.65, 1.5, M.red, 0, 7.4, -0.6));
  const face = cyl(0.62, 0.62, 0.12, 16, M.white, 0, 5.9, 0.44);
  face.rotation.x = Math.PI / 2;
  g.add(face);
  const hour = box(0.07, 0.34, 0.05, M.black, 0, 6.05, 0.52);
  const minute = box(0.05, 0.5, 0.05, M.black, 0, 6.13, 0.52);
  g.add(hour, minute);

  // Flag
  g.add(cyl(0.05, 0.05, 2.2, 6, M.white, 0, 9.2, -0.6));
  const flag = box(1.1, 0.6, 0.05, M.blue, 0.6, 9.9, -0.6);
  g.add(flag);

  g.userData.tick = (dt, time, ctx) => {
    const t = ctx?.clock ?? 0;
    hour.rotation.z = -t * Math.PI * 4;      // two turns a day
    minute.rotation.z = -t * Math.PI * 48;
    hour.position.set(Math.sin(hour.rotation.z) * -0.17, 5.9 + Math.cos(hour.rotation.z) * 0.17, 0.52);
    minute.position.set(Math.sin(minute.rotation.z) * -0.25, 5.9 + Math.cos(minute.rotation.z) * 0.25, 0.52);
    flag.rotation.y = Math.sin(time * 2.2) * 0.22;
    flag.position.z = -0.6 + Math.sin(time * 2.2) * 0.05;
  };
  return g;
};

MAKERS.barn = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.soil));
  g.add(box(4.6, 2.6, 4.2, M.barnred, 0, 1.4, 0));
  // Gambrel: two stacked gables make the classic barn shoulder.
  g.add(gable(4.9, 1.0, 4.4, M.dark, 0, 2.7, 0));
  const upper = gable(3.4, 1.3, 4.42, M.dark, 0, 3.6, 0);
  g.add(upper);
  for (const x of [-2.25, 2.25]) g.add(box(0.18, 2.6, 4.3, M.white, x, 1.4, 0));
  g.add(box(2.2, 2.1, 0.12, M.white, 0, 1.15, 2.12));
  g.add(box(0.16, 2.1, 0.14, M.barnred, 0, 1.15, 2.19));
  const xbar = box(2.2, 0.14, 0.14, M.barnred, 0, 1.15, 2.19);
  xbar.rotation.z = 0.75; g.add(xbar);
  const xbar2 = xbar.clone(); xbar2.rotation.z = -0.75; g.add(xbar2);
  g.add(win(0.8, 0.7, 0, 3.3, 2.14));
  // Weather vane
  g.add(cyl(0.04, 0.04, 0.9, 5, M.black, 1.4, 4.5, 0));
  const vane = new THREE.Group();
  vane.add(box(0.7, 0.3, 0.04, M.black, 0.15, 0, 0));
  vane.add(box(0.06, 0.3, 0.04, M.black, -0.28, 0, 0));
  vane.position.set(1.4, 4.95, 0);
  g.add(vane);
  // Hay
  for (const [x, z] of [[-1.7, 2.4], [-2.3, 2.0]]){
    const h = cyl(0.42, 0.42, 0.7, 8, M.gold, x, 0.42, z);
    h.rotation.z = Math.PI / 2;
    g.add(h);
  }
  g.userData.tick = (dt, time) => { vane.rotation.y = Math.sin(time * 0.4) * 0.9; };
  return g;
};

MAKERS.helipad = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  const disc = cyl(2.3, 2.3, 0.14, 20, lam(0x4a5560), 0, 0.14, 0);
  g.add(disc);
  g.add(box(0.5, 0.08, 1.6, M.white, 0, 0.22, 0));
  g.add(box(1.4, 0.08, 0.4, M.white, -0.45, 0.22, 0));
  g.add(box(1.4, 0.08, 0.4, M.white, 0.45, 0.22, 0));
  for (let i = 0; i < 8; i++){
    const a = (i / 8) * Math.PI * 2;
    g.add(box(0.16, 0.1, 0.16, M.gold, Math.cos(a) * 2.5, 0.1, Math.sin(a) * 2.5));
  }
  // Windsock — the thing that tells you it is a real airfield.
  g.add(cyl(0.06, 0.08, 2.4, 6, M.metal, -2.3, 1.2, -2.3));
  const sock = new THREE.Group();
  for (let i = 0; i < 4; i++){
    const s = cyl(0.16 - i * 0.02, 0.2 - i * 0.02, 0.28, 8, i % 2 ? M.white : lam(0xe86a3a), 0, 0, -0.14 - i * 0.28);
    s.rotation.x = Math.PI / 2;
    sock.add(s);
  }
  sock.position.set(-2.3, 2.35, -2.3);
  g.add(sock);
  g.userData.tick = (dt, time) => {
    sock.rotation.y = Math.sin(time * 0.5) * 0.5;
    sock.rotation.x = 0.2 + Math.sin(time * 3) * 0.08;
  };
  return g;
};

// ---- factories -----------------------------------------------------------
MAKERS.bakery = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  g.add(box(4.4, 2.5, 3.8, M.cream, 0, 1.35, -0.2));
  g.add(gable(4.8, 1.4, 4.0, M.brick, 0, 2.6, -0.2));
  g.add(box(0.7, 1.4, 0.7, M.brick, -1.5, 3.6, -1.2));
  g.add(smoke(-1.5, 4.4, -1.2));
  // Shopfront with an awning
  g.add(box(3.0, 1.5, 0.2, WINDOW, 0, 1.3, 1.72));
  const awn = box(3.4, 0.14, 1.1, M.red, 0, 2.2, 2.1);
  awn.rotation.x = -0.32;
  g.add(awn);
  for (let i = -2; i <= 2; i++){
    const stripe = box(0.42, 0.16, 1.06, M.white, i * 0.68, 2.2, 2.11);
    stripe.rotation.x = -0.32;
    g.add(stripe);
  }
  g.add(box(0.9, 1.8, 0.12, M.wood, 1.6, 0.9, 1.75));
  // Sign: a giant loaf
  const loaf = ball(0.55, M.gold, 0, 3.55, 1.4, 1);
  loaf.scale.set(1.5, 0.85, 0.9);
  g.add(loaf);
  for (let i = -1; i <= 1; i++){
    const cut = box(0.12, 0.1, 0.5, M.cream, i * 0.35, 4.02, 1.4);
    cut.rotation.z = 0.3;
    g.add(cut);
  }
  return g;
};

MAKERS.feedmill = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.soil));
  g.add(box(3.4, 2.2, 3.4, M.timber, -0.6, 1.2, 0.4));
  g.add(gable(3.8, 1.1, 3.6, M.slate, -0.6, 2.3, 0.4));
  g.add(win(0.8, 0.8, -0.6, 1.4, 2.2));
  // Silo
  const silo = cyl(1.05, 1.05, 3.8, 12, M.metal, 1.6, 1.9, -0.8);
  g.add(silo);
  for (let i = 1; i < 4; i++) g.add(cyl(1.08, 1.08, 0.08, 12, M.stone, 1.6, i * 0.95, -0.8));
  g.add(hip(1.35, 0.9, M.slate, 1.6, 4.25, -0.8));
  // Conveyor from silo to shed
  const belt = box(2.4, 0.16, 0.5, M.dark, 0.4, 2.3, -0.2);
  belt.rotation.z = 0.45;
  g.add(belt);
  const wheel = cyl(0.5, 0.5, 0.22, 10, M.wood, -0.6, 1.5, 2.25);
  wheel.rotation.x = Math.PI / 2;
  g.add(wheel);
  for (const [x, z] of [[2.0, 1.8], [2.6, 1.4]]) g.add(box(0.5, 0.5, 0.5, M.gold, x, 0.28, z));
  g.userData.tick = (dt) => { wheel.rotation.z += dt * 1.1; };
  return g;
};

MAKERS.coop = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.soil));
  g.add(box(2.6, 1.5, 2.2, M.white, -1.0, 0.9, -1.2));
  g.add(gable(3.0, 0.9, 2.4, M.red, -1.0, 1.65, -1.2));
  g.add(box(0.7, 0.8, 0.1, M.dark, -1.0, 0.65, -0.08));
  const ramp = box(0.7, 0.08, 1.2, M.wood, -1.0, 0.3, 0.5);
  ramp.rotation.x = 0.35;
  g.add(ramp);
  g.add(fenceRun(-2.4, 0.4, 2.4, 0.4, M.wood, 0.9));
  g.add(fenceRun(2.4, 0.4, 2.4, 2.4, M.wood, 0.9));
  g.add(fenceRun(-2.4, 2.4, 2.4, 2.4, M.wood, 0.9));
  g.add(fenceRun(-2.4, 0.4, -2.4, 2.4, M.wood, 0.9));
  const birds = [];
  for (let i = 0; i < 4; i++){
    const w = wanderer(chicken(), 1.7, 0.55, i);
    w.position.z += 1.4;
    g.add(w); birds.push(w);
  }
  g.add(box(0.7, 0.12, 0.7, M.wood, 1.6, 0.06, 1.4));
  g.userData.tick = (dt, time) => { for (const b of birds) b.userData.tick(dt, time); };
  return g;
};

MAKERS.juicebar = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  g.add(box(4.0, 2.2, 3.0, M.white, 0, 1.2, -0.4));
  g.add(box(4.4, 0.25, 3.4, M.pink, 0, 2.42, -0.4));
  g.add(box(3.4, 1.2, 0.18, WINDOW, 0, 1.5, 1.14));
  g.add(box(3.8, 0.22, 0.7, M.timber, 0, 0.85, 1.32));
  // Striped awning over the counter
  for (let i = -3; i <= 3; i++){
    const s = box(0.5, 0.12, 1.2, i % 2 ? M.white : M.pink, i * 0.52, 2.35, 1.6);
    s.rotation.x = -0.3;
    g.add(s);
  }
  // A giant cup on the roof, straw and all
  const cup = cyl(0.55, 0.38, 1.2, 12, M.white, 0.6, 3.2, -0.4);
  g.add(cup);
  g.add(cyl(0.58, 0.58, 0.12, 12, lam(0xf07a4a), 0.6, 3.85, -0.4));
  const straw = cyl(0.07, 0.07, 1.0, 6, M.red, 0.85, 4.25, -0.4);
  straw.rotation.z = -0.3;
  g.add(straw);
  for (const [x, z] of [[-1.6, 1.9], [1.7, 2.0]]){
    const b = makeBush(0.7, x * 3 + z);
    b.position.set(x, 0, z);
    g.add(b);
  }
  return g;
};

MAKERS.pasture = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.6, M.grass));
  g.add(box(3.0, 2.0, 2.6, M.barnred, -2.6, 1.1, -0.6));
  g.add(gable(3.4, 1.1, 2.8, M.dark, -2.6, 2.1, -0.6));
  g.add(box(1.4, 1.4, 0.12, M.dark, -2.6, 0.8, 0.75));
  g.add(win(0.6, 0.6, -3.6, 1.5, 0.72));
  const w = 3.9, d = 2.4;
  g.add(fenceRun(-0.6, -d, w, -d));
  g.add(fenceRun(w, -d, w, d));
  g.add(fenceRun(-0.6, d, w, d));
  const herd = [];
  for (let i = 0; i < 2; i++){
    const c = wanderer(cow(), 1.3, 0.32, i * 3);
    c.position.set(1.8 + i * 0.9, 0, (i - 0.5) * 1.2);
    g.add(c); herd.push(c);
  }
  const trough = box(1.4, 0.3, 0.5, M.wood, 0.6, 0.16, 1.7);
  g.add(trough);
  g.userData.tick = (dt, time) => { for (const c of herd) c.userData.tick(dt, time); };
  return g;
};

MAKERS.sugarmill = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  g.add(box(4.2, 3.0, 3.6, M.brick, 0, 1.6, -0.2));
  g.add(box(4.5, 0.3, 3.9, M.slate, 0, 3.25, -0.2));
  for (const x of [-1.3, 0, 1.3]) g.add(win(0.8, 1.0, x, 2.1, 1.62));
  g.add(box(2.0, 1.4, 0.14, M.dark, 0, 0.7, 1.62));
  const stack = cyl(0.42, 0.55, 4.2, 10, M.brick, 1.5, 3.5, -1.3);
  g.add(stack);
  g.add(cyl(0.6, 0.6, 0.3, 10, M.dark, 1.5, 5.6, -1.3));
  g.add(smoke(1.5, 5.8, -1.3));
  // Cane bundles waiting to go in
  for (let i = 0; i < 3; i++){
    const b = cyl(0.3, 0.3, 1.3, 7, lam(0x9fce6b), -1.9 + i * 0.35, 0.3, 2.1);
    b.rotation.x = Math.PI / 2;
    b.rotation.z = i * 0.2;
    g.add(b);
  }
  const gear = cyl(0.55, 0.55, 0.2, 8, M.metal, -2.3, 1.6, 0.6);
  gear.rotation.z = Math.PI / 2;
  g.add(gear);
  g.userData.tick = (dt) => { gear.rotation.y += dt * 1.6; };
  return g;
};

MAKERS.dairy = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  g.add(box(4.2, 2.4, 3.6, M.white, 0, 1.3, -0.2));
  g.add(gable(4.6, 1.3, 3.8, M.blue, 0, 2.5, -0.2));
  for (const x of [-1.3, 1.3]) g.add(win(0.9, 1.0, x, 1.6, 1.62));
  g.add(box(1.2, 1.8, 0.14, M.blue, 0, 0.9, 1.62));
  // Milk churns
  for (let i = 0; i < 3; i++){
    const c = cyl(0.24, 0.3, 0.7, 10, M.metal, -1.9 + i * 0.62, 0.35, 2.2);
    g.add(c);
    g.add(cyl(0.16, 0.22, 0.16, 10, M.metal, -1.9 + i * 0.62, 0.78, 2.2));
  }
  // A wheel of cheese for a sign
  const wheel = cyl(0.5, 0.5, 0.3, 14, M.gold, 0, 3.6, 1.4);
  wheel.rotation.x = Math.PI / 2;
  g.add(wheel);
  for (let i = 0; i < 5; i++){
    const a = Math.random() * 6;
    g.add(ball(0.08, M.cream, Math.cos(a) * 0.25, 3.6 + Math.sin(a) * 0.25, 1.56, 0));
  }
  return g;
};

MAKERS.kitchen = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.stone));
  g.add(box(3.8, 2.2, 3.4, M.plaster, 0, 1.2, -0.2));
  // Half-timbering
  for (const x of [-1.9, -0.6, 0.6, 1.9]) g.add(box(0.16, 2.2, 0.1, M.wood, x, 1.2, 1.66));
  g.add(box(3.8, 0.16, 0.1, M.wood, 0, 2.2, 1.66));
  g.add(gable(4.3, 1.5, 3.7, M.thatch, 0, 2.3, -0.2));
  g.add(box(0.6, 1.2, 0.6, M.brick, 1.3, 3.4, -1.0));
  g.add(smoke(1.3, 4.1, -1.0));
  g.add(box(1.0, 1.6, 0.12, M.wood, -0.8, 0.8, 1.66));
  g.add(win(1.0, 0.9, 0.9, 1.4, 1.66));
  // Jars on a shelf outside
  g.add(box(1.8, 0.1, 0.4, M.wood, 0.9, 0.9, 1.95));
  for (let i = 0; i < 4; i++){
    g.add(cyl(0.11, 0.11, 0.26, 8, i % 2 ? M.red : M.gold, 0.35 + i * 0.36, 1.08, 1.95));
  }
  return g;
};

MAKERS.meadow = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.6, M.grass));
  g.add(box(2.4, 1.8, 2.2, M.timber, -2.9, 1.0, -0.4));
  g.add(gable(2.8, 1.0, 2.4, M.thatch, -2.9, 1.9, -0.4));
  g.add(box(0.8, 1.2, 0.1, M.dark, -2.9, 0.6, 0.72));
  const w = 3.9, d = 2.4;
  g.add(fenceRun(-1.2, -d, w, -d));
  g.add(fenceRun(w, -d, w, d));
  g.add(fenceRun(-1.2, d, w, d));
  const flock = [];
  for (let i = 0; i < 4; i++){
    const s = wanderer(sheep(), 1.6, 0.28, i * 5);
    s.position.set(1.4 + (i % 2) * 1.3, 0, -0.9 + Math.floor(i / 2) * 1.6);
    g.add(s); flock.push(s);
  }
  for (const x of [-1.0, 3.6]){
    const b = makeBush(0.6, x * 11);
    b.position.set(x, 0, 2.1);
    g.add(b);
  }
  g.userData.tick = (dt, time) => { for (const s of flock) s.userData.tick(dt, time); };
  return g;
};

MAKERS.weaver = () => {
  const g = new THREE.Group();
  g.add(pad(5.6, 5.6, M.soil));
  g.add(box(4.0, 2.3, 3.2, M.timber, 0, 1.25, -0.4));
  g.add(gable(4.4, 1.2, 3.4, M.slate, 0, 2.4, -0.4));
  g.add(box(1.2, 1.7, 0.12, M.dark, -1.0, 0.85, 1.26));
  g.add(win(1.2, 1.0, 0.9, 1.5, 1.26));
  // Spinning wheel out front
  const wheel = new THREE.Group();
  wheel.position.set(1.7, 0.85, 1.9);
  // The disc lies in the wheel's local XY plane, so spinning it is one axis.
  const rim = cyl(0.6, 0.6, 0.08, 14, M.wood, 0, 0, 0);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 6; i++){
    const spoke = box(0.05, 1.15, 0.05, M.wood, 0, 0, 0);
    spoke.rotation.z = (i / 6) * Math.PI;
    wheel.add(spoke);
  }
  wheel.rotation.y = Math.PI / 2;
  g.add(wheel);
  g.add(box(0.1, 0.85, 0.1, M.wood, 1.7, 0.42, 1.9));
  // Washing line of finished cloth
  g.add(cyl(0.05, 0.05, 1.8, 5, M.wood, -2.3, 0.9, 1.9));
  g.add(cyl(0.05, 0.05, 1.8, 5, M.wood, 0.4, 0.9, 2.4));
  const cloths = [];
  for (let i = 0; i < 3; i++){
    const c = box(0.6, 0.7, 0.04, [M.red, M.blue, M.gold][i], -1.7 + i * 0.7, 1.3, 2.0 + i * 0.16);
    cloths.push(c); g.add(c);
  }
  g.userData.tick = (dt, time) => {
    wheel.rotation.z += dt * 1.4;
    cloths.forEach((c, i) => { c.rotation.z = Math.sin(time * 2 + i) * 0.14; });
  };
  return g;
};

// ---- homes ---------------------------------------------------------------
function home({ w, d, h, wall, roof, storeys = 1, porch = false, chimney = true }){
  const g = new THREE.Group();
  g.add(pad(w + 1.4, d + 1.4, M.grass));
  const bodyH = h * storeys;
  g.add(box(w, bodyH, d, wall, 0, bodyH / 2, 0));
  g.add(gable(w + 0.4, h * 0.75, d + 0.35, roof, 0, bodyH, 0));
  g.add(box(0.85, 1.5, 0.12, M.wood, 0, 0.75, d / 2 + 0.02));
  for (let s = 0; s < storeys; s++){
    for (const x of [-w / 4 - 0.35, w / 4 + 0.35]){
      if (s === 0 && Math.abs(x) < 0.7) continue;
      g.add(win(0.75, 0.8, x, s * h + h * 0.55, d / 2 + 0.03));
    }
    g.add(win(0.7, 0.75, w / 2 + 0.03, s * h + h * 0.55, 0, Math.PI / 2));
  }
  if (porch){
    g.add(box(w * 0.8, 0.12, 1.1, M.wood, 0, 0.1, d / 2 + 0.55));
    for (const x of [-w * 0.34, w * 0.34]) g.add(cyl(0.08, 0.08, 1.9, 6, M.white, x, 0.95, d / 2 + 0.95));
    g.add(box(w * 0.85, 0.14, 1.3, roof, 0, 1.95, d / 2 + 0.6));
  }
  if (chimney){
    g.add(box(0.5, 1.3, 0.5, M.brick, -w / 2 + 0.55, bodyH + 0.75, -0.5));
    g.add(smoke(-w / 2 + 0.55, bodyH + 1.45, -0.5));
  }
  return g;
}

MAKERS.cottage = () => {
  const g = home({ w: 3.0, d: 2.8, h: 2.0, wall: M.plaster, roof: M.thatch });
  const b = makeBush(0.6, 3);
  b.position.set(1.9, 0, 1.7);
  g.add(b);
  g.add(box(0.5, 0.3, 0.5, M.pink, -1.8, 0.15, 1.7));
  return g;
};

MAKERS.house = () => {
  const g = home({ w: 3.4, d: 3.0, h: 1.9, wall: M.cream, roof: M.red, storeys: 2, porch: true });
  const t = makeTree(0.55, 9);
  t.position.set(-2.2, 0, 1.6);
  g.add(t);
  return g;
};

MAKERS.townhouse = () => {
  const g = home({ w: 3.4, d: 3.0, h: 1.85, wall: M.brick, roof: M.slate, storeys: 2 });
  g.add(box(3.6, 0.2, 3.2, M.stone, 0, 0.1, 0));
  for (const x of [-1.1, 1.1]) g.add(box(0.28, 3.7, 0.28, M.stone, x, 1.85, 1.55));
  const t = makeTree(0.5, 21);
  t.position.set(2.1, 0, 1.7);
  g.add(t);
  return g;
};

MAKERS.manor = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 8.4, M.grass));
  g.add(box(6.0, 4.0, 4.6, M.cream, 0, 2.0, -0.4));
  g.add(gable(6.4, 1.8, 4.8, M.slate, 0, 4.0, -0.4));
  for (const x of [-2.4, 2.4]){
    g.add(box(2.0, 4.8, 2.0, M.cream, x, 2.4, 1.4));
    g.add(hip(1.7, 1.8, M.slate, x, 5.6, 1.4));
  }
  g.add(box(1.4, 2.4, 0.16, M.wood, 0, 1.2, 1.92));
  for (const x of [-2.4, 2.4]) for (const y of [1.3, 3.3]) g.add(win(0.8, 1.0, x, y, 2.44));
  for (const x of [-1.0, 1.0]) g.add(win(0.8, 1.0, x, 3.1, -0.4 + 2.34));
  g.add(box(0.6, 1.6, 0.6, M.brick, -2.0, 5.2, -1.6));
  g.add(smoke(-2.0, 6.0, -1.6));
  // Formal garden
  for (const x of [-2.6, 2.6]){
    const t = makeTree(0.6, x * 7);
    t.position.set(x, 0, 3.2);
    g.add(t);
  }
  g.add(box(1.6, 0.1, 2.2, M.stone, 0, 0.06, 3.2));
  return g;
};

// ---- community -----------------------------------------------------------
MAKERS.school = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.6, M.stone));
  g.add(box(6.4, 2.8, 3.8, M.brick, 0, 1.5, -0.2));
  g.add(gable(6.8, 1.3, 4.0, M.red, 0, 2.9, -0.2));
  for (const x of [-2.4, -1.2, 1.2, 2.4]) g.add(win(0.8, 1.1, x, 1.7, 1.72));
  g.add(box(1.3, 2.0, 0.14, M.wood, 0, 1.0, 1.72));
  g.add(box(1.9, 0.15, 0.9, M.white, 0, 2.35, 2.05));
  // Bell tower
  g.add(box(1.5, 1.6, 1.5, M.cream, 0, 4.3, -0.2));
  g.add(hip(1.3, 1.2, M.red, 0, 5.7, -0.2));
  const bell = ball(0.28, M.gold, 0, 4.45, -0.2, 0);
  bell.scale.y = 1.2;
  g.add(bell);
  g.add(box(1.5, 0.9, 0.06, M.white, 0, 3.5, 1.6));
  g.userData.tick = (dt, time) => { bell.rotation.z = Math.sin(time * 2.4) * 0.16; };
  return g;
};

MAKERS.clinic = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.6, M.stone));
  g.add(box(6.2, 3.0, 3.8, M.white, 0, 1.6, -0.2));
  g.add(box(6.5, 0.3, 4.1, M.stone, 0, 3.25, -0.2));
  for (const x of [-2.2, -1.0, 1.0, 2.2]) g.add(win(0.85, 1.2, x, 1.8, 1.72));
  g.add(box(1.6, 2.2, 0.14, WINDOW, 0, 1.1, 1.74));
  g.add(box(2.4, 0.2, 1.2, M.blue, 0, 2.6, 2.2));
  // Red cross
  g.add(box(1.1, 0.34, 0.12, M.red, 0, 3.9, 1.5));
  g.add(box(0.34, 1.1, 0.12, M.red, 0, 3.9, 1.5));
  g.add(box(0.9, 0.9, 0.9, M.white, 2.6, 0.45, 2.1));
  return g;
};

MAKERS.cinema = () => {
  const g = new THREE.Group();
  g.add(pad(8.4, 5.6, M.stone));
  g.add(box(6.2, 3.6, 3.8, lam(0x8a4a68), 0, 1.9, -0.2));
  g.add(box(6.6, 0.3, 4.1, M.slate, 0, 3.9, -0.2));
  // Marquee
  const marquee = box(5.4, 0.9, 1.4, M.gold, 0, 2.5, 2.0);
  g.add(marquee);
  g.add(box(5.0, 0.5, 0.1, M.black, 0, 2.5, 2.72));
  const bulbs = [];
  for (let i = 0; i < 12; i++){
    const b = ball(0.11, LAMP, -2.5 + i * 0.45, 2.05, 2.68, 0);
    bulbs.push(b); g.add(b);
  }
  for (const x of [-1.6, 1.6]) g.add(box(1.2, 2.2, 0.14, WINDOW, x, 1.1, 1.74));
  g.add(box(1.0, 1.4, 0.08, M.white, -2.6, 1.4, 1.76));
  g.add(box(1.0, 1.4, 0.08, M.white, 2.6, 1.4, 1.76));
  g.add(box(2.6, 1.0, 0.12, M.red, 0, 4.4, 0.4));
  g.userData.tick = (dt, time) => {
    bulbs.forEach((b, i) => { b.scale.setScalar(0.8 + 0.4 * Math.max(0, Math.sin(time * 4 - i * 0.5))); });
  };
  return g;
};

MAKERS.station = () => {
  const g = new THREE.Group();
  g.add(pad(11.4, 5.6, M.stone));
  // Platform and rails run along X so the train can come in from off-map.
  g.add(box(11.0, 0.4, 2.2, M.stone, 0, 0.2, -1.2));
  g.add(box(3.6, 2.4, 2.0, M.brick, -2.6, 1.6, -1.4));
  g.add(gable(4.0, 1.1, 2.2, M.red, -2.6, 2.8, -1.4));
  g.add(win(0.8, 0.9, -3.4, 1.8, -0.36));
  g.add(box(1.0, 1.6, 0.12, M.wood, -1.8, 1.2, -0.36));
  // Canopy over the platform
  for (const x of [0.4, 3.0, 5.0]) g.add(cyl(0.09, 0.09, 2.4, 6, M.metal, x, 1.6, -0.5));
  g.add(box(5.4, 0.16, 1.9, M.slate, 2.6, 2.85, -1.1));
  // Track
  for (const z of [1.1, 1.9]) g.add(box(11.4, 0.14, 0.16, M.metal, 0, 0.14, z));
  for (let i = -5; i <= 5; i++) g.add(box(0.4, 0.12, 1.5, M.dark, i * 1.0, 0.06, 1.5));
  // Signal
  g.add(cyl(0.07, 0.07, 2.6, 6, M.black, 5.0, 1.3, 2.6));
  const lampMesh = ball(0.16, LAMP, 5.0, 2.5, 2.6, 0);
  g.add(lampMesh);
  g.add(box(0.5, 0.6, 0.1, M.white, 5.0, 2.5, 2.72));
  for (const [x, z] of [[-4.6, 1.0], [-4.0, 1.4]]) g.add(box(0.5, 0.4, 0.4, M.wood, x, 0.4, z));
  return g;
};

// ---- decoration ----------------------------------------------------------
MAKERS.tree = () => {
  const g = new THREE.Group();
  const t = makeTree(1.0, 5);
  g.add(t);
  g.add(box(1.3, 0.1, 1.3, M.grass, 0, 0.05, 0));
  g.userData.tick = (dt, time) => { t.rotation.z = Math.sin(time * 1.1) * 0.02; };
  return g;
};

MAKERS.flowers = () => {
  const g = new THREE.Group();
  g.add(box(2.2, 0.2, 2.2, M.soil, 0, 0.1, 0));
  const cols = [M.red, M.gold, M.pink, M.purple, M.white];
  for (let i = 0; i < 12; i++){
    const x = (Math.random() - 0.5) * 1.7, z = (Math.random() - 0.5) * 1.7;
    g.add(box(0.05, 0.35, 0.05, M.green, x, 0.35, z));
    g.add(ball(0.11, cols[i % cols.length], x, 0.55, z, 0));
  }
  return g;
};

MAKERS.bench = () => {
  const g = new THREE.Group();
  g.add(box(2.2, 0.1, 1.6, M.stone, 0, 0.05, 0));
  g.add(box(1.7, 0.12, 0.5, M.wood, 0, 0.5, 0));
  g.add(box(1.7, 0.5, 0.1, M.wood, 0, 0.72, -0.2));
  for (const x of [-0.7, 0.7]) g.add(box(0.12, 0.5, 0.5, M.dark, x, 0.25, 0));
  return g;
};

MAKERS.lamp = () => {
  const g = new THREE.Group();
  g.add(cyl(0.3, 0.36, 0.24, 8, M.stone, 0, 0.12, 0));
  g.add(cyl(0.08, 0.11, 2.8, 8, M.black, 0, 1.5, 0));
  g.add(box(0.42, 0.42, 0.42, LAMP, 0, 3.05, 0));
  g.add(hip(0.36, 0.3, M.black, 0, 3.4, 0));
  return g;
};

MAKERS.fountain = () => {
  const g = new THREE.Group();
  g.add(cyl(2.4, 2.5, 0.4, 16, M.stone, 0, 0.2, 0));
  const pool = cyl(2.1, 2.1, 0.3, 16, M.water, 0, 0.34, 0);
  g.add(pool);
  g.add(cyl(0.4, 0.55, 1.2, 10, M.stone, 0, 0.9, 0));
  g.add(cyl(1.0, 0.4, 0.25, 12, M.stone, 0, 1.6, 0));
  g.add(ball(0.3, M.stone, 0, 2.0, 0, 0));
  const jets = [];
  for (let i = 0; i < 8; i++){
    const j = ball(0.1, M.water, 0, 2.1, 0, 0);
    j.userData.a = (i / 8) * Math.PI * 2;
    j.userData.t = i / 8;
    jets.push(j); g.add(j);
  }
  g.userData.tick = (dt, time) => {
    for (const j of jets){
      j.userData.t = (j.userData.t + dt * 0.7) % 1;
      const t = j.userData.t;
      j.position.set(Math.cos(j.userData.a) * t * 1.5, 2.1 + Math.sin(t * Math.PI) * 0.8 - t * 0.6, Math.sin(j.userData.a) * t * 1.5);
      j.scale.setScalar(1 - t * 0.5);
    }
    pool.position.y = 0.34 + Math.sin(time * 2) * 0.01;
  };
  return g;
};

MAKERS.pond = () => {
  const g = new THREE.Group();
  g.add(cyl(2.5, 2.6, 0.3, 18, M.soil, 0, 0.14, 0));
  const w = cyl(2.25, 2.25, 0.24, 18, M.water, 0, 0.24, 0);
  g.add(w);
  for (let i = 0; i < 7; i++){
    const a = (i / 7) * Math.PI * 2;
    g.add(ball(0.3 + Math.random() * 0.2, M.stone, Math.cos(a) * 2.5, 0.16, Math.sin(a) * 2.5, 0));
  }
  for (let i = 0; i < 3; i++){
    const lily = cyl(0.32, 0.32, 0.05, 8, M.green, Math.cos(i * 2) * 1.2, 0.37, Math.sin(i * 2) * 1.2);
    g.add(lily);
  }
  const ducks = [];
  for (let i = 0; i < 3; i++){
    const d = duck();
    d.userData.a = (i / 3) * Math.PI * 2;
    d.position.y = 0.24;
    ducks.push(d); g.add(d);
  }
  g.userData.tick = (dt, time) => {
    ducks.forEach((d, i) => {
      const a = d.userData.a + time * 0.25 * (i % 2 ? 1 : -1);
      d.position.set(Math.cos(a) * 1.3, 0.26 + Math.sin(time * 2 + i) * 0.02, Math.sin(a) * 1.3);
      d.rotation.y = -a + (i % 2 ? Math.PI / 2 : -Math.PI / 2);
    });
    w.position.y = 0.24 + Math.sin(time * 1.6) * 0.008;
  };
  return g;
};

// ---------------------------------------------------------------- factory
/**
 * Build the mesh for a building id. Fields are special — they need to change
 * what they are growing — so they come back from makeField().
 */
export function makeBuilding(type){
  if (type === 'field') return makeField();
  const make = MAKERS[type];
  if (!make){
    // A placeholder rather than a crash: a missing maker should be visible, not fatal.
    const spec = BUILDINGS[type] ?? { w: 1, d: 1 };
    const g = new THREE.Group();
    g.add(box(spec.w * CELL - 0.6, 1.6, spec.d * CELL - 0.6, M.stone, 0, 0.8, 0));
    return g;
  }
  const g = make();
  // Smoke and window glass are the two things that must not cast shadows —
  // a puff throwing a hard shadow across a roof gives the whole trick away.
  const smokes = [];
  g.traverse((m) => {
    if (m.userData?.isSmoke) smokes.push(m);
    if (m.isMesh && (m.material === PUFF_MAT || m.material === WINDOW)) m.castShadow = false;
  });
  g.userData.smokes = smokes;
  return g;
}
