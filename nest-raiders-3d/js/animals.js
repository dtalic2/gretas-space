// The 108 animals: a model builder that turns a species' few traits into a
// little creature, the code that makes them walk, flap, hop and slither, the pen
// they wander around in, and the portrait camera the collection book uses.

import * as THREE from '../vendor/three.module.js';
import { G, M, part } from './props.js';
import { RARITIES } from './data.js';

const WHITE = M('#ffffff', { smooth: true });
const BLACK = M('#1d1d24', { smooth: true });
const BLUSH = M('#ff9aa8', { smooth: true });
const BONE = M('#f4ead6');
const GOLD = M('#ffcf3f', { emissive: '#ffb02e', ei: 0.3 });

function mats(sp) {
  const o1 = {}, o2 = {};
  if (sp.glow) { o1.emissive = sp.glow; o1.ei = 0.22; o2.emissive = sp.glow; o2.ei = 0.35; }
  if (sp.clear) { o1.opacity = 0.78; }
  if (sp.metal) { o1.smooth = true; o2.smooth = true; }
  return [M(sp.c[0], o1), M(sp.c[1], o2)];
}

function pivot(parent, x, y, z) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  parent.add(p);
  return p;
}

function leg(parent, x, y, z, len, w, mat) {
  const p = pivot(parent, x, y, z);
  part(p, G.box, mat, 0, -len / 2, 0, w, len, w);
  return p;
}

// Two eyes looking forward (+z), or out to the sides for fish.
function eyes(parent, y, z, r, spread, sideways = false) {
  for (const s of [-1, 1]) {
    if (sideways) {
      part(parent, G.ball, WHITE, s * spread, y, z, r);
      part(parent, G.ball, BLACK, s * (spread + r * 0.55), y, z + r * 0.15, r * 0.55);
    } else {
      part(parent, G.ball, WHITE, s * spread, y, z, r);
      part(parent, G.ball, BLACK, s * spread, y + r * 0.1, z + r * 0.6, r * 0.55);
      part(parent, G.ball, WHITE, s * spread + r * 0.2, y + r * 0.35, z + r * 0.95, r * 0.18);
    }
  }
}

function ears(head, kind, hs, m1, m2) {
  const top = hs * 0.45;
  for (const s of [-1, 1]) {
    if (kind === 'round') {
      part(head, G.ball, m1, s * hs * 0.36, top + 0.03, -0.02, 0.1, 0.1, 0.05);
      part(head, G.ball, m2, s * hs * 0.36, top + 0.03, 0.01, 0.06, 0.06, 0.03);
    } else if (kind === 'pointy') {
      part(head, G.cone, m1, s * hs * 0.32, top + 0.1, -0.02, 0.08, 0.22, 0.06, 0, 0, -s * 0.25);
    } else if (kind === 'huge') {
      part(head, G.cone, m1, s * hs * 0.42, top + 0.2, -0.02, 0.14, 0.45, 0.06, 0, 0, -s * 0.4);
      part(head, G.cone, m2, s * hs * 0.42, top + 0.18, 0.02, 0.08, 0.3, 0.03, 0, 0, -s * 0.4);
    } else if (kind === 'long') {
      part(head, G.box, m1, s * hs * 0.22, top + 0.22, -0.04, 0.09, 0.42, 0.05, 0, 0, -s * 0.12);
      part(head, G.box, m2, s * hs * 0.22, top + 0.2, -0.01, 0.05, 0.3, 0.02, 0, 0, -s * 0.12);
    } else if (kind === 'bat') {
      part(head, G.cone5, m1, s * hs * 0.4, top + 0.12, 0, 0.1, 0.3, 0.05, 0, 0, -s * 0.35);
    }
  }
}

function horns(head, kind, hs, m2, sp) {
  const top = hs * 0.45;
  const hornMat = sp.glow ? M(sp.glow, { emissive: sp.glow, ei: 0.6 }) : kind === 'uni' ? GOLD : BONE;
  if (kind === 'uni') {
    part(head, G.cone, hornMat, 0, top + 0.18, hs * 0.25, 0.055, 0.4, 0.055, 0.45, 0, 0);
  } else if (kind === 'short') {
    for (const s of [-1, 1]) part(head, G.cone, hornMat, s * hs * 0.25, top + 0.08, 0, 0.05, 0.18, 0.05, 0, 0, -s * 0.3);
  } else if (kind === 'ram') {
    for (const s of [-1, 1]) part(head, G.torus, BONE, s * hs * 0.5, top - 0.05, -0.02, 0.12, 0.12, 0.14, 0, Math.PI / 2, 0);
  } else if (kind === 'antlers') {
    for (const s of [-1, 1]) {
      const a = pivot(head, s * hs * 0.25, top, -0.02);
      a.rotation.z = -s * 0.35;
      part(a, G.cyl, hornMat, 0, 0.22, 0, 0.03, 0.44, 0.03);
      part(a, G.cyl, hornMat, s * 0.08, 0.3, 0, 0.025, 0.2, 0.025, 0, 0, -s * 0.9);
      part(a, G.cyl, hornMat, -s * 0.04, 0.4, 0.03, 0.025, 0.18, 0.025, 0.3, 0, s * 0.7);
      part(a, G.cyl, hornMat, s * 0.06, 0.48, 0, 0.022, 0.16, 0.022, 0, 0, -s * 0.6);
    }
  } else if (kind === 'tusks') {
    for (const s of [-1, 1]) part(head, G.cone, BONE, s * 0.12, -0.12, hs * 0.55, 0.05, 0.35, 0.05, 1.9, 0, -s * 0.2);
  }
}

