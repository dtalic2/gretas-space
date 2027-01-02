// ---------- A milbil you can print ----------
//
// Milbils are flat drawings, so the print is a thick one: it is made lying on
// its back, with its face pointing up. That means a flat back on the bed, no
// supports anywhere, and arms and legs with the layers running along them so
// they don't snap. The feet are flat and deeper than the body, so once it is
// printed it stands up by itself.
//
// Shapes are written in the same units the games' drawings use (see drawLook()
// in milbil-books/js/milbil.js): x to the right, y DOWN, the body at 18..62 by
// 20..80. Here z is how far something sticks up from the bed, towards you.
//
// Every shape is painted over the ones before it. At the end each colour is cut
// out of everything it covers, so the colours meet exactly, never overlap, and
// together make one solid.
//
// Plain JS with no DOM: it runs in the page and in tools/check.mjs alike.

import { INK, WHITE, CHEEK } from './data.js';

const D = 15;            // how deep the body is
const PANEL = D - 1.4;   // the face and tummy, set back inside the outline
const INKED = D + .4;    // eyes and mouths
const SHINE = D + 1;     // things on top of those
const HAT = D + 1.5;
const BRIM = D + 3;
const FOOT = D + 6;
const SPLIT = 6;         // in 'front' mode everything below this is the outline's colour
const FLOOR = 94;        // the y a milbil stands on

let M = null, bin = [];
/** Give this the started-up Manifold library before anything else. */
export function useManifold(wasm){ M = wasm.Manifold; }

const keep = (m) => { bin.push(m); return m; };
const sweep = () => { for (const m of bin) m.delete(); bin = []; };
const union = (list) => keep(M.union(list));

// ---------- Shapes ----------

// A puck: a rounded-over disc. Everything is hulls of these, so every edge is
// soft, every wall is upright and nothing overhangs.
const SEG = 28;
function puck(x, y, rx, z0, z1, { ry = rx, turn = 0, soft = 1.2 } = {}){
  const b = Math.min(soft, rx * .7, ry * .7, (z1 - z0) * .6);
  const foot = z0 <= 0 ? Math.min(.4, b) : 0;   // stops a squashed first layer sticking out
  const rings = [[foot, z0], ...(foot ? [[0, z0 + foot]] : []), [0, z1 - b], [b * .13, z1 - b * .5], [b * .5, z1 - b * .13], [b, z1]];
  const c = Math.cos(turn), s = Math.sin(turn), out = [];
  for (const [inset, z] of rings){
    for (let i = 0; i < SEG; i++){
      const a = i / SEG * Math.PI * 2, px = (rx - inset) * Math.cos(a), py = (ry - inset) * Math.sin(a);
      out.push([x + px * c - py * s, FLOOR - (y + px * s + py * c), z]);
    }
  }
  return out;
}
const hull = (pts) => keep(M.hull(pts));
const disc = (x, y, r, z0, z1, o) => hull(puck(x, y, r, z0, z1, o));
/** The shape you get stretching a skin round these points, `r` outside them. */
const blob = (pts, r, z0, z1, o) => hull(pts.flatMap(([x, y]) => puck(x, y, r, z0, z1, o)));
/** A line `w` wide. */
const line = (pts, w, z0, z1, o) => pts.length === 1 ? disc(...pts[0], w / 2, z0, z1, o)
  : union(pts.slice(1).map((p, i) => blob([pts[i], p], w / 2, z0, z1, o)));
