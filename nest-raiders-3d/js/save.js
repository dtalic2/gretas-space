// The save file and every number the economy runs on.

import { RARITIES, REALMS, SPECIES, speciesById, MAX_SPEED } from './data.js';

const KEY = 'nest-raiders-3d:v1';
const OFFLINE_CAP = 2 * 60 * 60;        // seconds of earnings you get for being away

function fresh() {
  return {
    v: 1,
    coins: 0,
    speed: 1,        // the big one: opens realms
    steps: 0,        // soft steps: giants wake slower
    luck: 0,         // rarer eggs in nests
    owned: {},       // speciesId -> count
    facts: {},       // "7x8" -> record, see quiz.js
    realm: 0,
    hero: 0,
    tables: [2, 3, 4, 5, 10],
    maxMul: 10,
    queue: [],       // eggs waiting on the hatching nest: { r: rarity, realm }
    stats: { stolen: 0, hatched: 0, caught: 0, answered: 0, correct: 0 },
    started: false,
    lastSeen: Date.now(),
    muted: false,
    music: true,
  };
}

export let state = fresh();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      state = Object.assign(fresh(), s);
      state.stats = Object.assign(fresh().stats, s.stats || {});
    }
  } catch (e) {
    state = fresh();
  }
  state.realm = Math.min(state.realm, REALMS.length - 1);
  if (REALMS[state.realm].req > state.speed) state.realm = 0;
  return state;
}

export function save() {
  state.lastSeen = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
}

export function reset() {
  state = fresh();
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  return state;
}

// Coins you earned while the tab was closed.
export function offlineEarnings() {
  const away = Math.min(OFFLINE_CAP, Math.max(0, (Date.now() - state.lastSeen) / 1000));
  if (away < 60) return { away, coins: 0 };
  const coins = Math.floor(income() * away);
  return { away, coins };
}

// ── Economy ────────────────────────────────────────────────────────────────

export const speedMps = (level) => 6.5 + 0.3 * (level - 1);
export const speedCost = (level) => Math.round(120 * Math.pow(1.53, level - 1));
export const stepsCost = (lvl) => Math.round(80 * Math.pow(2.5, lvl));
export const luckCost = (lvl) => Math.round(200 * Math.pow(2.7, lvl));
export const MAX_STEPS = 10;
export const MAX_LUCK = 10;

export const realmMult = (i) => Math.pow(1.85, i);
export const earnOf = (sp) => RARITIES[sp.rarity].earn * realmMult(sp.realm);

export function income() {
  let total = 0;
  for (const id in state.owned) {
    const sp = speciesById[id];
    if (sp) total += earnOf(sp) * state.owned[id];
  }
  return total;
}

export function ownedCount() {
  return SPECIES.filter((s) => state.owned[s.id]).length;
}

export function realmOwned(ri) {
  return REALMS[ri].animals.filter((s) => state.owned[s.id]).length;
}

export function upgrades() {
  return {
    speed: {
      id: 'speed', name: 'Speed', icon: '⚡', level: state.speed, max: MAX_SPEED,
      cost: speedCost(state.speed),
      now: `Speed ${state.speed}`, next: `Speed ${state.speed + 1}`,
      blurb: 'Run faster than the giants — and walk through the gates into new realms.',
    },
    steps: {
      id: 'steps', name: 'Soft Steps', icon: '🧦', level: state.steps, max: MAX_STEPS,
      cost: stepsCost(state.steps),
      now: `${state.steps * 7}% quieter`, next: `${(state.steps + 1) * 7}% quieter`,
      blurb: 'Sleeping giants take longer to hear you creeping up.',
    },
    luck: {
      id: 'luck', name: 'Lucky Clover', icon: '🍀', level: state.luck, max: MAX_LUCK,
      cost: luckCost(state.luck),
      now: `Luck ${state.luck}`, next: `Luck ${state.luck + 1}`,
      blurb: 'Nests lay rarer eggs more often.',
    },
  };
}

// ── Formatting ─────────────────────────────────────────────────────────────

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
export function fmt(n) {
  n = Math.floor(n);
  if (n < 1000) return String(n);
  let u = 0;
  let v = n;
  while (v >= 1000 && u < UNITS.length - 1) { v /= 1000; u++; }
  const digits = v >= 100 ? 0 : v >= 10 ? 1 : 2;
  return v.toFixed(digits).replace(/\.0+$|(\.\d*?)0+$/, '$1') + UNITS[u];
}

export function fmtTime(s) {
  s = Math.round(s);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}
