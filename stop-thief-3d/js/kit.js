// ---------- Building kit ----------
// Every model in the game is assembled here from simple shapes and baked into one mesh.
// Each vertex carries its own colour plus aMat = (roughness, metalness, glow, surface layer),
// so one material can draw brick, brass, glass and neon in a single draw call.

import * as THREE from 'three';
import { L, TILE, SIGN_COLS, SIGN_ROWS } from './textures.js';

const colCache = new Map();
export function lin(hex){
  if (hex.isColor) return hex;
  let c = colCache.get(hex); if (!c){ c = new THREE.Color(hex); colCache.set(hex, c); } return c;
}
export function shade(hex, f){ const c = new THREE.Color(hex); const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h, h.s, THREE.MathUtils.clamp(h.l*f, 0, 1)); }
export const mixc = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export function rand(seed){ let a = (seed*2654435761) >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi-lo)*f(); f.int = (lo, hi) => Math.floor(f.range(lo, hi+1)); f.pick = arr => arr[Math.floor(f()*arr.length)]; f.chance = p => f() < p; return f; }

const geos = new Map();
const geo = (key, make) => { let g = geos.get(key); if (!g){ g = make(); geos.set(key, g); } return g; };

/** Rounded box: every face is a small grid pushed out onto rounded edges. */
function roundedBox(w, h, d, r, seg){
  r = Math.min(r, w/2-1e-4, h/2-1e-4, d/2-1e-4);
  const g = { p:[], n:[], u:[], i:[] }; const half = [w/2, h/2, d/2];
  const ts = []; for (let i = 0; i <= seg; i++) ts.push([-1, i/seg]); for (let i = 0; i <= seg; i++) ts.push([1, i/seg]);
  const N = ts.length;
  for (const [ax, dir, ua, va] of [[0,1,2,1],[0,-1,2,1],[1,1,0,2],[1,-1,0,2],[2,1,0,1],[2,-1,0,1]]){
    const base = g.p.length/3; const flip = (ax===0 ? -dir : ax===1 ? -dir : dir);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){
      const angs = [ts[i], ts[j]].map(([sd, t]) => sd < 0 ? -(1-t) : t);  // -1..0 | 0..1 across the bevel
      const n = [0,0,0]; n[ax] = dir; n[ua] = Math.tan(angs[0]*Math.PI/4); n[va] = Math.tan(angs[1]*Math.PI/4);
      const l = Math.hypot(...n); for (let k = 0; k < 3; k++) n[k] /= l;
      const c = [0,0,0]; c[ax] = dir*(half[ax]-r); c[ua] = ts[i][0]*(half[ua]-r); c[va] = ts[j][0]*(half[va]-r);
      const p = c.map((v, k) => v + n[k]*r);
      g.p.push(...p); g.n.push(...n); g.u.push(p[ua]*(flip>0?1:-1), p[va]);
    }
    for (let j = 0; j < N-1; j++) for (let i = 0; i < N-1; i++){
      const a = base+j*N+i, b = a+1, c = a+N, e = c+1;
      if (flip > 0) g.i.push(a,b,e, a,e,c); else g.i.push(a,e,b, a,c,e);
    }
  }
  return g;
}

function fromThree(bg){ const p = bg.attributes.position, n = bg.attributes.normal, u = bg.attributes.uv;
  return { p:Array.from(p.array), n:Array.from(n.array), u:u ? Array.from(u.array) : new Array(p.count*2).fill(0), i: bg.index ? Array.from(bg.index.array) : [...Array(p.count).keys()] }; }

const V = new THREE.Vector3(), NM = new THREE.Matrix3(), TM = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();

export class Kit {
  constructor(){ this.main = bucket(); this.sign = bucket(); this.mat = new THREE.Matrix4(); this.stack = []; this.def = {}; this.low = false; this.lite = false; }
  /** Segment count, cut down when building a light version for distant streets or slower devices. */
  n_(n, least = 5){ return this.lite ? Math.max(least, Math.round(n*0.6)) : n; }

