// The giants. Each one sleeps sitting up beside its nest and listens rather
// than looks: the closer and louder you are, the faster its 👂 fills. Full,
// or the moment an egg leaves the nest, it gets up and comes after you. It
// won't step into a camp and it won't leave its own island, so the stairs and
// the lantern ring are always safe.

import * as THREE from '../vendor/three.module.js';
import { G, toon, glow, part, outline, glowSprite, clamp, damp, dampAngle, lerp } from './toon.js';

function shade(hex, k) {
  const c = new THREE.Color(hex);
  return '#' + (k > 0 ? c.lerp(new THREE.Color('#ffffff'), k) : c.lerp(new THREE.Color('#000000'), -k)).getHexString();
}

export function buildGiant(look) {
  const skin = toon(look.skin);
  const skinD = toon(shade(look.skin, -0.15));
  const skinL = toon(shade(look.skin, 0.25));
  const cloth = toon(look.cloth);
  const dark = toon('#2a1a22');
  const root = new THREE.Group();
  const hips = new THREE.Group();
  root.add(hips);
  const R = { root, hips };

  // Body: a big pear.
  part(hips, G.sphere(28, 20), skin, 0, 0.95, 0, 1.12, 1.15, 0.95);
  part(hips, G.sphere(24, 16), skinL, 0, 0.78, 0.32, 0.86, 0.8, 0.68);
  part(hips, G.cyl(24), cloth, 0, 0.0, 0, 1.08, 0.55, 0.92);
  part(hips, G.box(), cloth, 0, -0.2, 0.75, 0.8, 0.7, 0.14);
  part(hips, G.torus(Math.PI * 2, 0.22), toon(shade(look.cloth, -0.25)), 0, 0.5, 0, 1.08, 0.92, 1.0, Math.PI / 2);
  if (look.fur) for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    part(hips, G.sphere(10, 8), skin, Math.cos(a) * 1.0, 1.55 + (i % 2) * 0.15, Math.sin(a) * 0.82, 0.32);
  }
  if (look.cracks) for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const cr = part(hips, G.box(), glow(look.cracks), Math.cos(a) * 1.0, 0.9 + Math.sin(i * 2.1) * 0.4, Math.sin(a) * 0.86, 0.05, 0.5, 0.36, 0.3 * i, -a, 0.4);
    cr.userData.noOutline = true;
  }
  if (look.stars) for (let i = 0; i < 12; i++) {
    const a = i * 2.39, e = (i / 12) * 1.6 - 0.6;
    const s = part(hips, G.sphere(6, 4), glow('#ffffff'), Math.cos(a) * Math.cos(e) * 1.1, 0.95 + Math.sin(e) * 1.1, Math.sin(a) * Math.cos(e) * 0.94, 0.05);
    s.userData.noOutline = true;
  }

  // Head.
  const neck = new THREE.Group();
  neck.position.set(0, 1.95, 0.1);
  hips.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  R.head = head;
  part(head, G.sphere(28, 20), skin, 0, 0.5, 0, 0.68, 0.64, 0.64);
  part(head, G.sphere(16, 12), skinD, 0, 0.42, 0.62, 0.22, 0.2, 0.2);              // nose
  for (const s of [-1, 1]) part(head, G.sphere(14, 10), skin, s * 0.68, 0.5, -0.02, 0.16, 0.22, 0.12); // ears
  // Eyes: shut lines while asleep, round and open awake.
  R.eyesShut = [];
  R.eyesOpen = [];
  for (const s of [-1, 1]) {
    const shut = part(head, G.box(), dark, s * 0.24, 0.66, 0.6, 0.2, 0.04, 0.04, 0, 0, s * -0.15);
    shut.userData.noOutline = true;
    R.eyesShut.push(shut);
    const open = new THREE.Group();
    open.position.set(s * 0.24, 0.68, 0.56);
    head.add(open);
    part(open, G.sphere(14, 10), toon('#ffffff'), 0, 0, 0, 0.13, 0.15, 0.08).userData.noOutline = true;
    part(open, G.sphere(10, 8), look.eye === '#ffffff' || look.eye === '#ffd04a' ? glow(look.eye) : toon(look.eye), 0, -0.01, 0.06, 0.065, 0.075, 0.04).userData.noOutline = true;
    open.visible = false;
    R.eyesOpen.push(open);
    // Big bushy brows.
    const brow = part(head, G.rbox(), skinD, s * 0.26, 0.86, 0.56, 0.3, 0.09, 0.1, 0, 0, s * -0.2);
    brow.userData.noOutline = true;
    R.brows = R.brows || [];
    R.brows.push({ m: brow, s });
  }
  const mouth = part(head, G.sphere(14, 10), toon('#4a1a2a'), 0, 0.22, 0.56, 0.16, 0.08, 0.06);
  mouth.userData.noOutline = true;
  R.mouth = mouth;
  // Two little tusks.
  for (const s of [-1, 1]) part(head, G.cone(6), toon('#fff6e0'), s * 0.14, 0.18, 0.58, 0.04, 0.12, 0.04);

  // Hats.
  const hat = new THREE.Group();
  hat.position.y = 1.02;
  head.add(hat);
  const H = look.hat;
  if (H === 'flowers') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const col = ['#ff8fb1', '#ffe066', '#ffffff', '#8fd0ff'][i % 4];
      part(hat, G.sphere(10, 8), toon(col), Math.cos(a) * 0.5, -0.1, Math.sin(a) * 0.5, 0.12, 0.09, 0.12);
      part(hat, G.sphere(8, 6), toon('#ffd23f'), Math.cos(a) * 0.5, -0.04, Math.sin(a) * 0.5, 0.05);
    }
    part(hat, G.torus(Math.PI * 2, 0.15), toon('#5fa848'), 0, -0.12, 0, 0.5, 0.5, 0.5, Math.PI / 2);
  } else if (H === 'moss') {
    for (let i = 0; i < 7; i++) part(hat, G.sphere(10, 8), toon(i % 2 ? '#5f9a3c' : '#4f8a34'), (Math.random() - 0.5) * 0.7, -0.08 + Math.random() * 0.12, (Math.random() - 0.5) * 0.6, 0.26);
    for (let i = 0; i < 3; i++) part(hat, G.cyl(5), toon('#6a4a2a'), (i - 1) * 0.25, 0, 0, 0.03, 0.55, 0.03, 0, 0, (i - 1) * 0.5);
  } else if (H === 'mushroom') {
    part(hat, G.cyl(20), toon('#fff0dc'), 0, -0.08, 0, 0.82, 0.06, 0.82);
    part(hat, G.hemi(), toon('#a050e0'), 0, -0.04, 0, 0.9, 0.62, 0.9);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, e = 0.5 + (i % 2) * 0.35;
      part(hat, G.sphere(8, 6), glow('#ffe6ff'), Math.cos(a) * Math.cos(e) * 0.9, -0.04 + Math.sin(e) * 0.62, Math.sin(a) * Math.cos(e) * 0.9, 0.09, 0.05, 0.09).userData.noOutline = true;
    }
  } else if (H === 'stone') {
    part(hat, G.dodec(), toon('#8a7a6a', { flat: true }), 0, -0.05, 0, 0.62, 0.32, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      part(head, G.cone(6), toon('#f4ead8'), Math.sin(a) * 0.45, 0.02, 0.45 + Math.cos(a) * 0.1, 0.05, 0.16, 0.05, Math.PI, 0, 0);
    }
  } else if (H === 'shell') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(hat, G.cyl(5), toon('#3fa88a'), Math.cos(a) * 0.4, -0.2, Math.sin(a) * 0.4, 0.06, 0.9, 0.06, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    }
    part(hat, G.sphere(14, 10), toon('#ffb0c8'), 0, 0, 0.2, 0.26, 0.16, 0.2);
    part(hat, G.sphere(8, 6), glow('#5ff2e6'), 0, 0.06, 0.32, 0.07);
  } else if (H === 'crystal') {
    [[0, 0, 0, 0.16, 0.8, 0, 0], [0.3, -0.1, 0.05, 0.12, 0.55, 0.1, -0.4], [-0.3, -0.1, -0.05, 0.12, 0.5, -0.1, 0.4]].forEach(([x, y, z, r, h, rx, rz]) => {
      part(hat, G.crystal(), glow('#c08aff'), x, y, z, r, h, r, rx, 0, rz).userData.noOutline = true;
    });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      part(hips, G.crystal(), glow(k === 1 ? '#ff8ae0' : '#c08aff'), s * (0.85 + k * 0.12), 1.7 - k * 0.1, -0.2 + k * 0.15, 0.12, 0.5 - k * 0.1, 0.12, -0.2, 0, s * (-0.4 - k * 0.2)).userData.noOutline = true;
    }
  } else if (H === 'icehorns') {
    for (const s of [-1, 1]) {
      part(hat, G.cone(8), toon('#cfeeff'), s * 0.45, -0.2, 0, 0.13, 0.7, 0.13, 0, 0, s * -0.6);
    }
    for (let i = 0; i < 6; i++) part(hat, G.sphere(10, 8), toon('#ffffff'), (i - 2.5) * 0.18, -0.1, -0.1, 0.18);
  } else if (H === 'lavahorns') {
    for (const s of [-1, 1]) {
      part(hat, G.cone(8), toon('#2a1a1a'), s * 0.5, -0.25, 0, 0.15, 0.75, 0.15, 0, 0, s * -0.7);
      part(hat, G.cone(8), glow('#ff8a2a'), s * 0.95, 0.25, 0, 0.06, 0.2, 0.06, 0, 0, s * -0.7).userData.noOutline = true;
    }
    const fl = glowSprite('#ff7a2a', 2.5, 0.6);
    fl.position.y = 0.1;
    hat.add(fl);
  } else if (H === 'starcrown') {
    part(hat, G.cyl(14), glow('#ffd23f'), 0, -0.1, 0, 0.5, 0.22, 0.5).userData.noOutline = true;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const st = part(hat, G.star(), glow('#fff4a0'), Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5, 0.16, 0.16, 0.16, 0, -a + Math.PI / 2, 0);
      st.userData.noOutline = true;
    }
    const sp = glowSprite('#fff4a0', 2.6, 0.5);
    sp.position.y = 0.2;
    hat.add(sp);
  }
  // ── The Sunken Deep's giants ──
  else if (H === 'bucket') {
    // A seaside bucket worn upside down, with a starfish stuck on the front.
    part(hat, G.taper(0.72, 16), toon('#ff6a4a'), 0, -0.28, 0, 0.6, 0.66, 0.6);
    part(hat, G.torus(Math.PI * 2, 0.12), toon('#ffd23f'), 0, -0.24, 0, 0.6, 0.6, 0.6, Math.PI / 2);
    part(hat, G.torus(Math.PI, 0.1), toon('#ffd23f'), 0, 0.12, 0, 0.42, 0.42, 0.42, 0, 0.4, 0);
    part(hat, G.star(), toon('#ffa04a'), 0.05, 0.0, 0.5, 0.16, 0.16, 0.16, -0.25, 0, 0.3);
  } else if (H === 'kelp') {
    // A mop of kelp flopping down all round, with bubbles caught in it.
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2;
      if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0 && i % 2) continue;
      const col = ['#3f8a3a', '#5aa848', '#2f7a3a', '#7ab84a'][i % 4];
      const len = 0.5 + (i % 3) * 0.12;
      part(hat, G.sphere(10, 8), toon(col), Math.cos(a) * 0.6, -0.42 - len * 0.3, Math.sin(a) * 0.6, 0.13, len, 0.05, -Math.sin(a) * 0.3, -a + Math.PI / 2, Math.cos(a) * 0.3);
    }
    for (let i = 0; i < 6; i++) part(hat, G.sphere(10, 8), toon(i % 2 ? '#4f9a3c' : '#6ab04a'), (Math.sin(i * 2.3)) * 0.35, -0.05 + (i % 2) * 0.08, Math.cos(i * 2.3) * 0.3, 0.26, 0.16, 0.26);
    for (let i = 0; i < 3; i++) part(hat, G.sphere(10, 8), glow('#d8fbff', 0.7), -0.3 + i * 0.28, 0.12 + (i % 2) * 0.1, 0.25, 0.05).userData.noOutline = true;
  } else if (H === 'coral') {
    // Branching coral antlers.
    const cc = toon('#ff7a8a');
    for (const s of [-1, 1]) {
      part(hat, G.cyl(7), cc, s * 0.3, -0.2, 0, 0.08, 0.85, 0.08, 0, 0, s * -0.5);
      part(hat, G.cyl(7), cc, s * 0.52, 0.18, 0, 0.06, 0.45, 0.06, 0, 0, s * -1.15);
      part(hat, G.cyl(7), cc, s * 0.6, 0.3, 0, 0.055, 0.4, 0.055, 0, 0, s * 0.15);
      part(hat, G.cyl(7), cc, s * 0.42, 0.1, 0.05, 0.05, 0.35, 0.05, 0.5, 0, s * -0.2);
      for (const [x, y, z] of [[0.7, 0.53, 0], [0.92, 0.37, 0], [0.55, 0.7, 0], [0.47, 0.42, 0.2]]) {
        part(hat, G.sphere(8, 6), toon('#ffb0c0'), s * x, y, z, 0.08);
      }
    }
    for (let i = 0; i < 5; i++) part(hat, G.sphere(8, 6), toon(['#ffd23f', '#ff9ad0', '#8fe0ff'][i % 3]), (i - 2) * 0.2, -0.05, 0.3 - Math.abs(i - 2) * 0.08, 0.09);
  } else if (H === 'pirate') {
    // A three-cornered hat, gold trim, and a patch over one eye.
    const blk = toon('#2a1e24');
    part(hat, G.hemi(), blk, 0, -0.08, 0, 0.62, 0.52, 0.6);
    part(hat, G.cyl(24), blk, 0, -0.12, 0, 0.92, 0.06, 0.86);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      part(hat, G.rbox(), blk, Math.cos(a) * 0.72, 0.05, Math.sin(a) * 0.66, 0.55, 0.42, 0.08, 0, -a + Math.PI / 2, 0);
      part(hat, G.box(), toon('#ffd23f'), Math.cos(a) * 0.76, 0.25, Math.sin(a) * 0.7, 0.55, 0.04, 0.09, 0, -a + Math.PI / 2, 0);
    }
    part(hat, G.sphere(12, 8), toon('#fff6e0'), 0, 0.15, 0.62, 0.14, 0.14, 0.05);
    for (const s of [-1, 1]) part(hat, G.box(), toon('#fff6e0'), 0, 0.02, 0.62, 0.3, 0.04, 0.03, 0, 0, s * 0.6);
    part(head, G.sphere(14, 10), toon('#1a1418'), 0.24, 0.68, 0.6, 0.16, 0.16, 0.07).userData.noOutline = true;
    part(head, G.torus(Math.PI * 2, 0.04), toon('#1a1418'), 0, 0.7, 0, 0.66, 0.66, 0.66, Math.PI / 2, 0, -0.3).userData.noOutline = true;
  } else if (H === 'pearls') {
    // A pearl tiara with a big pearl sitting in an open shell.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      part(hat, G.sphere(10, 8), toon('#f8f4ff', { emissive: '#c8c0ff', ei: 0.25 }), Math.cos(a) * 0.55, -0.12, Math.sin(a) * 0.52, 0.09);
    }
    part(hat, G.hemi(), toon('#ffc8d8'), 0, 0.02, 0.36, 0.34, 0.2, 0.26, Math.PI, 0, 0);
    part(hat, G.hemi(), toon('#ffc8d8'), 0, 0.08, 0.22, 0.34, 0.24, 0.26, -1.2, 0, 0);
    part(hat, G.sphere(14, 10), glow('#ffffff'), 0, 0.12, 0.4, 0.16).userData.noOutline = true;
    const sp = glowSprite('#e8e0ff', 1.2, 0.5);
    sp.position.set(0, 0.12, 0.4);
    hat.add(sp);
  } else if (H === 'angler') {
    // A glowing lure on a bendy stalk, like an angler fish.
    for (let k = 0; k <= 10; k++) {
      const th = Math.PI - (k / 10) * (Math.PI - 0.15);
      part(hat, G.sphere(8, 6), toon(look.skin), 0, -0.1 + Math.sin(th) * 0.62, 0.45 + Math.cos(th) * 0.45, 0.065);
    }
    const bulb = part(hat, G.sphere(14, 10), glow('#bff8ff'), 0, -0.12, 0.92, 0.16);
    bulb.userData.noOutline = true;
    const sp = glowSprite('#5ff2ff', 2.2, 0.8);
    sp.position.set(0, -0.12, 0.92);
    hat.add(sp);
    R.lure = [bulb, sp];
  } else if (H === 'jellyhat') {
    // A friendly jellyfish has settled on its head.
    part(hat, G.hemi(), toon('#ff9af0', { emissive: '#ff6ad5', ei: 0.4, opacity: 0.85 }), 0, -0.1, 0, 0.75, 0.6, 0.75);
    for (let i = 0; i < 6; i++) part(hat, G.sphere(8, 6), glow('#ffe0ff'), Math.cos(i * 1.05) * 0.4, 0.25, Math.sin(i * 1.05) * 0.4, 0.06).userData.noOutline = true;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      if (Math.cos(a) > 0.2 && Math.abs(Math.sin(a)) < 0.6) continue;
      part(hat, G.cyl(5), glow('#ffb0f0', 0.8), Math.cos(a) * 0.68, -0.85, Math.sin(a) * 0.68, 0.03, 0.75, 0.03, Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15).userData.noOutline = true;
    }
    const sp = glowSprite('#ff9af0', 2.4, 0.45);
    sp.position.y = 0.1;
    hat.add(sp);
  } else if (H === 'tubeworms') {
    // A clump of white tube worms with red feathery tips.
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4, r = 0.12 + (i % 3) * 0.14, h = 0.45 + ((i * 7) % 5) * 0.12;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 0.05;
      part(hat, G.cyl(8), toon('#f4ece0'), x, -0.2, z, 0.07, h, 0.07, z * 0.4, 0, -x * 0.4);
      part(hat, G.sphere(8, 6), glow('#ff3a3a'), x * (1 + h * 0.4), -0.2 + h, z * (1 + h * 0.4), 0.11, 0.14, 0.11).userData.noOutline = true;
    }
    const sp = glowSprite('#ff5a3a', 2, 0.5);
    sp.position.y = 0.5;
    hat.add(sp);
  } else if (H === 'seacrown') {
    // The Sea King's crown: a gold band, tall spikes, pearls and a trident peak.
    const gold = toon('#ffd23f', { emissive: '#ffa000', ei: 0.35 });
    part(hat, G.cyl(18), gold, 0, -0.15, 0, 0.58, 0.28, 0.56);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
      const tall = i === 0 ? 0.85 : 0.42 + (i % 2) * 0.12;
      part(hat, G.cone(6), gold, Math.cos(a) * 0.5, 0.1, Math.sin(a) * 0.48, 0.09, tall, 0.09);
      part(hat, G.sphere(8, 6), glow('#e8f8ff'), Math.cos(a) * 0.5, 0.12 + tall, Math.sin(a) * 0.48, 0.06).userData.noOutline = true;
    }
    for (const s of [-1, 1]) part(hat, G.cone(6), gold, s * 0.15, 0.55, 0.48, 0.06, 0.3, 0.06, 0, 0, s * -0.4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(hat, G.sphere(8, 6), glow(['#5ae0ff', '#ff6ad5', '#5aff9a'][i % 3]), Math.cos(a) * 0.59, 0, Math.sin(a) * 0.57, 0.06).userData.noOutline = true;
    }
    const sp = glowSprite('#bff8ff', 2.8, 0.5);
    sp.position.y = 0.3;
    hat.add(sp);
  }

  // Arms: shoulder → elbow → big hand.
  R.arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group();
    sh.position.set(s * 1.05, 1.55, 0);
    hips.add(sh);
    part(sh, G.capsule(), skin, 0, -0.45, 0, 0.62, 0.7, 0.62);
    const el = new THREE.Group();
    el.position.y = -0.95;
    sh.add(el);
    part(el, G.capsule(), skin, 0, -0.38, 0, 0.66, 0.55, 0.66);
    part(el, G.sphere(16, 12), skinD, 0, -0.9, 0.05, 0.4, 0.36, 0.4);
    for (let f = 0; f < 3; f++) part(el, G.sphere(10, 8), skinD, (f - 1) * 0.18, -1.15, 0.22, 0.13, 0.15, 0.13);
    R.arms.push({ sh, el, s });
  }
  // Legs.
  R.legs = [];
  for (const s of [-1, 1]) {
    const hp = new THREE.Group();
    hp.position.set(s * 0.52, 0.05, 0);
    hips.add(hp);
    part(hp, G.capsule(), skin, 0, -0.5, 0, 0.75, 0.6, 0.75);
    part(hp, G.rbox(), skinD, 0, -1.1, 0.18, 0.62, 0.34, 0.9);
    R.legs.push({ hp, s });
  }

  outline(root, 0.05);
  root.userData.rig = R;
  return root;
}

