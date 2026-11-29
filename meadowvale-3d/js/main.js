// ---------- Meadowvale: the conductor ----------
//
// Owns the renderer, the camera rig, the pointer, and the loop. Everything else
// is a module it drives: world and sky for the valley, town for the buildings,
// state for the rules, ui for the screen.
//
// The camera is an orbit rig — a target on the ground plus distance, azimuth and
// tilt — because a township is a thing you look *at*, and a free-flying camera
// in a builder is how players end up inside a roof.
import * as THREE from 'three';

import { World, PLOT } from './world.js';
import { Sky } from './sky.js';
import { Town } from './town.js';
import { GameState, originFor } from './state.js';
import { Audio } from './audio.js';
import {
  UI, fmt, secs, buildMenu, barnPanel, ordersPanel, fieldPanel,
  factoryPanel, stationPanel, infoPanel, helpPanel,
} from './ui.js';
import {
  CELL, HALF, BUILDINGS, CROPS, MATS, DAY_SECONDS,
  townRadius, itemIcon, itemName,
} from './econ.js';

const canvas = document.getElementById('scene');
const ui = new UI();
const audio = new Audio();
const state = new GameState();
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbfe0f2, 70, 260);
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.5, 900);

/**
 * A phone held upright is a very narrow window on a square town. Widen the lens
 * in portrait so the whole plot still fits without shoving the camera into the
 * next county.
 */
function fitLens(){
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 60 : 46;
  camera.updateProjectionMatrix();
}

