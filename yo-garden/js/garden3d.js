// Draws the garden from the save file: the dug soil, floor tiles, pots of
// potting mix, the plants growing in them, little badges for thirsty or
// ready plants, and Digby digging the garden bigger.

import * as THREE from '../vendor/three.module.js';
import { CELL, POTS, MIXES, TILES, PLANTS } from './data.js';
import { state, isWet, DIG_SECONDS } from './game.js';
import { plantMesh } from './plants.js';
import { GX0, GZ0, SPOTS } from './world.js';
import { toon, G, part, canvasTex, rng, clamp, lerp, smooth, hexMix } from './util.js';
import { Person, shovel } from './character.js';

export const cellCenter = (c, r) => new THREE.Vector3(GX0 + (c + 0.5) * CELL, 0, GZ0 + (r + 0.5) * CELL);
export function cellAt(x, z) {
  return { c: Math.floor((x - GX0) / CELL), r: Math.floor((z - GZ0) / CELL) };
}

const tileTex = new Map();
export function tileTexture(id) {
  if (tileTex.has(id)) return tileTex.get(id);
  const t = TILES[id];
  const [a, b, c2, d] = t.colors;
  const tex = canvasTex(128, 128, (ctx, w, h) => {
    const r = rng(id.length * 31);
    ctx.fillStyle = a; ctx.fillRect(0, 0, w, h);
    switch (t.pattern) {
      case 'slab':
        ctx.fillStyle = b;
        for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? a : b; ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
        break;
      case 'brick':
        ctx.fillStyle = b; ctx.fillRect(0, 0, w, h);
        for (let j = 0; j < 6; j++) for (let i = -1; i < 3; i++) { ctx.fillStyle = hexMix(a, '#000000', r() * 0.15); ctx.fillRect(i * 64 + (j % 2) * 32 + 2, j * 21.3 + 2, 60, 18); }
        break;
      case 'deck':
        for (let i = 0; i < 6; i++) { ctx.fillStyle = hexMix(a, b, r() * 0.7); ctx.fillRect(0, i * 21.3 + 1, w, 19); }
        ctx.fillStyle = b; for (let i = 0; i < 6; i++) ctx.fillRect(((i * 37) % 100) + 10, i * 21.3 + 1, 2, 19);
        break;
      case 'checker':
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = (i + j) % 2 ? a : b; ctx.fillRect(i * 32, j * 32, 32, 32); }
        break;
      case 'mosaic':
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = r.pick([a, b, c2, a]); ctx.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
        break;
      case 'pebble':
        for (let i = 0; i < 70; i++) { ctx.fillStyle = r.pick([b, c2, a]); ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 5 + r() * 6, 4 + r() * 4, r() * 3, 0, Math.PI * 2); ctx.fill(); }
        break;
      case 'terrazzo':
        for (let i = 0; i < 90; i++) { ctx.fillStyle = r.pick([b, c2, d]); ctx.beginPath(); ctx.arc(r() * w, r() * h, 1.5 + r() * 3.5, 0, Math.PI * 2); ctx.fill(); }
        break;
      case 'hex': {
        const s = 16;
        for (let j = -1; j < 7; j++) for (let i = -1; i < 6; i++) {
          const x = i * s * 1.73 + (j % 2) * s * 0.87, y = j * s * 1.5;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(x + Math.cos(an) * (s - 1.5), y + Math.sin(an) * (s - 1.5)); }
          ctx.closePath(); ctx.fillStyle = (i + j) % 3 ? a : b; ctx.fill();
        }
        break;
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3; ctx.strokeRect(1, 1, w - 2, h - 2);
  });
  tileTex.set(id, tex);
  return tex;
}

