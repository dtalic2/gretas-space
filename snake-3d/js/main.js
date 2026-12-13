// ---------- Snake: the app ----------
//
// Four modes share one 3D scene:
//
//   menu   the AI plays behind the menu (it's also quietly teaching rivals)
//   play   you play
//   watch  the Sim Lab champion plays as you, in real time, for you to watch
//   over   you got eaten: the arena carries on and the camera follows your killer
//
// Sim Lab training runs between frames whenever you are not playing.

import { Scene3D, Preview } from './render.js';
import { World, progressOf } from './world.js';
import { GameState, RATE_WINDOW } from './state.js';
import { Trainer } from './trainer.js';
import { Sound } from './audio.js';
import { SKINS, skinById } from './skins.js';
import { defaultGenome } from './brain.js';
import { randomSeed } from './rng.js';
import * as UI from './ui.js';
import { ACHIEVEMENTS, rewardText } from './achievements.js';

/** What a game has won so far. Watching the AI uses an empty one. */
const newRun = (start) => ({ start, stars: 0, gems: 0, gold: 0, tails: 0, balls: 0, boss: 0, got: [], atWindow: null });
const NO_RUN = newRun(0);

/** A number of levels for a message: whole numbers as they are, others to one place. */
const fmtLv = (v) => String(Math.round(v * 10) / 10);

const $ = UI.$;

class App {
  constructor(){
    this.state = new GameState();
    this.state.load();
    this.sound = new Sound();
    this.sound.setEnabled(this.state.sound);
    this.scene = new Scene3D($('scene'));
    this.trainer = new Trainer(this.state.brain, this.state.pool);
    this.mode = 'menu';
    this.paused = false;
    this.world = null;
    this.watchSpeed = 1;
    this.screen = null;           // which overlay is open
    this.train = { auto: false, left: 0, running: false, gen: 0, frac: 0, note: '' };
    this.input = { mouse: null, mouseActive: false, mouseDown: false, keys: new Set(), touch: null, sprintBtn: false };
    this.hudT = 0; this.mapT = 0; this.saveT = 0;
    this.last = performance.now();
    this.shopTab = 'upgrades';
    this.thumbs = {};
    this.preview = null;
    this.selectedSkin = this.state.skin;
    this.bumpToastT = 0;

    this._wire();
    this._wireInput();
    this.toMenu();
    const sw = this.state.swappedOnLoad;
    if (sw){
      UI.toast(sw.coins
        ? `Gold coins are levels now! Your 🪙 ${UI.fmt(sw.coins)} saved coins became ⭐ ${UI.fmt(sw.stars)} star coins.`
        : 'Gold coins are levels now! Win achievements for star coins ⭐ and find gems 💎.', 'gold');
    }
    $('boot').classList.add('hidden');
    requestAnimationFrame((t) => this._frame(t));
  }

  // ================================================================ modes

  _newWorld(heroOpts){
    const w = new World({ seed: randomSeed(), pool: this.state.pool, learn: true });
    w.addHero(heroOpts);
    w.populate();
    this.world = w;
    this.scene.setWorld(w, this.state.skin);
    return w;
  }

  toMenu(){
    if (this.world && this.mode === 'play') this.world.finish();
    this.mode = 'menu';
    this.paused = false;
    this.trainer.paused = false;
    this._newWorld({ level: this.state.startLevel, speed: this.state.startSpeed, genome: this._champion(), name: 'AI' });
    this._hud(false);
    this._show('menu');
    this._menuText();
  }

  play(){
    this.sound.unlock();
    if (this.world && this.mode !== 'play') this.world.finish();
    this.mode = 'play';
    this.paused = false;
    this.trainer.paused = true;
    const w = this._newWorld({ level: this.state.startLevel, speed: this.state.startSpeed });
    this.run = newRun(this.state.startLevel);
    this._show(null);
    this._hud(true, false);
    UI.hudStats(w.hero, this.run);
    const touch = matchMedia('(pointer: coarse)').matches;
    this._hint(touch
      ? 'Drag anywhere to steer · hold ⚡ to sprint · bite tails, and eat green heads!'
      : 'Point with the mouse to steer · hold the mouse button or Space to sprint · bite tails, and eat green heads!', 7);
  }

