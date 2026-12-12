// ---------- The four walks, in three dimensions ----------
//
// Every stage's walk is a real place you can look around rather than a flat
// strip at the top of the page: the park, the beach, the swamp and the
// mountain. Drag to turn, pinch or scroll to get closer.
//
// **Nothing moves on its own.** The scene is still until you touch it, and it
// only draws a frame when the view actually changes — no animation loop, no
// drift, nothing wandering about behind the lessons you are trying to read.
// That also makes four of them on one page cheap.
//
// Everything is built out of boxes, cylinders, cones and spheres — there is no
// model file to download and nothing is fetched. three.js itself is vendored
// in ../vendor/, like the other 3D games on this account.
//
// Each place has ten things standing in it, two of them with sums on, the
// Ningy-Ningy canteen somewhere it has no business being, and — at the near
// end of the path — the START pedestal with your own milbil on top.

import * as THREE from 'three';

const PALETTE = {
  grass:  0x8fd16a,
  sand:   0xe8d8a8,
  sea:    0x4fa8d8,
  bog:    0x5f7a52,
  murk:   0x3e5c46,
  rock:   0x9a958c,
  snow:   0xffffff,
  pine:   0x2f6b3a,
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
// Shared between the four places. Nothing here animates.

/** A milbil: the same box-with-a-face-and-four-sticks, as a solid. */
function milbil(colour = 0x8b7bff, scale = 1){
  const g = new THREE.Group();
  const line = new THREE.Color(colour);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.7), mat(0xffffff));
  body.position.y = 1.5; body.castShadow = true;
  g.add(body);

  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.8),
    new THREE.MeshBasicMaterial({ color: line, transparent: true, opacity: 0.35, side: THREE.BackSide }));
  shell.position.y = 1.5;
  g.add(shell);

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
  g.add(stick(-0.55, -0.95, 1.5, 1.95), stick(0.55, 0.95, 1.5, 1.95),
        stick(-0.3, -0.36, 0.75, 0.02), stick(0.3, 0.36, 0.75, 0.02));

  g.scale.setScalar(scale);
  return g;
}

/** A plinth with a sum on the front and back, and a milbil standing on top. */
function statue(sum, colour, stone = PALETTE.stone){
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 2.2), mat(stone));
  base.position.y = 0.2; base.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.7), mat(stone));
  plinth.position.y = 1.5; plinth.castShadow = true;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshBasicMaterial({ map: textTexture([sum], { bg:'#efe9dc', size: 46 }) }));
  plaque.position.set(0, 1.6, 0.861);
  const back = plaque.clone();
  back.position.z = -0.861; back.rotation.y = Math.PI;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.9), mat(stone));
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
  const drum = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 2.4), [face, face, plain, plain, face, face]);
  drum.position.y = 1.05; drum.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 2.7), mat(PALETTE.stone));
  cap.position.y = 2.0;
  const who = milbil(colour, 1.15);
  who.position.y = 2.11;
  g.add(step, drum, cap, who);
  return g;
}

/** A post with a board on it. Used for noticeboards, tide boards and markers. */
function board(lines, { bg = '#fffdf8', w = 2.3, h = 1.4, post = PALETTE.wood } = {}){
  const g = new THREE.Group();
  for (const x of [-w / 2.6, w / 2.6]){
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), mat(post));
    p.position.set(x, 0.95, 0);
    g.add(p);
  }
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat(post));
  panel.position.y = 1.9 + h / 4; panel.castShadow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.87, h * 0.82),
    new THREE.MeshBasicMaterial({ map: textTexture(lines, { bg, size: lines.length > 1 ? 34 : 42 }) }));
  face.position.set(0, panel.position.y, 0.07);
  const back = face.clone();
  back.position.z = -0.07; back.rotation.y = Math.PI;
  g.add(panel, face, back);
  return g;
}

function tree(leaf = PALETTE.leaf, trunkH = 2.2){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, trunkH, 7), mat(PALETTE.trunk));
  trunk.position.y = trunkH / 2; trunk.castShadow = true;
  g.add(trunk);
  for (const [x, y, z, r] of [[0, trunkH + 0.8, 0, 1.5], [-0.8, trunkH + 0.3, 0.3, 1.0], [0.7, trunkH + 0.4, -0.4, 1.1]]){
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(leaf));
    b.position.set(x, y, z); b.castShadow = true;
    g.add(b);
  }
  return g;
}

