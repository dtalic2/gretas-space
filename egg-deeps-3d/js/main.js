// Egg Deeps: boot, the loop, and what happens when you steal, get caught,
// hatch, buy, open a gate or ride the lift.

import * as THREE from '../vendor/three.module.js';
import { REALMS, NESTS, RARITIES, BY_ID, rollCreature, earnOf, GATE_QUESTIONS, WORLDS, PER_WORLD, worldOf, localOf } from './data.js';
import { state, load, save, reset, income, offlineEarnings, addCoins, upgradeCost, gateCost, carryMax, addCreature, runSpeed } from './save.js';
import { Hollow, HOLLOW } from './hollow.js';
import { Player, FollowCam, OUTFITS } from './player.js';
import { Giant } from './giant.js';
import { buildEgg, shellGeometries, eggMaterial, crackTexture } from './eggs.js';
import { makeCreature, animateCreature } from './creature.js';
import { Pets } from './pets.js';
import { FX } from './fx.js';
import { UI, fmt } from './ui.js';
import { Input } from './input.js';
import { sfx, unlockAudio, setMuted, setMusic, musicTick, setMusicDepth } from './audio.js';
import { glowUniforms, toon, clamp, lerp, damp } from './toon.js';

// ── Renderer, scene, lights ────────────────────────────────────────────────

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
glowUniforms.pixel.value = DPR;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#a6d8ff', 40, 340);
scene.background = new THREE.Color('#a6d8ff');
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2400);

const hemi = new THREE.HemisphereLight('#ffffff', '#88a070', 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d2', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const SH = 34;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 160 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ── The world and everyone in it ───────────────────────────────────────────

load();
const offline = offlineEarnings();
const world = new Hollow(scene);
world.setUnlocked(state.unlocked);
const startRealm = () => Math.min(state.realm || 0, state.unlocked);
const player = new Player(scene);
const cam = new FollowCam(camera);
const fx = new FX(scene);
const pets = new Pets(scene);
const ui = new UI();

// Giants and their nests' eggs, made a world at a time as you get there.
const giants = [];
const nests = [];
const actorsBuilt = new Set();
function buildActors(w) {
  if (actorsBuilt.has(w)) return;
  actorsBuilt.add(w);
  world.L.filter((l) => l.world === w).forEach((l) => {
    const realm = REALMS[l.index];
    l.nests.forEach((ns) => {
      const info = NESTS[ns.k];
      const hard = l.local + w * 2;
      const speed = (4.9 + hard * 0.42) * info.speed;
      const g = new Giant(realm.giant, ns, l.index, l, info.hear, speed, info.scale);
      scene.add(g.model);
      giants.push(g);
      ns.realm = l.index;
      ns.info = info;
      ns.giant = g;
      ns.has = true;
      ns.refillAt = 0;
      ns.egg = makeNestEgg(l.index, ns);
      nests.push(ns);
    });
  });
}

// Show one world: its scenery, its giants, and the explorer dressed for it.
let curWorld = -1;
function enterWorld(w) {
  world.setWorld(w);
  buildActors(w);
  curWorld = w;
  player.setDiving(w === 1);
  for (const ns of nests) if (ns.egg) ns.egg.visible = worldOf(ns.realm) === w;
}

function makeNestEgg(realmIndex, ns) {
  const e = buildEgg(realmIndex, { golden: ns.info.golden });
  e.scale.setScalar(0.72);
  e.position.set(ns.x, ns.y + 0.22, ns.z);
  e.rotation.y = Math.random() * Math.PI * 2;
  scene.add(e);
  return e;
}

const L = (i) => world.L[i];
enterWorld(worldOf(startRealm()));
const campY = (i) => world.islandHeight(L(i), L(i).camp.x, L(i).camp.z);

// ── Input ──────────────────────────────────────────────────────────────────

let mode = 'title';
const input = new Input(canvas, {
  key(e) {
    if (mode === 'title') return false;
    if (e.code === 'Escape') {
      if (ui.quizOpen) return false;
      if (ui.modalOpen) { ui.closeModal(); return true; }
      if (mode === 'play') { openSettings(); return true; }
    }
    if (ui.modalOpen || ui.quizOpen) return false;
    if (e.code === 'KeyB' && mode === 'play') { openBook(); return true; }
    if (e.code === 'KeyM') { toggleMute(); return true; }
    if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && mode === 'hatch' && hatch && hatch.canSkip) { hatch.skip = true; return true; }
    return false;
  },
  touch() { document.body.classList.add('touch'); },
});
canvas.addEventListener('pointerdown', () => { unlockAudio(); if (mode === 'hatch' && hatch && hatch.canSkip) hatch.skip = true; });
addEventListener('keydown', () => unlockAudio(), { once: true });

