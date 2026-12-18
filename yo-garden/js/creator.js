// Make your gardener: face, hair, clothes and hat, changed live on the 3D
// character standing in the garden.

import { OPTIONS, SKIN, HAIR_COLORS, CLOTH, EYE_COLORS, randomLook } from './character.js';
import { $, esc } from './ui.js';
import { sfx } from './audio.js';

const TABS = [
  ['face', '😊 Face'],
  ['hair', '💇 Hair'],
  ['clothes', '👕 Clothes'],
  ['hat', '🎩 Hats & glasses'],
];

export class Creator {
  constructor(onChange, onDone) {
    this.onChange = onChange;
    this.onDone = onDone;
    this.tab = 'face';
    this.look = null;
    this.spin = 0;
    $('crRandom').addEventListener('click', () => {
      sfx.pick();
      const name = this.look.name;
      this.look = { ...randomLook(Math.floor(Math.random() * 1e9)), name };
      this.changed();
    });
    $('crDone').addEventListener('click', () => {
      sfx.yay();
      this.look.name = ($('crName').value || '').trim().slice(0, 14) || 'Yo';
      this.close();
      this.onDone(this.look);
    });
    $('crName').addEventListener('input', () => { this.look.name = $('crName').value; });
    const hold = (id, d) => {
      const el = $(id);
      el.addEventListener('pointerdown', () => { this.spinDir = d; });
      addEventListener('pointerup', () => { this.spinDir = 0; });
    };
    hold('crSpinL', -1);
    hold('crSpinR', 1);
    this.spinDir = 0;
  }

  open(look) {
    this.look = { ...look };
    $('crName').value = look.name || '';
    $('creator').classList.remove('hidden');
    this.render();
  }
  close() { $('creator').classList.add('hidden'); }
  get isOpen() { return !$('creator').classList.contains('hidden'); }

  changed() {
    this.onChange(this.look);
    this.render();
  }

  render() {
    $('crTabs').innerHTML = TABS.map(([id, t]) => `<button data-tab="${id}" class="${id === this.tab ? 'on' : ''}">${t}</button>`).join('');
    $('crTabs').querySelectorAll('[data-tab]').forEach((el) => el.addEventListener('click', () => { sfx.tap(); this.tab = el.dataset.tab; this.render(); }));
    const L = this.look;
    const opts = (key, list) => `<div class="opts">${list.map(([v, label]) => `<button data-k="${key}" data-v="${v}" class="${L[key] === v ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>`;
    const cols = (key, list) => `<div class="opts">${list.map((c) => `<button class="col ${L[key] === c ? 'on' : ''}" data-k="${key}" data-v="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`;
    let h = '';
    if (this.tab === 'face') {
      h = `<h3>Skin</h3>${cols('skin', SKIN)}
        <h3>Eyes</h3>${opts('eyes', OPTIONS.eyes)}
        <h3>Eye colour</h3>${cols('eyeColor', EYE_COLORS)}
        <h3>Eyebrows</h3>${opts('brows', OPTIONS.brows)}
        <h3>Mouth</h3>${opts('mouth', OPTIONS.mouth)}
        <h3>Cheeks</h3>${opts('cheeks', OPTIONS.cheeks)}`;
    } else if (this.tab === 'hair') {
      h = `<h3>Style</h3>${opts('hair', OPTIONS.hair)}<h3>Colour</h3>${cols('hairColor', HAIR_COLORS)}`;
    } else if (this.tab === 'clothes') {
      h = `<h3>Top</h3>${opts('top', OPTIONS.top)}<h3>Top colour</h3>${cols('topColor', CLOTH)}
        ${L.top === 'dress' ? '' : `<h3>Bottoms</h3>${opts('bottom', OPTIONS.bottom)}`}
        <h3>${L.top === 'overalls' ? 'Overalls colour' : L.top === 'dress' ? 'Shoes' : 'Bottoms colour'}</h3>${L.top === 'dress' ? cols('shoes', CLOTH) : cols('bottomColor', CLOTH)}
        ${L.top === 'dress' ? '' : `<h3>Shoes</h3>${cols('shoes', CLOTH)}`}`;
    } else {
      h = `<h3>Hat</h3>${opts('hat', OPTIONS.hat)}${L.hat !== 'none' && L.hat !== 'flowers' ? `<h3>Hat colour</h3>${cols('hatColor', CLOTH)}` : ''}
        <h3>Glasses</h3>${opts('glasses', OPTIONS.glasses)}`;
    }
    $('crOpts').innerHTML = h;
    $('crOpts').querySelectorAll('[data-k]').forEach((el) => el.addEventListener('click', () => {
      sfx.tap();
      this.look[el.dataset.k] = el.dataset.v;
      this.changed();
    }));
  }
}
