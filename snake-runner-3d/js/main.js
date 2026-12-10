// ---------- Snake Runner: the conductor ----------
//
// Owns the renderer, the camera and the rules. Everything else is a module it
// drives: track for the world ahead, snake for the body, questions for the maths,
// state for what survives a run, ui for the glass, audio for the noise.
//
// The whole game is three lanes and one decision: a question hangs over the road
// and three gates carry candidate answers, one per lane. Coins between the gates
// are there to make the lanes worth weaving through — each one eaten adds a bead,
// so the snake you are steering is a running tally of how well you have done.

import * as THREE from 'three';

import { Track, LANE_X, SKY_COLOUR } from './track.js';
import { Snake } from './snake.js';
import { Questions } from './mathq.js';
import { GameState } from './state.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';

// ---------------------------------------------------------------- tuning
const BASE_SPEED = 15;
const MAX_SPEED = 34;
const SPEED_PER_ANSWER = 0.55;
const MAX_HEARTS = 3;

const COIN_R = 1.5;            // how close the mouth has to be to eat
const ANSWER_POINTS = 25;
const STREAK_BONUS = 5;
const GROW_ON_ANSWER = 4;
const SHED_ON_WRONG = 6;
const SHED_ON_BLOCK = 4;
const INVULN = 0.9;            // seconds of grace after taking a hit

const canvas = document.getElementById('scene');
const ui = new UI();
const audio = new Audio();
const state = new GameState();
const questions = new Questions();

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
scene.fog = new THREE.Fog(SKY_COLOUR, 70, 205);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2000);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight(0xdff2ff, 0x4d8a3c, 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff4dd, 1.5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 90;
// A tight shadow frustum that rides along with the snake — a wide one over an
// endless road would be all blur and no shadow.
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -22 });
sun.shadow.bias = -0.0012;
scene.add(sun);
scene.add(sun.target);

// ---------------------------------------------------------------- world
let track, snake;

const run = {
  score: 0, coins: 0, correct: 0, wrong: 0,
  hearts: MAX_HEARTS, maxHearts: MAX_HEARTS,
  length: 6, streak: 0,
  speed: BASE_SPEED, lane: 1,
  inv: 0, coinsSincePop: 0,
  live: false, dying: 0,
};

const session = { paused: true, booted: false, shake: 0 };
const clock = new THREE.Clock();

