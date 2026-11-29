// ---------- The worlds themselves ----------
//
// Every planet and asteroid is generated from a fixed seed, so the same rock
// always holds the same elements and nothing about the map needs saving. The
// save file only records what you have *done* to each world.
//
// Positions come straight from the clock: a body's angle is its starting phase
// plus how far round it has gone since 1970. Reloading the page puts every
// planet exactly where it would have been.

import {
  TAU, SYSTEMS, SYS_BY, ELEMENTS, BY_SYM, TIERS, POOLS, ASTEROID_TYPES, NATURAL,
  digOf, basePrice,
} from './data.js';

/** Seconds for a body 1 AU from its star to go once round. Mercury takes ~72s. */
export const ORBIT_BASE = 300;

/** AU → scene units. Squashed, or Neptune would be a speck 30× further than Earth. */
export const disp = (au) => 22 * Math.pow(Math.max(au, 0), 0.55);

export function rng(seed){
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(str){
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function pickWeighted(r, entries){
  let total = 0;
  for (const [, w] of entries) total += w;
  let x = r() * total;
  for (const [k, w] of entries){ x -= w; if (x <= 0) return k; }
  return entries[entries.length - 1][0];
}

const poolEntries = {};
for (const [k, pool] of Object.entries(POOLS)){
  poolEntries[k] = Object.entries(pool).map(([sym, w]) => [BY_SYM[sym].z, w]);
}

const wildCache = {};
/** Any element at all, weighted by how rare it is. Synthetic elements only
 *  exist further out, and get commoner the further out you are. */
function wildEntries(level){
  if (wildCache[level]) return wildCache[level];
  const out = [];
  for (const e of ELEMENTS){
    if (e.z <= NATURAL) out.push([e.z, TIERS[e.tier].wild]);
    else if (level >= e.level && level > 0) out.push([e.z, TIERS[8].wild * (level - e.level + 1)]);
  }
  return (wildCache[level] = out);
}

/** How big a deposit is. Common things come in big seams, rare ones in veins. */
function richFor(r, z){
  const t = ELEMENTS[z - 1].tier;
  if (t <= 2) return 3 + r() * 3;
  if (t <= 4) return 1.5 + r() * 2;
  return 0.6 + r() * 0.9;
}

function genDeposits(r, poolKey, count, wildChance, level){
  const out = new Map();
  for (let i = 0; i < count; i++){
    const z = r() < wildChance ? pickWeighted(r, wildEntries(level)) : pickWeighted(r, poolEntries[poolKey]);
    out.set(z, Math.max(out.get(z) || 0, richFor(r, z)));
  }
  return out;
}

function parseDeposits(str){
  const out = new Map();
  for (const m of str.matchAll(/([A-Z][a-z]?)([\d.]+)/g)) out.set(BY_SYM[m[1]].z, +m[2]);
  return out;
}

function finish(b, map){
  b.deposits = [...map].map(([z, rich]) => ({ z, rich })).sort((a, c) => ELEMENTS[a.z - 1].tier - ELEMENTS[c.z - 1].tier || c.rich - a.rich);
  refreshMining(b);
}

/** Per-astronaut digging rates. Each astronaut splits their time across the
 *  deposits by how rich they are, and digs each at that element's own speed. */
export function refreshMining(b){
  const list = b.deposits.map((d) => ({ z: d.z, rich: d.rich }));
  if (b.water > 0) list.push({ z: 0, rich: b.water });
  const total = list.reduce((a, d) => a + d.rich, 0) || 1;
  b.dig = list.map((d) => ({ z: d.z, perMin: (d.rich / total) * digOf(d.z) }));
  b.worth = b.dig.reduce((a, d) => a + d.perMin * basePrice(d.z), 0);   // 🪙/min per astronaut
}

function orbit(b, r, au, incl = 0.02){
  b.au = au;
  b.R = disp(au);
  b.period = ORBIT_BASE * Math.pow(au, 1.5);
  b.phase = r() * TAU;
  b.incl = (r() - 0.5) * incl;
  b.node = r() * TAU;
}

// ------------------------------------------------------------------ Solar System asteroids
//
// [name, AU, type, size, room, extras]
const NEA = [
  ['Apophis', 0.92, 'S', 0.16, 3],
  ['Kamoʻoalewa', 1.0, 'S', 0.11, 2, { fact: "Earth's little quasi-moon. It may be a chip knocked off our Moon." }],
  ['Bennu', 1.13, 'C', 0.15, 2, { water: 0.8, dep: 'C4 O4 H2 Mg2 Fe1.5 S1 P0.6', fact: 'A space probe scooped up dust here. It held water-bearing clay!' }],
  ['Ryugu', 1.19, 'C', 0.15, 2, { fact: 'Japan’s Hayabusa2 brought pieces of it back to Earth.' }],
  ['Phaethon', 1.27, 'C', 0.17, 3, { fact: 'The rock that makes the Geminid meteor shower every December.' }],
  ['Itokawa', 1.32, 'S', 0.12, 2, { fact: 'Shaped like a peanut. The first asteroid a probe brought dust back from.' }],
  ['Eros', 1.46, 'S', 0.22, 4, { fact: 'The first asteroid a spacecraft ever landed on.' }],
  ['Didymos', 1.64, 'S', 0.15, 3, { fact: 'NASA crashed a spacecraft into its moon to see if it could nudge it. It worked.' }],
];
const BELT = [
  ['Ceres', 2.77, 'C', 0.85, 12, { water: 3, dep: 'C4 O4 Mg3 Fe2 N2 Na2 Cl1', fact: 'The biggest thing in the belt: a dwarf planet with salty ice under its crust.' }],
  ['Vesta', 2.36, 'S', 0.7, 9, { dep: 'Si5 O5 Mg4 Fe4 Ca3 Al2 Ti1 Cr1', fact: 'Bits of Vesta have landed on Earth as meteorites.' }],
  ['Pallas', 2.77, 'C', 0.62, 8, { fact: 'Tilted so far that its orbit pokes well above the rest of the belt.' }],
  ['Hygiea', 3.14, 'C', 0.58, 8, { water: 1.2, fact: 'Almost perfectly round, so it might really be a dwarf planet.' }],
  ['Psyche', 2.92, 'M', 0.5, 6, { dep: 'Fe6 Ni5 Co2 Au1.2 Pt1 Ir0.8 Pd0.8', fact: 'A giant lump of metal, maybe the core of a planet that never finished forming.' }],
  ['Juno', 2.67, 'S', 0.4, 5], ['Eunomia', 2.64, 'S', 0.4, 5], ['Davida', 3.17, 'C', 0.42, 5],
  ['Interamnia', 3.06, 'C', 0.42, 5],
  ['Kleopatra', 2.79, 'M', 0.34, 4, { dep: 'Fe5 Ni4 Co1.5 Ag1 Pt0.6 Os0.5', fact: 'Shaped like a dog bone, with two tiny moons.' }],
  ['Lutetia', 2.43, 'M', 0.3, 4], ['Ida', 2.86, 'S', 0.3, 4, { fact: 'The first asteroid found to have its own moon, called Dactyl.' }],
  ['Gaspra', 2.21, 'S', 0.22, 3], ['Mathilde', 2.65, 'C', 0.28, 4], ['Hebe', 2.43, 'S', 0.32, 4],
  ['Iris', 2.39, 'S', 0.32, 4], ['Flora', 2.2, 'S', 0.3, 4], ['Metis', 2.39, 'S', 0.3, 4],
  ['Themis', 3.13, 'C', 0.33, 4, { water: 1.5, fact: 'Telescopes spotted water ice on its surface in 2010.' }],
  ['Cybele', 3.43, 'C', 0.36, 5], ['Euphrosyne', 3.15, 'C', 0.36, 5], ['Herculina', 2.77, 'S', 0.32, 4],
  ['Doris', 3.11, 'C', 0.3, 4], ['Bamberga', 2.68, 'C', 0.3, 4], ['Camilla', 3.48, 'C', 0.32, 4],
  ['Hermione', 3.45, 'C', 0.3, 4], ['Fortuna', 2.44, 'C', 0.28, 4], ['Thisbe', 2.77, 'C', 0.28, 4],
  ['Amphitrite', 2.55, 'S', 0.28, 4], ['Daphne', 2.76, 'C', 0.28, 4], ['Elektra', 3.12, 'C', 0.28, 4],
  ['Sylvia', 3.49, 'C', 0.32, 4], ['Eugenia', 2.72, 'C', 0.26, 3], ['Steins', 2.36, 'S', 0.14, 2],
];
// Trojans share Jupiter's orbit, 60° ahead (L4) or behind (L5).
const TROJANS = [
  ['Hektor', 'L4', 0.4, 5, { fact: 'The biggest Trojan asteroid, shaped like a lumpy dumbbell.' }],
  ['Patroclus', 'L5', 0.34, 4], ['Achilles', 'L4', 0.3, 4], ['Agamemnon', 'L4', 0.33, 4],
  ['Eurybates', 'L4', 0.24, 3, { fact: 'One of the Trojans NASA’s Lucy probe is visiting.' }],
  ['Polymele', 'L4', 0.2, 3], ['Leucus', 'L4', 0.22, 3], ['Orus', 'L4', 0.24, 3],
  ['Aeneas', 'L5', 0.3, 4], ['Anchises', 'L5', 0.28, 4], ['Priamus', 'L5', 0.28, 4], ['Menelaus', 'L4', 0.2, 3],
];

const LETTERS = 'ABCDEFGHJKLMNOPQRSTUVWXY';
function designation(r, used){
  for (;;){
    const year = 1995 + Math.floor(r() * 37);
    const s = `${year} ${LETTERS[Math.floor(r() * 24)]}${LETTERS[Math.floor(r() * 24)]}${Math.floor(r() * 120) || ''}`;
    if (!used.has(s)){ used.add(s); return s; }
  }
}

function asteroidType(r, au, region){
  const x = r();
  if (region === 'trojan') return x < 0.85 ? 'D' : 'C';
  if (region === 'nea') return x < 0.6 ? 'S' : x < 0.9 ? 'C' : 'M';
  const pS = 0.45 - 0.35 * Math.min(1, Math.max(0, (au - 2.1) / 1.2));
  return x < 0.08 ? 'M' : x < 0.08 + pS ? 'S' : 'C';
}

function roomFor(size){ return size < 0.15 ? 2 : size < 0.21 ? 3 : 4; }

function makeAsteroid(r, sys, i, name, au, type, size, room, extra = {}, level = 0){
  const b = {
    id: `${sys.id}:a${i}`, sys: sys.id, kind: 'asteroid', name, aType: type, size, cap: room,
    spin: 0.2 + r() * 1.4, shape: [0.75 + r() * 0.5, 0.65 + r() * 0.4, 0.75 + r() * 0.5],
    fact: extra.fact || null, water: 0,
  };
  orbit(b, r, au, 0.22);
  if (extra.water != null) b.water = extra.water;
  else if (r() < ASTEROID_TYPES[type].water) b.water = 0.6 + r() * 1.2;
  const map = extra.dep ? parseDeposits(extra.dep)
    : genDeposits(r, type, 2 + Math.floor(r() * 2.2), 0.18, level);
  finish(b, map);
  return b;
}

function solAsteroids(r, sys, bodies, jupiter){
  const used = new Set();
  const out = [];
  let i = 0;
  for (const [name, au, type, size, room, extra] of NEA) out.push(makeAsteroid(r, sys, i++, name, au, type, size, room, extra));
  for (let k = 0; k < 22 - NEA.length; k++){
    const au = 0.82 + r() * 0.9, size = 0.1 + r() * 0.1;
    out.push(makeAsteroid(r, sys, i++, designation(r, used), au, asteroidType(r, au, 'nea'), size, roomFor(size)));
  }
  for (const [name, au, type, size, room, extra] of BELT) out.push(makeAsteroid(r, sys, i++, name, au, type, size, room, extra));
  const generic = 938 - BELT.length;
  for (let k = 0; k < generic; k++){
    let au;
    do { au = 2.1 + r() * 1.2; } while (Math.abs(au - 2.5) < 0.025 || Math.abs(au - 2.82) < 0.02 || Math.abs(au - 2.95) < 0.02);
    const size = 0.09 + Math.pow(r(), 2) * 0.19;
    out.push(makeAsteroid(r, sys, i++, designation(r, used), au, asteroidType(r, au, 'belt'), size, roomFor(size)));
  }
  const trojan = (b, side) => {
    b.period = jupiter.period;
    b.phase = jupiter.phase + (side === 'L4' ? 1 : -1) * (Math.PI / 3) + (r() + r() + r() - 1.5) * 0.35;
    b.R = disp(b.au);
  };
  for (const [name, side, size, room, extra] of TROJANS){
    const b = makeAsteroid(r, sys, i++, name, 5.2 + (r() - 0.5) * 0.3, 'D', size, room, extra);
    trojan(b, side);
    out.push(b);
  }
  for (let k = 0; k < 40 - TROJANS.length; k++){
    const size = 0.12 + r() * 0.16;
    const b = makeAsteroid(r, sys, i++, designation(r, used), 5.2 + (r() - 0.5) * 0.3, asteroidType(r, 5.2, 'trojan'), size, roomFor(size));
    trojan(b, r() < 0.6 ? 'L4' : 'L5');
    out.push(b);
  }
  bodies.push(...out);
  return out;
}

function beltAsteroids(r, sys, bodies){
  const out = [];
  const { count, inner, outer } = sys.belt;
  for (let i = 0; i < count; i++){
    const au = inner + r() * (outer - inner);
    const x = r();
    const type = x < 0.15 ? 'M' : x < 0.45 ? 'S' : x < 0.9 ? 'C' : 'D';
    const size = 0.1 + Math.pow(r(), 2) * 0.22;
    out.push(makeAsteroid(r, sys, i, `${sys.short}-${String(i + 1).padStart(3, '0')}`, au, type, size, roomFor(size), {}, sys.exotic));
  }
  bodies.push(...out);
  return out;
}

/** Make sure every element that should exist in a system exists somewhere in
 *  it — the rarest ones on a single rock, often a far one. */
function guarantee(r, bodies, asteroids, zs){
  const present = new Set();
  for (const b of bodies) for (const d of b.deposits) present.add(d.z);
  for (const z of zs){
    if (present.has(z)) continue;
    const tier = ELEMENTS[z - 1].tier;
    let pool = asteroids;
    if (tier >= 6){
      const far = asteroids.filter((a) => a.au > 2.9);
      if (far.length) pool = far;
    }
    const b = pool[Math.floor(r() * pool.length)];
    b.deposits.push({ z, rich: richFor(r, z) });
    refreshMining(b);
    present.add(z);
  }
}

function generate(def){
  const r = rng(hash(def.id + ':alien-v1'));
  const bodies = [];
  const planets = [];
  for (const p of def.planets){
    const b = {
      id: `${def.id}:${p.key}`, sys: def.id, kind: 'planet', key: p.key, name: p.name, size: p.size,
      type: p.type, gas: !!p.gas, home: !!p.home, cap: p.gas ? 0 : (p.cap || 0), water: p.water || 0,
      ring: p.ring || null, tilt: p.tilt || 0.05 + r() * 0.3, tex: p.tex || null, atmo: p.atmo || null,
      fact: p.fact || '', spin: 0.15 + r() * 0.35,
    };
    orbit(b, r, p.au, 0.03);
    const pool = p.type === 'rocky' || p.type === 'lava' || p.type === 'ocean' || p.type === 'frozen' ? p.type : p.type;
    let map;
    if (p.deposits){
      map = parseDeposits(p.deposits);
      if (!p.home){
        // One surprise per planet, so even the famous ones are worth surveying.
        const z = pickWeighted(r, wildEntries(def.exotic));
        if (!map.has(z)) map.set(z, richFor(r, z));
      }
    } else {
      map = genDeposits(r, pool, 5 + Math.floor(r() * 3), 0.35, def.exotic);
    }
    finish(b, map);
    bodies.push(b);
    planets.push(b);
  }

  let gateway = null;
  if (def.gateway){
    gateway = { id: `${def.id}:gateway`, sys: def.id, kind: 'gateway', name: `${def.short} Gateway`, size: 0.5,
      cap: 0, water: 0, deposits: [], dig: [], worth: 0, fact: 'Your warp saucer’s landing station. Vessels launch from here.' };
    orbit(gateway, r, def.gateway, 0);
    bodies.push(gateway);
  }

  const asteroids = def.id === 'sol'
    ? solAsteroids(r, def, bodies, planets.find((p) => p.key === 'jupiter'))
    : beltAsteroids(r, def, bodies);

  if (def.id === 'sol'){
    const zs = [];
    for (let z = 1; z <= NATURAL; z++) zs.push(z);
    guarantee(r, bodies.filter((b) => !b.home), asteroids, zs);
  } else {
    guarantee(r, bodies, asteroids, ELEMENTS.filter((e) => e.level === def.exotic).map((e) => e.z));
  }

  const byId = new Map(bodies.map((b) => [b.id, b]));
  const home = def.id === 'sol' ? planets.find((p) => p.home) : gateway;
  return { def, bodies, byId, planets, asteroids, gateway, home };
}

const cache = new Map();
export function getSystem(id){
  if (!cache.has(id)) cache.set(id, generate(SYS_BY[id]));
  return cache.get(id);
}

export function bodyById(id){
  if (!id) return null;
  const sys = id.slice(0, id.indexOf(':'));
  if (!SYS_BY[sys]) return null;
  return getSystem(sys).byId.get(id) || null;
}

/** Where a body is at time `t` (seconds), in scene units. */
export function bodyPos(b, t, out){
  const a = b.phase + (t / b.period) * TAU;
  const R = b.R;
  out.x = Math.cos(a) * R;
  out.z = -Math.sin(a) * R;
  out.y = Math.sin(a - b.node) * Math.sin(b.incl) * R;
  return out;
}

export function describeBody(b){
  if (b.kind === 'asteroid') return ASTEROID_TYPES[b.aType].name;
  if (b.kind === 'gateway') return 'Warp gateway';
  if (b.home) return 'Home planet';
  return { rocky: 'Rocky planet', lava: 'Lava world', ocean: 'Ocean world', frozen: 'Frozen world',
    gas: 'Gas giant', icegiant: 'Ice giant' }[b.type] || 'Planet';
}

export { SYSTEMS };
