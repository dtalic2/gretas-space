// Everything on the screen that isn't 3D: the HUD, the depth gauge, prompts,
// toasts, the times-tables pad, and the cards for upgrades, gates, the lift,
// the collection book and settings.

import { REALMS, RARITIES, UPGRADES, GATE_QUESTIONS, CREATURES, hatchOdds, earnOf, BY_ID, WORLDS, PER_WORLD, worldOf, localOf } from './data.js';
import { state, income, upgradeCost, gateCost, discovered } from './save.js';
import { nextQuestion, recordAnswer, isQuick, tableMastery } from './quiz.js';
import { portrait } from './creature.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
export const fmt = (n) => {
  n = Math.floor(n);
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return Math.round(n / 1000) + 'k';
  return n.toLocaleString('en-GB');
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rarityPill = (r) => `<span class="rpill ${RARITIES[r].rainbow ? 'rainbow' : ''}" style="--rc:${RARITIES[r].color}">${RARITIES[r].name}</span>`;

export class UI {
  constructor() {
    this.toastsEl = $('toasts');
    this.labelsEl = $('labels');
    this.labels = new Map();
    this.modalOpen = false;
    this.quizOpen = false;
    this.buildGauge(0);
  }

  // ── HUD ──────────────────────────────────────────────────────────────────

  showHUD(on) { $('hud').classList.toggle('hidden', !on); }

  updateHUD(player, carryMax) {
    $('coins').textContent = fmt(state.coins);
    $('income').textContent = `+${fmt(income())}/s`;
    $('dexCount').textContent = discovered();
    const carry = $('carry');
    const n = player.carry.length;
    const key = `${n}/${carryMax}`;
    if (carry.dataset.k !== key) {
      carry.dataset.k = key;
      carry.innerHTML = n ? Array.from({ length: carryMax }, (_, i) => `<span class="${i < n ? 'full' : ''}">🥚</span>`).join('') : '';
      carry.classList.toggle('hidden', !n);
    }
  }

  setRealm(i) {
    const r = REALMS[i];
    $('realmEmoji').textContent = r.emoji;
    $('realmName').textContent = r.name;
    $('realmDepth').textContent = `${worldOf(i) ? `${WORLDS[worldOf(i)].short} · ` : ''}Depth ${localOf(i) + 1} of 9`;
  }

  // The gauge down the right-hand side: this world's nine realms top to
  // bottom, the explorer's marker sliding between them, and a rarity bar.
  buildGauge(w) {
    const g = $('gauge');
    this.gaugeWorld = w;
    g.dataset.k = '';
    g.classList.toggle('sea', w === 1);
    let html = `<div class="g-title">${w ? '🌊 DEPTH' : 'DEPTH'}</div><div class="g-track"><div class="g-rarity"></div><div class="g-line"></div><div class="g-me" id="gMe">🧭</div>`;
    REALMS.slice(w * PER_WORLD, (w + 1) * PER_WORLD).forEach((r) => {
      const li = localOf(r.index);
      html += `<button class="g-node" data-i="${r.index}" style="top:${(li / 8) * 100}%" title="${esc(r.name)}"><span class="g-emoji">${r.emoji}</span><span class="g-lock">🔒</span><span class="g-name">${li + 1}. ${esc(r.name)}</span></button>`;
    });
    html += '</div><div class="g-foot">rarer ↓</div>';
    g.innerHTML = html;
    g.querySelectorAll('.g-node').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onGaugeClick && this.onGaugeClick(Number(b.dataset.i));
    }));
  }

  updateGauge(depth, current) {
    const g = $('gauge');
    const w = worldOf(Math.floor(Math.max(0, depth)));
    if (w !== this.gaugeWorld) this.buildGauge(w);
    const ld = depth - w * PER_WORLD;
    $('gMe').style.top = `${(Math.max(0, Math.min(8, ld)) / 8) * 100}%`;
    const key = `${state.unlocked}|${current}`;
    if (g.dataset.k === key) return;
    g.dataset.k = key;
    g.querySelectorAll('.g-node').forEach((b) => {
      const i = Number(b.dataset.i);
      b.classList.toggle('locked', i > state.unlocked);
      b.classList.toggle('here', i === current);
    });
  }

  prompt(text) {
    const p = $('prompt');
    if (!text) { if (!p.classList.contains('hidden')) p.classList.add('hidden'); return; }
    if (p.dataset.t !== text) { p.dataset.t = text; p.querySelector('span').innerHTML = text; }
    p.classList.remove('hidden');
  }

  toast(html, kind = '', ms = 2600) {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = html;
    this.toastsEl.appendChild(el);
    while (this.toastsEl.children.length > 4) this.toastsEl.firstChild.remove();
    setTimeout(() => el.classList.add('out'), ms);
    setTimeout(() => el.remove(), ms + 500);
  }

  // A big title card when you arrive in a realm.
  banner(i, first) {
    const r = REALMS[i];
    const rar = [...new Set(r.creatures.map((c) => c.rarity))];
    const b = $('banner');
    b.innerHTML = `<small>${worldOf(i) ? `${WORLDS[worldOf(i)].short} · ` : ''}Depth ${localOf(i) + 1} of 9${first ? ' · first time here!' : ''}</small><b>${r.emoji} ${esc(r.name)}</b><span>${esc(r.blurb)}</span><div class="b-rar">${rar.map(rarityPill).join('')}</div>`;
    b.classList.remove('hidden', 'out', 'world');
    clearTimeout(this.bannerT);
    clearTimeout(this.bannerT2);
    this.bannerT = setTimeout(() => b.classList.add('out'), first ? 3800 : 2400);
    this.bannerT2 = setTimeout(() => b.classList.add('hidden'), (first ? 3800 : 2400) + 600);
  }

  // A bigger card the first time you arrive in a new world.
  worldBanner(w) {
    const W = WORLDS[w];
    const b = $('banner');
    b.innerHTML = `<small>${esc(W.short)} · a whole new world</small><b>${W.emoji} ${esc(W.name)}</b><span>${esc(W.blurb)}</span><span class="b-note">45 new creatures to find, and they earn ${W.earn}× as much.</span>`;
    b.classList.remove('hidden', 'out');
    b.classList.add('world');
    clearTimeout(this.bannerT);
    clearTimeout(this.bannerT2);
    this.bannerT = setTimeout(() => b.classList.add('out'), 5200);
    this.bannerT2 = setTimeout(() => b.classList.add('hidden'), 5800);
  }

  // Little floating labels over giants and gates, positioned each frame.
  label(id, x, y, html, cls = '') {
    let el = this.labels.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'lbl';
      this.labelsEl.appendChild(el);
      this.labels.set(id, el);
    }
    if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; }
    if (el.dataset.c !== cls) { el.dataset.c = cls; el.className = `lbl ${cls}`; }
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    el.style.display = '';
    el.dataset.seen = '1';
  }
  labelsBegin() { for (const el of this.labels.values()) el.dataset.seen = ''; }
  labelsEnd() { for (const el of this.labels.values()) if (!el.dataset.seen) el.style.display = 'none'; }

  homeArrow(show, x, y, angle, text) {
    const el = $('homeArrow');
    el.classList.toggle('hidden', !show);
    if (!show) return;
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    el.querySelector('.arrow').style.transform = `rotate(${angle}rad)`;
    el.querySelector('b').textContent = text;
  }

  // ── Times tables ─────────────────────────────────────────────────────────
  // Resolves true once `count` questions are answered right, false if closed.

  ask({ title, icon = '🥚', count = 1, closable = true, onProgress, onQuick }) {
    return new Promise((resolve) => {
      this.quizOpen = true;
      const box = $('quiz');
      box.classList.remove('hidden');
      $('quizTitle').textContent = title;
      $('quizIcon').textContent = icon;
      $('quizClose').style.visibility = closable ? '' : 'hidden';
      let done = 0;
      let q = null;
      let typed = '';
      let shown = 0;
      let locked = false;
      const dots = $('quizDots');
      const drawDots = () => {
        dots.innerHTML = count > 1 ? Array.from({ length: count }, (_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('') : '';
      };
      const show = () => {
        q = nextQuestion();
        typed = '';
        locked = false;
        $('qA').textContent = q.a;
        $('qB').textContent = q.b;
        $('qAns').textContent = '?';
        $('qAns').className = 'ans';
        $('quizMsg').innerHTML = '&nbsp;';
        shown = performance.now();
        drawDots();
      };
      const finish = (ok) => {
        this.quizOpen = false;
        box.classList.add('hidden');
        removeEventListener('keydown', onKey, true);
        resolve(ok);
      };
      const submit = () => {
        if (locked || !typed) return;
        const ms = performance.now() - shown;
        const correct = Number(typed) === q.answer;
        recordAnswer(q, correct, ms);
        locked = true;
        if (correct) {
          done++;
          sfx.correct();
          $('qAns').className = 'ans right';
          const quick = isQuick(ms);
          $('quizMsg').innerHTML = quick ? '⚡ Quick!' : ['Yes!', 'Right!', 'Brilliant!', 'Spot on!'][Math.floor(Math.random() * 4)];
          if (quick && onQuick) onQuick();
          drawDots();
          onProgress && onProgress(done / count);
          setTimeout(() => (done >= count ? finish(true) : show()), done >= count ? 450 : 650);
        } else {
          sfx.wrong();
          $('qAns').className = 'ans wrong';
          $('quizMsg').innerHTML = `Not quite: <b>${q.a} × ${q.b} = ${q.answer}</b>`;
          setTimeout(show, 1900);
        }
      };
      const key = (k) => {
        if (locked) return;
        if (k === 'back') typed = typed.slice(0, -1);
        else if (k === 'ok') return submit();
        else if (typed.length < 3) typed += k;
        sfx.key();
        $('qAns').textContent = typed || '?';
      };
      const onKey = (e) => {
        if (!this.quizOpen) return;
        if (/^[0-9]$/.test(e.key)) key(e.key);
        else if (e.key === 'Backspace') key('back');
        else if (e.key === 'Enter' || e.key === 'e' || e.key === 'E') { if (e.key !== 'e' && e.key !== 'E') key('ok'); else if (typed) key('ok'); }
        else if (e.key === 'Escape' && closable) finish(false);
        else return;
        e.preventDefault();
        e.stopPropagation();
      };
      addEventListener('keydown', onKey, true);
      const pad = $('pad');
      pad.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'ok'].map((k) => `<button data-k="${k}" class="${k === 'ok' ? 'ok' : k === 'back' ? 'back' : ''}">${k === 'back' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('');
      pad.onpointerdown = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        e.preventDefault();
        key(b.dataset.k);
      };
      $('quizClose').onclick = () => closable && finish(false);
      show();
    });
  }

  // ── Cards ────────────────────────────────────────────────────────────────

  openModal(html, wide = false) {
    this.modalOpen = true;
    const m = $('modal');
    const card = $('modalCard');
    card.className = `card ${wide ? 'wide' : ''}`;
    card.innerHTML = `<button class="x" id="modalX" aria-label="Close">✕</button>${html}`;
    m.classList.remove('hidden');
    $('modalX').onclick = () => this.closeModal();
    m.onpointerdown = (e) => { if (e.target === m) this.closeModal(); };
    return card;
  }

  closeModal() {
    if (!this.modalOpen) return;
    this.modalOpen = false;
    $('modal').classList.add('hidden');
    this.onModalClose && this.onModalClose();
  }

  shop(onBuy) {
    const render = () => {
      const rows = UPGRADES.map((u) => {
        const lv = state.up[u.id];
        const cost = upgradeCost(u.id);
        const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
        const btn = cost == null ? '<span class="maxed">MAX</span>' : `<button class="buy" data-id="${u.id}" ${state.coins < cost ? 'disabled' : ''}><span class="coin"></span>${fmt(cost)}</button>`;
        return `<div class="up"><div class="up-ic">${u.icon}</div><div class="up-t"><b>${u.name}</b><small>${u.blurb}</small><div class="pips">${pips}</div></div>${btn}</div>`;
      }).join('');
      const card = this.openModal(`<h2>🛒 Upgrades</h2><p class="sub">Every upgrade costs coins and one times-tables answer.</p><div class="ups">${rows}</div>`);
      card.querySelectorAll('.buy').forEach((b) => b.addEventListener('click', () => onBuy(b.dataset.id, render)));
    };
    render();
  }

  gate(i, onOpen) {
    const next = REALMS[i + 1];
    const cost = gateCost(i);
    const rar = [...new Set(next.creatures.map((c) => c.rarity))];
    const can = state.coins >= cost;
    const portal = worldOf(i + 1) !== worldOf(i);
    const W = WORLDS[worldOf(i + 1)];
    const card = this.openModal(portal ? `
      <div class="gate-top">${W.emoji}</div>
      <h2>World Portal</h2>
      <p class="sub">Through to <b>${esc(W.short)}: ${esc(W.name)}</b>. ${esc(W.blurb)} Its creatures earn <b>${W.earn}×</b> as much.</p>
      <div class="gate-rar">Eggs at ${esc(next.emoji)} ${esc(next.name)}: ${rar.map(rarityPill).join(' ')}</div>
      <div class="gate-cost"><span class="coin"></span><b>${fmt(cost)}</b> and <b>${GATE_QUESTIONS}</b> times-tables answers</div>
      ${can ? '' : `<p class="need">You need ${fmt(cost - state.coins)} more coins. Hatch more eggs: your creatures earn coins every second.</p>`}
      <button class="big-btn" id="gateGo" ${can ? '' : 'disabled'}>Open the portal</button>` : `
      <div class="gate-top">${next.emoji}</div>
      <h2>Deep Gate</h2>
      <p class="sub">Down to <b>Depth ${localOf(i + 1) + 1}: ${esc(next.name)}</b>. ${esc(next.blurb)}</p>
      <div class="gate-rar">Eggs down there: ${rar.map(rarityPill).join(' ')}</div>
      <div class="gate-cost"><span class="coin"></span><b>${fmt(cost)}</b> and <b>${GATE_QUESTIONS}</b> times-tables answers</div>
      ${can ? '' : `<p class="need">You need ${fmt(cost - state.coins)} more coins. Hatch more eggs: your creatures earn coins every second.</p>`}
      <button class="big-btn" id="gateGo" ${can ? '' : 'disabled'}>Open the gate</button>`);
    card.querySelector('#gateGo').onclick = () => onOpen();
  }

  // Tabs for the two worlds, at the top of the lift and the book.
  worldTabs(active) {
    return `<div class="wtabs">${WORLDS.map((W, w) => {
      const open = state.unlocked >= w * PER_WORLD;
      return `<button class="wtab ${w === active ? 'on' : ''} ${open ? '' : 'locked'}" data-w="${w}">${open ? W.emoji : '🔒'} ${esc(W.name)}</button>`;
    }).join('')}</div>`;
  }

  lift(current, carrying, onGo, tab = worldOf(current)) {
    const rows = REALMS.slice(tab * PER_WORLD, (tab + 1) * PER_WORLD).map((r) => {
      const i = r.index, li = localOf(i);
      const open = i <= state.unlocked;
      const owned = r.creatures.filter((c) => state.owned[c.id]).length;
      const btn = i === current ? '<span class="here">You are here</span>' : open ? `<button class="go" data-i="${i}" ${carrying ? 'disabled' : ''}>Go</button>` : '<span class="lockd">🔒</span>';
      const how = tab && li === 0 ? 'Open the World Portal at the Starcore' : 'Open the gate above to reach it';
      return `<div class="lift-row ${open ? '' : 'locked'}" style="--d:${li}"><span class="lr-d">${li + 1}</span><span class="lr-e">${r.emoji}</span><span class="lr-n"><b>${esc(r.name)}</b><small>${open ? `${owned}/5 found` : how}</small></span>${btn}</div>`;
    }).join('');
    const card = this.openModal(`<h2>🌀 Lift Stone</h2><p class="sub">${carrying ? 'Hatch the egg you are carrying first.' : 'Jump to the camp of any realm you have opened, in either world.'}</p>${this.worldTabs(tab)}<div class="lift">${rows}</div>`);
    card.querySelectorAll('.go').forEach((b) => b.addEventListener('click', () => onGo(Number(b.dataset.i))));
    card.querySelectorAll('.wtab').forEach((b) => b.addEventListener('click', () => {
      const w = Number(b.dataset.w);
      if (w !== tab) this.lift(current, carrying, onGo, w);
    }));
  }

  book(tab = this.bookTab || 0) {
    this.bookTab = tab;
    const sections = REALMS.slice(tab * PER_WORLD, (tab + 1) * PER_WORLD).map((r) => {
      const i = r.index;
      const open = i <= state.unlocked;
      const cards = r.creatures.map((c) => {
        const rec = state.owned[c.id];
        const R = RARITIES[c.rarity];
        if (!rec) {
          return `<div class="dex-c unknown" style="--rc:${R.color}"><img src="${open ? portrait(c, true) : ''}" alt="" ${open ? '' : 'class="hid"'}><b>???</b>${rarityPill(c.rarity)}</div>`;
        }
        return `<div class="dex-c" style="--rc:${R.color}"><img src="${portrait(c, false, rec.shinyN > 0 && rec.shinyN === rec.n)}" alt=""><b>${esc(c.name)}</b>${rarityPill(c.rarity)}<small>×${rec.n}${rec.shinyN ? ` · ✨${rec.shinyN}` : ''} · +${fmt(earnOf(c, false))}/s</small></div>`;
      }).join('');
      return `<div class="dex-s ${open ? '' : 'locked'}"><h3><span>${r.emoji}</span> Depth ${localOf(i) + 1} · ${esc(r.name)} ${open ? '' : '🔒'}</h3><div class="dex-g">${cards}</div></div>`;
    }).join('');
    const inWorld = CREATURES.filter((c) => c.world === tab);
    const found = inWorld.filter((c) => state.owned[c.id]).length;
    const card = this.openModal(`<h2>📖 Creature Book <small>${discovered()} / ${CREATURES.length}</small></h2><p class="sub">The deeper the realm, the rarer what hatches there. ✨ Shiny ones (1 in 40) earn triple.</p>${this.worldTabs(tab)}<p class="wsub">${esc(WORLDS[tab].name)}: <b>${found} / ${inWorld.length}</b> found</p>${sections}`, true);
    card.querySelectorAll('.wtab').forEach((b) => b.addEventListener('click', () => {
      const w = Number(b.dataset.w);
      if (w !== tab) this.book(w);
    }));
  }

  settings(handlers) {
    const tables = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const chips = tables.map((t) => {
      const m = tableMastery(t);
      return `<label class="tchip ${state.tables.includes(t) ? 'on' : ''}"><input type="checkbox" value="${t}" ${state.tables.includes(t) ? 'checked' : ''}><b>×${t}</b><i style="--m:${m}"></i></label>`;
    }).join('');
    const card = this.openModal(`
      <h2>⚙️ Settings</h2>
      <h3>Times tables to practise</h3>
      <div class="tables">${chips}</div>
      <label class="check"><input type="checkbox" id="sTo12" ${state.maxMul === 12 ? 'checked' : ''}><span>Go up to ×12 (not just ×10)</span></label>
      <label class="check"><input type="checkbox" id="sMusic" ${state.music ? 'checked' : ''}><span>Music</span></label>
      <p class="sub">Answered ${state.stats.answered}, right ${state.stats.correct}. Eggs stolen: ${state.stats.steals}. Times caught: ${state.stats.caught}.</p>
      <div class="row"><button class="ghost" id="sReset">Start again from the top</button><button class="big-btn" id="sDone">Done</button></div>`);
    card.querySelectorAll('.tchip input').forEach((inp) => inp.addEventListener('change', () => {
      const t = Number(inp.value);
      if (inp.checked) { if (!state.tables.includes(t)) state.tables.push(t); }
      else state.tables = state.tables.filter((x) => x !== t);
      if (!state.tables.length) { state.tables = [t]; inp.checked = true; }
      state.tables.sort((a, b) => a - b);
      inp.closest('.tchip').classList.toggle('on', inp.checked);
    }));
    card.querySelector('#sTo12').onchange = (e) => { state.maxMul = e.target.checked ? 12 : 10; };
    card.querySelector('#sMusic').onchange = (e) => handlers.music(e.target.checked);
    card.querySelector('#sDone').onclick = () => this.closeModal();
    card.querySelector('#sReset').onclick = () => {
      const b = card.querySelector('#sReset');
      if (b.dataset.sure) handlers.reset();
      else { b.dataset.sure = '1'; b.textContent = 'Tap again: this wipes your creatures and coins'; b.classList.add('danger'); }
    };
  }

  // ── Hatch reveal ─────────────────────────────────────────────────────────

  reveal(c, shiny, isNew) {
    const R = RARITIES[c.rarity];
    const el = $('reveal');
    el.style.setProperty('--rc', R.color);
    el.classList.toggle('rainbow', !!R.rainbow);
    $('revealTag').innerHTML = `${rarityPill(c.rarity)}${shiny ? '<span class="rpill shiny">✨ Shiny</span>' : ''}${isNew ? '<span class="rpill new">NEW!</span>' : ''}`;
    $('revealName').textContent = c.name;
    const e = earnOf(c, shiny);
    $('revealInfo').textContent = `${REALMS[c.realm].emoji} ${REALMS[c.realm].name} · earns +${fmt(e)} coin${e === 1 ? '' : 's'} a second`;
    el.classList.remove('hidden', 'out');
  }
  hideReveal() {
    const el = $('reveal');
    el.classList.add('out');
    setTimeout(() => el.classList.add('hidden'), 400);
  }

  // ── Title ────────────────────────────────────────────────────────────────

  title(outfits, onPlay, onOutfit) {
    $('title').classList.remove('hidden');
    const stats = $('titleStats');
    if (state.started) {
      stats.innerHTML = `<span>Deepest: <b>${REALMS[state.unlocked].emoji} ${esc(REALMS[state.unlocked].name)}</b></span><span>Creatures: <b>${discovered()}/${CREATURES.length}</b></span><span><span class="coin"></span><b>${fmt(state.coins)}</b></span>`;
      $('btnPlay').textContent = 'Keep exploring';
    } else {
      stats.innerHTML = '';
      $('btnPlay').textContent = 'Start exploring';
    }
    const ex = $('explorers');
    ex.innerHTML = outfits.map((o, i) => `<button class="ex ${i === state.explorer ? 'on' : ''}" data-i="${i}" style="--c:${o.shirt};--p:${o.pants}" aria-label="${o.name}"><i></i></button>`).join('');
    ex.querySelectorAll('.ex').forEach((b) => b.addEventListener('click', () => {
      state.explorer = Number(b.dataset.i);
      ex.querySelectorAll('.ex').forEach((x) => x.classList.toggle('on', x === b));
      onOutfit(state.explorer);
    }));
    const tp = $('tablePick');
    const tables = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    tp.innerHTML = tables.map((t) => `<label class="tchip ${state.tables.includes(t) ? 'on' : ''}"><input type="checkbox" value="${t}" ${state.tables.includes(t) ? 'checked' : ''}><b>×${t}</b></label>`).join('');
    tp.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
      const t = Number(inp.value);
      if (inp.checked) { if (!state.tables.includes(t)) state.tables.push(t); }
      else state.tables = state.tables.filter((x) => x !== t);
      if (!state.tables.length) { state.tables = [t]; inp.checked = true; }
      state.tables.sort((a, b) => a - b);
      inp.closest('.tchip').classList.toggle('on', inp.checked);
    }));
    $('to12').checked = state.maxMul === 12;
    $('to12').onchange = (e) => { state.maxMul = e.target.checked ? 12 : 10; };
    $('btnPlay').onclick = () => { $('title').classList.add('hidden'); onPlay(); };
  }

  // slow: a longer, bluer fade for going between worlds.
  fade(on, slow = false) {
    const f = $('fade');
    if (on) f.classList.toggle('slow', slow);
    f.classList.toggle('on', on);
  }
}

export { rarityPill };
