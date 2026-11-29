// ---------- Everything that is a fact rather than a mechanism ----------
//
// The periodic table, how rare each element is, the vessels you can buy, the
// star systems, and the goals. Nothing in here changes during play — the save
// file (state.js) only ever points at things defined here.

export const TAU = Math.PI * 2;

// ------------------------------------------------------------------ rarity
//
// `dig` is how much of it one astronaut mines in a minute when that is all they
// are working on. Common stuff comes out by the shovel-load, gold by the crumb.
// `price` is what the market pays per unit on an average day.
export const TIERS = [
  null,
  { id: 1, name: 'Common',    color: '#a3b1c4', dig: 20,   price: 1,   wild: 30 },
  { id: 2, name: 'Plentiful', color: '#5fd38d', dig: 12,   price: 2,   wild: 18 },
  { id: 3, name: 'Uncommon',  color: '#3cc7d6', dig: 7,    price: 4,   wild: 10 },
  { id: 4, name: 'Scarce',    color: '#5b8cff', dig: 4,    price: 8,   wild: 6 },
  { id: 5, name: 'Rare',      color: '#a77bff', dig: 2,    price: 18,  wild: 3 },
  { id: 6, name: 'Precious',  color: '#ffc531', dig: 0.8,  price: 45,  wild: 1.2 },
  { id: 7, name: 'Trace',     color: '#ff8a3d', dig: 0.25, price: 130, wild: 0.35 },
  { id: 8, name: 'Exotic',    color: '#ff5fd2', dig: 0.1,  price: 450, wild: 3 },
];

export const TIER_HINT = [
  '',
  'Found almost everywhere.',
  'Easy to find on most rocky worlds.',
  'Turns up regularly if you keep looking.',
  'Only some worlds have it. Metal asteroids are a good bet.',
  'Hard to find. Keep surveying.',
  'Very hard to find. Metal (M-type) asteroids hide most of it.',
  'Radioactive and fleeting. Only one or two rocks in a whole system have it.',
  'Not found anywhere in the Solar System. Only far-off star systems have it.',
];

// Water is not an element, but it is the most wanted thing in space.
export const WATER = { z: 0, sym: 'H₂O', name: 'Water', dig: 1.6, price: 25, color: '#5ad1ff' };

const RAW = 'H Hydrogen 1|He Helium 2|Li Lithium 4|Be Beryllium 5|B Boron 4|C Carbon 1|N Nitrogen 2|O Oxygen 1|F Fluorine 3|Ne Neon 3|Na Sodium 2|Mg Magnesium 1|Al Aluminium 1|Si Silicon 1|P Phosphorus 3|S Sulfur 2|Cl Chlorine 3|Ar Argon 3|K Potassium 2|Ca Calcium 1|Sc Scandium 5|Ti Titanium 2|V Vanadium 4|Cr Chromium 3|Mn Manganese 3|Fe Iron 1|Co Cobalt 4|Ni Nickel 2|Cu Copper 4|Zn Zinc 4|Ga Gallium 5|Ge Germanium 5|As Arsenic 5|Se Selenium 5|Br Bromine 5|Kr Krypton 5|Rb Rubidium 4|Sr Strontium 4|Y Yttrium 4|Zr Zirconium 4|Nb Niobium 4|Mo Molybdenum 5|Tc Technetium 7|Ru Ruthenium 6|Rh Rhodium 6|Pd Palladium 6|Ag Silver 5|Cd Cadmium 5|In Indium 6|Sn Tin 5|Sb Antimony 5|Te Tellurium 6|I Iodine 5|Xe Xenon 6|Cs Caesium 5|Ba Barium 3|La Lanthanum 4|Ce Cerium 4|Pr Praseodymium 4|Nd Neodymium 4|Pm Promethium 7|Sm Samarium 4|Eu Europium 5|Gd Gadolinium 4|Tb Terbium 5|Dy Dysprosium 4|Ho Holmium 5|Er Erbium 5|Tm Thulium 5|Yb Ytterbium 5|Lu Lutetium 5|Hf Hafnium 5|Ta Tantalum 5|W Tungsten 5|Re Rhenium 6|Os Osmium 6|Ir Iridium 6|Pt Platinum 6|Au Gold 6|Hg Mercury 5|Tl Thallium 5|Pb Lead 4|Bi Bismuth 5|Po Polonium 7|At Astatine 7|Rn Radon 7|Fr Francium 7|Ra Radium 7|Ac Actinium 7|Th Thorium 5|Pa Protactinium 7|U Uranium 5|Np Neptunium 7|Pu Plutonium 7|Am Americium 8|Cm Curium 8|Bk Berkelium 8|Cf Californium 8|Es Einsteinium 8|Fm Fermium 8|Md Mendelevium 8|No Nobelium 8|Lr Lawrencium 8|Rf Rutherfordium 8|Db Dubnium 8|Sg Seaborgium 8|Bh Bohrium 8|Hs Hassium 8|Mt Meitnerium 8|Ds Darmstadtium 8|Rg Roentgenium 8|Cn Copernicium 8|Nh Nihonium 8|Fl Flerovium 8|Mc Moscovium 8|Lv Livermorium 8|Ts Tennessine 8|Og Oganesson 8';