function tailOf(parent, kind, x, y, z, m1, m2, big = 1) {
  const t = pivot(parent, x, y, z);
  if (kind === 'short') part(t, G.box, m1, 0, 0.02, -0.05, 0.08, 0.08, 0.12);
  else if (kind === 'puff') part(t, G.ball, m2 === BLACK ? WHITE : WHITE, 0, 0.03, -0.06, 0.11);
  else if (kind === 'bushy') {
    part(t, G.sphere, m1, 0, 0.14, -0.18, 0.13 * big, 0.13 * big, 0.28 * big, -0.7, 0, 0);
    part(t, G.sphere, m2, 0, 0.3, -0.32, 0.08 * big, 0.08 * big, 0.12 * big, -0.7, 0, 0);
  } else if (kind === 'long') {
    part(t, G.box, m1, 0, -0.05, -0.28, 0.07, 0.07, 0.56, 0.3, 0, 0);
    part(t, G.box, m2, 0, -0.14, -0.54, 0.09, 0.09, 0.1, 0.3, 0, 0);
  } else if (kind === 'lizard') {
    part(t, G.cone, m1, 0, -0.04, -0.4, 0.12, 0.8, 0.09, -Math.PI / 2 - 0.1, 0, 0);
  } else if (kind === 'nine') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.2;
      const f = pivot(t, 0, 0, 0);
      f.rotation.set(-0.9, 0, a);
      part(f, G.sphere, m1, 0, 0.3, 0, 0.09, 0.3, 0.09);
      part(f, G.sphere, m2, 0, 0.58, 0, 0.06, 0.1, 0.06);
    }
  }
  return t;
}

// ── Body plans ─────────────────────────────────────────────────────────────

