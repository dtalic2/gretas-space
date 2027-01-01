// ---------- Start-up, the frame loop and picture quality ----------

import * as THREE from 'three';
import './bend.js';
import { Sky } from './sky.js';
import { Post } from './post.js';
import { World } from './world.js';
import { Sprites, Debris, Air } from './fx.js';
import { spriteAtlas } from './textures.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { takeMugshots } from './mugs.js';
import { CROOKS } from './characters.js';
import { CASES, rankFor } from './cases.js';
import { load, store, totalStars } from './save.js';
import { initAudio, setSound, setMusic, playMusic, pauseAudio, sfx } from './audio.js';

// pixels = most pixels drawn per frame, before the browser scales the picture up
const TIERS = [
  { id: 'low', pixels: 0.55e6, ratio: 1.0, msaa: 2, ao: false, shafts: false, mirror: false, shadow: 1024, ahead: 3, detailed: false, shade: 1, air: 0.45, folk: 2 },
  { id: 'medium', pixels: 1.05e6, ratio: 1.5, msaa: 4, ao: false, shafts: true, mirror: false, shadow: 1536, ahead: 4, detailed: true, shade: 1, air: 0.8, folk: 3 },
  { id: 'high', pixels: 2.1e6, ratio: 2.0, msaa: 4, ao: true, shafts: true, mirror: true, shadow: 2048, ahead: 5, detailed: true, shade: 2, air: 1.0, folk: 5 },
];

const frame = () => new Promise(r => setTimeout(r, 0));

class App {
  constructor() {
    this.save = load();
    this.tier = 2;
    this.quality = TIERS[2];
    this.times = [];
  }