const box = (x0, y0, x1, y1, r, z0, z1, o) => blob([[x0 + r, y0 + r], [x1 - r, y0 + r], [x1 - r, y1 - r], [x0 + r, y1 - r]], r, z0, z1, o);
/** A cut-out block with hard edges, for trimming. */
const block = (x0, y0, x1, y1, z0, z1) => keep(M.hull([x0, x1].flatMap(x => [y0, y1].flatMap(y => [z0, z1].map(z => [x, FLOOR - y, z])))));
/** A ball sitting in a post that goes down to the bed. */
function ball(x, y, r, top){
  const zc = Math.max(0, top - r), pts = [];
  for (const [rr, z] of [[r - .4, 0], [r, .4], [r, zc]]) ring(pts, x, y, rr, z);
  for (let i = 1; i <= 7; i++){ const a = i / 7 * Math.PI / 2; ring(pts, x, y, Math.max(.05, r * Math.cos(a)), zc + r * Math.sin(a)); }
  return hull(pts);
}
function ring(pts, x, y, r, z){ for (let i = 0; i < SEG; i++){ const a = i / SEG * Math.PI * 2; pts.push([x + r * Math.cos(a), FLOOR - y - r * Math.sin(a), z]); } }
/** Points along a quadratic curve, like an SVG Q. */
const curve = ([x0, y0], [x1, y1], [x2, y2], n = 8) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2];
});
/** A star or a heart, from wedges that each stay convex. */
function star(x, y, r, z0, z1, soft = .7){
  const at = (i, rr) => { const a = -Math.PI / 2 + i * Math.PI / 5; return [x + rr * Math.cos(a), y + rr * Math.sin(a)]; };
  return union([0, 2, 4, 6, 8].map(i => blob([[x, y], at(i - 1, r * .5), at(i, r), at(i + 1, r * .5)], .5, z0, z1, { soft })));
}
function heart(x, y, r, z0, z1, soft = .7){
  const half = (k) => hull([...puck(x + k * r * .46, y - r * .3, r * .5, z0, z1, { soft }), ...puck(x, y + r * .72, .5, z0, z1, { soft }), ...puck(x, y - r * .1, .5, z0, z1, { soft })]);
  return union([half(-1), half(1)]);
}

// ---------- The parts ----------
//
// Each pushes { c: colour, m: solid } on, back to front.

const L = 31, R = 49, EY = 33, BY = 31.4;     // BY is where the big eyes go, clear of the mouth

const EYES = {
  dots(p){ for (const x of [L, R]) dot(p, x); },
  happy(p){ for (const x of [L, R]) arch(p, x, -1); },
  sleepy(p){ for (const x of [L, R]) arch(p, x, 1); },
  wink(p){ dot(p, L); arch(p, R, -1); },
  sparkle(p){ for (const x of [L, R]){
    p(INK, disc(x, EY, 5.2, PANEL - 2, INKED));
    p(WHITE, disc(x + 1.6, EY - 1.6, 1.8, PANEL - 1, SHINE), disc(x - 1.9, EY + 2, 1.15, PANEL - 1, SHINE));
  } },
  big(p){ for (const x of [L, R]){
    p(INK, disc(x, BY, 7.2, PANEL - 2, INKED, { ry: 7.8 }));
    p(WHITE, disc(x, BY, 5.4, PANEL - 2, INKED + .2, { ry: 6 }));
    p(INK, disc(x + .8, BY + 1.2, 2.9, PANEL - 1, SHINE + .4));
  } },
  cross(p){ dot(p, L, 1); dot(p, R, 1);
    p(INK, line([[L - 5.5, EY - 7.5], [L + 4.5, EY - 4]], 2.4, PANEL - 2, INKED), line([[R + 5.5, EY - 7.5], [R - 4.5, EY - 4]], 2.4, PANEL - 2, INKED)); },
  hearts(p){ for (const x of [L, R]) p('#e05252', heart(x, EY, 6.4, PANEL - 2, INKED + .3)); },
  one(p){
    p(INK, disc(40, BY, 8, PANEL - 2, INKED));
    p(WHITE, disc(40, BY, 6.2, PANEL - 2, INKED + .2));
    p(INK, disc(40, BY + .6, 3.5, PANEL - 1, SHINE + .2));
    p(WHITE, disc(41.2, BY - .6, 1.15, PANEL - 1, SHINE + .7));
  },
};
function dot(p, x, dy = 0){
  p(INK, disc(x, EY + dy, 3.9, PANEL - 2, INKED));
  p(WHITE, disc(x + 1.2, EY + dy - 1.2, 1.3, PANEL - 1, SHINE));
}
function arch(p, x, up){ p(INK, line(curve([x - 4.4, EY - up * 1.6], [x, EY + up * 5], [x + 4.4, EY - up * 1.6], 6), 2.5, PANEL - 2, INKED)); }

