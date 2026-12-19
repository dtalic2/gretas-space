// Every panel and pop-up: plant info, pots, planting, your bag, the book,
// the digger, the trolley, the checkout and the "we buy" counter.

import {
  PLANTS, PLANT_IDS, POTS, MIXES, TILES, RECIPES, RECIPE_BY_ID, PERFUME_STARS, recipesUsing, recipeValue, starPrice, productByKey, seedWord,
} from './data.js';
import {
  state, potById, spaceUsed, crowding, isWet, quality, qualityNotes, timeLeft, wetHours, sellPrice, sell, digOptions,
  plantSeed, fillPot, harvest, digUp, pickUpPot, startDig, checkout, liftTile, save,
} from './game.js';
import { stageName } from './plants.js';
import { playTimeLapse, stopTimeLapse } from './timelapse.js';
import { fmtTime, fmtMoney } from './util.js';
import { sfx } from './audio.js';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function starsHtml(q) {
  return `<span class="stars">${'★'.repeat(q)}<span class="off">${'★'.repeat(5 - q)}</span></span>`;
}
const pct = (g) => Math.floor(g * 100);

// ── Toasts ─────────────────────────────────────────────────────────────────

export function toast(msg, kind = '', ms = 2600) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = msg;
  $('toasts').appendChild(el);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

// ── Side panel and modal ───────────────────────────────────────────────────

export const panel = {
  current: null,
  open(html, bind, key = null) {
    stopTimeLapse();
    $('panelBody').innerHTML = html;
    $('panel').classList.remove('hidden');
    this.current = key;
    if (bind) bind($('panelBody'));
  },
  close() { stopTimeLapse(); $('panel').classList.add('hidden'); this.current = null; },
  get isOpen() { return !$('panel').classList.contains('hidden'); },
};
$('panelX').addEventListener('click', () => { sfx.tap(); panel.close(); });

export const modal = {
  onClose: null,
  open(html, bind, opts = {}) {
    stopTimeLapse();
    const card = $('modalCard');
    card.className = `card ${opts.wide ? 'wide' : ''}`;
    card.innerHTML = `<button class="x" data-close aria-label="Close">✕</button>${html}`;
    $('modal').classList.remove('hidden');
    this.onClose = opts.onClose || null;
    card.querySelector('[data-close]').addEventListener('click', () => { sfx.tap(); this.close(); });
    if (bind) bind(card);
  },
  close() {
    stopTimeLapse();
    $('modal').classList.add('hidden');
    const f = this.onClose; this.onClose = null;
    if (f) f();
  },
  get isOpen() { return !$('modal').classList.contains('hidden'); },
};
$('modal').addEventListener('pointerdown', (e) => { if (e.target === $('modal')) modal.close(); });

function on(root, sel, fn) {
  root.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => { sfx.tap(); fn(el, e); }));
}

// The rest of the game hands us what we need.
let api = null;
export function connectUI(a) { api = a; }

// ── Plants ─────────────────────────────────────────────────────────────────

function usesHtml(id, q = null) {
  const def = PLANTS[id];
  const recs = recipesUsing(id);
  const sellEach = starPrice(def.sell, q ?? 3);
  const perfume = def.perfume
    ? `<b>Perfume: yes ✓</b>From its ${def.part}. Only good plants, ${starsHtml(PERFUME_STARS)} or better.${q != null ? (q >= PERFUME_STARS ? ' <span class="chip ok">This one is good enough!</span>' : ' <span class="chip no">This one isn’t, yet</span>') : ''}`
    : `<b>Perfume: no ✗</b>${esc(def.why)}`;
  return `<div class="uses">
    <div class="use"><span>🛒</span><div><b>Sell to Yo Market</b>${fmtMoney(sellEach)} each${q != null ? ` at ${starsHtml(q)}` : ' at ★★★'}. One picking gives ${def.yield} ${esc(def.unit)}, worth ${fmtMoney(sellEach * def.yield)}. Better stars sell for more.</div></div>
    <div class="use"><span>🧁</span><div><b>Bake and cook</b>${recs.length ? recs.map((r) => `${r.emoji} ${esc(r.name)}`).join(' · ') : esc(def.noEat || 'Not for eating: sell it or keep it.')}</div></div>
    <div class="use"><span>🌸</span><div>${perfume}</div></div>
    <div class="use"><span>${def.regrow ? '🔁' : '1️⃣'}</span><div><b>${def.regrow ? 'Picks again and again' : 'One picking'}</b>${def.regrow ? `After a picking it grows back in about ${fmtTime(def.regrow * 3600)}.` : 'After you pick it, it’s finished: plant a new one.'}</div></div>
  </div>`;
}

