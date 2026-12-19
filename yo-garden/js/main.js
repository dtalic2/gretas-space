// Yo Garden: start-up, the game loop, walking about, the camera, and all the
// things you can walk up to and use.

import * as THREE from '../vendor/three.module.js';
import { CELL, PLANTS, POTS, TILES, productByKey } from './data.js';
import {
  state, load, save, tick, resetGame, potById, plantById, potAt, inGarden, water, fillPot, plantSeed, harvest, placePot, placeTile, movePot,
  finishDig, ovenDone, quality,
} from './game.js';
import { World, GX0, GZ0, MARKET, SPOTS } from './world.js';
import { Garden3D, cellCenter, cellAt } from './garden3d.js';
import { Market } from './market.js';
import { Person, randomLook, wateringCan } from './character.js';
import { Input } from './input.js';
import { Creator } from './creator.js';
import {
  $, esc, toast, panel, modal, connectUI, plantPanel, potPanel, cellPanel, bagModal, bookModal, digModal, trolleyModal, sellModal, helpModal, awayModal, productCard, starsHtml,
} from './ui.js';
import { kitchenModal, perfumeModal } from './craft.js';
import { sfx, setSound, unlock } from './audio.js';
import { clamp, lerp, damp, dampAngle, fmtTime, fmtMoney, canvasTex } from './util.js';

// ── Renderer, scene, light ─────────────────────────────────────────────────

if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = canvasTex(4, 256, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5ab8ff');
  g.addColorStop(0.55, '#a8e0ff');
  g.addColorStop(1, '#e8f8ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog('#d0eeff', 60, 140);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 400);
const hemi = new THREE.HemisphereLight('#e0f2ff', '#8aa86a', 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2dc', 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 80;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// clouds
const clouds = new THREE.Group();
{
  const m = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m);
      b.position.set(k * 2.2 - 3, Math.sin(k * 2) * 0.6, Math.cos(k) * 0.8);
      b.scale.setScalar(2 + Math.sin(k * 1.7 + i) * 0.7);
      c.add(b);
    }
    c.position.set(-40 + i * 14, 34 + (i % 3) * 5, -60 + (i % 2) * 20);
    clouds.add(c);
  }
  scene.add(clouds);
}

// ── The world and its people ───────────────────────────────────────────────

const world = new World(scene);
const garden = new Garden3D(scene);
const market = new Market(scene);

load();
setSound(state.sound !== false);
$('btnSound').textContent = state.sound !== false ? '🔊' : '🔇';

const player = new Person(state.look);
player.root.position.set(SPOTS.spawn.x, 0, SPOTS.spawn.z);
player.root.rotation.y = Math.PI;
scene.add(player.root);

const npcs = [];
function npc(look, x, z, ry, label, extra = {}) {
  const p = new Person({ ...randomLook(look.seed || 1), ...look });
  p.root.position.set(x, 0, z);
  p.root.rotation.y = ry;
  scene.add(p.root);
  const n = { p, label, home: { x, z, ry }, ...extra };
  npcs.push(n);
  return n;
}
const kiki = npc({ seed: 5, name: 'Kiki', hair: 'puffs', hairColor: '#2b2222', skin: '#8a5636', top: 'apron', topColor: '#3ab88a', mouth: 'grin', eyes: 'sparkle', hat: 'none', glasses: 'none' }, SPOTS.checkout.x, SPOTS.checkout.z + 1.95, Math.PI, 'Kiki · checkout');
const bloom = npc({ seed: 9, name: 'Mr Bloom', hair: 'short', hairColor: '#e8e8f0', skin: '#f7cba8', top: 'long', topColor: '#c8693a', bottom: 'trousers', bottomColor: '#3a3a52', hat: 'straw', glasses: 'round', mouth: 'smile', brows: 'bushy' }, SPOTS.sell.x, SPOTS.sell.z - 1.95, 0, 'Mr Bloom · we buy!');
const shopperPath = [[33, 0], [46.5, 0], [46.5, -6.8], [33.5, -6.8], [33.5, 6.8], [46.5, 6.8], [46.5, 0]];
const shoppers = [
  npc({ seed: 21, hat: 'sun' }, 33, 0, 0, null, { path: shopperPath, at: 0, wait: 0 }),
  npc({ seed: 34, hat: 'none' }, 46.5, 6.8, 0, null, { path: shopperPath.slice().reverse(), at: 2, wait: 1 }),
];
kiki.p.setPose('idle');
const digbyLabel = { p: garden.digby, label: 'Digby · dig it bigger' };

// ── Input and camera ───────────────────────────────────────────────────────

