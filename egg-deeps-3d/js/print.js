// The figurines page: every creature as a 3D-printable STL.
//
// The cards show the creature's coloured portrait from the game. Opening one
// shapes the printable model (printable.js) and turns it round on a stand,
// in plain white like a fresh print. The STL is made in the browser at the
// size picked at the top, so nothing is downloaded from anywhere else.

import * as THREE from '../vendor/three.module.js';
import { REALMS, RARITIES, WORLDS, PER_WORLD, CREATURES } from './data.js';
import { makeCreature, animateCreature, portrait } from './creature.js';
import { creatureMesh, creatureSTL, meshToSTL, freePrintBuffers } from './printable.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const rarityPill = (r) => `<span class="rpill ${RARITIES[r].rainbow ? 'rainbow' : ''}" style="--rc:${RARITIES[r].color}">${RARITIES[r].name}</span>`;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

const opts = { height: 60, base: true };
// Wide, flat creatures (crabs, rays, seals) would be huge at full height, so
// none is more than one and a half times as wide as it is tall: those come
// out a bit shorter instead.
const printOpts = (height = opts.height, base = opts.base) => ({ height, base, maxWidth: Math.round(height * 1.5) });
let tab = Number(new URLSearchParams(location.search).get('world')) === 2 ? 1 : 0;

// The creature posed as it is in the book, ready to be turned into a solid.
// Phase 0 fixes the pose (ears, wings, tail) so the preview and the file
// always match, and at t = 0.3 it never catches a blink.
function posed(c) {
  const m = makeCreature(c);
  m.userData.phase = 0;
  animateCreature(m, 0.3, 0);
  m.updateMatrixWorld(true);
  return m;
}

// ── Options ─────────────────────────────────────────────────────────────────

$('sizePick').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  opts.height = Number(b.dataset.h);
  $('sizePick').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  if (current) openViewer(current);
}));
$('basePick').addEventListener('change', (e) => {
  opts.base = e.target.checked;
  if (current) openViewer(current);
});

// ── Cards ───────────────────────────────────────────────────────────────────

function renderTabs() {
  $('worldTabs').innerHTML = WORLDS.map((W, w) => `<button class="wtab ${w === tab ? 'on' : ''}" data-w="${w}">${W.emoji} ${esc(W.name)}<small>${esc(W.short)} · 45 creatures</small></button>`).join('');
  $('worldTabs').querySelectorAll('.wtab').forEach((b) => b.addEventListener('click', () => {
    const w = Number(b.dataset.w);
    if (w === tab || zipping) return;
    tab = w;
    history.replaceState(null, '', w ? '?world=2' : location.pathname);
    renderTabs();
    renderRealms();
  }));
  $('zipAll').textContent = `Download all 45 from ${WORLDS[tab].name} as a zip`;
}

let paintQueue = [];
function renderRealms() {
  const realms = REALMS.slice(tab * PER_WORLD, (tab + 1) * PER_WORLD);
  $('realms').innerHTML = realms.map((r) => `
    <section class="realm">
      <h2><span>${r.emoji}</span> ${esc(r.name)} <small>Depth ${(r.index % PER_WORLD) + 1}</small></h2>
      <div class="grid">${r.creatures.map((c) => `
        <div class="fig" data-id="${c.id}" style="--rc:${RARITIES[c.rarity].color}">
          <div class="pic"><div class="ph"></div></div>
          <b>${esc(c.name)}</b>${rarityPill(c.rarity)}
          <span class="dl">3D print</span>
        </div>`).join('')}</div>
    </section>`).join('');
  $('realms').querySelectorAll('.fig').forEach((el) => el.addEventListener('click', () => openViewer(CREATURES.find((c) => c.id === el.dataset.id))));
  // Paint the portraits a few at a time so the page stays responsive.
  paintQueue = [...$('realms').querySelectorAll('.fig')];
  paintSome();
}
let painting = false;
async function paintSome() {
  if (painting) return;
  painting = true;
  while (paintQueue.length) {
    const el = paintQueue.shift();
    if (!el.isConnected) continue;
    const c = CREATURES.find((x) => x.id === el.dataset.id);
    el.querySelector('.pic').innerHTML = `<img src="${portrait(c)}" alt="${esc(c.name)}">`;
    await nextFrame();
  }
  painting = false;
}

// ── Viewer ──────────────────────────────────────────────────────────────────

const canvas = $('vCanvas');
let renderer = null, scene, camera, holder, shown = null;
let current = null, spin = 0.6, drag = null, lastT = 0, viewToken = 0, stlBlob = null;

function setupViewer() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8ac98', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(60, 120, 90);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#cfe0ff', 0.8);
  rim.position.set(-80, 40, -60);
  scene.add(rim);
  camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  holder = new THREE.Group();
  scene.add(holder);
  const stage = canvas.parentElement;
  stage.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spin }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (drag) holder.rotation.y += (e.clientX - drag.x) * 0.01, drag.x = e.clientX; });
  stage.addEventListener('pointerup', () => { drag = null; });
  requestAnimationFrame(loop);
}

function loop(t) {
  requestAnimationFrame(loop);
  if ($('viewer').classList.contains('hidden')) { lastT = t; return; }
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  if (!drag) holder.rotation.y += dt * spin;
  const stage = canvas.parentElement;
  const w = stage.clientWidth, h = stage.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
}