export function plantPanel(pot, plant) {
  const def = PLANTS[plant.type];
  const g = plant.g;
  const q = quality(pot, plant);
  const wet = isWet(pot);
  const left = timeLeft(pot, plant);
  const notes = qualityNotes(pot, plant);
  const crowd = crowding(pot);
  const html = `
    <div class="row"><span class="big-emoji">${def.emoji}</span><div><h2>${esc(def.name)}</h2><div class="sub">${esc(def.kind)} · in a ${esc(POTS[pot.kind].name.toLowerCase())}${plant.harvests ? ` · picked ${plant.harvests}×` : ''}</div></div></div>
    <h3>Grown</h3>
    <div class="row spread"><b style="font-size:30px">${pct(g)}%</b><span class="chip">${esc(stageName(plant.type, g))}</span></div>
    <div class="bar"><i style="width:${Math.max(2, g * 100)}%"></i></div>
    <div class="sub">${g >= 1 ? 'Ready to pick now!' : wet ? `Ready in about ${fmtTime(left)} if you keep it watered.` : `Thirsty, so it has stopped growing. Water it, then it needs about ${fmtTime(left)}.`}</div>
    <h3>Water</h3>
    ${wet ? `<div class="bar water"><i style="width:${Math.min(100, (pot.wetUntil - Date.now()) / (wetHours(pot) * 36e3))}%"></i></div><div class="sub">Damp for another ${fmtTime((pot.wetUntil - Date.now()) / 1000)}.</div>` : '<div class="note warn">💧 <b>The soil is dry.</b> Plants don’t grow in dry soil, and dry spells cost a star.</div>'}
    <h3>How good it is</h3>
    <div class="row">${starsHtml(q)}</div>
    ${notes.length ? `<div class="sub" style="margin-top:4px">${notes.map(([s, t]) => `${s === '+' ? '🟢' : '🔴'} ${esc(t)}`).join('<br>')}</div>` : ''}
    ${crowd > 1 ? `<div class="note warn">🌱 <b>Too close together.</b> ${esc(def.name)} needs ${def.room} of room; this pot has ${POTS[pot.kind].space} and holds ${spaceUsed(pot)} worth of plants. Crowded plants grow slower.</div>` : ''}
    <div class="btns">
      ${g >= 1 ? '<button class="btn pink" data-act="harvest">🧺 Pick it</button>' : ''}
      <button class="btn blue" data-act="water">💧 Water</button>
      <button class="btn alt" data-act="pot">🪴 The pot</button>
    </div>
    <h3>What it’s for</h3>
    ${usesHtml(plant.type, q)}
    <h3>In real life</h3>
    <div class="note real">${esc(def.real)} Grows from ${esc(def.start)}.</div>
    <div id="tl" style="margin-top:10px"></div>
    <div class="btns"><button class="btn alt small" data-act="tl">▶ Watch a time-lapse</button><button class="btn alt small" data-act="dig">Dig it up</button></div>`;
  panel.open(html, (root) => {
    on(root, '[data-act]', (el) => {
      const a = el.dataset.act;
      if (a === 'harvest') api.doHarvest(pot, plant);
      if (a === 'water') api.doWater(pot, () => plantPanel(pot, plant));
      if (a === 'pot') potPanel(pot);
      if (a === 'tl') playTimeLapse(plant.type, root.querySelector('#tl'));
      if (a === 'dig') confirmBox(`Dig up this ${esc(def.name.toLowerCase())}? It’s gone for good.`, 'Dig it up', () => { digUp(pot, plant); api.refresh(); potPanel(pot); toast(`Dug up the ${esc(def.name.toLowerCase())}.`); });
    });
  }, `plant:${plant.id}`);
}

function confirmBox(msg, yes, fn) {
  modal.open(`<h2>Are you sure?</h2><p>${msg}</p><div class="btns"><button class="btn pink" data-yes>${esc(yes)}</button><button class="btn alt" data-no>No</button></div>`, (root) => {
    on(root, '[data-yes]', () => { modal.close(); fn(); });
    on(root, '[data-no]', () => modal.close());
  });
}

// ── Pots ───────────────────────────────────────────────────────────────────

function roomDots(pot) {
  const space = POTS[pot.kind].space, used = spaceUsed(pot);
  let s = '';
  for (let i = 0; i < Math.max(space, used); i++) s += `<span style="color:${i < used ? (i < space ? '#3ab88a' : '#ef4a5a') : '#e0d6c4'}">●</span>`;
  return s;
}