/** Where an element sits in the usual 18-column table. Rows 9 and 10 are the
 *  lanthanides and actinides, pulled out underneath with row 8 left as a gap. */
function layout(z){
  if (z === 1) return [1, 1];
  if (z === 2) return [1, 18];
  if (z <= 10) return z <= 4 ? [2, z - 2] : [2, z + 8];
  if (z <= 18) return z <= 12 ? [3, z - 10] : [3, z];
  if (z <= 36) return [4, z - 18];
  if (z <= 54) return [5, z - 36];
  if (z <= 56) return [6, z - 54];
  if (z <= 71) return [9, z - 54];
  if (z <= 86) return [6, z - 68];
  if (z <= 88) return [7, z - 86];
  if (z <= 103) return [10, z - 86];
  return [7, z - 100];
}

/** The first star system (by exotic level) where a synthetic element can turn up. */
function exoticLevel(z){
  if (z < 95) return 0;
  if (z <= 100) return 1;
  if (z <= 104) return 2;
  if (z <= 108) return 3;
  if (z <= 112) return 4;
  return 5;
}

export const ELEMENTS = RAW.split('|').map((s, i) => {
  const [sym, name, tier] = s.split(' ');
  const z = i + 1;
  const [row, col] = layout(z);
  return { z, sym, name, tier: +tier, row, col, level: exoticLevel(z) };
});
export const BY_SYM = Object.fromEntries(ELEMENTS.map((e) => [e.sym, e]));
export const NATURAL = 94;

export const elementOf = (z) => (z === 0 ? WATER : ELEMENTS[z - 1]);
export const digOf = (z) => (z === 0 ? WATER.dig : TIERS[ELEMENTS[z - 1].tier].dig);
export const basePrice = (z) => (z === 0 ? WATER.price : TIERS[ELEMENTS[z - 1].tier].price);
export const colorOf = (z) => (z === 0 ? WATER.color : TIERS[ELEMENTS[z - 1].tier].color);