function quad(sp, root, u, m1, m2, dragon = false) {
  const lizard = sp.lizard || dragon;
  const legH = sp.lizard ? 0.14 : sp.legs === 'short' ? 0.16 : sp.legs === 'long' ? 0.48 : 0.3;
  const bw = lizard ? 0.44 : 0.48, bh = sp.lizard ? 0.26 : 0.4, bl = lizard ? 0.95 : 0.78;
  const by = legH + bh / 2;
  const body = pivot(root, 0, by, 0);
  u.body = body; u.bodyY = by;

  if (sp.fluffy) {
    part(body, G.sphere, m1, 0, 0, 0, bw * 0.72, bh * 0.75, bl * 0.6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(body, G.sphere, m1, Math.cos(a) * bw * 0.4, 0.08 + (i % 2) * 0.05, Math.sin(a) * bl * 0.35, 0.18);
    }
  } else {
    part(body, G.box, m1, 0, 0, 0, bw, bh, bl);
    if (!sp.metal) part(body, G.box, m2, 0, -bh * 0.3, bl * 0.05, bw * 0.8, bh * 0.45, bl * 0.75);
  }
  if (sp.stripes) for (const z of [-0.25, 0, 0.25]) part(body, G.box, m2, 0, 0.01, z * bl, bw + 0.02, bh + 0.02, 0.07);
  if (sp.spots) for (let i = 0; i < 5; i++) {
    const s = i % 2 ? -1 : 1;
    part(body, G.ball, m2, s * (bw / 2 + 0.005), (i % 3 - 1) * 0.08, (i / 4 - 0.5) * bl * 0.7, 0.01, 0.06, 0.07);
  }
  if (sp.shell) {
    part(body, G.hemi, m2, 0, bh / 2 - 0.04, 0, bw * 0.78, bh * 1.1, bl * 0.62);
    for (let i = 0; i < 3; i++) part(body, G.hemi, m1, (i - 1) * 0.14, bh / 2 + bh * 0.5, (i % 2) * 0.1 - 0.05, 0.1, 0.06, 0.1);
  }
  if (sp.hump) part(body, G.sphere, m1, 0, bh / 2 + 0.06, -0.05, 0.22, 0.2, 0.26);
  if (sp.mane) part(body, G.sphere, m2, 0, bh * 0.3, bl / 2 - 0.05, bw * 0.62, bh * 0.75, 0.28);
  if (sp.spikes || dragon) {
    const sm = dragon ? m2 : m2;
    const n = dragon ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const z = (i / (n - 1) - 0.5) * bl * 0.85;
      if (dragon) part(body, G.cone, sm, 0, bh / 2 + 0.07, z, 0.06, 0.16, 0.06, -0.3, 0, 0);
      else for (const x of [-0.12, 0, 0.12]) part(body, G.cone, sm, x, bh / 2 + 0.05, z, 0.05, 0.16, 0.05, -0.5, 0, x * 2);
    }
  }
  if (sp.wings || dragon) {
    u.wings = [];
    for (const s of [-1, 1]) {
      const w = pivot(body, s * bw * 0.45, bh / 2, 0.05);
      if (dragon) {
        part(w, G.cone5, m2, s * 0.35, 0.05, -0.05, 0.28, 0.7, 0.04, 0, Math.PI / 2, s * Math.PI / 2);
      } else {
        part(w, G.sphere, sp.c[1] ? m2 : WHITE, s * 0.28, 0.05, 0, 0.32, 0.05, 0.16);
      }
      w.userData.side = s;
      u.wings.push(w);
    }
  }

  // Legs stay on the root so the feet don't bob with the body.
  const lx = bw / 2 - 0.09, lz = bl / 2 - 0.13;
  const legMat = sp.metal ? m2 : m1;
  u.legs = [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]].map(([x, z]) => leg(root, x, legH + 0.02, z, legH + 0.04, 0.13, legMat));
  u.legPhase = [0, Math.PI, Math.PI, 0];

  // Head
  const hs = sp.lizard ? 0.32 : 0.4;
  const head = pivot(body, 0, sp.lizard ? 0.04 : bh * 0.45, bl / 2 + (lizard ? 0.16 : 0.12));
  u.head = head;
  if (sp.lizard && !dragon) {
    part(head, G.box, m1, 0, 0, 0.05, hs, hs * 0.7, hs * 1.1);
  } else {
    part(head, G.box, m1, 0, 0, 0, hs, hs * 0.9, hs * 0.9);
  }
  if (sp.beak) {
    part(head, G.cone, M(sp.beak), 0, -0.02, hs * 0.55, 0.08, 0.2, 0.08, Math.PI / 2, 0, 0);
  } else if (sp.snout || dragon) {
    const sl = sp.lizard || dragon ? 0.3 : 0.18;
    part(head, G.box, m2, 0, -0.07, hs * 0.45 + sl / 2, hs * 0.55, hs * 0.38, sl);
    part(head, G.ball, BLACK, 0, -0.01, hs * 0.45 + sl, 0.04);
  } else {
    part(head, G.ball, BLUSH, -hs * 0.32, -0.08, hs * 0.46, 0.05, 0.035, 0.02);
    part(head, G.ball, BLUSH, hs * 0.32, -0.08, hs * 0.46, 0.05, 0.035, 0.02);
  }
  if (sp.trunk) {
    for (let i = 0; i < 4; i++) part(head, G.cyl, m1, 0, -0.1 - i * 0.1, hs * 0.5 + 0.04 - i * 0.015, 0.07 - i * 0.008, 0.11, 0.07 - i * 0.008, 0.2, 0, 0);
  }
  eyes(head, sp.lizard ? 0.08 : 0.06, hs * 0.45, 0.065, hs * 0.27);
  ears(head, sp.ears || (sp.lizard || dragon ? 'none' : 'round'), hs, m1, m2);
  if (sp.horn || dragon) horns(head, sp.horn || 'short', hs, m2, sp);
  if (sp.cap) {
    const capMat = sp.c[1] ? m2 : M('#e2483d');
    part(head, G.hemi, capMat, 0, hs * 0.42, -0.02, 0.3, 0.22, 0.3);
    if (!sp.metal) for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      part(head, G.ball, WHITE, Math.cos(a) * 0.17, hs * 0.42 + 0.14, Math.sin(a) * 0.17, 0.04, 0.025, 0.04);
    }
  }
  if (sp.crown) {
    part(head, G.cyl, GOLD, 0, hs * 0.5 + 0.04, 0, 0.17, 0.08, 0.17);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(head, G.cone, GOLD, Math.cos(a) * 0.15, hs * 0.5 + 0.13, Math.sin(a) * 0.15, 0.035, 0.1, 0.035);
    }
  }

  const tailKind = sp.tail || (sp.lizard || dragon ? 'lizard' : 'short');
  u.tail = tailOf(body, dragon && !sp.tail ? 'lizard' : tailKind === 'long' && sp.lizard ? 'lizard' : tailKind, 0, bh * 0.15, -bl / 2, m1, m2, sp.ears === 'huge' ? 1.3 : 1);
}

