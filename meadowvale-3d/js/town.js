// ---------- The township on screen ----------
//
// One job: make the scene look exactly like the state object. `sync()` diffs the
// building list against the meshes on stage and adds or removes the difference,
// so nothing else in the game ever has to think about the scene graph.
//
// It also owns the things that are theatre rather than state: the bubbles over
// ready roofs, the helicopter that comes for an order, the train, the villagers
// wandering the lanes, and the ring under whatever you have selected.
import * as THREE from 'three';
import { CELL, BUILDINGS, CROPS, GOODS, TRAIN_SECS } from './econ.js';
import { centreOf } from './state.js';
import { makeBuilding, setNight, WINDOW } from './buildings.js';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

// ---------------------------------------------------------------- bubbles
const bubbleCache = new Map();

/** A speech bubble sprite: emoji, optional count. Cached — most repeat. */
function bubbleTexture(icon, count){
  const key = `${icon}|${count}`;
  if (bubbleCache.has(key)) return bubbleCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);

  g.fillStyle = 'rgba(255,255,255,.95)';
  g.strokeStyle = 'rgba(40,60,40,.25)';
  g.lineWidth = 4;
  const r = 26, x = 12, y = 8, w = 104, h = 84;
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.lineTo(x + w / 2 + 11, y + h);
  g.lineTo(x + w / 2, y + h + 18);      // the little tail
  g.lineTo(x + w / 2 - 11, y + h);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill(); g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '54px -apple-system, "Segoe UI Emoji", sans-serif';
  g.fillText(icon, 64, 50);

  if (count > 1){
    g.fillStyle = '#e07a2c';
    g.beginPath(); g.arc(100, 30, 20, 0, 7); g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 26px -apple-system, system-ui, sans-serif';
    g.fillText(String(count), 100, 31);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  bubbleCache.set(key, tex);
  return tex;
}

function makeBubble(){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  s.scale.set(1.9, 1.9, 1);
  s.renderOrder = 10;
  s.visible = false;
  s.userData.key = '';
  return s;
}

// ---------------------------------------------------------------- villagers
const SKIN = [lam(0xe3b48c), lam(0xc08a5e), lam(0x8a5a3c)];
const SHIRT = [lam(0x4c7ca8), lam(0xc0503f), lam(0x4e8a56), lam(0xe8b33c), lam(0x8a6bb0)];

function villager(seed){
  const g = new THREE.Group();
  const skin = SKIN[seed % SKIN.length];
  const shirt = SHIRT[(seed * 3) % SHIRT.length];
  const legs = [];
  for (const s of [-1, 1]){
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.14), lam(0x3d4457));
    l.position.set(s * 0.09, 0.21, 0);
    l.castShadow = true;
    g.add(l); legs.push(l);
  }
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.24), shirt);
  body.position.y = 0.64;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), skin);
  head.position.y = 1.0;
  head.castShadow = true;
  g.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 6), SHIRT[(seed * 7) % SHIRT.length]);
  hat.position.y = 1.22;
  g.add(hat);
  g.userData.legs = legs;
  return g;
}

// ---------------------------------------------------------------- the town
export class Town {
  constructor(scene, state){
    this.scene = scene;
    this.state = state;
    this.time = 0;

    this.root = new THREE.Group();
    this.hits = new THREE.Group();      // invisible footprints, the only pick targets
    this.fx = new THREE.Group();
    scene.add(this.root, this.hits, this.fx);

    this.nodes = new Map();
    this.ghostCache = new Map();

    this.selectRing = this.makeRing(0x9ee06a);
    this.selectRing.visible = false;
    scene.add(this.selectRing);

    this.ghost = new THREE.Group();
    this.ghost.visible = false;
    scene.add(this.ghost);
    this.ghostPad = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x7fe06a, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    this.ghostPad.rotation.x = -Math.PI / 2;
    this.ghostPad.position.y = 0.06;
    this.ghost.add(this.ghostPad);

    this.chopper = this.makeChopper();
    scene.add(this.chopper);
    this.chopperT = -1;

    this.train = this.makeTrain();
    scene.add(this.train);
    this.train.visible = false;

    this.folk = new THREE.Group();
    scene.add(this.folk);
    this.walkers = [];
  }

  makeRing(color){
    const g = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    g.rotation.x = -Math.PI / 2;
    g.position.y = 0.09;
    return g;
  }

