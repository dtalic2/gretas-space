// One realm: the ground, the sky, the pen at the near end, the nests and their
// giants further out, the gate to the next realm at the far end, and all the
// scenery in between.

import * as THREE from '../vendor/three.module.js';
import { REALMS } from './data.js';
import { G, M, part, buildProp, buildDecor, mergeStatic } from './props.js';
import { buildEgg, rollRarity, eggColor } from './eggs.js';
import { Giant } from './giant.js';
import { speedMps } from './save.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const PEN = { x0: -12, x1: 12, z0: -10, z1: 10, gap: 3.2 };
export const HATCH = { x: -3.6, z: 1 };
export const SPAWN = { x: 0, z: 3.5 };
export const STALLS = [
  { id: 'speed', x: -9.2, z: -5, color: '#ffd23f', icon: '⚡', name: 'Speed' },
  { id: 'steps', x: -9.2, z: 0, color: '#4fa8ff', icon: '🧦', name: 'Soft Steps' },
  { id: 'luck', x: -9.2, z: 5, color: '#5fd17e', icon: '🍀', name: 'Lucky Clover' },
];
export const BOARD = { x: 9.3, z: -6 };

function labelTexture(lines, { w = 512, h = 256, bg = '#fff8e8', fg = '#3a2a1a', border = '#8a5a32', size = 64 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = border;
  g.fillRect(0, 0, w, h);
  g.fillStyle = bg;
  g.fillRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    const s = i === 0 ? size : size * 0.62;
    g.font = `800 ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.fillText(ln, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 0.95);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function emojiSprite(emoji, size = 1.2) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '96px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(emoji, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

export class World {
  constructor(scene, index, playerSpeed) {
    this.scene = scene;
    this.index = index;
    this.realm = REALMS[index];
    this.next = REALMS[index + 1] || null;
    this.rng = mulberry32(9001 + index * 7919);
    this.depth = 118 + index * 5;          // how far the realm runs past the pen
    this.halfW = 40;
    this.gravity = this.realm.gravity || 1;
    this.giantSpeed = speedMps(this.realm.req) + 0.45;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.colliders = [];
    this.flats = [];
    this.fences = [];
    this.animated = [];
    this.disposables = [];
    this.nests = [];
    this.giants = [];
    this.ambientT = 0;
    const r = this.rng;
    this.seed = [r() * 10, r() * 10, r() * 10];

    this.layoutNests();
    this.gateZ = -this.depth + 6;
    this.flats.push({ x: 0, z: this.gateZ, r: 7 });

    this.buildSky();
    this.buildLights();
    this.buildGround();
    this.buildPen();
    this.buildNests();
    this.buildGate(playerSpeed);
    this.buildScenery();
  }

  // ── Terrain ──────────────────────────────────────────────────────────────

  heightAt(x, z) {
    const amp = this.realm.hills;
    const [a, b, c] = this.seed;
    let h = 0;
    if (amp > 0) {
      h = amp * (Math.sin(x * 0.07 + a) * Math.cos(z * 0.06 + b) + 0.55 * Math.sin(x * 0.13 - z * 0.09 + c) + 0.25 * Math.sin(z * 0.21 + x * 0.05));
      // Flatten the pen and every nest and gate site.
      const px = Math.max(PEN.x0 - x, 0, x - PEN.x1);
      const pz = Math.max(PEN.z0 - z, 0, z - PEN.z1);
      let m = smooth(2, 10, Math.hypot(px, pz));
      for (const f of this.flats) m *= smooth(f.r, f.r + 7, Math.hypot(x - f.x, z - f.z));
      h *= m;
    }
    // Outside the play area the ground rises into banks.
    const ex = Math.max(0, Math.abs(x) - this.halfW);
    const ez = Math.max(0, -z - this.depth, z - 16);
    const out = Math.hypot(ex, ez);
    if (out > 0) h += out * out * 0.03 + out * 0.15;
    return h;
  }

  buildGround() {
    const R = this.realm;
    const w = this.halfW * 2 + 120;
    const zFront = 16 + 60, zBack = -this.depth - 60;
    const l = zFront - zBack;
    const geo = new THREE.PlaneGeometry(w, l, Math.round(w / 2.5), Math.round(l / 2.5));
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, (zFront + zBack) / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c1 = new THREE.Color(R.ground[0]), c2 = new THREE.Color(R.ground[1]);
    const penCol = new THREE.Color(R.ground[0]).lerp(new THREE.Color(R.space ? '#d8dce4' : '#e8d49a'), 0.45);
    const tmp = new THREE.Color();
    const r = this.rng;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = this.heightAt(x, z);
      pos.setY(i, y);
      const n = 0.5 + 0.5 * Math.sin(x * 0.31 + this.seed[0]) * Math.cos(z * 0.27 + this.seed[1]);
      tmp.copy(c1).lerp(c2, n * 0.8 + r() * 0.2);
      const inPen = x > PEN.x0 && x < PEN.x1 && z > PEN.z0 && z < PEN.z1;
      if (inPen) tmp.lerp(penCol, 0.7);
      tmp.multiplyScalar(1 - Math.min(0.25, Math.max(0, y) * 0.02));
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (R.tiles) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#b4bcc6';
      g.lineWidth = 3;
      g.strokeRect(1.5, 1.5, 125, 125);
      g.fillStyle = '#c8ced6';
      for (const [x, y] of [[12, 12], [116, 12], [12, 116], [116, 116]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(w / 3, l / 3);
      t.colorSpace = THREE.SRGBColorSpace;
      mat.map = t;
      this.disposables.push(t);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(geo, mat);
  }

  buildSky() {
    const R = this.realm;
    const geo = new THREE.SphereGeometry(420, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { top: { value: new THREE.Color(R.sky[0]) }, bottom: { value: new THREE.Color(R.sky[1]) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y * 1.6 + 0.1, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }',
    });
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.renderOrder = -1;
    this.group.add(this.sky);
    this.disposables.push(geo, mat);

    this.scene.fog = new THREE.Fog(R.fog, R.fogNear || 60, 260);
    this.scene.background = new THREE.Color(R.sky[1]);

    if (R.night) {
      const n = 900;
      const pts = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, el = Math.random() * Math.PI * 0.45 + 0.05;
        pts[i * 3] = Math.cos(a) * Math.cos(el) * 400;
        pts[i * 3 + 1] = Math.sin(el) * 400;
        pts[i * 3 + 2] = Math.sin(a) * Math.cos(el) * 400;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const sm = new THREE.PointsMaterial({ color: '#ffffff', size: R.space ? 2.2 : 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: R.space ? 1 : 0.7 });
      this.stars = new THREE.Points(sg, sm);
      this.group.add(this.stars);
      this.disposables.push(sg, sm);
    }
    if (R.space) {
      const planet = new THREE.Group();
      const col = R.id === 'moon' ? '#4a90e0' : R.id === 'nebula' ? '#ff9a5a' : '#c07aff';
      part(planet, G.ball, new THREE.MeshBasicMaterial({ color: col, fog: false }), 0, 0, 0, 40);
      part(planet, G.torus, new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true, opacity: 0.35 }), 0, 0, 0, 62, 62, 0.4, 1.2, 0, 0.3);
      planet.position.set(-150, 140, -260);
      this.group.add(planet);
    } else if (!R.night) {
      const sun = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: '#fff6d0', fog: false }));
      sun.scale.setScalar(16);
      sun.position.set(160, 190, -230);
      this.group.add(sun);
      // a few drifting clouds
      for (let i = 0; i < 9; i++) {
        const cl = new THREE.Group();
        const m = M('#ffffff', { smooth: true });
        for (let k = 0; k < 5; k++) part(cl, G.ball, m, (k - 2) * 4 + Math.random() * 2, Math.random() * 2, Math.random() * 3, 3 + Math.random() * 3);
        cl.position.set((Math.random() - 0.5) * 300, 60 + Math.random() * 30, -Math.random() * 300 + 40);
        cl.userData.drift = 1 + Math.random() * 2;
        this.group.add(cl);
        this.animated.push((dt) => { cl.position.x += cl.userData.drift * dt; if (cl.position.x > 170) cl.position.x = -170; });
      }
    }
  }

  buildLights() {
    const R = this.realm;
    const night = !!R.night;
    this.hemi = new THREE.HemisphereLight(night ? '#9aa8ff' : '#ffffff', R.ground[1], R.space ? 1.6 : night ? 1.15 : 1.35);
    this.group.add(this.hemi);
    this.sun = new THREE.DirectionalLight(night ? '#c8d0ff' : '#fff2dc', R.space ? 1.5 : night ? 1.0 : 2.0);
    if (R.id === 'volcano') { this.sun.color.set('#ffb08a'); this.hemi.color.set('#ff9a7a'); }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = -32; s.right = 32; s.top = 32; s.bottom = -32; s.near = 1; s.far = 140;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sunOffset = new THREE.Vector3(30, 55, 22);
    this.group.add(this.sun);
    this.group.add(this.sun.target);
  }

  followSun(p) {
    this.sun.position.set(p.x + this.sunOffset.x, p.y + this.sunOffset.y, p.z + this.sunOffset.z);
    this.sun.target.position.set(p.x, p.y, p.z);
  }

  // ── The pen ──────────────────────────────────────────────────────────────

  buildPen() {
    const R = this.realm;
    const g = new THREE.Group();
    const wood = M(R.space ? '#9aa3ad' : '#b07a4a');
    const woodDark = M(R.space ? '#6a7480' : '#8a5a32');
    const post = (x, z) => part(g, G.box, woodDark, x, 0.65, z, 0.26, 1.3, 0.26);
    const rail = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ang = Math.atan2(x1 - x0, z1 - z0);
      for (const y of [0.45, 0.95]) part(g, G.box, wood, (x0 + x1) / 2, y, (z0 + z1) / 2, 0.12, 0.16, len, 0, ang, 0);
      this.fences.push({ x0, z0, x1, z1 });
      const n = Math.max(1, Math.round(len / 2.4));
      for (let i = 0; i <= n; i++) post(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
    };
    const { x0, x1, z0, z1, gap } = PEN;
    rail(x0, z1, x1, z1);
    rail(x0, z0, x0, z1);
    rail(x1, z0, x1, z1);
    rail(x0, z0, -gap, z0);
    rail(gap, z0, x1, z0);

    // Arch over the opening
    for (const s of [-1, 1]) part(g, G.box, woodDark, s * gap, 1.8, z0, 0.4, 3.6, 0.4);
    part(g, G.box, woodDark, 0, 3.7, z0, gap * 2 + 0.8, 0.4, 0.5);
    // One sign facing out, one facing in, so it reads the right way round from both sides.
    const signGeo = new THREE.PlaneGeometry(4.2, 1.05);
    const signMat = new THREE.MeshLambertMaterial({ map: labelTexture(['HOME PEN'], { w: 512, h: 128, size: 80 }) });
    for (const [dz, ry] of [[-0.27, Math.PI], [0.27, 0]]) {
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 3.05, z0 + dz);
      sign.rotation.y = ry;
      this.group.add(sign);
    }
    part(g, G.box, woodDark, 0, 3.05, z0, 4.4, 1.2, 0.5);
    this.disposables.push(signGeo, signMat, signMat.map);

    // Hatching nest
    const hn = new THREE.Group();
    part(hn, G.torus, M('#c8a050'), 0, 0.35, 0, 1.55, 1.55, 3.2, Math.PI / 2, 0, 0);
    part(hn, G.torus, M('#b08a3a'), 0, 0.55, 0, 1.35, 1.35, 2.2, Math.PI / 2, 0.3, 0);
    part(hn, G.disc, M('#8a6a32'), 0, 0.28, 0, 1.3, 1, 1.3);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      part(hn, G.box, M('#d8b060'), Math.cos(a) * 1.6, 0.6, Math.sin(a) * 1.6, 0.06, 0.06, 0.9, 0.3, a, 0.5);
    }
    hn.position.set(HATCH.x, 0, HATCH.z);
    g.add(hn);
    this.colliders.push({ x: HATCH.x, z: HATCH.z, r: 1.7 });
    const hatchSign = emojiSprite('🥚', 1.1);
    hatchSign.position.set(HATCH.x, 2.6, HATCH.z);
    this.group.add(hatchSign);
    this.hatchSign = hatchSign;
    this.queueGroup = new THREE.Group();
    this.queueGroup.position.set(HATCH.x, 0.35, HATCH.z);
    this.group.add(this.queueGroup);

    // Shop stalls
    this.stallIcons = [];
    for (const st of STALLS) {
      const s = new THREE.Group();
      part(s, G.box, M('#a8754a'), 0, 0.55, 0, 1.3, 1.1, 2.6);
      part(s, G.box, M(st.color), 0.66, 0.6, 0, 0.04, 0.5, 2.4);
      for (const z of [-1.2, 1.2]) part(s, G.box, woodDark, -0.5, 1.6, z, 0.14, 3.2, 0.14);
      for (let i = 0; i < 6; i++) part(s, G.box, M(i % 2 ? '#ffffff' : st.color), 0.05, 3.15, -1.25 + i * 0.5 + 0.25, 1.9, 0.12, 0.5, 0, 0, -0.18);
      s.position.set(st.x, 0, st.z);
      g.add(s);
      this.colliders.push({ x: st.x, z: st.z - 0.7, r: 0.8 }, { x: st.x, z: st.z + 0.7, r: 0.8 });
      const icon = emojiSprite(st.icon, 1.2);
      icon.position.set(st.x + 0.2, 4.0, st.z);
      this.group.add(icon);
      this.stallIcons.push(icon);
    }

    // Realm board
    const b = new THREE.Group();
    for (const z of [-1.2, 1.2]) part(b, G.box, woodDark, 0, 1.3, z, 0.2, 2.6, 0.2);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.5), new THREE.MeshLambertMaterial({ map: labelTexture(['🗺️ REALMS', 'travel'], { w: 512, h: 280, size: 70 }) }));
    board.position.set(-0.12, 2.0, 0);
    board.rotation.y = -Math.PI / 2;
    b.add(board);
    part(b, G.box, woodDark, 0, 2.0, 0, 0.18, 1.7, 3.0);
    b.position.set(BOARD.x, 0, BOARD.z);
    g.add(b);
    this.colliders.push({ x: BOARD.x, z: BOARD.z, r: 1.0 });
    this.disposables.push(board.geometry, board.material, board.material.map);

    // a water trough and hay bales for the animals
    part(g, G.box, woodDark, 10, 0.35, 7, 1.0, 0.7, 2.4);
    part(g, G.box, M('#6ac0e0'), 10, 0.66, 7, 0.8, 0.06, 2.2);
    for (const [x, z] of [[-10.5, 8.5], [-9.4, 8.6]]) part(g, G.cyl, M('#e8c86a'), x, 0.45, z, 0.5, 0.9, 0.5, 0, 0, Math.PI / 2);
    this.colliders.push({ x: 10, z: 7, r: 1.1 });

    // Lay everything on the flat pen floor.
    this.group.add(mergeStatic(g));

    this.animalArea = { x0: -6.8, x1: 11, z0: -8.6, z1: 9 };
    this.animalAvoid = [{ x: HATCH.x, z: HATCH.z, r: 2.4 }, { x: BOARD.x, z: BOARD.z, r: 1.6 }, { x: 10, z: 7, r: 1.4 }, { x: SPAWN.x, z: SPAWN.z, r: 1 }];
  }

  // Show the eggs waiting to hatch, in a ring on the hatching nest.
  setQueue(queue) {
    while (this.queueGroup.children.length) this.queueGroup.remove(this.queueGroup.children[0]);
    const n = Math.min(queue.length, 9);
    for (let i = 0; i < n; i++) {
      const egg = buildEgg(queue[i].r, 0.26);
      const a = (i / Math.max(1, n)) * Math.PI * 2;
      const d = n === 1 ? 0 : 0.75;
      egg.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      egg.rotation.z = (Math.random() - 0.5) * 0.3;
      this.queueGroup.add(egg);
    }
    this.hatchSign.visible = queue.length > 0;
  }

  inPen(x, z) {
    return x > PEN.x0 + 0.2 && x < PEN.x1 - 0.2 && z > PEN.z0 + 0.2 && z < PEN.z1 - 0.2;
  }

  // Giants stop at the fence: push anything that wanders in back out the way it came.
  keepOutOfPen(p, margin) {
    const x0 = PEN.x0 - margin, x1 = PEN.x1 + margin, z0 = PEN.z0 - margin, z1 = PEN.z1 + margin;
    if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) {
      const dl = p.x - x0, dr = x1 - p.x, dn = p.z - z0, df = z1 - p.z;
      const m = Math.min(dl, dr, dn, df);
      if (m === dl) p.x = x0; else if (m === dr) p.x = x1; else if (m === dn) p.z = z0; else p.z = z1;
    }
  }

  // ── Nests ────────────────────────────────────────────────────────────────

  layoutNests() {
    const r = this.rng;
    const n = this.index === 0 ? 4 : 5;
    const near = 24, far = this.depth - 18;
    for (let i = 0; i < n; i++) {
      const z = -(near + ((far - near) * i) / (n - 1)) - (r() - 0.5) * 6;
      const side = i % 2 ? 1 : -1;
      const x = side * (7 + r() * 22);
      this.nests.push({ i, x, z, depth: (i / (n - 1)) * 4 });
      this.flats.push({ x, z, r: 6 });
    }
  }

  buildNests() {
    for (const nest of this.nests) {
      const g = new THREE.Group();
      part(g, G.torus, M('#a8803a'), 0, 0.22, 0, 0.85, 0.85, 1.5, Math.PI / 2, 0, 0);
      part(g, G.disc, M('#6a4a22'), 0, 0.18, 0, 0.75, 1, 0.75);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        part(g, G.box, M('#c8a050'), Math.cos(a) * 0.9, 0.35, Math.sin(a) * 0.9, 0.05, 0.05, 0.7, 0.4, a, 0.4);
      }
      g.position.set(nest.x, this.heightAt(nest.x, nest.z), nest.z);
      this.group.add(g);
      nest.base = g.position.clone();
      nest.respawn = 0;
      this.colliders.push({ x: nest.x, z: nest.z, r: 0.75 });

      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 30, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }));
      beam.position.set(nest.x, nest.base.y + 15, nest.z);
      this.group.add(beam);
      nest.beam = beam;
      this.disposables.push(beam.geometry, beam.material);

      this.layEgg(nest);
      const giant = new Giant(this, nest, nest.i);
      nest.giant = giant;
      this.giants.push(giant);
      this.colliders.push({ x: giant.home.x, z: giant.home.z, r: 0, giant: true });
    }
  }

  layEgg(nest, rarity = null, luck = 0) {
    const r = rarity == null ? rollRarity(nest.depth, luck) : rarity;
    if (nest.egg) this.group.remove(nest.egg);
    const egg = buildEgg(r);
    egg.position.set(nest.x, nest.base.y + 0.2, nest.z);
    this.group.add(egg);
    nest.egg = egg;
    nest.rarity = r;
    nest.beam.visible = r >= 2;
    nest.beam.material.color.set(eggColor(r));
    nest.beam.scale.set(1, r >= 4 ? 1.4 : 1, 1);
    nest.pop = 0;
  }

  takeEgg(nest) {
    const egg = nest.egg;
    nest.egg = null;
    nest.beam.visible = false;
    if (egg) this.group.remove(egg);
    return egg;
  }

  // ── Gate to the next realm ───────────────────────────────────────────────

  buildGate(playerSpeed) {
    const z = this.gateZ;
    const g = new THREE.Group();
    const stone = M(this.realm.space ? '#7a8490' : '#9a8a7a');
    if (!this.next) {
      // the end of the road: a trophy on a plinth
      part(g, G.cyl, stone, 0, 0.6, z, 2, 1.2, 2);
      part(g, G.cylTaper, GOLD(), 0, 1.6, z, 0.5, 0.8, 0.5);
      part(g, G.ball, GOLD(), 0, 2.4, z, 0.8, 0.7, 0.8);
      for (const s of [-1, 1]) part(g, G.torus, GOLD(), s * 0.8, 2.4, z, 0.35, 0.35, 0.6, 0, Math.PI / 2, 0);
      this.group.add(mergeStatic(g));
      this.colliders.push({ x: 0, z, r: 2 });
      this.gate = null;
      return;
    }
    for (const s of [-1, 1]) {
      part(g, G.box, stone, s * 3.2, 2.5, z, 1.1, 5, 1.1);
      part(g, G.box, stone, s * 3.2, 0.25, z, 1.5, 0.5, 1.5);
      this.colliders.push({ x: s * 3.2, z, r: 0.85 });
    }
    part(g, G.box, stone, 0, 5.3, z, 8, 0.8, 1.3);
    this.group.add(mergeStatic(g));

    const portalTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const x = c.getContext('2d');
      const grd = x.createRadialGradient(128, 128, 10, 128, 128, 128);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.5, 'rgba(255,255,255,0.6)');
      grd.addColorStop(1, 'rgba(255,255,255,0.15)');
      x.fillStyle = grd;
      x.fillRect(0, 0, 256, 256);
      x.strokeStyle = 'rgba(255,255,255,0.9)';
      x.lineWidth = 8;
      for (let k = 0; k < 4; k++) {
        x.beginPath();
        for (let a = 0; a < 12; a += 0.1) x.lineTo(128 + Math.cos(a + k * 1.57) * a * 9, 128 + Math.sin(a + k * 1.57) * a * 9);
        x.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const portal = new THREE.Mesh(new THREE.CircleGeometry(2.5, 32), new THREE.MeshBasicMaterial({ map: portalTex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    portal.position.set(0, 2.6, z);
    portal.scale.set(1, 1.05, 1);
    this.group.add(portal);
    const barrier = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 4.9), new THREE.MeshBasicMaterial({ color: '#ff4a5a', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    barrier.position.set(0, 2.45, z + 0.05);
    this.group.add(barrier);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.5), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
    sign.position.set(0, 6.6, z + 0.2);
    sign.rotation.y = Math.PI;
    this.group.add(sign);
    this.disposables.push(portal.geometry, portal.material, portalTex, barrier.geometry, barrier.material, sign.geometry, sign.material);
    this.gate = { z, portal, barrier, sign, open: false };
    this.refreshGate(playerSpeed);
    this.animated.push((dt, t) => {
      portal.rotation.z -= dt * 1.5;
      portal.material.opacity = this.gate.open ? 0.85 + Math.sin(t * 3) * 0.1 : 0.25;
    });
  }

  refreshGate(speed) {
    if (!this.gate) return;
    const open = speed >= this.next.req;
    this.gate.open = open;
    const col = open ? new THREE.Color('#8af0ff') : new THREE.Color('#b0a0c0');
    this.gate.portal.material.color.copy(col);
    this.gate.barrier.visible = !open;
    if (this.gate.sign.material.map) this.gate.sign.material.map.dispose();
    this.gate.sign.material.map = labelTexture(
      [open ? `→ ${this.next.name}` : `🔒 ${this.next.name}`, open ? 'Walk through to travel' : `Needs Speed ${this.next.req}`],
      { w: 640, h: 176, size: 64, bg: open ? '#e8fff4' : '#fff0f0', border: open ? '#2a9a6a' : '#b0404a' },
    );
    this.gate.sign.material.needsUpdate = true;
    this.disposables.push(this.gate.sign.material.map);
    this.fences = this.fences.filter((f) => !f.gate);
    if (!open) this.fences.push({ x0: -2.7, z0: this.gate.z, x1: 2.7, z1: this.gate.z, gate: true });
  }

  // ── Scenery ──────────────────────────────────────────────────────────────

  freeSpot(r, minGap = 1.2) {
    const rng = this.rng;
    for (let k = 0; k < 40; k++) {
      const x = (rng() * 2 - 1) * (this.halfW - 2);
      const z = 12 - rng() * (this.depth + 8);
      if (x > PEN.x0 - 4 && x < PEN.x1 + 4 && z > PEN.z0 - 5 && z < PEN.z1 + 6) continue;
      if (Math.abs(x) < 4 && z < PEN.z0 && z > PEN.z0 - 14) continue;          // keep the pen's doorway clear
      let ok = true;
      for (const f of this.flats) if ((x - f.x) ** 2 + (z - f.z) ** 2 < (f.r + r) ** 2) { ok = false; break; }
      if (!ok) continue;
      for (const c of this.colliders) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r + minGap) ** 2) { ok = false; break; }
      if (ok) return { x, z };
    }
    return null;
  }

  buildScenery() {
    const R = this.realm;
    const rng = this.rng;
    const statics = new THREE.Group();
    const dynamics = [];

    for (const [kind, count] of R.props) {
      for (let i = 0; i < count; i++) {
        const prop = buildProp(kind, rng, R);
        const spot = this.freeSpot(Math.max(prop.r, 0.8));
        if (!spot) continue;
        prop.g.position.set(spot.x, this.heightAt(spot.x, spot.z) - 0.05, spot.z);
        prop.g.rotation.y = prop.g.rotation.y || rng() * Math.PI * 2;
        if (prop.g.userData.dynamic) dynamics.push(prop.g);
        else statics.add(prop.g);
        if (prop.r > 0) this.colliders.push({ x: spot.x, z: spot.z, r: prop.r });
      }
    }

    // Border: a thick ring of the realm's signature prop just outside the play area.
    const border = R.border;
    const ring = [];
    const W = this.halfW, D = this.depth;
    for (let z = 22; z > -D - 12; z -= 4.5) for (const s of [-1, 1]) ring.push([s * (W + 3 + rng() * 6), z], [s * (W + 10 + rng() * 8), z + 2]);
    for (let x = -W - 8; x <= W + 8; x += 4.5) ring.push([x, -D - 4 - rng() * 6], [x + 2, -D - 12 - rng() * 6], [x, 20 + rng() * 6], [x + 2, 28 + rng() * 6]);
    for (const [x, z] of ring) {
      const prop = buildProp(border, rng, R);
      if (prop.g.userData.dynamic) continue;
      prop.g.position.set(x, this.heightAt(x, z) - 0.1, z);
      prop.g.rotation.y = rng() * Math.PI * 2;
      prop.g.scale.multiplyScalar(1.1 + rng() * 0.5);
      statics.add(prop.g);
    }

    // Far mountains (not in space).
    if (!R.space) {
      const mcol = new THREE.Color(R.ground[1]).lerp(new THREE.Color(R.fog), 0.45).getStyle();
      const cap = R.id === 'tundra' || R.id === 'pinewood' || R.id === 'bamboo';
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const d = 170 + rng() * 60;
        const h = 40 + rng() * 50;
        const x = Math.cos(a) * d, z = Math.sin(a) * d - this.depth / 2;
        part(statics, G.cone5, M(mcol), x, h / 2 - 5, z, 30 + rng() * 25, h, 30 + rng() * 25, 0, rng() * 3, 0);
        if (cap) part(statics, G.cone5, M('#ffffff'), x, h - 5 - h * 0.12, z, 9, h * 0.26, 9, 0, rng() * 3, 0);
      }
    }

    this.group.add(mergeStatic(statics));
    for (const d of dynamics) {
      this.group.add(d);
      const f = d.userData.float;
      if (f) {
        d.position.y += f.base;
        const y0 = d.position.y;
        this.animated.push((dt, t) => { d.rotation.y += f.spin * dt; d.rotation.x += f.spin * 0.5 * dt; d.position.y = y0 + Math.sin(t * 0.6 + f.bob) * 0.8; });
      }
    }

    // Instanced ground scatter
    for (const [kind, count, palette] of R.decor) {
      const meshes = buildDecor(kind, count, palette, rng, () => {
        const x = (rng() * 2 - 1) * (this.halfW + 6);
        const z = 16 - rng() * (this.depth + 22);
        if (x > PEN.x0 && x < PEN.x1 && z > PEN.z0 && z < PEN.z1 && kind !== 'tuft' && kind !== 'flower') return null;
        return { x, y: this.heightAt(x, z), z };
      });
      for (const m of meshes) { this.group.add(m); this.disposables.push(m.material); }
    }
  }

  // ── Collision ────────────────────────────────────────────────────────────

  collide(p, radius, isGiant = false) {
    for (const c of this.colliders) {
      if (c.r <= 0) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      const min = c.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    if (!isGiant) {
      for (const f of this.fences) {
        const ex = f.x1 - f.x0, ez = f.z1 - f.z0;
        const len2 = ex * ex + ez * ez;
        let t = ((p.x - f.x0) * ex + (p.z - f.z0) * ez) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = f.x0 + ex * t, cz = f.z0 + ez * t;
        const dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        const min = radius + 0.15;
        if (d2 < min * min) {
          const d = Math.sqrt(d2) || 1e-4;
          const nx = d2 > 1e-8 ? dx / d : -ez / Math.sqrt(len2);
          const nz = d2 > 1e-8 ? dz / d : ex / Math.sqrt(len2);
          p.x = cx + nx * min;
          p.z = cz + nz * min;
        }
      }
    }
    p.x = Math.max(-this.halfW, Math.min(this.halfW, p.x));
    p.z = Math.max(-this.depth, Math.min(15, p.z));
    return p;
  }

  nearGate(p) {
    if (!this.gate) return false;
    return Math.abs(p.x) < 2.6 && Math.abs(p.z - this.gate.z) < 1.2;
  }

  // ── Per frame ────────────────────────────────────────────────────────────

  update(dt, t, fx, playerPos) {
    for (const f of this.animated) f(dt, t);
    this.stallIcons.forEach((s, i) => { s.position.y = 4.0 + Math.sin(t * 2 + i) * 0.15; });
    this.hatchSign.position.y = 2.6 + Math.sin(t * 2.5) * 0.15;
    for (const nest of this.nests) {
      if (nest.egg) {
        if (nest.pop < 1) {
          nest.pop = Math.min(1, nest.pop + dt * 3);
          const k = nest.pop;
          nest.egg.scale.setScalar(0.38 * (k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15));
        }
        nest.egg.rotation.z = Math.sin(t * 1.5 + nest.i) * 0.06;
        nest.beam.material.opacity = 0.14 + Math.sin(t * 2 + nest.i) * 0.05;
        if (fx && nest.rarity >= 3 && Math.random() < dt * (nest.rarity >= 4 ? 6 : 2.5)) {
          fx.sparkle(nest.egg.position.clone().add(new THREE.Vector3(0, 0.5, 0)), eggColor(nest.rarity), 1, 0.5);
        }
      }
    }
    // Ambience
    if (fx && playerPos) {
      this.ambientT -= dt;
      const id = this.realm.id;
      if (this.ambientT <= 0) {
        this.ambientT = 0.08;
        const p = new THREE.Vector3(playerPos.x + (Math.random() - 0.5) * 30, 0, playerPos.z + (Math.random() - 0.5) * 30);
        p.y = this.heightAt(p.x, p.z) + 0.3 + Math.random() * 2;
        if (id === 'volcano') fx.ember(p, Math.random() < 0.5 ? '#ff8a3a' : '#ffc23f');
        else if (id === 'lantern' || id === 'marsh') { if (Math.random() < 0.5) fx.ember(p, '#fff38a'); }
        else if (id === 'crystal' || id === 'nebula') { if (Math.random() < 0.5) fx.ember(p, Math.random() < 0.5 ? '#6af0ff' : '#ff8af0'); }
        else if (id === 'candy' || id === 'bamboo') { if (Math.random() < 0.3) fx.ember(p, id === 'candy' ? '#ffffff' : '#ffc0d8'); }
        else if (id === 'tundra') { p.y += 4; fx.ember(p, '#ffffff'); }
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.userData && o.userData.merged) o.geometry.dispose();
      if (o.isSprite) { o.material.map && o.material.map.dispose(); o.material.dispose(); }
    });
    for (const d of this.disposables) d.dispose && d.dispose();
  }
}

function GOLD() { return M('#ffcf3f', { emissive: '#ffb02e', ei: 0.35 }); }