function bird(sp, root, u, m1, m2) {
  const legH = sp.legs === 'long' ? 0.55 : 0.14;
  const up = sp.upright;
  const by = legH + (up ? 0.36 : 0.28);
  const body = pivot(root, 0, by, 0);
  u.body = body; u.bodyY = by;
  part(body, G.ball, m1, 0, 0, 0, up ? 0.27 : 0.3, up ? 0.38 : 0.28, up ? 0.26 : 0.36);
  part(body, G.ball, m2, 0, up ? -0.04 : -0.08, up ? 0.12 : 0.12, up ? 0.2 : 0.22, up ? 0.3 : 0.18, 0.2);

  const head = pivot(body, 0, up ? 0.42 : 0.24, up ? 0.04 : 0.26);
  u.head = head;
  part(head, G.ball, m1, 0, 0, 0, 0.21);
  if (sp.bat) {
    part(head, G.box, m2, 0, -0.06, 0.18, 0.1, 0.07, 0.06);
    ears(head, 'bat', 0.42, m1, m2);
  } else {
    part(head, G.cone, M(sp.beak || '#ffb02e'), 0, -0.03, 0.24, 0.065, 0.16, 0.065, Math.PI / 2, 0, 0);
  }
  eyes(head, 0.05, 0.15, 0.06, 0.09);
  if (sp.crest) for (let i = 0; i < 3; i++) part(head, G.cone, m2, 0, 0.22 + i * 0.02, -0.04 - i * 0.07, 0.04, 0.18 - i * 0.03, 0.04, -0.4 - i * 0.25, 0, 0);
  if (sp.helmet) part(head, G.ball, M('#c8ecff', { opacity: 0.4, smooth: true }), 0, 0.02, 0.02, 0.3);
  if (sp.metal) part(head, G.box, M('#4af0ff', { emissive: '#4af0ff', ei: 0.8 }), 0, 0.12, 0.12, 0.2, 0.04, 0.04);

  u.wings = [];
  for (const s of [-1, 1]) {
    const w = pivot(body, s * (up ? 0.25 : 0.27), 0.06, 0);
    if (sp.bat) part(w, G.cone5, m1, s * 0.25, 0, 0, 0.22, 0.55, 0.03, 0, Math.PI / 2, s * Math.PI / 2);
    else part(w, G.ball, m2, s * 0.06, -0.04, -0.02, 0.07, up ? 0.26 : 0.18, up ? 0.18 : 0.3);
    w.userData.side = s;
    u.wings.push(w);
  }
  const legMat = M(sp.beak || '#ff9a3a');
  u.legs = [-1, 1].map((s) => leg(root, s * 0.1, legH + 0.02, 0, legH + 0.04, 0.045, legMat));
  u.legPhase = [0, Math.PI];

  const tail = pivot(body, 0, up ? -0.2 : 0.04, up ? -0.22 : -0.32);
  const long = sp.tail === 'long';
  for (let i = -1; i <= 1; i++) part(tail, G.box, m2, i * 0.08, 0, -0.1 - (long ? 0.25 : 0), 0.07, 0.03, long ? 0.6 : 0.2, -0.3, i * 0.3, 0);
  u.tail = tail;
}

function bug(sp, root, u, m1, m2) {
  const body = pivot(root, 0, 0.3, 0);
  u.body = body; u.bodyY = 0.3;
  if (sp.claws) {
    part(body, G.ball, m1, 0, -0.05, 0, 0.36, 0.18, 0.28);
    for (const s of [-1, 1]) {
      const arm = pivot(body, s * 0.3, -0.02, 0.2);
      part(arm, G.box, m1, s * 0.08, 0, 0.08, 0.08, 0.07, 0.18, 0, -s * 0.4, 0);
      part(arm, G.ball, m1, s * 0.16, 0.02, 0.24, 0.12, 0.09, 0.12);
      part(arm, G.box, m2, s * 0.13, 0.02, 0.34, 0.04, 0.05, 0.12, 0, s * 0.3, 0);
      part(arm, G.box, m2, s * 0.2, 0.02, 0.33, 0.04, 0.05, 0.1, 0, -s * 0.2, 0);
    }
    for (const s of [-1, 1]) {
      part(body, G.cyl, m1, s * 0.1, 0.12, 0.15, 0.02, 0.18, 0.02);
      part(body, G.ball, WHITE, s * 0.1, 0.24, 0.15, 0.06);
      part(body, G.ball, BLACK, s * 0.1, 0.25, 0.2, 0.035);
    }
  } else {
    const ab = part(body, sp.rocky ? G.dodeca : G.ball, m1, 0, 0.02, -0.22, 0.26, 0.22, 0.32);
    if (sp.stripes) for (const z of [-0.12, -0.26]) part(body, G.cyl, m2, 0, 0.02, z, 0.25, 0.06, 0.25, Math.PI / 2, 0, 0);
    if (sp.glow) part(body, G.ball, M(sp.glow, { emissive: sp.glow, ei: 1 }), 0, 0.0, -0.4, 0.14);
    void ab;
    part(body, G.ball, m2, 0, 0.02, 0.08, 0.18, 0.17, 0.18);
    const head = pivot(body, 0, 0.04, 0.28);
    u.head = head;
    part(head, G.ball, sp.stripes ? m2 : m1, 0, 0, 0, 0.16);
    eyes(head, 0.04, 0.1, 0.06, 0.08);
    for (const s of [-1, 1]) {
      part(head, G.cyl, m2, s * 0.07, 0.17, 0.04, 0.012, 0.22, 0.012, 0.4, 0, -s * 0.3);
      part(head, G.ball, m2, s * 0.11, 0.27, 0.1, 0.03);
    }
  }
  if (sp.wings) {
    u.wings = [];
    for (const s of [-1, 1]) {
      const w = pivot(body, s * 0.08, 0.18, -0.08);
      part(w, G.ball, M(sp.glow || '#ffffff', { opacity: 0.55, smooth: true }), s * 0.22, 0, -0.06, 0.24, 0.02, 0.14, 0, s * 0.4, 0);
      w.userData.side = s;
      w.userData.fast = true;
      u.wings.push(w);
    }
  }
  u.legs = [];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const p = pivot(body, s * 0.14, -0.06, 0.12 - i * 0.12);
    p.rotation.z = s * 0.9;
    part(p, G.cyl, BLACK, 0, -0.12, 0, 0.018, 0.24, 0.018);
    u.legs.push(p);
  }
  u.legPhase = [0, Math.PI, Math.PI, 0, 0, Math.PI];
  u.legAxis = 'y';
}

