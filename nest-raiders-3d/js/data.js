// Everything the game knows that is not code: rarities, the two worlds, the
// eighteen realms, and the six animals that live in each realm.

export const RARITIES = [
  { id: 'common',    name: 'Common',    color: '#c9d3d9', earn: 3 },
  { id: 'uncommon',  name: 'Uncommon',  color: '#5fd17e', earn: 8 },
  { id: 'rare',      name: 'Rare',      color: '#4fa8ff', earn: 20 },
  { id: 'epic',      name: 'Epic',      color: '#b77bff', earn: 50 },
  { id: 'legendary', name: 'Legendary', color: '#ffbf2e', earn: 130 },
];

export const WORLDS = [
  { name: 'The Wildlands',   blurb: 'Meadows, forests, deserts and a volcano.' },
  { name: 'The Far Reaches', blurb: 'Caverns, clouds, candy, and out into space.' },
];

// Every realm has six animals in this rarity order.
const SLOT_RARITY = [0, 0, 1, 2, 3, 4];

export const MAX_SPEED = 50;

// Fields:
//  req       speed level needed to walk through the gate into this realm
//  ground    two ground colours, blended with noise
//  sky       [top, horizon]
//  night     darker light, stars
//  gravity   1 is normal; space realms are floatier
//  props     [kind, count] — see props.js
//  decor     small instanced scatter: [kind, count, colours]
//  giant     how the realm's guardians look
//  animals   six species, rarity order C C U R E L
export const REALMS = [
  // ───────────── World 1 · The Wildlands ─────────────
  {
    id: 'meadow', name: 'Clover Meadow', world: 0, req: 1,
    ground: ['#86d26b', '#6dbf56'], sky: ['#62bdfc', '#e2f5ff'], fog: '#d4efff',
    hills: 1.4, props: [['roundTree', 34], ['bush', 22], ['rock', 10], ['log', 4]],
    border: 'roundTree',
    decor: [['flower', 240, ['#ff7aa8', '#ffe066', '#ffffff', '#b98bff']], ['tuft', 260, ['#5aae47']]],
    giant: { skin: '#f0b98d', top: '#4f8d3b', bottom: '#7a5432', hair: '#8a5a2b', hat: 'straw' },
    animals: [
      { n: 'Clover Bunny', k: 'quad', c: ['#ffffff', '#9be07a'], ears: 'long', tail: 'puff', size: 0.75 },
      { n: 'Buzzy Bee', k: 'bug', c: ['#ffd23f', '#2b2b2b'], stripes: true, wings: true, size: 0.6 },
      { n: 'Daisy Lamb', k: 'quad', c: ['#fbf6ee', '#3b3030'], ears: 'round', fluffy: true, tail: 'puff' },
      { n: 'Honey Fox', k: 'quad', c: ['#ff9a3c', '#fff1de'], ears: 'pointy', tail: 'bushy', snout: true },
      { n: 'Petal Owl', k: 'bird', c: ['#ff9ec7', '#fff3f8'], crest: true, size: 0.9 },
      { n: 'Sunhorn Unicorn', k: 'quad', c: ['#ffffff', '#ffcf3f'], horn: 'uni', mane: true, tail: 'long', legs: 'long', size: 1.15 },
    ],
  },
  {
    id: 'pinewood', name: 'Pinewood Forest', world: 0, req: 3,
    ground: ['#5ca657', '#4a8f48'], sky: ['#7dbde3', '#e3f3f7'], fog: '#c6e2dc',
    hills: 1.8, props: [['pine', 60], ['rock', 14], ['log', 8], ['stump', 8]],
    border: 'pine',
    decor: [['mushroom', 70, ['#e2483d', '#f3d6a0']], ['tuft', 280, ['#3e7f3a']]],
    giant: { skin: '#d9a27a', top: '#b0342f', bottom: '#2e4a6b', hair: '#5a3a22', hat: 'beanie', beard: true },
    animals: [
      { n: 'Acorn Squirrel', k: 'quad', c: ['#a8673a', '#f2dcc0'], ears: 'round', tail: 'bushy', size: 0.7 },
      { n: 'Pine Beetle', k: 'bug', c: ['#2f6b3a', '#173d20'], size: 0.6 },
      { n: 'Moss Hedgehog', k: 'quad', c: ['#7a9a4a', '#e8d6b8'], spikes: true, legs: 'short', size: 0.75 },
      { n: 'Timber Wolf', k: 'quad', c: ['#8a8f99', '#e9ecf0'], ears: 'pointy', tail: 'bushy', snout: true, legs: 'long' },
      { n: 'Mossback Bear', k: 'quad', c: ['#6b4a32', '#7fae55'], ears: 'round', size: 1.25, snout: true },
      { n: 'Elder Stag', k: 'quad', c: ['#b07a46', '#fff6e6'], horn: 'antlers', legs: 'long', tail: 'short', size: 1.2 },
    ],
  },
  {
    id: 'mushroom', name: 'Mushroom Hollow', world: 0, req: 5,
    ground: ['#8ec46d', '#76ad5a'], sky: ['#ffb38a', '#ffeedd'], fog: '#ffdcc4',
    hills: 1.6, props: [['bigMushroom', 42], ['rock', 8], ['bush', 12]],
    border: 'bigMushroom',
    decor: [['mushroom', 160, ['#e2483d', '#4f8cff', '#ffb02e']], ['tuft', 160, ['#5f9a46']]],
    giant: { skin: '#b9c98a', top: '#7d4b2a', bottom: '#4a3b2a', hair: '#4b5a2a', hat: 'mushroom' },
    animals: [
      { n: 'Cap Slime', k: 'blob', c: ['#ffe6c4', '#ff4a3d'], cap: true, size: 0.7 },
      { n: 'Truffle Mole', k: 'quad', c: ['#5a4636', '#f0a7b0'], ears: 'none', legs: 'short', snout: true, size: 0.7 },
      { n: 'Glow Moth', k: 'bug', c: ['#d9c6ff', '#8a6fe0'], wings: true, glow: '#cdb8ff', size: 0.6 },
      { n: 'Puffball Frog', k: 'frog', c: ['#f2a03d', '#fff0c8'], size: 0.8 },
      { n: 'Fungal Fawn', k: 'quad', c: ['#d79a62', '#ffffff'], ears: 'long', cap: true, legs: 'long', spots: true },
      { n: 'Spore Dragon', k: 'dragon', c: ['#4e9bff', '#ffe066'], glow: '#9ad0ff', size: 1.2 },
    ],
  },
  {
    id: 'dunes', name: 'Sunbaked Dunes', world: 0, req: 8,
    ground: ['#f2d58f', '#e6c06e'], sky: ['#6ec0f2', '#fff3d6'], fog: '#ffedcf',
    hills: 2.4, props: [['cactus', 34], ['sandRock', 18], ['bones', 5]],
    border: 'sandRock',
    decor: [['pebble', 120, ['#d9a866', '#c99150']], ['tuft', 50, ['#b9b05a']]],
    giant: { skin: '#c98d5e', top: '#f4efe0', bottom: '#c9a46a', hair: '#2a1f1a', hat: 'turban' },
    animals: [
      { n: 'Dune Mouse', k: 'quad', c: ['#e8c48a', '#ffe8d0'], ears: 'round', tail: 'long', legs: 'short', size: 0.6 },
      { n: 'Sand Scarab', k: 'bug', c: ['#3fb6a0', '#c9a14a'], size: 0.6 },
      { n: 'Humpy Camel', k: 'quad', c: ['#d6a565', '#f5e2c0'], hump: true, legs: 'long', ears: 'round', size: 1.1 },
      { n: 'Sun Lizard', k: 'quad', c: ['#f08a3a', '#ffd23f'], lizard: true, legs: 'short', tail: 'long' },
      { n: 'Mirage Fennec', k: 'quad', c: ['#f4cf95', '#ffffff'], ears: 'huge', tail: 'bushy', snout: true },
      { n: 'Golden Sphinx', k: 'quad', c: ['#e9b949', '#3a6fd0'], mane: true, crown: true, tail: 'long', glow: '#ffe28a', size: 1.2 },
    ],
  },
  {
    id: 'canyon', name: 'Rustrock Canyon', world: 0, req: 10,
    ground: ['#d9844f', '#c46f42'], sky: ['#8fcaf0', '#ffe5c8'], fog: '#f2cfac',
    hills: 2.0, props: [['mesa', 18], ['rock', 26], ['deadBush', 26]],
    border: 'mesa',
    decor: [['pebble', 140, ['#a65a32', '#8f4c2a']], ['tuft', 60, ['#a39a4a']]],
    giant: { skin: '#a5714f', top: '#5d7f9e', bottom: '#4a3a2e', hair: '#3a2a1e', hat: 'cowboy' },
    animals: [
      { n: 'Pebble Armadillo', k: 'quad', c: ['#a8907a', '#e8d2bc'], shell: true, legs: 'short', ears: 'round', size: 0.7 },
      { n: 'Canyon Crow', k: 'bird', c: ['#2e2f3a', '#ffb02e'], size: 0.7 },
      { n: 'Tumble Goat', k: 'quad', c: ['#e9e2d6', '#7a6a5a'], horn: 'ram', ears: 'pointy' },
      { n: 'Coil Rattler', k: 'snake', c: ['#c9a05a', '#6a4a2a'], stripes: true },
      { n: 'Thunder Bison', k: 'quad', c: ['#6a4630', '#3a2a20'], horn: 'short', hump: true, mane: true, size: 1.25 },
      { n: 'Thunderbird', k: 'bird', c: ['#3c6fff', '#ffe23f'], crest: true, glow: '#9fc2ff', size: 1.25 },
    ],
  },
  {
    id: 'marsh', name: 'Misty Marsh', world: 0, req: 13,
    ground: ['#6f8a4f', '#5c7642'], sky: ['#9fbab0', '#e2ece4'], fog: '#b5cbbe', fogNear: 25,
    hills: 1.0, props: [['deadTree', 26], ['pond', 9], ['rock', 8], ['stump', 8]],
    border: 'deadTree',
    decor: [['reed', 220, ['#7d8f4a', '#9aa85a']], ['tuft', 120, ['#4f6a38']]],
    giant: { skin: '#86a37a', top: '#5b4a6e', bottom: '#3c3a2e', hair: '#3e5a2e', hat: 'none', beard: true },
    animals: [
      { n: 'Lily Frog', k: 'frog', c: ['#5cc45a', '#f8ffc8'], size: 0.7 },
      { n: 'Marsh Duck', k: 'bird', c: ['#8a6a4a', '#2f9a5a'], beak: '#ffb02e', size: 0.75 },
      { n: 'Mud Newt', k: 'quad', c: ['#c06a4a', '#ffcf6a'], lizard: true, legs: 'short', tail: 'long', spots: true, size: 0.8 },
      { n: 'Bog Turtle', k: 'quad', c: ['#6a8a4a', '#3d5a2a'], shell: true, legs: 'short', ears: 'none' },
      { n: 'Swamp Croc', k: 'quad', c: ['#4f7a3a', '#c9d98a'], lizard: true, snout: true, legs: 'short', tail: 'long', size: 1.2 },
      { n: 'Mist Wyrm', k: 'snake', c: ['#b8f0e0', '#5ab8a0'], horn: 'short', glow: '#c8fff0', size: 1.3 },
    ],
  },
  {
    id: 'tundra', name: 'Frostpeak Tundra', world: 0, req: 15,
    ground: ['#eef6fb', '#d8e7f1'], sky: ['#94c4ec', '#f0f8ff'], fog: '#e4f1fb',
    hills: 2.2, props: [['snowPine', 46], ['iceRock', 20], ['snowman', 3]],
    border: 'snowPine',
    decor: [['pebble', 80, ['#bcd6ea', '#ffffff']], ['tuft', 40, ['#9fb8a8']]],
    giant: { skin: '#bcd8ec', top: '#3f6ea8', bottom: '#e8eef2', hair: '#ffffff', hat: 'fur', beard: true },
    animals: [
      { n: 'Snow Hare', k: 'quad', c: ['#ffffff', '#ffc8d8'], ears: 'long', tail: 'puff', size: 0.7 },
      { n: 'Penguin Chick', k: 'bird', c: ['#2e3440', '#ffffff'], upright: true, beak: '#ffb02e', size: 0.75 },
      { n: 'Arctic Fox', k: 'quad', c: ['#f4f8fb', '#cfe0ee'], ears: 'pointy', tail: 'bushy', snout: true },
      { n: 'Frost Owl', k: 'bird', c: ['#eaf4ff', '#7fa8d8'], crest: true },
      { n: 'Woolly Mammoth', k: 'quad', c: ['#8a5a3a', '#f4ecd8'], horn: 'tusks', trunk: true, fluffy: true, ears: 'round', size: 1.4 },
      { n: 'Aurora Reindeer', k: 'quad', c: ['#a8e6ff', '#c58bff'], horn: 'antlers', legs: 'long', glow: '#b8f5ff', size: 1.2 },
    ],
  },
  {
    id: 'lagoon', name: 'Coral Lagoon', world: 0, req: 18,
    ground: ['#f6e3a8', '#eed58e'], sky: ['#4cc3f6', '#e6fbff'], fog: '#d4f5ff',
    hills: 1.2, props: [['palm', 30], ['rock', 12], ['coral', 16], ['pond', 4]],
    border: 'palm',
    decor: [['shell', 90, ['#ffb3c7', '#ffffff', '#ffd08a']], ['tuft', 50, ['#8fc45a']]],
    giant: { skin: '#e0a07a', top: '#ff7a59', bottom: '#3aa0c9', hair: '#2a1a12', hat: 'sunhat' },
    animals: [
      { n: 'Sandy Crab', k: 'bug', c: ['#ff6a4a', '#ffd0b0'], claws: true, size: 0.6 },
      { n: 'Puffer Fish', k: 'fish', c: ['#ffd23f', '#ffffff'], spikes: true, round: true, size: 0.7 },
      { n: 'Sea Turtle', k: 'quad', c: ['#5ab89a', '#2f7a6a'], shell: true, legs: 'short', ears: 'none' },
      { n: 'Flamingo', k: 'bird', c: ['#ff8fb8', '#2a2a2a'], legs: 'long', beak: '#2a2a2a', upright: true },
      { n: 'Manta Ray', k: 'fish', c: ['#3a5a8a', '#e8f0ff'], flat: true, size: 1.2 },
      { n: 'Tidal Narwhal', k: 'fish', c: ['#9ad6ff', '#ffffff'], horn: 'uni', glow: '#b8ecff', size: 1.3 },
    ],
  },
  {
    id: 'volcano', name: 'Ember Volcano', world: 0, req: 20,
    ground: ['#4d3f3b', '#3a302e'], sky: ['#4a1f22', '#d65f36'], fog: '#6e3526', night: true,
    hills: 2.2, props: [['lavaRock', 28], ['lavaPool', 12], ['charTree', 10]],
    border: 'lavaRock',
    decor: [['pebble', 140, ['#2a2220', '#5a3a2a']], ['ember', 60, ['#ff7a2a']]],
    giant: { skin: '#7a4a3a', top: '#2d2a2a', bottom: '#1f1c1c', hair: '#ff6a2a', hat: 'horns', glowEyes: true },
    animals: [
      { n: 'Magma Slime', k: 'blob', c: ['#ff5a1f', '#ffd23f'], glow: '#ff8a3a', size: 0.7 },
      { n: 'Cinder Lizard', k: 'quad', c: ['#3a2a2a', '#ff7a2a'], lizard: true, legs: 'short', tail: 'long', spots: true },
      { n: 'Ash Bat', k: 'bird', c: ['#4a4048', '#ff9a5a'], bat: true, size: 0.7 },
      { n: 'Lava Hound', k: 'quad', c: ['#2e2424', '#ff6a1f'], ears: 'pointy', tail: 'long', snout: true, glow: '#ff7a2a' },
      { n: 'Obsidian Golem', k: 'bot', c: ['#2a2430', '#ff6a1f'], rocky: true, size: 1.2 },
      { n: 'Ember Phoenix', k: 'bird', c: ['#ff4a1f', '#ffd23f'], crest: true, tail: 'long', glow: '#ffb23f', size: 1.3 },
    ],
  },

  // ───────────── World 2 · The Far Reaches ─────────────
  {
    id: 'crystal', name: 'Crystal Caverns', world: 1, req: 23,
    ground: ['#3f416a', '#33355a'], sky: ['#141633', '#3b2f6a'], fog: '#2a2850', night: true,
    hills: 1.6, props: [['crystal', 46], ['rock', 20], ['glowShroom', 16]],
    border: 'crystal',
    decor: [['pebble', 120, ['#5a5c8a', '#2a2c4a']], ['gem', 80, ['#6af0ff', '#ff7af0', '#b8a0ff']]],
    giant: { skin: '#9ba3c9', top: '#4a3f7a', bottom: '#2c2a48', hair: '#6af0ff', hat: 'crystal' },
    animals: [
      { n: 'Gem Beetle', k: 'bug', c: ['#2fd0c0', '#1a5a6a'], glow: '#6af0ff', size: 0.6 },
      { n: 'Cave Bat', k: 'bird', c: ['#5a4a7a', '#ffb8e0'], bat: true, size: 0.65 },
      { n: 'Quartz Mole', k: 'quad', c: ['#c8b8e8', '#ff8ad0'], ears: 'none', legs: 'short', snout: true, spikes: true },
      { n: 'Prism Slime', k: 'blob', c: ['#a8f0ff', '#ff9af0'], clear: true, glow: '#b8f8ff' },
      { n: 'Crystal Lynx', k: 'quad', c: ['#b8c8ff', '#6a7ad8'], ears: 'pointy', tail: 'short', legs: 'long', glow: '#c8d8ff' },
      { n: 'Geode Drake', k: 'dragon', c: ['#7a4ad8', '#6af0ff'], glow: '#b89aff', size: 1.3 },
    ],
  },
  {
    id: 'clouds', name: 'Cloudtop Kingdom', world: 1, req: 25,
    ground: ['#f6f8ff', '#e2e8ff'], sky: ['#86bcff', '#ffffff'], fog: '#eef3ff',
    hills: 1.8, props: [['cloudPuff', 36], ['column', 14], ['rainbow', 2]],
    border: 'cloudPuff',
    decor: [['puff', 120, ['#ffffff', '#eef2ff']], ['flower', 60, ['#ffe066', '#ffb3d9']]],
    giant: { skin: '#f5d6b8', top: '#ffffff', bottom: '#c9d6ff', hair: '#ffe28a', hat: 'halo' },
    animals: [
      { n: 'Puff Sheep', k: 'quad', c: ['#ffffff', '#8aa0d8'], fluffy: true, ears: 'round', size: 0.85 },
      { n: 'Breeze Finch', k: 'bird', c: ['#8fd6ff', '#ffffff'], size: 0.6 },
      { n: 'Cumulus Cat', k: 'quad', c: ['#f0f4ff', '#ffb8d8'], ears: 'pointy', tail: 'long', fluffy: true },
      { n: 'Pegasus Foal', k: 'quad', c: ['#ffffff', '#ffd6f0'], wings: true, mane: true, legs: 'long', tail: 'long' },
      { n: 'Sky Whale', k: 'fish', c: ['#7aa8ff', '#f0f6ff'], size: 1.5 },
      { n: 'Storm Griffin', k: 'dragon', c: ['#f0e0b0', '#ffffff'], beak: '#ffb02e', glow: '#fff3b8', size: 1.3 },
    ],
  },
  {
    id: 'candy', name: 'Sugarfrost Hills', world: 1, req: 28,
    ground: ['#ffc6de', '#ffb0d0'], sky: ['#ffc8ec', '#fff4fb'], fog: '#ffe4f2',
    hills: 2.0, props: [['lollipop', 26], ['candyCane', 18], ['gumdrop', 28]],
    border: 'gumdrop',
    decor: [['sprinkle', 260, ['#ff4a8a', '#4ad0ff', '#ffe23f', '#7aff8a', '#ffffff']]],
    giant: { skin: '#f7c9a5', top: '#ff8ab8', bottom: '#8bd3ff', hair: '#a85a3a', hat: 'chef' },
    animals: [
      { n: 'Gummy Bear', k: 'quad', c: ['#ff4a5a', '#ffd0d8'], ears: 'round', clear: true, size: 0.75 },
      { n: 'Jelly Slime', k: 'blob', c: ['#7aff8a', '#ffffff'], clear: true },
      { n: 'Cupcake Kitty', k: 'quad', c: ['#ffd6a8', '#ff7ab8'], ears: 'pointy', cap: true, tail: 'long' },
      { n: 'Licorice Snake', k: 'snake', c: ['#2a2a2a', '#ff3a5a'], stripes: true },
      { n: 'Marshmallow Yak', k: 'quad', c: ['#fff6f0', '#ffb8d0'], fluffy: true, horn: 'ram', size: 1.3 },
      { n: 'Candycorn Unicorn', k: 'quad', c: ['#ffffff', '#ff8ad8'], horn: 'uni', mane: true, legs: 'long', tail: 'long', glow: '#ffd0f0', size: 1.15 },
    ],
  },
  {
    id: 'gears', name: 'Gearwork Ruins', world: 1, req: 30,
    ground: ['#8f8b7a', '#7b776a'], sky: ['#c4b08f', '#f1e7d0'], fog: '#d6c9ac',
    hills: 1.4, props: [['gear', 22], ['column', 18], ['pipe', 10], ['rock', 10]],
    border: 'column',
    decor: [['bolt', 100, ['#b8a070', '#8a8a8a']], ['tuft', 80, ['#7a8a4a']]],
    giant: { skin: '#b9a089', top: '#8a5a2b', bottom: '#4a4a4a', hair: '#3a2a1a', hat: 'goggles' },
    animals: [
      { n: 'Cog Mouse', k: 'quad', c: ['#b8b8c0', '#d8a050'], ears: 'round', tail: 'long', legs: 'short', metal: true, size: 0.6 },
      { n: 'Bolt Bug', k: 'bug', c: ['#c8a050', '#5a5a5a'], metal: true, size: 0.6 },
      { n: 'Rusty Bot', k: 'bot', c: ['#c0703a', '#6af0c0'] },
      { n: 'Clockwork Owl', k: 'bird', c: ['#d8a84a', '#6a5a4a'], crest: true, metal: true },
      { n: 'Steam Rhino', k: 'quad', c: ['#7a8088', '#d8a050'], horn: 'short', metal: true, size: 1.3 },
      { n: 'Brass Dragon', k: 'dragon', c: ['#e0b04a', '#8a5a2a'], metal: true, glow: '#ffd88a', size: 1.3 },
    ],
  },
  {
    id: 'bamboo', name: 'Bamboo Peaks', world: 1, req: 33,
    ground: ['#9fd06c', '#88bd5a'], sky: ['#a2d8f0', '#f3fbef'], fog: '#dbeee2',
    hills: 2.4, props: [['bamboo', 44], ['cherry', 16], ['rock', 14], ['lanternPost', 6]],
    border: 'bamboo',
    decor: [['petal', 160, ['#ffc0d8', '#ffffff']], ['tuft', 160, ['#5f9a3a']]],
    giant: { skin: '#e8c29c', top: '#c0392b', bottom: '#2c3e50', hair: '#1a1a1a', hat: 'conical' },
    animals: [
      { n: 'Red Panda', k: 'quad', c: ['#c8552a', '#ffffff'], ears: 'round', tail: 'bushy', stripes: true, size: 0.75 },
      { n: 'Koi Fish', k: 'fish', c: ['#ffffff', '#ff6a2a'], spots: true, size: 0.7 },
      { n: 'Paper Crane', k: 'bird', c: ['#ffffff', '#e23a3a'], legs: 'long', crest: true, upright: true },
      { n: 'Bamboo Panda', k: 'quad', c: ['#ffffff', '#2a2a2a'], ears: 'round', size: 1.1 },
      { n: 'Spirit Tiger', k: 'quad', c: ['#ff9a3a', '#2a2a2a'], ears: 'round', stripes: true, tail: 'long', legs: 'long', size: 1.2 },
      { n: 'Jade Serpent', k: 'snake', c: ['#3ad08a', '#ffe23f'], horn: 'antlers', mane: true, glow: '#8affc8', size: 1.4 },
    ],
  },
  {
    id: 'lantern', name: 'Lantern Grove', world: 1, req: 35,
    ground: ['#30503c', '#284434'], sky: ['#0d1330', '#2a2a5c'], fog: '#1c2640', night: true,
    hills: 1.6, props: [['nightTree', 30], ['lanternPost', 22], ['glowShroom', 18]],
    border: 'nightTree',
    decor: [['tuft', 200, ['#2a5a3a']], ['firefly', 80, ['#fff38a']]],
    giant: { skin: '#9fa8c9', top: '#2c2a48', bottom: '#1f1d33', hair: '#d8d8ff', hat: 'nightcap' },
    animals: [
      { n: 'Firefly', k: 'bug', c: ['#3a3a2a', '#fff38a'], wings: true, glow: '#fff38a', size: 0.55 },
      { n: 'Dusk Moth', k: 'bug', c: ['#8a6ab8', '#ffd8a0'], wings: true, size: 0.65 },
      { n: 'Lantern Toad', k: 'frog', c: ['#4a6ab8', '#ffd25a'], glow: '#ffd25a' },
      { n: 'Moon Owl', k: 'bird', c: ['#5a5a8a', '#e8e8ff'], crest: true },
      { n: 'Shadow Panther', k: 'quad', c: ['#2a2840', '#8a7aff'], ears: 'round', tail: 'long', legs: 'long', size: 1.15 },
      { n: 'Ninetail Fox', k: 'quad', c: ['#fff6e0', '#8adfff'], ears: 'pointy', tail: 'nine', snout: true, glow: '#c8f2ff', size: 1.15 },
    ],
  },
  {
    id: 'moon', name: 'Moonrise Base', world: 1, req: 38,
    ground: ['#bcbfc7', '#a4a7af'], sky: ['#04050d', '#161a3a'], fog: '#10142a', night: true, space: true, gravity: 0.45,
    hills: 1.2, props: [['crater', 22], ['moonRock', 26], ['antenna', 4], ['dome', 3]],
    border: 'moonRock',
    decor: [['pebble', 160, ['#8a8d95', '#d0d3da']]],
    giant: { skin: '#e8ecf2', top: '#e8ecf2', bottom: '#c8ced8', hair: '#ffffff', hat: 'helmet' },
    animals: [
      { n: 'Moon Bunny', k: 'quad', c: ['#f4f4ff', '#c8c8ff'], ears: 'long', tail: 'puff', size: 0.7 },
      { n: 'Crater Crab', k: 'bug', c: ['#9aa0b8', '#ff8a8a'], claws: true, size: 0.6 },
      { n: 'Rover Pup', k: 'bot', c: ['#e8e8f0', '#4ab0ff'], wheels: true, size: 0.8 },
      { n: 'Astro Penguin', k: 'bird', c: ['#3a4a6a', '#ffffff'], upright: true, beak: '#ffb02e', helmet: true },
      { n: 'Lunar Moth', k: 'bug', c: ['#c8ffe8', '#6ad8b0'], wings: true, glow: '#c8ffe8', size: 0.8 },
      { n: 'Moonbeam Wolf', k: 'quad', c: ['#e0e6ff', '#7a8aff'], ears: 'pointy', tail: 'bushy', snout: true, legs: 'long', glow: '#c8d0ff', size: 1.2 },
    ],
  },
  {
    id: 'nebula', name: 'Nebula Drift', world: 1, req: 40,
    ground: ['#5c427c', '#4a346a'], sky: ['#16092a', '#5c2a6c'], fog: '#2a1a40', night: true, space: true, gravity: 0.55,
    hills: 1.8, props: [['asteroid', 26], ['crystal', 20], ['rock', 16]],
    border: 'crystal',
    decor: [['gem', 90, ['#ff7af0', '#7af0ff', '#ffe27a']], ['pebble', 100, ['#3a2a4a', '#6a4a8a']]],
    giant: { skin: '#8f6ad1', top: '#2a1f4a', bottom: '#1a1430', hair: '#ff8af0', hat: 'antenna' },
    animals: [
      { n: 'Star Slime', k: 'blob', c: ['#ffe23f', '#ff9a3a'], glow: '#fff08a', size: 0.7 },
      { n: 'Comet Fish', k: 'fish', c: ['#7af0ff', '#ffffff'], tail: 'long', glow: '#b8f8ff', size: 0.7 },
      { n: 'Meteor Mite', k: 'bug', c: ['#6a4a3a', '#ff7a3a'], rocky: true, size: 0.6 },
      { n: 'Nebula Jelly', k: 'blob', c: ['#ff8af0', '#8a7aff'], clear: true, tentacles: true, glow: '#ffb8f8' },
      { n: 'Void Ray', k: 'fish', c: ['#2a1a4a', '#ff4af0'], flat: true, glow: '#ff8af8', size: 1.3 },
      { n: 'Cosmic Whale', k: 'fish', c: ['#3a2a8a', '#ffe8ff'], spots: true, glow: '#c8b8ff', size: 1.7 },
    ],
  },
  {
    id: 'station', name: 'Star Station', world: 1, req: 43,
    ground: ['#9aa3ad', '#8a939d'], sky: ['#04050d', '#0f1a36'], fog: '#0c1426', night: true, space: true, gravity: 0.6,
    hills: 0, tiles: true, props: [['crate', 26], ['console', 12], ['pipe', 12], ['lightPillar', 14]],
    border: 'crate',
    decor: [['bolt', 120, ['#6a7480', '#c8d0d8']]],
    giant: { skin: '#7d8c99', top: '#3a4f66', bottom: '#2a3644', hair: '#4af0ff', hat: 'visor', glowEyes: true },
    animals: [
      { n: 'Beep Bot', k: 'bot', c: ['#e8eef4', '#4af0a0'], size: 0.7 },
      { n: 'Goo Alien', k: 'blob', c: ['#7aff5a', '#2a5a2a'], antenna: true },
      { n: 'Laser Cat', k: 'quad', c: ['#5a6a8a', '#ff3a6a'], ears: 'pointy', tail: 'long', metal: true },
      { n: 'Satellite Bird', k: 'bird', c: ['#c8d0d8', '#4ab0ff'], metal: true, crest: true },
      { n: 'Mecha Rex', k: 'quad', c: ['#4a5a6a', '#ffb02e'], lizard: true, legs: 'long', tail: 'long', snout: true, metal: true, size: 1.4 },
      { n: 'Galaxy Dragon', k: 'dragon', c: ['#2a1a6a', '#ff8af0'], glow: '#d0a8ff', spots: true, size: 1.4 },
    ],
  },
];

// Flatten the animals into species with stable ids.
export const SPECIES = [];
REALMS.forEach((realm, ri) => {
  realm.index = ri;
  realm.animals = realm.animals.map((a, slot) => {
    const sp = {
      ...a,
      id: `${realm.id}-${slot}`,
      name: a.n,
      realm: ri,
      slot,
      rarity: SLOT_RARITY[slot],
    };
    SPECIES.push(sp);
    return sp;
  });
});

export const speciesById = Object.fromEntries(SPECIES.map((s) => [s.id, s]));
