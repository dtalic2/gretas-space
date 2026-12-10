// The player's raider: six characters to pick from, how they run, creep, jump
// and carry an egg over their head, and the camera that follows them.

import * as THREE from '../vendor/three.module.js';
import { G, M, part } from './props.js';
import { speedMps } from './save.js';
import { sfx } from './audio.js';

export const HEROES = [
  { name: 'Rory', blurb: 'Red cap, quick feet.', skin: '#f2c49b', hair: '#6a3a1e', top: '#3a7ae0', bottom: '#2a3a5a', hat: 'cap', hatColor: '#e2483d', pack: '#ffb02e' },
  { name: 'Juno', blurb: 'Never without her beanie.', skin: '#c98d62', hair: '#2a1a12', top: '#3fae5a', bottom: '#4a3a2e', hat: 'beanie', hatColor: '#ffd23f', pack: '#e2483d', pony: true },
  { name: 'Kai', blurb: 'Hood up, eyes open.', skin: '#8a5a3a', hair: '#1a1a1a', top: '#8a5ad8', bottom: '#2a2a3a', hat: 'hood', hatColor: '#8a5ad8', pack: '#4fd1c0' },
  { name: 'Mila', blurb: 'Wears her lucky bandana.', skin: '#f6d2b8', hair: '#e8a03a', top: '#ff7a59', bottom: '#3a5a8a', hat: 'bandana', hatColor: '#e2483d', pack: '#5fd17e', pony: true },
  { name: 'Otis', blurb: 'Safety first, then eggs.', skin: '#e0ac80', hair: '#4a2a1a', top: '#ffb02e', bottom: '#4a4a5a', hat: 'helmet', hatColor: '#4fd1ff', pack: '#3a7ae0' },
  { name: 'Zara', blurb: 'Bunny ears for luck.', skin: '#a8704a', hair: '#2a1a12', top: '#ff8ab8', bottom: '#5a3a6a', hat: 'bunny', hatColor: '#ffffff', pack: '#b77bff' },
];