const MOUTHS = {
  smile(p){ p(INK, line(curve([34.5, 41], [40, 47], [45.5, 41], 6), 2.5, PANEL - 2, INKED)); },
  open(p){
    p(INK, blob([[34.6, 41], [45.4, 41], [43.4, 45], [40, 46.4], [36.6, 45]], 1.2, PANEL - 2, INKED));
    p('#ff6fae', disc(40, 45.3, 2.8, PANEL - 1, SHINE, { ry: 1.6 }));
  },
  teeth(p){
    for (const x of [35.6, 44.4]){
      p(INK, box(x - 3.9, 40, x + 3.9, 48.6, 1.2, PANEL - 2, INKED));
      p(WHITE, box(x - 2.5, 41, x + 2.5, 47.2, .8, PANEL - 1, SHINE));
    }
    p(INK, line([[29.5, 41], [50.5, 41]], 2.5, PANEL - 2, SHINE));
  },
  vee(p){ p(INK, line([[36, 40.5], [40, 46]], 2.5, PANEL - 2, INKED), line([[40, 46], [44, 40.5]], 2.5, PANEL - 2, INKED)); },
  tongue(p){
    p('#ff6fae', box(39.2, 42, 45, 48.8, 2.6, PANEL - 2, INKED));
    p(INK, line(curve([33.5, 40.5], [40, 45.5], [46.5, 40.5], 6), 2.5, PANEL - 2, SHINE));
  },
  oh(p){ p(INK, disc(40, 43.6, 3.2, PANEL - 2, INKED, { ry: 3.8 })); },
};

