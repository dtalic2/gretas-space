// The creatures that hatch from the eggs. Every one is built from a `look`
// in data.js: a body shape plus ears, horns, wings, tails and so on, drawn
// in cel shading with ink outlines, then brought to life by animateCreature:
// hopping, blinking, flapping, wagging, glowing.

import * as THREE from '../vendor/three.module.js';
import { G, toon, glow, part, outline, glowSprite } from './toon.js';
import { RARITIES } from './data.js';

const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);
const GOLD = new THREE.Color('#ffd23f');

// A frame for placing things on an ellipsoid: a head or a body.
class Frame {
  constructor(group, r, sx = 1, sy = 1, sz = 1) {
    this.g = group; this.r = r; this.sx = sx; this.sy = sy; this.sz = sz;
  }
  // The point on the surface at this yaw (round the side) and pitch (up),
  // pushed out along the surface normal by lift.
  at(yaw, pitch, lift = 0) {
    const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const p = new THREE.Vector3(d.x * this.r * this.sx, d.y * this.r * this.sy, d.z * this.r * this.sz);
    const n = new THREE.Vector3(p.x / (this.sx * this.sx), p.y / (this.sy * this.sy), p.z / (this.sz * this.sz)).normalize();
    p.addScaledVector(n, lift);
    return { p, n };
  }
}

function orient(obj, dir, axis = UP) {
  obj.quaternion.setFromUnitVectors(axis, dir.clone().normalize());
}

// A pivot group placed at p and pointing its +y along dir.
function pivot(parent, p, dir) {
  const g = new THREE.Group();
  g.position.copy(p);
  orient(g, dir);
  parent.add(g);
  return g;
}

