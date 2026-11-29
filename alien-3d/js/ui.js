// ---------- Everything you click ----------
//
// The HUD along the top, the dock along the bottom, one drawer at a time (a
// side panel on wide screens, a bottom sheet on phones), the periodic table
// and other pop-ups, and the toasts.
//
// Drawers are re-rendered as HTML strings a few times a second and only
// swapped in when the string changes, so countdowns and prices tick without
// any per-element bookkeeping. While a finger or mouse button is down inside
// the drawer it is left alone, so a button can never vanish mid-click.

import {
  VESSELS, VBY, KIND_ICON, KIND_NAME, TIERS, TIER_HINT, WATER, ELEMENTS, SYSTEMS, SYS_BY, GOALS,
  FUEL_PACKS, ASTRONAUT_COST, NATURAL, ASTEROID_TYPES, elementOf, colorOf, basePrice, digOf,
} from './data.js';
import { getSystem, bodyById, describeBody } from './universe.js';
import { now, WATER_TO_FUEL } from './state.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function fmt(n){
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString('en-US');
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'k';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M';
  return (n / 1e9).toFixed(2) + 'B';
}
const amt = (a) => (a < 10 ? (Math.floor(a * 10) / 10).toFixed(1) : fmt(a));
const secs = (s) => { s = Math.max(0, Math.ceil(s)); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };
const rate = (x) => (x >= 10 ? fmt(x) : x >= 1 ? x.toFixed(1) : x.toFixed(2));

function bodyIcon(b){
  if (b.home) return '🌍';
  if (b.kind === 'gateway') return '🌀';
  if (b.kind === 'asteroid') return '☄️';
  if (b.key === 'mars') return '🔴';
  return { rocky: '🌑', lava: '🌋', ocean: '🌊', frozen: '🧊', gas: '🪐', icegiant: '🔵' }[b.type] || '🪐';
}

const elChip = (z) => `<span class="el-chip" style="--c:${colorOf(z)}">${elementOf(z).sym}</span>`;

const PANEL_TITLE = { shop: '🛒 Shop', market: '💰 Market', fleet: '🚀 Fleet', explore: '🔭 Explore', goals: '🎯 Goals', stars: '🌌 Star map' };

export class UI {
  constructor(game, scene, sound){
    this.g = game;
    this.scene = scene;
    this.sound = sound;
    this.panel = null;
    this.sel = null;
    this.tabs = { shop: 'crew' };
    this.pick = { vid: null, crew: null };
    this.preview = null;
    this.filter = 'range';
    this.keepWater = false;
    this.warpPick = {};
    this.hold = false;
    this.lastHtml = '';
    this.clock = 0;
    this.hudClock = 0;
    this.toastQueue = [];

    this.drawer = $('drawer');
    this.dBody = $('dBody');
    this.dTitle = $('dTitle');
    this.modal = $('modal');
    this.mBody = $('mBody');

    this._bind();
    this.renderHud();
    if (!this.g.s.seenHelp) this.help();
  }