  watch(){
    this.sound.unlock();
    if (this.world && this.mode === 'play') this.world.finish();
    this.mode = 'watch';
    this.paused = false;
    this.trainer.paused = true;
    this._newWorld({ level: this.state.startLevel, speed: this.state.startSpeed, genome: this._champion(), name: 'AI' });
    this._show(null);
    this._hud(true, true);
    $('aiGen').textContent = `Gen ${this.state.brain.generation || 0}`;
    this._hint('', 0);
  }

  _champion(){
    return { ...(this.state.brain.champion || defaultGenome()) };
  }

  _gameOver(killer){
    const w = this.world, h = w.hero;
    this.mode = 'over';
    this.trainer.paused = false;
    const seconds = w.time - h.born;
    const gained = this.run.atWindow ?? (progressOf(h) - this.run.start);
    this.state.recordRun({
      startLevel: this.run.start, peak: h.peak, gainedAtWindow: gained,
      seconds, curve: h.curve, kills: h.kills, stars: this.run.stars,
    });
    w.finish();
    this.state.save();
    this.sound.eaten();
    UI.flash('bad');
    this.killer = killer;

    $('overTitle').textContent = killer ? `Eaten by ${killer.name}!` : 'Eaten!';
    $('overSub').textContent = killer ? `A level ${killer.level} snake got your head.` : '';
    const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
    $('overStats').innerHTML = [
      ['Reached level', h.peak], ['Heads eaten', h.kills],
      ['Earned', this.run.stars || this.run.gems ? UI.money({ stars: this.run.stars, gems: this.run.gems }) : '⭐ 0'], ['Lasted', `${m}:${String(s).padStart(2, '0')}`],
    ].map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
    const won = this.run.got.map((id) => ACHIEVEMENTS.find((a) => a.id === id));
    $('overAch').innerHTML = won.length
      ? won.map((a) => `<span>${a.icon} ${a.name} · ${rewardText(a)}</span>`).join('')
      : '<span class="none">No achievements this game. See 🏆 Achievements for what to go for.</span>';
    const rate = gained / (RATE_WINDOW / 60);
    const b = this.state.brain;
    $('overAi').textContent = b.generation
      ? `You grew ${rate.toFixed(2)} levels a minute. The Sim Lab AI (gen ${b.generation}) grows ${(b.championFit || 0).toFixed(2)}. ${rate >= (b.championFit || 0) ? 'You are ahead of it, for now.' : 'It is ahead of you!'}`
      : `You grew ${rate.toFixed(2)} levels a minute. Open the Sim Lab to see if the AI can learn to grow faster than you.`;
    setTimeout(() => { if (this.mode === 'over') this._show('over'); }, 900);
    this._hud(false);
  }

  // ================================================================ loop

