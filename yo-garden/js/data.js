// Everything for sale, every plant, every recipe, and the numbers the garden
// runs on.
//
// Growing times come from real gardening guides and plant time-lapses (see
// README.md). Each plant's real "days to first harvest" is squeezed into game
// hours at about 0.35 game hours per real day, so a marigold takes most of a
// day and a lemon tree three and a half. Seeds sprout in a few minutes (the
// time-lapse speeds up the start) so there's always something to see.

export const CELL = 1.6;                 // metres per garden square
export const START_COLS = 4, START_ROWS = 3;
export const MAX_COLS = 9, MAX_ROWS = 8;
export const START_MONEY = 40;
export const SPROUT_SECONDS = 4 * 60;    // seed to first leaves
export const WET_HOURS = 18;             // how long a watering lasts
export const PERFUME_STARS = 4;          // only good plants make perfume
export const OVEN_SECONDS = 12;
export const STILL_SECONDS = 18;

// st: the shape of the plant's life, as fractions of the way to first harvest
//   germ  sprout / first new leaves (reached within SPROUT_SECONDS)
//   bud   first buds        flower  open flowers
//   fruit green fruit set   (ripe is always 1)
// back: where a repeat plant goes back to after a picking.
export const PLANTS = {
  daisy: {
    name: 'Daisy', emoji: '🌼', aisle: 'flowers', kind: 'Flower', start: 'seeds', price: 3, room: 1,
    hours: 35, regrow: 10, back: 0.78, yield: 5, sell: 2, unit: 'daisies',
    model: 'daisy', height: 0.5, leaf: '#3f8f3a', petal: '#ffffff', center: '#ffc928',
    st: { germ: 0.15, bud: 0.72, flower: 0.85 },
    perfume: false, why: 'Daisies smell grassy, not sweet.',
    real: 'Shasta daisy: sprouts in 14–21 days, makes a flat rosette of toothed leaves, then sends up stiff stalks. First flowers at about 100 days.',
  },
  marigold: {
    name: 'Marigold', emoji: '🏵️', aisle: 'flowers', kind: 'Flower', start: 'seeds', price: 3, room: 1,
    hours: 20, regrow: 7, back: 0.78, yield: 4, sell: 2, unit: 'flowers',
    model: 'marigold', height: 0.38, leaf: '#2f7a32', petal: '#ff9a1f', center: '#e86a10',
    st: { germ: 0.1, bud: 0.7, flower: 0.84 },
    perfume: false, why: 'Marigold leaves smell sharp and stinky, not sweet.',
    real: 'Sprouts in 4–8 days. Feathery leaves and lots of side branches make a bushy ball. Pom-pom flowers at about 8 weeks, and they keep coming if you pick them.',
  },
  chamomile: {
    name: 'Chamomile', emoji: '🌸', aisle: 'flowers', kind: 'Flower', start: 'seeds', price: 4, room: 1,
    hours: 22, regrow: 7, back: 0.8, yield: 6, sell: 2, unit: 'flowers',
    model: 'chamomile', height: 0.46, leaf: '#5aa04a', petal: '#ffffff', center: '#ffd23a',
    st: { germ: 0.14, bud: 0.74, flower: 0.86 },
    perfume: true, part: 'flowers',
    real: 'Sprouts in 7–14 days on top of the soil. Thread-thin leaves and wispy stems, then lots of little daisies with a yellow dome at about 60 days. Pick and it flowers again.',
  },
  tulip: {
    name: 'Tulip', emoji: '🌷', aisle: 'flowers', kind: 'Flower', start: 'a bulb', price: 4, room: 1,
    hours: 49, regrow: 0, yield: 1, sell: 12, unit: 'tulip',
    model: 'tulip', height: 0.46, leaf: '#5a9a6a', petal: ['#ff3b5c', '#ff7ab0', '#ffd23a', '#9a5aff', '#ff8a2a', '#ffffff'], center: '#2a2a2a',
    st: { germ: 0.04, bud: 0.72, flower: 0.88 },
    perfume: false, why: 'Tulips barely smell of anything.',
    noEat: 'Tulip bulbs can upset tummies, so they are just for looking at.',
    real: 'A bulb sleeps in the cold for 14–16 weeks. A pointed shoot pokes up, broad leaves unroll, one stem rises, and the cup opens in the sun and closes at night.',
  },
  sunflower: {
    name: 'Sunflower', emoji: '🌻', aisle: 'flowers', kind: 'Flower', start: 'seeds', price: 4, room: 2,
    hours: 27, regrow: 0, yield: 1, sell: 14, unit: 'sunflower head',
    model: 'sunflower', height: 1.9, leaf: '#4a9a3a', petal: '#ffcc1a', center: '#5a3418',
    st: { germ: 0.08, bud: 0.55, flower: 0.82 },
    perfume: false, why: 'Sunflowers have almost no smell.',
    real: 'Two big seed leaves on a hooked stem in 5–10 days, one thick hairy stalk, a bud that follows the sun east to west, and a full flower at 70–80 days.',
  },
  rose: {
    name: 'Rose', emoji: '🌹', aisle: 'flowers', kind: 'Flower', start: 'a bare-root bush', price: 6, room: 2,
    hours: 25, regrow: 14, back: 0.72, yield: 3, sell: 5, unit: 'roses',
    model: 'rose', height: 0.85, leaf: '#2f6a2a', petal: ['#e8243e', '#ff6f91', '#ffb38a', '#ffffff', '#ffd23a'], center: '#e8c43a',
    st: { germ: 0.1, bud: 0.68, flower: 0.84 },
    perfume: true, part: 'petals',
    real: 'A bare-root bush leafs out in 2–4 weeks: thorny canes, leaves of five leaflets. Buds at the cane tips unfurl in a spiral 8–12 weeks after planting, and it flowers again in waves.',
  },
  lavender: {
    name: 'Lavender', emoji: '💜', aisle: 'flowers', kind: 'Flower', start: 'a young plant', price: 5, room: 2,
    hours: 31, regrow: 14, back: 0.74, yield: 4, sell: 3, unit: 'bunches',
    model: 'lavender', height: 0.55, leaf: '#8aa88a', petal: '#8a5ad6', center: '#6a3ab0',
    st: { germ: 0.06, bud: 0.7, flower: 0.84 },
    perfume: true, part: 'flowering tops',
    real: 'Narrow grey-green leaves in pairs build a woody dome. Bare stalks shoot up above it, and the tiny flowers open from the bottom of each spike to the top.',
  },
  jasmine: {
    name: 'Jasmine', emoji: '🤍', aisle: 'flowers', kind: 'Flower', start: 'a cutting', price: 6, room: 2,
    hours: 60, regrow: 7, back: 0.82, yield: 6, sell: 3, unit: 'flowers',
    model: 'jasmine', height: 1.4, leaf: '#2f7a3a', petal: '#ffffff', center: '#ffd8e8',
    st: { germ: 0.05, bud: 0.76, flower: 0.88 },
    perfume: true, part: 'flowers',
    real: 'A twining vine: long whippy shoots wind round the support, leaves of 5–9 small leaflets, pink-tinged buds that open into white stars. About 6 months from a cutting.',
  },
  strawberry: {
    name: 'Strawberry', emoji: '🍓', aisle: 'fruits', kind: 'Fruit', start: 'a crown', price: 4, room: 1,
    hours: 26, regrow: 10, back: 0.6, yield: 5, sell: 2, unit: 'strawberries',
    model: 'strawberry', height: 0.25, leaf: '#3a8a3a', petal: '#ffffff', center: '#ffd23a', fruit: '#e8203a', unripe: '#b8e07a',
    st: { germ: 0.04, bud: 0.42, flower: 0.5, fruit: 0.6 },
    perfume: false, why: "Strawberry smell can't be squeezed out. Perfume makers fake it in a lab.",
    real: 'A crown sends up leaves of three toothed leaflets, then white five-petal flowers at 4–6 weeks. Berries go green, white, then red about 30 days after the flower, and runners make baby plants.',
  },
  tomato: {
    name: 'Tomato', emoji: '🍅', aisle: 'fruits', kind: 'Fruit', start: 'seeds', price: 5, room: 2,
    hours: 37, regrow: 14, back: 0.62, yield: 6, sell: 2, unit: 'tomatoes',
    model: 'tomato', height: 1.15, leaf: '#3a8a32', petal: '#ffd21a', center: '#ffb000', fruit: '#e8321e', unripe: '#7ac84a',
    st: { germ: 0.07, bud: 0.46, flower: 0.52, fruit: 0.62 },
    perfume: false, why: "Only the leaves smell, and that smell can't be caught in a bottle.",
    real: 'Two long seed leaves in 5–10 days, then toothed leaves and side shoots from every joint, so it needs a stake. Yellow star flowers at 5–8 weeks; fruit goes green, orange, red 35–45 days later.',
  },
  blueberry: {
    name: 'Blueberry', emoji: '🫐', aisle: 'fruits', kind: 'Fruit', start: 'a young bush', price: 7, room: 4,
    hours: 52, regrow: 21, back: 0.45, yield: 10, sell: 2, unit: 'blueberries', acid: true,
    model: 'blueberry', height: 0.95, leaf: '#3a7a4a', petal: '#fff4f4', center: '#f0d0d0', fruit: '#3a4a9a', unripe: '#9ad07a',
    st: { germ: 0.05, bud: 0.38, flower: 0.45, fruit: 0.58 },
    perfume: false, why: 'Blueberry smells in perfume are made in a lab.',
    real: 'A woody bush with canes from the base. Hanging white bell flowers turn into berries that go green, pink, then dusty blue, all colours on one bunch at once. Loves acid soil.',
  },
  raspberry: {
    name: 'Raspberry', emoji: '🔴', aisle: 'fruits', kind: 'Fruit', start: 'bare-root canes', price: 6, room: 4,
    hours: 38, regrow: 12, back: 0.62, yield: 8, sell: 2, unit: 'raspberries',
    model: 'raspberry', height: 1.15, leaf: '#4a8a3a', petal: '#ffffff', center: '#e8f0b0', fruit: '#d81e4a', unripe: '#c8e08a',
    st: { germ: 0.08, bud: 0.55, flower: 0.62, fruit: 0.72 },
    perfume: false, why: 'Raspberry smells in perfume are made in a lab.',
    real: 'Bristly canes shoot straight up from the roots and new ones pop up around them. Small white flowers, then hollow berries that go green, pink, red 30–40 days later.',
  },
  watermelon: {
    name: 'Watermelon', emoji: '🍉', aisle: 'fruits', kind: 'Fruit', start: 'seeds', price: 6, room: 6,
    hours: 30, regrow: 0, yield: 2, sell: 9, unit: 'watermelons',
    model: 'watermelon', height: 0.32, leaf: '#4a8a3a', petal: '#ffe24a', center: '#f0b000', fruit: '#2f7a2f', unripe: '#7ac85a',
    st: { germ: 0.06, bud: 0.42, flower: 0.5, fruit: 0.6 },
    perfume: false, why: 'Watermelon smell in perfume is made in a lab.',
    real: 'Oval seed leaves in about 5 days, then deeply cut lacy leaves on long vines with curly tendrils. Small yellow flowers; a tiny striped melon swells behind the female ones and is ripe 35–45 days later.',
  },
  pumpkin: {
    name: 'Pumpkin', emoji: '🎃', aisle: 'fruits', kind: 'Fruit', start: 'seeds', price: 6, room: 6,
    hours: 38, regrow: 0, yield: 2, sell: 12, unit: 'pumpkins',
    model: 'pumpkin', height: 0.5, leaf: '#3a8a32', petal: '#ffb81a', center: '#f08a00', fruit: '#ff8a1a', unripe: '#5a9a3a',
    st: { germ: 0.08, bud: 0.44, flower: 0.5, fruit: 0.6 },
    perfume: false, why: 'Pumpkin spice smells come from spices, not pumpkins.',
    real: 'Huge seed leaves in 7–10 days, giant prickly lobed leaves, and a vine that sprawls for metres. Big yellow trumpet flowers; the pumpkin swells and turns from green to orange after 100 days.',
  },
  lemon: {
    name: 'Lemon tree', emoji: '🍋', aisle: 'fruits', kind: 'Fruit tree', start: 'a baby tree', price: 9, room: 4, acid: true,
    hours: 84, regrow: 30, back: 0.45, yield: 5, sell: 4, unit: 'lemons',
    model: 'lemon', height: 1.6, leaf: '#2f7a32', petal: '#ffffff', center: '#ffe8a0', fruit: '#ffe02a', unripe: '#6ab83a',
    st: { germ: 0.05, bud: 0.36, flower: 0.42, fruit: 0.52 },
    perfume: true, part: 'peel',
    real: 'Glossy leaves that smell of lemon. Purple-tinged buds open into white scented flowers; tiny green fruits swell slowly and turn yellow over 6–9 months, so a tree has lemons nearly all year.',
  },
  orange: {
    name: 'Orange tree', emoji: '🍊', aisle: 'fruits', kind: 'Fruit tree', start: 'a baby tree', price: 9, room: 4, acid: true,
    hours: 77, regrow: 30, back: 0.45, yield: 6, sell: 4, unit: 'oranges',
    model: 'orange', height: 1.6, leaf: '#2a7030', petal: '#ffffff', center: '#ffe070', fruit: '#ff9a12', unripe: '#5aa83a',
    st: { germ: 0.05, bud: 0.36, flower: 0.42, fruit: 0.52 },
    perfume: true, part: 'peel and blossom',
    real: 'Like a lemon tree with a rounder crown and a big burst of very sweet-smelling blossom. Fruit takes 6–8 months to go from green to orange.',
  },
  apple: {
    name: 'Apple tree', emoji: '🍎', aisle: 'fruits', kind: 'Fruit tree', start: 'a baby tree', price: 9, room: 6,
    hours: 70, regrow: 40, back: 0.42, yield: 6, sell: 4, unit: 'apples',
    model: 'apple', height: 1.9, leaf: '#4a8a3a', petal: '#fff0f4', center: '#ffd8e0', fruit: '#e8322a', unripe: '#9ad04a',
    st: { germ: 0.05, bud: 0.38, flower: 0.45, fruit: 0.55 },
    perfume: false, why: 'Apple smells in perfume are made in a lab.',
    real: 'Toothed oval leaves and knobbly fruiting twigs. Pink buds open into white-pink blossom in fives, tiny apples swell, and they blush red 110–150 days after the blossom.',
  },
};
export const PLANT_IDS = Object.keys(PLANTS);