// ------------------------------------------------------------------ vessels
//
// Inside each kind, more seats always costs more and more money always flies
// further. `fuel` is fuel burned per AU travelled (per light-year step for
// starships), so big vessels are thirsty.
//
//   rocket  - lands a crew on a rocky world, then flies home to be used again.
//   sat     - flies one way and stays in orbit for good. Surveys the world it
//             reaches, adds room for more astronauts, and is the only way to
//             live at a gas giant.
//   star    - a saucer with a warp drive. Opens up other star systems.
export const VESSELS = [
  { id: 'hopper',    kind: 'rocket', name: 'Hopper',    cost: 50,    crew: 2,  range: 1.0, speed: 1.0,  fuel: 2,
    blurb: 'A tiny two-seater. Reaches Mercury, Venus, Mars and the asteroids near Earth.' },
  { id: 'kestrel',   kind: 'rocket', name: 'Kestrel',   cost: 140,   crew: 3,  range: 2.4, speed: 1.25, fuel: 3,
    blurb: 'Reaches the whole main asteroid belt.' },
  { id: 'voyager',   kind: 'rocket', name: 'Voyager',   cost: 380,   crew: 4,  range: 5,   speed: 1.5,  fuel: 4,
    blurb: "Out to Jupiter's neighbourhood and the Trojan asteroids." },
  { id: 'titan',     kind: 'rocket', name: 'Titan',     cost: 950,   crew: 6,  range: 10,  speed: 2.0,  fuel: 5,
    blurb: 'Big enough to reach Saturn.' },
  { id: 'odyssey',   kind: 'rocket', name: 'Odyssey',   cost: 2400,  crew: 8,  range: 20,  speed: 2.6,  fuel: 6,
    blurb: 'Out to Uranus, the sideways planet.' },
  { id: 'leviathan', kind: 'rocket', name: 'Leviathan', cost: 5800,  crew: 12, range: 32,  speed: 3.2,  fuel: 8,
    blurb: 'The biggest rocket there is. Neptune and beyond.' },

  { id: 'probe',     kind: 'sat', name: 'Scout Probe',     cost: 25,   crew: 0,  range: 1.5, speed: 1.6, fuel: 1,
    blurb: 'No crew. Surveys a world so you can see what is there before you land.' },
  { id: 'deepprobe', kind: 'sat', name: 'Deep Probe',      cost: 70,   crew: 0,  range: 6,   speed: 2.0, fuel: 1.5,
    blurb: 'No crew. A long-range survey probe that reaches out to Jupiter.' },
  { id: 'relay',     kind: 'sat', name: 'Relay Station',   cost: 160,  crew: 2,  range: 6,   speed: 1.8, fuel: 2,
    blurb: 'A small crewed station. Lets you live at Jupiter.' },
  { id: 'outpost',   kind: 'sat', name: 'Orbital Outpost', cost: 450,  crew: 4,  range: 12,  speed: 2.0, fuel: 3,
    blurb: 'Room for four in orbit. Reaches Saturn.' },
  { id: 'ring',      kind: 'sat', name: 'Ring Habitat',    cost: 1300, crew: 6,  range: 22,  speed: 2.4, fuel: 4,
    blurb: 'A spinning ring home for six. Reaches Uranus.' },
  { id: 'halo',      kind: 'sat', name: 'Halo Habitat',    cost: 3200, crew: 10, range: 35,  speed: 2.8, fuel: 5,
    blurb: 'A huge orbital city. Reaches Neptune.' },

  { id: 'ark',          kind: 'star', name: 'Centauri Ark', cost: 20000,   crew: 6,  warp: 5,    speed: 1.0, fuel: 300,
    blurb: 'Your first warp saucer. Reaches Alpha Centauri, the nearest star.' },
  { id: 'pathfinder',   kind: 'star', name: 'Pathfinder',   cost: 60000,   crew: 8,  warp: 8,    speed: 1.4, fuel: 400,
    blurb: "Reaches Barnard's Star." },
  { id: 'horizon',      kind: 'star', name: 'Horizon',      cost: 180000,  crew: 10, warp: 15,   speed: 1.8, fuel: 500,
    blurb: 'Reaches Tau Ceti.' },
  { id: 'lightbringer', kind: 'star', name: 'Lightbringer', cost: 600000,  crew: 14, warp: 50,   speed: 2.4, fuel: 700,
    blurb: 'Reaches TRAPPIST-1 and its seven planets.' },
  { id: 'infinity',     kind: 'star', name: 'Infinity',     cost: 2500000, crew: 20, warp: 3000, speed: 3.2, fuel: 900,
    blurb: 'Crosses thousands of light-years. Reaches Kepler-90.' },
];
export const VBY = Object.fromEntries(VESSELS.map((v) => [v.id, v]));
export const KIND_ICON = { rocket: '🚀', sat: '🛰️', star: '🛸' };
export const KIND_NAME = { rocket: 'Rockets', sat: 'Satellites', star: 'Warp saucers' };

/** Starships can fly anywhere inside a system they are in; they burn this much per AU. */
export const STAR_LOCAL_FUEL = 10;

