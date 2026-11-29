// ---------- Boot and the loop ----------

import { Game } from './state.js';
import { SpaceScene } from './scene.js';
import { UI } from './ui.js';
import { Sound } from './audio.js';
import { getSystem } from './universe.js';

const $ = (id) => document.getElementById(id);
// Lets the loading bar paint between steps. Background tabs get no animation
// frames at all, so a timer backs it up rather than leaving boot stuck.
const nextFrame = () => new Promise((r) => {
  let done = false;
  const go = () => { if (!done){ done = true; r(); } };
  requestAnimationFrame(go);
  setTimeout(go, 60);
});

function step(msg, pct){
  $('bootMsg').textContent = msg;
  $('bootBar').style.width = `${Math.round(pct * 100)}%`;
}

async function boot(){
  const game = new Game();
  const sound = new Sound();

  step('Opening the hangar…', 0.1);
  await nextFrame();
  game.load();
  if (!game.s.unlocked.includes(game.s.current)) game.s.current = 'sol';
  sound.enabled = game.s.sound;

  step('Charting a thousand asteroids…', 0.3);
  await nextFrame();
  getSystem(game.s.current);

  step('Painting the planets…', 0.55);
  await nextFrame();
  const scene = new SpaceScene($('scene'), game, $('labels'));
  scene.build(game.s.current);

  step('Waking the crew…', 0.9);
  await nextFrame();
  const ui = new UI(game, scene, sound);

  window.addEventListener('pointerdown', () => sound.unlock(), { once: false, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
  window.addEventListener('pagehide', () => game.save());
  setInterval(() => game.save(), 5000);

  step('Ready', 1);
  $('hud').classList.remove('hidden');
  $('boot').classList.add('gone');
  setTimeout(() => $('boot').remove(), 700);

  let last = performance.now();
  const loop = () => {
    const nowMs = performance.now();
    const dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    const t = Date.now() / 1000;
    game.tick(t);
    while (game.events.length) ui.onEvent(game.events.shift());
    scene.update(dt, t);
    ui.update(t, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  window.alien = { game, scene, ui };   // handy from the console
}

boot().catch((e) => {
  console.error(e);
  step(`Something went wrong: ${e.message}`, 1);
});