  _frame(now){
    requestAnimationFrame((t) => this._frame(t));
    let dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const w = this.world;

    if (w && !this.paused){
      if (this.mode === 'play') this._steerHero();
      const reps = this.mode === 'watch' ? this.watchSpeed : 1;
      for (let r = 0; r < reps; r++){
        // Two half steps when the frame was long, so fast snakes don't tunnel.
        if (dt > 1 / 40){ w.step(dt / 2); w.step(dt / 2); } else w.step(dt);
        this._events();
      }
    }

    const follow = this.mode === 'over' && this.killer && this.killer.alive ? this.killer : w && w.hero;
    this.scene.frame(this.paused ? 0 : dt * (this.mode === 'watch' ? this.watchSpeed : 1), {
      follow, mode: this.mode === 'menu' ? 'attract' : 'play',
    });

    // HUD.
    if ((this.mode === 'play' || this.mode === 'watch') && w){
      const h = w.hero;
      UI.sprintRing(h.stamina, h.boosting);
      this.hudT -= dt; this.mapT -= dt;
      if (this.hudT <= 0){
        this.hudT = 0.2;
        UI.hudStats(h, this.mode === 'play' ? this.run : NO_RUN);
        UI.leaders(w);
        if (this.mode === 'play') this._achievements();
      }
      if (this.mapT <= 0){ this.mapT = 0.1; UI.minimap(w); }
      if (this.mode === 'play' && this.run.atWindow === null && w.time - h.born >= RATE_WINDOW){
        this.run.atWindow = progressOf(h) - this.run.start;
      }
    }

    // Menu attract mode: the AI gets eaten, start it again quietly.
    if (this.mode === 'menu' && w && !w.hero.alive && w.time - w.hero.died > 2.5){
      this._newWorld({ level: this.state.startLevel, speed: this.state.startSpeed, genome: this._champion(), name: 'AI' });
    }

    // Shop preview.
    if (this.screen === 'shop' && this.shopTab === 'skins' && this.preview && !this.thumbJob){
      const cv = $('preview');
      this.preview.render(dt, cv.clientWidth, cv.clientHeight);
    }

    this.saveT += dt;
    if (this.saveT > 15){ this.saveT = 0; this.state.save(); }
  }

  _steerHero(){
    const w = this.world, h = w.hero;
    if (!h.alive) return;
    const inp = w.input, I = this.input, k = I.keys;
    inp.boost = I.mouseDown || I.sprintBtn || k.has(' ') || k.has('shift') || k.has('w') || k.has('arrowup');
    const left = k.has('a') || k.has('arrowleft'), right = k.has('d') || k.has('arrowright');
    if (I.touch && I.touch.moved){
      inp.angle = Math.atan2(I.touch.y - I.touch.y0, I.touch.x - I.touch.x0);
      inp.turn = 0;
    } else if (left || right){
      inp.angle = null;
      inp.turn = (right ? 1 : 0) - (left ? 1 : 0);
      I.mouseActive = false;
    } else if (I.mouseActive && I.mouse){
      const p = this.scene.groundAt(I.mouse.x, I.mouse.y);
      if (p && Math.hypot(p.x - h.x, p.z - h.z) > 1.2) inp.angle = Math.atan2(p.z - h.z, p.x - h.x);
      inp.turn = 0;
    } else {
      inp.angle = null; inp.turn = 0;
    }
  }

