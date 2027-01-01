// ---------- Bits, puffs, stars and weather ----------

import * as THREE from 'three';
import { bendUniforms, bendPars } from './bend.js';
import { spriteAtlas, SPR } from './textures.js';
import { fx, uber } from './materials.js';
import { Kit } from './kit.js';
export { SPR };

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  C = new THREE.Color();

/** Camera-facing sprites, moved on the CPU. Big puffs are depth-tested a little nearer than they are, so the road doesn't slice them flat. */
export class Sprites {
  constructor(scene, max = 700) {
    this.max = max;
    this.list = [];
    const g = (this.g = quad());
    this.a = new Float32Array(max * 4);
    this.b = new Float32Array(max * 4);
    this.c = new Float32Array(max * 4);
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(this.a, 4));
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(this.b, 4));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(this.c, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...bendUniforms, map: { value: spriteAtlas() } },
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec4 vC; varying float vAdd; ${bendPars} void main(){ vec4 v = viewMatrix*vec4(bendWorld(iA.xyz),1.); float a = iB.x, c = cos(a), s = sin(a); vec2 p = position.xy*vec2(1.,iB.w); v.xy += vec2(p.x*c-p.y*s, p.x*s+p.y*c)*iA.w; float f = iB.y; vUv = (position.xy*.5+.5)*vec2(.25,.5)+vec2(mod(f,4.)*.25, .5-floor(f/4.)*.5); vC = iC; vAdd = iB.z; gl_Position = projectionMatrix*v; vec4 near = projectionMatrix*vec4(v.xy, v.z+iA.w*1.6, 1.); gl_Position.z = near.z/near.w*gl_Position.w; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vC; varying float vAdd; void main(){ float a = texture2D(map,vUv).a*vC.a; if(a<.004) discard; gl_FragColor = vec4(vC.rgb*a, a*(1.-vAdd)); }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);
  }
  /** o: pos, vel, life, size, grow, spr, color, alpha, spin, grav, drag, add (0..1 glow), bright */
  add(o) {
    if (this.list.length >= this.max) this.list.shift();
    const c = C.set(o.color ?? 0xffffff);
    const k = o.bright ?? 1;
    this.list.push({
      x: o.x,
      y: o.y,
      z: o.z,
      vx: o.vx || 0,
      vy: o.vy || 0,
      vz: o.vz || 0,
      t: 0,
      life: o.life || 0.6,
      size: o.size || 0.3,
      grow: o.grow || 0,
      spr: o.spr || 0,
      r: c.r * k,
      g: c.g * k,
      b: c.b * k,
      a: o.alpha ?? 1,
      rot: o.rot ?? Math.random() * 6.28,
      spin: o.spin || 0,
      grav: o.grav || 0,
      drag: o.drag || 0,
      glow: o.glow || 0,
      flat: o.flat || 1,
      flutter: o.flutter || 0,
    });
  }
  burst(n, o, spread) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28,
        u = Math.random();
      this.add({
        ...o,
        color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color,
        x: o.x + (Math.random() - 0.5) * (o.w || 0),
        y: o.y + (Math.random() - 0.5) * (o.h || 0),
        z: o.z + (Math.random() - 0.5) * (o.d || 0),
        vx: (o.vx || 0) + Math.cos(a) * spread * u,
        vy: (o.vy || 0) + (Math.random() - 0.2) * spread * (o.up ?? 0.8),
        vz: (o.vz || 0) + Math.sin(a) * spread * u,
        life: (o.life || 0.6) * (0.7 + Math.random() * 0.6),
        size: (o.size || 0.3) * (0.7 + Math.random() * 0.6),
        spin: (o.spin || 0) * (Math.random() - 0.5) * 2,
      });
    }
  }
  update(dt) {
    let n = 0;
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) > L[i].life) L.splice(i, 1);
    for (const p of L) {
      p.vy -= p.grav * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      p.x += p.vx * dt + (p.flutter ? Math.sin(p.t * 7 + p.rot) * p.flutter * dt : 0);
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.grav && p.y < 0.05 && p.vy < 0) {
        p.y = 0.05;
        p.vy *= -0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      p.rot += p.spin * dt;
      const u = p.t / p.life;
      const j = n * 4;
      this.a[j] = p.x;
      this.a[j + 1] = p.y;
      this.a[j + 2] = p.z;
      this.a[j + 3] = p.size * (1 + p.grow * u) * 0.5;
      this.b[j] = p.rot;
      this.b[j + 1] = p.spr;
      this.b[j + 2] = p.glow;
      this.b[j + 3] = p.flutter ? Math.abs(Math.cos(p.t * 9 + p.life * 20)) * 0.9 + 0.1 : p.flat;
      this.c[j] = p.r;
      this.c[j + 1] = p.g;
      this.c[j + 2] = p.b;
      this.c[j + 3] = p.a * Math.min(1, (1 - u) * 2.2) * Math.min(1, u * 14 + 0.25);
      n++;
    }
    this.g.instanceCount = n;
    for (const k of ['iA', 'iB', 'iC']) this.g.attributes[k].needsUpdate = true;
    this.mesh.visible = n > 0;
  }
  clear() {
    this.list.length = 0;
  }
}

