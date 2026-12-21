// ---------- Finding recipes ----------
//
// The search forgives the way children type:
//   - spelling slips ("chese cak" → cheesecake): every word is matched to the
//     closest word in the recipe book, allowing more mistakes in longer words;
//   - plurals and joined or split words ("cookies", "cup cakes", "icecream");
//   - other names for the same food ("biscuits"/"cookies", "fries"/"chips",
//     "yogurt"/"yoghurt", "no-bake"/"no bake"/"nobake").
// Words that match nothing at all are dropped; if every word is dropped, the
// search found nothing (the grey "Sorry, no recipes found" box).

import { CATS } from './data.js';

const STOP = new Set(('a an the and or with of to how make making made recipe recipes for i want some me my in on ' +
  'can you please find show cook cooking like that this is it be at any something food best good yummy really ' +
  'nice lets let us we our please want wanna').split(' '));

// Different words for the same thing (after plurals are folded away).
const SAME = {
  biscuit: 'cookie', bikkie: 'cookie', biccie: 'cookie', fry: 'chip', frie: 'chip', doughnut: 'donut',
  yogurt: 'yoghurt', yoghourt: 'yoghurt', jello: 'jelly', popsicle: 'iceblock', lolly: 'lolly', ice_lolly: 'iceblock',
  icypole: 'iceblock', icelolly: 'iceblock', courgette: 'zucchini', aubergine: 'eggplant', cilantro: 'coriander',
  hotcake: 'pancake', flapjack: 'flapjack', spag: 'spaghetti', spaghetty: 'spaghetti', choc: 'chocolate',
  choccy: 'chocolate', choco: 'chocolate', chocolatey: 'chocolate', sanga: 'sandwich', sarnie: 'sandwich',
  sanger: 'sandwich', sammie: 'sandwich', sandwhich: 'sandwich', brekkie: 'breakfast', brekky: 'breakfast',
  veggie: 'vegetable', veg: 'vegetable', vego: 'vegetarian', bbq: 'barbecue', barbeque: 'barbecue',
  mac: 'macaroni', macaroon: 'macaron', shake: 'milkshake', smoothy: 'smoothie', smoothie: 'smoothie',
  candy: 'lolly', sweetie: 'lolly', burgers: 'burger', hamburger: 'burger', cheeseburger: 'burger',
  pasghetti: 'spaghetti', pizzas: 'pizza', pie: 'pie', tart: 'tart', mince: 'mince',
  noodle: 'noodle', ramen: 'ramen', sushi: 'sushi', jaffle: 'toastie', toasty: 'toastie', toastie: 'toastie',
  cuppa: 'tea', capsicum: 'capsicum', bellpepper: 'capsicum', prawn: 'prawn', shrimp: 'prawn', oreo: 'oreo',
  muesli: 'muesli', granola: 'granola', omelet: 'omelette', donut: 'donut', marshmallow: 'marshmallow',
  icecream: 'icecream', cupcake: 'cupcake', cheesecake: 'cheesecake', pancake: 'pancake', milkshake: 'milkshake',
  nutella: 'chocolatehazelnut', strawbs: 'strawberry', strawberrie: 'strawberry',
};

// Pairs of words that are really one word: "no bake", "ice cream", "cup cake", ...
// [pattern, what a search turns it into, what recipe text turns it into (if different)].
// Recipe text keeps the plain words too where a search for one of them should
// still find it ("bread" finds Banana Bread), but not where it would mislead
// ("chips" shouldn't find chocolate chip cookies).
const JOIN = [
  [/\bno[\s-]*bakes?\b|\bno[\s-]*baked?\b|\bunbaked\b|\bno[\s-]*oven\b|\bno[\s-]*cook\b/g, 'nobake'],
  [/\bice[\s-]*creams?\b/g, 'icecream'],
  [/\bcup[\s-]+cakes?\b/g, 'cupcake'], [/\bpan[\s-]+cakes?\b/g, 'pancake'],
  [/\bcheese[\s-]+cakes?\b/g, 'cheesecake'], [/\bmilk[\s-]+shakes?\b/g, 'milkshake'],
  [/\bhot[\s-]*cakes?\b/g, 'pancake'], [/\bgluten[\s-]*free\b/g, 'glutenfree'],
  [/\bdairy[\s-]*free\b/g, 'dairyfree'], [/\bice[\s-]*blocks?\b|\bicy[\s-]*poles?\b|\bice[\s-]*lollies\b|\bice[\s-]*lolly\b/g, 'iceblock'],
  [/\bhot[\s-]*choc(olate)?s?\b/g, 'hotchocolate', 'hotchocolate chocolate'],
  [/\bfrench[\s-]*fries\b|\bhot[\s-]*chips?\b/g, 'chip'],
  [/\bchoc(olate)?[\s-]*chips?\b|\bchoc[\s-]*bits?\b/g, 'chocchip', 'chocolate chocchip'],
  [/\bchocolate[\s-]*hazelnut([\s-]*spread)?\b/g, 'chocolatehazelnut', 'chocolatehazelnut chocolate hazelnut'],
  [/\bspag[\s-]*bol\b/g, 'spaghetti bolognese'],
  [/\bmac[\s-]*(and|n|&)[\s-]*cheese\b/g, 'macaroni cheese'],
  [/\bstir[\s-]*fry\b|\bstir[\s-]*fried\b/g, 'stirfry'],
  [/\bfairy[\s-]*bread\b/g, 'fairybread', 'fairybread fairy bread'],
  [/\bbanana[\s-]*bread\b/g, 'bananabread', 'bananabread banana bread'],
  [/\bfrench[\s-]*toast\b/g, 'frenchtoast', 'frenchtoast french toast'],
  [/\bhot[\s-]*dogs?\b/g, 'hotdog', 'hotdog sausage'],
  [/\bpop[\s-]*corn\b/g, 'popcorn'], [/\bcake[\s-]*pops?\b/g, 'cakepop', 'cakepop cake'],
];

