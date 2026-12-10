// ---------- Meadowvale: every number in the game ----------
//
// One file, plain data. Nothing here imports anything, nothing here touches the
// DOM or the scene — so balancing the game means editing this file and nothing
// else. The rules that read these tables live in state.js; the meshes that draw
// them live in buildings.js and key off the same ids.

// ---------------------------------------------------------------- the board
export const CELL = 3;            // world units per grid cell
export const GRID = 15;           // cells per side — odd, so one cell sits on the origin
export const HALF = (GRID - 1) / 2;

/** The town starts small and the fence moves out as you level. */
export const RINGS = [
  { lvl: 1, r: 4 },
  { lvl: 4, r: 5 },
  { lvl: 7, r: 6 },
  { lvl: 10, r: 7 },
];

export const townRadius = (lvl) => RINGS.reduce((r, ring) => (lvl >= ring.lvl ? ring.r : r), RINGS[0].r);
export const nextRing = (lvl) => RINGS.find((ring) => ring.lvl > lvl) ?? null;

export const DAY_SECONDS = 210;   // one cosmetic sunrise-to-sunrise
export const START_COINS = 220;
export const START_MATS = { plank: 5, brick: 3, glass: 0, paint: 0, nail: 2 };
export const BARN_START = 70;

// ---------------------------------------------------------------- crops
// `secs` is real seconds to ripen. `tall`/`color` are what buildings.js draws.
export const CROPS = {
  wheat:  { name: 'Wheat',      icon: '🌾', seed: 1,  secs: 20,  sell: 4,   xp: 1, lvl: 1,  color: 0xe2b449, tall: 1.05 },
  corn:   { name: 'Corn',       icon: '🌽', seed: 4,  secs: 50,  sell: 12,  xp: 2, lvl: 2,  color: 0x86bf46, tall: 1.55 },
  carrot: { name: 'Carrots',    icon: '🥕', seed: 9,  secs: 110, sell: 28,  xp: 3, lvl: 3,  color: 0x4faa4e, tall: 0.75 },
  tomato: { name: 'Tomatoes',   icon: '🍅', seed: 18, secs: 170, sell: 52,  xp: 4, lvl: 5,  color: 0x5fae51, tall: 1.15 },
  cane:   { name: 'Sugarcane',  icon: '🎋', seed: 30, secs: 260, sell: 88,  xp: 5, lvl: 6,  color: 0x9fce6b, tall: 2.05 },
  berry:  { name: 'Strawberry', icon: '🍓', seed: 45, secs: 340, sell: 130, xp: 7, lvl: 9,  color: 0x53a04a, tall: 0.6  },
};
export const CROP_IDS = Object.keys(CROPS);

