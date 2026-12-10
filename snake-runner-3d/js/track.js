// ---------- The road ahead ----------
//
// Everything in front of the snake is generated as it runs and recycled once it
// falls behind: road dashes, kerbs, roadside scenery, coin trails, roadblocks
// and the answer gates. Nothing is ever created after boot — every kind of prop
// is a fixed pool, so a long run allocates nothing and never hitches.
//
// Content is scheduled off two cursors rather than a chunk grid. `nextGateZ`
// walks in fixed strides so questions arrive at a steady rhythm regardless of
// speed, and `nextFillZ` walks in small steps laying coins and obstacles between
// them. Fill refuses to place anything solid inside a keep-clear window around a
// gate row, which is what stops the game from ever asking you to be in two lanes
// at once.

import * as THREE from 'three';

export const LANE_X = [-3.4, 0, 3.4];
export const ROAD_W = 11.4;

const HORIZON = 230;           // how far ahead content is built
const BEHIND = 26;             // how far back it survives before recycling
const GATE_GAP = 78;           // distance between question rows
const FILL_STEP = 6.5;
const CLEAR = 15;              // no obstacles within this of a gate row

const DASH_EVERY = 5;
const KERB_EVERY = 4;
const SCENERY_EVERY = 9;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------------------------------------------------------------- textures
const numCache = new Map();

/** A number on a rounded plate, drawn once per distinct value and cached. */
function numberTexture(text){
  if (numCache.has(text)) return numCache.get(text);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g = c.getContext('2d');

  g.clearRect(0, 0, 256, 160);
  g.fillStyle = '#ffffff';
  g.strokeStyle = 'rgba(20,26,40,.16)';
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(8, 8, 240, 144, 26);
  g.fill();
  g.stroke();

  g.fillStyle = '#1b2233';
  g.font = 'bold 104px -apple-system, "Segoe UI", Inter, system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  numCache.set(text, tex);
  return tex;
}