  _events(){
    const w = this.world;
    const ev = w.events;
    if (!ev.length) return;
    this.scene.effects(ev);
    const me = this.mode === 'play' || this.mode === 'watch';
    for (const e of ev){
      if (!me) continue;
      const play = this.mode === 'play';
      if (e.type === 'coin'){
        if (play) this.run.gold++;
        this.sound.coin();
        if (e.levelUp > 0) this._levelUp();
      } else if (e.type === 'gem'){
        if (play){
          this.run.gems++;
          this.state.earn({ gems: 1 });
        }
        this.sound.gem();
        UI.toast(play ? '💎 A gem! Spend it in the Shop.' : '💎 The AI found a gem.', 'gem');
      } else if (e.type === 'eat' && e.eater.hero){
        if (play && e.victim.boss) this.run.boss++;
        this.sound.chomp();
        UI.toast(`Got ${e.victim.name}'s head! Eat its snake balls: ${fmtLv(e.worth)} level${e.worth === 1 ? '' : 's'}`, 'good');
      } else if (e.type === 'bite' && e.eater.hero){
        if (play) this.run.tails++;
        this.sound.chomp();
        UI.toast(`+${fmtLv(e.take)} from ${e.victim.name}'s tail`, 'good');
        if (e.levelUp > 0) this._levelUp();
      } else if (e.type === 'bite' && e.victim.hero){
        this.sound.bitten();
        UI.toast(`${e.eater.name} bit ${fmtLv(e.take)} level${e.take === 1 ? '' : 's'} off your tail!`, 'bad');
        const el = $('hudLevel').parentElement;
        el.classList.remove('pop', 'drop'); void el.offsetWidth; el.classList.add('drop');
      } else if (e.type === 'ball' && e.s.hero){
        if (play) this.run.balls++;
        this.sound.ball();
        if (e.levelUp > 0) this._levelUp();
      } else if (e.type === 'bump' && (e.a.hero || e.b.hero)){
        this.sound.bump();
        const other = e.a.hero ? e.b : e.a;
        if (other.level > w.hero.level && w.time - this.bumpToastT > 3){
          this.bumpToastT = w.time;
          UI.toast(`Bounced off ${other.name} (Lv ${other.level}): too big!`);
        }
      } else if (e.type === 'heroDied'){
        if (this.mode === 'play') this._gameOver(e.by);
        else if (this.mode === 'watch'){
          UI.toast(`The AI was eaten by ${e.by.name} (Lv ${e.by.level}). Next game…`, 'bad');
          setTimeout(() => { if (this.mode === 'watch') this.watch(); }, 2200);
        }
      }
    }
    ev.length = 0;
    if (this.mode === 'play') this._achievements();
  }

  /** Any achievements just won this game? Pay them out. */
  _achievements(){
    const w = this.world, h = w.hero, r = this.run;
    if (!h || !h.alive) return;
    let top = true;
    for (const s of w.snakes){
      if (s.alive && !s.hero && (s.level > h.level || (s.level === h.level && s.xp > h.xp))){ top = false; break; }
    }
    const g = {
      level: h.peak, start: r.start, heads: h.kills, boss: r.boss, tails: r.tails, balls: r.balls,
      gold: r.gold, secs: w.time - h.born, top: top && h.level > r.start,
    };
    for (const a of ACHIEVEMENTS){
      if (r.got.includes(a.id) || !a.test(g)) continue;
      r.got.push(a.id);
      r.stars += a.stars;
      r.gems += a.gems || 0;
      this.state.win(a);
      this.sound.achievement();
      UI.toast(`🏆 ${a.name}! ${rewardText(a)}`, 'ach');
    }
  }

  /** Your level went up. Snake balls can do that several times a second,
   *  so the fanfare and the toast wait their turn; the HUD pops every time. */
  _levelUp(){
    const h = this.world.hero;
    const el = $('hudLevel').parentElement;
    el.classList.remove('pop', 'drop'); void el.offsetWidth; el.classList.add('pop');
    const now = performance.now();
    if (now - (this.levelToastAt || 0) < 700) return;
    this.levelToastAt = now;
    this.sound.levelUp();
    UI.toast(`Level ${h.level}!`, 'gold');
    UI.flash('good');
  }

  // ================================================================ ui

  _show(name){
    for (const id of ['menu', 'shop', 'ach', 'lab', 'over', 'paused', 'help']) $(id).classList.toggle('hidden', id !== name);
    this.screen = name;
    if (name === 'ach') UI.achievementList(this.state);
    if (name === 'menu') this._menuText();
    if (name === 'shop') this._openShop();
    if (name === 'lab') this._labRefresh();
  }

  _hud(on, ai = false){
    $('hud').classList.toggle('hidden', !on);
    $('aiBanner').classList.toggle('hidden', !ai);
    $('btnSprint').classList.toggle('hidden', ai);
    $('btnPause').classList.toggle('hidden', ai);
    if (!on) this._hint('', 0);
  }

  _hint(text, seconds){
    const el = $('hint');
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(this._hintTimer);
    if (text && seconds) this._hintTimer = setTimeout(() => { el.style.opacity = '0'; setTimeout(() => (el.textContent = ''), 700); }, seconds * 1000);
  }

