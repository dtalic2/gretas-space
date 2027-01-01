// ---------- Plane, drone and boats: how they behave ----------
// These methods are mixed into Game. The numbers to tune are in RIDES (cases.js).
//   Plane: the officer flies over the obstacles, then dives on the crook or jumps down.
//   Drone: flies ahead, lights the crook up, drops a net on them and wrecks their boat.
//   Boats: every crook has one. At the harbour it goes in the real water beside the pier.

import * as THREE from 'three';
import { RIDES } from './cases.js';
import { CH } from './town.js';
import { makePlane, makeDrone, makeNet, makeBoat } from './vehicles.js';
import { SPR } from './fx.js';
import { officer } from './characters.js';
import { sfx } from './audio.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils,
  PI = Math.PI;

export const rides = {
  makeRides() {
    this.plane = makePlane();
    this.drone = makeDrone();
    this.net = makeNet();
    this.boats = {};
    this.scene.add(this.plane.root, this.drone.root, this.net);
    this.paintPlane();
  },
  /** Every officer's plane has its own colours. */
  paintPlane() {
    const old = this.plane,
      p = (this.plane = makePlane(officer(this.save.officer).plane));
    this.scene.remove(old.root);
    old.root.traverse(m => m.geometry?.dispose());
    p.root.visible = old.root.visible;
    p.root.position.copy(old.root.position);
    p.root.rotation.copy(old.root.rotation);
    this.scene.add(p.root);
  },
  /** Parked beside the officer, in the menu and before a chase. */
  park(at) {
    this.parked = at;
    this.plane.root.visible = true;
    const { beam, pool, root } = this.drone;
    root.visible = true;
    beam.visible = pool.visible = false;
  },
  drawParked(dt) {
    const { x, s, turn, dx, dy, ds } = this.parked,
      { root, prop } = this.plane,
      t = (this.parkT = (this.parkT || 0) + dt),
      d = this.drone;
    root.rotation.order = 'YXZ';
    root.position.set(x, 0.36 + Math.abs(Math.sin(t * 17)) * 0.008, -s);
    root.rotation.set(-0.05, turn, 0);
    prop.rotation.z += dt * 9;
    d.root.position.set(dx + Math.sin(t * 0.8) * 0.12, dy + Math.sin(t * 1.7) * 0.07, -ds);
    d.body.scale.setScalar(1);
    d.body.position.y = 0;
    d.body.rotation.set(0.04, turn * 0.4, Math.sin(t * 0.8 + 1.2) * 0.1, 'YXZ');
    for (const r of d.rotors) r.rotation.y += dt * 43;
  },
  /** Put everything away, at the start and end of a chase. */
  stopRides() {
    this.planeMode = this.parked = null;
    this.droneOn = null;
    this.netT = -1;
    this.plane.root.visible = this.drone.root.visible = this.net.visible = false;
    if (this.boat) this.boat.root.visible = false;
    this.boat = null;
    for (const h of ['plane', 'drone', 'boat']) sfx.hum(h, false);
  },
  /** At an arrest the plane and drone fly off by themselves, so they are still seen leaving. */
  sendRidesHome() {
    const { k, p, droneOn: d } = this;
    if (p.fly > 0) this.endFly(true);
    this.endBoat();
    if (d && !d.away) {
      d.away = 0.001;
      sfx.hum('drone', false);
    }
    this.netT = -1;
    k.net = k.boatNext = k.cuff = 0;
    this.net.visible = false;
  },
  /** True when a building or an unbroken wall is close, so the plane has to fly low. */
  tight(s) {
    const { halls } = this.world;
    return halls.has(Math.floor((s - 2) / CH)) || halls.has(Math.floor((s + 15) / CH)) || this.walls.some(w => !w.cop && w.s > s - 2 && w.s < s + 15);
  },

  // ---------- the plane ----------
  startFly() {
    const { p } = this;
    p.fly = RIDES.flyTime;
    p.flyT = 0;
    p.slide = p.stumble = 0;
    p.ground = false;
    p.vy = 0;
    p.roll = 0;
    p.swoop = 0;
    this.planeMode = 'in';
    this.planeT = 0;
    this.plane.root.visible = true;
    sfx.hum('plane', true, this.wings ? 0.55 : 1);
    sfx.whoosh();
    if (this.wings) return;
    this.ui.pop('POLICE PLANE!', 'big');
    this.hint('plane');
    // a trail of doughnuts in the sky to follow
    const x0 = p.x,
      ph = Math.random() * 6;
    for (let i = 0; i < 22; i++) {
      const s = p.s + 19 + i * 3.1;
      if (this.walls.some(w => Math.abs(w.s - s) < 1.6)) continue;
      this.donuts.push({ s, x: clamp(lerp(x0, Math.sin(i * 0.42 + ph) * 2.7, clamp(i / 5, 0, 1)), -3, 3), y: this.tight(s - 6) ? 2.7 : 3.7, type: 'donut' });
    }
  },
  /** Called instead of gravity while the officer is in the air. */
  flying(dt) {
    const { p, input } = this;
    if (!this.wings) p.fly -= dt;
    p.flyT += dt;
    p.roll = Math.max(0, p.roll - dt);
    p.swoop = Math.max(0, p.swoop - dt);
    if (p.flyT > 0.6 && p.roll <= 0 && input.take('jump')) {
      p.roll = RIDES.rollTime;
      p.rollDir = p.vx > 1 ? 1 : p.vx < -1 ? -1 : Math.random() < 0.5 ? 1 : -1;
      sfx.whoosh();
      this.ui.pop('BARREL ROLL!', 'small blue');
      this.gain(0.04);
    }
    if (p.flyT > 0.4 && input.take('slide', 260)) {
      p.swoop = 0.7;
      sfx.whoosh();
    }
    const A = this.wings ? RIDES.always : { swoop: 0.9, cruise: RIDES.cruise },
      y = p.swoop > 0 ? A.swoop : this.tight(p.s) ? RIDES.low : A.cruise + Math.sin(this.t * 2.3) * 0.12;
    const was = p.y;
    p.y = damp(p.y, y, p.swoop > 0 ? 8 : 4.4, dt);
    p.climb = damp(p.climb || 0, (p.y - was) / Math.max(dt, 1e-4), 9, dt);
    if (p.fly <= 0) this.endFly(false);
  },
  endFly(dive) {
    const { p } = this;
    if (this.planeMode === 'out' || !this.planeMode) return;
    p.fly = 0;
    p.roll = 0;
    this.planeMode = 'out';
    this.planeT = 0;
    this.planeS = p.s;
    this.planeX = p.x;
    this.planeY = p.y;
    this.planeV = Math.max(p.v, 10);
    this.planeOff = dive ? (p.x > this.k.x ? 1 : -1) : 0; // after a dive it peels away, so the grab can be seen
    sfx.hum('plane', false);
    if (dive) return;
    p.vy = 3.4;
    p.ground = false;
    p.safe = Math.max(p.safe, 1.7);
    sfx.jump();
  },
  drawPlane(dt) {
    if (this.parked) return this.drawParked(dt);
    if (!this.planeMode) return;
    const { p, cop } = this,
      { root, prop, lights } = this.plane;
    this.planeT += dt;
    prop.rotation.z += dt * 31;
    const on = Math.sin(performance.now() * 0.012) > 0;
    lights.forEach((l, i) => l.material.color.copy(l.userData.c).multiplyScalar((i === 0) === on ? 8 : 0.7));
    root.rotation.order = 'YXZ';
    if (this.planeMode === 'out') {
      // off it goes, waggling its wings
      const t = this.planeT,
        side = this.planeOff;
      this.planeS += (this.planeV + 9 + t * 16) * dt;
      this.planeY += (side ? 9 : 1.5 + t * 5) * dt;
      if (side) this.planeX += side * 7 * dt;
      else this.planeX = damp(this.planeX, 0, 1, dt);
      root.position.set(this.planeX, this.planeY, -this.planeS);
      root.rotation.set(side ? -0.5 : -0.12 - t * 0.12, PI, side ? -side * 0.75 : Math.sin(t * 9) * 0.35);
      if (t > 1.9) {
        root.visible = false;
        this.planeMode = null;
      }
      return;
    }
    const spin = p.roll > 0 ? smoothstep(1 - p.roll / RIDES.rollTime, 0, 1) * PI * 2 * p.rollDir : 0,
      shaky = p.stumble > 0 ? Math.sin(this.t * 24) * 0.3 * Math.min(1, p.stumble * 2) : 0,
      whirl = p.spin > 0 ? (p.spin / 0.7) * PI * 2 : 0,
      bank = -p.vx * 0.055 - spin + shaky,
      pitch = clamp(-(p.climb || 0) * 0.055, -0.35, 0.35);
    root.rotation.set(pitch, PI + whirl, bank);
    // turn about the middle of the plane, not its wheels
    const mid = 0.45,
      px = -Math.sin(bank) * mid * -1,
      py = mid - Math.cos(bank) * mid;
    if (this.planeMode === 'in') {
      const u = smoothstep(this.planeT, 0, 0.42);
      root.position.set(p.x * u + (1 - u) * (p.x + 2.5), lerp(p.y + 3.2, p.y, u), -(p.s - (1 - u) * 9));
      root.rotation.z += (1 - u) * 0.7;
      if (u >= 1) this.planeMode = 'on';
    } else root.position.set(p.x - px, p.y + py, -p.s);
    if (p.flyT > 0.3) {
      const h = 0.42; // the officer's feet are this far below the middle
      cop.root.position.set(p.x - Math.sin(bank) * h, p.y + mid - Math.cos(bank) * h, -p.s + 0.12);
      cop.root.rotation.set(pitch, PI + whirl, bank, 'YXZ');
    }
    if (p.stumble > 0 && Math.random() < dt * 40) this.sprites.add({ x: p.x + (Math.random() - 0.5) * 1.2, y: p.y - 0.1, z: -p.s - 0.6, vz: 2, vy: -0.4, color: 0x5a6070, spr: SPR.puff, size: 0.36, grow: 0.9, life: 0.5, alpha: 0.5 });
    if (Math.random() < dt * 46)
      for (const s of [-1, 1])
        this.sprites.add({ x: p.x + s * 1.8 * Math.cos(bank), y: p.y + 0.35 + s * 1.8 * Math.sin(-bank), z: -p.s + 0.3, vz: 2, color: 0xffffff, spr: SPR.puff, size: 0.16, grow: 0.5, life: 0.5, alpha: 0.55 });
  },

  // ---------- the drone ----------
  startDrone() {
    const { p } = this;
    this.droneOn = { t: 0, s: p.s - 0.5, x: p.x + 0.9, y: 1.4, lock: 0, done: false, away: 0 };
    this.netT = -1;
    this.drone.root.visible = true;
    sfx.hum('drone', true, this.wings ? 0.45 : 1);
    sfx.beep();
    this.ui.pop('DRONE, GO!', 'small blue');
    if (!this.wings) this.hint('drone');
  },
  runDrone(dt) {
    const d = this.droneOn;
    if (!d) return;
    const { p, k, drone } = this,
      chasing = this.state === 'run';
    d.t += dt;
    const high = this.tight(d.s) ? 3.6 : this.wings ? RIDES.always.drone : 4.7,
      roof = k.y * 0.6 + high;
    if (d.away) {
      d.away += dt;
      d.y += (2 + d.away * 7) * dt;
      d.s += (p.v + 7) * dt;
      if (d.away > 1.3) {
        this.droneOn = null;
        drone.root.visible = false;
        return;
      }
    } else if (!d.lock) {
      d.s += (Math.max(p.v, k.v) + 15) * dt;
      d.x = damp(d.x, k.x, 3, dt);
      d.y = damp(d.y, roof, 3.2, dt);
      if (d.s > k.s - 0.4) {
        d.lock = 0.001;
        sfx.beep();
      }
    } else {
      d.lock += dt;
      d.s = damp(d.s, k.s + (chasing ? 0.1 : 0), 16, dt);
      d.x = damp(d.x, k.x, 11, dt);
      d.y = damp(d.y, roof, 5, dt);
      if (!this.wings && chasing && k.water === 'sea') k.boatT = 0; // chase them out of the water first
      if (!this.wings && chasing && !d.done && d.lock > 0.55 && !k.water) {
        d.done = true;
        this.netT = 0;
        sfx.throwIt();
      }
      if (!this.wings && ((d.done && this.netT < 0 && k.net <= 0) || d.t > 13)) {
        d.away = 0.001;
        sfx.hum('drone', false);
      }
    }
    const { root, body, rotors, beam, pool } = drone,
      vx = (d.x - (d.px ?? d.x)) / Math.max(dt, 1e-3);
    d.px = d.x;
    root.position.set(d.x, d.y, -d.s);
    body.rotation.set(d.lock ? 0.05 : 0.38, PI, clamp(vx * 0.05, -0.4, 0.4), 'YXZ');
    const far = clamp((d.s - p.s - 9) / 18, 0, 1); // bigger far off, like the crook, so it is easy to see
    body.scale.setScalar(1.25 + far * 1.1);
    d.kick = Math.max(0, (d.kick || 0) - dt * 5); // a little hop each time it lets go of something
    body.position.y = Math.sin(this.t * 7) * 0.05 + d.kick * 0.18;
    for (const r of rotors) r.rotation.y += dt * 43;
    const lit = d.lock && !d.away;
    beam.visible = pool.visible = !!lit;
    if (lit) {
      const h = d.y - k.y;
      beam.position.y = -0.1;
      beam.scale.set(1.15 + far * 0.7, h, 1.15 + far * 0.7);
      pool.position.y = -h + 0.05;
      pool.scale.setScalar(1.25 + far * 0.75 + Math.sin(this.t * 10) * 0.04);
    }
  },
  /** The net falls, lands, and stays on for a moment. */
  runNet(dt) {
    const { k, net, crook, droneOn: d } = this;
    if (this.netT >= 0) {
      this.netT += dt;
      const u = Math.min(1, this.netT / 0.26);
      net.visible = true;
      net.position.set(k.x, lerp((d?.y ?? 4) - 0.8, k.y, u * u), -k.s);
      net.scale.setScalar(lerp(0.35, 1.02, u) * crook.o.size);
      net.rotation.y += dt * 5;
      if (u >= 1) {
        this.netT = -1;
        k.net = RIDES.netTime;
        k.boost = 0;
        sfx.net();
        if (k.boat) this.endBoat('NETTED! BOAT BUSTED!');
        else this.ui.pop('NETTED!', 'big');
        this.burstStars(k.x, 1.4, k.s, 8);
        this.dust(k.x, 0.2, k.s, 8, 1.4);
        this.shake = Math.max(this.shake, 0.2);
      }
    } else if (k.net > 0) {
      net.visible = true;
      net.position.set(k.x, k.y, -k.s);
      const w = 1 + Math.sin(this.t * 22) * 0.05;
      net.scale.set(1.02 * w, 1.0 / w, 1.02 * w).multiplyScalar(crook.root.scale.x);
      net.rotation.y = Math.sin(this.t * 13) * 0.3;
      net.rotation.z = Math.sin(this.t * 17) * 0.07;
    } else if (net.visible) {
      net.visible = false;
      if (this.state === 'run') this.sprites.burst(8, { x: k.x, y: 1.2, z: -k.s, color: 0xf4ead0, spr: SPR.confetti, size: 0.22, life: 0.6, grav: 8, spin: 6 }, 3);
    }
  },

  // ---------- the boats ----------
  boatFor(id) {
    if (!this.boats[id]) {
      this.boats[id] = makeBoat(id);
      this.scene.add(this.boats[id].root);
    }
    return this.boats[id];
  },
  /** Is there open water beside the road for the whole ride? */
  waterAhead(s) {
    if (!this.world.P.water) return false;
    for (let i = Math.floor((s - 6) / CH); i <= Math.floor((s + 165) / CH); i++) if (this.world.halls.has(i)) return false;
    return s + 190 < this.length;
  },
  canBoat() {
    const { k } = this;
    return k.boats > 0 && !k.boat && k.ground && k.slide <= 0 && k.net <= 0 && k.cuff <= 0 && k.bite <= 0 && this.netT < 0 && (this.patrol || this.length - k.s > 190);
  },
  startBoat() {
    const { k } = this;
    k.boats--;
    k.boat = 1;
    k.boatIn = 0;
    k.boatT = RIDES.boatTime;
    k.boost = 0;
    k.boatNext = k.dents = 0;
    k.water = null;
    this.boat = this.boatFor(this.crook.crookId);
    this.boat.root.visible = true;
    sfx.boing();
    sfx.horn(this.crook.crookId === 'prank');
    sfx.hum('boat', true);
    this.cloud(k.x, 0.7, k.s, 12);
    if (this.waterAhead(k.s)) {
      k.water = 'off';
      k.hop = 0;
      k.hx = k.x;
    }
    this.ui.pop('HE’S GOT A BOAT!', 'warn');
    this.hint(this.wings ? 'sink' : 'boat');
  },
  /** Steering while afloat. On the road the ordinary crook brain drives. */
  sail(dt) {
    const { k } = this;
    k.boatT -= dt;
    k.boatIn = Math.min(1, k.boatIn + dt * 3.2);
    if (!k.water) {
      if (k.boatT <= 0 && k.ground) this.endBoat();
      return;
    }
    const sea = -1.18,
      was = k.x;
    if (k.water === 'sea') {
      k.x = damp(k.x, RIDES.waterX + Math.sin(this.t * 1.9) * 0.2, 4, dt);
      k.y = sea + Math.sin(this.t * 5.2) * 0.09;
      if (k.boatT <= 0) {
        k.water = 'on';
        k.hop = 0;
        k.hx = k.x;
        this.splash(k.x, k.s, 22);
        sfx.splash();
      }
    } else {
      const off = k.water === 'off';
      k.hop = Math.min(1, k.hop + dt / 0.85);
      const u = k.hop;
      k.x = lerp(k.hx, off ? RIDES.waterX : -2.4, smoothstep(u, 0.02, 0.98));
      k.y = Math.max(off ? sea : -9, lerp(off ? 0 : sea, off ? sea : 0, u * u) + Math.sin(u * PI) * 2.1);
      k.climb = Math.cos(u * PI);
      if (u >= 1) {
        k.climb = 0;
        if (off) {
          k.water = 'sea';
          this.splash(k.x, k.s, 46);
          sfx.splash();
          this.ui.pop('SPLASH!', 'huge');
        } else {
          k.water = null;
          k.x = k.tx = -2.4;
          k.y = 0;
          this.endBoat();
        }
      }
    }
    k.vx = (k.x - was) / Math.max(dt, 1e-3);
    k.ground = true;
    k.vy = 0;
    k.slide = 0;
    k.tx = k.x;
  },
  /** The boat falls to bits and the crook is back on foot. */
  endBoat(word) {
    const { k, boat } = this;
    if (!k.boat) return;
    const b = boat || this.boatFor(this.crook.crookId);
    k.boat = 0;
    k.water = null;
    k.y = Math.max(0, k.y);
    b.root.visible = false;
    this.boat = null;
    sfx.hum('boat', false);
    this.debris.smash(k.x, -k.s, [1.7, 1.8, 3], b.chips, { n: 44, push: k.v * 0.45 });
    for (let i = 0; i < 9; i++) this.dust(k.x + (Math.random() - 0.5) * 2, Math.random() * 1.4, k.s + (Math.random() - 0.5) * 2, 1, 1.9);
    this.burstStars(k.x, 1.3, k.s, 9);
    sfx.smash('wood');
    if (word) {
      this.ui.pop(word, 'big');
      this.gain(0.15);
    }
  },
  /** A boat ploughs through whatever is in the road. */
  plough(it) {
    it.dead = true;
    this.drop(it);
    this.debris.smash(it.x, -it.s, it.d.size, it.d.chips, { round: it.d.round, shard: it.d.shard, push: this.k.v * 0.8, n: 18, cx: this.k.x });
    for (let i = 0; i < 4; i++) this.dust(it.x + (Math.random() - 0.5) * 1.6, Math.random() * 1.4, it.s, 1, 1.4);
    sfx.farWall();
  },
  splash(x, s, n) {
    this.sprites.burst(n, { x, y: -0.9, z: -s, w: 1.6, d: 2, vy: 5, color: [0xffffff, 0xbfe6ff, 0x8fd0ff], spr: SPR.drop, size: 0.42, life: 0.9, grav: 13, glow: 0.25 }, 4.5);
    this.sprites.burst(n / 3, { x, y: -0.9, z: -s, w: 1.8, d: 2.4, vy: 1.5, color: 0xffffff, spr: SPR.puff, size: 1.0, grow: 1.4, life: 0.8, alpha: 0.8 }, 3);
  },
  drawBoat(dt, scale) {
    const { k, crook, boat } = this;
    if (!k.boat || !boat) return;
    const { root, body, wheels, r, seat, id } = boat,
      pop = 1 + Math.sin(Math.min(1, k.boatIn) * PI) * 0.25,
      q = scale * lerp(0.15, 1, k.boatIn) * pop;
    root.scale.setScalar(q);
    root.position.set(k.x, k.y, -k.s);
    const bank = clamp(-(k.vx || 0) * 0.035, -0.45, 0.45),
      pitch = k.water ? -(k.climb || 0) * 0.45 + Math.sin(this.t * 5.2 + 1) * (k.water === 'sea' ? 0.07 : 0) : clamp(-k.vy * 0.045, -0.4, 0.4);
    root.rotation.set(pitch, PI - (k.vx || 0) * (k.water ? 0.035 : 0.05), bank, 'YXZ');
    body.rotation.z = Math.sin(this.t * 8) * 0.035;
    if (id === 'light') body.position.y = 0.42 + Math.sin(this.t * 6) * 0.05;
    for (const w of wheels) w.rotation.x += (k.v / r) * dt;
    crook.root.position.y = k.y + seat * q;
    crook.root.rotation.x = 0;
    // wash behind it
    const z = -k.s + 1.6;
    if (k.water === 'sea') {
      if (Math.random() < dt * 90)
        for (const s of [-1, 1])
          this.sprites.add({ x: k.x + s * 0.7, y: -0.95, z: z - 1.4, vx: s * (2 + Math.random() * 2), vy: 2.4 + Math.random() * 1.6, vz: 2, color: Math.random() < 0.6 ? 0xffffff : 0xbfe6ff, spr: SPR.puff, size: 0.5, grow: 0.9, life: 0.55, grav: 8, alpha: 0.9 });
    } else if (k.y < 0.3 && Math.random() < dt * 55) {
      const { P } = this.world,
        neon = id === 'light';
      this.sprites.add({
        x: k.x + (Math.random() - 0.5) * 1.3,
        y: neon ? 0.7 : 0.15,
        z,
        vz: 4,
        vy: 0.8 + Math.random(),
        color: neon ? (Math.random() < 0.5 ? 0x5ff4ff : 0xff6fe0) : P.snow ? 0xffffff : P.wet ? 0xaaccff : 0xe6d9c4,
        spr: neon ? SPR.spark : SPR.puff,
        size: neon ? 0.6 : 0.5,
        grow: 1.0,
        life: 0.5,
        alpha: 0.85,
        glow: neon ? 1 : 0,
        bright: neon ? 2 : 1,
      });
    }
  },
};