async function openViewer(c) {
  setupViewer();
  current = c;
  const token = ++viewToken;
  const r = REALMS[c.realm];
  $('viewer').classList.remove('hidden');
  $('vPic').src = portrait(c);
  $('vName').textContent = c.name;
  $('vWhere').innerHTML = `${r.emoji} ${esc(r.name)} · ${rarityPill(c.rarity)}`;
  $('vSize').textContent = '';
  $('vBusy').classList.remove('hidden');
  $('vDownload').disabled = true;
  if (shown) { holder.remove(shown); shown.geometry.dispose(); shown = null; }
  await nextFrame();
  await nextFrame();
  if (token !== viewToken) return;

  const mesh = creatureMesh(posed(c), printOpts());
  if (token !== viewToken) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  if (mesh.indices) geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geo.computeVertexNormals();
  // The file is Z-up in millimetres; three.js is Y-up.
  geo.rotateX(-Math.PI / 2);
  shown = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f4f0ea', roughness: 0.75, metalness: 0 }));
  holder.add(shown);
  holder.rotation.y = 0.5;
  const [sx, sy, sz] = mesh.size;
  // Back off far enough that the whole figure fits however it's turned.
  const rad = 0.5 * Math.hypot(sx, sy, sz);
  const dist = (rad / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.08;
  camera.position.set(0, sz * 0.5 + dist * 0.28, dist);
  camera.lookAt(0, sz * 0.46, 0);
  camera.near = dist * 0.05;
  camera.far = dist * 10;
  camera.updateProjectionMatrix();
  $('vBusy').classList.add('hidden');
  const tris = mesh.indices ? mesh.indices.length / 3 : mesh.positions.length / 9;
  const shrunk = sz < opts.height - 0.5 ? `<br>It's a wide one, so it comes out shorter rather than very wide.` : '';
  $('vSize').innerHTML = `${sx.toFixed(0)} × ${sy.toFixed(0)} × <b>${sz.toFixed(0)} mm</b> tall<br>${tris.toLocaleString()} triangles · one solid piece${shrunk}`;
  stlBlob = null;
  $('vDownload').disabled = false;
  $('vDownload').onclick = () => {
    if (!stlBlob) stlBlob = new Blob([meshToSTL(mesh, `Egg Deeps figurine: ${c.name}`)], { type: 'model/stl' });
    save(stlBlob, `egg-deeps-${c.id}-${opts.height}mm.stl`);
  };
}

function closeViewer() {
  $('viewer').classList.add('hidden');
  current = null;
  viewToken++;
}
$('vClose').addEventListener('click', closeViewer);
$('viewer').addEventListener('pointerdown', (e) => { if (e.target === $('viewer')) closeViewer(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeViewer(); });

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ── A whole world as one zip ────────────────────────────────────────────────

let zipping = false;
$('zipAll').addEventListener('click', async () => {
  if (zipping) return;
  zipping = true;
  const W = WORLDS[tab];
  const list = CREATURES.filter((c) => c.world === tab);
  const h = opts.height, base = opts.base;
  $('zipAll').disabled = true;
  $('zipProg').classList.remove('hidden');
  const files = [];
  try {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const r = REALMS[c.realm];
      $('zipText').textContent = `${i + 1} / ${list.length}: ${c.name}`;
      $('zipBar').style.width = `${(i / list.length) * 100}%`;
      await nextFrame();
      const stl = creatureSTL(posed(c), printOpts(h, base));
      files.push(await packed(`${String((r.index % PER_WORLD) + 1).padStart(2, '0')}-${slug(r.name)}/${c.id}.stl`, new Uint8Array(stl)));
    }
    files.push(await packed('README.txt', new TextEncoder().encode(readme(W, h, base, list))));
    $('zipBar').style.width = '100%';
    $('zipText').textContent = 'Packing the zip…';
    await nextFrame();
    save(zip(files), `egg-deeps-${W.id}-figurines-${h}mm.zip`);
    $('zipText').textContent = `Done: ${list.length} figurines.`;
  } catch (err) {
    console.error(err);
    $('zipText').textContent = 'Something went wrong making the zip. Try a single figurine instead.';
  }
  freePrintBuffers();
  $('zipAll').disabled = false;
  zipping = false;
});

function readme(W, h, base, list) {
  return [
    `Egg Deeps figurines: ${W.name}`,
    '',
    `${list.length} creatures, ${h} mm tall${base ? ', each on a round base' : ''}.`,
    'Units are millimetres, Z up, facing -Y. Each file is one solid piece.',
    'The folders go from the top of the world (01) to the bottom (09),',
    'the same order as the realms in the game.',
    '',
    'Made at https://dtalic2.github.io/gretas-space/egg-deeps-3d/print.html',
    '',
  ].join('\r\n');
}

// A plain zip. Each file is squeezed with the browser's own deflate when it
// has one (STLs shrink to about a third), or stored as it is when it doesn't.
async function packed(name, data) {
  const crc = crc32(data);
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const small = new Uint8Array(await new Response(stream).arrayBuffer());
      if (small.length < data.length) return { name, data: small, crc, size: data.length, method: 8 };
    } catch (e) { /* fall through and store it */ }
  }
  return { name, data, crc, size: data.length, method: 0 };
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 0xffffffff;
  for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = f.crc, size = f.size, stored = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, f.method, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, stored, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, f.method, true); ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, stored, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + stored;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

renderTabs();
renderRealms();