export const POTS = {
  little: { name: 'Little pot', emoji: '🪴', price: 3, space: 1, shape: 'round', r: 0.2, h: 0.27, colors: ['#c8693a'] },
  round: { name: 'Round pot', emoji: '🪴', price: 6, space: 2, shape: 'round', r: 0.28, h: 0.33, colors: ['#4a8ad8', '#ff7aa8', '#3ab88a', '#ffffff'] },
  big: { name: 'Big pot', emoji: '🪴', price: 10, space: 4, shape: 'round', r: 0.42, h: 0.42, colors: ['#c8693a', '#3a4a6a'] },
  trough: { name: 'Long trough', emoji: '🟫', price: 14, space: 6, shape: 'trough', w: 1.25, d: 0.5, h: 0.38, colors: ['#8a9aa8'] },
  bed: { name: 'Raised bed', emoji: '🟩', price: 20, space: 9, shape: 'bed', w: 1.42, d: 1.42, h: 0.36, colors: ['#a8743a'] },
};

export const MIXES = {
  basic: { name: 'Potting mix', emoji: '🟤', price: 4, scoops: 10, color: '#7a5a3a', bag: '#3a8a4a', info: 'Good everyday mix.' },
  compost: { name: 'Compost-rich mix', emoji: '🍂', price: 7, scoops: 10, color: '#4a3020', bag: '#8a5a2a', info: 'Plants grow 20% faster and one star better.', speed: 1.2, star: 1 },
  water: { name: 'Water-keeper mix', emoji: '💧', price: 7, scoops: 10, color: '#5a4a3a', bag: '#2a7ad8', info: 'Stays wet twice as long.', wet: 2 },
  acid: { name: 'Berry & citrus mix', emoji: '🫐', price: 7, scoops: 10, color: '#5a3a3a', bag: '#7a4ac8', info: 'Acid soil: blueberries, lemons and oranges grow faster and one star better.', acidOnly: true },
};