  // ---------------------------------------------------------------- wiring
  _bind(){
    document.querySelectorAll('.dock [data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound.ui();
        const p = btn.dataset.panel;
        if (p === 'table') return this.table();
        if (this.panel === p) this.close(); else this.open(p);
      });
    });
    $('dClose').addEventListener('click', () => { this.sound.ui(); this.close(); });
    $('hCargo').addEventListener('click', () => { this.sound.ui(); this.open('market'); });
    $('hFuel').addEventListener('click', () => { this.sound.ui(); this.open('shop', 'fuel'); });
    $('hCrew').addEventListener('click', () => { this.sound.ui(); this.open('shop', 'crew'); });
    $('hEl').addEventListener('click', () => { this.sound.ui(); this.table(); });
    $('hSys').addEventListener('click', () => { this.sound.ui(); this.open('stars'); });
    $('btnHome').addEventListener('click', () => { this.sound.ui(); this.scene.overview(); });
    $('btnHelp').addEventListener('click', () => { this.sound.ui(); this.help(); });
    $('btnSound').addEventListener('click', () => this.toggleSound());
    $('guide').addEventListener('click', () => this._guideGo());

    this.drawer.addEventListener('pointerdown', () => { this.hold = true; });
    window.addEventListener('pointerup', () => { setTimeout(() => { this.hold = false; }, 60); });
    window.addEventListener('pointercancel', () => { this.hold = false; });

    this.dBody.addEventListener('click', (e) => this._act(e));
    this.mBody.addEventListener('click', (e) => this._act(e));
    this.dBody.addEventListener('pointerover', (e) => {
      const card = e.target.closest('[data-preview]');
      this.preview = card ? card.dataset.preview : null;
    });
    this.dBody.addEventListener('pointerleave', () => { this.preview = null; });
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal || e.target.closest('.mclose')) this.closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase();
      if (k === 'escape'){
        if (!this.modal.classList.contains('hidden')) this.closeModal();
        else if (this.panel) this.close();
        else this.scene.overview();
      }
      const map = { s: 'shop', m: 'market', f: 'fleet', e: 'explore', g: 'goals', u: 'stars' };
      if (map[k]){ this.panel === map[k] ? this.close() : this.open(map[k]); }
      if (k === 'p') this.table();
      if (k === 'h') this.scene.overview();
    });

    this.scene.cam.onTap = (x, y, touch) => {
      const id = this.scene.pick(x, y, touch);
      if (id) this.select(id);
      else if (this.panel === 'body') this.close();
    };
    let hoverAt = 0;
    this.scene.cam.onHover = (x, y) => {
      const t = performance.now();
      if (t - hoverAt < 70) return;
      hoverAt = t;
      this.scene.hovered = this.scene.pick(x, y, false);
      this.scene.canvas.style.cursor = this.scene.hovered ? 'pointer' : 'grab';
    };
  }

  toggleSound(){
    this.g.s.sound = !this.g.s.sound;
    this.sound.enabled = this.g.s.sound;
    $('btnSound').textContent = this.g.s.sound ? '🔊' : '🔇';
    this.g.save();
  }

  // ---------------------------------------------------------------- panels
  open(panel, tab){
    if (panel !== 'body'){
      this.sel = null;
      this.scene.select(null);
    }
    if (tab) this.tabs[panel] = tab;
    this.panel = panel;
    document.body.classList.add('drawer-open');
    this.drawer.classList.remove('hidden');
    this.drawer.dataset.panel = panel;
    document.querySelectorAll('.dock [data-panel]').forEach((b) => b.classList.toggle('on', b.dataset.panel === panel));
    this.lastHtml = '';
    this.dBody.scrollTop = 0;
    this.render(true);
  }

  close(){
    if (this.panel === 'body'){
      this.sel = null;
      this.scene.select(null);
      this.scene.cam.follow = null;
    }
    this.panel = null;
    this.preview = null;
    document.body.classList.remove('drawer-open');
    this.drawer.classList.add('hidden');
    document.querySelectorAll('.dock [data-panel]').forEach((b) => b.classList.remove('on'));
  }

  select(id){
    const b = bodyById(id);
    if (!b) return;
    if (b.sys !== this.g.s.current) this.switchSystem(b.sys);
    if (this.sel !== id){ this.pick = { vid: null, crew: null }; }
    this.sel = id;
    this.scene.select(id);
    this.scene.focus(id);
    this.sound.ui();
    this.open('body');
  }

  switchSystem(sys){
    if (!this.g.s.unlocked.includes(sys)) return;
    this.g.s.current = sys;
    this.g.save();
    this.sel = null;
    this.scene.select(null);
    this.scene.build(sys);
    this.renderHud();
  }

  render(force){
    if (!this.panel || (this.hold && !force)) return;
    let html = '', title = '';
    switch (this.panel){
      case 'body': { const b = bodyById(this.sel); if (!b) return this.close(); title = `${bodyIcon(b)} ${esc(b.name)}`; html = this.renderBody(b); break; }
      case 'shop': html = this.renderShop(); break;
      case 'market': html = this.renderMarket(); break;
      case 'fleet': html = this.renderFleet(); break;
      case 'explore': html = this.renderExplore(); break;
      case 'goals': html = this.renderGoals(); break;
      case 'stars': html = this.renderStars(); break;
    }
    title = title || PANEL_TITLE[this.panel];
    if (this.dTitle.innerHTML !== title) this.dTitle.innerHTML = title;
    if (html !== this.lastHtml){
      const top = this.dBody.scrollTop;
      this.dBody.innerHTML = html;
      this.dBody.scrollTop = top;
      this.lastHtml = html;
    }
  }

  // ---------------------------------------------------------------- a world
  renderBody(b){
    const g = this.g, s = g.s, def = SYS_BY[b.sys];
    const known = g.isKnown(b.id);
    const crew = g.crewAt(b.id), cap = g.capacity(b.id);
    let h = `<div class="sub">${describeBody(b)} · ${b.au.toFixed(2)} AU from ${esc(def.star)}</div>`;
    const fact = b.fact || (b.kind === 'asteroid' ? ASTEROID_TYPES[b.aType].blurb : '');
    if (fact) h += `<p class="fact">${esc(fact)}</p>`;

    h += '<div class="rows">';
    if (b.home){
      h += `<div class="row"><span>At home</span><b>🧑‍🚀 ${s.idle} astronaut${s.idle === 1 ? '' : 's'} ready</b></div>`;
      h += `<div class="row"><span>Mission Control</span><b>+${g.grantPerSec()} 🪙 / second</b></div>`;
    } else if (b.kind === 'gateway'){
      h += `<div class="row"><span>Crew</span><b>🧑‍🚀 ${crew}</b></div>`;
      h += `<div class="row"><span>Bonus</span><b>+${2 * def.exotic} 🪙 / second</b></div>`;
    } else {
      const { dist, base } = g.reach(b);
      if (base) h += `<div class="row"><span>Distance</span><b>${dist.toFixed(2)} AU from ${esc(base.name)}${base.home ? '' : ' ⛽'}</b></div>`;
      const people = crew > 0 ? `🧑‍🚀 ${crew} / ${cap}` : cap > 0 ? `Nobody yet · room for ${cap}` : (b.gas ? 'Nowhere to land: needs a crewed station' : 'Nobody yet');
      h += `<div class="row"><span>Astronauts</span><b>${people}</b></div>`;
      const coming = g.incoming(b.id);
      if (coming > 0) h += `<div class="row"><span>On the way</span><b>🚀 ${coming} astronaut${coming === 1 ? '' : 's'}</b></div>`;
      const st = g.stations(b.id);
      if (st.length) h += `<div class="row"><span>In orbit</span><b>${st.map((v) => `<span title="${esc(VBY[v].name)}">🛰️</span>`).join('')} ${st.length}</b></div>`;
      if (crew > 0){
        const worth = b.worth * g.mult(b) * crew;
        h += `<div class="row"><span>Mining</span><b>≈ ${fmt(worth)} 🪙 / min of stuff</b></div>`;
      }
      if (crew > 0 && b.water > 0) h += `<div class="row"><span>Fuel depot</span><b>💧 Water here: flights can launch from ${esc(b.name)}</b></div>`;
    }
    h += '</div>';

    // what is here, and how much each astronaut digs of it
    if (b.kind !== 'gateway'){
      if (known){
        const rates = g.digRates(b.id);
        const byZ = new Map(rates.map((r) => [r.z, r.perMin]));
        const per = g.mult(b);
        h += `<h3>${crew > 0 && !b.home ? 'Mining now' : 'What is here'}</h3>`;
        h += '<div class="deps">';
        const list = (b.dig || []).slice().sort((a, c) => (a.z === 0) - (c.z === 0) || basePrice(a.z) - basePrice(c.z));
        for (const d of list){
          const e = elementOf(d.z);
          const tier = d.z === 0 ? { name: 'Rare', color: WATER.color } : TIERS[e.tier];
          const r = byZ.get(d.z);
          const right = b.home ? '' : r != null ? `<b>${rate(r)}</b><small>/min</small>`
            : `<b>${rate(d.perMin * per)}</b><small>/min each</small>`;
          h += `<div class="dep${d.z === 0 ? ' water' : ''}">${d.z === 0 ? '<span class="el-chip" style="--c:#5ad1ff">💧</span>' : elChip(d.z)}
            <div class="nm">${e.name}<small style="color:${tier.color}">${tier.name}</small></div><div class="rt">${right}</div></div>`;
        }
        h += '</div>';
        if (!b.home) h += `<p class="note">${crew > 0 ? 'Mined stuff goes into your 📦 cargo hold. Sell it at the 💰 Market.' : 'Each astronaut digs a different amount of each thing: shovel-loads of common stuff, only crumbs of rare stuff.'}</p>`;
      } else {
        h += '<h3>What is here</h3><div class="unknown">❔ Nobody knows yet. Send a 🛰️ probe to survey it, or land a crew.</div>';
      }
    }

    if (!b.home && b.kind !== 'gateway') h += this.renderLaunch(b);
    return h;
  }

  _launchOptions(b){
    const g = this.g;
    const opts = [];
    for (const v of VESSELS){
      if (!(g.s.owned[v.id] > 0)) continue;
      const c = g.check(v.id, b.id);
      opts.push({ v, c });
    }
    return opts;
  }

  renderLaunch(b){
    const g = this.g;
    const opts = this._launchOptions(b);
    let h = '<h3>Send a vessel</h3>';
    if (!opts.length){
      return h + `<div class="empty">You don't have any vessels yet.<button class="btn" data-act="shop" data-tab="vessels">🛒 Go to the Shop</button></div>`;
    }
    const usable = opts.filter((o) => o.c.ok || o.c.noFuel);
    let cur = opts.find((o) => o.v.id === this.pick.vid && (o.c.ok || o.c.noFuel));
    if (!cur){
      const want = g.isKnown(b.id) ? ['rocket', 'star', 'sat'] : ['sat', 'rocket', 'star'];
      for (const k of want){
        cur = usable.find((o) => o.v.kind === k && (k !== 'sat' || !g.isKnown(b.id) || o.v.crew > 0));
        if (cur) break;
      }
      cur = cur || usable[0];
      this.pick.vid = cur ? cur.v.id : null;
      this.pick.crew = null;
    }

    h += '<div class="vopts">';
    for (const o of opts){
      const ok = o.c.ok || o.c.noFuel;
      const info = ok ? `${secs(o.c.eta)} · ${o.c.fuel} ⛽` : esc(o.c.reason);
      h += `<button class="vopt${cur && cur.v.id === o.v.id ? ' on' : ''}${ok ? '' : ' off'}" data-act="pickv" data-id="${o.v.id}" ${ok ? '' : 'disabled'}>
        <span class="vi">${KIND_ICON[o.v.kind]}</span><span class="vn">${o.v.name}<small>×${g.idle(o.v.id)} · ${o.v.crew} seat${o.v.crew === 1 ? '' : 's'}</small></span>
        <span class="vx">${info}</span></button>`;
    }
    h += '</div>';

    if (!cur && opts.some((o) => o.c.reason === 'All of them are busy' && g.reach(b).dist <= (o.v.kind === 'star' ? Infinity : o.v.range))){
      return h + `<div class="empty">Your vessels that can reach ${esc(b.name)} are all flying. Wait for one to come home, or buy another.<button class="btn" data-act="shop" data-tab="vessels">🛒 Shop</button></div>`;
    }
    if (!cur){
      const { dist } = g.reach(b);
      const need = VESSELS.filter((v) => v.kind !== 'star' && v.range >= dist && (v.kind !== 'rocket' || !b.gas || g.capacity(b.id) > 0));
      const tip = need.length ? `It is ${dist.toFixed(2)} AU away. A <b>${need[0].name}</b> (${fmt(need[0].cost)} 🪙) can make it.` : 'None of your vessels can go there right now.';
      return h + `<div class="empty">${tip}<button class="btn" data-act="shop" data-tab="vessels">🛒 Shop</button></div>`;
    }

    const c = cur.c, v = cur.v;
    if (c.maxCrew > 0){
      if (this.pick.crew == null) this.pick.crew = c.maxCrew;
      this.pick.crew = Math.max(c.minCrew, Math.min(c.maxCrew, this.pick.crew));
      h += `<div class="stepper"><span>Astronauts aboard</span>
        <button data-act="crew" data-d="-1" ${this.pick.crew <= c.minCrew ? 'disabled' : ''}>−</button>
        <b>🧑‍🚀 ${this.pick.crew}</b>
        <button data-act="crew" data-d="1" ${this.pick.crew >= c.maxCrew ? 'disabled' : ''}>+</button></div>`;
    } else this.pick.crew = 0;

    const what = v.kind === 'sat' ? (v.crew > 0 ? 'It will stay in orbit as a station.' : 'It will survey the world and stay in orbit.')
      : 'It drops the crew off, then flies home to be used again.';
    h += `<p class="note">${what} Leaves from ${esc(c.base.name)}. ${v.kind === 'sat' ? 'One-way trip.' : 'Fuel covers the trip there and back.'}</p>`;
    if (c.noFuel){
      h += `<button class="btn big warn" data-act="shop" data-tab="fuel">⛽ Need ${c.fuel} fuel (you have ${Math.floor(this.g.s.fuel)}). Buy fuel</button>`;
    } else {
      h += `<button class="btn big go" data-act="launch">${KIND_ICON[v.kind]} Launch ${v.name} · ${c.fuel} ⛽ · ${secs(c.eta)}</button>`;
    }
    return h;
  }

  // ---------------------------------------------------------------- shop
  renderShop(){
    const g = this.g, s = g.s, tab = this.tabs.shop || 'crew';
    let h = `<div class="tabs">
      <button data-act="tab" data-p="shop" data-t="crew" class="${tab === 'crew' ? 'on' : ''}">🧑‍🚀 Astronauts</button>
      <button data-act="tab" data-p="shop" data-t="vessels" class="${tab === 'vessels' ? 'on' : ''}">🚀 Vessels</button>
      <button data-act="tab" data-p="shop" data-t="fuel" class="${tab === 'fuel' ? 'on' : ''}">⛽ Fuel</button></div>`;

    if (tab === 'crew'){
      h += `<div class="hero-card"><div class="big-ico">🧑‍🚀</div><div>
        <b>Astronauts</b><p>They fly your vessels and mine the worlds they land on. Each one digs a different amount of each element.</p>
        <p class="muted">At home: <b>${s.idle}</b> · Everyone: <b>${g.totalCrew()}</b></p></div></div>`;
      h += '<div class="grid2">';
      for (const n of [1, 5, 10, 25]){
        const cost = n * ASTRONAUT_COST;
        h += `<button class="buybox" data-act="hire" data-n="${n}" ${s.coins < cost ? 'disabled' : ''}>
          <span>Hire ${n}</span><b>${fmt(cost)} 🪙</b></button>`;
      }
      h += '</div>';
      return h;
    }

    if (tab === 'fuel'){
      h += `<div class="hero-card"><div class="big-ico">⛽</div><div>
        <b>Fuel tank: ${fmt(s.fuel)} ⛽</b><p>Every flight burns fuel. Longer trips and bigger vessels burn more. Rockets need enough for the trip there and back.</p></div></div>`;
      h += '<div class="grid2">';
      FUEL_PACKS.forEach((p, i) => {
        const each = p.cost / p.n;
        h += `<button class="buybox" data-act="fuel" data-i="${i}" ${s.coins < p.cost ? 'disabled' : ''}>
          <span>${fmt(p.n)} ⛽</span><b>${fmt(p.cost)} 🪙</b><small>${each < 1 ? `${Math.round((1 - each) * 100)}% off` : '1 🪙 each'}</small></button>`;
      });
      h += '</div>';
      const w = Math.floor(s.inv[0] || 0);
      h += `<div class="hero-card water"><div class="big-ico">💧</div><div><b>Refinery</b>
        <p>Water can be split into hydrogen and oxygen, which is real rocket fuel. 1 💧 → ${WATER_TO_FUEL} ⛽.</p>
        <button class="btn" data-act="refine" ${w < 1 ? 'disabled' : ''}>Refine ${w} 💧 into ${fmt(w * WATER_TO_FUEL)} ⛽</button></div></div>`;
      return h;
    }

    for (const kind of ['rocket', 'sat', 'star']){
      h += `<h3>${KIND_ICON[kind]} ${KIND_NAME[kind]}</h3>`;
      if (kind === 'sat') h += '<p class="note">Satellites fly one way and stay in orbit. They survey worlds, add room for more astronauts, and are the only way to live at a gas giant.</p>';
      if (kind === 'star') h += '<p class="note">Warp saucers open up other star systems. Once there, they can fly anywhere in it.</p>';
      for (const v of VESSELS.filter((x) => x.kind === kind)){
        const owned = s.owned[v.id] || 0;
        const reach = kind === 'star' ? `🌌 ${fmt(v.warp)} ly` : `📡 ${v.range} AU`;
        h += `<div class="vcard" data-preview="${kind === 'star' ? '' : v.id}">
          <div class="vi">${KIND_ICON[kind]}</div>
          <div class="vinfo"><b>${v.name}</b>${owned ? `<span class="own">×${owned}</span>` : ''}
            <small>${esc(v.blurb)}</small>
            <div class="stats"><span>🧑‍🚀 ${v.crew}</span><span>${reach}</span><span>⚡ ${v.speed}×</span><span>⛽ ${v.fuel}${kind === 'star' ? '' : '/AU'}</span></div></div>
          <button class="price" data-act="buy" data-id="${v.id}" ${s.coins < v.cost ? 'disabled' : ''}>${fmt(v.cost)} 🪙</button></div>`;
      }
    }
    return h;
  }

  // ---------------------------------------------------------------- market
  renderMarket(){
    const g = this.g, s = g.s;
    const rows = [];
    let total = 0;
    for (const [k, a] of Object.entries(s.inv)){
      const z = +k;
      if (a < 0.05) continue;
      const p = g.price(z);
      const n = Math.floor(a);
      const value = Math.round(n * p);
      if (!(this.keepWater && z === 0)) total += value;
      rows.push({ z, a, n, p, value, tr: g.trend(z) });
    }
    rows.sort((a, b) => b.value - a.value || b.a - a.a);
    let h = `<div class="hero-card"><div class="big-ico">📦</div><div><b>Cargo worth ${fmt(total)} 🪙</b>
      <p>Your colonies keep digging. Prices go up and down every few minutes, so sell when the arrow is green ▲.</p></div></div>`;
    h += `<div class="sellbar"><button class="btn big go" data-act="sellall" ${total < 1 ? 'disabled' : ''}>💰 Sell everything · ${fmt(total)} 🪙</button>
      <button class="toggle ${this.keepWater ? 'on' : ''}" data-act="keepwater">💧 Keep water</button></div>`;
    if (!rows.length){
      return h + '<div class="empty">Your cargo hold is empty. Land astronauts on a world and they will start mining.</div>';
    }
    h += '<div class="mkt">';
    for (const r of rows){
      const e = elementOf(r.z);
      const arrow = r.tr > 0 ? '<i class="up">▲</i>' : r.tr < 0 ? '<i class="dn">▼</i>' : '<i>•</i>';
      h += `<div class="mrow">${r.z === 0 ? '<span class="el-chip" style="--c:#5ad1ff">💧</span>' : elChip(r.z)}
        <div class="nm">${e.name}<small>${amt(r.a)} in the hold</small></div>
        <div class="pr">${r.p} 🪙 ${arrow}<small>each</small></div>
        <button class="btn sm" data-act="sell" data-z="${r.z}" ${r.n < 1 ? 'disabled' : ''}>${r.n < 1 ? 'Digging…' : `Sell ${fmt(r.value)}`}</button></div>`;
    }
    h += '</div>';
    return h;
  }

  // ---------------------------------------------------------------- fleet
  renderFleet(){
    const g = this.g, s = g.s, t = now();
    let h = '<h3>Flights</h3>';
    if (!s.missions.length) h += '<div class="empty small">Nothing in the air. Tap a world to send a vessel.</div>';
    else {
      h += '<div class="list">';
      for (const m of s.missions.slice().sort((a, b) => a.t1 - b.t1)){
        const v = VBY[m.v];
        const dest = m.kind === 'warp' ? SYS_BY[m.to].name : bodyById(m.to)?.name;
        const back = m.arrived;
        const left = back ? m.t2 - t : m.t1 - t;
        const pct = back ? (t - m.t1) / (m.t2 - m.t1) : (t - m.t0) / (m.t1 - m.t0);
        h += `<div class="frow" ${m.kind === 'warp' ? '' : `data-act="goto" data-id="${m.to}"`}>
          <span class="vi">${KIND_ICON[v.kind]}</span>
          <div class="nm">${v.name} ${back ? '← home from' : '→'} ${esc(dest)}<small>${m.crew ? `🧑‍🚀 ${m.crew} · ` : ''}${back ? 'back' : 'arrives'} in ${secs(left)}</small>
          <div class="bar"><i style="width:${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%"></i></div></div></div>`;
      }
      h += '</div>';
    }
    h += '<h3>Your vessels</h3>';
    const own = VESSELS.filter((v) => s.owned[v.id] > 0 || s.missions.some((m) => m.v === v.id));
    if (!own.length) h += '<div class="empty small">None yet.<button class="btn" data-act="shop" data-tab="vessels">🛒 Shop</button></div>';
    else {
      h += '<div class="list">';
      for (const v of own){
        const owned = s.owned[v.id] || 0, idle = g.idle(v.id);
        h += `<div class="frow"><span class="vi">${KIND_ICON[v.kind]}</span><div class="nm">${v.name}
          <small>${v.kind === 'sat' ? `${owned} waiting to launch` : `${idle} ready · ${owned - idle} flying`}</small></div></div>`;
      }
      h += '</div>';
    }
    h += '<h3>Colonies</h3>';
    const cols = g.colonies().map((id) => bodyById(id)).filter((b) => b && b.kind !== 'gateway');
    if (!cols.length) h += '<div class="empty small">No colonies yet.</div>';
    else {
      h += '<div class="list">';
      cols.sort((a, b) => b.worth * g.crewAt(b.id) - a.worth * g.crewAt(a.id));
      for (const b of cols.slice(0, 80)){
        const crew = g.crewAt(b.id);
        h += `<div class="frow" data-act="goto" data-id="${b.id}"><span class="vi">${bodyIcon(b)}</span>
          <div class="nm">${esc(b.name)}${b.water > 0 ? ' 💧' : ''}<small>${SYS_BY[b.sys].short} · 🧑‍🚀 ${crew}/${g.capacity(b.id)} · ≈ ${fmt(b.worth * g.mult(b) * crew)} 🪙/min</small></div></div>`;
      }
      if (cols.length > 80) h += `<div class="empty small">…and ${cols.length - 80} more</div>`;
      h += '</div>';
    }
    return h;
  }

  // ---------------------------------------------------------------- explore
  renderExplore(){
    const g = this.g, S = getSystem(g.s.current);
    const f = this.filter;
    const maxRange = this._bestRange();
    const items = [];
    for (const b of S.bodies){
      if (b.home || b.kind === 'gateway') continue;
      const { dist } = g.reach(b);
      const crew = g.crewAt(b.id), known = g.isKnown(b.id);
      if (f === 'range' && dist > maxRange) continue;
      if (f === 'new' && known) continue;
      if (f === 'water' && !(known && b.water > 0)) continue;
      if (f === 'mine' && crew <= 0) continue;
      if (f === 'room' && !(crew > 0 && g.room(b.id) > 0)) continue;
      if (f === 'planets' && b.kind !== 'planet') continue;
      items.push({ b, dist, crew, known });
    }
    items.sort((a, b) => a.dist - b.dist);
    const filters = [['range', '📡 In range'], ['new', '❔ Unexplored'], ['water', '💧 Water'], ['mine', '🏠 Colonies'], ['room', '➕ Has room'], ['planets', '🪐 Planets']];
    let h = `<div class="sub">${esc(S.def.name)}: ${S.planets.length} planets, ${S.asteroids.length} asteroids · ${g.colonies().filter((id) => bodyById(id)?.sys === S.def.id).length} colonised</div>`;
    h += `<div class="chips-row">${filters.map(([k, n]) => `<button class="toggle ${f === k ? 'on' : ''}" data-act="filter" data-f="${k}">${n}</button>`).join('')}</div>`;
    if (f === 'range' && !isFinite(maxRange)) h += '';
    if (f === 'range' && maxRange <= 0) h += '<div class="empty small">Buy a vessel to see what it can reach.</div>';
    if (!items.length) return h + '<div class="empty small">Nothing matches.</div>';
    h += '<div class="list">';
    for (const it of items.slice(0, 70)){
      const b = it.b;
      const probe = g.bestVessel(b.id, 'probe');
      const land = g.bestVessel(b.id, 'land');
      const tags = [];
      if (it.crew > 0) tags.push(`🧑‍🚀${it.crew}`);
      else if (it.known) tags.push('🔍');
      if (it.known && b.water > 0) tags.push('💧');
      h += `<div class="xrow"><div class="nm" data-act="goto" data-id="${b.id}"><span class="vi">${bodyIcon(b)}</span>
        <span>${esc(b.name)} <em>${tags.join(' ')}</em><small>${describeBody(b)} · ${it.dist.toFixed(2)} AU</small></span></div>
        <div class="qa">${probe ? `<button class="btn sm ghost" data-act="quick" data-k="probe" data-id="${b.id}" title="Send ${VBY[probe.vid].name}">🛰️ ${probe.c.fuel}⛽</button>` : ''}
        ${land ? `<button class="btn sm" data-act="quick" data-k="land" data-id="${b.id}" title="Send ${VBY[land.vid].name}">🚀 ${land.c.fuel}⛽</button>` : ''}</div></div>`;
    }
    if (items.length > 70) h += `<div class="empty small">…and ${items.length - 70} more. Try a filter.</div>`;
    h += '</div>';
    return h;
  }

  _bestRange(){
    let r = 0;
    for (const [vid, n] of Object.entries(this.g.s.owned)){
      if (!n) continue;
      const v = VBY[vid];
      r = Math.max(r, v.kind === 'star' ? Infinity : v.range);
    }
    return r;
  }

  // ---------------------------------------------------------------- goals
  renderGoals(){
    const g = this.g;
    let h = `<div class="sub">${Object.keys(g.s.goals).length} of ${GOALS.length} done</div><div class="list">`;
    for (const goal of GOALS){
      const done = !!g.s.goals[goal.id];
      const [have, need] = goal.prog(g);
      const pct = Math.min(1, have / need);
      h += `<div class="goal${done ? ' done' : ''}"><span class="gi">${done ? '✅' : goal.icon}</span>
        <div class="nm">${goal.name}<small>${goal.desc}</small>
        ${done ? '' : `<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div><small>${fmt(have)} / ${fmt(need)}</small>`}</div>
        <span class="rw">+${fmt(goal.reward)} 🪙</span></div>`;
    }
    return h + '</div>';
  }

  // ---------------------------------------------------------------- stars
  renderStars(){
    const g = this.g, s = g.s, t = now();
    const saucers = VESSELS.filter((v) => v.kind === 'star' && s.owned[v.id] > 0);
    let h = '<p class="note">Your vessels unlock a new star system when they can fly far enough to reach it. Buy warp saucers in the Shop.</p><div class="list">';
    for (const def of SYSTEMS){
      const unlocked = s.unlocked.includes(def.id);
      const flying = s.missions.find((m) => m.kind === 'warp' && m.to === def.id && !m.arrived);
      let act = '';
      if (unlocked){
        act = def.id === s.current ? '<span class="here">📍 You are here</span>'
          : `<button class="btn sm go" data-act="view" data-sys="${def.id}">Go there</button>`;
      } else if (flying){
        act = `<span class="here">🛸 Arrives in ${secs(flying.t1 - t)}</span>`;
      } else {
        const opts = saucers.map((v) => ({ v, c: g.checkWarp(v.id, def.id) }));
        const ok = opts.find((o) => o.c.ok) || opts.find((o) => o.c.noFuel);
        if (ok){
          act = ok.c.ok
            ? `<button class="btn sm go" data-act="warp" data-sys="${def.id}" data-id="${ok.v.id}">🛸 Send ${ok.v.name} · 🧑‍🚀 ${ok.c.maxCrew} · ${fmt(ok.c.fuel)} ⛽ · ${secs(ok.c.eta)}</button>`
            : `<button class="btn sm warn" data-act="shop" data-tab="fuel">⛽ Needs ${fmt(ok.c.fuel)} fuel</button>`;
        } else {
          const need = VESSELS.find((v) => v.kind === 'star' && v.warp >= def.ly);
          const why = opts.length ? esc(opts[opts.length - 1].c.reason) : '';
          act = `<span class="lock">🔒 ${why || `Needs a saucer that reaches ${def.ly} ly`}${need ? ` · ${need.name} ${fmt(need.cost)} 🪙` : ''}</span>`;
        }
      }
      h += `<div class="star${unlocked ? ' open' : ''}"><div class="sdot" style="--c:${def.starColor};--g:${def.glow}"></div>
        <div class="nm">${def.name}<small>${def.ly ? `${def.ly.toLocaleString('en-US')} light-years` : 'Home'} · ${def.starType} · ${def.planets.length} planets</small>
        <p>${esc(def.fact)}</p>${act}</div></div>`;
    }
    return h + '</div>';
  }

  // ---------------------------------------------------------------- clicks
  _act(e){
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const d = el.dataset, g = this.g;
    switch (d.act){
      case 'tab': this.tabs[d.p] = d.t; this.sound.ui(); this.lastHtml = ''; this.dBody.scrollTop = 0; break;
      case 'shop': this.sound.ui(); this.open('shop', d.tab); return;
      case 'buy':
        if (g.buyVessel(d.id)){ this.sound.buy(); this.toast(`${KIND_ICON[VBY[d.id].kind]} Bought a <b>${VBY[d.id].name}</b>!`); }
        else this.sound.deny();
        break;
      case 'hire':
        if (g.hire(+d.n)){ this.sound.buy(); this.toast(`🧑‍🚀 ${d.n} astronaut${d.n === '1' ? '' : 's'} joined the crew!`); }
        else this.sound.deny();
        break;
      case 'fuel':
        if (g.buyFuel(+d.i)){ this.sound.fuel(); this.toast(`⛽ +${fmt(FUEL_PACKS[+d.i].n)} fuel`); }
        else this.sound.deny();
        break;
      case 'refine': {
        const w = g.refineWater();
        if (w){ this.sound.fuel(); this.toast(`💧 → ⛽ Refined ${w} water into ${fmt(w * WATER_TO_FUEL)} fuel`); }
        break;
      }
      case 'sell': {
        const c = g.sell(+d.z);
        if (c){ this.sound.coin(); this.toast(`💰 Sold ${elementOf(+d.z).name} for <b>${fmt(c)} 🪙</b>`); }
        break;
      }
      case 'sellall': {
        const c = g.sellAll(this.keepWater);
        if (c){ this.sound.cash(); this.toast(`💰 Sold the lot for <b>${fmt(c)} 🪙</b>`, 'gold'); }
        break;
      }
      case 'keepwater': this.keepWater = !this.keepWater; this.sound.ui(); break;
      case 'pickv': this.pick.vid = d.id; this.pick.crew = null; this.sound.ui(); break;
      case 'crew': this.pick.crew = (this.pick.crew || 0) + +d.d; this.sound.ui(); break;
      case 'launch': {
        const m = g.launch(this.pick.vid, this.sel, this.pick.crew || 0);
        if (m){ this.pick.crew = null; } else this.sound.deny();
        break;
      }
      case 'quick': {
        const best = g.bestVessel(d.id, d.k);
        if (best){
          const c = best.c;
          g.launch(best.vid, d.id, d.k === 'probe' ? 0 : c.maxCrew);
        } else this.sound.deny();
        break;
      }
      case 'goto': this.closeModal(); this.select(d.id); return;
      case 'filter': this.filter = d.f; this.sound.ui(); this.dBody.scrollTop = 0; break;
      case 'view': this.sound.ui(); this.switchSystem(d.sys); this.close(); return;
      case 'warp': {
        const m = g.warp(d.id, d.sys, g.checkWarp(d.id, d.sys).maxCrew);
        if (!m) this.sound.deny();
        break;
      }
      case 'el': this.table(+d.z); return;
      case 'gosys': this.closeModal(); this.switchSystem(d.sys); return;
      case 'closem': this.closeModal(); return;
      case 'reset':
        if (confirm('Start a brand new game? Everything will be lost.')){ g.reset(); location.reload(); }
        return;
    }
    this.renderHud();
    this.render(true);
  }

  // ---------------------------------------------------------------- HUD
  renderHud(){
    const g = this.g, s = g.s;
    $('hCoins').textContent = fmt(s.coins);
    $('hFuel').querySelector('b').textContent = fmt(s.fuel);
    $('hCrew').querySelector('b').textContent = `${s.idle}/${g.totalCrew()}`;
    $('hCargoVal').textContent = fmt(g.cargoValue());
    $('hElements').textContent = `${g.collected()}/118`;
    const def = SYS_BY[s.current];
    $('hSys').innerHTML = `<span class="sdot sm" style="--c:${def.starColor};--g:${def.glow}"></span>${esc(def.name)}`;
    $('btnSound').textContent = s.sound ? '🔊' : '🔇';
  }

  guide(){
    const g = this.g, s = g.s;
    if (!s.stats.bought) return ['👉 Open the 🛒 Shop → 🚀 Vessels and buy a <b>Hopper</b> rocket (50 🪙)', 'shop:vessels'];
    if (!g.colonyCount() && !s.missions.length && s.fuel < 6) return ['👉 Every flight burns fuel. Buy some ⛽ in the 🛒 Shop', 'shop:fuel'];
    if (!g.colonyCount() && !s.missions.length) return ['👉 Tap <b>Mars</b> (or Venus or Mercury) and press Launch', 'select:sol:mars'];
    if (!g.colonyCount()) return ['🚀 Your crew is on the way…', 'fleet'];
    if (!s.stats.sales){
      return g.cargoValue() >= 10 ? ['👉 Your colony is digging! Sell what it mined at the 💰 <b>Market</b>', 'market']
        : ['⛏️ Your astronauts are mining… open the 💰 Market in a moment', 'market'];
    }
    const next = g.nextGoals(1)[0];
    if (!next) return ['🏆 You did everything. You are the alien now.', 'goals'];
    const [have, need] = next.prog(g);
    return [`🎯 <b>${next.name}</b>: ${next.desc} <span class="gp">${fmt(have)}/${fmt(need)}</span>`, 'goals'];
  }

  _guideGo(){
    const go = this._guideTarget;
    if (!go) return;
    this.sound.ui();
    if (go.startsWith('shop:')) this.open('shop', go.slice(5));
    else if (go.startsWith('select:')) this.select(go.slice(7));
    else this.open(go);
  }

  // ---------------------------------------------------------------- per frame
  update(t, dt){
    this.hudClock += dt;
    this.clock += dt;
    if (this.hudClock > 0.2){
      this.hudClock = 0;
      this.renderHud();
      const [text, go] = this.guide();
      const el = $('guide');
      if (el.innerHTML !== text) el.innerHTML = text;
      this._guideTarget = go;
    }
    if (this.clock > 0.25){
      this.clock = 0;
      this.render();
      this._inset();
    }
    // reach rings
    let range = null;
    if (this.panel === 'body' && this.pick.vid && this.sel){
      const v = VBY[this.pick.vid];
      if (v && v.kind !== 'star') range = v.range;
    } else if (this.panel === 'shop' && this.preview){
      range = VBY[this.preview]?.range ?? null;
    }
    if (range != null){
      const zones = this.g.bases(this.g.s.current).map((b) => ({ au: b.au, range }));
      this.scene.setReach(zones);
    } else this.scene.setReach(null);
  }

  _inset(){
    let right = 0, bottom = 0;
    if (this.panel){
      const r = this.drawer.getBoundingClientRect();
      if (window.innerWidth >= 760) right = r.width + 16;
      else bottom = Math.max(0, window.innerHeight - r.top - 70);
    }
    this.scene.setInset(right, bottom);
  }

  // ---------------------------------------------------------------- events
  onEvent(e){
    const g = this.g;
    switch (e.type){
      case 'launch': {
        const v = VBY[e.m.v];
        if (v.kind === 'star') this.sound.warp(); else this.sound.launch();
        const dest = e.m.kind === 'warp' ? SYS_BY[e.m.to].name : bodyById(e.m.to).name;
        this.toast(`${KIND_ICON[v.kind]} ${v.name} launched for <b>${esc(dest)}</b>${e.m.crew ? ` with 🧑‍🚀 ${e.m.crew}` : ''}`);
        break;
      }
      case 'arrive': {
        const b = e.body, v = VBY[e.m.v];
        if (e.founded){
          this.sound.colony();
          this.toast(`🏠 New colony on <b>${esc(b.name)}</b>! Mining has started.`, 'good');
        } else if (e.landed > 0){
          this.sound.land();
          this.toast(`🧑‍🚀 ${e.landed} more astronaut${e.landed === 1 ? '' : 's'} on ${esc(b.name)}`);
        } else if (v.kind === 'sat'){
          this.sound.land();
          this.toast(`🛰️ ${v.name} is in orbit around <b>${esc(b.name)}</b>`);
        }
        break;
      }
      case 'survey': {
        const b = bodyById(e.id);
        this.sound.survey();
        const els = b.deposits.length;
        this.toast(`🔍 Surveyed <b>${esc(b.name)}</b>: ${els} element${els === 1 ? '' : 's'}${e.fresh ? `, ${e.fresh} new to you` : ''}${e.water ? '. <b>💧 WATER!</b>' : ''}`, e.water ? 'water' : '');
        break;
      }
      case 'discover': {
        if (e.quiet) break;
        const el = elementOf(e.z), tier = TIERS[el.tier];
        this.sound.discover();
        this.toast(`⚛️ New element: <b>${el.name} (${el.sym})</b> <span style="color:${tier.color}">${tier.name}</span> · from ${esc(e.where)}`, el.tier >= 6 ? 'gold' : 'good');
        break;
      }
      case 'water':
        if (e.quiet) break;
        this.sound.water();
        this.toast(`💧 You mined your first <b>water</b> on ${esc(e.where)}! Sell it, or refine it into fuel.`, 'water');
        break;
      case 'home': break;
      case 'goal':
        this.sound.fanfare();
        if (e.goal.big) this.celebrate(e.goal.icon, e.goal.name, `${e.goal.desc}<br><b>+${fmt(e.goal.reward)} 🪙</b>`);
        else this.toast(`🎯 Goal done: <b>${e.goal.name}</b> +${fmt(e.goal.reward)} 🪙`, 'gold');
        break;
      case 'unlock': {
        const def = SYS_BY[e.sys];
        this.sound.fanfare();
        this.celebrate('🌌', `${def.name} unlocked!`, `${esc(def.fact)}<br><br>Your crew built a Gateway there. Vessels can launch from it.`,
          `<button class="btn big go" data-act="gosys" data-sys="${def.id}">Go to ${esc(def.name)}</button>`);
        break;
      }
      case 'away': {
        const mins = Math.round(e.secs / 60);
        this.toast(`👋 While you were away (${mins} min) your colonies dug up ≈ ${fmt(e.cargo)} 🪙 of cargo, and Mission Control sent ${fmt(e.coins)} 🪙`, 'gold', 7000);
        break;
      }
    }
  }

  toast(html, cls = '', ms = 4200){
    const box = $('toasts');
    const el = document.createElement('div');
    el.className = `toast ${cls}`;
    el.innerHTML = html;
    box.prepend(el);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
  }

  // ---------------------------------------------------------------- pop-ups
  showModal(html, wide){
    this.mBody.innerHTML = html;
    this.modal.classList.remove('hidden');
    this.modal.classList.toggle('wide', !!wide);
  }
  closeModal(){
    this.modal.classList.add('hidden');
    if (!this.g.s.seenHelp){ this.g.s.seenHelp = true; this.g.save(); }
  }

  celebrate(icon, title, text, extra = ''){
    this.showModal(`<div class="celebrate"><div class="cicon">${icon}</div><h2>${title}</h2><p>${text}</p>
      ${extra || '<button class="btn big go" data-act="closem">Brilliant!</button>'}</div>`);
  }

  help(){
    this.showModal(`<div class="help"><div class="cicon">👽</div><h2>ALIEN</h2>
      <p class="muted">Every world you land on, you're the alien.</p>
      <ol>
        <li>You start with <b>2 astronauts</b> and <b>100 🪙</b>.</li>
        <li>In the <b>🛒 Shop</b>, buy a <b>vessel</b> (a Hopper rocket is 50 🪙) and some <b>⛽ fuel</b>. Every flight burns fuel.</li>
        <li><b>Tap a world</b> and press <b>Launch</b>. Your crew lands and starts mining.</li>
        <li>Astronauts dig a different amount of each thing: lots of iron, only crumbs of gold. <b>Water</b> is rare!</li>
        <li>Sell what they mine at the <b>💰 Market</b>. Prices go up and down.</li>
        <li>Bigger vessels hold more astronauts and fly further. Hire more astronauts for 30 🪙 each.</li>
        <li>Gas giants have nowhere to land, so send a crewed <b>🛰️ satellite</b> station.</li>
        <li>Colonies sitting on water become <b>fuel depots</b>, so flights can launch from them.</li>
        <li>Colonise all <b>8 planets</b> and <b>1000 asteroids</b>, collect all <b>118 elements</b>, then buy a <b>🛸 warp saucer</b> to reach new star systems.</li>
      </ol>
      <p class="muted small">Drag to turn · scroll or pinch to zoom · tap a world to pick it.</p>
      <button class="btn big go" data-act="closem">Let's go!</button>
      <button class="btn sm ghost" data-act="reset">Start a new game</button></div>`);
  }

  table(focusZ){
    const g = this.g, s = g.s;
    const collected = g.collected(), spotted = Object.keys(s.detected).length;
    let cells = '';
    for (const e of ELEMENTS){
      const have = (s.mined[e.z] || 0) >= 1, seen = !!s.detected[e.z];
      const cls = have ? 'have' : seen ? 'seen' : '';
      cells += `<button class="pt ${cls}${focusZ === e.z ? ' focus' : ''}" style="grid-row:${e.row};grid-column:${e.col};--c:${TIERS[e.tier].color}" data-act="el" data-z="${e.z}">
        <i>${e.z}</i><b>${e.sym}</b></button>`;
    }
    cells += '<div class="pt-gap" style="grid-row:6;grid-column:3">57–71</div><div class="pt-gap" style="grid-row:7;grid-column:3">89–103</div>';
    const legend = TIERS.slice(1).map((t) => `<span><i style="background:${t.color}"></i>${t.name}</span>`).join('');
    let detail = '<div class="pt-detail muted">Tap an element to learn about it. Bright = collected, outlined = spotted by a survey.</div>';
    if (focusZ){
      const e = ELEMENTS[focusZ - 1], tier = TIERS[e.tier];
      const have = s.mined[e.z] || 0;
      const where = this._whereIs(e.z);
      detail = `<div class="pt-detail"><div class="big" style="--c:${tier.color}"><i>${e.z}</i><b>${e.sym}</b></div><div>
        <h3>${e.name} <span style="color:${tier.color}">${tier.name}</span></h3>
        <p>${TIER_HINT[e.tier]}${e.level > 0 ? ` First turns up around <b>${SYSTEMS.find((x) => x.exotic === e.level).name}</b>.` : ''}</p>
        <p>Market price about <b>${tier.price} 🪙</b> each · one astronaut digs about <b>${tier.dig}</b> a minute if it's all they mine.</p>
        <p>${have >= 1 ? `You have mined <b>${amt(have)}</b>.` : have > 0 ? `Digging… ${amt(have)} so far.` : 'Not mined yet.'}
        ${where.length ? ` Known on: ${where.slice(0, 6).map((b) => `<a data-act="goto" data-id="${b.id}">${esc(b.name)}</a>`).join(', ')}${where.length > 6 ? ` and ${where.length - 6} more` : ''}.` : ''}</p></div></div>`;
    }
    this.showModal(`<h2 class="pt-title">⚛️ Periodic table <small>${collected} / 118 collected · ${spotted} spotted</small></h2>
      <div class="pt-wrap"><div class="ptable">${cells}</div></div><div class="pt-legend">${legend}</div>${detail}`, true);
  }

  _whereIs(z){
    const out = [];
    for (const sys of this.g.s.unlocked){
      for (const b of getSystem(sys).bodies){
        if (!b.deposits || !this.g.isKnown(b.id) || b.home) continue;
        if (b.deposits.some((d) => d.z === z)) out.push(b);
      }
    }
    return out;
  }
}