  _menuText(){
    const s = this.state;
    $('menuStars').textContent = UI.fmt(s.stars);
    $('menuGems').textContent = UI.fmt(s.gems);
    $('menuLevel').textContent = s.startLevel;
    $('menuSpeed').textContent = s.startSpeed;
    const t = this.train;
    $('menuFoot').textContent = t.running
      ? `🧪 The Sim Lab is training: generation ${t.gen} (${Math.round(t.frac * 100)}%)`
      : s.brain.generation
        ? `Behind this menu, the AI (generation ${s.brain.generation}) is playing as you.`
        : 'Behind this menu, the AI is playing as you. Train it in the Sim Lab.';
  }

  _openShop(){
    UI.shopUpgrades(this.state);
    this._shopTab(this.shopTab);
  }

  _shopTab(tab){
    this.shopTab = tab;
    document.querySelectorAll('#shop .tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    document.querySelectorAll('#shop .tab-body').forEach((b) => b.classList.toggle('hidden', b.dataset.body !== tab));
    if (tab === 'skins'){
      if (!this.preview) this.preview = new Preview($('preview'));
      this._skinsRefresh();
      this._makeThumbs();
    } else {
      UI.shopUpgrades(this.state);
    }
  }

  _skinsRefresh(){
    UI.skinGrids(this.state, this.selectedSkin, this.thumbs, (id) => this._pickSkin(id));
    UI.skinInfo(this.state, skinById(this.selectedSkin));
    if (this.preview && !this.thumbJob) this.preview.show(skinById(this.selectedSkin));
  }

  _pickSkin(id){
    this.sound.click();
    this.selectedSkin = id;
    this._skinsRefresh();
  }

  /** Thumbnails are rendered once each, one per frame, then cached. */
  _makeThumbs(){
    const todo = SKINS.filter((s) => !this.thumbs[s.id]);
    if (!todo.length || this.thumbJob) return;
    this.thumbJob = true;
    const next = () => {
      const s = todo.shift();
      if (!s){
        this.thumbJob = false;
        this.preview.skinId = null;
        this.preview.show(skinById(this.selectedSkin));
        return;
      }
      this.thumbs[s.id] = this.preview.snapshot(s);
      UI.skinThumb(s.id, this.thumbs[s.id]);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }

  _skinAction(){
    const s = skinById(this.selectedSkin);
    if (this.state.owns(s.id)){
      this.state.wear(s.id);
      this.sound.click();
    } else if (this.state.buySkin(s.id)){
      this.sound.buy();
      UI.toast(`You got ${s.name}!`, 'gold');
    } else {
      this.sound.nope();
      return;
    }
    this._skinsRefresh();
    if (this.mode === 'menu') this.scene.setWorld(this.world, this.state.skin);
  }

  // ------------------------------------------------------------------ lab

  _labRefresh(){
    UI.labStats(this.state, this.trainer);
    this._labButtons();
    this._labProgress();
  }

  _labButtons(){
    const t = this.train;
    $('labOne').disabled = t.running;
    $('labTen').disabled = t.running;
    $('labAuto').disabled = t.running;
    $('labStop').disabled = !t.running;
  }

  _labProgress(){
    const t = this.train;
    $('labBar').style.width = t.running ? (t.frac * 100).toFixed(1) + '%' : '0%';
    $('labStatus').textContent = t.note || 'Ready.';
  }

  async _train(gens){
    if (this.train.running) return;
    const t = this.train;
    t.running = true;
    t.left = gens;
    this._labButtons();
    while (t.left > 0){
      t.gen = (this.state.brain.generation || 0) + 1;
      t.note = `Generation ${t.gen}: the AI is playing simulated games…`;
      const rec = await this.trainer.generation({
        level: this.state.startLevel, speed: this.state.startSpeed,
        onProgress: (f, tag) => {
          t.frac = f;
          t.note = `Generation ${t.gen}: testing ${tag === 'champion' ? 'the current champion' : tag === 'cross' ? 'a mix with the best rival' : 'a variation'} · ${Math.round(f * 100)}%`;
          if (this.screen === 'lab') this._labProgress();
          if (this.screen === 'menu') this._menuText();
        },
      });
      if (!rec){ t.note = 'Stopped.'; break; }
      this.state.save();
      t.note = rec.newChamp
        ? `Generation ${rec.gen}: a new champion! It grows ${rec.best.toFixed(2)} levels a minute.`
        : `Generation ${rec.gen}: the champion held on (${rec.best.toFixed(2)} levels a minute).`;
      if (this.screen === 'lab') this._labRefresh();
      if (!t.auto) t.left--;
    }
    t.running = false;
    t.auto = false;
    t.frac = 0;
    if (this.screen === 'lab') this._labRefresh();
    if (this.screen === 'menu') this._menuText();
  }

  // ================================================================ wiring

  _wire(){
    const on = (id, fn) => $(id).addEventListener('click', () => { this.sound.unlock(); fn(); });
    on('btnPlay', () => this.play());
    on('btnShop', () => this._show('shop'));
    on('btnLab', () => this._show('lab'));
    on('btnHelp', () => this._show('help'));
    on('btnAch', () => this._show('ach'));
    on('btnAgain', () => this.play());
    on('btnOverShop', () => { this.toMenu(); this._show('shop'); });
    on('btnOverMenu', () => this.toMenu());
    on('btnResume', () => this._pause(false));
    on('btnQuit', () => { this._pause(false); this.world.hero.alive = false; this._gameOver(null); });
    on('btnPause', () => this._pause(!this.paused));
    on('btnSound', () => this._toggleSound());
    on('btnStopWatch', () => this.toMenu());
    document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
      if (this.mode === 'over') this.toMenu(); else this._show('menu');
    }));
    document.querySelectorAll('#shop .tabs button').forEach((b) => b.addEventListener('click', () => this._shopTab(b.dataset.tab)));
    document.querySelectorAll('.ai-banner .speeds button').forEach((b) => b.addEventListener('click', () => {
      this.watchSpeed = +b.dataset.speed;
      document.querySelectorAll('.ai-banner .speeds button').forEach((x) => x.classList.toggle('on', x === b));
    }));