export const TILES = {
  stone: { name: 'Stone slab', price: 2, colors: ['#b8b4aa', '#a8a49a'], pattern: 'slab' },
  brick: { name: 'Red brick', price: 2, colors: ['#b8523a', '#d8c8b0'], pattern: 'brick' },
  deck: { name: 'Wood deck', price: 3, colors: ['#c08a52', '#9a6a3a'], pattern: 'deck' },
  checker: { name: 'Checker tile', price: 3, colors: ['#2a2a3a', '#f4f0e8'], pattern: 'checker' },
  mosaic: { name: 'Blue mosaic', price: 4, colors: ['#3a8ad8', '#8ad0ff', '#ffffff'], pattern: 'mosaic' },
  pebble: { name: 'Pebbles', price: 2, colors: ['#d8d0c0', '#a8a090', '#8a8478'], pattern: 'pebble' },
  terrazzo: { name: 'Pink terrazzo', price: 4, colors: ['#ffc8d8', '#ff7aa8', '#ffffff', '#3ab88a'], pattern: 'terrazzo' },
  hex: { name: 'Honey hexagons', price: 3, colors: ['#ffc83a', '#e8a01a'], pattern: 'hex' },
};

// Free in the kitchen, always.
export const PANTRY = {
  flour: { name: 'Flour', emoji: '🌾' },
  sugar: { name: 'Sugar', emoji: '🍬' },
  milk: { name: 'Milk', emoji: '🥛' },
  bread: { name: 'Bread', emoji: '🍞' },
  butter: { name: 'Butter', emoji: '🧈' },
  egg: { name: 'Eggs', emoji: '🥚' },
};

