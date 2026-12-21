// Creatures as 3D prints. Every creature in the game is a heap of small
// overlapping shapes (spheres, cones, tori, flat wings), which is fine for
// drawing but no good to a slicer. This turns one into a single watertight,
// manifold solid in millimetres, Z up, facing −Y, standing on a round base,
// and writes it out as a binary STL.
//
// How: every triangle that is drawn solid (not glow sprites, not the ink
// outline shells) goes into a voxel grid as an exact distance-to-surface
// field. The solid is everything within minFeature/2 of a surface, plus
// everything a flood fill from outside can't reach, so open shells and flat
// wings come out as slabs at least minFeature thick and closed shapes come out
// filled. A round base (and a post for floaters) is merged in with a soft
// fillet, bits that float free are bridged on with a strut if they are close
// or dropped if they aren't, and marching cubes makes the surface.
//
// Plain JS on typed arrays: no DOM, no workers, so it runs on a page's main
// thread and in a bare JS shell alike.

import * as THREE from '../vendor/three.module.js';

export const PRINT_DEFAULTS = Object.freeze({
  height: 55,          // mm, the whole print including the base
  base: true,          // a round disc under the feet (and a post for floaters)
  res: 0.4,            // mm per voxel; grows past maxVoxels to stay quick
  minFeature: 1.3,     // mm: the thinnest wing, whisker or antenna in the print
  baseThickness: 3,    // mm
  baseMargin: 3,       // mm the base reaches past the feet
  fillet: 0.8,         // mm: soft join where the creature meets its base or post
  maxVoxels: 4.5e6,    // cap on the grid
  maxWidth: 0,         // mm; if > 0, shrink so no side is wider (height comes out lower)
  maxBridge: 0,        // mm; loose parts this close get a strut. 0: 11% of height
  simplify: 0.03,      // mm the surface may move when merging triangles; 0 keeps them all
  facet: 0.05,         // mm: round parts get enough sides to be this close to round; 0: as drawn
  float: undefined,    // force (true) or forbid (false) the post; default object3d.userData.float
});

const MIN_OPACITY = 0.3; // more see-through than this is glow, not body

// The big grids are kept between calls, so making a whole set of figurines
// doesn't keep asking for (and zeroing) tens of megabytes. freePrintBuffers()
// lets them go.
const pool = new Map();
function scratch(name, Type, n) {
  let b = pool.get(name);
  if (!b || b.length < n) { b = new Type(Math.ceil(n * 1.1)); pool.set(name, b); }
  return b.subarray(0, n);
}
export function freePrintBuffers() { pool.clear(); }
const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());

// ── The API ─────────────────────────────────────────────────────────────────

// A creature (any Object3D) as one closed surface. Returns
// { positions: Float32Array (xyz in mm), indices: Uint32Array,
//   size: [x, y, z] (also .x .y .z), info }.
export function creatureMesh(object3d, opts = {}) {
  const o = { ...PRINT_DEFAULTS };
  for (const k of Object.keys(opts)) if (opts[k] !== undefined) o[k] = opts[k];
  const T0 = now();
  const info = { skipped: { sprites: 0, outlines: 0, hidden: 0, faint: 0, noPrint: 0, other: 0 }, meshes: 0 };

  // Triangles in the creature's own frame: three units, Y up, front +Z.
  let src = collectTriangles(object3d, info, 0);
  if (!src.length) throw new Error('creatureMesh: nothing solid to print');
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i], y = src[i + 1], z = src[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (z < z0) z0 = z; if (z > z1) z1 = z;
  }

  const H = o.height;
  const base = !!o.base;
  const baseT = base ? o.baseThickness : 0;
  const ch = Math.max(1e-6, y1 - y0);
  const span = Math.max(ch, x1 - x0, z1 - z0);
  const ud = object3d.userData || {};
  const floating = base && (o.float !== undefined ? !!o.float : !!ud.float);
  // Floaters hover over their base on a post. Keep the gap they float at,
  // within reason: not touching, and not a tiny creature on a tall stick.
  let ground = y0;
  if (floating) ground = y0 - clamp(y0, 0.1 * span, 0.35 * span);

  let t = o.minFeature / 2;
  let s = base ? (H - baseT - t) / (y1 - ground) : (H - 2 * t) / ch;
  if (o.maxWidth > 0) {
    const w = Math.max(x1 - x0, z1 - z0) * s + 2 * t;
    if (w > o.maxWidth) s *= (o.maxWidth - 2 * t) / (w - 2 * t);
  }
  const targetH = base ? baseT + (y1 - ground) * s + t : ch * s + 2 * t;

  // Now the size is known, round things can be made as round as the print
  // can show: the game's 28-sided spheres would print with flat facets.
  if (o.facet > 0) {
    info.meshes = 0;
    for (const k of Object.keys(info.skipped)) info.skipped[k] = 0;
    src = collectTriangles(object3d, info, s, o.facet);
  }
  const ntri = src.length / 9;

  // Millimetres, Z up, front toward −Y; the top of the base at z = baseT.
  const tri = new Float64Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    tri[i] = src[i] * s;
    tri[i + 1] = -src[i + 2] * s;
    tri[i + 2] = base ? (src[i + 1] - ground) * s + baseT : (src[i + 1] - y0) * s + t;
  }

  // The base: centred under the feet (or under the middle, for floaters).
  let disc = null, post = null;
  if (base) {
    const mmW = Math.max(x1 - x0, z1 - z0) * s;
    if (floating) {
      const c = areaCentroid(tri);
      disc = { x: c[0], y: c[1], r: Math.max(0.3 * targetH, 0.22 * mmW) };
      post = { x: c[0], y: c[1], r: Math.max(2.5, 0.045 * targetH), top: 0 };
    } else {
      const fp = footprint(tri, baseT + 0.3 * ch * s);
      disc = { x: fp.x, y: fp.y, r: Math.max(fp.r + o.baseMargin, 0.28 * targetH) };
    }
    disc.edge = Math.min(1.2, baseT * 0.4);
  }

  // ── The grid ──────────────────────────────────────────────────────────────
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity, bz1 = -Infinity;
  for (let i = 0; i < tri.length; i += 3) {
    const x = tri[i], y = tri[i + 1], z = tri[i + 2];
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
    if (y < by0) by0 = y; if (y > by1) by1 = y;
    if (z > bz1) bz1 = z;
  }
  if (disc) {
    bx0 = Math.min(bx0, disc.x - disc.r); bx1 = Math.max(bx1, disc.x + disc.r);
    by0 = Math.min(by0, disc.y - disc.r); by1 = Math.max(by1, disc.y + disc.r);
  }
  const PAD = 3;
  let h = o.res, nx, ny, nz, gx, gy, gz;
  for (let tries = 0; tries < 8; tries++) {
    const m = t + o.fillet;
    gx = bx0 - m - PAD * h; gy = by0 - m - PAD * h; gz = -(PAD + 0.5) * h;
    nx = Math.ceil((bx1 - bx0 + 2 * m) / h) + 2 * PAD + 1;
    ny = Math.ceil((by1 - by0 + 2 * m) / h) + 2 * PAD + 1;
    nz = Math.ceil((bz1 + m - gz) / h) + PAD + 1;
    const n = nx * ny * nz;
    if (n <= o.maxVoxels) break;
    h *= Math.cbrt(n / o.maxVoxels) * 1.01;
  }
  t = Math.max(t, 0.6 * h); // the outside flood fill can't leak through a wall thinner than h/2
  const N = nx * ny * nz, nxy = nx * ny;
  const grid = { nx, ny, nz, nxy, N, gx, gy, gz, h };
  const B = t + Math.max(1.75 * h, o.fillet) + 0.25 * h; // exact distances out to here

  // ── Distance field, then fill ─────────────────────────────────────────────
  const f = scratch('f', Float32Array, N).fill(B * B);
  rasterize(tri, f, grid, B);
  for (let i = 0; i < N; i++) f[i] = Math.sqrt(f[i]) - t;
  const T1 = now();
  const mark = scratch('mark', Uint8Array, N);
  const queue = scratch('queue', Int32Array, N);
  fillEnclosed(f, mark, queue, grid);

  // ── Base and post ─────────────────────────────────────────────────────────
  if (post) {
    post.top = postTop(f, grid, post, baseT + o.fillet + h);
    unionPost(f, grid, post, baseT * 0.5, o.fillet);
  }
  if (disc) unionDisc(f, grid, disc, baseT, o.fillet);

  // ── One piece ─────────────────────────────────────────────────────────────
  const maxBridge = o.maxBridge > 0 ? o.maxBridge : 0.11 * targetH;
  info.parts = onePiece(f, mark, queue, grid, {
    anchor: disc ? voxelAt(grid, disc.x, disc.y, baseT * 0.5) : -1,
    maxBridge, strut: 0.7 * o.minFeature, minVolume: 4,
  });
  fillEnclosed(f, mark, queue, grid);
  const T2 = now();

  // ── Surface ───────────────────────────────────────────────────────────────
  const mc = marchingCubes(f, grid);
  const T3 = now();
  // Flat and gently curved parts (the base above all) don't need a triangle
  // every half millimetre: merge them where it moves the surface less than
  // `smooth` mm. Halves the file or better, and the slicer can't tell.
  const mesh = o.simplify > 0 ? simplify(mc.positions, mc.indices, o.simplify) : mc;
  const P = mesh.positions;
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (x < mnx) mnx = x; if (x > mxx) mxx = x;
    if (y < mny) mny = y; if (y > mxy) mxy = y;
    if (z < mnz) mnz = z; if (z > mxz) mxz = z;
  }
  // Sit it on z = 0, centre it on the base's axis, and make it exactly as tall
  // as asked (dropping a loose part can leave it a touch short).
  const cx = disc ? disc.x : (mnx + mxx) / 2, cy = disc ? disc.y : (mny + mxy) / 2;
  const k = targetH / (mxz - mnz);
  for (let i = 0; i < P.length; i += 3) {
    P[i] = (P[i] - cx) * k;
    P[i + 1] = (P[i + 1] - cy) * k;
    P[i + 2] = (P[i + 2] - mnz) * k;
  }
  const size = [(mxx - mnx) * k, (mxy - mny) * k, targetH];
  size.x = size[0]; size.y = size[1]; size.z = size[2];
  const T4 = now();

  info.res = h;
  info.grid = [nx, ny, nz];
  info.triangles = mesh.indices.length / 3;
  info.marchingCubesTriangles = mc.indices.length / 3;
  info.sourceTriangles = ntri;
  info.floating = floating;
  info.ms = { field: Math.round(T1 - T0), solid: Math.round(T2 - T1), surface: Math.round(T3 - T2), simplify: Math.round(T4 - T3), total: Math.round(T4 - T0) };
  return { positions: P, indices: mesh.indices, size, info };
}