const input = new Input(canvas, {
  key: (e) => {
    if (e.code === 'Escape') { escape(); return true; }
    if (creator.isOpen || modal.isOpen) return false;
    if (e.code === 'KeyB') { bagModal(); return true; }
    if (e.code === 'KeyP') { bookModal(); return true; }
    if (e.code === 'KeyM') { toggleSound(); return true; }
    if (mode === 'look') {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { market.slide(-2); productCard(null); return true; }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') { market.slide(2); productCard(null); return true; }
      if (e.code === 'KeyQ' || e.code === 'KeyF') { market.flip(); productCard(null); return true; }
    }
    return false;
  },
  noStick: () => mode !== 'play',
});
const cam = { yaw: 1.95, pitch: 0.55, dist: 9, target: new THREE.Vector3(), pos: new THREE.Vector3() };
cam.target.set(SPOTS.spawn.x, 1, SPOTS.spawn.z);
let mode = 'title';           // title | creator | play | look | place | move
let placing = null;           // { key } or { pot }
let auto = null;              // { x, z, then, t }
let poseUntil = 0;
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function rayFrom(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster;
}

// ── The creator ────────────────────────────────────────────────────────────

const creator = new Creator((look) => player.setLook(look), (look) => {
  state.look = look;
  state.started = true;
  save(true);
  player.setLook(look);
  camera.clearViewOffset();
  mode = 'play';
  facingGarden();
  $('hud').classList.remove('hidden');
  if (!state.tutorial) {
    state.tutorial = 1;
    setTimeout(() => toast(`Welcome to your garden, <b>${esc(look.name)}</b>! The last owner left you strawberries and lavender. Tap them to pick ✨`, 'good', 6000), 400);
    setTimeout(() => toast('🕹️ Walk with the joystick. Drag the screen to look around.', '', 6000), 6800);
  }
});
$('btnLook').addEventListener('click', () => { sfx.tap(); openCreator(); });
// start of play: stand on the path, facing the garden, camera over your shoulder
function facingGarden() {
  player.root.rotation.y = -0.6;
  cam.yaw = 1.95;
  cam.pitch = 0.55;
  input.zoom = 1;
}
function openCreator() {
  panel.close(); modal.close(); stopLook();
  mode = 'creator';
  $('hud').classList.add('hidden');
  player.root.rotation.y = Math.PI * 0.12;   // face the camera
  player.setPose('idle');
  creator.open(state.look);
}

// ── API for the panels ─────────────────────────────────────────────────────

function refresh() {
  garden.sync();
  world.dynamic = garden.colliders().concat(npcs.map((n) => ({ x: n.p.root.position.x, z: n.p.root.position.z, r: 0.35 })));
  hud();
}

const api = {
  market,
  refresh,
  pose(p, secs) { player.setPose(p); poseUntil = performance.now() + secs * 1000; },
  doWater(pot, after) {
    walkTo(potPos(pot), () => {
      player.setProp(wateringCan());
      api.pose('water', 1.3);
      sfx.water();
      splash(potPos(pot));
      setTimeout(() => {
        water(pot);
        player.setProp(null);
        refresh();
        toast('💧 Watered!', 'good', 1400);
        if (after && panel.isOpen) after();
      }, 1100);
    });
  },
  doFill(pot, mix) {
    walkTo(potPos(pot), () => {
      api.pose('plant', 1.0);
      sfx.plant();
      if (fillPot(pot, mix)) { refresh(); toast('🟤 Filled with potting mix', 'good', 1500); potPanel(pot); }
    });
  },
  doPlant(pot, id) {
    walkTo(potPos(pot), () => {
      api.pose('plant', 1.1);
      sfx.plant();
      setTimeout(() => {
        const p = plantSeed(pot, id);
        if (p) {
          refresh();
          const def = PLANTS[id];
          toast(`🌱 Planted ${def.start === 'seeds' ? 'a' : ''} ${esc(def.name.toLowerCase())}${def.start === 'seeds' ? ' seed' : ''}! ${def.start === 'seeds' ? 'Watch it sprout in a few minutes.' : ''}`, 'good', 3200);
          plantPanel(pot, p);
        }
      }, 700);
    });
  },
  doHarvest(pot, plant) {
    walkTo(potPos(pot), () => {
      api.pose('plant', 1.0);
      setTimeout(() => {
        const got = harvest(pot, plant);
        if (!got) return;
        sfx.harvest();
        const def = PLANTS[got.type];
        popEmojis(potPos(pot), def.emoji, got.n);
        toast(`🧺 Picked ${got.n} ${esc(def.unit)} ${starsHtml(got.q)}`, 'good', 3000);
        refresh();
        afterHarvestHint();
        if (pot.plants.includes(plant)) plantPanel(pot, plant); else potPanel(pot);
      }, 600);
    });
  },
  doHarvestAll(pot) {
    walkTo(potPos(pot), () => {
      api.pose('plant', 1.0);
      setTimeout(() => {
        for (const pl of pot.plants.slice()) {
          if (pl.g < 1) continue;
          const got = harvest(pot, pl);
          if (got) { popEmojis(potPos(pot), PLANTS[got.type].emoji, got.n); toast(`🧺 Picked ${got.n} ${esc(PLANTS[got.type].unit)} ${starsHtml(got.q)}`, 'good', 3000); }
        }
        sfx.harvest();
        refresh();
        afterHarvestHint();
        potPanel(pot);
      }, 600);
    });
  },
  startPlace(key, cell) {
    if (cell) {
      if (tryPlace(key, cell.c, cell.r) && state.bag[key]) { /* placed */ }
      return;
    }
    stopLook();
    placing = { key };
    mode = 'place';
    placeBar();
  },
  startMove(pot) {
    placing = { pot };
    mode = 'move';
    placeBar();
  },
  payAnimation(items, paid) {
    let i = 0;
    const step = () => {
      if (i < items.length) { sfx.beep(); i++; setTimeout(step, 180); return; }
      sfx.coins();
      kiki.p.setPose('wave');
      setTimeout(() => kiki.p.setPose('idle'), 1500);
      toast(`Paid ${fmtMoney(paid)}. Thank you! Your things are in your bag 🎒`, 'good', 3500);
      if (state.tutorial < 3) { state.tutorial = 3; setTimeout(() => toast('Head home and open your bag 🎒 to place pots and tiles. Tap a pot to plant!', '', 6000), 3800); }
      refresh();
    };
    step();
  },
  resetAll() {
    resetGame();
    location.reload();
  },
};
connectUI(api);

