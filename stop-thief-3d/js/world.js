// ---------- The world on screen ----------
// Loads a place, slides its street chunks along under the runner, and draws the wet-road
// mirror. `s` is always distance along the road; world z is -s.

import * as THREE from 'three';
import { PLACES, CH, buildPlace, signList } from './town.js';
import { signAtlas } from './textures.js';
import { uber, signMaterial, waterMaterial, fx } from './materials.js';
import { setBendShape, setBendOrigin, heading, slopeAt } from './bend.js';
import { rand } from './kit.js';

export class World {
  constructor(renderer, scene, sky, post) {
    this.r = renderer;
    this.scene = scene;
    this.sky = sky;
    this.post = post;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.street = new THREE.Group();
    this.root.add(this.street);
    this.main = uber();
    this.groundMat = uber({ ground: true });
    this.cache = {};
    this.live = new Map();
    this.halls = new Set();
    this.glowLights = [0, 1].map(() => {
      const l = new THREE.PointLight(0xffc080, 0, 16, 1.6);
      scene.add(l);
      return l;
    });
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.mirrorOn = true;
    this.ahead = 6;
    this.detailed = true;
    this.shade = 2;
    this.behind = 0;
    this.waterMesh = null;
  }

  async load(id, onStep) {
    if (this.id === id) return;
    this.clear();
    const P = PLACES[id];
    if (!this.cache[id]) {
      const built = await buildPlace(id, onStep, this.detailed);
      built.sign = signMaterial(signAtlas(signList(P)), P.signs[0][3] ? 2.6 : P.dusk > 0.7 ? 0.55 : 0);
      this.cache[id] = built;
    }
    // keep the last two places in memory; drop older ones
    this.order = (this.order || []).filter(x => x !== id);
    this.order.push(id);
    while (this.order.length > 2) {
      const old = this.order.shift(),
        c = this.cache[old];
      for (const v of [...c.chunks, c.hall]) for (const g of Object.values(v)) g?.dispose();
      c.sign.map.dispose();
      c.sign.dispose();
      delete this.cache[old];
    }
    this.id = id;
    this.P = P;
    this.set = this.cache[id];
    this.sky.apply(P);
    fx.uSnow.value = P.snow || 0;
    fx.uWet.value = P.wet || 0;
    fx.uGlow.value = P.glow ?? 1;
    fx.uRim.value.set(P.rim);
    fx.uRimK.value = P.rimK ?? 0.22;
    fx.uFill.value = P.fill ?? 0.1;
    this.scene.traverse(o => {
      if (o.isMesh && o.material?.isMeshStandardMaterial) o.material.envMapIntensity = P.env;
    });
    this.main.envMapIntensity = this.groundMat.envMapIntensity = P.env;
    this.env = P.env;
    const g = this.post.g,
      q = P.grade;
    g.expo.value = q.expo;
    g.sat.value = q.sat;
    g.con.value = q.con;
    g.bloomK.value = q.bloom;
    g.vig.value = q.vig;
    g.lift.value.set(q.lift);
    g.gain.value.set(q.gain);
    this.post.shaftAmt = q.shaft;
    if (q.shaftC) g.shaftC.value.set(q.shaftC);
    if (this.waterMesh) {
      this.root.remove(this.waterMesh);
      this.waterMesh = null;
    }
    if (P.water) {
      const w = new THREE.PlaneGeometry(260, 330, 26, 60);
      w.rotateX(-Math.PI / 2);
      this.waterMesh = new THREE.Mesh(w, waterMaterial(P.water));
      this.waterMesh.frustumCulled = false;
      this.root.add(this.waterMesh);
    }
  }
  /** Fix the bends of the road and where the "run through a building" chunks go. */
  layout(seed, halls = [], calm = 0) {
    const R = rand(seed * 31 + 7),
      k = 1 - calm;
    this.seed = seed;
    this.halls = new Set(halls);
    this.clear();
    setBendShape({
      a1: R.range(11, 16) * k,
      k1: R.range(0.018, 0.022),
      p1: R() * 6,
      a2: R.range(2, 4) * k,
      k2: R.range(0.045, 0.055),
      p2: R() * 6,
      h: this.P.flat || this.P.water ? 0.5 * k : R.range(1.6, 2.6) * k,
      hk: R.range(0.024, 0.03),
      hp: R() * 6,
      drop: 0.00016,
    });
  }
  clear() {
    for (const g of this.live.values()) this.street.remove(g);
    this.live.clear();
  }

