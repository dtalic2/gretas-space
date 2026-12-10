// ---------- Numbers ----------
//
// Every balance decision in the game lives in this file. Nothing here imports
// anything, so it can be read top to bottom as the design document.
//
// The shape of the economy: you start with $10, which buys almost nothing. Raw
// materials are free but must be carried; the business turns them into money;
// money buys the timber that keeps you alive. The flood takes the free materials
// away from the bottom up, so early days are worth more than late ones.

export const START_MONEY = 10;
export const DAY_SECONDS = 125;        // real seconds per in-game day
export const SATCHEL = 16;             // raw units you can carry at once

// ---------------------------------------------------------------- raw materials
export const RES = {
  wood:  { name: 'Driftwood', ico: '🪵', color: 0x8b6a43, sell: 2 },
  scrap: { name: 'Scrap',     ico: '🔩', color: 0x8d949c, sell: 2 },
  clay:  { name: 'Clay',      ico: '🧱', color: 0xa4643c, sell: 1 },
  reed:  { name: 'Reeds',     ico: '🌾', color: 0xc4b072, sell: 1 },
};
export const RES_IDS = Object.keys(RES);

/** Where each raw material comes from, and how much a day the place holds. */
export const NODES = {
  woods:    { res: 'wood',  perDay: 16, verb: 'Cut driftwood' },
  junkyard: { res: 'scrap', perDay: 16, verb: 'Pull scrap' },
  claypit:  { res: 'clay',  perDay: 18, verb: 'Dig clay' },
  marsh:    { res: 'reed',  perDay: 20, verb: 'Cut reeds' },
};
export const GATHER_SECONDS = 0.85;    // per unit, holding the action

// ---------------------------------------------------------------- the business
// Products are made at your stall from raw materials and bought by neighbours
// who walk up. Tier raises the price you can charge, how many things you can
// have on the go, and how often somebody turns up.
export const PRODUCTS = [
  { id: 'sandbag',  name: 'Sandbag',   ico: '🧺', cost: { clay: 2, reed: 1 },          price: 6,  secs: 6,  tier: 1,
    blurb: 'Everyone wants these now — and so will your levee.' },
  { id: 'bucket',   name: 'Bucket',    ico: '🪣', cost: { scrap: 2 },                  price: 8,  secs: 7,  tier: 1,
    blurb: 'Bailing out cellars all week.' },
  { id: 'charcoal', name: 'Charcoal',  ico: '🔥', cost: { wood: 3 },                   price: 9,  secs: 7,  tier: 1,
    blurb: 'Nobody can light wet firewood.' },
  { id: 'paddle',   name: 'Paddle',    ico: '🛶', cost: { wood: 3, reed: 1 },          price: 12, secs: 9,  tier: 1,
    blurb: 'Sells better once the streets go under.' },
  { id: 'raincoat', name: 'Reed Cape', ico: '🧥', cost: { reed: 2, scrap: 1 },         price: 13, secs: 10, tier: 1,
    blurb: 'Woven reed, tarred seams.' },
  { id: 'lifering', name: 'Life Ring', ico: '🛟', cost: { reed: 3, wood: 2 },          price: 19, secs: 12, tier: 2,
    blurb: 'The village council buys these by the dozen.' },
  { id: 'brazier',  name: 'Brazier',   ico: '🍲', cost: { scrap: 3, clay: 3 },         price: 25, secs: 14, tier: 2,
    blurb: 'A fire you can carry up onto a roof.' },
  { id: 'raftkit',  name: 'Raft Kit',  ico: '🪵', cost: { wood: 5, reed: 3 },          price: 31, secs: 16, tier: 2,
    blurb: 'Lashings and floats. Everybody wants off the ground floor.' },
  { id: 'pump',     name: 'Hand Pump', ico: '⚙️', cost: { scrap: 4, wood: 2 },         price: 35, secs: 16, tier: 3,
    blurb: 'Every cellar in the valley needs one.' },
  { id: 'winch',    name: 'Winch',     ico: '🛠️', cost: { scrap: 5, wood: 4, clay: 2 }, price: 52, secs: 20, tier: 3,
    blurb: 'The most money in the valley, if you can find the scrap.' },
];

export const TIERS = [
  { name: 'Roadside Stall', ico: '🪧', slots: 1, mult: 1.00, custEvery: 9.0, cost: 0,
    blurb: 'A plank on two crates.' },
  { name: 'Handcart',       ico: '🛒', slots: 2, mult: 1.25, custEvery: 6.5, cost: 55,
    blurb: 'Two jobs at once, and you can charge more.' },
  { name: 'Workshop',       ico: '🏚️', slots: 3, mult: 1.55, custEvery: 4.5, cost: 150,
    blurb: 'A real shopfront. Three benches, better prices.' },
  { name: 'Trading Post',   ico: '🏪', slots: 4, mult: 1.90, custEvery: 3.4, cost: 420,
    blurb: 'The only shop left standing. You name the price.' },
];

// ---------------------------------------------------------------- depot
export const MATERIALS = {
  beam:   { name: 'Stilt Beam', ico: '🪵', base: 11 },
  plank:  { name: 'Plank',      ico: '🟫', base: 6 },
  nail:   { name: 'Nails',      ico: '📌', base: 3 },
  rope:   { name: 'Rope',       ico: '🪢', base: 5 },
  tarp:   { name: 'Tarpaulin',  ico: '🟩', base: 8 },
  pitch:  { name: 'Pitch',      ico: '🛢️', base: 7 },
  canvas: { name: 'Sailcloth',  ico: '⛵', base: 12 },
};
export const MAT_IDS = Object.keys(MATERIALS);

