// Everything drawn in HTML: the HUD, prompts, toasts, the times-tables card,
// the hatch reveal, and the shop, realm map, collection and settings panels.

import { state, upgrades, fmt, fmtTime, earnOf, realmOwned, ownedCount } from './save.js';
import { REALMS, RARITIES, WORLDS, SPECIES } from './data.js';
import { portrait } from './animals.js';
import { nextQuestion, recordAnswer, tableMastery, isQuick } from './quiz.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let quizOpen = false;
let modalOpen = false;
let modalTimer = null;
let onModalClose = null;

export function isOpen() {
  return quizOpen || modalOpen || !$('title').classList.contains('hidden');
}
export const quizIsOpen = () => quizOpen;

// ── HUD ────────────────────────────────────────────────────────────────────

const last = {};
function setText(id, v) {
  if (last[id] === v) return;
  last[id] = v;
  $(id).textContent = v;
}

export function showHUD(on, touch) {
  $('hud').classList.toggle('hidden', !on);
  $('touch').classList.toggle('hidden', !(on && touch));
}

export function hud({ coins, income, speed, realm }) {
  setText('coins', fmt(coins));
  setText('income', `+${fmt(income)}/s`);
  setText('speedLv', String(speed));
  setText('worldName', WORLDS[realm.world].name);
  setText('realmName', `Realm ${realm.index + 1} · ${realm.name}`);
  setText('realmCount', `🐾 ${realmOwned(realm.index)}/6`);
}

export function setSoundIcon(muted) { $('btnSound').textContent = muted ? '🔇' : '🔊'; }

export function prompt(text, key = 'E') {
  const el = $('prompt');
  if (!text) { el.classList.add('hidden'); last.prompt = null; return; }
  if (last.prompt !== text + key) {
    last.prompt = text + key;
    el.querySelector('span').innerHTML = text;
    el.querySelector('kbd').textContent = key;
    el.querySelector('kbd').style.display = key ? '' : 'none';
  }
  el.classList.remove('hidden');
}

export function carry(text, danger) {
  const el = $('carry');
  if (!text) { el.classList.add('hidden'); return; }
  if (last.carry !== text) { el.innerHTML = text; last.carry = text; }
  el.classList.remove('hidden');
  el.classList.toggle('danger', !!danger);
}