/** Solid chunks that tumble and bounce. */
export class Debris {
  constructor(scene, max = 260) {
    const box = new Kit();
    box.rbox(1, 1, 1, 0.12, { c: 0xffffff, r: 0.8, seg: 1 });
    const ball = new Kit();
    ball.sph(0.5, { c: 0xffffff, r: 0.5, n: 10, m: 7 });
    this.sets = [box, ball].map(k => {
      const m = new THREE.InstancedMesh(k.build(), uber({ hero: true, noweather: true }), max);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      m.count = 0;
      m.castShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return { m, list: [] };
    });
    this.max = max;
  }
  add(ball, o) {
    const s = this.sets[ball ? 1 : 0];
    if (s.list.length >= this.max) s.list.shift();
    s.list.push({
      t: 0,
      life: 1.6 + Math.random(),
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      rz: 0,
      wx: (Math.random() - 0.5) * 16,
      wy: (Math.random() - 0.5) * 16,
      ...o,
    });
  }
  /** Blow a prop to bits. push = forward speed the bits inherit. */
  smash(x, z, size, chips, o = {}) {
    const n = o.n || 26;
    for (let i = 0; i < n; i++) {
      const s = o.round ? 0.18 + Math.random() * 0.16 : 0.1 + Math.random() * 0.22;
      const px = x + (Math.random() - 0.5) * size[0],
        py = (o.y || 0) + 0.2 + Math.random() * size[1] * 0.9;
      C.set(chips[i % chips.length]);
      this.add(o.round, {
        x: px,
        y: py,
        z: z + (Math.random() - 0.5) * size[2],
        vx: (px - (o.cx ?? x)) * 3.2 + (Math.random() - 0.5) * 4,
        vy: 2.5 + Math.random() * 6,
        vz: -(o.push ?? 12) * (0.55 + Math.random() * 0.8),
        sx: o.shard ? s * 0.25 : s,
        sy: s * (o.shard ? 2.2 : o.round ? 1 : 0.35 + Math.random() * 1.2),
        sz: o.round ? s : o.shard ? s * 1.4 : s * (0.5 + Math.random()),
        r: C.r,
        g: C.g,
        b: C.b,
      });
    }
  }
  update(dt) {
    for (const s of this.sets) {
      const L = s.list;
      for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) > L[i].life) L.splice(i, 1);
      L.forEach((p, i) => {
        p.vy -= 20 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fl = Math.min(p.sx, p.sy, p.sz) * 0.5;
        if (p.y < fl && p.vy < 0) {
          p.y = fl;
          p.vy *= -0.42;
          p.vx *= 0.65;
          p.vz *= 0.65;
          p.wx *= 0.6;
          p.wy *= 0.6;
        }
        p.rx += p.wx * dt;
        p.ry += p.wy * dt;
        const k = Math.min(1, (p.life - p.t) * 4);
        s.m.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.rx, p.ry, 0)), S.set(p.sx * k, p.sy * k, p.sz * k)));
        s.m.setColorAt(i, C.setRGB(p.r, p.g, p.b));
      });
      s.m.count = L.length;
      s.m.visible = L.length > 0;
      s.m.instanceMatrix.needsUpdate = true;
      s.m.instanceColor.needsUpdate = true;
    }
  }
  clear() {
    for (const s of this.sets) {
      s.list.length = 0;
      s.m.count = 0;
    }
  }
}