/** Vertical sky gradient, used as a backdrop sphere. */
function skyTexture(){
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#3aa9f5');
  grad.addColorStop(0.45, '#8ed8fb');
  grad.addColorStop(0.78, '#cdeeff');
  grad.addColorStop(1.00, '#eaf7ff');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const SKY_COLOUR = 0xbfe8fd;

// ---------------------------------------------------------------- pools
class Pool {
  constructor(n, make){
    this.items = [];
    for (let i = 0; i < n; i++){
      const it = make(i);
      it.mesh.visible = false;
      it.active = false;
      this.items.push(it);
    }
  }

  take(){
    for (const it of this.items){
      if (!it.active){ it.active = true; it.mesh.visible = true; return it; }
    }
    return null;                 // pool exhausted: skip the prop, never grow
  }

  free(it){ it.active = false; it.mesh.visible = false; }
  each(fn){ for (const it of this.items) if (it.active) fn(it); }
  clear(){ for (const it of this.items) this.free(it); }
}

export class Track {
  constructor(scene){
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // ------------------------------------------------------------ backdrop
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(900, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }),
    );
    scene.add(sky);
    this.sky = sky;

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 1400),
      new THREE.MeshStandardMaterial({ color: 0x69c45a, roughness: 0.95 }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.08;
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    this.road = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_W, 0.5, 1400),
      new THREE.MeshStandardMaterial({ color: 0xe3c489, roughness: 0.9 }),
    );
    this.road.position.y = -0.25;
    this.road.receiveShadow = true;
    scene.add(this.road);

    // ------------------------------------------------------------ pools
    const dashGeo = new THREE.BoxGeometry(0.26, 0.06, 2.4);
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xfff6e2, roughness: 0.7 });
    this.dashes = new Pool(140, () => {
      const m = new THREE.Mesh(dashGeo, dashMat);
      this.group.add(m);
      return { mesh: m };
    });

    const kerbGeo = new THREE.BoxGeometry(0.7, 0.42, 3.4);
    const kerbA = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.6 });
    const kerbB = new THREE.MeshStandardMaterial({ color: 0xfdfdfd, roughness: 0.6 });
    this.kerbs = new Pool(160, (i) => {
      const m = new THREE.Mesh(kerbGeo, i % 2 ? kerbA : kerbB);
      this.group.add(m);
      return { mesh: m };
    });

    this.scenery = new Pool(90, () => {
      const g = new THREE.Group();
      this.group.add(g);
      return { mesh: g, kind: null, built: {} };
    });
    this._sceneryParts();

    // Coins: a disc standing on edge, facing back down the road.
    const coinGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.14, 20);
    // Deliberately non-metallic. There is no environment map in this scene, and
    // a metal with nothing to reflect renders near-black — the coins came out
    // looking like bronze washers. Flat gold plus a little emissive reads as
    // treasure under these lights and costs nothing.
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffcb3d, roughness: 0.35, metalness: 0,
      emissive: 0xffa50a, emissiveIntensity: 0.42,
    });
    this.coins = new Pool(170, () => {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.rotation.x = Math.PI / 2;
      m.castShadow = true;
      this.group.add(m);
      return { mesh: m, phase: 0, taken: 0 };
    });

    const barGeo = new THREE.BoxGeometry(2.5, 1.05, 0.55);
    const barMat = new THREE.MeshStandardMaterial({ color: 0xe23c3c, roughness: 0.55 });
    const legGeo = new THREE.BoxGeometry(0.26, 1.15, 0.26);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3a3f52, roughness: 0.7 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.55 });
    this.blocks = new Pool(34, () => {
      const g = new THREE.Group();
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.y = 1.15;
      bar.castShadow = true;
      g.add(bar);
      for (const s of [-1, 1]){
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(s * 1.05, 0.58, 0);
        g.add(leg);
      }
      for (let i = -1; i <= 1; i++){
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.07, 0.58), stripeMat);
        st.position.set(i * 0.82, 1.15, 0);
        g.add(st);
      }
      this.group.add(g);
      return { mesh: g, lane: 0 };
    });

    // ------------------------------------------------------------ gates
    this.gateRows = [];
    for (let r = 0; r < 4; r++){
      const row = { z: 0, active: false, resolved: false, q: null, gates: [], fade: 0 };
      for (let i = 0; i < 3; i++) row.gates.push(this._makeGate());
      this.gateRows.push(row);
    }

    this.reset();
  }

  // ------------------------------------------------------------------ props
  _sceneryParts(){
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.6, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.9 });
    const leafGeo = new THREE.ConeGeometry(1.35, 2.6, 8);
    const leafMats = [0x3fa34d, 0x2f8f43, 0x59bb5c].map((c) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
    const rockGeo = new THREE.IcosahedronGeometry(0.9, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.95 });
    const bushGeo = new THREE.SphereGeometry(0.8, 9, 7);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x4bb35a, roughness: 0.9 });
    const capGeo = new THREE.SphereGeometry(0.85, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xff5d73, roughness: 0.6 });
    const stemGeo = new THREE.CylinderGeometry(0.22, 0.28, 1.0, 8);
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfdf0dd, roughness: 0.8 });

    // Each pooled slot holds one of each kind and shows only the chosen one, so
    // re-rolling a prop is a visibility flip rather than a rebuild.
    for (const it of this.scenery.items){
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      const leaves = new THREE.Mesh(leafGeo, pick(leafMats));
      leaves.position.y = 2.5;
      leaves.castShadow = true;
      tree.add(trunk, leaves);

      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.y = 0.6;
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      rock.castShadow = true;

      const bush = new THREE.Mesh(bushGeo, bushMat);
      bush.position.y = 0.6;
      bush.scale.set(1, 0.8, 1);
      bush.castShadow = true;

      const shroom = new THREE.Group();
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.y = 0.5;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.95;
      cap.castShadow = true;
      shroom.add(stem, cap);

      it.built = { tree, rock, bush, shroom };
      for (const k of Object.keys(it.built)){
        it.built[k].visible = false;
        it.mesh.add(it.built[k]);
      }
    }
  }

  _makeGate(){
    const g = new THREE.Group();

    const postGeo = new THREE.BoxGeometry(0.28, 3.4, 0.28);
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    const posts = [];
    for (const s of [-1, 1]){
      const p = new THREE.Mesh(postGeo, postMat.clone());
      p.position.set(s * 1.45, 1.7, 0);
      g.add(p);
      posts.push(p);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.3, 0.3), postMat.clone());
    top.position.y = 3.3;
    g.add(top);

    // The pane you run through — translucent so you can read the lane behind it.
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 3.3),
      new THREE.MeshBasicMaterial({
        color: 0x59c7ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    pane.position.y = 1.7;
    g.add(pane);

    // A plane's normal is +Z, but the snake runs toward +Z and so meets the gate
    // from its -Z side — left alone, every number would be read from behind and
    // come out mirrored. Turn the plate to face the oncoming camera.
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.56),
      new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    plate.rotation.y = Math.PI;
    plate.position.set(0, 2.1, -0.02);
    g.add(plate);

    g.visible = false;
    this.group.add(g);
    return { group: g, pane, plate, posts, top, value: 0, lane: 0, hit: 0 };
  }

  // ------------------------------------------------------------------ run
  reset(){
    this.dashes.clear();
    this.kerbs.clear();
    this.scenery.clear();
    this.coins.clear();
    this.blocks.clear();
    for (const r of this.gateRows){
      r.active = false;
      r.resolved = false;
      for (const g of r.gates) g.group.visible = false;
    }

    this.t = 0;
    this.nextGateZ = 92;         // first question far enough ahead to read
    this.nextFillZ = 24;
    this.nextDashZ = -BEHIND;
    this.nextKerbZ = -BEHIND;
    this.nextSceneZ = -BEHIND;
    this.lastBlockZ = -999;
    this.coinLane = 1;
    this.coinRun = 0;
    this.pendingRow = null;
  }

  /** Ask for the next question when a row is spawned. Set by main. */
  onNeedQuestion = () => null;

  // ------------------------------------------------------------------ build
  _spawnGateRow(z, q){
    const row = this.gateRows.find((r) => !r.active);
    if (!row) return null;

    row.z = z;
    row.active = true;
    row.resolved = false;
    row.fade = 0;
    row.q = q;

    for (let i = 0; i < 3; i++){
      const gate = row.gates[i];
      gate.lane = i;
      gate.value = q.answers[i];
      gate.hit = 0;
      gate.plate.material.map = numberTexture(String(q.answers[i]));
      gate.plate.material.needsUpdate = true;
      gate.pane.material.color.setHex(0x59c7ff);
      gate.pane.material.opacity = 0.3;
      gate.group.position.set(LANE_X[i], 0, z);
      gate.group.scale.setScalar(1);
      gate.group.visible = true;
      for (const p of gate.posts) p.material.color.setHex(0xffffff);
      gate.top.material.color.setHex(0xffffff);
    }
    return row;
  }

  _spawnCoin(x, z){
    const c = this.coins.take();
    if (!c) return;
    c.mesh.position.set(x, 1.05, z);
    c.phase = Math.random() * Math.PI * 2;
    c.taken = 0;
    c.mesh.scale.setScalar(1);
  }

  _spawnBlock(lane, z){
    const b = this.blocks.take();
    if (!b) return;
    b.lane = lane;
    b.mesh.position.set(LANE_X[lane], 0, z);
  }

  _spawnScenery(z){
    for (const side of [-1, 1]){
      const it = this.scenery.take();
      if (!it) continue;
      const kind = pick(['tree', 'tree', 'rock', 'bush', 'shroom']);
      for (const k of Object.keys(it.built)) it.built[k].visible = (k === kind);
      it.kind = kind;
      const x = side * rand(ROAD_W / 2 + 1.8, ROAD_W / 2 + 16);
      it.mesh.position.set(x, 0, z + rand(-3, 3));
      const s = rand(0.75, 1.5);
      it.mesh.scale.setScalar(s);
      it.mesh.rotation.y = rand(0, Math.PI * 2);
    }
  }

  /** Lay coins and roadblocks in the gap between questions. */
  _fill(z, heat){
    const nearGate = Math.abs(z - (this.nextGateZ - GATE_GAP)) < CLEAR
      || Math.abs(z - this.nextGateZ) < CLEAR;

    // --- coins ---
    if (this.coinRun > 0){
      this._spawnCoin(LANE_X[this.coinLane], z);
      this._spawnCoin(LANE_X[this.coinLane], z + FILL_STEP * 0.5);
      this.coinRun--;
      // Trails drift across lanes so collecting them is itself a bit of steering.
      if (this.coinRun > 0 && Math.random() < 0.28){
        this.coinLane = THREE.MathUtils.clamp(this.coinLane + pick([-1, 1]), 0, 2);
      }
    } else if (Math.random() < 0.55){
      this.coinRun = 2 + Math.floor(Math.random() * 5);
      this.coinLane = Math.floor(Math.random() * 3);
    }

    // --- roadblocks ---
    if (!nearGate && z - this.lastBlockZ > 15 && Math.random() < 0.1 + heat * 0.22){
      const lanes = [0, 1, 2];
      // Never block everything: one lane usually, two only once it is fast.
      const n = (Math.random() < 0.18 + heat * 0.22) ? 2 : 1;
      for (let i = 0; i < n; i++){
        const idx = Math.floor(Math.random() * lanes.length);
        this._spawnBlock(lanes[idx], z);
        lanes.splice(idx, 1);
      }
      this.lastBlockZ = z;
    }
  }

  // ------------------------------------------------------------------ frame
  /**
   * @param headZ  where the snake is
   * @param heat   0→1 difficulty, used for obstacle density
   * @param dt     seconds
   */
  update(dt, headZ, heat){
    this.t += dt;

    // Ground, road and sky ride along so they never run out.
    this.ground.position.z = headZ + 380;
    this.road.position.z = headZ + 380;
    this.sky.position.z = headZ;

    // --- build ahead ---
    while (this.nextDashZ < headZ + HORIZON){
      for (const x of [-1.7, 1.7]){
        const d = this.dashes.take();
        if (d) d.mesh.position.set(x, 0.02, this.nextDashZ);
      }
      this.nextDashZ += DASH_EVERY;
    }

    while (this.nextKerbZ < headZ + HORIZON){
      for (const s of [-1, 1]){
        const k = this.kerbs.take();
        if (k) k.mesh.position.set(s * (ROAD_W / 2 + 0.35), 0.1, this.nextKerbZ);
      }
      this.nextKerbZ += KERB_EVERY;
    }

    while (this.nextSceneZ < headZ + HORIZON){
      this._spawnScenery(this.nextSceneZ);
      this.nextSceneZ += SCENERY_EVERY;
    }

    while (this.nextGateZ < headZ + HORIZON){
      const q = this.onNeedQuestion();
      if (q) this._spawnGateRow(this.nextGateZ, q);
      this.nextGateZ += GATE_GAP;
    }

    while (this.nextFillZ < headZ + HORIZON){
      this._fill(this.nextFillZ, heat);
      this.nextFillZ += FILL_STEP;
    }

    // --- recycle behind ---
    const cut = headZ - BEHIND;
    this.dashes.each((d) => { if (d.mesh.position.z < cut) this.dashes.free(d); });
    this.kerbs.each((k) => { if (k.mesh.position.z < cut) this.kerbs.free(k); });
    this.scenery.each((s) => { if (s.mesh.position.z < cut) this.scenery.free(s); });
    this.blocks.each((b) => { if (b.mesh.position.z < cut) this.blocks.free(b); });

    // --- animate coins ---
    this.coins.each((c) => {
      if (c.taken > 0){
        // Collected: pop upward and shrink out rather than blinking away.
        c.taken += dt * 3.4;
        c.mesh.position.y += dt * 5;
        c.mesh.scale.setScalar(Math.max(0, 1 - c.taken));
        c.mesh.rotation.y += dt * 16;
        if (c.taken >= 1) this.coins.free(c);
        return;
      }
      if (c.mesh.position.z < cut){ this.coins.free(c); return; }
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = 1.05 + Math.sin(this.t * 3 + c.phase) * 0.16;
    });

    // --- gates fading out after they are answered ---
    for (const row of this.gateRows){
      if (!row.active) continue;
      if (row.resolved){
        row.fade += dt * 1.7;
        for (const g of row.gates){
          const s = Math.max(0, 1 - row.fade);
          g.group.scale.set(s, s, 1);
          g.pane.material.opacity = 0.3 * s;
        }
      }
      if (row.z < cut || row.fade > 1.2){
        row.active = false;
        for (const g of row.gates) g.group.visible = false;
      }
    }
  }

  // ------------------------------------------------------------------ tests
  /** The gate row the snake is about to cross, if it has not been answered. */
  pendingGate(headZ){
    for (const row of this.gateRows){
      if (row.active && !row.resolved && headZ >= row.z - 0.4) return row;
    }
    return null;
  }

  /** The question currently on the board, for the HUD. */
  currentQuestion(headZ){
    let best = null;
    for (const row of this.gateRows){
      if (!row.active || row.resolved || row.z < headZ) continue;
      if (!best || row.z < best.z) best = row;
    }
    return best;
  }

  /** Paint the outcome onto a row and start it fading. */
  resolveRow(row, chosenLane, correct){
    row.resolved = true;
    row.fade = 0;
    for (const g of row.gates){
      const isChosen = g.lane === chosenLane;
      const isRight = g.lane === row.q.correctLane;
      const col = isRight ? 0x3ddc84 : (isChosen ? 0xff4d5e : 0x9fb0c2);
      g.pane.material.color.setHex(col);
      g.pane.material.opacity = isChosen || isRight ? 0.62 : 0.16;
      for (const p of g.posts) p.material.color.setHex(col);
      g.top.material.color.setHex(col);
    }
    void correct;
  }

  /** Coins whose centre is within `r` of the mouth. Calls back per coin. */
  collectCoins(mouth, r, fn){
    const r2 = r * r;
    this.coins.each((c) => {
      if (c.taken > 0) return;
      const p = c.mesh.position;
      const dz = p.z - mouth.z;
      if (dz > r || dz < -r) return;
      const dx = p.x - mouth.x, dy = p.y - mouth.y;
      if (dx * dx + dy * dy + dz * dz > r2) return;
      c.taken = 0.001;
      fn(p);
    });
  }

  /** The roadblock the snake is inside, if any. */
  hitBlock(mouth, r){
    let hit = null;
    this.blocks.each((b) => {
      if (hit) return;
      const p = b.mesh.position;
      if (Math.abs(p.z - mouth.z) > r + 0.4) return;
      if (Math.abs(p.x - mouth.x) > 1.25 + r * 0.5) return;
      hit = b;
    });
    return hit;
  }

  removeBlock(b){ this.blocks.free(b); }
}
