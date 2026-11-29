// ---------- The screen ----------
//
// All the DOM lives here. Panels are built as strings and handed a delegate for
// clicks, which keeps every screen in one readable block instead of scattered
// element plumbing. Nothing in this file knows what a mesh is.
import {
  BUILDINGS, MENU, CROPS, GOODS, MATS, MAT_IDS, ITEMS,
  itemIcon, itemName, xpToLevel, unlockedAt, houseCap, nextRing,
  TRAIN_SECS, ORDER_SLOTS,
} from './econ.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const fmt = (n) => Math.round(n).toLocaleString('en-US');

export function secs(n){
  n = Math.max(0, Math.ceil(n));
  if (n < 60) return `${n}s`;
  const m = Math.floor(n / 60);
  return n % 60 ? `${m}m ${n % 60}s` : `${m}m`;
}

export class UI {
  constructor(){
    this.el = {
      boot: $('boot'), bootBar: $('boot').querySelector('.boot-bar i'), bootMsg: $('bootMsg'),
      intro: $('intro'), introGo: $('introGo'), introControls: $('introControls'),
      hud: $('hud'),
      coins: $('coins'), levelNum: $('levelNum'), xpFill: $('xpFill'),
      pop: $('pop'), barnNum: $('barnNum'), barnChip: $('barnChip'),
      quest: $('quest'), questText: $('questText'), questReward: $('questReward'),
      orderBadge: $('orderBadge'), reapBadge: $('reapBadge'),
      toasts: $('toasts'), pops: $('pops'),
      panel: $('panel'), panelIcon: $('panelIcon'), panelTitle: $('panelTitle'),
      panelBody: $('panelBody'), panelClose: $('panelClose'),
      placing: $('placing'), placeIcon: $('placeIcon'), placeText: $('placeText'),
      placeHint: $('placeHint'), placeOk: $('placeOk'), placeCancel: $('placeCancel'),
      levelup: $('levelup'), lvTitle: $('lvTitle'), lvBody: $('lvBody'), lvGo: $('lvGo'),
    };
    this.el.panelClose.onclick = () => this.closePanel();
    this.el.panel.onclick = (e) => { if (e.target === this.el.panel) this.closePanel(); };
    this.live = null;
  }

  // ---------------------------------------------------------------- screens
  boot(f, msg){
    this.el.bootBar.style.width = `${Math.round(f * 100)}%`;
    if (msg) this.el.bootMsg.textContent = msg;
  }

  hideBoot(){ this.el.boot.classList.add('hidden'); }
  showHud(){ this.el.hud.classList.remove('hidden'); }

  showIntro(controls){
    this.el.introControls.textContent = controls;
    this.el.intro.classList.remove('hidden');
  }

  hideIntro(){ this.el.intro.classList.add('hidden'); }

  // ---------------------------------------------------------------- hud
  refresh(s){
    this.el.coins.textContent = fmt(s.coins);
    this.el.levelNum.textContent = s.level;
    this.el.xpFill.style.width = `${Math.min(100, (s.xp / xpToLevel(s.level)) * 100)}%`;
    this.el.pop.textContent = fmt(s.population);
    this.el.barnNum.textContent = `${s.stored}/${s.barnCap}`;
    this.el.barnChip.classList.toggle('full', s.barnFree === 0);

    const fillable = s.orders.filter((o) => s.canFill(o)).length;
    this.badge(this.el.orderBadge, fillable);
    const reap = s.ofKind('field').filter((b) => s.fieldReady(b)).length;
    this.badge(this.el.reapBadge, reap);

    const q = s.quest;
    this.el.quest.classList.remove('hidden');
    this.el.questText.textContent = q.text;
    this.el.questReward.textContent = `🪙 ${fmt(q.coins)}${q.xp ? ` · ⭐ ${q.xp}` : ''}`;
  }

  badge(el, n){
    el.textContent = n;
    el.classList.toggle('hidden', n <= 0);
  }

