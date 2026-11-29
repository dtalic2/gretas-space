// Which times-tables fact to ask next, and what we remember about each one.
//
// Every fact sits in a box from 0 (shaky) to 5 (solid). A right answer moves it
// up a box — two if it was quick — and a wrong one drops it to 0 and schedules
// it to come back within the next few questions. Lower boxes are asked far more
// often, so the facts a player still needs to practise are the ones they see.

import { state } from './save.js';

const BOX_WEIGHT = [9, 6, 4, 2.4, 1.4, 0.8];
const UNSEEN_WEIGHT = 5;
const QUICK_MS = 4000;

let recent = [];        // last few keys, so nothing repeats back to back
let retry = [];         // { key, due } — missed facts coming back soon
let asked = 0;

function factKey(t, m) { return `${t}x${m}`; }

function facts() {
  const list = [];
  const tables = state.tables.length ? state.tables : [2, 5, 10];
  for (const t of tables) {
    for (let m = 1; m <= state.maxMul; m++) list.push({ t, m, key: factKey(t, m) });
  }
  return list;
}

export function nextQuestion() {
  asked++;
  const all = facts();
  const byKey = Object.fromEntries(all.map((f) => [f.key, f]));

  let pick = null;
  const dueIdx = retry.findIndex((r) => r.due <= asked && byKey[r.key] && !recent.includes(r.key));
  if (dueIdx >= 0) {
    pick = byKey[retry[dueIdx].key];
    retry.splice(dueIdx, 1);
  }

  if (!pick) {
    const pool = all.filter((f) => !recent.includes(f.key));
    const list = pool.length ? pool : all;
    const weights = list.map((f) => {
      const rec = state.facts[f.key];
      // ×1 and ×10 are easy wins; ask them a little less.
      const easy = f.m === 1 || f.t === 1 ? 0.5 : f.m === 10 || f.t === 10 ? 0.75 : 1;
      return (rec ? BOX_WEIGHT[rec.box] : UNSEEN_WEIGHT) * easy;
    });
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    pick = list[list.length - 1];
    for (let i = 0; i < list.length; i++) {
      x -= weights[i];
      if (x <= 0) { pick = list[i]; break; }
    }
  }

  recent.push(pick.key);
  if (recent.length > 3) recent.shift();

  // Show the table both ways round so 7×8 and 8×7 both get practised.
  const flip = Math.random() < 0.5;
  return {
    key: pick.key,
    a: flip ? pick.m : pick.t,
    b: flip ? pick.t : pick.m,
    answer: pick.t * pick.m,
  };
}

export function recordAnswer(q, correct, ms) {
  const rec = state.facts[q.key] || { box: 0, seen: 0, right: 0, wrong: 0 };
  rec.seen++;
  state.stats.answered++;
  if (correct) {
    rec.right++;
    state.stats.correct++;
    rec.box = Math.min(5, rec.box + (ms < QUICK_MS ? 2 : 1));
  } else {
    rec.wrong++;
    rec.box = 0;
    retry = retry.filter((r) => r.key !== q.key);
    retry.push({ key: q.key, due: asked + 2 + Math.floor(Math.random() * 2) });
  }
  rec.ms = rec.ms ? Math.round(rec.ms * 0.7 + ms * 0.3) : Math.round(ms);
  state.facts[q.key] = rec;
}

// For the settings screen: how well each table is going, 0..1.
export function tableMastery(t) {
  let sum = 0;
  for (let m = 1; m <= state.maxMul; m++) {
    const rec = state.facts[factKey(t, m)];
    sum += rec ? rec.box / 5 : 0;
  }
  return sum / state.maxMul;
}

export const isQuick = (ms) => ms < QUICK_MS;
