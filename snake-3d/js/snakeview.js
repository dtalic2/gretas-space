// ---------- What a snake looks like ----------
//
// One SnakeView per snake in the world. It reads the snake's numbers every
// frame (where each bead is, how big, which way it faces) and poses a body
// made of one InstancedMesh, a head, and whatever extras its skin has.
//
// Skins come in two kinds (see skins.js). Pattern skins only change the
// colours and texture of the round beads. Shape skins swap the beads for
// something else entirely (metal blocks, donuts) and add parts to the head:
// a horn and mane, wings, antennae, a ghost's sheet.
//
// Everything is modelled in "unit" sizes (a bead of radius 1, a head of
// radius 1, facing +Z) and scaled to the snake's real size each frame, so a
// level 40 dragon and a level 1 dragon share all the same geometry.

import * as THREE from 'three';
import { segRadius, headRadius } from './world.js';
import { RIVAL_COLOURS } from './skins.js';
import { mulberry32 } from './rng.js';

const CAP = 184;            // most beads a body can draw
const tmpC = new THREE.Color();
const tmpC2 = new THREE.Color();

// ===================================================================== kit
// Shared geometry, textures and label pictures, made once.

export class Kit {
  constructor(){
    // A bead is a sphere whose poles point along the body, so a texture's
    // u runs round the snake and v runs head-to-tail along each bead.
    this.bead = new THREE.SphereGeometry(1, 18, 12).rotateX(Math.PI / 2);
    this.ball = new THREE.SphereGeometry(1, 16, 12);
    this.block = new THREE.BoxGeometry(1.7, 1.45, 1.3);
    this.dough = new THREE.TorusGeometry(0.8, 0.42, 10, 22).rotateX(Math.PI / 2);
    this.icing = new THREE.TorusGeometry(0.8, 0.4, 8, 22).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.17, 0);
    this.sprinkles = makeSprinkles();
    this.spike = new THREE.ConeGeometry(0.32, 0.95, 5).translate(0, 0.45, 0);
    this.eyes = makeEyes();
    this.eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 });
    this.textures = new Map();
    this.labels = new Map();
  }

  texture(kind, a, b){
    const key = `${kind}|${a}|${b}`;
    if (!this.textures.has(key)) this.textures.set(key, paintTexture(kind, a, b));
    return this.textures.get(key);
  }

  /** "Lv 12" pill. style: food | even | danger | you. */
  label(level, style, name){
    const key = `${level}|${style}|${name || ''}`;
    let tex = this.labels.get(key);
    if (!tex){
      tex = paintLabel(level, style, name);
      this.labels.set(key, tex);
      if (this.labels.size > 400){
        const first = this.labels.keys().next().value;
        this.labels.get(first).dispose();
        this.labels.delete(first);
      }
    }
    return tex;
  }
}

/** Two eyes (whites, pupils, sparkle) merged into one mesh with vertex colours. */
function makeEyes(){
  const parts = [];
  const add = (geo, color, x, y, z, sx, sy, sz) => {
    const g = geo.clone();
    g.scale(sx, sy, sz);
    g.translate(x, y, z);
    parts.push({ g, color: new THREE.Color(color) });
  };
  const sph = new THREE.SphereGeometry(1, 14, 10);
  for (const s of [-1, 1]){
    add(sph, 0xffffff, s * 0.42, 0.48, 0.58, 0.34, 0.34, 0.34);
    add(sph, 0x14161c, s * 0.45, 0.6, 0.8, 0.18, 0.2, 0.16);
    add(sph, 0xffffff, s * 0.4, 0.74, 0.84, 0.065, 0.065, 0.065);
  }
  return mergeColoured(parts);
}

function makeSprinkles(){
  const parts = [];
  const rand = mulberry32(7);
  const box = new THREE.BoxGeometry(0.06, 0.05, 0.22);
  const cols = [0xff4d6d, 0xffd43b, 0x4dabf7, 0x69db7c, 0xffffff, 0xb197fc];
  for (let i = 0; i < 16; i++){
    const g = box.clone();
    g.rotateY(rand() * Math.PI);
    const a = rand() * Math.PI * 2, d = 0.62 + rand() * 0.36;
    g.translate(Math.cos(a) * d, 0.42, Math.sin(a) * d);
    parts.push({ g, color: new THREE.Color(cols[i % cols.length]) });
  }
  return mergeColoured(parts);
}