// ---------------------------------------------------------------- made goods
// `in` is what a batch eats, `secs` how long a batch takes, `where` the building.
export const GOODS = {
  feed:   { name: 'Feed',         icon: '🌰', in: { wheat: 1, corn: 1 },              secs: 25,  sell: 28,  where: 'feedmill'  },
  bread:  { name: 'Bread',        icon: '🍞', in: { wheat: 2 },                       secs: 30,  sell: 20,  where: 'bakery'    },
  egg:    { name: 'Eggs',         icon: '🥚', in: { feed: 2 },                        secs: 45,  sell: 95,  where: 'coop'      },
  juice:  { name: 'Carrot Juice', icon: '🥤', in: { carrot: 3 },                      secs: 90,  sell: 150, where: 'juicebar'  },
  milk:   { name: 'Milk',         icon: '🥛', in: { feed: 3 },                        secs: 80,  sell: 150, where: 'pasture'   },
  sauce:  { name: 'Ketchup',      icon: '🥫', in: { tomato: 3 },                      secs: 100, sell: 260, where: 'kitchen'   },
  sugar:  { name: 'Sugar',        icon: '🍬', in: { cane: 2 },                        secs: 90,  sell: 290, where: 'sugarmill' },
  hat:    { name: 'Sun Hat',      icon: '👒', in: { wool: 1, wheat: 2 },              secs: 110, sell: 300, where: 'weaver'    },
  cream:  { name: 'Cream',        icon: '🍦', in: { milk: 2 },                        secs: 70,  sell: 480, where: 'dairy'     },
  sweater:{ name: 'Sweater',      icon: '🧣', in: { wool: 2 },                        secs: 150, sell: 540, where: 'weaver'    },
  smooth: { name: 'Smoothie',     icon: '🧃', in: { berry: 2, milk: 1 },              secs: 140, sell: 680, where: 'juicebar'  },
  cheese: { name: 'Cheese',       icon: '🧀', in: { milk: 3 },                        secs: 130, sell: 720, where: 'dairy'     },
  wool:   { name: 'Wool',         icon: '🧶', in: { feed: 3 },                        secs: 130, sell: 165, where: 'meadow'    },
  cake:   { name: 'Cake',         icon: '🍰', in: { egg: 2, sugar: 1, wheat: 1 },     secs: 150, sell: 800, where: 'bakery'    },
  jam:    { name: 'Jam',          icon: '🍯', in: { berry: 2, sugar: 1 },             secs: 120, sell: 900, where: 'kitchen'   },
};
export const GOOD_IDS = Object.keys(GOODS);

// XP is derived, not authored: it always tracks value, so a rebalance of one
// can't quietly desync the other.
for (const g of Object.values(GOODS)) g.xp = Math.max(1, Math.round(g.sell / 30));

// ---------------------------------------------------------------- materials
// Building materials. They live in the shed, not the barn, so a full barn never
// blocks you from putting up a house.
export const MATS = {
  plank: { name: 'Planks', icon: '🪵' },
  brick: { name: 'Bricks', icon: '🧱' },
  glass: { name: 'Glass',  icon: '🪟' },
  paint: { name: 'Paint',  icon: '🎨' },
  nail:  { name: 'Nails',  icon: '🔩' },
};
export const MAT_IDS = Object.keys(MATS);

/** Everything that can sit in a slot somewhere, for icon/name lookups. */
export const ITEMS = { ...CROPS, ...GOODS, ...MATS };
export const itemName = (id) => ITEMS[id]?.name ?? id;
export const itemIcon = (id) => ITEMS[id]?.icon ?? '❓';
export const itemSell = (id) => ITEMS[id]?.sell ?? 0;
export const itemXp = (id) => ITEMS[id]?.xp ?? 0;