function pine(h = 5){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, h * 0.35, 6), mat(0x6b4a2b));
  trunk.position.y = h * 0.17;
  g.add(trunk);
  for (let i = 0; i < 3; i++){
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5 - i * 0.38, h * 0.42, 9), mat(PALETTE.pine));
    c.position.y = h * (0.3 + i * 0.22); c.castShadow = true;
    g.add(c);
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

/** A hut. On stilts for the swamp, on the ground everywhere else. */
function hut({ stilts = 0, roof = PALETTE.roof, wall = PALETTE.wall } = {}){
  const g = new THREE.Group();
  if (stilts) for (const [x, z] of [[-1.5, -1.2], [1.5, -1.2], [-1.5, 1.2], [1.5, 1.2]]){
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, stilts, 6), mat(0x7a5a3a));
    p.position.set(x, stilts / 2, z);
    g.add(p);
  }
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 3), mat(wall));
  walls.position.y = stilts + 1.1; walls.castShadow = true;
  const top = new THREE.Mesh(new THREE.ConeGeometry(3, 1.2, 4), mat(roof));
  top.position.y = stilts + 2.8; top.rotation.y = Math.PI / 4; top.castShadow = true;
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.3), mat(0x5a3a22));
  door.position.set(0, stilts + 0.75, 1.51);
  g.add(walls, top, door);
  return g;
}

/** The Ningy-Ningy canteen. It gets everywhere. */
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

/** Flat water with a stone rim, and ducks if you want them. */
function water(r, { colour = PALETTE.water, rim = true, ducks = 0 } = {}){
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CircleGeometry(r, 26),
    new THREE.MeshLambertMaterial({ color: colour, transparent: true, opacity: 0.92 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.06;
  g.add(top);
  if (rim){
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.18, 8, 28), mat(PALETTE.stone));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.1;
    g.add(ring);
  }
  for (let i = 0; i < ducks; i++){
    const d = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), mat(0xffffff));
    b.scale.set(1.3, 0.85, 1);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xffffff));
    h.position.set(0.36, 0.3, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), mat(PALETTE.gold));
    beak.position.set(0.58, 0.28, 0); beak.rotation.z = -Math.PI / 2;
    d.add(b, h, beak);
    const a = (i / ducks) * 6.28 + 0.7;
    d.position.set(Math.cos(a) * r * 0.4, 0.3, Math.sin(a) * r * 0.4);
    d.rotation.y = -a;
    g.add(d);
  }
  return g;
}

// ------------------------------------------------- pieces for one place ---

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

/** A deck on posts, striding out over water. */
function pier(len = 16){
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, len), mat(PALETTE.wood));
  deck.position.set(0, 1.6, -len / 2 + 1); deck.castShadow = true;
  g.add(deck);
  for (let z = 1; z > -len + 1; z -= 3.2) for (const x of [-1.2, 1.2]){
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 6), mat(0x8a6038));
    p.position.set(x, 0.3, z);
    g.add(p);
  }
  for (let z = 1; z > -len + 1; z -= 2.2) for (const x of [-1.45, 1.45]){
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 5), mat(0x8a6038));
    r.position.set(x, 2.2, z);
    g.add(r);
  }
  for (const x of [-1.45, 1.45]){
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, len), mat(0x8a6038));
    rail.position.set(x, 2.7, -len / 2 + 1);
    g.add(rail);
  }
  return g;
}

function lighthouse(){
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 8, 14), mat(0xffffff));
  tower.position.y = 4; tower.castShadow = true;
  g.add(tower);
  for (const y of [2.2, 4.6]){
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.62 - (y - 2.2) * 0.1, 1.72 - (y - 2.2) * 0.1, 1, 14), mat(PALETTE.roof));
    band.position.y = y;
    g.add(band);
  }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.2, 12), mat(PALETTE.gold));
  lamp.position.y = 8.4;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1, 12), mat(PALETTE.ink));
  cap.position.y = 9.5;
  g.add(lamp, cap);
  return g;
}

