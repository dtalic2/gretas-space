// ---------- The 3D scene ----------
//
// Owns the three.js renderer, camera, lights, the arena, the coins, particle
// effects and one SnakeView per snake. Each frame it reads the World and
// poses everything to match; it never changes the World itself.

import * as THREE from 'three';
import { Kit, SnakeView } from './snakeview.js';
import { skinById } from './skins.js';
import { headRadius, ballRadius, BALL_LIFE } from './world.js';
import { mulberry32 } from './rng.js';

const tmpBallC = new THREE.Color();

const SKY = 0x9fdcff;

export class Scene3D {
  constructor(canvas){
    this.canvas = canvas;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile || devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY);
    this.scene.fog = new THREE.Fog(SKY, 120, 260);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 700);
    this.camera.position.set(0, 60, 50);
    this.camTarget = new THREE.Vector3();
    this.camZoom = 1;

    const hemi = new THREE.HemisphereLight(0xe8f6ff, 0x4f7f3a, 1.15);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff4e0, 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);

    this.kit = new Kit();
    // Only shiny things get the sky reflection; lighting the whole scene
    // with it washes the grass out.
    this.kit.env = skyEnvironment(this.renderer);
    this.views = new Map();
    this.world = null;
    this.heroSkin = 'classic';
    this.particles = new Particles(this.scene);
    this.rings = [];
    this.shake = 0;
    this.time = 0;

    this.raycaster = new THREE.Raycaster();
    this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._ndc = new THREE.Vector2();
    this._hit = new THREE.Vector3();

    this.arenaR = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize(){
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Portrait phones see less sideways, so pull the camera back a bit.
    this.portrait = h > w;
    this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ world
  setWorld(world, heroSkinId){
    for (const v of this.views.values()) v.dispose();
    this.views.clear();
    this.particles.clear();
    this.world = world;
    this.heroSkin = heroSkinId;
    if (this.arenaR !== world.R) this._buildArena(world.R);
    this._buildCoins();
    for (const s of world.snakes) this._view(s);
  }

  _view(s){
    let v = this.views.get(s.id);
    if (!v){
      v = new SnakeView(this.kit, this.scene, s, s.hero ? skinById(this.heroSkin) : null);
      this.views.set(s.id, v);
    }
    return v;
  }

  _buildArena(R){
    if (this.arena){ this.scene.remove(this.arena); }
    this.arenaR = R;
    const g = new THREE.Group();
    this.arena = g;

    // Outside the ring: a wide meadow that fades into the fog.
    const far = new THREE.Mesh(
      new THREE.CircleGeometry(R + 260, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x5fae4a, roughness: 1 }),
    );
    far.position.y = -0.05;
    far.receiveShadow = true;
    g.add(far);

    // The arena floor: a soft two-tone checker of grass.
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#8fd667'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#82cc5b'; x.fillRect(0, 0, 128, 128); x.fillRect(128, 128, 128, 128);
    const rand = mulberry32(3);
    for (let i = 0; i < 140; i++){
      x.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,80,20,.08)';
      x.fillRect(rand() * 256, rand() * 256, 2, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(R / 6, R / 6);
    tex.anisotropy = 8;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(R + 1.5, 128).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }),
    );
    floor.receiveShadow = true;
    g.add(floor);

    // The rim: a fat striped rope round the edge.
    const rc = document.createElement('canvas'); rc.width = 512; rc.height = 16;
    const rx = rc.getContext('2d');
    for (let i = 0; i < 16; i++){ rx.fillStyle = i % 2 ? '#fff6e6' : '#ff6b5e'; rx.fillRect(i * 32, 0, 32, 16); }
    const rtex = new THREE.CanvasTexture(rc);
    rtex.colorSpace = THREE.SRGBColorSpace;
    rtex.wrapS = THREE.RepeatWrapping;
    rtex.repeat.set(Math.round(R / 2.5), 1);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(R + 1.2, 1.1, 14, 220).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: rtex, roughness: 0.5 }),
    );
    rim.position.y = 0.6;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);

    // Trees and rocks round the outside.
    const treeN = 150;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.7, 3, 7).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 }), treeN);
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(3, 7, 8).translate(0, 6, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), treeN);
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.4), new THREE.MeshStandardMaterial({ color: 0xa7afb8, roughness: 0.9 }), 60);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const greens = [0x3f9a4a, 0x2f8a3f, 0x4fae52, 0x58b85b].map((h) => new THREE.Color(h));
    for (let i = 0; i < treeN; i++){
      const a = rand() * Math.PI * 2, d = R + 7 + Math.pow(rand(), 1.4) * 70;
      const k = 0.8 + rand() * 0.8;
      p.set(Math.cos(a) * d, 0, Math.sin(a) * d); s.set(k, k, k); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rand() * 6);
      m.compose(p, q, s);
      trunk.setMatrixAt(i, m); crown.setMatrixAt(i, m);
      crown.setColorAt(i, greens[i % greens.length]);
    }
    for (let i = 0; i < 60; i++){
      const a = rand() * Math.PI * 2, d = R + 4 + rand() * 50, k = 0.5 + rand() * 1.2;
      p.set(Math.cos(a) * d, 0.3, Math.sin(a) * d); s.set(k * 1.3, k, k); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rand() * 6);
      m.compose(p, q, s); rocks.setMatrixAt(i, m);
    }
    for (const im of [trunk, crown, rocks]){ im.castShadow = true; im.receiveShadow = true; g.add(im); }

    this.scene.add(g);
  }

  _buildCoins(){
    if (!this.coinMesh){
      const coinGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.16, 20).rotateX(Math.PI / 2);
      this.coinMesh = new THREE.InstancedMesh(coinGeo, new THREE.MeshStandardMaterial({
        color: 0xffc531, metalness: 0.75, roughness: 0.28, emissive: 0x6b4200, emissiveIntensity: 0.35, envMap: this.kit.env,
      }), 900);
      // Gems: a big blue diamond with a pale beam of light over it, so you
      // can spot one from across the arena.
      this.gemMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1.15).scale(1, 1.35, 1), new THREE.MeshStandardMaterial({
        color: 0x4fb8ff, metalness: 0.2, roughness: 0.08, emissive: 0x1d5cff, emissiveIntensity: 0.75, envMap: this.kit.env, flatShading: true,
      }), 8);
      for (const im of [this.coinMesh, this.gemMesh]){
        im.frustumCulled = false;
        im.castShadow = true;
        this.scene.add(im);
      }
      this.gemBeam = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.5, 1.1, 16, 14, 1, true).translate(0, 8, 0),
        new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
        8);
      this.gemBeam.frustumCulled = false;
      this.scene.add(this.gemBeam);
    }
    if (!this.ballMesh){
      // Snake balls: shiny, softly glowing, in the colours of the snake they
      // came from. The glow takes each ball's own colour (three.js only
      // tints the base colour per instance, so the shader is nudged to tint
      // the glow too).
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.22, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.38, envMap: this.kit.env, envMapIntensity: 0.6,
      });
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n#endif');
      };
      this.ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), mat, 800);
      this.ballMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(800 * 3).fill(1), 3);
      this.ballMesh.count = 0;
      this.ballMesh.frustumCulled = false;
      this.ballMesh.castShadow = true;
      this.scene.add(this.ballMesh);
    }
  }

  // ------------------------------------------------------------------ events
  /** World events → effects. Returns nothing; sound and HUD live elsewhere. */
  effects(events){
    for (const e of events){
      if (e.type === 'eat'){
        const col = e.victim.hero ? 0xff4d5e : e.eater.hero ? 0xffe066 : 0xffffff;
        const v = this.views.get(e.victim.id);
        const s = e.victim;
        // Its body turns into snake balls, in its own two colours.
        const sk = v ? v.skin : null;
        e.balls.forEach((b, k) => { b.col = sk ? (k % 2 ? sk.b : sk.a) : 0xffd84d; });
        const step = Math.max(1, Math.floor(s.sx.length / 14));
        for (let i = 0; i < s.sx.length; i += step){
          this.particles.burst(s.sx[i], 0.8, s.sz[i], col, 4, 6, 0.55);
        }
        this.particles.burst(s.x, 1.2, s.z, col, 18, 9, 0.6);
        if (v) v.dyingT = 0;
        if (e.eater.hero) this.shake = Math.max(this.shake, 0.25);
        if (e.victim.hero) this.shake = 0.6;
      } else if (e.type === 'bite'){
        // A chomp where the teeth went in, and the bitten-off piece of tail
        // puffing away.
        const v = this.views.get(e.victim.id);
        const col = e.victim.hero ? 0xff4d5e : v ? v.skin.a : 0xffffff;
        this.particles.burst(e.x, 1, e.z, 0xffffff, 10, 6, 0.35);
        const p = e.piece || [];
        for (let i = 0; i < p.length; i += 2) this.particles.burst(p[i], 0.8, p[i + 1], col, 3, 4, 0.45);
        if (e.victim.hero) this.shake = Math.max(this.shake, 0.3);
        if (e.eater.hero){
          this.shake = Math.max(this.shake, 0.15);
          if (e.levelUp > 0) this.ring(e.eater.x, e.eater.z, 0xffe066);
        }
      } else if (e.type === 'ball'){
        this.particles.burst(e.x, 1, e.z, e.col ?? 0xffd84d, e.s.hero ? 8 : 3, 4, 0.35);
        if (e.s.hero && e.levelUp > 0) this.ring(e.s.x, e.s.z, 0xffe066);
      } else if (e.type === 'coin'){
        this.particles.burst(e.x, 1, e.z, 0xffd84d, 5, 4, 0.4);
        if (e.levelUp > 0 && this.world.hero && Math.hypot(e.x - this.world.hero.x, e.z - this.world.hero.z) < 4) this.ring(e.x, e.z, 0xffe066);
      } else if (e.type === 'gem'){
        this.particles.burst(e.x, 1.6, e.z, 0x6fc4ff, 26, 7, 0.7);
        this.particles.burst(e.x, 1.6, e.z, 0xffffff, 10, 5, 0.5);
        this.ring(e.x, e.z, 0x6fc4ff);
      } else if (e.type === 'bump'){
        this.particles.burst(e.x, 1, e.z, 0xffffff, 8, 5, 0.3);
        if (e.a.hero || e.b.hero) this.shake = Math.max(this.shake, 0.18);
      } else if (e.type === 'spawn'){
        this._view(e.s);
      }
    }
  }

  ring(x, z, color){
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.2, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    m.position.set(x, 0.15, z);
    this.scene.add(m);
    this.rings.push({ m, t: 0 });
  }

  // ------------------------------------------------------------------ frame
  /**
   * @param {number} dt
   * @param {object} o  { follow: snake|null, mode: 'play' | 'attract' }
   */
  frame(dt, o = {}){
    this.time += dt;
    const t = this.time;
    const w = this.world;
    if (!w) return;
    const hero = w.hero && w.hero.alive ? w.hero : null;
    const follow = o.follow || w.hero;

    // Views: make any missing, drop any whose snake has left the world.
    const live = new Set();
    for (const s of w.snakes){ live.add(s.id); this._view(s); }
    for (const [id, v] of this.views){
      if (!live.has(id)){ v.dispose(); this.views.delete(id); }
    }
    const zoom = this.camZoom;
    const labelZoom = 0.8 + zoom * 0.45;
    for (const v of this.views.values()) v.sync(t, dt, hero || w.hero, labelZoom);

    this._skinEffects(dt, t);
    this._coins(t);
    this._balls(t);
    this.particles.update(dt);

    for (let i = this.rings.length - 1; i >= 0; i--){
      const r = this.rings[i];
      r.t += dt;
      const k = r.t / 0.7;
      r.m.scale.setScalar(1 + k * 9);
      r.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1){ this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.rings.splice(i, 1); }
    }

    this._camera(dt, follow, o.mode || 'play');
    this.renderer.render(this.scene, this.camera);
  }

  _skinEffects(dt, t){
    const w = this.world;
    const h = w.hero;
    if (!h || !h.alive) return;
    const v = this.views.get(h.id);
    if (!v) return;
    const shape = v.shape;
    this._fx = (this._fx || 0) + dt;
    if (this._fx < 0.04) return;
    this._fx = 0;
    if (shape === 'unicorn'){
      const tp = v.tailPoint();
      const col = new THREE.Color().setHSL(Math.random(), 0.9, 0.7).getHex();
      this.particles.emit(tp.x + (Math.random() - 0.5), 1 + Math.random(), tp.z + (Math.random() - 0.5), 0, 1.2, 0, col, 0.9, 1.1, -0.5);
    } else if (shape === 'ghost'){
      const tp = v.tailPoint();
      this.particles.emit(tp.x, 1.3, tp.z, (Math.random() - 0.5) * 0.6, 0.9, (Math.random() - 0.5) * 0.6, 0xcfdcff, 1.4, 1.2, -0.3);
    } else if (shape === 'dragon' && h.boosting){
      const hr = headRadius(h);
      const fx = Math.cos(h.angle), fz = Math.sin(h.angle);
      for (let i = 0; i < 3; i++){
        const sp = 9 + Math.random() * 5;
        this.particles.emit(h.x + fx * hr * 1.6, hr * 0.8, h.z + fz * hr * 1.6,
          fx * sp + (Math.random() - 0.5) * 3, Math.random() * 2, fz * sp + (Math.random() - 0.5) * 3,
          Math.random() < 0.5 ? 0xff7a1a : 0xffd23a, 1.1, 0.4, 0);
      }
    } else if (shape === 'robot' && h.boosting){
      const tp = v.tailPoint();
      this.particles.emit(tp.x, 0.8, tp.z, 0, 0.6, 0, 0x9aa4ad, 1.2, 0.7, -0.4);
    }
  }

  _coins(t){
    const coins = this.world.coins;
    const ca = this.coinMesh.instanceMatrix.array, ga = this.gemMesh.instanceMatrix.array;
    let nc = 0, ng = 0;
    const wt = this.world.time;
    for (const c of coins){
      const age = wt - c.t;
      let k = 1, lift = 0;
      if (c.drop && age < 0.45){
        const p = age / 0.45;
        k = 0.3 + 0.7 * p;
        lift = Math.sin(p * Math.PI) * 2.2;
      } else if (age < 0.3){
        k = age / 0.3;
      }
      const y = 0.95 + Math.sin(t * 3 + c.x * 0.7 + c.z * 0.3) * 0.15 + lift;
      if (nc >= 900) continue;
      writeSpin(ca, nc * 16, c.x, y, c.z, t * 2.4 + c.x, k);
      nc++;
    }
    const ba = this.gemBeam.instanceMatrix.array;
    for (const g of this.world.gems || []){
      if (ng >= 8) break;
      const age = wt - g.t;
      const k = Math.min(1, age / 0.5);
      writeSpin(ga, ng * 16, g.x, 1.9 + Math.sin(t * 2.2 + g.x) * 0.3, g.z, t * 1.4 + g.x, k);
      writeSpin(ba, ng * 16, g.x, 0, g.z, 0, k);
      ng++;
      // A sparkle now and then.
      if (Math.random() < 0.08) this.particles.emit(g.x + (Math.random() - 0.5) * 2, 1.4 + Math.random() * 1.6, g.z + (Math.random() - 0.5) * 2, 0, 0.8, 0, 0xcfeaff, 0.5, 0.6, 0);
    }
    this.coinMesh.count = nc;
    this.gemMesh.count = ng;
    this.gemBeam.count = ng;
    this.coinMesh.instanceMatrix.needsUpdate = true;
    this.gemMesh.instanceMatrix.needsUpdate = true;
    this.gemBeam.instanceMatrix.needsUpdate = true;
  }

  _balls(t){
    const balls = this.world.balls;
    const m = this.ballMesh;
    const a = m.instanceMatrix.array, ca = m.instanceColor.array;
    const wt = this.world.time;
    let n = 0;
    for (const b of balls){
      if (n >= 800) break;
      const age = wt - b.t;
      let k = 1, lift = 0;
      if (age < 0.5){
        // Pop out of the body and bounce down.
        const p = age / 0.5;
        k = 0.25 + 0.75 * p;
        lift = Math.sin(p * Math.PI) * 1.8;
      }
      const left = BALL_LIFE - age;
      if (left < 3) k *= Math.max(0, left / 3);
      const r = ballRadius(b.v) * k * (1 + 0.07 * Math.sin(t * 5 + b.x * 1.3));
      const y = r + 0.2 + lift + Math.sin(t * 2.4 + b.z * 0.9) * 0.12;
      const o = n * 16;
      a[o] = r; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = r; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = r; a[o + 11] = 0;
      a[o + 12] = b.x; a[o + 13] = y; a[o + 14] = b.z; a[o + 15] = 1;
      tmpBallC.setHex(b.col ?? 0xffd84d);
      ca[n * 3] = tmpBallC.r; ca[n * 3 + 1] = tmpBallC.g; ca[n * 3 + 2] = tmpBallC.b;
      n++;
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  }

  _camera(dt, s, mode){
    const lvl = s ? s.level : 10;
    const zoomWant = 0.78 + Math.min(lvl, 60) * 0.028 + (this.portrait ? 0.3 : 0);
    this.camZoom += (zoomWant - this.camZoom) * (1 - Math.exp(-dt * 1.5));
    const z = this.camZoom;
    const tx = s ? s.x : 0, tz = s ? s.z : 0;
    const k = 1 - Math.exp(-dt * 6);
    this.camTarget.x += (tx - this.camTarget.x) * k;
    this.camTarget.z += (tz - this.camTarget.z) * k;

    let px, py, pz;
    if (mode === 'attract'){
      const a = this.time * 0.08;
      px = this.camTarget.x + Math.sin(a) * 34 * z;
      pz = this.camTarget.z + Math.cos(a) * 34 * z;
      py = 30 * z;
    } else {
      px = this.camTarget.x;
      py = 36 * z;
      pz = this.camTarget.z + 23 * z;
    }
    if (this.shake > 0){
      this.shake = Math.max(0, this.shake - dt * 1.6);
      const m = this.shake * 0.9;
      px += (Math.random() - 0.5) * m; pz += (Math.random() - 0.5) * m;
    }
    this.camera.position.set(px, py, pz);
    this.camera.lookAt(this.camTarget.x, 0, this.camTarget.z - (mode === 'attract' ? 0 : 2));
    this.scene.fog.near = 70 * z + 30;
    this.scene.fog.far = 170 * z + 90;

    this.sun.position.set(this.camTarget.x + 30, 70, this.camTarget.z + 25);
    this.sun.target.position.set(this.camTarget.x, 0, this.camTarget.z);
    const sc = this.sun.shadow.camera;
    const span = 40 * z;
    if (Math.abs(sc.right - span) > 2){
      sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span;
      sc.updateProjectionMatrix();
    }
  }

  /** Ground point under a screen position, or null. */
  groundAt(clientX, clientY){
    this._ndc.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
    this.raycaster.setFromCamera(this._ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.ground, this._hit) ? this._hit : null;
  }
}

