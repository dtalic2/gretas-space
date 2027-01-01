// ---------- One chase ----------
// Distances: every runner has s (metres along the road), x (sideways) and y (height).
// The policeman always runs. Steering, jumping, sliding, smashing and grabbing are here,
// along with the crook's getaway, the opening scene and the arrest.

import * as THREE from 'three';
import { CASES, LEVELS, PHYS, RIDES } from './cases.js';
import { makeCop, makeCrook, makeDog, folkGeometry, heroMat, lootItem } from './characters.js';
import { PROPS, SETS, propGeometry, WALLS, wallGeometry, holeShape, donutGeometry, coffeeGeometry, boneGeometry, shieldGeometry } from './props.js';
import { PLACES, CH } from './town.js';
import { uber, fx } from './materials.js';
import { Kit, rand } from './kit.js';
import * as F from './furniture.js';
import { SPR } from './fx.js';
import { bendPoint } from './bend.js';
import { sfx, playMusic, setHeat } from './audio.js';
import { rides } from './rides.js';
import { air } from './air.js';
import { planePick, dronePick, rideMat } from './vehicles.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils,
  PI = Math.PI;
const COLS = [-3.0, 0, 3.0],
  V = new THREE.Vector3(),
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P3 = new THREE.Vector3(),
  S3 = new THREE.Vector3(1, 1, 1);
// which method draws each state of the game
const FRAME = { menu: 'menu', intro: 'introFrame', run: 'run', busted: 'busted', gone: 'gone', rest: 'rest', still: 'still' };
export const propMat = uber({ hero: true });

