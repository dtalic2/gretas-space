// The garden's rules, with no drawing in here: the save file, plants growing
// in real time (also while the game is closed), watering, crowding, quality
// stars, harvests, the shop, the kitchen, the perfume still and the digger.

import {
  PLANTS, POTS, MIXES, TILES, RECIPES, RECIPE_BY_ID, PANTRY, START_COLS, START_ROWS, MAX_COLS, MAX_ROWS, START_MONEY,
  SPROUT_SECONDS, WET_HOURS, PERFUME_STARS, OVEN_SECONDS, STILL_SECONDS, recipeValue, starPrice, perfumeValue, digCost, productByKey,
} from './data.js';
import { defaultLook } from './character.js';
import { clamp } from './util.js';

const KEY = 'yoGarden.v1';
export const DIG_SECONDS = 24;

function fresh() {
  const now = Date.now();
  return {
    v: 1,
    started: false,
    money: START_MONEY,
    earned: 0,
    look: defaultLook(),
    cols: START_COLS,
    rows: START_ROWS,
    tiles: {},            // "c,r" → tile id
    pots: [],             // { id, kind, color, c, r, mix, wetUntil, plants: [...] }
    bag: {},              // product key → how many (pots, tiles, seeds)
    scoops: {},           // mix id → scoops of potting mix
    produce: {},          // "plant:stars" → how many
    goods: {},            // "recipe:stars" → how many baked
    perfumes: [],         // { name, ings: [{id,q}], q, value, color }
    oven: null,           // { recipe, q, until }
    still: null,          // { ings, until }
    digging: null,        // { addCols, addRows, until }
    made: {},             // recipe id → times made
    nextId: 1,
    lastTick: now,
    created: now,
    sound: true,
    tutorial: 0,
  };
}

export const state = fresh();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) { starterGarden(); return false; }
    const data = JSON.parse(raw);
    Object.assign(state, fresh(), data);
    state.look = { ...defaultLook(), ...(data.look || {}) };
    return true;
  } catch (e) {
    console.warn('save unreadable, starting fresh', e);
    starterGarden();
    return false;
  }
}

let saveTimer = 0;
export function save(now = false) {
  if (!now) { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = 0; save(true); }, 400); return; }
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* full or blocked */ }
}

export function resetGame() {
  localStorage.removeItem(KEY);
  Object.assign(state, fresh());
  starterGarden();
}

// The last owner left a few things behind, so there's something to pick,
// bake and smell on the very first visit.
function starterGarden() {
  const now = Date.now();
  const p1 = addPot('round', 1, 0, 0, 'basic');
  p1.wetUntil = now + 6 * 3600e3;
  plantInto(p1, 'strawberry', { g: 1, wet: 3600 * 20, dry: 0 });
  const p2 = addPot('round', 0, 1, 0, 'basic');
  p2.wetUntil = now + 6 * 3600e3;
  plantInto(p2, 'lavender', { g: 1, wet: 3600 * 20, dry: 0 });
  const p3 = addPot('little', 0, 3, 0, null);
  void p3;
  state.bag['seed:sunflower'] = 1;
  state.bag['seed:marigold'] = 1;
  state.scoops.basic = 3;
  state.tiles['2,0'] = 'stone';
  state.tiles['2,1'] = 'stone';
  state.tiles['2,2'] = 'stone';
}

function addPot(kind, color, c, r, mix) {
  const pot = { id: state.nextId++, kind, color, c, r, mix, wetUntil: 0, plants: [] };
  state.pots.push(pot);
  return pot;
}