function icecreamVan(){
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 2.1), mat(0xbfe6ff));
  box.position.y = 1.5; box.castShadow = true;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 2), mat(0x8fd1ff));
  cab.position.set(2.7, 1.2, 0);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 10), mat(0xe8b25c));
  cone.position.set(-0.6, 3.4, 0); cone.rotation.z = Math.PI;
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mat(0xff9ec4));
  scoop.position.set(-0.6, 4.2, 0);
  g.add(box, cab, cone, scoop);
  for (const x of [-1.2, 2.1]){
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12), mat(PALETTE.ink));
    w.position.set(x, 0.5, 1); w.rotation.x = Math.PI / 2;
    const w2 = w.clone(); w2.position.z = -1;
    g.add(w, w2);
  }
  return g;
}

function deckchair(){
  const g = new THREE.Group();
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.6), mat(0xff6fae));
  cloth.position.set(0, 0.85, 0); cloth.rotation.x = -0.5; cloth.castShadow = true;
  g.add(cloth);
  for (const [x, z, r] of [[-0.6, 0.5, 0.5], [0.6, 0.5, 0.5], [-0.6, -0.5, -0.5], [0.6, -0.5, -0.5]]){
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 5), mat(PALETTE.wood));
    leg.position.set(x, 0.55, z); leg.rotation.x = r;
    g.add(leg);
  }
  return g;
}

function gull(){
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mat(0xffffff));
  b.scale.set(1.4, 0.9, 0.9);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(0xffffff));
  h.position.set(0.32, 0.22, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), mat(PALETTE.gold));
  beak.position.set(0.5, 0.2, 0); beak.rotation.z = -Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 6), mat(0xd8d8d8));
  tail.position.set(-0.42, 0.05, 0); tail.rotation.z = Math.PI / 2;
  g.add(b, h, beak, tail);
  return g;
}

/** A sandcastle with a flag that has a sum on it. */
function sandcastle(sum){
  const g = new THREE.Group();
  const SAND = 0xdcc38a;
  for (const [x, z, r, h] of [[0, 0, 1.2, 2.4], [-1.5, 1.0, 0.75, 1.6], [1.5, 1.0, 0.75, 1.6], [0, -1.6, 0.75, 1.6]]){
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 10), mat(SAND));
    t.position.set(x, h / 2, z); t.castShadow = true;
    const top = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, r * 0.9, 10), mat(SAND));
    top.position.set(x, h + r * 0.45, z);
    g.add(t, top);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 3.4), mat(SAND));
  wall.position.y = 0.45;
  g.add(wall);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 5), mat(PALETTE.ink));
  pole.position.y = 3.9;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.95),
    new THREE.MeshBasicMaterial({ map: textTexture([sum], { bg:'#ffffff', size: 42 }), side: THREE.DoubleSide }));
  flag.position.set(1.1, 4.4, 0);
  g.add(pole, flag);
  return g;
}

function boardwalk(len = 20, wide = 2.6){
  const g = new THREE.Group();
  for (let z = 0; z < len; z += 1.1){
    const plank = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.14, 0.85), mat(PALETTE.wood));
    plank.position.set(0, 0.9, -z); plank.receiveShadow = true;
    g.add(plank);
  }
  for (let z = 0; z < len; z += 3.3) for (const x of [-wide / 2 + 0.2, wide / 2 - 0.2]){
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 6), mat(0x6b4a2b));
    p.position.set(x, 0.1, -z);
    g.add(p);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 5), mat(0x6b4a2b));
    rail.position.set(x, 1.5, -z);
    g.add(rail);
  }
  for (const x of [-wide / 2 + 0.2, wide / 2 - 0.2]){
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, len), mat(0x6b4a2b));
    top.position.set(x, 2.0, -len / 2);
    g.add(top);
  }
  return g;
}

function reeds(n = 14, spread = 3){
  const g = new THREE.Group();
  for (let i = 0; i < n; i++){
    const a = Math.random() * 6.28, d = Math.random() * spread;
    const h = 2.2 + Math.random() * 1.8;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 5), mat(0x7aa84a));
    stem.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d);
    stem.rotation.z = (Math.random() - 0.5) * 0.3;
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 6), mat(0x9a7a3a));
    head.position.set(stem.position.x, h + 0.2, stem.position.z);
    g.add(stem, head);
  }
  return g;
}

