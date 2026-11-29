// ---------- The snake ----------
//
// The look this is chasing is Snake Clash: a chunky rope of glossy beads that
// pours along behind the head rather than a rigid chain of boxes. Three things
// do the work.
//
//  1. Follow-the-leader by arc length. The head records where it has been and
//     each bead is *sampled* off that trail at a fixed distance behind, so the
//     body traces the exact path the head took — a lane change ripples down the
//     body a bead at a time instead of the whole snake sliding sideways.
//
//  2. A travelling wave on top. Sampling alone gives a dead-straight snake on a
//     straight road, so every bead gets a lateral and vertical offset from one
//     sine wave whose phase runs down the length. That is the slither, and its
//     amplitude rises with speed, so a fast snake writhes and a stopped one
//     barely breathes.
//
//  3. Taper and pop. Beads shrink toward the tail, and a new one springs in with
//     an overshoot instead of appearing at full size, which is what makes eating
//     feel like it did something.
//
// Beads are ordinary meshes sharing one geometry. At the ~110 the game caps out
// at that is a nothing of a draw cost, and it buys per-bead colour and scale,
// which instancing would make fiddly.

import * as THREE from 'three';
import { skinById } from './skins.js';

const MAX_BEADS = 110;         // rendered beads; `length` can exceed this
// Spacing is set relative to bead radius on purpose. At much below 1.0 the
// spheres swallow each other and the snake renders as one smooth green tube;
// around 1.0 each bead keeps a visible crown and the body reads as segments,
// which is the whole look.
const SPACING = 0.75;          // arc length between bead centres
const HEAD_GAP = 0.98;         // arc length from head to the first bead
const START_LEN = 6;

const HEAD_R = 0.95;
const BODY_R = 0.72;           // radius of the first bead
const TAIL_R = 0.30;           // radius of the last one

const easeOutBack = (p) => {
  const c = 2.4;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};