function blob(sp, root, u, m1, m2) {
  const float = !!sp.tentacles;
  const body = pivot(root, 0, float ? 0.65 : 0, 0);
  u.body = body; u.bodyY = body.position.y;
  u.squash = true;
  part(body, G.ball, m1, 0, 0.32, 0, 0.4, 0.34, 0.38);
  if (sp.clear) part(body, G.ball, m2, 0, 0.3, 0, 0.14);
  eyes(body, 0.38, 0.3, 0.075, 0.13);
  part(body, G.box, BLACK, 0, 0.24, 0.36, 0.08, 0.025, 0.02);
  part(body, G.ball, BLUSH, -0.22, 0.27, 0.3, 0.05, 0.03, 0.02);
  part(body, G.ball, BLUSH, 0.22, 0.27, 0.3, 0.05, 0.03, 0.02);
  if (sp.cap) {
    part(body, G.hemi, m2, 0, 0.5, 0, 0.42, 0.28, 0.42);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      part(body, G.ball, WHITE, Math.cos(a) * 0.24, 0.66, Math.sin(a) * 0.24, 0.06, 0.03, 0.06);
    }
  }
  if (sp.antenna) {
    for (const s of [-1, 1]) {
      part(body, G.cyl, m2, s * 0.12, 0.72, 0, 0.015, 0.2, 0.015, 0, 0, -s * 0.3);
      part(body, G.ball, m2, s * 0.16, 0.82, 0, 0.05);
    }
  }
  if (sp.tentacles) {
    u.tentacles = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const t = pivot(body, Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22);
      part(t, G.cyl, m2, 0, -0.2, 0, 0.035, 0.4, 0.035);
      u.tentacles.push(t);
    }
  }
}

