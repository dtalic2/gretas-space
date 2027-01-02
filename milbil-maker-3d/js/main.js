// ---------- The page ----------

import { COLOURS, PAINTS, PARTS, SIZES, CAST, PLAIN, WHITE } from './data.js';
import { stage } from './view.js';
import { stl, threeMF } from './files.js';

const $ = (id) => document.getElementById(id);
const SAVE = 'milbil-maker-3d-v1';
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const colourName = (hex) => COLOURS.find(c => c[0] === hex)?.[1] || { '#ff9db8': 'Blush' }[hex] || hex;

// ---------- What's been chosen ----------

const state = { who: 'chomp', look: { ...CAST[0].look }, size: 'm', spools: 4, through: false, keyring: false, paint: 'line' };
try {
  // Only take back what this version of the page still has.
  const old = JSON.parse(localStorage.getItem(SAVE)) || {};
  for (const p of PARTS) if (p.kinds.some(k => k[0] === old.look?.[p.id])) state.look[p.id] = old.look[p.id];
  for (const p of PAINTS) if (COLOURS.some(c => c[0] === old.look?.[p.id]) || (p.id === 'hatc' && old.look?.hatc === '')) state.look[p.id] = old.look[p.id];
  if (SIZES.some(s => s[0] === old.size)) state.size = old.size;
  if ([0, 1, 4].includes(old.spools)) state.spools = old.spools;
  state.through = !!old.through; state.keyring = !!old.keyring;
  if (old.look) state.who = CAST.some(c => c.id === old.who) ? old.who : '';
} catch { /* start fresh */ }
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch { /* never mind */ } };

// ---------- Drawing the choices ----------

const mini = ({ line, fill, tummy }) => `<svg viewBox="0 0 40 48" aria-hidden="true"><rect x="5" y="4" width="30" height="40" rx="4" fill="${fill}" stroke="${line}" stroke-width="4"/>
  <path d="M6 24H34V41a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2Z" fill="${tummy}"/><rect x="5" y="4" width="30" height="40" rx="4" fill="none" stroke="${line}" stroke-width="4"/>
  <path d="M5 24H35" stroke="${line}" stroke-width="3"/><circle cx="15" cy="14" r="2.4" fill="#2b2233"/><circle cx="25" cy="14" r="2.4" fill="#2b2233"/></svg>`;

const chip = (kind, id, on, inside) => `<button type="button" class="chip" data-${kind}="${id}" aria-pressed="${on}">${inside}</button>`;

function draw(){
  const { look } = state;
  $('cast').innerHTML = CAST.map(c => `<button type="button" class="who" data-who="${c.id}" aria-pressed="${state.who === c.id}">
    ${c.art ? `<img src="${c.art}" alt="">` : mini(c.look)}<b>${c.name}</b></button>`).join('');
  $('paints').innerHTML = PAINTS.filter(p => p.id !== 'hatc' || look.hat !== 'none').map(p => chip('paint', p.id, state.paint === p.id,
    `<i class="${look[p.id] ? '' : 'mix'}" style="--c:${look[p.id] || '#fff'}"></i>${p.name}`)).join('');
  $('swatches').innerHTML = (state.paint === 'hatc' ? [['', 'The usual colours'], ...COLOURS] : COLOURS).map(([hex, name]) =>
    `<button type="button" class="swatch ${hex ? '' : 'mix'}" data-hex="${hex}" style="--c:${hex || '#fff'}" aria-label="${name}" title="${name}" aria-pressed="${look[state.paint] === hex}"></button>`).join('');
  $('parts').innerHTML = PARTS.map(p => `<div class="row"><h3>${p.name}</h3><div class="chips">${p.kinds.map(([id, name]) =>
    chip('kind', `${p.id}:${id}`, look[p.id] === id, name)).join('')}</div></div>`).join('');
  $('sizes').innerHTML = SIZES.map(([id, name]) => chip('size', id, state.size === id, name)).join('');
  $('spools').innerHTML = [[1, '1 colour'], [4, 'Up to 4'], [0, 'All of them']].map(([id, name]) => chip('spools', id, state.spools === id, name)).join('');
  $('through').checked = state.through; $('keyring').checked = state.keyring;
  $('throughRow').hidden = state.spools === 1;
}

// ---------- Shaping ----------

const view = stage($('canvas'));
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let asked = 0, busy = false, made = null, slow;