/**
 * A blurred sky-over-grass picture for shiny things to reflect. Without one,
 * metal (coins, the robot) has nothing to mirror and renders almost black.
 */
function skyEnvironment(renderer){
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = vP.y;
          vec3 top = vec3(1.0, 1.0, 1.0), mid = vec3(0.62, 0.86, 1.0), low = vec3(0.36, 0.62, 0.3);
          vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : mix(mid, low, pow(-h, 0.4));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  ));
  const tex = pmrem.fromScene(env, 0.03).texture;
  pmrem.dispose();
  return tex;
}

function writeSpin(a, o, x, y, z, yaw, k){
  const c = Math.cos(yaw) * k, s = Math.sin(yaw) * k;
  a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0;
  a[o + 4] = 0; a[o + 5] = k; a[o + 6] = 0; a[o + 7] = 0;
  a[o + 8] = s; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0;
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
}

// ===================================================================== particles

class Particles {
  constructor(scene, cap = 1600){
    this.cap = cap;
    this.n = 0;
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap);
    this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.base = new Float32Array(cap);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 pcolor; attribute float psize; attribute float palpha;
        varying vec3 vColor; varying float vAlpha;
        void main(){
          vColor = pcolor; vAlpha = palpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = psize * (520.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * vAlpha;
          gl_FragColor = vec4(vColor * a, a);
        }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this._c = new THREE.Color();
  }