function afterHarvestHint() {
  if (state.tutorial === 1) {
    state.tutorial = 2;
    setTimeout(() => toast('Now you can sell it at <b>Yo Market</b> (down the path), bake in the 🧁 kitchen, or make 🌸 perfume. Or keep it!', '', 6500), 1500);
  }
}

function potPos(pot) { return cellCenter(pot.c, pot.r); }

function tryPlace(key, c, r) {
  const prod = productByKey(key);
  if (!inGarden(c, r)) { sfx.wrong(); return false; }
  let ok = false;
  if (prod.type === 'pot') ok = !!placePot(key, c, r);
  else if (prod.type === 'tile') ok = placeTile(key, c, r);
  if (ok) { sfx.drop(); refresh(); } else sfx.wrong();
  return ok;
}

function placeBar() {
  const el = $('place');
  if (mode === 'place') {
    const p = productByKey(placing.key);
    const n = state.bag[placing.key] || 0;
    if (!n) { endPlace(); return; }
    el.innerHTML = `<span>Tap a square for your <b>${esc(p.name.toLowerCase())}</b> (×${n})</span><button id="placeDone">Done</button>`;
  } else if (mode === 'move') {
    el.innerHTML = '<span>Tap an empty square to move the pot there</span><button id="placeDone">Cancel</button>';
  }
  el.classList.remove('hidden');
  $('placeDone').addEventListener('click', () => { sfx.tap(); endPlace(); });
}
function endPlace() {
  placing = null;
  mode = 'play';
  $('place').classList.add('hidden');
  garden.showGhost(null);
}

// ── Little effects ─────────────────────────────────────────────────────────

const fx = [];
const emojiTex = new Map();
function emojiSprite(e) {
  if (!emojiTex.has(e)) emojiTex.set(e, canvasTex(96, 96, (ctx) => { ctx.font = '72px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 48, 54); }));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex.get(e), transparent: true }));
  s.scale.set(0.45, 0.45, 1);
  return s;
}
function popEmojis(at, e, n) {
  for (let i = 0; i < Math.min(n, 8); i++) {
    const s = emojiSprite(e);
    s.position.copy(at).add(new THREE.Vector3(0, 0.6, 0));
    scene.add(s);
    fx.push({ obj: s, v: new THREE.Vector3((Math.random() - 0.5) * 2, 3 + Math.random() * 2, (Math.random() - 0.5) * 2), life: 1.4 });
  }
}
const dropGeo = new THREE.SphereGeometry(0.035, 6, 5);
const dropMat = new THREE.MeshBasicMaterial({ color: '#6ac0ff' });
function splash(at) {
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(dropGeo, dropMat);
    m.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4));
    scene.add(m);
    fx.push({ obj: m, v: new THREE.Vector3((Math.random() - 0.5) * 0.6, -0.5 - Math.random(), (Math.random() - 0.5) * 0.6), life: 0.9, delay: i * 0.05 });
  }
}
function updateFx(dt) {
  for (const f of fx) {
    if (f.delay > 0) { f.delay -= dt; f.obj.visible = false; continue; }
    f.obj.visible = true;
    f.life -= dt;
    f.v.y -= 7 * dt;
    f.obj.position.addScaledVector(f.v, dt);
    if (f.obj.isSprite) f.obj.material.opacity = Math.min(1, f.life * 2);
    if (f.life <= 0) scene.remove(f.obj);
  }
  for (let i = fx.length - 1; i >= 0; i--) if (fx[i].life <= 0) fx.splice(i, 1);
}

// ── Walking somewhere, then doing something ────────────────────────────────

