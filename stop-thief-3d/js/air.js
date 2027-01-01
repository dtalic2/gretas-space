// ---------- A whole chase in the air ----------
// When "Plane and drone" is set to "All the time" (the usual way), the officer never leaves
// the police plane for long and the drone never goes home. These methods are mixed into Game.
//   Sky:       storm clouds and hot-air balloons to dodge, party balloons and hoops for fun.
//   Handcuffs: the drone keeps dropping them. Some land on the crook, the rest on the road.
// The numbers to tune are in RIDES.always (cases.js).

import * as THREE from 'three';
import { RIDES } from './cases.js';
import { cuffGeometry, floatGeometry } from './props.js';
import { rideMat } from './vehicles.js';
import { SPR } from './fx.js';
import { sfx } from './audio.js';

const { clamp } = THREE.MathUtils,
  PI = Math.PI,
  MAX = 28,
  LANES = [-2.75, 0, 2.75],
  A = RIDES.always,
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3();

export const air = {
  makeAir() {
    this.cuffs = [];
    this.cuffMesh = new THREE.InstancedMesh(cuffGeometry(), rideMat, MAX);
    this.cuffMesh.count = 0;
    this.cuffMesh.frustumCulled = false;
    this.cuffMesh.castShadow = true;
    this.scene.add(this.cuffMesh);
    this.floatGeo = floatGeometry();
  },
  resetAir() {
    this.cuffs.length = 0;
    this.cuffMesh.count = 0;
    this.cuffT = 1;
    this.skyS = 74;
    this.nextHoop = 105;
    this.droneWait = 1.2;
  },
  /** At the start, and again after every arrest on night patrol. */
  callRides() {
    if (!this.wings) return;
    this.startFly();
    this.droneWait = 1.2;
    this.k.rest = 4;
  },
  /** The plane comes straight back after a dive, and the drone is never away for long. */
  keepRides(dt) {
    const { p } = this;
    if (!this.wings) return;
    if (p.fly <= 0 && p.dive <= 0 && p.flat <= 0 && p.stumble <= 0) this.startFly();
    if (!this.droneOn && (this.droneWait -= dt) <= 0) this.startDrone();
  },

  // ---------- things in the sky ----------
  /** Lay out the sky a little behind the road, so buildings and walls ahead are already known. */
  generateSky(to) {
    const { R, lv, case: c } = this,
      end = this.length - 45;
    while (this.skyS < to && this.skyS < end) {
      const s = this.skyS,
        prog = this.patrol ? 0.5 : s / this.length,
        h = clamp((this.patrol ? Math.min(0.85, 0.15 + this.stats.caught * 0.09) : c.hard) * (0.65 + prog * 0.6), 0, 1);
      this.skyS += A.gap * R.range(0.88, 1.15) * (1.12 - h * 0.28) * lv.spacing * ((c.speed * lv.speed) / 13.4);
      if (this.tight(s) || this.tight(s - 11)) continue; // flying low here, or still climbing
      if (s > this.nextHoop) {
        this.nextHoop = s + R.range(95, 150);
        const x = R.pick([-1.3, 0, 1.3]);
        this.addItem('hoop', s, x, { air: this.airOf('hoop') });
        this.addDonuts(s - 6.5, x, 3, 0);
        continue;
      }
      const lanes = [...LANES].sort(() => R() - 0.5),
        n = R.chance(0.16 + h * 0.5) ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const name = R.pick(['storm', 'hotair', 'storm', 'hotair', 'storm']);
        this.addItem(name, s + R.range(-0.8, 0.8), lanes[i] + R.range(-0.15, 0.15), { air: this.airOf(name) });
      }
      const free = lanes[2];
      if (R.chance(0.42)) this.addItem('party', s + R.range(-1, 1), free, { air: this.airOf('party') });
      else if (R.chance(0.75)) this.addDonuts(s - 3.6, free, 5, 0);
    }
  },
  /** Something in the air: fly round it, roll through it or swoop under it. */
  airHits(it, dz) {
    const { p, stats } = this,
      dx = Math.abs(it.x - p.x),
      flying = p.fly > 0 && p.flyT > 0.3;
    if (it.kind === 'hoop') {
      if (!it.passed && dz < 0) {
        it.passed = true;
        if (flying && dx < 1.35) this.throughHoop(it);
      }
      return;
    }
    const soft = it.kind === 'soft',
      hz = it.dp / 2 + 0.7,
      hx = it.w / 2 + (soft ? 1.0 : 0.6);
    if (Math.abs(dz) > hz) {
      if (dz < -hz && !it.passed) {
        it.passed = true;
        if (flying && !soft && !it.under && dx > hx && dx < hx + 0.5 && p.stumble <= 0) {
          stats.near++;
          this.gain(0.05);
          this.ui.pop('CLOSE ONE!', 'small');
          sfx.near();
        }
      }
      return;
    }
    if (dx > hx || (!flying && p.dive <= 0)) return;
    if (p.y + 1.45 < it.air + 0.15 || p.y > it.air + it.h - 0.15) {
      if (!it.under && !soft && p.swoop > 0) {
        it.under = true;
        this.gain(0.05);
        this.ui.pop('NICE SWOOP!', 'small');
      }
      return;
    }
    if (soft || p.dash > 0 || p.dive > 0 || p.roll > 0) {
      this.smash(it);
      return;
    }
    if (p.safe > 0) {
      it.ghost = true;
      return;
    }
    if (p.shield > 0) {
      p.shield = 0;
      sfx.shield();
      this.ui.pop('SHIELD!', 'small');
      this.smash(it);
      p.safe = 0.8;
      return;
    }
    this.bump(it);
  },
  throughHoop(it) {
    this.stats.hoops++;
    this.gain(0.15);
    this.p.coffee = Math.max(this.p.coffee, 0.9);
    it.pulse = 1;
    sfx.star(1);
    sfx.whoosh();
    this.ui.pop('THROUGH THE DOUGHNUT!', 'small');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * PI * 2;
      this.sprites.add({
        x: it.x + Math.cos(a) * 1.9,
        y: it.air + 2.5 + Math.sin(a) * 1.9,
        z: -it.s,
        vx: Math.cos(a) * 3,
        vy: Math.sin(a) * 3,
        vz: -this.p.v * 0.9,
        color: [0xff9fcf, 0xfff176, 0xffffff, 0x7fe0ff][i % 4],
        spr: SPR.star,
        size: 0.34,
        life: 0.6,
        spin: 5,
        glow: 0.5,
      });
    }
  },
  /** Bobbing, and lifting out of the camera's way once the plane has gone by. */
  drawAirItem(it, s) {
    const m = it.mesh,
      gone = Math.max(0, s - it.s - 0.6),
      t = this.t + it.s;
    if (it.kind === 'hoop') {
      const q = 1 + gone * 0.13 + (it.pulse || 0) * 0.12;
      m.scale.setScalar(q);
      m.position.set(it.x, it.air + 2.5 - 2.5 * q + Math.sin(t * 1.4) * 0.06, -it.s);
      m.rotation.z = Math.sin(t * 0.8) * 0.12;
      return;
    }
    m.position.set(it.x + Math.sin(t * 0.9) * 0.08, it.air + Math.sin(t * 1.7) * 0.1 + gone * 1.1, -it.s);
    m.rotation.z = Math.sin(t * 1.3) * 0.05;
    if (it.name === 'storm') m.scale.setScalar(1 + Math.sin(t * 9) * 0.015);
  },

  // ---------- handcuffs from above ----------
  /** One pair, aimed more or less at the crook, who is dodging about. */
  dropCuff() {
    const { k, droneOn: d } = this,
      y = d.y - 0.5,
      T = Math.sqrt((2 * Math.max(0.5, y - k.y - 0.9)) / A.fall),
      spread = k.boat ? 1.1 : A.spread;
    if (this.cuffs.length >= MAX) this.cuffs.shift();
    this.cuffs.push({
      x: d.x,
      y,
      s: d.s,
      vx: (k.x + (Math.random() - 0.5) * 2 * spread - d.x) / T,
      vy: 0,
      vs: k.v + ((Math.random() - 0.5) * 1.6) / T,
      a: Math.random() * 6,
      va: 5 + Math.random() * 5,
      n: 0,
    });
    d.kick = 1;
    sfx.drop();
  },
  runCuffs(dt) {
    const { k, p, cuffs, droneOn: d } = this;
    if (this.state === 'run' && this.wings && d?.lock > 0.35 && !d.away && k.water !== 'off' && k.water !== 'on') {
      this.cuffT -= dt;
      if (this.cuffT <= 0) {
        this.cuffT = A.every * (0.8 + Math.random() * 0.4);
        this.dropCuff();
      }
    }
    const sea = this.world.P?.water;
    let n = 0;
    for (let i = cuffs.length - 1; i >= 0; i--) {
      const c = cuffs[i];
      if (c.s < p.s - 7) {
        cuffs.splice(i, 1);
        continue;
      }
      if (!c.still) {
        c.vy -= A.fall * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.s += c.vs * dt;
        c.a += c.va * dt;
        if (Math.random() < dt * 26) this.sprites.add({ x: c.x, y: c.y + 0.2, z: -c.s, vy: 0.4, color: Math.random() < 0.5 ? 0xffffff : 0xffe27a, spr: SPR.star, size: 0.34, life: 0.45, spin: 6, glow: 0.8 });
        // on the crook's head?
        if (!c.n && this.state === 'run' && c.y < k.y + (k.boat ? 2.2 : 1.7) && Math.abs(c.x - k.x) < (k.boat ? 1.1 : 0.72) && Math.abs(c.s - k.s) < 1.3) {
          if (k.cuff <= 0 && k.rest <= 0) {
            cuffs.splice(i, 1);
            this.cuffed();
            continue;
          }
          c.n = 1; // bounces off his hat
          c.vy = 4.5;
          c.vx = (Math.random() < 0.5 ? -1 : 1) * 2.6;
          c.vs *= 0.55;
          sfx.clink(0.6);
        }
        if (sea && c.x < -6.7) {
          if (c.y < -1.1) {
            this.sprites.burst(7, { x: c.x, y: -1, z: -c.s, vy: 3, color: 0xffffff, spr: SPR.drop, size: 0.3, life: 0.5, grav: 12 }, 2);
            cuffs.splice(i, 1);
            continue;
          }
        } else if (c.y < 0.16 && c.vy < 0) {
          c.y = 0.16;
          c.n++;
          if (c.n > 2) c.still = true;
          else {
            c.vy *= -0.38;
            c.vs *= 0.42;
            c.vx *= 0.5;
            c.va *= 0.7;
            if (c.n === 1) sfx.clink(clamp(1 - (c.s - p.s) / 40, 0.12, 0.7));
          }
        }
      }
      // ones that missed can be picked up again, by swooping low or on foot
      if (c.n && this.state === 'run' && c.s - p.s < 1.6 && c.s - p.s > -1 && Math.abs(c.x - p.x) < 1.6 && Math.abs(c.y - p.y) < 1.25) {
        cuffs.splice(i, 1);
        this.gain(0.06);
        sfx.clink(1);
        this.ui.pop('GOT THEM BACK!', 'small');
        this.sprites.burst(6, { x: c.x, y: c.y + 0.3, z: -c.s, vz: -p.v * 0.8, color: [0xffffff, 0xbfd6ff], spr: SPR.star, size: 0.26, life: 0.4, glow: 0.5 }, 3);
        continue;
      }
      const far = clamp((c.s - p.s - 6) / 18, 0, 1), // bigger far off, so they can be seen
        flat = c.still ? 1 : 0;
      M.compose(P.set(c.x, c.y, -c.s), Q.setFromEuler(E.set(flat ? -PI / 2 + 0.25 : c.a, c.a * 0.7, flat ? 0 : Math.sin(c.a) * 0.5, 'YXZ')), S.setScalar(1.5 + far * 2.1));
      if (n < MAX) this.cuffMesh.setMatrixAt(n++, M);
    }
    this.cuffMesh.count = n;
    this.cuffMesh.instanceMatrix.needsUpdate = true;
  },
  /** Got him! It slows him down until he wriggles out. */
  cuffed() {
    const { k, lv } = this;
    k.cuff = A.time;
    k.rest = A.time + A.rest / lv.every;
    this.stats.cuffed++;
    sfx.cuff();
    this.burstStars(k.x, k.y + 1.5, k.s, 7);
    if (k.water === 'sea') {
      k.boatT = 0; // too wobbly to stay at sea
      this.ui.pop('CLANG!', 'small blue');
    } else if (k.boat) {
      if (++k.dents >= 2) this.endBoat('BOAT BUSTED!');
      else this.ui.pop('CLANG!', 'small blue');
    } else this.ui.pop('CUFFED!', 'small blue');
    this.hint('cuffs');
  },
  /** Free again: the handcuffs go flying. */
  uncuffed() {
    const { k } = this;
    if (k.water === 'sea' || k.boat) return;
    this.cuffs.push({ x: k.x, y: k.y + 1, s: k.s - 0.4, vx: (Math.random() < 0.5 ? -1 : 1) * 2.4, vy: 5, vs: k.v * 0.5, a: 0, va: 14, n: 1 });
    sfx.clink(0.5);
  },
};