function soilTexture() {
  const t = canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8a6440'; ctx.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 300; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(60,40,20,0.35)' : 'rgba(190,150,100,0.3)'; ctx.fillRect(r() * w, r() * h, 3, 3); }
    ctx.strokeStyle = 'rgba(70,45,20,0.45)'; ctx.lineWidth = 3; ctx.strokeRect(1, 1, w - 2, h - 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// pot bodies, shared per kind
const potGeos = {};
function potGeo(kind) {
  if (potGeos[kind]) return potGeos[kind];
  const P = POTS[kind];
  let g;
  if (P.shape === 'round') {
    const r = P.r, h = P.h;
    const pts = [[0.001, 0], [r * 0.7, 0], [r * 0.74, 0.02], [r * 0.95, h * 0.82], [r * 1.08, h * 0.84], [r * 1.1, h], [r * 0.93, h], [r * 0.9, h * 0.86], [0.001, h * 0.86]];
    g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28);
  } else {
    g = new THREE.BoxGeometry(P.w, P.h, P.d);
    g.translate(0, P.h / 2, 0);
  }
  g.computeVertexNormals();
  potGeos[kind] = g;
  return g;
}

function badgeTexture(emoji, bg) {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(64, 58, 50, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(44, 98); ctx.lineTo(64, 124); ctx.lineTo(84, 98); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(64, 58, 50, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '60px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 64, 62);
  });
}
let badgeTex = null;

// Where each plant sits in its pot.
export function slotOffsets(pot) {
  const P = POTS[pot.kind];
  const n = pot.plants.length;
  const out = [];
  if (P.shape === 'round') {
    const R = P.r * (n > 4 ? 0.6 : 0.5);
    for (let i = 0; i < n; i++) {
      if (n === 1) { out.push([0, 0]); continue; }
      const a = (i / n) * Math.PI * 2 + (n === 4 ? Math.PI / 4 : n === 2 ? 0 : -Math.PI / 2);
      out.push([Math.cos(a) * R, Math.sin(a) * R]);
    }
  } else {
    const cols = P.shape === 'bed' ? 3 : 3, rows = P.shape === 'bed' ? 3 : 2;
    const total = Math.max(n, 1);
    if (total === 1) out.push([0, 0]);
    else {
      // spread evenly over the grid in a nice order
      const cells = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cells.push([(i - (cols - 1) / 2) * (P.w / cols) * 0.95, (j - (rows - 1) / 2) * (P.d / rows) * 0.9]);
      const order = P.shape === 'bed' ? [0, 8, 2, 6, 4, 1, 7, 3, 5] : [0, 5, 2, 3, 1, 4];
      if (total === 2) return P.shape === 'bed' ? [[-P.w * 0.22, 0], [P.w * 0.22, 0]] : [[-P.w * 0.25, 0], [P.w * 0.25, 0]];
      for (let i = 0; i < n; i++) {
        const c = cells[order[i % order.length]];
        out.push(i < order.length ? c : [c[0] + 0.06, c[1] + 0.06]);
      }
    }
  }
  return out;
}

