// ---------- Surface textures, all drawn in code ----------
// One texture array holds every surface in the game (brick, cobbles, planks, roof tiles…),
// so a whole street can be one mesh with one material. Each layer packs:
//   r,g = surface normal   b = brightness (128 = unchanged)   a = roughness (128 = unchanged)

import * as THREE from 'three';

export const L = { plain:0, plaster:1, brick:2, planks:3, tiles:4, cobble:5, slabs:6, asphalt:7,
                   fabric:8, snow:9, corrugated:10, stone:11, leaves:12, burlap:13, shingle:14, wicker:15 };
/** Metres covered by one repeat of each layer. */
export const TILE = [1, 4, 1.7, 2, 1.8, 3.2, 3.2, 4, 0.6, 6.4, 1.6, 3.2, 1.6, 0.8, 2, 0.8];

const S = 512;

function rng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function canvas(){ const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently:true }); }
const grey = (v, a = 1) => `rgba(${v|0},${v|0},${v|0},${a})`;

// draw something at (x,y) and again across the seams so the tile repeats cleanly
function wrap(ctx, x, y, r, fn){
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]){
    if (x+dx+r < 0 || x+dx-r > S || y+dy+r < 0 || y+dy-r > S) continue;
    ctx.save(); ctx.translate(x+dx, y+dy); fn(ctx); ctx.restore();
  }
}
function blotches(ctx, R, n, rad, v0, v1, a){
  for (let i = 0; i < n; i++){
    const r = rad * (0.4 + R()), v = v0 + (v1-v0)*R();
    wrap(ctx, R()*S, R()*S, r, c => { const g = c.createRadialGradient(0,0,0,0,0,r); g.addColorStop(0, grey(v,a)); g.addColorStop(1, grey(v,0));
      c.fillStyle = g; c.fillRect(-r,-r,2*r,2*r); });
  }
}
function speckle(ctx, R, n, size, v0, v1, a){
  for (let i = 0; i < n; i++){ ctx.fillStyle = grey(v0+(v1-v0)*R(), a); const s = size*(0.5+R()); ctx.fillRect(R()*S, R()*S, s, s); }
}
function rr(c, x, y, w, h, r){ c.beginPath(); c.roundRect(x, y, w, h, r); }
// a stone/brick with a soft pillow top
function pillow(c, x, y, w, h, r, v, edge = 6){
  for (let i = 0; i < edge; i++){ c.fillStyle = grey(60 + (v-60)*((i+1)/edge)); rr(c, x+i, y+i, w-2*i, h-2*i, Math.max(1, r-i*0.6)); c.fill(); }
}

