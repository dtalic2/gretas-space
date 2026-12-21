// Every creature in the game as a 3D-printable STL, from the command line.
//
// It runs in JavaScriptCore's shell, which every Mac has, so nothing needs
// installing. From the egg-deeps-3d folder:
//
//   JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
//   OUT=~/Desktop/egg-deeps-stls
//   $JSC -m tools/make-stls.mjs -- --dirs "$OUT" | while read -r d; do mkdir -p "$d"; done
//   $JSC -m tools/make-stls.mjs -- "$OUT" 60
//
// The first line lists the folders to make (jsc can write files but can't
// make folders). The second writes one STL per creature, laid out like the
// zips from print.html:
//
//   OUT/hollow/01-sunny-shelf/bunbun.stl … OUT/sunken/09-the-sunken-crown/…
//
// Arguments, in any order after the `--`:
//   a folder     where to write (needed)
//   a number     height in mm, base included (default 60)
//   --no-base    no round base or post
//   --max-width  widest a figure may be, in mm (default 1.5 × height, like
//                print.html); wide ones such as the crabs and rays come out
//                shorter. 0 turns it off.
//   --res 0.4    voxel size in mm (smaller is finer and slower)
//   --only a,b   just these creature ids
//   --dirs       only print the folders that will be needed
//
// It builds each creature exactly as the figurines page does (makeCreature,
// phase 0, animateCreature(m, 0.3, 0)) and goes through whatever is in
// CREATURES, so new creatures are picked up without changing anything here.

const args = globalThis.arguments || globalThis.scriptArgs || [];
let out = '', height = 60, base = true, res, only = null, dirsOnly = false, maxWidth = null;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--no-base') base = false;
  else if (a === '--base') base = true;
  else if (a === '--res') res = Number(args[++i]);
  else if (a === '--max-width') maxWidth = Number(args[++i]);
  else if (a === '--only') only = new Set(String(args[++i]).split(','));
  else if (a === '--dirs') dirsOnly = true;
  else if (/^\d+(\.\d+)?$/.test(a)) height = Number(a);
  else out = a.replace(/\/+$/, '');
}
if (!out) {
  print('Say which folder to write to, for example:\n  jsc -m tools/make-stls.mjs -- ~/Desktop/egg-deeps-stls 60');
  quit(1);
}
if (maxWidth == null) maxWidth = height * 1.5;

// creature.js and toon.js paint glow textures on a canvas, so give them a
// pretend one before they load. Nothing here is ever drawn.
const noop = () => {};
const ctx2d = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createPattern' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 0 }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : noop),
  set: (t, k, v) => { t[k] = v; return true; },
});
const fakeEl = () => ({ width: 300, height: 150, style: {}, getContext: () => ctx2d, addEventListener: noop, setAttribute: noop, toDataURL: () => '' });
if (!globalThis.document) globalThis.document = { createElement: fakeEl, createElementNS: (ns, n) => fakeEl(n) };
if (!globalThis.console) globalThis.console = { log: print, warn: print, error: print, info: print };

const data = await import('../js/data.js');
const { makeCreature, animateCreature } = await import('../js/creature.js');
const { creatureMesh, meshToSTL } = await import('./../js/printable.js');

const PER = data.PER_WORLD || 9;
const WORLDS = data.WORLDS || [{ id: 'hollow' }, { id: 'sunken' }];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const folderOf = (c) => {
  const r = data.REALMS[c.realm];
  const w = WORLDS[c.world ?? Math.floor(c.realm / PER)] || WORLDS[0];
  return `${out}/${w.id}/${String((c.realm % PER) + 1).padStart(2, '0')}-${slug(r.name)}`;
};
const list = data.CREATURES.filter((c) => !only || only.has(c.id));

if (dirsOnly) {
  for (const d of new Set(list.map(folderOf))) print(d);
} else {
  const t0 = Date.now();
  let worst = 0, n = 0;
  for (const c of list) {
    const m = makeCreature(c);
    m.userData.phase = 0;
    animateCreature(m, 0.3, 0);
    m.updateMatrixWorld(true);
    const ts = Date.now();
    const mesh = creatureMesh(m, { height, base, res, maxWidth });
    const stl = meshToSTL(mesh, `Egg Deeps figurine: ${c.name}`);
    const ms = Date.now() - ts;
    const file = `${folderOf(c)}/${c.id}.stl`;
    try {
      writeFile(file, new Uint8Array(stl));
    } catch (e) {
      throw new Error(`Couldn't write ${file}. Make the folders first:\n  jsc -m tools/make-stls.mjs -- --dirs "${out}" | while read -r d; do mkdir -p "$d"; done`);
    }
    worst = Math.max(worst, ms);
    n++;
    const p = mesh.info.parts;
    const extra = [p.bridged.length ? `${p.bridged.length} strut${p.bridged.length > 1 ? 's' : ''}` : '', p.dropped.length ? `dropped ${p.dropped.length} loose bit${p.dropped.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    print(`${c.id.padEnd(12)} ${String(ms).padStart(5)} ms  ${mesh.size.map((v) => v.toFixed(0)).join(' x ').padEnd(14)} mm  ${String(mesh.info.triangles).padStart(7)} tris  res ${mesh.info.res.toFixed(2)}${extra ? '  ' + extra : ''}`);
  }
  print(`${n} STLs in ${out}, ${((Date.now() - t0) / 1000).toFixed(1)} s (slowest ${worst} ms)`);
}