// ---------------------------------------------------------------- buildings
// kind drives behaviour: 'field' grows, 'factory' produces, 'house' houses
// people, 'civic' raises spirits and licenses more housing, 'decor' is pretty,
// 'special' is hand-wired (barn, station, helipad, hall).
//
// w/d are footprints in cells. Nothing rotates — a township reads better when
// every roof faces the same way — so footprints are authored the way they sit.
export const BUILDINGS = {
  field:     { name: 'Field',         icon: '🟩', kind: 'field',   w: 1, d: 1, lvl: 1, cost: 0,
               blurb: 'A ploughed square. Sow it, wait, harvest it, sow it again.' },

  bakery:    { name: 'Bakery',        icon: '🍞', kind: 'factory', w: 2, d: 2, lvl: 1,  cost: 150,   slots: 2,
               blurb: 'Turns wheat into bread, and — once you have eggs and sugar — into cake.' },
  feedmill:  { name: 'Feed Mill',     icon: '🌰', kind: 'factory', w: 2, d: 2, lvl: 2,  cost: 350,   slots: 2,
               blurb: 'Wheat and corn go in, animal feed comes out. Nothing eats without it.' },
  coop:      { name: 'Chicken Coop',  icon: '🐔', kind: 'factory', w: 2, d: 2, lvl: 3,  cost: 700,   slots: 2,
               blurb: 'Feed the hens, collect the eggs. The hens do wander.' },
  juicebar:  { name: 'Juice Bar',     icon: '🥤', kind: 'factory', w: 2, d: 2, lvl: 4,  cost: 1100,  slots: 2,
               blurb: 'Presses carrots, and blends berries with milk when you have both.' },
  pasture:   { name: 'Cow Pasture',   icon: '🐄', kind: 'factory', w: 3, d: 2, lvl: 5,  cost: 1900,  slots: 2,
               blurb: 'Three sacks of feed a cow, and a cow is worth a lot of milk.' },
  sugarmill: { name: 'Sugar Mill',    icon: '🍬', kind: 'factory', w: 2, d: 2, lvl: 6,  cost: 3000,  slots: 3,
               blurb: 'Crushes cane into sugar — the gate to every dessert in the valley.' },
  dairy:     { name: 'Dairy',         icon: '🧀', kind: 'factory', w: 2, d: 2, lvl: 7,  cost: 4400,  slots: 3,
               blurb: 'Cream and cheese. The first place your milk really pays.' },
  kitchen:   { name: 'Jam Kitchen',   icon: '🍯', kind: 'factory', w: 2, d: 2, lvl: 8,  cost: 6200,  slots: 3,
               blurb: 'Jam and ketchup. Small building, startling prices.' },
  meadow:    { name: 'Sheep Meadow',  icon: '🐑', kind: 'factory', w: 3, d: 2, lvl: 9,  cost: 8500,  slots: 2,
               blurb: 'Fenced grass and patient sheep. Wool takes a while.' },
  weaver:    { name: "Weaver's Shed", icon: '🧣', kind: 'factory', w: 2, d: 2, lvl: 10, cost: 12000, slots: 3,
               blurb: 'Turns wool into sweaters and sun hats for the whole township.' },

  cottage:   { name: 'Cottage',       icon: '🏡', kind: 'house', w: 2, d: 2, lvl: 1,  cost: 60,   mats: { plank: 2 },                              pop: 4,
               blurb: 'One room and a chimney. Four people will happily live in it.' },
  house:     { name: 'Family House',  icon: '🏠', kind: 'house', w: 2, d: 2, lvl: 3,  cost: 320,  mats: { plank: 4, brick: 2 },                    pop: 9,
               blurb: 'Two storeys, a porch, and room for nine.' },
  townhouse: { name: 'Town House',    icon: '🏘️', kind: 'house', w: 2, d: 2, lvl: 6,  cost: 1200, mats: { plank: 6, brick: 4, glass: 2 },          pop: 16,
               blurb: 'Brick, glass and a tiled roof. Sixteen residents.' },
  manor:     { name: 'Manor',         icon: '🏰', kind: 'house', w: 3, d: 3, lvl: 10, cost: 4000, mats: { plank: 8, brick: 6, glass: 4, paint: 3 }, pop: 28,
               blurb: 'The grand house on the hill. Twenty-eight residents and a lot of windows.' },

  school:    { name: 'School',        icon: '🏫', kind: 'civic', w: 3, d: 2, lvl: 4, cost: 700,  mats: { plank: 4, brick: 3 },                    happy: 14,
               blurb: 'Licenses more housing, and the town is cheerier for it.' },
  clinic:    { name: 'Clinic',        icon: '🏥', kind: 'civic', w: 3, d: 2, lvl: 6, cost: 1800, mats: { plank: 5, brick: 4, glass: 2 },          happy: 18,
               blurb: 'A doctor, two nurses, and permission to build more homes.' },
  cinema:    { name: 'Cinema',        icon: '🎬', kind: 'civic', w: 3, d: 2, lvl: 9, cost: 4500, mats: { plank: 6, brick: 6, glass: 4, paint: 2 }, happy: 24,
               blurb: 'One screen, two showings a night, and a very happy township.' },

  station:   { name: 'Train Station', icon: '🚉', kind: 'special', w: 4, d: 2, lvl: 2, cost: 400, mats: { plank: 2 },
               blurb: 'Load the train with goods and it comes back full of building materials.' },

  // Pre-placed. Listed here so the mesh factory, the panels and the footprint
  // maths all read one description of them.
  hall:      { name: 'Town Hall',     icon: '🏛️', kind: 'civic',   w: 3, d: 2, happy: 10, fixed: true,
               blurb: 'Where the township keeps its ledger. It came with the land.' },
  barn:      { name: 'Barn',          icon: '🛖', kind: 'special', w: 2, d: 2, fixed: true,
               blurb: 'Everything you grow and make is stacked in here. It fills up fast.' },
  helipad:   { name: 'Helipad',       icon: '🚁', kind: 'special', w: 2, d: 2, fixed: true,
               blurb: 'Orders land here. Fill one and the pilot pays on the spot.' },

  tree:      { name: 'Oak Tree',      icon: '🌳', kind: 'decor', w: 1, d: 1, lvl: 1, cost: 40,  happy: 1, blurb: 'Shade, and something for the birds.' },
  flowers:   { name: 'Flower Bed',    icon: '🌷', kind: 'decor', w: 1, d: 1, lvl: 1, cost: 30,  happy: 1, blurb: 'Tulips. They do nothing but they do it beautifully.' },
  bench:     { name: 'Bench',         icon: '🪑', kind: 'decor', w: 1, d: 1, lvl: 2, cost: 45,  happy: 1, blurb: 'Somewhere to sit and watch the crops.' },
  lamp:      { name: 'Lamp Post',     icon: '🏮', kind: 'decor', w: 1, d: 1, lvl: 2, cost: 60,  happy: 1, blurb: 'Comes on at dusk all by itself.' },
  fountain:  { name: 'Fountain',      icon: '⛲', kind: 'decor', w: 2, d: 2, lvl: 4, cost: 350, happy: 5, blurb: 'The centrepiece every township eventually builds.' },
  pond:      { name: 'Duck Pond',     icon: '🦆', kind: 'decor', w: 2, d: 2, lvl: 6, cost: 500, happy: 6, blurb: 'Six ducks. They came on their own and stayed.' },
};

