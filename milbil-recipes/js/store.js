// ---------- What this browser remembers ----------
//
//   stars, gems        to spend in the Milbil Shop
//   made[id]           every recipe you've finished: how often, when first and last,
//                      and the day it last earned its reward (one reward per recipe per day)
//   ticks[id]          the ingredient boxes ticked so far, so a recipe can be finished later
//   border             the Milbils bought, in the order they stand round the screen

const KEY = 'milbil-recipes-v1';

const fresh = () => ({ stars: 0, gems: 0, made: {}, ticks: {}, border: [], welcomed: false, nextUid: 1 });

export const state = (() => {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return fresh(); }
})();

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: play without saving */ }
  for (const fn of listeners) fn(state);
}

export const today = () => {          // the local date, so a new day starts at midnight where you are
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Record a finished recipe. Returns what it earned: { star, gem, again } (again = already rewarded today). */
export function finish(recipe) {
  const m = state.made[recipe.id] || (state.made[recipe.id] = { count: 0, first: Date.now() });
  m.count++;
  m.last = Date.now();
  const day = today();
  if (m.rewardDay === day) { save(); return { star: 0, gem: 0, again: true }; }
  m.rewardDay = day;
  const gem = recipe.level === 'hard' ? 1 : 0;
  state.stars += 1;
  state.gems += gem;
  save();
  return { star: 1, gem, again: false };
}

export function buy(milbilId, price) {
  const purse = price.gems ? 'gems' : 'stars';
  const cost = price.gems || price.stars;
  if (state[purse] < cost) return false;
  state[purse] -= cost;
  state.border.push({ id: milbilId, uid: state.nextUid++ });
  save();
  return true;
}

/** Put a Milbil away (it stays yours) or back out on the border. */
export function toggleAway(uid) {
  const b = state.border.find(x => x.uid === uid);
  if (b) { b.away = !b.away; save(); }
}