/** Lower case, no accents, the joined words joined, punctuation gone. `doc`: this is recipe text. */
export function clean(s, doc = false) {
  s = String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/['’]/g, '');
  for (const [re, w, d] of JOIN) s = s.replace(re, ` ${doc && d ? d : w} `);
  return s.replace(/[^a-z0-9]+/g, ' ').trim();
}

/** One word to its plain form: no plural, and the book's own name for it. */
function plain(s) {
  if (s.length > 3 && s.endsWith('s') && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (s.length > 3 && s.endsWith('ie')) s = s.slice(0, -2) + 'y';
  if (s.length > 4 && /(che|she|xe|sse|oe)$/.test(s)) s = s.slice(0, -1);
  return s;
}
export function stem(w) {
  let s = plain(SAME[w] || w);
  if (SAME[s] && SAME[s] !== s) s = plain(SAME[s]);
  return s;
}

const words = (s) => clean(s).split(' ').filter(Boolean);
const terms = (s) => clean(s, true).split(' ').filter(Boolean).map(stem);

// Damerau–Levenshtein distance, giving up early once it passes `max`.
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2][j - 2] + 1);
      d[i][j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

const allowed = (w) => (w.length <= 3 ? 0 : w.length <= 5 ? 1 : w.length <= 8 ? 2 : 3);

// ---------- the index ----------

let INDEX = [];             // per recipe: Sets of terms by field
const VOCAB = new Map();    // term -> how many recipes use it
let VOCAB_LIST = [];
let NAMES = new Map();
const REAL = new Set();      // every word the book itself uses, as written      // the plain spelling of a term, for "Showing results for ..."

export function buildIndex(recipes) {
  INDEX = recipes.map(r => {
    const name = new Set(terms(r.name));
    const tags = new Set(r.tags.flatMap(terms));
    tags.add(r.level);
    tags.add(stem(r.cat));
    for (const w of terms(CATS[r.cat]?.name || '')) tags.add(w);
    if (r.mins <= 15) tags.add('quick');
    const ing = new Set(r.ing.flatMap(line => terms(line.replace(/^[\d½¼¾⅓⅔/.\s-]+/, ''))));
    const all = new Set([...name, ...tags, ...ing]);
    for (const w of all) VOCAB.set(w, (VOCAB.get(w) || 0) + 1);
    for (const w of clean(r.name + ' ' + r.tags.join(' '), true).split(' ')) {
      if (w && !NAMES.has(stem(w))) NAMES.set(stem(w), w);
      REAL.add(w);
    }
    return { r, name, tags, ing, nameText: ` ${terms(r.name).join(' ')} ` };
  });
  VOCAB_LIST = [...VOCAB.keys()];
}

/** The closest word in the book to a misspelt one, or null. */
function closest(t) {
  const max = allowed(t);
  if (!max) return null;
  let best = max + 1, found = null;
  for (const w of VOCAB_LIST) {
    if (w.length < 3) continue;
    const d = dist(t, w, Math.min(best, max));
    if (d < best || (d === best && found && VOCAB.get(w) > VOCAB.get(found))) { best = d; found = w; }
  }
  return best <= max ? found : null;
}

/** The book's word(s) a typed word most likely means: [{w, q}] with q = how sure (1 = exactly). */
function meaning(t) {
  if (VOCAB.has(t)) return [{ w: t, q: 1 }];
  const out = [];
  // the start of a longer word, as you type ("chee" → cheese, cheesecake)
  if (t.length >= 3) for (const w of VOCAB_LIST) if (w.startsWith(t)) out.push({ w, q: 0.75 });
  if (out.length) return out.slice(0, 40);
  // a spelling slip: the closest word, preferring words many recipes use
  const max = allowed(t);
  if (!max) return [];
  let best = max + 1, found = [];
  for (const w of VOCAB_LIST) {
    if (w.length < 3) continue;
    const d = dist(t, w, Math.min(best, max));
    if (d < best) { best = d; found = [w]; } else if (d === best) found.push(w);
  }
  if (best > max) return [];
  found.sort((a, b) => VOCAB.get(b) - VOCAB.get(a));
  return found.slice(0, 2).map(w => ({ w, q: 0.7 }));
}

/**
 * Search the book.
 * Returns { results: [recipe], fixed: 'what we searched for' | null, unknown: [typed words we ignored] }.
 */
export function search(query, again = false) {
  const typed = words(query).filter(w => !STOP.has(w));
  if (!typed.length) return { results: [], fixed: null, unknown: [], empty: true };
  // join split words the book knows as one ("choc chip" stays, "straw berry" → strawberry)
  const toks = [];
  for (let i = 0; i < typed.length; i++) {
    const both = stem(typed[i] + (typed[i + 1] || ''));
    if (typed[i + 1] && VOCAB.has(both) && !VOCAB.has(stem(typed[i]))) {
      toks.push({ t: both, typed: typed[i] + typed[i + 1] }); i++; continue;
    }
    // two misspelt halves of one word ("chese cak" → cheesecake)
    if (typed[i + 1] && !VOCAB.has(stem(typed[i])) && !VOCAB.has(stem(typed[i + 1]))) {
      const j = closest(both);
      if (j) { toks.push({ t: j, typed: '', slip: true }); i++; continue; }
    }
    toks.push({ t: stem(typed[i]), typed: typed[i] });
  }
  const parts = toks.map(({ t, typed: w, slip }) => ({ t, w, slip, m: meaning(t) }));
  const known = parts.filter(p => p.m.length);
  const unknown = parts.filter(p => !p.m.length).map(p => p.t);
  if (!known.length) return { results: [], fixed: null, unknown, empty: false };

  const phrase = ` ${known.map(p => p.m[0].w).join(' ')} `;
  const scoreOf = (e, p) => {
    let best = 0;
    for (const { w, q } of p.m) {
      const s = e.name.has(w) ? 10 : e.tags.has(w) ? 6 : e.ing.has(w) ? 2 : 0;
      if (s * q > best) best = s * q;
    }
    return best;
  };
  let scored = [];
  for (const e of INDEX) {
    let total = 0, hits = 0;
    for (const p of known) {
      const s = scoreOf(e, p);
      if (s) { hits++; total += s; }
    }
    if (!hits) continue;
    if (e.nameText.includes(phrase)) total += 12;
    if (!e.r.variant) total += 0.5;
    scored.push({ r: e.r, total, hits });
  }
  // Prefer recipes that match every word; if none do, take the best partial matches.
  const all = scored.filter(s => s.hits === known.length);
  if (all.length) scored = all;
  else {
    const most = Math.max(...scored.map(s => s.hits));
    scored = scored.filter(s => s.hits === most);
  }
  scored.sort((a, b) => b.total - a.total || a.r.name.length - b.r.name.length);

  const exact = known.every(p => p.m[0].q === 1 && !p.slip) && !unknown.length;
  const say = (p) => (p.w && REAL.has(p.w) && stem(p.w) === p.m[0].w ? p.w : NAMES.get(p.m[0].w) || p.m[0].w);
  const fixed = exact ? null : known.map(say).join(' ')
    .replace(/\bnobake\b/g, 'no-bake').replace(/\bicecream\b/g, 'ice cream').replace(/\bhotchocolate\b/g, 'hot chocolate')
    .replace(/\biceblock\b/g, 'ice blocks').replace(/\bglutenfree\b/g, 'gluten free');
  // Search again for the corrected words, so they join up the way the book's do ("banana bred" → banana bread).
  if (fixed && !again) {
    const better = search(fixed, true);
    if (better.results.length) return { ...better, fixed, unknown };
  }
  return { results: scored.map(s => s.r), fixed, unknown, empty: false };
}

/** A few recipe names for the drop-down while typing. */
export function suggest(query, n = 6) {
  if (clean(query).length < 2) return [];
  const { results } = search(query);
  const seen = new Set();
  const out = [];
  for (const r of results) {
    if (seen.has(r.name)) continue;
    seen.add(r.name);
    out.push(r);
    if (out.length >= n) break;
  }
  return out;
}