document.getElementById('btnDex').onclick = () => mode === 'play' && openBook();
document.getElementById('btnSettings').onclick = () => mode === 'play' && openSettings();
document.getElementById('btnSound').onclick = () => toggleMute();
function toggleMute() {
  state.muted = !state.muted;
  setMuted(state.muted);
  document.getElementById('btnSound').textContent = state.muted ? '🔇' : '🔊';
  save();
}
setMuted(state.muted);
setMusic(state.music);
document.getElementById('btnSound').textContent = state.muted ? '🔇' : '🔊';

ui.onModalClose = () => { if (mode === 'modal') mode = 'play'; save(); };
ui.onGaugeClick = (i) => {
  if (mode !== 'play') return;
  if (i > state.unlocked) { ui.toast(`🔒 ${REALMS[i].name} is behind a Deep Gate further up.`); sfx.deny(); return; }
  if (worldOf(i) !== curWorld) return;
  openLift();
};

// ── Starting and travelling ────────────────────────────────────────────────

function spawnAt(i) {
  if (worldOf(i) !== curWorld) enterWorld(worldOf(i));
  const l = L(i);
  const y = campY(i);
  const yaw = Math.atan2(l.fwd.x, l.fwd.z);
  player.place(l.camp.x - l.fwd.x * 1.5 + l.side.x * 1.6, y, l.camp.z - l.fwd.z * 1.5 + l.side.z * 1.6, yaw);
  player.realm = i;
  player.depth = i;
  cam.snap(player);
  pets.teleport(player);
  lastIsland = i;
  ui.setRealm(i);
  setMusicDepth(i);
}

function startGame() {
  mode = 'play';
  unlockAudio();
  if (!state.started) {
    state.started = true;
    state.coins = Math.max(state.coins, 0);
  }
  ui.showHUD(true);
  setTimeout(() => document.getElementById('help').classList.add('gone'), 14000);
  pets.refresh(player);
  spawnAt(startRealm());
  ui.banner(player.realm, false);
  if (offline > 0) {
    addCoins(offline);
    ui.toast(`While you were away your creatures earned <span class="coin"></span><b>${fmt(offline)}</b>`, 'gold', 4200);
  }
  if (!state.hatched) {
    setTimeout(() => ui.toast('Sneak up to the <b>Mossy Nest</b>. Hold <kbd>Shift</kbd> to tiptoe.', '', 5200), 1200);
  }
  save();
}

