// The Hollow: one enormous round pit, open to the sky at the top. Its nine
// realms are rocky shelves that spiral down the inside of it, each one 13 m
// lower than the last, joined by long stairways that start at a Deep Gate.
// The last stairway leaves the spiral and runs out over the middle to the
// Starcore at the very bottom.
//
// The second world, the Sunken Deep, is the same shape again under the sea,
// built far off to the side (WORLD_DX) and only when you first go there. You
// reach it through the World Portal at the Starcore. Realm numbers run
// straight on: 0..8 are the Hollow, 9..17 the Sunken Deep.
//
// Every realm is laid out the same way, from its entrance to its exit:
//
//   stairs in → camp (hatching stone, upgrades, lift) → Mossy Nest →
//   Twiggy Nest → Golden Nest → Deep Gate → stairs down to the next realm
//
// so going further into a realm and going deeper into the Hollow are the same
// thing: rarer eggs, warier giants.

import * as THREE from '../vendor/three.module.js';
import { REALMS, NESTS, WORLDS, PER_WORLD } from './data.js';
import { Baker, GlowSet, G, toon, glow, part, outline, glowSprite, textTexture, mulberry32, smooth, clamp, lerp } from './toon.js';
import { PROPS, RIMS, decor, hanging, LP, shade } from './props.js';
import { seaBackdrop, palaceCrown } from './sea.js';

export const HOLLOW = {
  S: 120,        // radius of the spiral the shelves sit on
  H: 13,         // how much deeper each shelf is than the one before
  R: 30,         // a shelf's radius
  CORE_R: 40,
  CORE_Y: -7 * 13 - 24,
  WALL_R: 250,
  NEST_R: 16,
  CAMP_R: 6.5,
  WALK_IN: 1.6,  // how far inside its rim a shelf is walkable
  BRIDGE_W: 2.0, // half width you can walk on a stairway
  WORLD_DX: 4000, // how far to the side the second world is built
  PORTAL_R: 32,   // how far out from the Starcore's middle the World Portal stands
};
const A0 = Math.PI * 0.62;
const TAU = Math.PI * 2;

const v2 = (x, z) => ({ x, z });
const norm2 = (x, z) => { const l = Math.hypot(x, z) || 1; return v2(x / l, z / l); };

// Where everything is, before anything is built.
function layout() {
  const L = [];
  for (let w = 0; w < WORLDS.length; w++) {
    const ox = w * HOLLOW.WORLD_DX;
    for (let i = 0; i < PER_WORLD; i++) {
      const core = i === 8;
      const a = A0 - i * (Math.PI / 4);
      const c = core ? new THREE.Vector3(ox, HOLLOW.CORE_Y, 0) : new THREE.Vector3(ox + Math.cos(a) * HOLLOW.S, -i * HOLLOW.H, Math.sin(a) * HOLLOW.S);
      L.push({ index: w * PER_WORLD + i, local: i, world: w, ox, realm: REALMS[w * PER_WORLD + i], c, R: core ? HOLLOW.CORE_R : HOLLOW.R, angle: a });
    }
  }
  for (const l of L) {
    const i = l.index, li = l.local;
    if (li === 0) l.entry = norm2(l.c.x - l.ox, l.c.z);
    else l.entry = norm2(L[i - 1].c.x - l.c.x, L[i - 1].c.z - l.c.z);
    if (li < 8) l.exit = norm2(L[i + 1].c.x - l.c.x, L[i + 1].c.z - l.c.z);
    else l.exit = null;
    l.te = Math.atan2(l.entry.z, l.entry.x);
    const at = (th, r) => v2(l.c.x + Math.cos(th) * r, l.c.z + Math.sin(th) * r);
    l.at = at;

    // Camp just inside the entrance.
    const cp = at(l.te, l.R - 11);
    l.camp = { x: cp.x, z: cp.z, r: HOLLOW.CAMP_R };
    l.fwd = norm2(l.c.x - cp.x, l.c.z - cp.z);           // from camp towards the middle
    l.side = v2(-l.fwd.z, l.fwd.x);
    const off = (f, s) => v2(cp.x + l.fwd.x * f + l.side.x * s, cp.z + l.fwd.z * f + l.side.z * s);
    l.hatch = off(0.4, 0);
    l.shop = off(-2.4, 3.6);
    l.lift = off(-2.4, -3.6);
    l.sign = li === 0 ? off(5.6, 2.4) : off(-4.6, 6.0);
    l.entryPt = at(l.te, l.R - 0.5);

    // Nests along the long way round from the entrance to the exit.
    l.nests = [];
    if (l.exit) {
      l.tx = Math.atan2(l.exit.z, l.exit.x);
      let d = l.tx - l.te;
      while (d > Math.PI) d -= TAU;
      while (d <= -Math.PI) d += TAU;
      const span = d > 0 ? d - TAU : d + TAU;
      l.arc = { from: l.te, span };
      [0.3, 0.55, 0.8].forEach((f, k) => {
        const th = l.te + span * f;
        const p = at(th, HOLLOW.NEST_R);
        const g = at(th, HOLLOW.NEST_R + 3.2);
        l.nests.push({ k, th, x: p.x, z: p.z, gx: g.x, gz: g.z });
      });
      const gp = at(l.tx, l.R - HOLLOW.WALK_IN - 0.2);
      l.gate = { x: gp.x, z: gp.z, th: l.tx };
    } else {
      const rr = 21;
      [100, 260, 180].forEach((deg, k) => {
        const th = l.te + (deg * Math.PI) / 180;
        const p = at(th, rr);
        const g = at(th, rr + 3.4);
        l.nests.push({ k, th, x: p.x, z: p.z, gx: g.x, gz: g.z });
      });
    }
    // Ground that is kept flat: camp, nests, giants' beds, gate, entrance.
    l.flats = [
      { x: cp.x, z: cp.z, r: 8 },
      { x: l.entryPt.x, z: l.entryPt.z, r: 5 },
      ...l.nests.map((n) => ({ x: n.x, z: n.z, r: 4.5 })),
      ...l.nests.map((n) => ({ x: n.gx, z: n.gz, r: 3.5 })),
    ];
    if (l.gate) l.flats.push({ x: l.gate.x, z: l.gate.z, r: 5.5 });
    // The World Portal stands out near the Starcore's rim, between the
    // Twiggy and Golden Nests, with a little path out to it from the ring.
    if (i === 8) {
      const th = l.te + Math.PI * 0.78;
      const pp = at(th, HOLLOW.PORTAL_R);
      l.portal = { x: pp.x, z: pp.z, th };
      l.flats.push({ x: pp.x, z: pp.z, r: 6 });
      l.spur = [at(th, 21), at(th, HOLLOW.PORTAL_R - 2)];
    }
    l.seed = [i * 1.7 + 0.3, i * 2.3 + 1.1, i * 0.9 + 2.2];
    l.amp = ['grotto', 'core', 'pearl', 'crown'].includes(l.realm.id) ? 0.45 : 0.75;
  }
  // The stairways, each starting at a gate.
  for (const a of L) {
    if (!a.exit) continue;
    const i = a.index;
    const b = L[i + 1];
    const s = v2(a.c.x + a.exit.x * (a.R - 1), a.c.z + a.exit.z * (a.R - 1));
    const e = v2(b.c.x + b.entry.x * (b.R - 1), b.c.z + b.entry.z * (b.R - 1));
    const dx = e.x - s.x, dz = e.z - s.z;
    const len = Math.hypot(dx, dz);
    a.bridge = { i, sx: s.x, sz: s.z, sy: a.c.y, ex: e.x, ez: e.z, ey: b.c.y, len, dx: dx / len, dz: dz / len };
  }
  return L;
}