function frog(){
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), mat(0x5fbf4a));
  b.scale.set(1.3, 0.8, 1.1); b.position.y = 0.8; b.castShadow = true;
  g.add(b);
  for (const x of [-0.42, 0.42]){
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(0xffffff));
    e.position.set(x, 1.5, 0.45);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mat(PALETTE.ink));
    p.position.set(x, 1.55, 0.7);
    g.add(e, p);
  }
  for (const x of [-1.1, 1.1]){
    const leg = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), mat(0x4faa3a));
    leg.scale.set(1, 0.6, 1.4); leg.position.set(x, 0.35, -0.3);
    g.add(leg);
  }
  return g;
}

function lilypad(){
  const p = new THREE.Mesh(new THREE.CircleGeometry(0.8, 12), mat(0x4f9a3a));
  p.rotation.x = -Math.PI / 2; p.position.y = 0.09;
  return p;
}

function heron(){
  const g = new THREE.Group();
  const leg = (x) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), mat(0xd8c070)); l.position.set(x, 0.9, 0); return l; };
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mat(0xdfe6ea));
  body.scale.set(1.5, 0.9, 0.9); body.position.y = 2.1;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 1.4, 6), mat(0xdfe6ea));
  neck.position.set(0.45, 2.9, 0); neck.rotation.z = -0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat(0xdfe6ea));
  head.position.set(0.72, 3.6, 0);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.6, 6), mat(PALETTE.gold));
  beak.position.set(1.08, 3.58, 0); beak.rotation.z = -Math.PI / 2;
  g.add(leg(-0.15), leg(0.15), body, neck, head, beak);
  return g;
}

/** A plank bridge with rope handrails, for the gorge. */
function ropeBridge(len = 11){
  const g = new THREE.Group();
  for (let z = -len / 2; z <= len / 2; z += 0.9){
    const sag = Math.cos((z / len) * Math.PI) * 0.5;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2, 0.12, 0.6), mat(PALETTE.wood));
    plank.position.set(0, 2.6 - 0.5 + sag * 0.6, z);
    g.add(plank);
  }
  for (const x of [-1.05, 1.05]){
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), mat(0x8a6038));
    rope.position.set(x, 3.4, 0);
    g.add(rope);
  }
  for (const z of [-len / 2, len / 2]) for (const x of [-1.05, 1.05]){
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.4, 6), mat(0x6b4a2b));
    post.position.set(x, 2.4, z);
    g.add(post);
  }
  return g;
}

function waterfall(h = 9){
  const g = new THREE.Group();
  const cliff = new THREE.Mesh(new THREE.BoxGeometry(11, h, 4), mat(PALETTE.rock));
  cliff.position.y = h / 2; cliff.castShadow = true;
  for (const [x, z, r] of [[-4.6, 2.2, 1.5], [4.8, 2.4, 1.2], [-6.2, 0.4, 1.1], [6, -0.6, 1.4]]){
    const b = boulder(r);
    b.position.set(x, r * 0.6, z);
    g.add(b);
  }
  // The cliff is 4 deep, so the water has to hang clear of its face.
  const fall = new THREE.Mesh(new THREE.BoxGeometry(2.6, h * 0.92, 0.4),
    new THREE.MeshLambertMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.85 }));
  fall.position.set(0, h * 0.46, 2.15);
  // A shoulder of rock, so the cliff is not one flat slab against the sky.
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(5, h * 0.55, 3.4), mat(0x8d887f));
  shoulder.position.set(-6.4, h * 0.28, -0.6); shoulder.castShadow = true;
  const lip = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.5, 4.4), mat(0x8d887f));
  lip.position.y = h + 0.2;
  const pool = water(3.4, { colour: 0x9fd8f0, rim: false });
  pool.position.set(0, 0, 4.4);
  g.add(cliff, shoulder, lip, fall, pool);
  return g;
}