/** Weather that lives entirely on the graphics card, wrapped round the camera. */
const AIR = {
  petals: {
    n: 90,
    box: [26, 9, 40],
    fall: 0.55,
    wind: [0.9, 0.25],
    size: 0.075,
    cols: [0xffc2d6, 0xffffff, 0xffe08a],
    spr: SPR.leaf,
    sway: 0.8,
    glow: 0,
  },
  motes: {
    n: 120,
    box: [26, 8, 36],
    fall: -0.1,
    wind: [0.35, 0.2],
    size: 0.045,
    cols: [0xffe2a8, 0xffc97a],
    spr: SPR.spark,
    sway: 0.5,
    glow: 1,
    bright: 1.6,
  },
  rain: {
    n: 900,
    box: [24, 13, 34],
    fall: 17,
    wind: [1.2, 0],
    size: 0.012,
    long: 30,
    cols: [0x9fb4ff, 0xc8d4ff],
    spr: SPR.spark,
    sway: 0,
    glow: 0.6,
    alpha: 0.42,
    bright: 1.3,
  },
  snow: {
    n: 620,
    box: [26, 11, 36],
    fall: 1.35,
    wind: [0.6, 0.2],
    size: 0.055,
    cols: [0xffffff, 0xe6f0ff],
    spr: SPR.puff,
    sway: 0.7,
    glow: 0,
    bright: 1.2,
  },
  confetti: {
    n: 80,
    box: [24, 9, 36],
    fall: 0.7,
    wind: [0.4, 0.1],
    size: 0.05,
    cols: [0xff4f79, 0xffc93c, 0x3aa9ff, 0x5fe07a, 0xffffff],
    spr: SPR.confetti,
    sway: 0.9,
    glow: 0,
    bright: 1.4,
  },
};
export class Air {
  constructor(scene, atlas) {
    this.scene = scene;
    this.atlas = atlas;
    this.uni = {
      ...bendUniforms,
      uTime: fx.uTime,
      map: { value: atlas },
      cam: { value: new THREE.Vector3() },
      box: { value: new THREE.Vector3(1, 1, 1) },
      wind: { value: new THREE.Vector4() },
      look: { value: new THREE.Vector4() },
      spr: { value: 0 },
      glow: { value: 0 },
      alpha: { value: 1 },
      speed: { value: 0 },
    };
  }
  set(kind, density = 1) {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    const k = AIR[kind];
    if (!k) return;
    const n = Math.round(k.n * density),
      g = quad();
    const s = new Float32Array(n * 4),
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      s.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      C.set(k.cols[i % k.cols.length])
        .multiplyScalar(k.bright || 1)
        .toArray(c, i * 3);
    }
    g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4));
    g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 3));
    g.instanceCount = n;
    const u = this.uni;
    u.box.value.set(...k.box);
    u.wind.value.set(k.wind[0], -k.fall, k.wind[1], k.sway);
    u.look.value.set(k.size, k.long || 1, 0, 0);
    u.spr.value = k.spr;
    u.glow.value = k.glow;
    u.alpha.value = k.alpha ?? 0.95;
    this.mat ||= new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iS; attribute vec3 iC; uniform vec3 cam, box; uniform vec4 wind, look; uniform float uTime, spr; varying vec2 vUv; varying vec3 vC; varying float vA; ${bendPars}
        void main(){ vec3 p = iS.xyz*box + wind.xyz*uTime*(.8+.4*iS.w); p.x += sin(uTime*1.3+iS.w*40.)*wind.w; p.z += cos(uTime*1.1+iS.w*30.)*wind.w*.6; vec3 o = cam-vec3(box.x*.5,0.,box.z*.86); o.y = 0.; p = mod(p-o, box)+o; vec4 v = viewMatrix*vec4(bendWorld(p),1.); float a = iS.w*6.28+uTime*(iS.w-.5)*5.*step(look.y,1.5); float c = cos(a), s = sin(a); vec2 q = position.xy*look.x*(.6+.8*iS.w); if(look.y>1.5){ v.xy += vec2(q.x*(1.+.05*-v.z), q.y*look.y); } else { q.y *= .35+.65*abs(sin(uTime*3.+iS.w*50.)); v.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c); } vUv = (position.xy*.5+.5)*vec2(.25,.5)+vec2(mod(spr,4.)*.25,.5-floor(spr/4.)*.5); vC = iC; vA = smoothstep(.6,2.2,-v.z); gl_Position = projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D map; uniform float glow, alpha; varying vec2 vUv; varying vec3 vC; varying float vA; void main(){ float a = texture2D(map,vUv).a*alpha*vA; gl_FragColor = vec4(vC*a, a*(1.-glow)); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.scene.add(this.mesh);
  }
  update(cam, indoors) {
    this.uni.cam.value.copy(cam);
    if (this.mesh) this.mesh.visible = !indoors;
  }
}