let traveling = false;
async function travelTo(i) {
  if (traveling) return;
  traveling = true;
  ui.closeModal();
  mode = 'travel';
  sfx.whoosh();
  const newWorld = worldOf(i) !== curWorld;
  ui.fade(true, newWorld);
  await wait(newWorld ? 900 : 450);
  state.realm = i;
  spawnAt(i);
  const first = !state.visited.includes(i);
  if (first) { state.visited.push(i); sfx.depth(); }
  if (newWorld && first && localOf(i) === 0) ui.worldBanner(worldOf(i));
  else ui.banner(i, first);
  await wait(150);
  ui.fade(false);
  mode = 'play';
  traveling = false;
  save();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ── What E does ────────────────────────────────────────────────────────────

function nearest() {
  const p = player.pos;
  const i = player.realm;
  if (i == null) return null;
  const l = L(i);
  const d = (o) => Math.hypot(p.x - o.x, p.z - o.z);
  if (d(l.hatch) < 2.9) return { kind: 'hatch' };
  for (const ns of l.nests) {
    if (d(ns) < 2.6) return { kind: 'nest', ns };
  }
  if (d(l.shop) < 2.6) return { kind: 'shop' };
  if (d(l.lift) < 2.3) return { kind: 'lift' };
  if (l.gateObj && !l.gateObj.open && d(l.gate) < 5.2) return { kind: 'gate', i };
  if (l.portalObj && d(l.portal) < 5.5) return { kind: 'portal', i };
  return null;
}

function promptFor(n) {
  if (!n) return null;
  if (n.kind === 'hatch') return player.carry.length ? 'Hatch your egg' : 'The hatching stone: bring an egg here';
  if (n.kind === 'nest') {
    if (!n.ns.has) return `${n.ns.info.name}: empty for now`;
    if (player.carry.length >= carryMax()) return 'Your arms are full: hatch first';
    return `Steal the egg from the ${n.ns.info.name}`;
  }
  if (n.kind === 'shop') return 'Upgrades';
  if (n.kind === 'lift') return 'Lift Stone: travel between realms';
  if (n.kind === 'gate') return `Open the Deep Gate (<span class="coin"></span>${fmt(gateCost(n.i))})`;
  if (n.kind === 'portal') {
    if (!L(n.i).portalObj.open) return `Open the World Portal (<span class="coin"></span>${fmt(gateCost(n.i))})`;
    return player.carry.length ? 'Hatch your egg before you dive' : '🌊 Dive into the Sunken Deep';
  }
  return null;
}

function act() {
  const n = nearest();
  if (!n) return;
  if (n.kind === 'hatch') {
    if (player.carry.length) startHatch();
    else { ui.toast('Steal an egg from a nest and bring it back here to hatch it.'); sfx.deny(); }
  } else if (n.kind === 'nest') {
    if (n.ns.has && player.carry.length < carryMax()) steal(n.ns);
    else sfx.deny();
  } else if (n.kind === 'shop') openShop();
  else if (n.kind === 'lift') openLift();
  else if (n.kind === 'gate') openGate(n.i);
  else if (n.kind === 'portal') {
    if (!L(n.i).portalObj.open) openGate(n.i);
    else if (player.carry.length) { ui.toast('Hatch the egg you are carrying first: it belongs up here.'); sfx.deny(); }
    else diveThroughPortal();
  }
}

function diveThroughPortal() {
  if (traveling) return;
  sfx.portal();
  fx.burst(new THREE.Vector3(L(8).portal.x, player.pos.y + 3.5, L(8).portal.z), '#5ae0ff', 50);
  travelTo(PER_WORLD);
}

function steal(ns) {
  ns.has = false;
  const egg = ns.egg;
  ns.egg = null;
  const roll = rollCreature(ns.realm, ns.k, state.up.luck);
  player.carry.push({ obj: egg, realm: ns.realm, nest: ns, roll });
  ns.refillAt = Infinity;
  ns.giant.alarm();
  state.stats.steals++;
  sfx.grab();
  fx.sparkle(egg.position, ns.info.golden ? '#ffd23f' : '#ffffff', 16, 3);
  if (state.stats.steals === 1) ui.toast('Got it! Now <b>run back to camp</b>: giants can\'t cross the lanterns.', '', 4200);
  else ui.toast('Run for camp!', 'warn', 1500);
}

function caught(g) {
  if (player.tossed) return;
  // The eggs go back where they came from.
  for (const c of player.carry) {
    const ns = c.nest;
    if (!ns.has) {
      ns.has = true;
      ns.egg = c.obj;
      c.obj.position.set(ns.x, ns.y + 0.22, ns.z);
      c.obj.rotation.set(0, Math.random() * 6, 0);
    } else scene.remove(c.obj);
  }
  const had = player.carry.length;
  player.carry.length = 0;
  const l = L(g.realm);
  player.tossTo(l.camp.x, campY(g.realm), l.camp.z, 1.5);
  g.state = 'lost';
  g.timer = 1.6;
  g.R.arms.forEach((a) => { a.sh.rotation.x = -2; });
  state.stats.caught++;
  sfx.caught();
  fx.dust(player.pos, 14);
  ui.toast(had ? `Bonk! The ${REALMS[g.realm].giant.name} took ${had > 1 ? 'the eggs' : 'the egg'} back and tossed you home.` : `Bonk! Tossed back to camp.`, 'warn', 3200);
  shake = 0.6;
}

// ── Hatching ───────────────────────────────────────────────────────────────

let hatch = null;

async function startHatch() {
  const c0 = player.carry.shift();
  if (!c0) return;
  const l = L(player.realm);
  const egg = c0.obj;
  const base = new THREE.Vector3(l.hatch.x, l.hatchY + 0.05, l.hatch.z);
  egg.position.copy(base);
  egg.rotation.set(0, 0, 0);
  egg.scale.setScalar(0.85);
  const creature = BY_ID[c0.roll.id];
  const R = RARITIES[creature.rarity];
  // The egg gets its own material so it can glow and crack.
  const mat = eggMaterial(c0.realm).clone();
  mat.emissiveMap = crackTexture();
  mat.emissive = new THREE.Color(R.rainbow ? '#ffffff' : R.color);
  mat.emissiveIntensity = 0;
  egg.userData.mesh.material = mat;
  const face = new THREE.Vector3(l.fwd.x, 0, l.fwd.z);
  const side = new THREE.Vector3(l.side.x, 0, l.side.z);
  hatch = { egg, base, mat, creature, roll: c0.roll, wobble: 0, crack: 0, stage: 'quiz', t: 0, l, canSkip: false, skip: false };
  mode = 'hatch';
  cam.override = {
    pos: base.clone().addScaledVector(face, 4.6).addScaledVector(side, 1.4).add(new THREE.Vector3(0, 2.2, 0)),
    look: base.clone().add(new THREE.Vector3(0, 0.7, 0)),
    k: 4,
  };
  player.model.visible = true;
  const count = R.questions;
  const ok = await ui.ask({
    title: count > 2 ? 'This egg is shaking like mad!' : count > 1 ? 'This egg is wobbling a lot!' : 'Crack the egg!',
    icon: '🥚',
    count,
    onProgress: (k) => { hatch.crack = k * 0.6; hatch.wobble = 1; sfx.wobble(); },
    onQuick: () => { addCoins(Math.ceil(5 + income() * 2)); },
  });
  if (!ok) {
    // Changed your mind: you're holding it again.
    mat.dispose();
    egg.userData.mesh.material = eggMaterial(c0.realm);
    egg.scale.setScalar(0.72);
    player.carry.unshift(c0);
    cam.override = null;
    hatch = null;
    mode = 'play';
    return;
  }
  hatch.stage = 'shake';
  hatch.t = 0;
}

function updateHatch(dt, t) {
  const h = hatch;
  if (!h) return;
  h.t += dt;
  const egg = h.egg;
  const R = RARITIES[h.creature.rarity];
  if (h.stage === 'quiz') {
    h.wobble = damp(h.wobble, 0.15, 2, dt);
    egg.rotation.z = Math.sin(t * 9) * 0.12 * h.wobble;
    egg.rotation.x = Math.cos(t * 7) * 0.06 * h.wobble;
    h.mat.emissiveIntensity = h.crack * (0.7 + Math.sin(t * 6) * 0.3);
  } else if (h.stage === 'shake') {
    const k = clamp(h.t / 1.1, 0, 1);
    egg.rotation.z = Math.sin(t * 30) * 0.22 * (0.5 + k);
    egg.position.y = h.base.y + Math.abs(Math.sin(t * 18)) * 0.1 * k;
    h.mat.emissiveIntensity = 0.6 + k * 2.2;
    if (R.rainbow) h.mat.emissive.setHSL((t * 0.8) % 1, 1, 0.6);
    if (Math.random() < dt * 20) fx.sparkle(egg.position.clone().add(new THREE.Vector3(0, 0.5, 0)), R.color, 1, 2, 0.25);
    if (h.t >= 1.1) pop();
  } else if (h.stage === 'show') {
    const m = h.model;
    const k = clamp(h.t / 0.6, 0, 1);
    const el = 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.35;
    m.scale.setScalar(m.userData.baseScale * k * el);
    animateCreature(m, t, 0, 1);
    m.rotation.y = damp(m.rotation.y, Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z), 4, dt);
    for (const piece of h.pieces) {
      piece.v.y -= 14 * dt;
      piece.m.position.addScaledVector(piece.v, dt);
      piece.m.rotation.x += piece.spin * dt;
      if (piece.m.position.y < h.base.y - 0.2) { piece.m.position.y = h.base.y - 0.2; piece.v.set(0, 0, 0); piece.spin = 0; }
    }
    if (h.t > 0.8) h.canSkip = true;
    if ((h.t > 4.2 && !h.big) || h.t > 6 || h.skip) finishHatch();
  }
}