// Each painter fills a height canvas `h` and a brightness canvas `b`, and returns settings.
const PAINT = {
  plain(h, b){ h.fillStyle = grey(128); h.fillRect(0,0,S,S); b.fillStyle = grey(128); b.fillRect(0,0,S,S); return { k:0, rough:1 }; },
  plaster(h, b, R){ blotches(h, R, 90, 60, 90, 180, 0.35); speckle(h, R, 3500, 2, 90, 170, 0.35);
    blotches(b, R, 40, 110, 108, 142, 0.3); return { k:1.1, rough:1 }; },
  brick(h, b, R){ h.fillStyle = grey(50); h.fillRect(0,0,S,S); b.fillStyle = grey(150); b.fillRect(0,0,S,S);
    const rows = 8, cols = 4, bh = S/rows, bw = S/cols;
    for (let r = 0; r < rows; r++) for (let i = -1; i < cols; i++){
      const x = i*bw + (r%2)*bw/2, v = 150+R()*70, t = 100+R()*46;
      for (const ox of [0, S]){ pillow(h, x+3+ox, r*bh+3, bw-6, bh-6, 5, v, 5); b.fillStyle = grey(t); rr(b, x+3+ox, r*bh+3, bw-6, bh-6, 4); b.fill(); } }
    speckle(h, R, 4000, 2, 60, 200, 0.18); return { k:2.6, rough:1 }; },
  planks(h, b, R){ const n = 8, w = S/n;
    for (let i = 0; i < n; i++){ const v = 150+R()*40, t = 104+R()*44;
      h.fillStyle = grey(40); h.fillRect(i*w,0,w,S); h.fillStyle = grey(v); h.fillRect(i*w+3,0,w-6,S);
      b.fillStyle = grey(t); b.fillRect(i*w,0,w,S); b.fillStyle = grey(60); b.fillRect(i*w,0,2.5,S);
      for (let j = 0; j < 14; j++){ const x = i*w+5+R()*(w-10); for (const c of [h,b]){ c.strokeStyle = grey(c===h?90:88, 0.4); c.lineWidth = 0.8+R()*1.4;
          c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x+R()*8-4, S*0.33, x+R()*8-4, S*0.66, x, S); c.stroke(); } }
      const jy = R()*S; h.fillStyle = grey(50); h.fillRect(i*w,jy,w,4); b.fillStyle = grey(66); b.fillRect(i*w,jy,w,3);
      for (const y of [jy-14, jy+16]) for (const x of [0.25,0.75]){ b.fillStyle = grey(70); b.beginPath(); b.arc(i*w+w*x,(y+S)%S,2.6,0,7); b.fill(); } }
    return { k:1.7, rough:1 }; },
  tiles(h, b, R){ h.fillStyle = grey(20); h.fillRect(0,0,S,S);
    const n = 6, w = S/n, rows = 6, rh = S/rows;
    for (let r = rows; r >= -1; r--) for (let i = -1; i <= n; i++){ const x = i*w+(r&1)*w/2, y = r*rh, t = 96+R()*56;
      for (let k = 0; k < 9; k++){ h.fillStyle = grey(60+k*20); rr(h, x+3+k*2.6, y+2, w-6-k*5.2, rh*1.5-k*3, [2,2,w/2,w/2]); h.fill(); }
      b.fillStyle = grey(70); rr(b, x+1, y, w-2, rh*1.5+3, [2,2,w/2,w/2]); b.fill(); b.fillStyle = grey(t); rr(b, x+3, y, w-6, rh*1.5-2, [2,2,w/2,w/2]); b.fill(); }
    return { k:2.6, rough:1 }; },
  cobble(h, b, R){ h.fillStyle = grey(24); h.fillRect(0,0,S,S); b.fillStyle = grey(78); b.fillRect(0,0,S,S);
    const rows = 13, rh = S/rows;
    for (let r = 0; r < rows; r++){ let x = (r%2)*18, first = x; const cells = [];
      while (x < S+first-14){ let w = 34+R()*22; if (x+w > S+first-22) w = S+first-x; cells.push([x, w]); x += w; }
      for (const [cx, w] of cells){ const v = 165+R()*70, t = 104+R()*48, j = R()*3;
        for (const ox of [0,-S]){ pillow(h, cx+2+ox, r*rh+2+j, w-4, rh-5, 13, v, 10); b.fillStyle = grey(t); rr(b, cx+2+ox, r*rh+2+j, w-4, rh-5, 12); b.fill(); } } }
    speckle(h, R, 2500, 2, 80, 230, 0.12); return { k:3.0, rough:0.86 }; },
  slabs(h, b, R){ h.fillStyle = grey(60); h.fillRect(0,0,S,S); b.fillStyle = grey(84); b.fillRect(0,0,S,S);
    const n = 4, w = S/n; for (let y = 0; y < n; y++) for (let x = -1; x < n; x++){ const px = x*w+(y%2)*w/2, t = 114+R()*28;
      for (const ox of [0,S]){ pillow(h, px+2+ox, y*w+2, w-4, w-4, 5, 180+R()*20, 4); b.fillStyle = grey(t); rr(b, px+2+ox, y*w+2, w-4, w-4, 4); b.fill(); } }
    blotches(b, R, 26, 60, 90, 150, 0.2); speckle(h, R, 3000, 2, 120, 220, 0.2); return { k:1.5, rough:1 }; },
  asphalt(h, b, R){ blotches(b, R, 60, 90, 100, 150, 0.3); speckle(h, R, 15000, 3, 50, 220, 0.45); speckle(b, R, 7000, 2, 90, 178, 0.45);
    return { k:1.5, rough:1 }; },
  fabric(h, b){ for (let i = 0; i < S; i += 16) for (let j = 0; j < S; j += 16){ const o = ((i+j)/16)%2; h.fillStyle = grey(o?170:96); rr(h, i+1, j+1, 14, 14, 5); h.fill(); b.fillStyle = grey(o?132:120); b.fillRect(i,j,16,16); }
    return { k:0.8, rough:1 }; },
  snow(h, b, R){ blotches(h, R, 130, 70, 70, 200, 0.4); speckle(h, R, 2500, 3, 90, 220, 0.35); blotches(b, R, 40, 100, 118, 136, 0.3); return { k:1.7, rough:1 }; },
  corrugated(h, b, R){ for (let x = 0; x < S; x++){ const v = Math.sin(x/S*Math.PI*2*8); h.fillStyle = grey(128+Math.max(-0.7,Math.min(0.7,v))*110); h.fillRect(x,0,1,S); b.fillStyle = grey(v < -0.4 ? 110 : 130); b.fillRect(x,0,1,S); }
    blotches(b, R, 30, 80, 96, 140, 0.22); return { k:3.4, rough:1 }; },
  stone(h, b, R){ h.fillStyle = grey(50); h.fillRect(0,0,S,S); b.fillStyle = grey(86); b.fillRect(0,0,S,S);
    const rows = 5, rh = S/rows; for (let r = 0; r < rows; r++){ let x = 0; const off = R()*60; const cells = [];
      while (x < S-30){ let w = 80+R()*80; if (x+w > S-60) w = S-x; cells.push([x+off, w]); x += w; }
      for (const [cx,w] of cells){ const t = 104+R()*46, v = 160+R()*60; for (const ox of [0,-S]){ pillow(h, cx+3+ox, r*rh+3, w-6, rh-6, 9, v, 8); b.fillStyle = grey(t); rr(b, cx+3+ox, r*rh+3, w-6, rh-6, 8); b.fill(); } } }
    blotches(h, R, 120, 26, 60, 210, 0.2); speckle(h, R, 5000, 3, 80, 210, 0.2); return { k:2.6, rough:1 }; },
  leaves(h, b, R){ h.fillStyle = grey(30); h.fillRect(0,0,S,S); b.fillStyle = grey(84); b.fillRect(0,0,S,S);
    for (let i = 0; i < 620; i++){ const r = 12+R()*12, a = R()*7, t = 92+(i/620)*62+R()*14, v = 70+(i/620)*150;
      const x = R()*S, y = R()*S; for (const [c, q] of [[h,v],[b,t]]) wrap(c, x, y, r*1.2, k => { k.rotate(a); k.fillStyle = grey(q); k.beginPath(); k.ellipse(0,0,r,r*0.55,0,0,7); k.fill(); }); }
    return { k:2.6, rough:1 }; },
  burlap(h, b, R){ for (let i = 0; i < S; i += 10){ const o = (i/10)%2; h.fillStyle = grey(o?180:90,0.6); h.fillRect(i,0,10,S); h.fillStyle = grey(o?90:180,0.5); h.fillRect(0,i,S,10); }
    blotches(b, R, 40, 60, 96, 150, 0.35); speckle(b, R, 3000, 4, 90, 150, 0.4); return { k:1.5, rough:1 }; },
  shingle(h, b, R){ h.fillStyle = grey(30); h.fillRect(0,0,S,S); const rows = 7, rh = S/rows;
    for (let r = 0; r < rows; r++) for (let i = -1, x = -(r%2)*24; x < S; i++){ const w = 40+((i*37+r*17)%5)*9, t = 98+R()*50; const g = h.createLinearGradient(0,r*rh,0,(r+1)*rh); g.addColorStop(0, grey(90)); g.addColorStop(1, grey(220));
      h.fillStyle = g; h.fillRect(x+2, r*rh+2, w-3, rh-3); b.fillStyle = grey(t); b.fillRect(x+1, r*rh+2, w-2, rh-3); b.fillStyle = grey(74); b.fillRect(x, r*rh, w, 4); x += w; }
    return { k:2.2, rough:1 }; },
  wicker(h, b){ const n = 8, w = S/n; for (let y = 0; y < n*2; y++) for (let x = 0; x < n; x++){ const o = (x+y)%2; pillow(h, x*w+1, y*w/2+1, w-2, w/2-2, 12, o?230:130, 8); b.fillStyle = grey(o?136:108); b.fillRect(x*w,y*w/2,w,w/2); } return { k:2.4, rough:1 }; },
};

