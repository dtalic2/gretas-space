// ---------- The park, in three dimensions ----------
//
// Stage 1's walk is a real park you can look around rather than a flat strip
// at the top of the page. Drag it to turn, and it drifts round by itself when
// you leave it alone.
//
// Everything in here is built out of boxes, cylinders and spheres — there is
// no model file to download and nothing is fetched. three.js itself is
// vendored in ../vendor/, like the other 3D games on this account.
//
// Ten things stand in the park:
//
//   the iron gates · the path · the duck pond · the bandstand · the café
//   the noticeboard · two statues with sums carved on them
//   the Ningy-Ningy canteen · the benches and oaks · milbils wandering about
//
// and, at the near end of the path, the START pedestal with your own milbil
// standing on it.

import * as THREE from 'three';

const PALETTE = {
  grass:  0x8fd16a,
  path:   0xe6d9b8,
  water:  0x6fc4e8,
  stone:  0xd8d2c4,
  trunk:  0x9a6b43,
  leaf:   0x4fae55,
  roof:   0xe5484d,
  wall:   0xfffdf8,
  wood:   0xc08a4e,
  truck:  0xff8fc0,
  gold:   0xffc531,
  ink:    0x2f2640,
};

/** A small canvas with words on it, used for signs and carved sums. */
function textTexture(lines, { bg = '#fffdf8', ink = '#2f2640', size = 36 } = {}){
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => {
    g.font = `700 ${i ? size - 8 : size}px ui-rounded, "Trebuchet MS", system-ui, sans-serif`;
    g.fillText(t, 128, 64 + (i - (lines.length - 1) / 2) * (size + 8));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

// ------------------------------------------------------------- the pieces ---

/** A milbil: the same box-with-a-face-and-four-sticks, as a solid. */
function milbil(colour = 0x8b7bff, scale = 1){
  const g = new THREE.Group();
  const line = new THREE.Color(colour);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.7), mat(0xffffff));
  body.position.y = 1.5; body.castShadow = true;
  g.add(body);

  // the glowing outline, as a slightly bigger shell
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.8),
    new THREE.MeshBasicMaterial({ color: line, transparent: true, opacity: 0.35, side: THREE.BackSide }));
  shell.position.y = 1.5;
  g.add(shell);

  // the line across the middle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.72), mat(line));
  belt.position.y = 1.5;
  g.add(belt);

  for (const x of [-0.26, 0.26]){
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(PALETTE.ink));
    eye.position.set(x, 1.92, 0.37);
    g.add(eye);
  }

  const stick = (x1, x2, y1, y2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 6), mat(line));
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0);
    m.scale.y = Math.hypot(x2 - x1, y2 - y1);
    m.rotation.z = Math.atan2(x1 - x2, y2 - y1);
    return m;
  };
  g.add(stick(-0.55, -0.95, 1.5, 1.95));
  g.add(stick(0.55, 0.95, 1.5, 1.95));
  g.add(stick(-0.3, -0.36, 0.75, 0.02));
  g.add(stick(0.3, 0.36, 0.75, 0.02));

  g.scale.setScalar(scale);
  return g;
}

/** A statue: a plinth with a sum carved on the front and a milbil on top. */
function statue(sum, colour){
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 2.2), mat(PALETTE.stone));
  base.position.y = 0.2; base.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.7), mat(PALETTE.stone));
  plinth.position.y = 1.5; plinth.castShadow = true;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshBasicMaterial({ map: textTexture([sum], { bg:'#efe9dc', size: 46 }) }));
  plaque.position.set(0, 1.6, 0.861);
  const back = plaque.clone();
  back.position.z = -0.861; back.rotation.y = Math.PI;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.9), mat(PALETTE.stone));
  top.position.y = 2.7;
  const who = milbil(colour, 0.78);
  who.position.y = 2.81;
  g.add(base, plinth, plaque, back, top, who);
  return g;
}

/** The START pedestal, with whoever you picked standing on it. */
function pedestal(colour){
  const g = new THREE.Group();
  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.3, 18), mat(PALETTE.stone));
  step.position.y = 0.15; step.receiveShadow = true;
  const face = new THREE.MeshBasicMaterial({ map: textTexture(['START'], { bg:'#ffc531', size: 64 }) });
  const plain = mat(0xf4efe2);
  const drum = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 2.4),
    [face, face, plain, plain, face, face]);
  drum.position.y = 1.05; drum.castShadow = true;
  const band = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 2.7), mat(PALETTE.stone));
  cap.position.y = 2.0;
  const who = milbil(colour, 1.15);
  who.position.y = 2.11;
  g.add(step, drum, band, cap, who);
  g.userData.spin = who;
  return g;
}

function tree(){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7), mat(PALETTE.trunk));
  trunk.position.y = 1.1; trunk.castShadow = true;
  g.add(trunk);
  for (const [x, y, z, r] of [[0, 2.9, 0, 1.5], [-0.8, 2.4, 0.3, 1.0], [0.7, 2.5, -0.4, 1.1]]){
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(PALETTE.leaf));
    b.position.set(x, y, z); b.castShadow = true;
    g.add(b);
  }
  return g;
}

