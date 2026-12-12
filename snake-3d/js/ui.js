// ---------- Screens and HUD drawing ----------
//
// Small, stateless helpers: each takes what it needs and paints it. The App
// in main.js decides when to call them.

import { GENES, geneFraction, defaultGenome } from './brain.js';
import { SKINS } from './skins.js';
import { needXp, MAX_LEVEL } from './world.js';
import { SIM_SECONDS } from './trainer.js';

export const $ = (id) => document.getElementById(id);
export const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'm' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n)));

// ------------------------------------------------------------------ toasts
export function toast(text, kind = ''){
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), 2300);
}

export function flash(kind){
  const f = $('flash');
  f.className = kind;
  f.style.transition = 'none';
  f.style.opacity = '1';
  requestAnimationFrame(() => { f.style.transition = ''; f.style.opacity = '0'; });
}

// ------------------------------------------------------------------ hud
const relation = (s, hero) => (s.hero ? 'you' : s.level < hero.level ? 'food' : s.level === hero.level ? 'even' : 'danger');

export function hudStats(hero, coins){
  $('hudLevel').textContent = hero.level;
  const need = needXp(hero.level);
  const f = hero.level >= MAX_LEVEL ? 1 : hero.xp / need;
  $('hudXp').style.width = (f * 100).toFixed(1) + '%';
  $('hudXpText').textContent = hero.level >= MAX_LEVEL ? 'MAX' : `${Math.floor(f * 100)}% to Lv ${hero.level + 1}`;
  $('hudSpeed').textContent = hero.speedStat;
  $('hudCoins').textContent = fmt(coins);
}

export function leaders(world){
  const hero = world.hero;
  const alive = world.snakes.filter((s) => s.alive).sort((a, b) => b.level - a.level || b.xp - a.xp);
  const top = alive.slice(0, 5);
  const rows = top.map((s, i) => row(s, i + 1));
  if (hero && hero.alive && !top.includes(hero)){
    rows.push('<li class="gap">…</li>');
    rows.push(row(hero, alive.indexOf(hero) + 1));
  }
  $('leaders').innerHTML = rows.join('');
  function row(s, rank){
    const rel = hero ? relation(s, hero) : 'food';
    const name = s.hero ? (s.name === 'You' ? 'You' : '🤖 ' + s.name) : (s.boss ? '👑 ' : '') + s.name;
    return `<li class="${s.hero ? 'you' : ''}"><span class="n">${rank}</span><span class="nm">${esc(name)}</span><span class="lv ${rel}">Lv ${s.level}</span></li>`;
  }
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function minimap(world){
  const cv = $('minimap');
  const g = cv.getContext('2d');
  const W = cv.width, R = world.R, k = (W / 2 - 4) / R;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(143,214,103,.55)';
  g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,107,94,.9)'; g.lineWidth = 3; g.stroke();
  const hero = world.hero;
  for (const s of world.snakes){
    if (!s.alive || s.hero) continue;
    const rel = hero ? relation(s, hero) : 'food';
    g.fillStyle = rel === 'food' ? '#1f9e4c' : rel === 'even' ? '#e89400' : '#d81f35';
    const r = s.boss ? 4.5 : 1.6 + Math.min(3, s.level * 0.15);
    g.beginPath(); g.arc(W / 2 + s.x * k, W / 2 + s.z * k, r, 0, 7); g.fill();
  }
  if (hero && hero.alive){
    g.fillStyle = '#fff'; g.strokeStyle = '#152033'; g.lineWidth = 2;
    g.beginPath(); g.arc(W / 2 + hero.x * k, W / 2 + hero.z * k, 5, 0, 7); g.fill(); g.stroke();
  }
}

export function sprintRing(stamina, on){
  $('sprintRing').style.strokeDashoffset = (276.5 * (1 - stamina)).toFixed(1);
  $('btnSprint').classList.toggle('on', on);
}

// ------------------------------------------------------------------ shop
export function shopUpgrades(state){
  $('shopCoins').textContent = fmt(state.coins);
  const lc = state.nextLevelCost, sc = state.nextSpeedCost;
  $('upLevelNow').textContent = state.startLevel;
  $('upLevelNext').textContent = lc === null ? 'max' : state.startLevel + 1;
  $('upSpeedNow').textContent = state.startSpeed;
  $('upSpeedNext').textContent = sc === null ? 'max' : state.startSpeed + 1;
  setBuy($('buyLevel'), lc, state.coins);
  setBuy($('buySpeed'), sc, state.coins);
  setSell($('sellLevel'), state.levelRefund, 'level');
  setSell($('sellSpeed'), state.speedRefund, 'speed');
}

function setSell(btn, refund, what){
  btn.hidden = refund === null;
  if (refund !== null) btn.textContent = `Ditch 1 ${what} · get 🪙 ${fmt(refund)} back`;
}