export class Hollow {
  constructor(scene) {
    this.scene = scene;
    this.L = layout();
    this.bridges = this.L.filter((l) => l.bridge).map((l) => l.bridge);
    this.root = new THREE.Group();
    scene.add(this.root);
    this.unlocked = 0;
    this.animated = [];
    this.gates = [];
    this.colliders = this.L.map(() => []);
    this.glowSets = [];
    // Heights are known before anything is built, so nests and giants can be
    // placed in a world that hasn't been built yet.
    for (const l of this.L) for (const ns of l.nests) ns.y = this.islandHeight(l, ns.x, ns.z);
    this.worlds = WORLDS.map((w, i) => ({ index: i, root: null, built: false }));
    this.current = -1;
  }

  // Build a world's scenery the first time it's needed.
  ensureWorld(w) {
    const W = this.worlds[w];
    if (W.built) return;
    W.built = true;
    W.root = new THREE.Group();
    W.root.name = WORLDS[w].id;
    W.root.visible = false;
    this.root.add(W.root);
    this.buildRoot = W.root;
    this.buildBackdrop(w);
    const ls = this.L.filter((l) => l.world === w);
    for (const l of ls) this.buildRealm(l);
    for (const l of ls) if (l.bridge) this.buildBridge(l);
  }

  // Show one world and hide the other.
  setWorld(w) {
    this.ensureWorld(w);
    if (this.current === w) return;
    this.current = w;
    this.worlds.forEach((W, i) => { if (W.root) W.root.visible = i === w; });
  }

  // ── Heights and walking ──────────────────────────────────────────────────

  islandHeight(l, x, z) {
    const lx = x - l.c.x, lz = z - l.c.z;
    const [a, b, c] = l.seed;
    let h = l.amp * (Math.sin(lx * 0.13 + a) * Math.cos(lz * 0.11 + b) * 0.6 + Math.sin(lx * 0.29 - lz * 0.23 + c) * 0.3 + Math.sin(lz * 0.41 + lx * 0.07 + a) * 0.15 + 0.3);
    let f = 1;
    for (const fl of l.flats) {
      const d = Math.hypot(x - fl.x, z - fl.z);
      f = Math.min(f, smooth(fl.r, fl.r + 3.5, d));
    }
    h *= f;
    const r = Math.hypot(lx, lz);
    h -= smooth(l.R - 1.2, l.R + 0.9, r) * 0.9;
    return l.c.y + h;
  }

  // Where on a stairway (x, z) is: t from 0 (top) to 1 (bottom) and how far
  // off its middle line.
  bridgeAt(br, x, z) {
    const px = x - br.sx, pz = z - br.sz;
    const along = px * br.dx + pz * br.dz;
    const lat = -px * br.dz + pz * br.dx;
    return { t: along / br.len, lat };
  }

  // The ground under (x, z), or null over the drop.
  groundAt(x, z) {
    for (const l of this.L) {
      const d = Math.hypot(x - l.c.x, z - l.c.z);
      if (d < l.R + 0.9) return { h: this.islandHeight(l, x, z), realm: l.index, depth: l.index, d };
    }
    for (const br of this.bridges) {
      const { t, lat } = this.bridgeAt(br, x, z);
      if (t >= -0.02 && t <= 1.02 && Math.abs(lat) < HOLLOW.BRIDGE_W + 0.6) {
        const tt = clamp(t, 0, 1);
        return { h: lerp(br.sy, br.ey, tt) + 0.05, realm: null, bridge: br.i, depth: br.i + tt, t: tt };
      }
    }
    return null;
  }

  // Can the player stand here? Islands, plus stairways whose gate is open.
  walkable(x, z) {
    for (const l of this.L) {
      const d = Math.hypot(x - l.c.x, z - l.c.z);
      if (d < l.R - HOLLOW.WALK_IN) return true;
    }
    for (const br of this.bridges) {
      if (br.i >= this.unlocked) continue;
      const { t, lat } = this.bridgeAt(br, x, z);
      if (t >= -0.05 && t <= 1.05 && Math.abs(lat) < HOLLOW.BRIDGE_W) return true;
    }
    return false;
  }