const heat = () => THREE.MathUtils.clamp((run.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);

// ---------------------------------------------------------------- boot
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot(){
  ui.boot(0.1, 'Rolling out the road…');
  await nextFrame();
  track = new Track(scene);
  track.onNeedQuestion = () => questions.next(heat());

  ui.boot(0.55, 'Hatching a snake…');
  await nextFrame();
  state.load();
  questions.setTables(state.tables);
  snake = new Snake(scene, state.skin);

  ui.boot(0.85, 'Scattering the coins…');
  await nextFrame();
  bindInput();
  camera.position.set(0, 6, -10);

  ui.boot(1, 'Ready.');
  await nextFrame();
  ui.hideBoot();
  ui.showHud();
  ui.el.btnSound.textContent = state.sound ? '🔊' : '🔇';
  audio.setEnabled(state.sound);

  session.booted = true;
  ui.showStart(state, startRun);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- a run
function startRun(){
  audio.unlock();
  ui.hideStart();
  ui.hideOver();

  run.score = 0; run.coins = 0; run.correct = 0; run.wrong = 0;
  run.hearts = MAX_HEARTS; run.length = 6; run.streak = 0;
  run.speed = BASE_SPEED; run.lane = 1; run.inv = 0; run.coinsSincePop = 0;
  run.live = true; run.dying = 0;

  questions.setTables(state.tables);
  track.reset();
  snake.setSkin(state.skin);
  snake.reset(0, 0);
  session.paused = false;
  session.shake = 0;
  clock.getDelta();

  ui.toast(`Practising the ${state.tables.join(', ')} times tables`, 'good');
}

function endRun(){
  run.live = false;
  const isBest = run.score > state.best;
  const fresh = state.bank({
    coins: run.coins, score: run.score, length: run.length,
    correct: run.correct, wrong: run.wrong,
  });
  audio.gameOver();
  if (fresh.length) setTimeout(() => audio.unlockFanfare(), 700);
  ui.showOver(run, state, fresh, isBest);
}

// ---------------------------------------------------------------- events
/** Screen-space feedback for something that happened in the world. */
function popAt(worldPos, text, kind){
  const v = worldPos.clone().project(camera);
  if (v.z > 1) return;
  ui.pop(text, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, kind);
}

function takeCoin(pos){
  run.coins++;
  run.score++;
  run.length++;
  snake.grow(1);
  audio.coin();
  audio.grow(run.length);

  // One pop per coin on a long trail would be a blizzard, so they are batched.
  run.coinsSincePop++;
  if (run.coinsSincePop >= 5){
    popAt(pos, `+${run.coinsSincePop}`, 'coin');
    run.coinsSincePop = 0;
  }
}

function answerGate(row){
  const chosen = nearestLane(snake.headPosition.x);
  const correct = chosen === row.q.correctLane;
  track.resolveRow(row, chosen, correct);

  const at = new THREE.Vector3(LANE_X[chosen], 2.6, row.z);

  if (correct){
    run.correct++;
    run.streak++;
    const gain = ANSWER_POINTS + (run.streak - 1) * STREAK_BONUS;
    run.score += gain;
    run.length += GROW_ON_ANSWER;
    snake.grow(GROW_ON_ANSWER);
    run.speed = Math.min(MAX_SPEED, run.speed + SPEED_PER_ANSWER);
    audio.right();
    ui.flash('good');
    popAt(at, `+${gain}`, 'good');
    if (run.streak === 3) ui.toast('Three in a row 🔥', 'good');
    if (run.streak === 8) ui.toast('Eight in a row! Unstoppable', 'good');
  } else {
    run.wrong++;
    run.streak = 0;
    audio.wrong();
    ui.flash('bad');
    popAt(at, `${row.q.text} = ${row.q.right}`, 'bad');
    ui.toast(`${row.q.text} = ${row.q.right}`, 'bad');
    damage(SHED_ON_WRONG);
  }
}

/** Lose a heart and a chunk of tail. Shared by wrong answers and roadblocks. */
function damage(shed){
  const lost = snake.shed(shed);
  run.length = Math.max(3, run.length - lost);
  snake.flinchNow();
  session.shake = 1;
  run.inv = INVULN;
  run.hearts--;
  audio.resetStreak();

  if (run.hearts <= 0){
    run.hearts = 0;
    // Starts just above zero, not at 1 — it is a stopwatch the coast-down reads
    // from, and starting it at 1 drove the speed factor straight to zero and
    // froze the snake on the spot instead of letting it run out of momentum.
    run.dying = 0.0001;
    audio.crash();
  }
}

const nearestLane = (x) => {
  let best = 0, bd = Infinity;
  for (let i = 0; i < LANE_X.length; i++){
    const d = Math.abs(x - LANE_X[i]);
    if (d < bd){ bd = d; best = i; }
  }
  return best;
};

// ---------------------------------------------------------------- input
function steer(dir){
  if (!run.live || session.paused || ui.anyPanelOpen) return;
  const next = THREE.MathUtils.clamp(run.lane + dir, 0, 2);
  if (next !== run.lane){ run.lane = next; audio.ui(); }
}

function togglePause(force){
  if (!run.live || ui.el.start.classList.contains('hidden') === false) return;
  if (!ui.el.over.classList.contains('hidden')) return;
  session.paused = force !== undefined ? force : !session.paused;
  if (session.paused) ui.showPaused(); else { ui.hidePaused(); clock.getDelta(); }
}

function toggleSound(){
  audio.unlock();
  state.sound = !state.sound;
  audio.setEnabled(state.sound);
  state.save();
  ui.el.btnSound.textContent = state.sound ? '🔊' : '🔇';
}

function bindInput(){
  // Matched on `code` *and* `key`. `code` is the right thing to use — it is the
  // physical key, so it survives other layouts — but it comes through empty from
  // some remote and synthetic input paths, and a runner where the arrow keys
  // silently do nothing is not a runner. `key` is the belt to that braces.
  const hit = (e, code, ...keys) => e.code === code
    || keys.includes((e.key || '').toLowerCase());

  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    audio.unlock();

    if (hit(e, 'ArrowLeft', 'arrowleft') || hit(e, 'KeyA', 'a')) return steer(-1);
    if (hit(e, 'ArrowRight', 'arrowright') || hit(e, 'KeyD', 'd')) return steer(1);
    if (hit(e, 'Space', ' ', 'spacebar') || hit(e, 'Escape', 'escape', 'esc')){
      e.preventDefault();
      return togglePause();
    }
    if (hit(e, 'KeyM', 'm')) return toggleSound();
    if (hit(e, 'Enter', 'enter')){
      if (!ui.el.over.classList.contains('hidden')) startRun();
      else if (!ui.el.start.classList.contains('hidden')) startRun();
    }
  });

  // Touch: a swipe steers, and so does a tap on either side of the screen. Both,
  // because a tap is quicker under pressure but a swipe is what thumbs expect.
  // The gesture is only ours if we saw its *press* on the canvas. Tapping a
  // button that hides an overlay drops the release onto the canvas underneath,
  // and without this the tap on "Play" would steer you into a lane on frame one.
  let sx = 0, sy = 0, st = 0, pid = null, moved = false;
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    sx = e.clientX; sy = e.clientY; st = performance.now();
    pid = e.pointerId; moved = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pid !== e.pointerId || moved) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(e.clientY - sy)){
      steer(dx > 0 ? 1 : -1);
      moved = true;
    }
  });
  const endTouch = (e) => {
    if (pid !== e.pointerId) return;
    if (!moved && performance.now() - st < 400){
      steer(e.clientX < innerWidth / 2 ? -1 : 1);
    }
    pid = null; st = 0;
  };
  canvas.addEventListener('pointerup', endTouch);
  canvas.addEventListener('pointercancel', endTouch);

  // A laptop trackpad never fires a drag for a two-finger swipe — it arrives as
  // a wheel event with deltaX. One lane per gesture, with a cooldown, so a long
  // flick does not skate across the whole road.
  //
  // The sign is inverted on purpose. With macOS natural scrolling, swiping two
  // fingers *left* pushes the view right and reports deltaX positive, so taking
  // the sign at face value sends the snake the opposite way to your fingers.
  // What matters is that the snake follows the hand: swipe left, go left.
  let wheelLock = 0;
  addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) < 6 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    const now = performance.now();
    if (now < wheelLock) return;
    wheelLock = now + 240;
    steer(e.deltaX > 0 ? -1 : 1);
  }, { passive: true });

  ui.el.btnL.addEventListener('pointerdown', (e) => { e.preventDefault(); steer(-1); });
  ui.el.btnR.addEventListener('pointerdown', (e) => { e.preventDefault(); steer(1); });
  ui.el.btnPause.addEventListener('click', () => togglePause());
  ui.el.btnSound.addEventListener('click', toggleSound);

  ui.el.btnPlay.addEventListener('click', () => { audio.ui(); startRun(); });
  ui.el.btnAgain.addEventListener('click', () => { audio.ui(); startRun(); });
  ui.el.btnMenu.addEventListener('click', () => {
    audio.ui();
    ui.hideOver();
    ui.showStart(state, startRun);
  });
  ui.el.btnResume.addEventListener('click', () => togglePause(false));
  ui.el.btnQuit.addEventListener('click', () => {
    togglePause(false);
    run.live = false;
    ui.hidePaused();
    ui.showStart(state, startRun);
  });

  ui.bindTables(state, audio);

  ui.el.btnSkins.addEventListener('click', () => { audio.ui(); ui.showSkins(state); });
  ui.el.skinsClose.addEventListener('click', () => { audio.ui(); ui.hideSkins(); });
  ui.el.skinGrid.addEventListener('click', (e) => {
    const b = e.target.closest('.skin');
    if (!b) return;
    if (!state.wear(b.dataset.s)){
      audio.deny();
      ui.toast('Earn more coins to unlock that one', 'bad');
      return;
    }
    audio.ui();
    snake.setSkin(state.skin);
    ui.renderSkins(state);
  });

  ui.el.btnHelp.addEventListener('click', () => { audio.ui(); ui.showHelp(); });
  ui.el.helpClose.addEventListener('click', () => { audio.ui(); ui.hideHelp(); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && run.live && !session.paused) togglePause(true);
  });
}