export class Garden3D {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.potViews = new Map();   // pot id → view
    this.tileMeshes = new Map(); // "c,r" → mesh
    this.soilTex = soilTexture();
    this.soil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshToonMaterial({ map: this.soilTex, gradientMap: toon('#fff').gradientMap }));
    this.soil.rotation.x = -Math.PI / 2;
    this.soil.receiveShadow = true;
    this.group.add(this.soil);
    this.edge = new THREE.Group();
    this.group.add(this.edge);
    this.layoutKey = '';
    badgeTex = badgeTex || { dry: badgeTexture('💧', '#3aa0ff'), ready: badgeTexture('✨', '#ffb020') };

    // placement ghost
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.96, 0.04, CELL * 0.96), new THREE.MeshBasicMaterial({ color: '#5ae08a', transparent: true, opacity: 0.45, depthWrite: false }));
    this.ghost.visible = false;
    this.group.add(this.ghost);

    // Digby
    this.digby = new Person({ name: 'Digby', skin: '#c98b5f', eyes: 'happy', eyeColor: '#5a3a22', brows: 'bushy', mouth: 'grin', cheeks: 'blush', glasses: 'none', hair: 'short', hairColor: '#4b2f20', top: 'overalls', topColor: '#ffffff', bottom: 'trousers', bottomColor: '#4a7ad8', shoes: '#6a4a2a', hat: 'cap', hatColor: '#ffd23a' });
    this.digby.setProp(shovel());
    this.digby.root.position.set(SPOTS.dig.x + 1.4, 0, SPOTS.dig.z + 0.6);
    this.digby.root.rotation.y = -0.6;
    scene.add(this.digby.root);
    this.digState = { phase: 'idle', t: 0 };
    this.dirt = [];
    for (let i = 0; i < 24; i++) {
      const m = part(this.group, G.sphere(6, 5), toon('#7a5432'), 0, -5, 0, 0.06);
      m.userData.v = new THREE.Vector3();
      m.userData.life = 0;
      this.dirt.push(m);
    }
    this.newStrip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshToonMaterial({ color: '#7a5432', gradientMap: toon('#fff').gradientMap }));
    this.newStrip.rotation.x = -Math.PI / 2;
    this.newStrip.visible = false;
    this.group.add(this.newStrip);
  }

  // Rebuild what changed; cheap to call every frame.
  sync(now = Date.now()) {
    const key = `${state.cols}x${state.rows}`;
    if (key !== this.layoutKey) this.layout();
    // tiles
    const seen = new Set();
    for (const [k, id] of Object.entries(state.tiles)) {
      seen.add(k);
      let m = this.tileMeshes.get(k);
      if (!m || m.userData.id !== id) {
        if (m) this.group.remove(m);
        const [c, r] = k.split(',').map(Number);
        m = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.97, 0.05, CELL * 0.97), new THREE.MeshToonMaterial({ map: tileTexture(id), gradientMap: toon('#fff').gradientMap }));
        const p = cellCenter(c, r);
        m.position.set(p.x, 0.035, p.z);
        m.receiveShadow = true;
        m.userData = { id, cell: [c, r] };
        this.group.add(m);
        this.tileMeshes.set(k, m);
      }
    }
    for (const [k, m] of this.tileMeshes) if (!seen.has(k)) { this.group.remove(m); this.tileMeshes.delete(k); }
    // pots
    const live = new Set();
    for (const pot of state.pots) {
      live.add(pot.id);
      let v = this.potViews.get(pot.id);
      if (!v) { v = this.makePot(pot); this.potViews.set(pot.id, v); }
      this.updatePot(v, pot, now);
    }
    for (const [id, v] of this.potViews) if (!live.has(id)) { this.group.remove(v.root); this.potViews.delete(id); }
  }

  layout() {
    this.layoutKey = `${state.cols}x${state.rows}`;
    const w = state.cols * CELL, d = state.rows * CELL;
    this.soil.scale.set(w, d, 1);
    this.soil.position.set(GX0 + w / 2, 0.018, GZ0 + d / 2);
    this.soilTex.repeat.set(state.cols, state.rows);
    // edging stones
    while (this.edge.children.length) this.edge.remove(this.edge.children[0]);
    const stone = toon('#c8c0b0');
    const r = rng(11);
    const put = (x, z, ry) => {
      const m = part(this.edge, G.sphere(10, 6), stone, x, 0.05, z, 0.26, 0.11, 0.17);
      m.rotation.y = ry + r.range(-0.15, 0.15);
      m.material = toon(r() < 0.5 ? '#c8c0b0' : '#b0a898');
    };
    for (let x = GX0 + 0.25; x < GX0 + w; x += 0.5) { put(x, GZ0 - 0.15, 0); put(x, GZ0 + d + 0.15, 0); }
    for (let z = GZ0 + 0.25; z < GZ0 + d; z += 0.5) { put(GX0 - 0.15, z, Math.PI / 2); put(GX0 + w + 0.15, z, Math.PI / 2); }
  }

  makePot(pot) {
    const P = POTS[pot.kind];
    const root = new THREE.Group();
    const color = P.colors[pot.color] || P.colors[0];
    const body = part(root, potGeo(pot.kind), toon(color), 0, 0, 0);
    body.receiveShadow = true;
    body.userData.potId = pot.id;
    if (P.shape === 'bed') {
      // planks
      for (const [x, z, sx, sz] of [[0, P.d / 2, P.w + 0.06, 0.08], [0, -P.d / 2, P.w + 0.06, 0.08], [P.w / 2, 0, 0.08, P.d], [-P.w / 2, 0, 0.08, P.d]]) {
        for (let k = 0; k < 2; k++) part(root, G.box(), toon(k ? '#b8844a' : '#9a6a3a'), x, 0.09 + k * 0.18, z, sx, 0.16, sz).userData.potId = pot.id;
      }
      body.visible = false;
    }
    if (P.shape === 'trough') {
      part(root, G.box(), toon('#7a8a98'), 0, P.h - 0.02, 0, P.w + 0.05, 0.05, P.d + 0.05).userData.potId = pot.id;
    }
    // the soil (only once it has potting mix)
    const soilMat = new THREE.MeshToonMaterial({ color: '#6a4a2a', gradientMap: toon('#fff').gradientMap });
    let soil;
    if (P.shape === 'round') soil = part(root, G.cyl(24), soilMat, 0, P.h * 0.86, 0, P.r * 0.92, 0.02, P.r * 0.92);
    else soil = part(root, G.box(), soilMat, 0, P.h - 0.06, 0, P.w - 0.08, 0.03, P.d - 0.08);
    soil.userData.potId = pot.id;
    soil.receiveShadow = true;
    const plants = new THREE.Group();
    plants.position.y = P.shape === 'round' ? P.h * 0.87 : P.h - 0.045;
    root.add(plants);
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex.dry, depthTest: true }));
    badge.scale.set(0.42, 0.42, 1);
    badge.visible = false;
    root.add(badge);
    this.group.add(root);
    return { root, body, soil, soilMat, plants, badge, meshes: new Map(), pos: null, P, bob: Math.random() * 6 };
  }

  updatePot(v, pot, now) {
    const p = cellCenter(pot.c, pot.r);
    if (!v.pos || v.pos.c !== pot.c || v.pos.r !== pot.r) {
      v.root.position.copy(p);
      v.pos = { c: pot.c, r: pot.r };
    }
    const wet = isWet(pot, now);
    v.soil.visible = !!pot.mix;
    if (pot.mix) {
      const base = MIXES[pot.mix].color;
      v.soilMat.color.set(wet ? hexMix(base, '#1a0e06', 0.35) : hexMix(base, '#d8c098', 0.45));
    }
    // plants
    const offs = slotOffsets(pot);
    const keep = new Set();
    const tall = { h: 0 };
    pot.plants.forEach((pl, i) => {
      keep.add(pl.id);
      const q = Math.round(pl.g * 300) / 300;
      let m = v.meshes.get(pl.id);
      const [ox, oz] = offs[i] || [0, 0];
      if (!m || m.userData.q !== q || m.userData.ox !== ox || m.userData.oz !== oz) {
        if (m) { v.plants.remove(m); m.geometry.dispose(); }
        const outYaw = Math.atan2(oz, ox) + (Math.abs(ox) + Math.abs(oz) < 0.01 ? Math.PI * 0.25 : 0);
        m = plantMesh(pl.type, q, pl.seed, { potR: v.P.r || Math.min(v.P.w, v.P.d) / 2, potH: v.plants.position.y, outYaw });
        if (!m) { m = new THREE.Group(); }
        m.userData = { q, plantId: pl.id, potId: pot.id, ox, oz };
        m.position.set(ox, 0, oz);
        v.plants.add(m);
        v.meshes.set(pl.id, m);
      }
      tall.h = Math.max(tall.h, PLANTS[pl.type].height * Math.min(1, 0.25 + pl.g));
    });
    for (const [id, m] of v.meshes) if (!keep.has(id)) { v.plants.remove(m); if (m.geometry) m.geometry.dispose(); v.meshes.delete(id); }
    // badge: ready beats thirsty
    const ready = pot.plants.some((pl) => pl.g >= 1);
    const thirsty = pot.plants.length && !wet && pot.plants.some((pl) => pl.g < 1);
    v.badge.visible = !!(ready || thirsty);
    if (v.badge.visible) {
      v.badge.material.map = ready ? badgeTex.ready : badgeTex.dry;
      v.badge.position.y = v.plants.position.y + Math.min(2.2, tall.h) + 0.35;
    }
  }

  animate(dt, t) {
    for (const v of this.potViews.values()) {
      if (v.badge.visible) v.badge.position.y += Math.sin(t * 3 + v.bob) * 0.0015;
    }
    // dirt
    for (const d of this.dirt) {
      if (d.userData.life <= 0) continue;
      d.userData.life -= dt;
      d.userData.v.y -= 9 * dt;
      d.position.addScaledVector(d.userData.v, dt);
      if (d.position.y < 0.03) { d.position.y = 0.03; d.userData.v.set(0, 0, 0); }
      if (d.userData.life <= 0) d.position.y = -5;
    }
    this.animateDigby(dt, t);
  }

  // Digby walks over, digs a strip along the edge, then goes back to his sign.
  animateDigby(dt, t) {
    const D = this.digby;
    const dig = state.digging;
    const home = new THREE.Vector3(SPOTS.dig.x + 1.4, 0, SPOTS.dig.z + 0.6);
    let target = home;
    let digging = false;
    if (dig) {
      const now = Date.now();
      const k = clamp((now - dig.started) / (DIG_SECONDS * 1000));
      // where the new land goes
      const w = state.cols * CELL, d = state.rows * CELL;
      let sx, sz, sw, sd;
      if (dig.addCols) { sx = GX0 + w + CELL / 2; sz = GZ0 + d / 2; sw = CELL; sd = d; }
      else { sx = GX0 + w / 2; sz = GZ0 + d + CELL / 2; sw = w; sd = CELL; }
      // walk along the strip as it gets dug
      const along = smooth(clamp((k - 0.08) / 0.85));
      target = dig.addCols ? new THREE.Vector3(sx + 0.9, 0, GZ0 + along * sd) : new THREE.Vector3(GX0 + along * sw, 0, sz + 0.9);
      const reached = D.root.position.distanceTo(target) < 0.5;
      digging = reached && k > 0.05;
      this.newStrip.visible = true;
      const shown = clamp(along + 0.02);
      if (dig.addCols) { this.newStrip.scale.set(sw, sd * shown, 1); this.newStrip.position.set(sx, 0.016, GZ0 + (sd * shown) / 2); }
      else { this.newStrip.scale.set(sw * shown, sd, 1); this.newStrip.position.set(GX0 + (sw * shown) / 2, 0.016, sz); }
      if (digging && Math.random() < dt * 14) this.spray(D.root.position.clone().add(new THREE.Vector3(Math.sin(D.root.rotation.y) * 0.6, 0.1, Math.cos(D.root.rotation.y) * 0.6)));
    } else this.newStrip.visible = false;
    const to = target.clone().sub(D.root.position);
    to.y = 0;
    const dist = to.length();
    let speed = 0;
    if (dist > 0.3) {
      speed = Math.min(3, dist * 2);
      D.root.position.addScaledVector(to.normalize(), speed * dt);
      D.root.rotation.y = Math.atan2(to.x, to.z);
    } else if (!dig) {
      D.root.rotation.y = lerp(D.root.rotation.y, -0.6, 1 - Math.exp(-3 * dt));
    } else {
      D.root.rotation.y = lerp(D.root.rotation.y, state.digging.addCols ? -Math.PI / 2 : Math.PI, 1 - Math.exp(-5 * dt));
    }
    D.setPose(digging ? 'dig' : 'hold');
    D.update(dt, speed);
    this.digbyBusy = !!dig;
  }

  spray(at) {
    for (let i = 0; i < 3; i++) {
      const d = this.dirt.find((x) => x.userData.life <= 0);
      if (!d) return;
      d.position.copy(at);
      d.userData.v.set((Math.random() - 0.5) * 2.5, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 2.5);
      d.userData.life = 1.2;
    }
  }

  showGhost(c, r, ok) {
    if (c == null) { this.ghost.visible = false; return; }
    const p = cellCenter(c, r);
    this.ghost.visible = true;
    this.ghost.position.set(p.x, 0.08, p.z);
    this.ghost.material.color.set(ok ? '#5ae08a' : '#ff5a6a');
  }

  // what's under a ray: { potId, plantId } or null
  pick(raycaster) {
    const objs = [];
    for (const v of this.potViews.values()) objs.push(v.root);
    const hits = raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o && o.userData.potId == null) o = o.parent;
      if (o) return { potId: o.userData.potId, plantId: o.userData.plantId ?? null, point: h.point };
    }
    return null;
  }

  colliders() {
    return state.pots.map((pot) => {
      const p = cellCenter(pot.c, pot.r);
      const P = POTS[pot.kind];
      return { x: p.x, z: p.z, r: P.shape === 'round' ? P.r * 1.05 : Math.max(P.w, P.d) * 0.48 };
    });
  }
}