    on('buyLevel', () => {
      if (this.state.buyLevel()){ this.sound.buy(); UI.toast(`You now start on level ${this.state.startLevel}!`, 'gold'); }
      else this.sound.nope();
      UI.shopUpgrades(this.state);
    });
    on('buySpeed', () => {
      if (this.state.buySpeed()){ this.sound.buy(); UI.toast(`You now start at speed ${this.state.startSpeed}!`, 'gold'); }
      else this.sound.nope();
      UI.shopUpgrades(this.state);
    });
    on('sellLevel', () => {
      const r = this.state.sellLevel();
      if (r){ this.sound.sell(); UI.toast(`Ditched a level: ${UI.money(r)} back. You start on level ${this.state.startLevel}.`, 'gold'); }
      UI.shopUpgrades(this.state);
    });
    on('sellSpeed', () => {
      const r = this.state.sellSpeed();
      if (r){ this.sound.sell(); UI.toast(`Ditched a speed: ${UI.money(r)} back. You start at speed ${this.state.startSpeed}.`, 'gold'); }
      UI.shopUpgrades(this.state);
    });
    on('skinSell', () => {
      const s = skinById(this.selectedSkin);
      const r = this.state.sellSkin(s.id);
      if (!r) return;
      this.sound.sell();
      UI.toast(`Ditched ${s.name}: ${UI.money(r)} back`, 'gold');
      this._skinsRefresh();
      if (this.mode === 'menu') this.scene.setWorld(this.world, this.state.skin);
    });
    on('skinAction', () => this._skinAction());
    on('swapGem', () => {
      if (!this.state.swapGem()){ this.sound.nope(); return; }
      this.sound.sell();
      UI.toast('Swapped 1 💎 for ⭐ 25', 'gold');
      UI.shopUpgrades(this.state);
      if (this.shopTab === 'skins') this._skinsRefresh();
    });

