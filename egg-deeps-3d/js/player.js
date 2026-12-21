// The explorer: a little round adventurer in a pith helmet, with a headlamp
// and a lantern swinging off their backpack (both glow brighter the deeper you
// go). Movement, sneaking, jumping, carrying eggs above their head, and the
// orbit camera that follows them.

import * as THREE from '../vendor/three.module.js';
import { G, toon, glow, part, outline, glowSprite, clamp, damp, dampAngle, lerp } from './toon.js';
import { runSpeed, noiseMul, state } from './save.js';

export const OUTFITS = [
  { name: 'Teal',   shirt: '#2fbfae', pants: '#3a5a8a', hat: '#ecdcae', pack: '#c0703a' },
  { name: 'Coral',  shirt: '#ff7a6a', pants: '#4a4a7a', hat: '#f4e6c4', pack: '#6a8a4a' },
  { name: 'Grape',  shirt: '#9a6aff', pants: '#3a3a5a', hat: '#ffe0a8', pack: '#ff9a4a' },
  { name: 'Sunny',  shirt: '#ffc83a', pants: '#3a6a6a', hat: '#ffffff', pack: '#4a7aca' },
];

export function buildExplorer(outfit) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const R = { root, body };
  const skin = toon('#ffd6b8');
  const shirt = toon(outfit.shirt);
  const pants = toon(outfit.pants);
  const boot = toon('#6a4a32');

  // Legs.
  R.legs = [];
  for (const s of [-1, 1]) {
    const hp = new THREE.Group();
    hp.position.set(s * 0.14, 0.42, 0);
    body.add(hp);
    part(hp, G.capsule(), pants, 0, -0.17, 0, 0.17, 0.22, 0.17);
    part(hp, G.rbox(), boot, 0, -0.36, 0.05, 0.19, 0.14, 0.28);
    R.legs.push({ hp, s });
  }
  // Torso.
  const torso = new THREE.Group();
  torso.position.y = 0.42;
  body.add(torso);
  R.torso = torso;
  part(torso, G.sphere(24, 16), shirt, 0, 0.2, 0, 0.3, 0.3, 0.26);
  part(torso, G.cyl(16), toon('#6a4a32'), 0, 0.03, 0, 0.29, 0.07, 0.25);
  part(torso, G.box(), toon('#ffd23f'), 0, 0.065, 0.24, 0.07, 0.06, 0.03);
  // Backpack with lantern.
  part(torso, G.rbox(), toon(outfit.pack), 0, 0.24, -0.27, 0.36, 0.38, 0.2);
  part(torso, G.rbox(), toon(shade(outfit.pack, -0.2)), 0, 0.12, -0.37, 0.28, 0.14, 0.06);
  const lantern = new THREE.Group();
  lantern.position.set(0.2, 0.08, -0.36);
  torso.add(lantern);
  part(lantern, G.box(), toon('#3a2a1a'), 0, 0.1, 0, 0.13, 0.03, 0.13);
  part(lantern, G.box(), toon('#3a2a1a'), 0, -0.1, 0, 0.13, 0.03, 0.13);
  const flame = part(lantern, G.sphere(10, 8), glow('#ffd27a'), 0, 0, 0, 0.06, 0.08, 0.06);
  flame.userData.noOutline = true;
  const lglow = glowSprite('#ffc860', 0.9, 0.7);
  lantern.add(lglow);
  R.lantern = lantern;
  R.lanternGlow = lglow;
  // Arms.
  R.arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 0.3, 0.32, 0);
    torso.add(sh);
    part(sh, G.capsule(), shirt, 0, -0.12, 0, 0.13, 0.16, 0.13);
    part(sh, G.sphere(12, 8), skin, 0, -0.27, 0, 0.08);
    R.arms.push({ sh, s });
  }
  // Head.
  const head = new THREE.Group();
  head.position.y = 0.55;
  torso.add(head);
  R.head = head;
  part(head, G.sphere(28, 20), skin, 0, 0.3, 0, 0.33, 0.31, 0.31);
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(s * 0.11, 0.31, 0.28);
    eye.rotation.y = s * 0.3;
    head.add(eye);
    part(eye, G.sphere(12, 8), toon('#1a1222'), 0, 0, 0, 0.045, 0.06, 0.03).userData.noOutline = true;
    part(eye, G.sphere(6, 4), glow('#ffffff'), 0.012, 0.02, 0.022, 0.015).userData.noOutline = true;
    R.eyes = R.eyes || [];
    R.eyes.push(eye);
    part(head, G.sphere(10, 8), glow('#ffa8a8', 0.8), s * 0.19, 0.22, 0.24, 0.05, 0.03, 0.02).userData.noOutline = true;
  }
  const sm = part(head, G.torus(Math.PI, 0.22), toon('#7a2a2a'), 0, 0.2, 0.3, 0.04, 0.04, 0.04, 0, 0, Math.PI);
  sm.userData.noOutline = true;
  // Hair tufts under the hat, and the pith helmet with a headlamp.
  part(head, G.sphere(12, 8), toon('#6a3a22'), 0, 0.42, -0.12, 0.3, 0.18, 0.26);
  const hatM = toon(outfit.hat);
  part(head, G.hemi(), hatM, 0, 0.44, 0, 0.36, 0.3, 0.37);
  part(head, G.cyl(28), hatM, 0, 0.42, 0, 0.5, 0.035, 0.52);
  part(head, G.cyl(28), toon(shade(outfit.hat, -0.25)), 0, 0.46, 0, 0.365, 0.06, 0.375);
  const lamp = part(head, G.cyl(12), toon('#4a4a5a'), 0, 0.56, 0.32, 0.07, 0.1, 0.07, Math.PI / 2);
  const lampLens = part(head, G.sphere(10, 8), glow('#fff6c0'), 0, 0.56, 0.42, 0.055, 0.055, 0.03);
  lampLens.userData.noOutline = true;
  const lampGlow = glowSprite('#fff6c0', 0.8, 0.6);
  lampGlow.position.set(0, 0.56, 0.45);
  head.add(lampGlow);
  R.lampGlow = lampGlow;

  // A diving helmet for the Sunken Deep: a glass bubble on a brass collar.
  const helmet = new THREE.Group();
  head.add(helmet);
  const glass = part(helmet, G.sphere(24, 16), toon('#d8fbff', { opacity: 0.3 }), 0, 0.33, 0.03, 0.52, 0.5, 0.5);
  glass.userData.noOutline = true;
  glass.castShadow = false;
  part(helmet, G.torus(Math.PI * 2, 0.25), toon('#d8a04a'), 0, -0.06, 0, 0.36, 0.36, 0.36, Math.PI / 2);
  for (const s of [-1, 1]) part(helmet, G.sphere(8, 6), toon('#d8a04a'), s * 0.5, 0.33, 0.03, 0.06);
  part(helmet, G.sphere(8, 6), glow('#ffffff', 0.7), -0.22, 0.58, 0.33, 0.09, 0.05, 0.03).userData.noOutline = true;
  helmet.visible = false;
  R.helmet = helmet;

  outline(root, 0.022);
  root.userData.rig = R;
  return root;
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  return '#' + (k > 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString();
}

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.gravity = 22;
    this.jumpV = 7.4;
    this.vy = 0;
    this.yaw = 0;
    this.onGround = true;
    this.realm = 0;
    this.depth = 0;
    this.sneaking = false;
    this.noise = 0;
    this.thump = 0;
    this.speedNow = 0;
    this.carry = [];          // eggs held overhead (Object3Ds managed by main)
    this.tossed = null;       // { from, to, t, dur } while flying home after a catch
    this.hidden = false;
    this.squash = 0;
    this.walkPhase = 0;
    this.events = [];
    this.setOutfit(state.explorer || 0);
    // Light that travels with you, brighter the deeper you go.
    this.light = new THREE.PointLight('#ffd9a0', 0, 14, 1.6);
    scene.add(this.light);
  }

  setOutfit(i) {
    if (this.model) this.scene.remove(this.model);
    this.model = buildExplorer(OUTFITS[i % OUTFITS.length]);
    this.R = this.model.userData.rig;
    this.scene.add(this.model);
    this.model.position.copy(this.pos);
    this.R.helmet.visible = !!this.diving;
  }

  // Under the sea: a glass helmet on, and slower, floatier jumps.
  setDiving(on) {
    this.diving = on;
    this.R.helmet.visible = on;
    this.gravity = on ? 13 : 22;
    this.jumpV = on ? 6.2 : 7.4;
  }

  place(x, y, z, yaw) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.vy = 0;
    if (yaw != null) this.yaw = yaw;
    this.tossed = null;
  }

  tossTo(x, y, z, dur = 1.5) {
    this.tossed = { from: this.pos.clone(), to: new THREE.Vector3(x, y, z), t: 0, dur };
    this.vel.set(0, 0, 0);
  }

  update(dt, inp, camYaw, world, controls = true) {
    // Flying home after a giant flicked you.
    if (this.tossed) {
      const T = this.tossed;
      T.t += dt;
      const k = clamp(T.t / T.dur, 0, 1);
      this.pos.lerpVectors(T.from, T.to, k);
      this.pos.y += Math.sin(k * Math.PI) * (10 + T.from.distanceTo(T.to) * 0.25);
      this.model.rotation.x = k * Math.PI * 4;
      if (k >= 1) {
        this.tossed = null;
        this.model.rotation.x = 0;
        this.squash = 1;
        this.events.push('land');
        this.onGround = true;
      }
      this.syncModel(dt, 0);
      return;
    }

    let mx = 0, mz = 0, mag = 0;
    if (controls) {
      const f = inp.move.y, r = inp.move.x;
      mag = Math.min(1, Math.hypot(f, r));
      if (mag > 0.01) {
        // Camera-relative: forward is away from the camera.
        const s = Math.sin(camYaw), c = Math.cos(camYaw);
        mx = (-s * f + c * r);
        mz = (-c * f - s * r);
        const l = Math.hypot(mx, mz);
        mx /= l; mz /= l;
      }
    }
    const lightPush = inp.analog && mag < 0.55;
    this.sneaking = controls && (inp.sneak || lightPush);
    const carrySlow = Math.pow(0.95, this.carry.length);
    const top = this.sneaking ? 2.7 + state.up.paws * 0.1 : runSpeed() * carrySlow;
    const want = mag > 0.01 ? top * (inp.analog && !this.sneaking ? Math.min(1, mag * 1.2) : 1) : 0;
    const tvx = mx * want, tvz = mz * want;
    const acc = this.onGround ? 14 : 5;
    this.vel.x = damp(this.vel.x, tvx, acc, dt);
    this.vel.z = damp(this.vel.z, tvz, acc, dt);

    // Move, sliding along edges you can't cross.
    const nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    if (world.walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
    else if (world.walkable(nx, this.pos.z)) { this.pos.x = nx; this.vel.z *= 0.5; }
    else if (world.walkable(this.pos.x, nz)) { this.pos.z = nz; this.vel.x *= 0.5; }
    else { this.vel.x *= 0.2; this.vel.z *= 0.2; }
    const g0 = world.groundAt(this.pos.x, this.pos.z);
    world.collide(this.pos, 0.38, g0 ? g0.realm : null);

    // Up and down.
    const g = world.groundAt(this.pos.x, this.pos.z);
    const gh = g ? g.h : this.pos.y - 50;
    if (controls && inp.jump && this.onGround) {
      this.vy = this.jumpV;
      this.onGround = false;
      this.events.push('jump');
    }
    this.vy -= this.gravity * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= gh) {
      if (!this.onGround && this.vy < -6) { this.squash = Math.min(1, -this.vy / 14); this.thump = 1.2; this.events.push('land'); }
      this.pos.y = gh;
      this.vy = 0;
      this.onGround = true;
    } else if (this.onGround && this.pos.y - gh < 0.7 && this.vy <= 0) {
      // Stick to the ground walking down stairs.
      this.pos.y = gh;
      this.vy = 0;
    } else {
      this.onGround = false;
    }
    if (g) { this.realm = g.realm; this.depth = g.depth; }

    // How loud you are.
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.speedNow = sp;
    let n = 0;
    if (sp > 0.3 && this.onGround) n = this.sneaking ? 0.16 : clamp(sp / runSpeed(), 0.3, 1);
    n += this.thump;
    this.thump = Math.max(0, this.thump - dt * 4);
    this.noise = n * noiseMul();

    if (sp > 0.2) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 12, dt);
    this.syncModel(dt, sp);
  }

  syncModel(dt, sp) {
    const R = this.R;
    const m = this.model;
    m.position.copy(this.pos);
    m.rotation.y = this.yaw;
    const run = clamp(sp / 6, 0, 1.4);
    const sneak = this.sneaking ? 1 : 0;
    if (sp > 0.2 && this.onGround) {
      const prev = this.walkPhase;
      this.walkPhase += dt * (this.sneaking ? 7 : 6 + sp * 1.3);
      if (Math.floor(prev / Math.PI) !== Math.floor(this.walkPhase / Math.PI)) this.events.push(this.sneaking ? 'stepSoft' : 'step');
    }
    const ph = this.walkPhase;
    const swing = this.onGround ? Math.sin(ph) * (0.75 * run + 0.25 * sneak) : 0;
    for (const l of R.legs) l.hp.rotation.x = l.s * swing * (sp > 0.2 ? 1 : 0) - (this.onGround ? 0 : 0.6);
    const carrying = this.carry.length > 0;
    for (const a of R.arms) {
      if (carrying) { a.sh.rotation.x = -2.9; a.sh.rotation.z = a.s * -0.25; }
      else if (sneak) { a.sh.rotation.x = -0.6 + Math.sin(ph) * 0.2 * a.s; a.sh.rotation.z = a.s * 0.5; }
      else { a.sh.rotation.x = -a.s * swing * 1.1 * (sp > 0.2 ? 1 : 0); a.sh.rotation.z = a.s * (this.onGround ? 0.12 : 0.9); }
    }
    const bounce = sp > 0.2 && this.onGround ? Math.abs(Math.sin(ph)) * 0.07 * (run + 0.3) : 0;
    this.squash = damp(this.squash, 0, 9, dt);
    const crouch = sneak ? 0.82 : 1;
    const sy = crouch * (1 - this.squash * 0.3) * (this.onGround ? 1 : 1.07);
    R.body.scale.set(1 + this.squash * 0.2, sy, 1 + this.squash * 0.2);
    R.body.position.y = bounce;
    R.torso.rotation.x = (sneak ? 0.35 : 0.12 * run);
    R.head.rotation.x = sneak ? -0.25 : 0;
    R.lantern.rotation.z = Math.sin(ph * 0.5) * 0.3 * run;
    const blink = (performance.now() / 1000) % 3.7 < 0.12;
    for (const e of R.eyes) e.scale.y = blink ? 0.15 : 1;
  }

  // The deeper you are, the brighter your lamps.
  setDepthLight(depth) {
    const k = clamp((depth - 2.5) / 4, 0, 1);
    this.light.intensity = 9 * k;
    this.light.position.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
    this.R.lanternGlow.material.opacity = 0.35 + 0.5 * k;
    this.R.lampGlow.material.opacity = 0.3 + 0.6 * k;
  }

  // Where carried eggs sit: one over the head, more in a stack behind it.
  carrySlot(i, out) {
    const h = 1.55 + this.R.body.position.y;
    out.set(0, h + 0.12 + i * 0.8, -0.05 - i * 0.12);
    out.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    return out.add(this.pos);
  }
}

