// ---------- The 3D view ----------
//
// One star system at a time: the star, its planets on their orbits, the
// asteroids (one instanced mesh for the rocks plus a layer of glowing dots so
// they stay visible from far away), vessels in flight with their trails,
// satellites circling the worlds they were sent to, and the "reach" rings that
// show how far a vessel can fly.
//
// Everything moves by the wall clock, through bodyPos() in universe.js, so the
// scene never stores a position it could not recompute.

import * as THREE from 'three';
import { TAU, VBY, SYSTEMS } from './data.js';
import { getSystem, bodyById, bodyPos, disp, rng } from './universe.js';
import { planetTextures, glowTexture, selectTexture, ringTexture } from './textures.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const _p = new THREE.Vector3();

// ------------------------------------------------------------------ camera
class OrbitCam {
  constructor(camera, el){
    this.camera = camera;
    this.el = el;
    this.target = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.theta = 0.9;
    this.phi = 0.95;
    this.radius = 95;
    this.goalRadius = 95;
    this.minR = 1.2;
    this.maxR = 900;
    this.follow = null;
    this.onTap = null;
    this.onHover = null;
    this.pointers = new Map();
    this.down = null;
    this.moved = 0;
    this.pinch = 0;

    el.addEventListener('pointerdown', (e) => this._down(e));
    window.addEventListener('pointermove', (e) => this._move(e));
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e));
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.goalRadius = clamp(this.goalRadius * Math.exp(e.deltaY * 0.0012), this.minR, this.maxR);
    }, { passive: false });
  }

  _pinchDist(){
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  _down(e){
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1){
      this.down = { t: performance.now(), touch: e.pointerType !== 'mouse' };
      this.moved = 0;
    } else {
      this.down = null;
      this.pinch = this._pinchDist();
    }
  }

  _move(e){
    const p = this.pointers.get(e.pointerId);
    if (!p){
      if (e.pointerType === 'mouse' && e.target === this.el) this.onHover?.(e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size === 1){
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.moved > 5){
        this.theta -= dx * 0.006;
        this.phi = clamp(this.phi - dy * 0.006, 0.06, 1.56);
      }
    } else if (this.pointers.size === 2){
      const d = this._pinchDist();
      if (this.pinch > 0) this.goalRadius = clamp(this.goalRadius * (this.pinch / d), this.minR, this.maxR);
      this.pinch = d;
    }
  }

  _up(e){
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.down && this.pointers.size === 0 && this.moved < 8 && performance.now() - this.down.t < 650){
      this.onTap?.(e.clientX, e.clientY, this.down.touch);
    }
    if (this.pointers.size < 2) this.pinch = 0;
    if (this.pointers.size === 0) this.down = null;
  }

  zoom(f){ this.goalRadius = clamp(this.goalRadius * f, this.minR, this.maxR); }

  update(dt){
    if (this.follow) this.goal.copy(this.follow());
    const k = 1 - Math.exp(-dt * 5);
    this.target.lerp(this.goal, k);
    this.radius += (this.goalRadius - this.radius) * k;
    const sp = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sp * Math.cos(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sp * Math.sin(this.theta),
    );
    this.camera.lookAt(this.target);
  }
}

// ------------------------------------------------------------------ little models
function std(color, extra = {}){ return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3, ...extra }); }

function makeRocket(){
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.34, 12), std('#f2f4f8'));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 12), std('#ff4d5e'));
  nose.position.y = 0.25;
  g.add(body, nose);
  for (let i = 0; i < 3; i++){
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.08), std('#ff4d5e'));
    const a = (i / 3) * TAU;
    fin.position.set(Math.cos(a) * 0.08, -0.13, Math.sin(a) * 0.08);
    fin.rotation.y = -a;
    g.add(fin);
  }
  const win = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std('#7dffe0', { emissive: '#3cf0c8', emissiveIntensity: 0.6 }));
  win.position.set(0, 0.07, 0.065);
  g.add(win);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ff9a3d', blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.position.y = -0.24;
  flame.scale.set(0.22, 0.32, 1);
  g.add(flame);
  g.userData.flame = flame;
  return g;
}