let cached = null;
export function layerTexture(anisotropy = 4){
  if (cached) return cached;
  const names = Object.keys(L), N = names.length;
  const data = new Uint8Array(S*S*4*N);
  names.forEach((name, li) => {
    const h = canvas(), b = canvas();
    h.fillStyle = grey(128); h.fillRect(0,0,S,S); b.fillStyle = grey(128); b.fillRect(0,0,S,S);
    const { k, rough } = PAINT[name](h, b, rng(li*977+13));
    const H = h.getImageData(0,0,S,S).data, B = b.getImageData(0,0,S,S).data;
    const off = li*S*S*4, m = S-1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++){
      const i = (y*S+x)*4;
      const dx = (H[(y*S+((x+1)&m))*4] - H[(y*S+((x-1)&m))*4]) / 255 * k;
      const dy = (H[((((y+1)&m))*S+x)*4] - H[((((y-1)&m))*S+x)*4]) / 255 * k;
      const il = 1/Math.sqrt(dx*dx+dy*dy+1);
      // canvas y runs down while v runs up, so rows are flipped on the way in
      const o = off + ((S-1-y)*S+x)*4;
      data[o] = (-dx*il*0.5+0.5)*255; data[o+1] = (dy*il*0.5+0.5)*255; data[o+2] = B[i];
      data[o+3] = Math.min(255, 128*rough*(k ? 1.12 - H[i]/255*0.24 : 1));
    }
  });
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  return cached = t;
}