/** How far back the camera must sit for `halfSpan` metres to fit both ways. */
function fitDistance(halfSpan){
  const vHalf = THREE.MathUtils.degToRad(camera.fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
  return halfSpan / Math.tan(Math.min(vHalf, hHalf));
}

addEventListener('resize', () => {
  fitLens();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- camera rig
const rig = {
  target: new THREE.Vector3(0, 0, 2),
  dist: 52,
  az: -0.72,
  pol: 0.92,          // radians from vertical: small = overhead, large = low
  minDist: 14,
  maxDist: 135,
};

function placeCamera(){
  rig.pol = THREE.MathUtils.clamp(rig.pol, 0.32, 1.22);
  rig.dist = THREE.MathUtils.clamp(rig.dist, rig.minDist, rig.maxDist);
  // Keep the target on the headland, or the town sails off screen.
  const lim = PLOT + 8;
  rig.target.x = THREE.MathUtils.clamp(rig.target.x, -lim, lim);
  rig.target.z = THREE.MathUtils.clamp(rig.target.z, -lim, lim);
  rig.target.y = 0;

  const sp = Math.sin(rig.pol), cp = Math.cos(rig.pol);
  camera.position.set(
    rig.target.x + Math.sin(rig.az) * sp * rig.dist,
    rig.target.y + cp * rig.dist,
    rig.target.z + Math.cos(rig.az) * sp * rig.dist,
  );
  camera.lookAt(rig.target);
}

// ---------------------------------------------------------------- world
let world, sky, town;

const session = {
  paused: true,
  placing: null,        // { type, cx, cz, ok }
  selected: null,
  levelQueue: [],
  saveT: 0,
  lastRadius: -1,
};

const clock = new THREE.Clock();

/**
 * Yield so the boot screen can repaint between steps. A backgrounded tab never
 * fires rAF, so there is a timer behind it — otherwise opening the game in a
 * tab you are not looking at leaves it stuck on the splash forever.
 */
const nextFrame = () => new Promise((r) => {
  const t = setTimeout(r, 60);
  requestAnimationFrame(() => { clearTimeout(t); r(); });
});

async function boot(){
  ui.boot(0.08, 'Clearing the headland…');
  await nextFrame();
  world = new World(scene);

  ui.boot(0.4, 'Painting the sky…');
  await nextFrame();
  sky = new Sky(scene);

  ui.boot(0.62, 'Reading the town ledger…');
  await nextFrame();
  const resumed = state.load();

  ui.boot(0.8, 'Putting up the buildings…');
  await nextFrame();
  town = new Town(scene, state);
  town.sync();
  applyRadius();
  fitLens();
  rig.dist = fitDistance(22);
  placeCamera();

  ui.boot(1, 'Ready.');
  await nextFrame();
  ui.hideBoot();
  ui.showHud();
  ui.refresh(state);

  if (resumed && state.seenIntro){
    session.paused = false;
    ui.toast(`Welcome back to Meadowvale — level ${state.level}`, 'good');
  } else {
    ui.showIntro(TOUCH
      ? 'Drag to pan · pinch to zoom · twist to turn'
      : 'Drag to pan · wheel to zoom · right-drag or Q/E to turn');
  }

  renderer.setAnimationLoop(frame);
}

ui.el.introGo.onclick = () => {
  ui.hideIntro();
  state.seenIntro = true;
  session.paused = false;
  audio.start();
  ui.toast('Tap a field to sow it', 'good');
};

function applyRadius(){
  const r = townRadius(state.level);
  if (r === session.lastRadius) return;
  session.lastRadius = r;
  world.setRadius(r);
  town.radius = r;
}

// ---------------------------------------------------------------- pointer
//
// One handler set for mouse and touch. A press becomes a *tap* only if it stays
// put and lets go quickly; anything else is a camera move, which is what stops
// a slightly draggy finger from planting a field you did not mean to.
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hitPoint = new THREE.Vector3();

const pointers = new Map();
let gesture = null;       // { mode, x, y, dist, ang, moved, t }

function toNdc(x, y){
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  return ndc;
}

/** Where a screen point lands on the ground plane, or null behind the horizon. */
function groundAt(x, y){
  ray.setFromCamera(toNdc(x, y), camera);
  return ray.ray.intersectPlane(groundPlane, hitPoint) ? hitPoint.clone() : null;
}

function cellAt(x, y){
  const p = groundAt(x, y);
  if (!p) return null;
  return { cx: Math.round(p.x / CELL), cz: Math.round(p.z / CELL) };
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  audio.start(); audio.resume();

  if (pointers.size === 1){
    const rotate = e.button === 2 || e.shiftKey;
    gesture = { mode: rotate ? 'rotate' : 'pan', x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
    if (session.placing && !rotate) gesture.mode = 'drag';
  } else if (pointers.size === 2){
    const [a, b] = [...pointers.values()];
    gesture = {
      mode: 'pinch',
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      ang: Math.atan2(b.y - a.y, b.x - a.x),
      cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
      moved: 99,
    };
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);

  // Desktop: with nothing held down, the ghost still follows the cursor.
  if (!p && session.placing && !TOUCH){ moveGhost(e.clientX, e.clientY); return; }
  if (!p) return;

  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (!gesture) return;
  gesture.moved += Math.abs(dx) + Math.abs(dy);

  if (gesture.mode === 'pinch' && pointers.size >= 2){
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    rig.dist *= gesture.dist / Math.max(1, d);
    rig.az -= (ang - gesture.ang);
    gesture.dist = d; gesture.ang = ang;
    // Two-finger drag also tilts, which is how you get a low, warm view.
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    rig.pol -= (cy - gesture.cy) * 0.004;
    gesture.cx = cx; gesture.cy = cy;
    placeCamera();
    return;
  }

  if (gesture.mode === 'drag'){ moveGhost(e.clientX, e.clientY); return; }

  if (gesture.mode === 'rotate'){
    rig.az -= dx * 0.006;
    rig.pol -= dy * 0.005;
    placeCamera();
    return;
  }

  // Pan: drag the ground, not the camera — the point under the finger stays put.
  const scale = (rig.dist / innerHeight) * 1.7;
  const right = new THREE.Vector3(Math.cos(rig.az), 0, -Math.sin(rig.az));
  const fwd = new THREE.Vector3(Math.sin(rig.az), 0, Math.cos(rig.az));
  rig.target.addScaledVector(right, -dx * scale);
  rig.target.addScaledVector(fwd, -dy * scale);
  placeCamera();
});

function endPointer(e){
  const wasTap = gesture && gesture.moved < 9 && performance.now() - gesture.t < 450;
  pointers.delete(e.pointerId);
  if (pointers.size === 0){
    if (wasTap) onTap(e.clientX, e.clientY);
    gesture = null;
  } else if (pointers.size === 1){
    const [a] = [...pointers.values()];
    gesture = { mode: 'pan', x: a.x, y: a.y, moved: 99, t: performance.now() };
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  rig.dist *= 1 + Math.sign(e.deltaY) * 0.12;
  placeCamera();
}, { passive: false });

addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const step = rig.dist * 0.06;
  const right = new THREE.Vector3(Math.cos(rig.az), 0, -Math.sin(rig.az));
  const fwd = new THREE.Vector3(Math.sin(rig.az), 0, Math.cos(rig.az));
  if (k === 'escape'){ session.placing ? cancelPlacing() : ui.closePanel(); }
  else if (k === 'w' || k === 'arrowup') rig.target.addScaledVector(fwd, -step);
  else if (k === 's' || k === 'arrowdown') rig.target.addScaledVector(fwd, step);
  else if (k === 'a' || k === 'arrowleft') rig.target.addScaledVector(right, -step);
  else if (k === 'd' || k === 'arrowright') rig.target.addScaledVector(right, step);
  else if (k === 'q') rig.az += 0.12;
  else if (k === 'e') rig.az -= 0.12;
  else if (k === '=' || k === '+') rig.dist *= 0.9;
  else if (k === '-') rig.dist *= 1.1;
  else if (k === 'm') toggleSound();
  else if (k === 'h') openHelp();
  else if (k === 'b') openBuild();
  else if (k === 'enter' && session.placing) confirmPlacing();
  else return;
  placeCamera();
});

// ---------------------------------------------------------------- tapping
function onTap(x, y){
  if (session.placing){
    // In placement mode a tap moves the building rather than selecting one.
    moveGhost(x, y);
    return;
  }
  ray.setFromCamera(toNdc(x, y), camera);
  const hits = ray.intersectObjects(town.hits.children, false);
  if (!hits.length){ session.selected = null; town.clearSelect(); return; }
  const uid = hits[0].object.userData.uid;
  session.selected = uid;
  town.select(uid);
  audio.tap();
  useBuilding(uid);
}

function useBuilding(uid){
  const b = state.byUid(uid);
  if (!b) return;
  const spec = BUILDINGS[b.type];

  if (spec.kind === 'field'){
    if (state.fieldReady(b)) return doHarvest(b);
    if (!b.crop) return openPanel(fieldPanel(state, false, (crop) => {
      if (!state.plant(b, crop)){ audio.error(); return ui.toast('Not enough coins for that seed', 'bad'); }
      audio.plant();
      ui.closePanel();
      after();
    }));
    const left = CROPS[b.crop].secs - b.t;
    return ui.toast(`${CROPS[b.crop].icon} ${CROPS[b.crop].name} — ${secs(left)} to go`);
  }

  if (spec.kind === 'factory'){
    if (b.ready.length) return doCollect(b);
    return openFactory(b);
  }

  if (b.type === 'barn') return openBarn();
  if (b.type === 'helipad') return openOrders();
  if (b.type === 'station'){
    if (state.train.status === 'back') return doUnload();
    return openStation();
  }
  return openPanel(infoPanel(state, b, () => {
    const back = state.demolish(b.uid);
    if (back === false) return;
    ui.closePanel();
    town.clearSelect();
    town.sync();
    audio.build();
    ui.toast(`Cleared — 🪙 ${fmt(back)} back`, 'gold');
    after();
  }));
}

// ---------------------------------------------------------------- actions
/** Pop floating text over a building. */
function popOver(uid, text, kind){
  const p = town.worldPos(uid);
  if (!p) return;
  const v = p.clone().project(camera);
  ui.pop((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, text, kind);
}

function reportGains(uid, items, xp){
  const parts = Object.entries(items).map(([id, n]) => `${itemIcon(id)}${n > 1 ? `×${n}` : ''}`);
  if (parts.length) popOver(uid, parts.join(' '), 'green');
  if (xp) ui.toast(`+${xp} XP`, 'good');
}

function doHarvest(b){
  const r = state.harvest(b);
  if (!r) return;
  if (r.full){ audio.error(); return ui.toast('The barn is full — sell something first', 'bad'); }
  audio.harvest();
  popOver(b.uid, `${itemIcon(r.id)} +1`, 'green');
  queueLevels(r.levels);
  after();
}

function harvestAll(){
  const out = state.harvestAll();
  const n = Object.values(out.items).reduce((a, c) => a + c, 0);
  if (!n && !out.full) return ui.toast('Nothing is ripe yet');
  if (out.full) ui.toast('The barn filled up mid-harvest', 'bad');
  if (n){
    audio.harvest();
    const parts = Object.entries(out.items).map(([id, c]) => `${itemIcon(id)}${c}`);
    ui.toast(`Harvested ${parts.join(' ')}`, 'good');
  }
  queueLevels(out.levels);
  after();
}

function doCollect(b){
  const out = state.collect(b);
  if (!out) return;
  const n = Object.values(out.items).reduce((a, c) => a + c, 0);
  if (out.full && !n){ audio.error(); return ui.toast('The barn is full — sell something first', 'bad'); }
  audio.collect();
  reportGains(b.uid, out.items, out.xp);
  queueLevels(out.levels);
  after();
}

function doUnload(){
  const r = state.unloadTrain();
  if (!r) return;
  audio.train();
  const parts = Object.entries(r.reward).map(([id, n]) => `${id === 'coins' ? '🪙' : MATS[id].icon}${n}`);
  ui.toast(`Unloaded ${parts.join(' ')}`, 'gold');
  queueLevels(r.levels);
  after();
}

function queueLevels(levels){
  if (levels?.length) session.levelQueue.push(...levels);
}

/** Called after anything that changes the state: refresh, check quests, save. */
function after(){
  applyRadius();
  town.sync();
  ui.refresh(state);
  const q = state.checkQuest();
  if (q){
    ui.questDone();
    audio.coins();
    ui.toast(`✅ ${q.text} — 🪙 ${fmt(q.coins)}`, 'gold');
    queueLevels(q.levels);
    ui.refresh(state);
  }
  if (ui.panelOpen) refreshOpenPanel();
  state.save();
}

// Panels that show live numbers get rebuilt after a state change.
let reopen = null;
function openPanel(spec, rebuild){
  reopen = rebuild ?? null;
  ui.openPanel(spec);
}
function refreshOpenPanel(){ if (reopen) ui.openPanel(reopen()); }

// ---------------------------------------------------------------- panels
function openBuild(){
  const build = () => buildMenu(state, (type) => {
    const why = state.cannotBuy(type);
    if (why){ audio.error(); return ui.toast(why, 'bad'); }
    ui.closePanel();
    startPlacing(type);
  });
  openPanel(build(), build);
}

function openBarn(){
  const build = () => barnPanel(state,
    (id) => {
      const paid = state.sell(id, 1);
      if (!paid) return;
      audio.coins();
      ui.toast(`Sold ${itemName(id)} for 🪙 ${fmt(paid)}`, 'gold');
      after();
    },
    () => {
      if (!state.upgradeBarn()){ audio.error(); return ui.toast('Not enough coins or materials', 'bad'); }
      audio.build();
      ui.toast(`The barn holds ${state.barnCap} now`, 'good');
      after();
    });
  openPanel(build(), build);
}

function openOrders(){
  const build = () => ordersPanel(state,
    (uid) => {
      const done = state.fillOrder(uid);
      if (!done){ audio.error(); return ui.toast('Something is missing', 'bad'); }
      audio.coins(); audio.chopper();
      town.flyChopper();
      ui.toast(`Order away — 🪙 ${fmt(done.coins)} · ⭐ ${done.xp}`, 'gold');
      queueLevels(done.levels);
      after();
    },
    (uid) => { state.skipOrder(uid); audio.tap(); after(); });
  openPanel(build(), build);
}

function openFactory(b){
  const build = () => factoryPanel(state, b,
    (good) => {
      const why = state.canQueue(b, good);
      if (why){ audio.error(); return ui.toast(why, 'bad'); }
      state.queue(b, good);
      audio.build();
      after();
    },
    () => { state.unqueue(b); audio.tap(); after(); });
  openPanel(build(), build);
}

function openStation(){
  const build = () => stationPanel(state,
    () => {
      if (!state.sendTrain()){ audio.error(); return ui.toast('Not enough in the barn', 'bad'); }
      audio.train();
      ui.toast('The train pulls out', 'good');
      after();
    },
    () => { doUnload(); ui.closePanel(); });
  openPanel(build(), build);
}

function openHelp(){
  openPanel(helpPanel(state, TOUCH, () => {
    GameState.clear();
    // Stop the unload handler writing the old town straight back over the wipe.
    state.save = () => {};
    location.reload();
  }));
}

// ---------------------------------------------------------------- placement
function startPlacing(type){
  const spec = BUILDINGS[type];
  // Drop it in front of the camera target so it starts somewhere sensible.
  const cx = Math.round(rig.target.x / CELL);
  const cz = Math.round(rig.target.z / CELL);
  session.placing = { type, cx, cz, ok: false };
  ui.showPlacing(type);
  updateGhost();
  ui.toast(`Pick a spot for the ${spec.name.toLowerCase()}`);
}

function moveGhost(x, y){
  const c = cellAt(x, y);
  if (!c || !session.placing) return;
  session.placing.cx = THREE.MathUtils.clamp(c.cx, -HALF, HALF);
  session.placing.cz = THREE.MathUtils.clamp(c.cz, -HALF, HALF);
  updateGhost();
}

function updateGhost(){
  const p = session.placing;
  if (!p) return;
  const spec = BUILDINGS[p.type];
  const { x0, z0 } = originFor(spec, p.cx, p.cz);
  const why = state.blocked(p.type, p.cx, p.cz);
  p.ok = !why;
  town.showGhost(p.type, x0, z0, p.ok);
  ui.setPlaceOk(p.ok, why);
}

function confirmPlacing(){
  const p = session.placing;
  if (!p || !p.ok) { audio.error(); return; }
  const b = state.build(p.type, p.cx, p.cz);
  if (!b){ audio.error(); return ui.toast('Cannot build that here', 'bad'); }
  audio.build();
  ui.toast(`${BUILDINGS[p.type].name} built`, 'good');
  cancelPlacing();
  after();
}

function cancelPlacing(){
  session.placing = null;
  town.hideGhost();
  ui.hidePlacing();
}

// ---------------------------------------------------------------- dock
ui.el.placeOk.onclick = confirmPlacing;
ui.el.placeCancel.onclick = () => { cancelPlacing(); audio.tap(); };

document.getElementById('btnBuild').onclick = () => { audio.tap(); openBuild(); };
document.getElementById('btnOrders').onclick = () => { audio.tap(); openOrders(); };
document.getElementById('btnBarn').onclick = () => { audio.tap(); openBarn(); };
document.getElementById('btnHarvest').onclick = () => { audio.tap(); harvestAll(); };
document.getElementById('btnPlantAll').onclick = () => {
  audio.tap();
  const build = () => fieldPanel(state, true, (crop) => {
    const n = state.plantAll(crop);
    if (!n){ audio.error(); return ui.toast('Nothing to sow, or not enough coins', 'bad'); }
    audio.plant();
    ui.closePanel();
    ui.toast(`Sowed ${n} field${n === 1 ? '' : 's'} with ${CROPS[crop].name.toLowerCase()}`, 'good');
    after();
  });
  openPanel(build(), build);
};

function toggleSound(){
  const on = audio.toggle();
  document.getElementById('btnSound').textContent = on ? '🔊' : '🔈';
}
document.getElementById('btnSound').onclick = () => { audio.start(); toggleSound(); };
document.getElementById('btnHelp').onclick = () => { audio.tap(); openHelp(); };

ui.onClose = () => { reopen = null; };

// ---------------------------------------------------------------- the loop
let hudT = 0;

function frame(){
  const dt = Math.min(clock.getDelta(), 0.1);

  if (!session.paused){
    state.clock = (state.clock + dt / DAY_SECONDS) % 1;
    const events = state.tick(dt);

    if (events.ripened.length) audio.blip(700, { dur: 0.1, gain: 0.14, type: 'sine' });
    if (events.produced.length) audio.blip(880, { dur: 0.12, gain: 0.16, type: 'triangle' });
    if (events.trainIn) audio.train();

    // Quests can complete on a timer alone (reach N residents, etc.).
    hudT += dt;
    if (hudT > 0.5){
      hudT = 0;
      const q = state.checkQuest();
      if (q){
        ui.questDone();
        audio.coins();
        ui.toast(`✅ ${q.text} — 🪙 ${fmt(q.coins)}`, 'gold');
        queueLevels(q.levels);
      }
      ui.refresh(state);
      if (ui.panelOpen && (events.produced.length || events.ripened.length)) refreshOpenPanel();
    }

    session.saveT += dt;
    if (session.saveT > 6){ session.saveT = 0; state.save(); }
  }

  // One level-up card at a time, and never over the top of another overlay.
  if (session.levelQueue.length && !ui.panelOpen && ui.el.levelup.classList.contains('hidden')){
    const lv = session.levelQueue.shift();
    audio.levelUp();
    applyRadius();
    ui.levelUp(lv, () => ui.refresh(state));
  }

  sky.update(state.clock, dt, camera, rig.target);
  world.update(dt);
  town.update(dt, {
    night: sky.night,
    clock: state.clock,
    radius: session.lastRadius,
  });
  ui.tickPanel(dt);

  renderer.render(scene, camera);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) state.save(); });
addEventListener('beforeunload', () => state.save());

// A blank splash screen tells the player nothing. If the world fails to build,
// say so on the screen they are already looking at.
boot().catch((err) => {
  console.error(err);
  ui.boot(1, `Could not start: ${err?.message ?? err}`);
});