function makeSat(crew){
  const g = new THREE.Group();
  const big = crew >= 4;
  const body = new THREE.Mesh(big ? new THREE.CylinderGeometry(0.1, 0.1, 0.22, 14) : new THREE.BoxGeometry(0.12, 0.12, 0.12),
    std(crew > 0 ? '#e8edf5' : '#e2b24a', { metalness: 0.6, roughness: 0.35 }));
  g.add(body);
  const panelMat = std('#2a5bd7', { emissive: '#0d2a77', emissiveIntensity: 0.4, metalness: 0.2, roughness: 0.4 });
  const pw = big ? 0.5 : 0.32;
  for (const s of [-1, 1]){
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.01, 0.12), panelMat);
    p.position.x = s * (pw / 2 + 0.08);
    g.add(p);
  }
  if (crew >= 6){
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 32), std('#cfd8e6', { metalness: 0.5 }));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.04, 12, 1, true), std('#ffffff', { side: THREE.DoubleSide }));
  dish.position.y = big ? 0.15 : 0.09;
  g.add(dish);
  return g;
}

function makeSaucer(){
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 14), std('#c9d3e0', { metalness: 0.75, roughness: 0.28 }));
  disc.scale.set(1, 0.24, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 10, 0, TAU, 0, Math.PI / 2),
    std('#7dffe0', { emissive: '#3cf0c8', emissiveIntensity: 0.7, transparent: true, opacity: 0.85 }));
  dome.position.y = 0.07;
  g.add(disc, dome);
  for (let i = 0; i < 10; i++){
    const a = (i / 10) * TAU;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffd23a' : '#ff5fd2' }));
    l.position.set(Math.cos(a) * 0.44, -0.02, Math.sin(a) * 0.44);
    g.add(l);
  }
  return g;
}

function glowSprite(color, scale, opacity = 1, attenuate = true){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: attenuate,
  }));
  s.scale.set(scale, scale, 1);
  return s;
}

function orbitPoints(b, segments = 256){
  const pts = [];
  for (let i = 0; i <= segments; i++){
    const a = (i / segments) * TAU;
    pts.push(new THREE.Vector3(Math.cos(a) * b.R, Math.sin(a - b.node) * Math.sin(b.incl) * b.R, -Math.sin(a) * b.R));
  }
  return pts;
}

function circlePoints(r, segments = 200){
  const pts = [];
  for (let i = 0; i <= segments; i++){
    const a = (i / segments) * TAU;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  return pts;
}

function lineFrom(pts, color, opacity){
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

function disposeTree(obj){
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material){
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) m.dispose();
    }
  });
}

const POINT_VS = `
attribute float asize; attribute vec3 acol; varying vec3 vCol; uniform float uScale;
void main(){
  vCol = acol;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = asize * uScale;
}`;
const POINT_FS = `
varying vec3 vCol;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.06, d);
  if (a < 0.02) discard;
  gl_FragColor = vec4(vCol * a, a);
}`;

const AST_ROCK = { C: '#57504a', S: '#9d8566', M: '#9aa9bb', D: '#5a3a2e' };