function plantInto(pot, type, extra = {}) {
  const used = new Set(pot.plants.map((p) => p.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  const p = { id: state.nextId++, type, seed: Math.floor(Math.random() * 1e9), g: 0, harvests: 0, wet: 0, dry: 0, slot, planted: Date.now(), ...extra };
  pot.plants.push(p);
  return p;
}

// ── Lookups ────────────────────────────────────────────────────────────────

export const potAt = (c, r) => state.pots.find((p) => p.c === c && p.r === r) || null;
export const potById = (id) => state.pots.find((p) => p.id === id) || null;
export function plantById(id) {
  for (const pot of state.pots) for (const pl of pot.plants) if (pl.id === id) return { pot, plant: pl };
  return null;
}
export const inGarden = (c, r) => c >= 0 && r >= 0 && c < state.cols && r < state.rows;

export function spaceUsed(pot) {
  return pot.plants.reduce((s, p) => s + PLANTS[p.type].room, 0);
}
export function crowding(pot) {
  return spaceUsed(pot) / POTS[pot.kind].space;
}
export function isWet(pot, now = Date.now()) { return pot.wetUntil > now; }
export function wetHours(pot) {
  return WET_HOURS * (pot.mix && MIXES[pot.mix].wet ? MIXES[pot.mix].wet : 1);
}

export function speedOf(pot, plant) {
  const def = PLANTS[plant.type];
  let s = 1;
  const m = pot.mix ? MIXES[pot.mix] : null;
  if (m && m.speed) s *= m.speed;
  if (pot.mix === 'acid' && def.acid) s *= 1.2;
  const crowd = crowding(pot);
  if (crowd > 1) s *= Math.pow(1 / crowd, 0.8);
  return s;
}

export function quality(pot, plant) {
  const def = PLANTS[plant.type];
  let q = 3;
  if (pot.mix === 'compost') q += 1;
  if (pot.mix === 'acid' && def.acid) q += 1;
  const tot = plant.wet + plant.dry;
  const dryFrac = tot > 0 ? plant.dry / tot : 0;
  if (dryFrac <= 0.1) q += 1;
  else if (dryFrac > 0.35) q -= 1;
  const crowd = crowding(pot);
  if (crowd > 2) q -= 2;
  else if (crowd > 1) q -= 1;
  return clamp(Math.round(q), 1, 5);
}

export function qualityNotes(pot, plant) {
  const def = PLANTS[plant.type];
  const notes = [];
  if (pot.mix === 'compost') notes.push(['+', 'Compost-rich mix']);
  if (pot.mix === 'acid' && def.acid) notes.push(['+', 'Acid mix, just what it likes']);
  const tot = plant.wet + plant.dry;
  const dryFrac = tot > 0 ? plant.dry / tot : 0;
  if (dryFrac <= 0.1) notes.push(['+', 'Kept nicely watered']);
  else if (dryFrac > 0.35) notes.push(['−', 'Dry too often']);
  const crowd = crowding(pot);
  if (crowd > 1) notes.push(['−', crowd > 2 ? 'Very squashed in its pot' : 'A bit crowded']);
  return notes;
}

// seconds of growing left until ready, at the current speed, if kept wet
export function timeLeft(pot, plant) {
  const def = PLANTS[plant.type];
  const sp = speedOf(pot, plant);
  let g = plant.g;
  let t = 0;
  if (g < def.st.germ && plant.harvests === 0) {
    t += ((def.st.germ - g) / def.st.germ) * SPROUT_SECONDS / sp;
    g = def.st.germ;
  }
  const rate = plantRate(def, plant) * sp;
  t += (1 - g) / rate;
  return t;
}

function plantRate(def, plant) {
  if (plant.harvests > 0 && def.regrow > 0) return (1 - def.back) / (def.regrow * 3600);
  return (1 - def.st.germ) / (def.hours * 3600);
}

// ── Time passes ────────────────────────────────────────────────────────────

// Grow everything from lastTick to now. Returns a list of what changed a lot
// (for "while you were away").
export function tick(now = Date.now()) {
  const t0 = state.lastTick;
  if (now <= t0) return [];
  const report = [];
  for (const pot of state.pots) {
    if (!pot.plants.length) continue;
    const wetEnd = Math.min(now, Math.max(t0, pot.wetUntil));
    const wetSec = (wetEnd - t0) / 1000;
    const drySec = (now - t0) / 1000 - wetSec;
    for (const pl of pot.plants) {
      const def = PLANTS[pl.type];
      const before = pl.g;
      if (pl.g < 1) {
        pl.wet += wetSec;
        pl.dry += drySec;
      }
      let left = wetSec;
      const sp = speedOf(pot, pl);
      if (pl.g < def.st.germ && pl.harvests === 0 && left > 0) {
        const need = ((def.st.germ - pl.g) / def.st.germ) * SPROUT_SECONDS / sp;
        const use = Math.min(left, need);
        pl.g += (use * sp / SPROUT_SECONDS) * def.st.germ;
        left -= use;
        if (use >= need - 1e-6) pl.g = Math.max(pl.g, def.st.germ);
      }
      if (left > 0 && pl.g < 1) pl.g = Math.min(1, pl.g + left * plantRate(def, pl) * sp);
      if (before < 1 && pl.g >= 1) report.push({ type: 'ready', plant: pl });
      else if (pl.g - before > 0.08) report.push({ type: 'grew', plant: pl, by: pl.g - before });
    }
  }
  // the oven, the still and the digger finish on their own
  state.lastTick = now;
  return report;
}

// ── Garden actions ─────────────────────────────────────────────────────────

export function water(pot, now = Date.now()) {
  tick(now);
  pot.wetUntil = now + wetHours(pot) * 3600e3;
  save();
}

export function fillPot(pot, mixId) {
  const need = POTS[pot.kind].space;
  if ((state.scoops[mixId] || 0) < need) return false;
  state.scoops[mixId] -= need;
  pot.mix = mixId;
  save();
  return true;
}

export function plantSeed(pot, type, now = Date.now()) {
  const key = `seed:${type}`;
  if (!state.bag[key] || !pot.mix) return null;
  tick(now);
  takeFromBag(key);
  const p = plantInto(pot, type);
  pot.wetUntil = Math.max(pot.wetUntil, now + wetHours(pot) * 3600e3); // watered in
  save();
  return p;
}

export function harvest(pot, plant) {
  const def = PLANTS[plant.type];
  if (plant.g < 1) return null;
  const q = quality(pot, plant);
  const n = def.yield;
  const key = `${plant.type}:${q}`;
  state.produce[key] = (state.produce[key] || 0) + n;
  if (def.regrow > 0) {
    plant.g = def.back;
    plant.harvests++;
    plant.wet = 0;
    plant.dry = 0;
  } else {
    pot.plants = pot.plants.filter((p) => p !== plant);
  }
  save();
  return { n, q, type: plant.type };
}

export function digUp(pot, plant) {
  pot.plants = pot.plants.filter((p) => p !== plant);
  save();
}

export function placePot(key, c, r) {
  const prod = productByKey(key);
  if (!prod || !state.bag[key] || potAt(c, r) || !inGarden(c, r)) return null;
  takeFromBag(key);
  const pot = addPot(prod.id, prod.color, c, r, null);
  save();
  return pot;
}

export function pickUpPot(pot) {
  if (pot.plants.length) return false;
  state.pots = state.pots.filter((p) => p !== pot);
  addToBag(`pot:${pot.kind}:${pot.color}`);
  if (pot.mix) state.scoops[pot.mix] = (state.scoops[pot.mix] || 0) + POTS[pot.kind].space;
  save();
  return true;
}

export function movePot(pot, c, r) {
  if (!inGarden(c, r) || potAt(c, r)) return false;
  pot.c = c; pot.r = r;
  save();
  return true;
}

export function placeTile(key, c, r) {
  const prod = productByKey(key);
  if (!prod || !state.bag[key] || !inGarden(c, r)) return false;
  const old = state.tiles[`${c},${r}`];
  if (old === prod.id) return false;
  takeFromBag(key);
  if (old) addToBag(`tile:${old}`);
  state.tiles[`${c},${r}`] = prod.id;
  save();
  return true;
}

export function liftTile(c, r) {
  const old = state.tiles[`${c},${r}`];
  if (!old) return false;
  delete state.tiles[`${c},${r}`];
  addToBag(`tile:${old}`);
  save();
  return true;
}

export function addToBag(key, n = 1) {
  const [type, id] = key.split(':');
  if (type === 'mix') { state.scoops[id] = (state.scoops[id] || 0) + MIXES[id].scoops * n; return; }
  state.bag[key] = (state.bag[key] || 0) + n;
}
function takeFromBag(key) {
  state.bag[key]--;
  if (state.bag[key] <= 0) delete state.bag[key];
}

// ── The shop ───────────────────────────────────────────────────────────────

export function checkout(keys) {
  const total = keys.reduce((s, k) => s + productByKey(k).price, 0);
  if (total > state.money) return false;
  state.money -= total;
  for (const k of keys) addToBag(k);
  save();
  return total;
}

export function sellPrice(kind, key) {
  if (kind === 'produce') { const [id, q] = key.split(':'); return starPrice(PLANTS[id].sell, +q); }
  if (kind === 'goods') { const [id, q] = key.split(':'); return starPrice(recipeValue(RECIPE_BY_ID[id]), +q); }
  if (kind === 'perfume') return state.perfumes[key].value;
  return 0;
}

export function sell(kind, key, n = 1) {
  let got = 0;
  if (kind === 'perfume') {
    const p = state.perfumes[key];
    if (!p) return 0;
    got = p.value;
    state.perfumes.splice(key, 1);
  } else {
    const store = kind === 'produce' ? state.produce : state.goods;
    n = Math.min(n, store[key] || 0);
    if (n <= 0) return 0;
    got = sellPrice(kind, key) * n;
    store[key] -= n;
    if (store[key] <= 0) delete store[key];
  }
  state.money += got;
  state.earned += got;
  save();
  return got;
}

// ── The kitchen ────────────────────────────────────────────────────────────

export function produceCount(id) {
  let n = 0;
  for (const [k, v] of Object.entries(state.produce)) if (k.split(':')[0] === id) n += v;
  return n;
}

// Take n of a plant's harvest, best stars first. Returns the stars taken.
function takeProduce(id, n, minQ = 1) {
  const keys = Object.keys(state.produce).filter((k) => k.split(':')[0] === id && +k.split(':')[1] >= minQ).sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
  const qs = [];
  for (const k of keys) {
    while (n > 0 && state.produce[k] > 0) { state.produce[k]--; qs.push(+k.split(':')[1]); n--; }
    if (state.produce[k] <= 0) delete state.produce[k];
  }
  return qs;
}

// bowl: { ingredientId: count }
export function matchRecipe(bowl) {
  const keys = Object.keys(bowl).filter((k) => bowl[k] > 0);
  for (const r of RECIPES) {
    const need = Object.keys(r.needs);
    if (need.length !== keys.length) continue;
    if (need.every((k) => bowl[k] === r.needs[k])) return r;
  }
  return null;
}

export function bake(recipe, now = Date.now()) {
  if (state.oven) return false;
  for (const [k, n] of Object.entries(recipe.needs)) if (PLANTS[k] && produceCount(k) < n) return false;
  const qs = [];
  for (const [k, n] of Object.entries(recipe.needs)) if (PLANTS[k]) qs.push(...takeProduce(k, n));
  const q = clamp(Math.round(qs.reduce((a, b) => a + b, 0) / Math.max(1, qs.length)), 1, 5);
  state.oven = { recipe: recipe.id, q, until: now + OVEN_SECONDS * 1000 };
  save();
  return true;
}

export function ovenDone(now = Date.now()) { return state.oven && now >= state.oven.until; }
export function collectOven() {
  const o = state.oven;
  if (!o || Date.now() < o.until) return null;
  const key = `${o.recipe}:${o.q}`;
  state.goods[key] = (state.goods[key] || 0) + 1;
  state.made[o.recipe] = (state.made[o.recipe] || 0) + 1;
  state.oven = null;
  save();
  return { recipe: RECIPE_BY_ID[o.recipe], q: o.q };
}

// ── The perfume still ──────────────────────────────────────────────────────

export function perfumeReady(id) {
  // how many good-enough of a plant you have
  let n = 0;
  for (const [k, v] of Object.entries(state.produce)) { const [pid, q] = k.split(':'); if (pid === id && +q >= PERFUME_STARS) n += v; }
  return n;
}

export function distill(ids, now = Date.now()) {
  if (state.still || ids.length !== 3) return false;
  const need = {};
  for (const id of ids) { if (!PLANTS[id].perfume) return false; need[id] = (need[id] || 0) + 1; }
  for (const [id, n] of Object.entries(need)) if (perfumeReady(id) < n) return false;
  const ings = [];
  for (const [id, n] of Object.entries(need)) for (const q of takeProduce(id, n, PERFUME_STARS)) ings.push({ id, q });
  state.still = { ings, until: now + STILL_SECONDS * 1000 };
  save();
  return true;
}

export function perfumeName(ings) {
  const ids = [...new Set(ings.map((i) => i.id))];
  const word = (id) => ({ lemon: 'Lemon Peel', orange: 'Orange Blossom' }[id] || PLANTS[id].name);
  if (ids.length === 1) return `Pure ${word(ids[0])}`;
  if (ids.length === 2) return `${word(ids[0])} & ${word(ids[1])}`;
  return `${word(ids[0])}, ${word(ids[1])} & ${word(ids[2])}`;
}

export function collectStill(colors) {
  const s = state.still;
  if (!s || Date.now() < s.until) return null;
  const q = clamp(Math.round(s.ings.reduce((a, i) => a + i.q, 0) / s.ings.length), 1, 5);
  const p = { name: perfumeName(s.ings), ings: s.ings, q, value: perfumeValue(s.ings), color: colors(s.ings) };
  state.perfumes.push(p);
  state.still = null;
  save();
  return p;
}

// ── The digger ─────────────────────────────────────────────────────────────

export function digOptions() {
  const out = [];
  if (state.cols < MAX_COLS) out.push({ addCols: 1, addRows: 0, label: 'Dig it wider', cost: digCost(state.cols, state.rows, 1, 0) });
  if (state.rows < MAX_ROWS) out.push({ addCols: 0, addRows: 1, label: 'Dig it longer', cost: digCost(state.cols, state.rows, 0, 1) });
  return out;
}

export function startDig(opt, now = Date.now()) {
  if (state.digging || opt.cost > state.money) return false;
  state.money -= opt.cost;
  state.digging = { addCols: opt.addCols, addRows: opt.addRows, until: now + DIG_SECONDS * 1000, started: now };
  save();
  return true;
}

export function finishDig(now = Date.now()) {
  const d = state.digging;
  if (!d || now < d.until) return false;
  state.cols = Math.min(MAX_COLS, state.cols + d.addCols);
  state.rows = Math.min(MAX_ROWS, state.rows + d.addRows);
  state.digging = null;
  save();
  return true;
}

export { PANTRY, TILES };