export const RECIPES = [
  { id: 'jamtoast', name: 'Strawberry Jam Toast', emoji: '🍞', needs: { bread: 1, sugar: 1, strawberry: 2 } },
  { id: 'cupcakes', name: 'Strawberry Cupcakes', emoji: '🧁', needs: { flour: 1, sugar: 1, egg: 1, milk: 1, strawberry: 2 } },
  { id: 'muffins', name: 'Blueberry Muffins', emoji: '🧁', needs: { flour: 1, sugar: 1, egg: 1, milk: 1, blueberry: 3 } },
  { id: 'berryjam', name: 'Mixed Berry Jam', emoji: '🫙', needs: { sugar: 1, strawberry: 1, raspberry: 1, blueberry: 1 } },
  { id: 'rasptart', name: 'Raspberry Tart', emoji: '🥧', needs: { flour: 1, butter: 1, sugar: 1, raspberry: 3 } },
  { id: 'lemoncake', name: 'Lemon Drizzle Cake', emoji: '🍰', needs: { flour: 1, sugar: 1, butter: 1, egg: 1, lemon: 2 } },
  { id: 'lemonade', name: 'Lemonade', emoji: '🍋', needs: { sugar: 1, lemon: 2 } },
  { id: 'orangecake', name: 'Orange Cake', emoji: '🎂', needs: { flour: 1, sugar: 1, butter: 1, egg: 1, orange: 2 } },
  { id: 'juice', name: 'Orange Juice', emoji: '🧃', needs: { orange: 3 } },
  { id: 'applepie', name: 'Apple Pie', emoji: '🥧', needs: { flour: 1, butter: 1, sugar: 1, apple: 3 } },
  { id: 'pumpkinpie', name: 'Pumpkin Pie', emoji: '🥧', needs: { flour: 1, butter: 1, sugar: 1, egg: 1, pumpkin: 1 } },
  { id: 'soup', name: 'Tomato Soup', emoji: '🍲', needs: { milk: 1, bread: 1, tomato: 3 } },
  { id: 'tomtoast', name: 'Tomato Toast', emoji: '🥪', needs: { bread: 1, butter: 1, tomato: 2 } },
  { id: 'smoothie', name: 'Watermelon Smoothie', emoji: '🥤', needs: { milk: 1, sugar: 1, watermelon: 1 } },
  { id: 'shortbread', name: 'Lavender Shortbread', emoji: '🍪', needs: { flour: 1, butter: 1, sugar: 1, lavender: 1 } },
  { id: 'rosemilk', name: 'Rose Milk', emoji: '🥛', needs: { milk: 1, sugar: 1, rose: 1 } },
  { id: 'chamcake', name: 'Chamomile Tea Cake', emoji: '🍰', needs: { flour: 1, sugar: 1, milk: 1, chamomile: 2 } },
  { id: 'jasminetea', name: 'Jasmine Milk Tea', emoji: '🧋', needs: { milk: 1, sugar: 1, jasmine: 2 } },
  { id: 'seedbread', name: 'Sunflower Seed Bread', emoji: '🥖', needs: { flour: 1, milk: 1, butter: 1, sunflower: 1 } },
  { id: 'petalcakes', name: 'Marigold Petal Cupcakes', emoji: '🧁', needs: { flour: 1, sugar: 1, egg: 1, butter: 1, marigold: 2 } },
];
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export function recipeValue(r) {
  let v = 5;
  for (const [k, n] of Object.entries(r.needs)) v += PLANTS[k] ? PLANTS[k].sell * n * 1.5 : 1;
  return Math.round(v);
}
export function recipesUsing(plantId) {
  return RECIPES.filter((r) => r.needs[plantId]);
}