function cairn(){
  const g = new THREE.Group();
  let y = 0;
  for (const r of [1.1, 0.85, 0.65, 0.45, 0.28]){
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(PALETTE.rock));
    s.position.y = y + r * 0.6; s.rotation.y = Math.random() * 3; s.castShadow = true;
    g.add(s);
    y += r * 1.1;
  }
  return g;
}

function boulder(r = 1.2){
  const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(PALETTE.rock));
  b.position.y = r * 0.6; b.rotation.set(Math.random(), Math.random(), Math.random());
  b.castShadow = true;
  return b;
}

/** The peak itself, with snow on top and a flag. */
function peak(h = 20, r = 13){
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat(PALETTE.rock));
  rock.position.y = h / 2; rock.castShadow = true; rock.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.3, 7), mat(PALETTE.snow));
  cap.position.y = h * 0.86;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 5), mat(PALETTE.ink));
  pole.position.y = h + 1.2;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9),
    new THREE.MeshBasicMaterial({ map: textTexture(['TOP'], { bg:'#ffc531', size: 56 }), side: THREE.DoubleSide }));
  flag.position.set(0.85, h + 1.8, 0);
  g.add(rock, cap, pole, flag);
  return g;
}

// ------------------------------------------------------------ the places ---
// One builder per stage. Each returns a group holding everything that stands
// in that place; the ground, sky and light are the same machinery for all
// four and live in World below.

/** Put a thing down at x/z, turned to face ry, and keep whatever y it set. */
function at(g, thing, x, z, ry = 0){
  thing.position.x = x;
  thing.position.z = z;
  thing.rotation.y = ry;
  g.add(thing);
  return thing;
}

/** The path you walk along: a long strip of worn ground. */
function path(len = 42, wide = 3.4, colour = PALETTE.path){
  const p = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.1, len), mat(colour));
  p.position.set(0, 0.05, -len / 2 + 6);
  p.receiveShadow = true;
  return p;
}

const MILBIL_COLOURS = [0xff8fc0, 0x6fd3c7, 0xffc531, 0x8b7bff, 0x7ad46a, 0xff9a5c];

/** A handful of milbils standing about, so the place is not empty. */
function crowd(g, spots){
  spots.forEach(([x, z, ry], i) => at(g, milbil(MILBIL_COLOURS[i % MILBIL_COLOURS.length], 0.9), x, z, ry));
}

// --- stage 1: the park ---
function buildPark(colour){
  const g = new THREE.Group();
  g.add(path(44));
  at(g, gates(), 0, -2);
  at(g, pedestal(colour), 0, -6);
  at(g, board(['THE PARK', '20 lessons']), 4.4, -11, -0.5);
  at(g, water(4.5, { ducks: 3 }), -9.5, -12);
  at(g, statue('7 × 8 = 56', 0x6fd3c7), 6.5, -16, -0.4);
  at(g, bandstand(), 9.5, -15);
  at(g, cafe(), -11, -21, 0.35);
  at(g, statue('−4 + 9 = 5', 0xffc531), -5.5, -28, 0.3);
  at(g, canteen(), 11, -29, -1.9);
  for (const [x, z] of [[3.1, -13], [-3.1, -17], [3.1, -25], [-3.1, -33]]) at(g, bench(), x, z, x > 0 ? -1.57 : 1.57);
  for (const [x, z] of [[-7, 2], [8, -2], [-13, -12], [13, -8], [-9, -17], [12, -22], [-14, -26], [7, -34], [-8, -36]])
    at(g, tree(PALETTE.leaf, 2 + (x % 3) * 0.3), x, z);
  crowd(g, [[-2.2, -3, 0.4], [2.4, -17, -2.6], [-2.6, -24, 1.2], [2.2, -33, 3]]);
  return g;
}

