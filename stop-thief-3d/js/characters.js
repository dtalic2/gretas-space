// ---------- The cast ----------
// The six police officers, the five crooks, Biscuit the police dog and the townsfolk. Everyone is
// built from the kit, faces +z, and is posed by joint angles that ease towards a target.

import * as THREE from 'three';
import { Kit, shade } from './kit.js';
import { L } from './textures.js';
import { uber } from './materials.js';

export const heroMat = uber({ hero:true, noweather:true, env:0.85 });
const PI = Math.PI, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp;

// ---------- stick-on lettering ----------
let decal = null;
const DECALS = ['POLICE', 'SWAG', 'CAKES', 'GEMS', 'TOYS', 'PRIZES', '★', 'K9'];
function decalMat(){
  if (decal) return decal;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  DECALS.forEach((t, i) => { const y = i*128+64; let f = 112; do { g.font = `${f}px "Lilita One", sans-serif`; f -= 4; } while (g.measureText(t).width > 960);
    g.fillStyle = i === 0 || i === 7 ? '#ffffff' : '#3a2413'; g.save(); g.translate(512, y+6); g.scale(1.35, 1); if (g.measureText(t).width*1.35 > 1000) g.scale(1000/(g.measureText(t).width*1.35), 1); g.fillText(t, 0, 0); g.restore(); });
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8;
  return decal = new THREE.MeshStandardMaterial({ map:m, transparent:true, roughness:0.6, polygonOffset:true, polygonOffsetFactor:-2, depthWrite:false });
}
/** Flat lettering on a small rectangle, facing +z. */
export function flatText(word, w, h){ const i = DECALS.indexOf(word), g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let j = 0; j < u.count; j++) u.setY(j, 1-(i+1-u.getY(j))/8); const m = new THREE.Mesh(g, decalMat()); m.frustumCulled = false; return m; }
/** Lettering wrapped round a barrel shape. mid = angle it faces (0 = front). */
function wrapText(word, r, h, arc, mid, zs = 1){
  const i = DECALS.indexOf(word), n = 14; const p = [], nn = [], u = [], ix = [];
  for (let k = 0; k <= n; k++){ const t = k/n, a = mid + (t-0.5)*arc; for (const v of [0, 1]){ p.push(Math.sin(a)*r, (v-0.5)*h, Math.cos(a)*r*zs); nn.push(Math.sin(a), 0, Math.cos(a)); u.push(0.02+t*0.96, 1-(i+1-v)/8); } if (k < n){ const b = k*2; ix.push(b, b+2, b+3, b, b+3, b+1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, decalMat()); m.receiveShadow = true; return m;
}

const make = fn => { const k = new Kit(); fn(k); const m = new THREE.Mesh(k.build(), heroMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// Slice a profile into coloured hoops, for stripy jumpers.
function hoops(k, prof, cols, n, o = {}){
  const y0 = prof[0][1], y1 = prof[prof.length-1][1]; const at = y => { for (let i = 0; i < prof.length-1; i++){ const [r0, a] = prof[i], [r1, b] = prof[i+1]; if (y >= a-1e-6 && y <= b+1e-6) return r0+(r1-r0)*((y-a)/(b-a||1)); } return 0; };
  for (let i = 0; i < n; i++){ const a = y0+(y1-y0)*i/n, b = y0+(y1-y0)*(i+1)/n; const pts = []; for (let j = 0; j <= 4; j++){ const y = a+(b-a)*j/4; pts.push([Math.max(0, at(y)), y]); } k.lathe(pts, { ...o, c:cols[i%cols.length], n:24 }); }
}
const smooth = (pts, n = 4) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal'); return c.getPoints(pts.length*n).map(v => [Math.max(0, +v.x.toFixed(4)), +v.y.toFixed(4)]); };

export const REST = { y:0, z:0, bx:0, bz:0, by:0, tx:0, ty:0, tz:0, hx:0, hy:0, hz:0, aLx:0, aLz:0.14, aLy:0, eL:-0.25, aRx:0, aRz:0.14, aRy:0, eR:-0.25, lLx:0, lLz:0.04, kL:0, lRx:0, lRz:0.04, kR:0, sq:0 };

/** Shared skeleton, posing and little signs of life. */
export class Toon {
  constructor(o = {}){
    this.o = o; this.root = new THREE.Group(); this.flip = group(this.root);
    const leg = this.legLen = o.leg ?? 0.56; this.body = group(this.flip, 0, leg, 0);
    this.torso = group(this.body); this.legL = group(this.body, o.hip ?? 0.14, 0.02, 0); this.legR = group(this.body, -(o.hip ?? 0.14), 0.02, 0);
    this.shinL = group(this.legL, 0, -leg*0.47, 0); this.shinR = group(this.legR, 0, -leg*0.47, 0);
    const sh = this.shoulder = o.shoulder ?? [0.29, 0.44]; this.armL = group(this.torso, sh[0], sh[1], 0); this.armR = group(this.torso, -sh[0], sh[1], 0);
    const ua = o.upper ?? 0.23; this.foreL = group(this.armL, 0, -ua, 0); this.foreR = group(this.armR, 0, -ua, 0); this.handL = group(this.foreL, 0, -(o.fore ?? 0.24), 0); this.handR = group(this.foreR, 0, -(o.fore ?? 0.24), 0);
    this.head = group(this.torso, 0, o.neck ?? 0.58, 0); this.eyes = group(this.head); this.brows = group(this.head); this.mouths = {};
    this.p = { ...REST }; this.t = { ...REST }; this.phase = 0; this.blink = 2; this.time = Math.random()*9; this.swing = 0;
    this.root.scale.setScalar(o.size ?? 1);
  }
  mouth(name){ if (this.mood === name) return; this.mood = name; for (const k in this.mouths) this.mouths[k].visible = k === name; }
  set(t, rate = 14){ Object.assign(this.t, REST, t); this.rate = rate; }
  snap(){ Object.assign(this.p, this.t); }

  // ---------- poses ----------
  run(dt, speed, k = 1){
    this.phase += dt*speed*0.92/(this.legLen/0.56); const s = Math.sin(this.phase), c = Math.cos(this.phase), A = 1.02*k;
    this.set({ y:0.085*s*s*k-0.035, bx:0.20*k, tx:0.05, ty:s*0.20*k, bz:s*0.035, hx:-0.16*k, hy:-s*0.10, hz:-s*0.03,
      lLx:-s*A-0.18, lRx:s*A-0.18, kL:0.22+1.45*Math.max(0, c)*k, kR:0.22+1.45*Math.max(0, -c)*k,
      aLx:s*1.05*k+0.1, aRx:-s*1.05*k+0.1, aLz:0.24, aRz:0.24, eL:-1.5, eR:-1.5 }, 26);
  }
  /** Holding on to a wheel or a joystick, knees bent. */
  ride(lean = 0, sit = 0){ const b = Math.sin(this.time*9)*0.02; this.set({ y:b, tx:0.10, tz:lean, hx:-0.12, hz:-lean*0.6, aLx:-1.10+b, aRx:-1.10-b, aLz:0.02, aRz:0.02, eL:-0.55, eR:-0.55, lLx:-0.25-sit*1.2, lRx:-0.25-sit*1.2, kL:0.4+sit*0.9, kR:0.4+sit*0.9 }, 14); }
  idle(){ const b = Math.sin(this.time*2.1); this.set({ y:b*0.006, tx:0.02+b*0.012, aLz:0.18+b*0.015, aRz:0.18+b*0.015, eL:-0.3, eR:-0.3, hy:Math.sin(this.time*0.5)*0.25, hz:Math.sin(this.time*0.8)*0.04 }, 8); }
  jump(vy){ const u = clamp(vy/8, -1, 1); this.set({ bx:0.12-u*0.10, lLx:-1.25, kL:1.45, lRx:0.35-u*0.25, kR:0.9, aLx:-1.3-u*0.5, aRx:-0.4+u*0.4, aLz:0.75, aRz:0.95, eL:-0.55, eR:-0.75, hx:-0.12, sq:u*0.05 }, 18); }
  slide(){ this.set({ y:-this.legLen*0.70, bx:-0.98, tx:0.30, lLx:-0.52, kL:0.08, lRx:-0.95, kR:1.15, aLx:0.6, aLz:1.05, eL:-0.3, aRx:-0.7, aRz:0.95, eR:-0.5, hx:0.72 }, 22); }
  stumble(t){ const w = Math.sin(t*26); this.set({ bx:0.55+Math.sin(t*9)*0.12, y:-0.06, bz:w*0.16, lLx:-0.7+w*0.5, lRx:0.3-w*0.5, kL:0.7, kR:0.8, aLx:-2.1+w*0.7, aRx:-2.1-w*0.7, aLz:0.7, aRz:0.7, eL:-0.4, eR:-0.4, hx:-0.4 }, 20); }
  dive(){ this.set({ bx:1.42, y:-0.12, tx:-0.10, hx:-0.95, aLx:-2.85, aRx:-2.85, aLz:0.22, aRz:0.22, eL:-0.1, eR:-0.1, lLx:0.16, lRx:-0.10, kL:0.35, kR:0.75 }, 24); }
  flat(){ this.set({ bx:1.52, y:-this.legLen+0.20, aLx:-2.6, aRx:-2.6, aLz:0.8, aRz:0.8, hx:-0.25, lLz:0.25, lRz:0.25, lLx:0.05, lRx:0.02, kL:0.2 }, 22); }
  look(){ this.set({ ...this.t, ty:0.55, hy:1.35, hx:-0.05 }, this.rate); }
  salute(){ this.set({ tx:-0.06, aRx:-2.05, aRz:0.92, aRy:0.3, eR:-2.05, aLz:0.10, eL:-0.12, hx:-0.05, y:Math.sin(this.time*3)*0.005 }, 11); }
  cheer(){ const b = Math.abs(Math.sin(this.time*6.5)); this.set({ y:b*0.20-0.03, aLx:-2.75, aRx:-2.75, aLz:0.35+b*0.2, aRz:0.35+b*0.2, eL:-0.3, eR:-0.3, kL:0.6*(1-b), kR:0.6*(1-b), lLx:-0.3*(1-b), lRx:-0.3*(1-b), hx:-0.2 }, 16); }
  sad(){ this.set({ tx:0.26, hx:0.42+Math.sin(this.time*1.6)*0.05, aLx:0.42, aRx:0.42, aLz:-0.28, aRz:-0.28, eL:-0.50, eR:-0.50, hy:Math.sin(this.time*1.1)*0.22, y:-0.01 }, 9); }
  pant(){ const b = Math.sin(this.time*8); this.set({ bx:0.62+b*0.035, y:-0.10, lLx:-0.85, lRx:-0.75, kL:0.55, kR:0.45, aLx:-0.55, aRx:-0.55, aLz:0.20, aRz:0.20, eL:-0.15, eR:-0.15, hx:-0.15+b*0.06 }, 9); }
  whistle(){ this.set({ bx:0.12, tx:-0.05, aRx:-1.75, aRz:0.12, aRy:0.35, eR:-1.92, aLx:-1.55, aLz:0.35, eL:-0.12, hx:-0.08, y:Math.sin(this.time*22)*0.008 }, 16); }
  point(){ this.set({ bx:0.22, aRx:-1.62, aRz:0.08, eR:-0.05, aLz:0.5, eL:-1.35, lLx:-0.45, kL:0.35, lRx:0.32 }, 15); }
  think(){ const b = Math.sin(this.time*1.8); this.set({ aRx:-0.9, aRz:0.1, aRy:0.55, eR:-2.15, aLx:-0.35, aLz:0.10, aLy:0.7, eL:-1.65, hz:0.10, hx:0.02+b*0.02, y:b*0.005 }, 9); }
  wave(){ const b = Math.sin(this.time*9); this.set({ aRx:-0.2, aRz:2.55+b*0.28, eR:-0.35, aLz:0.35, eL:-1.5, hz:0.10, y:Math.abs(b)*0.01 }, 12); }
  tiptoe(dt, v){ this.phase += dt*v; const s = Math.sin(this.phase), c = Math.cos(this.phase); this.set({ bx:0.30, y:0.03+0.05*Math.abs(s), lLx:-0.6-s*0.6, lRx:-0.6+s*0.6, kL:0.8+0.6*c, kR:0.8-0.6*c, aLx:-1.1, aRx:-1.1, aLz:0.45, aRz:0.45, eL:-1.3, eR:-1.3, hx:-0.2, hy:Math.sin(this.time*3)*0.6 }, 16); }

  update(dt){
    this.time += dt; const p = this.p, t = this.t, r = this.rate || 14; for (const k in p) p[k] = damp(p[k], t[k], r, dt);
    this.body.position.y = this.legLen + p.y; this.body.position.z = p.z; this.body.rotation.set(p.bx, p.by, p.bz, 'YXZ'); this.torso.rotation.set(p.tx, p.ty, p.tz, 'YXZ'); this.head.rotation.set(p.hx, p.hy, p.hz, 'YXZ');
    this.armL.rotation.set(p.aLx, p.aLy, p.aLz, 'YXZ'); this.armR.rotation.set(p.aRx, -p.aRy, -p.aRz, 'YXZ'); this.foreL.rotation.x = p.eL; this.foreR.rotation.x = p.eR;
    this.legL.rotation.set(p.lLx, 0, p.lLz, 'YXZ'); this.legR.rotation.set(p.lRx, 0, -p.lRz, 'YXZ'); this.shinL.rotation.x = p.kL; this.shinR.rotation.x = p.kR;
    this.torso.scale.set(1-p.sq*0.6, 1+p.sq, 1-p.sq*0.6);
    this.blink -= dt; if (this.blink < 0) this.blink = 1.5+Math.random()*3; const b = this.blink < 0.13 ? 0.08 : 1; this.eyes.scale.y = damp(this.eyes.scale.y, b*(this.wide ? 1.22 : 1), 40, dt);
    this.extra?.(dt);
  }
}

// ---------- shared bits ----------
const NAVY2 = 0x17305f, GOLD = 0xffc23a;
const cloth = (c, o = {}) => ({ c, l:L.fabric, uv:1.4, r:0.86, ...o }), shiny = (c, o = {}) => ({ c, r:0.22, ...o }), metal = (c, o = {}) => ({ c, r:0.26, me:1, ...o });

function limb(k, r0, r1, len, o){ k.sph(r0, { ...o, n:14 }); k.cyl(r0, r1, len, { ...o, n:14, pos:[0, -len/2, 0] }); k.sph(r1, { ...o, n:14, pos:[0, -len, 0] }); }
function shoe(k, y, c, o = {}){ const w = o.w || 0.17, l = o.len || 0.31; k.rbox(w, 0.13, l, 0.06, { ...shiny(c), pos:[0, y+0.015, 0.055], seg:3 }); k.sph(w*0.52, { ...shiny(c), pos:[0, y+0.03, 0.055+l*0.28], sc:[1, 0.72, 0.9] }); k.rbox(w+0.02, 0.035, l+0.02, 0.015, { c:o.sole || 0x14100e, r:0.8, pos:[0, y-0.05, 0.055] }); }
function hand(k, c, o = {}){ const m = { c, r:0.7, ...o }; k.sph(0.088, { ...m, sc:[0.88, 1.08, 0.72], pos:[0, -0.045, 0] }); k.sph(0.036, { ...m, sc:[1, 1.5, 1], pos:[(o.side || 1)*-0.062, -0.03, 0.045] }); for (let i = 0; i < 3; i++) k.sph(0.033, { ...m, sc:[1, 1.35, 1.1], pos:[-0.045+i*0.045, -0.115, 0.012] }); }
function eyePair(toon, o = {}){
  const x = o.x ?? 0.115, y = o.y ?? 0.32, z = o.z ?? 0.275, r = o.r ?? 0.088; toon.eyes.position.y = y;
  toon.eyes.add(make(k => { for (const s of [-1, 1]){ k.sph(r, { c:0xffffff, r:0.12, sc:[0.86, 1.12, 0.52], pos:[s*x, 0, z] }); k.sph(r*0.56, { c:o.iris || 0x4a2c17, r:0.1, e:o.glow || 0, sc:[0.92, 1.1, 0.5], pos:[s*x-s*0.008, -0.002, z+r*0.34] }); k.sph(r*0.36, { c:0x050505, r:0.06, sc:[1, 1.1, 0.5], pos:[s*x-s*0.008, -0.002, z+r*0.50] }); k.sph(r*0.15, { c:0xffffff, e:0.8, pos:[s*x+r*0.16, r*0.28, z+r*0.62] }); } }));
}
const loop = (r, t, arc, o) => ({ ...o, arc, n:16, m:8 });

// ---------- the police officers ----------
// Everyone you can play as. They all run and fly just as fast; only the looks differ.
// plane = colours of their police plane: body, wings, trim.
export const OFFICERS = {
  bobby:  { name:'Bobby',  line:'Big moustache, even bigger heart.', skin:0xf0b48c, ear:0xd98f6c, cheek:0xee8d78, nose:0xe99a76, hair:0x5b3418, iris:0x2d6fb8, tash:1, style:'short', coat:0x2350a8, plane:[0xf6f8fc, 0x2350a8, 0xffd21f] },
  greta:  { name:'Greta',  line:'Quick as a flash and never gives up.', size:0.94, skin:0xf9d2b4, ear:0xe5a585, cheek:0xff9d94, nose:0xf0a98c, hair:0xe8aa38, iris:0x2f9a63, lashes:1, freckles:1, style:'plaits', ribbon:0xff3f7f, coat:0x2f63cc, plane:[0xfff3f8, 0xff5f9e, 0xffd21f] },
  amara:  { name:'Amara',  line:'Spots a crook from a mile away.', skin:0x8d5637, ear:0x6e3f27, cheek:0xa8553d, nose:0x7c4729, hair:0x1c1212, iris:0x3a2212, lashes:1, lips:0xb8324a, style:'puffs', ribbon:0xffc23a, coat:0x1f4796, plane:[0xfff6e6, 0xff7a1f, 0x21b8a8] },
  arjun:  { name:'Arjun',  line:'Calm, kind and very hard to fool.', size:1.04, skin:0xbd8050, ear:0x99623a, cheek:0xc9795a, nose:0xa96b42, hair:0x15100e, iris:0x3a2212, beard:1, style:'turban', coat:0x23478c, plane:[0xf6f8fc, 0x1f9a5c, 0xffb01f] },
  gladys: { name:'Gladys', line:'Seventy years young and super speedy.', size:0.95, skin:0xf5cbb4, ear:0xe0a28a, cheek:0xff8f92, nose:0xee9f8c, hair:0xe6e9f0, brow:0xb4bac8, iris:0x5a7fb8, lashes:1, specs:1, lips:0xd8506a, style:'bun', coat:0x6350bd, plane:[0xfbf6ff, 0x8a5be0, 0x7fe0c8] },
  bolt:   { name:'Bolt',   line:'A robot who runs on doughnuts.', skin:0xc3cedb, ear:0x6c7a8c, cheek:0xff5a5a, nose:0xff4a3a, hair:0x6c7a8c, iris:0x19c8ff, robot:1, style:'robot', coat:0x2a7fa8, plane:[0xdfe7f0, 0x2b3550, 0x25d0ff] },
};
export const officer = id => OFFICERS[id] || OFFICERS.bobby;

export function makeCop(gear = {}, who = 'bobby'){
  const o = officer(who), t = new Toon({ size:o.size || 1 }); t.who = who; const gold = gear.gold; const U = gold ? 0xf2b01e : o.coat, U2 = gold ? 0x7a4a10 : NAVY2;
  const bot = o.robot, skin = bot ? metal(o.skin, { r:0.32, me:0.65 }) : { c:o.skin, r:0.58 }, hair = { c:o.hair, r:0.8 };
  t.torso.add(make(k => {
    k.lathe(smooth([[0.001,-0.06],[0.26,-0.055],[0.325,0.03],[0.345,0.15],[0.325,0.30],[0.285,0.42],[0.19,0.52],[0.10,0.555],[0.001,0.56]]), { ...cloth(U), sc:[1,1,0.86], n:28 });
    k.lathe([[0.30,-0.10],[0.372,-0.115],[0.374,-0.09],[0.332,0.05]], { ...cloth(U), sc:[1,1,0.88], n:28 });
    k.lathe([[0.340,0.030],[0.358,0.034],[0.360,0.105],[0.342,0.110]], { ...shiny(0x101014), sc:[1,1,0.87], n:28 });
    k.rbox(0.115, 0.095, 0.03, 0.012, { ...metal(GOLD), pos:[0, 0.07, 0.315] }); k.rbox(0.06, 0.045, 0.034, 0.008, { ...shiny(0x101014), pos:[0, 0.07, 0.318] });
    for (const y of [0.17, 0.265, 0.36]) k.sph(0.022, { ...metal(GOLD), pos:[0.0, y, 0.297-(y-0.17)*0.18], sc:[1,1,0.6] });
    // shirt, collar and tie
    k.slab([[-0.10,0],[0.10,0],[0.0,-0.17]], 0.02, { c:0xffffff, r:0.7, pos:[0, 0.535, 0.205], rot:[-0.52,0,0] });
    k.slab([[-0.032,0],[0.032,0],[0.045,-0.11],[0,-0.155],[-0.045,-0.11]], 0.022, { ...shiny(0x15151c, { r:0.45 }), pos:[0, 0.522, 0.222], rot:[-0.52,0,0] });
    for (const s of [-1, 1]){
      k.slab([[0,0],[0.115,0.02],[0.085,-0.085]], 0.022, { c:U, r:0.7, pos:[s*0.012, 0.545, 0.215], rot:[-0.5, s < 0 ? PI : 0, 0], bevel:0.004 });
      k.rbox(0.15, 0.035, 0.11, 0.015, { ...cloth(U2), pos:[s*0.225, 0.488, 0], rot:[0, 0, -s*0.42] }); k.sph(0.018, { ...metal(GOLD), pos:[s*0.255, 0.492, 0] });
      k.rbox(0.10, 0.045, 0.015, 0.006, { ...cloth(U2), pos:[s*0.155, 0.325, 0.246], rot:[-0.16, s*0.5, 0] });
    }
    star(k, 0.056, 0.02, { ...metal(GOLD), pos:[0.145, 0.405, 0.225], rot:[-0.35, 0.5, 0] });
    // radio, cuffs, holster pouches and baton on the belt
    k.rbox(0.065, 0.11, 0.045, 0.012, { ...shiny(0x1a1b20), pos:[-0.20, 0.385, 0.215], rot:[-0.25, -0.55, 0.1] }); k.cyl(0.008, 0.008, 0.10, { ...shiny(0x1a1b20), pos:[-0.215, 0.475, 0.20], n:8 });
    k.torus(0.05, 0.013, { ...metal(0xdfe6ee), pos:[0.17, -0.03, -0.295], rot:[0.2, 0.4, 0] }); k.torus(0.05, 0.013, { ...metal(0xdfe6ee), pos:[0.235, -0.05, -0.25], rot:[0.2, 1.0, 0] });
    k.rbox(0.10, 0.10, 0.06, 0.018, { ...shiny(0x15151a), pos:[-0.17, 0.05, -0.285], rot:[0, 0.5, 0] }); k.cyl(0.022, 0.026, 0.34, { ...shiny(0x15151a), pos:[-0.352, -0.03, -0.03], rot:[0.22, 0, 0.05], n:10 });
    k.cyl(0.10, 0.11, 0.09, { ...skin, pos:[0, 0.575, 0.0] }); if (bot) for (const y of [0.55, 0.585]) k.torus(0.108, 0.014, { ...metal(0x6c7a8c), pos:[0, y, 0], rot:[PI/2, 0, 0] });
    if (bot) [0xff4a3a, 0xffd23f, 0x3aff8a].forEach((c, i) => k.sph(0.022, { c, e:2.6, pos:[-0.20+i*0.055, 0.235, 0.285+i*0.008] }));
  }));
  const txt = wrapText('POLICE', 0.350, 0.165, 2.25, PI, 0.87); txt.position.y = 0.275; t.torso.add(txt);
  if (gear.cape) t.torso.add(cape(t));
  for (const s of ['L', 'R']){ const q = s === 'L' ? 1 : -1;
    t['arm'+s].add(make(k => { limb(k, 0.098, 0.082, 0.23, cloth(U)); }));
    t['fore'+s].add(make(k => { limb(k, 0.083, 0.070, 0.18, cloth(U)); k.cyl(0.083, 0.088, 0.045, { c:0xffffff, r:0.7, pos:[0, -0.185, 0] }); k.cyl(0.084, 0.084, 0.016, { ...metal(GOLD), pos:[0, -0.150, 0] }); }));
    t['hand'+s].add(make(k => hand(k, bot ? o.skin : 0xffffff, bot ? { side:q, r:0.3, me:0.65 } : { side:q })));
    t['leg'+s].add(make(k => { limb(k, 0.128, 0.100, 0.263, cloth(U2)); k.rbox(0.014, 0.24, 0.05, 0.005, { c:0x7fb2ff, r:0.7, pos:[q*0.112, -0.13, 0], rot:[0,0,-q*0.10] }); }));
    t['shin'+s].add(make(k => { limb(k, 0.100, 0.078, 0.20, cloth(U2)); shoe(k, -0.245, 0x111114); }));
  }
  // head
  t.head.add(make(k => {
    k.sph(0.325, { ...skin, n:28, pos:[0, 0.30, 0], sc:[1, 0.96, 0.95] }); k.sph(0.19, { ...skin, n:20, pos:[0, 0.13, 0.10], sc:[1.2, 0.72, 0.95] });
    for (const s of [-1, 1]){
      if (bot){ k.cyl(0.075, 0.085, 0.07, { ...metal(o.ear), pos:[s*0.335, 0.28, 0], rot:[0, 0, PI/2], n:8 }); k.sph(0.04, { c:0x19c8ff, e:2.2, pos:[s*0.372, 0.28, 0] }); k.sph(0.030, { c:o.cheek, e:1.2, pos:[s*0.215, 0.205, 0.245], sc:[1, 1, 0.5] }); continue; }
      k.sph(0.078, { ...skin, pos:[s*0.325, 0.28, -0.01], sc:[0.5, 1, 0.8] }); k.sph(0.045, { c:o.ear, r:0.7, pos:[s*0.342, 0.28, 0.008], sc:[0.4, 1, 0.8] }); k.sph(0.075, { c:o.cheek, r:0.7, pos:[s*0.205, 0.205, 0.225], sc:[1, 0.72, 0.42] });
      if (o.style === 'short') k.rbox(0.035, 0.15, 0.08, 0.016, { ...hair, pos:[s*0.305, 0.345, 0.085], rot:[0, s*0.3, 0] });
      if (o.lashes) for (let i = 0; i < 3; i++) k.cap(0.009, 0.045, { c:0x120c10, pos:[s*(0.172+i*0.024), 0.372+i*0.008-(i*i)*0.008, 0.290-i*0.022], rot:[0, 0, -s*(0.7+i*0.32)] });
      if (o.freckles) for (let i = 0; i < 4; i++) k.sph(0.010, { c:0xd98a5c, r:0.8, pos:[s*(0.135+(i%2)*0.05+(i>>1)*0.02), 0.232-(i>>1)*0.036, 0.298-(i%2)*0.022-(i>>1)*0.006], sc:[1, 1, 0.5], n:6 });
      if (o.style === 'puffs') k.torus(0.038, 0.009, { ...metal(GOLD), n:16, pos:[s*0.345, 0.17, 0.0], rot:[0, PI/2, 0] });
      if (o.specs && !gear.shades){ k.torus(0.104, 0.013, { ...metal(GOLD), n:24, pos:[s*0.116, 0.315, 0.345], rot:[0, s*0.2, 0] }); k.rbox(0.016, 0.016, 0.28, 0.005, { ...metal(GOLD), pos:[s*0.258, 0.335, 0.20], rot:[0, s*-0.34, 0] }); }
    }
    if (o.specs && !gear.shades) k.cap(0.010, 0.03, { ...metal(GOLD), pos:[0, 0.33, 0.366], rot:[0, 0, PI/2] });
    if (!bot) k.sph(0.336, { ...hair, n:24, pos:[0, 0.315, -0.022], sc:[1, 0.92, 0.95], rot:[-1.95, 0, 0], cap:1.12 }); else for (let i = 0; i < 9; i++){ const a = PI*(0.62+i*0.095); k.sph(0.016, { ...metal(o.ear), n:7, pos:[Math.sin(a)*0.318, 0.40, Math.cos(a)*0.302] }); }
    if (o.lashes) for (const s of [-1, 1]) k.sph(0.085, { ...hair, pos:[s*0.275, 0.415, 0.130], sc:[0.55, 1.05, 1.2], rot:[0.3, s*0.5, 0] }); // hair tucked under the cap
    const nose = o.lashes ? 0.056 : 0.078; k.sph(nose, { c:o.nose, r:bot ? 0.2 : 0.5, e:bot ? 0.9 : 0, pos:[0, 0.235, o.lashes ? 0.332 : 0.325], sc:[1.05, 0.92, 0.95] });
    if (o.beard){ k.bush(0.215, { ...hair, l:0, r:0.95, seed:5, pos:[0, 0.060, 0.105], sc:[1.30, 0.86, 0.92] }); for (const s of [-1, 1]) k.sph(0.085, { ...hair, r:0.95, pos:[s*0.262, 0.185, 0.085], sc:[0.6, 1.5, 1.0] }); }
    if (gear.tash){ for (const s of [-1, 1]){ k.tube([[s*0.01,0.16,0.335],[s*0.09,0.165,0.345],[s*0.17,0.145,0.30],[s*0.24,0.19,0.25],[s*0.255,0.25,0.235]], 0.038, { ...hair, r:0.75, n:10 }); k.sph(0.036, { ...hair, r:0.75, pos:[s*0.255, 0.255, 0.234] }); } }
    else if (o.tash || o.beard) for (const s of [-1, 1]){ k.sph(0.075, { ...hair, r:0.75, pos:[s*0.062, 0.160, 0.312], sc:[1.12, 0.58, 0.66], rot:[0, s*0.25, -s*0.25] }); k.sph(0.05, { ...hair, r:0.75, pos:[s*0.142, 0.138, 0.280], sc:[1.15, 0.52, 0.62], rot:[0, s*0.45, -s*0.45] }); }
    if (o.style === 'puffs'){ for (const s of [-1, 1]){ k.bush(0.215, { ...hair, l:L.leaves, uv:3, r:1, seed:3, pos:[s*0.345, 0.335, -0.185] }); k.torus(0.085, 0.030, { c:o.ribbon, r:0.45, pos:[s*0.255, 0.335, -0.135], rot:[0, s*(PI/2+0.5), 0] }); } }
    if (o.style === 'bun'){ k.sph(0.158, { ...hair, n:18, pos:[0, 0.305, -0.385], sc:[1.05, 1, 0.85] }); for (let i = 0; i < 3; i++) k.torus(0.135-i*0.035, 0.022, { ...hair, c:shade(o.hair, 0.9-i*0.04), n:20, pos:[0, 0.305, -0.455-i*0.022] }); k.cap(0.012, 0.36, { ...metal(0xff6fa8), pos:[0, 0.33, -0.40], rot:[0, 0, 1.15] }); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.sph(0.062, { ...hair, pos:[s*(0.300-i*0.012), 0.345-i*0.085, 0.120-i*0.035] }); }
    if (o.lips) k.sph(0.040, { c:o.lips, r:0.35, pos:[0, 0.126, 0.300], sc:[1.05, 0.42, 0.42] });
  }));
  if (o.style === 'plaits'){ t.plaits = [-1, 1].map(s => { const root = group(t.head, s*0.285, 0.235, -0.135); let par = root; const seg = []; for (let i = 0; i < 4; i++){ const g = group(par, i ? s*0.012 : 0, i ? -0.115 : 0, 0); g.add(make(k => { if (i < 3) for (const q of [-1, 1]) k.sph(0.078-i*0.007, { ...hair, n:12, pos:[q*0.026, -0.05, q*0.012], sc:[0.9, 1.05, 0.95], rot:[0, 0, q*0.5] }); if (i === 2) k.torus(0.044, 0.024, { c:o.ribbon, r:0.35, pos:[0, -0.115, 0], rot:[PI/2, 0, 0] }); if (i === 3){ k.cone(0.062, 0.15, { ...hair, n:10, pos:[0, -0.06, 0], rot:[PI, 0, 0] }); for (const q of [-1, 1]) k.slab([[0,-0.01],[0.095,-0.06],[0.095,0.06],[0,0.01]], 0.03, { c:o.ribbon, r:0.4, bevel:0.008, pos:[0, -0.005, 0.055], rot:[0, q < 0 ? PI : 0, 0] }); } })); seg.push(g); par = g; } return { s, seg }; }); }
  eyePair(t, { iris:o.iris, glow:bot ? 1.6 : 0 });
  t.brows.add(make(k => { for (const s of [-1, 1]) k.cap(o.lashes ? 0.014 : 0.022, 0.085, { c:o.brow || o.hair, r:0.8, pos:[s*0.122, 0.442, 0.290], rot:[0, s*0.35, PI/2-s*0.12] }); }));
  t.mouths.smile = make(k => { k.torus(0.072, 0.013, loop(0,0,PI*0.8,{ c:bot ? 0x19c8ff : o.beard ? 0xd88a7a : 0x7a2f22, e:bot ? 2 : 0, r:0.6, pos:[0, o.beard ? 0.118 : 0.122, o.beard ? 0.312 : o.lips ? 0.298 : 0.288], rot:[0.2, 0, PI+PI*0.1] })); });
  t.mouths.open = make(k => { const z = o.beard ? 0.022 : 0; k.sph(0.062, { c:bot ? 0x0e2a3a : 0x5a1518, r:0.7, pos:[0, 0.085, 0.278+z], sc:[1, 1.05, 0.45] }); k.sph(0.036, { c:bot ? 0x19c8ff : 0xe86a6a, e:bot ? 2 : 0, r:0.6, pos:[0, 0.058, 0.294+z], sc:[1, 0.6, 0.4] }); });
  for (const m of Object.values(t.mouths)) t.head.add(m); t.mouth('smile');
  if (gear.shades) t.head.add(make(k => { for (const s of [-1, 1]){ k.rbox(0.175, 0.115, 0.03, 0.03, { c:0x08080c, r:0.06, pos:[s*0.108, 0.325, 0.335], rot:[0, s*0.22, 0], seg:3 }); k.rbox(0.02, 0.02, 0.30, 0.006, { ...metal(GOLD), pos:[s*0.255, 0.345, 0.185], rot:[0, s*-0.22, 0] }); } k.rbox(0.06, 0.02, 0.02, 0.006, { ...metal(GOLD), pos:[0, 0.35, 0.35] }); }));
  // cap, or a turban with the same badge and squares
  t.cap = group(t.head, 0, 0.455, -0.015); t.cap.rotation.x = -0.09;
  const squares = (k, r, y) => { for (let i = 0; i < 28; i++) for (let j = 0; j < 2; j++){ const a = i/28*PI*2; if ((i+j)%2) k.box(0.073*r/0.322, 0.042, 0.012, { c:0xffffff, r:0.6, pos:[Math.sin(a)*r, y+j*0.042, Math.cos(a)*r], rot:[0, a, 0] }); } };
  if (o.style === 'turban') t.cap.add(make(k => {
    const C = gold ? 0xffd23f : 0x1b3a7c, W = cloth(C, { uv:2 }), W2 = cloth(shade(C, 1.16), { uv:2 });
    k.sph(0.325, { ...W, n:28, pos:[0, 0.045, -0.02], sc:[1, 0.88, 1.02], cap:1.75 });
    [[0.300,0.085],[0.285,0.130],[0.255,0.175],[0.210,0.215],[0.150,0.248],[0.080,0.268]].forEach(([r, y], i) => { for (const s of [-1, 1]) k.torus(r, 0.066, { ...(((i+(s > 0)) % 2) ? W : W2), n:30, m:10, pos:[s*0.010, y, -0.012-i*0.008], rot:[PI/2-0.10, s*(0.20-i*0.02), 0] }); });
    k.cyl(0.342, 0.338, 0.088, { c:0x122a5c, r:0.8, n:30, pos:[0, 0.020, 0] }); squares(k, 0.343, 0.000);
    k.torus(0.344, 0.010, { ...metal(GOLD), n:32, pos:[0, 0.068, 0], rot:[PI/2, 0, 0] });
    star(k, 0.098, 0.03, { ...metal(GOLD), pos:[0, 0.165, 0.372], rot:[-0.22, 0, 0] }); k.sph(0.034, { ...metal(0xffffff), pos:[0, 0.168, 0.390], sc:[1,1,0.5] });
    if (gear.braid) for (let i = 0; i < 15; i++){ const a = (i/14-0.5)*2.5; if (Math.abs(a) > 0.28) k.sph(0.026, { ...metal(GOLD), pos:[Math.sin(a)*0.384, 0.125, Math.cos(a)*0.372], sc:[1.4, 0.8, 0.7], rot:[0, a, 0.5] }); }
  }));
  else t.cap.add(make(k => {
    const C = gold ? 0xffd23f : 0x1d448f;
    if (bot){ k.cyl(0.014, 0.018, 0.20, { ...metal(0x8a97a8), pos:[0, 0.36, 0], n:8 }); k.sph(0.055, { c:0x19c8ff, e:3.2, pos:[0, 0.47, 0] }); k.torus(0.05, 0.012, { ...metal(0x8a97a8), pos:[0, 0.30, 0], rot:[PI/2, 0, 0] }); }
    k.cyl(0.318, 0.325, 0.125, { c:0x122a5c, r:0.8, n:30, pos:[0, 0.045, 0] });
    squares(k, 0.322, 0.024);
    k.lathe(smooth([[0.318,0.10],[0.40,0.165],[0.438,0.215],[0.415,0.262],[0.30,0.285],[0.12,0.292],[0.001,0.293]]), { ...cloth(C), n:30, rot:[0.05, 0, 0] });
    k.torus(0.427, 0.012, { c:0x122a5c, r:0.7, n:32, pos:[0, 0.236, 0.012], rot:[PI/2+0.05, 0, 0] });
    const v = []; for (let i = 0; i <= 14; i++){ const a = PI*i/14; v.push([Math.cos(a)*0.335, -Math.sin(a)*0.215]); } for (let i = 14; i >= 0; i--){ const a = PI*i/14; v.push([Math.cos(a)*0.318, -Math.sin(a)*0.02+0.02]); }
    k.slab(v, 0.026, { ...shiny(0x0b0b0f, { r:0.12 }), pos:[0, -0.028, 0.245], rot:[-PI/2+0.42, 0, 0], bevel:0.006 });
    k.cyl(0.332, 0.332, 0.018, { ...metal(GOLD), pos:[0, -0.008, 0.004], n:30 });
    star(k, 0.090, 0.03, { ...metal(GOLD), pos:[0, 0.082, 0.350], rot:[-0.12, 0, 0] }); k.sph(0.032, { ...metal(0xffffff), pos:[0, 0.084, 0.366], sc:[1,1,0.5] });
    if (gear.braid) for (let i = 0; i < 11; i++){ const a = (i/10-0.5)*1.9; k.sph(0.024, { ...metal(GOLD), pos:[Math.sin(a)*0.40, -0.052-Math.cos(a)*0.035, 0.13+Math.cos(a)*0.30], sc:[1.5, 0.7, 0.8], rot:[0, a, 0.5] }); }
  }));
  // things he holds
  t.whistleProp = make(k => { k.cyl(0.038, 0.038, 0.045, { ...metal(0xe8edf4), rot:[0, 0, PI/2], pos:[0, -0.10, 0.06] }); k.rbox(0.03, 0.028, 0.09, 0.008, { ...metal(0xe8edf4), pos:[0, -0.085, 0.105] }); }); t.whistleProp.visible = false; t.handR.add(t.whistleProp);
  t.donut = make(k => { k.torus(0.082, 0.045, { c:0xd9964f, r:0.75, pos:[0, -0.10, 0.10] }); k.torus(0.082, 0.040, { c:0xff7fb5, r:0.3, pos:[0, -0.10, 0.118], sc:[1,1,0.8] }); for (let i = 0; i < 12; i++){ const a = i*2.4; k.rbox(0.022, 0.009, 0.009, 0.003, { c:[0xfff176,0x7fe0ff,0xffffff,0x9be15d][i%4], pos:[Math.cos(a)*0.082, -0.10+Math.sin(a)*0.082, 0.152], rot:[0, 0, a*3] }); } }); t.donut.visible = false; t.handL.add(t.donut);
  t.extra = dt => { const w = t.time, v = t.speedK || 0; if (o.style !== 'turban') t.cap.position.y = 0.455 + Math.max(0, t.p.y)*0.35; t.capeUpdate?.(dt); t.plaits?.forEach(({ s, seg }) => seg.forEach((g, i) => { g.rotation.x = (i ? 0.10 : 0.12)+v*(i ? 0.16 : 0.62)+Math.sin(w*13-i*0.9+s)*0.12*(0.2+v); g.rotation.z = s*(i ? -0.02 : 0.20)+Math.sin(w*7-i*0.8+s)*0.07*(0.3+v); })); };
  return t;
}
export function star(k, r, d, o){ const p = []; for (let i = 0; i < 10; i++){ const a = PI/2+i*PI/5, q = i%2 ? r*0.48 : r; p.push([Math.cos(a)*q, Math.sin(a)*q]); } k.slab(p, d, { bevel:d*0.3, ...o }); }

function cape(t){
  const W = 5, H = 7, g = new THREE.PlaneGeometry(0.62, 0.86, W, H); g.translate(0, -0.43, 0); const base = g.attributes.position.array.slice(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color:0xd4202f, roughness:0.7, side:THREE.DoubleSide })); m.position.set(0, 0.50, -0.20); m.castShadow = true; m.frustumCulled = false;
  t.capeUpdate = () => { const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const v = -base[i*3+1]/0.86; const w = Math.sin(t.time*11-v*5+base[i*3]*4)*0.09*v; p.setXYZ(i, base[i*3]*(1+v*0.5), base[i*3+1]*(1-v*0.18), -0.06-v*(0.16+(t.speedK||0)*0.62)+w); } p.needsUpdate = true; g.computeVertexNormals(); };
  return m;
}

// ---------- the crooks ----------
// Each one is a recipe for the same skeleton: body shape, clothes, hat, face and loot.
export const CROOKS = {
  stan:   { size:1.0,  belly:1.12, leg:0.52, skin:0xf3bd98, stripes:[0x1b1b22, 0xf4f1e8], trousers:0x3b3b48, shoes:0x5a3a22, hat:'beanie', hatC:0x22222b, mask:0x15151a, nose:0xe58f72, stubble:1, loot:'CAKES', hair:0x2b1c12 },
  crook:  { size:1.10, belly:1.02, leg:0.58, skin:0xe0a57d, stripes:[0xc62f3a, 0xf6ead2], trousers:0x2a3550, shoes:0x3a2416, hat:'pirate', hatC:0x1c1c26, mask:0x15151a, patch:1, nose:0xd8866a, beard:0x20140d, loot:'SWAG', hair:0x20140d },
  light:  { size:1.04, belly:0.80, leg:0.64, skin:0xf7cdb2, stripes:[0x2a1b45, 0x33215a], trousers:0x1d1433, shoes:0x120c20, hat:'cat', hatC:0x2a1b45, mask:0xd6206f, nose:0xf0aa92, lashes:1, loot:'GEMS', hair:0xe23a7a, pony:1, gloves:0xd6206f },
  frost:  { size:0.96, belly:1.32, leg:0.46, skin:0xf5c0aa, stripes:[0x1f7f8c, 0xe9f6fb], trousers:0x2c4a63, shoes:0x6b4326, hat:'ushanka', hatC:0x8a5a34, mask:0x18323f, nose:0xff6a5a, beard:0xe9f3fb, scarf:0xe0403f, loot:'TOYS', hair:0xe9f3fb },
  prank:  { size:1.12, belly:0.86, leg:0.66, skin:0xf0c3a2, stripes:[0x7b2fbe, 0x7b2fbe, 0xffc93c], trousers:0x2ba36b, shoes:0xd6322e, hat:'jester', hatC:0x7b2fbe, mask:0x10101a, nose:0xff3b30, bignose:1, loot:'PRIZES', hair:0xf7f7f7, bow:0xffc93c, wild:1 },
};

export function makeCrook(id, hideLoot){
  const c = CROOKS[id]; const b = c.belly; const t = new Toon({ size:c.size, leg:c.leg, shoulder:[0.255+0.03*b, 0.44] }); t.crook = c; const st = c.stripes, S = { l:L.fabric, uv:1.4, r:0.88 };
  t.torso.add(make(k => {
    const prof = smooth([[0.001,-0.06],[0.24*b,-0.055],[0.305*b,0.04],[0.330*b,0.16],[0.300*b,0.31],[0.262,0.42],[0.18,0.52],[0.10,0.555],[0.001,0.56]]); hoops(k, prof, st, id === 'light' ? 3 : 9, { ...S, sc:[1,1,0.88] });
    k.torus(0.112, 0.034, { ...cloth(st[0]), pos:[0, 0.555, 0], rot:[PI/2, 0, 0] }); k.lathe([[0.300*b,0.0],[0.318*b,0.0],[0.322*b,0.055],[0.306*b,0.06]], { ...shiny(0x3a2415, { r:0.5 }), sc:[1,1,0.89], n:26 }); k.rbox(0.09, 0.075, 0.03, 0.01, { ...metal(0xcfd4da), pos:[0, 0.028, 0.285*b] });
    if (c.scarf){ k.torus(0.155, 0.062, { ...cloth(c.scarf), l:L.wicker, uv:2, pos:[0, 0.545, 0.01], rot:[PI/2, 0, 0] }); k.rbox(0.11, 0.34, 0.045, 0.018, { ...cloth(c.scarf), pos:[0.12, 0.38, 0.265*b], rot:[-0.10, 0.2, 0.08] }); for (let i = 0; i < 4; i++) k.cyl(0.010, 0.006, 0.06, { c:0xffffff, n:6, pos:[0.085+i*0.026, 0.185, 0.290*b] }); }
    if (c.bow){ for (const s of [-1, 1]) k.slab([[0,-0.02],[0.13,-0.075],[0.13,0.075],[0,0.02]], 0.05, { c:c.bow, r:0.5, bevel:0.014, pos:[0, 0.50, 0.225], rot:[-0.3, s < 0 ? PI : 0, 0] }); k.sph(0.036, { c:0xd6322e, r:0.4, pos:[0, 0.50, 0.24] }); for (const y of [0.34, 0.22]) k.sph(0.032, { c:0xffc93c, r:0.3, pos:[0, y, 0.262] }); }
    if (id === 'crook'){ k.rbox(0.62, 0.075, 0.05, 0.02, { ...shiny(0x4a2c18, { r:0.5 }), pos:[0.0, 0.30, 0.272], rot:[-0.08, 0, -0.75] }); k.rbox(0.62, 0.075, 0.05, 0.02, { ...shiny(0x4a2c18, { r:0.5 }), pos:[0.0, 0.30, -0.272], rot:[0.08, 0, 0.75] }); }
    if (id === 'light'){ k.lathe([[0.262,0.0],[0.285,0.0],[0.285,0.07],[0.262,0.07]], { ...shiny(0xd6206f), sc:[1,1,0.92], n:24, pos:[0,0.02,0] }); k.sph(0.036, { c:0x59d8ff, r:0.05, me:0.2, e:0.6, pos:[0, 0.44, 0.215] }); }
  }));
  for (const s of ['L', 'R']){ const q = s === 'L' ? 1 : -1; const g = c.gloves || (id === 'prank' ? 0xffffff : 0x222228);
    t['arm'+s].add(make(k => { k.sph(0.090, { ...S, c:st[0], n:14 }); hoops(k, [[0.078,-0.24],[0.090,0]], st, id === 'light' ? 1 : 4, S); }));
    t['fore'+s].add(make(k => { k.sph(0.079, { ...S, c:st[0], n:14 }); hoops(k, [[0.066,-0.18],[0.078,0]], st, id === 'light' ? 1 : 3, S); k.torus(0.066, 0.02, { ...S, c:st[0], pos:[0,-0.182,0], rot:[PI/2,0,0] }); }));
    t['hand'+s].add(make(k => hand(k, g, { side:q, r:0.55 })));
    const f = c.leg/0.56; t['leg'+s].add(make(k => limb(k, 0.118*Math.min(1.15,b), 0.092, 0.263*f, cloth(c.trousers)))); t['shin'+s].add(make(k => { limb(k, 0.092, 0.074, 0.20*f, cloth(c.trousers)); shoe(k, -0.265*f+0.02, c.shoes, id === 'prank' ? { len:0.42, w:0.20 } : {}); if (id === 'prank') k.sph(0.05, { c:0xffc93c, r:0.4, pos:[0, -0.20*f, 0.30] }); }));
  }
  t.head.add(make(k => {
    const H = [0, 0.30, 0]; k.sph(0.315, { c:c.skin, r:0.58, n:28, pos:H, sc:[1, 0.98, 0.95] }); k.sph(0.18, { c:c.skin, r:0.58, n:20, pos:[0, 0.12, 0.10], sc:[1.12, 0.78, 0.98] });
    for (const s of [-1, 1]) k.sph(0.075, { c:c.skin, r:0.6, pos:[s*0.315, 0.27, -0.01], sc:[0.5, 1, 0.8] });
    // mask: a band of a slightly bigger ball
    if (!c.patch){ const band = []; for (let i = 0; i <= 8; i++){ const a = -0.20+0.62*i/8; band.push([Math.cos(a)*0.327, Math.sin(a)*0.327]); } k.lathe(band, { c:c.mask, r:0.62, n:30, pos:[0, 0.292, 0.002], sc:[1, 1, 0.955] }); for (const s of [-1, 1]) k.rbox(0.05, 0.20, 0.02, 0.008, { c:c.mask, r:0.65, pos:[s*0.045, 0.26, -0.325], rot:[0.28, 0, s*0.42] }); }
    else { k.sph(0.088, { c:0x101014, r:0.4, pos:[-0.118, 0.325, 0.292], sc:[1, 1.08, 0.45] }); k.torus(0.322, 0.014, { c:0x101014, r:0.5, n:30, pos:[0, 0.33, 0], rot:[PI/2-0.12, 0.33, 0], sc:[1, 0.95, 1] }); }
    k.sph(c.bignose ? 0.105 : 0.078, { c:c.nose, r:c.bignose ? 0.2 : 0.5, pos:[0, 0.215, c.bignose ? 0.35 : 0.325], sc:[1, 0.95, 1] });
    if (c.stubble) k.sph(0.186, { c:0xb89a86, r:0.85, n:20, pos:[0, 0.108, 0.098], sc:[1.12, 0.76, 0.98] });
    if (c.beard){ k.bush(0.20, { c:c.beard, l:0, r:0.95, seed:5, pos:[0, 0.055, 0.135], sc:[1.25, 0.92, 0.85] }); for (const s of [-1, 1]) k.sph(0.07, { c:c.beard, r:0.9, pos:[s*0.07, 0.155, 0.310], sc:[1.25, 0.55, 0.6], rot:[0, s*0.3, -s*0.3] }); }
    if (c.lashes){ for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.cap(0.008, 0.045, { c:0x0c0812, pos:[s*(0.165+i*0.022), 0.375+i*0.012-(i*i)*0.008, 0.292-i*0.02], rot:[0, 0, -s*(0.7+i*0.32)] }); }
    if (c.wild) for (let i = 0; i < 16; i++){ const s = i%2 ? 1 : -1, a = 0.7+(i>>1)*0.27; k.cone(0.065, 0.24, { c:c.hair, r:0.9, n:7, pos:[s*Math.sin(a)*0.33, 0.24+((i*7)%5)*0.045, -Math.cos(a)*-0.02-0.10-((i*3)%4)*0.035], rot:[-0.5, 0, -s*(1.25+((i*5)%4)*0.18)] }); }
    else if (id !== 'light') k.sph(0.324, { c:c.hair, r:0.85, n:22, pos:[0, 0.31, -0.02], sc:[1, 0.9, 0.95], rot:[-2.0, 0, 0], cap:1.05 });
  }));
  eyePair(t, { iris:id === 'light' ? 0x2fae74 : id === 'frost' ? 0x3a9ad0 : 0x3a2416, z:0.283, y:0.325 }); if (c.patch) t.eyes.children[0].geometry = (() => { const k = new Kit(); const x = 0.118, z = 0.283, r = 0.092; k.sph(r, { c:0xffffff, r:0.12, sc:[0.86,1.12,0.52], pos:[x,0,z] }); k.sph(r*0.56, { c:0x3a2416, r:0.1, sc:[0.92,1.1,0.5], pos:[x-0.008,0,z+r*0.34] }); k.sph(r*0.36, { c:0x050505, r:0.06, sc:[1,1.1,0.5], pos:[x-0.008,0,z+r*0.5] }); k.sph(r*0.15, { c:0xffffff, e:0.8, pos:[x+0.015,r*0.28,z+r*0.62] }); return k.build(); })();
  t.brows.add(make(k => { for (const s of [-1, 1]) if (!(c.patch && s < 0)) k.cap(0.022, 0.09, { c:c.wild ? 0xffffff : c.hair, r:0.8, pos:[s*0.118, 0.442, 0.293], rot:[0, s*0.35, PI/2+s*0.38] }); }));
  const my = c.beard ? 0.105 : 0.115; t.mouths.smile = make(k => { k.torus(0.082, 0.014, loop(0,0,PI*0.72,{ c:0x6a2420, r:0.6, pos:[0.012, my+0.035, 0.292], rot:[0.15, 0, PI+PI*0.14+0.12] })); if (!c.lashes) k.rbox(0.03, 0.034, 0.014, 0.005, { c:0xffffff, r:0.2, pos:[0.035, my-0.040, 0.302] }); });
  t.mouths.open = make(k => { k.sph(0.072, { c:0x4a1014, r:0.7, pos:[0, my-0.02, 0.285], sc:[1, 1.1, 0.42] }); k.rbox(0.085, 0.022, 0.02, 0.006, { c:0xffffff, r:0.2, pos:[0, my+0.040, 0.302] }); });
  t.mouths.sad = make(k => { k.torus(0.07, 0.014, loop(0,0,PI*0.72,{ c:0x6a2420, r:0.6, pos:[0, my-0.055, 0.290], rot:[-0.1, 0, PI*0.14] })); }); for (const m of Object.values(t.mouths)) t.head.add(m); t.mouth('smile');
  // hats
  t.hat = group(t.head, 0, 0.42, -0.01); const hc = c.hatC;
  t.hat.add(make(k => {
    if (c.hat === 'beanie'){ k.sph(0.332, { ...cloth(hc), l:L.wicker, uv:2.4, n:26, pos:[0,-0.085,0], sc:[1,1.02,1], cap:1.42 }); k.torus(0.318, 0.048, { ...cloth(shade(hc, 1.7)), n:28, m:10, pos:[0, -0.028, 0], rot:[PI/2-0.06, 0, 0] }); }
    if (c.hat === 'pirate'){ k.sph(0.325, { ...cloth(hc), n:24, pos:[0, -0.07, 0], cap:1.35 }); const e = []; for (let i = 0; i <= 18; i++){ const u = i/18*2-1; e.push([u*0.56, 0.02+0.36*(1-u*u)+0.16*Math.pow(Math.abs(u),4)]); } for (let i = 18; i >= 0; i--){ const u = i/18*2-1; e.push([u*0.54, -0.02+0.04*u*u]); }
      for (const s of [1, -1]) k.slab(e, 0.05, { ...cloth(hc), bevel:0.018, pos:[0, 0.02, s*0.27], rot:[-s*0.10, 0, 0] }); for (const s of [1, -1]) k.tube(e.slice(0, 19).map(p => [p[0]*0.985, p[1]+0.025, s*0.262-s*(p[1])*0.10]), 0.016, { ...metal(GOLD), n:6, seg:30 });
      k.sph(0.075, { c:0xffffff, r:0.6, pos:[0, 0.215, 0.295], sc:[1, 0.95, 0.45] }); k.rbox(0.075, 0.045, 0.04, 0.012, { c:0xffffff, r:0.6, pos:[0, 0.142, 0.302] }); for (const s of [-1, 1]){ k.sph(0.020, { c:0x101014, pos:[s*0.028, 0.212, 0.328], sc:[1,1.2,0.5] }); k.cap(0.016, 0.20, { c:0xffffff, r:0.6, pos:[0, 0.165, 0.284], rot:[0, 0, s*1.05] }); } }
    if (c.hat === 'cat'){ k.sph(0.334, { ...shiny(hc, { r:0.4 }), n:26, pos:[0, -0.115, -0.012], sc:[1.01, 1.02, 1], cap:1.34 }); k.sph(0.336, { ...shiny(hc, { r:0.4 }), n:26, pos:[0, -0.115, -0.022], sc:[1.01, 1, 0.98], rot:[-1.75, 0, 0], cap:1.35 }); for (const s of [-1, 1]){ k.cone(0.095, 0.20, { ...shiny(hc, { r:0.4 }), n:12, pos:[s*0.18, 0.225, -0.01], rot:[0, 0, -s*0.42], sc:[1,1,0.55] }); k.cone(0.055, 0.14, { c:0xff6fa8, r:0.5, n:12, pos:[s*0.178, 0.212, 0.022], rot:[0.05, 0, -s*0.42], sc:[1,1,0.5] }); } }
    if (c.hat === 'ushanka'){ const f = { c:hc, l:L.leaves, uv:3, r:1 }; k.sph(0.335, { ...cloth(0x5d6f3a), n:24, pos:[0,-0.06,0], cap:1.4 }); k.torus(0.315, 0.085, { ...f, n:28, m:10, pos:[0, 0.005, 0], rot:[PI/2-0.05, 0, 0] }); for (const s of [-1, 1]) k.rbox(0.09, 0.30, 0.20, 0.04, { ...f, pos:[s*0.335, -0.135, -0.01], rot:[0, 0, s*0.12], seg:3 }); star(k, 0.06, 0.03, { ...metal(0xe0403f), pos:[0, 0.02, 0.405] }); }
    if (c.hat === 'jester'){ k.sph(0.335, { ...cloth(0xffc93c), n:26, pos:[0, -0.07, 0], cap:1.4 }); const cols = [hc, 0xd6322e, 0x2ba36b]; [[-1,0.0],[1,0.0],[0,-1]].forEach(([x, z], i) => { const pts = [[x*0.12, 0.16, z*0.10],[x*0.32, 0.36, z*0.26],[x*0.52, 0.34, z*0.44],[x*0.60, 0.16, z*0.52]]; const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); for (let j = 0; j < 9; j++){ const p = cv.getPoint(j/8); k.sph(0.150-j*0.0125, { ...cloth(cols[i]), n:14, pos:[p.x, p.y-0.02, p.z] }); } k.sph(0.05, { ...metal(GOLD), pos:[x*0.61, 0.10, z*0.53] }); }); for (let i = 0; i < 12; i++){ const a = i/12*PI*2; k.sph(0.042, { ...cloth(i%2 ? hc : 0xffffff), pos:[Math.sin(a)*0.325, 0.0, Math.cos(a)*0.325] }); } }
  }));
  if (c.pony){ t.pony = group(t.head, 0, 0.38, -0.30); const seg = []; let par = t.pony; for (let i = 0; i < 4; i++){ const g = group(par, 0, i ? -0.15 : 0, i ? -0.02 : 0); g.add(make(k => { k.sph(0.105-i*0.016, { c:c.hair, r:0.45, n:14, pos:[0,-0.07,0], sc:[1,1.15,0.9] }); if (!i) k.torus(0.055, 0.025, { c:0xffffff, r:0.4, rot:[PI/2-0.7,0,0], pos:[0,0,0.02] }); })); seg.push(g); par = g; } t.ponySeg = seg; }
  // the loot
  t.sack = group(t.torso, 0, 0.30, -0.36*Math.max(0.95, b)); if (!hideLoot) buildSack(t, c.loot, id); 
  t.cuffs = make(k => { for (const s of [-1, 1]) k.torus(0.082, 0.018, { ...metal(0xe6edf5), pos:[s*0.085, 0, 0], rot:[PI/2, 0, 0] }); k.torus(0.03, 0.010, { ...metal(0xe6edf5), n:10 }); }); t.cuffs.visible = false; t.torso.add(t.cuffs); t.cuffs.position.set(0, 0.02, -0.36*b);
  t.extra = dt => { const w = t.time; if (t.ponySeg) t.ponySeg.forEach((g, i) => { g.rotation.x = 0.25+(t.speedK||0)*0.45*(i ? 0.35 : 1)+Math.sin(w*12-i*0.9)*0.13*(0.3+(t.speedK||0)); g.rotation.z = Math.sin(w*6-i*0.8)*0.12; }); t.sack.rotation.z = Math.sin(t.phase)*0.10; t.sack.position.y = 0.30+Math.abs(Math.cos(t.phase))*0.035*(t.speedK||0); };
  return t;
}
export function lootItem(k, kind, i, o = {}){
  if (kind === 'CAKES'){ if (i%2){ k.torus(0.075, 0.042, { c:0xd9964f, r:0.75, ...o }); k.torus(0.075, 0.037, { c:[0xff7fb5,0x7a4326,0xffffff][i%3], r:0.3, ...o, pos:[o.pos?.[0]||0, (o.pos?.[1]||0)+0.012, (o.pos?.[2]||0)+0.012] }); } else { k.cyl(0.06, 0.045, 0.07, { c:0xb8693a, n:12, ...o }); k.sph(0.068, { c:0xffa9cf, r:0.4, ...o, pos:[o.pos?.[0]||0, (o.pos?.[1]||0)+0.055, o.pos?.[2]||0] }); k.sph(0.022, { c:0xe02030, r:0.2, ...o, pos:[o.pos?.[0]||0, (o.pos?.[1]||0)+0.128, o.pos?.[2]||0] }); } }
  else if (kind === 'GEMS'){ const c = [0x33c9ff, 0xff4f7b, 0x46f0a0, 0xffd23f][i%4]; k.cyl(0.075, 0.045, 0.035, { c, r:0.04, me:0.15, e:0.5, n:8, ...o }); k.cone(0.075, 0.09, { c, r:0.04, me:0.15, e:0.5, n:8, ...o, pos:[o.pos?.[0]||0, (o.pos?.[1]||0)-0.06, o.pos?.[2]||0], rot:[PI,0,0] }); }
  else if (kind === 'TOYS'){ const c = [0xe0403f, 0x2ba36b, 0x3a86ff, 0xffc93c][i%4], q = [0xffc93c, 0xffffff, 0xffc93c, 0xe0403f][i%4]; k.rbox(0.15, 0.13, 0.15, 0.015, { c, r:0.5, ...o }); k.rbox(0.158, 0.136, 0.035, 0.008, { c:q, r:0.4, ...o }); k.rbox(0.035, 0.136, 0.158, 0.008, { c:q, r:0.4, ...o }); for (const s of [-1, 1]) k.torus(0.03, 0.012, { c:q, r:0.4, ...o, n:12, pos:[(o.pos?.[0]||0)+s*0.03, (o.pos?.[1]||0)+0.085, o.pos?.[2]||0], rot:[0, 0, s*0.5] }); }
  else if (kind === 'PRIZES'){ const c = [0xffb3d1, 0x9fd8ff, 0xffd98a][i%3]; k.sph(0.085, { c, r:0.95, l:L.leaves, uv:3, ...o }); for (const s of [-1, 1]){ k.sph(0.036, { c, r:0.95, ...o, pos:[(o.pos?.[0]||0)+s*0.062, (o.pos?.[1]||0)+0.066, o.pos?.[2]||0] }); k.sph(0.012, { c:0x101014, r:0.2, ...o, pos:[(o.pos?.[0]||0)+s*0.03, (o.pos?.[1]||0)+0.015, (o.pos?.[2]||0)-0.080] }); } }
  else { if (i%2) k.cyl(0.055, 0.055, 0.016, { ...metal(GOLD), n:16, ...o }); else { k.lathe([[0.001,0],[0.05,0],[0.02,0.03],[0.02,0.06],[0.075,0.11],[0.078,0.17],[0.066,0.17],[0.001,0.09]], { ...metal(GOLD), n:14, ...o }); } }
}
function buildSack(t, loot, id){
  t.sack.add(make(k => {
    const s = { c:id === 'light' ? 0x4a2f7a : id === 'prank' ? 0xe8503a : 0xc99a5e, l:L.burlap, r:0.95, uv:1.2 }; k.lathe(smooth([[0.001,-0.32],[0.17,-0.31],[0.275,-0.18],[0.285,0.0],[0.215,0.15],[0.095,0.235],[0.075,0.262],[0.125,0.32],[0.150,0.36],[0.120,0.352]]), { ...s, n:22, sc:[1,1,0.86] });
    k.torus(0.082, 0.022, { c:0x7a4b22, r:0.8, pos:[0, 0.255, 0], rot:[PI/2,0,0] }); if (id === 'prank') for (let i = 0; i < 9; i++){ const a = i*2.39, y = -0.2+(i%4)*0.1; k.sph(0.045, { c:0xffffff, r:0.8, pos:[Math.sin(a)*0.26, y, Math.cos(a)*0.225], sc:[1,1,0.5], rot:[0,a,0] }); }
    for (let i = 0; i < 3; i++) lootItem(k, loot, i, { pos:[(i-1)*0.085, 0.375+(i%2)*0.035, 0], rot:[0.5, i, 0.4*(i-1)] });
    for (const q of [-1, 1]) k.tube([[q*0.07, 0.24, 0.05],[q*0.17, 0.27, 0.20],[q*0.205, 0.15, 0.40],[q*0.18, -0.08, 0.52]], 0.020, { c:0x7a4b22, r:0.8 });
  }));
  if (id !== 'prank'){ const w = wrapText(loot, 0.292, 0.13, 1.5, PI, 0.86); w.position.y = -0.06; t.sack.add(w); if (id === 'light') { w.material = w.material.clone(); w.material.color.set(0xffffff); w.material.emissive.set(0xffd23f); w.material.emissiveIntensity = 0.6; } }
}