  /** Do something in a moved/turned/scaled frame. */
  at(x, y, z, ry, fn, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx){
    this.stack.push(this.mat.clone());
    this.mat.multiply(TM.compose(P3.set(x,y,z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S3.set(sx,sy,sz)));
    fn(this); this.mat.copy(this.stack.pop()); return this;
  }

  /** o: { c colour, r rough, me metal, e glow, l layer, uv scale, pos, rot, sc, grad:[bottom colour, top colour] } */
  push(g, o = {}, buck = this.main){
    o = { ...this.def, ...o };
    const l = o.l || 0, uvs = (o.uv ?? 1) / (o.world ? 1 : TILE[l]);
    const c = lin(o.c ?? 0xffffff);
    const m = TM.compose(P3.set(...(o.pos || [0,0,0])), Q.setFromEuler(E.set(...(o.rot || [0,0,0]))), S3.set(...(typeof o.sc === 'number' ? [o.sc,o.sc,o.sc] : o.sc || [1,1,1]))).premultiply(this.mat);
    NM.getNormalMatrix(m); const flip = m.determinant() < 0;
    const base = buck.p.length/3; const cnt = g.p.length/3;
    let y0 = Infinity, y1 = -Infinity; if (o.grad){ for (let i = 0; i < cnt; i++){ const y = g.p[i*3+1]; if (y<y0) y0=y; if (y>y1) y1=y; } }
    const ca = o.grad && lin(o.grad[0]), cb = o.grad && lin(o.grad[1]);
    const rough = o.r ?? 0.8, me = o.me ?? 0, e = o.e ?? 0;
    const cr = g.t ? 1/g.t : 1;
    for (let i = 0; i < cnt; i++){
      V.set(g.p[i*3], g.p[i*3+1], g.p[i*3+2]); const vy = V.y; V.applyMatrix4(m); buck.p.push(V.x, V.y, V.z);
      V.set(g.n[i*3], g.n[i*3+1], g.n[i*3+2]).applyMatrix3(NM).normalize(); buck.n.push(V.x, V.y, V.z);
      const su = (g.us||1), sv = (g.vs||1); 
      if (o.turn) buck.u.push(g.u[i*2+1]*sv*uvs, g.u[i*2]*su*uvs); else buck.u.push(g.u[i*2]*su*uvs, g.u[i*2+1]*sv*uvs);
      if (o.grad){ const t = (vy-y0)/(y1-y0||1); buck.c.push(ca.r+(cb.r-ca.r)*t, ca.g+(cb.g-ca.g)*t, ca.b+(cb.b-ca.b)*t); }
      else buck.c.push(c.r, c.g, c.b);
      buck.m.push(rough, me, e, l);
    }
    for (let i = 0; i < g.i.length; i += 3) flip ? buck.i.push(base+g.i[i], base+g.i[i+2], base+g.i[i+1]) : buck.i.push(base+g.i[i], base+g.i[i+1], base+g.i[i+2]);
    return this;
  }

  /** Plain box; origin at its centre unless o.base (then it stands on y). */
  box(w, h, d, o = {}){
    const x = w/2, y = h/2, z = d/2, oy = o.base ? y : 0;
    const g = { p:[], n:[], u:[], i:[] };
    const face = (a,b,c,e, n, uw, vh) => { const s = g.p.length/3; for (const v of [a,b,c,e]){ g.p.push(v[0], v[1]+oy, v[2]); g.n.push(...n); } g.u.push(0,0, uw,0, uw,vh, 0,vh); g.i.push(s,s+1,s+2, s,s+2,s+3); };
    face([-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],[0,0,1],w,h); face([x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z],[0,0,-1],w,h);
    face([x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z],[1,0,0],d,h); face([-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z],[-1,0,0],d,h);
    face([-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z],[0,1,0],w,d); if (!o.nobottom) face([-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z],[0,-1,0],w,d);
    return this.push(g, o);
  }
  /** Box with soft edges. */
  rbox(w, h, d, r = 0.04, o = {}){
    if (this.lite) return this.box(w, h, d, o); const seg = o.seg || (this.low ? 1 : 2); const g = geo(`rb${w},${h},${d},${r},${seg}`, () => roundedBox(w,h,d,r,seg));
    return this.push(g, o.base ? { ...o, pos:[(o.pos?.[0]||0), (o.pos?.[1]||0)+h/2, (o.pos?.[2]||0)] } : o);
  }
  cyl(rt, rb, h, o = {}){
    const n = this.n_(o.n || (this.low ? 10 : 14)); const g = geo(`cy${rt},${rb},${h},${n},${!!o.open},${o.arc||0}`, () => { const q = fromThree(new THREE.CylinderGeometry(rt, rb, h, n, 1, !!o.open, 0, o.arc || Math.PI*2)); q.us = Math.PI*2*Math.max(rt,rb); q.vs = h; return q; });
    return this.push(g, o.base ? { ...o, pos:[(o.pos?.[0]||0), (o.pos?.[1]||0)+h/2, (o.pos?.[2]||0)] } : o);
  }
  cone(r, h, o = {}){ return this.cyl(0.0001, r, h, o); }
  sph(r, o = {}){ const a = this.n_(o.n || (this.low ? (r < 0.1 ? 7 : r < 0.3 ? 10 : 14) : 16)), b = this.lite ? Math.max(3, Math.round((o.m || a*0.7)*(o.m ? 0.7 : 1))) : o.m || Math.round(a*0.7); const g = geo(`sp${a},${b},${o.cap||0}`, () => { const q = fromThree(new THREE.SphereGeometry(1, a, b, 0, Math.PI*2, 0, o.cap || Math.PI)); q.us = 6; q.vs = 3; return q; });
    const s = typeof o.sc === 'number' ? [o.sc,o.sc,o.sc] : o.sc || [1,1,1]; return this.push(g, { ...o, sc:s.map(v => v*r), uv:(o.uv??1)*r }); }
  ico(r, o = {}){ const g = geo(`ic${o.det||0}`, () => { const b = new THREE.IcosahedronGeometry(1, o.det||0); if (o.det) { /* smooth-ish facets are fine */ } return fromThree(b); });
    const s = typeof o.sc === 'number' ? [o.sc,o.sc,o.sc] : o.sc || [1,1,1]; return this.push(g, { ...o, sc:s.map(v => v*r) }); }
  /** Lumpy leafy ball. */
  bush(r, o = {}){ const seed = o.seed || 1; const det = this.lite ? 1 : 3; const g = geo(`bu${seed},${det}`, () => { const b = new THREE.IcosahedronGeometry(1, det); const R = rand(seed); const lobes = [...Array(9)].map(() => new THREE.Vector3(R()-.5, R()-.5, R()-.5).normalize());
      const p = b.attributes.position; for (let i = 0; i < p.count; i++){ V.fromBufferAttribute(p, i).normalize(); let q = 0; for (const lb of lobes) q = Math.max(q, Math.pow(Math.max(0, V.dot(lb)), 7)); V.multiplyScalar(0.8+0.3*q); p.setXYZ(i, V.x, V.y, V.z); }
      const w = weld(b); const u = []; for (let i = 0; i < w.p.length; i += 3) u.push(Math.atan2(w.p[i], w.p[i+2])/Math.PI*2, w.p[i+1]*1.4); w.u = u; return w; });
    const s = typeof o.sc === 'number' ? [o.sc,o.sc,o.sc] : o.sc || [1,1,1]; return this.push(g, { l:L.leaves, world:1, uv:Math.max(1, r), r:0.9, ...o, sc:s.map(v => v*r) }); }
  cap(r, len, o = {}){ const n = this.n_(o.n || 12), cs = this.lite ? 2 : 5; const g = geo(`ca${r},${len},${n},${cs}`, () => { const q = fromThree(new THREE.CapsuleGeometry(r, len, cs, n)); q.us = 6*r; q.vs = len+r*2; return q; }); return this.push(g, o); }
  torus(r, t, o = {}){ const tn = this.n_(o.n||20, 6), tm = this.n_(o.m||8, 4); const g = geo(`to${r},${t},${o.arc||0},${tn},${tm}`, () => { const q = fromThree(new THREE.TorusGeometry(r, t, tm, tn, o.arc || Math.PI*2)); q.us = 6*r; q.vs = 6*t; return q; }); return this.push(g, o); }
  /** Spin a profile [[radius, y], …] around the y axis. */
  lathe(pts, o = {}){ const ln = this.n_(o.n||20, 7); const g = geo('la'+JSON.stringify(pts)+ln+(o.arc ? ','+o.arc : ''), () => { const q = fromThree(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), ln, 0, o.arc || Math.PI*2)); let mx = 0; pts.forEach(p => mx = Math.max(mx, p[0])); q.us = mx*6; q.vs = Math.abs(pts[pts.length-1][1]-pts[0][1]) || 1; return q; }); return this.push(g, o); }
  /** Push a flat outline [[x,y],…] out along z, centred. o.bevel rounds the edges. */
  slab(pts, depth, o = {}){ const b = o.bevel || 0; const g = geo('sl'+JSON.stringify(pts)+depth+','+b+JSON.stringify(o.holes||0), () => {
      const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of o.holes || []) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
      const e = new THREE.ExtrudeGeometry(s, { depth:Math.max(0.001, depth-2*b), bevelEnabled:b>0, bevelSize:b, bevelThickness:b, bevelOffset:-b, bevelSegments:o.bs||2, curveSegments:6 }); e.translate(0,0,-depth/2+b); return b ? weld(e, 0.6) : fromThree(e); });
    return this.push(g, o); }
  /** Gable roof / tent prism: base w × d, ridge along x or z. */
  gable(w, h, d, o = {}){ const x = w/2, z = d/2; const g = { p:[], n:[], u:[], i:[] }; const sl = Math.hypot(z, h);
    const quad = (vs, uvs) => { const s = g.p.length/3; const a = new THREE.Vector3(...vs[1]).sub(new THREE.Vector3(...vs[0])), b = new THREE.Vector3(...vs[2]).sub(new THREE.Vector3(...vs[0])); const n = a.cross(b).normalize(); vs.forEach((v, i) => { g.p.push(...v); g.n.push(n.x,n.y,n.z); g.u.push(...uvs[i]); }); for (let i = 1; i < vs.length-1; i++) g.i.push(s, s+i, s+i+1); };
    quad([[-x,0,z],[x,0,z],[x,h,0],[-x,h,0]], [[0,0],[w,0],[w,sl],[0,sl]]); quad([[x,0,-z],[-x,0,-z],[-x,h,0],[x,h,0]], [[0,0],[w,0],[w,sl],[0,sl]]);
    quad([[x,0,z],[x,0,-z],[x,h,0]], [[0,0],[d,0],[z,h]]); quad([[-x,0,-z],[-x,0,z],[-x,h,0]], [[0,0],[d,0],[z,h]]); return this.push(g, o); }
  /** Round tube through points. */
  tube(pts, r, o = {}){ const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const q = fromThree(new THREE.TubeGeometry(cv, this.n_(o.seg || pts.length*4, 3), r, this.n_(o.n || 6, 4), false)); q.us = cv.getLength(); q.vs = r*6; return this.push(q, o); }
  /** Flat ground, sliced along z so it can follow the curves. Texture lines up in metres. */
  ground(x0, x1, z0, z1, y, o = {}){ const n = Math.max(1, Math.round(Math.abs(z1-z0)/(o.step || 2))), m = o.across || 1; const g = { p:[], n:[], u:[], i:[] };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++){ const z = z0+(z1-z0)*i/n, x = x0+(x1-x0)*j/m; g.p.push(x, y, z); g.n.push(0,1,0); g.u.push(x, -z); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++){ const a = i*(m+1)+j, b = a+1, c = a+m+1, e = c+1; if (z1 < z0) g.i.push(a,b,e, a,e,c); else g.i.push(a,e,b, a,c,e); } return this.push(g, o); }
  /** Upright strip along z facing +x or -x (face = 1 | -1), sliced like the ground. */
  side(x, z0, z1, y0, y1, face, o = {}){ const n = Math.max(1, Math.round(Math.abs(z1-z0)/(o.step || 2))); const g = { p:[], n:[], u:[], i:[] };
    for (let i = 0; i <= n; i++) for (const y of [y0, y1]){ const z = z0+(z1-z0)*i/n; g.p.push(x, y, z); g.n.push(face,0,0); g.u.push(-z*face, y); }
    for (let i = 0; i < n; i++){ const a = i*2; if ((z1 < z0) === (face > 0)) g.i.push(a,a+2,a+3, a,a+3,a+1); else g.i.push(a,a+3,a+2, a,a+1,a+3); } return this.push(g, o); }
  /** Painted board from the sign atlas. Faces +z. */
  board(idx, w, h, o = {}){ const cx = idx%SIGN_COLS, cy = Math.floor(idx/SIGN_COLS), pad = 0.004; const u0 = cx/SIGN_COLS+pad, u1 = (cx+1)/SIGN_COLS-pad, v1 = 1-cy/SIGN_ROWS-pad, v0 = 1-(cy+1)/SIGN_ROWS+pad;
    const x = w/2, y = h/2; const g = { p:[-x,-y,0, x,-y,0, x,y,0, -x,y,0], n:[0,0,1,0,0,1,0,0,1,0,0,1], u:[u0,v0,u1,v0,u1,v1,u0,v1], i:[0,1,2,0,2,3] };
    return this.push(g, { ...o, world:1, uv:1 }, this.sign); }

  build(which = 'main'){ const b = this[which]; if (!b.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(b.m, 4));
    g.setIndex(b.p.length/3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1)); g.computeBoundingSphere(); return g; }
}
function bucket(){ return { p:[], n:[], u:[], c:[], m:[], i:[] }; }

/** Merge touching vertices and average their normals (within a crease limit). */
function weld(bg, crease = -1){
  const q = fromThree(bg.index ? bg.toNonIndexed() : bg); const cnt = q.p.length/3; const fn = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < cnt; i += 3){ a.fromArray(q.p, i*3); b.fromArray(q.p, i*3+3); c.fromArray(q.p, i*3+6); b.sub(a); c.sub(a); b.cross(c); for (let k = 0; k < 3; k++) fn.push(b.clone()); }
  const map = new Map(); for (let i = 0; i < cnt; i++){ const k = [0,1,2].map(j => Math.round(q.p[i*3+j]*2000)).join(); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
  const n = new Array(cnt*3);
  for (const list of map.values()) for (const i of list){ const me = fn[i].clone().normalize(); a.set(0,0,0); for (const j of list){ if (b.copy(fn[j]).normalize().dot(me) >= crease) a.add(fn[j]); } a.normalize(); n[i*3]=a.x; n[i*3+1]=a.y; n[i*3+2]=a.z; }
  q.n = n; return q;
}