function setBuy(btn, cost, coins){
  if (cost === null){ btn.textContent = 'Maxed out'; btn.disabled = true; btn.className = 'buy wearing'; return; }
  btn.disabled = coins < cost;
  btn.className = 'buy' + (coins < cost ? ' cant' : '');
  btn.textContent = coins < cost ? `🪙 ${fmt(cost)} · need ${fmt(cost - coins)} more` : `Buy for 🪙 ${fmt(cost)}`;
}

/** Build the two skin grids. thumbs: id → data URL (may be partial). */
export function skinGrids(state, selected, thumbs, onPick){
  for (const [boxId, kind] of [['gridPatterns', 'pattern'], ['gridShapes', 'shape']]){
    const box = $(boxId);
    box.innerHTML = '';
    for (const s of SKINS.filter((k) => k.kind === kind)){
      const el = document.createElement('button');
      el.className = 'skin' + (kind === 'shape' ? ' weird' : '') + (s.id === selected ? ' sel' : '');
      el.dataset.id = s.id;
      const owned = state.owns(s.id), wearing = state.skin === s.id;
      const price = wearing ? '<span class="pr wear">Wearing</span>' : owned ? '<span class="pr own">Owned</span>' : `<span class="pr">🪙 ${fmt(s.price)}</span>`;
      el.innerHTML = `<img alt="" ${thumbs[s.id] ? `src="${thumbs[s.id]}"` : ''}><span class="nm">${esc(s.name)}</span>${price}`;
      el.addEventListener('click', () => onPick(s.id));
      box.appendChild(el);
    }
  }
}

export function skinThumb(id, url){
  const img = document.querySelector(`.skin[data-id="${id}"] img`);
  if (img) img.src = url;
}

export function skinInfo(state, skin){
  $('shopCoins').textContent = fmt(state.coins);
  $('skinKind').textContent = skin.kind === 'shape' ? 'Weird & wonderful' : 'Pattern';
  $('skinName').textContent = skin.name;
  $('skinBlurb').textContent = skin.blurb || (skin.price ? 'A new paint job. Same snake underneath.' : 'The one you hatched with.');
  const btn = $('skinAction');
  btn.disabled = false;
  if (state.skin === skin.id){ btn.className = 'buy wearing'; btn.textContent = 'Wearing'; btn.disabled = true; }
  else if (state.owns(skin.id)){ btn.className = 'buy owned'; btn.textContent = 'Wear it'; }
  else if (state.coins >= skin.price){ btn.className = 'buy'; btn.textContent = `Buy for 🪙 ${fmt(skin.price)}`; }
  else { btn.className = 'buy cant'; btn.textContent = `🪙 ${fmt(skin.price)} · need ${fmt(skin.price - state.coins)} more`; btn.disabled = true; }
  const sell = $('skinSell');
  sell.hidden = !(skin.price && state.owns(skin.id));
  sell.textContent = `Ditch it · get 🪙 ${fmt(skin.price)} back`;
}

// ------------------------------------------------------------------ lab
export function labStats(state, trainer){
  const b = state.brain;
  $('labGen').textContent = b.generation || 0;
  $('labAi').textContent = b.generation ? (b.championFit || 0).toFixed(2) : '–';
  const pr = state.playerRate;
  $('labYou').textContent = pr === null ? '–' : pr.toFixed(2);
  $('labYouNote').textContent = pr === null ? 'play a game first' : `levels / min, last ${Math.min(8, state.runs.length)} games`;
  $('labPool').textContent = fmt(state.pool.reports);
  $('labPoolNote').textContent = `rival lives learned from · ${fmt(state.pool.improvements)} better brains kept`;
  $('labTeach').checked = b.teachRivals !== false;
  genes(b.champion || defaultGenome());
  chartGenerations(state);
  chartCurves(state);
}

function genes(g){
  const def = defaultGenome();
  $('genes').innerHTML = GENES.map((d) => {
    const f = geneFraction(g, d), f0 = geneFraction(def, d);
    return `<div class="gene" title="${esc(d.tip)}"><div class="top">${esc(d.label)}<span>${esc(d.tip)}</span></div>` +
      `<div class="bar"><i style="width:${(f * 100).toFixed(1)}%"></i><u style="left:${(f0 * 100).toFixed(1)}%"></u></div></div>`;
  }).join('');
}

const AI = '#7a5cff', YOU = '#ff8a1f', GRID = 'rgba(21,32,51,.08)', TXT = '#5a6b84';

