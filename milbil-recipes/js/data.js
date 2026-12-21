// ---------- The recipe book ----------
//
// Every recipe lives in data/*.json (see tools/FORMAT.md). A recipe can list
// variants; each variant becomes a recipe of its own here, built exactly the
// way tools/check_recipes.py builds it, so its id matches its picture in pics/.

const FILES = ['cakes', 'sweets', 'desserts', 'drinks', 'breakfast', 'baking', 'lunch', 'snacks', 'dinner'];

export const CATS = {
  cakes:     { name: 'Cakes & Cheesecakes', emoji: '🍰' },
  sweets:    { name: 'Cookies & Sweets',    emoji: '🍪' },
  desserts:  { name: 'Desserts',            emoji: '🍨' },
  drinks:    { name: 'Drinks',              emoji: '🥤' },
  breakfast: { name: 'Breakfast',           emoji: '🥞' },
  baking:    { name: 'Bread & Baking',      emoji: '🥐' },
  lunch:     { name: 'Lunch',               emoji: '🥪' },
  snacks:    { name: 'Snacks & Party Food', emoji: '🍿' },
  dinner:    { name: 'Dinner',              emoji: '🍝' },
};

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function expand(r) {
  const out = [{ ...r, base: r.id }];
  for (const v of r.variants || []) {
    const remove = new Set(v.remove || []);
    out.push({
      ...r,
      id: `${r.id}--${slug(v.name || '')}`,
      base: r.id,
      name: v.name,
      ing: r.ing.filter(i => !remove.has(i)).concat(v.add || []),
      tags: r.tags.concat(v.tags || []),
      steps: r.steps.concat(v.step ? [v.step] : []),
      pic: { ...r.pic, ...(v.pic || {}) },
      level: v.level || r.level,
      mins: v.mins ?? r.mins,
      wait: v.wait ?? r.wait,
      variant: true,
    });
  }
  for (const x of out) delete x.variants;
  return out;
}

export let RECIPES = [];
export const BY_ID = new Map();

export async function loadRecipes() {
  const parts = await Promise.all(FILES.map(f =>
    fetch(`data/${f}.json`).then(r => r.ok ? r.json() : []).catch(() => [])));
  RECIPES = parts.flat().flatMap(expand);
  for (const r of RECIPES) BY_ID.set(r.id, r);
  return RECIPES;
}

export const picURL = (r) => `pics/${r.id}.jpg`;

/** The main colour of a recipe's picture, for placeholders while the photo loads (or if it never does). */
export function picColour(r) {
  const p = r.pic || {};
  for (const k of ['top', 'icing', 'body', 'fill', 'liquid', 'sauce', 'main', 'filling', 'topping', 'crust',
                   'bread', 'bun', 'wrap', 'shell', 'pasta', 'cream'])
    if (typeof p[k] === 'string' && p[k]) return p[k];
  for (const k of ['layers', 'scoops', 'colors', 'chunks', 'fillings', 'toppings', 'fill'])
    if (Array.isArray(p[k]) && p[k].length) return p[k][0];
  return '#f3d9b1';
}
