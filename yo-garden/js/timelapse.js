// A little time-lapse window: one plant grows from seed to harvest in about
// ten seconds while the camera turns slowly round it, with the real-life day
// count ticking up in the corner.

import * as THREE from '../vendor/three.module.js';
import { PLANTS, POTS } from './data.js';
import { plantMesh, stageName } from './plants.js';
import { toon, G, part } from './util.js';

let R = null;

function setup() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#eaf6ff', '#8a7a5a', 1.6));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 50);
  const potGroup = new THREE.Group();
  scene.add(potGroup);
  const ground = part(scene, G.cyl(40), toon('#d8c8a0'), 0, -0.01, 0, 2.2, 0.02, 2.2);
  void ground;
  R = { canvas, renderer, scene, camera, potGroup, plant: null, raf: 0 };
}

function potFor(id) {
  const room = PLANTS[id].room;
  return room <= 1 ? 'little' : room <= 2 ? 'round' : room <= 4 ? 'big' : 'trough';
}

export function playTimeLapse(id, wrap) {
  if (!R) setup();
  stopTimeLapse();
  const def = PLANTS[id];
  const P = POTS[potFor(id)];
  wrap.innerHTML = '';
  wrap.classList.add('tl-wrap');
  wrap.appendChild(R.canvas);
  const day = document.createElement('div');
  day.className = 'day';
  const stg = document.createElement('div');
  stg.className = 'stg';
  wrap.append(day, stg);
  // pot
  const pg = R.potGroup;
  while (pg.children.length) pg.remove(pg.children[0]);
  let top;
  if (P.shape === 'round') {
    const r = P.r, h = P.h;
    const pts = [[0.001, 0], [r * 0.7, 0], [r * 0.95, h * 0.82], [r * 1.08, h * 0.84], [r * 1.1, h], [r * 0.93, h], [r * 0.9, h * 0.86], [0.001, h * 0.86]];
    pg.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28), toon(P.colors[0])));
    part(pg, G.cyl(24), toon('#4a3020'), 0, h * 0.86, 0, r * 0.92, 0.02, r * 0.92);
    top = h * 0.87;
  } else {
    part(pg, G.box(), toon(P.colors[0]), 0, P.h / 2, 0, P.w, P.h, P.d);
    part(pg, G.box(), toon('#4a3020'), 0, P.h - 0.05, 0, P.w - 0.08, 0.03, P.d - 0.08);
    top = P.h - 0.045;
  }
  const H = def.height + top;
  const spread = def.model === 'pumpkin' || def.model === 'watermelon' ? 1.6 : Math.max(0.5, def.height * 0.7);
  const dist = Math.max(H, spread) * 2.2 + 0.4;
  const realDays = Math.round(def.hours / 0.35);
  const start = performance.now();
  const DUR = 10000;
  let lastQ = -1;
  const loop = () => {
    R.raf = requestAnimationFrame(loop);
    if (!wrap.isConnected) { stopTimeLapse(); return; }
    const w = wrap.clientWidth, h = 260;
    if (R.canvas.width !== Math.round(w * R.renderer.getPixelRatio())) {
      R.renderer.setSize(w, h, false);
      R.camera.aspect = w / h;
      R.camera.updateProjectionMatrix();
    }
    const t = ((performance.now() - start) % (DUR + 2200)) / DUR;
    const g = Math.min(1, t);
    const q = Math.round(g * 160) / 160;
    if (q !== lastQ) {
      lastQ = q;
      if (R.plant) { R.scene.remove(R.plant); R.plant.geometry && R.plant.geometry.dispose(); }
      R.plant = plantMesh(id, q, 777, { potR: P.r || 0.5, potH: top, outYaw: 0.6 });
      if (R.plant) { R.plant.position.y = top; R.scene.add(R.plant); }
      day.textContent = `Day ${Math.round(q * realDays)}`;
      stg.textContent = stageName(id, q);
    }
    const a = performance.now() / 4000;
    R.camera.position.set(Math.sin(a) * dist, H * 0.75 + 0.2, Math.cos(a) * dist);
    R.camera.lookAt(0, H * 0.45, 0);
    R.renderer.render(R.scene, R.camera);
  };
  loop();
}

export function stopTimeLapse() {
  if (R && R.raf) { cancelAnimationFrame(R.raf); R.raf = 0; }
}