  clear(){ this.n = 0; this.geo.setDrawRange(0, 0); }

  emit(x, y, z, vx, vy, vz, color, size, life, grav = 9){
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this._c.setHex(color);
    this.col[i * 3] = this._c.r; this.col[i * 3 + 1] = this._c.g; this.col[i * 3 + 2] = this._c.b;
    this.base[i] = size; this.size[i] = size;
    this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.alpha[i] = 1;
  }

  burst(x, y, z, color, count, speed, life){
    for (let i = 0; i < count; i++){
      const a = Math.random() * Math.PI * 2, u = Math.random();
      const sp = speed * (0.4 + Math.random() * 0.6);
      this.emit(x, y, z, Math.cos(a) * sp * (1 - u * 0.5), 2 + u * speed, Math.sin(a) * sp * (1 - u * 0.5), color, 0.7 + Math.random() * 0.6, life * (0.6 + Math.random() * 0.6));
    }
  }

  update(dt){
    let i = 0;
    while (i < this.n){
      this.life[i] -= dt;
      if (this.life[i] <= 0){
        // Swap the last live particle into this slot.
        const j = --this.n;
        if (i !== j){
          for (let k = 0; k < 3; k++){
            this.pos[i * 3 + k] = this.pos[j * 3 + k];
            this.vel[i * 3 + k] = this.vel[j * 3 + k];
            this.col[i * 3 + k] = this.col[j * 3 + k];
          }
          this.base[i] = this.base[j]; this.life[i] = this.life[j]; this.max[i] = this.max[j]; this.grav[i] = this.grav[j];
        }
        continue;
      }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(0.1, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const f = this.life[i] / this.max[i];
      this.alpha[i] = f;
      this.size[i] = this.base[i] * (0.5 + f * 0.5);
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    for (const k of ['position', 'pcolor', 'psize', 'palpha']) this.geo.attributes[k].needsUpdate = true;
  }
}

// ===================================================================== preview
// A small second renderer for the shop: one snake curled on a turntable.
// It renders live in the shop's preview box and also snaps thumbnails.

export class Preview {
  constructor(canvas){
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7a9a6a, 1.3));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(4, 9, 6);
    this.scene.add(sun);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.4, 48), new THREE.MeshStandardMaterial({ color: 0x8fd667, roughness: 0.9 }));
    pad.position.y = -0.2;
    this.scene.add(pad);
    this.kit = new Kit();
    this.kit.env = skyEnvironment(this.renderer);
    this.view = null;
    this.skinId = null;
    this.t = 0;
    // A stand-in snake with just the fields a SnakeView reads.
    this.fake = { id: -1, level: 9, xp: 0, r: 0.8, n: 30, sx: [], sz: [], x: 0, z: 0, angle: 0, alive: true, protect: 0, boosting: false, hero: true, name: 'You', look: 0 };
  }

  show(skin){
    if (this.skinId === skin.id) return;
    if (this.view) this.view.dispose();
    this.view = new SnakeView(this.kit, this.scene, this.fake, skin, { labels: false, shadows: false });
    this.skinId = skin.id;
  }

  _pose(t){
    // A slow S-curve that slithers in place.
    const f = this.fake, n = f.n;
    f.sx.length = 0; f.sz.length = 0;
    const sp = f.r * 0.8;
    for (let i = 0; i < n; i++){
      const u = i * sp;
      const a = u * 0.36 - t * 1.4;
      const rr = 3.8 - u * 0.09;
      f.sx.push(Math.cos(a) * rr);
      f.sz.push(Math.sin(a) * rr);
    }
    f.x = f.sx[0]; f.z = f.sz[0];
    f.angle = Math.atan2(f.sz[0] - f.sz[1], f.sx[0] - f.sx[1]);
  }

  render(dt, w, h){
    if (!this.view) return;
    this.t += dt;
    const cw = Math.round(w), ch = Math.round(h);
    if (this.canvas.width !== cw * this.renderer.getPixelRatio() || this.canvas.height !== ch * this.renderer.getPixelRatio()){
      this.renderer.setSize(cw, ch, false);
      this.camera.aspect = cw / ch;
      this.camera.updateProjectionMatrix();
    }
    this._pose(this.t * 0.5);
    this.camera.position.set(Math.sin(this.t * 0.2) * 3, 11, 12.5);
    this.camera.lookAt(0, 0, -0.4);
    this.view.sync(this.t, dt, null, 1);
    this.renderer.render(this.scene, this.camera);
  }

  /** A still picture of `skin`, as a data URL. */
  snapshot(skin, size = 160){
    this.show(skin);
    this.renderer.setSize(size, size, false);
    this.camera.aspect = 1;
    this.camera.updateProjectionMatrix();
    this._pose(0.6);
    this.camera.position.set(0, 11, 10.5);
    this.camera.lookAt(0, 0, -0.6);
    this.view.sync(1, 0.016, null, 1);
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }
}
