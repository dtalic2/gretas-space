// The outdoor kitchen and the perfume still.

import { PLANTS, PANTRY, RECIPES, PERFUME_STARS, PERFUME_COLORS, OVEN_SECONDS, STILL_SECONDS, recipeValue, starPrice } from './data.js';
import { state, produceCount, matchRecipe, bake, collectOven, perfumeReady, distill, collectStill, perfumeName } from './game.js';
import { modal, toast, esc, starsHtml } from './ui.js';
import { fmtMoney, hexMix } from './util.js';
import { perfumeValue } from './data.js';
import { sfx } from './audio.js';

let bowl = {};
let tickTimer = 0;

function ingName(k) { return PANTRY[k] ? `${PANTRY[k].emoji} ${PANTRY[k].name}` : `${PLANTS[k].emoji} ${PLANTS[k].name}`; }

export function kitchenModal(api) {
  clearInterval(tickTimer);
  const produce = Object.keys(PLANTS).filter((id) => produceCount(id) > 0);
  const match = matchRecipe(bowl);
  const inBowl = Object.entries(bowl).filter(([, n]) => n > 0);
  const oven = state.oven;
  const now = Date.now();
  const html = `<div class="row"><span class="big-emoji">🧁</span><div><h2>The kitchen</h2><div class="sub">Flour, sugar, milk, bread, butter and eggs are free. Mix them with what you’ve grown.</div></div></div>
  <div class="kitchen" style="margin-top:12px">
    <div>
      <h3 style="margin-top:0">Free from the pantry</h3>
      <div class="row wrap">${Object.entries(PANTRY).map(([k, p]) => `<button class="chip" data-add="${k}">${p.emoji} ${p.name}</button>`).join('')}</div>
      <h3>From your garden</h3>
      <div class="row wrap">${produce.length ? produce.map((id) => `<button class="chip ok" data-add="${id}">${PLANTS[id].emoji} ${esc(PLANTS[id].name)} <b>×${produceCount(id) - (bowl[id] || 0)}</b></button>`).join('') : '<span class="sub">Nothing picked yet: pick fruit and flowers first.</span>'}</div>
      <h3>The bowl</h3>
      <div class="bowl" id="bowl">${inBowl.length ? inBowl.map(([k, n]) => `<button class="ing" data-rm="${k}">${n > 1 ? n + '× ' : ''}${ingName(k)} ✕</button>`).join('') : '<div class="empty">Tap things to put them in</div>'}</div>
      ${inBowl.length ? (match ? `<div class="match yes">That makes <b>${match.emoji} ${esc(match.name)}</b>!</div>` : '<div class="match no">Hmm, that doesn’t make anything yet. Check the recipes.</div>') : ''}
      <div class="btns">
        <button class="btn pink" data-bake ${match && !oven ? '' : 'disabled'}>🥣 Mix and bake</button>
        ${inBowl.length ? '<button class="btn alt" data-empty>Empty the bowl</button>' : ''}
      </div>
      ${oven ? `<div class="oven"><span style="font-size:30px">🔥</span><div style="flex:1">${esc(RECIPES.find((r) => r.id === oven.recipe).name)}<div class="bar"><i id="ovenBar" style="width:${Math.min(100, 100 - ((oven.until - now) / (OVEN_SECONDS * 1000)) * 100)}%"></i></div></div>${now >= oven.until ? '<button class="btn" data-collect>Take it out!</button>' : ''}</div>` : ''}
    </div>
    <div>
      <h3 style="margin-top:0">Recipes</h3>
      <div class="recipes">${RECIPES.map((r) => {
        const can = Object.entries(r.needs).every(([k, n]) => PANTRY[k] || produceCount(k) >= n);
        return `<div class="recipe ${can ? 'can' : ''}"><span>${r.emoji}</span><div><b>${esc(r.name)}</b>${Object.entries(r.needs).map(([k, n]) => `${n}× ${PANTRY[k] ? PANTRY[k].emoji : PLANTS[k].emoji}`).join(' ')}</div><span class="sub">${fmtMoney(recipeValue(r))}</span></div>`;
      }).join('')}</div>
    </div>
  </div>`;
  modal.open(html, (root) => {
    root.querySelectorAll('[data-add]').forEach((el) => el.addEventListener('click', () => {
      const k = el.dataset.add;
      if (PLANTS[k] && (bowl[k] || 0) >= produceCount(k)) { sfx.wrong(); return; }
      bowl[k] = (bowl[k] || 0) + 1;
      sfx.drop();
      kitchenModal(api);
    }));
    root.querySelectorAll('[data-rm]').forEach((el) => el.addEventListener('click', () => {
      const k = el.dataset.rm;
      bowl[k]--; if (bowl[k] <= 0) delete bowl[k];
      sfx.tap();
      kitchenModal(api);
    }));
    root.querySelector('[data-empty]')?.addEventListener('click', () => { bowl = {}; kitchenModal(api); });
    root.querySelector('[data-bake]')?.addEventListener('click', () => {
      const r = matchRecipe(bowl);
      if (!r) return;
      const b = root.querySelector('#bowl');
      b.classList.add('stir');
      sfx.bubble();
      api.pose('stir', 1.2);
      setTimeout(() => {
        if (bake(r)) { bowl = {}; sfx.plant(); toast(`${r.emoji} ${esc(r.name)} is in the oven!`, 'good'); }
        if (modal.isOpen) kitchenModal(api);
        api.refresh();
      }, 1100);
    });
    root.querySelector('[data-collect]')?.addEventListener('click', () => {
      const got = collectOven();
      if (got) {
        sfx.yay();
        toast(`${got.recipe.emoji} ${esc(got.recipe.name)} ${starsHtml(got.q)} worth ${fmtMoney(starPrice(recipeValue(got.recipe), got.q))}!`, 'good', 3500);
        api.pose('cheer', 1.5);
        api.refresh();
      }
      kitchenModal(api);
    });
    if (oven) {
      tickTimer = setInterval(() => {
        if (!modal.isOpen) { clearInterval(tickTimer); return; }
        const bar = document.getElementById('ovenBar');
        const left = state.oven ? state.oven.until - Date.now() : 0;
        if (bar) bar.style.width = `${Math.min(100, 100 - (left / (OVEN_SECONDS * 1000)) * 100)}%`;
        if (left <= 0) { clearInterval(tickTimer); sfx.ding(); kitchenModal(api); }
      }, 200);
    }
  }, { wide: true, onClose: () => clearInterval(tickTimer) });
}