// Pose blend: sit 1 = slumped asleep against nothing, sit 0 = standing.
function pose(R, sit, t, mode) {
  const st = 1 - sit;
  R.hips.position.y = lerp(0.62, 1.35, st);
  R.hips.rotation.x = lerp(-0.28, 0, st);
  for (const l of R.legs) {
    l.hp.rotation.x = lerp(-1.45, 0, st);
    l.hp.rotation.z = l.s * lerp(0.35, 0, st);
  }
  for (const a of R.arms) {
    a.sh.rotation.x = lerp(-0.35, 0, st);
    a.sh.rotation.z = a.s * lerp(0.55, 0.12, st);
    a.el.rotation.x = lerp(-0.9, -0.15, st);
  }
  R.head.rotation.x = lerp(0.42, 0, st);
  R.head.rotation.z = lerp(0.18, 0, st);
}

export class Giant {
  constructor(look, nest, realmIndex, layout, hearMul = 1, speed = 5, scale = 1) {
    this.model = buildGiant(look);
    this.R = this.model.userData.rig;
    this.nest = nest;
    this.realm = realmIndex;
    this.world = Math.floor(realmIndex / 9);
    // How hard it is: how deep in its world, plus two for the second world
    // (which starts a little harder than the top of the first).
    this.depth = (realmIndex % 9) + this.world * 2;
    this.L = layout;
    this.scale = scale * (1 + this.depth * 0.045);
    this.model.scale.setScalar(this.scale);
    this.home = new THREE.Vector3(nest.gx, nest.y, nest.gz);
    this.homeYaw = Math.atan2(nest.x - nest.gx, nest.z - nest.gz);
    this.pos = this.home.clone();
    this.yaw = this.homeYaw;
    this.state = 'sleep';
    this.meter = 0;
    this.sit = 1;
    this.timer = 0;
    this.hearR = (9.5 + this.depth * 0.5) * hearMul;
    this.speed = speed;
    this.walk = 0;
    this.chaseT = 0;
    this.stepPhase = 0;
    this.radius = 1.25 * this.scale;
    this.events = [];
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    pose(this.R, 1, 0);
  }