  questDone(){
    this.el.quest.classList.add('done');
    setTimeout(() => this.el.quest.classList.remove('done'), 800);
  }

  toast(text, kind = ''){
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    this.el.toasts.append(d);
    setTimeout(() => d.remove(), 2700);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
  }

  /** Floating text at a screen position — used for +coins over a roof. */
  pop(x, y, text, kind = ''){
    const d = document.createElement('div');
    d.className = `pop ${kind}`;
    d.textContent = text;
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    this.el.pops.append(d);
    setTimeout(() => d.remove(), 1200);
  }

  // ---------------------------------------------------------------- placement
  showPlacing(type){
    const spec = BUILDINGS[type];
    this.el.placeIcon.textContent = spec.icon;
    this.el.placeText.textContent = spec.name;
    this.el.placing.classList.remove('hidden');
  }

  setPlaceOk(ok, why){
    this.el.placeOk.disabled = !ok;
    this.el.placeHint.textContent = ok ? 'Drag to move · tap ✓ to build' : (why ?? 'No room here');
  }

  hidePlacing(){ this.el.placing.classList.add('hidden'); }

  // ---------------------------------------------------------------- panels
  /**
   * `render` returns the body HTML. `wire` gets the body element to attach
   * handlers to, and may return a per-frame updater for progress bars.
   */
  openPanel({ icon, title, html, wire }){
    // Selling ten things from a long barn list rebuilds this panel ten times.
    // Keep the scroll where the thumb left it unless it is a different panel.
    const same = this.openKey === title && this.panelOpen;
    const scroll = same ? this.el.panelBody.scrollTop : 0;

    this.el.panelIcon.textContent = icon;
    this.el.panelTitle.textContent = title;
    this.el.panelBody.innerHTML = html;
    this.el.panelBody.scrollTop = scroll;
    this.el.panel.classList.remove('hidden');
    this.live = wire ? wire(this.el.panelBody) ?? null : null;
    this.openKey = title;
  }

  closePanel(){
    this.el.panel.classList.add('hidden');
    this.el.panelBody.innerHTML = '';
    this.live = null;
    this.openKey = null;
    this.onClose?.();
  }

  get panelOpen(){ return !this.el.panel.classList.contains('hidden'); }

  tickPanel(dt){ this.live?.(dt); }

  levelUp(level, cb){
    const list = unlockedAt(level);
    this.el.lvTitle.textContent = `Level ${level}`;
    this.el.lvBody.innerHTML = list.length
      ? `<div class="unlocks">${list.map((u) => `<div class="unlock"><span>${u.icon}</span>${esc(u.name)}</div>`).join('')}</div>`
      : `<p class="lede">Coins in the town chest and a little more standing in the valley.</p>`;
    this.el.levelup.classList.remove('hidden');
    this.el.lvGo.onclick = () => { this.el.levelup.classList.add('hidden'); cb?.(); };
  }
}

// ==================================================================
// Panel contents. Each is a plain function of state → { html, wire }.
// ==================================================================

const needList = (s, need) => Object.entries(need)
  .map(([id, n]) => `<span class="need ${s.held(id) < n ? 'short' : ''}">${itemIcon(id)}${n}</span>`)
  .join('');

const matList = (s, mats) => Object.entries(mats)
  .map(([id, n]) => `<span class="need ${(s.shed[id] ?? 0) < n ? 'short' : ''}">${MATS[id].icon}${n}</span>`)
  .join('');

