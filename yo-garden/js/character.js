// People: the gardener you make, and everyone in town. Smooth, rounded bodies
// (lathe-turned torsos, capsule limbs, a round head with a painted face), never
// boxes. Every part of the look can be changed: skin, eyes, brows, mouth,
// cheeks, glasses, hair style and colour, top, bottoms, shoes and hat.

import * as THREE from '../vendor/three.module.js';
import { toon, part, G, canvasTex, clamp, lerp, rng } from './util.js';

export const SKIN = ['#ffe3cc', '#f7cba8', '#e9b38a', '#d0976a', '#ad7550', '#8a5636', '#643c24'];
export const HAIR_COLORS = ['#2b2222', '#4b2f20', '#7d4c2a', '#a8462a', '#e07a34', '#ecc36a', '#f4ead2', '#ff8fc4', '#6a8cff', '#9a6af0', '#45c48c', '#e8e8f0'];
export const CLOTH = ['#ff6f91', '#ff9f43', '#ffd93b', '#7bd96a', '#3ec7b6', '#4aa8ff', '#6a6aff', '#b06aff', '#ffffff', '#f2e3c6', '#8a6a4a', '#3a3a52', '#e2384d', '#2e7d4f'];
export const EYE_COLORS = ['#5a3a22', '#2f6fd6', '#2f9a5a', '#8a6a2a', '#6a7a8a', '#8a4ad6'];