// ---------- Biscuit the police dog ----------
export function makeDog(){
  const g = new THREE.Group(), b = group(g, 0, 0.42, 0); const tan = 0xc98a4b, dk = 0x3a2618; const d = { root:g, body:b, phase:0, legs:[] };
  b.add(make(k => { k.cap(0.155, 0.34, { c:tan, r:0.9, rot:[PI/2,0,0] }); k.sph(0.17, { c:dk, r:0.9, pos:[0, 0.035, -0.06], sc:[0.95, 0.85, 1.6] }); k.sph(0.15, { c:0xe8c08a, r:0.9, pos:[0,-0.035,0.20], sc:[0.9,1,0.9] });
    k.cyl(0.172, 0.176, 0.24, { c:0x2350a8, r:0.6, l:L.fabric, n:18, rot:[PI/2,0,0], pos:[0,0.012,0.03] }); k.torus(0.172, 0.014, { c:0xffffff, r:0.5, pos:[0,0.012,0.14] }); k.torus(0.174, 0.014, { c:0xffffff, r:0.5, pos:[0,0.012,-0.08] }); k.torus(0.115, 0.022, { c:0xd6322e, r:0.4, pos:[0,0.09,0.29], rot:[0.7,0,0] }); star(k, 0.045, 0.02, { ...metal(GOLD), pos:[0,-0.03,0.375], rot:[0.1,0,0] }); }));
  d.head = group(b, 0, 0.17, 0.33); d.head.add(make(k => { k.sph(0.155, { c:tan, r:0.9, pos:[0,0.09,0.02] }); k.sph(0.095, { c:dk, r:0.9, pos:[0,0.045,0.15], sc:[0.85,0.72,1.15] }); k.sph(0.036, { c:0x0a0808, r:0.15, pos:[0,0.082,0.252] }); k.sph(0.04, { c:0xff7f8f, r:0.4, pos:[0.012,-0.022,0.19], sc:[0.8,0.35,1.5], rot:[0.4,0,0] });
    for (const s of [-1,1]){ k.cone(0.062, 0.17, { c:dk, r:0.9, n:10, pos:[s*0.095,0.255,-0.01], rot:[0,0,-s*0.2], sc:[1,1,0.5] }); k.sph(0.036, { c:0xffffff, r:0.1, pos:[s*0.062,0.125,0.128], sc:[0.9,1.1,0.6] }); k.sph(0.024, { c:0x0a0808, r:0.05, pos:[s*0.060,0.125,0.146] }); k.sph(0.008, { c:0xffffff, e:0.8, pos:[s*0.066,0.135,0.166] }); } }));
  d.tail = group(b, 0, 0.09, -0.32); d.tail.add(make(k => k.tube([[0,0,0],[0,0.09,-0.12],[0,0.22,-0.18],[0,0.32,-0.14]], 0.042, { c:dk, r:0.9, n:8 })));
  for (const [x, z] of [[0.095,0.19],[-0.095,0.19],[0.095,-0.21],[-0.095,-0.21]]){ const l = group(b, x, -0.06, z); l.add(make(k => { limb(k, 0.062, 0.042, 0.28, { c:tan, r:0.9 }); k.sph(0.058, { c:0xe8c08a, r:0.9, pos:[0,-0.315,0.022], sc:[0.9,0.6,1.2] }); })); d.legs.push(l); }
  d.update = (dt, sp) => { d.phase += dt*(6+sp*1.05); const s = Math.sin(d.phase), k = Math.min(1, sp/8); b.position.y = 0.42+Math.abs(s)*0.10*k; b.rotation.x = Math.cos(d.phase)*0.13*k; d.legs[0].rotation.x = -s*0.95*k; d.legs[1].rotation.x = -Math.sin(d.phase+0.5)*0.95*k; d.legs[2].rotation.x = s*0.95*k; d.legs[3].rotation.x = Math.sin(d.phase+0.5)*0.95*k; d.tail.rotation.z = Math.sin(d.phase*1.6)*0.5; d.head.rotation.x = -Math.cos(d.phase)*0.10*k; };
  return d;
}