/**
 * Depot prices climb as the valley runs short — by the last day timber costs
 * more than twice what it did on Monday. Rounded up, so it always bites.
 */
export const INFLATION = 0.075;
export function matPrice(id, day){
  return Math.ceil(MATERIALS[id].base * (1 + INFLATION * day));
}

// ---------------------------------------------------------------- the projects
// Two ways out, and you probably cannot afford both.
//
// `stand` is how high above the homestead pad that stage lets you stand, and it
// is the only place that number lives — the meshes in world.js are built to it,
// the flood gauge measures against it, and the ending is decided by it. Getting
// them to agree by writing absolute heights in two places is how the plans end
// up promising a metre the deck does not have.
export const PROJECTS = {
  house: {
    name: 'Raise the House', ico: '🏠',
    blurb: 'Costlier, but you keep your home, your stall and everything in it.',
    stages: [
      { name: 'Stilt Posts',  need: { beam: 6, nail: 12 },            work: 7,  stand: 0,
        note: 'Six posts sunk into the pad. Nothing to stand on yet.' },
      { name: 'Deck Floor',   need: { plank: 10, nail: 8 },           work: 9,  stand: 2.1,
        note: 'A floor you can stand and trade on.' },
      { name: 'Walls',        need: { plank: 14, nail: 10, tarp: 2 }, work: 11, stand: 2.1,
        note: 'Weatherboard and tarred sheet. No higher, but the roof needs them.' },
      { name: 'Roof Platform', need: { plank: 8, tarp: 1, rope: 4 },  work: 12, stand: 6.7,
        note: 'The bit that actually clears the surge.' },
    ],
  },
  boat: {
    name: 'Build a Boat', ico: '⛵',
    blurb: 'Cheaper and faster. You float out, but the valley keeps the rest.',
    stages: [
      { name: 'Keel',      need: { beam: 3, nail: 6 },              work: 7,
        note: 'One long spine on the slip.' },
      { name: 'Ribs',      need: { plank: 8, nail: 8 },             work: 9,
        note: 'Bent frames, steamed over the fire.' },
      { name: 'Planking',  need: { plank: 14, nail: 12, pitch: 2 }, work: 12,
        note: 'Sealed hull. It would float now, barely.' },
      { name: 'Mast & Sail', need: { canvas: 1, rope: 4, beam: 2 }, work: 10,
        note: 'Steering, so the current does not decide for you.' },
    ],
  },

  // The odd one out, and deliberately so. The levee is bought with sandbags off
  // your own shelf rather than money at the depot, so it is the route for a
  // player with a working business and no cash. It cannot save you on its own —
  // `holds` tops out below the surge — but while it stands, the homestead stays
  // dry and open for trade long after the rest of the valley has gone.
  levee: {
    name: 'Ring the Levee', ico: '🧱',
    blurb: 'Paid in sandbags, not dollars. Keeps your yard dry and your stall open — but it will be overtopped at the end.',
    sandbagged: true,
    stages: [
      { name: 'Ring Bank',    need: { plank: 2 },            bags: 6,  work: 8,  holds: 4.2,
        note: 'Earth and bags, thrown up in a circle.' },
      { name: 'Raise It',     need: { plank: 6 },            bags: 10, work: 10, holds: 6.2,
        note: 'Second course. The yard stops squelching.' },
      { name: 'Board Facing', need: { plank: 8, tarp: 2 },   bags: 14, work: 12, holds: 7.9,
        note: 'Boards and sheeting so the current cannot chew it away.' },
      { name: 'Top Course',   need: { beam: 6, tarp: 3 },    bags: 18, work: 14, holds: 9.4,
        note: 'As high as bags will hold. Not high enough for the surge.' },
    ],
  },
};

/** How high the levee holds the water back, given how much of it is finished. */
export function leveeHolds(stage){
  return stage > 0 ? PROJECTS.levee.stages[stage - 1].holds : 0;
}

// ---------------------------------------------------------------- rescues
// Once the low ground starts going under, neighbours get caught out on it. They
// are the late game's income: by day 10 every gather site is drowned, and without
// this there is nothing left to do but watch the water.
export const RESCUE = {
  firstDay: 3,               // nothing strands before this
  rewardBase: 14,
  rewardPerDay: 3,           // so a late rescue is worth far more than an early one
  leadOnFoot: 2,             // how many can follow you at once
  leadByBoat: 4,             // ...once the boat is built
  pickupRadius: 3.4,
  giveUpDepth: 2.4,          // water this far over their feet and someone else gets there first
  minFromHome: 24,           // never strand somebody in your own back yard
};

// ---------------------------------------------------------------- player body
export const STAMINA = {
  max: 100,
  sprint: 13,      // drain per second
  swim: 9,
  work: 7,
  gather: 3,
  regen: 12,
  regenWalk: 6,
};

export const SPEED = { walk: 6.6, sprint: 10.6, swim: 3.4, wade: 4.2 };

/** Total money a project still needs at today's prices. Drives the HUD advice. */
export function projectRemaining(project, stageIndex, stock, day){
  let money = 0;
  const short = {};
  for (let i = stageIndex; i < project.stages.length; i++){
    for (const [id, qty] of Object.entries(project.stages[i].need)){
      short[id] = (short[id] || 0) + qty;
    }
  }
  for (const [id, qty] of Object.entries(short)){
    const missing = Math.max(0, qty - (stock[id] || 0));
    money += missing * matPrice(id, day);
  }
  return { money, short };
}