// ---------------------------------------------------------------- build menu
export function buildMenu(s, onPick){
  const sections = MENU.map((sec) => {
    const tiles = sec.ids.map((id) => {
      const spec = BUILDINGS[id];
      const locked = s.level < (spec.lvl ?? 1);
      const price = s.priceOf(id);
      const mats = s.matsFor(id);
      const why = locked ? null : s.cannotBuy(id);
      const afford = !why;
      return `
        <div class="tile ${locked ? 'locked' : ''}" data-build="${id}">
          <div class="ico">${spec.icon}</div>
          <div class="name">${esc(spec.name)}</div>
          ${locked
            ? `<div class="lock">🔒 level ${spec.lvl}</div>`
            : `<div class="cost ${afford ? '' : 'no'}">🪙 ${fmt(price)}</div>
               ${Object.keys(mats).length ? `<div class="mats">${matList(s, mats)}</div>` : ''}
               ${why && why !== 'not enough coins' ? `<div class="lock">${esc(why)}</div>` : ''}`}
        </div>`;
    }).join('');
    return `<div class="section">${sec.title}</div><div class="grid">${tiles}</div>`;
  }).join('');

  const cap = houseCap(s.civicCount);
  const ring = nextRing(s.level);
  const note = `<p class="blurb">Homes: <b>${s.houseCount}/${cap}</b> — each community building licenses two more.
    ${ring ? `The fence moves out again at <b>level ${ring.lvl}</b>.` : 'The fence is as far out as it goes.'}</p>`;

  return {
    icon: '🔨', title: 'Build',
    html: note + sections,
    wire: (body) => {
      body.querySelectorAll('[data-build]').forEach((el) => {
        el.onclick = () => {
          const id = el.dataset.build;
          if (s.level < (BUILDINGS[id].lvl ?? 1)) return;
          onPick(id);
        };
      });
    },
  };
}

// ---------------------------------------------------------------- barn
export function barnPanel(s, onSell, onUpgrade){
  const stacks = Object.entries(s.barn)
    .filter(([, n]) => n > 0)
    .sort((a, b) => (ITEMS[b[0]].sell ?? 0) - (ITEMS[a[0]].sell ?? 0))
    .map(([id, n]) => `
      <div class="stack" data-sell="${id}" title="Sell one for ${fmt(ITEMS[id].sell)}">
        <span class="ico">${itemIcon(id)}</span>
        <div><div class="n">${n}</div><div class="nm">${esc(itemName(id))}</div></div>
      </div>`).join('');

  const mats = MAT_IDS.filter((id) => (s.shed[id] ?? 0) > 0).map((id) => `
      <div class="stack mat">
        <span class="ico">${MATS[id].icon}</span>
        <div><div class="n">${s.shed[id]}</div><div class="nm">${esc(MATS[id].name)}</div></div>
      </div>`).join('');

  const up = s.barnUpgrade;
  const canUp = s.coins >= up.coins && Object.entries(up.mats).every(([id, n]) => (s.shed[id] ?? 0) >= n);
  const pct = (s.stored / s.barnCap) * 100;

  return {
    icon: '📦', title: 'Barn',
    html: `
      <p class="blurb">Tap a stack to sell one at the shop price. Orders pay half again more,
        so sell what nobody is asking for.</p>
      <div class="meter ${s.barnFree === 0 ? 'full' : ''}"><i style="width:${pct}%"></i></div>
      <p class="blurb"><b>${s.stored} / ${s.barnCap}</b> stored${s.barnFree === 0 ? ' — <b style="color:#a03a28">full</b>' : ''}</p>
      ${stacks ? `<div class="section">Crops &amp; goods</div><div class="stack-grid">${stacks}</div>` : '<p class="blurb">Empty. Go and plant something.</p>'}
      ${mats ? `<div class="section">Building materials</div><div class="stack-grid">${mats}</div>` : ''}
      <div class="section">Enlarge the barn</div>
      <div class="item">
        <div class="ico">🏗️</div>
        <div>
          <div class="name">+30 storage</div>
          <div class="detail">🪙 ${fmt(up.coins)} &nbsp; ${matList(s, up.mats)}</div>
        </div>
        <button data-up ${canUp ? '' : 'disabled'}>Build</button>
      </div>`,
    wire: (body) => {
      body.querySelectorAll('[data-sell]').forEach((el) => { el.onclick = () => onSell(el.dataset.sell); });
      const b = body.querySelector('[data-up]');
      if (b) b.onclick = () => onUpgrade();
    },
  };
}