function pop() {
  const h = hatch;
  const R = RARITIES[h.creature.rarity];
  const r = h.creature.rarity;
  const top = h.egg.position.clone().add(new THREE.Vector3(0, 0.55, 0));
  scene.remove(h.egg);
  // Shell pieces.
  const { cup, cap } = shellGeometries();
  const shellMat = eggMaterial(h.egg.userData.realm).clone();
  shellMat.side = THREE.DoubleSide;
  h.pieces = [];
  const cupM = new THREE.Mesh(cup, shellMat);
  cupM.scale.setScalar(0.85);
  cupM.position.copy(h.base);
  scene.add(cupM);
  const capM = new THREE.Mesh(cap, shellMat);
  capM.scale.setScalar(0.85);
  capM.position.copy(h.base);
  scene.add(capM);
  h.pieces.push({ m: cupM, v: new THREE.Vector3(0, 0, 0), spin: 0 }, { m: capM, v: new THREE.Vector3((Math.random() - 0.5) * 3, 7, (Math.random() - 0.5) * 3), spin: 6 });
  h.shellMat = shellMat;
  // The creature.
  const m = makeCreature(h.creature, { shiny: h.roll.shiny });
  m.userData.baseScale = m.scale.x * 1.25;
  m.scale.setScalar(0.01);
  m.position.copy(h.base).add(new THREE.Vector3(0, 0.25, 0));
  scene.add(m);
  h.model = m;
  h.stage = 'show';
  h.t = 0;
  h.big = r >= 4;
  // Fireworks, bigger for rarer.
  sfx.pop();
  sfx.hatch(r);
  if (h.roll.shiny) setTimeout(() => sfx.shiny(), 500);
  fx.burst(top, R.rainbow ? '#ffffff' : R.color, 30 + r * 14);
  fx.shell(top, REALMS[h.creature.realm].egg.base, 14);
  if (r >= 2) fx.confetti(top, 40 + r * 25, R.rainbow || r >= 5 ? undefined : [R.color, '#ffffff', '#ffe066']);
  if (h.roll.shiny) fx.sparkle(top, '#ffd23f', 40, 5, 0.5);
  const isNew = addCreature(h.creature.id, h.roll.shiny);
  addCoins(5 * earnOf(h.creature, h.roll.shiny));
  ui.reveal(h.creature, h.roll.shiny, isNew);
  shake = r >= 4 ? 0.4 : 0;
  save();
}