function bench(){
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), mat(PALETTE.wood));
  seat.position.y = 0.55; seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1), mat(PALETTE.wood));
  back.position.set(0, 0.85, -0.25);
  g.add(seat, back);
  for (const x of [-0.9, 0.9]){
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.5), mat(PALETTE.ink));
    leg.position.set(x, 0.28, 0);
    g.add(leg);
  }
  return g;
}

function gates(){
  const g = new THREE.Group();
  for (const x of [-2.6, 2.6]){
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 10), mat(PALETTE.stone));
    post.position.set(x, 2.1, 0); post.castShadow = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat(PALETTE.gold));
    ball.position.set(x, 4.4, 0);
    g.add(post, ball);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.13, 8, 24, Math.PI), mat(PALETTE.ink));
  arch.position.y = 4.0;
  g.add(arch);
  for (let i = -2; i <= 2; i++){
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), mat(PALETTE.ink));
    bar.position.set(i * 0.85, 1.3, 0);
    g.add(bar);
  }
  return g;
}

function bandstand(){
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.4, 14), mat(PALETTE.stone));
  floor.position.y = 0.2; floor.receiveShadow = true;
  g.add(floor);
  for (let i = 0; i < 6; i++){
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.4, 6), mat(PALETTE.wall));
    post.position.set(Math.cos(a) * 2.2, 1.6, Math.sin(a) * 2.2);
    g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.4, 14), mat(PALETTE.roof));
  roof.position.y = 3.5; roof.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat(PALETTE.gold));
  finial.position.y = 4.3;
  g.add(roof, finial);
  return g;
}

function cafe(){
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.6, 3.2), mat(PALETTE.wall));
  walls.position.y = 1.3; walls.castShadow = true;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.3, 4), mat(PALETTE.roof));
  roof.position.y = 3.2; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1),
    new THREE.MeshBasicMaterial({ map: textTexture(['CAFÉ'], { bg:'#bfe6ff', size: 46 }) }));
  win.position.set(0, 1.5, 1.61);
  g.add(walls, roof, win);
  return g;
}

function noticeboard(){
  const g = new THREE.Group();
  for (const x of [-0.9, 0.9]){
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), mat(PALETTE.wood));
    post.position.set(x, 0.95, 0);
    g.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.4, 0.12), mat(PALETTE.wood));
  board.position.y = 2.0; board.castShadow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.15),
    new THREE.MeshBasicMaterial({ map: textTexture(['THE PARK', 'you are here'], { size: 34 }) }));
  face.position.set(0, 2.0, 0.07);
  g.add(board, face);
  return g;
}

function canteen(){
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.1, 2.2), mat(PALETTE.truck));
  box.position.y = 1.5; box.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 2.1), mat(0xe0609c));
  cab.position.set(3.1, 1.2, 0); cab.castShadow = true;
  const hatch = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.0),
    new THREE.MeshBasicMaterial({ map: textTexture(['NINGY-NINGY'], { bg:'#fff4d6', size: 30 }) }));
  hatch.position.set(-0.4, 1.6, 1.11);
  g.add(box, cab, hatch);
  for (const x of [-1.4, 2.3]){
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.34, 12), mat(PALETTE.ink));
    w.position.set(x, 0.55, 1.05); w.rotation.x = Math.PI / 2;
    const w2 = w.clone(); w2.position.z = -1.05;
    g.add(w, w2);
  }
  return g;
}

function pond(){
  const g = new THREE.Group();
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24),
    new THREE.MeshLambertMaterial({ color: PALETTE.water, transparent: true, opacity: 0.9 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.06;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.18, 8, 26), mat(PALETTE.stone));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.1;
  g.add(water, rim);
  for (const [x, z] of [[-1.1, 0.6], [1.3, -0.9]]){
    const d = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), mat(0xffffff));
    b.scale.set(1.3, 0.85, 1);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xffffff));
    h.position.set(0.36, 0.3, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), mat(PALETTE.gold));
    beak.position.set(0.58, 0.28, 0); beak.rotation.z = -Math.PI / 2;
    d.add(b, h, beak);
    d.position.set(x, 0.3, z);
    g.add(d);
  }
  return g;
}

// ------------------------------------------------------------- the park ---