// ---------- townsfolk: one mesh each, they just hop and wave ----------
export function folkGeometry(seed, warm){
  const pick = a => a[(seed*7+3)%a.length], pick2 = a => a[(seed*5+1)%a.length]; const k = new Kit(); k.lite = true; const top = pick([0xe94f5c,0x3fa7d6,0xffc145,0x7bc950,0xb06be0,0xff8a5c]), low = pick2([0x34405c,0x5a4632,0x4b5d4a,0x6b3f52]), skin = pick2([0xf3c19d,0xc98a5e,0x8d5a3a,0xf7d3b5]), hair = pick([0x2b1a10,0x7a4a20,0xd9a441,0x1c1c22,0xb0b0b5]);
  const girl = seed%2; if (girl) k.lathe([[0.001,0.28],[0.33,0.28],[0.30,0.5],[0.24,0.72]], { ...cloth(top), n:18 }); for (const s of [-1,1]){ k.cap(0.085, 0.36, { ...cloth(girl ? skin : low), pos:[s*0.12, 0.28, 0] }); k.rbox(0.14, 0.10, 0.26, 0.04, { ...shiny(0x3a2618), pos:[s*0.12, 0.05, 0.04] }); }
  k.lathe(smooth([[0.001,0.50],[0.26,0.52],[0.29,0.68],[0.26,0.90],[0.16,1.02],[0.001,1.05]]), { ...cloth(top), n:18, sc:[1,1,0.86] }); if (warm) k.torus(0.16, 0.06, { ...cloth(pick2([0xe0403f,0xffffff,0x2ba36b])), pos:[0,1.05,0], rot:[PI/2,0,0] });
  const up = seed%3 === 0; for (const s of [-1,1]){ const a = up || (s > 0 && seed%3 === 1) ? -2.6 : -0.5; k.at(s*0.29, 0.93, 0, 0, q => { limb(q, 0.082, 0.062, 0.34, cloth(top)); q.sph(0.075, { c:skin, r:0.6, pos:[0,-0.40,0] }); }, a, s*0.35); }
  k.sph(0.27, { c:skin, r:0.6, n:20, pos:[0,1.32,0], sc:[1,1,0.95] }); k.sph(0.285, { c:hair, r:0.85, n:20, pos:[0,1.345,-0.02], cap:girl ? 1.7 : 1.35, rot:[-0.45,0,0] }); if (girl) for (const s of [-1,1]) k.sph(0.12, { c:hair, r:0.85, pos:[s*0.26,1.2,-0.08], sc:[0.8,1.5,0.8] }); if (warm){ k.sph(0.29, { ...cloth(pick2([0x3a86ff,0xe0403f,0xffc93c])), pos:[0,1.40,0], cap:1.35 }); k.sph(0.075, { c:0xffffff, r:0.95, pos:[0,1.71,0] }); }
  for (const s of [-1,1]){ k.sph(0.062, { c:0xffffff, r:0.15, pos:[s*0.095,1.35,0.225], sc:[0.85,1.1,0.5] }); k.sph(0.032, { c:0x15100c, r:0.1, pos:[s*0.095,1.35,0.252], sc:[1,1,0.5] }); } k.sph(0.045, { c:0xe59a7c, r:0.5, pos:[0,1.28,0.262] }); k.sph(0.055, { c:0x6a1c1c, r:0.7, pos:[0,1.19,0.225], sc:[1,0.9,0.5] }); return k.build();
}
