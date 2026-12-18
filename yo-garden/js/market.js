// Yo Market: stocked shelves you can walk up to and look at, a trolley you
// push around, things that drop into it, and the checkout.

import * as THREE from '../vendor/three.module.js';
import { AISLES, PLANTS, POTS, MIXES, TILES, productsFor, productByKey } from './data.js';
import { AISLE_X0, AISLE_X1, AISLE_Z, SHELF_OFF, SHELF_DEPTH, SHELF_LEVELS, SPOTS } from './world.js';
import { toon, G, part, canvasTex, roundRect, FONT, clamp, lerp, damp } from './util.js';
import { tileTexture } from './garden3d.js';
import { plantMesh } from './plants.js';

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

function packetTexture(def) {
  return canvasTex(160, 220, (ctx, w, h) => {
    const bg = def.aisle === 'flowers' ? '#ffe2ee' : '#fff0d8';
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = def.aisle === 'flowers' ? '#e8407a' : '#e8501e';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#fff'; ctx.font = `900 21px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.start === 'seeds' ? 'SEEDS' : def.start === 'a bulb' ? 'BULB' : def.start.includes('tree') ? 'BABY TREE' : 'PLANT', w / 2, 18);
    ctx.font = `86px ${EMOJI_FONT}`; ctx.fillText(def.emoji, w / 2, 106);
    ctx.fillStyle = '#2a2140'; ctx.font = `900 ${def.name.length > 10 ? 19 : 24}px ${FONT}`;
    ctx.fillText(def.name, w / 2, 172);
    ctx.font = `700 15px ${FONT}`; ctx.fillStyle = '#6a6080';
    ctx.fillText(`room: ${'●'.repeat(Math.min(6, def.room))}`, w / 2, 200);
  });
}