  // -------------------------------------------------------------- sync
  /** Add meshes for new buildings, drop meshes for demolished ones. */
  sync(){
    const seen = new Set();
    for (const b of this.state.buildings){
      seen.add(b.uid);
      if (this.nodes.has(b.uid)) continue;

      const spec = BUILDINGS[b.type];
      const mesh = makeBuilding(b.type);
      const c = centreOf(spec, b.x0, b.z0);
      mesh.position.set(c.x, 0, c.z);
      this.root.add(mesh);

      // The pick target: one invisible box over the whole footprint. Raycasting
      // a hundred detailed groups is what makes builders feel sluggish.
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w * CELL - 0.1, 3.2, spec.d * CELL - 0.1),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.set(c.x, 1.6, c.z);
      hit.userData.uid = b.uid;
      this.hits.add(hit);

      const bubble = makeBubble();
      bubble.position.set(c.x, 0, c.z);
      this.fx.add(bubble);

      this.nodes.set(b.uid, { b, spec, mesh, hit, bubble, crop: null, roofY: this.roofHeight(mesh) });
    }

    for (const [uid, n] of [...this.nodes]){
      if (seen.has(uid)) continue;
      this.root.remove(n.mesh);
      this.hits.remove(n.hit);
      this.fx.remove(n.bubble);
      n.hit.geometry.dispose();
      this.nodes.delete(uid);
    }