function fish(sp, root, u, m1, m2) {
  const body = pivot(root, 0, 0.75 * (sp.size > 1.2 ? 0.8 : 1), 0);
  u.body = body; u.bodyY = body.position.y; u.swim = true;
  if (sp.flat) {
    part(body, G.ball, m1, 0, 0, 0, 0.7, 0.1, 0.42);
    part(body, G.ball, m2, 0, -0.03, 0.02, 0.55, 0.06, 0.32);
    eyes(body, 0.08, 0.3, 0.05, 0.14);
    const t = pivot(body, 0, 0, -0.38);
    part(t, G.box, m1, 0, 0, -0.35, 0.03, 0.03, 0.7);
    u.tail = t;
    u.wings = [];
    for (const s of [-1, 1]) {
      const w = pivot(body, s * 0.35, 0, 0);
      part(w, G.cone5, m1, s * 0.3, 0, 0, 0.3, 0.6, 0.04, 0, Math.PI / 2, s * Math.PI / 2);
      w.userData.side = s;
      w.userData.slow = true;
      u.wings.push(w);
    }
    return;
  }
  if (sp.round) {
    part(body, G.ball, m1, 0, 0, 0, 0.36);
    part(body, G.ball, m2, 0, -0.1, 0.05, 0.3, 0.22, 0.3);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, el = ((i % 4) - 1.5) * 0.6;
      const x = Math.cos(a) * Math.cos(el), z = Math.sin(a) * Math.cos(el), y = Math.sin(el);
      const spike = part(body, G.cone, m1, x * 0.36, y * 0.36, z * 0.36, 0.035, 0.14, 0.035);
      spike.lookAt(x * 2, y * 2, z * 2);
      spike.rotateX(Math.PI / 2);
    }
    eyes(body, 0.1, 0.22, 0.08, 0.22, true);
  } else {
    part(body, G.ball, m1, 0, 0, 0, 0.27, 0.3, 0.52);
    part(body, G.ball, m2, 0, -0.1, 0.04, 0.22, 0.18, 0.42);
    eyes(body, 0.07, 0.3, 0.06, 0.2, true);
    part(body, G.cone5, m2, 0, 0.3, -0.05, 0.05, 0.25, 0.18, 0, 0, 0);
    for (const s of [-1, 1]) part(body, G.cone5, m2, s * 0.25, -0.1, 0.05, 0.03, 0.2, 0.12, 0.6, 0, s * 1.4);
    if (sp.spots) for (let i = 0; i < 6; i++) {
      const s = i % 2 ? -1 : 1;
      part(body, G.ball, m2, s * 0.24, 0.06 + (i % 3 - 1) * 0.08, (i / 5 - 0.5) * 0.6, 0.02, 0.07, 0.08);
    }
  }
  if (sp.horn) part(body, G.cone, sp.glow ? M(sp.glow, { emissive: sp.glow, ei: 0.7 }) : GOLD, 0, 0.05, 0.75, 0.04, 0.5, 0.04, Math.PI / 2, 0, 0);
  const t = pivot(body, 0, 0, sp.round ? -0.34 : -0.48);
  const tailLen = sp.tail === 'long' ? 0.6 : 0.32;
  part(t, G.cone5, m2, 0, 0, -tailLen / 2, 0.24, tailLen, 0.04, -Math.PI / 2, 0, Math.PI / 2);
  u.tail = t;
}

function frog(sp, root, u, m1, m2) {
  const body = pivot(root, 0, 0, 0);
  u.body = body; u.bodyY = 0; u.hopper = true;
  part(body, G.ball, m1, 0, 0.28, 0, 0.42, 0.28, 0.38);
  part(body, G.ball, m2, 0, 0.22, 0.14, 0.32, 0.18, 0.26);
  for (const s of [-1, 1]) {
    part(body, G.ball, m1, s * 0.2, 0.5, 0.14, 0.13);
    part(body, G.ball, WHITE, s * 0.2, 0.54, 0.2, 0.1);
    part(body, G.ball, BLACK, s * 0.2, 0.55, 0.28, 0.055);
    part(body, G.box, m1, s * 0.33, 0.12, -0.12, 0.14, 0.16, 0.36);
    part(body, G.box, m2, s * 0.34, 0.04, 0.0, 0.18, 0.05, 0.2);
    part(body, G.box, m1, s * 0.2, 0.08, 0.26, 0.08, 0.16, 0.08);
  }
  part(body, G.box, BLACK, 0, 0.3, 0.37, 0.28, 0.02, 0.02);
  if (sp.glow) part(body, G.ball, M(sp.glow, { emissive: sp.glow, ei: 1 }), 0, 0.15, 0.32, 0.12);
}

function snake(sp, root, u, m1, m2) {
  u.segments = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const r = 0.16 - i * 0.012;
    const seg = part(root, G.ball, sp.stripes && i % 2 ? m2 : m1, 0, r, 0.3 - i * 0.16, r * 1.1, r, r * 1.1);
    u.segments.push(seg);
  }
  const head = pivot(root, 0, 0.2, 0.5);
  u.head = head;
  part(head, G.ball, m1, 0, 0, 0, 0.2, 0.16, 0.25);
  part(head, G.box, M('#ff3a5a'), 0, -0.05, 0.27, 0.03, 0.01, 0.12);
  eyes(head, 0.08, 0.12, 0.06, 0.1);
  if (sp.horn) horns(head, sp.horn, 0.32, m2, sp);
  if (sp.mane) for (let i = 0; i < n; i += 2) part(u.segments[i], G.cone, m2, 0, 1.1, 0, 0.3, 0.8, 0.3);
}