const HATS = {
  sprout(p, c){
    p(c || '#4cbb4a', line([...curve([40, 23], [39, 14], [41, 7], 5)], 4.4, 0, HAT - 4));
    p(c || '#4cbb4a', disc(48.4, 7.6, 8.4, 0, HAT - 2, { ry: 4.8, turn: -.35, soft: 3 }), disc(33, 12.2, 7.6, 0, HAT - 2, { ry: 4.4, turn: .35, soft: 3 }));
  },
  cap(p, c){
    c ||= '#e05252';
    p(c, blob([[22, 21], ...curve([22, 20], [22, 7], [40, 7], 5), ...curve([40, 7], [58, 7], [58, 20], 5), [58, 21]], 2, 0, HAT, { soft: 2 }));
    p(c, blob([[50, 20.6], [70.5, 20.6]], 2.6, 0, BRIM + 2), ball(40, 5.2, 2.8, HAT - 3));
  },
  beanie(p, c){
    c ||= '#38b6ff';
    p(WHITE, ball(40, 2, 5.4, HAT - 1));
    p(c, blob([[22, 20], ...curve([22, 20], [22, 6], [40, 6], 5), ...curve([40, 6], [58, 6], [58, 20], 5)], 2, 0, HAT, { soft: 2 }));
    p(c, box(16.5, 16.5, 63.5, 24, 3, 0, BRIM));
  },
  straw(p, c){
    c ||= '#ffc93c';
    const top = (r, z) => blob([[24, 19], ...curve([24, 18], [40, 0], [56, 18], 9), [56, 19]], r, 0, z, { soft: 2 });
    p(c, top(2, HAT));
    p('#ff6fae', keep(top(2.7, HAT + .7).intersect(block(0, 12.6, 80, 17.4, -1, 60))));
    p(c, blob([[14.5, 19.6], [65.5, 19.6]], 3, 0, BRIM));
  },
  crown(p, c){
    c ||= '#ffc93c';
    p(c, blob([[25, 15], [55, 15], [55, 21.4], [25, 21.4]], 1, 0, HAT),
      ...[[23, 5, 25, 34], [40, 1, 31, 49], [57, 5, 46, 55]].map(([x, y, a, b]) => blob([[x, y], [a, 17], [b, 17]], 1, 0, HAT)),
      ball(23, 4.4, 2.2, HAT - 2), ball(40, .6, 2.6, HAT - 2), ball(57, 4.4, 2.2, HAT - 2));
    p('#ff6fae', disc(40, 15, 2.9, HAT - 3, HAT + 1.2));
    p('#38b6ff', disc(30.6, 16.6, 2, HAT - 3, HAT + 1.2), disc(49.4, 16.6, 2, HAT - 3, HAT + 1.2));
  },
  flowers(p, c){
    for (const [x, y, own] of [[22.5, 17, '#ffc93c'], [57.5, 17, '#ffc93c'], [40, 14, '#ff6fae']]){
      p(c || own, ...Array.from({ length: 5 }, (_, k) => {
        const a = -Math.PI / 2 + k * .4 * Math.PI;
        return disc(x + 5.5 * Math.cos(a), y + 5.5 * Math.sin(a), 4.2, 0, x === 40 ? HAT + .6 : HAT, { soft: 2.6 });
      }));
      p(WHITE, disc(x, y, 3.5, 0, HAT + 1.6, { soft: 1.6 }));
    }
  },
  party(p, c){
    c ||= '#ff9a3c';
    const cone = (r, z) => blob([[31, 21], [49, 21], [40, 1]], r, 0, z);
    p(c, cone(1.6, HAT));
    const big = cone(2.1, HAT + .6);
    p(WHITE, ...[[14.4, 17], [7.4, 10]].map(([a, b]) => keep(big.intersect(block(0, a, 80, b, -1, 60)))));
    p('#e05252', ball(40, -1, 3.8, HAT - 1));
  },
  wizard(p, c){
    c ||= '#5a4fcf';
    p(c, blob([[26, 20], [54, 20], [46, 7], [34.4, 7]], 1.4, 0, HAT), blob([[34.4, 9], [46, 9], [42, -3.5]], 1.4, 0, HAT));
    p(c, blob([[18.5, 20], [61.5, 20]], 3, 0, BRIM));
    p('#ffc93c', star(40.4, 10.6, 4.6, HAT - 3, HAT + 1));
  },
  chef(p, c){
    c ||= WHITE;
    p(c, blob([[25.6, 20], [54.4, 20], [56, 5], [40, 1], [24, 5]], 1.6, 0, HAT - 1),
      ball(26.5, 5, 7.2, HAT), ball(53.5, 5, 7.2, HAT), ball(40, 0, 8.6, HAT + 1), ball(33, 7, 6.5, HAT + .6), ball(47, 7, 6.5, HAT + .6));
    p('line', box(24.4, 16, 55.6, 21.4, 1.4, 0, HAT + .8));
  },
  cat(p, c){
    for (const k of [-1, 1]){
      const x = (u) => 40 + k * u;
      p(c || 'line', blob([[x(6), 21], [x(20), 21], [x(18.6), 7]], 1.8, 0, D));
      p('#ff9db8', blob([[x(10.6), 17.6], [x(17.4), 17.6], [x(16.8), 11]], .9, D - 3, D + .8));
    }
  },
  bunny(p, c){
    for (const [x, tx] of [[31, 28.5], [49, 51.5]]){
      p(c || 'line', blob([[x, 21], [tx, -2]], 5, 0, D, { soft: 2 }));
      p('#ff9db8', blob([[x - .2 * (x - tx), 13], [tx, -1]], 2.3, D - 3, D + .8));
    }
  },
  unicorn(p, c){
    c ||= '#ffc93c';
    for (const k of [-1, 1]) p('line', blob([[40 + k * 12, 21], [40 + k * 19, 21], [40 + k * 18, 12.5]], 1.6, 0, D));
    const horn = (r, z) => blob([[35.4, 21], [44.6, 21], [40, -3]], r, 0, z);
    p(c, horn(1.5, HAT));
    const big = horn(2, HAT + .6);
    p('#ff6fae', ...[17, 11, 5].map(y => keep(big.intersect(line([[30, y + 2.2], [50, y - 2.2]], 2, -1, 60, { soft: 0 })))));
  },
  space(p, c){
    for (const k of [-1, 1]){
      p('line', line([[40 + k * 8, 22], [40 + k * 10, 12], [40 + k * 15, 5]], 4, 0, HAT - 5));
      p(c || '#ff9a3c', ball(40 + k * 16, 2.6, 4.8, HAT - 1));
    }
  },
};