// The same, as a binary STL file.
export function creatureSTL(object3d, opts = {}) {
  const c = object3d.userData && object3d.userData.creature;
  return meshToSTL(creatureMesh(object3d, opts), c && c.name ? `Egg Deeps figurine: ${c.name}` : 'Egg Deeps figurine');
}

// Any { positions, indices } mesh as a binary STL.
export function meshToSTL(mesh, title = 'Egg Deeps figurine') {
  const P = mesh.positions, I = mesh.indices;
  const n = I ? I.length / 3 : P.length / 9;
  const buf = new ArrayBuffer(84 + n * 50);
  const dv = new DataView(buf);
  const head = String(title).slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
  dv.setUint32(80, n, true);
  let p = 84;
  for (let q = 0; q < n; q++) {
    const a = (I ? I[q * 3] : q * 3) * 3, b = (I ? I[q * 3 + 1] : q * 3 + 1) * 3, c = (I ? I[q * 3 + 2] : q * 3 + 2) * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(p, nx / l, true); dv.setFloat32(p + 4, ny / l, true); dv.setFloat32(p + 8, nz / l, true);
    p += 12;
    for (const k of [a, b, c]) {
      dv.setFloat32(p, P[k], true); dv.setFloat32(p + 4, P[k + 1], true); dv.setFloat32(p + 8, P[k + 2], true);
      p += 12;
    }
    p += 2;
  }
  return buf;
}

// ── Gathering triangles ─────────────────────────────────────────────────────

const _inv = new THREE.Matrix4();
const _rel = new THREE.Matrix4();
const _inst = new THREE.Matrix4();