function bot(sp, root, u, m1, m2) {
  const rocky = sp.rocky;
  const glow = M(sp.c[1], { emissive: sp.c[1], ei: 1 });
  const legH = sp.wheels ? 0.18 : 0.26;
  const body = pivot(root, 0, legH + 0.22, 0);
  u.body = body; u.bodyY = body.position.y;
  if (rocky) {
    part(body, G.dodeca, m1, 0, 0, 0, 0.34, 0.3, 0.28);
    for (let i = 0; i < 4; i++) part(body, G.octa, glow, (i - 1.5) * 0.12, (i % 2) * 0.1 - 0.05, 0.27, 0.04, 0.08, 0.02);
  } else {
    part(body, G.box, m1, 0, 0, 0, 0.5, 0.42, 0.38);
    part(body, G.box, glow, 0, 0.02, 0.2, 0.18, 0.1, 0.02);
  }
  const head = pivot(body, 0, 0.38, 0);
  u.head = head;
  if (rocky) {
    part(head, G.dodeca, m1, 0, 0, 0, 0.22, 0.2, 0.2);
    for (const s of [-1, 1]) part(head, G.box, glow, s * 0.08, 0.03, 0.18, 0.06, 0.04, 0.02);
  } else {
    part(head, G.box, m1, 0, 0, 0, 0.42, 0.32, 0.34);
    part(head, G.box, M('#1a2230'), 0, 0, 0.17, 0.34, 0.22, 0.02);
    for (const s of [-1, 1]) part(head, G.box, glow, s * 0.08, 0.02, 0.185, 0.06, 0.08, 0.01);
    part(head, G.box, glow, 0, -0.06, 0.185, 0.12, 0.02, 0.01);
    part(head, G.cyl, M('#8a9098'), 0, 0.24, 0, 0.015, 0.16, 0.015);
    part(head, G.ball, glow, 0, 0.33, 0, 0.05);
  }
  u.arms = [];
  for (const s of [-1, 1]) {
    const a = pivot(body, s * (rocky ? 0.36 : 0.3), 0.12, 0);
    part(a, rocky ? G.dodeca : G.box, m1, 0, -0.16, 0, rocky ? 0.12 : 0.08, rocky ? 0.2 : 0.3, rocky ? 0.12 : 0.08);
    u.arms.push(a);
  }
  if (sp.wheels) {
    for (const [x, z] of [[-0.22, 0.14], [0.22, 0.14], [-0.22, -0.14], [0.22, -0.14]]) part(root, G.cyl, BLACK, x, 0.1, z, 0.1, 0.06, 0.1, 0, 0, Math.PI / 2);
    u.legs = [];
  } else {
    u.legs = [-1, 1].map((s) => leg(root, s * 0.13, legH + 0.02, 0, legH + 0.04, rocky ? 0.16 : 0.11, m1));
    u.legPhase = [0, Math.PI];
  }
}

const BUILDERS = { quad, bird, bug, blob, fish, frog, snake, bot, dragon: (sp, r, u, a, b) => quad(sp, r, u, a, b, true) };

export function buildAnimal(sp) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  const u = { kind: sp.k, phase: Math.random() * 10, legs: [], wings: [] };
  const [m1, m2] = mats(sp);
  (BUILDERS[sp.k] || quad)(sp, inner, u, m1, m2);
  inner.scale.setScalar(sp.size || 1);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData = u;
  u.sp = sp;
  return root;
}

// ── Animation ──────────────────────────────────────────────────────────────

export function animateAnimal(model, t, moving) {
  const u = model.userData;
  const ph = t * (moving ? 11 : 2) + u.phase;
  const sw = moving ? 0.65 : 0;
  if (u.legs) u.legs.forEach((l, i) => {
    const a = Math.sin(ph + (u.legPhase ? u.legPhase[i] : 0)) * sw;
    if (u.legAxis === 'y') l.rotation.y = a * 0.6; else l.rotation.x = a;
  });
  if (u.wings) u.wings.forEach((w) => {
    const speed = w.userData.fast ? 40 : w.userData.slow ? 3 : moving ? 14 : 2.5;
    const amp = w.userData.fast ? 0.5 : w.userData.slow ? 0.35 : moving ? 0.7 : 0.12;
    w.rotation.z = w.userData.side * Math.sin(t * speed + u.phase) * amp;
  });
  if (u.tail) u.tail.rotation.y = Math.sin(t * (u.swim ? 6 : 3) + u.phase) * (u.swim ? 0.5 : 0.35);
  if (u.arms) u.arms.forEach((a, i) => { a.rotation.x = Math.sin(ph + i * Math.PI) * sw * 0.8; });
  if (u.tentacles) u.tentacles.forEach((tt, i) => { tt.rotation.x = Math.sin(t * 3 + i) * 0.3; tt.rotation.z = Math.cos(t * 3 + i) * 0.3; });
  if (u.segments) u.segments.forEach((s, i) => { s.position.x = Math.sin(t * (moving ? 7 : 2) - i * 0.7 + u.phase) * 0.09; });
  if (u.body) {
    if (u.squash) {
      const k = moving ? Math.abs(Math.sin(ph * 0.5)) : 0.5 + 0.5 * Math.sin(t * 3 + u.phase);
      u.body.scale.set(1 + (0.5 - k) * 0.12, 1 + (k - 0.5) * 0.18, 1 + (0.5 - k) * 0.12);
      u.body.position.y = u.bodyY + (moving ? k * 0.18 : 0);
    } else if (u.hopper) {
      u.body.position.y = u.bodyY + (moving ? Math.abs(Math.sin(ph * 0.5)) * 0.22 : 0);
    } else if (u.swim) {
      u.body.position.y = u.bodyY + Math.sin(t * 2 + u.phase) * 0.08;
      u.body.rotation.z = Math.sin(t * 1.3 + u.phase) * 0.08;
    } else {
      u.body.position.y = u.bodyY + (moving ? Math.abs(Math.sin(ph)) * 0.04 : Math.sin(t * 2 + u.phase) * 0.008);
    }
  }
  if (u.head && !moving) u.head.rotation.y = Math.sin(t * 0.7 + u.phase) * 0.35;
  else if (u.head) u.head.rotation.y *= 0.9;
}

