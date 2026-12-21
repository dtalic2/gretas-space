// Everything the game knows that isn't code: the rarities, the two worlds and
// their nine realms each (the Hollow, from the sunny rim to the Starcore,
// then the Sunken Deep under the sea, from Shell Beach to the Sunken Crown),
// and the five creatures that hatch in each realm.
//
// The layout is the point of the game. The realms are rocky shelves spiralling
// down the inside of one enormous hollow. Each realm is deeper than the last,
// and each one's eggs are rarer: the Sunny Shelf hatches mostly Commons, the
// Starcore at the very bottom hatches Legendaries, Mythics and one Secret.
// Inside a realm the same thing happens in small: three nests in a row from
// the camp to the Deep Gate, and the further one is guarded harder and lays
// rarer eggs.

export const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#c9d4de', earn: 1,   questions: 1 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#62d672', earn: 3,   questions: 1 },
  { id: 'rare',      name: 'Rare',      color: '#43a8ff', earn: 8,   questions: 1 },
  { id: 'epic',      name: 'Epic',      color: '#b06cff', earn: 20,  questions: 2 },
  { id: 'legendary', name: 'Legendary', color: '#ffbf2e', earn: 55,  questions: 2 },
  { id: 'mythic',    name: 'Mythic',    color: '#ff4fae', earn: 150, questions: 3 },
  { id: 'secret',    name: 'Secret',    color: '#ffffff', earn: 400, questions: 3, rainbow: true },
];

// How likely each of a realm's five creatures is, before luck and the nest's
// own boost. Slot 0 is that realm's most common creature, slot 4 its rarest.
export const SLOT_WEIGHTS = [46, 28, 16, 8, 2];
// The three nests in every realm: further from camp means a lighter sleeper,
// a bigger giant and rarer eggs.
export const NESTS = [
  { name: 'Mossy Nest',  boost: 0,    hear: 1,    scale: 1,    speed: 1,    golden: false },
  { name: 'Twiggy Nest', boost: 0.45, hear: 1.2,  scale: 1.1,  speed: 1.04, golden: false },
  { name: 'Golden Nest', boost: 1.1,  hear: 1.45, scale: 1.24, speed: 1.08, golden: true },
];
export const SHINY_CHANCE = 1 / 40;

// Two worlds of nine realms each. Realms are numbered straight through:
// 0..8 are the Hollow, 9..17 the Sunken Deep. A world's creatures earn
// `earn` times what their rarity says, so the second world pays for itself.
export const WORLDS = [
  { id: 'hollow', name: 'The Hollow', emoji: '🕳️', short: 'World 1', blurb: 'A giant pit of nine realms, from sunny grass down to the Starcore.', earn: 1 },
  { id: 'sunken', name: 'The Sunken Deep', emoji: '🌊', short: 'World 2', blurb: 'Nine realms under the sea, from Shell Beach down to the Sunken Crown.', earn: 10 },
];
export const PER_WORLD = 9;
export const worldOf = (realmIndex) => Math.floor(realmIndex / PER_WORLD);
export const localOf = (realmIndex) => realmIndex % PER_WORLD;

// Coins to open the way out of realm i (so GATE_COST[0] opens realm 1).
// GATE_COST[8] is the World Portal at the Starcore, down into the sea.
export const GATE_COST = [
  60, 400, 2000, 7000, 22000, 65000, 180000, 500000,
  1.2e6,
  2e6, 5e6, 1.2e7, 2.8e7, 6e7, 1.3e8, 2.8e8, 6e8,
];
export const GATE_QUESTIONS = 3;

export const UPGRADES = [
  { id: 'speed',  icon: '⚡', name: 'Quick Boots', blurb: 'Run faster. Deeper giants are quicker too.', max: 8, base: 25, grow: 2.45 },
  { id: 'paws',   icon: '🐾', name: 'Soft Paws',   blurb: 'Giants hear your footsteps less.',            max: 6, base: 45, grow: 2.7 },
  { id: 'luck',   icon: '🍀', name: 'Lucky Clover', blurb: 'Rarer creatures hatch more often.',          max: 6, base: 70, grow: 2.9 },
  { id: 'basket', icon: '🧺', name: 'Egg Basket',  blurb: 'Carry one more egg at a time.',               max: 2, costs: [350, 9000] },
];

// ── The realms ─────────────────────────────────────────────────────────────
//
// Colours: fog is also the sky you see through the gaps; hemi is the soft
// light from above and below; sun is the key light. ground/ground2/path paint
// the island top, cliff and under paint its rocky sides and the long root
// that hangs beneath it. motes is the floating stuff in the air.