function bagTexture(m) {
  return canvasTex(200, 240, (ctx, w, h) => {
    ctx.fillStyle = m.bag; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRect(ctx, 16, 60, w - 32, 140, 18); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `900 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('POTTING MIX', w / 2, 32);
    ctx.font = `58px ${EMOJI_FONT}`; ctx.fillText(m.emoji, w / 2, 112);
    ctx.fillStyle = '#2a2140'; ctx.font = `900 ${m.name.length > 14 ? 17 : 21}px ${FONT}`;
    ctx.fillText(m.name, w / 2, 170);
    ctx.fillStyle = '#fff'; ctx.font = `800 17px ${FONT}`;
    ctx.fillText(`${m.scoops} scoops`, w / 2, 222);
  });
}

function tagTexture(name, price) {
  return canvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#fffbe8'; roundRect(ctx, 2, 2, w - 4, h - 4, 12); ctx.fill();
    ctx.fillStyle = '#ffd23a'; roundRect(ctx, w - 92, 6, 86, h - 12, 10); ctx.fill();
    ctx.fillStyle = '#2a2140'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${name.length > 15 ? 19 : 23}px ${FONT}`; ctx.textAlign = 'left';
    ctx.fillText(name, 12, h / 2);
    ctx.font = `900 34px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(`$${price}`, w - 49, h / 2 + 2);
  });
}

function trolleyGridTexture() {
  const t = canvasTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#d8dce8'; ctx.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 16, 0); ctx.lineTo(i * 16, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * 16); ctx.lineTo(w, i * 16); ctx.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// A small model of a product, for the shelf and for the trolley.
export function productModel(key, small = false) {
  const p = productByKey(key);
  const g = new THREE.Group();
  if (p.type === 'seed') {
    const def = PLANTS[p.id];
    const mat = [toon('#f4f0e8'), toon('#f4f0e8'), toon('#f4f0e8'), toon('#f4f0e8'), toon('#ffffff', { map: packetTexture(def) }), toon('#f4f0e8')];
    const m = new THREE.Mesh(G.box(), mat);
    m.scale.set(0.17, 0.23, 0.02);
    m.position.y = 0.115;
    m.rotation.x = -0.12;
    m.castShadow = true;
    g.add(m);
  } else if (p.type === 'mix') {
    const m = MIXES[p.id];
    const mat = [toon(m.bag), toon(m.bag), toon(m.bag), toon(m.bag), toon('#ffffff', { map: bagTexture(m) }), toon(m.bag)];
    const bag = new THREE.Mesh(G.box(), mat);
    bag.scale.set(0.34, 0.42, 0.16);
    bag.position.y = 0.21;
    bag.castShadow = true;
    g.add(bag);
    part(g, G.sphere(12, 8), toon(m.bag), 0, 0.42, 0, 0.17, 0.05, 0.08);
  } else if (p.type === 'pot') {
    const P = POTS[p.id];
    const col = toon(P.colors[p.color]);
    if (P.shape === 'round') {
      const r = P.r, h = P.h;
      const pts = [[0.001, 0], [r * 0.7, 0], [r * 0.74, 0.02], [r * 0.95, h * 0.82], [r * 1.08, h * 0.84], [r * 1.1, h], [r * 0.93, h], [r * 0.9, h * 0.86], [0.001, h * 0.86]];
      const geo = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 24);
      const m = new THREE.Mesh(geo, col);
      m.castShadow = true;
      g.add(m);
    } else if (P.shape === 'trough') {
      part(g, G.box(), col, 0, P.h / 2, 0, P.w, P.h, P.d);
      part(g, G.box(), toon('#7a8a98'), 0, P.h, 0, P.w + 0.04, 0.04, P.d + 0.04);
    } else {
      // a flat-pack kit of planks
      for (let i = 0; i < 4; i++) part(g, G.box(), toon(i % 2 ? '#b8844a' : '#9a6a3a'), 0, 0.05 + i * 0.09, 0, 1.3, 0.08, 0.32);
      part(g, G.box(), toon('#fff6dc'), 0, 0.2, 0.17, 0.5, 0.18, 0.01);
    }
  } else if (p.type === 'tile') {
    const mat = toon('#ffffff', { map: tileTexture(p.id) });
    for (let i = 0; i < 5; i++) {
      const m = part(g, G.box(), mat, 0, 0.02 + i * 0.045, 0, 0.42, 0.04, 0.42);
      m.rotation.y = (i - 2) * 0.04;
    }
    const lean = part(g, G.box(), mat, 0, 0.25, -0.18, 0.42, 0.42, 0.03);
    lean.rotation.x = -0.15;
  }
  if (small) g.scale.setScalar(p.type === 'pot' && POTS[p.id].shape !== 'round' ? 0.3 : 0.55);
  return g;
}

export class Market {
  constructor(scene) {
    this.scene = scene;
    this.items = [];      // trolley contents (product keys)
    this.products = [];   // { key, root, aisle, side, x, level }
    this.buildShelves();
    this.buildTrolley();
    this.look = null;     // { aisle, side, x }
    this.hover = null;
  }

  buildShelves() {
    AISLES.forEach((a, ai) => {
      const prods = productsFor(a.id);
      const half = a.id === 'pots' ? 5 : Math.ceil(prods.length / 2);
      const sides = [prods.slice(0, half), prods.slice(half)];
      sides.forEach((list, si) => {
        const side = si === 0 ? -1 : 1;
        const zf = AISLE_Z[ai] + side * SHELF_OFF;
        const colW = (AISLE_X1 - AISLE_X0) / list.length;
        list.forEach((p, i) => {
          const x = AISLE_X0 + colW * (i + 0.5);
          const root = new THREE.Group();
          root.userData.key = p.key;
          const z = zf + side * SHELF_DEPTH * 0.45;
          const face = side < 0 ? 0 : Math.PI;     // products face the aisle
          const levels = this.levelsFor(p);
          for (const L of levels) {
            const n = L.n;
            for (let k = 0; k < n; k++) {
              const m = productModel(p.key);
              m.position.set(x + (k - (n - 1) / 2) * L.gap, SHELF_LEVELS[L.level], z - side * L.dz);
              m.rotation.y = face;
              m.scale.setScalar(L.s || 1);
              root.add(m);
            }
          }
          // the grown plant, as a show model on the bottom shelf
          if (p.type === 'seed') {
            const def = PLANTS[p.id];
            const show = plantMesh(p.id, 1, 12345 + i, { potR: 0.15, potH: 0.18, outYaw: face });
            if (show) {
              const sc = Math.min(1, 0.3 / def.height);
              const pot = productModel('pot:little:0');
              pot.scale.setScalar(0.8);
              pot.position.set(x + 0.36, SHELF_LEVELS[0], z);
              root.add(pot);
              show.scale.setScalar(sc * (def.model === 'pumpkin' || def.model === 'watermelon' ? 0.55 : 1));
              show.position.set(x + 0.36, SHELF_LEVELS[0] + 0.19, z);
              show.rotation.y = face;
              root.add(show);
            }
          }
          root.traverse((o) => { o.userData.key = p.key; });
          this.scene.add(root);
          // price tag on the eye-level shelf lip
          const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.195), new THREE.MeshBasicMaterial({ map: tagTexture(p.name, p.price) }));
          tag.position.set(x - 0.36, SHELF_LEVELS[1] - 0.05, zf - side * 0.045);
          tag.rotation.y = face;
          tag.userData.key = p.key;
          this.scene.add(tag);
          this.products.push({ key: p.key, root, tag, ai, side, x, zf });
        });
      });
    });
  }

  levelsFor(p) {
    if (p.type === 'seed') return [{ level: 1, n: 5, gap: 0.2, dz: 0 }, { level: 2, n: 5, gap: 0.2, dz: 0 }, { level: 3, n: 4, gap: 0.21, dz: 0 }];
    if (p.type === 'mix') return [{ level: 0, n: 3, gap: 0.38, dz: 0 }, { level: 1, n: 3, gap: 0.38, dz: 0 }, { level: 2, n: 2, gap: 0.4, dz: 0 }];
    if (p.type === 'tile') return [{ level: 0, n: 2, gap: 0.5, dz: 0 }, { level: 1, n: 2, gap: 0.5, dz: 0 }, { level: 2, n: 2, gap: 0.5, dz: 0, s: 0.9 }];
    const P = POTS[p.id];
    if (P.shape === 'round') {
      if (p.id === 'big') return [{ level: 0, n: 1, gap: 0, dz: 0 }, { level: 1, n: 1, gap: 0, dz: 0, s: 0.9 }, { level: 2, n: 2, gap: 0.5, dz: 0, s: 0.55 }];
      return [{ level: 0, n: 2, gap: P.r * 2.3, dz: 0 }, { level: 1, n: 2, gap: P.r * 2.3, dz: 0 }, { level: 2, n: 2, gap: P.r * 2.3, dz: 0, s: 0.85 }];
    }
    if (P.shape === 'trough') return [{ level: 0, n: 1, gap: 0, dz: 0 }, { level: 1, n: 1, gap: 0, dz: 0, s: 0.85 }];
    return [{ level: 0, n: 1, gap: 0, dz: 0 }, { level: 2, n: 1, gap: 0, dz: 0, s: 0.5 }];
  }

  buildTrolley() {
    const t = new THREE.Group();
    const metal = toon('#b8bcc8');
    const grid = trolleyGridTexture();
    const gridMat = new THREE.MeshToonMaterial({ map: grid, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, gradientMap: toon('#fff').gradientMap });
    const W = 0.55, L = 0.8, H = 0.45, y0 = 0.42;
    // basket walls
    const wall = (w, h, x, y, z, ry, rx = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gridMat);
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
      t.add(m);
    };
    wall(W, H, 0, y0 + H / 2, L / 2, 0);
    wall(W * 0.9, H, 0, y0 + H / 2, -L / 2, 0);
    wall(L, H, W / 2, y0 + H / 2, 0, Math.PI / 2);
    wall(L, H, -W / 2, y0 + H / 2, 0, Math.PI / 2);
    wall(W, L, 0, y0, 0, 0, -Math.PI / 2);
    // frame
    for (const [x, z] of [[W / 2, L / 2], [-W / 2, L / 2], [W / 2, -L / 2], [-W / 2, -L / 2]]) {
      part(t, G.cyl(6), metal, x, y0 + H / 2, z, 0.012, H, 0.012);
      part(t, G.cyl(6), metal, x * 0.9, y0 / 2, z * 0.9, 0.012, y0, 0.012);
      part(t, G.cyl(10), toon('#3a3a4a'), x * 0.9, 0.06, z * 0.9, 0.06, 0.04, 0.06).rotation.z = Math.PI / 2;
    }
    for (const z of [L / 2, -L / 2]) part(t, G.box(), metal, 0, y0 + H, z, W, 0.025, 0.025);
    for (const x of [W / 2, -W / 2]) part(t, G.box(), metal, x, y0 + H, 0, 0.025, 0.025, L);
    // handle, at the back (towards -z; the trolley's front is +z)
    part(t, G.cyl(8), toon('#ff6f91'), 0, y0 + H + 0.08, -L / 2 - 0.12, 0.025, W + 0.06, 0.025).rotation.z = Math.PI / 2;
    for (const x of [W / 2, -W / 2]) {
      const a = part(t, G.box(), metal, x, y0 + H + 0.02, -L / 2 - 0.06, 0.02, 0.02, 0.16);
      a.rotation.x = -0.4;
    }
    this.contents = new THREE.Group();
    this.contents.position.y = y0 + 0.01;
    t.add(this.contents);
    t.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const bay = SPOTS.trolleyBay;
    t.position.set(bay.x, 0, bay.z);
    t.rotation.y = Math.PI;
    this.trolley = t;
    this.scene.add(t);
    // a couple of spare ones in the bay, for looks
    for (const dx of [-0.65, 0.65]) {
      const spare = t.clone(true);
      spare.remove(spare.children.find((c) => c === this.contents) || new THREE.Object3D());
      spare.position.set(bay.x + dx, 0, bay.z + 0.15);
      this.scene.add(spare);
    }
  }

  get total() { return this.items.reduce((s, k) => s + productByKey(k).price, 0); }

  addItem(key) {
    this.items.push(key);
    this.refreshContents();
  }
  removeItem(i) {
    this.items.splice(i, 1);
    this.refreshContents();
  }
  clear() { this.items = []; this.refreshContents(); }

  refreshContents() {
    const c = this.contents;
    while (c.children.length) c.remove(c.children[0]);
    this.items.forEach((k, i) => {
      const m = productModel(k, true);
      const col = i % 2, row = Math.floor(i / 2) % 3, layer = Math.floor(i / 6);
      m.position.set((col - 0.5) * 0.24, layer * 0.14, (row - 1) * 0.24);
      m.rotation.y = (i * 1.7) % 1 - 0.5;
      c.add(m);
    });
  }

  // ── Looking at a shelf ──────────────────────────────────────────────────

  // the shelf face nearest a point in an aisle, if any
  shelfNear(x, z) {
    if (x < AISLE_X0 - 0.6 || x > AISLE_X1 + 0.3) return null;
    for (let ai = 0; ai < AISLE_Z.length; ai++) {
      const dz = z - AISLE_Z[ai];
      if (Math.abs(dz) < SHELF_OFF) return { ai, side: dz < 0 ? -1 : 1, x: clamp(x, AISLE_X0 + 1.2, AISLE_X1 - 1.2) };
    }
    return null;
  }

  startLook(ai, side, x) {
    this.look = { ai, side, x: clamp(x, AISLE_X0 + 1.4, AISLE_X1 - 1.4) };
    this.selected = null;
  }
  stopLook() { this.look = null; this.hover = null; this.selected = null; this.setHover(null); }

  slide(dx) {
    if (!this.look) return;
    this.look.x = clamp(this.look.x + dx, AISLE_X0 + 1.4, AISLE_X1 - 1.4);
  }
  flip() { if (this.look) this.look.side *= -1; }

  // camera pose while looking at a shelf
  lookCamera() {
    const L = this.look;
    const az = AISLE_Z[L.ai];
    const zf = az + L.side * SHELF_OFF;
    return {
      pos: new THREE.Vector3(L.x, 1.42, az - L.side * 1.25),
      target: new THREE.Vector3(L.x, 1.0, zf + L.side * 0.2),
    };
  }

  // where the trolley parks while you look (in view, at the bottom)
  lookTrolleyPose() {
    const L = this.look;
    const az = AISLE_Z[L.ai];
    return { x: L.x + 1.05, z: az - L.side * 0.2, ry: L.side < 0 ? Math.PI : 0 };
  }

  pickProduct(raycaster) {
    const objs = this.products.filter((p) => !this.look || (p.ai === this.look.ai && p.side === this.look.side)).flatMap((p) => [p.root, p.tag]);
    const hits = raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.key) o = o.parent;
      if (o) return o.userData.key;
    }
    return null;
  }

  setHover(key) {
    if (this.hover === key) return;
    for (const p of this.products) {
      const on = p.key === key || p.key === this.selected;
      p.root.scale.setScalar(1);
      p.root.position.set(0, 0, 0);
      if (on) {
        // lift it off the shelf a touch
        p.root.position.z = -p.side * 0.04;
        p.root.position.y = 0.02;
      }
    }
    this.hover = key;
  }

  productInfo(key) {
    return { prod: productByKey(key), entry: this.products.find((p) => p.key === key) };
  }

  update(dt, playerPose, t) {
    // trolley follows the player while pushed; otherwise parks
    if (this.pushing && playerPose) {
      const tp = this.look ? this.lookTrolleyPose() : { x: playerPose.x + Math.sin(playerPose.ry) * 0.95, z: playerPose.z + Math.cos(playerPose.ry) * 0.95, ry: playerPose.ry };
      const tr = this.trolley;
      tr.position.x = damp(tr.position.x, tp.x, this.look ? 6 : 22, dt);
      tr.position.z = damp(tr.position.z, tp.z, this.look ? 6 : 22, dt);
      let d = tp.ry - tr.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      tr.rotation.y += d * (1 - Math.exp(-14 * dt));
    }
    if (this.flying) {
      for (const f of this.flying) {
        f.t += dt / f.dur;
        const k = Math.min(1, f.t);
        const p = f.from.clone().lerp(this.trolley.position.clone().add(new THREE.Vector3(0, 0.75, 0)), k);
        p.y += Math.sin(k * Math.PI) * 0.6;
        f.obj.position.copy(p);
        f.obj.rotation.y += dt * 8;
        f.obj.scale.setScalar(lerp(1, 0.55, k));
        if (k >= 1) { this.scene.remove(f.obj); f.done = true; f.onDone && f.onDone(); }
      }
      this.flying = this.flying.filter((f) => !f.done);
    }
    void t;
  }

  // a copy of the product flies off the shelf into the trolley
  flyToTrolley(key, onDone) {
    const e = this.products.find((p) => p.key === key);
    const m = productModel(key);
    const from = new THREE.Vector3(e ? e.x : this.trolley.position.x, 1.2, e ? e.zf : this.trolley.position.z);
    m.position.copy(from);
    this.scene.add(m);
    this.flying = this.flying || [];
    this.flying.push({ obj: m, from, t: 0, dur: 0.55, onDone });
  }

  parkTrolley() {
    const bay = SPOTS.trolleyBay;
    this.pushing = false;
    this.trolley.position.set(bay.x, 0, bay.z);
    this.trolley.rotation.y = Math.PI;
  }
}

export { AISLES, TILES };