export const ASTRONAUT_COST = 30;
export const FUEL_PACKS = [
  { n: 10,   cost: 10 },
  { n: 50,   cost: 45 },
  { n: 250,  cost: 200 },
  { n: 1000, cost: 750 },
  { n: 5000, cost: 3500 },
];

// ------------------------------------------------------------------ mining
//
// Which elements a kind of world tends to have, and how much of each. Numbers
// are relative weights. Anything can also turn up as a surprise ("wildcard"),
// with rarer elements being rarer surprises.
export const POOLS = {
  C:        { O: 5, C: 5, H: 3, N: 2, S: 3, Mg: 3, Si: 3, Fe: 2, P: 1, Cl: 1, Na: 1, K: 1, Ca: 1 },
  S:        { Si: 5, O: 5, Mg: 4, Fe: 4, Al: 3, Ca: 2, Ni: 2, Na: 1, K: 1, Ti: 1.5, Cr: 1, Mn: 1, P: 0.5 },
  M:        { Fe: 6, Ni: 5, Co: 2.5, Cr: 1.5, Cu: 1.5, Zn: 1, Ga: 0.6, Ge: 0.6, Mo: 0.8, W: 0.6, Sn: 0.5,
              Ru: 0.4, Rh: 0.3, Pd: 0.4, Ag: 0.5, Re: 0.25, Os: 0.3, Ir: 0.3, Pt: 0.5, Au: 0.4 },
  D:        { C: 5, O: 4, H: 3, N: 3, S: 2, Fe: 1, Si: 2, Mg: 1, Ar: 0.5 },
  rocky:    { O: 5, Si: 5, Fe: 4, Mg: 4, Al: 3, Ca: 3, Na: 2, K: 2, Ti: 1.5, S: 1.5, Ni: 1, Cr: 1, Mn: 1, P: 0.6 },
  lava:     { Fe: 5, S: 5, Si: 4, O: 4, Mg: 3, Ti: 2, Ni: 2, Cr: 1, Na: 1, K: 1, Cu: 0.6, Zn: 0.6 },
  ocean:    { O: 6, H: 5, Na: 4, Cl: 4, Mg: 3, Ca: 2, K: 2, S: 1.5, C: 2, N: 2, Br: 0.4, I: 0.3, B: 0.3, Li: 0.3 },
  frozen:   { O: 5, H: 4, C: 4, N: 4, S: 2, Si: 2, Fe: 1.5, Mg: 1.5, Ar: 0.6, Ne: 0.5 },
  gas:      { H: 6, He: 5, C: 2, N: 2, S: 1, Ne: 1, Ar: 1, P: 0.5, Kr: 0.3, Xe: 0.15 },
  icegiant: { H: 5, He: 4, C: 3, N: 2.5, O: 2, Ne: 1, Ar: 1, S: 0.8, Kr: 0.3, Xe: 0.2 },
};

export const ASTEROID_TYPES = {
  C: { name: 'C-type asteroid', blurb: 'Dark and carbon-rich. Some hide water ice.', color: '#5a534c', water: 0.05 },
  S: { name: 'S-type asteroid', blurb: 'Stony, made of silicate rock and some metal.', color: '#b59b77', water: 0.006 },
  M: { name: 'M-type asteroid', blurb: 'Metal! Iron, nickel and sometimes precious metals.', color: '#a8b8cc', water: 0 },
  D: { name: 'D-type asteroid', blurb: 'Very dark, red and icy. Lives far from the Sun.', color: '#6a4234', water: 0.10 },
};

export const PLANET_TYPES = {
  rocky:    'Rocky planet',
  lava:     'Lava world',
  ocean:    'Ocean world',
  frozen:   'Frozen world',
  gas:      'Gas giant',
  icegiant: 'Ice giant',
};