function finishHatch() {
  const h = hatch;
  ui.hideReveal();
  for (const p of h.pieces) scene.remove(p.m);
  h.shellMat.dispose();
  h.mat.dispose();
  scene.remove(h.model);
  pets.refresh(player);
  const key = `${h.creature.id}${h.roll.shiny ? '*' : ''}`;
  pets.placeNew(key, h.model.position);
  cam.override = null;
  hatch = null;
  mode = 'play';
  // The nest gets a new egg a little later.
  const ns = h.l.nests.find((n) => n.refillAt === Infinity && !n.has);
  if (ns) ns.refillAt = clock + 2;
  if (state.hatched === 1) setTimeout(() => ui.toast('Your creatures earn coins every second. Save up to open the <b>Deep Gate</b> at the far side!', '', 5200), 600);
}

// ── Cards ──────────────────────────────────────────────────────────────────

function openShop() {
  mode = 'modal';
  ui.shop(async (id, rerender) => {
    const cost = upgradeCost(id);
    if (cost == null || state.coins < cost) { sfx.deny(); return; }
    ui.closeModal();
    mode = 'modal';
    const ok = await ui.ask({ title: 'One answer to buy it', icon: '🛒', count: 1 });
    if (ok && state.coins >= cost) {
      state.coins -= cost;
      state.up[id]++;
      sfx.buy();
      fx.sparkle(player.pos.clone().add(new THREE.Vector3(0, 1, 0)), '#ffd23f', 20, 3);
      save();
    }
    mode = 'play';
    openShop();
  });
}

function openGate(i) {
  mode = 'modal';
  ui.gate(i, async () => {
    const cost = gateCost(i);
    if (state.coins < cost) return;
    ui.closeModal();
    mode = 'modal';
    const ok = await ui.ask({ title: i === PER_WORLD - 1 ? 'Unlock the World Portal' : 'Unlock the Deep Gate', icon: i === PER_WORLD - 1 ? '🌊' : '🔓', count: GATE_QUESTIONS });
    mode = 'play';
    if (!ok || state.coins < cost) return;
    state.coins -= cost;
    state.unlocked = Math.max(state.unlocked, i + 1);
    const g = L(i).gateObj || L(i).portalObj;
    g.setOpen(true, true);
    world.unlocked = state.unlocked;
    sfx.gate();
    if (g.portal) {
      fx.burst(new THREE.Vector3(g.x, g.y + 3.7, g.z), '#5ae0ff', 90);
      fx.confetti(new THREE.Vector3(g.x, g.y + 4, g.z), 120, ['#5ae0ff', '#ffffff', '#ffd23f']);
      ui.toast(`The <b>World Portal</b> is open! Step through it to dive into <b>🌊 the Sunken Deep</b>.`, 'gold', 5200);
    } else {
      fx.burst(new THREE.Vector3(g.x, g.y + 2.5, g.z), REALMS[i + 1].glow, 60);
      ui.toast(`The way down to <b>${REALMS[i + 1].emoji} ${REALMS[i + 1].name}</b> is open!`, 'gold', 4000);
    }
    shake = 0.3;
    save();
  });
}