// ---------------------------------------------------------------- orders
export function ordersPanel(s, onFill, onSkip){
  const cards = s.orders.map((o) => {
    const can = s.canFill(o);
    const items = o.items.map((it) => {
      const have = s.held(it.id);
      return `<div class="oi ${have >= it.qty ? '' : 'short'}">
          <span class="ico">${itemIcon(it.id)}</span>${have}/${it.qty}
        </div>`;
    }).join('');
    return `
      <div class="order">
        <div class="order-head">
          <b>${esc(o.items.map((i) => itemName(i.id)).join(', '))}</b>
          <div class="order-pay"><span class="c">🪙 ${fmt(o.coins)}</span><span class="x">⭐ ${o.xp}</span></div>
        </div>
        <div class="order-items">${items}</div>
        <div class="order-btns">
          <button data-fill="${o.uid}" ${can ? '' : 'disabled'}>${can ? 'Send it up' : 'Not ready'}</button>
          <button class="skip" data-skip="${o.uid}">Decline</button>
        </div>
      </div>`;
  }).join('');

  return {
    icon: '🚁', title: 'Orders',
    html: `
      <p class="blurb">The pilot pays <b>${Math.round(s.payMult * 155)}%</b> of shop price right now —
        the happier the township, the better the rate. Declining an order brings a new one
        along shortly.</p>
      ${cards || '<p class="blurb">No orders. One will be along in a moment.</p>'}
      ${s.orders.length < ORDER_SLOTS ? '<p class="blurb">📻 Waiting on the next call…</p>' : ''}`,
    wire: (body) => {
      body.querySelectorAll('[data-fill]').forEach((el) => { el.onclick = () => onFill(+el.dataset.fill); });
      body.querySelectorAll('[data-skip]').forEach((el) => { el.onclick = () => onSkip(+el.dataset.skip); });
    },
  };
}

// ---------------------------------------------------------------- field
export function fieldPanel(s, all, onPlant){
  const empty = s.ofKind('field').filter((f) => !f.crop).length;
  const rows = Object.entries(CROPS).map(([id, c]) => {
    const locked = c.lvl > s.level;
    const afford = s.coins >= c.seed * (all ? Math.max(1, empty) : 1);
    return `
      <div class="item ${locked ? 'locked' : ''}">
        <div class="ico">${c.icon}</div>
        <div>
          <div class="name">${esc(c.name)}</div>
          <div class="detail">${locked ? `Unlocks at level ${c.lvl}` :
            `🪙 ${c.seed} seed · ${secs(c.secs)} · sells for 🪙 ${fmt(c.sell)}`}</div>
        </div>
        ${locked ? '<button disabled>🔒</button>'
          : `<button class="green" data-plant="${id}" ${afford ? '' : 'disabled'}>${all ? `Sow ${empty}` : 'Sow'}</button>`}
      </div>`;
  }).join('');

  return {
    icon: '🟩', title: all ? 'Sow every bare field' : 'Sow this field',
    html: `<p class="blurb">${empty} of your ${s.count('field')} field${s.count('field') === 1 ? '' : 's'}
      ${empty === 1 ? 'is' : 'are'} bare${all ? ' — one tap plants the lot, as far as your coins go.' : '.'}</p>${rows}`,
    wire: (body) => {
      body.querySelectorAll('[data-plant]').forEach((el) => {
        el.onclick = () => onPlant(el.dataset.plant);
      });
    },
  };
}

// ---------------------------------------------------------------- factory
// A disabled button still has to say something useful in eight characters.
const SHORT = { 'every bench is busy': 'Busy', 'not enough in the barn': 'No stock' };

