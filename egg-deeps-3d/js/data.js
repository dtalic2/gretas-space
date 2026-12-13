// Everything the game knows that isn't code: the rarities, the nine realms of
// the Hollow from the sunny rim to the Starcore at the bottom, and the five
// creatures that hatch in each one.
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

// Coins to open the Deep Gate out of realm i (so GATE_COST[0] opens realm 1).
export const GATE_COST = [60, 400, 2000, 7000, 22000, 65000, 180000, 500000];
export const GATE_QUESTIONS = 3;

export const UPGRADES = [
  { id: 'speed',  icon: '⚡', name: 'Quick Boots', blurb: 'Run faster. Deeper giants are quicker too.', max: 8, base: 25, grow: 2.45 },
  { id: 'paws',   icon: '🐾', name: 'Soft Paws',   blurb: 'Giants hear your footsteps less.',            max: 6, base: 45, grow: 2.7 },
  { id: 'luck',   icon: '🍀', name: 'Lucky Clover', blurb: 'Rarer creatures hatch more often.',          max: 6, base: 70, grow: 2.9 },
  { id: 'basket', icon: '🧺', name: 'Egg Basket',  blurb: 'Carry one more egg at a time.',               max: 2, costs: [350, 9000] },
];

// ── The nine realms ────────────────────────────────────────────────────────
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
];

// Which rarity each of a realm's five creatures is. Every realm is a step
// rarer than the one above it; the Starcore ends on the one Secret.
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
  realm.creatures.forEach((c, s) => {
    c.realm = r;
    c.slot = s;
    c.rarity = SLOTS[r][s];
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

export const earnOf = (c, shiny) => RARITIES[c.rarity].earn * (shiny ? 3 : 1);