function openLift() {
  mode = 'modal';
  ui.lift(player.realm, player.carry.length > 0, (i) => travelTo(i));
}

function openBook() { mode = 'modal'; ui.book(curWorld); }
function openSettings() {
  mode = 'modal';
  ui.settings({
    music: (on) => { state.music = on; setMusic(on); },
    reset: () => { reset(); location.reload(); },
  });
}

// ── Light and air that change with depth ───────────────────────────────────

const _c1 = new THREE.Color(), _c2 = new THREE.Color();
const realmCols = REALMS.map((r) => ({
  fog: new THREE.Color(r.fog), hs: new THREE.Color(r.hemiSky), hg: new THREE.Color(r.hemiGround), sun: new THREE.Color(r.sun),
}));
// d is a realm number, with fractions on the stairs between two realms.
function ambience(d) {
  d = clamp(d, 0, REALMS.length - 1);
  const a = Math.floor(d), b = Math.min(REALMS.length - 1, a + 1), f = d - a;
  const A = realmCols[a], B = realmCols[b];
  scene.fog.color.copy(A.fog).lerp(B.fog, f);
  scene.background.copy(scene.fog.color);
  hemi.color.copy(A.hs).lerp(B.hs, f);
  hemi.groundColor.copy(A.hg).lerp(B.hg, f);
  hemi.intensity = lerp(REALMS[a].hemi, REALMS[b].hemi, f);
  sun.color.copy(A.sun).lerp(B.sun, f);
  sun.intensity = lerp(REALMS[a].sunI, REALMS[b].sunI, f);
  const ld = d - worldOf(a) * PER_WORLD;
  scene.fog.near = 40 - ld * 2 - (worldOf(a) ? 10 : 0);
  scene.fog.far = 360 - ld * 14 - (worldOf(a) ? 60 : 0);
}

// ── The loop ───────────────────────────────────────────────────────────────

let clock = 0;
let lastIsland = 0;
let portalNag = false;
let shake = 0;
let saveT = 0;
let wasSafe = true;
const _v = new THREE.Vector3();
const _p = new THREE.Vector3();