const BADGES = {
  star(p){ p('#ffc93c', star(40, 64.5, 9.4, PANEL - 2, INKED + .2)); },
  heart(p){ p('#e05252', heart(40, 64.5, 9.6, PANEL - 2, INKED + .2)); },
  planet(p){
    p('#ff9a3c', disc(40, 64.5, 7, PANEL - 2, INKED + .4, { soft: 2 }));
    p('#38b6ff', line([[28.5, 68.8], [51.5, 60.2]], 2.6, PANEL - 2, SHINE + .6));
  },
  apron(p){
    p('#ff6fae', line([[24, 52], [30, 56]], 2.2, PANEL - 2, INKED), line([[56, 52], [50, 56]], 2.2, PANEL - 2, INKED), box(27, 54.4, 53, 75.4, 3, PANEL - 2, INKED));
    p(WHITE, box(29, 56.4, 51, 73.4, 1.6, PANEL - 2, INKED + .2));
    p('#ff6fae', box(34.5, 63.4, 45.5, 70.6, 1.6, PANEL - 2, SHINE + .2));
  },
};

const EXTRAS = {
  freckles(p){ p('#8a5a3c', ...[[24.6, 38.4], [28, 41], [24.6, 43.8], [55.4, 38.4], [52, 41], [55.4, 43.8]].map(([x, y]) => disc(x, y, 1.15, PANEL - 2, INKED))); },
  bow(p, look){
    // At the corner like the drawings, or worn as a bow tie when there's a hat in the way.
    const [x, y, a] = look.hat === 'none' ? [55, 20.5, .3] : [40, 51.5, 0], c = Math.cos(a), s = Math.sin(a);
    const at = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    for (const k of [-1, 1]) p('#ff6fae', blob([at(k * 1, 0), at(k * 8, -5), at(k * 8, 5)], 1.5, 0, BRIM - .4));
    p('#e05252', disc(x, y, 3, 0, BRIM + .8));
  },
  scarf(p){
    p('#e05252', box(46, 50, 54.4, 67.5, 2, 0, HAT + .6), box(15.5, 46.6, 64.5, 54.4, 3, 0, HAT + 1.4));
    p(WHITE, ...[24, 34, 44, 54].map(x => keep(box(15, 46.1, 65, 54.9, 3.4, 0, HAT + 1.9).intersect(block(x - 1.4, 40, x + 1.4, 60, -1, 60)))));
  },
};

const HOLDS = {
  icecream(p){
    p('#ffc93c', blob([[67.6, 38], [78.4, 38], [73, 52]], 1.4, 0, HAT - 4));
    p('#ff6fae', ball(73, 33.6, 7, HAT - 1));
    p('#a6d84a', ball(73, 25.4, 5.8, HAT - 2));
    p('#e05252', ball(73, 19.2, 2.6, HAT - 4));
  },
  lunchbox(p){
    const loop = keep(box(68.5, 30.5, 81.5, 42, 3, 0, 8).subtract(box(71.5, 33.5, 78.5, 44, 1.6, -1, 20)));
    p('#8a5a3c', loop);
    p('#e05252', box(64, 38, 86, 55, 3, 0, HAT - 2));
    p(WHITE, box(72, 43, 78, 49.4, 1.4, HAT - 5, HAT - .8), box(64.6, 44.9, 85.4, 47.1, 1, HAT - 5, HAT - 1.4));
  },
  balloon(p){
    p('#b9b2cc', line([[72, 40], ...curve([72, 36], [75, 24], [74, 12], 5)], 4, 0, 8));
    p('#e05252', blob([[74, 8], [71, 13.4], [77, 13.4]], 1, 0, 10), disc(74, -1, 10, 0, HAT, { ry: 11.6, soft: 6.5 }));
    p(WHITE, disc(70.6, -5, 1.9, HAT - 5, HAT + .3, { ry: 2.8, turn: .4 }));
  },
  wand(p){
    p('#8a5a3c', line([[69, 46], [77, 22]], 4, 0, 9));
    p('#ffc93c', star(78.4, 16.6, 10, 0, HAT - 3, 1.2));
  },
};

// ---------- Putting one together ----------

/**
 * A milbil as solids, one for each colour.
 *
 * `scale`    mm to a unit
 * `spools`   the most colours it may use (0: as many as it likes)
 * `through`  true to colour it right through, false for just the front
 * `keyring`  true for a ring to hang it from
 *
 * Returns { parts: [{ hex, positions, indices, volume }], wanted, size, solid }.
 */