// ---------- Signs: an atlas of 4 × 16 painted boards ----------
export const SIGN_COLS = 4, SIGN_ROWS = 16;
export function signAtlas(list){
  const c = document.createElement('canvas'); c.width = 2048; c.height = 2048;
  const g = c.getContext('2d'); const w = 512, h = 128;
  list.forEach((sg, i) => {
    const x = (i%SIGN_COLS)*w, y = Math.floor(i/SIGN_COLS)*h;
    g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip(); g.translate(x,y);
    if (sg.draw) sg.draw(g, w, h);
    else {
      g.fillStyle = sg.bg || '#fff'; g.fillRect(0,0,w,h);
      if (sg.border){ g.strokeStyle = sg.border; g.lineWidth = 8; g.beginPath(); g.roundRect(9,9,w-18,h-18,16); g.stroke(); }
      let fs = sg.size || 86; g.textAlign = 'center'; g.textBaseline = 'middle';
      do { g.font = `${fs}px "Lilita One", sans-serif`; fs -= 4; } while (g.measureText(sg.text).width > w-56);
      if (sg.neon){ g.shadowColor = sg.fg; g.shadowBlur = 26; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = sg.fg; g.strokeText(sg.text, w/2, h/2+5); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.92; }
      else if (sg.shadow){ g.fillStyle = sg.shadow; g.fillText(sg.text, w/2+4, h/2+9); }
      if (!sg.neon) g.fillStyle = sg.fg || '#333';
      g.fillText(sg.text, w/2, h/2+5);
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
  return t;
}

/** Small sprites for the particle system, 4 × 2. */
export const SPR = { puff:0, star:1, spark:2, confetti:3, ring:4, drop:5, heart:6, leaf:7 };
export function spriteAtlas(){
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); const u = 128;
  const cell = (i, fn) => { g.save(); g.translate((i%4)*u+u/2, Math.floor(i/4)*u+u/2); fn(); g.restore(); };
  const rad = (r, stops) => { const q = g.createRadialGradient(0,0,0,0,0,r); stops.forEach(([p,a]) => q.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(-u/2,-u/2,u,u); };
  cell(0, () => { for (const [x,y,r] of [[0,0,34],[-18,8,24],[18,10,24],[-8,-18,24],[14,-14,22]]){ g.save(); g.translate(x,y); const q = g.createRadialGradient(0,0,0,0,0,r); q.addColorStop(0,'rgba(255,255,255,.95)'); q.addColorStop(.6,'rgba(255,255,255,.7)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r,-r,2*r,2*r); g.restore(); } });
  cell(1, () => { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++){ const r = i%2 ? 24 : 54, a = -Math.PI/2+i*Math.PI/5; g.lineTo(Math.cos(a)*r, Math.sin(a)*r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke(); g.fill(); });
  cell(2, () => rad(60, [[0,1],[.18,.9],[.4,.25],[1,0]]));
  cell(3, () => { g.fillStyle = '#fff'; g.fillRect(-34,-20,68,40); });
  cell(4, () => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(0,0,50,0,7); g.stroke(); });
  cell(5, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0,-50); g.bezierCurveTo(34,0,30,44,0,44); g.bezierCurveTo(-30,44,-34,0,0,-50); g.fill(); });
  cell(6, () => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0,46); g.bezierCurveTo(-70,-4,-40,-54,0,-20); g.bezierCurveTo(40,-54,70,-4,0,46); g.fill(); });
  cell(7, () => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0,0,46,22,0.5,0,7); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