function step(dt) {
  clock += dt;
  const t = clock;
  glowUniforms.time.value = t;
  world.update(t, dt);

  if (mode === 'title') {
    titleCam(t);
    fx.update(dt, camera.position, 0, t);
    for (const g of giants) g.update(dt, t, { pos: _v.set(1e5, 0, 1e5), realm: -1 }, 0, world);
    return;
  }

  const inp = input.read(dt);
  const controls = mode === 'play' && !ui.modalOpen && !ui.quizOpen;
  if (controls && inp.action) act();
  player.update(dt, inp, cam.yaw, world, controls);

  // Player sound effects.
  for (const e of player.events) {
    if (e === 'step') sfx.step(false);
    else if (e === 'stepSoft') sfx.step(true);
    else if (e === 'jump') sfx.jump();
    else if (e === 'land') { sfx.land(); fx.dust(player.pos, 6, REALMS[Math.round(clamp(player.depth, 0, REALMS.length - 1))].path); }
  }
  player.events.length = 0;

  // Giants near you think; the rest doze.
  const pd = player.depth;
  let chasing = false;
  const frozen = mode !== 'play';
  for (const g of giants) {
    const here = g.world === curWorld;
    const near = here && Math.abs(g.realm - pd) < 1.6;
    g.model.visible = here && Math.abs(g.realm - pd) < 2.6;
    if (!near) continue;
    g.update(frozen ? 0 : dt, t, player, player.noise, world);
    if (g.chasing && g.realm === player.realm) chasing = true;
    for (const e of g.events) {
      if (e === 'roar') { sfx.roar(); shake = Math.max(shake, 0.25); }
      else if (e === 'stir') sfx.stir();
      else if (e === 'stomp') {
        const d = Math.hypot(g.pos.x - player.pos.x, g.pos.z - player.pos.z);
        if (d < 22) { sfx.stomp(); shake = Math.max(shake, 0.12 * (1 - d / 22) * g.scale); }
        fx.dust(g.pos, 3, '#d8ccb8');
      } else if (e === 'catch' && mode === 'play') caught(g);
    }
    g.events.length = 0;
  }
  // Sleeping giants are solid.
  for (const g of giants) {
    if (g.realm !== player.realm || g.awake) continue;
    const dx = player.pos.x - g.pos.x, dz = player.pos.z - g.pos.z;
    const d = Math.hypot(dx, dz), min = g.radius + 0.4;
    if (d < min && d > 1e-4) { player.pos.x = g.pos.x + (dx / d) * min; player.pos.z = g.pos.z + (dz / d) * min; }
  }

  // Walking into the open World Portal.
  const l8 = L(PER_WORLD - 1);
  if (mode === 'play' && player.realm === PER_WORLD - 1 && l8.portalObj && l8.portalObj.open && !player.tossed) {
    const dp = Math.hypot(player.pos.x - l8.portal.x, player.pos.z - l8.portal.z);
    if (dp < 1.5) {
      if (!player.carry.length) diveThroughPortal();
      else if (!portalNag) { portalNag = true; ui.toast('Hatch the egg you are carrying first: it belongs up here.'); sfx.deny(); }
    } else if (dp > 4) portalNag = false;
  }

  // Safe in camp?
  const safe = player.realm != null && world.inCamp(player.realm, player.pos.x, player.pos.z);
  if (safe && !wasSafe && player.carry.length && !player.tossed) { sfx.safe(); ui.toast('Safe! Put the egg on the <b>hatching stone</b>.', 'good', 2200); }
  wasSafe = safe;

  // Carried eggs ride above your head.
  player.carry.forEach((c, i) => {
    player.carrySlot(i, _p);
    c.obj.position.lerp(_p, 1 - Math.exp(-18 * dt));
    c.obj.rotation.y += dt * 0.6;
    c.obj.scale.setScalar(0.66);
  });

  // Nests refill once their giant is back asleep.
  for (const ns of nests) {
    if (ns.has) {
      if (ns.egg) {
        ns.egg.rotation.z = Math.sin(t * 2 + ns.k) * 0.04;
        if (ns.egg.userData.sparkle) ns.egg.userData.sparkle.material.opacity = 0.35 + Math.sin(t * 3) * 0.15;
      }
      continue;
    }
    if (ns.refillAt === Infinity && !player.carry.some((c) => c.nest === ns) && !(hatch && hatch.l.nests.includes(ns))) ns.refillAt = clock + 6;
    if (clock >= ns.refillAt && ns.giant.state === 'sleep') {
      ns.has = true;
      ns.egg = makeNestEgg(ns.realm, ns);
      ns.refillAt = 0;
      if (Math.abs(ns.realm - pd) < 1) fx.sparkle(ns.egg.position.clone().add(new THREE.Vector3(0, 0.4, 0)), ns.info.golden ? '#ffd23f' : '#ffffff', 10, 2);
    }
  }

  // Arriving somewhere new.
  if (player.realm != null && player.realm !== lastIsland && !player.tossed) {
    lastIsland = player.realm;
    state.realm = player.realm;
    const first = !state.visited.includes(player.realm);
    if (first) { state.visited.push(player.realm); sfx.depth(); }
    ui.setRealm(player.realm);
    ui.banner(player.realm, first);
    setMusicDepth(player.realm);
    save();
  }

  pets.update(dt, t, player, world);
  if (mode === 'hatch') updateHatch(dt, t);

  // Coins tick in.
  addCoins(income() * dt);

  // Look and feel.
  ambience(pd);
  player.setDepthLight(pd - curWorld * PER_WORLD + (curWorld ? 1.5 : 0));
  sun.position.set(player.pos.x - 30, player.pos.y + 70, player.pos.z + 25);
  sun.target.position.copy(player.pos);
  fx.update(dt, player.pos, pd, t);
  cam.update(dt, controls ? inp : null, player, world);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    shake = Math.max(0, shake - dt * 1.5);
  }
  musicTick(chasing);

  // HUD.
  ui.updateHUD(player, carryMax());
  ui.updateGauge(pd, player.realm);
  ui.prompt(controls ? promptFor(nearest()) : null);
  updateLabels(t);

  saveT += dt;
  if (saveT > 5) { saveT = 0; save(); }
}

function project(v) {
  _v.copy(v).project(camera);
  if (_v.z > 1) return null;
  return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, on: Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1 };
}