  get awake() { return this.state === 'wake' || this.state === 'chase' || this.state === 'lost' || this.state === 'return'; }
  get chasing() { return this.state === 'chase' || this.state === 'wake'; }

  alarm() {
    if (this.state === 'chase' || this.state === 'wake') return;
    this.state = 'wake';
    this.timer = 0.85;
    this.meter = 1;
    this.events.push('roar');
  }

  // noise: how loud the player is right now (0 silent .. ~1.5 a jump landing).
  update(dt, t, player, noise, world) {
    const R = this.R;
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const sameIsland = player.realm === this.realm;
    const inCamp = sameIsland && world.inCamp(this.realm, player.pos.x, player.pos.z, 0.3);

    if (this.state === 'sleep' || this.state === 'stir') {
      if (sameIsland && !inCamp && dist < this.hearR && !player.hidden) {
        const k = 1 - dist / this.hearR;
        this.meter += noise * Math.pow(k, 0.8) * 2.6 * dt;
      }
      // Deeper giants sleep lighter: the meter drains more slowly down there.
      this.meter = Math.max(0, this.meter - (0.28 - this.depth * 0.012) * dt);
      if (this.meter >= 1) this.alarm();
      else if (this.meter > 0.45 && this.state === 'sleep') { this.state = 'stir'; this.events.push('stir'); }
      else if (this.meter < 0.3 && this.state === 'stir') this.state = 'sleep';
    }

    if (this.state === 'wake') {
      this.timer -= dt;
      this.sit = damp(this.sit, 0, 7, dt);
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
      if (this.timer <= 0) { this.state = 'chase'; this.chaseT = 0; }
    } else if (this.state === 'chase') {
      this.sit = damp(this.sit, 0, 7, dt);
      this.chaseT += dt;
      if (!sameIsland || inCamp || player.tossed || dist > 34 || this.chaseT > 24) {
        this.state = 'lost';
        this.timer = 1.3;
        this.events.push('lost');
      } else {
        this.moveToward(player.pos.x, player.pos.z, this.speed, dt, world);
        if (dist < this.radius + 0.55) this.events.push('catch');
      }
    } else if (this.state === 'lost') {
      this.timer -= dt;
      this.walk = damp(this.walk, 0, 6, dt);
      if (this.timer <= 0) this.state = 'return';
    } else if (this.state === 'return') {
      const hd = Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z);
      if (hd < 0.3) {
        this.state = 'settle';
        this.timer = 1.2;
      } else {
        this.moveToward(this.home.x, this.home.z, 3.2, dt, world);
      }
      // Hearing you on the way home starts it chasing again.
      if (sameIsland && !inCamp && dist < this.hearR * 0.6 && noise > 0.5) this.alarm();
    } else if (this.state === 'settle') {
      this.walk = damp(this.walk, 0, 6, dt);
      this.yaw = dampAngle(this.yaw, this.homeYaw, 4, dt);
      this.sit = damp(this.sit, 1, 3, dt);
      this.timer -= dt;
      if (this.timer <= 0) { this.state = 'sleep'; this.meter = 0; }
    } else {
      this.walk = damp(this.walk, 0, 6, dt);
      this.sit = damp(this.sit, 1, 3, dt);
    }