// ── Perfume ────────────────────────────────────────────────────────────────

let slots = [];

export function perfumeColor(ings) {
  let c = PERFUME_COLORS[ings[0].id];
  ings.slice(1).forEach((i, k) => { c = hexMix(c, PERFUME_COLORS[i.id], 1 / (k + 2)); });
  return c;
}

export function perfumeModal(api) {
  clearInterval(tickTimer);
  const still = state.still;
  const now = Date.now();
  const good = Object.keys(PLANTS).filter((id) => PLANTS[id].perfume);
  const not = Object.keys(PLANTS).filter((id) => !PLANTS[id].perfume && produceCount(id) > 0);
  const used = (id) => slots.filter((s) => s === id).length;
  const preview = slots.length === 3 ? { name: perfumeName(slots.map((id) => ({ id }))), value: perfumeValue(slots.map((id) => ({ id, q: PERFUME_STARS }))), color: perfumeColor(slots.map((id) => ({ id }))) } : null;
  const html = `<div class="row"><span class="big-emoji">🌸</span><div><h2>The perfume still</h2><div class="sub">Three good flowers or fruits (${starsHtml(PERFUME_STARS)} or better) make one bottle.</div></div></div>
    ${still ? `<div class="oven" style="background:#f4eaff"><span style="font-size:30px">⚗️</span><div style="flex:1">Bubbling: ${esc(perfumeName(still.ings))}<div class="bar"><i id="stillBar" style="background:linear-gradient(90deg,#d8b8ff,#8a6ab8);width:${Math.min(100, 100 - ((still.until - now) / (STILL_SECONDS * 1000)) * 100)}%"></i></div></div>${now >= still.until ? '<button class="btn purple" data-bottle>Bottle it!</button>' : ''}</div>` : `
    <div class="still">${[0, 1, 2].map((i) => slots[i] ? `<button class="slot" data-slot="${i}">${PLANTS[slots[i]].emoji}<small>✕</small></button>` : '<div class="slot" style="opacity:.6">＋</div>').join('')}</div>
    ${preview ? `<div class="row" style="justify-content:center;gap:14px"><div class="bottle"><b></b><i style="background:${preview.color}"></i></div><div><b>${esc(preview.name)}</b><div class="sub">worth about ${fmtMoney(preview.value)}</div></div></div>` : ''}
    <div class="btns" style="justify-content:center"><button class="btn purple" data-go ${slots.length === 3 ? '' : 'disabled'}>⚗️ Make perfume</button></div>`}
    <h3>Good enough for perfume</h3>
    <div class="row wrap">${good.map((id) => {
      const n = perfumeReady(id) - used(id);
      const all = produceCount(id);
      return `<button class="chip ${n > 0 ? 'ok' : ''}" data-put="${id}" ${n > 0 && !still ? '' : 'disabled'}>${PLANTS[id].emoji} ${esc(PLANTS[id].name)} <b>×${Math.max(0, n)}</b>${all > perfumeReady(id) ? ` <small>(+${all - perfumeReady(id)} not good enough)</small>` : ''}</button>`;
    }).join('')}</div>
    ${not.length ? `<h3>Can’t go in perfume</h3><div class="uses">${not.map((id) => `<div class="use"><span>${PLANTS[id].emoji}</span><div><b>${esc(PLANTS[id].name)}</b>${esc(PLANTS[id].why)}</div></div>`).join('')}</div>` : ''}
    <div class="sub" style="margin-top:10px">Water well and use compost-rich mix to grow ${starsHtml(PERFUME_STARS)} plants.</div>`;
  modal.open(html, (root) => {
    root.querySelectorAll('[data-put]').forEach((el) => el.addEventListener('click', () => {
      if (slots.length >= 3) { sfx.wrong(); return; }
      slots.push(el.dataset.put);
      sfx.drop();
      perfumeModal(api);
    }));
    root.querySelectorAll('[data-slot]').forEach((el) => el.addEventListener('click', () => { slots.splice(+el.dataset.slot, 1); sfx.tap(); perfumeModal(api); }));
    root.querySelector('[data-go]')?.addEventListener('click', () => {
      if (distill(slots)) { slots = []; sfx.bubble(); toast('The still starts bubbling…', 'good'); api.refresh(); }
      perfumeModal(api);
    });
    root.querySelector('[data-bottle]')?.addEventListener('click', () => {
      const p = collectStill(perfumeColor);
      if (p) { sfx.yay(); toast(`🧴 ${esc(p.name)} ${starsHtml(p.q)}, worth ${fmtMoney(p.value)}!`, 'good', 3500); api.pose('cheer', 1.5); api.refresh(); }
      perfumeModal(api);
    });
    if (still) {
      tickTimer = setInterval(() => {
        if (!modal.isOpen) { clearInterval(tickTimer); return; }
        const bar = document.getElementById('stillBar');
        const left = state.still ? state.still.until - Date.now() : 0;
        if (bar) bar.style.width = `${Math.min(100, 100 - (left / (STILL_SECONDS * 1000)) * 100)}%`;
        if (Math.random() < 0.3) sfx.bubble();
        if (left <= 0) { clearInterval(tickTimer); sfx.ding(); perfumeModal(api); }
      }, 250);
    }
  }, { wide: true, onClose: () => clearInterval(tickTimer) });
}