export function makeMilbil(look, { scale = 1, spools = 4, through = false, keyring = false } = {}){
  try {
    const coats = [];
    const p = (c, ...ms) => { if (c === 'line') c = look.line; for (const m of ms) coats.push({ c: c.toLowerCase(), m }); };

    // behind
    if (look.extra === 'cape') p('#e05252', blob([[24, 50], [56, 50], [68, 87], [12, 87]], 2.4, 0, 11));
    // legs and arms
    if (look.legs === 'ghost'){
      const feet = union([24, 34.7, 45.3, 56].map(x => blob([[x, 85], [x, 89]], 5.9, 0, FOOT, { soft: 3 })));
      p(look.limbs, keep(feet.subtract(block(0, 92.4, 80, 110, -1, 60))));
    } else {
      for (const k of [-1, 1]){
        const x = (u) => 40 + k * u;
        p(look.limbs, line([[x(9), 76], [x(10), 90.6]], 6.8, 0, D - 2), blob([[x(8.6), 90.6], [x(17), 90.6]], 3.4, 0, FOOT, { soft: 1.6 }));
      }
    }
    for (const k of [-1, 1]){
      const x = (u) => 40 + k * u;
      p(look.limbs, line([[x(20), 51], [x(31), 40]], 5.6, 0, D - 2), line([[x(31), 40], [x(37), 36.6]], 4.4, 0, D - 3), line([[x(31), 40], [x(32.6), 32.6]], 4.4, 0, D - 3));
    }

    // the body: an outline with a face above the line and a tummy below it
    const shell = box(17, 19, 63, 81, 5, 0, D, { soft: 1.6 });
    const windows = [[20.6, 22.6, 59.4, 48.6], [20.6, 51.6, 59.4, 77.4]];
    const open = windows.map(w => box(...w, 2.6, PANEL - 1.6, D + 9, { soft: 0 }));
    p('line', keep(shell.subtract(union(open))));
    const body = coats.length - 1;       // the outline, then its two fillings
    p(look.fill, keep(open[0].intersect(block(0, 0, 80, 100, 0, PANEL))));
    p(look.tummy, keep(open[1].intersect(block(0, 0, 80, 100, 0, PANEL))));

    // the face
    if (look.extra !== 'freckles' && !['one', 'big'].includes(look.eyes)) p(CHEEK, disc(24.4, 41.4, 2.7, PANEL - 1.4, PANEL + .7), disc(55.6, 41.4, 2.7, PANEL - 1.4, PANEL + .7));
    EYES[look.eyes]?.(p);
    MOUTHS[look.mouth]?.(p);
    BADGES[look.badge]?.(p);
    if (look.extra === 'glasses'){
      const one = look.eyes === 'one', wide = one || look.eyes === 'big', at = one ? [40] : [L, R];
      const y = wide ? BY : 32.4, r = one ? 10 : wide ? 9.2 : 8.2, ry = one ? 10 : wide ? 9.8 : 8;
      // The rims stand clear of the eyes, and the lens is left open.
      for (const x of at) p('#e05252', keep(disc(x, y, r, PANEL - 2, SHINE + .8, { ry }).subtract(disc(x, y, r - 2, 0, 60, { ry: ry - 2, soft: 0 }))));
      if (!one) p('#e05252', line([[38.4, y], [41.6, y]], 2.4, PANEL - 2, SHINE + .8));
      for (const k of [-1, 1]) p('#e05252', line([[40 + k * (one ? 9 : wide ? 17.4 : 16.4), y], [40 + k * 21.4, y - 1]], 2.4, PANEL - 2, SHINE + .8));
    }
    HATS[look.hat]?.(p, look.hatc);
    EXTRAS[look.extra]?.(p, look);
    HOLDS[look.hold]?.(p);

    // the keyring: a tab off the corner, or off the top if there's nothing there
    let hole = null;
    if (keyring){
      const top = look.hat === 'none';
      const [x, y, ax, ay] = top ? [40, 13, 40, 23] : [11.6, 25, 21, 25];
      p('line', hull([...puck(x, y, 6.2, 0, 6), ...puck(ax, ay, 6.2, 0, 6)]));
      hole = disc(x, y, 3.1, -5, 60, { soft: 0 });
    }

    // Half coloured: the back is all outline colour, so the printer only has to
    // swap filament for the layers you can see.
    if (!through){
      const back = union(coats.map(x => x.m)).trimByPlane([0, 0, -1], -SPLIT);
      coats.push({ c: look.line.toLowerCase(), m: keep(back) });
    }

    // Cut every coat out of the ones underneath it, the last one first.
    const byColour = new Map();
    let over = hole;
    for (let i = coats.length - 1, from = i; i >= 0; i = from){
      // A run of coats in one colour goes on in one go.
      const { c } = coats[i], run = [];
      for (; from >= 0 && coats[from].c === c; from--) run.push(coats[from].m);
      const m = run.length > 1 ? union(run) : run[0];
      const shown = over ? keep(m.subtract(over)) : m;
      over = over ? union([over, m]) : m;
      if (!shown.isEmpty()) byColour.set(c, [...(byColour.get(c) || []), shown]);
    }
    let colours = [...byColour].map(([hex, ms]) => ({ hex, m: tidy(union(ms)).m })).map(x => ({ ...x, volume: x.m.volume() }));
    const wanted = colours.length;
    colours = squeeze(colours, spools, look);

    // Everything together, for a one-colour print and for checking.
    // (The body goes in as one lump here, not as an outline and two fillings.)
    const lump = keep(shell.subtract(keep(union(open).trimByPlane([0, 0, 1], PANEL))));
    const solid = union([lump, ...coats.filter((_, i) => i < body || i > body + 2).map(x => x.m)]);
    const { m: whole, pieces } = tidy(hole ? keep(solid.subtract(hole)) : solid);
    const { min, max } = whole.boundingBox();
    const place = (m) => keep(keep(m.translate([-(min[0] + max[0]) / 2, -min[1], 0])).scale(scale));
    const order = (c) => (c.hex === look.line.toLowerCase() ? 1e9 : c.volume);
    return {
      parts: colours.sort((a, b) => order(b) - order(a)).map(c => ({ hex: c.hex, volume: c.volume * scale ** 3, ...mesh(place(c.m)) })),
      wanted,
      solid: { volume: whole.volume() * scale ** 3, pieces, ...mesh(place(whole)) },
      size: [0, 1, 2].map(i => (max[i] - min[i]) * scale),
    };
  } finally { sweep(); }
}