/** Glue several geometries into one, painting each a flat vertex colour. */
function mergeColoured(parts){
  let vCount = 0, iCount = 0;
  for (const p of parts){
    vCount += p.g.attributes.position.count;
    iCount += p.g.index ? p.g.index.count : p.g.attributes.position.count;
  }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), col = new Float32Array(vCount * 3);
  const idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  for (const p of parts){
    const g = p.g.index ? p.g : p.g.toNonIndexed();
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    for (let i = 0; i < n; i++){ col[(vo + i) * 3] = p.color.r; col[(vo + i) * 3 + 1] = p.color.g; col[(vo + i) * 3 + 2] = p.color.b; }
    if (g.index){ for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo; }
    else { for (let i = 0; i < n; i++) idx[io++] = vo + i; }
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

/**
 * Canvas textures for pattern skins. 256 wide (round the body) × 128 tall
 * (along one bead). `glow` skins also get an emissive map with just the
 * glowing parts, so the cracks and stars light up in the dark.
 */
function paintTexture(kind, a, b){
  const W = 256, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  const A = css(a), B = css(b);
  const rand = mulberry32(kind.length * 977 + (a & 0xffff));
  g.fillStyle = A; g.fillRect(0, 0, W, H);

  const wrap = (fn) => { for (const ox of [-W, 0, W]) fn(ox); };

  switch (kind){
    case 'spots': {
      g.fillStyle = B;
      for (let i = 0; i < 6; i++){
        const x = rand() * W, y = 22 + rand() * 84, r = 13 + rand() * 9;
        wrap((ox) => { g.beginPath(); g.arc(x + ox, y, r, 0, 7); g.fill(); });
      }
      break;
    }
    case 'checker': {
      g.fillStyle = B;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) g.fillRect(i * 32, j * 64, 32, 64);
      break;
    }
    case 'tiger':
    case 'zebra': {
      g.fillStyle = B;
      const bands = kind === 'tiger' ? 3 : 5;
      for (let k = 0; k < bands; k++){
        const y0 = (k + 0.5) * (H / bands);
        const th = kind === 'tiger' ? 9 : 6;
        g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, y0 - th * (0.6 + 0.6 * Math.sin(x * 0.05 + k)) + Math.sin(x * 0.11 + k * 2) * 6);
        for (let x = W; x >= 0; x -= 8) g.lineTo(x, y0 + th * (0.6 + 0.6 * Math.cos(x * 0.04 + k)) + Math.sin(x * 0.11 + k * 2) * 6);
        g.closePath(); g.fill();
      }
      break;
    }
    case 'diamond': {
      for (let i = 0; i < 4; i++){
        const cx = i * 64 + 32;
        g.fillStyle = B;
        g.beginPath(); g.moveTo(cx, 6); g.lineTo(cx + 30, 64); g.lineTo(cx, 122); g.lineTo(cx - 30, 64); g.closePath(); g.fill();
        g.fillStyle = css(0xe9c98f);
        g.beginPath(); g.moveTo(cx, 30); g.lineTo(cx + 15, 64); g.lineTo(cx, 98); g.lineTo(cx - 15, 64); g.closePath(); g.fill();
      }
      break;
    }
    case 'swirl': {
      g.fillStyle = B;
      for (let k = -4; k < 12; k++){
        g.beginPath();
        g.moveTo(k * 32, 0); g.lineTo(k * 32 + 16, 0); g.lineTo(k * 32 + 16 + 48, H); g.lineTo(k * 32 + 48, H);
        g.closePath(); g.fill();
      }
      break;
    }
    case 'scales': {
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3;
      for (let row = 0; row < 5; row++){
        for (let col = 0; col < 9; col++){
          const x = col * 32 + (row % 2) * 16, y = row * 28 + 6;
          g.beginPath(); g.arc(x, y, 16, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
        }
      }
      g.fillStyle = B; g.globalAlpha = 0.5; g.fillRect(0, 54, W, 20); g.globalAlpha = 1;
      break;
    }
    case 'cracks': {
      for (const ctx of [g, ge]){
        ctx.strokeStyle = B; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.shadowColor = B; ctx.shadowBlur = ctx === g ? 8 : 12;
      }
      const r2 = mulberry32(99);
      for (let i = 0; i < 9; i++){
        let x = r2() * W, y = r2() * H;
        const pts = [[x, y]];
        for (let k = 0; k < 7; k++){ x += (r2() - 0.5) * 50; y += (r2() - 0.5) * 34; pts.push([x, y]); }
        for (const ctx of [g, ge]){
          wrap((ox) => { ctx.beginPath(); pts.forEach(([px, py], k) => (k ? ctx.lineTo(px + ox, py) : ctx.moveTo(px + ox, py))); ctx.stroke(); });
        }
      }
      break;
    }
    case 'stars': {
      const neb = [[0x6b2fd6, 70], [0x2f6bd6, 60], [0xd62f9a, 44]];
      for (let i = 0; i < 7; i++){
        const [col, r] = neb[i % neb.length];
        const x = rand() * W, y = rand() * H;
        wrap((ox) => {
          const grd = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
          grd.addColorStop(0, css(col) + 'aa'); grd.addColorStop(1, css(col) + '00');
          g.fillStyle = grd; g.fillRect(x + ox - r, y - r, r * 2, r * 2);
        });
      }
      for (let i = 0; i < 70; i++){
        const x = rand() * W, y = rand() * H, r = rand() < 0.1 ? 2.4 : 1 + rand();
        for (const ctx of [g, ge]){ ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
      }
      break;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  const glow = new THREE.CanvasTexture(e);
  glow.colorSpace = THREE.SRGBColorSpace;
  glow.wrapS = THREE.RepeatWrapping;
  return { map: tex, glow };
}

const LABEL_STYLE = {
  food:   { bg: '#2fbf6b', fg: '#fff' },
  even:   { bg: '#f2a516', fg: '#fff' },
  danger: { bg: '#e8364a', fg: '#fff' },
  you:    { bg: '#ffffff', fg: '#16202e' },
};

function paintLabel(level, style, name){
  const W = 256, H = name ? 120 : 76;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const st = LABEL_STYLE[style];
  const top = name ? 44 : 0;
  if (name){
    g.font = '800 30px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = 'rgba(10,20,30,.75)';
    g.strokeText(name, W / 2, 22);
    g.fillStyle = '#fff';
    g.fillText(name, W / 2, 22);
  }
  const text = String(level);
  g.font = '900 44px system-ui, -apple-system, sans-serif';
  const tw = g.measureText(text).width;
  g.font = '800 24px system-ui, -apple-system, sans-serif';
  const lw = g.measureText('Lv').width;
  const pw = tw + lw + 44, ph = 64, px = (W - pw) / 2, py = top + 6;
  g.fillStyle = 'rgba(0,0,0,.25)';
  roundRect(g, px, py + 4, pw, ph, 32); g.fill();
  g.fillStyle = st.bg;
  roundRect(g, px, py, pw, ph, 32); g.fill();
  g.fillStyle = st.fg; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = '800 24px system-ui, -apple-system, sans-serif';
  g.fillText('Lv', px + 18, py + ph / 2 + 3);
  g.font = '900 44px system-ui, -apple-system, sans-serif';
  g.fillText(text, px + 18 + lw + 6, py + ph / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { aspect: W / H };
  return tex;
}

function roundRect(g, x, y, w, h, r){
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// ===================================================================== looks
// Everything about a snake's appearance, from its skin (or, for rivals, a
// random plain colour scheme).

function rivalLook(look){
  const [a, b] = RIVAL_COLOURS[look % RIVAL_COLOURS.length];
  const pattern = ['solid', 'stripes', 'rings'][(look >> 4) % 3];
  return { id: 'rival', kind: 'pattern', pattern, a, b, every: 2 };
}

// ===================================================================== view

export class SnakeView {
  /**
   * @param {Kit} kit
   * @param {THREE.Object3D} parent
   * @param {object} snake   a World snake (or a stand-in with the same fields)
   * @param {object|null} skin  a skin from skins.js; null = rival look
   */
  constructor(kit, parent, snake, skin, { labels = true, shadows = true } = {}){
    this.kit = kit;
    this.snake = snake;
    this.skin = skin || rivalLook(snake.look);
    this.shape = this.skin.kind === 'shape' ? this.skin.shape : 'beads';
    this.group = new THREE.Group();
    parent.add(this.group);
    this.extras = [];
    this.dyingT = 0;
    this.lastN = -1;
    this.labelKey = '';
    this.shadows = shadows;
    this.t = 0;

    this._buildBody();
    this._buildHead();
    if (labels){
      this.labelMat = new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true });
      this.label = new THREE.Sprite(this.labelMat);
      this.label.renderOrder = 10;
      this.label.center.set(0.5, 0);
      this.group.add(this.label);
    }
    if (kit.env){
      this.group.traverse((o) => {
        if (o.material && o.material.metalness > 0.2){ o.material.envMap = kit.env; o.material.needsUpdate = true; }
      });
    }
    this.phase = (snake.id * 0.618) % 1;
  }

  // ------------------------------------------------------------------ body
  _buildBody(){
    const k = this.kit, sk = this.skin;
    let geo = k.bead;
    let mat;
    const std = { roughness: 0.42, metalness: 0.04 };

    switch (this.shape){
      case 'robot':
        geo = k.block;
        mat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.7 });
        break;
      case 'donut':
        geo = k.dough;
        mat = new THREE.MeshStandardMaterial({ color: sk.a, roughness: 0.7 });
        break;
      case 'bee':
        mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
        break;
      case 'dragon': {
        const t = k.texture('scales', sk.a, sk.b);
        mat = new THREE.MeshStandardMaterial({ ...std, map: t.map, roughness: 0.5 });
        break;
      }
      case 'ghost':
        mat = new THREE.MeshStandardMaterial({
          roughness: 0.25, transparent: true, opacity: 0.5, depthWrite: false,
          emissive: 0x8fa8ff, emissiveIntensity: 0.35,
        });
        break;
      case 'unicorn':
        mat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.08 });
        break;
      default:
        if (sk.pattern === 'texture'){
          const t = k.texture(sk.tex, sk.a, sk.b);
          mat = new THREE.MeshStandardMaterial({ ...std, map: t.map });
          if (sk.glow){
            mat.emissive = new THREE.Color(0xffffff);
            mat.emissiveMap = t.glow;
            mat.emissiveIntensity = 0.9;
          }
        } else {
          mat = new THREE.MeshStandardMaterial(std);
        }
    }

    this.bodyMat = mat;
    this.body = this._instanced(geo, mat);
    this.body.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
    this.body.castShadow = this.shadows && this.shape !== 'ghost';

    if (this.shape === 'donut'){
      this.icing = this._instanced(k.icing, new THREE.MeshStandardMaterial({ roughness: 0.35 }));
      this.icing.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3).fill(1), 3);
      this.sprink = this._instanced(k.sprinkles, k.eyeMat);
    }
    if (this.shape === 'dragon'){
      this.spikes = this._instanced(k.spike, new THREE.MeshStandardMaterial({ color: sk.b, roughness: 0.4, metalness: 0.2 }));
    }
  }

  _instanced(geo, mat){
    const m = new THREE.InstancedMesh(geo, mat, CAP);
    m.frustumCulled = false;
    m.count = 0;
    m.castShadow = this.shadows;
    this.group.add(m);
    return m;
  }

  // ------------------------------------------------------------------ head
  _buildHead(){
    const k = this.kit, sk = this.skin;
    const head = new THREE.Group();
    this.head = head;
    this.group.add(head);
    this.parts = {};
    const P = this.parts;
    const add = (geo, mat, x, y, z, sx, sy, sz, parent = head) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy ?? sx, sz ?? sx);
      m.castShadow = this.shadows && this.shape !== 'ghost';
      parent.add(m);
      return m;
    };
    const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.4, ...o });
    const eyes = () => add(k.eyes, k.eyeMat, 0, 0, 0, 1);

    switch (this.shape){
      case 'robot': {
        const metal = mat({ color: sk.a, metalness: 0.75, roughness: 0.3 });
        add(new THREE.BoxGeometry(1.9, 1.5, 2.0), metal, 0, 0.05, 0, 1);
        const visor = mat({ color: 0x0b1a24, emissive: 0x38e8ff, emissiveIntensity: 1.6 });
        add(new THREE.BoxGeometry(1.55, 0.1, 0.55), visor, 0, 0.82, 0.55, 1);
        add(new THREE.BoxGeometry(1.55, 0.5, 0.08), visor, 0, 0.35, 1.02, 1);
        add(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), metal, 0, 1.2, -0.4, 1);
        P.bulb = add(k.ball, mat({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 1.5 }), 0, 1.7, -0.4, 0.2);
        const bolt = mat({ color: sk.b, metalness: 0.5 });
        for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12).rotateZ(Math.PI / 2), bolt, s * 1.0, 0.1, 0, 1);
        break;
      }
      case 'donut': {
        add(k.dough, mat({ color: sk.a, roughness: 0.7 }), 0, -0.1, 0, 1.25);
        add(k.icing, mat({ color: sk.b, roughness: 0.35 }), 0, -0.1, 0, 1.25);
        add(k.sprinkles, k.eyeMat, 0, -0.1, 0, 1.25);
        const e = eyes(); e.position.set(0, 0.05, 0.25); e.scale.setScalar(0.95);
        break;
      }
      case 'bee': {
        add(k.ball, mat({ color: sk.b, roughness: 0.8 }), 0, 0, 0, 1, 0.88, 1.1);
        eyes();
        const black = mat({ color: 0x15130f });
        for (const s of [-1, 1]){
          const ant = add(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6).translate(0, 0.45, 0), black, s * 0.3, 0.7, 0.35, 1);
          ant.rotation.set(0.55, 0, -s * 0.35);
          add(k.ball, black, s * 0.6, 1.45, 0.85, 0.13);
        }
        const wingMat = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.6, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
        const wingGeo = new THREE.CircleGeometry(1, 20).scale(0.55, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.9);
        P.wings = [];
        for (const s of [-1, 1]){
          const pivot = new THREE.Group();
          pivot.position.set(s * 0.45, 0.85, -0.3);
          head.add(pivot);
          const w = add(wingGeo, wingMat, 0, 0, 0, 1, 1, 1, pivot);
          w.rotation.y = s * 0.6;
          w.castShadow = false;
          P.wings.push({ pivot, s });
        }
        break;
      }
      case 'dragon': {
        const t = k.texture('scales', sk.a, sk.b);
        const skin = mat({ map: t.map, roughness: 0.5 });
        add(k.bead, skin, 0, 0, 0.05, 1, 0.84, 1.3);
        add(k.ball, mat({ color: sk.a }), 0, -0.12, 0.95, 0.62, 0.48, 0.6);
        eyes();
        const horn = mat({ color: sk.b, metalness: 0.3, roughness: 0.35 });
        for (const s of [-1, 1]){
          const h = add(new THREE.ConeGeometry(0.17, 0.95, 8).translate(0, 0.47, 0), horn, s * 0.45, 0.6, -0.35, 1);
          h.rotation.set(-0.9, 0, -s * 0.25);
          add(k.ball, mat({ color: 0x1a1a1a }), s * 0.18, 0.02, 1.48, 0.07);
        }
        const wingMat = mat({ color: 0x1f7a3b, side: THREE.DoubleSide, roughness: 0.6 });
        const shape = new THREE.Shape();
        shape.moveTo(0, 0); shape.lineTo(1.9, 0.7); shape.lineTo(1.6, 0.05); shape.lineTo(2.1, -0.35);
        shape.lineTo(1.3, -0.35); shape.lineTo(1.5, -0.8); shape.lineTo(0.6, -0.5); shape.lineTo(0, -0.4);
        const wingGeo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
        P.wings = [];
        for (const s of [-1, 1]){
          const pivot = new THREE.Group();
          pivot.position.set(s * 0.55, 0.45, -1.1);
          head.add(pivot);
          const w = add(wingGeo, wingMat, 0, 0, 0, 1, 1, 1, pivot);
          if (s < 0) w.scale.x = -1;
          P.wings.push({ pivot, s });
        }
        break;
      }
      case 'ghost': {
        const ghost = new THREE.MeshStandardMaterial({
          color: sk.a, roughness: 0.25, transparent: true, opacity: 0.72, depthWrite: false,
          emissive: 0xa9bcff, emissiveIntensity: 0.4, side: THREE.DoubleSide,
        });
        add(makeGhostSheet(), ghost, 0, 0, 0, 1);
        const black = mat({ color: 0x11131c, roughness: 0.2 });
        for (const s of [-1, 1]) add(k.ball, black, s * 0.36, 0.62, 0.72, 0.17, 0.26, 0.12);
        P.mouth = add(k.ball, black, 0, 0.22, 0.92, 0.14, 0.18, 0.08);
        break;
      }
      case 'unicorn': {
        const white = mat({ color: 0xffffff, roughness: 0.35 });
        add(k.ball, white, 0, 0, 0, 1, 0.9, 1.15);
        add(k.ball, mat({ color: 0xffd6ec }), 0, -0.2, 0.95, 0.55, 0.42, 0.5);
        eyes();
        for (const s of [-1, 1]) add(k.ball, mat({ color: 0xff9fcf }), s * 0.62, 0.05, 0.7, 0.2, 0.12, 0.12);
        const gold = mat({ color: 0xffcf3f, metalness: 0.6, roughness: 0.25, emissive: 0x6b4a00, emissiveIntensity: 0.4 });
        const horn = new THREE.Group();
        horn.position.set(0, 0.8, 0.45);
        horn.rotation.x = 0.55;
        head.add(horn);
        add(new THREE.ConeGeometry(0.2, 1.35, 14).translate(0, 0.67, 0), gold, 0, 0, 0, 1, 1, 1, horn);
        for (let i = 0; i < 4; i++){
          const ring = add(new THREE.TorusGeometry(0.17 - i * 0.035, 0.035, 6, 14).rotateX(Math.PI / 2), gold, 0, 0.18 + i * 0.27, 0, 1, 1, 1, horn);
          ring.rotation.z = 0.35;
        }
        for (const s of [-1, 1]){
          const ear = add(new THREE.ConeGeometry(0.17, 0.42, 8).translate(0, 0.2, 0), white, s * 0.48, 0.72, -0.15, 1);
          ear.rotation.z = -s * 0.3;
        }
        const mane = [0xff6fb5, 0xff9f43, 0xffe14d, 0x6be37a, 0x4dd6ff, 0x7c8cff, 0xc77dff];
        mane.forEach((col, i) => {
          const f = i / (mane.length - 1);
          add(k.ball, mat({ color: col, roughness: 0.6 }), 0, 0.9 - f * 0.55, 0.05 - f * 1.15, 0.3 - f * 0.06);
        });
        break;
      }
      default: {
        this.headMat = this.bodyMat.clone();
        this.headMat.color = new THREE.Color(this.skin.pattern === 'texture' || this.skin.pattern === 'rainbow' ? 0xffffff : this.skin.a);
        add(k.bead, this.headMat, 0, 0, 0, 1, 0.86, 1.14);
        eyes();
      }
    }

    // Tail pieces sit on the last bead.
    if (this.shape === 'bee'){
      this.tail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.75), mat({ color: 0x15130f }));
    } else if (this.shape === 'dragon'){
      this.tail = new THREE.Mesh(new THREE.OctahedronGeometry(0.9).scale(0.9, 0.25, 1.1).translate(0, 0, -0.95), mat({ color: sk.b, metalness: 0.3 }));
    } else if (this.shape === 'unicorn'){
      this.tail = new THREE.Group();
      [0xff6fb5, 0xffe14d, 0x4dd6ff, 0xc77dff, 0x6be37a].forEach((col, i) => {
        const m = new THREE.Mesh(this.kit.ball, mat({ color: col, roughness: 0.6 }));
        const a = (i - 2) * 0.35;
        m.position.set(Math.sin(a) * 0.7, 0.2, -0.9 - Math.cos(a) * 0.5);
        m.scale.set(0.32, 0.32, 0.7);
        m.rotation.y = a;
        this.tail.add(m);
      });
    }
    if (this.tail){
      this.tail.traverse((o) => { o.castShadow = this.shadows; });
      this.group.add(this.tail);
    }
  }

  // ------------------------------------------------------------------ colours
  _paint(i, n, t, out){
    const sk = this.skin;
    const shade = i % 2 ? 1 : 0.9;
    switch (this.shape){
      case 'robot':
        out.setHex(i % 4 === 0 ? sk.b : sk.a);
        return;
      case 'donut':
        out.setHex(0xffffff).multiplyScalar(shade);
        return;
      case 'bee':
        out.setHex(Math.floor(i / 2) % 2 ? sk.b : sk.a);
        return;
      case 'dragon':
        out.setRGB(shade, shade, shade);
        return;
      case 'ghost':
        out.setHex(sk.a).lerp(tmpC2.setHex(sk.b), i / n);
        return;
      case 'unicorn':
        out.setHSL(((i * 0.055 + t * 0.06) % 1 + 1) % 1, 0.95, 0.7);
        return;
    }
    switch (sk.pattern){
      case 'solid': out.setHex(sk.a).multiplyScalar(i % 2 ? 1 : 0.88); return;
      case 'stripes': out.setHex(Math.floor(i / (sk.every || 2)) % 2 ? sk.b : sk.a); return;
      case 'rings': out.setHex(i % 3 === 2 ? sk.b : sk.a); return;
      case 'fade': out.setHex(sk.a).lerp(tmpC2.setHex(sk.b), i / n); return;
      case 'rainbow': out.setHSL(((i * 0.045 - t * 0.35) % 1 + 1) % 1, 0.85, 0.56); return;
      default: out.setRGB(shade, shade, shade);
    }
  }

  get animatedColours(){
    return this.shape === 'unicorn' || this.skin.pattern === 'rainbow';
  }

  // ------------------------------------------------------------------ pose
  /**
   * Pose this view from its snake.
   * @param {number} t      seconds since start, for animation
   * @param {number} dt
   * @param {object|null} hero   whose level decides label colours
   * @param {number} zoom   label size factor
   */
  sync(t, dt, hero, zoom = 1){
    const s = this.snake;
    this.t = t;
    const n = s.sx.length;

    // Eaten: shrink away, then hide.
    let fade = 1;
    if (!s.alive){
      this.dyingT += dt;
      fade = Math.max(0, 1 - this.dyingT / 0.35);
      if (fade <= 0){ this.group.visible = false; return; }
    }
    // Just spawned: blink.
    // Each snake blinks on its own beat, and is shown more than hidden.
    const blink = s.protect > 0 && s.alive && ((t * 7 + this.phase) % 1) < 0.35;
    this.body.visible = !blink;
    this.head.visible = !blink;
    if (this.icing){ this.icing.visible = !blink; this.sprink.visible = !blink; }
    if (this.spikes) this.spikes.visible = !blink;
    if (this.tail) this.tail.visible = !blink;

    const ghost = this.shape === 'ghost';
    const float = ghost ? 1.0 : 0;
    const arr = this.body.instanceMatrix.array;
    const count = Math.min(n - 1, CAP);
    const slither = Math.min(1, s.boosting ? 1 : 0.6);

    for (let k = 0; k < count; k++){
      const i = k + 1;
      const r = segRadius(s, i) * fade * (ghost ? 1 - 0.45 * (i / n) : 1);
      const dx = s.sx[i - 1] - s.sx[i], dz = s.sz[i - 1] - s.sz[i];
      const yaw = Math.atan2(dx, dz);
      let y = r * 0.92;
      if (ghost) y += float + Math.sin(t * 3 - i * 0.35) * 0.28;
      else y += Math.abs(Math.sin(t * 9 * slither - i * 0.55)) * 0.04 * r;
      writeMatrix(arr, k * 16, s.sx[i], y, s.sz[i], yaw, r, r, r);
    }
    this.body.count = count;
    this.body.instanceMatrix.needsUpdate = true;

    if (this.icing){
      this.icing.instanceMatrix.array.set(arr.subarray(0, count * 16));
      this.sprink.instanceMatrix.array.set(arr.subarray(0, count * 16));
      this.icing.count = this.sprink.count = count;
      this.icing.instanceMatrix.needsUpdate = this.sprink.instanceMatrix.needsUpdate = true;
    }
    if (this.spikes){
      const sa = this.spikes.instanceMatrix.array;
      for (let k = 0; k < count; k++){
        const i = k + 1;
        const r = segRadius(s, i) * fade;
        const dx = s.sx[i - 1] - s.sx[i], dz = s.sz[i - 1] - s.sz[i];
        writeMatrix(sa, k * 16, s.sx[i], r * 1.72, s.sz[i], Math.atan2(dx, dz), r, r, r);
      }
      this.spikes.count = count;
      this.spikes.instanceMatrix.needsUpdate = true;
    }

    // Colours change when the body grows, or every frame for animated skins.
    if (n !== this.lastN || this.animatedColours){
      this.lastN = n;
      const ca = this.body.instanceColor.array;
      const frost = this.icing ? this.icing.instanceColor.array : null;
      const frostCols = [this.skin.b, 0x6b3a1e, 0x8ff0d2, 0xfff1d6, 0x8cc8ff];
      for (let k = 0; k < count; k++){
        this._paint(k + 1, n, t, tmpC);
        ca[k * 3] = tmpC.r; ca[k * 3 + 1] = tmpC.g; ca[k * 3 + 2] = tmpC.b;
        if (frost){
          tmpC.setHex(frostCols[k % frostCols.length]);
          frost[k * 3] = tmpC.r; frost[k * 3 + 1] = tmpC.g; frost[k * 3 + 2] = tmpC.b;
        }
      }
      this.body.instanceColor.needsUpdate = true;
      if (frost) this.icing.instanceColor.needsUpdate = true;
    }

    // Head.
    const hr = headRadius(s) * fade;
    let hy = hr * 0.86;
    if (ghost) hy += float + Math.sin(t * 3) * 0.28;
    this.head.position.set(s.x, hy, s.z);
    this.head.rotation.y = Math.PI / 2 - s.angle;
    this.head.scale.setScalar(Math.max(0.001, hr));
    this._animateHead(t, s);

    // Tail piece.
    if (this.tail && n > 2){
      const i = n - 1;
      const r = segRadius(s, i) * fade;
      const dx = s.sx[i - 1] - s.sx[i], dz = s.sz[i - 1] - s.sz[i];
      this.tail.position.set(s.sx[i], r * 0.92, s.sz[i]);
      this.tail.rotation.y = Math.atan2(dx, dz);
      this.tail.scale.setScalar(Math.max(0.001, r * 1.3));
    }

    // Label.
    if (this.label){
      const style = s.hero ? 'you' : !hero ? 'food' : s.level < hero.level ? 'food' : s.level === hero.level ? 'even' : 'danger';
      const name = s.hero ? (s.name === 'You' ? 'You' : s.name) : s.boss ? '👑 ' + s.name : null;
      const key = `${s.level}|${style}|${name}`;
      if (key !== this.labelKey){
        this.labelKey = key;
        this.labelMat.map = this.kit.label(s.level, style, name);
        this.labelMat.needsUpdate = true;
      }
      const tex = this.labelMat.map;
      const h = (name ? 2.5 : 1.6) * zoom;
      this.label.scale.set(h * tex.userData.aspect, h, 1);
      this.label.position.set(s.x, hy + hr + 0.9 + (ghost ? 0.3 : 0), s.z);
      this.label.visible = s.alive;
    }
  }

  _animateHead(t, s){
    const P = this.parts;
    if (P.bulb) P.bulb.material.emissiveIntensity = Math.floor(t * 2.5) % 2 ? 2.2 : 0.2;
    if (P.wings){
      const fast = this.shape === 'bee';
      for (const w of P.wings){
        const a = fast ? Math.sin(t * 46) * 0.55 : Math.sin(t * (s.boosting ? 9 : 4)) * 0.5;
        w.pivot.rotation.z = w.s * (a + (fast ? 0.35 : 0.15));
      }
    }
    if (P.mouth) P.mouth.scale.y = 0.18 + Math.abs(Math.sin(t * 2.2)) * 0.1;
  }

  /** World-space spot at the tip of the tail, for sparkle trails. */
  tailPoint(){
    const s = this.snake, i = s.sx.length - 1;
    return { x: s.sx[i], z: s.sz[i], r: segRadius(s, i) };
  }

  dispose(){
    this.group.parent && this.group.parent.remove(this.group);
    this.group.traverse((o) => {
      if (o.isMesh && o.material && o.material !== this.kit.eyeMat){
        if (o.material.dispose) o.material.dispose();
      }
      if (o.isSprite) o.material.dispose();
    });
  }
}