function shape(){
  save();
  made = null; asked++;
  $('get3mf').disabled = $('getstl').disabled = true;
  clearTimeout(slow);
  slow = setTimeout(() => { $('busy').hidden = false; }, 350);
  if (!busy) send();
}
function send(){
  busy = true;
  const { look, size, spools, through, keyring } = state;
  worker.postMessage({ id: asked, look, opts: { scale: SIZES.find(s => s[0] === size)[2], spools, through, keyring } });
}
worker.onmessage = ({ data }) => {
  busy = false;
  if (data.id !== asked) return send();        // something changed while it was working
  clearTimeout(slow);
  if (data.error) return trouble(data.error);
  $('busy').hidden = true;
  made = data.made;
  view.show(made);
  const [w, h, d] = made.size.map(v => (v / 10).toFixed(1)), used = made.parts.length;
  $('dims').textContent = `${h} cm tall, ${w} cm wide, ${d} cm deep`;
  $('filaments').innerHTML = made.parts.map(p => `<li><i style="--c:${p.hex}"></i>${colourName(p.hex)}</li>`).join('');
  $('squeezed').textContent = used < made.wanted ? (used === 1 ? 'The eyes, mouth and other bits still stand up from the surface, so you can see them in one colour or paint them.'
    : `This milbil would like ${made.wanted} colours, so the smallest bits have borrowed the nearest one.`) : '';
  $('get3mf').disabled = $('getstl').disabled = false;
  $('get3mf').hidden = used === 1;
  $('getstl').classList.toggle('main', used === 1);
};
worker.onerror = (e) => trouble(e.message);
function trouble(why){
  console.error(why);
  $('busy').hidden = false;
  $('busy').textContent = "That milbil didn't work. Try changing something, or reload the page.";
}

// ---------- Choosing ----------

const change = (fn) => { fn(); draw(); shape(); };
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset, key = Object.keys(d)[0];
  if (d.who) change(() => { const c = CAST.find(x => x.id === d.who); state.who = c.id; state.look = { ...c.look }; if (c.look.hat === 'none' && state.paint === 'hatc') state.paint = 'line'; });
  else if (d.paint){ state.paint = d.paint; draw(); }
  else if (d.hex !== undefined) change(() => { state.who = ''; state.look[state.paint] = d.hex; });
  else if (d.kind) change(() => { const [part, id] = d.kind.split(':'); state.who = ''; state.look[part] = id; if (state.look.hat === 'none' && state.paint === 'hatc') state.paint = 'line'; });
  else if (d.size) change(() => { state.size = d.size; });
  else if (d.spools) change(() => { state.spools = +d.spools; });
  else return;
  // Everything was just drawn again: put the keyboard back where it was.
  document.querySelector(`button[data-${key}="${d[key]}"]`)?.focus({ preventScroll: true });
});
$('through').addEventListener('change', e => change(() => { state.through = e.target.checked; }));
$('keyring').addEventListener('change', e => change(() => { state.keyring = e.target.checked; }));
$('surprise').addEventListener('click', () => change(() => {
  const bright = COLOURS.slice(0, 13).map(c => c[0]), some = (id, often) => (Math.random() < often ? pick(PARTS.find(p => p.id === id).kinds)[0] : 'none');
  const line = pick(bright);
  state.who = '';
  state.look = { ...PLAIN, line, limbs: Math.random() < .5 ? line : pick(bright), tummy: Math.random() < .3 ? pick(bright.filter(c => c !== line)) : WHITE,
    eyes: pick(PARTS[0].kinds)[0], mouth: pick(PARTS[1].kinds)[0], hat: some('hat', .85), badge: some('badge', .5), extra: some('extra', .45), hold: some('hold', .5),
    legs: Math.random() < .12 ? 'ghost' : 'legs' };
  if (state.look.hat === 'none' && state.paint === 'hatc') state.paint = 'line';
}));

// ---------- Taking it away ----------

const title = () => CAST.find(c => c.id === state.who)?.name || 'My milbil';
function give(bytes, ext, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = `milbil-${title().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${SIZES.find(s => s[0] === state.size)[1].toLowerCase()}.${ext}`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('get3mf').addEventListener('click', async () => { if (made) give(await threeMF(made.parts.map(p => ({ ...p, name: colourName(p.hex) })), title()), '3mf', 'model/3mf'); });
$('getstl').addEventListener('click', () => { if (made) give(stl(made.solid, title()), 'stl', 'model/stl'); });

draw();
shape();