function updateLabels(t) {
  ui.labelsBegin();
  if (mode === 'play' || mode === 'hatch') {
    for (const g of giants) {
      if (g.realm !== player.realm) continue;
      const d = Math.hypot(g.pos.x - player.pos.x, g.pos.z - player.pos.z);
      if (d > 30) continue;
      _p.set(g.pos.x, g.pos.y + 5.0 * g.scale, g.pos.z);
      const s = project(_p);
      if (!s || !s.on) continue;
      let html = '', cls = '';
      if (g.state === 'chase' || g.state === 'wake') { html = '❗'; cls = 'alarm'; }
      else if (g.state === 'lost') { html = '❓'; cls = 'lost'; }
      else if (g.meter > 0.02) { html = `<i class="ear" style="--m:${Math.min(1, g.meter)}"><span>👂</span></i>`; cls = 'meter'; }
      else if (g.state === 'sleep' && d < 24) { html = '<span class="zz">z<small>z</small><small>z</small></span>'; cls = 'sleep'; }
      if (html) ui.label(`g${giants.indexOf(g)}`, s.x, s.y, html, cls);
    }
    // Locked gate price, when you're close.
    const l = player.realm != null ? L(player.realm) : null;
    if (l && l.gateObj && !l.gateObj.open) {
      const g = l.gateObj;
      const d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z);
      if (d < 22) {
        _p.set(g.x, g.y + 7.6, g.z);
        const s = project(_p);
        if (s && s.on) ui.label('gate', s.x, s.y, `🔒 <span class="coin"></span>${fmt(gateCost(l.index))}`, state.coins >= gateCost(l.index) ? 'gate ready' : 'gate');
      }
    }
    if (l && l.portalObj && !l.portalObj.open) {
      const g = l.portalObj;
      const d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z);
      if (d < 26) {
        _p.set(g.x, g.y + 9.6, g.z);
        const s = project(_p);
        if (s && s.on) ui.label('gate', s.x, s.y, `🔒 <span class="coin"></span>${fmt(gateCost(l.index))}`, state.coins >= gateCost(l.index) ? 'gate ready' : 'gate');
      }
    }
  }
  ui.labelsEnd();

  // Arrow home while you're carrying an egg.
  if (mode === 'play' && player.carry.length && player.realm != null && !world.inCamp(player.realm, player.pos.x, player.pos.z)) {
    const l = L(player.realm);
    _p.set(l.hatch.x, campY(player.realm) + 2, l.hatch.z);
    const d = Math.hypot(l.hatch.x - player.pos.x, l.hatch.z - player.pos.z);
    _v.copy(_p).project(camera);
    let x = _v.x, y = _v.y;
    if (_v.z > 1) { x = -x; y = -y; }
    const off = _v.z > 1 || Math.abs(x) > 0.85 || Math.abs(y) > 0.8;
    const ang = Math.atan2(-y, x) + Math.PI / 2;
    const k = off ? 0.85 / Math.max(Math.abs(x) / 0.85, Math.abs(y) / 0.8, 1e-3) / 0.85 : 1;
    const sx = (x * (off ? k : 1) * 0.5 + 0.5) * innerWidth;
    const sy = (-y * (off ? k : 1) * 0.5 + 0.5) * innerHeight;
    ui.homeArrow(true, sx, sy, off ? ang : Math.PI, `🏕️ ${Math.round(d)} m`);
  } else ui.homeArrow(false);
}

// The title screen looks down the Hollow, slowly turning.
function titleCam(t) {
  const a = t * 0.05 + 0.6;
  const ox = curWorld * HOLLOW.WORLD_DX;
  camera.position.set(ox + Math.cos(a) * 205, 70, Math.sin(a) * 205);
  camera.lookAt(ox, -62, 0);
  ambience(curWorld * PER_WORLD);
  scene.fog.far = 520;
  scene.fog.near = 120;
}

let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  renderer.render(scene, camera);
});

// ── Title ──────────────────────────────────────────────────────────────────

ui.title(OUTFITS, startGame, (i) => { player.setOutfit(i); save(); });

// For testing: advance the game by whole frames, peek at the state.
window.__deeps = {
  state, world, player, giants, nests, pets, ui, cam, camera, scene, renderer, sun, hemi,
  step(n = 60) { for (let i = 0; i < n; i++) step(1 / 60); renderer.render(scene, camera); },
  go: (i) => travelTo(i),
  get mode() { return mode; },
  act,
};
