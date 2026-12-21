// ---------- Milbil.recipes ----------
//
// Search a big recipe book, pick a recipe that looks good, and tick off the
// ingredients while you cook: each one goes into the bowl. Finish a recipe
// for a star (and a gem if it was hard), then spend them on Milbils to stand
// round the edge of your screen.
//
// Pages (the address after #):
//   #/                 home: popular searches and the kinds of food
//   #/search/<words>   search results
//   #/cat/<cat>        one kind of food
//   #/recipe/<id>      a recipe with its tick boxes and the kitchen
//   #/my               My Recipes: everything you've made
//   #/shop             the Milbil Shop

import { loadRecipes, RECIPES, BY_ID, CATS, picURL, picColour } from './data.js';
import { buildIndex, search, suggest } from './search.js';
import { Kitchen, tileURL, lookup } from './kitchen.js';
import { state, save, finish, buy, toggleAway, onChange } from './store.js';
import { initBorder, cheer, PRICES } from './border.js';
import { CAST, castHTML } from './cast.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const esc = (s) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let kitchen = null;

const POPULAR = ['no-bake cheesecake', 'pancakes', 'chocolate chip cookies', 'pizza', 'cupcakes', 'smoothie',
  'brownies', 'banana bread', 'spaghetti', 'tacos', 'ice cream', 'hot chocolate', 'sushi', 'fairy bread',
  'lemonade', 'nachos', 'muffins', 'fried rice'];

// ---------- little pieces ----------

const LEVEL = { easy: '🟢 Easy', medium: '🟠 Medium', hard: '🟣 Hard' };

function timeText(r) {
  const m = r.mins >= 60 ? `${Math.floor(r.mins / 60)} h${r.mins % 60 ? ` ${r.mins % 60} min` : ''}` : `${r.mins} min`;
  return r.wait ? `${m} + ${r.wait}` : m;
}

const grownUp = (r) => r.steps.some(s => /grown-?up|oven|stove|boil|fry|frying|knife|hot oil|grill|blender/i.test(s));

/** A recipe's photo, with a coloured box and a grey question mark if there isn't one. */
function picHTML(r, cls = '') {
  return `<div class="pic ${cls}" style="--c:${picColour(r)}"><span class="q">?</span>` +
    `<img src="${picURL(r)}" alt="" loading="lazy" onload="this.parentNode.classList.add('ok')" ` +
    `onerror="this.remove()"></div>`;
}

function card(r) {
  const made = state.made[r.id];
  return `<a class="card" href="#/recipe/${encodeURIComponent(r.id)}">
    ${picHTML(r)}
    <div class="body">
      <b>${esc(r.name)}</b>
      <span class="meta"><span class="lvl ${r.level}">${LEVEL[r.level]}${r.level === 'hard' ? ' 💎' : ''}</span>
      <span>⏱ ${r.mins} min</span></span>
      ${made ? `<span class="made">✓ Made ${made.count > 1 ? `${made.count} times` : ''}</span>` : ''}
    </div></a>`;
}

function grid(list, more = 0) {
  const PAGE = 48;
  const shown = list.slice(0, PAGE + more);
  return `<div class="grid">${shown.map(card).join('')}</div>` +
    (list.length > shown.length ? `<button class="more btn" data-more="${more + PAGE}">Show more recipes (${list.length - shown.length} left)</button>` : '');
}

function toast(html, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = html;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), ms);
}

function wallet() {
  $('#stars').textContent = state.stars;
  $('#gems').textContent = state.gems;
}

// ---------- pages ----------

