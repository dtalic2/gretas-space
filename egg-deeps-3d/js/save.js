// The save file, and every number the economy runs on.

import { UPGRADES, GATE_COST, BY_ID, earnOf } from './data.js';

const KEY = 'eggDeeps.v1';

function fresh() {
  return {
    v: 1,
    started: false,
    coins: 0,
    earned: 0,
    unlocked: 0,          // the deepest realm whose gate is open (0 = only the Sunny Shelf)
    realm: 0,             // where you were standing last
    visited: [0],
    owned: {},            // creature id → { n, shiny }
    hatched: 0,
    up: { speed: 0, paws: 0, luck: 0, basket: 0 },
    tables: [2, 3, 4, 5, 10],
    maxMul: 10,
    facts: {},
    stats: { answered: 0, correct: 0, steals: 0, caught: 0 },
    explorer: 0,
    music: true,
    muted: false,
    lastSeen: Date.now(),
  };
}

export const state = fresh();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    const base = fresh();
    Object.assign(state, base, data);
    state.up = Object.assign(base.up, data.up || {});
    state.stats = Object.assign(base.stats, data.stats || {});
    return true;
  } catch (e) {
    return false;
  }
}

export function save() {
  state.lastSeen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
}

export function reset() {
  const keep = { tables: state.tables, maxMul: state.maxMul, music: state.music, muted: state.muted };
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh(), keep);
  save();
}

// Coins a second from every creature you have hatched.
export function income() {
  let sum = 0;
  for (const [id, rec] of Object.entries(state.owned)) {
    const c = BY_ID[id];
    if (!c) continue;
    sum += earnOf(c, false) * (rec.n - (rec.shinyN || 0)) + earnOf(c, true) * (rec.shinyN || 0);
  }
  return sum;
}

// While the game was closed, creatures kept earning, up to two hours' worth.
export function offlineEarnings() {
  const away = Math.max(0, Math.min(2 * 3600, (Date.now() - (state.lastSeen || Date.now())) / 1000));
  if (away < 60) return 0;
  return Math.floor(income() * away * 0.5);
}

export function addCoins(n) {
  state.coins += n;
  if (n > 0) state.earned += n;
}

export function upgradeCost(id) {
  const u = UPGRADES.find((x) => x.id === id);
  const lv = state.up[id];
  if (lv >= u.max) return null;
  if (u.costs) return u.costs[lv];
  return Math.round(u.base * Math.pow(u.grow, lv) / 5) * 5;
}

export const gateCost = (i) => GATE_COST[i];

// Running speed in metres a second.
export const runSpeed = () => 6.2 + state.up.speed * 0.55;
export const carryMax = () => 1 + state.up.basket;
export const noiseMul = () => 1 - state.up.paws * 0.12;

export function addCreature(id, shiny) {
  const rec = state.owned[id] || { n: 0, shinyN: 0, first: Date.now() };
  const isNew = rec.n === 0;
  rec.n++;
  if (shiny) rec.shinyN = (rec.shinyN || 0) + 1;
  state.owned[id] = rec;
  state.hatched++;
  return isNew;
}

export const discovered = () => Object.keys(state.owned).length;