// ------------------------------------------------------------------ star systems
//
// Distances inside a system are in AU (Earth to Sun = 1). The Solar System uses
// the real ones; the others are tuned for play rather than copied from papers.
export const SYSTEMS = [
  {
    id: 'sol', name: 'Solar System', star: 'The Sun', short: 'Sol', ly: 0,
    starType: 'Yellow dwarf star', starColor: '#fff4d6', glow: '#ffb347', starSize: 5, exotic: 0,
    fact: 'Home. Eight planets, and about a thousand asteroids worth landing on.',
    planets: [
      { key: 'mercury', name: 'Mercury', au: 0.387, size: 0.8, type: 'rocky', cap: 10,
        deposits: 'Fe6 Ni3 S3 Si4 Mg4 O4 Ti1.5 Na1 K1',
        tex: { style: 'rocky', c1: '#9b948d', c2: '#5f5954', c3: '#c4bdb4' },
        fact: 'The smallest planet and the closest to the Sun. A year there lasts just 88 days.' },
      { key: 'venus', name: 'Venus', au: 0.723, size: 1.25, type: 'rocky', cap: 8,
        deposits: 'C6 O5 S4 N3 Si3 Al2 Fe2 Cl1 F0.6 Ar0.8',
        tex: { style: 'venus' }, atmo: '#ffd38a',
        fact: 'The hottest planet. Thick clouds of carbon dioxide trap the heat like a blanket.' },
      { key: 'earth', name: 'Earth', au: 1.0, size: 1.35, type: 'rocky', home: true,
        deposits: 'O5 Si5 Al3 Fe3 Ca3 Na2 K2 Mg2 H2', water: 3,
        tex: { style: 'earth' }, atmo: '#6fb7ff',
        fact: 'Home. Mission Control is here, and it sends you 1 🪙 every second.' },
      { key: 'mars', name: 'Mars', au: 1.524, size: 0.95, type: 'rocky', cap: 20,
        deposits: 'Fe6 O5 Si5 Mg3 Ca2 S2.5 Cl1.5 Al2 Ti1.2 Cr1 Ar0.6', water: 1.2,
        tex: { style: 'mars' }, atmo: '#ff9a6a',
        fact: 'The red planet. The red is iron oxide, which is rust! Water ice hides at its poles.' },
      { key: 'jupiter', name: 'Jupiter', au: 5.203, size: 4.2, type: 'gas', gas: true,
        deposits: 'H7 He6 C2 N2 S1.5 Ne1 Ar1 P0.6 Kr0.4 Xe0.2',
        tex: { style: 'gas', bands: ['#e9d9bd', '#c99a6b', '#f3e6cc', '#a8774f', '#e2c8a0', '#8c5b3d'], spot: '#c0573a' },
        fact: 'The biggest planet. There is nowhere to land, so you need a station in orbit to live here.' },
      { key: 'saturn', name: 'Saturn', au: 9.537, size: 3.6, type: 'gas', gas: true, tilt: 0.47,
        deposits: 'H7 He5 C2 N1.5 P0.8 Ar0.8 Ne0.8 S1 Kr0.3',
        tex: { style: 'gas', bands: ['#f1e2bd', '#d8bd88', '#efdcae', '#c7a46e', '#e8d29f'] },
        ring: { inner: 1.25, outer: 2.3, color: '#e6d3a3', alpha: 0.85 },
        fact: 'Its rings are made of ice and rock. Like Jupiter, it can only be lived on from orbit.' },
      { key: 'uranus', name: 'Uranus', au: 19.19, size: 2.4, type: 'icegiant', gas: true, tilt: 1.71,
        deposits: 'H5 He4 C4 N2 O2 S1.2 Ne1 Ar0.8 Kr0.4', water: 1.5,
        tex: { style: 'ice', c1: '#a9e7ef', c2: '#7fcfdc' }, atmo: '#9fe6ff',
        ring: { inner: 1.5, outer: 1.9, color: '#cfe8ef', alpha: 0.25 },
        fact: 'An ice giant that spins on its side. Deep inside is a thick layer of icy water.' },
      { key: 'neptune', name: 'Neptune', au: 30.07, size: 2.3, type: 'icegiant', gas: true, tilt: 0.49,
        deposits: 'H5 He4 C4 N3 O2 S1 Ne1 Ar1 Xe0.25', water: 1.5,
        tex: { style: 'ice', c1: '#4f7dff', c2: '#2f55c9', spot: '#1d3790' }, atmo: '#5f8cff',
        fact: 'The farthest planet, with the fastest winds in the Solar System.' },
    ],
  },
  {
    id: 'alpha', name: 'Alpha Centauri', star: 'Alpha Centauri', short: 'Centauri', ly: 4.24,
    starType: 'Triple star: two Sun-like stars and a red dwarf', starColor: '#fff0c8', glow: '#ffc46b', starSize: 4.6, exotic: 1,
    gateway: 1.0, belt: { count: 150, inner: 2.2, outer: 2.9 },
    fact: 'The nearest stars to the Sun, 4.24 light-years away.',
    planets: [
      { key: 'proxima-d', name: 'Proxima d', au: 0.32, size: 0.6, type: 'lava', cap: 6,
        fact: 'A tiny scorching world, tucked right up against its red dwarf.' },
      { key: 'proxima-b', name: 'Proxima b', au: 0.62, size: 1.1, type: 'ocean', cap: 18, water: 3,
        fact: 'It orbits in the zone where water could stay liquid. Here, it does!' },
      { key: 'centauri-bb', name: 'Centauri Bb', au: 1.6, size: 0.9, type: 'rocky', cap: 12,
        fact: 'A rocky world lit by two suns.' },
      { key: 'proxima-c', name: 'Proxima c', au: 3.4, size: 1.6, type: 'frozen', cap: 10, water: 1.5,
        fact: 'A cold super-Earth, wrapped in ice.' },
      { key: 'centauri-ab', name: 'Centauri Ab', au: 6.5, size: 3.6, type: 'gas', gas: true,
        fact: 'A giant planet. The James Webb Space Telescope spotted a candidate like it around Alpha Centauri A.' },
      { key: 'centauri-bc', name: 'Centauri Bc', au: 12, size: 2.4, type: 'icegiant', gas: true, water: 1.5,
        fact: 'A blue ice giant at the edge of the system.' },
    ],
  },
  {
    id: 'barnard', name: "Barnard's Star", star: "Barnard's Star", short: 'Barnard', ly: 5.96,
    starType: 'Red dwarf star', starColor: '#ffb08a', glow: '#ff6a3d', starSize: 3.2, exotic: 2,
    gateway: 0.8, belt: { count: 120, inner: 3.0, outer: 3.8 },
    fact: 'One of the fastest-moving stars in our sky. Four small planets were found around it in 2025.',
    planets: [
      { key: 'barnard-b', name: 'Barnard b', au: 0.35, size: 0.7, type: 'lava', cap: 6, fact: 'Glowing hot rock.' },
      { key: 'barnard-c', name: 'Barnard c', au: 0.55, size: 0.75, type: 'rocky', cap: 8, fact: 'Small, grey and quiet.' },
      { key: 'barnard-d', name: 'Barnard d', au: 1.2, size: 0.8, type: 'rocky', cap: 10, water: 0.8, fact: 'Frost hides in its craters.' },
      { key: 'barnard-e', name: 'Barnard e', au: 2.2, size: 0.9, type: 'frozen', cap: 10, water: 1.8, fact: 'A snowball world.' },
    ],
  },
  {
    id: 'tauceti', name: 'Tau Ceti', star: 'Tau Ceti', short: 'Tau Ceti', ly: 11.9,
    starType: 'Sun-like star', starColor: '#fff6dc', glow: '#ffcf7a', starSize: 4.4, exotic: 3,
    gateway: 1.0, belt: { count: 300, inner: 3.0, outer: 5.5 },
    fact: 'Surrounded by a dusty disk with about ten times more comets and asteroids than the Sun has.',
    planets: [
      { key: 'tauceti-g', name: 'Tau Ceti g', au: 0.45, size: 0.85, type: 'lava', cap: 8, fact: 'Too close to its star to be comfy.' },
      { key: 'tauceti-h', name: 'Tau Ceti h', au: 0.75, size: 0.9, type: 'rocky', cap: 10, fact: 'Rocky and dry.' },
      { key: 'tauceti-e', name: 'Tau Ceti e', au: 1.2, size: 1.3, type: 'ocean', cap: 22, water: 3, fact: 'A world covered in deep oceans.' },
      { key: 'tauceti-f', name: 'Tau Ceti f', au: 1.9, size: 1.3, type: 'frozen', cap: 14, water: 2, fact: 'An icy super-Earth.' },
      { key: 'tauceti-i', name: 'Tau Ceti i', au: 7.5, size: 3.2, type: 'gas', gas: true, fact: 'A gas giant swimming through the dust disk.' },
    ],
  },
  {
    id: 'trappist', name: 'TRAPPIST-1', star: 'TRAPPIST-1', short: 'TRAPPIST', ly: 40.7,
    starType: 'Tiny, cool red dwarf star', starColor: '#ff9a70', glow: '#ff5a2a', starSize: 2.6, exotic: 4,
    gateway: 1.1, belt: { count: 100, inner: 2.6, outer: 3.2 },
    fact: 'Seven Earth-sized planets, and three of them sit where water could be liquid.',
    planets: [
      { key: 'trappist-b', name: 'TRAPPIST-1b', au: 0.3,  size: 0.75, type: 'lava',   cap: 6, fact: 'The innermost of the seven.' },
      { key: 'trappist-c', name: 'TRAPPIST-1c', au: 0.45, size: 0.75, type: 'rocky',  cap: 8, fact: 'Bare rock with no air.' },
      { key: 'trappist-d', name: 'TRAPPIST-1d', au: 0.65, size: 0.6,  type: 'rocky',  cap: 10, water: 0.8, fact: 'Small, with a little water.' },
      { key: 'trappist-e', name: 'TRAPPIST-1e', au: 0.9,  size: 0.7,  type: 'ocean',  cap: 18, water: 3, fact: 'The best bet for an ocean.' },
      { key: 'trappist-f', name: 'TRAPPIST-1f', au: 1.2,  size: 0.8,  type: 'frozen', cap: 14, water: 2.5, fact: 'Ice over a hidden sea.' },
      { key: 'trappist-g', name: 'TRAPPIST-1g', au: 1.5,  size: 0.85, type: 'frozen', cap: 14, water: 2.5, fact: 'The biggest of the seven.' },
      { key: 'trappist-h', name: 'TRAPPIST-1h', au: 1.9,  size: 0.6,  type: 'frozen', cap: 8, water: 1.5, fact: 'Far out and frozen solid.' },
    ],
  },
  {
    id: 'kepler90', name: 'Kepler-90', star: 'Kepler-90', short: 'Kepler', ly: 2840,
    starType: 'Hot white F-type star', starColor: '#f4f7ff', glow: '#9fc4ff', starSize: 5, exotic: 5,
    gateway: 1.2, belt: { count: 200, inner: 3.2, outer: 4.2 },
    fact: 'Eight known planets, the same as the Solar System. A computer program helped find the eighth.',
    planets: [
      { key: 'kepler-b', name: 'Kepler-90b', au: 0.3,  size: 0.8, type: 'lava',     cap: 6, fact: 'Scorched by a fierce white star.' },
      { key: 'kepler-c', name: 'Kepler-90c', au: 0.42, size: 0.8, type: 'lava',     cap: 6, fact: 'Molten on its day side.' },
      { key: 'kepler-i', name: 'Kepler-90i', au: 0.6,  size: 0.9, type: 'rocky',    cap: 10, fact: 'The planet the computer found.' },
      { key: 'kepler-d', name: 'Kepler-90d', au: 0.9,  size: 1.3, type: 'rocky',    cap: 12, fact: 'A big rocky super-Earth.' },
      { key: 'kepler-e', name: 'Kepler-90e', au: 1.5,  size: 1.8, type: 'icegiant', gas: true, water: 1.5, fact: 'A mini-Neptune.' },
      { key: 'kepler-f', name: 'Kepler-90f', au: 2.1,  size: 1.9, type: 'icegiant', gas: true, water: 1.5, fact: 'Another mini-Neptune.' },
      { key: 'kepler-g', name: 'Kepler-90g', au: 4.8,  size: 3.4, type: 'gas',      gas: true, fact: 'Puffy as cotton candy.' },
      { key: 'kepler-h', name: 'Kepler-90h', au: 7.0,  size: 3.8, type: 'gas',      gas: true, fact: 'The biggest planet in the system.' },
    ],
  },
];
export const SYS_BY = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));