function home() {
  const tiles = Object.entries(CATS).map(([id, c]) => {
    const r = RECIPES.find(x => x.cat === id && !x.variant);
    const n = RECIPES.filter(x => x.cat === id).length;
    return `<a class="cat" href="#/cat/${id}">${r ? picHTML(r) : ''}<span><b>${c.emoji} ${c.name}</b><i>${n} recipes</i></span></a>`;
  }).join('');
  view.innerHTML = `
    <section class="hero">
      <div class="chef">${castHTML('chef')}</div>
      <div>
        <h1>What shall we cook today?</h1>
        <p>Search ${RECIPES.length} recipes. Tick the ingredients as you go, finish a recipe for a ⭐,
           and a 💎 if it was a hard one. Spend them on Milbils for your screen!</p>
        <div class="chips">${POPULAR.map(p => `<a class="chip" href="#/search/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}
          <button class="chip surprise" id="surprise">🎲 Surprise me!</button></div>
      </div>
    </section>
    <h2>Kinds of food</h2>
    <div class="cats">${tiles}</div>`;
  $('#surprise').onclick = () => {
    const r = RECIPES[Math.random() * RECIPES.length | 0];
    location.hash = `#/recipe/${encodeURIComponent(r.id)}`;
  };
}

let lastSearch = '';
function results(q) {
  $('#q').value = q;
  const fresh = q !== lastSearch;
  lastSearch = q;
  const show = () => {
    const { results: list, fixed, unknown, empty } = search(q);
    if (empty) { location.hash = '#/'; return; }
    if (!list.length) {
      view.innerHTML = `<div class="nothing">
        <div class="sad">${castHTML('snooze')}</div>
        <h2>Sorry, no recipes found</h2>
        <p>We couldn’t find anything for “${esc(q)}”. Try another food, like:</p>
        <div class="chips">${POPULAR.slice(0, 8).map(p => `<a class="chip" href="#/search/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div>
      </div>`;
      return;
    }
    view.innerHTML = `
      <div class="found">
        ${fixed ? `<p class="fixed">Showing recipes for <b>${esc(fixed)}</b> <span>(you typed “${esc(q)}”)</span></p>` : ''}
        <h2>${list.length} recipe${list.length === 1 ? '' : 's'} for “${esc(fixed || q)}”</h2>
      </div>
      <div id="list">${grid(list)}</div>`;
    moreButton(list);
  };
  if (!fresh) return show();
  view.innerHTML = `<div class="searching"><div class="hunt">${castHTML('brainy')}</div>
    <p>Milbil is looking through ${RECIPES.length} recipes for <b>${esc(q)}</b>…</p><div class="dots"><i></i><i></i><i></i></div></div>`;
  setTimeout(show, 650);
}

function moreButton(list) {
  view.onclick = (e) => {
    const b = e.target.closest('[data-more]');
    if (!b) return;
    $('#list').innerHTML = grid(list, +b.dataset.more);
  };
}

function category(cat) {
  const c = CATS[cat];
  if (!c) { location.hash = '#/'; return; }
  const list = RECIPES.filter(r => r.cat === cat);
  view.innerHTML = `<div class="found"><h2>${c.emoji} ${c.name} <small>${list.length} recipes</small></h2></div>
    <div id="list">${grid(list)}</div>`;
  moreButton(list);
}

function recipe(id) {
  const r = BY_ID.get(id);
  if (!r) {
    view.innerHTML = `<div class="nothing"><h2>Sorry, no recipe found</h2><p><a href="#/">Back to the start</a></p></div>`;
    return;
  }
  const ticks = new Set(state.ticks[id] || []);
  const made = state.made[id];
  const reward = r.level === 'hard' ? 'a ⭐ star and a 💎 gem' : 'a ⭐ star';
  view.innerHTML = `
    <button class="back btn" id="back">← Back</button>
    <article class="recipe">
      <header class="rhead">
        ${picHTML(r, 'big')}
        <div>
          <h1>${esc(r.name)}</h1>
          <div class="meta big"><span class="lvl ${r.level}">${LEVEL[r.level]}</span>
            <span>⏱ ${esc(timeText(r))}</span><span>🍽️ Serves ${r.serves}</span>
            ${grownUp(r) ? '<span class="adult">🧑‍🍳 Grown-up help</span>' : ''}</div>
          <p class="reward">Tick every ingredient to earn ${reward}!
            ${made ? `<br><small>You’ve made this ${made.count === 1 ? 'once' : `${made.count} times`}.</small>` : ''}</p>
          <div class="tags">${r.tags.slice(0, 8).map(t => `<a href="#/search/${encodeURIComponent(t)}">#${esc(t)}</a>`).join('')}</div>
        </div>
      </header>
      <div class="cook">
        <section class="ings">
          <h2>Ingredients <span id="count"></span></h2>
          <ul>${r.ing.map((line, i) => `<li><label class="${ticks.has(i) ? 'done' : ''}">
              <input type="checkbox" data-i="${i}" ${ticks.has(i) ? 'checked' : ''}>
              <span class="box" aria-hidden="true"></span>
              <img class="tile" src="${tileURL(line)}" alt="">
              <span class="txt">${esc(line)}</span></label></li>`).join('')}</ul>
          <button class="btn ghost" id="reset">↺ Start again</button>
        </section>
        <section class="stage">
          <canvas id="kitchen" aria-label="The mixing bowl"></canvas>
          <p class="hint">Tick an ingredient and watch it go in!</p>
        </section>
      </div>
      <section class="steps">
        <h2>How to make it</h2>
        <ol>${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      </section>
    </article>`;
  $('#back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));
  const photo = new Image();
  photo.src = picURL(r);
  kitchen = new Kitchen($('#kitchen'), r, photo);
  kitchen.restore([...ticks]);
  if (ticks.size === r.ing.length) { kitchen.finale = 5; }
  const count = () => { $('#count').textContent = `${ticks.size} / ${r.ing.length}`; };
  count();
  view.querySelectorAll('.ings input').forEach(box => {
    box.onchange = () => {
      const i = +box.dataset.i;
      box.closest('label').classList.toggle('done', box.checked);
      if (box.checked) ticks.add(i); else ticks.delete(i);
      state.ticks[id] = [...ticks];
      if (!ticks.size) delete state.ticks[id];
      save();
      kitchen.set(i, box.checked);
      count();
      if (box.checked && ticks.size === r.ing.length) done(r);
    };
  });
  $('#reset').onclick = () => {
    for (const box of view.querySelectorAll('.ings input')) {
      if (box.checked) { box.checked = false; box.onchange(); }
    }
  };
}

function done(r) {
  kitchen.finish();
  const won = finish(r);
  delete state.ticks[r.id];
  save();
  const wait = Math.max(1500, (kitchen.queue.length + (kitchen.actor ? 1 : 0)) * 1400 + 1500);
  setTimeout(() => {
    if (!document.body.contains(kitchen?.canvas) || kitchen.recipe !== r) return;
    cheer();
    const pop = document.createElement('div');
    pop.className = 'popup';
    pop.innerHTML = `<div class="panel">
      <h2>You made ${esc(r.name)}!</h2>
      ${won.again
        ? `<p>You already earned today’s star for this recipe. Try a different recipe for another ⭐!</p>`
        : `<p class="won"><span class="fly">⭐ +1</span>${won.gem ? '<span class="fly gem">💎 +1</span>' : ''}</p>
           <p>${won.gem ? 'A hard recipe! You earned a star <b>and</b> a gem.' : 'You earned a star!'}
           Spend it in the <a href="#/shop">Milbil Shop</a>.</p>`}
      <div class="row"><a class="btn" href="#/my">📖 My Recipes</a><a class="btn" href="#/shop">🛍️ Milbil Shop</a>
      <button class="btn ghost" id="close">Keep looking</button></div></div>`;
    document.body.appendChild(pop);
    pop.onclick = (e) => { if (e.target === pop || e.target.closest('#close') || e.target.closest('a')) pop.remove(); };
    wallet();
  }, wait);
}

function myRecipes() {
  const made = Object.entries(state.made).map(([id, m]) => ({ r: BY_ID.get(id), m })).filter(x => x.r)
    .sort((a, b) => b.m.last - a.m.last);
  const cooking = Object.entries(state.ticks).map(([id, t]) => ({ r: BY_ID.get(id), t })).filter(x => x.r && x.t.length);
  const date = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const tiles = (r) => `<div class="tiles">${r.ing.slice(0, 12).map(line => {
    const v = lookup(line);
    return `<img src="${tileURL(line)}" alt="${esc(line)}" title="${esc(line)}" class="${v.pic === 'unknown' ? 'unknown' : ''}">`;
  }).join('')}${r.ing.length > 12 ? `<span>+${r.ing.length - 12}</span>` : ''}</div>`;
  view.innerHTML = `
    <div class="found"><h2>📖 My Recipes</h2>
      <p>${made.length ? `You’ve made ${made.length} recipe${made.length === 1 ? '' : 's'}. Here’s what each one should look like, and everything that went in.`
        : 'Recipes you finish will show up here. Search for something yummy and tick off the ingredients!'}</p></div>
    ${cooking.length ? `<h3>Still cooking</h3><div class="mine">${cooking.map(({ r, t }) => `
      <a class="minecard" href="#/recipe/${encodeURIComponent(r.id)}">${picHTML(r)}<div class="body"><b>${esc(r.name)}</b>
      <span class="meta">${t.length} of ${r.ing.length} ingredients in</span>${tiles(r)}</div></a>`).join('')}</div>` : ''}
    ${made.length ? `<h3>Made</h3><div class="mine">${made.map(({ r, m }) => `
      <a class="minecard" href="#/recipe/${encodeURIComponent(r.id)}">${picHTML(r)}<div class="body"><b>${esc(r.name)}</b>
      <span class="meta"><span class="lvl ${r.level}">${LEVEL[r.level]}</span> Made ${m.count === 1 ? 'once' : `${m.count} times`}
      · last on ${date(m.last)}</span>${tiles(r)}</div></a>`).join('')}</div>`
      : `<div class="nothing small"><div class="sad">${castHTML('chef')}</div><p>Nothing here yet.</p>
         <div class="chips">${POPULAR.slice(0, 6).map(p => `<a class="chip" href="#/search/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div></div>`}`;
}

function shop() {
  const owned = (id) => state.border.filter(b => b.id === id).length;
  const priceText = (p) => p.gems ? `💎 ${p.gems}` : `⭐ ${p.stars}`;
  const can = (p) => p.gems ? state.gems >= p.gems : state.stars >= p.stars;
  const item = (c) => {
    const p = PRICES[c.id] || { stars: 2 };
    return `<div class="item ${c.greta ? 'greta' : ''}">
      <div class="who">${castHTML(c.id)}</div>
      <b>${esc(c.name)}</b>
      ${c.greta ? '<span class="rare">✨ Greta’s drawing</span>' : ''}
      ${owned(c.id) ? `<span class="own">You have ${owned(c.id)}</span>` : ''}
      <button class="btn buy" data-id="${c.id}" ${can(p) ? '' : 'disabled'}>${priceText(p)}</button></div>`;
  };
  view.innerHTML = `
    <div class="found"><h2>🛍️ Milbil Shop</h2>
      <p>Buy Milbils to stand round the edge of your screen. Stars come from finishing any recipe, gems from hard ones.
      You have <b>⭐ ${state.stars}</b> and <b>💎 ${state.gems}</b>.</p></div>
    <h3>Greta’s Milbils <small>(rare, for gems)</small></h3>
    <div class="shop">${CAST.filter(c => c.greta).map(item).join('')}</div>
    <h3>Milbils <small>(for stars)</small></h3>
    <div class="shop">${CAST.filter(c => !c.greta).sort((a, b) => (PRICES[a.id]?.stars || 9) - (PRICES[b.id]?.stars || 9)).map(item).join('')}</div>
    ${state.border.length ? `<h3>Your border</h3><p class="note">Tap a Milbil to put it away or bring it back out.</p>
      <div class="mineb">${state.border.map(b => `<button class="mbtn ${b.away ? 'away' : ''}" data-uid="${b.uid}"
        title="${b.away ? 'Put out' : 'Put away'}">${castHTML(b.id)}</button>`).join('')}</div>` : ''}`;
  view.onclick = (e) => {
    const b = e.target.closest('.buy');
    if (b) {
      const p = PRICES[b.dataset.id] || { stars: 2 };
      if (buy(b.dataset.id, p)) {
        toast(`${castHTML(b.dataset.id)} <span>A new Milbil joined your border!</span>`);
        wallet();
        shop();
      }
      return;
    }
    const m = e.target.closest('.mbtn');
    if (m) { toggleAway(+m.dataset.uid); shop(); }
  };
}

// ---------- search bar ----------

function initSearch() {
  const form = $('#search'), input = $('#q'), list = $('#suggest');
  let pick = -1;
  const close = () => { list.hidden = true; pick = -1; };
  input.addEventListener('input', () => {
    const s = suggest(input.value, 7);
    pick = -1;
    list.innerHTML = s.map((r, k) => `<li data-id="${esc(r.id)}" data-k="${k}"><span class="sw" style="--c:${picColour(r)}">` +
      `<img src="${picURL(r)}" alt="" onerror="this.remove()"></span>${esc(r.name)}</li>`).join('');
    list.hidden = !s.length;
  });
  input.addEventListener('keydown', (e) => {
    const items = [...list.children];
    if (list.hidden || !items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pick = (pick + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, k) => li.classList.toggle('on', k === pick));
    } else if (e.key === 'Enter' && pick >= 0) {
      e.preventDefault();
      location.hash = `#/recipe/${encodeURIComponent(items[pick].dataset.id)}`;
      close();
      input.blur();
    } else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    e.preventDefault();
    location.hash = `#/recipe/${encodeURIComponent(li.dataset.id)}`;
    close();
    input.blur();
  });
  input.addEventListener('blur', () => setTimeout(close, 150));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    close();
    const q = input.value.trim();
    if (!q) return;
    lastSearch = '';
    location.hash = `#/search/${encodeURIComponent(q)}`;
    input.blur();
  });
}

// ---------- pages by address ----------

function route() {
  kitchen?.destroy();
  kitchen = null;
  view.onclick = null;
  document.querySelectorAll('.popup').forEach(p => p.remove());
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [page, ...rest] = h.split('/');
  const arg = rest.join('/');
  document.body.dataset.page = page || 'home';
  if (page === 'search') results(arg);
  else if (page === 'cat') category(arg);
  else if (page === 'recipe') recipe(arg);
  else if (page === 'my') myRecipes();
  else if (page === 'shop') shop();
  else { $('#q').value = ''; home(); }
  if (page !== 'search') scrollTo(0, 0);
}

async function start() {
  view.innerHTML = `<div class="searching"><div class="hunt">${castHTML('chef')}</div><p>Opening the recipe book…</p></div>`;
  await loadRecipes();
  buildIndex(RECIPES);
  if (!state.welcomed) {        // one star to start, so the shop makes sense straight away
    state.welcomed = true;
    state.stars += 1;
    save();
    setTimeout(() => toast(`${castHTML('chef')} <span>Welcome! Here’s a free ⭐ to spend in the Milbil Shop.</span>`, 4200), 800);
  }
  wallet();
  onChange(wallet);
  initBorder();
  initSearch();
  addEventListener('hashchange', route);
  route();
}

// For testing from the console: MilbilRecipes.kitchen.step(0.1) runs the bowl on without waiting for frames.
window.MilbilRecipes = { get kitchen() { return kitchen; }, search, state };

start();