export class Snake {
  constructor(scene, skinId){
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.beadGeo = new THREE.SphereGeometry(1, 18, 14);

    // ---------------------------------------------------------------- head
    this.head = new THREE.Group();
    this.group.add(this.head);

    this.headMat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.02 });
    this.headMesh = new THREE.Mesh(this.beadGeo, this.headMat);
    this.headMesh.scale.set(HEAD_R * 1.06, HEAD_R * 0.94, HEAD_R * 1.16);
    this.headMesh.castShadow = true;
    this.head.add(this.headMesh);

    // Eyes ride high on the skull and lean forward, because the camera sits
    // behind and above — anything on the face would never be seen.
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const black = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.2 });
    const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // The head is an ellipsoid roughly 1.0 × 0.89 × 1.10, and an eye whose
    // centre sits inside that is an eye you never see — the first cut had them
    // at y 0.58 and they were completely swallowed. These sit *on* the surface
    // of the skull and up top, where the chase camera is looking down at them.
    this.eyes = [];
    for (const s of [-1, 1]){
      const eye = new THREE.Group();
      eye.position.set(s * 0.40, 0.72, 0.50);

      const ball = new THREE.Mesh(this.beadGeo, white);
      ball.scale.setScalar(0.40);
      eye.add(ball);

      const pupil = new THREE.Mesh(this.beadGeo, black);
      pupil.scale.set(0.22, 0.24, 0.22);
      pupil.position.set(s * 0.05, 0.04, 0.27);
      eye.add(pupil);

      const hi = new THREE.Mesh(this.beadGeo, shine);
      hi.scale.setScalar(0.09);
      hi.position.set(s * 0.02, 0.17, 0.33);
      eye.add(hi);

      this.head.add(eye);
      this.eyes.push({ group: eye, ball, pupil, hi });
    }

    // Brows sit just above the eyes and tilt down when you get an answer wrong.
    this.brows = [];
    const browMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
    this.browMat = browMat;
    for (const s of [-1, 1]){
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.12), browMat);
      b.position.set(s * 0.42, 1.02, 0.56);
      this.head.add(b);
      this.brows.push(b);
    }

    // Mouth: a squashed dark sphere tucked under the snout.
    this.mouth = new THREE.Mesh(this.beadGeo, new THREE.MeshStandardMaterial({
      color: 0x5a1420, roughness: 0.6,
    }));
    this.mouth.scale.set(0.30, 0.13, 0.20);
    this.mouth.position.set(0, -0.20, 0.82);
    this.head.add(this.mouth);

    // Forked tongue — parked inside the head, flicked out on a timer.
    this.tongue = new THREE.Group();
    const tMat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.45 });
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.42), tMat);
    stem.position.z = 0.21;
    this.tongue.add(stem);
    for (const s of [-1, 1]){
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.22), tMat);
      fork.position.set(s * 0.07, 0, 0.50);
      fork.rotation.y = -s * 0.42;
      this.tongue.add(fork);
    }
    this.tongue.position.set(0, -0.20, 0.80);
    this.head.add(this.tongue);

    // ---------------------------------------------------------------- body
    this.beads = [];
    for (let i = 0; i < MAX_BEADS; i++){
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.02 });
      const m = new THREE.Mesh(this.beadGeo, mat);
      m.castShadow = true;
      m.visible = false;
      this.group.add(m);
      this.beads.push({ mesh: m, mat, pop: 1 });
    }

    // Debris from a crash: beads that have been knocked off and are tumbling.
    this.debris = [];
    for (let i = 0; i < 26; i++){
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.4 });
      const m = new THREE.Mesh(this.beadGeo, mat);
      m.visible = false;
      scene.add(m);
      this.debris.push({ mesh: m, mat, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, r: 0.4 });
    }

    this.setSkin(skinId);
    this.reset();
  }

  // ------------------------------------------------------------------ setup
  reset(x = 0, z = 0){
    this.pos = new THREE.Vector3(x, HEAD_R, z);
    this.dir = new THREE.Vector3(0, 0, 1);
    this.length = START_LEN;      // what the player has earned
    this.shown = START_LEN;       // what has actually sprung into place
    this.t = 0;
    this.bank = 0;                // visual roll into a turn
    this.flinch = 0;              // 0→1, angry brows after a mistake
    this.tongueT = 1.2;

    // Prime the trail with a straight run behind the spawn point so the body
    // has something to sit on for its first frame.
    this.trail = [];
    for (let i = 0; i < 240; i++){
      this.trail.push({ p: new THREE.Vector3(x, HEAD_R, z - i * 0.25), d: i * 0.25 });
    }
    for (const b of this.beads){ b.mesh.visible = false; b.pop = 1; }
    for (const d of this.debris) { d.mesh.visible = false; d.life = 0; }
  }

  setSkin(id){
    this.skin = skinById(id);
    this.applyColours();
  }

  /** Per-bead colour from the skin's pattern. Cheap enough to redo on a change. */
  applyColours(){
    const body = new THREE.Color(this.skin.body);
    const band = new THREE.Color(this.skin.band);
    this.headMat.color.copy(body);
    this.browMat.color.copy(band);

    for (let i = 0; i < this.beads.length; i++){
      const f = i / (this.beads.length - 1);
      const c = this.beads[i].mat.color;
      switch (this.skin.pattern){
        case 'rings':
          c.copy(i % 3 === 2 ? band : body);
          break;
        case 'split':
          c.copy(i % 2 === 0 ? body : band);
          break;
        case 'fade':
          c.copy(body).lerp(band, f);
          break;
        case 'rainbow':
          c.setHSL((f * 0.85) % 1, 0.72, 0.56);
          break;
        default:
          // Even a one-colour snake gets a touch of alternation. Without it the
          // beads light identically and a plain skin flattens into a smooth
          // green sausage, which is the one thing this body is not meant to be.
          c.copy(body);
          if (i % 2) c.multiplyScalar(0.9);
      }
    }
  }

  // ------------------------------------------------------------------ growth
  grow(n = 1){ this.length += n; }

  /** Knock `n` beads off the tail. Returns how many actually came off. */
  shed(n){
    const lost = Math.min(n, Math.max(0, this.length - 3));
    if (lost <= 0) return 0;

    // Throw a few of them for show — one piece of debris per two lost beads
    // reads as a spray without filling the screen on a big hit.
    let thrown = 0;
    for (const d of this.debris){
      if (thrown >= Math.min(10, Math.ceil(lost / 2))) break;
      if (d.life > 0) continue;
      const idx = Math.min(this.beads.length - 1, Math.floor(this.shown) - 1 - thrown * 2);
      const src = idx >= 0 ? this.beads[idx].mesh : this.headMesh;
      d.mesh.position.copy(src.getWorldPosition(new THREE.Vector3()));
      d.mat.color.copy(this.beads[Math.max(0, idx)].mat.color);
      d.r = 0.42;
      d.mesh.scale.setScalar(d.r);
      d.vel.set((Math.random() - 0.5) * 9, 5 + Math.random() * 5, -3 - Math.random() * 6);
      d.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      d.life = 1.1;
      d.mesh.visible = true;
      thrown++;
    }

    this.length -= lost;
    this.shown = Math.min(this.shown, this.length);
    return lost;
  }

  flinchNow(){ this.flinch = 1; }

  // ------------------------------------------------------------------ frame
  /**
   * @param dt      seconds
   * @param speed   forward units per second
   * @param targetX lane centre to steer toward
   * @param alive   false freezes forward motion but keeps the body settling
   */
  update(dt, speed, targetX, alive = true){
    this.t += dt;

    // --- head motion -------------------------------------------------------
    const forward = alive ? speed * dt : 0;
    // Lane changes are a spring, not a snap: fast enough to dodge, slow enough
    // that the body visibly whips through the turn behind you.
    const dx = targetX - this.pos.x;
    const lateral = THREE.MathUtils.clamp(dx * 9.5, -18, 18) * dt;
    this.pos.x += lateral;
    this.pos.z += forward;

    const turn = dt > 0 ? lateral / dt : 0;
    this.bank += (THREE.MathUtils.clamp(-turn * 0.055, -0.42, 0.42) - this.bank) * Math.min(1, dt * 8);

    // --- trail -------------------------------------------------------------
    const head = this.trail[0];
    const step = head.p.distanceTo(this.pos);
    if (step > 0.012){
      this.trail.unshift({ p: this.pos.clone(), d: 0 });
      let acc = 0;
      for (let i = 1; i < this.trail.length; i++){
        acc += this.trail[i].p.distanceTo(this.trail[i - 1].p);
        this.trail[i].d = acc;
      }
      const needed = HEAD_GAP + MAX_BEADS * SPACING + 4;
      while (this.trail.length > 8 && this.trail[this.trail.length - 1].d > needed) this.trail.pop();
    }

    // --- head pose ---------------------------------------------------------
    this.dir.set(this.pos.x - this.trail[Math.min(3, this.trail.length - 1)].p.x, 0,
      this.pos.z - this.trail[Math.min(3, this.trail.length - 1)].p.z);
    if (this.dir.lengthSq() < 1e-6) this.dir.set(0, 0, 1);
    this.dir.normalize();

    const wave = Math.sin(this.t * 7.5) * (0.16 + Math.min(0.5, speed * 0.011));
    this.head.position.copy(this.pos);
    this.head.position.y = HEAD_R + Math.abs(Math.sin(this.t * 7.5)) * 0.11;
    this.head.rotation.set(0, Math.atan2(this.dir.x, this.dir.z) + wave * 0.22, this.bank);

    // Eyes glance toward the turn, and squeeze shut on a blink.
    const blink = Math.sin(this.t * 0.9) > 0.977 ? 0.12 : 1;
    for (let i = 0; i < this.eyes.length; i++){
      const e = this.eyes[i];
      e.ball.scale.set(0.40, 0.40 * blink, 0.40);
      e.pupil.visible = blink > 0.5;
      e.hi.visible = blink > 0.5;
      e.pupil.position.x = (i === 0 ? -1 : 1) * 0.06 + THREE.MathUtils.clamp(dx * 0.05, -0.09, 0.09);
    }

    this.flinch = Math.max(0, this.flinch - dt * 1.2);
    for (let i = 0; i < this.brows.length; i++){
      const s = i === 0 ? -1 : 1;
      this.brows[i].rotation.z = s * (0.15 + this.flinch * 0.7);
      this.brows[i].position.y = 1.02 - this.flinch * 0.14;
    }

    // Tongue flicks out every second or so, quicker when moving quickly.
    this.tongueT -= dt * (1 + speed * 0.03);
    let out = 0;
    if (this.tongueT < 0){
      const p = -this.tongueT / 0.28;
      out = p < 1 ? Math.sin(p * Math.PI) : 0;
      if (p >= 1) this.tongueT = 0.8 + Math.random() * 1.4;
    }
    this.tongue.scale.set(1, 1, 0.15 + out * 1.5);
    this.tongue.visible = out > 0.02;

    // --- body --------------------------------------------------------------
    // Beads spring in one at a time so a coin trail visibly lengthens you.
    if (this.shown < this.length) this.shown = Math.min(this.length, this.shown + dt * 14);
    const visible = Math.min(MAX_BEADS, Math.floor(this.shown));

    const amp = 0.30 + Math.min(0.55, speed * 0.016);
    const tmp = new THREE.Vector3();

    for (let i = 0; i < MAX_BEADS; i++){
      const b = this.beads[i];
      if (i >= visible){
        if (b.mesh.visible){ b.mesh.visible = false; b.pop = 0; }
        continue;
      }
      if (!b.mesh.visible){ b.mesh.visible = true; b.pop = 0; }
      b.pop = Math.min(1, b.pop + dt * 5.5);

      const at = HEAD_GAP + i * SPACING;
      this._sample(at, tmp);

      // The travelling wave. Phase runs down the body, so the whole snake
      // ripples from head to tail rather than swinging as one piece.
      const ph = this.t * 7.5 - i * 0.52;
      const taper = Math.min(1, (i + 1) / 5);           // head end stays calm
      const side = Math.sin(ph) * amp * taper;
      const lift = Math.abs(Math.cos(ph)) * 0.09 * taper;

      // Perpendicular to travel, in the ground plane.
      const px = -this.dir.z, pz = this.dir.x;
      b.mesh.position.set(tmp.x + px * side, tmp.y + lift, tmp.z + pz * side);

      const f = i / (MAX_BEADS - 1);
      const r = BODY_R + (TAIL_R - BODY_R) * Math.pow(f, 0.72);
      b.mesh.scale.setScalar(r * easeOutBack(b.pop));
    }

    // --- debris ------------------------------------------------------------
    for (const d of this.debris){
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vel.y -= 22 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      if (d.mesh.position.y < d.r){        // one bounce, then it settles
        d.mesh.position.y = d.r;
        d.vel.y = Math.abs(d.vel.y) * 0.42;
        d.vel.x *= 0.7; d.vel.z *= 0.7;
      }
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.scale.setScalar(d.r * Math.max(0, Math.min(1, d.life * 1.6)));
      if (d.life <= 0) d.mesh.visible = false;
    }

    if (this.skin.pattern === 'rainbow'){
      for (let i = 0; i < MAX_BEADS; i++){
        this.beads[i].mat.color.setHSL(((i / 26) + this.t * 0.22) % 1, 0.72, 0.56);
      }
    }
  }

  /** Position on the trail `dist` behind the head, written into `out`. */
  _sample(dist, out){
    const tr = this.trail;
    for (let i = 1; i < tr.length; i++){
      if (tr[i].d >= dist){
        const a = tr[i - 1], b = tr[i];
        const span = b.d - a.d;
        const k = span > 1e-5 ? (dist - a.d) / span : 0;
        return out.copy(a.p).lerp(b.p, k);
      }
    }
    return out.copy(tr[tr.length - 1].p);
  }

  // ------------------------------------------------------------------ queries
  get headPosition(){ return this.pos; }

  /** Where the mouth actually is, for pickups — slightly ahead of the centre. */
  mouthPosition(out = new THREE.Vector3()){
    return out.copy(this.pos).addScaledVector(this.dir, 0.8);
  }
}

export { HEAD_R, MAX_BEADS };