// Sell price for one item at a quality (1-5 stars): 3 stars is the list price.
export function starPrice(base, q) {
  return Math.max(1, Math.round(base * (0.7 + 0.1 * q)));
}

export function perfumeValue(ings) {
  // ings: [{ id, q }]
  let v = 12;
  for (const i of ings) v += PLANTS[i.id].sell * 2.5 * (0.7 + 0.1 * i.q);
  return Math.round(v);
}

export const PERFUME_COLORS = {
  rose: '#ff6f91', lavender: '#a87aff', jasmine: '#fff6d8', chamomile: '#ffe88a', lemon: '#fff04a', orange: '#ffae3a',
};

// The cost of the next dig, by how many squares the garden will have.
export function digCost(cols, rows, addCols, addRows) {
  const cells = (cols + addCols) * (rows + addRows);
  return Math.round((20 + cells * 2.2) / 5) * 5;
}

// Everything the market sells, aisle by aisle, in shelf order.
export const AISLES = [
  { id: 'mix', name: 'Potting Mix', emoji: '🟤', color: '#8a5a2a' },
  { id: 'pots', name: 'Pots', emoji: '🪴', color: '#c8693a' },
  { id: 'tiles', name: 'Floor Tiles', emoji: '🧱', color: '#4a7ad8' },
  { id: 'flowers', name: 'Flowers', emoji: '🌷', color: '#e8407a' },
  { id: 'fruits', name: 'Fruits', emoji: '🍓', color: '#e8501e' },
];