export const OPTIONS = {
  eyes: [['round', 'Round'], ['happy', 'Happy'], ['sparkle', 'Sparkly'], ['lashes', 'Lashes'], ['sleepy', 'Sleepy'], ['wink', 'Wink']],
  brows: [['soft', 'Soft'], ['arched', 'Arched'], ['straight', 'Straight'], ['bushy', 'Bushy'], ['none', 'None']],
  mouth: [['smile', 'Smile'], ['grin', 'Big grin'], ['open', 'Wow'], ['small', 'Little'], ['tongue', 'Silly'], ['cat', 'Kitty']],
  cheeks: [['blush', 'Rosy'], ['freckles', 'Freckles'], ['both', 'Both'], ['none', 'None']],
  glasses: [['none', 'None'], ['round', 'Round'], ['square', 'Square'], ['sun', 'Sunnies'], ['heart', 'Hearts']],
  hair: [['short', 'Short'], ['bob', 'Bob'], ['long', 'Long'], ['pony', 'Ponytail'], ['pigtails', 'Pigtails'], ['bun', 'Bun'], ['curly', 'Curly'], ['spiky', 'Spiky'], ['braid', 'Braid'], ['puffs', 'Space buns'], ['bald', 'None']],
  top: [['tee', 'T-shirt'], ['long', 'Long sleeves'], ['hoodie', 'Hoodie'], ['tank', 'Vest top'], ['dress', 'Dress'], ['overalls', 'Overalls'], ['apron', 'Garden apron']],
  bottom: [['trousers', 'Trousers'], ['shorts', 'Shorts'], ['skirt', 'Skirt']],
  hat: [['none', 'None'], ['sun', 'Sun hat'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['flowers', 'Flower crown'], ['straw', 'Straw hat']],
};

export function defaultLook() {
  return {
    name: 'Yo',
    skin: SKIN[1], eyes: 'round', eyeColor: EYE_COLORS[0], brows: 'soft', mouth: 'smile', cheeks: 'blush', glasses: 'none',
    hair: 'pony', hairColor: HAIR_COLORS[2],
    top: 'tee', topColor: CLOTH[0], bottom: 'trousers', bottomColor: CLOTH[5], shoes: CLOTH[8], hat: 'none', hatColor: CLOTH[2],
  };
}

export function randomLook(seed) {
  const r = rng(seed);
  const p = (k) => r.pick(OPTIONS[k])[0];
  return {
    name: '', skin: r.pick(SKIN), eyes: r.pick(['round', 'happy', 'sparkle', 'lashes', 'round']), eyeColor: r.pick(EYE_COLORS),
    brows: r.pick(['soft', 'arched', 'straight', 'bushy']), mouth: r.pick(['smile', 'grin', 'small', 'smile']), cheeks: p('cheeks'),
    glasses: r() < 0.25 ? r.pick(['round', 'square']) : 'none', hair: r.pick(['short', 'bob', 'long', 'pony', 'curly', 'bun', 'braid', 'short']),
    hairColor: r.pick(HAIR_COLORS.slice(0, 7)), top: r.pick(['tee', 'long', 'hoodie', 'dress', 'overalls', 'tank']), topColor: r.pick(CLOTH),
    bottom: r.pick(['trousers', 'shorts', 'skirt', 'trousers']), bottomColor: r.pick(CLOTH), shoes: r.pick(CLOTH), hat: r() < 0.3 ? r.pick(['sun', 'cap', 'beanie', 'straw']) : 'none', hatColor: r.pick(CLOTH),
  };
}

// ── The painted face ───────────────────────────────────────────────────────

function drawFace(ctx, W, look) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, W);
  // draw a touch bigger than the 512 layout, so the face reads from afar
  ctx.translate(256, 300); ctx.scale(1.22, 1.22); ctx.translate(-256, -300);
  const ex = 78, ey = 262, eyeCol = look.eyeColor;
  const ink = '#2a1c22';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // cheeks
  if (look.cheeks === 'blush' || look.cheeks === 'both') {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(256 + s * 118, 330, 4, 256 + s * 118, 330, 46);
      g.addColorStop(0, 'rgba(255,110,130,0.55)');
      g.addColorStop(1, 'rgba(255,110,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(256 + s * 118 - 50, 280, 100, 100);
    }
  }
  if (look.cheeks === 'freckles' || look.cheeks === 'both') {
    ctx.fillStyle = 'rgba(140,80,50,0.7)';
    for (const s of [-1, 1]) for (const [dx, dy] of [[0, 0], [22, 8], [-16, 14], [10, 26], [30, -10]]) {
      ctx.beginPath(); ctx.arc(256 + s * (100 + dx), 318 + dy, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // eyes
  const openEye = (x, big = 1) => {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(x, ey, 30 * big, 38 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = ink; ctx.stroke();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.ellipse(x + 2, ey + 6, 21 * big, 27 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(x + 2, ey + 8, 11 * big, 14 * big, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + 10, ey - 6, 8 * big, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 6, ey + 16, 4 * big, 0, Math.PI * 2); ctx.fill();
  };
  const arcEye = (x, down = false) => {
    ctx.strokeStyle = ink; ctx.lineWidth = 9;
    ctx.beginPath();
    if (down) ctx.arc(x, ey - 6, 26, 0.15 * Math.PI, 0.85 * Math.PI);
    else ctx.arc(x, ey + 14, 26, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  };
  for (const s of [-1, 1]) {
    const x = 256 + s * ex;
    switch (look.eyes) {
      case 'happy': arcEye(x); break;
      case 'sleepy': arcEye(x, true); break;
      case 'wink': if (s < 0) openEye(x); else arcEye(x); break;
      case 'sparkle':
        openEye(x, 1.08);
        ctx.fillStyle = '#fff';
        ctx.save(); ctx.translate(x - 8, ey + 2); ctx.rotate(0.3);
        ctx.fillRect(-2, -10, 4, 20); ctx.fillRect(-10, -2, 20, 4); ctx.restore();
        break;
      case 'lashes':
        openEye(x);
        ctx.strokeStyle = ink; ctx.lineWidth = 6;
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + s * (0.35 + i * 0.32);
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * 32, ey + Math.sin(a) * 38);
          ctx.lineTo(x + Math.cos(a) * 46, ey + Math.sin(a) * 52);
          ctx.stroke();
        }
        break;
      default: openEye(x);
    }
  }

  // brows (hair colour, darkened a touch)
  if (look.brows !== 'none') {
    const bc = new THREE.Color(look.hairColor).multiplyScalar(0.8).getStyle();
    ctx.strokeStyle = look.hairColor === '#f4ead2' || look.hairColor === '#e8e8f0' ? '#b8a890' : bc;
    for (const s of [-1, 1]) {
      const x = 256 + s * ex;
      ctx.lineWidth = look.brows === 'bushy' ? 15 : 9;
      ctx.beginPath();
      if (look.brows === 'arched') { ctx.moveTo(x - 28, ey - 52); ctx.quadraticCurveTo(x, ey - 78, x + 28, ey - 56); }
      else if (look.brows === 'straight') { ctx.moveTo(x - 26, ey - 60); ctx.lineTo(x + 26, ey - 60 - s * 3); }
      else { ctx.moveTo(x - 26, ey - 56); ctx.quadraticCurveTo(x, ey - 68, x + 26, ey - 58); }
      ctx.stroke();
    }
  }

  // mouth
  const my = 352;
  ctx.strokeStyle = ink; ctx.lineWidth = 8; ctx.fillStyle = '#8a2a3a';
  switch (look.mouth) {
    case 'grin':
      ctx.beginPath(); ctx.moveTo(206, my - 8); ctx.quadraticCurveTo(256, my + 60, 306, my - 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(222, my - 6, 68, 12);
      break;
    case 'open':
      ctx.beginPath(); ctx.ellipse(256, my + 8, 20, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'small':
      ctx.beginPath(); ctx.arc(256, my - 4, 14, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
      break;
    case 'tongue':
      ctx.beginPath(); ctx.arc(256, my - 14, 34, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#ff6f8a'; ctx.beginPath(); ctx.ellipse(266, my + 22, 14, 16, 0, 0, Math.PI); ctx.fill(); ctx.stroke();
      break;
    case 'cat':
      ctx.beginPath(); ctx.moveTo(222, my - 6); ctx.quadraticCurveTo(239, my + 14, 256, my - 4); ctx.quadraticCurveTo(273, my + 14, 290, my - 6); ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(256, my - 22, 40, 0.22 * Math.PI, 0.78 * Math.PI); ctx.stroke();
  }
}

// ── Building a person ──────────────────────────────────────────────────────

function lathe(points, segs = 24) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}
const TORSO = lathe([[0.001, -0.02], [0.14, 0.0], [0.158, 0.07], [0.148, 0.16], [0.163, 0.26], [0.166, 0.33], [0.14, 0.39], [0.075, 0.43], [0.001, 0.44]]);
const HIPS = lathe([[0.001, -0.07], [0.13, -0.065], [0.158, 0.0], [0.152, 0.1], [0.001, 0.1]]);
const SKIRT = lathe([[0.15, 0.1], [0.17, 0.02], [0.24, -0.16], [0.27, -0.22], [0.001, -0.2]]);
const DRESS = lathe([[0.15, 0.1], [0.17, 0.02], [0.27, -0.24], [0.3, -0.3], [0.001, -0.28]]);
const SHOE = (() => { const g = new THREE.SphereGeometry(1, 14, 10); return g; })();

function hairCapGeo() {
  return new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
}
const HAIR_CAP = hairCapGeo();
const BACK_HAIR = (h, flare) => new THREE.CylinderGeometry(1, flare, h, 24, 1, true, Math.PI * 0.62, Math.PI * 1.76);
const HAT_BRIM = new THREE.CylinderGeometry(1, 1, 1, 32);

export class Person {
  constructor(look) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = 512;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 4;
    this.walk = 0;
    this.speed = 0;
    this.pose = 'idle';    // idle | push | water | dig | wave | hold
    this.poseT = 0;
    this.time = Math.random() * 10;
    this.setLook(look);
  }

  setLook(look) {
    this.look = { ...defaultLook(), ...look };
    const L = this.look;
    // clear
    while (this.body.children.length) this.body.remove(this.body.children[0]);
    const skin = toon(L.skin);
    const topM = toon(L.top === 'apron' ? '#f6efe0' : L.topColor);
    const isDress = L.top === 'dress';
    const botColor = isDress ? L.topColor : (L.top === 'overalls' ? L.bottomColor : L.bottomColor);
    const botM = toon(botColor);
    const shoeM = toon(L.shoes);

    const hips = new THREE.Group();
    hips.position.y = 0.52;
    this.body.add(hips);
    this.hips = hips;

    // legs: thigh + knee + shin + shoe
    this.legs = [];
    const bottom = isDress ? 'skirt' : L.bottom;
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.085, 0, 0);
      hips.add(hip);
      const thighM = bottom === 'skirt' ? skin : botM;
      const shinM = bottom === 'trousers' ? botM : skin;
      part(hip, G.capsule(), thighM, 0, -0.12, 0, 0.068, 0.085, 0.068);
      const knee = new THREE.Group();
      knee.position.y = -0.24;
      hip.add(knee);
      part(knee, G.capsule(), shinM, 0, -0.1, 0, 0.06, 0.08, 0.06);
      if (bottom === 'shorts') part(hip, G.cyl(16), botM, 0, -0.1, 0, 0.082, 0.14, 0.082);
      part(knee, SHOE, shoeM, 0, -0.235, 0.035, 0.075, 0.055, 0.12);
      this.legs.push({ hip, knee, s });
    }

    // hips and torso
    part(hips, HIPS, isDress ? topM : botM, 0, 0, 0, 1, 1, 0.82);
    const torso = new THREE.Group();
    torso.position.y = 0.04;
    hips.add(torso);
    this.torso = torso;
    part(torso, TORSO, topM, 0, 0, 0, 1, 1, 0.8);
    if (bottom === 'skirt') part(hips, isDress ? DRESS : SKIRT, isDress ? topM : botM, 0, 0.02, 0, 1, 1, 0.86);
    if (L.top === 'overalls') {
      const ov = toon(L.bottomColor);
      part(torso, G.sphere(16, 10), ov, 0, 0.14, 0.085, 0.13, 0.13, 0.06);
      for (const s of [-1, 1]) part(torso, G.capsule(), ov, s * 0.08, 0.27, 0.0, 0.022, 0.12, 0.13).rotation.z = s * 0.1;
      part(torso, G.sphere(8, 6), toon('#ffd23f'), -0.07, 0.22, 0.12, 0.018);
      part(torso, G.sphere(8, 6), toon('#ffd23f'), 0.07, 0.22, 0.12, 0.018);
    }
    if (L.top === 'apron') {
      const ap = toon(L.topColor);
      const apron = part(torso, G.sphere(16, 12), ap, 0, 0.0, 0.08, 0.15, 0.24, 0.07);
      apron.scale.set(0.15, 0.26, 0.07);
      part(torso, G.box(), toon('#fff6dc'), 0, -0.02, 0.145, 0.12, 0.07, 0.01);
      part(torso, G.cyl(16), ap, 0, 0.07, 0, 0.162, 0.03, 0.135);
    }
    if (L.top === 'hoodie') {
      const hood = part(torso, G.torus(0.45, 18), topM, 0, 0.41, -0.05, 0.11, 0.11, 0.11);
      hood.rotation.x = Math.PI / 2 + 0.5;
      part(torso, G.box(), toon(shade(L.topColor, -0.12)), 0, 0.1, 0.125, 0.16, 0.08, 0.03);
    }

    // arms
    this.arms = [];
    const sleeve = L.top === 'tank' || isDress ? skin : topM;
    const fore = L.top === 'long' || L.top === 'hoodie' || L.top === 'apron' ? topM : skin;
    for (const s of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(s * 0.175, 0.36, 0);
      torso.add(sh);
      part(sh, G.sphere(12, 8), sleeve, 0, 0, 0, 0.065);
      part(sh, G.capsule(), sleeve, 0, -0.08, 0, 0.055, 0.07, 0.055);
      const el = new THREE.Group();
      el.position.y = -0.17;
      sh.add(el);
      part(el, G.capsule(), fore, 0, -0.07, 0, 0.05, 0.07, 0.05);
      const hand = new THREE.Group();
      hand.position.y = -0.165;
      el.add(hand);
      part(hand, G.sphere(12, 10), skin, 0, 0, 0, 0.052, 0.058, 0.052);
      this.arms.push({ sh, el, hand, s });
    }
    this.handR = this.arms[1].hand;
    this.handL = this.arms[0].hand;

    // neck and head
    part(torso, G.cyl(12), skin, 0, 0.47, 0, 0.055, 0.08, 0.055);
    const head = new THREE.Group();
    head.position.y = 0.68;
    torso.add(head);
    this.head = head;
    part(head, G.sphere(32, 24), skin, 0, 0, 0, 0.255, 0.245, 0.24);
    for (const s of [-1, 1]) part(head, G.sphere(12, 8), skin, s * 0.248, -0.01, -0.01, 0.045, 0.06, 0.035);
    part(head, G.sphere(10, 8), toon(shade(L.skin, -0.06)), 0, -0.035, 0.238, 0.03, 0.024, 0.02);
    drawFace(this.faceCanvas.getContext('2d'), 512, L);
    this.faceTex.needsUpdate = true;
    const faceGeo = new THREE.SphereGeometry(1, 32, 20, Math.PI / 2 - 0.82, 1.64, Math.PI * 0.3, Math.PI * 0.42);
    const faceMat = new THREE.MeshToonMaterial({ map: this.faceTex, transparent: true, gradientMap: toon('#fff').gradientMap, depthWrite: false });
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.scale.set(0.258, 0.248, 0.243);
    face.renderOrder = 2;
    head.add(face);

    this.buildHair(head, L);
    this.buildHat(head, L);
    this.buildGlasses(head, L);

    // props hang off the right hand
    this.prop = null;
    this.root.traverse((o) => { if (o.isMesh && o !== face) o.castShadow = true; });
  }

  buildHair(head, L) {
    if (L.hair === 'bald') return;
    const hm = toon(L.hairColor);
    const cap = part(head, HAIR_CAP, hm, 0, 0.0, -0.012, 0.272, 0.27, 0.268);
    cap.rotation.x = -0.34;
    // fringe
    if (L.hair !== 'spiky' && L.hair !== 'curly') {
      for (const [x, y, r] of [[-0.12, 0.17, 0.09], [-0.03, 0.2, 0.1], [0.07, 0.19, 0.095], [0.15, 0.14, 0.08]]) {
        const f = part(head, G.sphere(12, 8), hm, x, y, 0.17, r, r * 0.62, r * 0.7);
        f.rotation.z = x * 2;
      }
    }
    const back = (h, flare, y) => {
      const b = part(head, BACK_HAIR(h, flare), hm, 0, y, -0.015, 0.268, 1, 0.262);
      b.material = toon(L.hairColor, { side: THREE.DoubleSide });
      return b;
    };
    switch (L.hair) {
      case 'short':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        break;
      case 'bob':
        back(0.26, 1.12, -0.04);
        break;
      case 'long':
        back(0.62, 1.22, -0.22);
        break;
      case 'pony': {
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        const t = part(head, G.capsule(), hm, 0, -0.02, -0.33, 0.075, 0.16, 0.07);
        t.rotation.x = 0.45;
        part(head, G.torus(0.4, 12), toon(L.topColor), 0, 0.12, -0.27, 0.05).rotation.x = 1.1;
        break;
      }
      case 'pigtails':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        for (const s of [-1, 1]) {
          const t = part(head, G.capsule(), hm, s * 0.3, -0.12, -0.06, 0.07, 0.14, 0.065);
          t.rotation.z = s * 0.35;
          part(head, G.torus(0.4, 12), toon(L.topColor), s * 0.26, 0.02, -0.06, 0.045).rotation.z = Math.PI / 2 + s * 0.3;
        }
        break;
      case 'bun':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        part(head, G.sphere(16, 12), hm, 0, 0.27, -0.1, 0.12);
        break;
      case 'puffs':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        for (const s of [-1, 1]) part(head, G.sphere(16, 12), hm, s * 0.18, 0.22, -0.04, 0.1);
        break;
      case 'braid':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        for (let i = 0; i < 6; i++) part(head, G.sphere(12, 8), hm, 0, -0.1 - i * 0.075, -0.26 - i * 0.012, 0.06 - i * 0.004);
        part(head, G.torus(0.4, 12), toon(L.topColor), 0, -0.53, -0.33, 0.035).rotation.x = Math.PI / 2;
        break;
      case 'curly': {
        const r = rng(7);
        for (let i = 0; i < 34; i++) {
          const th = r.range(0, Math.PI * 0.62), ph = r.range(0, Math.PI * 2);
          if (th > 0.32 * Math.PI && Math.sin(ph) > 0.35) continue; // leave the face clear
          const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
          part(head, G.sphere(10, 8), hm, x * 0.28, y * 0.27 - 0.02, z * 0.27 - 0.03, r.range(0.075, 0.1));
        }
        break;
      }
      case 'spiky':
        part(head, G.sphere(16, 10), hm, 0, 0.02, -0.07, 0.25, 0.22, 0.2);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const c = part(head, G.cone(8), hm, Math.cos(a) * 0.13, 0.27, Math.sin(a) * 0.13 - 0.04, 0.07, 0.17, 0.07);
          c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        }
        part(head, G.cone(8), hm, 0, 0.32, -0.03, 0.07, 0.18, 0.07);
        break;
    }
  }

  buildHat(head, L) {
    if (L.hat === 'none') return;
    const m = toon(L.hatColor);
    switch (L.hat) {
      case 'sun':
        part(head, HAT_BRIM, m, 0, 0.17, -0.01, 0.46, 0.015, 0.46).rotation.x = -0.12;
        part(head, G.sphere(20, 12), m, 0, 0.2, -0.02, 0.26, 0.17, 0.26);
        part(head, G.cyl(20), toon('#ffffff'), 0, 0.2, -0.02, 0.262, 0.05, 0.262);
        break;
      case 'straw': {
        const s = toon('#e8c878');
        part(head, HAT_BRIM, s, 0, 0.18, -0.01, 0.42, 0.016, 0.42).rotation.x = -0.1;
        part(head, G.cyl(20, 0.85), s, 0, 0.27, -0.02, 0.22, 0.17, 0.22);
        part(head, G.cyl(20), m, 0, 0.22, -0.02, 0.222, 0.05, 0.222);
        break;
      }
      case 'cap':
        part(head, G.sphere(20, 12), m, 0, 0.1, -0.02, 0.275, 0.22, 0.27);
        part(head, HAT_BRIM, m, 0, 0.16, 0.2, 0.16, 0.012, 0.15).rotation.x = -0.15;
        break;
      case 'beanie':
        part(head, G.sphere(20, 12), m, 0, 0.08, -0.02, 0.28, 0.27, 0.275);
        part(head, G.cyl(20), toon(shade(L.hatColor, -0.15)), 0, 0.05, -0.01, 0.285, 0.07, 0.28).rotation.x = -0.3;
        part(head, G.sphere(10, 8), toon('#ffffff'), 0, 0.36, -0.07, 0.07);
        break;
      case 'flowers':
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2;
          const col = ['#ff6f91', '#ffd93b', '#ffffff', '#b06aff'][i % 4];
          const x = Math.cos(a) * 0.25, z = Math.sin(a) * 0.24;
          part(head, G.sphere(8, 6), toon(col), x, 0.13 - z * 0.25, z - 0.01, 0.05, 0.035, 0.05);
          part(head, G.sphere(6, 5), toon('#ffcf3f'), x * 1.03, 0.14 - z * 0.25, z * 1.03 - 0.01, 0.02);
        }
        break;
    }
  }

  buildGlasses(head, L) {
    if (L.glasses === 'none') return;
    const frame = toon(L.glasses === 'sun' ? '#222' : L.glasses === 'heart' ? '#ff4f8a' : '#3a2a2a');
    for (const s of [-1, 1]) {
      const x = s * 0.085;
      if (L.glasses === 'sun' || L.glasses === 'heart') {
        const lens = part(head, G.sphere(14, 8), toon(L.glasses === 'heart' ? '#ff79a8' : '#1a1a2a'), x, 0.005, 0.232, 0.07, 0.058, 0.02);
        if (L.glasses === 'heart') lens.scale.set(0.072, 0.064, 0.02);
      } else {
        const r = part(head, L.glasses === 'square' ? G.torus(0.12, 4) : G.torus(0.12, 18), frame, x, 0.005, 0.235, 0.068);
        if (L.glasses === 'square') r.rotation.z = Math.PI / 4;
      }
    }
    part(head, G.box(), frame, 0, 0.02, 0.245, 0.05, 0.012, 0.012);
  }

  setProp(obj) {
    if (this.prop) this.handR.remove(this.prop);
    this.prop = obj || null;
    if (obj) this.handR.add(obj);
  }

  // dt seconds; speed in m/s of travel this frame
  update(dt, speed) {
    this.time += dt;
    this.speed = lerp(this.speed, speed, 1 - Math.exp(-10 * dt));
    const sp = this.speed;
    const moving = clamp(sp / 2.2);
    this.walk += dt * (4 + sp * 3.2) * (moving > 0.05 ? 1 : 0);
    const w = Math.sin(this.walk * 1.6);
    const sw = 0.75 * moving;
    for (const { hip, knee, s } of this.legs) {
      const ph = s > 0 ? w : -w;
      hip.rotation.x = ph * sw;
      knee.rotation.x = Math.max(0, -Math.cos(this.walk * 1.6 + (s > 0 ? 0 : Math.PI))) * 0.9 * moving;
    }
    const breathe = Math.sin(this.time * 2.2) * 0.008;
    this.body.position.y = Math.abs(Math.cos(this.walk * 1.6)) * 0.045 * moving + breathe;
    this.torso.rotation.y = w * 0.08 * moving;
    this.head.rotation.y = -w * 0.05 * moving;
    this.head.rotation.x = 0;
    this.poseT += dt;
    const t = this.poseT;
    for (const { sh, el, s } of this.arms) {
      const ph = s > 0 ? -w : w;
      let ax = ph * 0.7 * moving, az = s * (0.12 + Math.sin(this.time * 2.2) * 0.02), ex = -0.25 - 0.3 * moving;
      switch (this.pose) {
        case 'push': ax = -1.15; az = s * 0.05; ex = -0.35; break;
        case 'hold': if (s > 0) { ax = -0.55; ex = -0.8; } break;
        case 'water': if (s > 0) { ax = -1.2 + Math.sin(t * 3) * 0.06; ex = -0.1; az = 0.1; } break;
        case 'plant': ax = -0.9 + Math.sin(t * 7 + s) * 0.3; ex = -0.6; break;
        case 'dig': ax = -0.6 + Math.sin(t * 5) * 0.7; ex = -0.5 - Math.sin(t * 5) * 0.3; az = s * 0.1; break;
        case 'wave': if (s > 0) { ax = -0.2; az = 2.5 + Math.sin(t * 9) * 0.35; ex = -0.5; } break;
        case 'cheer': ax = -0.2; az = s * (2.6 + Math.sin(t * 10) * 0.2); ex = -0.2; break;
        case 'stir': if (s > 0) { ax = -0.9; az = 0.25 + Math.sin(t * 8) * 0.25; ex = -0.9 + Math.cos(t * 8) * 0.25; } break;
      }
      sh.rotation.x = lerp(sh.rotation.x, ax, 1 - Math.exp(-12 * dt));
      sh.rotation.z = lerp(sh.rotation.z, az, 1 - Math.exp(-12 * dt));
      el.rotation.x = lerp(el.rotation.x, ex, 1 - Math.exp(-12 * dt));
    }
    if (this.pose === 'dig' || this.pose === 'plant') {
      this.torso.rotation.x = 0.25 + Math.sin(t * 5) * 0.08;
      this.body.position.y -= 0.03;
    } else if (this.pose === 'water') {
      this.torso.rotation.x = 0.1;
    } else this.torso.rotation.x = lerp(this.torso.rotation.x, this.pose === 'push' ? 0.12 : 0, 1 - Math.exp(-8 * dt));
  }

  setPose(p) {
    if (this.pose !== p) { this.pose = p; this.poseT = 0; }
  }
}

export function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, clamp(hsl.l + amt));
  return '#' + c.getHexString();
}

// Handy props for hands.
export function wateringCan() {
  const g = new THREE.Group();
  const m = toon('#4aa8ff');
  part(g, G.cyl(16), m, 0, -0.05, 0.05, 0.08, 0.13, 0.08);
  const spout = part(g, G.cyl(8, 0.5), m, 0, -0.02, 0.17, 0.018, 0.18, 0.018);
  spout.rotation.x = 1.0;
  part(g, G.torus(0.18, 12), m, 0, 0.04, 0.0, 0.06).rotation.y = Math.PI / 2;
  g.rotation.x = -0.3;
  return g;
}

export function shovel() {
  const g = new THREE.Group();
  part(g, G.cyl(8), toon('#a8743a'), 0, 0.0, 0, 0.018, 0.9, 0.018);
  part(g, G.box(), toon('#a8743a'), 0, 0.47, 0, 0.12, 0.03, 0.03);
  part(g, G.sphere(10, 8), toon('#9aa4b0'), 0, -0.52, 0, 0.09, 0.14, 0.025);
  g.rotation.x = -0.6;
  return g;
}