function pivot(parent, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

export function buildHero(h) {
  const root = new THREE.Group();
  const skin = M(h.skin), hair = M(h.hair), top = M(h.top), bottom = M(h.bottom), hatM = M(h.hatColor);
  const dark = M('#2a2424');

  const hips = pivot(root, 0, 0.56, 0);
  const legs = [-1, 1].map((s) => {
    const l = pivot(hips, s * 0.12, 0, 0);
    part(l, G.box, bottom, 0, -0.24, 0, 0.17, 0.48, 0.2);
    part(l, G.box, M('#ffffff'), 0, -0.5, 0.04, 0.19, 0.12, 0.28);
    return l;
  });
  const torso = pivot(hips, 0, 0, 0);
  part(torso, G.box, top, 0, 0.27, 0, 0.46, 0.52, 0.3);
  part(torso, G.box, M(h.pack), 0, 0.3, -0.22, 0.36, 0.4, 0.16);
  const arms = [-1, 1].map((s) => {
    const a = pivot(torso, s * 0.3, 0.48, 0);
    part(a, G.box, top, 0, -0.14, 0, 0.13, 0.28, 0.14);
    part(a, G.box, skin, 0, -0.34, 0, 0.12, 0.16, 0.13);
    return a;
  });
  const head = pivot(torso, 0, 0.56, 0.01);
  part(head, G.box, skin, 0, 0.24, 0, 0.5, 0.46, 0.44);
  for (const s of [-1, 1]) {
    part(head, G.box, dark, s * 0.11, 0.25, 0.225, 0.07, 0.1, 0.02);
    part(head, G.box, M('#ff9aa8'), s * 0.17, 0.15, 0.223, 0.08, 0.04, 0.01);
  }
  part(head, G.box, dark, 0, 0.12, 0.225, 0.1, 0.03, 0.02);
  part(head, G.box, hair, 0, 0.44, -0.03, 0.54, 0.12, 0.5);
  part(head, G.box, hair, 0, 0.28, -0.21, 0.54, 0.36, 0.08);
  if (h.pony) part(head, G.box, hair, 0, 0.22, -0.32, 0.12, 0.3, 0.12, 0.4, 0, 0);
  switch (h.hat) {
    case 'cap':
      part(head, G.box, hatM, 0, 0.5, 0, 0.54, 0.12, 0.48);
      part(head, G.box, hatM, 0, 0.45, 0.32, 0.44, 0.04, 0.24);
      break;
    case 'beanie':
      part(head, G.hemi, hatM, 0, 0.42, 0, 0.29, 0.24, 0.27);
      part(head, G.ball, M('#ffffff'), 0, 0.68, 0, 0.07);
      break;
    case 'hood':
      part(head, G.box, hatM, 0, 0.3, -0.04, 0.58, 0.56, 0.48);
      part(head, G.box, skin, 0, 0.22, 0.2, 0.42, 0.34, 0.06);
      for (const s of [-1, 1]) part(head, G.box, dark, s * 0.11, 0.25, 0.235, 0.07, 0.1, 0.02);
      part(head, G.box, dark, 0, 0.12, 0.235, 0.1, 0.03, 0.02);
      break;
    case 'bandana':
      part(head, G.box, hatM, 0, 0.43, 0, 0.54, 0.12, 0.48);
      part(head, G.box, hatM, 0, 0.38, -0.3, 0.1, 0.2, 0.12, 0.6, 0, 0);
      break;
    case 'helmet':
      part(head, G.hemi, hatM, 0, 0.38, 0, 0.31, 0.3, 0.29);
      part(head, G.box, M('#ffffff'), 0, 0.5, 0.18, 0.08, 0.08, 0.2);
      break;
    case 'bunny':
      for (const s of [-1, 1]) {
        part(head, G.box, hatM, s * 0.12, 0.66, -0.02, 0.09, 0.4, 0.05, 0, 0, -s * 0.15);
        part(head, G.box, M('#ffb8d0'), s * 0.12, 0.64, 0.005, 0.05, 0.3, 0.02, 0, 0, -s * 0.15);
      }
      part(head, G.box, hatM, 0, 0.47, 0, 0.54, 0.06, 0.48);
      break;
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData = { hips, legs, torso, arms, head };
  return root;
}

export class Player {
  constructor(scene, heroIndex) {
    this.scene = scene;
    this.setHero(heroIndex);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.y = 0;                // height above the ground
    this.yaw = Math.PI;
    this.onGround = true;
    this.state = 'play';       // 'play' | 'tossed'
    this.carry = null;         // { egg, rarity, nest }
    this.noise = 0;
    this.burst = 0;
    this.inPen = true;
    this.sneaking = false;
    this.moving = 0;
    this.walkPh = 0;
    this.stepT = 0;
    this.toss = null;
  }

  setHero(i) {
    if (this.model) this.scene.remove(this.model);
    this.model = buildHero(HEROES[i] || HEROES[0]);
    this.scene.add(this.model);
  }

  spawn(x, z, world) {
    this.pos.set(x, world.heightAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.y = 0;
    this.yaw = Math.PI;
    this.state = 'play';
    this.toss = null;
    this.model.rotation.set(0, this.yaw, 0);
  }

  pickUp(egg, rarity, nest) {
    this.carry = { egg, rarity, nest };
    egg.position.set(0, 1.62, 0.02);
    egg.rotation.set(0, 0, 0);
    egg.scale.setScalar(0.3);
    this.model.add(egg);
  }

  drop() {
    const c = this.carry;
    if (c) this.model.remove(c.egg);
    this.carry = null;
    return c;
  }

  tossHome(world, to) {
    this.state = 'tossed';
    this.toss = { from: this.pos.clone(), to: new THREE.Vector3(to.x, world.heightAt(to.x, to.z), to.z), t: 0, dur: 1.4 };
    this.vel.set(0, 0, 0);
  }

  update(dt, input, world, camYaw, speedLevel) {
    const u = this.model.userData;
    this.burst = 0;

    if (this.state === 'tossed') {
      const k = Math.min(1, (this.toss.t += dt) / this.toss.dur);
      this.pos.lerpVectors(this.toss.from, this.toss.to, k);
      this.y = Math.sin(k * Math.PI) * 14;
      this.model.position.set(this.pos.x, this.pos.y + this.y, this.pos.z);
      this.model.rotation.x = k * Math.PI * 4;
      if (k >= 1) {
        this.state = 'play';
        this.y = 0;
        this.model.rotation.x = 0;
        this.yaw = Math.PI;
        sfx.land();
      }
      this.inPen = world.inPen(this.pos.x, this.pos.z);
      return;
    }

    // Movement relative to the camera
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let mx = input.move.x, my = input.move.y;
    const mag = Math.min(1, Math.hypot(mx, my));
    this.sneaking = input.sneak || (input.analog && mag > 0.05 && mag < 0.55);
    const base = speedMps(speedLevel);
    const analogK = input.analog ? (this.sneaking ? 1 : Math.max(0.6, mag)) : 1;
    const speed = base * (this.sneaking ? 0.42 : 1) * analogK;
    let dx = fx * my + rx * mx, dz = fz * my + rz * mx;
    const dl = Math.hypot(dx, dz);
    if (dl > 1e-3) { dx /= dl; dz /= dl; }
    const want = mag > 0.05 ? speed : 0;
    const accel = this.onGround ? 14 : 5;
    const k = 1 - Math.exp(-accel * dt);
    this.vel.x += (dx * want - this.vel.x) * k;
    this.vel.z += (dz * want - this.vel.z) * k;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    world.collide(this.pos, 0.38);

    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (hSpeed > 0.3) {
      const target = Math.atan2(this.vel.x, this.vel.z);
      let d = target - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 14);
    }

    // Jumping and gravity
    const g = 24 * world.gravity;
    if (input.jump && this.onGround) {
      this.vy = 8.6;
      this.onGround = false;
      sfx.jump();
    }
    if (!this.onGround) {
      this.vy -= g * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.onGround = true;
        this.burst = 0.35;           // landing thump is loud
        sfx.land();
      }
    }
    this.pos.y = world.heightAt(this.pos.x, this.pos.z);
    this.inPen = world.inPen(this.pos.x, this.pos.z);

    // Noise: what the giants hear
    const moveFrac = Math.min(1, hSpeed / Math.max(1, base));
    this.moving = moveFrac;
    this.noise = hSpeed < 0.4 ? 0 : this.sneaking ? 0.22 : 0.35 + moveFrac * 0.75;

    // Footsteps
    if (this.onGround && hSpeed > 0.5) {
      this.stepT -= dt * hSpeed;
      if (this.stepT <= 0) { this.stepT = 2.1; sfx.step(this.sneaking); }
    }

    // Pose
    this.walkPh += dt * (4 + hSpeed * 1.5);
    const sw = Math.min(1, hSpeed / 4) * (this.sneaking ? 0.5 : 0.9);
    const crouch = this.sneaking ? 1 : 0;
    u.hips.position.y = 0.56 - crouch * 0.12 + (this.onGround ? Math.abs(Math.sin(this.walkPh)) * 0.05 * sw : 0);
    u.legs[0].rotation.x = Math.sin(this.walkPh) * sw + (this.onGround ? 0 : -0.5);
    u.legs[1].rotation.x = -Math.sin(this.walkPh) * sw + (this.onGround ? 0 : 0.3);
    u.torso.rotation.x = crouch * 0.4 + sw * 0.08;
    u.head.rotation.x = -crouch * 0.25;
    if (this.carry) {
      for (const a of u.arms) { a.rotation.x = Math.PI + 0.12; a.rotation.z = 0; }
      u.arms[0].rotation.z = -0.25; u.arms[1].rotation.z = 0.25;
      this.carry.egg.position.y = 1.62 + Math.sin(this.walkPh * 2) * 0.03 * sw;
    } else {
      u.arms[0].rotation.x = -Math.sin(this.walkPh) * sw * 1.1 - crouch * 0.6;
      u.arms[1].rotation.x = Math.sin(this.walkPh) * sw * 1.1 - crouch * 0.6;
      u.arms[0].rotation.z = -0.08; u.arms[1].rotation.z = 0.08;
    }
    this.model.position.set(this.pos.x, this.pos.y + this.y, this.pos.z);
    this.model.rotation.set(0, this.yaw, 0);
  }
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0;
    this.pitch = 0.5;
    this.dist = 9.5;
    this.target = new THREE.Vector3();
    this.shake = 0;
  }

  snap(p) {
    this.target.set(p.x, p.y + 1.3, p.z);
    this.yaw = 0;
    this.apply(0);
  }

  update(dt, playerPos, input, world, playerY = 0) {
    this.yaw -= input.lookX;
    this.pitch = Math.max(0.08, Math.min(1.25, this.pitch + input.lookY));
    this.dist = Math.max(5, Math.min(20, this.dist * input.zoom));
    const want = new THREE.Vector3(playerPos.x, playerPos.y + 1.3 + playerY * 0.5, playerPos.z);
    this.target.lerp(want, 1 - Math.exp(-dt * 10));
    this.apply(dt, world);
  }

  apply(dt, world) {
    const c = this.camera;
    const cp = Math.cos(this.pitch);
    c.position.set(
      this.target.x + Math.sin(this.yaw) * cp * this.dist,
      this.target.y + Math.sin(this.pitch) * this.dist,
      this.target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    if (world) {
      const gy = world.heightAt(c.position.x, c.position.z) + 0.6;
      if (c.position.y < gy) c.position.y = gy;
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 2);
      c.position.x += (Math.random() - 0.5) * this.shake * 0.5;
      c.position.y += (Math.random() - 0.5) * this.shake * 0.5;
    }
    c.lookAt(this.target);
  }
}
