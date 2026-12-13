// ---------- Skins ----------
//
// Two kinds, priced very differently:
//
//  * Pattern skins change what the snake is painted with: stripes, spots,
//    checks, scales, galaxies. Same round body as everyone else. They cost
//    star coins (⭐).
//  * Weird & wonderful skins change what the snake is MADE of: a robot built
//    from metal blocks, a train of donuts, a bee, a dragon with spikes and
//    wings, a see-through floating ghost, a unicorn with a horn and a mane.
//    They cost gems (💎), which are worth far more.
//
// `price` is { stars } or { gems }; Classic Green is free.
//
// Skins are looks only. None of them changes speed, size or how bites work.
//
// `pattern` names a painter in snakeview.js. Colours are hex numbers.
//   solid    one colour, a lighter belly stripe down the middle bead
//   stripes  alternate a / b every `every` beads
//   rainbow  a hue sweep that slides down the body over time
//   fade     a → b from head to tail
//   texture  a canvas texture wrapped round each bead (spots, checks, ...)

export const SKINS = [
  // ---------------------------------------------------------------- patterns
  { id: 'classic',  name: 'Classic Green',  kind: 'pattern', price: { stars: 0 },
    pattern: 'solid',   a: 0x5ccf3c, b: 0x2f8b1e },
  { id: 'ocean',    name: 'Ocean Stripes',  kind: 'pattern', price: { stars: 15 },
    pattern: 'stripes', a: 0x2f9bef, b: 0xeaf6ff, every: 2 },
  { id: 'ladybug',  name: 'Ladybug',        kind: 'pattern', price: { stars: 30 },
    pattern: 'texture', tex: 'spots', a: 0xe5262d, b: 0x16161c },
  { id: 'checker',  name: 'Checkerboard',   kind: 'pattern', price: { stars: 45 },
    pattern: 'texture', tex: 'checker', a: 0xf4f4f4, b: 0x1d1f27 },
  { id: 'tiger',    name: 'Tiger',          kind: 'pattern', price: { stars: 65 },
    pattern: 'texture', tex: 'tiger', a: 0xff8a1f, b: 0x1c130c },
  { id: 'python',   name: 'Python',         kind: 'pattern', price: { stars: 85 },
    pattern: 'texture', tex: 'diamond', a: 0xc8a165, b: 0x5b3a1c },
  { id: 'candy',    name: 'Candy Cane',     kind: 'pattern', price: { stars: 105 },
    pattern: 'texture', tex: 'swirl', a: 0xffffff, b: 0xe8303c },
  { id: 'zebra',    name: 'Zebra',          kind: 'pattern', price: { stars: 125 },
    pattern: 'texture', tex: 'zebra', a: 0xfafafa, b: 0x111114 },
  { id: 'lava',     name: 'Lava',           kind: 'pattern', price: { stars: 155 },
    pattern: 'texture', tex: 'cracks', a: 0x2a0d08, b: 0xff6a00, glow: true },
  { id: 'galaxy',   name: 'Galaxy',         kind: 'pattern', price: { stars: 195 },
    pattern: 'texture', tex: 'stars', a: 0x1b1450, b: 0xffffff, glow: true },
  { id: 'rainbow',  name: 'Rainbow',        kind: 'pattern', price: { stars: 240 },
    pattern: 'rainbow', a: 0xff4d4d, b: 0x4d7cff },

  // ---------------------------------------------------------------- weird
  { id: 'robot',    name: 'Robot',          kind: 'shape', price: { gems: 5 },
    shape: 'robot',   a: 0xb8c2cc, b: 0xff8a1f,
    blurb: 'Built from bolted metal blocks, with a blinking antenna.' },
  { id: 'donut',    name: 'Donut Train',    kind: 'shape', price: { gems: 7 },
    shape: 'donut',   a: 0xd9a066, b: 0xff7eb6,
    blurb: 'A conga line of frosted donuts, sprinkles and all.' },
  { id: 'bee',      name: 'Bumblebee',      kind: 'shape', price: { gems: 10 },
    shape: 'bee',     a: 0xffc61a, b: 0x1d1a14,
    blurb: 'Fuzzy stripes, buzzing wings and a stinger on the end.' },
  { id: 'dragon',   name: 'Dragon',         kind: 'shape', price: { gems: 14 },
    shape: 'dragon',  a: 0x2fa84f, b: 0xffd23a,
    blurb: 'Spikes down its back, horns, flapping wings. Breathes sparks when it sprints.' },
  { id: 'ghost',    name: 'Ghost',          kind: 'shape', price: { gems: 18 },
    shape: 'ghost',   a: 0xf2f6ff, b: 0x9fb4ff,
    blurb: 'See-through, floats off the ground and fades away toward the tail. Boo.' },
  { id: 'unicorn',  name: 'Unicorn',        kind: 'shape', price: { gems: 25 },
    shape: 'unicorn', a: 0xffffff, b: 0xffb3e6,
    blurb: 'A golden horn, a rainbow mane, pastel colours and a trail of sparkles.' },
];

/** Classic Green: no price, can't be ditched. */
export const isFree = (s) => !(s.price.stars || s.price.gems);

export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// Rivals wear plain colours so a bought skin always stands out.
export const RIVAL_COLOURS = [
  [0xff6b6b, 0xc23b3b], [0xffa94d, 0xd9480f], [0xffd43b, 0xe67700], [0x94d82d, 0x5c940d],
  [0x38d9a9, 0x0ca678], [0x3bc9db, 0x0c8599], [0x4dabf7, 0x1864ab], [0x748ffc, 0x364fc7],
  [0xb197fc, 0x6741d9], [0xf783ac, 0xc2255c], [0xced4da, 0x868e96], [0xa9e34b, 0x2b8a3e],
];