  async boot() {
    const canvas = document.getElementById('view');
    this.input = new Input(canvas);
    this.ui = new UI(this);
    this.ui.busy(true, 'Polishing the badge…');
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    } catch {
      document.getElementById('loadText').textContent = 'This browser can’t show 3D pictures. Try another one, or a newer phone or computer.';
      return;
    }
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.12, 460);
    await Promise.all(['40px "Lilita One"', '700 20px "Nunito"'].map(f => document.fonts.load(f).catch(() => {})));
    this.sky = new Sky(r, this.scene);
    this.post = new Post(r);
    this.world = new World(r, this.scene, this.sky, this.post);
    this.sprites = new Sprites(this.scene);
    this.debris = new Debris(this.scene);
    this.air = new Air(this.scene, spriteAtlas());
    this.store = () => store(this.save);
    this.setQuality(true);
    setSound(this.save.settings.sound);
    setMusic(this.save.settings.music);
    this.game = new Game(this);
    const at = Math.min(this.nextCase(), CASES.length - 1);
    this.menuCase = at;
    await this.game.prepare(at);
    this.ui.loading(0.8, 'Printing the wanted posters…');
    await frame();
    let n = 0;
    const shown = async () => {
      this.ui.loading(0.8 + 0.2 * (++n / 6));
      await frame();
    };
    this.ui.mug = await takeMugshots(r, this.post, this.scene.environment, this.save.gear, shown, [...Object.keys(CROOKS), `cop:${this.save.officer}`]);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.toMenu();
    this.last = performance.now();
    r.setAnimationLoop(t => this.tick(t));
    await frame();
    this.ui.busy(false);
    window.__ready = true;
    const wake = () => {
      const first = !this.woke;
      this.woke = true;
      initAudio();
      if (first && this.game.state === 'menu') playMusic(this.game.case.place, true);
    };
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake);
    this.input.on.pause = () => this.go(this.paused ? 'resume' : 'pause');
    this.input.on.blur = () => {
      if (this.game.state === 'run' && !this.paused) this.go('pause');
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.game.state === 'run') this.go('pause');
        pauseAudio(true);
      } else if (!this.paused) pauseAudio(false);
    });
    addEventListener('pointerdown', () => {
      if (this.game.state === 'intro' && this.game.t > 0.4) this.game.skip?.();
    });
    addEventListener('keydown', e => {
      if (this.game.state === 'intro' && this.game.t > 0.4 && ['Space', 'Enter', 'Escape'].includes(e.code)) this.game.skip?.();
    });
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      r.setAnimationLoop(null);
      this.ui.busy(true, 'The picture got lost. Reloading…');
      setTimeout(() => location.reload(), 1200);
    });
  }

  // ---------- picture quality ----------
  setQuality(first) {
    const s = this.save.settings.quality,
      forced = new URLSearchParams(location.search).get('q');
    const want = forced || s;
    this.auto = want === 'auto';
    if (this.auto) {
      if (first) {
        const small = matchMedia('(pointer:coarse)').matches,
          weak = (navigator.hardwareConcurrency || 4) <= 4;
        this.tier = small ? (weak ? 0 : 1) : 2;
      }
    } else
      this.tier = Math.max(
        0,
        TIERS.findIndex(t => t.id === want),
      );
    this.applyTier();
  }
  applyTier() {
    const q = (this.quality = TIERS[this.tier]);
    if (this.game) this.game.quality = q;
    Object.assign(this.post.opts, { msaa: q.msaa, ao: q.ao, shafts: q.shafts });
    this.world.mirrorOn = q.mirror;
    this.world.ahead = q.ahead;
    this.world.detailed = q.detailed;
    this.world.shade = q.shade;
    this.sky.setShadowSize(q.shadow);
    if (this.game?.case) this.game.setAir();
    this.resize();
    this.times.length = 0;
  }
  resize() {
    const w = innerWidth,
      h = innerHeight,
      q = this.quality;
    let k = Math.min(devicePixelRatio || 1, q.ratio);
    k = Math.min(k, Math.sqrt(q.pixels / (w * h)));
    this.renderer.setPixelRatio(1);
    const W = Math.max(2, Math.round(w * k)),
      H = Math.max(2, Math.round(h * k));
    this.renderer.setSize(W, H, false);
    this.post.size(W, H);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** On Auto, step down if frames are slow for a while, and back up once if they are very quick. */
  watch(ms) {
    if (!this.auto || document.hidden || ms > 1500) return;
    this.times.push(ms);
    this.spent = this.times.length === 1 ? ms : this.spent + ms;
    if (this.times.length < 110 && !(this.spent > 2500 && this.times.length >= 12)) return;
    const m = [...this.times].sort((a, b) => a - b)[this.times.length >> 1];
    this.times.length = 0;
    if (m > 23 && this.tier > 0) {
      this.tier--;
      this.noUp = true;
      this.applyTier();
    } else if (m < 9.5 && this.tier < 2 && !this.noUp) {
      this.tier++;
      this.applyTier();
    }
  }

  // ---------- frame ----------
  tick(now) {
    const ms = now - this.last;
    this.last = now;
    if (this.paused || this.hold) return;
    this.watch(ms);
    this.step(ms / 1000);
    this.draw();
  }
  step(dt) {
    this.game.update(Math.max(0.001, Math.min(dt, 0.1)));
  }
  draw() {
    const g = this.game,
      s = g.originS ?? g.p.s,
      cs = -this.camera.position.z;
    const dt = 0.016;
    this.fadeK = Math.min(1, (this.fadeK ?? 0) + 0.05);
    this.post.g.fade.value = this.fadeK;
    this.world.update(s, cs, dt);
    this.sky.update(this.camera.position, this.world.head, g.focus);
    this.air.update(this.camera.position, this.world.inHall);
    this.renderer.info.reset();
    this.world.renderMirror(this.camera, [this.sprites.mesh, this.air.mesh].filter(Boolean));
    this.post.render(this.scene, this.camera, this.sky.sdNow);
    this.ui.track();
  }

  // ---------- going places ----------
  unlocked(i) {
    return i === 0 || !!this.save.stars[CASES[i - 1].id];
  }
  nextCase() {
    const i = CASES.findIndex((c, k) => this.unlocked(k) && !this.save.stars[c.id]);
    return i >= 0 ? i : Math.floor(Math.random() * CASES.length);
  }
  persist() {
    store(this.save);
  }
  /** New clothes: rebuild the officer and throw away the old photographs. */
  async regear() {
    this.game.regear();
    this.persist();
    for (const id in this.ui.mug) if (id.startsWith('cop:')) delete this.ui.mug[id];
    await this.photos([this.save.officer]);
  }
  /** Photograph any officers who haven't been yet. */
  async photos(ids) {
    const need = ids.map(i => `cop:${i}`).filter(i => !this.ui.mug[i]);
    if (!need.length || this.hold) return;
    this.hold = true;
    Object.assign(this.ui.mug, await takeMugshots(this.renderer, this.post, this.scene.environment, this.save.gear, undefined, need));
    this.resize();
    this.last = performance.now();
    this.hold = false;
  }
  /** Play as somebody else. */
  pick(id) {
    if (this.hold || id === this.save.officer) return;
    this.save.officer = id;
    this.persist();
    this.game.swapOfficer();
    sfx.pop();
  }
  /** Step up to the officer to choose one, or back again. The plane and drone wait beside them. */
  look(on) {
    const g = this.game;
    if (g.state !== 'menu') return;
    if (on && !g.looking) {
      g.turn = g.cop.root.rotation.y;
      g.spin = 0;
    }
    if (!on && g.looking) g.cop.root.rotation.y = Math.atan2(Math.sin(g.turn), Math.cos(g.turn));
    g.looking = on;
    g.held = false;
    const up = innerHeight > innerWidth;
    if (on || this.save.settings.rides !== 'rings') g.park({ x: 2.15, s: g.p.s + 2.6, turn: 0.75, dx: up ? -1.15 : -1.9, dy: up ? 2.45 : 2.0, ds: g.p.s + 1.6 });
    else g.stopRides();
  }
  toMenu() {
    const g = this.game;
    g.reset();
    g.state = 'menu';
    g.camMode = 'menu';
    g.p.s = 40;
    g.originS = 40;
    g.menuX = 0;
    g.menuPose = 'salute';
    g.menuT = 2.2;
    g.cop.mouth('smile');
    g.cop.root.rotation.set(0, 0.12, 0);
    this.input.playing = false;
    this.ui.hud(false);
    this.ui.card(null);
    this.ui.stamp(null);
    this.ui.say(null);
    this.look(false);
    this.fadeK = 0;
    if (this.woke) playMusic(g.case.place, true);
    this.ui.show('title');
  }
  async start(i, patrol) {
    if (this.hold) return;
    this.hold = true;
    this.paused = false;
    initAudio();
    pauseAudio(false);
    const c = CASES[i],
      again = this.world.id === c.place;
    this.ui.show(null);
    this.ui.hud(false);
    if (!again) {
      this.ui.busy(true, 'Rushing to the scene…');
      await frame();
    }
    await this.game.prepare(i, patrol);
    if (!again) {
      this.warm();
      await frame();
    }
    this.rankBefore = rankFor(totalStars(this.save));
    this.menuCase = i;
    this.fadeK = 0;
    this.times.length = 0;
    this.game.intro();
    this.last = performance.now();
    this.ui.busy(false);
    this.hold = false;
  }
  /** Draw once with everything switched on so the first smash doesn't hitch. */
  warm() {
    const g = this.game;
    g.p.s = 6;
    g.camMode = 'chase';
    g.camera_(0.016, 0.016);
    this.sprites.add({ x: 0, y: 1, z: -10, life: 1 });
    this.debris.smash(0, -12, [1, 1, 1], [0xffffff], { n: 2 });
    this.debris.update(0.001);
    this.sprites.update(0.001);
    g.cuffMesh.count = 1;
    g.cuffMesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 1, -14));
    g.cuffMesh.instanceMatrix.needsUpdate = true;
    for (const m of [g.plane.root, g.drone.root, g.net, g.boatFor(g.crook.crookId).root]) {
      m.visible = true;
      m.position.set(0, 1, -14);
    }
    this.draw();
    g.cuffMesh.count = 0;
    g.stopRides();
    g.boatFor(g.crook.crookId).root.visible = false;
    this.sprites.clear();
    this.debris.clear();
    this.debris.update(0.001);
  }
  go(where, arg) {
    const g = this.game;
    if (g.looking && where !== 'officers') this.look(false);
    switch (where) {
      case 'play':
        this.start(this.nextCase());
        break;
      case 'case':
        this.start(arg);
        break;
      case 'again':
        this.start(this.menuCase, g.patrol);
        break;
      case 'patrol': {
        if (!this.save.stars.stan) {
          sfx.no();
          break;
        }
        const open = CASES.map((_, i) => i).filter(i => this.save.stars[CASES[i].id]);
        this.start(open[Math.floor(Math.random() * open.length)], true);
        break;
      }
      case 'title':
        this.paused = false;
        pauseAudio(false);
        this.back = null;
        if (g.state !== 'menu') this.toMenu();
        else this.ui.show('title');
        break;
      case 'board':
        this.paused = false;
        pauseAudio(false);
        if (g.state !== 'menu') this.toMenu();
        this.ui.show('board');
        break;
      case 'officers':
        if (g.state !== 'menu') this.toMenu();
        this.look(true);
        this.ui.show('officers');
        break;
      case 'options':
        this.back = this.paused ? 'pause' : 'title';
        this.ui.show('options');
        break;
      case 'back':
        if (!this.paused) this.look(false);
        this.ui.show(this.back || 'title');
        break;
      case 'pause':
        if (g.state === 'run' && !this.paused) {
          this.paused = true;
          pauseAudio(true);
          this.ui.show('pause');
        }
        break;
      case 'resume':
        if (this.paused && this.ui) {
          this.paused = false;
          pauseAudio(false);
          this.ui.show(null);
          this.input.clear();
          this.last = performance.now();
        }
        break;
    }
  }
}

const app = (window.__app = new App());
app.boot().catch(e => {
  console.error(e);
  document.getElementById('loadText').textContent = 'Something went wrong while loading. Please reload the page.';
});