// ── The pen ────────────────────────────────────────────────────────────────

export class PenAnimals {
  constructor(scene, area, avoid, heightAt) {
    this.scene = scene;
    this.area = area;           // { x0, x1, z0, z1 }
    this.avoid = avoid;         // [{ x, z, r }]
    this.heightAt = heightAt;
    this.list = [];
  }

  randomSpot() {
    const a = this.area;
    for (let i = 0; i < 30; i++) {
      const x = a.x0 + Math.random() * (a.x1 - a.x0);
      const z = a.z0 + Math.random() * (a.z1 - a.z0);
      if (this.avoid.every((o) => (x - o.x) ** 2 + (z - o.z) ** 2 > o.r * o.r)) return new THREE.Vector3(x, 0, z);
    }
    return new THREE.Vector3((a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2);
  }

  add(sp, at = null, celebrate = false) {
    const model = buildAnimal(sp);
    const pos = at ? at.clone() : this.randomSpot();
    model.position.copy(pos);
    model.position.y = this.heightAt(pos.x, pos.z);
    model.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(model);
    const a = { sp, model, pos, target: null, wait: celebrate ? 2.5 : Math.random() * 3, speed: 0.7 + Math.random() * 0.6, sparkle: Math.random() * 3, love: 0 };
    this.list.push(a);
    return a;
  }

  setAll(species) {
    this.clear();
    for (const sp of species) this.add(sp);
  }

  clear() {
    for (const a of this.list) this.scene.remove(a.model);
    this.list.length = 0;
  }

  update(dt, t, playerPos, fx) {
    for (const a of this.list) {
      let moving = false;
      if (a.wait > 0) {
        a.wait -= dt;
        if (a.wait <= 0) a.target = this.randomSpot();
      } else if (a.target) {
        const dx = a.target.x - a.pos.x, dz = a.target.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.2) {
          a.target = null;
          a.wait = 1.5 + Math.random() * 4;
        } else {
          const step = Math.min(d, a.speed * dt);
          a.pos.x += (dx / d) * step;
          a.pos.z += (dz / d) * step;
          const want = Math.atan2(dx, dz);
          let diff = want - a.model.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          a.model.rotation.y += diff * Math.min(1, dt * 6);
          moving = true;
        }
      }
      a.model.position.set(a.pos.x, this.heightAt(a.pos.x, a.pos.z), a.pos.z);
      animateAnimal(a.model, t, moving);

      if (fx) {
        a.love -= dt;
        if (playerPos && a.love <= 0 && (a.pos.x - playerPos.x) ** 2 + (a.pos.z - playerPos.z) ** 2 < 1.6) {
          fx.hearts(a.model.position.clone().add(new THREE.Vector3(0, 0.9 * (a.sp.size || 1), 0)), 3);
          a.love = 4;
        }
        if (a.sp.rarity >= 3) {
          a.sparkle -= dt;
          if (a.sparkle <= 0) {
            a.sparkle = a.sp.rarity >= 4 ? 0.35 : 0.9;
            const p = a.model.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8));
            fx.sparkle(p, a.sp.glow || RARITIES[a.sp.rarity].color, 1, 0.2);
          }
        }
      }
    }
  }
}

// ── Portraits for the collection book ──────────────────────────────────────

let pr = null;
const portraits = new Map();

function portraitRig() {
  if (pr) return pr;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(160, 160, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a90a0', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const black = new THREE.MeshBasicMaterial({ color: '#2a2f45' });
  pr = { renderer, scene, camera, black };
  return pr;
}

export function snapshot(model, yaw = 0.45) {
  const { renderer, scene, camera } = portraitRig();
  model.rotation.y = yaw;
  scene.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  camera.position.set(c.x + size * 0.2, c.y + size * 0.25, c.z + size * 1.7);
  camera.lookAt(c);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(model);
  return url;
}

export function portrait(sp, silhouette = false) {
  const key = sp.id + (silhouette ? ':s' : '');
  if (portraits.has(key)) return portraits.get(key);
  const { renderer, scene, camera, black } = portraitRig();
  const model = buildAnimal(sp);
  model.rotation.y = 0.55;
  scene.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  camera.position.set(c.x + size * 0.35, c.y + size * 0.45, c.z + size * 1.9);
  camera.lookAt(c);
  scene.overrideMaterial = silhouette ? black : null;
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.overrideMaterial = null;
  scene.remove(model);
  portraits.set(key, url);
  return url;
}