    this.syncFolk();
  }

  /** How high to float a bubble: just over the tallest point of the mesh. */
  roofHeight(mesh){
    const box = new THREE.Box3().setFromObject(mesh);
    return Math.min(box.max.y, 9) + 1.3;
  }

  /** Villagers scale with population, up to a crowd the frame rate likes. */
  syncFolk(){
    const want = Math.min(12, Math.floor(this.state.population / 6));
    while (this.walkers.length < want){
      const i = this.walkers.length;
      const v = villager(i + 1);
      const w = { mesh: v, t: Math.random() * 10, from: this.randomSpot(), to: this.randomSpot(), sp: 0.7 + Math.random() * 0.5 };
      this.folk.add(v);
      this.walkers.push(w);
    }
    while (this.walkers.length > want){
      const w = this.walkers.pop();
      this.folk.remove(w.mesh);
    }
  }

  /** Somewhere inside the fence for a villager to head towards. */
  randomSpot(){
    const rad = (this.radius ?? 4) * CELL;
    return new THREE.Vector3((Math.random() - 0.5) * 2 * rad, 0, (Math.random() - 0.5) * 2 * rad);
  }

  // -------------------------------------------------------------- ghost
  /**
   * Show a translucent preview of `type` at a cell. Cached per type, because
   * rebuilding a manor every time the pointer crosses a grid line is silly.
   */
  showGhost(type, x0, z0, ok){
    const spec = BUILDINGS[type];
    if (this.ghostType !== type){
      if (this.ghostMesh) this.ghost.remove(this.ghostMesh);
      let m = this.ghostCache.get(type);
      if (!m){
        m = makeBuilding(type);
        const mat = new THREE.MeshLambertMaterial({
          color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false,
        });
        m.traverse((o) => { if (o.isMesh){ o.material = mat; o.castShadow = false; o.receiveShadow = false; } });
        m.userData.mat = mat;
        this.ghostCache.set(type, m);
      }
      this.ghostMesh = m;
      this.ghost.add(m);
      this.ghostType = type;
      this.ghostPad.scale.set(spec.w * CELL - 0.15, spec.d * CELL - 0.15, 1);
    }
    const c = centreOf(spec, x0, z0);
    this.ghost.position.set(c.x, 0, c.z);
    this.ghost.visible = true;
    const tint = ok ? 0x9ef07a : 0xff8a72;
    this.ghostMesh.userData.mat.color.setHex(tint);
    this.ghostPad.material.color.setHex(tint);
  }

  hideGhost(){
    this.ghost.visible = false;
    if (this.ghostMesh){ this.ghost.remove(this.ghostMesh); this.ghostMesh = null; this.ghostType = null; }
  }

  // -------------------------------------------------------------- selection
  select(uid){
    const n = this.nodes.get(uid);
    if (!n){ this.selectRing.visible = false; return; }
    const c = centreOf(n.spec, n.b.x0, n.b.z0);
    const r = Math.max(n.spec.w, n.spec.d) * CELL * 0.62;
    this.selectRing.scale.set(r, r, 1);
    this.selectRing.position.set(c.x, 0.09, c.z);
    this.selectRing.visible = true;
  }

  clearSelect(){ this.selectRing.visible = false; }

  /** World position of a building, for popping DOM text over it. */
  worldPos(uid){
    const n = this.nodes.get(uid);
    if (!n) return null;
    const c = centreOf(n.spec, n.b.x0, n.b.z0);
    return new THREE.Vector3(c.x, n.roofY, c.z);
  }

  // -------------------------------------------------------------- theatre
  makeChopper(){
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 1.2, 4, 8), lam(0xe0554a));
    body.rotation.z = Math.PI / 2;
    g.add(body);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshLambertMaterial({ color: 0x9fd8ee, flatShading: true })).translateX(0.85));
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 0.16), lam(0xe0554a));
    tail.position.x = -1.5;
    g.add(tail);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), lam(0xd8d8d8)).translateX(-2.3).translateY(0.2));
    const rotor = new THREE.Group();
    for (let i = 0; i < 2; i++){
      const bl = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.05, 0.22), lam(0x3a3f47));
      bl.rotation.y = (i * Math.PI) / 2;
      rotor.add(bl);
    }
    rotor.position.y = 0.7;
    g.add(rotor);
    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.1), lam(0x3a3f47));
    tailRotor.position.set(-2.3, 0.2, 0.12);
    g.add(tailRotor);
    for (const z of [-0.45, 0.45]){
      g.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), lam(0x4a4f57)).translateY(-0.7).translateZ(z));
    }
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    g.userData = { rotor, tailRotor };
    g.visible = false;
    g.scale.setScalar(0.9);
    return g;
  }

  makeTrain(){
    const g = new THREE.Group();
    const loco = new THREE.Group();
    loco.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.2), lam(0x3a5f8a)).translateY(0.9));
    loco.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.1), lam(0x2c4a6e)).translateY(1.7).translateX(-0.6));
    loco.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 8), lam(0x2c3238)).translateY(1.7).translateX(0.85));
    for (const x of [-0.8, 0, 0.8]) for (const z of [-0.62, 0.62]){
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10), lam(0x2a2e34));
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.32, z);
      loco.add(w);
    }
    g.add(loco);
    for (let i = 1; i <= 2; i++){
      const wag = new THREE.Group();
      wag.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.2), lam(i === 1 ? 0xb0453a : 0x6a8f4a)).translateY(0.8));
      wag.add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.3), lam(0x4a3a2a)).translateY(0.42));
      for (const x of [-0.7, 0.7]) for (const z of [-0.62, 0.62]){
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 10), lam(0x2a2e34));
        w.rotation.x = Math.PI / 2;
        w.position.set(x, 0.28, z);
        wag.add(w);
      }
      wag.position.x = -2.9 * i;
      g.add(wag);
    }
    g.traverse((m) => { if (m.isMesh){ m.castShadow = true; m.receiveShadow = true; } });
    return g;
  }

  /** Called when an order is filled: the pilot drops in, then leaves. */
  flyChopper(){
    const pad = this.state.buildings.find((b) => b.type === 'helipad');
    if (!pad) return;
    const c = centreOf(BUILDINGS.helipad, pad.x0, pad.z0);
    this.chopperTo = new THREE.Vector3(c.x, 1.6, c.z);
    this.chopperT = 0;
    this.chopper.visible = true;
  }

  // -------------------------------------------------------------- update
  /**
   * @param ctx { night, clock, radius, busySmoke }
   */
  update(dt, ctx){
    this.time += dt;
    const time = this.time;
    this.radius = ctx.radius;
    setNight(ctx.night);

    for (const n of this.nodes.values()){
      const { b, spec, mesh, bubble } = n;

      // --- fields: swap the planting, then grow it
      if (spec.kind === 'field'){
        if (n.crop !== b.crop){
          n.crop = b.crop;
          mesh.userData.setCrop(b.crop);
        }
        if (b.crop){
          const f = Math.min(1, b.t / CROPS[b.crop].secs);
          mesh.userData.setGrowth(f);
        }
      }

      // --- smoke: factories when they are cooking, homes after dark
      const smoking = spec.kind === 'factory' ? (b.queue?.length > 0)
                    : spec.kind === 'house' ? ctx.night > 0.22
                    : false;
      for (const s of mesh.userData.smokes ?? []){
        s.visible = smoking;
        if (smoking) s.userData.tick(dt);
      }

      mesh.userData.tick?.(dt, time, ctx);

      // --- bubble: what is this building shouting about?
      let icon = null, count = 0;
      if (spec.kind === 'field' && b.crop && b.t >= CROPS[b.crop].secs){
        icon = CROPS[b.crop].icon; count = 1;
      } else if (spec.kind === 'factory' && b.ready?.length){
        icon = GOODS[b.ready[0]].icon; count = b.ready.length;
      } else if (b.type === 'station' && this.state.train.status === 'back'){
        icon = '📦'; count = 1;
      } else if (b.type === 'helipad' && this.state.orders.some((o) => this.state.canFill(o))){
        icon = '✅'; count = this.state.orders.filter((o) => this.state.canFill(o)).length;
      } else if (b.type === 'barn' && this.state.barnFree === 0){
        icon = '⚠️'; count = 1;
      }

      const key = icon ? `${icon}|${count}` : '';
      if (key !== bubble.userData.key){
        bubble.userData.key = key;
        bubble.visible = !!icon;
        if (icon) bubble.material.map = bubbleTexture(icon, count);
      }
      if (bubble.visible){
        bubble.position.y = n.roofY + Math.sin(time * 2.4 + b.uid) * 0.12;
      }
    }

    this.updateFolk(dt);
    this.updateChopper(dt);
    this.updateTrain(dt);

    if (this.selectRing.visible){
      this.selectRing.material.opacity = 0.65 + Math.sin(time * 4) * 0.2;
    }
  }

  updateFolk(dt){
    for (const w of this.walkers){
      const d = w.to.clone().sub(w.mesh.position);
      d.y = 0;
      const len = d.length();
      if (len < 0.4){
        w.from = w.mesh.position.clone();
        w.to = this.randomSpot();
        continue;
      }
      d.normalize().multiplyScalar(w.sp * dt);
      w.mesh.position.add(d);
      w.mesh.rotation.y = Math.atan2(d.x, d.z);
      w.t += dt * 7;
      const swing = Math.sin(w.t) * 0.5;
      w.mesh.userData.legs[0].rotation.x = swing;
      w.mesh.userData.legs[1].rotation.x = -swing;
      w.mesh.position.y = Math.abs(Math.sin(w.t)) * 0.03;
    }
  }

  updateChopper(dt){
    if (this.chopperT < 0) return;
    const g = this.chopper;
    g.userData.rotor.rotation.y += dt * 26;
    g.userData.tailRotor.rotation.x += dt * 30;
    this.chopperT += dt / 9;                     // nine seconds, door to door
    const t = this.chopperT;
    if (t >= 1){ this.chopperT = -1; g.visible = false; return; }

    const to = this.chopperTo;
    const away = new THREE.Vector3(to.x - 55, 26, to.z - 42);
    let p;
    if (t < 0.4){          // arrive
      const k = t / 0.4;
      p = away.clone().lerp(to, k * k * (3 - 2 * k));
    } else if (t < 0.62){  // hover on the pad
      p = to.clone();
    } else {               // leave the other way
      const k = (t - 0.62) / 0.38;
      const out = new THREE.Vector3(to.x + 55, 28, to.z + 40);
      p = to.clone().lerp(out, k * k);
    }
    g.position.copy(p);
    const heading = t < 0.4 ? 1 : -1;
    g.rotation.y = Math.atan2(heading, 0.6);
    g.rotation.z = (t > 0.4 && t < 0.62) ? 0 : -0.12 * heading;
  }

  updateTrain(dt){
    const st = this.state.train;
    const station = this.state.buildings.find((b) => b.type === 'station');
    if (!station){ this.train.visible = false; return; }
    const c = centreOf(BUILDINGS.station, station.x0, station.z0);
    const railZ = c.z + 1.5;

    if (st.status === 'out'){
      // Out for most of the trip, sliding back in over the last few seconds.
      const left = TRAIN_SECS - st.t;
      if (left < 5){
        this.train.visible = true;
        const k = 1 - left / 5;
        this.train.position.set(c.x - 70 + 70 * k * k, 0, railZ);
      } else if (st.t < 5){
        this.train.visible = true;
        const k = st.t / 5;
        this.train.position.set(c.x + 70 * k * k, 0, railZ);
      } else {
        this.train.visible = false;
      }
    } else {
      this.train.visible = true;
      this.train.position.set(c.x, 0, railZ);
    }
    this.train.rotation.y = 0;
  }
}