export function toast(html, kind = 'info', ms = 2800) {
  const box = $('toasts');
  while (box.children.length > 3) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = html;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

const labelEls = new Map();
export function labels(items) {
  const box = $('labels');
  const seen = new Set();
  for (const it of items) {
    seen.add(it.id);
    let el = labelEls.get(it.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'label';
      box.appendChild(el);
      labelEls.set(it.id, el);
      el._html = '';
    }
    if (el._html !== it.html) { el.innerHTML = it.html; el._html = it.html; }
    el.className = `label ${it.cls || ''}`;
    el.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px) translate(-50%, -100%) scale(${it.scale || 1})`;
    el.style.display = '';
  }
  for (const [id, el] of labelEls) if (!seen.has(id)) el.style.display = 'none';
}

export function homeArrow(show, angle = 0, dist = 0) {
  const el = $('homeArrow');
  el.classList.toggle('hidden', !show);
  if (!show) return;
  el.querySelector('.arrow').style.transform = `rotate(${angle}rad)`;
  el.querySelector('b').textContent = `🏠 ${Math.round(dist)} m`;
}

export function hideHelp() { $('help').classList.add('gone'); }

// ── Reveal ─────────────────────────────────────────────────────────────────

let revealTimer = null;
export function reveal(sp, { isNew, count }) {
  const R = RARITIES[sp.rarity];
  const el = $('reveal');
  $('revealImg').src = portrait(sp);
  $('revealTag').innerHTML = `<span class="rar" style="--c:${R.color}">${R.name}</span>${isNew ? '<span class="new">NEW!</span>' : `<span class="dup">×${count}</span>`}`;
  $('revealName').textContent = sp.name;
  $('revealInfo').textContent = `+${fmt(earnOf(sp))} coins/s · ${REALMS[sp.realm].name} ${realmOwned(sp.realm)}/6`;
  el.style.setProperty('--c', R.color);
  el.classList.remove('hidden', 'show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

// ── Times-tables card ──────────────────────────────────────────────────────

let quiz = null;

function buildPad() {
  const pad = $('pad');
  if (pad.children.length) return;
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];
  for (const k of keys) {
    const b = document.createElement('button');
    b.textContent = k;
    b.className = k === '✓' ? 'ok' : k === '⌫' ? 'del' : '';
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); padKey(k); });
    pad.appendChild(b);
  }
  $('quizClose').addEventListener('click', () => closeQuiz(false));
}

function padKey(k) {
  if (!quiz || quiz.locked) return;
  if (k === '⌫') { quiz.typed = quiz.typed.slice(0, -1); sfx.key(); }
  else if (k === '✓') { submit(); return; }
  else if (quiz.typed.length < 3) { quiz.typed += k; sfx.key(); }
  $('qAns').textContent = quiz.typed || '?';
  $('qAns').classList.toggle('empty', !quiz.typed);
}

function showQuestion() {
  quiz.q = nextQuestion();
  quiz.typed = '';
  quiz.t0 = performance.now();
  quiz.locked = false;
  $('qA').textContent = quiz.q.a;
  $('qB').textContent = quiz.q.b;
  $('qAns').textContent = '?';
  $('qAns').className = 'ans empty';
  $('quizMsg').innerHTML = quiz.wrongs ? 'Try this one!' : '&nbsp;';
  $('quizMsg').className = 'quiz-msg';
  const bar = $('quizBar');
  bar.style.transition = 'none';
  bar.style.width = '100%';
  bar.className = '';
  void bar.offsetWidth;
  bar.style.transition = 'width 4s linear';
  bar.style.width = '0%';
}

function submit() {
  if (!quiz.typed) return;
  const ms = performance.now() - quiz.t0;
  const correct = Number(quiz.typed) === quiz.q.answer;
  recordAnswer(quiz.q, correct, ms);
  quiz.locked = true;
  if (correct) {
    sfx.correct();
    const quick = isQuick(ms);
    $('qAns').className = 'ans right';
    $('quizMsg').innerHTML = quick ? '⚡ Quick and correct!' : '✓ Correct!';
    $('quizMsg').className = 'quiz-msg right';
    setTimeout(() => closeQuiz(true, quick), 650);
  } else {
    sfx.wrong();
    quiz.wrongs++;
    $('qAns').className = 'ans wrong';
    $('quizCard').classList.remove('shake');
    void $('quizCard').offsetWidth;
    $('quizCard').classList.add('shake');
    $('quizMsg').innerHTML = `${quiz.q.a} × ${quiz.q.b} = <b>${quiz.q.answer}</b> — remember it!`;
    $('quizMsg').className = 'quiz-msg wrong';
    setTimeout(() => { if (quiz) showQuestion(); }, 2000);
  }
}

function closeQuiz(ok, quick = false) {
  if (!quiz) return;
  const q = quiz;
  quiz = null;
  quizOpen = false;
  $('quiz').classList.add('hidden');
  q.resolve({ ok, quick });
}

export function ask({ title, icon = '❓' }) {
  buildPad();
  return new Promise((resolve) => {
    quiz = { resolve, wrongs: 0 };
    quizOpen = true;
    $('quizTitle').textContent = title;
    $('quizIcon').textContent = icon;
    $('quiz').classList.remove('hidden');
    showQuestion();
  });
}

// Keys while a panel is up. Returns true if the UI used the key.
export function handleKey(e) {
  if (quizOpen) {
    if (/^Digit\d$|^Numpad\d$/.test(e.code)) padKey(e.code.slice(-1));
    else if (e.code === 'Backspace') padKey('⌫');
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') padKey('✓');
    else if (e.code === 'Escape') closeQuiz(false);
    return true;
  }
  if (modalOpen) {
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat && $('modalCard').dataset.ekey === 'close')) closeModal();
    return true;
  }
  return false;
}

// ── Panels ─────────────────────────────────────────────────────────────────

function openModal(html, cls = '', onClose = null) {
  const card = $('modalCard');
  card.className = `card ${cls}`;
  card.innerHTML = `<button class="x" id="modalX" aria-label="Close">✕</button>${html}`;
  card.dataset.ekey = '';
  $('modal').classList.remove('hidden');
  $('modalX').addEventListener('click', closeModal);
  modalOpen = true;
  onModalClose = onClose;
  return card;
}

export function closeModal() {
  if (!modalOpen) return;
  modalOpen = false;
  clearInterval(modalTimer);
  $('modal').classList.add('hidden');
  const cb = onModalClose;
  onModalClose = null;
  if (cb) cb();
}

$('modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') closeModal(); });

export function openShop(id, onBuy) {
  const draw = () => {
    const u = upgrades()[id];
    const maxed = u.level >= u.max;
    const can = !maxed && state.coins >= u.cost;
    let extra = '';
    if (id === 'speed') {
      const next = REALMS.find((r) => r.req > state.speed);
      extra = next ? `<p class="note">Next realm: <b>${esc(next.name)}</b> opens at Speed ${next.req}.</p>` : '<p class="note">Every realm is open to you!</p>';
    }
    return `
      <div class="shop">
        <div class="shop-ico">${u.icon}</div>
        <h2>${esc(u.name)}</h2>
        <p>${esc(u.blurb)}</p>
        <div class="lv">Level ${u.level}${u.max ? ` / ${u.max}` : ''}</div>
        ${maxed ? '<div class="next">Fully upgraded!</div>' : `<div class="next">${esc(u.now)} → <b>${esc(u.next)}</b></div>`}
        ${extra}
        ${maxed ? '' : `<button class="big-btn" id="buyBtn" ${can ? '' : 'disabled'}>${can ? `Buy for <span class="coin"></span>${fmt(u.cost)}` : `Need <span class="coin"></span>${fmt(u.cost - state.coins)} more`}</button>
        <p class="hint">You'll answer one times-tables question to buy it.</p>`}
      </div>`;
  };
  const card = openModal(draw(), 'shop-card');
  const wire = () => {
    const b = card.querySelector('#buyBtn');
    if (b) b.addEventListener('click', () => { closeModal(); onBuy(id); });
  };
  wire();
  let lastCan = null;
  modalTimer = setInterval(() => {
    const u = upgrades()[id];
    const can = state.coins >= u.cost;
    if (can !== lastCan) {
      lastCan = can;
      card.innerHTML = `<button class="x" id="modalX">✕</button>${draw()}`;
      card.querySelector('#modalX').addEventListener('click', closeModal);
      wire();
    } else if (!can) {
      const b = card.querySelector('#buyBtn');
      if (b) b.innerHTML = `Need <span class="coin"></span>${fmt(u.cost - state.coins)} more`;
    }
  }, 300);
}

export function openMap(current, onTravel) {
  let html = '<h2>🗺️ Realms</h2><p class="sub">Buy Speed at the ⚡ stall to open new realms.</p>';
  WORLDS.forEach((w, wi) => {
    html += `<h3 class="world">World ${wi + 1} · ${esc(w.name)}</h3><div class="realms">`;
    REALMS.filter((r) => r.world === wi).forEach((r) => {
      const open = state.speed >= r.req;
      const here = r.index === current;
      const got = realmOwned(r.index);
      html += `<button class="realm-tile ${open ? '' : 'locked'} ${here ? 'here' : ''}" data-i="${r.index}" style="--g1:${r.ground[0]};--g2:${r.sky[0]}" ${open && !here ? '' : 'disabled'}>
        <span class="num">${r.index + 1}</span>
        <b>${esc(r.name)}</b>
        <small>${here ? 'You are here' : open ? 'Travel' : `🔒 Speed ${r.req}`}</small>
        <span class="got">🐾 ${got}/6</span>
      </button>`;
    });
    html += '</div>';
  });
  const card = openModal(html, 'map-card');
  card.querySelectorAll('.realm-tile').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.i);
    closeModal();
    onTravel(i);
  }));
}

export function openDex() {
  let html = `<h2>📖 Collection</h2><p class="sub">${ownedCount()} of ${SPECIES.length} animals found · six live in every realm</p>`;
  html += '<div class="tabs"><button class="tab on" data-w="0">The Wildlands</button><button class="tab" data-w="1">The Far Reaches</button></div><div id="dexBody"></div>';
  const card = openModal(html, 'dex-card');
  const body = card.querySelector('#dexBody');
  let job = 0;
  const show = (wi) => {
    job++;
    const my = job;
    let h = '';
    REALMS.filter((r) => r.world === wi).forEach((r) => {
      const open = state.speed >= r.req;
      h += `<div class="dex-realm ${open ? '' : 'locked'}"><div class="dex-head"><b>${r.index + 1}. ${esc(r.name)}</b><span>${realmOwned(r.index)}/6${open ? '' : ` · 🔒 Speed ${r.req}`}</span></div><div class="dex-row">`;
      r.animals.forEach((sp) => {
        const n = state.owned[sp.id] || 0;
        const R = RARITIES[sp.rarity];
        h += `<div class="dex-cell ${n ? 'got' : ''}" style="--c:${R.color}" title="${n ? esc(sp.name) : 'Not found yet'}">
          <img data-sp="${sp.id}" alt="">
          <b>${n ? esc(sp.name) : '???'}</b>
          <small>${R.name}${n ? ` · ×${n}` : ''}</small>
        </div>`;
      });
      h += '</div></div>';
    });
    body.innerHTML = h;
    const imgs = [...body.querySelectorAll('img[data-sp]')];
    const step = () => {
      if (my !== job || !modalOpen) return;
      for (let k = 0; k < 6 && imgs.length; k++) {
        const img = imgs.shift();
        const sp = SPECIES.find((s) => s.id === img.dataset.sp);
        img.src = portrait(sp, !state.owned[sp.id]);
      }
      if (imgs.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  card.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    card.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === t));
    show(Number(t.dataset.w));
  }));
  show(REALMS[state.realm].world);
  card.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', Number(x.dataset.w) === REALMS[state.realm].world));
}

export function tablePicker(container, onChange) {
  container.innerHTML = '';
  for (let t = 1; t <= 12; t++) {
    const b = document.createElement('button');
    b.className = `tbl ${state.tables.includes(t) ? 'on' : ''}`;
    const m = tableMastery(t);
    b.innerHTML = `${t}<i style="width:${Math.round(m * 100)}%"></i>`;
    b.title = `${t} times table — ${Math.round(m * 100)}% mastered`;
    b.addEventListener('click', () => {
      sfx.click();
      if (state.tables.includes(t)) {
        if (state.tables.length > 1) state.tables = state.tables.filter((x) => x !== t);
      } else state.tables = [...state.tables, t].sort((a, b2) => a - b2);
      b.classList.toggle('on', state.tables.includes(t));
      onChange && onChange();
    });
    container.appendChild(b);
  }
}

export function openSettings({ onSave, onHero, onReset, heroes, onToggleMusic }) {
  const s = state.stats;
  const acc = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
  const html = `
    <h2>⚙️ Settings</h2>
    <h3>Times tables</h3>
    <div class="tables" id="setTables"></div>
    <label class="check"><input type="checkbox" id="set12" ${state.maxMul === 12 ? 'checked' : ''}><span>Go up to ×12</span></label>
    <h3>Raider</h3>
    <div class="heroes small" id="setHeroes"></div>
    <h3>Sound</h3>
    <label class="check"><input type="checkbox" id="setMusic" ${state.music ? 'checked' : ''}><span>Music</span></label>
    <h3>Your raids</h3>
    <div class="stats">
      <div><b>${s.stolen}</b><small>eggs stolen</small></div>
      <div><b>${s.hatched}</b><small>hatched</small></div>
      <div><b>${s.caught}</b><small>times caught</small></div>
      <div><b>${s.answered}</b><small>questions</small></div>
      <div><b>${acc}%</b><small>correct</small></div>
    </div>
    <div class="danger-zone"><button id="setReset" class="ghost">Start over…</button></div>`;
  const card = openModal(html, 'settings-card', onSave);
  tablePicker(card.querySelector('#setTables'), onSave);
  card.querySelector('#set12').addEventListener('change', (e) => { state.maxMul = e.target.checked ? 12 : 10; onSave(); });
  card.querySelector('#setMusic').addEventListener('change', (e) => onToggleMusic(e.target.checked));
  const hb = card.querySelector('#setHeroes');
  heroes.forEach((h, i) => {
    const b = document.createElement('button');
    b.className = `hero ${state.hero === i ? 'on' : ''}`;
    b.innerHTML = `<img src="${h.img}" alt=""><b>${esc(h.name)}</b>`;
    b.addEventListener('click', () => {
      hb.querySelectorAll('.hero').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      onHero(i);
    });
    hb.appendChild(b);
  });
  const reset = card.querySelector('#setReset');
  let armed = false;
  reset.addEventListener('click', () => {
    if (!armed) { armed = true; reset.textContent = 'Tap again to erase everything'; reset.classList.add('armed'); return; }
    closeModal();
    onReset();
  });
}

export function openWelcome(away, coins) {
  const card = openModal(`
    <div class="welcome">
      <div class="shop-ico">🐾</div>
      <h2>Welcome back!</h2>
      <p>Your animals earned</p>
      <div class="big-coins"><span class="coin"></span>${fmt(coins)}</div>
      <p class="sub">while you were away for ${fmtTime(away)}.</p>
      <button class="big-btn" id="wOk">Collect</button>
    </div>`, 'welcome-card');
  card.dataset.ekey = 'close';
  card.querySelector('#wOk').addEventListener('click', closeModal);
}

export function openInfo(html, icon = '✨') {
  const card = openModal(`<div class="welcome"><div class="shop-ico">${icon}</div>${html}<button class="big-btn" id="iOk">OK</button></div>`, 'welcome-card');
  card.dataset.ekey = 'close';
  card.querySelector('#iOk').addEventListener('click', closeModal);
}

// ── Title screen ───────────────────────────────────────────────────────────

export function title(heroes, onPlay) {
  const box = $('heroes');
  box.innerHTML = '';
  heroes.forEach((h, i) => {
    const b = document.createElement('button');
    b.className = `hero ${state.hero === i ? 'on' : ''}`;
    b.innerHTML = `<img src="${h.img}" alt=""><b>${esc(h.name)}</b><small>${esc(h.blurb)}</small>`;
    b.addEventListener('click', () => {
      state.hero = i;
      sfx.click();
      box.querySelectorAll('.hero').forEach((x) => x.classList.toggle('on', x === b));
    });
    box.appendChild(b);
  });
  tablePicker($('tablePick'));
  $('to12').checked = state.maxMul === 12;
  $('to12').onchange = (e) => { state.maxMul = e.target.checked ? 12 : 10; };
  const st = $('titleStats');
  if (state.started) {
    st.innerHTML = `<span><span class="coin"></span>${fmt(state.coins)}</span><span>🐾 ${ownedCount()}/${SPECIES.length}</span><span>⚡ Speed ${state.speed}</span>`;
    $('btnPlay').textContent = 'Continue';
  } else {
    st.innerHTML = '';
    $('btnPlay').textContent = 'Play';
  }
  $('btnPlay').onclick = () => { $('title').classList.add('hidden'); onPlay(); };
  $('title').classList.remove('hidden');
}

export function fade(mid) {
  const f = $('fade');
  f.classList.add('on');
  return new Promise((res) => setTimeout(() => {
    mid();
    setTimeout(() => { f.classList.remove('on'); res(); }, 120);
  }, 380));
}
