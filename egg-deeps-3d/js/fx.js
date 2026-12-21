// Particles: sparkles, confetti, dust puffs and egg-shell bits, plus the
// motes that drift in the air of each realm (pollen up top, fireflies, spores,
// dust, bubbles, glints, snow, embers, and stars at the bottom).

import * as THREE from '../vendor/three.module.js';
import { glowTexture, glowUniforms } from './toon.js';
import { REALMS } from './data.js';

class Pool {
  constructor(scene, cap, additive) {
    this.cap = cap;
    this.n = 0;
    this.pos = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap);
    this.size0 = new Float32Array(cap);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, pixel: glowUniforms.pixel },
      vertexShader: /* glsl */`
        attribute float size; attribute vec3 color; uniform float pixel; varying vec3 vC;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = size * pixel * (300.0 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map; varying vec3 vC;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); ${additive ? 'gl_FragColor = vec4(vC * t.rgb, t.a);' : 'if (t.a < 0.25) discard; gl_FragColor = vec4(vC, min(1.0, t.a * 1.8));'} }`,
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);
  }

  spawn(x, y, z, vx, vy, vz, color, size, life, grav = 0, drag = 0) {
    let i = this.n;
    if (i >= this.cap) { i = Math.floor(Math.random() * this.cap); } else this.n++;
    const c = new THREE.Color(color);
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.col.set([c.r, c.g, c.b], i * 3);
    this.size[i] = this.size0[i] = size;
    this.life[i] = this.max[i] = life;
    this.grav[i] = grav;
    this.drag[i] = drag;
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const j = --this.n;
        if (i !== j) {
          this.pos.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.vel.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.col.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.size[i] = this.size[j]; this.size0[i] = this.size0[j];
          this.life[i] = this.life[j]; this.max[i] = this.max[j];
          this.grav[i] = this.grav[j]; this.drag[i] = this.drag[j];
        }
        continue;
      }
      const k = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= k; this.vel[i * 3 + 2] *= k;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.max[i];
      this.size[i] = this.size0[i] * Math.min(1, f * 3);
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true;
  }
}

const RAINBOW = ['#ff6a8a', '#ffd23f', '#6aff9a', '#6ad8ff', '#b46aff', '#ff6ad8'];

export class FX {
  constructor(scene) {
    this.glow = new Pool(scene, 1600, true);
    this.solid = new Pool(scene, 900, false);
    this.motes = new Motes(scene);
  }

  sparkle(p, color, n = 14, speed = 3, size = 0.35) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2 - 0.2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.glow.spawn(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1, Math.sin(a) * Math.cos(e) * s, color, size * (0.6 + Math.random() * 0.8), 0.6 + Math.random() * 0.6, 2, 1.5);
    }
  }

  confetti(p, n = 60, colors = RAINBOW) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 5;
      this.solid.spawn(p.x, p.y, p.z, Math.cos(a) * s, 4 + Math.random() * 6, Math.sin(a) * s, colors[i % colors.length], 0.16 + Math.random() * 0.12, 1.6 + Math.random() * 1.2, 9, 1.2);
    }
  }

  burst(p, color, n = 40) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const s = 3 + Math.random() * 5;
      this.glow.spawn(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, color, 0.5 + Math.random() * 0.5, 0.7 + Math.random() * 0.5, 0, 2.5);
    }
  }

  dust(p, n = 10, color = '#e8dcc8') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 2;
      this.solid.spawn(p.x + Math.cos(a) * 0.3, p.y + 0.1, p.z + Math.sin(a) * 0.3, Math.cos(a) * s, 0.6 + Math.random(), Math.sin(a) * s, color, 0.5 + Math.random() * 0.4, 0.5 + Math.random() * 0.3, -0.5, 3);
    }
  }

  shell(p, color, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 3;
      this.solid.spawn(p.x, p.y, p.z, Math.cos(a) * s, 3 + Math.random() * 4, Math.sin(a) * s, color, 0.22 + Math.random() * 0.15, 1.2 + Math.random() * 0.6, 12, 0.5);
    }
  }

  hearts(p, n = 5) {
    for (let i = 0; i < n; i++) this.glow.spawn(p.x + (Math.random() - 0.5), p.y, p.z + (Math.random() - 0.5), 0, 1.2 + Math.random(), 0, '#ff7ab0', 0.4, 1.2, 0, 0.5);
  }

  update(dt, playerPos, depth, t) {
    this.glow.update(dt);
    this.solid.update(dt);
    this.motes.update(dt, playerPos, depth, t);
  }
}

// Floating things in the air round the player, changing as you go deeper.
class Motes {
  constructor(scene) {
    this.N = 260;
    this.box = 34;
    const pos = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.box;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.box;
    }
    this.seed = Array.from({ length: this.N }, () => Math.random() * 100);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.PointsMaterial({ map: glowTexture(), size: 0.2, transparent: true, depthWrite: false, color: '#ffffff', blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.pts = new THREE.Points(geo, this.mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 7;
    scene.add(this.pts);
    this.kind = null;
    this.center = new THREE.Vector3();
  }

  update(dt, p, depth, t) {
    const realm = REALMS[Math.max(0, Math.min(REALMS.length - 1, Math.round(depth)))];
    const m = realm.motes;
    if (this.realmId !== realm.id) {
      this.realmId = realm.id;
      this.kind = m.kind;
      this.mat.color.set(m.color);
      this.mat.size = m.size * 2.2;
      this.mat.blending = m.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.mat.opacity = m.glow ? 1 : 0.85;
      this.mat.needsUpdate = true;
    }
    this.pts.position.set(p.x, p.y, p.z);
    const a = this.pts.geometry.attributes.position;
    const arr = a.array;
    const half = this.box / 2;
    const fall = m.kind === 'snow' ? -1.2 : m.kind === 'ember' ? 1.4 : m.kind === 'bubble' || m.kind === 'spore' ? 0.5 : 0;
    // Keep motes centred on the player by wrapping them inside the box.
    const dx = p.x - this.center.x, dy = p.y - this.center.y, dz = p.z - this.center.z;
    this.center.copy(p);
    for (let i = 0; i < this.N; i++) {
      const s = this.seed[i];
      let x = arr[i * 3] - dx + Math.sin(t * 0.6 + s) * 0.3 * dt;
      let y = arr[i * 3 + 1] - dy + (fall + Math.sin(t * 1.1 + s * 2) * 0.25) * dt;
      let z = arr[i * 3 + 2] - dz + Math.cos(t * 0.5 + s) * 0.3 * dt;
      if (m.kind === 'firefly' || m.kind === 'glint' || m.kind === 'star') { x += Math.sin(t * 2 + s) * 0.6 * dt; z += Math.cos(t * 1.7 + s) * 0.6 * dt; }
      if (x > half) x -= this.box; else if (x < -half) x += this.box;
      if (z > half) z -= this.box; else if (z < -half) z += this.box;
      if (y > 9) y -= 14; else if (y < -5) y += 14;
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
    }
    a.needsUpdate = true;
  }
}