export function potPanel(pot) {
  pot = potById(pot.id);
  if (!pot) { panel.close(); return; }
  const P = POTS[pot.kind];
  const wet = isWet(pot);
  const used = spaceUsed(pot);
  const html = `
    <div class="row"><span class="big-emoji">🪴</span><div><h2>${esc(P.name)}</h2><div class="sub">Room for ${P.space} ${P.space === 1 ? 'seed' : 'seeds'} worth of plants</div></div></div>
    <h3>Room</h3>
    <div class="row" style="font-size:20px;letter-spacing:2px">${roomDots(pot)}</div>
    <div class="sub">${used} of ${P.space} used${used > P.space ? ': too crowded!' : ''}. Big plants need more room: a pumpkin takes 6, a strawberry 1.</div>
    <h3>Soil</h3>
    ${pot.mix ? `<div class="row"><span class="chip">${MIXES[pot.mix].emoji} ${esc(MIXES[pot.mix].name)}</span><span class="chip">${wet ? `💧 damp for ${fmtTime((pot.wetUntil - Date.now()) / 1000)}` : '🏜️ dry'}</span></div>` : '<div class="note warn">This pot is empty. Fill it with potting mix before you plant.</div>'}
    <h3>Growing here</h3>
    <div class="plants-in">${pot.plants.length ? pot.plants.map((pl) => `
      <button class="pl" data-plant="${pl.id}"><span>${PLANTS[pl.type].emoji}</span><div><b>${esc(PLANTS[pl.type].name)}</b> <small>${pct(pl.g)}% · ${esc(stageName(pl.type, pl.g))}</small><div class="mini"><i style="width:${pl.g * 100}%"></i></div></div><span>${pl.g >= 1 ? '🧺' : '›'}</span></button>`).join('') : '<div class="sub">Nothing yet.</div>'}</div>
    <div class="btns">
      ${!pot.mix ? '<button class="btn" data-act="fill">🟤 Fill with mix</button>' : '<button class="btn" data-act="plant">🌱 Plant</button>'}
      ${pot.plants.length ? '<button class="btn blue" data-act="water">💧 Water</button>' : ''}
      ${pot.plants.some((p) => p.g >= 1) ? '<button class="btn pink" data-act="pickall">🧺 Pick all ready</button>' : ''}
    </div>
    <div class="btns">
      <button class="btn alt small" data-act="move">↔ Move pot</button>
      ${!pot.plants.length ? '<button class="btn alt small" data-act="pickup">🎒 Put in bag</button>' : ''}
    </div>`;
  panel.open(html, (root) => {
    on(root, '[data-plant]', (el) => { const pl = pot.plants.find((p) => p.id === +el.dataset.plant); if (pl) plantPanel(pot, pl); });
    on(root, '[data-act]', (el) => {
      const a = el.dataset.act;
      if (a === 'fill') fillPanel(pot);
      if (a === 'plant') seedPanel(pot);
      if (a === 'water') api.doWater(pot, () => potPanel(pot));
      if (a === 'pickall') api.doHarvestAll(pot);
      if (a === 'move') { panel.close(); api.startMove(pot); }
      if (a === 'pickup') { if (pickUpPot(pot)) { api.refresh(); panel.close(); toast('The pot is back in your bag 🎒'); } }
    });
  }, `pot:${pot.id}`);
}

function fillPanel(pot) {
  const need = POTS[pot.kind].space;
  const have = Object.entries(state.scoops).filter(([, n]) => n > 0);
  const html = `<h2>Fill with potting mix</h2><div class="sub">This pot needs ${need} ${need === 1 ? 'scoop' : 'scoops'}.</div>
    <div class="grid" style="margin-top:12px">${Object.entries(MIXES).map(([id, m]) => {
      const n = state.scoops[id] || 0;
      return `<button class="tile ${n < need ? 'dim' : ''}" data-mix="${id}" ${n < need ? 'disabled' : ''}><span>${m.emoji}</span>${esc(m.name)}<small>${n} scoops</small><small>${esc(m.info)}</small></button>`;
    }).join('')}</div>
    ${have.length ? '' : '<div class="note warn" style="margin-top:10px">You have no potting mix. Buy some in aisle 1 at Yo Market.</div>'}
    <div class="btns"><button class="btn alt" data-back>‹ Back</button></div>`;
  panel.open(html, (root) => {
    on(root, '[data-mix]', (el) => api.doFill(pot, el.dataset.mix));
    on(root, '[data-back]', () => potPanel(pot));
  });
}