    this.model.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.model.rotation.y = this.yaw;
    this.animate(t, dt, dist);
  }

  moveToward(tx, tz, speed, dt, world) {
    const l = this.L;
    let dx = tx - this.pos.x, dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    const step = Math.min(d, speed * dt);
    const tryMove = (ux, uz) => {
      let nx = this.pos.x + ux * step, nz = this.pos.z + uz * step;
      // Never into the camp: slide round its edge.
      const cp = l.camp;
      const cd = Math.hypot(nx - cp.x, nz - cp.z);
      const minC = cp.r + 1.4;
      if (cd < minC) { nx = cp.x + ((nx - cp.x) / cd) * minC; nz = cp.z + ((nz - cp.z) / cd) * minC; }
      // Stay on the island.
      const id = Math.hypot(nx - l.c.x, nz - l.c.z);
      const maxR = l.R - 2.6;
      if (id > maxR) { nx = l.c.x + ((nx - l.c.x) / id) * maxR; nz = l.c.z + ((nz - l.c.z) / id) * maxR; }
      const p = { x: nx, z: nz };
      world.collide(p, this.radius * 0.6, this.realm, true);
      return p;
    };
    let p = tryMove(dx, dz);
    // Blocked head-on by a tree or rock? Step round it, keeping to one side.
    const gain = (q) => (q.x - this.pos.x) * dx + (q.z - this.pos.z) * dz;
    if (step > 1e-4 && gain(p) < step * 0.3) {
      this.side = this.side || (Math.random() < 0.5 ? 1 : -1);
      for (const s of [this.side, -this.side]) {
        const a = s * 1.1, ca = Math.cos(a), sa = Math.sin(a);
        const q = tryMove(dx * ca - dz * sa, dx * sa + dz * ca);
        if (gain(q) > gain(p) + step * 0.1) { p = q; this.side = s; break; }
      }
    }
    const moved = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) / Math.max(dt, 1e-4);
    this.pos.x = p.x; this.pos.z = p.z;
    const g = world.groundAt(p.x, p.z);
    if (g) this.pos.y = damp(this.pos.y, g.h, 12, dt);
    this.walk = damp(this.walk, clamp(moved / 4, 0, 1.3), 8, dt);
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 7, dt);
  }

  animate(t, dt, dist) {
    const R = this.R;
    pose(R, this.sit, t);
    const asleep = this.state === 'sleep' || this.state === 'settle';
    const stir = this.state === 'stir';
    // Breathing.
    const br = Math.sin(t * (asleep ? 1.4 : 3));
    R.hips.scale.set(1 + br * 0.015, 1 + br * 0.025, 1 + br * 0.015);
    for (const e of R.eyesShut) e.visible = asleep;
    for (const e of R.eyesOpen) e.visible = !asleep;
    // The mouth part is a sphere scaled to (0.16, 0.08, 0.06); keep that size
    // and only open it: a snore when asleep, a roar when it wakes.
    R.mouth.scale.set(0.16, 0.08 * (asleep ? 0.8 + br * 0.4 : this.state === 'wake' ? 2.6 : 1.2), 0.06);
    for (const b of R.brows) b.m.rotation.z = b.s * (this.chasing ? 0.35 : -0.2);
    // The angler's lure pulses slowly while it sleeps and flashes when awake.
    if (R.lure) {
      const k = asleep ? 0.85 + Math.sin(t * 1.6) * 0.15 : 1 + Math.abs(Math.sin(t * 9)) * 0.4;
      R.lure[0].scale.setScalar(0.16 * k);
      R.lure[1].scale.setScalar(2.2 * k);
    }
    if (stir) {
      R.head.rotation.y = Math.sin(t * 2.2) * 0.6;
      R.head.rotation.x = 0.05;
    } else {
      R.head.rotation.y = damp(R.head.rotation.y, 0, 5, dt);
    }
    if (this.state === 'wake') {
      for (const a of R.arms) { a.sh.rotation.z = a.s * 2.3; a.el.rotation.x = -0.4; }
    }
    // Walking: big stompy steps.
    if (this.walk > 0.05 && this.sit < 0.3) {
      this.stepPhase += dt * (3.2 + this.walk * 3.6);
      const ph = this.stepPhase;
      for (const l of R.legs) l.hp.rotation.x = Math.sin(ph + (l.s > 0 ? 0 : Math.PI)) * 0.65 * this.walk;
      for (const a of R.arms) {
        a.sh.rotation.x = Math.sin(ph + (a.s > 0 ? Math.PI : 0)) * 0.6 * this.walk - (this.chasing ? 0.7 : 0);
        a.el.rotation.x = -0.5 - (this.chasing ? 0.4 : 0);
      }
      R.hips.position.y += Math.abs(Math.sin(ph)) * 0.18 * this.walk;
      R.hips.rotation.x = this.chasing ? 0.18 : 0.06;
      const stepNow = Math.floor(ph / Math.PI);
      if (stepNow !== this.lastStep) { this.lastStep = stepNow; if (dist < 30) this.events.push('stomp'); }
    }
  }

  reset() {
    this.pos.copy(this.home);
    this.yaw = this.homeYaw;
    this.state = 'sleep';
    this.meter = 0;
    this.sit = 1;
    this.walk = 0;
  }
}