function walkTo(p, then) {
  const d = Math.hypot(p.x - player.root.position.x, p.z - player.root.position.z);
  if (d < 1.4) { facePoint(p); then && then(); return; }
  auto = { x: p.x, z: p.z, then, t: 0, stop: then ? 1.1 : 0.2 };
}
function facePoint(p) {
  player.root.rotation.y = Math.atan2(p.x - player.root.position.x, p.z - player.root.position.z);
}

// ── Interactables ──────────────────────────────────────────────────────────

let current = null;
function interactables() {
  const px = player.root.position.x, pz = player.root.position.z;
  const list = [];
  const near = (s, r) => Math.hypot(px - s.x, pz - s.z) < r;
  const inside = world.inMarket(px, pz);
  if (inside) {
    if (!market.pushing && near(SPOTS.trolleyBay, 2.2)) list.push({ label: 'Take a trolley 🛒', d: 0, act: takeTrolley });
    if (market.pushing && !market.items.length && near(SPOTS.trolleyBay, 2.2)) list.push({ label: 'Put the trolley back', d: 0.1, act: () => { market.parkTrolley(); player.setPose('idle'); sfx.drop(); hud(); } });
    if (near(SPOTS.checkout, 2.4)) list.push({ label: market.items.length ? `Pay ${fmtMoney(market.total)} 🧾` : 'Talk to Kiki', d: 0, act: () => market.items.length ? trolleyModal(true) : (kiki.p.setPose('wave'), setTimeout(() => kiki.p.setPose('idle'), 1500), toast('Kiki: “Hi! Fill a trolley and bring it here to pay!”')) });
    if (near(SPOTS.sell, 2.4)) list.push({ label: 'Sell to Mr Bloom 💰', d: 0, act: sellModal });
    const sh = market.shelfNear(px, pz);
    if (sh) list.push({ label: `Look at the shelf: ${['Potting Mix', 'Pots', 'Floor Tiles', 'Flowers', 'Fruits'][sh.ai]}`, d: 0.5, act: () => startLook(sh) });
  } else {
    if (near(SPOTS.kitchen, 2.6)) list.push({ label: 'Bake and cook 🧁', d: 0, act: () => { facePoint(new THREE.Vector3(SPOTS.kitchen.x, 0, SPOTS.kitchen.z - 2)); kitchenModal(api); } });
    if (near(SPOTS.perfume, 2.6)) list.push({ label: 'Make perfume 🌸', d: 0, act: () => { facePoint(new THREE.Vector3(SPOTS.perfume.x, 0, SPOTS.perfume.z - 2)); perfumeModal(api); } });
    if (near(SPOTS.dig, 2.6) || near(garden.digby.root.position, 2.0)) list.push({ label: 'Ask Digby to dig ⛏️', d: 0, act: digModal });
  }
  return list;
}

function takeTrolley() {
  market.pushing = true;
  sfx.pick();
  if (state.tutorial < 3) toast('Walk up to a shelf and press <kbd>E</kbd> (or tap the shelf) to look at it.', '', 4500);
  hud();
}

// ── Looking at a shelf ─────────────────────────────────────────────────────

function startLook(sh) {
  market.startLook(sh.ai, sh.side, sh.x);
  mode = 'look';
  player.root.visible = false;
  panel.close();
  $('shelfbar').classList.remove('hidden');
  $('prompt').classList.add('hidden');
  if (!market.pushing && state.tutorial < 3) toast('You need a trolley to buy things. They’re by the door.', '', 3500);
}
function stopLook() {
  if (mode !== 'look') return;
  market.stopLook();
  mode = 'play';
  player.root.visible = true;
  $('shelfbar').classList.add('hidden');
  productCard(null);
}
$('shelfLeft').addEventListener('click', () => { sfx.tap(); market.slide(-2); productCard(null); });
$('shelfRight').addEventListener('click', () => { sfx.tap(); market.slide(2); productCard(null); });
$('shelfFlip').addEventListener('click', () => { sfx.tap(); market.flip(); productCard(null); });
$('shelfBack').addEventListener('click', () => { sfx.tap(); stopLook(); });

function addToTrolley(key) {
  if (!market.pushing) { sfx.wrong(); return; }
  sfx.pick();
  market.flyToTrolley(key, () => { market.addItem(key); sfx.drop(); hud(); });
  const p = productByKey(key);
  toast(`🛒 ${esc(p.name)}: ${fmtMoney(p.price)}`, '', 1300);
}

// ── HUD ────────────────────────────────────────────────────────────────────

