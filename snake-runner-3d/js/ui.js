// ---------- Everything on the glass ----------
//
// The DOM does the screen; the canvas only ever draws the world. Keeping them
// apart means the readable parts — the question, the numbers, the buttons — are
// real text at device resolution instead of textures, which matters a lot on a
// phone, and it keeps the render loop free of layout work.
//
// The one rule here: this file never decides anything. It is handed values and
// callbacks and does as it is told, so the game rules all live in main.js.

import { SKINS } from './skins.js';
import { TABLES } from './mathq.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor(){
    this.el = {
      boot: $('boot'), bootBar: $('bootBar'), bootMsg: $('bootMsg'),
      hud: $('hud'),
      score: $('score'), coins: $('coins'), best: $('best'),
      hearts: $('hearts'), length: $('length'), streak: $('streak'),
      question: $('question'), qText: $('qText'), qBar: $('qBar'),
      toasts: $('toasts'), pops: $('pops'), flash: $('flash'),
      controls: $('controls'), btnL: $('btnL'), btnR: $('btnR'),
      btnPause: $('btnPause'), btnSound: $('btnSound'),
      start: $('start'), startBest: $('startBest'), startCoins: $('startCoins'),
      tableGrid: $('tableGrid'), btnPlay: $('btnPlay'),
      btnSkins: $('btnSkins'), btnHelp: $('btnHelp'),
      over: $('over'), overTitle: $('overTitle'), overStats: $('overStats'),
      overNew: $('overNew'), btnAgain: $('btnAgain'), btnMenu: $('btnMenu'),
      skins: $('skins'), skinGrid: $('skinGrid'), skinsClose: $('skinsClose'),
      skinNote: $('skinNote'),
      help: $('help'), helpClose: $('helpClose'),
      paused: $('paused'), btnResume: $('btnResume'), btnQuit: $('btnQuit'),
    };

    this.popPool = [];
    for (let i = 0; i < 22; i++){
      const d = document.createElement('div');
      d.className = 'pop';
      d.style.opacity = '0';
      this.el.pops.appendChild(d);
      this.popPool.push({ el: d, t: 0 });
    }
  }

  // ------------------------------------------------------------------ boot
  boot(p, msg){
    this.el.bootBar.style.width = `${Math.round(p * 100)}%`;
    if (msg) this.el.bootMsg.textContent = msg;
  }

  hideBoot(){ this.el.boot.classList.add('hidden'); }
  showHud(){ this.el.hud.classList.remove('hidden'); }

  // ------------------------------------------------------------------ hud
  /** Called every frame with the live run. */
  hud(run, state){
    this.el.score.textContent = run.score;
    this.el.coins.textContent = run.coins;
    this.el.best.textContent = Math.max(state.best, run.score);
    this.el.length.textContent = run.length;

    let h = '';
    for (let i = 0; i < run.maxHearts; i++){
      h += `<i class="${i < run.hearts ? '' : 'gone'}">${i < run.hearts ? '❤️' : '🖤'}</i>`;
    }
    this.el.hearts.innerHTML = h;

    this.el.streak.classList.toggle('on', run.streak >= 3);
    this.el.streak.textContent = run.streak >= 3 ? `🔥 ${run.streak} in a row` : '';
  }

  /**
   * The question board. `progress` runs 1→0 as the gates approach, so the bar
   * is a distance meter, not a timer — it moves with the snake.
   */
  question(text, progress){
    if (!text){ this.el.question.classList.add('hidden'); return; }
    this.el.question.classList.remove('hidden');
    if (this.el.qText.textContent !== text) this.el.qText.textContent = text;
    this.el.qBar.style.width = `${Math.max(0, Math.min(1, progress)) * 100}%`;
    this.el.qBar.classList.toggle('urgent', progress < 0.28);
  }

  // ------------------------------------------------------------------ feedback
  toast(msg, kind = ''){
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = msg;
    this.el.toasts.appendChild(d);
    setTimeout(() => d.classList.add('go'), 20);
    setTimeout(() => d.remove(), 2200);
  }

  /** Floating text at screen coordinates — used for coin and answer pickups. */
  pop(text, x, y, kind = ''){
    const slot = this.popPool.find((p) => p.t <= 0) || this.popPool[0];
    slot.t = 1;
    slot.el.textContent = text;
    slot.el.className = `pop ${kind}`;
    slot.el.style.left = `${x}px`;
    slot.el.style.top = `${y}px`;
    slot.el.style.opacity = '1';
    slot.el.style.transform = 'translate(-50%,-50%) scale(1.15)';
    requestAnimationFrame(() => {
      slot.el.style.transition = 'transform .7s cubic-bezier(.2,.8,.3,1), opacity .7s ease';
      slot.el.style.transform = 'translate(-50%,-160%) scale(1)';
      slot.el.style.opacity = '0';
    });
    setTimeout(() => { slot.t = 0; slot.el.style.transition = 'none'; }, 720);
  }

  /** Full-screen tint: green for right, red for a hit. */
  flash(kind){
    const f = this.el.flash;
    f.className = kind;
    f.style.opacity = '0.5';
    requestAnimationFrame(() => {
      f.style.opacity = '0';
    });
  }

  // ------------------------------------------------------------------ screens
  showStart(state, onPlay){
    this.el.startBest.textContent = state.best;
    this.el.startCoins.textContent = state.coins;
    this.renderTables(state);
    this.el.start.classList.remove('hidden');
    this._onPlay = onPlay;
  }

  hideStart(){ this.el.start.classList.add('hidden'); }

  renderTables(state){
    this.el.tableGrid.innerHTML = TABLES.map((t) => {
      const on = state.tables.includes(t);
      return `<button class="tbl ${on ? 'on' : ''}" data-t="${t}">${t}<small>×</small></button>`;
    }).join('');
  }

  bindTables(state, audio){
    this.el.tableGrid.addEventListener('click', (e) => {
      const b = e.target.closest('.tbl');
      if (!b) return;
      const t = Number(b.dataset.t);
      if (state.tables.length === 1 && state.tables.includes(t)){
        audio.deny();
        this.toast('Keep at least one table', 'bad');
        return;
      }
      audio.ui();
      state.toggleTable(t);
      this.renderTables(state);
    });
  }

  showOver(run, state, fresh, isBest){
    this.el.overTitle.textContent = isBest ? 'New best!' : 'Run over';
    const acc = run.correct + run.wrong > 0
      ? Math.round((run.correct / (run.correct + run.wrong)) * 100) : 0;

    this.el.overStats.innerHTML = `
      <div class="stat big"><span>Score</span><b>${run.score}</b></div>
      <div class="stat"><span>🪙 Coins banked</span><b>${run.coins}</b></div>
      <div class="stat"><span>Longest</span><b>${run.length} beads</b></div>
      <div class="stat"><span>Answers right</span><b>${run.correct} of ${run.correct + run.wrong} · ${acc}%</b></div>
      <div class="stat"><span>Best ever</span><b>${state.best}</b></div>
    `;

    this.el.overNew.innerHTML = fresh.length
      ? `<div class="unlock">🎉 Unlocked <b>${fresh.map((s) => s.name).join('</b>, <b>')}</b></div>`
      : '';

    this.el.over.classList.remove('hidden');
  }

  hideOver(){ this.el.over.classList.add('hidden'); }

  showSkins(state, onWear){
    this.renderSkins(state);
    this.el.skins.classList.remove('hidden');
    this._onWear = onWear;
  }

  renderSkins(state){
    const next = SKINS.find((s) => state.lifetime < s.at);
    this.el.skinNote.textContent = next
      ? `Next: ${next.name} at ${next.at.toLocaleString()} coins earned — you have ${state.lifetime.toLocaleString()}.`
      : 'Every skin unlocked. Nice going.';

    this.el.skinGrid.innerHTML = SKINS.map((s) => {
      const owned = state.owned.includes(s.id);
      const worn = state.skin === s.id;
      const body = `#${s.body.toString(16).padStart(6, '0')}`;
      const band = `#${s.band.toString(16).padStart(6, '0')}`;
      const swatch = s.pattern === 'rainbow'
        ? 'linear-gradient(90deg,#ff5d5d,#ffc531,#3ddc84,#59c7ff,#a964f7)'
        : `linear-gradient(135deg, ${body} 0 55%, ${band} 55% 100%)`;
      return `
        <button class="skin ${owned ? '' : 'locked'} ${worn ? 'worn' : ''}" data-s="${s.id}">
          <i style="background:${swatch}"></i>
          <b>${s.name}</b>
          <small>${owned ? (worn ? 'Wearing' : 'Tap to wear') : `🔒 ${s.at.toLocaleString()} coins`}</small>
        </button>`;
    }).join('');
  }

  hideSkins(){ this.el.skins.classList.add('hidden'); }

  showHelp(){ this.el.help.classList.remove('hidden'); }
  hideHelp(){ this.el.help.classList.add('hidden'); }

  showPaused(){ this.el.paused.classList.remove('hidden'); }
  hidePaused(){ this.el.paused.classList.add('hidden'); }

  get anyPanelOpen(){
    return [this.el.start, this.el.over, this.el.skins, this.el.help, this.el.paused]
      .some((e) => !e.classList.contains('hidden'));
  }
}