function chartBase(cv){
  const g = cv.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = cv.clientWidth || 560, H = Math.round(W * 220 / 560);
  if (cv.width !== W * dpr){ cv.width = W * dpr; cv.height = H * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.font = '600 11px system-ui, sans-serif';
  return { g, W, H, L: 34, R: 10, T: 10, B: 24 };
}

function axes(c, yMax, xLabel, xMax, xTicks, xMin = 0){
  const { g, W, H, L, R, T, B } = c;
  g.strokeStyle = GRID; g.fillStyle = TXT; g.lineWidth = 1;
  const steps = 4;
  for (let i = 0; i <= steps; i++){
    const y = T + (H - T - B) * (1 - i / steps);
    g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke();
    const v = (yMax * i) / steps;
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillText(yMax >= 10 ? Math.round(v) : v.toFixed(1), L - 6, y);
  }
  g.textBaseline = 'top';
  xTicks.forEach((xt, i) => {
    const x = L + (W - L - R) * ((xt - xMin) / Math.max(1, xMax - xMin));
    // The end labels sit inside the plot so they never run off the edge.
    g.textAlign = i === 0 && x - L < 8 ? 'left' : i === xTicks.length - 1 && W - R - x < 8 ? 'right' : 'center';
    g.fillText(String(xt), x, H - B + 6);
  });
  // The axis name goes in the middle, between the 1/4 and 3/4 ticks.
  g.textAlign = 'center';
  g.fillText(xLabel, (L + W - R) / 2, H - B + 6);
}

function chartGenerations(state){
  const c = chartBase($('chartGen'));
  const { g, W, H, L, R, T, B } = c;
  const hist = state.brain.history || [];
  const you = state.playerRate;
  if (!hist.length){
    g.fillStyle = TXT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 14px system-ui, sans-serif';
    g.fillText('Train a generation to start the chart', W / 2, H / 2);
    return;
  }
  const yMax = Math.max(0.5, you || 0, ...hist.map((h) => h.best)) * 1.15;
  const g0 = hist[0].gen, gN = hist[hist.length - 1].gen;
  const xMax = Math.max(gN, g0 + 5);
  const q = (f) => Math.round(g0 + (xMax - g0) * f);
  axes(c, yMax, 'generation', xMax, [...new Set([g0, q(0.25), q(0.75), xMax])], g0);
  const X = (gen) => L + (W - L - R) * ((gen - g0) / Math.max(1, xMax - g0));
  const Y = (v) => T + (H - T - B) * (1 - v / yMax);
  if (you !== null){
    g.strokeStyle = YOU; g.lineWidth = 2.5; g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(L, Y(you)); g.lineTo(W - R, Y(you)); g.stroke(); g.setLineDash([]);
  }
  // Each generation's score is a few games' worth, so it jumps about. Show
  // every score as a faint dot, and the trend as a line through the average
  // of the last five.
  g.fillStyle = 'rgba(122,92,255,.35)';
  for (const h of hist){ g.beginPath(); g.arc(X(h.gen), Y(h.best), h.newChamp ? 3.5 : 2.5, 0, 7); g.fill(); }
  g.strokeStyle = AI; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath();
  hist.forEach((h, i) => {
    const win = hist.slice(Math.max(0, i - 4), i + 1);
    const v = win.reduce((t, w) => t + w.best, 0) / win.length;
    if (i) g.lineTo(X(h.gen), Y(v)); else g.moveTo(X(h.gen), Y(v));
  });
  g.stroke();
}

function chartCurves(state){
  const c = chartBase($('chartCurve'));
  const { g, W, H, L, R, T, B } = c;
  const ai = state.brain.championCurve;
  const youRun = state.playerBestRun;
  const you = youRun ? youRun.curve : null;
  if (!ai && !you){
    g.fillStyle = TXT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 14px system-ui, sans-serif';
    g.fillText('Play a game or train the AI to fill this in', W / 2, H / 2);
    return;
  }
  const all = [...(ai || []), ...(you || [])];
  const lo = Math.min(...all), hi = Math.max(...all);
  const yMax = Math.max(lo + 3, hi + 1);
  const xMax = SIM_SECONDS;
  axes(c, yMax, 'seconds', xMax, [0, 50, 100, 150]);
  const X = (sec) => L + (W - L - R) * (sec / xMax);
  const Y = (v) => T + (H - T - B) * (1 - v / yMax);
  const step = (curve, col) => {
    g.strokeStyle = col; g.lineWidth = 2.5;
    g.beginPath();
    curve.forEach((v, i) => {
      const x = X(Math.min(xMax, i * 5));
      if (i === 0) g.moveTo(x, Y(v)); else { g.lineTo(x, Y(curve[i - 1])); g.lineTo(x, Y(v)); }
    });
    g.stroke();
    // A dot where the game ended early (eaten).
    if (curve.length - 1 < xMax / 5){
      const i = curve.length - 1;
      g.fillStyle = col; g.beginPath(); g.arc(X(i * 5), Y(curve[i]), 4, 0, 7); g.fill();
    }
  };
  if (you) step(you, YOU);
  if (ai) step(ai, AI);
}