export const REALMS = [
  {
    id: 'sunny', name: 'Sunny Shelf', emoji: '🌼', blurb: 'Warm grass at the top of the Hollow.',
    fog: '#a6d8ff', hemiSky: '#e4f5ff', hemiGround: '#86a866', hemi: 1.0, sun: '#fff1d2', sunI: 1.95,
    ground: '#7fcc5c', ground2: '#a3dc68', path: '#dcbc80', cliff: '#b98a68', under: '#8b6a58', glow: '#ffe27a',
    motes: { kind: 'pollen', color: '#fff7c0', size: 0.12, glow: false },
    rim: 'hedge', landmark: 'oak', props: [['tree', 9], ['bush', 10], ['rock', 5], ['sunflower', 7], ['flowerbed', 6]],
    decor: { kind: 'flower', colors: ['#ff8fb1', '#ffe066', '#ffffff', '#8fd0ff', '#c792ff'], count: 170 },
    bridge: 'wood',
    giant: { name: 'Meadow Ogre', skin: '#b5d68a', cloth: '#8a5a3a', hat: 'flowers', eye: '#3a2a1a' },
    egg: { base: '#fff3dc', spot: '#9fd36b', pattern: 'speckle' },
    creatures: [
      { id: 'bunbun',    name: 'Bunbun',     look: { shape: 'round', body: '#fff3e6', belly: '#ffffff', accent: '#ffb3c8', ears: 'bunny', tail: 'puff', face: 'nose' } },
      { id: 'peeplet',   name: 'Peeplet',    look: { shape: 'round', body: '#ffe066', belly: '#fff3b0', accent: '#ff9a2e', face: 'beak', wings: 'bird', top: 'tuft', size: 0.85 } },
      { id: 'clovercat', name: 'Clovercat',  look: { shape: 'round', body: '#9fe07a', belly: '#eaffda', accent: '#5fa848', ears: 'cat', tail: 'curl', top: 'clover', face: 'nose' } },
      { id: 'buzzbee',   name: 'Buzzbee',    look: { shape: 'round', body: '#ffd23f', belly: '#ffe88a', accent: '#3a2a1a', pattern: 'stripes', wings: 'bug', top: 'antenna', feet: 'none', float: true } },
      { id: 'sunfox',    name: 'Sunfox',     look: { shape: 'tall', body: '#ff9f43', belly: '#fff1d6', accent: '#ffd23f', ears: 'fox', tail: 'fox', top: 'sunburst', face: 'nose', glow: '#ffd23f' } },
    ],
  },
  {
    id: 'woods', name: 'Whispering Woods', emoji: '🌲', blurb: 'Tall pines and fireflies, one shelf down.',
    fog: '#8cc2a2', hemiSky: '#d4ecc4', hemiGround: '#4a6a3e', hemi: 1.05, sun: '#ffe2a6', sunI: 1.8,
    ground: '#4f9c4c', ground2: '#6cb85a', path: '#a07c52', cliff: '#7c6a58', under: '#5e4e44', glow: '#d9ff7a',
    motes: { kind: 'firefly', color: '#e2ff7a', size: 0.22, glow: true },
    rim: 'fern', landmark: 'bigpine', props: [['pine', 16], ['stump', 5], ['log', 4], ['rock', 4], ['toadstool', 6]],
    decor: { kind: 'fern', colors: ['#3f8a3c', '#57a84a', '#6fbf5a'], count: 150 },
    bridge: 'wood',
    giant: { name: 'Moss Troll', skin: '#86a476', cloth: '#5a4a3a', hat: 'moss', eye: '#2a2a1a' },
    egg: { base: '#d8efc0', spot: '#4f8a3c', pattern: 'leaf' },
    creatures: [
      { id: 'acornut',  name: 'Acornut',   look: { shape: 'round', body: '#b8774c', belly: '#f3d8b6', accent: '#7a4a2a', ears: 'round', tail: 'curl', top: 'acorn', face: 'nose' } },
      { id: 'hootling', name: 'Hootling',  look: { shape: 'round', body: '#8c6c50', belly: '#ecd6b2', accent: '#ffb84a', ears: 'tuft', face: 'beak', wings: 'bird', eyes: 'big' } },
      { id: 'mossmole', name: 'Mossmole',  look: { shape: 'round', body: '#6e7f5c', belly: '#a8b88a', accent: '#ff9ab0', face: 'snout', top: 'moss', size: 0.9 } },
      { id: 'fernfawn', name: 'Fernfawn',  look: { shape: 'long', body: '#c98c5a', belly: '#f6e2c4', accent: '#ffffff', ears: 'floppy', horns: 'antler', pattern: 'spots', tail: 'puff', face: 'nose' } },
      { id: 'glowmoth', name: 'Glowmoth',  look: { shape: 'round', body: '#efe8ff', belly: '#ffffff', accent: '#d6ff7a', wings: 'moth', top: 'feelers', feet: 'none', float: true, glow: '#d6ff7a' } },
    ],
  },
  {
    id: 'toadstool', name: 'Toadstool Hollow', emoji: '🍄', blurb: 'Mushrooms as big as houses, glowing in the dusk.',
    fog: '#8b7cb8', hemiSky: '#dccaff', hemiGround: '#4c3c6c', hemi: 1.0, sun: '#ffd4ea', sunI: 1.25,
    ground: '#5c9c88', ground2: '#78b88c', path: '#b9a27c', cliff: '#6c5c7c', under: '#4c3e5e', glow: '#ff9ae6',
    motes: { kind: 'spore', color: '#ffb0f0', size: 0.2, glow: true },
    rim: 'shroomlets', landmark: 'grandshroom', props: [['bigshroom', 11], ['shroomcluster', 10], ['puffball', 6], ['rock', 3]],
    decor: { kind: 'tinyshroom', colors: ['#ff6a8a', '#ffd06a', '#8ae0ff', '#c79aff'], count: 140 },
    bridge: 'wood',
    giant: { name: 'Toadstool Giant', skin: '#c9aad8', cloth: '#6a4a8a', hat: 'mushroom', eye: '#2a1a3a' },
    egg: { base: '#ffd6e6', spot: '#e0405a', pattern: 'dots' },
    creatures: [
      { id: 'capfrog',     name: 'Capfrog',     look: { shape: 'round', body: '#7bd36a', belly: '#e6ffd0', accent: '#e8405a', top: 'cap', face: 'smile', eyes: 'top', size: 0.95 } },
      { id: 'snailsy',     name: 'Snailsy',     look: { shape: 'low', body: '#e3ccff', belly: '#f6ecff', accent: '#ff8fc8', back: 'snailshell', top: 'antenna' } },
      { id: 'sporepup',    name: 'Sporepup',    look: { shape: 'long', body: '#d9a6ff', belly: '#f6e6ff', accent: '#7ef9ff', ears: 'floppy', top: 'cap', tail: 'puff', pattern: 'spots', face: 'nose', glow: '#7ef9ff' } },
      { id: 'puffkin',     name: 'Puffkin',     look: { shape: 'round', body: '#ffcf9f', belly: '#fff0dc', accent: '#ff8a5a', pattern: 'spots', top: 'cap', feet: 'nubs', size: 1.1 } },
      { id: 'shroomdrake', name: 'Shroomdrake', look: { shape: 'long', body: '#9b6bff', belly: '#d8c4ff', accent: '#7ef9ff', wings: 'bat', top: 'cap', tail: 'lizard', horns: 'nub', glow: '#7ef9ff' } },
    ],
  },
  {
    id: 'rumble', name: 'Rumble Ledge', emoji: '🦴', blurb: 'Dusty red rock and old bones. Something big lived here.',
    fog: '#d39a6c', hemiSky: '#ffe2bc', hemiGround: '#8a5a3c', hemi: 1.0, sun: '#ffd6a0', sunI: 1.6,
    ground: '#d6a068', ground2: '#c88a52', path: '#ecc896', cliff: '#b4653a', under: '#8a4a2c', glow: '#ffae3a',
    motes: { kind: 'dust', color: '#ffe0b0', size: 0.1, glow: false },
    rim: 'boulders', landmark: 'ribcage', props: [['mesa', 7], ['boulder', 9], ['cactus', 7], ['amber', 6], ['bones', 4]],
    decor: { kind: 'pebble', colors: ['#b4784a', '#c89a6a', '#9a6a4a'], count: 120 },
    bridge: 'stone',
    giant: { name: 'Boulder Brute', skin: '#c89a6c', cloth: '#7a4a2a', hat: 'stone', eye: '#2a1a0a' },
    egg: { base: '#e8d2b4', spot: '#8a5a3a', pattern: 'stone' },
    creatures: [
      { id: 'pebblepup', name: 'Pebblepup', look: { shape: 'round', body: '#aaa49c', belly: '#d6d0c6', accent: '#6e6a64', ears: 'round', pattern: 'spots', face: 'nose' } },
      { id: 'rexlet',    name: 'Rexlet',    look: { shape: 'tall', body: '#7fca6c', belly: '#f0f6c0', accent: '#4f9a4c', back: 'spikes', tail: 'lizard', face: 'smile' } },
      { id: 'shellback', name: 'Shellback', look: { shape: 'low', body: '#a8c878', belly: '#e0f0c0', accent: '#8a6a3a', back: 'hexshell' } },
      { id: 'amberwing', name: 'Amberwing', look: { shape: 'round', body: '#ff9a3d', belly: '#ffe0b0', accent: '#ffcf5a', wings: 'bat', top: 'crest', face: 'beak', glow: '#ffbf3a' } },
      { id: 'trikeroo',  name: 'Trikeroo',  look: { shape: 'long', body: '#5fb8c9', belly: '#d6f2f6', accent: '#ffd66a', horns: 'tri', top: 'frill', tail: 'lizard' } },
    ],
  },
  {
    id: 'grotto', name: 'Glowpool Grotto', emoji: '💧', blurb: 'Out of the sunlight now. Glowing pools and humming plants.',
    fog: '#1f5868', hemiSky: '#7ad6e6', hemiGround: '#103038', hemi: 0.95, sun: '#a6f2ff', sunI: 0.8,
    ground: '#2f6c64', ground2: '#3c8a74', path: '#6c8c84', cliff: '#3a4c5c', under: '#26323e', glow: '#5ff2e6',
    motes: { kind: 'bubble', color: '#8afff0', size: 0.18, glow: true },
    rim: 'stalagmites', landmark: 'lotuspool', props: [['glowplant', 12], ['stalagmite', 8], ['pool', 4], ['coral', 6]],
    decor: { kind: 'glowsprout', colors: ['#5ff2e6', '#7ab8ff', '#b4ff8a'], count: 130 },
    bridge: 'stone',
    giant: { name: 'Grotto Giant', skin: '#6cb8b2', cloth: '#2a5a6a', hat: 'shell', eye: '#0a2a2a' },
    egg: { base: '#bff4ff', spot: '#2fb8d0', pattern: 'glow' },
    creatures: [
      { id: 'bubblefin', name: 'Bubblefin', look: { shape: 'fish', body: '#5fd3ff', belly: '#d6f6ff', accent: '#ff9a5a', fins: true, tail: 'fish' } },
      { id: 'glowtle',   name: 'Glowtle',   look: { shape: 'low', body: '#6ad6a6', belly: '#d6ffe8', accent: '#7efff0', back: 'glowshell', glow: '#7efff0' } },
      { id: 'otterlight',name: 'Otterlight',look: { shape: 'tall', body: '#80604c', belly: '#ecdcc6', accent: '#7efff0', ears: 'round', tail: 'long', face: 'whiskers', top: 'pearl', glow: '#7efff0' } },
      { id: 'jellybell', name: 'Jellybell', look: { shape: 'jelly', body: '#ff9fe0', belly: '#ffe0f6', accent: '#ffd6ff', glow: '#ffb0f0' } },
      { id: 'lumiray',   name: 'Lumiray',   look: { shape: 'ray', body: '#2f44c4', belly: '#a8c0ff', accent: '#7ef0ff', tail: 'whip', pattern: 'glowspots', glow: '#7ef0ff', size: 1.15 } },
    ],
  },
  {
    id: 'crystal', name: 'Crystal Caverns', emoji: '💎', blurb: 'Purple light from crystals taller than giants.',
    fog: '#3c2c6c', hemiSky: '#caaaff', hemiGround: '#201040', hemi: 0.95, sun: '#e2caff', sunI: 0.8,
    ground: '#5a4a8c', ground2: '#6c5ca6', path: '#9080c0', cliff: '#3c2c5c', under: '#2a1e44', glow: '#c08aff',
    motes: { kind: 'glint', color: '#ffffff', size: 0.14, glow: true },
    rim: 'crystals', landmark: 'spire', props: [['crystalcluster', 14], ['geode', 5], ['stalagmite', 7]],
    decor: { kind: 'shard', colors: ['#c08aff', '#ff8ae0', '#8ad8ff'], count: 130 },
    bridge: 'crystal',
    giant: { name: 'Crystal Golem', skin: '#9a8cc8', cloth: '#4a3a7a', hat: 'crystal', eye: '#ffffff' },
    egg: { base: '#e6d6ff', spot: '#9a5aff', pattern: 'facet' },
    creatures: [
      { id: 'gemhog',     name: 'Gemhog',     look: { shape: 'round', body: '#c9a2dc', belly: '#f0e0f6', accent: '#b06bff', back: 'crystals', face: 'snout', ears: 'round', glow: '#c99aff', size: 0.95 } },
      { id: 'prismbat',   name: 'Prismbat',   look: { shape: 'round', body: '#5a3d8c', belly: '#8a6ac0', accent: '#8ae8ff', ears: 'bat', wings: 'bat', feet: 'none', float: true, glow: '#8ae8ff' } },
      { id: 'quartzling', name: 'Quartzling', look: { shape: 'gem', body: '#e8e6ff', belly: '#ffffff', accent: '#c08aff', top: 'crystal', glow: '#d0b0ff' } },
      { id: 'shardcorn',  name: 'Shardcorn',  look: { shape: 'long', body: '#ffffff', belly: '#f4ecff', accent: '#c08aff', horns: 'uni', back: 'mane', mane: ['#ff9ae0', '#c08aff', '#8ad8ff'], tail: 'mane', ears: 'cat', glow: '#d0a0ff' } },
      { id: 'amethydra',  name: 'Amethydra',  look: { shape: 'long', body: '#9b59ff', belly: '#e0ccff', accent: '#e0b0ff', wings: 'bat', back: 'crystals', horns: 'dragon', tail: 'lizard', glow: '#e0b0ff', size: 1.15 } },
    ],
  },
  {
    id: 'frost', name: 'Frostdeep', emoji: '❄️', blurb: 'So deep the air freezes. Snow falls from nowhere.',
    fog: '#5a7aaa', hemiSky: '#e2f2ff', hemiGround: '#4a5a7c', hemi: 1.0, sun: '#d8ecff', sunI: 1.0,
    ground: '#e6f2ff', ground2: '#cfe2f6', path: '#a8c0dc', cliff: '#7a9ac2', under: '#5a7aa2', glow: '#9ae6ff',
    motes: { kind: 'snow', color: '#ffffff', size: 0.16, glow: false },
    rim: 'icespikes', landmark: 'icespire', props: [['snowpine', 12], ['icespike', 9], ['snowman', 2], ['snowrock', 6]],
    decor: { kind: 'icebit', colors: ['#bfe8ff', '#e6f6ff', '#9ad8ff'], count: 110 },
    bridge: 'ice',
    giant: { name: 'Frost Yeti', skin: '#eef4ff', cloth: '#6a8ab8', hat: 'icehorns', eye: '#1a2a4a', fur: true },
    egg: { base: '#e6f8ff', spot: '#7ac8ff', pattern: 'ice' },
    creatures: [
      { id: 'penglet',    name: 'Penglet',    look: { shape: 'round', body: '#2a3552', belly: '#ffffff', accent: '#ff9a2e', face: 'beak', wings: 'flipper', scarf: '#ff4a5a' } },
      { id: 'snowpuff',   name: 'Snowpuff',   look: { shape: 'round', body: '#ffffff', belly: '#ffffff', accent: '#8ad0ff', ears: 'round', top: 'tuft', fluffy: true, size: 1.05 } },
      { id: 'frostfox',   name: 'Frostfox',   look: { shape: 'long', body: '#eaf6ff', belly: '#ffffff', accent: '#8ad8ff', ears: 'fox', tail: 'fox', face: 'nose', glow: '#9ae6ff' } },
      { id: 'glacibear',  name: 'Glacibear',  look: { shape: 'tall', body: '#f2faff', belly: '#ffffff', accent: '#8ad8ff', ears: 'round', back: 'icecrystals', face: 'snout', glow: '#9ae6ff', size: 1.1 } },
      { id: 'auroradeer', name: 'Auroradeer', look: { shape: 'long', body: '#bfe2ff', belly: '#f0f8ff', accent: '#7affc8', ears: 'floppy', horns: 'aurora', tail: 'puff', pattern: 'glowspots', glow: '#7affc8', size: 1.1 } },
    ],
  },
  {
    id: 'ember', name: 'Ember Deep', emoji: '🔥', blurb: 'Rivers of lava light the rock from below.',
    fog: '#4c1c1a', hemiSky: '#ff9c6c', hemiGround: '#2a0a0a', hemi: 0.95, sun: '#ffb486', sunI: 0.9,
    ground: '#3e2c2c', ground2: '#4c3232', path: '#6c4232', cliff: '#2c1c1c', under: '#1e1212', glow: '#ff7a2a',
    motes: { kind: 'ember', color: '#ffae4a', size: 0.16, glow: true },
    rim: 'obsidian', landmark: 'volcano', props: [['obsidian', 9], ['lavapool', 6], ['vent', 5], ['charred', 7], ['magma', 6]],
    decor: { kind: 'emberbit', colors: ['#ff7a2a', '#ffb44a', '#ff4a2a'], count: 110 },
    bridge: 'obsidian',
    giant: { name: 'Magma Brute', skin: '#5c3232', cloth: '#2a1a1a', hat: 'lavahorns', eye: '#ffd04a', cracks: '#ff7a2a' },
    egg: { base: '#3a2626', spot: '#ff7a2a', pattern: 'lava' },
    creatures: [
      { id: 'emberpup',   name: 'Emberpup',   look: { shape: 'long', body: '#ff6a3d', belly: '#ffd0a0', accent: '#ffd23f', ears: 'floppy', tail: 'flame', face: 'nose', glow: '#ffb34a' } },
      { id: 'cindercat',  name: 'Cindercat',  look: { shape: 'round', body: '#4c3c5e', belly: '#6c5878', accent: '#ff7a2d', ears: 'cat', tail: 'flame', pattern: 'glowspots', face: 'nose', glow: '#ff8a3d' } },
      { id: 'magmasaur',  name: 'Magmasaur',  look: { shape: 'tall', body: '#7a4038', belly: '#b87050', accent: '#ff7a2a', back: 'glowspikes', tail: 'lizard', pattern: 'glowspots', face: 'smile', glow: '#ff8a2a', size: 1.1 } },
      { id: 'phoenixling',name: 'Phoenixling',look: { shape: 'round', body: '#ffb03d', belly: '#ffe6a0', accent: '#ff5a2a', wings: 'flame', top: 'flame', tail: 'flame', face: 'beak', glow: '#ffd23f' } },
      { id: 'volcadrake', name: 'Volcadrake', look: { shape: 'long', body: '#c0392b', belly: '#ffb46a', accent: '#ffd23f', wings: 'bat', horns: 'dragon', back: 'glowspikes', tail: 'flame', glow: '#ffb347', size: 1.2 } },
    ],
  },
  {
    id: 'core', name: 'The Starcore', emoji: '🌌', blurb: 'The very bottom of the Hollow, where the stars are kept.',
    fog: '#140c2e', hemiSky: '#8c7cff', hemiGround: '#100830', hemi: 1.2, sun: '#cabaff', sunI: 0.85,
    ground: '#3a2c6c', ground2: '#4a3a88', path: '#7c6cc8', cliff: '#1c1234', under: '#120a24', glow: '#b49aff',
    motes: { kind: 'star', color: '#ffffff', size: 0.2, glow: true },
    rim: 'starstones', landmark: 'heart', props: [['floatrock', 9], ['starcrystal', 10], ['orb', 7], ['ring', 3]],
    decor: { kind: 'starbit', colors: ['#ffffff', '#ffd6ff', '#b4e6ff', '#fff0a0'], count: 150 },
    bridge: 'star',
    giant: { name: 'Star Titan', skin: '#3c3c8e', cloth: '#1c1c4e', hat: 'starcrown', eye: '#ffffff', stars: true },
    egg: { base: '#2a2060', spot: '#ffffff', pattern: 'galaxy' },
    creatures: [
      { id: 'cometcat',  name: 'Cometcat',  look: { shape: 'round', body: '#3e46a8', belly: '#7a86d8', accent: '#ffe066', ears: 'cat', tail: 'star', pattern: 'glowspots', face: 'nose', glow: '#ffe066' } },
      { id: 'nebunny',   name: 'Nebunny',   look: { shape: 'round', body: '#b47bff', belly: '#ffd6ff', accent: '#7af0ff', ears: 'bunny', tail: 'puff', pattern: 'glowspots', face: 'nose', glow: '#ff9aff', nebula: true } },
      { id: 'starwhale', name: 'Starwhale', look: { shape: 'whale', body: '#3c4ca8', belly: '#a8c8ff', accent: '#ffffff', fins: true, tail: 'fluke', pattern: 'glowspots', glow: '#ffffff', size: 1.25 } },
      { id: 'moonowl',   name: 'Moonowl',   look: { shape: 'round', body: '#e6e4ff', belly: '#ffffff', accent: '#ffe27a', ears: 'tuft', face: 'beak', wings: 'bird', top: 'moon', eyes: 'big', glow: '#ffe27a' } },
      { id: 'corewyrm',  name: 'Corewyrm',  look: { shape: 'long', body: '#ffffff', belly: '#ffffff', accent: '#ffffff', wings: 'fairy', horns: 'dragon', top: 'halo', tail: 'star', back: 'crystals', rainbow: true, glow: '#ffffff', size: 1.3 } },
    ],
  },
  // ══ World 2: the Sunken Deep ═════════════════════════════════════════════
  // Through the World Portal at the Starcore: another great round pit, this
  // one at the bottom of the sea. Its nine shelves spiral down from sunny
  // sand to a drowned palace, the same way round and the same plan inside.
  {
    id: 'shells', name: 'Shell Beach', emoji: '🐚', blurb: 'Warm sand and shells, just under the waves.',
    fog: '#4cc4dc', hemiSky: '#dcfbff', hemiGround: '#c8a878', hemi: 1.05, sun: '#fff6d8', sunI: 1.75,
    ground: '#f2d9a2', ground2: '#e8c88c', path: '#fff2d0', cliff: '#d4ac7c', under: '#a8845c', glow: '#7ff0ff',
    motes: { kind: 'bubble', color: '#eaffff', size: 0.15, glow: false },
    rim: 'shellrim', landmark: 'conch', props: [['seashell', 10], ['seagrass', 12], ['rock', 5], ['starfishprop', 8], ['sandcastle', 3]],
    decor: { kind: 'shellbit', colors: ['#ffffff', '#ffd6e0', '#ffe6c8', '#f8c0a0', '#c8f0ff'], count: 160 },
    bridge: 'driftwood',
    giant: { name: 'Beach Ogre', skin: '#f0b888', cloth: '#3aa8d8', hat: 'bucket', eye: '#2a1a0a' },
    egg: { base: '#fff0d8', spot: '#ff9a8a', pattern: 'waves' },
    creatures: [
      { id: 'scuttle',   name: 'Scuttle',     look: { shape: 'crab', body: '#ff7a5a', belly: '#ffd0b0', accent: '#ffb08a' } },
      { id: 'shellby',   name: 'Shellby',     look: { shape: 'low', body: '#c8e8f0', belly: '#eafaff', accent: '#ffb0c8', back: 'snailshell', top: 'antenna', feet: 'none', size: 0.9 } },
      { id: 'sandpup',   name: 'Sandpup',     look: { shape: 'low', body: '#e4e0dc', belly: '#ffffff', accent: '#b8b0a8', wings: 'flipper', face: 'whiskers', tail: 'fluke', feet: 'none', eyes: 'big' } },
      { id: 'twinkle',   name: 'Twinklestar', look: { shape: 'star', body: '#ffb04a', belly: '#ffd08a', accent: '#ff7a3a', pattern: 'spots' } },
      { id: 'puffle',    name: 'Puffle',      look: { shape: 'round', body: '#ffe08a', belly: '#fff6d0', accent: '#ffb03a', pattern: 'prickles', fins: true, tail: 'fish', float: true, eyes: 'big' } },
    ],
  },
  {
    id: 'kelp', name: 'Kelp Forest', emoji: '🌿', blurb: 'Tall kelp sways in green-gold light.',
    fog: '#3a9e90', hemiSky: '#d0ffe0', hemiGround: '#4a6a3a', hemi: 1.0, sun: '#f8f0b0', sunI: 1.55,
    ground: '#8eaa62', ground2: '#a4bc72', path: '#dccc92', cliff: '#6a7a50', under: '#4a5a3a', glow: '#c8ff7a',
    motes: { kind: 'plankton', color: '#eaffb0', size: 0.11, glow: false },
    rim: 'kelprim', landmark: 'kelptower', props: [['kelp', 24], ['rock', 6], ['urchin', 6], ['seagrass', 10]],
    decor: { kind: 'seagrass', colors: ['#5aa84a', '#7ac85a', '#4a9a3a', '#a8d86a'], count: 150 },
    bridge: 'kelp',
    giant: { name: 'Kelp Troll', skin: '#7aa886', cloth: '#4a5a3a', hat: 'kelp', eye: '#1a2a1a' },
    egg: { base: '#c8eab0', spot: '#3a7a3a', pattern: 'leaf' },
    creatures: [
      { id: 'kelpie',    name: 'Kelpie',      look: { shape: 'tall', body: '#8ad05a', belly: '#e0ffb0', accent: '#4a9a3a', face: 'snout', tail: 'curl', top: 'crest', float: true } },
      { id: 'otterpop',  name: 'Otterpop',    look: { shape: 'long', body: '#a0704a', belly: '#f0d8b8', accent: '#7a5030', ears: 'round', face: 'whiskers', tail: 'long' } },
      { id: 'urchy',     name: 'Urchy',       look: { shape: 'round', body: '#7a4a9a', belly: '#b08ad0', accent: '#a86ad8', pattern: 'prickles', size: 0.85 } },
      { id: 'leafling',  name: 'Leafling',    look: { shape: 'long', body: '#c8b84a', belly: '#f0e8a0', accent: '#8ac84a', back: 'mane', mane: ['#9ad85a', '#c8e87a', '#6ab84a'], fins: true, face: 'snout', tail: 'long', float: true } },
      { id: 'gildfin',   name: 'Gildfin',     look: { shape: 'fish', body: '#ff9a2a', belly: '#ffd08a', accent: '#ff6a1a', fins: true, tail: 'fish', top: 'crest', glow: '#ffd23f' } },
    ],
  },
  {
    id: 'reef', name: 'Coral Gardens', emoji: '🪸', blurb: 'A reef of every colour, busy with fish.',
    fog: '#3a96d4', hemiSky: '#e4f2ff', hemiGround: '#d08aa0', hemi: 1.05, sun: '#fff0e0', sunI: 1.5,
    ground: '#f2c8b2', ground2: '#f8dac4', path: '#fff4e2', cliff: '#c8888a', under: '#8a5a6a', glow: '#ff9ad0',
    motes: { kind: 'plankton', color: '#ffd6f2', size: 0.12, glow: false },
    rim: 'coralrim', landmark: 'reeftower', props: [['coral', 10], ['braincoral', 7], ['fancoral', 8], ['tubecoral', 8], ['anemone', 8]],
    decor: { kind: 'coralbit', colors: ['#ff7a9a', '#ffa64a', '#c87aff', '#ffe066', '#5ad8c8'], count: 150 },
    bridge: 'stone',
    giant: { name: 'Coral Giant', skin: '#f09a9a', cloth: '#6a3a8a', hat: 'coral', eye: '#2a0a1a' },
    egg: { base: '#ffc0d0', spot: '#ffd23f', pattern: 'dots' },
    creatures: [
      { id: 'clownpip',  name: 'Clownpip',    look: { shape: 'fish', body: '#ff8a2a', belly: '#ffb06a', accent: '#ffffff', pattern: 'stripes', fins: true, tail: 'fish', size: 0.9 } },
      { id: 'turtletot', name: 'Turtletot',   look: { shape: 'low', body: '#9ad07a', belly: '#e0f8c0', accent: '#7a9a4a', back: 'hexshell', wings: 'flipper', feet: 'none', tail: 'puff' } },
      { id: 'coralfawn', name: 'Coralfawn',   look: { shape: 'tall', body: '#ffb8a8', belly: '#fff0ea', accent: '#ff6a8a', horns: 'coral', ears: 'round', tail: 'puff', face: 'nose', pattern: 'spots', glow: '#ff9ad0' } },
      { id: 'nudibloom', name: 'Nudibloom',   look: { shape: 'low', body: '#b47bff', belly: '#e0c8ff', accent: '#ffa64a', top: 'anemone', back: 'glowspikes', feet: 'none', glow: '#ffa64a' } },
      { id: 'reefray',   name: 'Reefray',     look: { shape: 'ray', body: '#4a7ad8', belly: '#e0f0ff', accent: '#ffffff', pattern: 'spots', tail: 'whip', glow: '#7ad8ff' } },
    ],
  },
  {
    id: 'wreck', name: 'Shipwreck Shelf', emoji: '⚓', blurb: 'An old ship lies broken across the rocks.',
    fog: '#2a6898', hemiSky: '#aad8f0', hemiGround: '#5a4a3a', hemi: 0.95, sun: '#d8e8ff', sunI: 1.35,
    ground: '#a89a7a', ground2: '#98886a', path: '#cabb92', cliff: '#6a6070', under: '#4a4050', glow: '#ffd27a',
    motes: { kind: 'bubble', color: '#d8f4ff', size: 0.15, glow: false },
    rim: 'planks', landmark: 'shipwreck', props: [['barrel', 8], ['crate', 7], ['mast', 4], ['chest', 4], ['rock', 6], ['anchorprop', 2], ['seagrass', 6]],
    decor: { kind: 'pebble', colors: ['#8a8070', '#a09888', '#6a6258'], count: 120 },
    bridge: 'wood',
    giant: { name: 'Pirate Giant', skin: '#8ab0a0', cloth: '#7a2a2a', hat: 'pirate', eye: '#1a1a1a' },
    egg: { base: '#d8b888', spot: '#7a4a2a', pattern: 'speckle' },
    creatures: [
      { id: 'barnaclaw', name: 'Barnaclaw',   look: { shape: 'crab', body: '#ff8a6a', belly: '#ffd8c0', accent: '#c8a070', back: 'snailshell' } },
      { id: 'parrotfin', name: 'Parrotfin',   look: { shape: 'fish', body: '#3ad8b0', belly: '#b0ffe8', accent: '#ff6ab0', face: 'beak', fins: true, tail: 'fish', pattern: 'spots' } },
      { id: 'capnpuff',  name: "Cap'n Puff",  look: { shape: 'round', body: '#2e2e40', belly: '#ffffff', accent: '#ff8a2a', face: 'beak', wings: 'bird', top: 'tricorn', scarf: '#e0405a' } },
      { id: 'inky',      name: 'Inky',        look: { shape: 'octo', body: '#d0507e', belly: '#ffb8cc', accent: '#ff8ab0', pattern: 'spots', eyes: 'big' } },
      { id: 'grinfin',   name: 'Grinfin',     look: { shape: 'fish', body: '#7a9ab8', belly: '#f0f4ff', accent: '#ffd23f', back: 'dorsal', fins: true, tail: 'fish', glow: '#ffd23f', size: 1.15 } },
    ],
  },
  {
    id: 'pearl', name: 'Pearl Grotto', emoji: '🦪', blurb: 'Giant clams guard pearls that shine in the dark.',
    fog: '#1e4a7a', hemiSky: '#b4ccff', hemiGround: '#3a3a6a', hemi: 1.0, sun: '#e0e8ff', sunI: 1.15,
    ground: '#6a7aa8', ground2: '#7a8ab8', path: '#c8d0f0', cliff: '#3a4070', under: '#252a50', glow: '#f0f0ff',
    motes: { kind: 'glint', color: '#ffffff', size: 0.13, glow: true },
    rim: 'stalagmites', landmark: 'pearlclam', props: [['clam', 8], ['stalagmite', 6], ['anemone', 6], ['pearlpile', 6]],
    decor: { kind: 'pearlbit', colors: ['#ffffff', '#ffe6f6', '#e6f0ff', '#fff6d8'], count: 130 },
    bridge: 'pearl',
    giant: { name: 'Clam Giant', skin: '#9aa8d8', cloth: '#3a3a7a', hat: 'pearls', eye: '#1a1a3a' },
    egg: { base: '#f4f0ff', spot: '#c8b0ff', pattern: 'pearl' },
    creatures: [
      { id: 'clamkin',   name: 'Clamkin',     look: { shape: 'clam', body: '#ffb8c8', belly: '#ffd8e0', accent: '#a8b8e8', glow: '#ffffff' } },
      { id: 'glimseal',  name: 'Glimseal',    look: { shape: 'low', body: '#c8d0f0', belly: '#ffffff', accent: '#9aa8d8', wings: 'flipper', face: 'whiskers', feet: 'none', top: 'pearl', tail: 'fluke', glow: '#ffffff' } },
      { id: 'nautilo',   name: 'Nautilo',     look: { shape: 'octo', body: '#f0d0b0', belly: '#fff0e0', accent: '#e08a5a', back: 'snailshell', size: 0.9 } },
      { id: 'moonjelly', name: 'Moonjelly',   look: { shape: 'jelly', body: '#e0e8ff', accent: '#c8b0ff', glow: '#ffffff' } },
      { id: 'pearlwyrm', name: 'Pearlwyrm',   look: { shape: 'long', body: '#e8f0ff', belly: '#ffffff', accent: '#b0c8ff', fins: true, horns: 'uni', top: 'pearl', tail: 'fluke', back: 'crystals', float: true, glow: '#f0f0ff', size: 1.15 } },
    ],
  },
  {
    id: 'twilight', name: 'Twilight Reef', emoji: '🌙', blurb: 'The light fades, and the reef glows by itself.',
    fog: '#0e2a5a', hemiSky: '#6a9aff', hemiGround: '#10204a', hemi: 1.1, sun: '#9ab8ff', sunI: 0.95,
    ground: '#1e3a6a', ground2: '#28467a', path: '#4a7ab8', cliff: '#152a50', under: '#0c1a38', glow: '#5ff2ff',
    motes: { kind: 'firefly', color: '#7affff', size: 0.2, glow: true },
    rim: 'glowrim', landmark: 'glowtree', props: [['glowcoral', 10], ['glowanemone', 8], ['glowplant', 8], ['tubeworm', 5]],
    decor: { kind: 'glowsprout', colors: ['#5ff2ff', '#7affc8', '#b47bff', '#7ab8ff'], count: 150 },
    bridge: 'crystal',
    giant: { name: 'Glow Giant', skin: '#3a5a9a', cloth: '#152a50', hat: 'angler', eye: '#ffffff', stars: true },
    egg: { base: '#1a3a7a', spot: '#5ff2ff', pattern: 'glow', shine: '#5ff2ff' },
    creatures: [
      { id: 'lanterna',  name: 'Lanterna',    look: { shape: 'fish', body: '#2a3a7a', belly: '#5a6ab0', accent: '#5ff2ff', top: 'lure', fins: true, tail: 'fish', eyes: 'big', glow: '#5ff2ff' } },
      { id: 'glimsquid', name: 'Glimsquid',   look: { shape: 'octo', body: '#3a5ac8', belly: '#8aa8ff', accent: '#5ff2ff', pattern: 'glowspots', eyes: 'big', float: true, glow: '#5ff2ff' } },
      { id: 'duskfin',   name: 'Duskfin',     look: { shape: 'whale', body: '#4a5ab8', belly: '#a8b8ff', accent: '#ffffff', back: 'dorsal', tail: 'fluke', fins: true, pattern: 'glowspots', glow: '#7affff', size: 0.95 } },
      { id: 'glowmane',  name: 'Glowmane',    look: { shape: 'tall', body: '#2a4a8a', belly: '#8ab0ff', accent: '#5ff2ff', back: 'mane', mane: ['#5ff2ff', '#7affc8', '#b47bff'], ears: 'round', face: 'whiskers', wings: 'flipper', glow: '#5ff2ff' } },
      { id: 'reefwisp',  name: 'Reefwisp',    look: { shape: 'round', body: '#1e3a8a', belly: '#4a6ac8', accent: '#7affff', top: 'anemone', pattern: 'glowspots', wings: 'fairy', float: true, glow: '#7affc8' } },
    ],
  },
  {
    id: 'jellies', name: 'Jellyfish Dark', emoji: '🪼', blurb: 'Jellyfish drift through the dark like lanterns.',
    fog: '#1a0f3a', hemiSky: '#b08aff', hemiGround: '#1a0a30', hemi: 1.15, sun: '#d8b0ff', sunI: 0.85,
    ground: '#2e1e5a', ground2: '#3a2870', path: '#6a4ab0', cliff: '#1c1238', under: '#120a26', glow: '#ff8af0',
    motes: { kind: 'glint', color: '#ffb0ff', size: 0.16, glow: true },
    rim: 'darkrocks', landmark: 'jellyking', props: [['jellyprop', 14], ['glowplant', 6], ['tubeworm', 4], ['stalagmite', 5]],
    decor: { kind: 'glowsprout', colors: ['#ff8af0', '#b08aff', '#ffb0d0', '#8ad8ff'], count: 140 },
    bridge: 'crystal',
    giant: { name: 'Jelly Giant', skin: '#8a6ac8', cloth: '#2e1e5a', hat: 'jellyhat', eye: '#ffffff' },
    egg: { base: '#5a2a9a', spot: '#ff9af0', pattern: 'glow', shine: '#ff9af0' },
    creatures: [
      { id: 'jellybop',  name: 'Jellybop',    look: { shape: 'jelly', body: '#ff9af0', accent: '#ff6ad8', glow: '#ff9af0' } },
      { id: 'blobbit',   name: 'Blobbit',     look: { shape: 'round', body: '#ffb0d0', belly: '#ffd6e6', accent: '#ff6ab0', top: 'antenna', fins: true, float: true, glow: '#ff8af0', eyes: 'big' } },
      { id: 'umbrello',  name: 'Umbrello',    look: { shape: 'jelly', body: '#b08aff', accent: '#ffffff', top: 'crown', glow: '#d6b0ff', size: 1.2 } },
      { id: 'phantray',  name: 'Phantom Ray', look: { shape: 'ray', body: '#3a1a6a', belly: '#6a4ab0', accent: '#ff8af0', pattern: 'glowspots', tail: 'whip', glow: '#ff8af0', size: 1.2 } },
      { id: 'krakenling', name: 'Krakenling', look: { shape: 'octo', body: '#6a2a9a', belly: '#b08ad8', accent: '#ff8af0', pattern: 'glowspots', horns: 'nub', eyes: 'big', glow: '#ff8af0', size: 1.2 } },
    ],
  },
  {
    id: 'vents', name: 'Smoker Vents', emoji: '🌋', blurb: 'Hot chimneys puff black smoke. Strange worms live here.',
    fog: '#1e1012', hemiSky: '#ff9a6a', hemiGround: '#1a0808', hemi: 1.05, sun: '#ffb080', sunI: 1.05,
    ground: '#3e2c2a', ground2: '#302222', path: '#5e3e32', cliff: '#261a1a', under: '#140c0c', glow: '#ff7a2a',
    motes: { kind: 'ember', color: '#ffa060', size: 0.15, glow: true },
    rim: 'obsidian', landmark: 'bigsmoker', props: [['chimney', 9], ['tubeworm', 10], ['vent', 5], ['magma', 4]],
    decor: { kind: 'emberbit', colors: ['#ff7a2a', '#ffae4a', '#ff4a2a'], count: 120 },
    bridge: 'obsidian',
    giant: { name: 'Vent Giant', skin: '#5a3a3a', cloth: '#1e1414', hat: 'tubeworms', eye: '#ffd04a', cracks: '#ff7a2a' },
    egg: { base: '#2e2222', spot: '#ff5a3a', pattern: 'lava' },
    creatures: [
      { id: 'cindercrab', name: 'Cindercrab', look: { shape: 'crab', body: '#5a2a2a', belly: '#8a4a3a', accent: '#ff7a2a', pattern: 'glowspots', glow: '#ff7a2a' } },
      { id: 'tubeling',  name: 'Tubeling',    look: { shape: 'tall', body: '#f0e8e0', belly: '#ffffff', accent: '#ff3a3a', top: 'anemone', face: 'nose', glow: '#ff5a3a' } },
      { id: 'fuzzclaw',  name: 'Fuzzclaw',    look: { shape: 'crab', body: '#f4ece0', belly: '#ffffff', accent: '#ffb08a', fluffy: true, glow: '#ffb08a', size: 1.1 } },
      { id: 'embereel',  name: 'Embereel',    look: { shape: 'long', body: '#3a1a1a', belly: '#6a2a1a', accent: '#ff8a2a', fins: true, tail: 'long', back: 'glowspikes', pattern: 'glowspots', float: true, glow: '#ffae4a' } },
      { id: 'vulcanaut', name: 'Vulcanaut',   look: { shape: 'octo', body: '#2e1a1a', belly: '#5a2a1a', accent: '#ff7a2a', back: 'snailshell', top: 'flame', glow: '#ff8a3a', size: 1.1 } },
    ],
  },
  {
    id: 'crown', name: 'The Sunken Crown', emoji: '🔱', blurb: 'A drowned palace at the very bottom of the sea.',
    fog: '#0a1c3c', hemiSky: '#8ad8ff', hemiGround: '#0a1a30', hemi: 1.25, sun: '#fff0c0', sunI: 1.05,
    ground: '#2a4a7a', ground2: '#3a5a8a', path: '#d8c890', cliff: '#1a2a4a', under: '#0e1830', glow: '#ffe27a',
    motes: { kind: 'star', color: '#fff0b0', size: 0.18, glow: true },
    rim: 'columns', landmark: 'palace', props: [['column', 10], ['pearlpile', 6], ['chest', 4], ['statue', 3], ['glowcoral', 6]],
    decor: { kind: 'pearlbit', colors: ['#ffffff', '#fff0b0', '#ffe27a', '#e6f0ff'], count: 140 },
    bridge: 'marble',
    giant: { name: 'Sea King', skin: '#3a7aa8', cloth: '#1a2a5a', hat: 'seacrown', eye: '#ffffff', stars: true },
    egg: { base: '#1a6a8a', spot: '#ffe27a', pattern: 'royal' },
    creatures: [
      { id: 'regalhorse', name: 'Regalhorse', look: { shape: 'tall', body: '#ffd23f', belly: '#fff4c0', accent: '#ff9a2e', face: 'snout', tail: 'curl', top: 'crown', float: true, glow: '#ffe27a' } },
      { id: 'narwhalo',  name: 'Narwhalo',    look: { shape: 'whale', body: '#b8d8ff', belly: '#ffffff', accent: '#ffd23f', horns: 'uni', tail: 'fluke', fins: true, pattern: 'glowspots', glow: '#ffe27a', size: 1.15 } },
      { id: 'mermew',    name: 'Mermew',      look: { shape: 'round', body: '#7ad8ff', belly: '#e0faff', accent: '#ff9ad8', ears: 'cat', face: 'nose', tail: 'fish', fins: true, top: 'pearl', float: true, glow: '#ffd6ff' } },
      { id: 'krakenking', name: 'Kraken King', look: { shape: 'octo', body: '#2a5ac8', belly: '#7a9aff', accent: '#ffd23f', top: 'crown', pattern: 'glowspots', eyes: 'big', glow: '#ffe27a', size: 1.35 } },
      { id: 'tidewyrm',  name: 'Tidewyrm',    look: { shape: 'long', body: '#ffffff', belly: '#ffffff', accent: '#ffffff', fins: true, horns: 'dragon', top: 'crown', tail: 'fluke', back: 'glowspikes', float: true, rainbow: true, glow: '#ffffff', size: 1.3 } },
    ],
  },
];