// Every solid-looking triangle under root, in root's own frame (so where the
// creature stands in a scene doesn't matter). Skips sprites (glow halos),
// points and lines, the ink outline shells, anything hidden, anything nearly
// see-through, and anything marked userData.noPrint.
function collectTriangles(root, info, mm, tol) {
  const sk = info.skipped;
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const chunks = [];
  let total = 0;
  root.traverseVisible((ob) => {
    if (ob.isSprite) { sk.sprites++; return; }
    if (!ob.isMesh) { if (ob.isPoints || ob.isLine) sk.other++; return; }
    if (ob.userData.isOutline) { sk.outlines++; return; }
    if (ob.userData.noPrint) { sk.noPrint++; return; }
    const mats = Array.isArray(ob.material) ? ob.material : [ob.material];
    if (!mats.some((m) => m && m.visible !== false)) { sk.hidden++; return; }
    if (mats.every((m) => m && m.transparent && m.opacity < MIN_OPACITY)) { sk.faint++; return; }
    if (mats.every((m) => m && m.isShaderMaterial && m.side === THREE.BackSide)) { sk.outlines++; return; }
    _rel.multiplyMatrices(_inv, ob.matrixWorld);
    const geo = (mm > 0 && finer(ob.geometry, maxScale(_rel) * mm, tol)) || ob.geometry;
    const local = closedTriangles(geo);
    if (!local || !local.length) return;
    if (ob.isInstancedMesh) {
      for (let i = 0; i < ob.count; i++) {
        ob.getMatrixAt(i, _inst);
        _inst.premultiply(_rel);
        chunks.push(transformed(local, _inst));
      }
    } else {
      chunks.push(transformed(local, _rel));
    }
    total += local.length;
    info.meshes++;
  });
  const out = new Float64Array(chunks.reduce((a, c) => a + c.length, 0));
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

function transformed(src, m) {
  const e = m.elements;
  const out = new Float64Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i], y = src[i + 1], z = src[i + 2];
    out[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    out[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    out[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  return out;
}

// A finer copy of a round three.js primitive (sphere, cylinder, cone, torus,
// capsule), with enough sides that no facet is more than tol mm from round
// once a unit is mm millimetres; or null to keep the original. Shapes with
// fewer than 8 sides are left alone: those are meant to be faceted (a cat's
// ear is a four-sided cone). The copy is moved to line up with the original,
// which may have been shifted after it was made; if they don't match in
// size, the original is kept.
const finerCache = new WeakMap();
const _b0 = new THREE.Box3(), _b1 = new THREE.Box3(), _v0 = new THREE.Vector3(), _v1 = new THREE.Vector3(), _c0 = new THREE.Vector3(), _c1 = new THREE.Vector3();
function finer(geo, mm, tol) {
  const p = geo.parameters;
  if (!p || !(mm > 0)) return null;
  const TAU = Math.PI * 2, MAX = 96;
  const sides = (r, frac, have) => {
    const R = r * mm;
    const n = R > tol ? Math.ceil((Math.PI / Math.acos(1 - tol / R)) * frac) : 0;
    return Math.min(MAX, Math.max(have, n));
  };
  let key, make;
  if (geo.type === 'SphereGeometry') {
    const w = sides(p.radius, p.phiLength / TAU, p.widthSegments), h = sides(p.radius, p.thetaLength / TAU, p.heightSegments);
    if (w === p.widthSegments && h === p.heightSegments) return null;
    key = `${w},${h}`;
    make = () => new THREE.SphereGeometry(p.radius, w, h, p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  } else if (geo.type === 'CylinderGeometry' || geo.type === 'ConeGeometry') {
    if (p.radialSegments < 8) return null;
    const cone = geo.type === 'ConeGeometry';
    const n = sides(cone ? p.radius : Math.max(p.radiusTop, p.radiusBottom), p.thetaLength / TAU, p.radialSegments);
    if (n === p.radialSegments) return null;
    key = `${n}`;
    make = () => (cone
      ? new THREE.ConeGeometry(p.radius, p.height, n, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength)
      : new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, n, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength));
  } else if (geo.type === 'TorusGeometry') {
    if (p.radialSegments < 6) return null;
    const r = sides(p.tube, 1, p.radialSegments), t = sides(p.radius + p.tube, p.arc / TAU, p.tubularSegments);
    if (r === p.radialSegments && t === p.tubularSegments) return null;
    key = `${r},${t}`;
    make = () => new THREE.TorusGeometry(p.radius, p.tube, r, t, p.arc);
  } else if (geo.type === 'CapsuleGeometry') {
    const n = sides(p.radius, 1, p.radialSegments), c = Math.max(p.capSegments, Math.ceil(n / 4));
    if (n === p.radialSegments && c === p.capSegments) return null;
    key = `${n},${c}`;
    make = () => new THREE.CapsuleGeometry(p.radius, p.length, c, n);
  } else {
    return null;
  }
  let byKey = finerCache.get(geo);
  if (!byKey) { byKey = new Map(); finerCache.set(geo, byKey); }
  if (byKey.has(key)) return byKey.get(key);
  let g = make();
  _b0.setFromBufferAttribute(geo.attributes.position).getSize(_v0);
  _b1.setFromBufferAttribute(g.attributes.position).getSize(_v1);
  const big = Math.max(_v0.x, _v0.y, _v0.z, 1e-9);
  if (Math.abs(_v0.x - _v1.x) > 0.1 * big || Math.abs(_v0.y - _v1.y) > 0.1 * big || Math.abs(_v0.z - _v1.z) > 0.1 * big) {
    g = null;
  } else {
    _b0.getCenter(_c0); _b1.getCenter(_c1);
    const d = _c0.sub(_c1);
    for (const ax of ['x', 'y', 'z']) if (Math.abs(d[ax]) < 0.05 * big) d[ax] = 0;
    if (d.lengthSq() > 0) g.translate(d.x, d.y, d.z);
  }
  byKey.set(key, g);
  return g;
}

function maxScale(m) {
  const e = m.elements;
  return Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
}

// A geometry's triangles (local space, flat xyz list), with any flat, convex
// hole in it capped: a hemisphere's rim, the ends of a part-torus. So a dome
// prints as a solid dome, not a hollow one. Flat shapes (a bat's wing) have
// no such hole and are left as they are; the distance field gives them depth.
const closedCache = new WeakMap();
function closedTriangles(geo) {
  if (!geo || !geo.attributes || !geo.attributes.position) return null;
  const hit = closedCache.get(geo);
  if (hit) return hit;
  const pos = geo.attributes.position, idx = geo.index;
  const nv = pos.count;
  const ids = new Int32Array(nv);
  const weld = new Map();
  const V = [];
  for (let i = 0; i < nv; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`;
    let id = weld.get(key);
    if (id === undefined) { id = V.length / 3; weld.set(key, id); V.push(x, y, z); }
    ids[i] = id;
  }
  let start = 0, end = idx ? idx.count : nv;
  if (geo.drawRange) {
    start = Math.max(0, geo.drawRange.start | 0);
    end = Math.min(end, start + geo.drawRange.count);
  }
  end -= (end - start) % 3;
  const T = [];
  for (let i = start; i < end; i += 3) {
    const a = ids[idx ? idx.getX(i) : i], b = ids[idx ? idx.getX(i + 1) : i + 1], c = ids[idx ? idx.getX(i + 2) : i + 2];
    if (a !== b && b !== c && a !== c) T.push(a, b, c);
  }

  // Edges used once are the rim of a hole; follow them round into loops.
  const nw = V.length / 3;
  const ekey = (a, b) => (a < b ? a * nw + b : b * nw + a);
  const uses = new Map();
  for (let i = 0; i < T.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const k = ekey(T[i + e], T[i + (e + 1) % 3]);
      uses.set(k, (uses.get(k) || 0) + 1);
    }
  }
  const next = new Map();
  let tangled = false;
  for (let i = 0; i < T.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const a = T[i + e], b = T[i + (e + 1) % 3];
      if (uses.get(ekey(a, b)) !== 1) continue;
      if (next.has(a)) tangled = true;
      next.set(a, b);
    }
  }
  const caps = [];
  if (!tangled && next.size) {
    const seen = new Set();
    for (const s0 of next.keys()) {
      if (seen.has(s0)) continue;
      const loop = [];
      let v = s0;
      while (!seen.has(v) && next.has(v)) { seen.add(v); loop.push(v); v = next.get(v); }
      if (v !== s0 || loop.length < 3) continue;
      const cap = flatConvexCap(loop, V);
      if (cap) caps.push(...cap);
    }
  }

  const out = new Float32Array(T.length * 3 + caps.length);
  for (let i = 0; i < T.length; i++) {
    out[i * 3] = V[T[i] * 3]; out[i * 3 + 1] = V[T[i] * 3 + 1]; out[i * 3 + 2] = V[T[i] * 3 + 2];
  }
  out.set(caps, T.length * 3);
  closedCache.set(geo, out);
  return out;
}

// A fan of triangles closing this loop, if it is flat and convex; else null.
function flatConvexCap(loop, V) {
  const n = loop.length;
  let cx = 0, cy = 0, cz = 0;
  for (const v of loop) { cx += V[v * 3]; cy += V[v * 3 + 1]; cz += V[v * 3 + 2]; }
  cx /= n; cy /= n; cz /= n;
  let nx = 0, ny = 0, nz = 0, r = 0;
  for (let i = 0; i < n; i++) {
    const a = loop[i] * 3, b = loop[(i + 1) % n] * 3;
    nx += (V[a + 1] - V[b + 1]) * (V[a + 2] + V[b + 2]);
    ny += (V[a + 2] - V[b + 2]) * (V[a] + V[b]);
    nz += (V[a] - V[b]) * (V[a + 1] + V[b + 1]);
    r = Math.max(r, Math.hypot(V[a] - cx, V[a + 1] - cy, V[a + 2] - cz));
  }
  const nl = Math.hypot(nx, ny, nz);
  if (nl < 1e-12 || r < 1e-9) return null;
  nx /= nl; ny /= nl; nz /= nl;
  for (const v of loop) {
    if (Math.abs((V[v * 3] - cx) * nx + (V[v * 3 + 1] - cy) * ny + (V[v * 3 + 2] - cz) * nz) > 0.03 * r) return null;
  }
  for (let i = 0; i < n; i++) {
    const a = loop[i] * 3, b = loop[(i + 1) % n] * 3, c = loop[(i + 2) % n] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
    const wx = V[c] - V[b], wy = V[c + 1] - V[b + 1], wz = V[c + 2] - V[b + 2];
    const turn = (uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz;
    if (turn < -1e-6 * Math.hypot(ux, uy, uz) * Math.hypot(wx, wy, wz)) return null;
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = loop[i] * 3, b = loop[(i + 1) % n] * 3;
    out.push(cx, cy, cz, V[a], V[a + 1], V[a + 2], V[b], V[b + 1], V[b + 2]);
  }
  return out;
}

// ── Planning the base ───────────────────────────────────────────────────────

// Where the creature meets the ground: everything below zCut, as a circle.
function footprint(tri, zCut) {
  const pts = [];
  for (let i = 0; i < tri.length; i += 9) {
    for (let e = 0; e < 3; e++) {
      const a = i + e * 3, b = i + ((e + 1) % 3) * 3;
      const za = tri[a + 2], zb = tri[b + 2];
      if (za <= zCut) pts.push(tri[a], tri[a + 1]);
      if ((za < zCut) !== (zb < zCut)) {
        const u = (zCut - za) / (zb - za);
        pts.push(tri[a] + (tri[b] - tri[a]) * u, tri[a + 1] + (tri[b + 1] - tri[a + 1]) * u);
      }
    }
  }
  if (!pts.length) for (let i = 0; i < tri.length; i += 3) pts.push(tri[i], tri[i + 1]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]);
    y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
  }
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  let r = 0;
  for (let i = 0; i < pts.length; i += 2) r = Math.max(r, Math.hypot(pts[i] - x, pts[i + 1] - y));
  return { x, y, r };
}

// The middle of the creature seen from above, weighted by surface area.
function areaCentroid(tri) {
  let sx = 0, sy = 0, sa = 0;
  for (let i = 0; i < tri.length; i += 9) {
    const ux = tri[i + 3] - tri[i], uy = tri[i + 4] - tri[i + 1], uz = tri[i + 5] - tri[i + 2];
    const vx = tri[i + 6] - tri[i], vy = tri[i + 7] - tri[i + 1], vz = tri[i + 8] - tri[i + 2];
    const a = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    sx += a * (tri[i] + tri[i + 3] + tri[i + 6]) / 3;
    sy += a * (tri[i + 1] + tri[i + 4] + tri[i + 7]) / 3;
    sa += a;
  }
  return sa > 0 ? [sx / sa, sy / sa] : [0, 0];
}

// ── The distance field ──────────────────────────────────────────────────────

// For every voxel within B of a triangle, the squared distance to the nearest
// one (f holds B² to start). Each triangle only visits the slab of voxels
// within B of its plane, walking columns along the plane's steepest axis.
function rasterize(tri, f, g, B) {
  const { nx, nxy, gx, gy, gz, h } = g;
  const inv = 1 / h;
  const dims = [g.nx, g.ny, g.nz], orig = [gx, gy, gz], stride = [1, nx, nxy];
  const A = [0, 0, 0], Bv = [0, 0, 0], C = [0, 0, 0], Nn = [0, 0, 0];
  for (let q = 0; q < tri.length; q += 9) {
    A[0] = tri[q]; A[1] = tri[q + 1]; A[2] = tri[q + 2];
    Bv[0] = tri[q + 3]; Bv[1] = tri[q + 4]; Bv[2] = tri[q + 5];
    C[0] = tri[q + 6]; C[1] = tri[q + 7]; C[2] = tri[q + 8];
    const e0 = Bv[0] - A[0], e1 = Bv[1] - A[1], e2 = Bv[2] - A[2];
    const f0 = C[0] - A[0], f1 = C[1] - A[1], f2 = C[2] - A[2];
    let n0 = e1 * f2 - e2 * f1, n1 = e2 * f0 - e0 * f2, n2 = e0 * f1 - e1 * f0;
    const nl = Math.hypot(n0, n1, n2);
    if (nl < 1e-12) continue;
    Nn[0] = n0 / nl; Nn[1] = n1 / nl; Nn[2] = n2 / nl;
    const a0 = Math.abs(Nn[0]), a1 = Math.abs(Nn[1]), a2 = Math.abs(Nn[2]);
    const w = a0 >= a1 && a0 >= a2 ? 0 : a1 >= a2 ? 1 : 2;
    const u = w === 0 ? 1 : 0, v = w === 2 ? 1 : 2;
    // The triangle in (u, v, w) coordinates, w along the normal's steepest axis.
    const au = A[u], av = A[v], aw = A[w];
    const bu = Bv[u], bv = Bv[v], bw = Bv[w];
    const cu = C[u], cv = C[v], cw = C[w];
    const nu = Nn[u], nv = Nn[v], nw = Nn[w];
    const abu = bu - au, abv = bv - av, abw = bw - aw;
    const acu = cu - au, acv = cv - av, acw = cw - aw;
    const bcu = cu - bu, bcv = cv - bv, bcw = cw - bw;
    const ou = orig[u], ov = orig[v], ow = orig[w];
    const su = stride[u], sv = stride[v], sw = stride[w];
    const iu0 = Math.max(0, Math.ceil((Math.min(au, bu, cu) - B - ou) * inv));
    const iu1 = Math.min(dims[u] - 1, Math.floor((Math.max(au, bu, cu) + B - ou) * inv));
    const iv0 = Math.max(0, Math.ceil((Math.min(av, bv, cv) - B - ov) * inv));
    const iv1 = Math.min(dims[v] - 1, Math.floor((Math.max(av, bv, cv) + B - ov) * inv));
    const iw0 = Math.max(0, Math.ceil((Math.min(aw, bw, cw) - B - ow) * inv));
    const iw1 = Math.min(dims[w] - 1, Math.floor((Math.max(aw, bw, cw) + B - ow) * inv));
    const slab = B / Math.abs(nw);
    const plane = nu * au + nv * av + nw * aw;
    const B2 = B * B;
    for (let iu = iu0; iu <= iu1; iu++) {
      const pu = ou + iu * h;
      const apu = pu - au, bpu = pu - bu, cpu = pu - cu;
      for (let iv = iv0; iv <= iv1; iv++) {
        const pv = ov + iv * h;
        const wc = (plane - nu * pu - nv * pv) / nw;
        const k0 = Math.max(iw0, Math.ceil((wc - slab - ow) * inv));
        const k1 = Math.min(iw1, Math.floor((wc + slab - ow) * inv));
        if (k0 > k1) continue;
        const apv = pv - av, bpv = pv - bv, cpv = pv - cv;
        let idx = iu * su + iv * sv + k0 * sw;
        for (let k = k0; k <= k1; k++, idx += sw) {
          const pw = ow + k * h;
          const apw = pw - aw;
          // Nothing on the triangle is nearer than its plane: if the plane is
          // already further than what this voxel has, skip the real work.
          const pd = nu * apu + nv * apv + nw * apw;
          if (pd * pd >= f[idx]) continue;
          // Closest point on a triangle (Ericson, Real-Time Collision Detection 5.1.5).
          let dd;
          const d1 = abu * apu + abv * apv + abw * apw;
          const d2 = acu * apu + acv * apv + acw * apw;
          if (d1 <= 0 && d2 <= 0) {
            dd = apu * apu + apv * apv + apw * apw;
          } else {
            const bpw = pw - bw;
            const d3 = abu * bpu + abv * bpv + abw * bpw;
            const d4 = acu * bpu + acv * bpv + acw * bpw;
            if (d3 >= 0 && d4 <= d3) {
              dd = bpu * bpu + bpv * bpv + bpw * bpw;
            } else {
              const vc = d1 * d4 - d3 * d2;
              if (vc <= 0 && d1 >= 0 && d3 <= 0) {
                const r = d1 / (d1 - d3);
                const xu = apu - r * abu, xv = apv - r * abv, xw = apw - r * abw;
                dd = xu * xu + xv * xv + xw * xw;
              } else {
                const cpw = pw - cw;
                const d5 = abu * cpu + abv * cpv + abw * cpw;
                const d6 = acu * cpu + acv * cpv + acw * cpw;
                if (d6 >= 0 && d5 <= d6) {
                  dd = cpu * cpu + cpv * cpv + cpw * cpw;
                } else {
                  const vb = d5 * d2 - d1 * d6;
                  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
                    const r = d2 / (d2 - d6);
                    const xu = apu - r * acu, xv = apv - r * acv, xw = apw - r * acw;
                    dd = xu * xu + xv * xv + xw * xw;
                  } else {
                    const va = d3 * d6 - d5 * d4;
                    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
                      const r = (d4 - d3) / ((d4 - d3) + (d5 - d6));
                      const xu = bpu - r * bcu, xv = bpv - r * bcv, xw = bpw - r * bcw;
                      dd = xu * xu + xv * xv + xw * xw;
                    } else {
                      dd = pd * pd;
                    }
                  }
                }
              }
            }
          }
          if (dd < f[idx] && dd < B2) f[idx] = dd;
        }
      }
    }
  }
}

// ── Inside and outside ──────────────────────────────────────────────────────

// Flood the empty space (f >= 0) in from the edges of the grid. Whatever the
// flood can't reach is inside something, so it becomes solid.
function fillEnclosed(f, mark, queue, g) {
  const { N, nx, nxy, h } = g;
  mark.fill(0);
  let qt = boundary(mark, queue, g);
  let qh = 0;
  while (qh < qt) {
    const v = queue[qh++];
    let w = v + 1; if (mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
    w = v - 1; if (w >= 0 && mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
    w = v + nx; if (w < N && mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
    w = v - nx; if (w >= 0 && mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
    w = v + nxy; if (w < N && mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
    w = v - nxy; if (w >= 0 && mark[w] === 0 && f[w] >= 0) { mark[w] = 1; queue[qt++] = w; }
  }
  const fill = -0.5 * h;
  for (let v = 0; v < N; v++) if (mark[v] === 0 && f[v] >= 0) f[v] = fill;
}

// Mark every voxel on the grid's six faces (they are always empty: the grid
// is padded) and queue them. Marking them first means a neighbour step that
// wraps round a row lands on a marked voxel and goes no further.
function boundary(mark, queue, g) {
  const { nx, ny, nz, nxy } = g;
  let n = 0;
  const add = (v) => { if (!mark[v]) { mark[v] = 1; queue[n++] = v; } };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { add(i + nx * j); add(i + nx * j + nxy * (nz - 1)); }
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) { add(i + nxy * k); add(i + nx * (ny - 1) + nxy * k); }
    for (let j = 0; j < ny; j++) { add(nx * j + nxy * k); add(nx - 1 + nx * j + nxy * k); }
  }
  return n;
}

// ── Base, post and struts, merged in with a soft fillet ─────────────────────

function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const d = k - Math.abs(a - b);
  if (d <= 0) return Math.min(a, b);
  const u = d / k;
  return Math.min(a, b) - u * u * k * 0.25;
}

// Apply sdf(x, y, z) with a smooth union over the box [lo, hi] (mm).
function unionBox(f, g, lo, hi, k, sdf) {
  const { nx, ny, nz, nxy, gx, gy, gz, h } = g;
  const i0 = Math.max(1, Math.floor((lo[0] - gx) / h)), i1 = Math.min(nx - 2, Math.ceil((hi[0] - gx) / h));
  const j0 = Math.max(1, Math.floor((lo[1] - gy) / h)), j1 = Math.min(ny - 2, Math.ceil((hi[1] - gy) / h));
  const k0 = Math.max(1, Math.floor((lo[2] - gz) / h)), k1 = Math.min(nz - 2, Math.ceil((hi[2] - gz) / h));
  for (let kk = k0; kk <= k1; kk++) {
    const z = gz + kk * h;
    for (let j = j0; j <= j1; j++) {
      const y = gy + j * h;
      let v = i0 + nx * j + nxy * kk;
      for (let i = i0; i <= i1; i++, v++) {
        const d = sdf(gx + i * h, y, z);
        if (d < f[v] + k) f[v] = smin(f[v], d, k);
      }
    }
  }
}

// A flat-bottomed disc from z = 0 to z = top, its top edge rounded.
function unionDisc(f, g, d, top, k) {
  const re = d.edge, m = k + 2 * g.h;
  unionBox(f, g, [d.x - d.r - m, d.y - d.r - m, g.gz], [d.x + d.r + m, d.y + d.r + m, top + m], k, (x, y, z) => {
    const qx = Math.hypot(x - d.x, y - d.y) - d.r + re;
    const qz = Math.abs(z) - top + re;
    const rounded = Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - re;
    return Math.max(rounded, -z);
  });
}

// An upright post from z0 to post.top.
function unionPost(f, g, p, z0, k) {
  const zm = (z0 + p.top) / 2, hh = (p.top - z0) / 2, m = k + 2 * g.h;
  unionBox(f, g, [p.x - p.r - m, p.y - p.r - m, z0 - m], [p.x + p.r + m, p.y + p.r + m, p.top + m], k, (x, y, z) => {
    const qx = Math.hypot(x - p.x, y - p.y) - p.r;
    const qz = Math.abs(z - zm) - hh;
    return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  });
}

// A round strut from a to b.
function unionStrut(f, g, a, b, r, k) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l2 = dx * dx + dy * dy + dz * dz || 1e-12, m = r + k + 2 * g.h;
  unionBox(f, g,
    [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m],
    [Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m], k, (x, y, z) => {
      const u = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / l2, 0, 1);
      return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy, z - a[2] - u * dz) - r;
    });
}

// How high the post must reach: up through the first solid it meets above
// zStart and a little way in. If nothing is right above it, it moves under
// the nearest part of the creature that is.
function postTop(f, g, p, zStart) {
  const { nx, ny, nz, nxy, gx, gy, gz, h } = g;
  const k0 = Math.max(1, Math.ceil((zStart - gz) / h));
  const runAt = (i, j) => {
    let k = k0;
    while (k < nz && f[i + nx * j + nxy * k] >= 0) k++;
    if (k >= nz) return null;
    let e = k;
    while (e < nz && f[i + nx * j + nxy * e] < 0) e++;
    return [k, e];
  };
  const ic = clamp(Math.round((p.x - gx) / h), 0, nx - 1), jc = clamp(Math.round((p.y - gy) / h), 0, ny - 1);
  let best = runAt(ic, jc), bi = ic, bj = jc;
  if (!best) {
    let bd = Infinity;
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const d = (i - ic) ** 2 + (j - jc) ** 2;
        if (d >= bd) continue;
        const r = runAt(i, j);
        if (r) { bd = d; best = r; bi = i; bj = j; }
      }
    }
    if (!best) return zStart;
    p.x = gx + bi * h; p.y = gy + bj * h;
  }
  const zHit = gz + best[0] * h, zEnd = gz + best[1] * h;
  return zHit + Math.min(3, 0.5 * (zEnd - zHit));
}

// Make the solid one piece: label the parts, bridge loose ones that are
// close (a strut to the nearest point of the main part, a few rounds so a
// string of beads follows on), and drop the rest.
function onePiece(f, mark, queue, g, { anchor, maxBridge, strut, minVolume }) {
  const { N, nx, nxy, gx, gy, gz, h } = g;
  const lab = scratch('lab', Int32Array, N);
  const report = { pieces: 0, bridged: [], dropped: [] };
  const coords = (v) => [gx + (v % nx) * h, gy + (Math.floor(v / nx) % g.ny) * h, gz + Math.floor(v / nxy) * h];
  const minVox = minVolume / (h * h * h);
  const maxSteps = Math.min(250, Math.ceil((maxBridge * 1.75) / h));
  let src = null, dist = null, main = 0, sizes = null;
  // Short gaps first, so a string of beads joins up bead by bead rather than
  // every bead reaching across to whatever big part happens to be nearest.
  const reach = [0.25, 0.5, 1].map((x) => x * maxBridge);
  let step = 0;
  for (let round = 0; round < 16; round++) {
    sizes = labelSolid(f, lab, queue, g);
    if (!report.pieces) report.pieces = sizes.length - 1;
    main = anchor >= 0 && lab[anchor] > 0 ? lab[anchor] : 1;
    if (!(anchor >= 0 && lab[anchor] > 0)) for (let c = 1; c < sizes.length; c++) if (sizes[c] > sizes[main]) main = c;
    if (sizes.length <= 2) break;
    // Breadth-first out from the main part; the first voxel of another part
    // to be reached, and the main voxel it was reached from, make a strut.
    if (!src) { src = scratch('src', Int32Array, N); dist = scratch('dist', Uint8Array, N); }
    mark.fill(0);
    let qt = boundary(mark, queue, g);
    for (let i = 0; i < qt; i++) mark[queue[i]] = 2; // walls, not starting points
    qt = 0;
    for (let v = 0; v < N; v++) {
      if (lab[v] !== main) continue;
      mark[v] = 1; src[v] = v; dist[v] = 0;
      if (lab[v + 1] !== main || lab[v - 1] !== main || lab[v + nx] !== main || lab[v - nx] !== main || lab[v + nxy] !== main || lab[v - nxy] !== main) queue[qt++] = v;
    }
    const found = new Map();
    let qh = 0;
    const visit = (from, w) => {
      if (mark[w]) return;
      mark[w] = 1; src[w] = src[from]; dist[w] = dist[from] + 1;
      const c = lab[w];
      if (c > 0 && !found.has(c)) found.set(c, w);
      if (dist[w] < maxSteps) queue[qt++] = w;
    };
    while (qh < qt) {
      const v = queue[qh++];
      visit(v, v + 1); visit(v, v - 1); visit(v, v + nx); visit(v, v - nx); visit(v, v + nxy); visit(v, v - nxy);
    }
    let added = 0;
    for (const [c, w] of found) {
      if (sizes[c] < minVox) continue;
      const a = coords(w), b = coords(src[w]);
      const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (l > reach[step]) continue;
      const ux = (a[0] - b[0]) / (l || 1), uy = (a[1] - b[1]) / (l || 1), uz = (a[2] - b[2]) / (l || 1);
      const e = Math.max(h, strut);
      unionStrut(f, g, [a[0] + ux * e, a[1] + uy * e, a[2] + uz * e], [b[0] - ux * e, b[1] - uy * e, b[2] - uz * e], strut, 0.5);
      report.bridged.push({ volume: +(sizes[c] * h * h * h).toFixed(1), length: +l.toFixed(1) });
      added++;
    }
    if (!added && ++step >= reach.length) break;
  }
  for (let c = 1; c < sizes.length; c++) if (c !== main) report.dropped.push({ volume: +(sizes[c] * h * h * h).toFixed(1) });
  if (sizes.length > 2) {
    const off = 0.5 * h;
    for (let v = 0; v < N; v++) if (lab[v] > 0 && lab[v] !== main) f[v] = off;
  }
  return report;
}

// Label the solid voxels (f < 0) by 6-connected part. Returns each part's size.
function labelSolid(f, lab, queue, g) {
  const { N, nx, nxy } = g;
  lab.fill(0);
  const sizes = [0];
  let n = 0;
  for (let s = 0; s < N; s++) {
    if (f[s] >= 0 || lab[s] !== 0) continue;
    n++;
    lab[s] = n;
    let qh = 0, qt = 0;
    queue[qt++] = s;
    while (qh < qt) {
      const v = queue[qh++];
      let w = v + 1; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
      w = v - 1; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
      w = v + nx; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
      w = v - nx; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
      w = v + nxy; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
      w = v - nxy; if (lab[w] === 0 && f[w] < 0) { lab[w] = n; queue[qt++] = w; }
    }
    sizes.push(qt);
  }
  return sizes;
}

function voxelAt(g, x, y, z) {
  const i = clamp(Math.round((x - g.gx) / g.h), 0, g.nx - 1);
  const j = clamp(Math.round((y - g.gy) / g.h), 0, g.ny - 1);
  const k = clamp(Math.round((z - g.gz) / g.h), 0, g.nz - 1);
  return i + g.nx * j + g.nxy * k;
}

// ── Marching cubes ──────────────────────────────────────────────────────────
// The triangle table is worked out here rather than copied in. On each face of
// a cube, walking its corners anticlockwise as seen from outside, every run
// of solid corners is cut off by a segment from the edge where the walk goes
// in to the edge where it comes out. Joined up, those segments make closed
// loops, and each loop is fanned into triangles that face out of the solid.
// Two cubes sharing a face always cut it the same way, so the surface has no
// cracks, and every edge is shared by exactly two triangles.

const CORNER = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EDGE = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const FACE = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
let mcTable = null;

function buildTable() {
  const edgeOf = (a, b) => EDGE.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const facesOf = EDGE.map(([p, q]) => FACE.map((fc, i) => (fc.includes(p) && fc.includes(q) ? i : -1)).filter((i) => i >= 0));
  const shareFace = (a, b) => facesOf[a].some((x) => facesOf[b].includes(x));
  const table = [];
  for (let cfg = 0; cfg < 256; cfg++) {
    const solid = (c) => (cfg >> c) & 1;
    const next = new Int8Array(12).fill(-1);
    for (const face of FACE) {
      for (let i = 0; i < 4; i++) {
        if (solid(face[i]) || !solid(face[(i + 1) % 4])) continue;
        let j = (i + 1) % 4;
        while (solid(face[(j + 1) % 4])) j = (j + 1) % 4;
        next[edgeOf(face[i], face[(i + 1) % 4])] = edgeOf(face[j], face[(j + 1) % 4]);
      }
    }
    // Fan each loop from a corner whose diagonals all cut through the cube.
    // A diagonal lying in a cube face could be made by the cube next door
    // too, and then four triangles would share it. If every corner has such
    // a diagonal, fan from a new point in the middle of the loop instead,
    // written as -1 - (loop number).
    const tris = [], loops = [];
    const used = new Uint8Array(12);
    for (let e = 0; e < 12; e++) {
      if (next[e] < 0 || used[e]) continue;
      const loop = [];
      for (let x = e; !used[x]; x = next[x]) { used[x] = 1; loop.push(x); }
      const n = loop.length;
      let apex = -1;
      for (let a = 0; a < n && apex < 0; a++) {
        let ok = true;
        for (let k = 2; k < n - 1 && ok; k++) if (shareFace(loop[a], loop[(a + k) % n])) ok = false;
        if (ok) apex = a;
      }
      if (apex >= 0) {
        for (let k = 1; k + 1 < n; k++) tris.push(loop[apex], loop[(apex + k) % n], loop[(apex + k + 1) % n]);
      } else {
        for (let k = 0; k < n; k++) tris.push(-1 - loops.length, loop[k], loop[(k + 1) % n]);
      }
      loops.push(Int8Array.from(loop));
    }
    table.push({ tris: Int8Array.from(tris), loops, centre: tris.some((x) => x < 0) });
  }
  // Each edge as (axis, start corner offset).
  const edges = EDGE.map(([a, b]) => {
    const p = CORNER[a], q = CORNER[b];
    const axis = p[0] !== q[0] ? 0 : p[1] !== q[1] ? 1 : 2;
    const lo = p[axis] < q[axis] ? p : q;
    return [axis, lo[0], lo[1], lo[2]];
  });
  return { table, edges };
}

function marchingCubes(f, g) {
  if (!mcTable) mcTable = buildTable();
  const { table, edges } = mcTable;
  const { nx, ny, nz, nxy, gx, gy, gz, h } = g;
  let P = new Float32Array(1 << 18), np = 0;
  let I = new Uint32Array(1 << 18), ni = 0;
  const xm = [new Int32Array(nxy).fill(-1), new Int32Array(nxy).fill(-1)];
  const ym = [new Int32Array(nxy).fill(-1), new Int32Array(nxy).fill(-1)];
  const zm = new Int32Array(nxy);
  const stride = [1, nx, nxy];
  const centre = new Int32Array(8).fill(-1);
  const EPS = 0.02;
  const vertex = (i, j, k, e) => {
    const E = edges[e];
    const a = E[0], ii = i + E[1], jj = j + E[2], kk = k + E[3];
    const cell = ii + nx * jj;
    const map = a === 0 ? xm[kk & 1] : a === 1 ? ym[kk & 1] : zm;
    let id = map[cell];
    if (id >= 0) return id;
    const v0 = cell + nxy * kk;
    const f0 = f[v0], f1 = f[v0 + stride[a]];
    const u = clamp(f0 / (f0 - f1), EPS, 1 - EPS);
    if (np + 3 > P.length) { const b = new Float32Array(P.length * 2); b.set(P); P = b; }
    P[np] = gx + ii * h + (a === 0 ? u * h : 0);
    P[np + 1] = gy + jj * h + (a === 1 ? u * h : 0);
    P[np + 2] = gz + kk * h + (a === 2 ? u * h : 0);
    id = np / 3;
    np += 3;
    map[cell] = id;
    return id;
  };
  for (let k = 0; k < nz - 1; k++) {
    xm[(k + 1) & 1].fill(-1);
    ym[(k + 1) & 1].fill(-1);
    zm.fill(-1);
    for (let j = 0; j < ny - 1; j++) {
      let v = nx * j + nxy * k;
      for (let i = 0; i < nx - 1; i++, v++) {
        let cfg = 0;
        if (f[v] < 0) cfg |= 1;
        if (f[v + 1] < 0) cfg |= 2;
        if (f[v + 1 + nx] < 0) cfg |= 4;
        if (f[v + nx] < 0) cfg |= 8;
        if (f[v + nxy] < 0) cfg |= 16;
        if (f[v + 1 + nxy] < 0) cfg |= 32;
        if (f[v + 1 + nx + nxy] < 0) cfg |= 64;
        if (f[v + nx + nxy] < 0) cfg |= 128;
        if (cfg === 0 || cfg === 255) continue;
        const entry = table[cfg], tl = entry.tris, loops = entry.loops;
        if (ni + tl.length > I.length) { const b = new Uint32Array(I.length * 2); b.set(I); I = b; }
        if (entry.centre) centre.fill(-1);
        for (let m = 0; m < tl.length; m++) {
          const e = tl[m];
          if (e >= 0) { I[ni++] = vertex(i, j, k, e); continue; }
          // The middle of a loop: its own point, made once per cube.
          const L = -1 - e;
          if (centre[L] < 0) {
            let sx = 0, sy = 0, sz = 0;
            for (const le of loops[L]) { const q = vertex(i, j, k, le) * 3; sx += P[q]; sy += P[q + 1]; sz += P[q + 2]; }
            const n = loops[L].length;
            if (np + 3 > P.length) { const b = new Float32Array(P.length * 2); b.set(P); P = b; }
            P[np] = sx / n; P[np + 1] = sy / n; P[np + 2] = sz / n;
            centre[L] = np / 3;
            np += 3;
          }
          I[ni++] = centre[L];
        }
      }
    }
  }
  return { positions: P.slice(0, np), indices: I.slice(0, ni) };
}

// ── Simplifying ─────────────────────────────────────────────────────────────
// Quadric edge collapse (Garland & Heckbert): each vertex keeps the planes of
// the triangles it started in, and the cheapest edges, by squared distance
// from those planes, are collapsed first until the next would cost more than
// maxErr². A collapse is skipped if it would pinch the surface (the two ends
// share a neighbour other than the two across the edge), flip or crush a
// triangle, so a closed manifold surface stays closed and manifold.

function simplify(P0, I0, maxErr) {
  const nv = P0.length / 3, nt = I0.length / 3;
  const pos = Float64Array.from(P0);
  const tri = Int32Array.from(I0);
  const tdead = new Uint8Array(nt), vdead = new Uint8Array(nv);
  const ver = new Uint32Array(nv), stamp = new Uint32Array(nv);
  let stampNow = 0;
  // Each vertex's triangle corners as a linked list (dead triangles are
  // skipped, and pruned now and then).
  const head = new Int32Array(nv).fill(-1), link = new Int32Array(nt * 3);
  for (let c = 0; c < nt * 3; c++) { link[c] = head[tri[c]]; head[tri[c]] = c; }
  const prune = (v) => {
    let prev = -1;
    for (let c = head[v]; c >= 0; c = link[c]) {
      if (tdead[(c / 3) | 0]) { if (prev < 0) head[v] = link[c]; else link[prev] = link[c]; } else prev = c;
    }
  };
  // Quadrics: x² xy xz x y² yz y z² z 1.
  const Q = new Float64Array(nv * 10);
  for (let t = 0; t < nt; t++) {
    const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-20) continue;
    nx /= l; ny /= l; nz /= l;
    const d = -(nx * pos[a] + ny * pos[a + 1] + nz * pos[a + 2]);
    for (let k = 0; k < 3; k++) {
      const q = tri[t * 3 + k] * 10;
      Q[q] += nx * nx; Q[q + 1] += nx * ny; Q[q + 2] += nx * nz; Q[q + 3] += nx * d;
      Q[q + 4] += ny * ny; Q[q + 5] += ny * nz; Q[q + 6] += ny * d;
      Q[q + 7] += nz * nz; Q[q + 8] += nz * d; Q[q + 9] += d * d;
    }
  }
  let tx = 0, ty = 0, tz = 0; // where the last placeCost put the merged vertex
  const placeCost = (a, b) => {
    const qa = a * 10, qb = b * 10;
    const q0 = Q[qa] + Q[qb], q1 = Q[qa + 1] + Q[qb + 1], q2 = Q[qa + 2] + Q[qb + 2], q3 = Q[qa + 3] + Q[qb + 3];
    const q4 = Q[qa + 4] + Q[qb + 4], q5 = Q[qa + 5] + Q[qb + 5], q6 = Q[qa + 6] + Q[qb + 6];
    const q7 = Q[qa + 7] + Q[qb + 7], q8 = Q[qa + 8] + Q[qb + 8], q9 = Q[qa + 9] + Q[qb + 9];
    const ax = pos[a * 3], ay = pos[a * 3 + 1], az = pos[a * 3 + 2];
    const bx = pos[b * 3], by = pos[b * 3 + 1], bz = pos[b * 3 + 2];
    let best = Infinity;
    const c0 = q4 * q7 - q5 * q5, c1 = q2 * q5 - q1 * q7, c2 = q1 * q5 - q2 * q4;
    const det = q0 * c0 + q1 * c1 + q2 * c2;
    if (Math.abs(det) > 1e-9) {
      const r0 = -q3, r1 = -q6, r2 = -q8;
      const x = (c0 * r0 + c1 * r1 + c2 * r2) / det;
      const y = (c1 * r0 + (q0 * q7 - q2 * q2) * r1 + (q1 * q2 - q0 * q5) * r2) / det;
      const z = (c2 * r0 + (q2 * q1 - q0 * q5) * r1 + (q0 * q4 - q1 * q1) * r2) / det;
      const mx = (ax + bx) / 2 - x, my = (ay + by) / 2 - y, mz = (az + bz) / 2 - z;
      if (mx * mx + my * my + mz * mz <= (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2) {
        best = q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x + q4 * y * y + 2 * q5 * y * z + 2 * q6 * y + q7 * z * z + 2 * q8 * z + q9;
        tx = x; ty = y; tz = z;
      }
    }
    for (let k = 0; k < 3; k++) {
      const u = k * 0.5;
      const x = ax + (bx - ax) * u, y = ay + (by - ay) * u, z = az + (bz - az) * u;
      const e = q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x + q4 * y * y + 2 * q5 * y * z + 2 * q6 * y + q7 * z * z + 2 * q8 * z + q9;
      if (e < best - 1e-15) { best = e; tx = x; ty = y; tz = z; }
    }
    return best > 0 ? best : 0;
  };

  // A binary heap of entry slots, cheapest edge on top.
  let cap = nt * 2;
  let ec = new Float64Array(cap), ea = new Int32Array(cap), eb = new Int32Array(cap), eva = new Uint32Array(cap), evb = new Uint32Array(cap);
  let heap = new Int32Array(cap), free = new Int32Array(cap);
  let hn = 0, slots = 0, nfree = 0;
  const limit = maxErr * maxErr;
  const grow = () => {
    cap *= 2;
    const g = (A, T) => { const n = new T(cap); n.set(A); return n; };
    ec = g(ec, Float64Array); ea = g(ea, Int32Array); eb = g(eb, Int32Array); eva = g(eva, Uint32Array); evb = g(evb, Uint32Array);
    heap = g(heap, Int32Array); free = g(free, Int32Array);
  };
  const push = (a, b) => {
    const c = placeCost(a, b);
    if (c > limit) return;
    let e;
    if (nfree) e = free[--nfree];
    else { if (slots === cap) grow(); e = slots++; }
    ec[e] = c; ea[e] = a; eb[e] = b; eva[e] = ver[a]; evb[e] = ver[b];
    let i = hn++;
    while (i > 0) {
      const p = (i - 1) >> 1, pe = heap[p];
      if (ec[pe] <= c) break;
      heap[i] = pe; i = p;
    }
    heap[i] = e;
  };
  const popTop = () => {
    const top = heap[0];
    const last = heap[--hn];
    if (hn > 0) {
      const c = ec[last];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= hn) break;
        let m = l;
        if (l + 1 < hn && ec[heap[l + 1]] < ec[heap[l]]) m = l + 1;
        if (ec[heap[m]] >= c) break;
        heap[i] = heap[m]; i = m;
      }
      heap[i] = last;
    }
    free[nfree++] = top;
    return top;
  };
  for (let t = 0; t < nt; t++) {
    for (let e = 0; e < 3; e++) {
      const a = tri[t * 3 + e], b = tri[t * 3 + (e + 1) % 3];
      if (a < b) push(a, b);
    }
  }

  // Would putting a and b together at (tx, ty, tz) flip or crush triangle t?
  let A = 0, B = 0;
  const bad = (t) => {
    const i0 = tri[t * 3], i1 = tri[t * 3 + 1], i2 = tri[t * 3 + 2];
    const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
    let ux = pos[o1] - pos[o0], uy = pos[o1 + 1] - pos[o0 + 1], uz = pos[o1 + 2] - pos[o0 + 2];
    let wx = pos[o2] - pos[o0], wy = pos[o2 + 1] - pos[o0 + 1], wz = pos[o2 + 2] - pos[o0 + 2];
    const ox = uy * wz - uz * wy, oy = uz * wx - ux * wz, oz = ux * wy - uy * wx;
    const m0 = i0 === A || i0 === B, m1 = i1 === A || i1 === B, m2 = i2 === A || i2 === B;
    const x0 = m0 ? tx : pos[o0], y0 = m0 ? ty : pos[o0 + 1], z0 = m0 ? tz : pos[o0 + 2];
    const x1 = m1 ? tx : pos[o1], y1 = m1 ? ty : pos[o1 + 1], z1 = m1 ? tz : pos[o1 + 2];
    const x2 = m2 ? tx : pos[o2], y2 = m2 ? ty : pos[o2 + 1], z2 = m2 ? tz : pos[o2 + 2];
    ux = x1 - x0; uy = y1 - y0; uz = z1 - z0;
    wx = x2 - x0; wy = y2 - y0; wz = z2 - z0;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (nl < 1e-12) return true;
    if (nx * ox + ny * oy + nz * oz < 0.5 * nl * Math.sqrt(ox * ox + oy * oy + oz * oz)) return true;
    // No slivers: area against the squared edge lengths (1 for equilateral).
    const vx = x2 - x1, vy = y2 - y1, vz = z2 - z1;
    const s2 = ux * ux + uy * uy + uz * uz + wx * wx + wy * wy + wz * wz + vx * vx + vy * vy + vz * vz;
    return 3.4641 * nl / s2 < 0.12;
  };

  let live = nt;
  while (hn > 0) {
    const e = popTop();
    const a = ea[e], b = eb[e];
    if (vdead[a] || vdead[b] || ver[a] !== eva[e] || ver[b] !== evb[e]) continue;
    prune(a); prune(b);
    // Link condition: a and b share exactly the two neighbours across the edge.
    stampNow++;
    for (let c = head[a]; c >= 0; c = link[c]) {
      const T = c - (c % 3);
      stamp[tri[T]] = stamp[tri[T + 1]] = stamp[tri[T + 2]] = stampNow;
    }
    const mark = stampNow;
    stampNow++;
    let shared = 0;
    for (let c = head[b]; c >= 0; c = link[c]) {
      const T = c - (c % 3);
      for (let k = 0; k < 3; k++) {
        const v = tri[T + k];
        if (v !== a && v !== b && stamp[v] === mark) { stamp[v] = stampNow; shared++; }
      }
    }
    if (shared !== 2) continue;
    placeCost(a, b);
    A = a; B = b;
    let ok = true;
    for (let c = head[a]; c >= 0 && ok; c = link[c]) {
      const T = c - (c % 3);
      if (tri[T] !== b && tri[T + 1] !== b && tri[T + 2] !== b && bad(T / 3)) ok = false;
    }
    for (let c = head[b]; c >= 0 && ok; c = link[c]) {
      const T = c - (c % 3);
      if (tri[T] !== a && tri[T + 1] !== a && tri[T + 2] !== a && bad(T / 3)) ok = false;
    }
    if (!ok) continue;
    // Collapse b into a, at (tx, ty, tz).
    pos[a * 3] = tx; pos[a * 3 + 1] = ty; pos[a * 3 + 2] = tz;
    for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i];
    vdead[b] = 1;
    ver[a]++;
    let tail = -1;
    for (let c = head[b]; c >= 0; c = link[c]) {
      const T = c - (c % 3);
      if (tri[T] === a || tri[T + 1] === a || tri[T + 2] === a) { if (!tdead[T / 3]) { tdead[T / 3] = 1; live--; } }
      else tri[c] = a;
      tail = c;
    }
    if (tail >= 0) { link[tail] = head[a]; head[a] = head[b]; }
    head[b] = -1;
    prune(a);
    stampNow++;
    for (let c = head[a]; c >= 0; c = link[c]) {
      const T = c - (c % 3);
      for (let k = 0; k < 3; k++) {
        const v = tri[T + k];
        if (v === a || stamp[v] === stampNow) continue;
        stamp[v] = stampNow;
        push(a, v);
      }
    }
  }

  // Pack what's left.
  const remap = new Int32Array(nv).fill(-1);
  let n = 0, w = 0;
  const I = new Uint32Array(live * 3);
  for (let t = 0; t < nt; t++) {
    if (tdead[t]) continue;
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k];
      if (remap[v] < 0) remap[v] = n++;
      I[w++] = remap[v];
    }
  }
  const P = new Float32Array(n * 3);
  for (let v = 0; v < nv; v++) {
    const r = remap[v];
    if (r >= 0) { P[r * 3] = pos[v * 3]; P[r * 3 + 1] = pos[v * 3 + 1]; P[r * 3 + 2] = pos[v * 3 + 2]; }
  }
  return { positions: P, indices: I };
}

function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

// For tests: the surface of any grid of values (negative inside).
export { marchingCubes as _marchingCubes };