export const BUILD_IDS = Object.keys(BUILDINGS);

/** The build menu, in the order it reads best. */
export const MENU = [
  { title: 'Farm',      ids: ['field', 'bakery', 'feedmill', 'coop', 'juicebar', 'pasture', 'sugarmill', 'dairy', 'kitchen', 'meadow', 'weaver'] },
  { title: 'Homes',     ids: ['cottage', 'house', 'townhouse', 'manor'] },
  { title: 'Community', ids: ['school', 'clinic', 'cinema', 'station'] },
  { title: 'Decor',     ids: ['tree', 'flowers', 'bench', 'lamp', 'fountain', 'pond'] },
];

/** Fields get dearer the more you plough, or you would just carpet the valley. */
export const fieldCost = (owned) => Math.round(24 * Math.pow(1.5, Math.max(0, owned - 5)));

/** So does housing — the cheap cottage should not stay cheap forever. */
export const houseCost = (spec, owned) => Math.round(spec.cost * Math.pow(1.16, owned));

/** Community buildings are what license more homes. Township rules. */
export const houseCap = (civicCount) => 3 + civicCount * 2;

// ---------------------------------------------------------------- levels
export const MAX_LEVEL = 24;
export const xpToLevel = (lvl) => Math.round(45 * Math.pow(1.42, lvl - 1));

/** What a given level opens up, for the level-up card. */
export function unlockedAt(lvl){
  const out = [];
  for (const [id, c] of Object.entries(CROPS)) if (c.lvl === lvl) out.push({ icon: c.icon, name: `${c.name} seeds` });
  for (const [id, b] of Object.entries(BUILDINGS)) if (b.lvl === lvl && !b.fixed) out.push({ icon: b.icon, name: b.name });
  const ring = RINGS.find((r) => r.lvl === lvl);
  if (ring) out.push({ icon: '🚧', name: 'More land' });
  return out;
}