/** Without the specks: paper-thin crumbs that two touching faces can leave behind. */
function tidy(m){
  const bits = m.decompose(); bits.forEach(keep);
  const real = bits.filter(b => b.volume() > .01);
  return { m: real.length === bits.length ? m : union(real), pieces: real.length };
}

function mesh(m){
  const g = m.getMesh(), n = g.numProp, v = g.vertProperties.length / n;
  // Where two solids only touch, Manifold keeps a vertex for each; weld nothing.
  const positions = new Float32Array(v * 3);
  for (let i = 0; i < v; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = g.vertProperties[i * n + k];
  return { positions, indices: new Uint32Array(g.triVerts) };
}

// ---------- Fitting it on the spools you have ----------

const lab = (hex) => {
  const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  const f = (t) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

/** Swap the colours that matter least for the nearest one that's left, until they fit. */
function squeeze(list, most, look){
  if (!most) return list;
  list = [...list];
  // The outline, the face and the ink are what make it look like a milbil.
  const dear = new Map([[look.line.toLowerCase(), 50], [INK, 20], [look.fill.toLowerCase(), 8]]);
  // Cheeks only ever turn another pink or red, or fade into the face.
  const blush = ['#ff6fae', '#ffc2dc', '#e05252', look.fill.toLowerCase()];
  while (list.length > most){
    let best = null;
    for (const a of list){
      for (const b of list){
        if (a === b || (a.hex === CHEEK && !blush.includes(b.hex)) || (b.hex === CHEEK && a.hex !== CHEEK && most > 1)) continue;
        const cost = apart(a.hex, b.hex) * Math.cbrt(a.volume) * (dear.get(a.hex) || 1);
        if (!best || cost < best.cost) best = { cost, a, b };
      }
    }
    if (!best) best = { a: list.at(-1), b: list[0] };
    const { a, b } = best;
    list = list.filter(x => x !== a && x !== b);
    list.push({ hex: b.hex, volume: a.volume + b.volume, m: union([a.m, b.m]) });
  }
  return list;
}
