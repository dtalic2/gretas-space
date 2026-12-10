// Boot, the loop, and what a raid is: steal an egg, get it home, hatch it with a
// times-tables answer, spend what your animals earn, and push on to the next realm.

import * as THREE from '../vendor/three.module.js';
import { REALMS, RARITIES, speciesById } from './data.js';
import { state, load, save, reset, income, offlineEarnings, upgrades, earnOf, fmt, realmOwned } from './save.js';
import { World, HATCH, SPAWN, STALLS, BOARD, PEN } from './world.js';
import { Player, CameraRig, HEROES, buildHero } from './player.js';
import { PenAnimals, snapshot } from './animals.js';
import { FX } from './fx.js';
import { Input } from './input.js';
import * as ui from './ui.js';
import { sfx, unlockAudio, setMuted, setMusic, musicTick, setMusicRoot } from './audio.js';
import { eggColor } from './eggs.js';

load();
const offline = offlineEarnings();
state.tips = state.tips || {};

// ── Renderer ───────────────────────────────────────────────────────────────

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < h ? 74 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const fx = new FX(scene);
const rig = new CameraRig(camera);
let touchMode = matchMedia('(pointer: coarse)').matches;
const input = new Input(canvas, {
  key: onKey,
  touch: () => { unlockAudio(); if (!touchMode) { touchMode = true; ui.showHUD(playing, true); } },
});

let world = null;
let player = null;
let pen = null;
let playing = false;
let busy = false;
let t = 0;
let lastNow = performance.now();
let saveT = 0;
let incomeNow = income();
let anyChasing = false;
let helpT = 0;
const NO_INPUT = { move: { x: 0, y: 0 }, lookX: 0, lookY: 0, zoom: 1, jump: false, action: false, sneak: false };

const heroes = HEROES.map((h) => ({ ...h, img: snapshot(buildHero(h), 0.35) }));

// ── Realms ─────────────────────────────────────────────────────────────────

function penSpecies() {
  const list = [];
  for (const id in state.owned) {
    const sp = speciesById[id];
    if (!sp) continue;
    for (let k = 0; k < Math.min(state.owned[id], 2); k++) list.push(sp);
  }
  const here = world ? world.index : 0;
  list.sort((a, b) => (b.realm === here) - (a.realm === here) || earnOf(b) - earnOf(a));
  return list.slice(0, 24);
}

function enterRealm(i) {
  if (world) world.dispose();
  if (pen) pen.clear();
  fx.clear();
  state.realm = i;
  world = new World(scene, i, state.speed);
  if (!player) player = new Player(scene, state.hero);
  if (player.carry) player.drop();
  player.spawn(SPAWN.x, SPAWN.z, world);
  pen = new PenAnimals(scene, world.animalArea, world.animalAvoid, (x, z) => world.heightAt(x, z));
  pen.setAll(penSpecies());
  world.setQueue(state.queue);
  rig.snap(player.pos);
  setMusicRoot(i);
}

async function travel(i) {
  if (busy) return;
  if (player.carry) { ui.toast('Bring your egg home first!', 'warn'); return; }
  if (anyChasing) { ui.toast("You can't travel while a giant is chasing you!", 'warn'); return; }
  busy = true;
  sfx.portal();
  await ui.fade(() => enterRealm(i));
  busy = false;
  ui.toast(`Welcome to <b>${REALMS[i].name}</b>! 🐾 ${realmOwned(i)}/6 animals found here.`, 'good', 3500);
  save();
}

// ── Raids ──────────────────────────────────────────────────────────────────

function tip(key, html, ms = 4200) {
  if (state.tips[key]) return;
  state.tips[key] = 1;
  ui.toast(html, 'tip', ms);
}