let shownMoney = state.money;
function hud() {
  $('money').textContent = Math.round(state.money).toLocaleString();
  const tp = $('trolleyPill');
  if (market.pushing || market.items.length) {
    tp.classList.remove('hidden');
    $('trolleyCount').textContent = market.items.length;
    $('trolleyTotal').textContent = fmtMoney(market.total);
  } else tp.classList.add('hidden');
  // next thing to be ready
  let best = null;
  for (const pot of state.pots) for (const pl of pot.plants) {
    if (pl.g >= 1) { best = { ready: true, pl }; break; }
  }
  if (!best) {
    let soonest = Infinity, which = null;
    for (const pot of state.pots) for (const pl of pot.plants) {
      const def = PLANTS[pl.type];
      const left = (1 - pl.g) * (pl.harvests && def.regrow ? def.regrow : def.hours) * 3600;
      if (left < soonest) { soonest = left; which = pl; }
    }
    if (which) best = { ready: false, pl: which, left: soonest };
  }
  const nr = $('nextReady');
  if (best) {
    nr.classList.remove('hidden');
    const def = PLANTS[best.pl.type];
    nr.innerHTML = best.ready ? `${def.emoji} <b>Ready to pick!</b>` : `${def.emoji} next ready in <b>${fmtTime(best.left)}</b>`;
  } else nr.classList.add('hidden');
  const dry = state.pots.some((p) => p.plants.length && p.wetUntil < Date.now() && p.plants.some((pl) => pl.g < 1));
  $('btnBag').classList.toggle('dot', Object.keys(state.bag).some((k) => k.startsWith('pot:') || k.startsWith('tile:')));
  void dry;
}
$('trolleyPill').addEventListener('click', () => { sfx.tap(); const nearCheckout = Math.hypot(player.root.position.x - SPOTS.checkout.x, player.root.position.z - SPOTS.checkout.z) < 2.6; trolleyModal(nearCheckout); });
$('btnBag').addEventListener('click', () => { sfx.tap(); bagModal(); });
$('btnBook').addEventListener('click', () => { sfx.tap(); bookModal(); });
$('btnHelp').addEventListener('click', () => { sfx.tap(); helpModal(); });
$('btnSound').addEventListener('click', toggleSound);
function toggleSound() {
  state.sound = state.sound === false;
  setSound(state.sound);
  $('btnSound').textContent = state.sound ? '🔊' : '🔇';
  save();
}
$('prompt').addEventListener('click', () => { if (current) { sfx.tap(); current.act(); } });

function escape() {
  if (creator.isOpen) return;
  if (modal.isOpen) { modal.close(); return; }
  if (panel.isOpen) { panel.close(); return; }
  if (mode === 'look') { stopLook(); return; }
  if (mode === 'place' || mode === 'move') { endPlace(); return; }
}

// labels over people
const labelEls = new Map();
function updateLabels() {
  const live = new Set();
  const list = npcs.filter((n) => n.label).concat([digbyLabel]);
  for (const n of list) {
    const p = n.p.root.position;
    const d = p.distanceTo(player.root.position);
    if (mode !== 'play' || d > 9) continue;
    const v = p.clone().add(new THREE.Vector3(0, 1.75, 0)).project(camera);
    if (v.z > 1) continue;
    let el = labelEls.get(n);
    if (!el) { el = document.createElement('div'); el.className = 'wlabel'; el.textContent = n.label; $('labels').appendChild(el); labelEls.set(n, el); }
    el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
    live.add(n);
  }
  for (const [n, el] of labelEls) el.style.display = live.has(n) ? '' : 'none';
}

// ── Taps ───────────────────────────────────────────────────────────────────

function handleTap(t) {
  unlock();
  const ray = rayFrom(t.x, t.y);
  if (mode === 'look') {
    const key = market.pickProduct(ray);
    if (key) {
      sfx.tap();
      market.selected = key;
      market.setHover(null);
      market.setHover(key);
      productCard(key, market.pushing, (k) => addToTrolley(k));
    } else productCard(null);
    return;
  }
  if (mode === 'place' || mode === 'move') {
    const hit = ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
    if (!hit) return;
    const { c, r } = cellAt(hit.x, hit.z);
    if (mode === 'place') { tryPlace(placing.key, c, r); placeBar(); }
    else if (placing.pot) {
      if (movePot(placing.pot, c, r)) { sfx.drop(); refresh(); endPlace(); } else sfx.wrong();
    }
    return;
  }
  if (mode !== 'play') return;
  // pots and plants
  const g = garden.pick(ray);
  if (g) {
    sfx.tap();
    const pot = potById(g.potId);
    if (g.plantId != null) { const pp = plantById(g.plantId); if (pp) plantPanel(pp.pot, pp.plant); }
    else if (pot && pot.plants.length === 1) plantPanel(pot, pot.plants[0]);
    else if (pot) potPanel(pot);
    return;
  }
  // shelves in the market
  if (world.inMarket(player.root.position.x, player.root.position.z)) {
    const key = market.pickProduct(ray);
    if (key) {
      const e = market.products.find((p) => p.key === key);
      const d = Math.hypot(e.x - player.root.position.x, e.zf - player.root.position.z);
      if (d < 6) {
        startLook({ ai: e.ai, side: e.side, x: e.x });
        market.selected = key;
        market.setHover(key);
        productCard(key, market.pushing, (k) => addToTrolley(k));
        return;
      }
    }
  }
  // people
  for (const n of [kiki, bloom]) {
    const hits = ray.intersectObject(n.p.root, true);
    if (hits.length) { walkTo(n === kiki ? SPOTS.checkout : SPOTS.sell, () => (n === kiki ? (market.items.length ? trolleyModal(true) : toast('Kiki: “Bring your trolley here to pay!”')) : sellModal())); return; }
  }
  if (ray.intersectObject(garden.digby.root, true).length) { walkTo(garden.digby.root.position, digModal); return; }
  // the ground
  const hit = ray.ray.intersectPlane(groundPlane, new THREE.Vector3());
  if (!hit) return;
  const { c, r } = cellAt(hit.x, hit.z);
  if (inGarden(c, r) && !potAt(c, r)) {
    const hasStuff = Object.keys(state.bag).some((k) => k.startsWith('pot:') || k.startsWith('tile:'));
    if (hasStuff || state.tiles[`${c},${r}`]) { sfx.tap(); cellPanel(c, r); }
  }
}