export class Park {
  constructor(canvas, { colour = 0x8b7bff } = {}){
    this.canvas = canvas;
    this.colour = colour;
    this.spin = 0.35;          // where the camera is standing, in radians
    this.dist = 33;            // and how far back
    this.drag = null;
    this.idle = 0;
    this.alive = true;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xcfe8ff, 34, 72);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 120);

    const sun = new THREE.DirectionalLight(0xfff3dd, 1.5);
    sun.position.set(14, 20, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(0xcfe9ff, 0x6a8a4a, 0.85));

    this.build();
    this.wire();
    this.resize();
  }

  build(){
    const s = this.scene;

    const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 40), mat(PALETTE.grass));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    s.add(ground);

    // The path: a ribbon of flat slabs curving from the gates to the pond.
    this.path = [];
    for (let i = 0; i < 26; i++){
      const t = i / 25;
      const x = -10 + t * 24 + Math.sin(t * Math.PI * 1.6) * 4;
      const z = 10.5 - t * 19 + Math.cos(t * Math.PI * 1.2) * 2.5;
      const slab = new THREE.Mesh(new THREE.CircleGeometry(1.5, 10), mat(PALETTE.path));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(x, 0.04, z);
      slab.receiveShadow = true;
      s.add(slab);
      this.path.push([x, z]);
    }

    const put = (obj, x, z, ry = 0) => { obj.position.set(x, 0, z); obj.rotation.y = ry; s.add(obj); return obj; };

    //  1  the START pedestal, at the near end of the path
    this.plinth = put(pedestal(this.colour), -10.5, 11.5, 0.5);
    //  2  the iron gates
    put(gates(), -17, 5.5, 0.3);
    //  3  the noticeboard, just inside
    put(noticeboard(), -11.5, 9.5, 0.9);
    //  4  the bandstand
    put(bandstand(), -3, 1.5, 0);
    //  5  the café
    put(cafe(), 9.5, 7.5, -0.5);
    //  6  the duck pond
    put(pond(), 8, -5.5, 0);
    //  7  a statue with a sum on it
    put(statue('7 × 8 = 56', 0x4cbb4a), -7.5, -5.5, 0.5);
    //  8  and another
    put(statue('½ = 0.5 = 50%', 0xff6fae), 3.5, -10, -0.35);
    //  9  the Ningy-Ningy canteen
    put(canteen(), 15, 2, -1.3);
    // 10  benches and oaks
    for (const [x, z, r] of [[-6.5, 7, 0.3], [4.5, -2.5, -1.1], [12, -9, 2.2]]) put(bench(), x, z, r);
    for (const [x, z] of [[-13, -2], [-6, -13], [13, -14], [18, -4], [-18, -9], [6, 11], [20, 9]]) put(tree(), x, z);

    // milbils wandering about, in the colours they come in
    this.walkers = [];
    for (const [c, x, z] of [[0x4cbb4a, -5, 4], [0xff6fae, 7, -1], [0x7aa7ff, -2, -5], [0xffc93c, 12, 4]]){
      const m = put(milbil(c, 0.9), x, z, Math.random() * 6);
      this.walkers.push({ m, t: Math.random() * 6.28, r: 3 + Math.random() * 3, cx: x, cz: z });
    }
  }

  wire(){
    const at = (e) => (e.touches ? e.touches[0].clientX : e.clientX);
    this.onDown = (e) => { this.drag = at(e); this.idle = 0; };
    this.onMove = (e) => {
      if (this.drag == null) return;
      const x = at(e);
      this.spin -= (x - this.drag) * 0.006;
      this.drag = x;
      this.idle = 0;
      e.preventDefault();
    };
    this.onUp = () => { this.drag = null; this.pinch = null; };
    this.onWheel = (e) => { this.zoom(e.deltaY * 0.02); e.preventDefault(); };
    this.onTouch = (e) => {
      if (e.touches.length !== 2) return;
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX,
                           e.touches[0].clientY - e.touches[1].clientY);
      if (this.pinch) this.zoom((this.pinch - d) * 0.06);
      this.pinch = d;
      e.preventDefault();
    };
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouch, { passive: false });
    this.canvas.addEventListener('pointerdown', this.onDown);
    addEventListener('pointermove', this.onMove, { passive: false });
    addEventListener('pointerup', this.onUp);
    addEventListener('pointercancel', this.onUp);
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
  }

  zoom(by){
    this.dist = Math.max(15, Math.min(46, this.dist + by));
    this.idle = 0;
  }

  resize(){
    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 220;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  frame(dt){
    // Left alone for a moment, the view drifts round on its own.
    this.idle += dt;
    if (this.drag == null && this.idle > 2.5 && !this.reduced) this.spin += dt * 0.07;

    const r = this.dist;
    this.camera.position.set(Math.sin(this.spin) * r, r * 0.46, Math.cos(this.spin) * r);
    this.camera.lookAt(0, 2, 0);

    if (this.plinth?.userData.spin) this.plinth.userData.spin.rotation.y += dt * 0.5;
    for (const w of this.walkers){
      w.t += dt * 0.35;
      w.m.position.x = w.cx + Math.cos(w.t) * w.r;
      w.m.position.z = w.cz + Math.sin(w.t) * w.r;
      w.m.rotation.y = -w.t + Math.PI / 2;
    }
    this.renderer.render(this.scene, this.camera);
  }

  run(){
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = performance.now();
    const loop = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose(){
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('touchmove', this.onTouch);
    removeEventListener('pointermove', this.onMove);
    removeEventListener('pointerup', this.onUp);
    removeEventListener('pointercancel', this.onUp);
    removeEventListener('resize', this.onResize);
    this.scene.traverse(o => {
      o.geometry?.dispose?.();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.map?.dispose?.(); m.dispose?.(); });
    });
    this.renderer.dispose();
  }
}

/** Does this browser do WebGL at all? */
export function canDo3D(){
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