// --- stage 2: the beach ---
function buildBeach(colour){
  const g = new THREE.Group();

  // The sea lies to the left; the shoreline runs down the walk at x = -11.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 240),
    new THREE.MeshLambertMaterial({ color: PALETTE.sea, transparent: true, opacity: 0.94 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-131, 0.08, -20);
  g.add(sea);
  // Wet sand where the two meet.
  const wet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 90), mat(0xd9c48e));
  wet.position.set(-9.6, 0.07, -20);
  g.add(wet);

  g.add(path(44, 3.2, 0xf0e4bd));
  at(g, pedestal(colour), 0, -5);
  at(g, board(['THE BEACH', '20 lessons'], { bg:'#e8f6ff' }), 4.4, -10, -0.5);
  at(g, icecreamVan(), 7, -15, -1.4);
  at(g, pier(17), -11, -10, Math.PI / 2);
  at(g, gull(), -3.4, -13, 0.6);
  at(g, sandcastle('3/4 = 75%'), 3.4, -17);
  at(g, deckchair(), -5, -11, 1.2);
  at(g, deckchair(), -6.2, -21, 0.7);
  at(g, deckchair(), 5.4, -25, -0.6);
  at(g, statue('½ of 18 = 9', 0xff8fc0, 0xeadcb6), 6, -23, -0.5);
  at(g, lighthouse(), -22, -34);
  at(g, canteen(), 9, -32, -1.9);
  for (const [x, z] of [[8, 1], [-5, -29], [10, -14], [-7, -36], [9, -40]]) at(g, tree(0x5fbf6a, 3.4), x, z);
  crowd(g, [[-2.4, -4, 0.3], [2.6, -11, -2.4], [-2.8, -27, 1.5], [2.4, -35, 3]]);
  return g;
}

// --- stage 3: the swamp ---
function buildSwamp(colour){
  const g = new THREE.Group();

  // Standing water over the whole floor, with the boardwalk above it.
  const bog = new THREE.Mesh(new THREE.CircleGeometry(60, 34),
    new THREE.MeshLambertMaterial({ color: PALETTE.murk, transparent: true, opacity: 0.88 }));
  bog.rotation.x = -Math.PI / 2;
  bog.position.y = 0.3;
  g.add(bog);

  // A dry mound to start from.
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5, 0.9, 16), mat(0x7b8c5e));
  mound.position.set(0, 0.45, -4); mound.receiveShadow = true;
  g.add(mound);

  at(g, pedestal(colour), 0, -4).position.y = 0.9;
  at(g, board(['THE SWAMP', '20 lessons'], { bg:'#e6f0dc' }), 4.6, -10, -0.6);
  at(g, boardwalk(19), 0, -8);
  at(g, ropeBridge(11), 0, -32.5);
  at(g, boardwalk(9), 0, -38);
  for (const [x, z] of [[-4, -4], [5, -9], [-6, -15], [4.6, -22], [-5, -30], [6, -36]]) at(g, reeds(14, 2.6), x, z);
  for (const [x, z] of [[-3.4, -7], [3.6, -12], [-4.2, -19], [3.2, -31]]) at(g, lilypad(), x, z);
  at(g, frog(), 3.6, -11, -0.8);
  at(g, heron(), -4.6, -17, 0.9);
  at(g, statue('A = l × w', 0x7ad46a, 0xb9b39f), -7.5, -9, 0.5);
  at(g, hut({ stilts: 1.8 }), 8, -21, -0.5);
  at(g, canteen(), 11.5, -14, -2.1);
  at(g, statue('360° in a turn', 0x6fd3c7, 0xb9b39f), 7, -33, -0.4);
  for (const [x, z] of [[-9, 1], [10, -5], [-11, -24], [12, -29], [-10, -38]]) at(g, tree(0x5c7a46, 2.6), x, z);
  crowd(g, [[-1.6, -5, 0.3], [1.7, -16, -2.5], [-1.7, -34, 1.4]]);
  return g;
}