// ── Moving ─────────────────────────────────────────────────────────────────

const doorWarn = { t: 0 };
let lastStep = 0;
function movePlayer(dt) {
  const pos = player.root.position;
  let mx = 0, mz = 0;
  const mv = input.move();
  if (Math.abs(mv.x) + Math.abs(mv.y) > 0.05) {
    auto = null;
    const fx2 = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    mx = fx2 * mv.y + rx * mv.x;
    mz = fz * mv.y + rz * mv.x;
  } else if (auto) {
    const dx = auto.x - pos.x, dz = auto.z - pos.z;
    const d = Math.hypot(dx, dz);
    auto.t += dt;
    if (d < auto.stop || auto.t > 8) {
      const then = auto.then;
      const at = new THREE.Vector3(auto.x, 0, auto.z);
      auto = null;
      if (then) { facePoint(at); then(); }
    } else { mx = dx / d; mz = dz / d; }
  }
  const len = Math.hypot(mx, mz);
  const speed = (market.pushing ? 3.6 : 4.6) * Math.min(1, len);
  const before = pos.clone();
  if (len > 0.01) {
    pos.x += (mx / len) * speed * dt;
    pos.z += (mz / len) * speed * dt;
    player.root.rotation.y = dampAngle(player.root.rotation.y, Math.atan2(mx, mz), 12, dt);
  }
  world.resolve(pos, 0.32);
  // the trolley bumps into things too
  if (market.pushing && mode === 'play') {
    const ry = player.root.rotation.y;
    const tp = new THREE.Vector3(pos.x + Math.sin(ry) * 0.95, 0, pos.z + Math.cos(ry) * 0.95);
    const t0 = tp.clone();
    world.resolve(tp, 0.38);
    pos.x += tp.x - t0.x;
    pos.z += tp.z - t0.z;
    // no sneaking out with unpaid shopping
    const M = MARKET;
    if (market.items.length && before.x >= M.x0 + 0.2 && (pos.x < M.x0 + 0.9 || tp.x < M.x0 + 0.3) && Math.abs(pos.z) < M.door + 0.5) {
      pos.x = Math.max(pos.x, M.x0 + 0.9);
      if (performance.now() - doorWarn.t > 2500) { doorWarn.t = performance.now(); sfx.wrong(); toast('Pay at the checkout first! 🧾', 'bad'); }
    }
  }
  // leaving the market puts the trolley back
  if (market.pushing && !market.items.length && pos.x < MARKET.x0 - 0.4) { market.parkTrolley(); toast('You leave the trolley at the door.', '', 1800); hud(); }
  const moved = Math.hypot(pos.x - before.x, pos.z - before.z) / Math.max(dt, 1e-4);
  if (performance.now() > poseUntil) player.setPose(market.pushing ? 'push' : 'idle');
  player.update(dt, moved);
  if (moved > 0.5 && performance.now() - lastStep > 330) { lastStep = performance.now(); }
}

function updateNpcs(dt, t) {
  for (const n of [kiki, bloom]) {
    // face the player when they come close
    const d = n.p.root.position.distanceTo(player.root.position);
    const want = d < 5 ? Math.atan2(player.root.position.x - n.p.root.position.x, player.root.position.z - n.p.root.position.z) : n.home.ry;
    n.p.root.rotation.y = dampAngle(n.p.root.rotation.y, want, 4, dt);
    n.p.update(dt, 0);
  }
  for (const n of shoppers) {
    const P = n.p.root.position;
    if (n.wait > 0) { n.wait -= dt; n.p.update(dt, 0); continue; }
    const [tx, tz] = n.path[n.at];
    const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz);
    if (d < 0.2) { n.at = (n.at + 1) % n.path.length; if (Math.random() < 0.5) n.wait = 1 + Math.random() * 2.5; n.p.update(dt, 0); continue; }
    const sp = 1.3;
    // step aside for the player
    const pd = Math.hypot(player.root.position.x - P.x, player.root.position.z - P.z);
    if (pd < 0.9) { n.p.update(dt, 0); continue; }
    P.x += (dx / d) * sp * dt;
    P.z += (dz / d) * sp * dt;
    n.p.root.rotation.y = dampAngle(n.p.root.rotation.y, Math.atan2(dx, dz), 8, dt);
    n.p.update(dt, sp);
  }
  void t;
}

