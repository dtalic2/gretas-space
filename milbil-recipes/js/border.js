// ---------- Milbils round the edge of the screen ----------
//
// Every Milbil bought in the shop takes the next place round the border:
// along the top, down the right, back along the bottom and up the left. They
// bob about, cheer when a recipe is finished, and say something when tapped.

import { castHTML, who } from './cast.js';
import { state, onChange } from './store.js';

// What each Milbil costs. Greta's own five drawings cost gems (from hard
// recipes); everybody else costs stars.
export const PRICES = {
  petal: { gems: 1 }, sunny: { gems: 1 }, scoop: { gems: 2 }, hattie: { gems: 2 }, chomp: { gems: 3 },
  common: { stars: 1 }, sprouty: { stars: 1 }, giggle: { stars: 1 }, toothy: { stars: 1 }, snooze: { stars: 1 },
  chef: { stars: 2 }, freckles: { stars: 2 }, brainy: { stars: 2 }, sporty: { stars: 2 }, cosy: { stars: 2 },
  doodle: { stars: 2 }, bobbin: { stars: 2 }, puddle: { stars: 2 }, fizz: { stars: 2 }, tumble: { stars: 2 },
  gus: { stars: 2 }, zig: { stars: 2 }, marzi: { stars: 3 }, farmer: { stars: 3 }, bowtie: { stars: 3 },
  party: { stars: 3 }, blossom: { stars: 3 }, scoopy: { stars: 3 }, floaty: { stars: 3 }, wizzle: { stars: 4 },
  starry: { stars: 4 }, boo: { stars: 4 }, golden: { stars: 6 }, royal: { stars: 8 }, rainbow: { stars: 10 },
};

const SAYINGS = ['Yum!', 'Let’s cook!', 'Is it ready yet?', 'More cheesecake!', 'I’m hungry!', 'Smells good!',
  'Can I lick the spoon?', 'Tick, tick, tick!', 'Ooh, sprinkles!', 'Wash your hands!', 'Best chef ever!',
  'Pancakes please!', 'Nom nom nom', 'Save me a slice!'];

let el;

/** How big a place on the border is, for this screen. */
export function slotSize() {
  return innerWidth < 640 ? 40 : 58;
}

function slots() {
  const S = slotSize();
  const W = innerWidth, H = innerHeight;
  const out = [];
  const nx = Math.max(1, Math.floor((W - S * 0.2) / (S * 1.08)));
  const ny = Math.max(0, Math.floor((H - S * 2.2) / (S * 1.08)));
  const gx = (W - nx * S) / (nx + 1);
  const gy = ny ? (H - 2 * S - ny * S) / (ny + 1) : 0;
  for (let i = 0; i < nx; i++) out.push({ x: gx + i * (S + gx), y: 2, edge: 'top' });
  for (let i = 0; i < ny; i++) out.push({ x: W - S - 2, y: S + gy + i * (S + gy), edge: 'right' });
  for (let i = nx - 1; i >= 0; i--) out.push({ x: gx + i * (S + gx), y: H - S - 2, edge: 'bottom' });
  for (let i = ny - 1; i >= 0; i--) out.push({ x: 2, y: S + gy + i * (S + gy), edge: 'left' });
  return out;
}

export function drawBorder() {
  el ||= document.getElementById('border');
  const S = slotSize();
  document.documentElement.style.setProperty('--edge', `${S}px`);
  const shown = state.border.filter(b => !b.away);
  const places = slots();
  el.classList.toggle('empty', !shown.length);
  el.innerHTML = shown.slice(0, places.length).map((b, k) => {
    const p = places[k];
    return `<button class="mb ${p.edge}" data-uid="${b.uid}" style="left:${p.x}px;top:${p.y}px;width:${S}px;height:${S}px;` +
      `animation-delay:${-(k * 0.37) % 2}s" aria-label="${who(b.id).name}">${castHTML(b.id)}</button>`;
  }).join('') + (shown.length > places.length
    ? `<span class="more">+${shown.length - places.length} more Milbils waiting for room</span>` : '');
}

/** Everybody on the border jumps for joy. */
export function cheer() {
  el ||= document.getElementById('border');
  el.querySelectorAll('.mb').forEach((m, k) => {
    m.classList.remove('cheer');
    void m.offsetWidth;
    m.style.setProperty('--d', `${(k % 12) * 0.05}s`);
    m.classList.add('cheer');
  });
}

export function initBorder() {
  el = document.getElementById('border');
  drawBorder();
  addEventListener('resize', () => drawBorder());
  onChange(() => drawBorder());
  el.addEventListener('click', (e) => {
    const m = e.target.closest('.mb');
    if (!m) return;
    m.classList.remove('hop');
    void m.offsetWidth;
    m.classList.add('hop');
    document.querySelectorAll('.say').forEach(s => s.remove());
    const say = document.createElement('div');
    say.className = 'say';
    say.textContent = SAYINGS[Math.random() * SAYINGS.length | 0];
    const r = m.getBoundingClientRect();
    say.style.left = `${Math.min(innerWidth - 170, Math.max(8, r.left + r.width / 2 - 60))}px`;
    say.style.top = `${r.top < innerHeight / 2 ? r.bottom + 6 : r.top - 44}px`;
    document.body.appendChild(say);
    setTimeout(() => say.remove(), 1800);
  });
}