export function buildCreature(c, { shiny = false } = {}) {
  const L = c.look;
  const tint = (col) => {
    if (!shiny || !col) return col;
    return '#' + new THREE.Color(col).lerp(GOLD, 0.42).getHexString();
  };
  const glowCol = L.glow ? tint(L.glow) : null;
  const M = (col) => toon(tint(col));
  const Glow = (col) => glow(tint(col));
  const bodyCol = L.body, bellyCol = L.belly || L.body, accent = L.accent || L.body;

  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const parts = { ears: [], tails: [], wings: [], eyes: [], flames: [], tentacles: [], spin: [], legs: [], claws: [], lids: [] };
  root.userData.parts = parts;
  root.userData.bob = bob;
  root.userData.float = !!L.float || ['fish', 'jelly', 'ray', 'whale'].includes(L.shape);
  root.userData.phase = Math.random() * 10;
  root.userData.creature = c;

  let bodyMat = M(bodyCol);
  if (L.rainbow) bodyMat = rainbowMaterial(['#ff6a8a', '#ffd23f', '#6aff9a', '#6ad8ff', '#b46aff', '#ff6ad8']);
  else if (L.nebula) bodyMat = rainbowMaterial(['#b47bff', '#ff8ae6', '#7af0ff', '#b47bff']);
  const bellyMat = L.rainbow ? M('#ffffff') : M(bellyCol);

  // An ellipsoid body with a belly patch poking through the front of it.
  function blob(parent, x, y, z, r, sx, sy, sz, bellyPitch = -0.35, withBelly = true) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const s = new THREE.Group();
    s.scale.set(r * sx, r * sy, r * sz);
    g.add(s);
    part(s, G.sphere(28, 20), bodyMat);
    if (withBelly && bellyCol !== bodyCol) {
      part(s, G.sphere(24, 16), bellyMat, 0, Math.sin(bellyPitch) * 0.22, Math.cos(bellyPitch) * 0.22, 0.82);
    }
    return { g, f: new Frame(g, r, sx, sy, sz) };
  }

  let head, body;           // Frames
  let headY = 0;
  const shape = L.shape;

  // ── Bodies ───────────────────────────────────────────────────────────────
  if (shape === 'round') {
    const b = blob(bob, 0, 0.47, 0, 0.5, 1, 0.92, 0.96);
    head = body = b.f;
    headY = 0.47;
  } else if (shape === 'gem') {
    const g = new THREE.Group();
    g.position.y = 0.5;
    bob.add(g);
    part(g, G.ico(0), M(bodyCol), 0, 0, 0, 0.5, 0.52, 0.48).userData.flat = true;
    part(g, G.ico(0), Glow(accent), 0, -0.05, 0.12, 0.3, 0.28, 0.4);
    head = body = new Frame(g, 0.5, 1, 1, 0.96);
    headY = 0.5;
  } else if (shape === 'tall') {
    const b = blob(bob, 0, 0.36, 0, 0.36, 0.95, 1.0, 0.88, -0.1);
    body = b.f;
    const h = blob(bob, 0, 0.9, 0.02, 0.4, 1.05, 0.95, 0.98, -0.6, bellyCol !== bodyCol);
    head = h.f;
    headY = 0.9;
    // Little arms.
    for (const s of [-1, 1]) {
      const arm = part(bob, G.sphere(), bodyMat, s * 0.33, 0.42, 0.1, 0.09, 0.15, 0.09, 0, 0, s * 0.5);
      parts.legs.push({ obj: arm, side: s, arm: true });
    }
  } else if (shape === 'long') {
    const b = blob(bob, 0, 0.5, -0.06, 0.42, 0.86, 0.78, 1.25, -1.2);
    body = b.f;
    const h = blob(bob, 0, 0.86, 0.46, 0.34, 1, 0.95, 0.98, -0.6, bellyCol !== bodyCol);
    head = h.f;
    headY = 0.86;
  } else if (shape === 'low') {
    const b = blob(bob, 0, 0.26, 0, 0.42, 1, 0.55, 1.15, -1.4, false);
    body = b.f;
    const h = blob(bob, 0, 0.42, 0.5, 0.26, 1, 0.95, 1, -0.6, bellyCol !== bodyCol);
    head = h.f;
    headY = 0.42;
  } else if (shape === 'fish') {
    const b = blob(bob, 0, 0.62, 0, 0.42, 0.85, 0.88, 1.15, -0.9);
    head = body = b.f;
    headY = 0.62;
  } else if (shape === 'whale') {
    const b = blob(bob, 0, 0.7, 0, 0.55, 0.95, 0.82, 1.35, -1.3);
    head = body = b.f;
    headY = 0.7;
  } else if (shape === 'jelly') {
    const g = new THREE.Group();
    g.position.y = 0.85;
    bob.add(g);
    const dome = new THREE.Mesh(G.hemi(), toon(tint(bodyCol), { opacity: 0.85 }));
    dome.scale.set(0.46, 0.5, 0.46);
    g.add(dome);
    part(g, G.hemi(), Glow(L.accent), 0, 0.02, 0, 0.3, 0.32, 0.3);
    const rim = part(g, G.torus(Math.PI * 2, 0.18), M(bodyCol), 0, 0, 0, 0.46, 0.46, 0.46, Math.PI / 2);
    rim.userData.noOutline = true;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const t = new THREE.Group();
      t.position.set(Math.cos(a) * 0.3, -0.02, Math.sin(a) * 0.3);
      g.add(t);
      for (let k = 0; k < 4; k++) {
        part(t, G.sphere(10, 8), i % 2 ? Glow(glowCol || accent) : toon(tint(bodyCol), { opacity: 0.85 }), 0, -0.1 - k * 0.12, 0, 0.05 - k * 0.008);
      }
      parts.tentacles.push({ obj: t, i });
    }
    head = body = new Frame(g, 0.46, 1, 1.08, 1);
    headY = 0.85;
  } else if (shape === 'ray') {
    const b = blob(bob, 0, 0.75, 0, 0.5, 1.5, 0.32, 1.0, -1.5);
    head = body = b.f;
    headY = 0.75;
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * 0.55, 0.75, -0.05);
      bob.add(w);
      part(w, G.sphere(), bodyMat, s * 0.25, 0, 0, 0.36, 0.06, 0.32, 0, s * 0.5);
      parts.wings.push({ obj: w, side: s, kind: 'ray' });
    }
  // Sea creatures from the Sunken Deep.
  } else if (shape === 'crab') {
    // A wide, low shell of a body, six walking legs and two big claws.
    const b = blob(bob, 0, 0.34, 0, 0.42, 1.3, 0.62, 0.95, -1.2);
    head = body = b.f;
    headY = 0.34;
    const legMat = M(darker(bodyCol, 0.12));
    for (const s of [-1, 1]) {
      [0.12, -0.08, -0.28].forEach((z, k) => {
        const lg = new THREE.Group();
        lg.position.set(s * 0.44, 0.24, z);
        lg.rotation.y = s * (k - 1) * -0.25;
        bob.add(lg);
        part(lg, G.cyl(6), legMat, 0, 0, 0, 0.04, 0.26, 0.04, 0, 0, s * -0.9);
        part(lg, G.cyl(6), legMat, s * 0.204, 0.161, 0, 0.035, 0.4, 0.035, 0, 0, s * -2.7);
        parts.legs.push({ obj: lg, side: s * (k % 2 ? -1 : 1), crab: true });
      });
      const cg = new THREE.Group();
      cg.position.set(s * 0.36, 0.36, 0.3);
      cg.rotation.y = s * 0.45;
      bob.add(cg);
      part(cg, G.cyl(8), M(bodyCol), 0, 0, 0, 0.05, 0.24, 0.05, Math.PI / 2, 0, 0);
      part(cg, G.sphere(), M(accent), 0, 0.02, 0.32, 0.12, 0.1, 0.16);
      part(cg, G.sphere(), M(accent), 0, -0.05, 0.46, 0.06, 0.035, 0.1);
      const pin = new THREE.Group();
      pin.position.set(0, 0.06, 0.38);
      cg.add(pin);
      part(pin, G.sphere(), M(accent), 0, 0.02, 0.08, 0.07, 0.04, 0.12);
      parts.claws.push({ obj: pin, side: s });
    }
  } else if (shape === 'star') {
    // A starfish, tipped up a little so its face looks at you.
    const g = new THREE.Group();
    g.position.y = 0.2;
    g.rotation.x = 0.55;
    bob.add(g);
    const b = blob(g, 0, 0, 0, 0.27, 1, 0.55, 1, 0.9);
    head = body = b.f;
    headY = 0.28;
    for (let k = 0; k < 5; k++) {
      const ag = new THREE.Group();
      ag.rotation.y = Math.PI / 2 + (k * Math.PI * 2) / 5;
      g.add(ag);
      part(ag, G.cone(10), bodyMat, 0.14, 0, 0, 0.1, 0.48, 0.16, 0, 0, -Math.PI / 2);
      part(ag, G.sphere(10, 8), bodyMat, 0.6, 0, 0, 0.05, 0.04, 0.05);
      parts.legs.push({ obj: ag, side: k % 2 ? 1 : -1, star: true });
    }
  } else if (shape === 'octo') {
    // A round head on eight curly arms.
    const b = blob(bob, 0, 0.66, 0, 0.42, 1, 1.1, 0.95, -0.55);
    head = body = b.f;
    headY = 0.66;
    const armMat = bodyMat;
    const tipMat = M(L.belly || lighter(bodyCol, 0.3));
    const curl = [[0, 0.02, 0.11], [-0.1, 0.13, 0.095], [-0.18, 0.25, 0.08], [-0.21, 0.37, 0.066], [-0.16, 0.46, 0.054], [-0.08, 0.49, 0.042]];
    for (let i = 0; i < 8; i++) {
      const yawG = new THREE.Group();
      yawG.position.y = 0.36;
      yawG.rotation.y = (i / 8) * Math.PI * 2 + Math.PI / 8;
      bob.add(yawG);
      const arm = new THREE.Group();
      arm.position.z = 0.24;
      yawG.add(arm);
      curl.forEach(([y, z, r], k) => part(arm, G.sphere(10, 8), k === curl.length - 1 ? tipMat : armMat, 0, y, z, r));
      parts.tentacles.push({ obj: arm, i });
    }
  } else if (shape === 'clam') {
    // A clam with someone shy inside, and a pearl.
    const shellMat = M(accent);
    part(bob, G.hemi(), shellMat, 0, 0.22, 0, 0.52, 0.22, 0.46, Math.PI, 0, 0);
    const b = blob(bob, 0, 0.3, 0.04, 0.3, 1.15, 0.72, 0.95, -0.4, false);
    head = body = b.f;
    headY = 0.3;
    const lid = new THREE.Group();
    lid.position.set(0, 0.24, -0.4);
    lid.rotation.x = -0.5;
    bob.add(lid);
    part(lid, G.hemi(), shellMat, 0, 0, 0.4, 0.52, 0.3, 0.46);
    for (let k = 0; k < 5; k++) {
      const a = -0.9 + k * 0.45;
      part(lid, G.sphere(8, 6), M(lighter(accent, 0.3)), Math.sin(a) * 0.4, 0.15 + Math.cos(a) * 0.06, 0.4 + Math.cos(a) * 0.12, 0.05, 0.12, 0.05, 0.6, 0, -a).userData.noOutline = true;
    }
    parts.lids.push(lid);
    part(bob, G.sphere(14, 10), Glow(glowCol || '#ffffff'), 0.3, 0.27, 0.26, 0.075);
    if (glowCol) { const sp = glowSprite(glowCol, 0.5, 0.7); sp.position.set(0.3, 0.27, 0.26); bob.add(sp); }
  }

  // ── Feet ────────────────────────────────────────────────────────────────
  const legless = ['crab', 'star', 'octo', 'clam'].includes(shape);
  const feet = L.feet || (root.userData.float || legless ? 'none' : (shape === 'long' || shape === 'low' ? 'legs' : 'nubs'));
  const footMat = M(darker(bodyCol, 0.12));
  if (feet === 'nubs') {
    for (const s of [-1, 1]) {
      const f = part(bob, G.sphere(), footMat, s * 0.19, 0.06, 0.14, 0.13, 0.08, 0.17);
      parts.legs.push({ obj: f, side: s });
    }
  } else if (feet === 'legs') {
    const zs = shape === 'low' ? [0.3, -0.3] : [0.28, -0.4];
    const xs = shape === 'low' ? 0.34 : 0.22;
    const h = shape === 'low' ? 0.16 : 0.34;
    zs.forEach((z, zi) => {
      for (const s of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(s * xs, h, z);
        bob.add(leg);
        part(leg, G.cyl(12), M(bodyCol), 0, -h, 0, 0.085, h, 0.085);
        part(leg, G.sphere(), footMat, 0, -h + 0.03, 0.02, 0.11, 0.07, 0.13);
        parts.legs.push({ obj: leg, side: s * (zi ? -1 : 1), leg: true });
      }
    });
  }

  // ── Face ────────────────────────────────────────────────────────────────
  const hg = head.g;
  const eyes = L.eyes || (shape === 'crab' ? 'top' : null);
  const eyeR = eyes === 'big' ? 0.12 : 0.085;
  const eyeYaw = eyes === 'big' ? 0.38 : eyes === 'top' && shape === 'crab' ? 0.3 : 0.34;
  const eyePitch = eyes === 'top' ? (shape === 'crab' ? 0.75 : 0.55) : shape === 'star' ? 0.75 : 0.12;
  if (shape !== 'gem') {
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * eyeYaw, eyePitch, -0.012);
      if (eyes === 'top' && shape === 'crab') {
        // Eyes on stalks.
        part(hg, G.cyl(6), M(bodyCol), p.x, p.y - 0.04, p.z - 0.02, 0.03, 0.2, 0.03);
        part(hg, G.sphere(), M(bodyCol), p.x, p.y + 0.2, p.z - 0.01, 0.09);
        p.y += 0.2; p.z += 0.06;
      } else if (eyes === 'top') {
        const ball = part(hg, G.sphere(), M(bodyCol), p.x, p.y + 0.02, p.z - 0.02, 0.12);
        ball.userData.noOutline = false;
        p.y += 0.06; p.z += 0.08;
      }
      const eye = new THREE.Group();
      eye.position.copy(p);
      orient(eye, n, FWD);
      hg.add(eye);
      const ball = part(eye, G.sphere(16, 12), toon('#1a1222'), 0, 0, 0, eyeR * 0.82, eyeR * 1.05, eyeR * 0.5);
      ball.userData.noOutline = true;
      const hl = part(eye, G.sphere(8, 6), glow('#ffffff'), eyeR * 0.28, eyeR * 0.38, eyeR * 0.36, eyeR * 0.3);
      hl.userData.noOutline = true;
      if (eyes === 'big') part(eye, G.sphere(8, 6), glow('#ffffff'), -eyeR * 0.25, -eyeR * 0.3, eyeR * 0.36, eyeR * 0.14);
      parts.eyes.push(eye);
    }
    // Rosy cheeks.
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * (shape === 'star' ? 0.62 : 0.6), shape === 'jelly' ? 0.05 : shape === 'star' ? 0.45 : -0.1, -0.015);
      const ck = part(hg, G.sphere(12, 8), glow(L.rainbow ? '#ffc0d8' : blush(bodyCol), 0.75), p.x, p.y, p.z, 0.07, 0.045, 0.02);
      orient(ck, n, FWD);
      ck.userData.noOutline = true;
    }
  } else {
    // A gem's face is a glow inside it.
    for (const s of [-1, 1]) {
      const { p } = head.at(s * 0.3, 0.1, 0.01);
      const e = new THREE.Group();
      e.position.copy(p);
      hg.add(e);
      part(e, G.sphere(10, 8), glow('#2a1a4a'), 0, 0, 0, 0.06, 0.085, 0.04);
      parts.eyes.push(e);
    }
  }

  const face = L.face || 'smile';
  if (face === 'beak') {
    const { p, n } = head.at(0, -0.05, -0.02);
    const bk = pivot(hg, p, n.clone().lerp(new THREE.Vector3(0, -0.4, 1), 0.3));
    part(bk, G.cone(12), M(L.accent || '#ff9a2e'), 0, 0, 0, 0.075, 0.16, 0.06);
  } else if (face === 'snout') {
    const { p, n } = head.at(0, -0.1, -0.06);
    const sn = part(hg, G.sphere(), M(L.accent), p.x, p.y, p.z, 0.13, 0.1, 0.12);
    orient(sn, n, FWD);
    const q = head.at(0, -0.06, 0.08);
    part(hg, G.sphere(10, 8), toon('#2a1a2a'), q.p.x, q.p.y + 0.02, q.p.z, 0.04, 0.03, 0.03);
  } else if (face === 'nose' || face === 'whiskers') {
    const { p } = head.at(0, -0.04, 0);
    part(hg, G.sphere(10, 8), toon(L.rainbow ? '#ff9ac0' : '#3a2230'), p.x, p.y, p.z, 0.035, 0.026, 0.026).userData.noOutline = true;
    mouth(hg, head, -0.16, 0.04);
    if (face === 'whiskers') {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const { p: wp } = head.at(s * 0.22, -0.08 - k * 0.06, 0);
          const w = part(hg, G.cyl(4), glow(L.glow ? tint(L.glow) : '#ffffff'), wp.x, wp.y, wp.z, 0.006, 0.22, 0.006, 0, 0, s * (-1.45 + k * 0.25));
          w.userData.noOutline = true;
        }
      }
    }
  } else if (shape !== 'gem' && shape !== 'jelly') {
    mouth(hg, head, shape === 'star' ? 0.5 : -0.14, 0.05);
  }

  // ── Ears ────────────────────────────────────────────────────────────────
  if (L.ears) {
    for (const s of [-1, 1]) {
      let yaw = s * 0.48, pitch = 0.72;
      if (L.ears === 'floppy') { yaw = s * 1.2; pitch = 0.35; }
      if (L.ears === 'round') { yaw = s * 0.62; pitch = 0.62; }
      if (L.ears === 'tuft') { yaw = s * 0.5; pitch = 0.8; }
      const { p, n } = head.at(yaw, pitch, -0.03);
      let dir = n.clone().add(new THREE.Vector3(0, 0.8, 0)).normalize();
      if (L.ears === 'floppy') dir = n.clone().multiplyScalar(0.6).add(new THREE.Vector3(0, -1, 0.15)).normalize();
      const e = pivot(hg, p, dir);
      const inner = M(L.accent);
      if (L.ears === 'bunny') {
        part(e, G.sphere(), bodyMat, 0, 0.26, 0, 0.09, 0.3, 0.055);
        part(e, G.sphere(), inner, 0, 0.25, 0.03, 0.05, 0.22, 0.03).userData.noOutline = true;
      } else if (L.ears === 'cat' || L.ears === 'fox' || L.ears === 'bat') {
        const r = L.ears === 'bat' ? 0.15 : L.ears === 'fox' ? 0.13 : 0.12;
        const h = L.ears === 'bat' ? 0.38 : L.ears === 'fox' ? 0.3 : 0.22;
        part(e, G.cone(4), bodyMat, 0, -0.02, 0, r, h, r * 0.55, 0, Math.PI / 4);
        part(e, G.cone(4), inner, 0, 0.0, r * 0.25, r * 0.6, h * 0.72, r * 0.3, 0, Math.PI / 4).userData.noOutline = true;
        if (L.ears === 'fox') part(e, G.cone(4), toon(tint(darker(bodyCol, 0.45))), 0, h * 0.62, 0, r * 0.42, h * 0.4, r * 0.25, 0, Math.PI / 4).userData.noOutline = true;
      } else if (L.ears === 'round') {
        part(e, G.sphere(), bodyMat, 0, 0.08, 0, 0.12, 0.12, 0.06);
        part(e, G.sphere(), inner, 0, 0.08, 0.03, 0.07, 0.07, 0.03).userData.noOutline = true;
      } else if (L.ears === 'floppy') {
        part(e, G.sphere(), M(darker(bodyCol, 0.15)), 0, 0.16, 0, 0.09, 0.2, 0.05);
      } else if (L.ears === 'tuft') {
        part(e, G.cone(5), bodyMat, 0, -0.02, 0, 0.07, 0.2, 0.05, 0, 0, s * -0.4);
      }
      parts.ears.push({ obj: e, side: s, base: e.quaternion.clone() });
    }
  }

  // ── Horns ───────────────────────────────────────────────────────────────
  const hornMat = glowCol && ['uni', 'aurora'].includes(L.horns) ? Glow(glowCol) : M(L.horns === 'dragon' ? lighter(accent, 0.2) : '#fff4dc');
  if (L.horns === 'nub') {
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * 0.3, 0.8, -0.02);
      part(pivot(hg, p, n), G.cone(8), M(L.accent), 0, 0, 0, 0.05, 0.12, 0.05);
    }
  } else if (L.horns === 'uni') {
    const { p, n } = head.at(0, 0.55, -0.02);
    const h = pivot(hg, p, n.clone().add(new THREE.Vector3(0, 0.6, 0.35)));
    part(h, G.cone(10), hornMat, 0, 0, 0, 0.06, 0.48, 0.06);
    if (glowCol) { const sp = glowSprite(glowCol, 0.6, 0.8); sp.position.y = 0.4; h.add(sp); }
  } else if (L.horns === 'dragon') {
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * 0.36, 0.62, -0.02);
      const h = pivot(hg, p, n.clone().add(new THREE.Vector3(0, 0.3, -1.1)));
      part(h, G.cone(10), hornMat, 0, 0, 0, 0.06, 0.32, 0.06);
    }
  } else if (L.horns === 'tri') {
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * 0.3, 0.35, -0.02);
      part(pivot(hg, p, n.clone().add(new THREE.Vector3(0, 0.4, 0.9))), G.cone(10), hornMat, 0, 0, 0, 0.055, 0.32, 0.055);
    }
    const { p, n } = head.at(0, -0.02, -0.02);
    part(pivot(hg, p, n.clone().add(new THREE.Vector3(0, 0.7, 0.3))), G.cone(10), hornMat, 0, 0, 0, 0.05, 0.18, 0.05);
  } else if (L.horns === 'antler' || L.horns === 'aurora') {
    const cols = L.horns === 'aurora' ? ['#7affc8', '#7ad8ff', '#c08aff'] : ['#d8b88a'];
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * 0.36, 0.78, -0.02);
      const a = pivot(hg, p, n.clone().add(new THREE.Vector3(s * 0.3, 1, -0.2)));
      const mat = (i) => (L.horns === 'aurora' ? Glow(cols[i % cols.length]) : M(cols[0]));
      part(a, G.cyl(6), mat(0), 0, 0, 0, 0.028, 0.34, 0.028);
      part(a, G.cyl(6), mat(1), 0, 0.14, 0, 0.022, 0.2, 0.022, 0.2, 0, s * -0.9);
      part(a, G.cyl(6), mat(2), 0, 0.26, 0, 0.02, 0.16, 0.02, -0.5, 0, s * 0.6);
      if (L.horns === 'aurora') { const sp = glowSprite(cols[0], 0.9, 0.55); sp.position.y = 0.25; a.add(sp); }
    }
  } else if (L.horns === 'coral') {
    // Branching coral with glowing tips.
    const cm = M(L.accent), tip = glowCol ? Glow(glowCol) : M(lighter(L.accent, 0.4));
    for (const s of [-1, 1]) {
      const { p, n } = head.at(s * 0.4, 0.75, -0.02);
      const a = pivot(hg, p, n.clone().add(new THREE.Vector3(s * 0.4, 1, 0)));
      part(a, G.cyl(6), cm, 0, 0, 0, 0.035, 0.3, 0.035);
      part(a, G.sphere(8, 6), tip, 0, 0.31, 0, 0.045);
      [[0.1, s * -0.9, 0.18], [0.2, s * 0.7, 0.15], [0.05, s * 0.5, 0.12]].forEach(([y, rz, h]) => {
        const b = new THREE.Group();
        b.position.y = y;
        b.rotation.set(y > 0.15 ? 0.4 : -0.3, 0, rz);
        a.add(b);
        part(b, G.cyl(6), cm, 0, 0, 0, 0.026, h, 0.026);
        part(b, G.sphere(8, 6), tip, 0, h, 0, 0.038);
      });
    }
  }

  // ── On top of the head ──────────────────────────────────────────────────
  const top = L.top;
  if (top) {
    const { p, n } = head.at(0, 1.2, -0.03);
    const t = pivot(hg, p, n);
    if (top === 'tuft') {
      for (let k = -1; k <= 1; k++) part(t, G.cone(6), bodyMat, k * 0.04, -0.02, 0, 0.05, 0.16 - Math.abs(k) * 0.04, 0.05, 0, 0, k * -0.5);
    } else if (top === 'clover') {
      part(t, G.cyl(5), M('#4f9a3c'), 0, 0, 0, 0.015, 0.12, 0.015);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        part(t, G.sphere(10, 8), M('#5fc84a'), Math.cos(a) * 0.06, 0.13, Math.sin(a) * 0.06, 0.06, 0.02, 0.06);
      }
    } else if (top === 'acorn') {
      part(t, G.sphere(), M('#c98a4a'), 0, 0.07, 0, 0.08, 0.09, 0.08);
      part(t, G.hemi(), M('#7a4a2a'), 0, 0.1, 0, 0.1, 0.06, 0.1);
      part(t, G.cyl(5), M('#5a3a1a'), 0, 0.15, 0, 0.012, 0.05, 0.012);
    } else if (top === 'moss') {
      [[0, 0.02, 0, 0.11], [0.08, 0, 0.04, 0.07], [-0.07, 0, -0.03, 0.08], [0.02, 0.01, -0.08, 0.06]].forEach(([x, y, z, r]) => part(t, G.sphere(10, 8), M('#5f9a3c'), x, y, z, r, r * 0.7, r));
    } else if (top === 'cap') {
      // A mushroom cap, wider than the head, with cream gills underneath.
      const capCol = L.accent || '#e8405a';
      const w = shape === 'round' ? 0.5 : 0.42;
      t.position.add(n.clone().multiplyScalar(0.02));
      part(t, G.cyl(24), M('#fff0dc'), 0, -0.01, 0, w * 0.9, 0.03, w * 0.9);
      part(t, G.hemi(), M(capCol), 0, 0.02, 0, w, w * 0.56, w);
      const dotMat = glowCol && shape !== 'round' ? Glow(glowCol) : M('#ffffff');
      [[0, 1.2, 0.07], [0.6, 0.7, 0.05], [2.2, 0.65, 0.055], [3.5, 0.7, 0.05], [4.9, 0.6, 0.055], [1.4, 0.3, 0.045], [4.1, 0.3, 0.045]].forEach(([a, e, r]) => {
        const d = part(t, G.sphere(10, 6), dotMat, Math.cos(a) * Math.cos(e) * w, 0.02 + Math.sin(e) * w * 0.56, Math.sin(a) * Math.cos(e) * w, r, r * 0.45, r);
        d.lookAt(t.localToWorld(new THREE.Vector3(Math.cos(a) * Math.cos(e) * 3, Math.sin(e) * 3, Math.sin(a) * Math.cos(e) * 3)));
        d.rotateX(Math.PI / 2);
        d.userData.noOutline = true;
      });
    } else if (top === 'crystal') {
      [[0, 0, 0, 0.13, 0.42], [0.1, -0.02, 0.03, 0.08, 0.26, 0.5], [-0.09, -0.02, -0.02, 0.08, 0.22, -0.5]].forEach(([x, y, z, r, h, rz = 0]) => {
        const cr = part(t, G.crystal(), Glow(glowCol || accent), x, y, z, r, h, r, 0, 0, rz);
        cr.userData.noOutline = true;
      });
      const sp = glowSprite(glowCol || accent, 0.9, 0.6); sp.position.y = 0.2; t.add(sp);
    } else if (top === 'flame') {
      flame(t, 0, -0.03, 0, 0.13, 0.34);
    } else if (top === 'crest') {
      for (let k = 0; k < 3; k++) part(t, G.cone(6), M(L.accent), 0, -0.02, 0.08 - k * 0.09, 0.05, 0.22 - k * 0.04, 0.03, -0.3 - k * 0.15);
    } else if (top === 'frill') {
      // A bony frill behind the head, facing forward.
      const fr = new THREE.Group();
      fr.position.set(0, head.r * 0.35, -head.r * 0.45);
      fr.rotation.x = -0.4;
      hg.add(fr);
      part(fr, G.cyl(24), M(L.accent), 0, 0, 0, 0.5, 0.05, 0.5, Math.PI / 2);
      for (let k = 0; k < 7; k++) {
        const a = -1.35 + k * 0.45;
        part(fr, G.cone(6), M(darker(L.accent, 0.18)), Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.02, 0.06, 0.13, 0.04, 0, 0, -a);
      }
    } else if (top === 'antenna' || top === 'feelers') {
      for (const s of [-1, 1]) {
        const a = new THREE.Group();
        a.rotation.z = s * -0.35;
        a.rotation.x = 0.2;
        t.add(a);
        part(a, G.cyl(5), toon('#3a2a1a'), 0, 0, 0, 0.012, 0.24, 0.012);
        if (top === 'feelers') {
          for (let k = 0; k < 4; k++) part(a, G.sphere(6, 4), M(L.accent), 0, 0.08 + k * 0.045, 0, 0.04 - k * 0.006, 0.01, 0.02);
        } else {
          part(a, G.sphere(10, 8), glowCol ? Glow(glowCol) : M(L.accent === '#3a2a1a' ? '#3a2a1a' : L.accent), 0, 0.25, 0, 0.04);
        }
        parts.ears.push({ obj: a, side: s, base: a.quaternion.clone() });
      }
    } else if (top === 'halo') {
      const h = part(t, G.torus(Math.PI * 2, 0.12), Glow('#fff4a0'), 0, 0.22, 0, 0.18, 0.18, 0.18, Math.PI / 2);
      h.userData.noOutline = true;
      const sp = glowSprite('#fff4a0', 0.7, 0.6); sp.position.y = 0.22; t.add(sp);
      parts.spin.push(h);
    } else if (top === 'moon') {
      const m = part(t, G.torus(Math.PI * 1.2, 0.3), Glow(glowCol || '#ffe27a'), 0, 0.1, 0.05, 0.12, 0.12, 0.12, 0, 0, -0.9);
      m.userData.noOutline = true;
    } else if (top === 'sunburst') {
      // A ring of sun rays round the back of the head, like a mane.
      const ring = new THREE.Group();
      ring.position.copy(head.at(0, 0.1, 0).p).multiplyScalar(0).add(new THREE.Vector3(0, 0, -0.08));
      hg.add(ring);
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2;
        const ray = part(ring, G.cone(4), glowCol ? Glow(glowCol) : M(L.accent), Math.cos(a) * 0.4, Math.sin(a) * 0.38, 0, 0.08, 0.2, 0.04, 0, 0, a - Math.PI / 2);
        ray.userData.noOutline = true;
      }
      parts.spin.push(ring);
      ring.userData.wobble = true;
    } else if (top === 'lure') {
      // An angler's lure: a stalk curling forward to a glowing bulb.
      const stalk = M(darker(bodyCol, 0.2));
      const a = new THREE.Group();
      a.rotation.x = 0.5;
      t.add(a);
      part(a, G.cyl(6), stalk, 0, 0, 0, 0.02, 0.3, 0.02);
      const b = new THREE.Group();
      b.position.y = 0.3;
      b.rotation.x = 1.0;
      a.add(b);
      part(b, G.cyl(6), stalk, 0, 0, 0, 0.017, 0.2, 0.017);
      part(b, G.sphere(12, 10), Glow(glowCol || accent), 0, 0.24, 0, 0.065).userData.noOutline = true;
      const sp = glowSprite(glowCol || accent, 0.9, 0.75); sp.position.y = 0.24; b.add(sp);
      parts.ears.push({ obj: a, side: 1, base: a.quaternion.clone() });
    } else if (top === 'anemone') {
      // A crown of soft wavy tentacles.
      const tm = M(L.accent), tip = glowCol ? Glow(glowCol) : M(lighter(L.accent, 0.4));
      for (let k = 0; k < 8; k++) {
        const a = (k / 7) * Math.PI * 2;
        const tg = new THREE.Group();
        if (k < 7) tg.rotation.set(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6);
        t.add(tg);
        for (let j = 0; j < 3; j++) part(tg, G.sphere(10, 8), tm, 0, 0.04 + j * 0.07, 0, 0.04 - j * 0.005);
        part(tg, G.sphere(10, 8), tip, 0, 0.25, 0, 0.038).userData.noOutline = !!glowCol;
        parts.ears.push({ obj: tg, side: k % 2 ? 1 : -1, base: tg.quaternion.clone() });
      }
    } else if (top === 'tricorn') {
      // A little pirate hat.
      const hat = M('#2a2a3a');
      part(t, G.cyl(3), hat, 0, 0, 0, 0.32, 0.04, 0.32);
      part(t, G.cyl(12), hat, 0, 0.03, 0, 0.16, 0.12, 0.16);
      part(t, G.hemi(), hat, 0, 0.15, 0, 0.16, 0.07, 0.16);
      part(t, G.torus(Math.PI * 2, 0.22), M('#ffd23f'), 0, 0.06, 0, 0.162, 0.162, 0.162, Math.PI / 2).userData.noOutline = true;
      part(t, G.sphere(10, 8), M('#ffffff'), 0, 0.1, 0.155, 0.035, 0.035, 0.02).userData.noOutline = true;
    } else if (top === 'crown') {
      const gold = M('#ffd23f');
      part(t, G.cyl(14), gold, 0, -0.01, 0, 0.15, 0.08, 0.15);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        part(t, G.cone(6), gold, Math.sin(a) * 0.12, 0.06, Math.cos(a) * 0.12, 0.04, 0.11, 0.04);
        part(t, G.sphere(8, 6), gold, Math.sin(a) * 0.12, 0.18, Math.cos(a) * 0.12, 0.025);
      }
      ['#ff4fae', '#43a8ff', '#62d672'].forEach((c, k) => {
        const a = (k - 1) * 0.7;
        part(t, G.sphere(8, 6), Glow(c), Math.sin(a) * 0.15, 0.03, Math.cos(a) * 0.15, 0.03).userData.noOutline = true;
      });
    } else if (top === 'pearl') {
      part(t, G.sphere(), Glow(glowCol || '#ffffff'), 0, 0.06, 0, 0.07);
      const sp = glowSprite(glowCol || '#ffffff', 0.5, 0.8); sp.position.y = 0.06; t.add(sp);
    }
  }

  // ── Back ────────────────────────────────────────────────────────────────
  const back = L.back;
  const bg = body.g;
  if (back === 'spikes' || back === 'glowspikes') {
    const mat = back === 'glowspikes' ? Glow(glowCol || accent) : M(L.accent);
    for (let k = 0; k < 4; k++) {
      const { p, n } = body.at(Math.PI, 1.25 - k * 0.32, -0.03);
      part(pivot(bg, p, n), G.cone(6), mat, 0, 0, 0, 0.07, 0.16, 0.05);
    }
  } else if (back === 'crystals' || back === 'icecrystals') {
    const col = back === 'icecrystals' ? '#bfe8ff' : (glowCol || accent);
    for (let k = 0; k < 5; k++) {
      const { p, n } = body.at(Math.PI + (k % 2 ? 0.35 : -0.35) * (k ? 1 : 0), 1.15 - k * 0.22, -0.04);
      const cr = part(pivot(bg, p, n.clone().add(new THREE.Vector3(0, 0.4, 0))), G.crystal(), Glow(col), 0, 0, 0, 0.07, 0.22 - k * 0.02, 0.07, 0, 0, (k % 2 ? 0.3 : -0.3));
      cr.userData.noOutline = true;
    }
  } else if (back === 'hexshell' || back === 'glowshell') {
    const shell = part(bg, G.hemi(), M(L.accent), 0, 0.02, 0, 0.47, 0.42, 0.5);
    shell.userData.noOutline = false;
    const dotMat = back === 'glowshell' ? Glow(glowCol || '#7efff0') : M(darker(L.accent, 0.25));
    for (let k = 0; k < 7; k++) {
      const a = (k / 6) * Math.PI * 2;
      const r = k === 6 ? 0 : 0.24;
      const y = k === 6 ? 0.43 : 0.33;
      const d = part(bg, G.sphere(10, 6), dotMat, Math.cos(a) * r, y, Math.sin(a) * r * 1.05, 0.1, 0.04, 0.1);
      d.lookAt(new THREE.Vector3(Math.cos(a) * r * 3, y + 0.6, Math.sin(a) * r * 3));
      d.rotateX(Math.PI / 2);
      d.userData.noOutline = true;
    }
  } else if (back === 'snailshell') {
    const sh = new THREE.Group();
    sh.position.set(0, 0.38, -0.12);
    bg.add(sh);
    part(sh, G.sphere(), M(L.accent), 0, 0, 0, 0.34, 0.36, 0.3);
    part(sh, G.torus(Math.PI * 2, 0.22), M(lighter(L.accent, 0.25)), 0.31, 0, 0, 0.17, 0.17, 0.17, 0, Math.PI / 2).userData.noOutline = true;
    part(sh, G.torus(Math.PI * 2, 0.3), M(lighter(L.accent, 0.4)), 0.36, 0, 0, 0.07, 0.07, 0.07, 0, Math.PI / 2).userData.noOutline = true;
    part(sh, G.torus(Math.PI * 2, 0.22), M(lighter(L.accent, 0.25)), -0.31, 0, 0, 0.17, 0.17, 0.17, 0, Math.PI / 2).userData.noOutline = true;
  } else if (back === 'dorsal') {
    // One tall fin, like a shark's or a dolphin's.
    const { p, n } = body.at(Math.PI, 1.05, -0.04);
    const f = pivot(bg, p, n.clone().add(new THREE.Vector3(0, 0, -0.5)));
    part(f, G.cone(10), M(darker(bodyCol, 0.08)), 0, 0, 0, 0.17, 0.34, 0.045);
  } else if (back === 'mane') {
    const cols = L.mane || [L.accent];
    for (let k = 0; k < 5; k++) {
      const { p } = head.at(Math.PI, 0.9 - k * 0.38, 0.02);
      part(hg, G.sphere(12, 8), M(cols[k % cols.length]), p.x, p.y, p.z, 0.11 - k * 0.008);
    }
    for (let k = 0; k < 3; k++) {
      const { p } = body.at(Math.PI, 1.3 - k * 0.25, 0.0);
      part(bg, G.sphere(12, 8), M(cols[(k + 2) % cols.length]), p.x, p.y, p.z, 0.1);
    }
  }

  // ── Wings ───────────────────────────────────────────────────────────────
  if (L.wings && shape !== 'ray') {
    for (const s of [-1, 1]) {
      const { p } = body.at(s * 1.35, 0.25, -0.04);
      const w = new THREE.Group();
      w.position.copy(p).add(new THREE.Vector3(0, 0, -0.06));
      bg.add(w);
      const kind = L.wings;
      if (kind === 'bird' || kind === 'flipper') {
        const m = kind === 'flipper' ? M(bodyCol) : M(darker(bodyCol, 0.08));
        part(w, G.sphere(), m, s * 0.04, kind === 'flipper' ? -0.12 : 0, -0.03, 0.06, 0.2, 0.15, kind === 'flipper' ? 0 : 0.3, 0, s * (kind === 'flipper' ? 0.3 : 0.6));
      } else if (kind === 'bug' || kind === 'fairy' || kind === 'moth') {
        const big = kind === 'bug' ? 1 : kind === 'moth' ? 1.45 : 1.7;
        const wm = kind === 'moth' ? toon(tint(L.accent), { opacity: 0.92 }) : toon(tint(kind === 'fairy' ? '#f0e6ff' : '#e8f6ff'), { opacity: 0.6 });
        const up = part(w, G.sphere(16, 10), wm, s * 0.2 * big, 0.12 * big, -0.08, 0.24 * big, 0.14 * big, 0.02, 0.2, 0, s * 0.4);
        const lo = part(w, G.sphere(16, 10), wm, s * 0.15 * big, -0.06 * big, -0.06, 0.16 * big, 0.1 * big, 0.02, 0.2, 0, s * -0.3);
        up.userData.noOutline = lo.userData.noOutline = true;
        if (kind !== 'bug' && glowCol) {
          for (const [x, y] of [[0.22, 0.13], [0.15, -0.06]]) part(w, G.sphere(8, 6), Glow(glowCol), s * x * big, y * big, -0.06, 0.05 * big, 0.05 * big, 0.025).userData.noOutline = true;
          if (kind === 'fairy') { const sp = glowSprite(L.rainbow ? '#ffd6ff' : glowCol, 1.2, 0.35); sp.position.set(s * 0.25 * big, 0.05, -0.1); w.add(sp); }
        }
      } else if (kind === 'bat') {
        const wm = toon(tint(L.accent === '#ffffff' ? bodyCol : darker(L.accent, 0.05)), { side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(batWing(), wm);
        mesh.scale.set(s * 0.55, 0.55, 0.55);
        mesh.position.set(0, 0.02, -0.04);
        mesh.rotation.y = s * 0.35;
        mesh.castShadow = true;
        w.add(mesh);
        part(w, G.cyl(6), M(darker(bodyCol, 0.2)), 0, 0.02, -0.04, 0.02, 0.5, 0.02, 0, s * 0.35, s * -1.35);
      } else if (kind === 'flame') {
        for (let k = 0; k < 3; k++) {
          const f = new THREE.Group();
          f.rotation.z = s * (-1.1 + k * 0.35);
          w.add(f);
          flame(f, 0, 0, -0.05, 0.08 - k * 0.012, 0.34 - k * 0.06);
        }
      }
      parts.wings.push({ obj: w, side: s, kind });
    }
  }

  // ── Fins ────────────────────────────────────────────────────────────────
  if (L.fins) {
    for (const s of [-1, 1]) {
      const { p } = body.at(s * 1.4, -0.25, -0.02);
      const f = new THREE.Group();
      f.position.copy(p);
      bg.add(f);
      part(f, G.sphere(), M(L.accent === '#ffffff' ? lighter(bodyCol, 0.3) : L.accent), s * 0.08, -0.03, -0.04, 0.16, 0.035, 0.11, 0, s * 0.4, s * -0.5);
      parts.wings.push({ obj: f, side: s, kind: 'fin' });
    }
    const { p, n } = body.at(Math.PI * 0.95, 1.0, -0.03);
    part(pivot(bg, p, n.clone().add(new THREE.Vector3(0, 0, -0.8))), G.cone(4), M(darker(bodyCol, 0.1)), 0, 0, 0, 0.1, 0.22, 0.03);
  }

  // ── Tails ───────────────────────────────────────────────────────────────
  if (L.tail) {
    const { p } = body.at(Math.PI, shape === 'long' ? 0.25 : -0.15, -0.04);
    const tl = new THREE.Group();
    tl.position.copy(p);
    bg.add(tl);
    const kind = L.tail;
    if (kind === 'puff') {
      part(tl, G.sphere(14, 10), M(bellyCol === bodyCol ? '#ffffff' : bellyCol), 0, 0, -0.05, 0.12);
    } else if (kind === 'fox') {
      const g = new THREE.Group(); g.rotation.x = -0.9; tl.add(g);
      part(g, G.sphere(), bodyMat, 0, 0.1, -0.22, 0.15, 0.15, 0.32, 0.3);
      part(g, G.sphere(), M(bellyCol), 0, 0.2, -0.47, 0.09, 0.09, 0.12, 0.3);
    } else if (kind === 'curl') {
      part(tl, G.sphere(), bodyMat, 0, 0.26, -0.15, 0.16, 0.32, 0.13, -0.35);
      part(tl, G.sphere(), M(lighter(bodyCol, 0.12)), 0, 0.55, -0.05, 0.14, 0.12, 0.12);
    } else if (kind === 'lizard') {
      part(tl, G.cone(10), bodyMat, 0, 0.02, 0.05, 0.13, 0.5, 0.11, -Math.PI / 2 - 0.25);
    } else if (kind === 'fish') {
      for (const s of [-1, 1]) part(tl, G.sphere(), M(L.accent), 0, s * 0.1, -0.12, 0.03, 0.15, 0.13, s * 0.7);
    } else if (kind === 'fluke') {
      for (const s of [-1, 1]) part(tl, G.sphere(), bodyMat, s * 0.16, 0.04, -0.1, 0.2, 0.035, 0.12, 0, s * -0.5);
    } else if (kind === 'flame') {
      const f = new THREE.Group(); f.rotation.x = -0.7; tl.add(f);
      flame(f, 0, 0, 0, 0.1, 0.36);
    } else if (kind === 'star') {
      const g = new THREE.Group(); g.rotation.x = -0.9; tl.add(g);
      part(g, G.cyl(6), bodyMat, 0, 0, 0, 0.03, 0.38, 0.03);
      const st = part(g, G.star(), Glow(L.rainbow ? '#fff4a0' : (glowCol || '#ffe066')), 0, 0.44, 0, 0.12, 0.12, 0.12);
      st.userData.noOutline = true;
      const sp = glowSprite(glowCol || '#ffe066', 0.7, 0.7); sp.position.y = 0.44; g.add(sp);
      parts.spin.push(st);
    } else if (kind === 'long') {
      part(tl, G.taper(0.35, 10), bodyMat, 0, 0, 0, 0.08, 0.5, 0.08, -Math.PI / 2 - 0.15);
    } else if (kind === 'whip') {
      part(tl, G.taper(0.2, 8), bodyMat, 0, 0, 0, 0.05, 0.7, 0.05, -Math.PI / 2);
    } else if (kind === 'mane') {
      const cols = L.mane || [L.accent];
      for (let k = 0; k < 4; k++) part(tl, G.sphere(12, 8), M(cols[k % cols.length]), 0, -0.05 - k * 0.08, -0.06 - k * 0.07, 0.1 - k * 0.012);
    }
    parts.tails.push({ obj: tl, kind });
  }

  // ── Patterns ────────────────────────────────────────────────────────────
  if (L.pattern === 'spots' || L.pattern === 'glowspots') {
    const mat = L.pattern === 'glowspots' ? Glow(glowCol || accent) : M(L.accent);
    const spots = [[1.9, 0.5], [2.4, 0.1], [-2.1, 0.35], [-2.6, -0.1], [2.9, 0.6], [-2.95, 0.25], [1.6, -0.3], [-1.5, -0.25], [1.05, 0.55], [-1.1, 0.6], [0.95, -0.45], [-0.9, -0.5]];
    for (const [yaw, pitch] of spots) {
      const { p, n } = body.at(yaw, pitch, -0.008);
      const s = part(bg, G.sphere(10, 6), mat, p.x, p.y, p.z, 0.06, 0.06, 0.02);
      orient(s, n, FWD);
      s.userData.noOutline = true;
    }
  } else if (L.pattern === 'prickles') {
    // Spines all over, like a puffer or an urchin.
    const mat = M(L.accent);
    for (let k = 0; k < 26; k++) {
      const yaw = k * 2.39996, pitch = Math.asin(1 - (2 * (k + 0.5)) / 26) * 0.92;
      if (Math.cos(yaw) > 0.55 && Math.abs(pitch) < 0.55) continue; // keep the face clear
      const { p, n } = body.at(yaw, pitch, -0.03);
      part(pivot(bg, p, n), G.cone(6), mat, 0, 0, 0, 0.04, 0.15, 0.04);
    }
  } else if (L.pattern === 'stripes') {
    const s = new THREE.Group();
    s.scale.set(body.r * body.sx, body.r * body.sy, body.r * body.sz);
    bg.add(s);
    for (const y of [-0.15, 0.25]) {
      const rr = Math.sqrt(1 - y * y);
      part(s, G.torus(Math.PI * 2, 0.12), M(L.accent), 0, y, 0, rr * 0.97, rr * 0.97, 1.2, Math.PI / 2).userData.noOutline = true;
    }
  }

  if (L.fluffy) {
    for (let k = 0; k < 12; k++) {
      const yaw = (k / 12) * Math.PI * 2;
      const { p } = body.at(yaw, -0.2 + (k % 3) * 0.35, -0.04);
      part(bg, G.sphere(10, 8), bodyMat, p.x, p.y, p.z, 0.13);
    }
  }

  if (L.scarf) {
    const y = shape === 'round' ? 0.3 : 0.5;
    const sc = new THREE.Group();
    sc.position.y = y;
    bob.add(sc);
    part(sc, G.torus(Math.PI * 2, 0.16), M(L.scarf), 0, 0, 0.01, 0.45, 0.45, 0.45, Math.PI / 2);
    part(sc, G.rbox(), M(L.scarf), 0.17, -0.13, 0.42, 0.1, 0.22, 0.05, 0.1, 0, 0.25);
  }

  // ── Glows and finish ────────────────────────────────────────────────────
  if (glowCol && RARITIES[c.rarity].earn >= 20) {
    const aura = glowSprite(L.rainbow ? '#ffe0ff' : glowCol, 2.1, 0.32);
    aura.position.y = headY;
    bob.add(aura);
    root.userData.aura = aura;
  }

  outline(root, 0.022);
  const sc = (L.size || 1) * 0.92;
  root.userData.size = sc;
  root.scale.setScalar(sc);
  root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) o.castShadow = !o.material.transparent; });
  return root;

  // Helpers that need the material choices above.
  function mouth(parent, frame, pitch, w) {
    const { p, n } = frame.at(0, pitch, -0.008);
    const m = new THREE.Group();
    m.position.copy(p);
    orient(m, n, FWD);
    parent.add(m);
    const sm = part(m, G.torus(Math.PI, 0.22), toon('#3a1a2a'), 0, 0.01, 0, w, w, w, 0, 0, Math.PI);
    sm.userData.noOutline = true;
  }

  function flame(parent, x, y, z, r, h) {
    const f = new THREE.Group();
    f.position.set(x, y, z);
    parent.add(f);
    part(f, G.cone(8), Glow(L.rainbow ? '#ff9ad8' : '#ff5a2a'), 0, 0, 0, r, h, r).userData.noOutline = true;
    part(f, G.cone(8), Glow('#ffb43a'), 0, 0.02, 0.01, r * 0.7, h * 0.75, r * 0.7).userData.noOutline = true;
    part(f, G.cone(8), Glow('#fff4a0'), 0, 0.03, 0.02, r * 0.38, h * 0.45, r * 0.38).userData.noOutline = true;
    const sp = glowSprite('#ff9a3a', h * 3, 0.5);
    sp.position.y = h * 0.35;
    f.add(sp);
    parts.flames.push(f);
  }
}