function seedPanel(pot, chosen = null) {
  const P = POTS[pot.kind];
  const seeds = Object.entries(state.bag).filter(([k, n]) => k.startsWith('seed:') && n > 0).map(([k, n]) => ({ id: k.split(':')[1], n }));
  const free = P.space - spaceUsed(pot);
  let warn = '';
  if (chosen) {
    const def = PLANTS[chosen];
    if (def.room > free) {
      warn = `<div class="note warn">🌱 <b>That’s too close!</b> A ${esc(def.name.toLowerCase())} needs ${def.room} of room and this pot has ${Math.max(0, free)} left. ${free <= 0 ? 'It’s already full.' : ''} Squashed plants grow slower and lose stars. A bigger pot would be happier.</div>
      <div class="btns"><button class="btn pink" data-anyway>Plant it anyway</button><button class="btn alt" data-cancel>Choose again</button></div>`;
    }
  }
  const html = `<h2>Plant something</h2><div class="sub">Room left in this ${esc(P.name.toLowerCase())}: <b>${Math.max(0, free)}</b> of ${P.space}</div>
    ${warn}
    <div class="grid" style="margin-top:12px">${seeds.length ? seeds.map(({ id, n }) => {
      const def = PLANTS[id];
      const fits = def.room <= free;
      return `<button class="tile ${chosen === id ? 'sel' : ''}" data-seed="${id}"><span class="n">×${n}</span><span>${def.emoji}</span>${esc(def.name)}<small>needs ${def.room} room ${fits ? '✓' : '⚠'}</small><small>${fmtTime(def.hours * 3600)} to grow</small></button>`;
    }).join('') : '<div class="note">No seeds in your bag. Yo Market sells them in the Flowers and Fruits aisles.</div>'}</div>
    <div class="btns"><button class="btn alt" data-back>‹ Back</button></div>`;
  panel.open(html, (root) => {
    on(root, '[data-seed]', (el) => {
      const id = el.dataset.seed;
      if (PLANTS[id].room > free) seedPanel(pot, id);
      else api.doPlant(pot, id);
    });
    on(root, '[data-anyway]', () => api.doPlant(pot, chosen));
    on(root, '[data-cancel]', () => seedPanel(pot));
    on(root, '[data-back]', () => potPanel(pot));
  });
}

// An empty square of garden.
export function cellPanel(c, r) {
  const tile = state.tiles[`${c},${r}`];
  const pots = Object.entries(state.bag).filter(([k]) => k.startsWith('pot:'));
  const tiles = Object.entries(state.bag).filter(([k]) => k.startsWith('tile:'));
  const html = `<div class="row"><span class="big-emoji">🟫</span><div><h2>An empty square</h2><div class="sub">${tile ? `Paved with ${esc(TILES[tile].name.toLowerCase())}` : 'Dug soil'}</div></div></div>
    <h3>Put a pot here</h3>
    <div class="grid">${pots.length ? pots.map(([k, n]) => { const p = productByKey(k); const P = POTS[p.id]; return `<button class="tile" data-place="${k}"><span class="n">×${n}</span><span><i class="swatch" style="background:${P.colors[p.color]};width:30px;height:30px;border-radius:50%"></i></span>${esc(P.name)}<small>room ${P.space}</small></button>`; }).join('') : '<div class="sub">No pots in your bag.</div>'}</div>
    <h3>Lay a floor tile</h3>
    <div class="grid">${tiles.length ? tiles.map(([k, n]) => { const t = TILES[k.split(':')[1]]; return `<button class="tile" data-place="${k}"><span class="n">×${n}</span><span><i class="swatch" style="background:${t.colors[0]};width:30px;height:30px"></i></span>${esc(t.name)}</button>`; }).join('') : '<div class="sub">No tiles in your bag.</div>'}</div>
    ${tile ? '<div class="btns"><button class="btn alt small" data-lift>Lift the tile</button></div>' : ''}
    <div class="note" style="margin-top:12px">Pots, tiles and seeds come from <b>Yo Market</b>, down the path.</div>`;
  panel.open(html, (root) => {
    on(root, '[data-place]', (el) => { panel.close(); api.startPlace(el.dataset.place, { c, r }); });
    on(root, '[data-lift]', () => { liftTile(c, r); api.refresh(); cellPanel(c, r); });
  });
}

// ── The bag ────────────────────────────────────────────────────────────────