/** Column-major matrix: translate × rotateY(yaw) × scale. */
function writeMatrix(a, o, x, y, z, yaw, sx, sy, sz){
  const c = Math.cos(yaw), s = Math.sin(yaw);
  a[o] = c * sx;     a[o + 1] = 0;  a[o + 2] = -s * sx; a[o + 3] = 0;
  a[o + 4] = 0;      a[o + 5] = sy; a[o + 6] = 0;       a[o + 7] = 0;
  a[o + 8] = s * sz; a[o + 9] = 0;  a[o + 10] = c * sz; a[o + 11] = 0;
  a[o + 12] = x;     a[o + 13] = y; a[o + 14] = z;      a[o + 15] = 1;
}

/** A ghost's sheet: a dome that drops into a skirt with a wavy hem. */
function makeGhostSheet(){
  const pts = [];
  for (let i = 0; i <= 10; i++){
    const a = (i / 10) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(a) * 1.0, 0.25 + Math.cos(a) * 0.95));
  }
  pts.push(new THREE.Vector2(1.04, -0.2), new THREE.Vector2(1.08, -0.7));
  const geo = new THREE.LatheGeometry(pts, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++){
    const y = p.getY(i);
    if (y < -0.5){
      const a = Math.atan2(p.getZ(i), p.getX(i));
      p.setY(i, y + Math.sin(a * 7) * 0.16);
    }
  }
  geo.computeVertexNormals();
  return geo;
}