export function factoryPanel(s, b, onQueue, onCancel){
  const spec = BUILDINGS[b.type];
  const recipes = s.recipesFor(b.type).map((id) => {
    const g = GOODS[id];
    const why = s.canQueue(b, id);
    return `
      <div class="item">
        <div class="ico">${g.icon}</div>
        <div>
          <div class="name">${esc(g.name)}</div>
          <div class="detail">${needList(s, g.in)} · ${secs(g.secs)} · sells for 🪙 ${fmt(g.sell)}</div>
        </div>
        <button class="green" data-make="${id}" ${why ? 'disabled' : ''}>${why ? (SHORT[why] ?? 'No') : 'Make'}</button>
      </div>`;
  }).join('');

  const slots = [];
  for (let i = 0; i < spec.slots; i++){
    const job = b.queue[i];
    if (job){
      slots.push(`<div class="slot busy" data-slot="${i}">
          <span class="ico">${GOODS[job.id].icon}</span>
          <div class="bar"><i style="width:${(job.t / job.secs) * 100}%"></i></div>
          <span class="t">${i === 0 ? secs(job.secs - job.t) : 'queued'}</span>
        </div>`);
    } else {
      slots.push(`<div class="slot empty"><span class="ico">➕</span><div>Free bench</div><span class="t"></span></div>`);
    }
  }

  return {
    icon: spec.icon, title: spec.name,
    html: `
      <p class="blurb">${esc(spec.blurb)}</p>
      <div class="section">Benches</div>
      <div class="queue">${slots.join('')}</div>
      ${b.queue.length > 1 ? '<div class="foot-btns"><button data-cancel>Cancel the last order</button></div>' : ''}
      <div class="section">Recipes</div>
      ${recipes}`,
    wire: (body) => {
      body.querySelectorAll('[data-make]').forEach((el) => { el.onclick = () => onQueue(el.dataset.make); });
      const c = body.querySelector('[data-cancel]');
      if (c) c.onclick = () => onCancel();

      // Live progress without rebuilding the panel — the bars move, the buttons
      // stay exactly where the thumb left them.
      const bars = [...body.querySelectorAll('.slot.busy')];
      return () => {
        bars.forEach((el, i) => {
          const job = b.queue[i];
          if (!job) return;
          el.querySelector('i').style.width = `${(job.t / job.secs) * 100}%`;
          el.querySelector('.t').textContent = i === 0 ? secs(job.secs - job.t) : 'queued';
        });
      };
    },
  };
}

// ---------------------------------------------------------------- station
export function stationPanel(s, onSend, onCollect){
  const t = s.train;
  if (t.status === 'back'){
    const r = Object.entries(t.reward ?? {}).map(([id, n]) =>
      `<div class="oi"><span class="ico">${id === 'coins' ? '🪙' : MATS[id].icon}</span>${n}</div>`).join('');
    return {
      icon: '🚉', title: 'The train is in',
      html: `<p class="blurb">Back from the mill town with a full load.</p>
        <div class="order"><div class="order-items">${r}</div>
        <div class="order-btns"><button data-collect>Unload it</button></div></div>`,
      wire: (body) => { body.querySelector('[data-collect]').onclick = () => onCollect(); },
    };
  }

  if (t.status === 'out'){
    return {
      icon: '🚉', title: 'Train station',
      html: `<p class="blurb">Out on the line. Back in <b id="trainLeft">${secs(TRAIN_SECS - t.t)}</b>.</p>`,
      wire: (body) => {
        const el = body.querySelector('#trainLeft');
        return () => { el.textContent = secs(TRAIN_SECS - s.train.t); };
      },
    };
  }

  if (!t.want.length) s.rollTrain();
  const items = t.want.map((w) => {
    const have = s.held(w.id);
    return `<div class="oi ${have >= w.qty ? '' : 'short'}"><span class="ico">${itemIcon(w.id)}</span>${have}/${w.qty}</div>`;
  }).join('');
  const can = s.canSendTrain();

  return {
    icon: '🚉', title: 'Train station',
    html: `
      <p class="blurb">Load the wagons and the train comes back in ${secs(TRAIN_SECS)} with
        <b>building materials</b> — the only way to get planks, bricks, glass and paint.</p>
      <div class="order">
        <div class="order-head"><b>This run wants</b></div>
        <div class="order-items">${items}</div>
        <div class="order-btns"><button data-send ${can ? '' : 'disabled'}>${can ? 'Send the train' : 'Not enough in the barn'}</button></div>
      </div>`,
    wire: (body) => { body.querySelector('[data-send]').onclick = () => onSend(); },
  };
}