// ── Animation ──────────────────────────────────────────────────────────────
// moving: 0..1 how fast it's going. Called every frame for every creature
// that's on screen.

const _q = new THREE.Quaternion();
const _ax = new THREE.Vector3();
export function animateCreature(m, t, moving = 0, excite = 0) {
  const u = m.userData;
  const P = u.parts;
  const tt = t + u.phase;
  const bob = u.bob;
  if (u.float) {
    bob.position.y = 0.35 + Math.sin(tt * 2.2) * 0.1 + excite * 0.2;
    bob.rotation.z = Math.sin(tt * 1.3) * 0.06;
    bob.rotation.x = moving * 0.15;
    bob.scale.set(1, 1, 1);
  } else if (moving > 0.05) {
    const ph = tt * 11;
    const hop = Math.abs(Math.sin(ph));
    bob.position.y = hop * 0.22 * Math.min(1, moving);
    const sq = 1 + (hop - 0.5) * 0.14 * Math.min(1, moving);
    bob.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    bob.rotation.z = Math.sin(ph) * 0.06;
    bob.rotation.x = 0;
  } else {
    const br = Math.sin(tt * 2.6);
    const hop = excite > 0 ? Math.max(0, Math.sin(tt * 9)) * 0.25 * excite : 0;
    bob.position.y = hop;
    bob.scale.set(1 - br * 0.015, 1 + br * 0.03, 1 - br * 0.015);
    bob.rotation.z = Math.sin(tt * 0.9) * 0.03;
    bob.rotation.x = 0;
  }
  // Blink every few seconds.
  const bl = (tt % 4.2) < 0.13;
  for (const e of P.eyes) e.scale.y = bl ? 0.12 : 1;
  for (const e of P.ears) {
    const w = Math.sin(tt * (moving ? 10 : 2.3) + e.side) * (moving ? 0.25 : 0.08);
    _q.setFromAxisAngle(_ax.set(0, 0, 1), w * e.side);
    e.obj.quaternion.copy(e.base).multiply(_q);
  }
  for (const tl of P.tails) {
    tl.obj.rotation.y = Math.sin(tt * (moving ? 12 : 4)) * (tl.kind === 'fish' || tl.kind === 'fluke' ? 0.5 : 0.35);
    if (tl.kind === 'fluke') tl.obj.rotation.x = Math.sin(tt * 3) * 0.3;
  }
  for (const w of P.wings) {
    if (w.kind === 'bug' || w.kind === 'fairy') w.obj.rotation.y = w.side * Math.sin(tt * 30) * 0.5;
    else if (w.kind === 'moth') w.obj.rotation.y = w.side * Math.sin(tt * 8) * 0.55;
    else if (w.kind === 'fin') w.obj.rotation.z = w.side * Math.sin(tt * 5) * 0.4;
    else if (w.kind === 'ray') w.obj.rotation.z = w.side * Math.sin(tt * 2.4) * 0.35;
    else if (w.kind === 'flipper') w.obj.rotation.z = w.side * (0.2 + Math.sin(tt * (moving ? 14 : 3)) * 0.25);
    else w.obj.rotation.z = w.side * (Math.sin(tt * (moving ? 16 : 3.2)) * (moving ? 0.6 : 0.25) - 0.1);
  }
  for (const l of P.legs) {
    if (l.crab) { l.obj.rotation.z = moving ? Math.sin(tt * 14 + (l.side > 0 ? 0 : Math.PI)) * 0.25 : 0; continue; }
    if (l.star) { l.obj.rotation.z = Math.sin(tt * 1.6 + l.obj.rotation.y * 2) * 0.08; continue; }
    if (l.leg) l.obj.rotation.x = moving ? Math.sin(tt * 11 + (l.side > 0 ? 0 : Math.PI)) * 0.6 : 0;
    else if (l.arm) l.obj.rotation.x = moving ? Math.sin(tt * 11 + (l.side > 0 ? Math.PI : 0)) * 0.5 : Math.sin(tt * 2) * 0.1;
  }
  for (const f of P.flames) {
    const k = 1 + Math.sin(tt * 17 + f.id) * 0.08 + Math.sin(tt * 29) * 0.05;
    f.scale.set(1 / k, k, 1 / k);
  }
  for (const tc of P.tentacles) tc.obj.rotation.x = Math.sin(tt * 3 + tc.i) * 0.35;
  for (const c of P.claws) c.obj.rotation.x = -0.15 - Math.max(0, Math.sin(tt * (moving ? 9 : 2.2) + c.side)) * 0.5;
  for (const l of P.lids) l.rotation.x = -0.42 - Math.sin(tt * 1.4) * 0.14;
  for (const s of P.spin) {
    if (s.userData.wobble) s.rotation.z = tt * 0.6;
    else s.rotation.z = tt * 1.5;
  }
  if (u.aura) u.aura.material.opacity = 0.26 + Math.sin(tt * 3) * 0.08;
}

