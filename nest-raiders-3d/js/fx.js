// Pooled sprite particles: sparkles, confetti, dust and hearts.

import * as THREE from '../vendor/three.module.js';

function makeTex(draw, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TEX = {};
function textures() {
  if (TEX.dot) return TEX;
  TEX.dot = makeTex((g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  TEX.star = makeTex((g, s) => {
    g.fillStyle = '#fff';
    g.translate(s / 2, s / 2);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.48 : s * 0.12;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  });
  TEX.square = makeTex((g, s) => { g.fillStyle = '#fff'; g.fillRect(s * 0.2, s * 0.3, s * 0.6, s * 0.4); });
  TEX.heart = makeTex((g, s) => {
    g.fillStyle = '#fff';
    g.translate(s / 2, s * 0.58);
    g.beginPath();
    g.moveTo(0, s * 0.3);
    g.bezierCurveTo(-s * 0.5, -s * 0.05, -s * 0.25, -s * 0.45, 0, -s * 0.18);
    g.bezierCurveTo(s * 0.25, -s * 0.45, s * 0.5, -s * 0.05, 0, s * 0.3);
    g.fill();
  });
  TEX.puff = makeTex((g, s) => {
    for (let i = 0; i < 5; i++) {
      const x = s * (0.3 + Math.random() * 0.4);
      const y = s * (0.3 + Math.random() * 0.4);
      const r = g.createRadialGradient(x, y, 0, x, y, s * 0.3);
      r.addColorStop(0, 'rgba(255,255,255,0.7)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    }
  });
  return TEX;
}

const CONFETTI = ['#ff5a8a', '#ffd23f', '#4fd1ff', '#7aff8a', '#b77bff', '#ff9a3c'];

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.live = [];
    textures();
  }

  get(tex) {
    let p = this.pool.pop();
    if (!p) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      p = { sprite: new THREE.Sprite(mat), vel: new THREE.Vector3() };
      p.sprite.renderOrder = 5;
    }
    p.sprite.material.map = tex;
    p.sprite.material.rotation = 0;
    p.sprite.material.blending = THREE.NormalBlending;
    this.scene.add(p.sprite);
    this.live.push(p);
    return p;
  }

  spawn(tex, pos, { vel, life = 1, size = 0.3, size2 = null, color = '#ffffff', gravity = 0, spin = 0, additive = false, drag = 0 }) {
    const p = this.get(tex);
    p.sprite.position.copy(pos);
    p.vel.copy(vel || new THREE.Vector3());
    p.life = p.max = life;
    p.size = size;
    p.size2 = size2 == null ? size : size2;
    p.gravity = gravity;
    p.spin = spin;
    p.drag = drag;
    p.sprite.material.color.set(color);
    p.sprite.material.opacity = 1;
    if (additive) p.sprite.material.blending = THREE.AdditiveBlending;
    p.sprite.scale.setScalar(size);
    return p;
  }

  sparkle(pos, color = '#fff6a8', n = 10, spread = 0.8) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * spread * 2, Math.random() * 2 + 0.5, (Math.random() - 0.5) * spread * 2);
      this.spawn(TEX.star, pos, { vel: v, life: 0.6 + Math.random() * 0.6, size: 0.25 + Math.random() * 0.2, size2: 0, color, spin: (Math.random() - 0.5) * 6, additive: true, drag: 1.5 });
    }
  }

  confetti(pos, n = 40) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 4;
      const v = new THREE.Vector3(Math.cos(a) * s, 4 + Math.random() * 5, Math.sin(a) * s);
      this.spawn(TEX.square, pos, { vel: v, life: 1.4 + Math.random(), size: 0.25, color: CONFETTI[i % CONFETTI.length], gravity: -9, spin: (Math.random() - 0.5) * 12, drag: 1.2 });
    }
  }

  dust(pos, n = 3, color = '#e8e0d0') {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.4 + Math.random() * 0.6, (Math.random() - 0.5) * 1.2);
      this.spawn(TEX.puff, pos, { vel: v, life: 0.5 + Math.random() * 0.3, size: 0.4, size2: 1.1, color, drag: 2 });
    }
  }

  hearts(pos, n = 5) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.5 + Math.random(), (Math.random() - 0.5) * 1.5);
      this.spawn(TEX.heart, pos, { vel: v, life: 1.1, size: 0.35, size2: 0.15, color: '#ff6a9a', drag: 1 });
    }
  }

  glow(pos, color, size = 1.5, life = 0.6) {
    this.spawn(TEX.dot, pos, { life, size: size * 0.4, size2: size, color, additive: true });
  }

  zzz(pos) {
    this.spawn(TEX.dot, pos, { vel: new THREE.Vector3(0.3, 0.6, 0), life: 1.6, size: 0.2, size2: 0.05, color: '#ffffff', drag: 0.3 });
  }

  ember(pos, color = '#ff8a3a') {
    const v = new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.6);
    this.spawn(TEX.dot, pos, { vel: v, life: 1.5 + Math.random(), size: 0.18, size2: 0.02, color, additive: true });
  }

  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.sprite);
        this.live.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vel.y += p.gravity * dt;
      if (p.drag) p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.sprite.position.addScaledVector(p.vel, dt);
      const k = 1 - p.life / p.max;
      p.sprite.scale.setScalar(p.size + (p.size2 - p.size) * k);
      p.sprite.material.rotation += p.spin * dt;
      p.sprite.material.opacity = Math.min(1, p.life / (p.max * 0.4));
    }
  }

  clear() {
    for (const p of this.live) { this.scene.remove(p.sprite); this.pool.push(p); }
    this.live.length = 0;
  }
}