// ── Camera ─────────────────────────────────────────────────────────────────

const _tmp = new THREE.Vector3();
function updateCamera(dt) {
  const look = input.consumeLook();
  const inside = world.inMarket(player.root.position.x, player.root.position.z);
  if (mode === 'creator') {
    player.root.rotation.y += (creator.spinDir || 0) * dt * 2.5 + look.x * 0.012;
    const p = player.root.position;
    const t = _tmp.set(p.x, 0.78, p.z);
    const ang = Math.PI * 0.12;
    const cd = innerWidth > 760 ? 2.3 : 4.4;   // phones: step back so all of you fits above the options
    const want = new THREE.Vector3(p.x + Math.sin(ang) * cd, 1.05, p.z + Math.cos(ang) * cd);
    cam.pos.lerp(want, 1 - Math.exp(-6 * dt));
    cam.target.lerp(t, 1 - Math.exp(-6 * dt));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
    const wide = innerWidth > 760;
    camera.setViewOffset(innerWidth, innerHeight, wide ? Math.min(210, innerWidth * 0.22) : 0, wide ? 0 : innerHeight * 0.28, innerWidth, innerHeight);
    return;
  }
  if (mode === 'look' && market.look) {
    const L = market.lookCamera();
    cam.pos.lerp(L.pos, 1 - Math.exp(-7 * dt));
    cam.target.lerp(L.target, 1 - Math.exp(-7 * dt));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
    return;
  }
  if (mode === 'place' || mode === 'move') {
    const w = state.cols * CELL, d = state.rows * CELL;
    const t = _tmp.set(GX0 + w / 2, 0, GZ0 + d / 2);
    const span = Math.max(w, d * 1.3) * 0.95 + 3;
    const want = new THREE.Vector3(t.x + 0, span * 1.05, t.z + span * 0.75);
    cam.pos.lerp(want, 1 - Math.exp(-5 * dt));
    cam.target.lerp(t, 1 - Math.exp(-5 * dt));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.target);
    return;
  }
  cam.yaw -= look.x * 0.006;
  cam.pitch = clamp(cam.pitch + look.y * 0.004, inside ? 0.6 : 0.15, 1.25);
  cam.dist = clamp(9 * input.zoom, 3.2, inside ? 7.5 : 22);
  if (inside && input.zoom * 9 > 7.5) input.zoom = 7.5 / 9;
  const p = player.root.position;
  const tgt = _tmp.set(p.x, 1.05, p.z);
  cam.target.x = damp(cam.target.x, tgt.x, 10, dt);
  cam.target.y = damp(cam.target.y, tgt.y, 10, dt);
  cam.target.z = damp(cam.target.z, tgt.z, 10, dt);
  const off = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(cam.dist);
  const want = cam.target.clone().add(off);
  cam.pos.lerp(want, 1 - Math.exp(-12 * dt));
  camera.position.copy(cam.pos);
  camera.lookAt(cam.target);
}

function updateMarketView(dt) {
  const p = player.root.position;
  const inside = world.inMarket(p.x, p.z) || mode === 'look';
  world.roof.visible = !inside;
  // fade walls between the camera and you
  const from = cam.target.clone();
  const dir = camera.position.clone().sub(from);
  const len = dir.length();
  raycaster.set(from, dir.normalize());
  raycaster.far = len;
  const hits = new Set(raycaster.intersectObjects(world.walls, false).map((h) => h.object));
  raycaster.far = Infinity;
  for (const w of world.walls) {
    const want = hits.has(w) && mode !== 'look' ? 0.18 : 1;
    w.material.opacity = damp(w.material.opacity, want, 10, dt);
    w.material.depthWrite = w.material.opacity > 0.9;
  }
  // hanging aisle signs fade too when they block your view
  const signHits = new Set(raycaster.intersectObjects(world.aisleSigns, true).filter((h) => h.distance < len).map((h) => h.object.parent));
  for (const s of world.aisleSigns) {
    s.visible = inside;
    const mat = s.userData.mat;
    mat.opacity = damp(mat.opacity, signHits.has(s) && mode !== 'look' ? 0.15 : 1, 10, dt);
  }
}

// ── Main loop ──────────────────────────────────────────────────────────────