// ── Little helpers ─────────────────────────────────────────────────────────

function darker(hex, k) { return '#' + new THREE.Color(hex).lerp(new THREE.Color('#000000'), k).getHexString(); }
function lighter(hex, k) { return '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString(); }
function blush(hex) {
  const c = new THREE.Color(hex);
  const hsl = {}; c.getHSL(hsl);
  return hsl.l < 0.35 ? '#ff7aa8' : '#ff8fa8';
}

let batGeo = null;
function batWing() {
  if (batGeo) return batGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.95, 0.35);
  s.quadraticCurveTo(0.85, 0.05, 0.98, -0.15);
  s.quadraticCurveTo(0.7, -0.05, 0.62, -0.32);
  s.quadraticCurveTo(0.45, -0.12, 0.3, -0.3);
  s.quadraticCurveTo(0.2, -0.1, 0, -0.12);
  s.closePath();
  batGeo = new THREE.ShapeGeometry(s, 6);
  batGeo.rotateY(-Math.PI / 2);
  batGeo.rotateY(Math.PI / 2);
  batGeo.computeVertexNormals();
  return batGeo;
}

const rainbowCache = new Map();
function rainbowMaterial(colors) {
  const key = colors.join();
  if (rainbowCache.has(key)) return rainbowCache.get(key);
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon('#fff').gradientMap });
  m.userData.colors = colors.map((c) => new THREE.Color(c));
  // The colours go round the body by vertex height, so the sphere geometry
  // gets its own coloured copy the first time it's used with this material.
  m.onBeforeCompile = () => {};
  rainbowCache.set(key, m);
  return m;
}