  // Push a circle of radius rad at pos out of the scenery near it.
  // giant: giants step straight over nests (they're big), so skip those.
  collide(pos, rad, realmIndex, giant = false) {
    const list = realmIndex == null ? [] : this.colliders[realmIndex];
    for (const c of list) {
      if (giant && c.nest) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const min = c.r + rad;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    }
    // Closed gates are solid.
    for (const g of this.gates) {
      if (g.open || g.i !== realmIndex) continue;
      const dx = pos.x - g.x, dz = pos.z - g.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.2 + rad && d > 1e-6) {
        pos.x = g.x + (dx / d) * (3.2 + rad);
        pos.z = g.z + (dz / d) * (3.2 + rad);
      }
    }
  }

  inCamp(realmIndex, x, z, pad = 0) {
    if (realmIndex == null) return false;
    const cp = this.L[realmIndex].camp;
    return Math.hypot(x - cp.x, z - cp.z) < cp.r + pad;
  }

  setUnlocked(n) {
    this.unlocked = n;
    for (const g of this.gates) g.setOpen(g.i < n, false);
  }

  // ── Building ─────────────────────────────────────────────────────────────

  buildBackdrop(w) {
    if (w === 1) { seaBackdrop(this, this.buildRoot, this.L.filter((l) => l.world === 1)); return; }
    // The sky above the mouth of the Hollow.
    const skyGeo = new THREE.SphereGeometry(900, 32, 16);
    const sky = new THREE.Mesh(skyGeo, new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color('#4aa8ff') }, mid: { value: new THREE.Color('#bfe6ff') } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(mid, top, pow(h, 0.7)), 1.0); }',
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    sky.renderOrder = -10;
    this.sky = sky;
    this.buildRoot.add(sky);
    const sun = glowSprite('#fff6d0', 160, 0.9);
    sun.material.fog = false;
    sun.position.set(-260, 520, -120);
    this.buildRoot.add(sun);
    this.sun = sun;

    // The wall of the Hollow, banded like rock strata, getting darker and
    // stranger the deeper it goes.
    const segs = 120, rows = 64, top = 75, bottom = -260;
    const geo = new THREE.CylinderGeometry(HOLLOW.WALL_R, HOLLOW.WALL_R, top - bottom, segs, rows, true);
    geo.translate(0, (top + bottom) / 2, 0);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color(), c2 = new THREE.Color();
    const cliffs = REALMS.slice(0, PER_WORLD).map((r) => new THREE.Color(r.cliff));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const th = Math.atan2(z, x);
      const bump = 1 + 0.035 * Math.sin(th * 23 + y * 0.05) + 0.025 * Math.sin(th * 57 - y * 0.11) + 0.02 * Math.sin(y * 0.3 + th * 9);
      pos.setX(i, x * bump);
      pos.setZ(i, z * bump);
      const d = clamp(-y / HOLLOW.H, 0, 8.9);
      const a = Math.floor(d), f = d - a;
      c.copy(cliffs[a]).lerp(cliffs[Math.min(8, a + 1)], f);
      const band = 0.82 + 0.12 * Math.sin(y * 0.9 + Math.sin(th * 5) * 2) + 0.06 * Math.sin(y * 3.1);
      const shade = (y > 50 ? 1.1 : 1) * band * (0.55 + 0.45 * clamp(1 + y / 140, 0.25, 1));
      c.multiplyScalar(shade);
      if (y > top - 4) c2.set('#6fbf4a'), c.lerp(c2, 0.8);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const wall = new THREE.Mesh(geo.toNonIndexed(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    this.buildRoot.add(wall);
    this.wall = wall;

    // Crystals glittering in the wall, more of them deeper down.
    const gs = new GlowSet();
    const rng = mulberry32(77);
    for (let i = 0; i < 420; i++) {
      const y = -10 - Math.pow(rng(), 0.7) * 240;
      const th = rng() * TAU;
      const r = HOLLOW.WALL_R * 0.98;
      const d = clamp(-y / HOLLOW.H, 0, 8);
      const realm = REALMS[Math.min(8, Math.round(d))];
      gs.add(Math.cos(th) * r, y, Math.sin(th) * r, realm.glow, 4 + rng() * 6);
    }
    // Lights round the rim up top.
    this.wallGlow = gs.build(this.buildRoot);

    // A glow far below everything, so the bottom of the pit isn't black.
    const c3 = document.createElement('canvas');
    c3.width = c3.height = 256;
    const g3 = c3.getContext('2d');
    const grd = g3.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,210,255,0.9)');
    grd.addColorStop(0.3, 'rgba(170,120,255,0.55)');
    grd.addColorStop(1, 'rgba(40,20,90,0)');
    g3.fillStyle = grd;
    g3.fillRect(0, 0, 256, 256);
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    deep.rotation.x = -Math.PI / 2;
    deep.position.y = -230;
    this.buildRoot.add(deep);
  }

  buildRealm(l) {
    const realm = l.realm;
    const th = { ...realm, rockColor: realm.cliff };
    const rng = mulberry32(1234 + l.index * 9973);
    const group = new THREE.Group();
    group.name = realm.id;
    this.buildRoot.add(group);
    l.group = group;
    const b = new Baker();
    const gl = new GlowSet();
    const cols = this.colliders[l.index];
    const R = l.R;
    const H = (x, z) => this.islandHeight(l, x, z);

    // ── The island top ────────────────────────────────────────────────────
    const path = this.pathPoints(l);
    const rings = 30, segs = 140;
    const ringR = (k) => (R + 0.9) * (1 - Math.pow(1 - k / rings, 1.35));
    const tpos = [], tcol = [], tidx = [];
    const g0 = new THREE.Color(realm.ground), g1 = new THREE.Color(realm.ground2), gp = new THREE.Color(realm.path), gc = new THREE.Color(realm.cliff);
    const cc = new THREE.Color();
    for (let k = 0; k <= rings; k++) {
      const rr = ringR(k);
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * TAU;
        const x = l.c.x + Math.cos(a) * rr, z = l.c.z + Math.sin(a) * rr;
        tpos.push(x, H(x, z), z);
        const n = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19 - x * 0.05);
        cc.copy(g0).lerp(g1, n * 0.85);
        const pd = Math.min(distToPath(path, x, z), l.spur ? distToPath(l.spur, x, z) : Infinity);
        cc.lerp(gp, smooth(1.9, 0.9, pd) * 0.9);
        const cd = Math.hypot(x - l.camp.x, z - l.camp.z);
        cc.lerp(gp, smooth(7.5, 6.0, cd) * 0.55);
        cc.lerp(gc, smooth(R - 0.6, R + 0.9, rr) * 0.8);
        tcol.push(cc.r, cc.g, cc.b);
      }
    }
    for (let k = 0; k < rings; k++) {
      for (let s = 0; s < segs; s++) {
        const a = k * segs + s, b2 = k * segs + ((s + 1) % segs), c2 = (k + 1) * segs + s, d2 = (k + 1) * segs + ((s + 1) % segs);
        tidx.push(a, b2, c2, b2, d2, c2);
      }
    }
    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.Float32BufferAttribute(tpos, 3));
    tgeo.setAttribute('color', new THREE.Float32BufferAttribute(tcol, 3));
    tgeo.setIndex(tidx);
    tgeo.computeVertexNormals();
    b.addColored(tgeo, 'toon');

    // ── The rocky root underneath ────────────────────────────────────────
    const depth = (l.local === 8 ? 46 : 30) + rng() * 8;
    const prof = [[1.0, -0.85], [1.04, -1.8], [1.01, -3.2], [0.93, -5.4], [0.82, -8.5], [0.66, -12.5], [0.5, -17], [0.33, -22], [0.17, -27], [0.04, -31]];
    const usegs = 56;
    const upos = [], ucol = [];
    const ring = (k) => {
      const [rs, yo] = prof[k];
      const out = [];
      for (let s = 0; s < usegs; s++) {
        const a = (s / usegs) * TAU;
        const wob = k === 0 ? 1 : 1 + 0.09 * Math.sin(a * 5 + k * 1.7 + l.index) + 0.06 * Math.sin(a * 11 - k);
        const rr = (R + 0.9) * rs * wob;
        const x = l.c.x + Math.cos(a) * rr, z = l.c.z + Math.sin(a) * rr;
        const y = k === 0 ? H(x, z) - 0.02 : l.c.y + yo * (depth / 31);
        out.push([x, y, z]);
      }
      return out;
    };
    const ringsU = prof.map((_, k) => ring(k));
    const cu = new THREE.Color(realm.cliff), cl = new THREE.Color(realm.under);
    for (let k = 0; k < prof.length - 1; k++) {
      const A = ringsU[k], Bn = ringsU[k + 1];
      for (let s = 0; s < usegs; s++) {
        const s2 = (s + 1) % usegs;
        const quad = [A[s], Bn[s], A[s2], A[s2], Bn[s], Bn[s2]];
        const t = k / (prof.length - 1);
        cc.copy(cu).lerp(cl, Math.min(1, t * 1.6));
        cc.multiplyScalar(0.85 + 0.15 * ((k + s) % 3 === 0 ? 1.1 : (k % 2 ? 0.9 : 1)));
        for (const p of quad) { upos.push(...p); ucol.push(cc.r, cc.g, cc.b); }
      }
    }
    const ugeo = new THREE.BufferGeometry();
    ugeo.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3));
    ugeo.setAttribute('color', new THREE.Float32BufferAttribute(ucol, 3));
    ugeo.computeVertexNormals();
    b.addColored(ugeo, 'flat');
    for (let i = 0; i < 26; i++) {
      const k = 2 + Math.floor(rng() * 6);
      const p = ringsU[k][Math.floor(rng() * usegs)];
      hanging(b, gl, realm, p[0], p[1], p[2], rng);
    }

    // ── Rim ─────────────────────────────────────────────────────────────
    const gapPts = [l.local > 0 ? l.entryPt : null, l.gate ? { x: l.gate.x, z: l.gate.z } : null, l.portal ? { x: l.portal.x, z: l.portal.z } : null].filter(Boolean);
    const n = Math.floor((TAU * R) / 2.3);
    for (let s = 0; s < n; s++) {
      const a = (s / n) * TAU + rng() * 0.03;
      const x = l.c.x + Math.cos(a) * (R + 0.1), z = l.c.z + Math.sin(a) * (R + 0.1);
      if (gapPts.some((g) => Math.hypot(g.x - x, g.z - z) < 4.6)) continue;
      RIMS[realm.rim](b, gl, x, H(x, z), z, 0.85 + rng() * 0.45, rng, th);
    }

    // ── Landmark in the middle ──────────────────────────────────────────
    const lmR = PROPS[realm.landmark](b, gl, l.c.x, H(l.c.x, l.c.z), l.c.z, 1, rng, th);
    if (lmR) cols.push({ x: l.c.x, z: l.c.z, r: lmR });
    if (realm.landmark === 'heart') this.heartRings(group, l.c.x, H(l.c.x, l.c.z), l.c.z);
    if (realm.landmark === 'palace') palaceCrown(this, group, l.c.x, H(l.c.x, l.c.z), l.c.z);

    // ── Scenery ─────────────────────────────────────────────────────────
    const keepOut = [
      { x: l.camp.x, z: l.camp.z, r: 9 },
      { x: l.entryPt.x, z: l.entryPt.z, r: 5 },
      ...l.nests.map((ns) => ({ x: ns.x, z: ns.z, r: 5.5 })),
      ...l.nests.map((ns) => ({ x: ns.gx, z: ns.gz, r: 4.2 })),
      { x: l.c.x, z: l.c.z, r: (lmR || 2) + 3 },
    ];
    if (l.gate) keepOut.push({ x: l.gate.x, z: l.gate.z, r: 6.5 });
    if (l.portal) keepOut.push({ x: l.portal.x, z: l.portal.z, r: 7 });
    if (l.index === 0) keepOut.push({ x: l.camp.x - l.fwd.x * 3.6 - l.side.x * 8.2, z: l.camp.z - l.fwd.z * 3.6 - l.side.z * 8.2, r: 3 });
    const free = (x, z, pad) => {
      if (Math.hypot(x - l.c.x, z - l.c.z) > R - 3.2) return false;
      for (const k of keepOut) if (Math.hypot(x - k.x, z - k.z) < k.r + pad) return false;
      if (distToPath(path, x, z) < 1.8 + pad) return false;
      if (l.spur && distToPath(l.spur, x, z) < 1.8 + pad) return false;
      for (const c of cols) if (Math.hypot(x - c.x, z - c.z) < c.r + pad + 0.6) return false;
      return true;
    };
    for (const [kind, count] of realm.props) {
      for (let k = 0; k < count; k++) {
        for (let tries = 0; tries < 50; tries++) {
          const a = rng() * TAU, rr = Math.sqrt(rng()) * (R - 3);
          const x = l.c.x + Math.cos(a) * rr, z = l.c.z + Math.sin(a) * rr;
          const s = 0.8 + rng() * 0.5;
          if (!free(x, z, 1.2 * s)) continue;
          const r = PROPS[kind](b, gl, x, H(x, z), z, s, rng, th);
          if (r) cols.push({ x, z, r });
          break;
        }
      }
    }
    for (let k = 0; k < realm.decor.count; k++) {
      const a = rng() * TAU, rr = Math.sqrt(rng()) * (R - 1.8);
      const x = l.c.x + Math.cos(a) * rr, z = l.c.z + Math.sin(a) * rr;
      if (Math.hypot(x - l.camp.x, z - l.camp.z) < 3) continue;
      if (l.nests.some((ns) => Math.hypot(x - ns.x, z - ns.z) < 2.4)) continue;
      decor(b, gl, realm.decor.kind, x, H(x, z), z, rng, realm.decor.colors);
    }

    // ── Nests ───────────────────────────────────────────────────────────
    l.nests.forEach((ns) => {
      ns.y = H(ns.x, ns.z);
      const info = NESTS[ns.k];
      this.bakeNest(b, gl, ns.x, ns.y, ns.z, info.golden, realm, rng, ns.k);
      cols.push({ x: ns.x, z: ns.z, r: 1.1, nest: true });
      ns.realm = l.index;
      ns.info = info;
    });

    // ── Camp ────────────────────────────────────────────────────────────
    this.buildCamp(l, b, gl, group, H, rng, th);

    b.build(group);
    this.glowSets.push(gl.build(group));
    if (l.gate) this.buildGate(l, H);
    if (l.portal) this.buildPortal(l, H);
  }

  // Three glowing rainbow rings that turn slowly round the Starcore's heart.
  heartRings(group, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x, y + 5.2, z);
    group.add(g);
    const cols = ['#ff6ad8', '#6ad8ff', '#ffd23f'];
    const rings = cols.map((c, i) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4.2 + i * 0.9, 0.09, 8, 96), glow(c, 0.9));
      r.rotation.x = Math.PI / 2 + (i - 1) * 0.5;
      g.add(r);
      return r;
    });
    const halo = glowSprite('#c8b4ff', 16, 0.35);
    g.add(halo);
    this.animated.push((t) => {
      rings.forEach((r, i) => { r.rotation.z = t * (0.25 + i * 0.12) * (i % 2 ? -1 : 1); r.rotation.y = Math.sin(t * 0.3 + i) * 0.3; });
      halo.material.opacity = 0.3 + Math.sin(t * 1.3) * 0.08;
    });
  }

  pathPoints(l) {
    const pts = [];
    const add = (x, z) => pts.push(v2(x, z));
    add(l.entryPt.x, l.entryPt.z);
    add(l.camp.x, l.camp.z);
    if (l.arc) {
      const f0 = 0.3, f1 = 1;
      add(l.nests[0].x, l.nests[0].z);
      for (let f = f0; f <= f1 + 1e-6; f += 0.025) {
        const th = l.arc.from + l.arc.span * f;
        const r = f > 0.85 ? lerp(HOLLOW.NEST_R, l.R - 1.5, (f - 0.8) / 0.2) : HOLLOW.NEST_R;
        const p = l.at(th, r);
        add(p.x, p.z);
      }
    } else {
      for (let k = 0; k <= 72; k++) {
        const p = l.at((k / 72) * TAU, 21);
        add(p.x, p.z);
        if (k === 0) { /* close loop */ }
      }
      pts.push(v2(l.camp.x, l.camp.z));
    }
    return pts;
  }

  bakeNest(b, gl, x, y, z, golden, realm, rng, k) {
    const straw = golden ? ['#ffd23f', '#ffbf2e', '#ffe680'] : ['#a07a4a', '#8a6a3a', '#b88a52'];
    b.add(LP.torus, straw[0], x, y + 0.32, z, 1.15, 1.15, 2.6, Math.PI / 2, 0, 0);
    b.add(LP.disc, shade(straw[1], -0.2), x, y + 0.1, z, 1.05, 2, 1.05);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + rng() * 0.2;
      const r = 1.1 + rng() * 0.15;
      b.add(LP.cyl6, straw[i % 3], x + Math.cos(a) * r, y + 0.25 + rng() * 0.25, z + Math.sin(a) * r, 0.035, 0.9, 0.035, Math.PI / 2 + (rng() - 0.5) * 0.6, -a + (rng() - 0.5), 0);
    }
    if (golden) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        b.add(LP.ball, '#fff4a0', x + Math.cos(a) * 1.25, y + 0.5, z + Math.sin(a) * 1.25, 0.09, 0.09, 0.09, 0, 0, 0, 'glow');
      }
      gl.add(x, y + 0.6, z, '#ffd23f', 4.5);
    }
    // A little flag post saying which nest this is.
    const fx = x + 1.6, fz = z - 0.4;
    b.add(LP.cyl6, '#7a5a3a', fx, y, fz, 0.05, 1.6, 0.05);
    b.add(LP.box, golden ? '#ffd23f' : k === 1 ? '#7ad0ff' : '#9fe07a', fx + 0.28, y + 1.4, fz, 0.5, 0.3, 0.04);
  }

  buildCamp(l, b, gl, group, H, rng, th) {
    const realm = l.realm;
    const cols = this.colliders[l.index];
    const cp = l.camp;
    const y = H(cp.x, cp.z);
    // A ring of lanterns, open towards the island and towards the stairs in.
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const dx = Math.cos(a), dz = Math.sin(a);
      const dotF = dx * l.fwd.x + dz * l.fwd.z;
      if (dotF > 0.82 || dotF < -0.86) continue;
      const x = cp.x + dx * cp.r, z = cp.z + dz * cp.r;
      const yy = H(x, z);
      b.add(LP.cyl6, '#6a4a32', x, yy, z, 0.08, 1.7, 0.08);
      b.add(LP.box, '#3a2a1a', x, yy + 1.8, z, 0.3, 0.36, 0.3);
      b.add(LP.ball, '#ffe08a', x, yy + 1.8, z, 0.12, 0.14, 0.12, 0, 0, 0, 'glow');
      gl.add(x, yy + 1.8, z, '#ffd27a', 2.6);
      cols.push({ x, z, r: 0.25 });
    }
    // Hatching stone.
    const hs = l.hatch;
    const hy = H(hs.x, hs.z);
    b.add(LP.cyl, shade(realm.cliff, 0.15), hs.x, hy - 0.1, hs.z, 1.35, 0.6, 1.35, 0, 0, 0, 'flat');
    b.add(LP.cyl, shade(realm.cliff, 0.3), hs.x, hy + 0.45, hs.z, 1.1, 0.12, 1.1);
    b.add(LP.torus, '#c9a46a', hs.x, hy + 0.62, hs.z, 0.62, 0.62, 1.4, Math.PI / 2);
    const runes = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 48), glow(realm.glow));
    runes.rotation.x = Math.PI / 2;
    runes.position.set(hs.x, hy + 0.52, hs.z);
    group.add(runes);
    this.animated.push((t) => { runes.material.opacity = 1; runes.scale.setScalar(1 + Math.sin(t * 2) * 0.02); });
    l.hatchY = hy + 0.62;
    cols.push({ x: hs.x, z: hs.z, r: 1.35 });

    // Upgrade stall.
    const sp = l.shop;
    const sy = H(sp.x, sp.z);
    const sg = new THREE.Group();
    sg.position.set(sp.x, sy, sp.z);
    sg.rotation.y = Math.atan2(l.fwd.x, l.fwd.z);
    group.add(sg);
    part(sg, G.box(), toon('#a0683a'), 0, 0.5, 0, 2.2, 1.0, 0.8);
    part(sg, G.box(), toon('#d8b27a'), 0, 1.04, 0.05, 2.3, 0.08, 0.95);
    for (const s of [-1, 1]) part(sg, G.cyl(8), toon('#7a4a2a'), s * 1.05, 0, -0.3, 0.06, 2.6, 0.06);
    for (let k = 0; k < 6; k++) part(sg, G.box(), toon(k % 2 ? '#ffffff' : '#ff5a6a'), -1.0 + k * 0.4 + 0.2, 2.5, 0.05, 0.4, 0.08, 1.3, 0.35);
    const signT = textTexture(['⚡🐾🍀🧺', 'Upgrades'], { w: 512, h: 220, size: 64 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.73), new THREE.MeshBasicMaterial({ map: signT, alphaTest: 0.5 }));
    sign.position.set(0, 1.62, 0.42);
    sg.add(sign);
    outline(sg, 0.03);
    cols.push({ x: sp.x, z: sp.z, r: 1.2 });

    // Lift stone: travel to any realm you've opened.
    const lp = l.lift;
    const ly = H(lp.x, lp.z);
    const lg = new THREE.Group();
    lg.position.set(lp.x, ly, lp.z);
    group.add(lg);
    part(lg, G.cyl(6), toon(shade(realm.cliff, 0.2)), 0, 0, 0, 0.55, 1.3, 0.55);
    part(lg, G.cyl(6), toon(shade(realm.cliff, 0.35)), 0, 1.3, 0, 0.65, 0.12, 0.65);
    outline(lg, 0.03);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 32), glow('#bfe8ff'));
    ringM.position.y = 2.1;
    lg.add(ringM);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 28), glow('#ffd6ff'));
    ring2.position.y = 2.1;
    lg.add(ring2);
    const lgl = glowSprite('#bfe8ff', 2.4, 0.6);
    lgl.position.y = 2.1;
    lg.add(lgl);
    this.animated.push((t) => {
      ringM.rotation.set(t * 1.3, t * 0.7, 0);
      ring2.rotation.set(-t * 0.9, 0, t * 1.1);
      ringM.position.y = ring2.position.y = 2.1 + Math.sin(t * 2) * 0.1;
    });
    cols.push({ x: lp.x, z: lp.z, r: 0.75 });

    // Signpost.
    const sn = l.sign;
    const sny = H(sn.x, sn.z);
    const sgp = new THREE.Group();
    sgp.position.set(sn.x, sny, sn.z);
    sgp.rotation.y = Math.atan2(l.fwd.x, l.fwd.z) + (l.local === 0 ? Math.PI : 0);
    group.add(sgp);
    part(sgp, G.cyl(8), toon('#7a5a3a'), 0, 0, 0, 0.08, 2.4, 0.08);
    const tt = textTexture([`${realm.emoji} ${realm.name}`, `Depth ${l.local + 1} of 9`], { w: 640, h: 220, size: 62 });
    // Two boards back to back, so it reads the right way round from both sides.
    const bm = new THREE.MeshBasicMaterial({ map: tt, alphaTest: 0.5 });
    for (const side of [0, 1]) {
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.82), bm);
      board.position.set(0, 2.0, side ? -0.1 : 0.1);
      board.rotation.y = side * Math.PI;
      sgp.add(board);
    }
    outline(sgp, 0.03);
    cols.push({ x: sn.x, z: sn.z, r: 0.3 });

    // The explorer's tent, only at the top.
    if (l.index === 0) {
      // Off to the back left, outside the lanterns, so it never blocks the view.
      const tp = v2(cp.x - l.fwd.x * 3.6 - l.side.x * 8.2, cp.z - l.fwd.z * 3.6 - l.side.z * 8.2);
      const ty = H(tp.x, tp.z);
      const tg = new THREE.Group();
      tg.position.set(tp.x, ty, tp.z);
      tg.rotation.y = Math.atan2(l.fwd.x, l.fwd.z) + Math.PI / 4;
      group.add(tg);
      part(tg, G.cone(4), toon('#ff8a5a'), 0, 0, 0, 2.0, 2.4, 2.0);
      part(tg, G.cone(4), toon('#3a2a2a'), 0, 0, 0.3, 0.9, 1.6, 0.9, 0, 0, 0);
      part(tg, G.cyl(6), toon('#7a5a3a'), 0, 2.3, 0, 0.04, 1.2, 0.04);
      part(tg, G.box(), toon('#ffd23f'), 0.3, 3.25, 0, 0.6, 0.35, 0.04);
      outline(tg, 0.03);
      cols.push({ x: tp.x, z: tp.z, r: 1.7 });
    }
  }

  buildGate(l, H) {
    const g = l.gate;
    const next = REALMS[l.index + 1];
    const y = H(g.x, g.z);
    const grp = new THREE.Group();
    grp.position.set(g.x, y, g.z);
    grp.rotation.y = Math.atan2(l.exit.x, l.exit.z);
    l.group.add(grp);
    const stone = toon(shade(l.realm.cliff, 0.25));
    for (const s of [-1, 1]) {
      part(grp, G.box(), stone, s * 2.7, 2.2, 0, 0.9, 4.4, 0.9);
      part(grp, G.box(), toon(shade(l.realm.cliff, 0.4)), s * 2.7, 4.5, 0, 1.15, 0.3, 1.15);
    }
    part(grp, G.torus(Math.PI, 0.18), stone, 0, 4.4, 0, 2.7, 1.6, 1.4);
    // The sign on the arch, both ways round.
    const tex = textTexture([`⬇ Depth ${l.local + 2}`, `${next.emoji} ${next.name}`], { w: 640, h: 240, size: 64, bg: '#2a2040', fg: '#ffffff', border: next.glow });
    for (const s of [-1, 1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.27), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 }));
      sign.position.set(0, 6.25, s * 0.16);
      sign.rotation.y = s > 0 ? 0 : Math.PI;
      grp.add(sign);
    }
    part(grp, G.box(), stone, 0, 6.25, 0, 3.6, 1.45, 0.25);
    outline(grp, 0.04);
    // The lock: a shimmering wall of light with a keyhole.
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const gx = c.getContext('2d');
    gx.fillStyle = 'rgba(0,0,0,0)';
    gx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 7; i++) {
      gx.fillStyle = 'rgba(255,255,255,0.55)';
      gx.fillRect(18 + i * 36, 0, 8, 256);
    }
    gx.strokeStyle = 'rgba(255,255,255,0.95)';
    gx.lineWidth = 10;
    gx.beginPath(); gx.arc(128, 120, 44, 0, TAU); gx.stroke();
    gx.fillStyle = 'rgba(255,255,255,0.95)';
    gx.beginPath(); gx.arc(128, 112, 12, 0, TAU); gx.fill();
    gx.fillRect(122, 112, 12, 30);
    const btex = new THREE.CanvasTexture(c);
    const barrier = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.4), new THREE.MeshBasicMaterial({ map: btex, color: next.glow, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    barrier.position.set(0, 2.2, 0);
    grp.add(barrier);
    const lightS = glowSprite(next.glow, 7, 0.45);
    lightS.position.set(0, 2.4, 0);
    grp.add(lightS);
    const gate = {
      i: l.index, x: g.x, z: g.z, y, group: grp, open: false, barrier, lightS, openT: 0,
      setOpen(open, animate = true) {
        this.open = open;
        if (!animate) { this.openT = open ? 1 : 0; this.apply(); }
      },
      apply() {
        barrier.visible = this.openT < 0.99;
        barrier.material.opacity = 0.85 * (1 - this.openT);
        barrier.scale.y = 1 - this.openT * 0.9;
        barrier.position.y = 2.2 * barrier.scale.y;
        lightS.material.opacity = 0.45 + this.openT * 0.25;
      },
    };
    this.gates.push(gate);
    gate.setOpen(l.index < this.unlocked, false);
    this.animated.push((t, dt) => {
      const target = gate.open ? 1 : 0;
      if (gate.openT !== target) {
        gate.openT = clamp(gate.openT + (target ? dt * 0.8 : -dt * 3), 0, 1);
        gate.apply();
      }
      btex.offset.x = (t * 0.15) % 1;
      if (!gate.open) barrier.material.opacity = 0.7 + Math.sin(t * 3) * 0.15;
    });
    l.gateObj = gate;
  }

  // The World Portal: a great stone ring at the far side of the Starcore with
  // the sea swirling inside it. Opened like a Deep Gate; step through it to
  // go down to the Sunken Deep.
  buildPortal(l, H) {
    const p = l.portal;
    const y = H(p.x, p.z);
    const grp = new THREE.Group();
    grp.position.set(p.x, y, p.z);
    // Face the middle of the Starcore, where you come from.
    grp.rotation.y = Math.atan2(l.c.x - p.x, l.c.z - p.z);
    l.group.add(grp);
    const stone = toon('#3a3070');
    const stoneL = toon('#5a4ca0');
    part(grp, G.cyl(10), stoneL, 0, 0, 0, 3.6, 0.4, 2.2, 0, 0, 0);
    part(grp, G.cyl(10), stone, 0, 0.4, 0, 3.0, 0.3, 1.7);
    part(grp, G.torus(Math.PI * 2, 0.16), stone, 0, 3.7, 0, 3.0, 3.0, 2.2);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      part(grp, G.dodec(), toon(k % 2 ? '#6a5cc0' : '#4a3c90', { flat: true }), Math.cos(a) * 3.0, 3.7 + Math.sin(a) * 3.0, 0, 0.42, 0.42, 0.5, k, k * 0.7, 0);
    }
    outline(grp, 0.04);
    // The sea inside the ring: two swirls turning opposite ways.
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g2 = c.getContext('2d');
    const grd = g2.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(160,240,255,0.7)');
    grd.addColorStop(1, 'rgba(40,120,200,0.35)');
    g2.fillStyle = grd;
    g2.fillRect(0, 0, 256, 256);
    g2.strokeStyle = 'rgba(255,255,255,0.8)';
    g2.lineWidth = 7;
    for (let arm = 0; arm < 4; arm++) {
      g2.beginPath();
      for (let k = 0; k <= 60; k++) {
        const t = k / 60;
        const a = arm * (TAU / 4) + t * 5;
        const r = 12 + t * 112;
        const x = 128 + Math.cos(a) * r, yy = 128 + Math.sin(a) * r;
        if (k === 0) g2.moveTo(x, yy); else g2.lineTo(x, yy);
      }
      g2.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    const swirlMat = (col, op) => new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const sw1 = new THREE.Mesh(new THREE.CircleGeometry(2.85, 48), swirlMat('#3ac8ff', 0.9));
    const sw2 = new THREE.Mesh(new THREE.CircleGeometry(2.85, 48), swirlMat('#a0fff0', 0.5));
    sw1.position.y = sw2.position.y = 3.7;
    sw2.position.z = 0.05;
    grp.add(sw1, sw2);
    const halo = glowSprite('#5ae0ff', 11, 0.45);
    halo.position.y = 3.7;
    grp.add(halo);
    // The lock, while it's shut: chains of light across the ring.
    const lock = new THREE.Group();
    lock.position.y = 3.7;
    grp.add(lock);
    for (const r of [-0.7, 0.7]) {
      const bar = part(lock, G.box(), glow('#ffd23f'), 0, 0, 0.12, 5.6, 0.12, 0.08, 0, 0, r);
      bar.userData.noOutline = true;
    }
    const lockBox = part(lock, G.rbox(), toon('#ffd23f'), 0, 0, 0.2, 0.9, 0.8, 0.3);
    part(lock, G.torus(Math.PI, 0.22), toon('#ffd23f'), 0, 0.4, 0.2, 0.3, 0.35, 0.3);
    part(lock, G.sphere(10, 8), toon('#3a2616'), 0, 0.02, 0.36, 0.1, 0.12, 0.04);
    lockBox.userData.lock = true;
    // The sign above.
    const signT = textTexture(['🌊 World Portal', 'to the Sunken Deep'], { w: 640, h: 240, size: 62, bg: '#14305a', fg: '#ffffff', border: '#5ae0ff' });
    for (const sd of [-1, 1]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.57), new THREE.MeshBasicMaterial({ map: signT, alphaTest: 0.5 }));
      sign.position.set(0, 8.1, sd * 0.12);
      sign.rotation.y = sd > 0 ? 0 : Math.PI;
      grp.add(sign);
    }
    part(grp, G.box(), stone, 0, 8.1, 0, 4.4, 1.7, 0.2);
    const portal = {
      i: l.index, x: p.x, z: p.z, y, group: grp, open: false, openT: 0, portal: true,
      setOpen(open, animate = true) {
        this.open = open;
        if (!animate) { this.openT = open ? 1 : 0; this.apply(); }
      },
      apply() {
        lock.visible = this.openT < 0.99;
        lock.scale.setScalar(1 - this.openT * 0.6);
        lock.position.y = 3.7 - this.openT * 3;
        sw1.material.opacity = 0.35 + this.openT * 0.55;
        sw2.material.opacity = 0.15 + this.openT * 0.4;
        halo.material.opacity = 0.2 + this.openT * 0.3;
      },
    };
    this.gates.push(portal);
    portal.setOpen(l.index < this.unlocked, false);
    this.animated.push((t, dt) => {
      const target = portal.open ? 1 : 0;
      if (portal.openT !== target) {
        portal.openT = clamp(portal.openT + (target ? dt * 0.7 : -dt * 3), 0, 1);
        portal.apply();
      }
      const sp = 0.4 + portal.openT * 1.2;
      sw1.rotation.z = -t * sp;
      sw2.rotation.z = t * sp * 0.7;
      halo.scale.setScalar(11 * (1 + Math.sin(t * 2) * 0.05));
    });
    l.portalObj = portal;
  }

  buildBridge(l) {
    const br = l.bridge;
    const next = REALMS[l.index + 1];
    const style = next.bridge;
    const b = new Baker();
    const gl = new GlowSet();
    const yaw = Math.atan2(br.dx, br.dz);
    const steps = Math.ceil(br.len / 0.75);
    const pal = {
      wood: { step: '#b07a48', step2: '#9a6a3c', post: '#7a5232', rail: '#d8b27a', lamp: '#ffd27a' },
      stone: { step: '#b8a088', step2: '#a89078', post: '#8a7460', rail: '#c8b49a', lamp: '#ffd27a' },
      crystal: { step: '#7a6aa8', step2: '#6a5a98', post: '#4a3a7a', rail: '#c08aff', lamp: '#d6a8ff', glowRail: true },
      ice: { step: '#cfe8ff', step2: '#b8d8f4', post: '#8ab4dc', rail: '#e6f6ff', lamp: '#9ae6ff' },
      obsidian: { step: '#3a2a2e', step2: '#2e2226', post: '#1e1418', rail: '#ff7a2a', lamp: '#ff8a3a', glowRail: true },
      star: { step: '#3a2c6c', step2: '#2e2258', post: '#1c1234', rail: '#d6c6ff', lamp: '#fff4a0', glowRail: true },
      driftwood: { step: '#d8c4a0', step2: '#c8b48e', post: '#a08868', rail: '#e8dcc0', lamp: '#9af0ff' },
      kelp: { step: '#8a7a4a', step2: '#7a6a3e', post: '#4a6a3a', rail: '#7ab85a', lamp: '#d8ff8a' },
      pearl: { step: '#8a94c0', step2: '#7a84b0', post: '#4a5080', rail: '#f0f0ff', lamp: '#ffffff', glowRail: true },
      marble: { step: '#e8e4dc', step2: '#d8d4cc', post: '#c8a848', rail: '#ffe27a', lamp: '#fff0b0', glowRail: true },
    }[style];
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const x = br.sx + br.dx * br.len * t, z = br.sz + br.dz * br.len * t;
      const y = lerp(br.sy, br.ey, t);
      b.add(LP.box, k % 2 ? pal.step : pal.step2, x, y - 0.15, z, 2 * (HOLLOW.BRIDGE_W + 0.35), 0.32, br.len / steps + 0.06, 0, yaw, 0, 'toon', 0.08);
    }
    // Beams underneath.
    const pitch = Math.atan2(br.sy - br.ey, br.len);
    const mid = v2((br.sx + br.ex) / 2, (br.sz + br.ez) / 2);
    const my = (br.sy + br.ey) / 2;
    const beamLen = Math.hypot(br.len, br.sy - br.ey);
    for (const s of [-1, 1]) {
      const ox = -br.dz * s * (HOLLOW.BRIDGE_W - 0.2), oz = br.dx * s * (HOLLOW.BRIDGE_W - 0.2);
      b.add(LP.box, pal.post, mid.x + ox, my - 0.55, mid.z + oz, 0.4, 0.5, beamLen, pitch, yaw, 0);
    }
    // Posts, rails and lamps.
    const postN = Math.ceil(br.len / 3);
    for (let k = 0; k <= postN; k++) {
      const t = k / postN;
      const x = br.sx + br.dx * br.len * t, z = br.sz + br.dz * br.len * t;
      const y = lerp(br.sy, br.ey, t);
      for (const s of [-1, 1]) {
        const ox = -br.dz * s * (HOLLOW.BRIDGE_W + 0.25), oz = br.dx * s * (HOLLOW.BRIDGE_W + 0.25);
        b.add(LP.cyl6, pal.post, x + ox, y - 0.3, z + oz, 0.1, 1.55, 0.1);
        if (k % 3 === 0) {
          b.add(LP.ball, pal.lamp, x + ox, y + 1.35, z + oz, 0.14, 0.14, 0.14, 0, 0, 0, 'glow');
          gl.add(x + ox, y + 1.35, z + oz, pal.lamp, 2.4);
        }
      }
    }
    for (const s of [-1, 1]) {
      const ox = -br.dz * s * (HOLLOW.BRIDGE_W + 0.25), oz = br.dx * s * (HOLLOW.BRIDGE_W + 0.25);
      b.add(LP.box, pal.rail, mid.x + ox, my + 1.05, mid.z + oz, 0.1, 0.1, beamLen, pitch, yaw, 0, pal.glowRail ? 'glow' : 'toon');
      b.add(LP.box, pal.rail, mid.x + ox, my + 0.55, mid.z + oz, 0.07, 0.07, beamLen, pitch, yaw, 0, pal.glowRail ? 'glow' : 'toon');
    }
    b.build(l.group);
    this.glowSets.push(gl.build(l.group));
  }

  // ── Per frame ────────────────────────────────────────────────────────────

  update(t, dt) {
    for (const f of this.animated) f(t, dt);
  }

  // Where the camera should keep above.
  floorUnder(x, z) {
    const g = this.groundAt(x, z);
    return g ? g.h : -Infinity;
  }
}

function distToPath(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < best) best = d;
  }
  return best;
}
