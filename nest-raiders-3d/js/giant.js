// The giants who sleep beside the nests. They listen rather than look: every
// footstep near one fills its alert meter, and lifting an egg wakes it at once.
// Awake, a giant runs you down — but it will never set foot inside your pen.

import * as THREE from '../vendor/three.module.js';
import { G, M, part } from './props.js';
import { sfx } from './audio.js';

const HEAR_RADIUS = 11;
const CATCH_RADIUS = 1.75;
const GIVE_UP = 40;

function pivot(parent, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

function hat(head, kind, look) {
  const top = 0.48;
  switch (kind) {
    case 'straw':
      part(head, G.cyl, M('#e8c86a'), 0, top + 0.05, 0, 0.95, 0.06, 0.95);
      part(head, G.cylTaper, M('#e8c86a'), 0, top + 0.22, 0, 0.42, 0.32, 0.42);
      part(head, G.cyl, M('#c0392b'), 0, top + 0.1, 0, 0.45, 0.08, 0.45);
      break;
    case 'beanie':
      part(head, G.hemi, M('#c0392b'), 0, top - 0.1, 0, 0.56, 0.5, 0.52);
      part(head, G.ball, M('#ffffff'), 0, top + 0.42, 0, 0.13);
      break;
    case 'mushroom':
      part(head, G.hemi, M('#e2483d'), 0, top, 0, 0.9, 0.55, 0.9);
      for (let i = 0; i < 6; i++) { const a = i; part(head, G.ball, M('#ffffff'), Math.cos(a) * 0.5, top + 0.35, Math.sin(a) * 0.5, 0.12, 0.05, 0.12); }
      break;
    case 'turban':
      part(head, G.torus, M('#f4efe0'), 0, top + 0.05, 0, 0.5, 0.5, 0.9, Math.PI / 2, 0, 0);
      part(head, G.ball, M('#f4efe0'), 0, top + 0.18, 0, 0.45, 0.3, 0.42);
      part(head, G.octa, M('#3ad0a0', { emissive: '#3ad0a0', ei: 0.4 }), 0, top + 0.1, 0.48, 0.1);
      break;
    case 'cowboy':
      part(head, G.cyl, M('#8a5a32'), 0, top + 0.04, 0, 0.95, 0.06, 0.8);
      part(head, G.box, M('#8a5a32'), 0, top + 0.25, 0, 0.62, 0.4, 0.55);
      part(head, G.box, M('#3a2a1a'), 0, top + 0.1, 0, 0.64, 0.08, 0.57);
      break;
    case 'fur':
      part(head, G.cyl, M('#e8e0d0'), 0, top + 0.12, 0, 0.55, 0.36, 0.52);
      break;
    case 'sunhat':
      part(head, G.cyl, M('#ffe8a8'), 0, top + 0.04, 0, 1.05, 0.05, 1.05);
      part(head, G.hemi, M('#ffe8a8'), 0, top, 0, 0.48, 0.38, 0.46);
      part(head, G.cyl, M('#ff7ab0'), 0, top + 0.1, 0, 0.49, 0.08, 0.47);
      break;
    case 'horns':
      for (const s of [-1, 1]) {
        part(head, G.cone, M('#2a2220'), s * 0.5, top + 0.15, 0, 0.13, 0.6, 0.13, 0, 0, -s * 0.6);
        part(head, G.cone, M('#ff6a1f', { emissive: '#ff4a10', ei: 0.8 }), s * 0.72, top + 0.35, 0, 0.05, 0.16, 0.05, 0, 0, -s * 0.6);
      }
      break;
    case 'crystal':
      for (let i = 0; i < 4; i++) part(head, G.octa, M('#6af0ff', { emissive: '#6af0ff', ei: 0.6 }), (i - 1.5) * 0.25, top + 0.2 + (i % 2) * 0.12, -0.1, 0.1, 0.35, 0.1, 0, 0, (i - 1.5) * 0.3);
      break;
    case 'halo':
      part(head, G.torus, M('#ffe28a', { emissive: '#ffd24a', ei: 0.9 }), 0, top + 0.45, 0, 0.42, 0.42, 0.42, Math.PI / 2, 0, 0);
      break;
    case 'chef':
      part(head, G.cyl, M('#ffffff'), 0, top + 0.2, 0, 0.45, 0.4, 0.45);
      part(head, G.ball, M('#ffffff', { smooth: true }), 0, top + 0.5, 0, 0.55, 0.32, 0.55);
      break;
    case 'goggles':
      part(head, G.box, M('#5a3a22'), 0, 0.25, 0, 1.04, 0.12, 0.94);
      for (const s of [-1, 1]) part(head, G.cyl, M('#d8a050'), s * 0.22, 0.27, 0.46, 0.15, 0.12, 0.15, Math.PI / 2, 0, 0);
      break;
    case 'conical':
      part(head, G.cone, M('#e8c86a'), 0, top + 0.18, 0, 1.0, 0.45, 1.0);
      break;
    case 'nightcap':
      part(head, G.cone, M('#4a5ab8'), 0.15, top + 0.32, 0, 0.5, 0.9, 0.5, 0, 0, -0.5);
      part(head, G.ball, M('#ffffff'), 0.6, top + 0.55, 0, 0.12);
      break;
    case 'helmet':
      part(head, G.ball, M('#c8ecff', { opacity: 0.35, smooth: true }), 0, 0, 0.05, 0.85);
      part(head, G.torus, M('#e8ecf2'), 0, -0.45, 0, 0.65, 0.65, 1.2, Math.PI / 2, 0, 0);
      break;
    case 'antenna':
      for (const s of [-1, 1]) {
        part(head, G.cyl, M(look.skin), s * 0.25, top + 0.3, 0, 0.04, 0.6, 0.04, 0, 0, -s * 0.3);
        part(head, G.ball, M('#ff8af0', { emissive: '#ff8af0', ei: 0.8 }), s * 0.36, top + 0.62, 0, 0.1);
      }
      break;
    case 'visor':
      part(head, G.box, M('#4af0ff', { emissive: '#4af0ff', ei: 1 }), 0, 0.08, 0.46, 0.9, 0.16, 0.04);
      part(head, G.cyl, M('#8a9aa8'), 0, top + 0.12, 0, 0.06, 0.3, 0.06);
      break;
    default:
      break;
  }
}

export function buildGiant(look) {
  const root = new THREE.Group();
  const skin = M(look.skin);
  const top = M(look.top);
  const bottom = M(look.bottom);
  const dark = M('#2a2420');
  const hair = M(look.hair || '#3a2a1e');

  const hips = pivot(root, 0, 1.5, 0);
  const legs = [-1, 1].map((s) => {
    const l = pivot(hips, s * 0.4, 0, 0);
    part(l, G.box, bottom, 0, -0.62, 0, 0.55, 1.25, 0.6);
    part(l, G.box, dark, 0, -1.36, 0.1, 0.6, 0.3, 0.82);
    return l;
  });
  const torso = pivot(hips, 0, 0.05, 0);
  part(torso, G.box, top, 0, 0.72, 0, 1.55, 1.4, 1.0);
  part(torso, G.sphere, top, 0, 0.55, 0.32, 0.72, 0.62, 0.55);
  part(torso, G.box, dark, 0, 0.08, 0, 1.6, 0.16, 1.05);
  part(torso, G.box, M('#ffcf3f'), 0, 0.08, 0.53, 0.26, 0.2, 0.04);

  const arms = [-1, 1].map((s) => {
    const a = pivot(torso, s * 0.98, 1.3, 0);
    part(a, G.box, top, 0, -0.35, 0, 0.45, 0.75, 0.45);
    part(a, G.box, skin, 0, -0.95, 0, 0.4, 0.6, 0.4);
    part(a, G.sphere, skin, 0, -1.32, 0, 0.27);
    return a;
  });

  const head = pivot(torso, 0, 1.45, 0.05);
  part(head, G.box, skin, 0, 0, 0, 1.0, 0.95, 0.9);
  part(head, G.sphere, skin, 0, -0.05, 0.5, 0.2, 0.18, 0.18);           // nose
  for (const s of [-1, 1]) part(head, G.sphere, skin, s * 0.52, 0, 0, 0.12, 0.2, 0.14);
  part(head, G.box, hair, 0, 0.42, -0.08, 1.04, 0.2, 0.84);
  part(head, G.box, hair, 0, 0.1, -0.45, 1.04, 0.7, 0.12);
  if (look.beard) part(head, G.box, hair, 0, -0.42, 0.3, 0.9, 0.42, 0.42);
  part(head, G.box, dark, 0, -0.27, 0.46, 0.34, 0.06, 0.02);           // mouth
  for (const s of [-1, 1]) part(head, G.box, dark, s * 0.25, 0.35, 0.46, 0.26, 0.06, 0.02, 0, 0, s * 0.15); // brows

  // Two sets of eyes: shut for sleeping, wide for chasing.
  const shut = new THREE.Group();
  head.add(shut);
  for (const s of [-1, 1]) part(shut, G.box, dark, s * 0.24, 0.16, 0.46, 0.22, 0.05, 0.02);
  const open = new THREE.Group();
  head.add(open);
  const eyeWhite = look.glowEyes ? M('#ffb02e', { emissive: '#ff7a1f', ei: 1 }) : M('#ffffff', { smooth: true });
  for (const s of [-1, 1]) {
    part(open, G.ball, eyeWhite, s * 0.24, 0.16, 0.44, 0.13, 0.13, 0.06);
    if (!look.glowEyes) part(open, G.ball, dark, s * 0.24, 0.15, 0.49, 0.065, 0.065, 0.03);
  }
  open.visible = false;

  hat(head, look.hat, look);

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData = { hips, legs, torso, arms, head, shut, open };
  return root;
}

export class Giant {
  constructor(world, nest, index) {
    this.world = world;
    this.nest = nest;
    this.index = index;
    const side = nest.x > 0 ? 1 : -1;
    this.home = new THREE.Vector3(nest.x - side * 2.3, 0, nest.z + 1.2);
    this.homeYaw = Math.atan2(nest.x - this.home.x, nest.z - this.home.z) + side * 0.6;
    this.pos = this.home.clone();
    this.yaw = this.homeYaw;
    this.model = buildGiant(world.realm.giant);
    this.model.scale.setScalar(1 + nest.depth * 0.04);
    world.group.add(this.model);

    this.state = 'sleep';
    this.alert = 0;
    this.timer = 0;
    this.sit = 1;            // 1 sitting, 0 standing
    this.run = 0;            // run-cycle blend
    this.phase = Math.random() * 10;
    this.zzz = Math.random() * 2;
    this.stepT = 0;
    this.speed = world.giantSpeed * (1 + 0.015 * nest.depth);
    this.wakeDelay = Math.max(0.45, 0.95 - world.index * 0.025);
    this.place();
  }

  get awake() { return this.state === 'rise' || this.state === 'chase' || this.state === 'grab'; }
  canSteal() { return this.state === 'sleep' || this.state === 'stir'; }

  wake(byEgg) {
    if (this.awake) return;
    this.state = 'rise';
    this.timer = byEgg ? this.wakeDelay : this.wakeDelay + 0.3;
    this.alert = 1;
    sfx.roar();
  }

  goHome() {
    if (this.state === 'sleep' || this.state === 'settle') return;
    this.state = 'return';
  }

  place() {
    this.model.position.set(this.pos.x, this.world.heightAt(this.pos.x, this.pos.z), this.pos.z);
    this.model.rotation.y = this.yaw;
  }

  faceTowards(x, z, dt, rate = 6) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z);
    let d = want - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }

  moveTowards(x, z, speed, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) return d;
    const step = Math.min(d, speed * dt);
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    this.world.collide(this.pos, 0.9, true);
    this.world.keepOutOfPen(this.pos, 1.4);
    this.faceTowards(x, z, dt);
    return d;
  }

  // ctx: { player, steps, fx, onCatch }
  update(dt, t, ctx) {
    const p = ctx.player;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    let moving = false;

    switch (this.state) {
      case 'sleep':
      case 'stir': {
        if (p.state === 'play' && !p.inPen) {
          const fall = Math.max(0, 1 - dist / HEAR_RADIUS);
          const heard = (p.noise * dt + p.burst) * Math.pow(fall, 1.2) * 1.6 * (1 - 0.07 * ctx.steps);
          if (heard > 0) this.alert += heard;
          else this.alert -= dt * 0.16;
        } else {
          this.alert -= dt * 0.3;
        }
        this.alert = Math.max(0, this.alert);
        const wasStir = this.state === 'stir';
        this.state = this.alert > 0.3 ? 'stir' : 'sleep';
        if (this.state === 'stir' && !wasStir) sfx.stir();
        if (this.alert >= 1) this.wake(false);
        this.zzz -= dt;
        if (this.zzz <= 0 && this.state === 'sleep' && ctx.fx) {
          this.zzz = 0.9;
          const h = this.model.userData.head.getWorldPosition(new THREE.Vector3());
          ctx.fx.zzz(h.add(new THREE.Vector3(0.4, 0.6, 0)));
        }
        this.sit = Math.min(1, this.sit + dt * 2);
        break;
      }
      case 'rise':
        this.timer -= dt;
        this.sit = Math.max(0, this.sit - dt / this.wakeDelay);
        this.faceTowards(p.pos.x, p.pos.z, dt, 4);
        if (this.timer <= 0) { this.state = 'chase'; sfx.alert(); }
        break;
      case 'chase': {
        this.sit = 0;
        if (p.state !== 'play') { this.state = 'return'; break; }
        if (dist > GIVE_UP) { this.state = 'return'; break; }
        if (p.inPen) {
          this.timer = (this.timer > 0 ? this.timer : 1.6) - dt;
          // run up to the fence, then stand there grumbling
          this.moveTowards(p.pos.x, p.pos.z, this.speed, dt);
          moving = true;
          if (this.timer <= 0.05) { this.state = 'return'; this.timer = 0; }
          break;
        }
        this.timer = 0;
        this.moveTowards(p.pos.x, p.pos.z, this.speed, dt);
        moving = true;
        if (dist < CATCH_RADIUS && p.y < 1.6) {
          this.state = 'grab';
          this.timer = 0.5;
          ctx.onCatch(this);
        }
        break;
      }
      case 'grab':
        this.timer -= dt;
        if (this.timer <= 0) this.state = 'return';
        break;
      case 'return': {
        const d = this.moveTowards(this.home.x, this.home.z, this.speed * 0.6, dt);
        moving = true;
        if (d < 0.3) { this.state = 'settle'; this.timer = 0.9; }
        break;
      }
      case 'settle':
        this.timer -= dt;
        this.faceTowards(this.home.x + Math.sin(this.homeYaw), this.home.z + Math.cos(this.homeYaw), dt, 3);
        this.sit = Math.min(1, this.sit + dt * 1.3);
        if (this.timer <= 0) { this.state = 'sleep'; this.alert = 0; }
        break;
    }

    this.run += ((moving ? 1 : 0) - this.run) * Math.min(1, dt * 8);
    if (moving) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.32;
        if (dist < 25) sfx.stomp();
        if (ctx.fx) ctx.fx.dust(new THREE.Vector3(this.pos.x, this.world.heightAt(this.pos.x, this.pos.z) + 0.1, this.pos.z), 2);
      }
    }
    this.place();
    this.pose(t, dt);
  }

  pose(t, dt) {
    const u = this.model.userData;
    const s = this.sit;
    const breathe = Math.sin(t * 1.4 + this.phase);
    const runPh = t * 9 + this.phase;
    const sw = this.run * 0.85;
    const reaching = this.state === 'chase' || this.state === 'grab';

    u.hips.position.y = 1.5 - s * 0.95 + (this.run * Math.abs(Math.sin(runPh)) * 0.12);
    u.legs[0].rotation.x = -s * 1.45 + Math.sin(runPh) * sw;
    u.legs[1].rotation.x = -s * 1.45 - Math.sin(runPh) * sw;
    u.legs[0].rotation.z = s * 0.15;
    u.legs[1].rotation.z = -s * 0.15;
    u.torso.rotation.x = -s * 0.28 + this.run * 0.22 + s * breathe * 0.03;
    u.torso.scale.y = 1 + s * breathe * 0.02;

    const stir = this.state === 'stir' ? Math.min(1, this.alert) : 0;
    u.head.rotation.x = s * (0.45 - stir * 0.4) + (s > 0.5 ? breathe * 0.04 : 0);
    u.head.rotation.z = s * (0.25 - stir * 0.2);
    u.head.rotation.y = stir * Math.sin(t * 3) * 0.4;

    const reach = reaching ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const swing = Math.sin(runPh + (i ? 0 : Math.PI)) * sw * (1 - reach * 0.7);
      u.arms[i].rotation.x = -reach * 1.3 * (1 - s) + swing + s * 0.3;
      u.arms[i].rotation.z = side * (0.12 + s * 0.35);
    }
    if (this.state === 'grab') {
      const k = Math.sin((1 - this.timer / 0.5) * Math.PI);
      u.arms[0].rotation.x = u.arms[1].rotation.x = -2.6 * k - 0.4;
    }

    const awake = this.state !== 'sleep' && !(this.state === 'settle' && s > 0.8);
    u.open.visible = awake || this.alert > 0.75;
    u.shut.visible = !u.open.visible;
  }

  labelPos(out) {
    return out.set(this.pos.x, this.model.position.y + 3.2 + (1 - this.sit) * 1.1, this.pos.z);
  }
}