// ------------------------------------------------------------------ goals
//
// `prog(g)` returns [have, need] for the game `g`. The rewards are paid the
// moment the goal is reached.
export const GOALS = [
  { id: 'ship1',  icon: '🚀', name: 'First vessel',   desc: 'Buy a rocket in the Shop.',                     reward: 15,
    prog: (g) => [Math.min(1, g.s.stats.bought), 1] },
  { id: 'col1',   icon: '🏠', name: 'First colony',   desc: 'Land astronauts on another world.',              reward: 40,
    prog: (g) => [Math.min(1, g.colonyCount()), 1] },
  { id: 'sell1',  icon: '💰', name: 'First sale',     desc: 'Sell something you mined at the Market.',        reward: 40,
    prog: (g) => [Math.min(1, g.s.stats.sales), 1] },
  { id: 'el10',   icon: '⚛️', name: 'Element hunter', desc: 'Collect 10 different elements.',                 reward: 80,
    prog: (g) => [Math.min(10, g.collected()), 10] },
  { id: 'water',  icon: '💧', name: 'Water!',         desc: 'Mine your first water.',                         reward: 120,
    prog: (g) => [Math.min(1, Math.floor(g.s.mined[0] || 0)), 1] },
  { id: 'mars',   icon: '🔴', name: 'Red planet',     desc: 'Start a colony on Mars.',                        reward: 150,
    prog: (g) => [g.crewAt('sol:mars') > 0 ? 1 : 0, 1] },
  { id: 'crew20', icon: '🧑‍🚀', name: 'Big crew',      desc: 'Have 20 astronauts.',                             reward: 200,
    prog: (g) => [Math.min(20, g.totalCrew()), 20] },
  { id: 'ast10',  icon: '☄️', name: 'Rock hopper',    desc: 'Colonise 10 asteroids.',                         reward: 300,
    prog: (g) => [Math.min(10, g.asteroidColonies()), 10] },
  { id: 'jupiter',icon: '🪐', name: 'Giant step',     desc: 'Put a crewed station at Jupiter.',               reward: 600,
    prog: (g) => [g.crewAt('sol:jupiter') > 0 ? 1 : 0, 1] },
  { id: 'el30',   icon: '🧪', name: 'Chemist',        desc: 'Collect 30 different elements.',                 reward: 800,
    prog: (g) => [Math.min(30, g.collected()), 30] },
  { id: 'planets',icon: '☀️', name: 'Master of the Solar System', desc: 'Have a colony on all 8 planets.', reward: 5000, big: true,
    prog: (g) => [g.solPlanets(), 8] },
  { id: 'ast100', icon: '🌑', name: 'Belt boss',      desc: 'Colonise 100 asteroids.',                        reward: 4000,
    prog: (g) => [Math.min(100, g.asteroidColonies()), 100] },
  { id: 'el60',   icon: '🔬', name: 'Professor',      desc: 'Collect 60 different elements.',                 reward: 6000,
    prog: (g) => [Math.min(60, g.collected()), 60] },
  { id: 'star1',  icon: '🌌', name: 'Interstellar',   desc: 'Unlock another star system.',                    reward: 15000, big: true,
    prog: (g) => [Math.min(1, g.s.unlocked.length - 1), 1] },
  { id: 'natural',icon: '🌍', name: 'Nature complete',desc: 'Collect all 94 natural elements.',               reward: 60000,
    prog: (g) => [g.collected((z) => z <= NATURAL), NATURAL] },
  { id: 'ast1000',icon: '💫', name: 'Thousand rocks', desc: 'Colonise all 1000 asteroids in the Solar System.', reward: 150000, big: true,
    prog: (g) => [g.asteroidColonies('sol'), 1000] },
  { id: 'stars',  icon: '✨', name: 'Star hopper',    desc: 'Unlock all six star systems.',                   reward: 400000, big: true,
    prog: (g) => [g.s.unlocked.length, SYSTEMS.length] },
  { id: 'table',  icon: '🏆', name: 'The whole table',desc: 'Collect all 118 elements.',                      reward: 2000000, big: true,
    prog: (g) => [g.collected(), 118] },
];