// ---------------------------------------------------------------- camera
const camWant = new THREE.Vector3();
const lookWant = new THREE.Vector3();

function updateCamera(dt){
  const h = snake.headPosition;

  // The camera trails the head in x rather than matching it, so a lane change
  // reads as the snake moving across the screen instead of the world sliding.
  camWant.set(h.x * 0.62, 7.3, h.z - 12.6);
  camera.position.lerp(camWant, Math.min(1, dt * 6));

  lookWant.set(h.x * 0.35, 2.1, h.z + 11);
  camera.lookAt(lookWant);

  if (session.shake > 0){
    session.shake = Math.max(0, session.shake - dt * 2.6);
    const s = session.shake * session.shake * 0.55;
    camera.position.x += (Math.random() - 0.5) * s * 2;
    camera.position.y += (Math.random() - 0.5) * s * 2;
    camera.rotation.z += (Math.random() - 0.5) * s * 0.12;
  }

  sun.position.set(h.x + 14, 30, h.z + 12);
  sun.target.position.set(h.x, 0, h.z + 6);
}

// ---------------------------------------------------------------- frame
function frame(){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  if (!session.booted) return;

  const active = run.live && !session.paused && !ui.anyPanelOpen;

  // --- the snake -----------------------------------------------------------
  let speed = run.speed;
  if (run.dying > 0){
    // On the last heart the run coasts to a stop before the panel appears, so
    // the crash is something you watch rather than a cut to a menu.
    run.dying += dt;
    speed = run.speed * Math.max(0, 1 - run.dying * 0.8);
    if (run.dying > 1.35 && run.live) endRun();
  } else if (!active){
    speed = 0;
  }

  snake.update(dt, speed, LANE_X[run.lane], active || run.dying > 0);
  const headZ = snake.headPosition.z;

  track.update(active || run.dying > 0 ? dt : dt * 0.15, headZ, heat());

  // --- pickups and collisions ---------------------------------------------
  if (active && run.dying === 0){
    const mouth = snake.mouthPosition();

    track.collectCoins(mouth, COIN_R, (p) => takeCoin(p));

    run.inv = Math.max(0, run.inv - dt);
    if (run.inv <= 0){
      const b = track.hitBlock(mouth, 0.95);
      if (b){
        track.removeBlock(b);
        audio.crash();
        ui.flash('bad');
        popAt(b.mesh.position.clone().setY(2), 'Ouch!', 'bad');
        damage(SHED_ON_BLOCK);
      }
    }

    const row = track.pendingGate(headZ);
    if (row) answerGate(row);
  }

  // --- the question board --------------------------------------------------
  const cur = track.currentQuestion(headZ);
  if (cur){
    if (!cur.shownFrom) cur.shownFrom = Math.max(1, cur.z - headZ);
    ui.question(`${cur.q.text} = ?`, (cur.z - headZ) / cur.shownFrom);
  } else {
    ui.question(null, 0);
  }

  ui.hud(run, state);
  updateCamera(dt);
  renderer.render(scene, camera);
}

boot();

// A handle for poking at things from the console.
Object.assign(window, {
  __sr: {
    get run(){ return run; },
    state, session, camera, scene,
    get snake(){ return snake; },
    get track(){ return track; },
    grow: (n) => snake.grow(n),
  },
});