// ---------------------------------------------------------------- barn
export const barnCap = (ups) => BARN_START + ups * 30;
export const barnCost = (ups) => {
  // Bricks only join in from the second extension — and a cost of zero should
  // not appear on the receipt at all.
  const mats = { plank: 2 + ups, nail: 1 + ups };
  if (ups > 1) mats.brick = ups - 1;
  return { coins: Math.round(260 * Math.pow(1.55, ups)), mats };
};

// ---------------------------------------------------------------- orders
export const ORDER_SLOTS = 3;
export const ORDER_REFILL = 22;   // seconds before an empty slot brings a new order
export const ORDER_PAY = 1.55;    // orders beat selling to the barn shop, always
export const ORDER_XP = 1.4;

/** Spirits raise what the pilot is willing to pay. */
export const happyMult = (happy) => 1 + Math.min(happy, 160) / 320;

// ---------------------------------------------------------------- train
export const TRAIN_SECS = 95;
export const TRAIN_ITEMS = [2, 3];        // how many kinds of goods a load asks for
export const TRAIN_REWARD = [4, 7];       // how many materials come back

// ---------------------------------------------------------------- quests
// A linear guide rail. `done` reads the state and returns true when the step is
// finished; nothing here mutates. Handcrafted through the opening hour, then it
// falls back to a level chain so it never runs out.
export const QUESTS = [
  { text: 'Sow three fields with wheat',       hint: 'field',   coins: 60,  xp: 8,  done: (s) => s.stat.planted >= 3 },
  { text: 'Bring in five harvests',            hint: 'field',   coins: 60,  xp: 12, done: (s) => s.stat.harvested >= 5 },
  { text: 'Build the Bakery',                  hint: 'bakery',  coins: 120, xp: 20, done: (s) => s.count('bakery') >= 1 },
  { text: 'Bake two loaves of bread',          hint: 'bakery',  coins: 100, xp: 20, done: (s) => (s.stat.made.bread ?? 0) >= 2 },
  { text: 'Fill an order at the helipad',      hint: 'helipad', coins: 150, xp: 30, done: (s) => s.stat.orders >= 1 },
  { text: 'Put up a Cottage',                  hint: 'cottage', coins: 180, xp: 30, done: (s) => s.count('cottage') >= 1 },
  { text: 'Build the Train Station',           hint: 'station', coins: 250, xp: 40, done: (s) => s.count('station') >= 1 },
  { text: 'Send the train out once',           hint: 'station', coins: 200, xp: 40, done: (s) => s.stat.trains >= 1 },
  { text: 'Build the Feed Mill',               hint: 'feedmill',coins: 300, xp: 50, done: (s) => s.count('feedmill') >= 1 },
  { text: 'Reach 20 residents',                hint: 'cottage', coins: 400, xp: 60, done: (s) => s.population >= 20 },
  { text: 'Build the School',                  hint: 'school',  coins: 500, xp: 80, done: (s) => s.count('school') >= 1 },
  { text: 'Fill ten orders',                   hint: 'helipad', coins: 700, xp: 120,done: (s) => s.stat.orders >= 10 },
  { text: 'Enlarge the barn',                  hint: 'barn',    coins: 600, xp: 100,done: (s) => s.barnUps >= 1 },
  { text: 'Reach 60 residents',                hint: 'cottage', coins: 1200,xp: 200,done: (s) => s.population >= 60 },
];

/** After the handcrafted list, keep offering the next round level. */
export function questAt(i, level){
  if (i < QUESTS.length) return QUESTS[i];
  const target = 12 + (i - QUESTS.length) * 2;
  return {
    text: `Reach level ${target}`,
    hint: null,
    coins: target * 220,
    xp: 0,
    done: (s) => s.level >= target,
  };
}