// Spheres that use a rainbow material need a colour attribute; give the
// shared sphere one that is white so every other user stays unchanged, and
// swap in coloured copies for rainbow meshes after building.
export function paintRainbows(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.isOutline) return;
    const cols = o.material && o.material.userData && o.material.userData.colors;
    if (!cols) return;
    const g = o.geometry.clone();
    const pos = g.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), x = pos.getX(i), z = pos.getZ(i);
      const t = ((y + 1) / 2 + Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
      const f = t * (cols.length - 1);
      const a = Math.floor(f);
      c.copy(cols[a]).lerp(cols[Math.min(cols.length - 1, a + 1)], f - a);
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    o.geometry = g;
    for (const ch of o.children) if (ch.userData.isOutline) ch.geometry = g;
  });
}

// Build, paint, done: the function everyone else should call.
export function makeCreature(c, opts) {
  const m = buildCreature(c, opts);
  paintRainbows(m);
  return m;
}

// ── Portraits for the collection book ──────────────────────────────────────

let rig = null;
const portraits = new Map();
function portraitRig() {
  if (rig) return rig;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(180, 180, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a90a0', 1.5));
  const sun = new THREE.DirectionalLight('#ffffff', 1.8);
  sun.position.set(2, 4, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  const black = new THREE.MeshBasicMaterial({ color: '#2a2446' });
  rig = { renderer, scene, camera, black };
  return rig;
}

export function portrait(c, silhouette = false, shiny = false) {
  const key = c.id + (silhouette ? ':s' : '') + (shiny ? ':g' : '');
  if (portraits.has(key)) return portraits.get(key);
  const { renderer, scene, camera, black } = portraitRig();
  const model = makeCreature(c, { shiny });
  model.rotation.y = 0.5;
  model.userData.phase = 0;      // the same pose every time, never mid-blink
  animateCreature(model, 0.3, 0);
  if (model.userData.aura) model.userData.aura.visible = !silhouette;
  scene.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.traverse((o) => { if (o.isMesh && !o.userData.isOutline) box.expandByObject(o); });
  const ctr = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  camera.position.set(ctr.x + size * 0.45, ctr.y + size * 0.4, ctr.z + size * 1.85);
  camera.lookAt(ctr);
  scene.overrideMaterial = silhouette ? black : null;
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.overrideMaterial = null;
  scene.remove(model);
  portraits.set(key, url);
  return url;
}