function steal(nest) {
  const R = RARITIES[nest.rarity];
  const egg = world.takeEgg(nest);
  player.pickUp(egg, nest.rarity, nest);
  nest.giant.wake(true);
  for (const g of world.giants) {
    if (g !== nest.giant && g.canSteal() && g.pos.distanceTo(player.pos) < 16) g.alert += 0.5;
  }
  state.stats.stolen++;
  sfx.grab();
  rig.shake = 0.5;
  input.resetSneak();
  ui.toast(`<b>RUN!</b> Get the ${R.name} egg back to your pen!`, 'warn');
  ui.hideHelp();
}

function deliver() {
  const c = player.drop();
  const R = RARITIES[c.rarity];
  state.queue.push({ r: c.rarity, realm: world.index });
  world.setQueue(state.queue);
  c.nest.respawn = 5;
  sfx.safe();
  fx.sparkle(new THREE.Vector3(HATCH.x, world.heightAt(HATCH.x, HATCH.z) + 1, HATCH.z), R.color, 16, 1);
  ui.toast(`Safe! Your <b style="color:${R.color}">${R.name}</b> egg is on the hatching nest.`, 'good');
  tip('hatch', '🥚 Walk up to the big nest in the middle of your pen and press <b>E</b> to hatch it.');
  save();
}

function onCatch(giant) {
  sfx.caught();
  rig.shake = 1.2;
  const c = player.drop();
  if (c) world.layEgg(c.nest, c.rarity);
  player.tossHome(world, SPAWN);
  for (const g of world.giants) if (g !== giant) g.goHome();
  state.stats.caught++;
  setTimeout(() => sfx.boing(), 1300);
  ui.toast(c ? 'Bonk! The giant took its egg back and tossed you home.' : 'Bonk! The giant tossed you home.', 'bad');
  tip('sneak', '🤫 Hold <b>Shift</b> (or tap 🤫) to sneak. Giants hear running feet — creep up slowly!', 5000);
}

async function hatch() {
  if (!state.queue.length || busy) return;
  const egg = state.queue[0];
  const R = RARITIES[egg.r];
  busy = true;
  const res = await ui.ask({ title: `Hatch your ${R.name} egg!`, icon: '🥚' });
  busy = false;
  if (!res.ok) return;
  state.queue.shift();
  const pool = REALMS[egg.realm].animals.filter((s) => s.rarity === egg.r);
  const sp = pool[Math.floor(Math.random() * pool.length)];
  const isNew = !state.owned[sp.id];
  state.owned[sp.id] = (state.owned[sp.id] || 0) + 1;
  state.stats.hatched++;
  incomeNow = income();
  world.setQueue(state.queue);

  const at = new THREE.Vector3(HATCH.x, world.heightAt(HATCH.x, HATCH.z) + 0.8, HATCH.z);
  sfx.crack();
  setTimeout(() => sfx.hatch(sp.rarity), 300);
  fx.confetti(at, 40 + sp.rarity * 15);
  fx.sparkle(at, R.color, 14 + sp.rarity * 6, 1.2);
  fx.glow(at, R.color, 3 + sp.rarity, 0.8);
  if (pen.list.length < 30) pen.add(sp, new THREE.Vector3(HATCH.x + (Math.random() - 0.5) * 2, 0, HATCH.z + 2.6), true);
  ui.reveal(sp, { isNew, count: state.owned[sp.id] });

  if (res.quick) {
    const bonus = Math.max(10, Math.round(earnOf(sp) * 8));
    state.coins += bonus;
    setTimeout(() => { sfx.coin(); ui.toast(`⚡ Quick answer bonus! +<span class="coin"></span>${fmt(bonus)}`, 'good'); }, 600);
  }
  if (isNew && realmOwned(sp.realm) === 6) {
    setTimeout(() => {
      fx.confetti(player.pos.clone().add(new THREE.Vector3(0, 2, 0)), 90);
      ui.toast(`🏆 You found all 6 animals in <b>${REALMS[sp.realm].name}</b>!`, 'good', 5000);
    }, 1400);
  }
  tip('shop', '🪙 Your animals earn coins every second. Spend them at the stalls on the left of your pen — <b>Speed</b> opens new realms!', 6000);
  save();
}