    on('labOne', () => this._train(1));
    on('labTen', () => this._train(10));
    on('labAuto', () => { this.train.auto = true; this._train(1); });
    on('labStop', () => { this.train.auto = false; this.train.left = 0; this.trainer.stop(); });
    on('labWatch', () => this.watch());
    $('labTeach').addEventListener('change', (e) => { this.state.brain.teachRivals = e.target.checked; this.state.save(); });
    on('labReset', () => {
      if (this.train.running) return;
      if (!confirm('Forget everything the AI and the rival snakes have learned?')) return;
      this.trainer.reset();
      this.state.pool.reset();
      this.state.save();
      this.train.note = 'Everything forgotten. Back to a beginner brain.';
      this._labRefresh();
    });
  }

  _pause(p){
    if (this.mode !== 'play') return;
    this.paused = p;
    this._show(p ? 'paused' : null);
  }

  _toggleSound(){
    this.state.sound = !this.state.sound;
    this.sound.setEnabled(this.state.sound);
    $('btnSound').textContent = this.state.sound ? '🔊' : '🔇';
    this.state.save();
  }

  _wireInput(){
    const I = this.input;
    const canvas = $('scene');
    $('btnSound').textContent = this.state.sound ? '🔊' : '🔇';

    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse'){
        I.mouse = { x: e.clientX, y: e.clientY };
        I.mouseActive = true;
      } else if (I.touch && e.pointerId === I.touch.id){
        I.touch.x = e.clientX; I.touch.y = e.clientY;
        if (Math.hypot(I.touch.x - I.touch.x0, I.touch.y - I.touch.y0) > 12) I.touch.moved = true;
        // Let the joystick centre trail the finger so turning back is quick.
        const d = Math.hypot(I.touch.x - I.touch.x0, I.touch.y - I.touch.y0);
        if (d > 70){
          I.touch.x0 = I.touch.x - (I.touch.x - I.touch.x0) * 70 / d;
          I.touch.y0 = I.touch.y - (I.touch.y - I.touch.y0) * 70 / d;
        }
      }
    });
    canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (e.pointerType === 'mouse'){ I.mouseDown = true; I.mouseActive = true; I.mouse = { x: e.clientX, y: e.clientY }; }
      else if (!I.touch) I.touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
    });
    const up = (e) => {
      if (e.pointerType === 'mouse') I.mouseDown = false;
      else if (I.touch && e.pointerId === I.touch.id) I.touch = null;
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('blur', () => { I.keys.clear(); I.mouseDown = false; I.sprintBtn = false; });

    const sb = $('btnSprint');
    sb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); I.sprintBtn = true; this.sound.unlock(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) sb.addEventListener(ev, () => { I.sprintBtn = false; });

    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
      if (k === 'p' || k === 'escape'){
        if (this.mode === 'play') this._pause(!this.paused);
        else if (this.screen && this.screen !== 'menu' && this.screen !== 'over' && this.mode === 'menu') this._show('menu');
        return;
      }
      if (k === 'm'){ this._toggleSound(); return; }
      if (k === 'enter' && (this.screen === 'menu' || this.screen === 'over')){ this.play(); return; }
      I.keys.add(k);
    });
    addEventListener('keyup', (e) => I.keys.delete(e.key.toLowerCase()));
    addEventListener('contextmenu', (e) => { if (this.mode === 'play') e.preventDefault(); });
  }
}

try {
  window.app = new App();
} catch (err){
  $('bootMsg').textContent = 'Could not start 3D: ' + err.message;
  throw err;
}