export class Game {
  constructor(app) {
    Object.assign(this, app);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.state = 'menu';
    this.items = [];
    this.walls = [];
    this.donuts = [];
    this.folk = new Map();
    this.crooks = {};
    this.seq = [];
    this.t = 0;
    this.shake = 0;
    this.slow = 1;
    this.speedFx = 0;
    this.fade = 1;
    this.cop = makeCop(this.save.gear, this.save.officer);
    this.scene.add(this.cop.root);
    this.dog = makeDog();
    this.dog.root.visible = false;
    this.scene.add(this.dog.root);
    const inst = (g, n) => {
      const m = new THREE.InstancedMesh(g, propMat, n);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = true;
      this.scene.add(m);
      return m;
    };
    this.donutMesh = inst(donutGeometry(), 70);
    this.pickMeshes = { coffee: inst(coffeeGeometry(), 6), bone: inst(boneGeometry(), 6), shield: inst(shieldGeometry(), 6), plane: inst(planePick(), 6), drone: inst(dronePick(), 6) };
    this.makeVehicles();
    this.makeBirds();
    this.makeArrow();
    this.makeRides();
    this.makeAir();
    this.camP = new THREE.Vector3(0, 3, 8);
    this.camT = new THREE.Vector3();
    this.camMode = 'menu';
    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 28, 20),
      new THREE.MeshPhysicalMaterial({
        color: 0xffd96a,
        transparent: true,
        opacity: 0.16,
        roughness: 0.05,
        emissive: 0xffb020,
        emissiveIntensity: 0.35,
        depthWrite: false,
      }),
    );
    this.bubble.visible = false;
    this.scene.add(this.bubble);
  }
  regear() {
    const o = this.cop.root;
    this.cop = makeCop(this.save.gear, this.save.officer);
    this.cop.root.position.copy(o.position);
    this.cop.root.rotation.copy(o.rotation);
    this.scene.remove(o);
    o.traverse(m => m.geometry?.dispose());
    this.scene.add(this.cop.root);
  }
  /** Somebody else takes the case: new face, new plane. */
  swapOfficer() {
    this.regear();
    this.paintPlane();
    this.menuPose = ['salute', 'wave', 'cheer'][Math.floor(Math.random() * 3)];
    this.menuT = 1.7;
    this.cop.mouth('smile');
    this.cop.root.position.set(this.menuX ?? 0, 0, -this.p.s);
  }
  makeVehicles() {
    const mesh = fn => {
      const k = new Kit();
      fn(k);
      const m = new THREE.Mesh(k.build(), propMat);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.visible = false;
      this.scene.add(m);
      return m;
    };
    this.van = mesh(k => F.van(k, { c: 0x3a3346, tash: 1, night: 1 }));
    this.car = mesh(k => F.car(k, { c: 0xf4f7fb, police: 1, night: 1 }));
    this.lights = [0xff2020, 0x2050ff].map((c, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.24), new THREE.MeshBasicMaterial({ color: c }));
      m.position.set(i ? 0.3 : -0.3, 1.62, -0.2);
      m.userData.c = new THREE.Color(c);
      this.car.add(m);
      return m;
    });
  }
  makeArrow() {
    const k = new Kit(),
      tip = q => [[-0.42 * q, 0.3], [0, -0.3 * q], [0.42 * q, 0.3], [0.17 * q, 0.3], [0.17 * q, 0.8 * q], [-0.17 * q, 0.8 * q], [-0.17 * q, 0.3]];
    k.slab(tip(1), 0.2, { c: 0xff1f38, e: 0.75, r: 0.4 });
    k.slab(tip(1.28), 0.1, { c: 0xffffff, e: 0.8, r: 0.4 });
    this.arrow = new THREE.Mesh(k.build(), propMat);
    this.arrow.frustumCulled = false;
    this.arrow.visible = false;
    this.scene.add(this.arrow);
  }
  makeBirds() {
    const b = new Kit();
    b.sph(0.13, { c: 0xffffff, r: 0.8, n: 9, sc: [0.75, 0.8, 1.35] });
    b.sph(0.075, { c: 0xffffff, n: 8, pos: [0, 0.1, 0.15] });
    b.cone(0.03, 0.09, { c: 0xffa02a, n: 5, pos: [0, 0.09, 0.25], rot: [PI / 2, 0, 0] });
    b.box(0.1, 0.02, 0.16, { c: 0xdddddd, pos: [0, 0.02, -0.21] });
    const w = new Kit();
    for (const s of [-1, 1])
      w.at(s * 0.05, 0, 0, 0, q => q.box(0.42, 0.018, 0.17, { c: 0xffffff, r: 0.8, pos: [s * 0.2, 0.14, 0], rot: [0, 0, s * 0.6] }));
    this.birdN = 14;
    this.birdMesh = [b, w].map(k => {
      const m = new THREE.InstancedMesh(k.build(), propMat, this.birdN);
      m.frustumCulled = false;
      m.castShadow = true;
      this.scene.add(m);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.birdN * 3).fill(1), 3);
      return m;
    });
    this.birds = [];
    this.birdS = 90;
  }

  // ---------- starting ----------
  crookFor(id) {
    if (!this.crooks[id]) {
      const c = makeCrook(id);
      c.root.visible = false;
      this.scene.add(c.root);
      this.crooks[id] = c;
    }
    return this.crooks[id];
  }
  async prepare(caseIdx, patrol = false) {
    const c = (this.case = CASES[caseIdx]);
    this.patrol = patrol;
    await this.world.load(c.place, async p => {
      this.ui.loading(p * 0.8);
      await new Promise(r => setTimeout(r, 0));
    });
    this.setAir();
    const env = this.world.env;
    for (const m of [propMat, heroMat, rideMat, ...this.debris.sets.map(s => s.m.material)]) m.envMapIntensity = env;
    this.reset();
    if (this.crook) this.crook.root.visible = false;
    this.crook = this.crookFor(c.crook);
    this.crook.crookId = c.crook;
    for (const id of patrol ? CASES.map(q => q.crook) : [c.crook]) this.boatFor(id); // built now, so nothing hitches mid-chase
  }
  setAir() {
    this.air.set(PLACES[this.case.place].air, this.quality.air);
  }
  reset() {
    const c = this.case;
    this.clear();
    this.lv = LEVELS[this.save.settings.level] || LEVELS.normal;
    this.fails ||= {};
    this.wings = this.save.settings.rides !== 'rings'; // the plane and drone are there the whole time
    this.help = this.patrol ? 0 : Math.min(3, this.fails[c.id] || 0) * 0.45;
    this.R = rand((Math.random() * 1e6) | 0);
    this.world.layout(c.id.length * 7 + (c.length % 13), this.patrol ? [7, 17, 27, 37, 47, 57, 67, 77, 87, 97] : c.halls);
    this.length = this.patrol ? 1e9 : c.length;
    this.p = {
      s: 6,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      v: 0,
      tx: 0,
      ground: true,
      slide: 0,
      stumble: 0,
      safe: 0,
      dash: 0,
      coffee: 0,
      shield: 0,
      dive: 0,
      flat: 0,
      spin: 0,
      fly: 0,
      flyT: 0,
      roll: 0,
      swoop: 0,
      from: 0,
    };
    this.k = { s: 6 + PHYS.startGap, x: 0, y: 0, vy: 0, tx: 0, v: 0, ground: true, slide: 0, boost: 0, bite: 0, look: 0, zig: 0, trick: 4, hop: 0 };
    this.freshBoats(c.grabs, this.patrol ? 110 : this.length * (0.17 + Math.random() * 0.06));
    this.stats = { donuts: 0, smash: 0, bumps: 0, combo: 0, comboT: 0, grabs: 0, time: 0, near: 0, best: 0, caught: 0, hoops: 0, cuffed: 0 };
    this.gap = PHYS.startGap;
    this.canGrab = false;
    this.target = null;
    this.meter = 0.15;
    this.genS = 62;
    this.resetAir();
    this.lastKind = '';
    this.nextWall = 150;
    this.nextPick = 95;
    this.pickI = 0;
    this.timer = this.patrol ? 70 : 0;
    this.hints = {};
    this.birdS = 80;
    this.shown = false;
    this.seq.length = 0;
    this.slow = 1;
    this.dogT = 0;
    this.done = false;
  }
  /** How many boat rides the crook has left, and where the first one starts. */
  freshBoats(n, at) {
    Object.assign(this.k, { boat: 0, boats: n, boatAt: at, boatNext: 0, boatSeen: false, boatT: 0, boatIn: 0, dents: 0, net: 0, cuff: 0, rest: 3, water: null, climb: 0 });
  }
  clear() {
    this.stopRides();
    for (const i of this.items) this.drop(i);
    this.items.length = 0;
    for (const w of this.walls) {
      this.group.remove(w.mesh);
      w.mesh.geometry.dispose();
    }
    this.walls.length = 0;
    this.donuts.length = 0;
    for (const l of this.folk.values()) for (const f of l) this.group.remove(f.m);
    this.folk.clear();
    this.sprites.clear();
    this.debris.clear();
    this.van.visible = this.car.visible = this.dog.root.visible = this.bubble.visible = this.arrow.visible = false;
    this.cop.donut.visible = this.cop.whistleProp.visible = false;
    sfx.siren(false);
    for (const c of Object.values(this.crooks)) {
      c.root.visible = false;
      c.cuffs.visible = false;
      c.sack.visible = true;
      c.root.scale.setScalar(c.o.size);
    }
  }
  drop(i) {
    if (i.mesh) {
      this.group.remove(i.mesh);
      i.mesh = null;
    }
  }

  // ---------- laying out the course ----------
  generate(to) {
    const c = this.case,
      R = this.R;
    let hard = this.patrol ? Math.min(0.85, 0.15 + this.stats.caught * 0.09) : c.hard;
    const end = this.length - 30;
    while (this.genS < to && this.genS < end) {
      const s = this.genS,
        chunk = Math.floor(s / CH),
        hall = this.world.halls.has(chunk);
      const prog = this.patrol ? 0.5 : s / this.length;
      const h = clamp(hard * (0.65 + prog * 0.6), 0, 1);
      const gap = (15.5 - h * 2.2) * this.lv.spacing * ((c.speed * this.lv.speed) / 13.4);
      // walls: at the front of every hall, and now and then across the road
      const hs = Math.ceil(s / CH),
        hallS = hs * CH;
      if (this.world.halls.has(hs) && hallS - s < gap * 0.9) {
        this.addWall(hallS - 0.4, R.pick(PLACES[c.place].walls));
        this.addDonuts(hallS - 9, 0, 5, 0);
        this.genS = hallS + 11;
        continue;
      }
      if (s > this.nextWall && !hall && !this.world.halls.has(chunk + 1) && s % CH > 4 && s % CH < 26) {
        this.addWall(s, R.pick(PLACES[c.place].walls));
        this.addDonuts(s - 8, R.pick([-1.5, 0, 1.5]), 4, 0);
        this.nextWall = s + R.range(170, 240);
        this.genS += gap * 1.05;
        continue;
      }
      const set = SETS[c.place];
      const cells = [null, null, null];
      const free = R.int(0, 2); // one column always has an easy way through
      const kinds = s < 95 ? ['jump', 'soft'] : ['jump', 'slide', 'block', 'soft'];
      const others = [0, 1, 2].filter(i => i !== free);
      if (R.chance(0.2 + h * 0.3) && s > 110) {
        const k = R.pick(hall ? ['jump', 'slide'] : ['jump', 'slide', 'jump']);
        cells.fill(k);
        if (R.chance(0.6)) cells[R.int(0, 2)] = 'soft';
      } // full row
      else {
        for (const i of others) if (R.chance(0.42 + h * 0.42)) cells[i] = R.pick(kinds);
        if (R.chance(0.42)) cells[free] = 'soft';
        if (h > 0.4 && !cells[free] && R.chance(0.3)) cells[free] = R.pick(['jump', 'slide']);
        if (!cells.some(Boolean)) cells[R.pick(others)] = R.pick(['jump', 'soft', 'slide']);
      }
      let good = cells.map((k, i) => [k, i]).filter(([k]) => k !== 'block');
      let last = null;
      cells.forEach((k, i) => {
        if (!k) return;
        let name = R.pick(set[k]);
        if (hall && (name === 'hoist' || name === 'container')) name = k === 'slide' ? 'scaffold' : 'barrels';
        if (name === last && k !== 'soft') name = R.pick(set[k]);
        last = name;
        this.addItem(name, s + R.range(-0.6, 0.6), COLS[i] + R.range(-0.12, 0.12));
      });
      const [k, i] = R.pick(good);
      if (s > this.nextPick) {
        this.nextPick = s + R.range(185, 235);
        const picks = this.wings ? RIDES.always.picks : RIDES.picks,
          type = picks[this.pickI++ % picks.length];
        this.donuts.push({ s: s + 5.5, x: COLS[R.int(0, 2)], y: type === 'plane' || type === 'drone' ? 1.2 : 0.95, type, air: this.wings });
      } else if (this.wings) {
        if (R.chance(0.3)) this.addDonuts(s - 3.6, COLS[i], 5, 0, true); // down low, for a swoop
      } else if (R.chance(0.62)) this.addDonuts(s - 3.6, COLS[i], 5, k === 'jump' ? 1.35 : 0);
      this.genS += gap * R.range(0.92, 1.12);
    }
    if (this.wings) this.generateSky(Math.min(to, this.genS) - 34);
  }
  airOf(name) {
    return RIDES.always.cruise + PROPS[name].air;
  }
  addItem(name, s, x, extra = {}) {
    const d = PROPS[name];
    const it = {
      name,
      d,
      s,
      x,
      x0: x,
      y: 0,
      kind: d.kind,
      w: d.size[0],
      h: d.size[1],
      dp: d.size[2],
      gap: d.gap || 0,
      v: 1 + ((Math.random() * 3) | 0),
      dead: false,
      ...extra,
    };
    this.items.push(it);
    return it;
  }
  addWall(s, kind) {
    const m = new THREE.Mesh(wallGeometry(kind, []), propMat);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.position.set(0, 0, -s);
    m.visible = false;
    this.group.add(m);
    this.walls.push({ s, kind, mesh: m, holes: [], cop: false, crook: false, fall: -1 });
  }
  /** A row of doughnuts. When the plane is always there they float at its height, unless `low`. */
  addDonuts(s, x, n, arc, low) {
    for (let i = 0; i < n; i++)
      this.donuts.push({ s: s + i * 1.75, x, y: 0.75 + (arc ? Math.sin((PI * (i + 0.5)) / n) * arc : 0), type: 'donut', air: this.wings && !low });
  }

  // ---------- opening scene ----------
  intro() {
    this.state = 'intro';
    this.t = 0;
    this.world.behind = 3;
    const { p, k, cop, crook, case: c } = this;
    crook.root.visible = true;
    crook.mouth('smile');
    cop.mouth('smile');
    p.s = 6;
    k.s = 20;
    k.x = 5.5;
    this.camMode = 'cut';
    cop.donut.visible = true;
    if (this.wings) this.park({ x: 2.3, s: 3.4, turn: PI + 0.6, dx: -1.5, dy: 2.5, ds: 5 });
    this.generate(230);
    playMusic(c.place, true);
    this.pose = { cop: 'think', crook: 'tiptoe' };
    const cut = (px, py, pz, tx, ty, tz) => {
      this.originS = tz;
      this.camP.set(px, py, -pz);
      this.camT.set(tx, ty, -tz);
      this.camGo = null;
    };
    const go = (px, py, pz, tx, ty, tz, r = 2) => {
      this.camGo = { p: new THREE.Vector3(px, py, -pz), t: new THREE.Vector3(tx, ty, -tz), r };
    };
    cop.root.rotation.y = 0.5;
    cut(0.2, 1.1, 24.6, 3.6, 1.05, 19.5);
    go(-1.2, 1.35, 23.8, 0.8, 1.15, 19, 1.1);
    this.seq = [
      [0.15, () => this.ui.card(c)],
      [
        2.1,
        () => {
          sfx.gasp();
          this.ui.card(null);
          cop.wide = true;
          cop.mouth('open');
          this.pose.cop = 'gasp';
          cut(-0.9, 1.35, 9.4, 0, 1.28, 6);
          go(-0.6, 1.4, 8.7, 0, 1.36, 6, 3);
          this.mark(0.15, 2.35, 6, '!');
        },
      ],
      [
        2.75,
        () => {
          cop.donut.visible = false;
          cop.whistleProp.visible = true;
          cop.mouth('smile');
          this.pose.cop = 'whistle';
          sfx.whistle(true);
        },
      ],
      [3.0, () => this.ui.say('STOP, THIEF!', this.at(0, 2.35, 6))],
      [
        3.9,
        () => {
          cut(0.2, 1.25, 24.3, 0.2, 1.15, 19);
          go(0.35, 1.25, 23.5, 0.35, 1.2, 19, 4);
          this.pose.crook = 'shock';
          crook.mouth('open');
          crook.wide = true;
          sfx.laugh();
        },
      ],
      [4.6, () => this.begin()],
    ];
    this.skip = () => {
      this.ui.card(null);
      this.begin();
    };
  }
  begin() {
    this.seq = [];
    this.skip = null;
    this.world.behind = 0;
    const { p, k, cop, crook } = this;
    this.state = 'run';
    this.ui.say(null);
    cop.donut.visible = cop.whistleProp.visible = false;
    cop.wide = false;
    crook.wide = false;
    crook.mouth('smile');
    crook.root.visible = true;
    p.s = Math.max(p.s, 6);
    k.s = p.s + PHYS.startGap;
    k.x = 0;
    k.tx = 0;
    p.v = 6;
    k.v = this.case.speed;
    cop.root.rotation.y = PI;
    this.camMode = 'chase';
    this.camGo = null;
    this.input.clear();
    playMusic(this.case.place, false);
    this.ui.hud(true);
    this.input.playing = true;
    this.ui.pop(this.patrol ? 'GO GO GO!' : 'AFTER HIM!', 'big');
    this.van.position.set(2.2, 0, -(this.length + 3));
    this.van.rotation.y = PI;
    this.van.visible = !this.patrol;
    sfx.whistle(false);
    this.stopRides();
    this.callRides();
    if (!this.patrol) this.hint(this.wings ? 'pilot' : 'steer');
  }
  at(x, y, s) {
    return V.set(x, y, -s).clone();
  }
  mark(x, y, s, txt) {
    this.ui.float(txt, this.at(x, y, s), 'mark');
  }
  hint(id) {
    if (this.hints[id] || this.save.seen[id] > 2) return;
    this.hints[id] = 1;
    this.save.seen[id] = (this.save.seen[id] || 0) + 1;
    this.ui.hint(id);
  }

  // ---------- each frame ----------
  update(raw) {
    const dt = Math.min(raw, 0.05) * this.slow;
    this.t += dt;
    while (this.seq.length && this.seq[0][0] <= this.t) this.seq.shift()[1]();
    fx.uTime.value += dt;
    this[FRAME[this.state]](dt);
    this.drawPlane(dt);
    this.runDrone(dt);
    this.runNet(dt);
    this.scenery(dt);
    this.runCuffs(dt);
    this.cop.speedK = clamp(this.p.v / 16, 0, 1.3);
    this.cop.update(dt);
    if (this.crook?.root.visible) {
      this.crook.speedK = clamp(this.k.v / 16, 0, 1.2);
      this.crook.update(dt);
    }
    this.sprites.update(dt);
    this.debris.update(dt);
    this.camera_(Math.min(raw, 0.05), dt);
    this.lightsUp(dt);
  }
  place(t, o, bank = 0) {
    t.root.position.set(o.x, o.y, -o.s);
    t.root.rotation.x = 0;
    t.root.rotation.z = bank;
  }

  menu(dt) {
    const c = this.cop;
    c.root.position.set(this.menuX ?? 0, 0, -this.p.s);
    if (this.looking) {
      // a slow turn on the spot; dragging turns them by hand
      this.turn = (this.turn || 0) + (this.held ? 0 : this.spin || 0) * dt;
      this.spin = damp(this.spin || 0, this.held ? 0 : 0.5, 1.6, dt);
      c.root.rotation.y = this.turn;
    } else c.root.rotation.y = damp(c.root.rotation.y, 0.12, 6, dt);
    const m = this.menuPose;
    if (m === 'cheer') c.cheer();
    else if (m === 'salute') c.salute();
    else if (m === 'wave') c.wave();
    else c.idle();
    this.menuT = (this.menuT || 0) - dt;
    if (this.menuT < 0) {
      this.menuPose = m ? null : ['salute', 'wave', 'salute'][Math.floor(Math.random() * 3)];
      this.menuT = this.menuPose ? 1.9 : 3.5;
    }
  }
  still() {}
  scenery(dt) {
    const s = this.p.s,
      vis = s + 175;
    if (this.state === 'run') this.generate(s + 210);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.dead || it.s < s - 9) {
        this.drop(it);
        this.items.splice(i, 1);
        continue;
      }
      if (!it.mesh && it.s < vis) {
        const m = (it.mesh = new THREE.Mesh(propGeometry(it.name, it.v), propMat));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        if (it.name === 'dodgem' || it.d.kind === 'block') m.rotation.y = it.name === 'dodgem' ? 0 : it.v % 2 ? PI : 0;
        if (it.carried) {
          const b = new THREE.Mesh(this.floatGeo, propMat);
          b.frustumCulled = false;
          b.castShadow = true;
          b.position.y = it.h * 0.8;
          m.add(b);
        }
        this.group.add(m);
      }
      if (!it.mesh) continue;
      if (it.fly) {
        it.fly.t += dt;
        const u = Math.min(1, it.fly.t / it.fly.d);
        it.mesh.position.set(lerp(it.fly.x0, it.x, u), lerp(1.6, it.air || 0, u) + Math.sin(u * PI) * 1.7, -lerp(it.fly.s0, it.s, u));
        it.mesh.rotation.x += dt * 9;
        if (u >= 1) {
          it.fly = null;
          it.mesh.rotation.x = 0;
          if (it.d.spring) sfx.boing();
          if (!it.air) this.dust(it.x, 0.1, it.s, 4);
        }
        continue;
      }
      if (it.air !== undefined) {
        this.drawAirItem(it, s);
        continue;
      }
      if (it.d.roll) {
        it.s -= dt * (this.state === 'run' ? 4.6 : 0);
        it.mesh.position.y = it.d.roll;
        it.mesh.geometry = this.centred(it.name, it.v, it.d.roll);
        it.mesh.rotation.x += (dt * 4.6) / it.d.roll;
        it.mesh.position.x = it.x;
        it.mesh.position.z = -it.s;
        continue;
      }
      if (it.name === 'dodgem') {
        it.x = it.x0 + Math.sin(this.t * 1.7 + it.v * 2) * 0.55;
        it.mesh.rotation.y = Math.cos(this.t * 1.7 + it.v * 2) * -0.35;
      }
      it.mesh.position.set(it.x, it.d.spring ? Math.abs(Math.sin(this.t * 7)) * 0.05 : 0, -it.s);
    }
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.mesh.visible = w.s < vis;
      if (w.fall >= 0) {
        w.fall += dt;
        const u = Math.min(1, w.fall / 0.34);
        w.mesh.rotation.x = (-PI / 2) * u * u;
        w.mesh.position.y = 0.05 * u;
        if (u >= 1 && !w.thud) {
          w.thud = 1;
          for (let j = 0; j < 12; j++) this.dust((j - 6) * 0.8, 0.2, w.s + 3.5, 1, 1.6);
          this.shake = Math.max(this.shake, 0.18);
        }
      }
      if (w.s < s - 10) {
        this.group.remove(w.mesh);
        w.mesh.geometry.dispose();
        this.walls.splice(i, 1);
      }
    }
    // spinning doughnuts and pick-ups
    let n = 0;
    const cnt = { coffee: 0, bone: 0, shield: 0, plane: 0, drone: 0 };
    const spin = this.t * 2.6;
    for (let i = this.donuts.length - 1; i >= 0; i--) {
      const d = this.donuts[i];
      if (d.s < s - 7) {
        this.donuts.splice(i, 1);
        continue;
      }
      if (d.s > s + 110) continue;
      const big = d.type !== 'donut';
      if (d.air) {
        d.air = false;
        d.y = this.tight(d.s) ? 2.45 : RIDES.always.cruise + 0.8; // as high as the plane will be here
      }
      M.compose(
        P3.set(d.x, d.y + Math.sin(this.t * 3 + d.s) * 0.07, -d.s),
        Q.setFromEuler(E.set(0, big ? spin : spin + d.s * 0.35, big ? 0.15 : 0)),
        S3.setScalar(big ? 1.7 : 1.0),
      );
      if (!big) {
        if (n < 70) this.donutMesh.setMatrixAt(n++, M);
      } else if (cnt[d.type] < 6) this.pickMeshes[d.type].setMatrixAt(cnt[d.type]++, M);
    }
    S3.setScalar(1);
    this.donutMesh.count = n;
    this.donutMesh.instanceMatrix.needsUpdate = true;
    for (const k in cnt) {
      this.pickMeshes[k].count = cnt[k];
      this.pickMeshes[k].instanceMatrix.needsUpdate = true;
    }
    // townsfolk on the pavements
    const place = PLACES[this.case.place],
      i0 = Math.floor(s / CH) - 1,
      i1 = i0 + 4;
    for (const [i, l] of this.folk)
      if (i < i0 || i > i1) {
        for (const f of l) this.group.remove(f.m);
        this.folk.delete(i);
      }
    for (let i = i0; i <= i1; i++)
      if (!this.folk.has(i)) {
        const R = rand(i * 13 + 5),
          l = [];
        if (!this.world.halls.has(i))
          for (let j = 0; j < (this.quality.folk ?? 5); j++) {
            const sd = place.oneSided ? 1 : R.chance(0.5) ? 1 : -1;
            const m = new THREE.Mesh(this.folkGeo(R.int(0, 7), place.snow), heroMat);
            m.castShadow = true;
            m.frustumCulled = false;
            const o = { m, x: sd * R.range(5.7, 6.5), s: i * CH + R.range(1, 31), t: R() * 9, k: R.range(0.8, 1.0) };
            m.scale.setScalar(o.k);
            this.group.add(m);
            l.push(o);
          }
        this.folk.set(i, l);
      }
    for (const l of this.folk.values())
      for (const f of l) {
        const near = Math.abs(f.s - s - 4) < 15 && this.state !== 'menu',
          a = Math.atan2(this.p.x - f.x, f.s - s);
        f.m.rotation.y = damp(f.m.rotation.y, near ? a : (-Math.sign(f.x) * PI) / 2, 7, dt);
        f.m.position.set(f.x, 0.15 + (near ? Math.abs(Math.sin(this.t * 8 + f.t)) * 0.28 : Math.abs(Math.sin(this.t * 1.6 + f.t)) * 0.015), -f.s);
      }
    this.flock(dt);
  }
  centred(name, v, r) {
    const key = name + v + 'c';
    this.cg ||= {};
    if (!this.cg[key]) {
      const g = propGeometry(name, v).clone();
      g.translate(0, -r, 0);
      this.cg[key] = g;
    }
    return this.cg[key];
  }
  folkGeo(i, warm) {
    const k = i + (warm ? 'w' : '');
    this.fg ||= {};
    return (this.fg[k] ||= folkGeometry(i, warm));
  }
  /** A flock pecks at the road and takes off as the chase arrives. Wings are a shallow V, so squashing them flaps them. */
  flock(dt) {
    const s = this.p.s;
    if (s > this.birdS + 30 || !this.birds.length) {
      this.birdS = s + 70 + Math.random() * 60;
      const sd = Math.random() < 0.5 ? -1 : 1;
      this.birds = [...Array(this.birdN)].map(() => ({
        x: sd * (1 + Math.random() * 3),
        y: 0,
        s: this.birdS + Math.random() * 4,
        vy: 0,
        vx: 0,
        vs: 0,
        up: false,
        t: Math.random() * 9,
        r: Math.random() * 6,
      }));
      const col = { market: [0.62, 0.66, 0.75], harbour: [1, 1, 1], snow: [0.9, 0.25, 0.2], neon: [0.35, 0.3, 0.5], fair: [1, 1, 1] }[
        this.case.place
      ];
      this.birdMesh.forEach(m => {
        for (let i = 0; i < this.birdN; i++) m.setColorAt(i, new THREE.Color(...col).multiplyScalar(0.8 + Math.random() * 0.35));
        m.instanceColor.needsUpdate = true;
      });
      this.scared = false;
    }
    this.birds.forEach((b, i) => {
      b.t += dt;
      if (!b.up && b.s - s < 11 + (i % 4)) {
        b.up = true;
        b.vy = 3 + Math.random() * 3;
        b.vx = (Math.random() - 0.5) * 5 + Math.sign(b.x) * 2.5;
        b.vs = 6 + Math.random() * 7;
        if (!this.scared && this.state === 'run') {
          this.scared = true;
          sfx.near();
        }
      }
      if (b.up) {
        b.y += b.vy * dt;
        b.x += b.vx * dt;
        b.s += b.vs * dt;
        b.r = Math.atan2(b.vx, -b.vs);
      }
      const peck = b.up ? 0 : Math.max(0, Math.sin(b.t * 5)) * 0.5;
      M.compose(P3.set(b.x, b.y + 0.13, -b.s), Q.setFromEuler(E.set(peck, b.r, 0)), S3.setScalar(1.25));
      this.birdMesh[0].setMatrixAt(i, M);
      M.compose(
        P3.set(b.x, b.y + 0.17, -b.s),
        Q.setFromEuler(E.set(0, b.r, 0)),
        S3.set(b.up ? 1.25 : 0.25, b.up ? Math.sin(b.t * 30) * 1.3 : 0.3, 1.25),
      );
      this.birdMesh[1].setMatrixAt(i, M);
    });
    S3.setScalar(1);
    this.birdMesh.forEach(m => (m.instanceMatrix.needsUpdate = true));
  }

  // ---------- the chase itself ----------
  run(dt) {
    const { p, k, cop, crook, case: c, lv, input, stats } = this;
    const base = c.speed * lv.speed * (this.patrol ? 1 + Math.min(0.2, stats.caught * 0.02) : 1);
    stats.time += dt;
    stats.comboT -= dt;
    if (stats.comboT < 0) stats.combo = 0;
    this.cool = Math.max(0, (this.cool || 0) - dt);
    this.keepRides(dt);
    // ---- steering
    const { steer, drag } = input.poll();
    const busy = p.stumble > 0.25 || p.flat > 0 || p.dive > 0,
      half = p.fly > 0 ? 3.05 : PHYS.half; // wings need room
    if (!busy) {
      if (steer) {
        p.vx = damp(p.vx, steer * PHYS.side, 14, dt);
        p.tx = p.x;
      } else if (drag || (Math.abs(p.tx - p.x) > 0.02 && input.touch)) {
        p.tx = clamp((input.touch ? p.tx : p.x) + drag, -half, half);
        p.vx = clamp((p.tx - p.x) * 13, -17, 17);
      } else {
        p.vx = damp(p.vx, 0, 16, dt);
        if (!input.touch) p.tx = p.x;
      }
    } else {
      p.vx = damp(p.vx, 0, 5, dt);
      p.tx = p.x;
    }
    p.x = p.fly > 0 ? clamp(p.x + p.vx * dt, Math.min(-half, p.x + 4 * dt), Math.max(half, p.x - 4 * dt)) : clamp(p.x + p.vx * dt, -half, half);
    if (Math.abs(p.x) >= half) p.vx = 0;
    if (!busy && p.ground && input.take('jump')) {
      p.vy = PHYS.jump;
      p.ground = false;
      p.slide = 0;
      sfx.jump();
      this.dust(p.x, 0.1, p.s, 4);
    }
    if (!busy && p.fly <= 0 && input.take('slide', 260)) {
      if (!p.ground) {
        p.vy = -15;
      }
      p.slide = PHYS.slideTime;
      sfx.slide();
    }
    if (input.take('action', 350)) this.action();
    if (p.fly > 0) this.flying(dt);
    else if (!p.ground) {
      p.vy -= PHYS.gravity * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.ground = true;
        sfx.land();
        this.dust(p.x, 0.08, p.s, 5);
        cop.p.sq = -0.16;
      }
    }
    if (p.ground && p.slide > 0) {
      p.slide -= dt;
      if (Math.random() < dt * 40) this.dust(p.x + (Math.random() - 0.5) * 0.5, 0.08, p.s - 0.2, 1);
    }
    // ---- speed
    for (const q of ['stumble', 'safe', 'dash', 'coffee', 'flat', 'spin']) if (p[q] > 0) p[q] = Math.max(0, p[q] - dt);
    let want = base * 1.0 + lv.close + this.help + (p.dash > 0 ? PHYS.dashSpeed : 0) + (p.coffee > 0 ? PHYS.coffeeSpeed : 0) + (p.fly > 0 ? (!this.wings ? RIDES.flySpeed : this.patrol ? RIDES.always.patrol : RIDES.always.speed) : 0);
    if (this.gap < 3.6 && (p.fly > 0 || k.water)) want = Math.min(want, k.v * 0.97); // hang back until the grab
    if (p.stumble > 0) want *= 0.42;
    if (p.flat > 0) want = base * 0.12;
    p.v = damp(p.v, want, p.stumble > 0 || p.flat > 0 ? 12 : 3.4, dt);
    p.s += p.v * dt;
    if (p.dash <= 0 && this.wasDash) {
      this.wasDash = false;
      sfx.siren(false);
    }
    this.stepS = (this.stepS || 0) + p.v * dt;
    if (p.ground && p.slide <= 0 && this.stepS > 1.7) {
      this.stepS = 0;
      sfx.step(this.case.place === 'neon');
      if (this.world.P.wet)
        this.sprites.burst(4, { x: p.x, y: 0.08, z: -p.s, color: 0xaaccff, spr: SPR.drop, size: 0.13, life: 0.32, grav: 12, glow: 0.4 }, 2.4);
      else if (this.world.P.snow)
        this.sprites.burst(3, { x: p.x, y: 0.08, z: -p.s, color: 0xffffff, spr: SPR.puff, size: 0.22, life: 0.4, grav: 5 }, 1.6);
    }
    // ---- the crook
    let gap = k.s - p.s;
    const held = k.cuff > 0;
    for (const q of ['boost', 'bite', 'look', 'net', 'cuff', 'rest']) if (k[q] > 0) k[q] = Math.max(0, k[q] - dt);
    if (held && k.cuff <= 0) this.uncuffed();
    let kv = base;
    if (k.boost > 0) kv *= 1.55;
    if (k.bite > 0) kv *= 0.76;
    if (k.boat) kv *= RIDES.boatSpeed;
    if (k.net > 0) kv *= RIDES.netSlow;
    if (k.cuff > 0) kv *= RIDES.always.slow;
    if (gap > 40) kv *= lerp(1, 0.8, clamp((gap - 40) / 14, 0, 1));
    if (gap < 13 && k.boost <= 0 && k.bite <= 0) kv += lv.close * 0.5;
    k.v = damp(k.v, kv, 5, dt);
    k.s += k.v * dt;
    if (k.boatNext > 0) {
      k.boatNext -= dt;
      if (k.boatNext <= 0) this.canBoat() ? this.startBoat() : (k.boatNext = k.boats > 0 ? 0.1 : 0);
    } else if (!k.boatSeen && k.s > k.boatAt && gap > 9 && gap < 36 && this.canBoat()) {
      // at the harbour, wait for a stretch of open water if one is coming up
      if (!this.world.P.water || this.waterAhead(k.s) || k.s > k.boatAt + 200) this.startBoat();
    }
    if (k.boat) {
      k.boatSeen = true;
      this.sail(dt);
    }
    this.crookBrain(dt, gap);
    gap = k.s - p.s;
    this.gap = gap;
    if (this.state !== 'run') return;
    this.hits(dt);
    if (this.state !== 'run') return;
    this.collect();
    // ---- grabbing
    if (p.dive > 0) {
      p.dive -= dt;
      const T = this.target;
      if (T) {
        p.s = damp(p.s, k.s - 0.3, 11, dt);
        p.x = damp(p.x, k.x, 12, dt);
      } else p.s += 6 * dt;
      const u = clamp(1 - p.dive / 0.46, 0, 1);
      p.y = Math.max(0, p.from * (1 - u * u) + Math.sin(u * PI) * 0.75);
      if (p.dive <= 0) {
        p.y = 0;
        p.ground = true;
        if (T) {
          this.grabbed();
          return;
        }
        this.miss();
      }
    } else if (gap < 1.7 && k.y < 1 && !k.water && p.fly <= 0 && p.stumble <= 0 && p.flat <= 0) {
      this.target = true;
      p.from = 0;
      p.dive = 0.12;
      sfx.dive();
    }
    const can = gap < PHYS.grabRange && p.dive <= 0 && p.flat <= 0 && !k.water;
    if (can && !this.canGrab) {
      sfx.pop();
      this.hint('grab');
    }
    this.canGrab = can;
    if (this.meter >= 1) this.hint('siren');
    // ---- dog
    if (this.dogT > 0) this.runDog(dt, gap);
    // ---- finishing line
    if (!this.patrol && k.s >= this.length) {
      this.escaped();
      return;
    }
    if (this.patrol) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        this.shiftOver();
        return;
      }
    }
    // ---- pictures
    const bank = -p.vx * 0.018;
    if (p.dive > 0) cop.dive();
    else if (p.fly > 0 && p.flyT > 0.3) cop.ride(-p.vx * 0.02, 1);
    else if (p.flat > 0) {
      cop.flat();
    } else if (p.stumble > 0) cop.stumble(p.stumble);
    else if (!p.ground) cop.jump(p.vy);
    else if (p.slide > 0) cop.slide();
    else cop.run(dt, p.v);
    this.place(cop, p, bank);
    cop.root.rotation.y = PI - p.vx * 0.035 + (p.spin > 0 ? (p.spin / 0.7) * PI * 2 : 0);
    cop.mouth(p.stumble > 0 || p.flat > 0 || p.dash > 0 || p.roll > 0 || p.swoop > 0 || (p.fly > 0 && !this.wings) ? 'open' : 'smile');
    if (k.boat) crook.ride((k.vx || 0) * -0.015);
    else if (!k.ground) crook.jump(k.vy);
    else if (k.slide > 0) crook.slide();
    else {
      crook.run(dt, k.v);
      if (k.cuff > 0) Object.assign(crook.t, { aLx: 0.45, aRx: 0.45, aLz: -0.3, aRz: -0.3, eL: -0.5, eR: -0.5 }); // hands behind him
      else if (k.look > 0) crook.look();
    }
    crook.cuffs.visible = k.cuff > 0 && !k.boat;
    this.place(crook, k, -(k.vx || 0) * 0.018);
    crook.root.rotation.y = PI - (k.vx || 0) * 0.04;
    crook.mouth(k.bite > 0 || k.net > 0 || k.cuff > 0 || gap < 9 ? 'open' : 'smile');
    crook.wide = gap < 9 || k.net > 0 || k.cuff > 0;
    const far = clamp((gap - 9) / 18, 0, 1);
    this.arrow.visible = far > 0 && !(this.droneOn?.lock && !this.droneOn.away); // the searchlight points him out instead
    this.arrow.scale.setScalar(0.6 + far * 1.15);
    crook.root.scale.setScalar(crook.o.size * (1 + far * 0.25)); // a little bigger far off, so he stays easy to spot
    this.drawBoat(dt, crook.root.scale.x);
    this.arrow.position.set(k.x, (k.boat ? 4.1 : 2.65) + far * 0.35 + k.y + Math.abs(Math.sin(this.t * 4.5)) * 0.28, -k.s);
    this.arrow.rotation.y = Math.sin(this.t * 2.2) * 0.5;
    this.bubble.visible = p.shield > 0;
    if (p.shield > 0) this.bubble.position.set(p.x, p.y + 1.0, -p.s);
    setHeat(clamp(1 - (gap - 6) / 26, 0, 1));
    this.speedFx = damp(this.speedFx, p.dash > 0 ? 1 : p.coffee > 0 || (p.fly > 0 && !this.wings) ? 0.55 : p.fly > 0 ? 0.16 : 0, 6, dt);
    if (p.dash > 0 && Math.random() < dt * 60)
      this.sprites.add({
        x: p.x + (Math.random() - 0.5) * 0.7,
        y: 0.3 + Math.random() * 1.3,
        z: -p.s + 0.5,
        vz: 3,
        color: Math.random() < 0.5 ? 0xff3040 : 0x3070ff,
        spr: SPR.spark,
        size: 0.5,
        life: 0.4,
        glow: 1,
        bright: 2.5,
      });
    if (p.coffee > 0 && Math.random() < dt * 30) this.dust(p.x, 0.1, p.s - 0.3, 1);
    this.ui.frame({
      gap,
      prog: p.s / this.length,
      crook: k.s / this.length,
      meter: this.meter,
      dash: p.dash / PHYS.dashTime,
      fly: this.wings ? 0 : p.fly / RIDES.flyTime,
      can,
      donuts: stats.donuts,
      left: c.grabs - stats.grabs,
      timer: this.timer,
      caught: stats.caught,
      patrol: this.patrol,
    });
    if (!this.patrol && this.length - k.s < 170 && !this.warned) {
      this.warned = true;
      this.ui.pop('HE’S NEARLY AT HIS VAN!', 'warn');
      sfx.vroom();
    }
    if (this.length - k.s > 170) this.warned = false;
  }

  crookBrain(dt, gap) {
    const { k } = this;
    if (k.water) {
      for (const w of this.walls)
        if (!w.crook && k.s > w.s) {
          w.crook = true; // he sailed round it
          w.hx = 99;
        }
      this.tricks(dt, gap);
      return;
    }
    k.think = (k.think || 0) - dt;
    if (k.think <= 0) {
      k.think = 0.16;
      const next = this.items.filter(i => !i.dead && !i.thrown && i.air === undefined && i.s > k.s + 0.8 && i.s < k.s + 15);
      const cost = COLS.map(cx => {
        let q = Math.abs(cx - k.x) * 0.35;
        for (const i of next)
          if (Math.abs(i.x - cx) < i.w / 2 + 0.5) q += (i.kind === 'block' ? 60 : k.boat ? 0.5 : i.kind === 'soft' ? 14 : 3) * (1.4 - (i.s - k.s) / 15);
        return q;
      });
      if (next.length) k.tx = COLS[cost.indexOf(Math.min(...cost))];
      else if (gap < 13) {
        k.zig -= 0.16;
        if (k.zig <= 0) {
          k.zig = 0.7 + Math.random() * 0.5;
          k.tx = clamp(k.x + (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 1.6), -3.4, 3.4);
        }
      }
    }
    const vx = clamp((k.tx - k.x) * 7, -9.5, 9.5);
    k.vx = damp(k.vx || 0, vx, 12, dt);
    k.x += k.vx * dt;
    for (const i of this.items) {
      if (i.dead || i.thrown || i.air !== undefined || Math.abs(i.x - k.x) > i.w / 2 + (k.boat ? 0.85 : 0.35)) continue;
      const d = i.s - k.s - i.dp / 2;
      if (k.boat && i.kind !== 'block') {
        if (d < 1.3 && d > -2) this.plough(i);
        continue;
      }
      if (d < -1 || d > k.v * 0.26) continue;
      if (i.kind === 'slide') {
        if (k.ground && k.slide <= 0) k.slide = 0.6;
      } else if (k.ground) {
        k.ground = false;
        k.vy = i.kind === 'jump' ? PHYS.jump : 11.5;
      }
    }
    if (!k.ground) {
      k.vy -= PHYS.gravity * dt;
      k.y += k.vy * dt;
      if (k.y <= 0) {
        k.y = 0;
        k.ground = true;
        k.vy = 0;
      }
    }
    if (k.slide > 0) k.slide -= dt;
    for (const w of this.walls)
      if (!w.crook && k.s > w.s) {
        w.crook = true;
        w.holes.push(k.boat ? holeShape('boat', clamp(k.x, -3.6, 3.6)) : holeShape('crook', k.x));
        w.hx = k.x;
        if (w.mesh) {
          w.mesh.geometry.dispose();
          w.mesh.geometry = wallGeometry(w.kind, w.holes);
        }
        this.debris.smash(k.x, -w.s, [1.2, 1.8, 0.4], WALLS[w.kind].chips, { n: 14, push: 9 });
        this.dust(k.x, 0.8, w.s, 6, 1.4);
        sfx.farWall();
      }
    this.tricks(dt, gap);
  }
  /** Banana skins, barrels and the rest, thrown back at the officer. */
  tricks(dt, gap) {
    const { k, p } = this;
    k.trick -= dt;
    if (k.trick <= 0 && k.net <= 0 && k.cuff <= 0 && k.water !== 'off' && k.water !== 'on' && gap > 11 && gap < 46 && k.ground && k.slide <= 0 && this.length - k.s > 60) {
      const s = k.s - 1.5,
        up = p.fly > 0 && this.wings && !this.tight(s) && !this.tight(s - 11); // on a little balloon, up where the plane is
      if (this.items.some(i => (i.air !== undefined) === up && Math.abs(i.s - s) < (up ? 7 : 5.5)) || this.walls.some(w => Math.abs(w.s - s) < 8)) k.trick = 0.25;
      else {
        k.trick = this.case.every * this.lv.every * (0.8 + Math.random() * 0.5);
        k.look = 0.65;
        const x = clamp(p.x + (Math.random() - 0.5) * 2.2, -3.3, 3.3);
        const it = this.addItem(this.case.trick, s, x, { thrown: true, fly: { t: 0, d: 0.55, x0: k.x, s0: k.s }, ...(up ? { air: RIDES.always.cruise + 0.1, carried: true } : {}) });
        it.v = 1;
        sfx.throwIt();
        if (up) this.hint('lifted');
        else if (p.fly <= 0) this.hint(this.case.trick);
      }
    }
  }

  hits(dt) {
    const { p, stats } = this;
    for (const it of this.items) {
      if (it.dead || it.ghost || it.fly) continue;
      const dz = it.s - p.s;
      if (dz > 4 || dz < -4) continue;
      if (it.air !== undefined) {
        this.airHits(it, dz);
        continue;
      }
      const hz = it.dp / 2 + 0.3;
      const dx = Math.abs(it.x - p.x),
        hx = it.w / 2 + 0.27;
      if (Math.abs(dz) > hz) {
        if (dz < -hz && !it.passed) {
          it.passed = true;
          if (it.kind === 'block' && dx < hx + 0.55 && dx > hx && p.stumble <= 0 && p.fly <= 0) {
            stats.near++;
            this.gain(0.05);
            this.ui.pop('CLOSE ONE!', 'small');
            sfx.near();
          }
        }
        continue;
      }
      if (dx > hx) continue;
      if (p.fly > 0 && it.h < p.y + 0.1) continue; // flew right over it
      const strong = p.dash > 0 || p.dive > 0 || p.fly > 0;
      if (it.kind === 'soft') {
        this.smash(it);
        continue;
      }
      if (it.kind === 'jump' && p.y > it.h - 0.3) continue;
      if (it.kind === 'slip' && p.y > 0.2) continue;
      if (it.kind === 'slide') {
        const top = p.y + (p.slide > 0 ? 0.8 : 1.75);
        if (top < it.gap + 0.1 || p.y > 2.2) continue;
      }
      if (strong) {
        this.smash(it);
        continue;
      }
      if (it.kind === 'block' && hx - dx < 0.42) {
        const sd = Math.sign(p.x - it.x) || 1;
        const nx = it.x + sd * (hx + 0.02);
        if (Math.abs(nx) <= PHYS.half) {
          p.x = nx;
          p.tx = nx;
          continue;
        }
      }
      if (p.safe > 0) {
        it.ghost = true;
        continue;
      }
      if (p.shield > 0) {
        p.shield = 0;
        sfx.shield();
        this.ui.pop('SHIELD!', 'small');
        this.smash(it);
        p.safe = 0.8;
        continue;
      }
      this.bump(it);
    }
    for (const w of this.walls)
      if (!w.cop && p.s > w.s - 0.1) {
        w.cop = true;
        const air = p.fly > 0 && p.flyT > 0.3,
          same = w.crook && Math.abs(w.hx - p.x) < (air ? 3.4 : 2.4);
        if (!same) w.holes.push(air ? holeShape('plane', clamp(p.x, -2.6, 2.6)) : holeShape('cop', clamp(p.x, -3.6, 3.6)));
        w.mesh.geometry.dispose();
        w.mesh.geometry = wallGeometry(w.kind, w.holes);
        w.fall = 0;
        this.debris.smash(p.x, -w.s, [1.8, 2.2, 0.5], WALLS[w.kind].chips, { n: same ? 16 : 34, push: p.v * 0.9, cx: p.x });
        for (let i = 0; i < 9; i++) this.dust(p.x + (Math.random() - 0.5) * 2, Math.random() * 2, w.s, 1, 1.8);
        this.burstStars(p.x, 1.2, w.s, 8);
        sfx.wall();
        this.shake = 0.42;
        this.count('CRASH!', 'huge');
        this.gain(0.08);
      }
  }
  count(word, cls) {
    const st = this.stats;
    st.smash++;
    st.combo = st.comboT > 0 ? st.combo + 1 : 1;
    st.comboT = 2.6;
    st.best = Math.max(st.best, st.combo);
    this.ui.pop(st.combo > 1 ? `${word} ×${st.combo}` : word, cls);
  }
  smash(it) {
    it.dead = true;
    this.drop(it);
    const d = it.d;
    this.debris.smash(it.x, -it.s, d.size, d.chips, { round: d.round, shard: d.shard, push: this.p.v * 0.95, n: d.hard ? 34 : 26, cx: this.p.x, y: it.air });
    const up = it.air || 0;
    this.burstStars(it.x, 1.0 + up, it.s, 6);
    for (let i = 0; i < (d.puff ? 12 : 5); i++) this.dust(it.x + (Math.random() - 0.5) * 1.6, up + Math.random() * 1.6, it.s, 1, 1.4);
    if (d.smoke)
      for (let i = 0; i < 46; i++)
        this.sprites.add({
          x: it.x + (Math.random() - 0.5) * 5,
          y: up + 0.4 + Math.random() * 2.4,
          z: -it.s - 2 - Math.random() * 12,
          vz: -this.p.v * 0.55,
          vy: 0.5,
          color: [0xb98aff, 0x8a5ae0, 0xd8b8ff][i % 3],
          spr: SPR.puff,
          size: 2.0,
          grow: 1.0,
          life: 1.5,
          alpha: 0.75,
          spin: 0.6,
        });
    sfx.smash(d.shard ? 'glass' : d.puff || d.sheet ? 'soft' : 'wood');
    this.shake = Math.max(this.shake, 0.22);
    this.gain(0.06);
    this.count(d.smoke || d.zap ? 'POOF!' : it.name === 'party' ? 'POP!' : ['SMASH!', 'WHAM!', 'BASH!', 'KAPOW!'][this.stats.smash % 4], 'smash');
  }
  bump(it) {
    const { p } = this;
    it.ghost = true;
    this.stats.bumps++;
    this.stats.combo = 0;
    p.stumble = 0.85 * this.lv.slow;
    p.safe = 1.7;
    p.slide = 0;
    if (it.kind === 'slip') {
      p.spin = 0.7;
      sfx.slip();
      it.dead = true;
      this.debris.smash(it.x, -it.s, [0.6, 0.3, 0.6], it.d.chips, { n: 8, push: 6, y: it.air });
      this.drop(it);
      this.ui.pop('WHOOPS!', 'bad');
    } else {
      it.d.zap ? sfx.zap() : sfx.bump();
      this.ui.pop(it.d.word || ['OOF!', 'BONK!', 'OUCH!'][this.stats.bumps % 3], 'bad');
      if (!it.d.hard) {
        it.dead = true;
        this.drop(it);
        this.debris.smash(it.x, -it.s, it.d.size, it.d.chips, { n: 18, push: 7, round: it.d.round, y: it.air });
      } else {
        const sd = it.x > 0.5 ? -1 : it.x < -0.5 ? 1 : p.x >= it.x ? 1 : -1;
        p.vx = sd * 9;
        p.tx = p.x = clamp(p.x + sd * 0.4, -PHYS.half, PHYS.half);
      }
    }
    this.shake = 0.5;
    this.sprites.burst(
      7,
      { x: p.x, y: 1.9 + p.y, z: -p.s, vz: -p.v * 0.6, vy: 1.5, color: [0xffe14a, 0xffffff], spr: SPR.star, size: 0.34, life: 0.8, spin: 5, glow: 0.3 },
      2.6,
    );
    if (it.air) this.hint('dodge');
    else if (it.kind === 'jump') this.hint('jump');
    else if (it.kind === 'slide') this.hint('slide');
  }
  gain(v) {
    if (this.p.dash > 0) return;
    const a = this.meter;
    this.meter = Math.min(1, this.meter + v);
    if (a < 1 && this.meter >= 1) {
      sfx.power();
      this.ui.pop('SIREN READY!', 'small blue');
    }
  }
  collect() {
    const { p } = this;
    for (let i = this.donuts.length - 1; i >= 0; i--) {
      const d = this.donuts[i],
        dz = d.s - p.s;
      const wide = p.fly > 0 ? 0.6 : 0;
      if (dz < -0.9 || dz > 1.0 + wide) continue;
      const big = d.type !== 'donut',
        ride = d.type === 'plane' || d.type === 'drone'; // too good to miss by a whisker
      if (Math.abs(d.x - p.x) > (ride ? 2.4 : big ? 1.4 : 1.05) + wide || Math.abs(d.y - (p.y + (p.slide > 0 ? 0.4 : 0.9))) > 1.15 + wide) continue;
      this.donuts.splice(i, 1);
      const s = this.stats;
      if (!big) {
        s.donuts++;
        this.chain = this.t - (this.lastD || 0) < 0.7 ? (this.chain || 0) + 1 : 0;
        this.lastD = this.t;
        sfx.donut(this.chain);
        this.gain(0.022);
        this.sprites.burst(
          5,
          { x: d.x, y: d.y, z: -d.s, vz: -p.v * 0.8, color: [0xff9fcf, 0xfff176, 0xffffff], spr: SPR.star, size: 0.2, life: 0.4, glow: 0.5 },
          2.4,
        );
        this.ui.bumpDonut();
      } else {
        sfx.power();
        this.sprites.burst(
          16,
          { x: d.x, y: d.y, z: -d.s, vz: -p.v * 0.8, color: [0xffe14a, 0xffffff], spr: SPR.star, size: 0.36, life: 0.6, glow: 0.6 },
          4,
        );
        if (d.type === 'plane') this.startFly();
        if (d.type === 'drone') this.startDrone();
        if (d.type === 'coffee') {
          p.coffee = PHYS.coffeeTime;
          this.ui.pop('COFFEE BOOST!', 'small');
        }
        if (d.type === 'shield') {
          p.shield = 1;
          this.ui.pop('POLICE SHIELD!', 'small');
        }
        if (d.type === 'bone') {
          this.dogT = 9;
          this.dogS = p.s - 4;
          this.dogX = p.x + 1.4;
          this.dogBit = false;
          this.dog.root.visible = true;
          sfx.bark();
          this.ui.pop('GO, BISCUIT!', 'small');
        }
      }
    }
  }
  runDog(dt, gap) {
    const { k, p, dog } = this;
    this.dogT -= dt;
    if (k.water && !this.dogBit) this.dogS = Math.min(this.dogS, k.s - 2); // dogs wait for dry land
    const near = this.dogS > k.s - 1.1;
    if (!near && !this.dogBit) {
      this.dogS += (Math.max(p.v, k.v) + 11) * dt;
      this.dogX = damp(this.dogX, Math.max(k.x, -4), 3, dt);
    } else {
      if (!this.dogBit) {
        this.dogBit = true;
        k.bite = 3.0;
        this.dogT = 3.0;
        sfx.bark();
        this.ui.pop('CHOMP!', 'small');
        this.crook.mouth('open');
      }
      this.dogS = k.s - 0.9;
      this.dogX = damp(this.dogX, k.x, 14, dt);
      if (Math.random() < dt * 2) sfx.bark();
    }
    if (this.dogT <= 0) {
      dog.root.visible = false;
      this.sprites.burst(8, { x: this.dogX, y: 0.6, z: -this.dogS, color: 0xffffff, spr: SPR.puff, size: 0.6, life: 0.5 }, 2);
      return;
    }
    dog.root.position.set(this.dogX, 0, -this.dogS);
    dog.root.rotation.y = PI;
    dog.update(dt, k.v);
  }

  action() {
    const { p } = this;
    if (p.dive > 0 || p.flat > 0 || p.stumble > 0.2) return;
    if (this.gap < PHYS.grabRange && !this.k.water) {
      this.target = Math.abs(this.k.x - p.x) < PHYS.grabWidth + (this.lv === LEVELS.easy ? 1.5 : 0) + (p.fly > 0 ? 0.8 : 0);
      p.dive = 0.46;
      p.slide = 0;
      p.from = p.fly > 0 ? p.y : 0; // out of the plane, or off the ground
      if (p.fly > 0) this.endFly(true);
      p.y = p.from;
      p.ground = false;
      sfx.dive();
      if (this.target) this.slow = 0.45;
      return;
    }
    if (this.meter >= 1 && p.dash <= 0) {
      this.meter = 0;
      p.dash = PHYS.dashTime;
      p.safe = PHYS.dashTime + 0.4;
      this.wasDash = true;
      sfx.siren(true);
      sfx.whistle(false);
      this.ui.pop('NEE-NAW! NEE-NAW!', 'siren');
      this.shake = 0.3;
    } else sfx.no();
  }
  miss() {
    const { p } = this;
    p.flat = 0.75;
    p.safe = 1.6;
    this.slow = 1;
    this.ui.pop('MISSED!', 'bad');
    sfx.bump();
    this.dust(p.x, 0.1, p.s, 10, 1.4);
    this.shake = 0.35;
    this.k.boost = 0.7;
    sfx.laugh();
  }
  grabbed() {
    const { p, k, stats, case: c } = this;
    stats.grabs++;
    sfx.siren(false);
    p.dash = p.from = 0;
    k.net = k.bite = k.cuff = 0;
    k.rest = 4;
    if (k.boat) this.endBoat();
    this.dogT = 0;
    this.dog.root.visible = false;
    if (this.patrol) {
      this.arrest(true);
      return;
    }
    if (stats.grabs >= c.grabs) {
      this.arrest(false);
      return;
    }
    // he wriggles free, minus some loot
    this.slow = 1;
    p.flat = 0.45;
    p.safe = 1.8;
    // off he goes: into another boat if he has one left, or else as fast as his legs will carry him
    const boat = k.boats > 0 && this.length - k.s > 200;
    k.boost = boat ? 1.0 : 2.8;
    k.boatNext = boat ? 0.95 : 0;
    k.trick = 3.5;
    k.s = Math.max(k.s, p.s + 3.5);
    const left = c.grabs - stats.grabs;
    this.ui.pop(left === 1 ? 'ONE MORE GRAB!' : 'HE WRIGGLED FREE!', 'big');
    sfx.punch();
    sfx.boing();
    this.shake = 0.4;
    this.gain(0.3);
    this.cloud(k.x, 0.8, k.s, 14);
    this.debris.smash(
      k.x,
      -k.s,
      [1, 1, 1],
      {
        CAKES: [0xff7fb5, 0xd9964f],
        SWAG: [0xffc23a, 0xffe08a],
        GEMS: [0x33c9ff, 0xff4f7b, 0x46f0a0],
        TOYS: [0xe0403f, 0x2ba36b, 0x3a86ff],
        PRIZES: [0xffb3d1, 0x9fd8ff, 0xffd98a],
      }[this.crook.crook.loot],
      { n: 22, round: true, push: 4 },
    );
  }

  // ---------- endings ----------
  arrest(quick) {
    const { p, k, cop, crook } = this;
    this.state = 'busted';
    this.t = 0;
    this.slow = 0.55;
    this.input.playing = false;
    this.canGrab = false;
    this.bubble.visible = this.arrow.visible = false;
    this.done = true;
    this.sendRidesHome();
    k.v = 0;
    p.v = 0;
    p.y = k.y = 0;
    const s = (this.endS = k.s),
      x = (this.endX = clamp(k.x, -2.2, 2.2));
    this.quick = quick;
    this.stats.caught++;
    this.save.caught++;
    for (const i of this.items)
      if (i.s > s - 4 && i.s < s + 9 && !i.dead) {
        i.dead = true;
      }
    this.donuts = this.donuts.filter(d => d.s < s - 6 || d.s > s + 26);
    // nothing may stand between the camera and the arrest, or in the way of the police car
    this.walls = this.walls.filter(w => {
      if (w.s < s - 10 || w.s > s + 36) return true;
      this.group.remove(w.mesh);
      w.mesh.geometry.dispose();
      return false;
    });
    this.pose = { cop: 'fight', crook: 'fight' };
    this.camMode = 'orbit';
    this.orbit = 0;
    sfx.skid();
    setHeat(0);
    if (!quick) this.ui.hud(false);
    this.seq = [
      [
        0.7,
        () => {
          this.slow = 1;
          sfx.cuff();
        },
      ],
      [
        0.8,
        () => {
          this.pose = { cop: 'salute', crook: 'sad' };
          crook.cuffs.visible = true;
          crook.mouth('sad');
          crook.wide = false;
          cop.mouth('smile');
          this.ui.stamp('BUSTED!');
          sfx.win();
          for (let i = 0; i < 90; i++)
            this.sprites.add({
              x: x + (Math.random() - 0.5) * 7,
              y: 3 + Math.random() * 4,
              z: -s + (Math.random() - 0.5) * 6,
              vy: -1 - Math.random(),
              grav: 0.8,
              drag: 0.6,
              flutter: 1.5,
              color: [0xff4f79, 0xffc93c, 0x3aa9ff, 0x5fe07a, 0xffffff, 0xb86bff][i % 6],
              spr: SPR.confetti,
              size: 0.2,
              life: 3.6,
              spin: 4,
            });
        },
      ],
    ];
    if (quick) this.seq.push([2.1, () => this.nextCrook()]);
    else {
      this.seq.push(
        [
          0.9,
          () => {
            this.car.visible = true;
            this.carT = 0;
            sfx.siren(true);
          },
        ],
        [2.2, () => sfx.siren(false)],
        [
          2.7,
          () => {
            this.ui.stamp(null);
            this.finish(true);
          },
        ],
      );
    }
  }
  busted(dt) {
    const { cop, crook, pose } = this,
      s = this.endS,
      x = this.endX,
      t = this.t;
    if (pose.cop === 'fight') {
      cop.root.visible = crook.root.visible = t < 0.05;
      this.cloudT = (this.cloudT || 0) - dt;
      if (this.cloudT < 0) {
        this.cloudT = 0.028;
        this.cloud(x, 0.95, s, 3);
        if (Math.random() < 0.42) {
          sfx.punch();
          this.shake = 0.2;
        }
        if (Math.random() < 0.1)
          this.ui.float(
            ['POW!', 'BIFF!', 'BAM!', 'OOF!'][Math.floor(Math.random() * 4)],
            this.at(x + (Math.random() - 0.5) * 2, 1 + Math.random() * 1.4, s),
            'pow',
          );
      }
    } else {
      cop.root.visible = crook.root.visible = true;
      cop.root.position.set(x - 0.75, 0, -s);
      crook.root.position.set(x + 0.62, 0, -s);
      cop.root.rotation.set(0, 0.18, 0);
      crook.root.rotation.set(0, -0.22, 0);
      if (t < 1.9) cop.salute();
      else cop.cheer();
      crook.sad();
      crook.set({ ...crook.t }, 10);
      this.k.x = x + 0.62;
    }
    if (this.car.visible) {
      this.carT += dt;
      const u = 1 - Math.pow(1 - clamp(this.carT / 1.3, 0, 1), 3);
      this.car.position.set(lerp(-3.6, x > 0 ? -2.9 : 3.0, u), 0, -s + lerp(-34, -3.4, u));
      this.car.rotation.y = lerp(0, x > 0 ? 0.75 : -0.75, smoothstep(u, 0.7, 1));
    }
  }
  nextCrook() {
    const { p, k } = this;
    this.ui.stamp(null);
    this.timer = Math.min(99, this.timer + 16);
    this.ui.pop('+16 SECONDS', 'small');
    const ids = CASES.map(c => c.crook).filter(i => i !== this.crook.crookId);
    const id = ids[Math.floor(Math.random() * ids.length)];
    this.crook.root.visible = false;
    this.crook.cuffs.visible = false;
    this.crook = this.crookFor(id);
    this.crook.crookId = id;
    this.crook.root.visible = true;
    this.crook.mouth('smile');
    const cs = CASES.find(c => c.crook === id);
    this.case = { ...this.case, trick: cs.trick, every: cs.every };
    this.ui.face(id);
    p.s = this.endS;
    p.x = p.tx = this.endX - 0.75;
    this.k = {
      ...this.k,
      s: p.s + PHYS.startGap + 4,
      x: 0,
      y: 0,
      tx: 0,
      vy: 0,
      ground: true,
      v: this.case.speed,
      boost: 0,
      bite: 0,
      trick: 3,
      look: 0,
      slide: 0,
    };
    p.v = 6;
    this.freshBoats(1, p.s + PHYS.startGap + 60 + Math.random() * 60);
    p.dive = p.flat = p.stumble = p.from = 0;
    p.safe = 1;
    p.ground = true;
    this.done = false;
    this.state = 'run';
    this.callRides();
    this.camMode = 'chase';
    this.cop.root.rotation.set(0, PI, 0);
    this.input.clear();
    this.input.playing = true;
    sfx.whistle(false);
  }
  escaped() {
    const { cop, crook, p, k } = this;
    this.state = 'gone';
    this.t = 0;
    this.input.playing = false;
    this.canGrab = false;
    this.ui.hud(false);
    this.dog.root.visible = this.bubble.visible = this.arrow.visible = false;
    sfx.siren(false);
    this.fails[this.case.id] = (this.fails[this.case.id] || 0) + 1;
    this.camMode = 'orbitVan';
    this.sendRidesHome();
    k.jumpS = k.s;
    k.jx = k.x;
    for (const i of this.items) if (i.s > p.s) i.dead = true;
    this.seq = [
      [
        0.45,
        () => {
          crook.root.visible = false;
          sfx.vroom();
          sfx.laugh();
        },
      ],
      [
        0.7,
        () => {
          this.vanGo = 0.01;
        },
      ],
      [
        1.0,
        () => {
          this.ui.stamp('HE GOT AWAY!', 'bad');
          sfx.lose();
        },
      ],
      [
        3.0,
        () => {
          this.ui.stamp(null);
          this.finish(false);
        },
      ],
    ];
  }
  gone(dt) {
    const { cop, crook, p, k } = this;
    const L = this.length;
    if (this.t < 0.45) {
      const u = this.t / 0.45;
      crook.jump(3);
      crook.root.position.set(lerp(k.jx, 2.2, u), Math.sin(u * PI) * 1.5 + u * 0.6, -lerp(k.jumpS, L + 2.5, u));
      crook.root.scale.setScalar(crook.o.size * (1 - u * 0.6));
    }
    if (this.vanGo) {
      this.vanGo += dt;
      this.van.position.z = -(L + 3 + 7 * this.vanGo * this.vanGo);
      this.van.rotation.z = Math.sin(this.vanGo * 30) * 0.012;
      if (Math.random() < dt * 40)
        this.sprites.add({
          x: 2.2 + (Math.random() - 0.5),
          y: 0.4,
          z: this.van.position.z + 2.4,
          vz: 2,
          vy: 0.6,
          color: 0xcfcfd8,
          spr: SPR.puff,
          size: 0.8,
          grow: 1.4,
          life: 0.8,
          alpha: 0.8,
        });
    }
    p.v = damp(p.v, p.s < L - 7 ? 11 : 0, 4, dt);
    p.s += p.v * dt;
    p.x = damp(p.x, 0, 2, dt);
    p.y = 0;
    if (p.v > 2) cop.run(dt, p.v);
    else {
      cop.pant();
      cop.mouth('open');
    }
    this.place(cop, p);
    cop.root.rotation.y = PI;
  }
  shiftOver() {
    this.state = 'rest';
    this.t = 0;
    this.input.playing = false;
    this.canGrab = false;
    this.ui.hud(false);
    sfx.siren(false);
    this.camMode = 'front';
    this.sendRidesHome();
    this.dog.root.visible = this.bubble.visible = this.arrow.visible = false;
    this.ui.stamp('SHIFT OVER!');
    sfx.win();
    this.seq = [
      [
        2.0,
        () => {
          this.ui.stamp(null);
          this.finish(true);
        },
      ],
    ];
  }
  rest(dt) {
    const { cop, p, k, crook } = this;
    p.v = damp(p.v, 0, 3, dt);
    p.s += p.v * dt;
    p.y = Math.max(0, p.y - 6 * dt);
    if (p.v > 2) cop.run(dt, p.v);
    else if (this.stats.caught) cop.cheer();
    else cop.pant();
    this.place(cop, p);
    cop.root.rotation.y = p.v > 2 ? PI : damp(cop.root.rotation.y, 0.2, 5, dt);
    k.s += k.v * dt;
    crook.run(dt, k.v);
    this.place(crook, k);
  }
  finish(won) {
    const { stats: s, case: c, save } = this;
    this.shown = true;
    save.donuts += s.donuts;
    let stars = 0;
    if (this.patrol) {
      const rec = s.caught > save.best;
      save.best = Math.max(save.best, s.caught);
      this.ui.results({ patrol: true, won: true, stats: s, record: rec });
    } else {
      if (won) {
        stars = 1 + (s.smash >= c.stars.smash ? 1 : 0) + (s.bumps <= c.stars.bumps ? 1 : 0);
        save.stars[c.id] = Math.max(save.stars[c.id] || 0, stars);
        this.fails[c.id] = 0;
      }
      this.ui.results({ won, stars, stats: s, c });
    }
    this.store();
  }

  // ---------- little scenes ----------
  introFrame(dt) {
    const { cop, crook, p, k, pose } = this;
    if (pose.cop === 'think') cop.think();
    else if (pose.cop === 'gasp') cop.set({ aLx: -0.6, aRx: -0.6, aLz: 1.1, aRz: 1.1, eL: -1.5, eR: -1.5, hx: -0.1, y: 0.05, tx: -0.12 }, 20);
    else cop.whistle();
    cop.root.position.set(0, 0, -p.s);
    cop.root.rotation.y = damp(cop.root.rotation.y, pose.cop === 'think' ? 0.5 : PI + 0.28, 11, dt);
    if (pose.crook === 'tiptoe') {
      k.x = damp(k.x, 0.9, 0.9, dt);
      crook.tiptoe(dt, 7);
      crook.root.rotation.y = -PI / 2 - 0.55;
    } else {
      crook.set(
        { aLx: -2.4, aRx: -2.4, aLz: 0.7, aRz: 0.7, eL: -0.5, eR: -0.5, y: Math.abs(Math.sin(this.t * 16)) * 0.18, kL: 0.4, kR: 0.4, hx: -0.15 },
        22,
      );
      crook.root.rotation.y = damp(crook.root.rotation.y, -PI + 0.35, 12, dt);
    }
    crook.root.position.set(k.x, 0, -k.s);
  }
  dust(x, y, s, n, sz = 1) {
    const col = this.world.P?.snow ? 0xffffff : this.world.P?.wet ? 0xaab6e8 : 0xe8d8bc;
    for (let i = 0; i < n; i++)
      this.sprites.add({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + Math.random() * 0.2,
        z: -s + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 2.2,
        vy: 0.5 + Math.random() * 1.1,
        vz: -(this.p.v || 0) * 0.28,
        color: col,
        spr: SPR.puff,
        size: 0.42 * sz * (0.7 + Math.random() * 0.6),
        grow: 1.3,
        life: 0.45 + Math.random() * 0.25,
        alpha: 0.75,
        spin: 1,
        drag: 2,
      });
  }
  cloud(x, y, s, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        r = Math.random() * 0.95;
      this.sprites.add({
        x: x + Math.cos(a) * r,
        y: Math.max(0.2, y + (Math.random() - 0.5) * 1.5),
        z: -s + Math.sin(a) * r + 0.3,
        vx: Math.cos(a) * 1.6,
        vy: (Math.random() - 0.3) * 1.6,
        color: i % 4 ? 0xf5ead6 : 0xd8c8b0,
        spr: SPR.puff,
        size: 1.25,
        grow: 0.5,
        life: 0.42,
        alpha: 0.96,
        spin: 3,
      });
    }
    if (Math.random() < 0.6) this.burstStars(x, y + 0.4, s, 2);
  }
  burstStars(x, y, s, n) {
    this.sprites.burst(
      n,
      {
        x,
        y,
        z: -s,
        vz: -(this.state === 'run' ? this.p.v : 0) * 0.8,
        vy: 2,
        color: [0xffe14a, 0xffffff, 0xffb03a],
        spr: SPR.star,
        size: 0.4,
        life: 0.6,
        spin: 6,
        grav: 5,
        glow: 0.35,
      },
      6,
    );
  }

  lightsUp(dt) {
    const on = this.p.dash > 0 || (this.car.visible && this.carT < 9),
      a = Math.sin(performance.now() * 0.012) > 0 ? 1 : 0;
    this.sir = damp(this.sir || 0, on ? 1 : this.state === 'run' && this.p.fly > 0 ? 0.3 : 0, 8, dt);
    const k = this.sir;
    this.lights.forEach((m, i) => m.material.color.copy(m.userData.c).multiplyScalar(i === a ? 9 : 0.5));
    fx.uSiren.value.setRGB(a ? 0.02 : 0.42, 0.03, a ? 0.55 : 0.05).multiplyScalar(k * 0.8);
    const g = this.post.g,
      edge = k * (this.state === 'run' ? 1 : 0.4);
    g.sirenL.value.setRGB(0.55, 0.02, 0.05).multiplyScalar(edge * (a ? 0.15 : 0.6));
    g.sirenR.value.setRGB(0.03, 0.1, 0.75).multiplyScalar(edge * (a ? 0.65 : 0.15));
    g.speed.value = this.speedFx;
    g.time.value = this.t % 60;
    if (this.state !== 'run') this.speedFx = damp(this.speedFx, 0, 5, dt);
  }

  camera_(raw, dt) {
    const { p, camP, camT, camera: cam } = this;
    const portrait = innerWidth < innerHeight,
      far = portrait ? 1.28 : 1;
    let fov = portrait ? 74 : 60,
      hard = false;
    if (this.camMode === 'chase') {
      const hall = this.world.inHall;
      const k = p.dash > 0 ? 1 : 0;
      this.camX = damp(this.camX ?? p.x, p.x * 0.72, 7, raw);
      this.air01 = damp(this.air01 || 0, p.fly > 0 ? 1 : 0, 3, raw);
      const a = this.air01,
        back = (6.5 + k * 0.7 + a * 1.5) * far,
        low = a > 0.02 && (this.tight(p.s) || this.tight(p.s - 10)), // keep under the door frames
        arch = a > 0.02 && !low && this.world.archAhead(p.s - back - 3, p.s - back + 9), // and under stone arches
        up = (hall || low ? 3.05 : arch ? 3.9 : 3.35 + a * (this.wings ? 1.4 : 1.15)) * (portrait ? 1.22 : 1); // high enough to see the crook over the plane
      camP.set(this.camX, damp(camP.y, up + (low || arch ? 0 : p.y * 0.25), 6, raw), -p.s + back);
      camT.set(this.camX * 0.82 + p.x * 0.1, 1.35 + p.y * 0.22 + this.world.slope * 5, -p.s - 7.5);
      fov += k * 12 + (p.coffee > 0 ? 6 : 0) + this.gapZoom();
    } else if (this.camMode === 'orbit') {
      this.orbit += dt;
      const a = 0.55 - Math.min(1, this.orbit / 4) * 1.0,
        r = (this.t < 0.8 ? 5.4 : lerp(4.6, 5.4, smoothstep(this.orbit, 1, 3))) * far;
      V.set(this.endX + Math.sin(a) * r, 1.7 + Math.sin(this.orbit * 0.4) * 0.25, -this.endS + Math.cos(a) * r);
      if (this.orbit < 0.06) camP.lerp(V, 0.4);
      else camP.lerp(V, 1 - Math.exp(-7 * raw));
      camT.lerp(P3.set(this.endX + (this.shown && !portrait ? 0.75 : 0), 1.15, -this.endS), 1 - Math.exp(-(this.shown ? 3 : 9) * raw));
      fov = portrait ? 62 : 46;
    } else if (this.camMode === 'orbitVan') {
      V.set(1.5, 2.7, -(p.s - 6.4 * far));
      camP.lerp(V, 1 - Math.exp(-3 * raw));
      camT.lerp(P3.set(1.0, 1.2, -this.length), 1 - Math.exp(-4 * raw));
      fov = portrait ? 66 : 50;
    } else if (this.camMode === 'front') {
      const side = portrait ? 0 : 0.7; // leaves room for the results panel on a wide screen
      V.set(p.x + 0.8 + side, 1.7, -p.s + 4.6 * far);
      camP.lerp(V, 1 - Math.exp(-3 * raw));
      camT.lerp(P3.set(p.x + side, 1.1, -p.s), 1 - Math.exp(-5 * raw));
      fov = 46;
    } else if (this.camMode === 'cut') {
      if (this.camGo) {
        const k = 1 - Math.exp(-this.camGo.r * dt);
        camP.lerp(this.camGo.p, k);
        camT.lerp(this.camGo.t, k);
      }
      fov = portrait ? 70 : 48;
    } else {
      const w = Math.sin(this.t * 0.35) * 0.18;
      const mx = this.menuX ?? 0;
      this.look01 = damp(this.look01 || 0, this.looking ? 1 : 0, 5, raw);
      const q = this.look01,
        side = portrait ? 0 : 1 - q;
      V.set(mx - 1.15 * side + w, portrait ? 1.5 : 1.3 + q * 0.15, -p.s + (portrait ? 6.0 - q * 0.6 : 4.6));
      camP.copy(V);
      camT.set(mx - 0.95 * side, portrait ? 1.0 - q * 0.3 : 1.22 - q * 0.52, -p.s);
      fov = portrait ? 56 : 44;
    }
    this.shake = Math.max(0, this.shake - raw * 1.4);
    const q = this.shake * this.shake * 0.9;
    cam.position.set(camP.x + (Math.random() - 0.5) * q, camP.y + (Math.random() - 0.5) * q, camP.z);
    // on a tall screen the results panel fills the lower half, so look lower to keep faces above it
    this.dip = this.shown && portrait ? damp(this.dip || 0, 0.56, 3, raw) : 0;
    const dip = this.dip * camP.distanceTo(camT) * Math.tan(((this.fov ?? fov) * PI) / 360);
    cam.lookAt(camT.x, camT.y - dip, camT.z);
    this.fov = damp(this.fov ?? fov, fov, this.camMode === 'chase' ? 5 : 30, raw);
    if (cam.fov !== this.fov) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    this.focus = P3.set(p.x, 0, -(this.originS ?? p.s));
    if (this.camMode !== 'cut') this.originS = this.state === 'busted' ? this.endS : p.s;
  }
  gapZoom() {
    return this.gap < 12 ? -4 * (1 - this.gap / 12) : 0;
  }
  /** Where a flat-world point lands on screen, in CSS pixels. */
  project(v) {
    bendPoint(V.copy(v));
    V.project(this.camera);
    return { x: (V.x * 0.5 + 0.5) * innerWidth, y: (-V.y * 0.5 + 0.5) * innerHeight, ok: V.z < 1 };
  }
}
Object.assign(Game.prototype, rides, air);