export function bagModal(tab = 'garden') {
  const tabs = [['garden', '🪴 For the garden'], ['harvest', '🧺 Harvest'], ['made', '🧁 Made']];
  let body = '';
  if (tab === 'garden') {
    const entries = Object.entries(state.bag);
    const mixes = Object.entries(state.scoops).filter(([, n]) => n > 0);
    body = `<div class="grid">${entries.map(([k, n]) => {
      const p = productByKey(k);
      let pic = '🌱', sub = '';
      if (p.type === 'seed') { pic = PLANTS[p.id].emoji; sub = `${seedWord(PLANTS[p.id])} · room ${PLANTS[p.id].room}`; }
      if (p.type === 'pot') { pic = `<i class="swatch" style="background:${POTS[p.id].colors[p.color]};width:30px;height:30px;border-radius:50%"></i>`; sub = `room ${POTS[p.id].space}`; }
      if (p.type === 'tile') { pic = `<i class="swatch" style="background:${TILES[p.id].colors[0]};width:30px;height:30px"></i>`; sub = 'floor tile'; }
      const placeable = p.type === 'pot' || p.type === 'tile';
      return `<${placeable ? 'button' : 'div'} class="tile" ${placeable ? `data-place="${k}"` : ''}><span class="n">×${n}</span><span>${pic}</span>${esc(p.name)}<small>${sub}</small>${placeable ? '<small>tap to place</small>' : ''}</${placeable ? 'button' : 'div'}>`;
    }).join('')}${mixes.map(([id, n]) => `<div class="tile"><span class="n">${n}</span><span>${MIXES[id].emoji}</span>${esc(MIXES[id].name)}<small>scoops</small></div>`).join('')}</div>
    ${entries.length || mixes.length ? '<div class="sub" style="margin-top:10px">Plant seeds by tapping a pot in your garden.</div>' : '<div class="note">Your bag is empty. Walk down the path to Yo Market to shop.</div>'}`;
  } else if (tab === 'harvest') {
    const list = Object.entries(state.produce).sort();
    body = list.length ? `<div class="grid">${list.map(([k, n]) => { const [id, q] = k.split(':'); return `<div class="tile"><span class="n">×${n}</span><span>${PLANTS[id].emoji}</span>${esc(PLANTS[id].name)}<small>${starsHtml(+q)}</small><small>${fmtMoney(starPrice(PLANTS[id].sell, +q))} each</small></div>`; }).join('')}</div>
      <div class="sub" style="margin-top:10px">Sell at the <b>We Buy!</b> counter in Yo Market, bake in the kitchen, or make perfume next to the cottage.</div>` : '<div class="note">Nothing picked yet. When a plant shows ✨, tap it and pick it.</div>';
  } else {
    const goods = Object.entries(state.goods);
    body = goods.length || state.perfumes.length ? `<div class="grid">${goods.map(([k, n]) => { const [id, q] = k.split(':'); const r = RECIPE_BY_ID[id]; return `<div class="tile"><span class="n">×${n}</span><span>${r.emoji}</span>${esc(r.name)}<small>${starsHtml(+q)}</small><small>${fmtMoney(starPrice(recipeValue(r), +q))} each</small></div>`; }).join('')}
      ${state.perfumes.map((p) => `<div class="tile"><div class="bottle"><b></b><i style="background:${p.color}"></i></div>${esc(p.name)}<small>${starsHtml(p.q)}</small><small>${fmtMoney(p.value)}</small></div>`).join('')}</div>` : '<div class="note">Nothing made yet. The kitchen and the perfume table are next to the cottage.</div>';
  }
  modal.open(`<h2>Your bag</h2><div class="tabs">${tabs.map(([id, t]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${t}</button>`).join('')}</div>${body}`, (root) => {
    on(root, '[data-tab]', (el) => bagModal(el.dataset.tab));
    on(root, '[data-place]', (el) => { modal.close(); api.startPlace(el.dataset.place); });
  }, { wide: true });
}

// ── The book: every plant and recipe ───────────────────────────────────────

export function bookModal(tab = 'plants', open = null) {
  const tabs = [['plants', '🌷 Plants'], ['recipes', '🧁 Recipes'], ['perfume', '🌸 Perfume']];
  let body = '';
  if (tab === 'plants') {
    if (open) {
      const def = PLANTS[open];
      body = `<div class="row"><span class="big-emoji">${def.emoji}</span><div><h2>${esc(def.name)}</h2><div class="sub">${esc(def.kind)} · ${fmtMoney(def.price)} for ${esc(def.start)} · needs ${def.room} room · ${fmtTime(def.hours * 3600)} to grow</div></div></div>
        <div id="tl" style="margin-top:12px"></div>
        <h3>In real life</h3><div class="note real">${esc(def.real)}</div>
        <h3>What it’s for</h3>${usesHtml(open)}
        <div class="btns"><button class="btn alt" data-back>‹ All plants</button></div>`;
    } else {
      body = `<div class="grid">${PLANT_IDS.map((id) => { const d = PLANTS[id]; return `<button class="tile" data-plant="${id}"><span>${d.emoji}</span>${esc(d.name)}<small>${fmtTime(d.hours * 3600)} · room ${d.room}</small><small>${d.perfume ? '🌸 perfume' : ''} ${recipesUsing(id).length ? '🧁 bake' : ''}</small></button>`; }).join('')}</div>`;
    }
  } else if (tab === 'recipes') {
    body = `<div class="sub">Flour, sugar, milk, bread, butter and eggs are free in the kitchen. Bring the fruit and flowers.</div>
      <div class="recipes" style="max-height:none;margin-top:10px">${RECIPES.map((r) => `<div class="recipe"><span>${r.emoji}</span><div><b>${esc(r.name)}${state.made[r.id] ? ' ✓' : ''}</b>${Object.entries(r.needs).map(([k, n]) => `${n}× ${PLANTS[k] ? PLANTS[k].emoji + ' ' + esc(PLANTS[k].name) : esc(k)}`).join(', ')}</div><b>${fmtMoney(recipeValue(r))}</b></div>`).join('')}</div>`;
  } else {
    body = `<p>Put <b>three</b> good flowers or fruits (${starsHtml(PERFUME_STARS)} or better) in the still. Three the same make a pure perfume; mix them for something new.</p>
      <h3>Can go in perfume</h3><div class="row wrap">${PLANT_IDS.filter((id) => PLANTS[id].perfume).map((id) => `<span class="chip ok">${PLANTS[id].emoji} ${esc(PLANTS[id].name)} · ${esc(PLANTS[id].part)}</span>`).join('')}</div>
      <h3>Can’t</h3><div class="uses">${PLANT_IDS.filter((id) => !PLANTS[id].perfume).map((id) => `<div class="use"><span>${PLANTS[id].emoji}</span><div><b>${esc(PLANTS[id].name)}</b>${esc(PLANTS[id].why)}</div></div>`).join('')}</div>`;
  }
  modal.open(`<h2>The garden book</h2><div class="tabs">${tabs.map(([id, t]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${t}</button>`).join('')}</div>${body}`, (root) => {
    on(root, '[data-tab]', (el) => bookModal(el.dataset.tab));
    on(root, '[data-plant]', (el) => bookModal('plants', el.dataset.plant));
    on(root, '[data-back]', () => bookModal('plants'));
    if (open) playTimeLapse(open, root.querySelector('#tl'));
  }, { wide: true });
}

// ── Digby ──────────────────────────────────────────────────────────────────

export function digModal() {
  if (state.digging) {
    modal.open('<h2>Digby is digging!</h2><p>Watch him go. Your new squares are nearly ready.</p>');
    return;
  }
  const opts = digOptions();
  modal.open(`<div class="row"><span class="big-emoji">⛏️</span><div><h2>Dig it bigger</h2><div class="sub">Digby digs new squares onto your garden.</div></div></div>
    <p style="margin-top:10px">Your garden is <b>${state.cols} × ${state.rows}</b> squares.</p>
    <div class="btns">${opts.length ? opts.map((o, i) => `<button class="btn ${o.cost > state.money ? 'alt' : ''}" data-dig="${i}" ${o.cost > state.money ? 'disabled' : ''}>${o.addCols ? '↔' : '↕'} ${esc(o.label)}: ${fmtMoney(o.cost)}</button>`).join('') : '<div class="note">Your garden is as big as it gets!</div>'}</div>
    ${opts.some((o) => o.cost > state.money) ? `<div class="sub" style="margin-top:8px">You have ${fmtMoney(state.money)}. Sell some harvest to save up.</div>` : ''}`, (root) => {
    on(root, '[data-dig]', (el) => {
      const o = opts[+el.dataset.dig];
      if (startDig(o)) { modal.close(); sfx.coins(); toast('Digby grabs his shovel! ⛏️', 'good'); api.refresh(); }
    });
  });
}

// ── Trolley and checkout ───────────────────────────────────────────────────

export function trolleyModal(atCheckout = false) {
  const M = api.market;
  const items = M.items;
  const total = M.total;
  const short = total - state.money;
  modal.open(`<h2>${atCheckout ? '🧾 Checkout' : '🛒 Your trolley'}</h2>
    ${items.length ? `<div class="plants-in">${items.map((k, i) => { const p = productByKey(k); return `<div class="pl"><span>${p.type === 'seed' ? PLANTS[p.id].emoji : p.type === 'mix' ? MIXES[p.id].emoji : p.type === 'pot' ? '🪴' : '🧱'}</span><div><b>${esc(p.name)}</b> <small>${p.type === 'pot' ? `room ${POTS[p.id].space}` : p.type === 'seed' ? esc(PLANTS[p.id].start) : ''}</small></div><span class="row"><b>${fmtMoney(p.price)}</b><button class="btn alt small" data-rm="${i}" aria-label="Put back">✕</button></span></div>`; }).join('')}</div>` : '<div class="note">Empty! Look at the shelves (walk up to one and press E) and tap things to put them in.</div>'}
    <div class="row spread" style="margin-top:14px;font-size:22px"><b>Total</b><b>${fmtMoney(total)}</b></div>
    <div class="sub">You have ${fmtMoney(state.money)}${short > 0 ? `: <b style="color:var(--bad)">${fmtMoney(short)} short</b>, put something back.` : '.'}</div>
    <div class="btns">${atCheckout && items.length ? `<button class="btn pink" data-pay ${short > 0 ? 'disabled' : ''}>Pay ${fmtMoney(total)}</button>` : ''}<button class="btn alt" data-close2>${atCheckout ? 'Not yet' : 'Keep shopping'}</button></div>`, (root) => {
    on(root, '[data-rm]', (el) => { M.removeItem(+el.dataset.rm); api.refresh(); trolleyModal(atCheckout); });
    on(root, '[data-close2]', () => modal.close());
    on(root, '[data-pay]', () => {
      const paid = checkout(items);
      if (paid === false) { sfx.wrong(); return; }
      modal.close();
      api.payAnimation(items.slice(), paid);
      M.clear();
      api.refresh();
    });
  });
}

// ── Selling ────────────────────────────────────────────────────────────────

export function sellModal() {
  const rows = [];
  for (const [k, n] of Object.entries(state.produce).sort()) { const [id, q] = k.split(':'); rows.push({ kind: 'produce', key: k, n, emoji: PLANTS[id].emoji, name: PLANTS[id].name, q: +q }); }
  for (const [k, n] of Object.entries(state.goods).sort()) { const [id, q] = k.split(':'); const r = RECIPE_BY_ID[id]; rows.push({ kind: 'goods', key: k, n, emoji: r.emoji, name: r.name, q: +q }); }
  state.perfumes.forEach((p, i) => rows.push({ kind: 'perfume', key: i, n: 1, emoji: '🧴', name: p.name, q: p.q, color: p.color }));
  const all = rows.reduce((s, r) => s + sellPrice(r.kind, r.key) * r.n, 0);
  modal.open(`<div class="row"><span class="big-emoji">🌻</span><div><h2>We buy!</h2><div class="sub">Mr Bloom buys your harvest, your baking and your perfume. More stars, more money.</div></div></div>
    ${rows.length ? `<div class="plants-in" style="margin-top:12px">${rows.map((r, i) => `<div class="pl"><span>${r.color ? `<div class="bottle" style="width:34px;height:44px"><b style="left:11px;right:11px;height:10px"></b><i style="background:${r.color};left:4px;right:4px;top:10px"></i></div>` : r.emoji}</span><div><b>${esc(r.name)}</b> ${starsHtml(r.q)}<br><small>${r.n} × ${fmtMoney(sellPrice(r.kind, r.key))}</small></div><span class="row">${r.n > 1 ? `<button class="btn small" data-sell="${i}" data-n="1">Sell 1</button>` : ''}<button class="btn small" data-sell="${i}" data-n="${r.n}">${r.n > 1 ? 'All' : 'Sell'} ${fmtMoney(sellPrice(r.kind, r.key) * r.n)}</button></span></div>`).join('')}</div>
      <div class="btns"><button class="btn pink block" data-all>Sell everything for ${fmtMoney(all)}</button></div>` : '<div class="note" style="margin-top:12px">You’ve nothing to sell yet. Grow something, pick it and bring it here!</div>'}`, (root) => {
    on(root, '[data-sell]', (el) => {
      const r = rows[+el.dataset.sell];
      const got = sell(r.kind, r.key, +el.dataset.n);
      if (got) { sfx.coins(); toast(`+${fmtMoney(got)} 💰`, 'good', 1600); api.refresh(); }
      sellModal();
    });
    on(root, '[data-all]', () => {
      let got = 0;
      for (const [k, n] of Object.entries(state.produce)) got += sell('produce', k, n);
      for (const [k, n] of Object.entries(state.goods)) got += sell('goods', k, n);
      while (state.perfumes.length) got += sell('perfume', 0);
      sfx.coins();
      toast(`Sold it all for ${fmtMoney(got)}! 💰`, 'good');
      api.refresh();
      sellModal();
    });
  });
}

// ── Help and "while you were away" ─────────────────────────────────────────

export function helpModal() {
  modal.open(`<h2>How to play</h2>
    <div class="uses" style="margin-top:10px">
      <div class="use"><span>🚶</span><div><b>Walk</b>Push the joystick in the bottom corner (with a finger or the mouse), or use WASD or the arrow keys. Drag anywhere else on the screen to look around; scroll or pinch to zoom.</div></div>
      <div class="use"><span>🛒</span><div><b>Shop at Yo Market</b>Follow the path. Take a trolley by the door, walk up to a shelf and press <kbd>E</kbd> to look at it. Tap things to put them in the trolley, then pay at the checkout.</div></div>
      <div class="use"><span>🪴</span><div><b>Set up your garden</b>Open your bag 🎒 and place pots and tiles on your squares. Tap a pot to fill it with potting mix and plant seeds.</div></div>
      <div class="use"><span>🌱</span><div><b>Give them room</b>Each plant needs room (shown as dots). Bigger pots hold more. Squash them in and they grow slower and lose stars.</div></div>
      <div class="use"><span>💧</span><div><b>Water</b>A watering lasts about 18 hours. Plants stop growing in dry soil. Tap a plant to see how much it has grown.</div></div>
      <div class="use"><span>⏳</span><div><b>Real days</b>Plants grow even when the game is closed. A marigold takes most of a day, a lemon tree three and a half. Come back and see!</div></div>
      <div class="use"><span>🧺</span><div><b>Pick, then choose</b>Sell at the <b>We Buy!</b> counter, bake in the kitchen, or turn the best flowers and fruit into perfume.</div></div>
      <div class="use"><span>⛏️</span><div><b>Grow your garden</b>Pay Digby at the sign by the path and he digs it bigger.</div></div>
    </div>
    <div class="btns"><button class="btn alt small" data-reset>Start again from scratch</button></div>`, (root) => {
    on(root, '[data-reset]', () => confirmBox('Start a brand new garden? Everything you have grown, bought and made will be gone.', 'Start again', () => api.resetAll()));
  });
}

export function awayModal(report, secs) {
  const ready = report.filter((r) => r.type === 'ready');
  const grew = report.filter((r) => r.type === 'grew');
  if (!ready.length && !grew.length) return false;
  modal.open(`<h2>While you were away…</h2><div class="sub">${fmtTime(secs)} went by in your garden.</div>
    <div class="plants-in" style="margin-top:12px">
      ${ready.map((r) => `<div class="pl"><span>${PLANTS[r.plant.type].emoji}</span><div><b>${esc(PLANTS[r.plant.type].name)}</b><br><small>is ready to pick!</small></div><span>✨</span></div>`).join('')}
      ${grew.map((r) => `<div class="pl"><span>${PLANTS[r.plant.type].emoji}</span><div><b>${esc(PLANTS[r.plant.type].name)}</b><br><small>grew ${pct(r.by)}%, now ${pct(r.plant.g)}%</small></div><span>🌱</span></div>`).join('')}
    </div>
    <div class="btns"><button class="btn block" data-close3>Let’s go!</button></div>`, (root) => on(root, '[data-close3]', () => modal.close()));
  return true;
}

// ── Shelf product card ─────────────────────────────────────────────────────

export function productCard(key, hasTrolley, onAdd) {
  const el = $('prodCard');
  if (!key) { el.classList.add('hidden'); return; }
  const p = productByKey(key);
  let info = '';
  if (p.type === 'seed') {
    const d = PLANTS[p.id];
    info = `${esc(d.kind)} from ${esc(d.start)} · needs <b>${d.room}</b> room · ${d.start === 'seeds' ? 'sprouts in minutes, ' : ''}ready in <b>${fmtTime(d.hours * 3600)}</b>${d.regrow ? ', then picks again' : ''}.<br>${d.perfume ? '🌸 perfume ✓' : '🌸 perfume ✗'} · ${recipesUsing(p.id).length ? `🧁 ${recipesUsing(p.id).length} ${recipesUsing(p.id).length === 1 ? 'recipe' : 'recipes'}` : '🧁 not for baking'} · sells ${fmtMoney(d.sell)} each`;
  }
  if (p.type === 'pot') info = `Holds <b>${POTS[p.id].space}</b> room of plants. Needs ${POTS[p.id].space} ${POTS[p.id].space === 1 ? 'scoop' : 'scoops'} of potting mix.`;
  if (p.type === 'mix') info = `${MIXES[p.id].scoops} scoops. ${esc(MIXES[p.id].info)}`;
  if (p.type === 'tile') info = 'Covers one garden square. Pots can stand on it.';
  el.innerHTML = `<div class="row spread"><div><h2>${p.type === 'seed' ? PLANTS[p.id].emoji + ' ' : ''}${esc(p.name)}</h2></div><span class="price">${fmtMoney(p.price)}</span></div>
    <div class="sub" style="margin:4px 0 10px">${info}</div>
    <div class="row">${hasTrolley ? '<button class="btn pink" data-add>🛒 Put in trolley</button>' : '<span class="note warn">Take a trolley from the bay by the door first!</span>'}${p.type === 'seed' ? '<button class="btn alt" data-book>📖 More</button>' : ''}</div>`;
  el.classList.remove('hidden');
  el.querySelector('[data-add]')?.addEventListener('click', () => onAdd(key));
  el.querySelector('[data-book]')?.addEventListener('click', () => { sfx.tap(); bookModal('plants', p.id); });
}

export { save };