// ── Camera ─────────────────────────────────────────────────────────────────

export class FollowCam {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0;
    this.pitch = 0.42;
    this.dist = 9.5;
    this.target = new THREE.Vector3();
    this.override = null;     // { pos, look, k } for cut-scenes
  }

  snap(player) {
    this.target.set(player.pos.x, player.pos.y + 1.3, player.pos.z);
    this.yaw = player.yaw + Math.PI;
    this.apply(1, null, player);
  }

  update(dt, inp, player, world) {
    if (inp) {
      this.yaw -= inp.lookX;
      this.pitch = clamp(this.pitch + inp.lookY, 0.08, 1.25);
      this.dist = clamp(this.dist * inp.zoom, 4.5, 20);
    }
    this.target.x = damp(this.target.x, player.pos.x, 10, dt);
    this.target.y = damp(this.target.y, player.pos.y + 1.3, player.tossed ? 4 : 8, dt);
    this.target.z = damp(this.target.z, player.pos.z, 10, dt);
    this.apply(dt, world, player);
  }

  apply(dt, world) {
    const cam = this.cam;
    if (this.override) {
      const o = this.override;
      const k = 1 - Math.exp(-(o.k || 3) * dt);
      cam.position.lerp(o.pos, k);
      if (!this.lookNow) this.lookNow = o.look.clone();
      this.lookNow.lerp(o.look, k);
      cam.lookAt(this.lookNow);
      return;
    }
    this.lookNow = null;
    const cp = Math.cos(this.pitch);
    const x = this.target.x + Math.sin(this.yaw) * cp * this.dist;
    const z = this.target.z + Math.cos(this.yaw) * cp * this.dist;
    let y = this.target.y + Math.sin(this.pitch) * this.dist;
    if (world) {
      const f = world.floorUnder(x, z);
      if (y < f + 0.8) y = f + 0.8;
    }
    cam.position.set(x, y, z);
    cam.lookAt(this.target.x, this.target.y + 0.4, this.target.z);
  }
}