  variant(i) {
    if (this.halls.has(i)) return this.set.hall;
    const n = this.set.chunks.length;
    return this.set.chunks[(((i * 7 + (this.seed || 0) * 3 + Math.floor(i / n)) % n) + n) % n];
  }
  /** Is there a stone archway over the road between here and `to`? They are in the third stretch of a street. */
  archAhead(from, to) {
    const z = this.P.arch;
    if (!z) return false;
    for (let i = Math.floor(from / CH); i <= Math.floor(to / CH); i++) if (this.variant(i) === this.set.chunks[2] && i * CH + z > from && i * CH + z < to) return true;
    return false;
  }
  chunk(i) {
    const v = this.variant(i),
      g = new THREE.Group();
    const add = (geo, mat, cast) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.castShadow = cast;
      g.add(m);
      return m;
    };
    g.v = v;
    g.body = add(v.lite, this.main, true);
    add(v.sign, this.set.sign, false);
    const gr = add(v.ground, this.groundMat, false);
    gr.isGround = true;
    g.position.z = -i * CH;
    g.isHall = this.halls.has(i);
    this.street.add(g);
    return g;
  }

  update(s, camS, dt) {
    const i0 = Math.floor(camS / CH) - this.behind,
      i1 = i0 + this.behind + this.ahead;
    for (const [i, g] of this.live)
      if (i < i0 || i > i1) {
        this.street.remove(g);
        this.live.delete(i);
      }
    for (let i = i0; i <= i1; i++) {
      if (!this.live.has(i)) this.live.set(i, this.chunk(i));
      const g = this.live.get(i),
        d = i - Math.floor(camS / CH);
      g.body.geometry = (this.detailed && d <= 1 && g.v.main) || g.v.lite;
      g.body.castShadow = d >= -1 && d <= this.shade;
    }
    setBendOrigin(s);
    this.head = heading(s);
    this.slope = slopeAt(s);
    if (this.waterMesh) this.waterMesh.position.set(-6.6 - 130, -1.25, -s - 110);
    // warm lamps inside halls, coloured spill outside at night
    const here = this.halls.has(Math.floor(s / CH));
    this.inHall = here;
    const c = this.id === 'neon' ? [0xff4fd8, 0x3affe0] : [0xffb060, 0xffc890];
    this.glowLights.forEach((l, k) => {
      const want = here ? 26 : this.P.dusk > 0.7 ? 9 : 0;
      l.intensity += (want - l.intensity) * Math.min(1, dt * 4);
      l.color.set(c[k]);
      l.position.set(k ? 3.8 : -3.8, 3.7, -s - (k ? 9 : 3));
    });
  }

  /** Draw the street upside-down into a texture the wet road can look up. */
  renderMirror(camera, hide = []) {
    const on = this.mirrorOn && (this.P?.wet || 0) > 0;
    fx.uReflOn.value = on ? 1 : 0;
    if (!on) return;
    const { r, scene, mirror } = this;
    const w = Math.max(2, this.post.w >> 1),
      h = Math.max(2, this.post.h >> 1);
    if (mirror.width !== w || mirror.height !== h) mirror.setSize(w, h);
    fx.uRes.value.set(this.post.w, this.post.h);
    const grounds = [];
    this.street.traverse(o => {
      if (o.isGround) {
        o.visible = false;
        grounds.push(o);
      }
    });
    for (const o of hide) o.visible = false;
    const sh = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    fx.uReflOn.value = 0;
    const wet = fx.uWet.value;
    const rx = fx.uRefl.value;
    fx.uRefl.value = null;
    scene.scale.y = -1;
    this.sky.dome.scale.y = -1;
    this.sky.skyline.scale.y = 1;
    scene.updateMatrixWorld(true);
    r.setRenderTarget(mirror);
    r.clear();
    r.render(scene, camera);
    scene.scale.y = 1;
    this.sky.dome.scale.y = 1;
    scene.updateMatrixWorld(true);
    for (const o of grounds) o.visible = true;
    for (const o of hide) o.visible = true;
    r.shadowMap.autoUpdate = sh;
    fx.uReflOn.value = 1;
    fx.uRefl.value = mirror.texture;
    fx.uWet.value = wet;
  }
}