export function productsFor(aisle) {
  const out = [];
  if (aisle === 'mix') for (const [id, m] of Object.entries(MIXES)) out.push({ key: `mix:${id}`, type: 'mix', id, name: m.name, price: m.price });
  if (aisle === 'pots') for (const [id, p] of Object.entries(POTS)) p.colors.forEach((c, i) => out.push({ key: `pot:${id}:${i}`, type: 'pot', id, color: i, name: p.name, price: p.price }));
  if (aisle === 'tiles') for (const [id, t] of Object.entries(TILES)) out.push({ key: `tile:${id}`, type: 'tile', id, name: t.name, price: t.price });
  if (aisle === 'flowers' || aisle === 'fruits') for (const [id, p] of Object.entries(PLANTS)) if (p.aisle === aisle) out.push({ key: `seed:${id}`, type: 'seed', id, name: p.name, price: p.price });
  return out;
}

export function productByKey(key) {
  const [type, id, c] = key.split(':');
  if (type === 'mix') return { key, type, id, name: MIXES[id].name, price: MIXES[id].price };
  if (type === 'pot') return { key, type, id, color: +c, name: POTS[id].name, price: POTS[id].price };
  if (type === 'tile') return { key, type, id, name: TILES[id].name, price: TILES[id].price };
  if (type === 'seed') return { key, type, id, name: PLANTS[id].name, price: PLANTS[id].price };
  return null;
}

export function seedWord(p) {
  if (p.start === 'seeds') return 'seeds';
  return p.start.replace(/^an? /, '');
}