// Which rarity each of a realm's five creatures is, by how deep the realm is
// in its world. Every realm is a step rarer than the one above it; each
// world's bottom realm ends on its one Secret.
const SLOTS = [
  [0, 0, 1, 1, 2],
  [0, 1, 1, 2, 2],
  [1, 1, 2, 2, 3],
  [1, 2, 2, 3, 3],
  [2, 2, 3, 3, 4],
  [2, 3, 3, 4, 4],
  [3, 3, 4, 4, 5],
  [3, 4, 4, 5, 5],
  [4, 5, 5, 5, 6],
];

export const CREATURES = [];
export const BY_ID = {};
REALMS.forEach((realm, r) => {
  realm.index = r;
  realm.world = worldOf(r);
  realm.local = localOf(r);
  realm.creatures.forEach((c, s) => {
    c.realm = r;
    c.world = realm.world;
    c.slot = s;
    c.rarity = SLOTS[realm.local][s];
    CREATURES.push(c);
    BY_ID[c.id] = c;
  });
});

// Chances (0..1) for each of a realm's creatures from a given nest, with luck.
export function hatchOdds(realmIndex, nestIndex, luckLevel) {
  const boost = NESTS[nestIndex].boost + luckLevel * 0.16;
  const w = SLOT_WEIGHTS.map((b, s) => b * Math.pow(1 + boost, s));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}

export function rollCreature(realmIndex, nestIndex, luckLevel, rand = Math.random) {
  const odds = hatchOdds(realmIndex, nestIndex, luckLevel);
  let x = rand();
  let slot = 4;
  for (let s = 0; s < 5; s++) { x -= odds[s]; if (x <= 0) { slot = s; break; } }
  const shiny = rand() < SHINY_CHANCE * (1 + luckLevel * 0.25);
  return { id: REALMS[realmIndex].creatures[slot].id, shiny };
}

export const earnOf = (c, shiny) => RARITIES[c.rarity].earn * WORLDS[c.world].earn * (shiny ? 3 : 1);