// ------------------------------------------------------------------ the scene
export class SpaceScene {
  constructor(canvas, game, labelsEl){
    this.game = game;
    this.canvas = canvas;
    this.labelsEl = labelsEl;
    this.t = Date.now() / 1000;

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.02, 12000);
    this.cam = new OrbitCam(this.camera, canvas);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.28));
    this.light = new THREE.PointLight(0xffffff, 3.2, 0, 0);
    this.scene.add(this.light);

    this.texCache = new Map();
    this.ringCache = new Map();
    this.stars = this._starfield();
    this.scene.add(this.stars);

    this.root = null;
    this.selected = null;
    this.hovered = null;
    this.reachKey = '';
    this.ships = new Map();
    this.inset = { r: 0, b: 0 };
    this.insetGoal = { r: 0, b: 0 };

    window.addEventListener('resize', () => this.resize());
  }

  resize(){
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this._applyView();
    if (this.ast) this.ast.pts.material.uniforms.uScale.value = this.renderer.getPixelRatio();
  }

  /** Room taken up by a drawer, so the world you picked sits in the middle
   *  of what is still visible instead of hiding behind the panel. */
  setInset(right, bottom){
    this.insetGoal.r = right;
    this.insetGoal.b = bottom;
  }

  _applyView(){
    const W = window.innerWidth, H = window.innerHeight;
    const { r, b } = this.inset;
    const FW = W + r, FH = H + b;
    this.camera.aspect = FW / FH;
    this.camera.fov = (2 * Math.atan(Math.tan((25 * Math.PI) / 180) * (FH / H)) * 180) / Math.PI;
    if (r > 0.5 || b > 0.5) this.camera.setViewOffset(FW, FH, r, b, W, H);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Screen pixels per world unit at distance 1, whatever the view offset. */
  _pxK(){ return (window.innerHeight / 2) / Math.tan((25 * Math.PI) / 180); }

  _starfield(){
    const g = new THREE.Group();
    const r = rng(1234);
    const layer = (n, size, band) => {
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      const tilt = 0.55;
      for (let i = 0; i < n; i++){
        let y = r() * 2 - 1;
        if (band) y = (r() + r() + r() - 1.5) * 0.12;
        const th = r() * TAU, s = Math.sqrt(1 - y * y);
        let x = s * Math.cos(th), z = s * Math.sin(th);
        const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        pos.set([x * 4000, y2 * 4000, z2 * 4000], i * 3);
        const k = 0.35 + Math.pow(r(), 2) * 0.65;
        const hue = r();
        const c = hue < 0.15 ? [0.75, 0.85, 1] : hue < 0.3 ? [1, 0.9, 0.75] : [1, 1, 1];
        col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return new THREE.Points(geo, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false }));
    };
    g.add(layer(3500, 1.3, false), layer(2500, 1.1, true), layer(400, 2.4, false));
    return g;
  }

  // ---------------------------------------------------------------- building a system
  clear(){
    if (this.root){
      this.scene.remove(this.root);
      disposeTree(this.root);
    }
    for (const s of this.ships.values()) disposeTree(s.group);
    this.ships.clear();
    this.labelsEl.innerHTML = '';
    this.reachKey = '';
  }

  build(sysId){
    this.clear();
    const S = this.S = getSystem(sysId);
    const def = S.def;
    const root = this.root = new THREE.Group();
    this.scene.add(root);

    // the star
    this.starMesh = new THREE.Mesh(new THREE.SphereGeometry(def.starSize, 48, 24), new THREE.MeshBasicMaterial({ color: def.starColor }));
    root.add(this.starMesh);
    this.starGlows = [glowSprite(def.glow, def.starSize * 5, 0.95), glowSprite(def.glow, def.starSize * 15, 0.32)];
    root.add(...this.starGlows);
    this.light.color.set(def.starColor);

    // planets
    this.planets = S.planets.map((b) => this._planet(b));
    for (const p of this.planets) root.add(lineFrom(orbitPoints(p.b), '#3a4f7a', 0.5));

    // the gateway station in far systems
    this.gate = null;
    if (S.gateway){
      const b = S.gateway;
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 10, 40), std('#cfd8e6', { metalness: 0.6, roughness: 0.3 }));
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), std('#7dffe0', { emissive: '#3cf0c8', emissiveIntensity: 0.9 }));
      g.add(ring, hub, glowSprite('#3cf0c8', 2.2, 0.5));
      root.add(g);
      this.gate = { b, group: g, ring };
      root.add(lineFrom(orbitPoints(b), '#3cf0c8', 0.35));
    }

    this._asteroids(S.asteroids);

    this.sel = new THREE.Sprite(new THREE.SpriteMaterial({ map: selectTexture(), color: '#7dffe0', transparent: true, depthTest: false, depthWrite: false }));
    this.sel.renderOrder = 20;
    this.sel.visible = false;
    root.add(this.sel);
    this.selOrbit = null;
    this.selOrbitFor = null;

    this.reachGroup = new THREE.Group();
    root.add(this.reachGroup);
    this.stationGroup = new THREE.Group();
    root.add(this.stationGroup);
    this.stationList = [];
    this.shipGroup = new THREE.Group();
    root.add(this.shipGroup);

    this._labels();
    this.seenVersion = -1;
    this.overview(true);
  }

  _planet(b){
    const group = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.z = b.tilt;
    group.add(tilt);
    let tx = this.texCache.get(b.id);
    if (!tx){ tx = planetTextures(b); this.texCache.set(b.id, tx); }
    const mat = new THREE.MeshStandardMaterial({ map: tx.map, roughness: 0.92, metalness: 0 });
    if (tx.emissive){
      mat.emissiveMap = tx.emissive;
      mat.emissive = new THREE.Color('#ffffff');
      mat.emissiveIntensity = 1.3;
    }
    const seg = b.size > 2 ? 64 : 40;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(b.size, seg, seg / 2), mat);
    tilt.add(mesh);
    let clouds = null;
    if (tx.clouds){
      clouds = new THREE.Mesh(new THREE.SphereGeometry(b.size * 1.025, seg, seg / 2),
        new THREE.MeshStandardMaterial({ map: tx.clouds, transparent: true, depthWrite: false, roughness: 1 }));
      tilt.add(clouds);
    }
    if (b.atmo) group.add(glowSprite(b.atmo, b.size * 3.2, 0.32));
    if (b.ring){
      const inner = b.size * b.ring.inner, outer = b.size * b.ring.outer;
      const geo = new THREE.RingGeometry(inner, outer, 128, 1);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++){
        uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
      }
      let rt = this.ringCache.get(b.id);
      if (!rt){ rt = ringTexture(b.ring.color, b.ring.alpha, b.id); this.ringCache.set(b.id, rt); }
      const rm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        map: rt, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1,
      }));
      rm.rotation.x = -Math.PI / 2;
      tilt.add(rm);
    }
    this.root.add(group);
    return { b, group, mesh, clouds };
  }

  _asteroids(list){
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++){
      _a.fromBufferAttribute(pos, i);
      const h = Math.sin(_a.x * 12.9898 + _a.y * 78.233 + _a.z * 37.719) * 43758.5453;
      _a.multiplyScalar(0.72 + 0.4 * (h - Math.floor(h)));
      pos.setXYZ(i, _a.x, _a.y, _a.z);
    }
    geo.computeVertexNormals();
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0.08, flatShading: true }), list.length);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    const white = new THREE.Color('#ffffff');
    for (let i = 0; i < list.length; i++) inst.setColorAt(i, white);
    this.root.add(inst);

    const N = list.length;
    const pgeo = new THREE.BufferGeometry();
    const ppos = new Float32Array(N * 3), pcol = new Float32Array(N * 3), psize = new Float32Array(N);
    pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3).setUsage(THREE.DynamicDrawUsage));
    pgeo.setAttribute('acol', new THREE.BufferAttribute(pcol, 3));
    pgeo.setAttribute('asize', new THREE.BufferAttribute(psize, 1));
    const pts = new THREE.Points(pgeo, new THREE.ShaderMaterial({
      uniforms: { uScale: { value: this.renderer.getPixelRatio() } },
      vertexShader: POINT_VS, fragmentShader: POINT_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    pts.frustumCulled = false;
    this.root.add(pts);
    this.ast = { list, inst, pts, pos: ppos, col: pcol, size: psize, grow: new Float32Array(N).fill(1) };
  }

  _labels(){
    this.labels = [];
    const add = (b, cls) => {
      const el = document.createElement('div');
      el.className = `lbl ${cls}`;
      el.innerHTML = `<b>${b.name}</b><i></i>`;
      this.labelsEl.appendChild(el);
      this.labels.push({ b, el, badge: el.querySelector('i') });
    };
    for (const p of this.planets) add(p.b, 'planet');
    if (this.gate) add(this.gate.b, 'gate');
    this.tip = document.createElement('div');
    this.tip.className = 'lbl tip hidden';
    this.labelsEl.appendChild(this.tip);
  }

  // ---------------------------------------------------------------- what changed in the save
  _refresh(){
    const g = this.game, A = this.ast;
    const cRock = new THREE.Color(), tmp = new THREE.Color();
    for (let i = 0; i < A.list.length; i++){
      const b = A.list[i];
      const c = g.col(b.id);
      const known = g.isKnown(b.id);
      const crew = c?.crew || 0;
      let col, size, grow = 1;
      if (crew > 0){
        col = b.water > 0 ? [0.35, 1, 0.95] : [0.45, 1, 0.55];
        size = b.water > 0 ? 8 : 6.5; grow = 1.35;
      } else if (known){
        if (b.water > 0){ col = [0.3, 0.75, 1]; size = 5; }
        else { tmp.set(AST_ROCK[b.aType]).offsetHSL(0, 0, 0.25); col = [tmp.r, tmp.g, tmp.b]; size = 3.6; }
      } else {
        col = [0.42, 0.4, 0.38]; size = 2.3;
      }
      A.col.set(col, i * 3);
      A.size[i] = size;
      A.grow[i] = grow;
      cRock.set(known ? AST_ROCK[b.aType] : '#7a726a');
      if (crew > 0) cRock.lerp(tmp.set('#9dffb5'), 0.35);
      A.inst.setColorAt(i, cRock);
    }
    A.pts.geometry.attributes.acol.needsUpdate = true;
    A.pts.geometry.attributes.asize.needsUpdate = true;
    if (A.inst.instanceColor) A.inst.instanceColor.needsUpdate = true;

    for (const l of this.labels){
      const b = l.b;
      let badge = '';
      if (b.home) badge = `🏠 ${g.s.idle}`;
      else if (b.kind === 'gateway') badge = '🌀';
      else {
        const crew = g.crewAt(b.id), st = g.stations(b.id).length;
        if (crew > 0) badge += `🧑‍🚀${crew}`;
        if (st > 0) badge += ` 🛰️${st > 1 ? st : ''}`;
        if (!badge && g.isKnown(b.id)) badge = '🔍';
      }
      l.badge.textContent = badge.trim();
      l.el.classList.toggle('mine', g.crewAt(b.id) > 0 || !!b.home);
    }

    // satellites in orbit
    disposeTree(this.stationGroup);
    this.stationGroup.clear();
    this.stationList = [];
    for (const [id, c] of Object.entries(g.s.bodies)){
      if (!c.st?.length) continue;
      const b = bodyById(id);
      if (!b || b.sys !== this.S.def.id) continue;
      const scale = b.kind === 'planet' ? 0.9 : 0.45;
      const r = b.kind === 'planet' ? b.size * 1.6 + 0.6 : b.size * 2.2 + 0.45;
      c.st.forEach((v, k) => {
        const mesh = makeSat(VBY[v].crew);
        mesh.scale.setScalar(scale);
        this.stationGroup.add(mesh);
        this.stationList.push({ b, mesh, k, n: c.st.length, r, tilt: (k % 3 - 1) * 0.35 });
      });
    }
  }

  // ---------------------------------------------------------------- flights
  _path(m, t, out){
    let A = _a, B = _b, p;
    if (m.kind === 'warp'){
      const idx = SYSTEMS.findIndex((s) => s.id === m.to);
      const ang = idx * 1.3;
      _d.set(Math.cos(ang), 0.35, Math.sin(ang)).normalize().multiplyScalar(700);
      const earth = bodyById('sol:earth');
      if (t < m.t1){ p = (t - m.t0) / (m.t1 - m.t0); bodyPos(earth, m.t0, A); B.copy(_d); p = p * p; }
      else { p = (t - m.t1) / (m.t2 - m.t1); A.copy(_d); bodyPos(earth, m.t2, B); p = 1 - (1 - p) * (1 - p); }
    } else {
      const from = bodyById(m.from), to = bodyById(m.to);
      if (t < m.t1 || m.kind === 'sat'){ p = (t - m.t0) / (m.t1 - m.t0); bodyPos(from, m.t0, A); bodyPos(to, m.t1, B); }
      else { p = (t - m.t1) / (m.t2 - m.t1); bodyPos(to, m.t1, A); bodyPos(from, m.t2, B); }
      p = clamp(p, 0, 1);
      p = p * p * (3 - 2 * p);
    }
    p = clamp(p, 0, 1);
    const dist = A.distanceTo(B);
    _c.addVectors(A, B).multiplyScalar(0.5);
    _c.y += dist * 0.22 + 0.4;
    const u = 1 - p;
    out.set(
      u * u * A.x + 2 * u * p * _c.x + p * p * B.x,
      u * u * A.y + 2 * u * p * _c.y + p * p * B.y,
      u * u * A.z + 2 * u * p * _c.z + p * p * B.z,
    );
    return out;
  }

  _makeShip(m){
    const v = VBY[m.v];
    const group = new THREE.Group();
    const model = v.kind === 'rocket' ? makeRocket() : v.kind === 'sat' ? makeSat(v.crew) : makeSaucer();
    model.scale.setScalar(v.kind === 'star' ? 1.4 : v.kind === 'rocket' ? 1 + v.crew * 0.06 : 0.9);
    group.add(model);
    const color = v.kind === 'rocket' ? '#ffb15a' : v.kind === 'sat' ? '#7db8ff' : '#ff7ae0';
    const dot = glowSprite(color, 0.022, 0.95, false);
    group.add(dot);
    this.shipGroup.add(group);
    const N = 26;
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
    trail.frustumCulled = false;
    this.shipGroup.add(trail);
    return { m, group, model, trail, kind: v.kind, N };
  }

  _syncShips(t){
    const cur = this.S.def.id;
    const seen = new Set();
    for (const m of this.game.s.missions){
      if (m.sys !== cur) continue;
      if (m.kind === 'sat' && m.arrived) continue;
      seen.add(m.id);
      let s = this.ships.get(m.id);
      if (!s){ s = this._makeShip(m); this.ships.set(m.id, s); }

      this._path(m, t, _p);
      s.group.position.copy(_p);
      this._path(m, t + 0.08, _s);
      const dir = _s.sub(_p);
      if (s.kind === 'rocket' && dir.lengthSq() > 1e-10) s.model.quaternion.setFromUnitVectors(UP, dir.normalize());
      else s.model.rotation.y += 0.04;

      const back = m.arrived && m.kind !== 'sat';
      const t0 = back ? m.t1 : m.t0;
      const span = (back ? m.t2 - m.t1 : m.t1 - m.t0) * 0.012;
      const arr = s.trail.geometry.attributes.position.array;
      for (let k = 0; k < s.N; k++){
        this._path(m, Math.max(t0, t - k * span), _d);
        arr[k * 3] = _d.x; arr[k * 3 + 1] = _d.y; arr[k * 3 + 2] = _d.z;
      }
      s.trail.geometry.attributes.position.needsUpdate = true;
    }
    for (const [id, s] of this.ships){
      if (seen.has(id)) continue;
      this.shipGroup.remove(s.group, s.trail);
      disposeTree(s.group);
      disposeTree(s.trail);
      this.ships.delete(id);
    }
  }

  // ---------------------------------------------------------------- reach rings
  /** zones: [{ au, range }], drawn as flat bands around the star. */
  setReach(zones){
    const key = zones ? zones.map((z) => `${z.au.toFixed(3)}:${z.range}`).join('|') : '';
    if (key === this.reachKey) return;
    this.reachKey = key;
    disposeTree(this.reachGroup);
    this.reachGroup.clear();
    if (!zones) return;
    for (const z of zones){
      if (!isFinite(z.range)) continue;
      const inner = disp(Math.max(0, z.au - z.range)), outer = disp(z.au + z.range);
      const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(inner, 0.01), outer, 180, 1),
        new THREE.MeshBasicMaterial({ color: '#3cf0c8', transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      this.reachGroup.add(ring);
      this.reachGroup.add(lineFrom(circlePoints(outer), '#3cf0c8', 0.6));
      if (inner > 0.05) this.reachGroup.add(lineFrom(circlePoints(inner), '#3cf0c8', 0.6));
    }
  }

  // ---------------------------------------------------------------- selection & camera
  posOf(id, out = new THREE.Vector3()){
    const b = bodyById(id);
    if (!b) return out.set(0, 0, 0);
    return bodyPos(b, this.t, out);
  }

  select(id){
    this.selected = id;
    if (this.selOrbit){ this.root.remove(this.selOrbit); disposeTree(this.selOrbit); this.selOrbit = null; }
    const b = id && bodyById(id);
    if (b && b.sys === this.S.def.id){
      this.selOrbit = lineFrom(orbitPoints(b), '#7dffe0', 0.75);
      this.root.add(this.selOrbit);
    }
  }

  focus(id){
    const b = bodyById(id);
    if (!b || b.sys !== this.S.def.id) return;
    const fv = new THREE.Vector3();
    this.cam.follow = () => this.posOf(id, fv);
    this.cam.goalRadius = b.kind === 'planet' ? Math.max(b.size * 7, 7) : b.kind === 'gateway' ? 7 : 3.2 + b.size * 8;
  }

  overview(instant){
    this.cam.follow = null;
    this.cam.goal.set(0, 0, 0);
    const far = Math.max(...this.S.planets.map((p) => p.b ? p.b.R : p.R));
    const R = this.S.def.id === 'sol' ? 95 : clamp(far * 1.45, 55, 240);
    this.cam.goalRadius = R;
    this.cam.maxR = Math.max(250, far * 6);
    if (instant){
      this.cam.target.set(0, 0, 0);
      this.cam.radius = R;
    }
  }

  /** Nearest world to a screen point, planets first. */
  pick(x, y, touch){
    const W = window.innerWidth, H = window.innerHeight;
    const proj = (v) => {
      _d.copy(v).project(this.camera);
      if (_d.z > 1 || _d.z < -1) return null;
      return [(_d.x + 1) / 2 * W, (1 - _d.y) / 2 * H];
    };
    const fovK = this._pxK();
    let best = null, bestD = Infinity;
    const pad = touch ? 14 : 6;
    const bigs = this.planets.map((p) => ({ b: p.b, pos: p.group.position, size: p.b.size }));
    if (this.gate) bigs.push({ b: this.gate.b, pos: this.gate.group.position, size: 0.6 });
    for (const o of bigs){
      const s = proj(o.pos);
      if (!s) continue;
      const pr = (o.size / this.camera.position.distanceTo(o.pos)) * fovK;
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d < Math.max(pr, 9) + pad){
        const score = d - pr;
        if (score < bestD){ bestD = score; best = o.b.id; }
      }
    }
    if (best) return best;
    const A = this.ast, lim = touch ? 22 : 13;
    let bd = lim;
    for (let i = 0; i < A.list.length; i++){
      _a.set(A.pos[i * 3], A.pos[i * 3 + 1], A.pos[i * 3 + 2]);
      const s = proj(_a);
      if (!s) continue;
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d < bd){ bd = d; best = A.list[i].id; }
    }
    return best;
  }

  // ---------------------------------------------------------------- per frame
  update(dt, t){
    this.t = t;
    const g = this.game;
    if (g.version !== this.seenVersion){ this.seenVersion = g.version; this._refresh(); }

    const pulse = 1 + Math.sin(t * 1.3) * 0.03;
    this.starGlows[0].scale.setScalar(this.S.def.starSize * 5 * pulse);

    for (const p of this.planets){
      bodyPos(p.b, t, p.group.position);
      p.mesh.rotation.y += dt * p.b.spin;
      if (p.clouds) p.clouds.rotation.y += dt * p.b.spin * 1.25;
    }
    if (this.gate){
      bodyPos(this.gate.b, t, this.gate.group.position);
      this.gate.ring.rotation.x = Math.PI / 2 + Math.sin(t * 0.3) * 0.2;
      this.gate.ring.rotation.z += dt * 0.6;
    }

    const A = this.ast;
    for (let i = 0; i < A.list.length; i++){
      const b = A.list[i];
      bodyPos(b, t, _p);
      A.pos[i * 3] = _p.x; A.pos[i * 3 + 1] = _p.y; A.pos[i * 3 + 2] = _p.z;
      _e.set(b.spin * t * 0.4 + i, b.spin * t, 0);
      _q.setFromEuler(_e);
      const k = b.size * A.grow[i];
      _s.set(b.shape[0] * k, b.shape[1] * k, b.shape[2] * k);
      _m.compose(_p, _q, _s);
      A.inst.setMatrixAt(i, _m);
    }
    A.inst.instanceMatrix.needsUpdate = true;
    A.pts.geometry.attributes.position.needsUpdate = true;

    for (const o of this.stationList){
      this.posOf(o.b.id, _p);
      const a = t * (0.5 + o.k * 0.07) + (o.k / o.n) * TAU;
      o.mesh.position.set(_p.x + Math.cos(a) * o.r, _p.y + Math.sin(a) * o.r * o.tilt, _p.z + Math.sin(a) * o.r);
      o.mesh.rotation.y = -a;
    }

    this._syncShips(t);

    // selection marker
    const sb = this.selected && bodyById(this.selected);
    if (sb && sb.sys === this.S.def.id){
      this.posOf(sb.id, _p);
      this.sel.visible = true;
      this.sel.position.copy(_p);
      const camD = this.camera.position.distanceTo(_p);
      const sz = Math.max(sb.kind === 'planet' ? sb.size * 2.6 : sb.size * 4, camD * 0.045);
      this.sel.scale.set(sz, sz, 1);
      // Up close the world itself is obvious, so the ring steps back.
      this.sel.material.opacity = clamp((camD / Math.max(sb.size, 0.3) - 6) / 14, 0.3, 1);
      this.sel.material.rotation = (t * 0.4) % TAU;   // the raw clock is far too big a number for the GPU
    } else this.sel.visible = false;

    const k = 1 - Math.exp(-dt * 8);
    const dr = this.insetGoal.r - this.inset.r, db = this.insetGoal.b - this.inset.b;
    if (Math.abs(dr) > 0.3 || Math.abs(db) > 0.3){
      this.inset.r += Math.abs(dr) < 1 ? dr : dr * k;
      this.inset.b += Math.abs(db) < 1 ? db : db * k;
      this._applyView();
    }

    this.cam.update(dt);
    this.stars.position.copy(this.camera.position);
    this._placeLabels();
    this.renderer.render(this.scene, this.camera);
  }

  _placeLabels(){
    const W = window.innerWidth, H = window.innerHeight;
    const fovK = this._pxK();
    const place = (el, pos, size) => {
      _d.copy(pos).project(this.camera);
      if (_d.z > 1 || _d.z < -1 || Math.abs(_d.x) > 1.2 || Math.abs(_d.y) > 1.2){ el.style.display = 'none'; return; }
      const pr = (size / this.camera.position.distanceTo(pos)) * fovK;
      const x = (_d.x + 1) / 2 * W, y = (1 - _d.y) / 2 * H + pr + 6;
      el.style.display = '';
      el.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    for (const l of this.labels){
      if (l.b.kind === 'gateway') place(l.el, this.gate.group.position, 0.6);
      else {
        const p = this.planets.find((q) => q.b === l.b);
        place(l.el, p.group.position, l.b.size);
      }
      l.el.classList.toggle('sel', this.selected === l.b.id);
    }
    const tipId = (this.hovered && bodyById(this.hovered)?.kind === 'asteroid') ? this.hovered
      : (this.selected && bodyById(this.selected)?.kind === 'asteroid') ? this.selected : null;
    const tb = tipId && bodyById(tipId);
    if (tb && tb.sys === this.S.def.id){
      if (this.tip.dataset.id !== tipId){
        this.tip.dataset.id = tipId;
        this.tip.textContent = tb.name;
      }
      this.tip.classList.remove('hidden');
      place(this.tip, this.posOf(tipId, _c), tb.size * 1.4);
    } else this.tip.classList.add('hidden');
  }
}