// --- stage 4: the mountain ---
function buildMountain(colour){
  const g = new THREE.Group();
  g.add(path(44, 3, 0xbdae94));
  at(g, pedestal(colour), 0, -5);
  at(g, board(['THE MOUNTAIN', '20 lessons'], { bg:'#eef4ff' }), 4.4, -10, -0.5);
  at(g, cairn(), 4.4, -14);
  at(g, statue('x + 7 = 12', 0xffc531, 0xa8a49a), -6, -11, 0.4);
  at(g, hut({ roof: 0x7a5a3a, wall: 0xe8e2d4 }), -9, -16, 0.6);
  at(g, ropeBridge(12), 0, -20);
  at(g, waterfall(10), -14, -27, 0.5);
  at(g, statue('2 + 3 × 4 = 14', 0xff8fc0, 0xa8a49a), 6.5, -30, -0.5);
  at(g, canteen(), 10, -35, -2.0);
  at(g, peak(18, 14), 0, -62);
  for (const [x, z, h] of [[-7, 2, 5], [8, -3, 6], [-11, -7, 4.4], [12, -13, 5.6], [-13, -20, 5],
                           [13, -24, 4.6], [-10, -33, 6], [11, -41, 5.2], [-14, -44, 4.8], [7, -46, 5.4]])
    at(g, pine(h), x, z);
  for (const [x, z, r] of [[5, -4, 1.1], [-4.6, -6, 0.8], [6.2, -17, 1.3], [-5.4, -24, 1.0], [5, -38, 1.2], [-6, -40, 0.9]])
    at(g, boulder(r), x, z);
  crowd(g, [[-2.2, -5, 0.4], [2.3, -14, -2.6], [-2.3, -32, 1.3]]);
  return g;
}

// How each place is lit, coloured and first looked at. `az` is where the
// camera stands around the walk (0 = at the near end, looking down it), `pol`
// how high above it, `dist` how far back.
const VIEW = {
  1: { ground: PALETTE.grass, sky: 0xd4eeff, fog: 64, build: buildPark,
       target: [0, 2.4, -12], dist: 24, az: 0.0, pol: 1.18 },
  2: { ground: PALETTE.sand,  sky: 0xdff2ff, fog: 74, build: buildBeach,
       target: [-1, 2.4, -13], dist: 25, az: 0.12, pol: 1.19 },
  3: { ground: PALETTE.bog,   sky: 0xdce8d2, fog: 58, build: buildSwamp,
       target: [0, 2.6, -13], dist: 23, az: -0.1, pol: 1.16 },
  4: { ground: 0xb3aa9c,      sky: 0xe8f1ff, fog: 115, build: buildMountain,
       target: [0, 5.0, -18], dist: 32, az: 0.0, pol: 1.20 },
};

// The page has three themes, so the walks have three moods — Night Mode is
// not four blazing summer afternoons sitting inside a dark page. `mul` is how
// far every colour in the place is pulled down towards black.
const MOOD = {
  day:   { sky: null,     sun: 0.80, amb: 0.90, mul: 1.00, warm: 0xfff6e2 },
  night: { sky: 0x1b2242, sun: 0.30, amb: 0.55, mul: 0.46, warm: 0x9fb0ff },
  board: { sky: 0x17392b, sun: 0.40, amb: 0.75, mul: 0.60, warm: 0xd6f0cc },
};

/** Pull every colour in a place down towards black, each material once. */
function dim(root, mul){
  if (mul === 1) return;
  const seen = new Set();
  root.traverse(o => {
    const m = o.material;
    if (!m) return;
    for (const one of Array.isArray(m) ? m : [m]){
      if (seen.has(one)) continue;
      seen.add(one);
      one.color?.multiplyScalar(mul);
    }
  });
}

// ------------------------------------------------------------- the world ---

/** Let go of every geometry, material and texture hanging off a scene. */
function disposeTree(root){
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material;
    if (!m) return;
    for (const one of Array.isArray(m) ? m : [m]){
      if (one.map) one.map.dispose();
      one.dispose();
    }
  });
}

let webgl = null;
/** Can this browser draw any of this? Asked once, then remembered. */
export function canDo3D(){
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement('canvas');
    webgl = !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl');
  } catch {
    webgl = false;
  }
  return webgl;
}

/**
 * One of the four places, drawn into one canvas.
 *
 * It draws a frame when it is made, when the canvas changes size, and when
 * you move the view — and at no other time. There is no animation loop, so
 * four of these sitting on one page cost nothing once they are up.
 */