async function buy(id) {
  const u = upgrades()[id];
  if (state.coins < u.cost || u.level >= u.max || busy) return;
  busy = true;
  const res = await ui.ask({ title: `Answer to buy ${u.name}`, icon: u.icon });
  busy = false;
  if (!res.ok) return;
  const now = upgrades()[id];
  if (state.coins < now.cost) { ui.toast('Not quite enough coins!', 'warn'); return; }
  state.coins -= now.cost;
  state[id]++;
  sfx.buy();
  fx.sparkle(player.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ffd23f', 18, 1);
  ui.toast(`${u.icon} <b>${u.name}</b> is now level ${state[id]}!`, 'good');
  if (id === 'speed') {
    world.refreshGate(state.speed);
    const r = REALMS.find((x) => x.req === state.speed);
    if (r) {
      const viaGate = r.index === world.index + 1;
      ui.openInfo(`<h2>New realm unlocked!</h2><p><b>${r.name}</b> is open.</p><p class="sub">${viaGate ? 'Run to the glowing gate at the far end of this realm — or use the 🗺️ Realms board.' : 'Travel there from the 🗺️ Realms board.'}</p>`, '🌍');
    }
  }
  save();
}

function openMap() {
  ui.openMap(world.index, (i) => travel(i));
}

function openSettings() {
  ui.openSettings({
    heroes,
    onSave: save,
    onHero: (i) => {
      state.hero = i;
      const c = player.carry;
      player.setHero(i);
      if (c) player.model.add(c.egg);
      save();
    },
    onReset: () => { reset(); location.reload(); },
    onToggleMusic: (on) => { state.music = on; setMusic(on); save(); },
  });
}

function toggleMute() {
  state.muted = !state.muted;
  setMuted(state.muted);
  ui.setSoundIcon(state.muted);
  save();
}

function onKey(e) {
  unlockAudio();
  if (ui.handleKey(e)) return true;
  if (!playing) return false;
  if (e.code === 'KeyM') { toggleMute(); return true; }
  if (e.code === 'KeyB') { ui.openDex(); return true; }
  if (e.code === 'Escape') { openSettings(); return true; }
  return false;
}

document.getElementById('btnDex').addEventListener('click', () => { unlockAudio(); ui.openDex(); });
document.getElementById('btnMap').addEventListener('click', () => { unlockAudio(); openMap(); });
document.getElementById('btnSettings').addEventListener('click', () => { unlockAudio(); openSettings(); });
document.getElementById('btnSound').addEventListener('click', () => { unlockAudio(); toggleMute(); });

// ── What E does right now ──────────────────────────────────────────────────

const near = (p, x, z, r) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r;

function interaction() {
  if (!player || player.state !== 'play') return null;
  const p = player.pos;
  if (!player.carry) {
    let best = null, bd = 2.5;
    for (const n of world.nests) {
      if (!n.egg) continue;
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) {
      const R = RARITIES[best.rarity];
      if (best.giant.canSteal()) return { text: `Steal the <b style="color:${R.color}">${R.name}</b> egg`, act: () => steal(best) };
      return { text: 'The giant is awake — run!', key: '' };
    }
  }
  if (player.inPen) {
    if (near(p, HATCH.x, HATCH.z, 3)) {
      if (state.queue.length) return { text: `Hatch egg${state.queue.length > 1 ? ` <small>(${state.queue.length} waiting)</small>` : ''}`, act: hatch };
      return { text: 'Steal eggs and bring them here to hatch', key: '' };
    }
    for (const st of STALLS) {
      if (near(p, st.x + 1.5, st.z, 1.9)) {
        const u = upgrades()[st.id];
        const label = u.level >= u.max ? 'max level' : `<span class="coin"></span>${fmt(u.cost)}`;
        return { text: `${st.icon} ${u.name} · ${label}`, act: () => ui.openShop(st.id, buy) };
      }
    }
    if (near(p, BOARD.x - 1.3, BOARD.z, 2.1)) return { text: '🗺️ Realm map', act: openMap };
  }
  if (world.gate && !world.gate.open && Math.abs(p.x) < 5 && Math.abs(p.z - world.gate.z) < 3.5) {
    return { text: `🔒 ${world.next.name} needs Speed ${world.next.req} — you have ${state.speed}`, key: '' };
  }
  return null;
}

// ── Labels over giants and eggs ────────────────────────────────────────────

const tmpV = new THREE.Vector3();
function project(v) {
  tmpV.copy(v).project(camera);
  if (tmpV.z > 1 || tmpV.z < -1) return null;
  return { x: (tmpV.x * 0.5 + 0.5) * innerWidth, y: (-tmpV.y * 0.5 + 0.5) * innerHeight };
}

const lp = new THREE.Vector3();
function drawLabels() {
  const items = [];
  for (const g of world.giants) {
    const d = g.pos.distanceTo(player.pos);
    if (d > 60) continue;
    const s = project(g.labelPos(lp));
    if (!s) continue;
    const scale = Math.max(0.6, Math.min(1.1, 1.25 - d / 50));
    if (g.state === 'chase' || g.state === 'rise' || g.state === 'grab') items.push({ id: `g${g.index}`, ...s, scale, html: '<span class="bang">!</span>', cls: 'alert' });
    else if (g.state === 'return' || g.state === 'settle') items.push({ id: `g${g.index}`, ...s, scale, html: '<span class="huh">?</span>', cls: '' });
    else if (g.alert > 0.04) items.push({ id: `g${g.index}`, ...s, scale, html: `<span class="meter" style="--p:${Math.min(100, Math.round(g.alert * 100))}"><i>👂</i></span>`, cls: g.alert > 0.6 ? 'hot' : '' });
    else if (d < 32) items.push({ id: `g${g.index}`, ...s, scale, html: '<span class="zzz">z<small>z</small><small>z</small></span>', cls: '' });
  }
  for (const n of world.nests) {
    if (!n.egg) continue;
    const d = Math.hypot(n.x - player.pos.x, n.z - player.pos.z);
    if (d > 20) continue;
    lp.set(n.x, n.base.y + 1.25, n.z);
    const s = project(lp);
    if (!s) continue;
    const R = RARITIES[n.rarity];
    items.push({ id: `n${n.i}`, ...s, scale: Math.max(0.7, 1.1 - d / 40), html: `<span class="egg-tag" style="--c:${R.color}">${R.name} egg</span>` });
  }
  ui.labels(items);
}

// ── The loop ───────────────────────────────────────────────────────────────

function gameStep(dt, inp) {
  player.update(dt, inp, world, rig.yaw, state.speed);

  anyChasing = false;
  const ctx = { player, steps: state.steps, fx, onCatch };
  for (const g of world.giants) {
    const was = g.awake;
    g.update(dt, t, ctx);
    if (g.awake) anyChasing = true;
    if (!was && g.awake && !player.carry && player.state === 'play') {
      ui.toast('A giant heard you! <b>Run home!</b>', 'warn');
      rig.shake = 0.4;
    }
  }

  for (const n of world.nests) {
    if (n.egg || (player.carry && player.carry.nest === n)) continue;
    n.respawn -= dt;
    if (n.respawn <= 0) world.layEgg(n, null, state.luck);
  }

  if (player.carry && player.inPen && player.state === 'play') deliver();

  if (world.gate && world.gate.open && world.nearGate(player.pos) && player.state === 'play') {
    if (player.carry) { if (!player._gateWarn) { ui.toast('Bring your egg home before you travel!', 'warn'); player._gateWarn = true; } }
    else travel(world.index + 1);
  } else if (player._gateWarn && !world.nearGate(player.pos)) player._gateWarn = false;

  const it = interaction();
  ui.prompt(it ? it.text : null, it ? (it.key ?? (touchMode ? 'E' : 'E')) : 'E');
  if (inp.action && it && it.act) it.act();

  if (player.carry) {
    const R = RARITIES[player.carry.rarity];
    ui.carry(`🥚 <b style="color:${R.color}">${R.name} egg</b> — ${anyChasing ? 'RUN HOME!' : 'take it home'}`, anyChasing);
    const dx = 0 - player.pos.x, dz = PEN.z0 - player.pos.z;
    const fwdX = -Math.sin(rig.yaw), fwdZ = -Math.cos(rig.yaw);
    const rgtX = Math.cos(rig.yaw), rgtZ = -Math.sin(rig.yaw);
    const ang = Math.atan2(dx * rgtX + dz * rgtZ, dx * fwdX + dz * fwdZ);
    ui.homeArrow(!player.inPen, ang, Math.hypot(dx, dz));
  } else {
    ui.carry(null);
    ui.homeArrow(false);
  }
  musicTick(anyChasing);

  helpT += dt;
  if (helpT > 40) ui.hideHelp();
}

function titleOrbit(dt) {
  const a = t * 0.08;
  camera.position.set(Math.sin(a) * 26, 11, -14 + Math.cos(a) * 26);
  camera.lookAt(0, 1.5, -18);
  world.followSun(new THREE.Vector3(0, 0, -16));
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  tick(dt);
}

function tick(dt) {
  t += dt;
  const inp = input.read(dt);

  if (playing) {
    state.coins += incomeNow * dt;
    const paused = ui.isOpen() || busy;
    if (!paused) gameStep(dt, inp);
    else { ui.prompt(null); if (busy) musicTick(false); }
    rig.update(dt, player.pos, paused ? NO_INPUT : inp, world, player.y);
    world.followSun(player.pos);
    drawLabels();
    ui.hud({ coins: state.coins, income: incomeNow, speed: state.speed, realm: world.realm });
    saveT += dt;
    if (saveT > 5) { saveT = 0; save(); }
  } else if (world) {
    titleOrbit(dt);
  }
  if (world) world.update(dt, t, fx, playing ? player.pos : null);
  if (pen) pen.update(dt, t, playing ? player.pos : null, fx);
  fx.update(dt);
  renderer.render(scene, camera);
}

// ── Start ──────────────────────────────────────────────────────────────────

function start() {
  unlockAudio();
  setMuted(state.muted);
  setMusic(state.music);
  ui.setSoundIcon(state.muted);
  player.setHero(state.hero);
  player.spawn(SPAWN.x, SPAWN.z, world);
  rig.snap(player.pos);
  playing = true;
  ui.showHUD(true, touchMode);
  const first = !state.started;
  state.started = true;
  if (offline.coins > 0) {
    state.coins += offline.coins;
    ui.openWelcome(offline.away, offline.coins);
    offline.coins = 0;
  }
  if (first) {
    setTimeout(() => ui.toast('🥚 Giants are asleep beside their nests out there. Creep up and steal an egg!', 'tip', 5500), 600);
    setTimeout(() => ui.toast('🤫 Hold <b>Shift</b> to sneak — the 👂 meter shows when a giant is starting to hear you.', 'tip', 6000), 6500);
    state.tips.start = 1;
  }
  save();
}

enterRealm(state.realm);
ui.title(heroes, start);

addEventListener('visibilitychange', () => { if (document.hidden && playing) save(); });
addEventListener('pagehide', () => { if (playing) save(); });

requestAnimationFrame(frame);

// Handy for poking at things from the console.
window.__nest = {
  state, travel, save,
  get world() { return world; },
  get player() { return player; },
  get rig() { return rig; },
  renderer,
  // Advance the game by n fixed steps — for testing when the tab is throttled.
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt); },
};