// ---------------------------------------------------------------- info
export function infoPanel(s, b, onDemolish){
  const spec = BUILDINGS[b.type];
  const facts = [];
  if (spec.pop) facts.push(`🏠 Houses <b>${spec.pop}</b> residents`);
  if (spec.happy) facts.push(`✨ Adds <b>${spec.happy}</b> to town spirits`);
  if (spec.kind === 'civic') facts.push('📜 Licenses <b>2</b> more homes');
  const back = Math.round(s.priceOf(b.type) * 0.4);

  return {
    icon: spec.icon, title: spec.name,
    html: `
      <p class="blurb">${esc(spec.blurb)}</p>
      ${facts.length ? `<div class="order"><div class="order-items">${facts.map((f) => `<div class="oi">${f}</div>`).join('')}</div></div>` : ''}
      ${spec.fixed ? '<p class="blurb">This one came with the land and cannot be moved.</p>'
        : `<div class="foot-btns"><button class="danger" data-demo>Demolish · get 🪙 ${fmt(back)} back</button></div>`}`,
    wire: (body) => {
      const d = body.querySelector('[data-demo]');
      if (d) d.onclick = () => onDemolish();
    },
  };
}

// ---------------------------------------------------------------- help
export function helpPanel(s, touch, onReset){
  return {
    icon: '❔', title: 'How Meadowvale works',
    html: `
      <div class="section">The loop</div>
      <p class="blurb">
        <b>1.</b> Sow a field, wait for the bubble, tap it to harvest.<br>
        <b>2.</b> Feed crops into a <b>factory</b> — bread is worth five times its wheat, and cake is worth forty.<br>
        <b>3.</b> Fill <b>orders</b> at the helipad for coins and XP, or sell in the barn for less.<br>
        <b>4.</b> Spend coins on <b>houses</b>. Residents unlock land; land holds more farm.<br>
        <b>5.</b> Send the <b>train</b> for planks and bricks, which is the only way to build houses.
      </p>
      <div class="section">Things that catch people out</div>
      <p class="blurb">
        • The <b>barn</b> is small. Turning crops into goods is also how you make room.<br>
        • You can only own <b>${houseCap(s.civicCount)}</b> homes until you build another community building.<br>
        • The fence moves out as you level, so leave gaps — you will want them.
      </p>
      <div class="section">Controls</div>
      <p class="blurb">${touch
        ? '<b>Drag</b> to pan · <b>pinch</b> to zoom · <b>twist</b> two fingers to turn · <b>tap</b> a building to use it.'
        : '<b>Drag</b> to pan · <b>wheel</b> to zoom · <b>right-drag</b> or <kbd>Q</kbd>/<kbd>E</kbd> to turn · <kbd>WASD</kbd> to pan · <b>click</b> a building to use it.'}
      </p>
      <div class="foot-btns"><button class="danger" data-reset>Abandon this township and start over</button></div>`,
    // Two taps rather than a native confirm(): some in-app browsers stub confirm()
    // out entirely, which would leave the button silently doing nothing.
    wire: (body) => {
      const btn = body.querySelector('[data-reset]');
      let armed = false;
      btn.onclick = () => {
        if (!armed){
          armed = true;
          btn.textContent = 'Tap again to wipe everything';
          setTimeout(() => { if (armed){ armed = false; btn.textContent = 'Abandon this township and start over'; } }, 4000);
          return;
        }
        onReset();
      };
    },
  };
}