export class World {
  constructor(canvas, stageId, { colour = 0x8b7bff } = {}){
    const v = VIEW[stageId] || VIEW[1];
    this.canvas = canvas;
    this.dead = false;
    this.queued = false;
    this.az = v.az; this.pol = v.pol; this.dist = v.dist;
    this.near = v.dist * 0.45; this.far = v.dist * 1.8;
    this.target = new THREE.Vector3(...v.target);
    this.pointers = new Map();
    this.pinch = 0;
    this.lastDrag = 0;

    const mood = MOOD[document.body.dataset.theme] || MOOD.day;
    const sky = new THREE.Color(mood.sky ?? v.sky);
    if (mood.sky === null) sky.multiplyScalar(mood.mul);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky.clone(), v.fog * 0.4, v.fog);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);

    const hemi = new THREE.HemisphereLight(0xffffff, v.ground, mood.amb);
    const sun = new THREE.DirectionalLight(mood.warm, mood.sun);
    sun.position.set(16, 30, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const s = 38;
    const sc = sun.shadow.camera;
    sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 1; sc.far = 100;
    sc.updateProjectionMatrix();
    this.scene.add(hemi, sun, sun.target);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(72, 44), mat(v.ground));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const place = v.build(colour);
    dim(ground, mood.mul);
    dim(place, mood.mul);
    this.scene.add(ground, place);

    this.onDown = e => this.down(e);
    this.onMove = e => this.move(e);
    this.onUp = e => this.up(e);
    this.onWheel = e => this.wheel(e);
    this.onLost = e => { e.preventDefault(); this.dead = true; };
    this.onBack = () => { this.dead = false; this.draw(); };
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onBack);

    if (window.ResizeObserver){
      this.ro = new ResizeObserver(() => this.draw());
      this.ro.observe(canvas);
    }
    this.draw();
  }

  // --- looking about ---

  down(e){
    if (this.dead) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) this.pinch = this.gap();
    this.canvas.setPointerCapture?.(e.pointerId);
  }

  move(e){
    const was = this.pointers.get(e.pointerId);
    if (!was || this.dead) return;
    const dx = e.clientX - was.x, dy = e.clientY - was.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.pointers.size >= 2){
      const now = this.gap();
      if (this.pinch > 0 && now > 0) this.zoom(this.pinch / now);
      this.pinch = now;
    } else {
      this.az -= dx * 0.008;
      this.pol = Math.min(1.46, Math.max(0.3, this.pol - dy * 0.006));
    }
    this.lastDrag = Date.now();
    this.draw();
  }

  up(e){
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = 0;
    this.canvas.releasePointerCapture?.(e.pointerId);
  }

  /** How far apart the two fingers are. */
  gap(){
    const [a, b] = [...this.pointers.values()];
    return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  /**
   * The wheel only zooms once you have actually taken hold of the scene (or
   * are pinching a trackpad). Otherwise it scrolls the page, as it should —
   * the walk sits in the middle of a long list of lessons, and a scene that
   * swallowed the scroll would be a menace.
   */
  wheel(e){
    if (this.dead) return;
    if (!e.ctrlKey && Date.now() - this.lastDrag > 4000) return;
    e.preventDefault();
    this.zoom(1 + Math.sign(e.deltaY) * 0.12);
    this.draw();
  }

  zoom(by){
    this.dist = Math.min(this.far, Math.max(this.near, this.dist * by));
  }

  // --- drawing, once ---

  /** Ask for one frame. Several asks before the next frame make one frame. */
  draw(){
    if (this.dead || this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      if (!this.dead) this.frame();
    });
  }

  frame(){
    const c = this.canvas;
    const w = c.clientWidth || 1, h = c.clientHeight || 1;
    if (c.width !== Math.round(w * this.renderer.getPixelRatio()) || this.lastH !== h){
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.lastH = h;
    }
    const sp = Math.sin(this.pol);
    this.camera.position.set(
      this.target.x + Math.sin(this.az) * sp * this.dist,
      this.target.y + Math.cos(this.pol) * this.dist,
      this.target.z + Math.cos(this.az) * sp * this.dist,
    );
    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(){
    this.dead = true;
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    c.removeEventListener('wheel', this.onWheel);
    c.removeEventListener('webglcontextlost', this.onLost);
    c.removeEventListener('webglcontextrestored', this.onBack);
    this.ro?.disconnect();
    disposeTree(this.scene);
    this.renderer.dispose();
  }
}
