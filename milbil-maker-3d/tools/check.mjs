// Checks that every milbil the page can make will print.
//
//   node milbil-maker-3d/tools/check.mjs            check them all
//   node milbil-maker-3d/tools/check.mjs --out DIR  also write Greta's five and friends there, as 3MF and STL
//
// For each one: it is a single watertight piece, flat on the bed, with nothing
// overhanging; its colours fill it exactly without overlapping; and it stands
// on flat feet with its weight over them.

import fs from 'node:fs';
import path from 'node:path';
import Module from '../vendor/manifold.js';
import { useManifold, makeMilbil } from '../js/model.js';
import { PARTS, CAST, PLAIN } from '../js/data.js';
import { stl, threeMF } from '../js/files.js';

const wasm = await Module(); wasm.setup(); useManifold(wasm);

function faults(r){
  const bad = [], { positions: P, indices: I } = r.solid;
  if (r.solid.pieces !== 1) bad.push(`${r.solid.pieces} pieces`);
  const sum = r.parts.reduce((a, p) => a + p.volume, 0);
  if (Math.abs(sum - r.solid.volume) > .5) bad.push(`colours are ${(sum - r.solid.volume).toFixed(1)} mm³ out`);
  for (const m of [r.solid, ...r.parts]){       // every edge used once each way
    const edges = new Map();
    for (let t = 0; t < m.indices.length; t += 3) for (let k = 0; k < 3; k++){
      const a = m.indices[t + k], b = m.indices[t + (k + 1) % 3];
      edges.set(`${a},${b}`, (edges.get(`${a},${b}`) || 0) + 1);
    }
    for (const e of edges.keys()) if (!edges.has(e.split(',').reverse().join())) { bad.push(`${m.hex || 'solid'} has a hole in it`); break; }
  }
  let low = Infinity, over = 0, bed = 0, feet = 0, heel = Infinity, toe = -Infinity, vol = 0, cz = 0, cy = 0;
  for (let i = 2; i < P.length; i += 3) low = Math.min(low, P[i]);
  for (let t = 0; t < I.length; t += 3){
    const [a, b, c] = [0, 1, 2].map(k => [...P.subarray(I[t + k] * 3, I[t + k] * 3 + 3)]);
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...nn);
    const v = (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    vol += v; cz += v * (a[2] + b[2] + c[2]) / 4; cy += v * (a[1] + b[1] + c[1]) / 4;
    if (l < 1e-9) continue;
    const top = Math.max(a[2], b[2], c[2]);
    if (nn[2] / l < -.75){ if (top < .05) bed += l / 2; else over += l / 2; }
    if (nn[1] / l < -.99 && Math.max(a[1], b[1], c[1]) < .05){ feet += l / 2; for (const q of [a, b, c]){ heel = Math.min(heel, q[2]); toe = Math.max(toe, q[2]); } }
  }
  cz /= vol; cy /= vol;
  if (Math.abs(low) > 1e-3) bad.push(`starts at ${low.toFixed(2)} mm`);
  if (over > 1) bad.push(`${over.toFixed(1)} mm² overhangs`);
  if (bed < 800) bad.push(`only ${bed.toFixed(0)} mm² on the bed`);
  const lean = Math.atan2(Math.min(cz - heel, toe - cz), cy) * 180 / Math.PI;
  if (!(feet > 20)) bad.push(`feet aren't flat (${feet.toFixed(0)} mm²)`);
  if (!(lean > 6)) bad.push(`tips over at ${lean.toFixed(1)}°`);
  return { bad, lean };
}

const looks = [...CAST.map(c => [c.name, c.look])];
for (const part of PARTS) for (const [id, name] of part.kinds) looks.push([`${part.name}: ${name}`, { ...PLAIN, [part.id]: id }]);
// Things that sit close together.
const all = (id) => PARTS.find(p => p.id === id).kinds.map(k => k[0]);
for (const hat of all('hat')) for (const hold of all('hold')) looks.push([`${hat} + ${hold}`, { ...PLAIN, hat, hold, extra: 'bow' }]);
for (const extra of all('extra')) for (const eyes of all('eyes')) looks.push([`${extra} + ${eyes}`, { ...PLAIN, extra, eyes, legs: 'ghost', badge: 'apron', hat: 'straw' }]);

let wrong = 0, steadiest = 90;
for (const [name, look] of looks) for (const opts of [{}, { keyring: true, through: true, spools: 0, scale: .7 }]){
  const { bad, lean } = faults(makeMilbil(look, opts));
  steadiest = Math.min(steadiest, lean);
  if (bad.length){ wrong++; console.log(`✗ ${name}${opts.keyring ? ' (keyring)' : ''}: ${bad.join('; ')}`); }
}
console.log(`${looks.length * 2} milbils checked, ${wrong} with something wrong. The wobbliest leans ${steadiest.toFixed(1)}° before it tips.`);

const out = process.argv[process.argv.indexOf('--out') + 1];
if (process.argv.includes('--out')){
  fs.mkdirSync(out, { recursive: true });
  for (const c of CAST){
    const r = makeMilbil(c.look);
    fs.writeFileSync(path.join(out, `milbil-${c.id}.3mf`), await threeMF(r.parts, c.name));
    fs.writeFileSync(path.join(out, `milbil-${c.id}.stl`), stl(r.solid, c.name));
  }
}
process.exit(wrong ? 1 : 0);