let last = performance.now();
let maxDt = 0.05;     // raised from the console when testing in a background tab
let tickAt = 0;
let ovenTold = false;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(maxDt, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  for (const tp of input.consumeTaps()) if (!modal.isOpen) handleTap(tp);
  const act = input.consumeAction();

  if (document.body.dataset.mode !== mode) document.body.dataset.mode = mode;
  if (mode === 'play') {
    if (!modal.isOpen) movePlayer(dt);
    else player.update(dt, 0);
    const list = modal.isOpen ? [] : interactables();
    current = list.sort((a, b) => a.d - b.d)[0] || null;
    const pr = $('prompt');
    if (current) {
      pr.classList.remove('hidden');
      pr.querySelector('span').textContent = current.label;
      $('tAct').classList.remove('hidden');
      if (act) { sfx.tap(); current.act(); }
    } else { pr.classList.add('hidden'); $('tAct').classList.add('hidden'); }
  } else {
    $('prompt').classList.add('hidden');
    $('tAct').classList.add('hidden');
    player.update(dt, 0);
    if (mode === 'look' && act) stopLook();
  }

  // hover in look / place mode (mouse)
  if (input.pointer.inside && !document.body.classList.contains('touch')) {
    if (mode === 'look') market.setHover(market.pickProduct(rayFrom(input.pointer.x, input.pointer.y)) || market.selected);
    if (mode === 'place' || mode === 'move') {
      const hit = rayFrom(input.pointer.x, input.pointer.y).ray.intersectPlane(groundPlane, new THREE.Vector3());
      if (hit) {
        const { c, r } = cellAt(hit.x, hit.z);
        const okCell = inGarden(c, r) && (mode === 'move' || productByKey(placing.key).type === 'tile' || !potAt(c, r)) && !(mode === 'move' && potAt(c, r));
        garden.showGhost(inGarden(c, r) ? c : null, r, okCell);
      }
    }
  }

  updateNpcs(dt, t);
  market.update(dt, { x: player.root.position.x, z: player.root.position.z, ry: player.root.rotation.y }, t);
  garden.animate(dt, t);
  updateFx(dt);
  updateCamera(dt);
  if (mode !== 'creator') camera.clearViewOffset();
  updateMarketView(dt);
  updateLabels();
  clouds.position.x = Math.sin(t * 0.01) * 10;

  // the sun follows you so shadows stay sharp nearby
  const pp = mode === 'look' && market.look ? market.lookCamera().target : player.root.position;
  sun.position.set(pp.x + 14, 24, pp.z + 10);
  sun.target.position.set(pp.x, 0, pp.z);

  // growing, once a second
  if (now > tickAt) {
    tickAt = now + 1000;
    tick();
    if (finishDig()) { sfx.yay(); toast(`⛏️ Digby dug your garden bigger! It’s now ${state.cols} × ${state.rows}.`, 'good', 4000); }
    if (ovenDone() && !ovenTold && !modal.isOpen) { ovenTold = true; sfx.ding(); toast('🔥 Your baking is ready! Take it out in the kitchen.', 'good', 4000); }
    if (!state.oven) ovenTold = false;
    refresh();
    save();
  }
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { tick(); save(true); } else { tick(); refresh(); } });
addEventListener('pagehide', () => { tick(); save(true); });

// ── Start ──────────────────────────────────────────────────────────────────

const away = (Date.now() - state.lastTick) / 1000;
const report = tick();
refresh();

function titleStats() {
  if (!state.started) return '';
  const plants = state.pots.reduce((s, p) => s + p.plants.length, 0);
  return `<span class="chip">🌱 ${plants} growing</span><span class="chip">💰 ${fmtMoney(state.money)}</span><span class="chip">🟫 ${state.cols} × ${state.rows} garden</span>`;
}
$('titleStats').innerHTML = titleStats();
$('btnPlay').textContent = state.started ? 'Back to the garden' : 'Play';
$('title').classList.remove('hidden');
$('btnPlay').addEventListener('click', () => {
  unlock();
  sfx.yay();
  $('title').classList.add('hidden');
  if (!state.started) { openCreator(); return; }
  mode = 'play';
  facingGarden();
  $('hud').classList.remove('hidden');
  if (away > 300) awayModal(report, away);
});
requestAnimationFrame(frame);

// for testing from the console
window.YG = {
  state, scene, camera, player, market, garden, world, tick, refresh, api,
  grow(hours) {
    const ms = hours * 3600e3;
    const now = Date.now();
    for (const pot of state.pots) if (pot.plants.length) pot.wetUntil = Math.max(pot.wetUntil, now);
    state.lastTick -= ms;
    for (const pot of state.pots) if (pot.wetUntil >= now) pot.wetUntil = now + 1000 * 3600 * 6;
    tick();
    refresh();
  },
  get mode() { return mode; },
  set maxDt(v) { maxDt = v; },
  setMode(m) { mode = m; },
  teleport(x, z) { player.root.position.set(x, 0, z); cam.target.set(x, 1, z); },
  quality,
};
