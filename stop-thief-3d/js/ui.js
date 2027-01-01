// ---------- Everything drawn over the picture ----------
// Menus, wanted posters, the chase bar, speech bubbles and prompts are ordinary HTML.

import { CASES, LEVELS, RANKS, rankFor } from './cases.js';
import { totalStars } from './save.js';
import { sfx, setSound, setMusic } from './audio.js';
import { PLACES } from './town.js';
import { OFFICERS, officer } from './characters.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3 1.7 9.3l7.2-.9z"/></svg>';
const CUFF =
  '<svg viewBox="0 0 32 20"><g fill="none" stroke="currentColor" stroke-width="3.2"><circle cx="8" cy="11" r="6"/><circle cx="24" cy="11" r="6"/><path d="M14 8h4"/></g></svg>';
const LOCK =
  '<svg viewBox="0 0 24 24"><path d="M6 10V7a6 6 0 0 1 12 0v3h1a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a1 1 0 0 1 1-1zm3 0h6V7a3 3 0 0 0-6 0z"/></svg>';
export const stars = (n, of = 3) =>
  `<span class="stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;

const HINTS = {
  steer: ['Run!', 'Use <b>←</b> and <b>→</b> to steer', '<b>Drag</b> left and right to steer'],
  jump: ['Jump!', 'Press <b>↑</b> to jump over low things', '<b>Swipe up</b> to jump over low things'],
  slide: ['Slide!', 'Press <b>↓</b> to slide under bars', '<b>Swipe down</b> to slide under bars'],
  grab: ['He’s close!', 'Line up behind him and press <b>SPACE</b> to dive', 'Line up behind him and tap <b>GRAB!</b>'],
  siren: ['Siren ready!', 'Press <b>SPACE</b> to smash through everything', 'Tap <b>SIREN</b> to smash through everything'],
  banana: ['Banana skin!', 'Steer round it or jump over', 'Steer round it or jump over'],
  rollbarrel: ['Rolling barrel!', 'Jump it!', 'Swipe up to jump it!'],
  snowball: ['Giant snowball!', 'Get out of its way or jump it', 'Get out of its way or jump it'],
  bomb: ['Smoke bomb!', 'It’s hard to see in there – steer round it', 'It’s hard to see in there – steer round it'],
  plane: ['You’re flying!', '<b>←</b> <b>→</b> to steer, <b>↑</b> for a barrel roll', '<b>Drag</b> to steer, <b>swipe up</b> for a barrel roll'],
  drone: ['Drone away!', 'It will drop a net on him – catch up!', 'It will drop a net on him – catch up!'],
  boat: ['He’s got a boat!', 'Fetch a plane or a drone to stop him', 'Fetch a plane or a drone to stop him'],
  // when the plane and drone are always there
  pilot: ['You’re the pilot!', '<b>←</b> <b>→</b> steer, <b>↑</b> barrel roll, <b>↓</b> swoop down', '<b>Drag</b> to steer, <b>swipe up</b> to roll, <b>swipe down</b> to swoop'],
  dodge: ['Mind the sky!', 'Steer round things, or press <b>↑</b> to roll right through', 'Steer round things, or <b>swipe up</b> to roll right through'],
  lifted: ['Trick in the air!', 'Steer round it, or press <b>↑</b> to roll right through', 'Steer round it, or <b>swipe up</b> to roll right through'],
  cuffs: ['Good drone!', 'Handcuffs slow him down. Catch up!', 'Handcuffs slow him down. Catch up!'],
  sink: ['He’s got a boat!', 'Two pairs of handcuffs will stop it', 'Two pairs of handcuffs will stop it'],
  jackbox: ['Jack-in-the-box!', 'Don’t run into the spring', 'Don’t run into the spring'],
};

/** Most crooks are "he"; Lady Lightfinger is "she". */
const HER = { he: 'she', him: 'her', his: 'her' };
const her = t =>
  t.replace(/\b(he|him|his)\b/gi, w => {
    const h = HER[w.toLowerCase()];
    return w === w.toLowerCase() ? h : w === w.toUpperCase() ? h.toUpperCase() : h[0].toUpperCase() + h.slice(1);
  });

export class UI {
  constructor(app) {
    this.app = app;
    this.mug = {};
    this.last = {};
    this.floats = [];
    document.querySelectorAll('[data-go]').forEach(b =>
      b.addEventListener('click', () => {
        sfx.click();
        this.app.go(b.dataset.go);
      }),
    );
    $('action').addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      app.input.press('action');
    });
    $('pauseBtn').addEventListener('click', () => app.go('pause'));
    // choosing an officer: arrows, arrow keys, or drag to turn them round
    $('offPrev').addEventListener('click', () => this.step(-1));
    $('offNext').addEventListener('click', () => this.step(1));
    addEventListener('keydown', e => {
      if (document.body.dataset.screen !== 'officers' || e.repeat) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.step(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.step(1);
      else if (e.code === 'Escape') app.go('title');
    });
    const turn = $('turn');
    let at = null;
    turn.addEventListener('pointerdown', e => {
      if (e.target !== turn) return;
      at = e.clientX;
      app.game.held = true;
      turn.setPointerCapture?.(e.pointerId);
    });
    turn.addEventListener('pointermove', e => {
      if (at === null) return;
      const d = e.clientX - at;
      at = e.clientX;
      app.game.turn += d * 0.011;
      app.game.spin = Math.max(-5, Math.min(5, d * 0.35));
    });
    for (const t of ['pointerup', 'pointercancel'])
      turn.addEventListener(t, () => {
        at = null;
        app.game.held = false;
      });
  }
  /** The next officer along. */
  step(d) {
    const ids = Object.keys(OFFICERS),
      i = ids.indexOf(this.app.save.officer);
    this.app.pick(ids[(Math.max(0, i) + d + ids.length) % ids.length]);
    this.officers();
  }
  get touch() {
    return this.app.input.touch;
  }

  // ---------- screens ----------
  show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === name));
    document.body.dataset.screen = name || '';
    if (name === 'board') this.board();
    if (name === 'title') this.title();
    if (name === 'options') this.options();
    if (name === 'officers') this.officers();
    const s = $(name || 'x');
    s?.querySelector('.scroll')?.scrollTo(0, 0);
    if (!this.touch) s?.querySelector('[autofocus],.btn.main')?.focus({ preventScroll: true });
  }
  loading(p, text) {
    $('loadBar').style.transform = `scaleX(${p})`;
    if (text) $('loadText').textContent = text;
  }
  busy(on, text) {
    $('loading').classList.toggle('on', on);
    if (on) this.loading(0.02, text);
  }

  title() {
    const sv = this.app.save,
      n = totalStars(sv),
      r = rankFor(n),
      next = RANKS.find(q => q.stars > n);
    $('rank').innerHTML =
      `<b>${r.name} ${officer(sv.officer).name}</b><span>${stars(1, 1)} ${n} / 15${next ? ` · ${next.stars - n} more for ${next.name}` : ' · top of the force!'}</span><div class="bar"><i style="transform:scaleX(${next ? Math.max(0.03, (n - r.stars) / (next.stars - r.stars)) : 1})"></i></div>`;
    $('offSub').textContent = `You are ${officer(sv.officer).name}`;
    const i = this.app.nextCase(),
      c = CASES[i];
    $('playSub').textContent = n >= 15 || sv.stars[c.id] ? `Again: ${c.name}` : `Case ${i + 1}: ${c.name}`;
    $('patrolBtn').classList.toggle('locked', !sv.stars.stan);
    $('patrolSub').textContent = sv.stars.stan ? (sv.best ? `Best: ${sv.best} caught` : 'How many can you catch?') : 'Catch Sticky Stan first';
  }

  officers() {
    const sv = this.app.save,
      o = officer(sv.officer),
      row = $('offRow');
    $('offName').textContent = `Officer ${o.name}`;
    $('offLine').textContent = o.line;
    $('offTake').textContent = `Go, ${o.name}!`;
    if (row.children.length !== Object.keys(OFFICERS).length) {
      row.innerHTML = '';
      for (const [id, q] of Object.entries(OFFICERS)) {
        const b = el('button', 'chip', `<i></i><span>${q.name}</span>`);
        b.dataset.id = id;
        b.addEventListener('click', () => {
          this.app.pick(id);
          this.officers();
        });
        row.append(b);
      }
    }
    const dress = () => {
      for (const b of row.children) {
        b.classList.toggle('on', b.dataset.id === this.app.save.officer);
        const m = this.mug[`cop:${b.dataset.id}`];
        if (m) b.firstChild.style.backgroundImage = `url(${m})`;
      }
    };
    dress();
    this.app.photos(Object.keys(OFFICERS)).then(dress);
  }

  board() {
    $('locker').textContent = `Officer ${officer(this.app.save.officer).name}’s locker`;
    const sv = this.app.save,
      box = $('posters');
    box.innerHTML = '';
    CASES.forEach((c, i) => {
      const open = this.app.unlocked(i),
        got = sv.stars[c.id] || 0;
      const b = el('button', `poster${open ? '' : ' shut'}${got ? ' got' : ''}`);
      b.style.setProperty('--tilt', [-2.2, 1.4, -1.1, 2.1, -1.6][i] + 'deg');
      b.innerHTML = `<em>WANTED</em><span class="pic" style="background-image:url(${this.mug[c.crook] || ''})">${open ? '' : LOCK}${got ? '<u>CAUGHT</u>' : ''}</span><strong>${open ? c.name : '? ? ?'}</strong><small>${open ? c.crime : `Catch ${CASES[i - 1].name} first`}</small>${stars(got)}<span class="where">${PLACES[c.place].name}</span>`;
      b.addEventListener('click', () => {
        if (!open) {
          sfx.no();
          b.classList.remove('shake');
          void b.offsetWidth;
          b.classList.add('shake');
          return;
        }
        sfx.click();
        this.app.go('case', i);
      });
      box.append(b);
    });
    const gear = $('gear'),
      n = totalStars(sv);
    gear.innerHTML = '';
    RANKS.filter(r => r.gear).forEach(r => {
      const have = n >= r.stars,
        on = sv.gear[r.gear];
      const b = el(
        'button',
        `gear${have ? '' : ' shut'}${on ? ' on' : ''}`,
        `<b>${r.gift}</b><span>${have ? (on ? 'Wearing it' : 'Tap to wear') : `${r.stars} stars`}</span>`,
      );
      b.addEventListener('click', () => {
        if (!have) return sfx.no();
        sfx.pop();
        sv.gear[r.gear] = !on;
        this.app.regear();
        this.board();
      });
      gear.append(b);
    });
  }

  options() {
    const s = this.app.save.settings;
    const seg = (id, opts, key, after) => {
      const box = $(id);
      box.innerHTML = '';
      for (const [v, t] of opts) {
        const b = el('button', s[key] === v ? 'on' : '', t);
        b.addEventListener('click', () => {
          s[key] = v;
          after?.(v);
          sfx.click();
          this.app.persist();
          this.options();
        });
        box.append(b);
      }
    };
    seg(
      'optLevel',
      Object.entries(LEVELS).map(([k, v]) => [k, v.name]),
      'level',
    );
    seg(
      'optRides',
      [
        ['always', 'All the time'],
        ['rings', 'From rings'],
      ],
      'rides',
    );
    $('ridesNote').textContent =
      (s.rides === 'rings' ? 'You run, and fetch them from glowing rings on the way.' : 'You fly the whole chase, and the drone keeps dropping handcuffs.') +
      (this.app.paused ? ' Changes at your next chase.' : '');
    seg(
      'optSound',
      [
        [true, 'On'],
        [false, 'Off'],
      ],
      'sound',
      setSound,
    );
    seg(
      'optMusic',
      [
        [true, 'On'],
        [false, 'Off'],
      ],
      'music',
      setMusic,
    );
    seg(
      'optQuality',
      [
        ['auto', 'Auto'],
        ['low', 'Fast'],
        ['medium', 'Nice'],
        ['high', 'Best'],
      ],
      'quality',
      () => this.app.setQuality(),
    );
    $('levelNote').textContent = {
      easy: 'Slower crooks. Great for little officers.',
      normal: 'A proper chase.',
      hard: 'Fast crooks and lots in the way.',
    }[s.level];
  }

  results(o) {
    const s = o.stats,
      box = $('resBox');
    $('results').classList.toggle('lost', !o.won);
    const line = (k, v, ok) => `<li class="${ok === undefined ? '' : ok ? 'ok' : 'no'}"><span>${k}</span><b>${v}</b></li>`;
    const before = this.app.rankBefore,
      n = totalStars(this.app.save),
      now = rankFor(n);
    if (o.patrol)
      box.innerHTML = `<h2>${o.record && s.caught ? 'New record!' : 'Shift over!'}</h2><p class="big">${s.caught} ${s.caught === 1 ? 'crook' : 'crooks'} caught</p><ul>${line('Best ever', this.app.save.best)}${line('Things smashed', s.smash)}${line('Doughnuts', s.donuts)}</ul>`;
    else if (o.won)
      box.innerHTML = `<h2>${o.c.name} is caught!</h2><div class="bigstars">${stars(o.stars)}</div><ul>${line('Caught the crook', 'Yes!', true)}${line(`Smash ${o.c.stars.smash} things`, s.smash, s.smash >= o.c.stars.smash)}${line(`No more than ${o.c.stars.bumps} bumps`, s.bumps, s.bumps <= o.c.stars.bumps)}${s.cuffed ? line('Handcuffs on target', s.cuffed) : ''}${line('Doughnuts', s.donuts)}</ul>`;
    else
      box.innerHTML = `<h2>${o.c.name} got away!</h2><p>${s.bumps > 4 ? this.app.game.wings ? 'Steer round the clouds and balloons, or roll through them, so you don’t slow down.' : 'Jump, slide and steer round things so you don’t slow down.' : 'Collect doughnuts and smash things to fill up your siren, then use it to catch up.'}</p><p class="help">Next time you’ll be a little faster.</p>`;
    const gift = o.won && !o.patrol && before && now.name !== before.name ? now : null;
    const g = $('resGift');
    g.classList.toggle('on', !!gift);
    if (gift) {
      g.innerHTML = `<b>Promoted to ${gift.name}!</b><span>You got: ${gift.gift}</span>`;
    }
    const b = $('resBtns');
    b.innerHTML = '';
    const add = (t, go, arg, main) => {
      const q = el('button', `btn${main ? ' main' : ''}`, t);
      q.addEventListener('click', () => {
        sfx.click();
        this.app.go(go, arg);
      });
      b.append(q);
    };
    const i = o.c ? CASES.indexOf(o.c) : -1;
    if (o.patrol) {
      add('Again', 'patrol', 0, 1);
    } else if (o.won && i < CASES.length - 1) {
      add('Next case', 'case', i + 1, 1);
      add('Again', 'case', i);
    } else if (o.won) {
      add('Night patrol', 'patrol', 0, 1);
      add('Again', 'case', i);
    } else add('Try again', 'case', i, 1);
    add('Case board', 'board');
    this.show('results');
    if (o.won && !o.patrol)
      $('resBox')
        .querySelectorAll('.bigstars i.on')
        .forEach((q, k) => {
          q.style.animationDelay = `${0.25 + k * 0.35}s`;
          setTimeout(() => sfx.star(k), 260 + k * 350);
        });
    if (gift) setTimeout(() => sfx.power(), 1500);
  }

  // ---------- during a chase ----------
  hud(on) {
    $('hud').classList.toggle('on', on);
    this.last = {};
    if (!on) {
      $('hint').classList.remove('on');
      $('pops').innerHTML = '';
    } else this.face(this.app.game.crook.crookId);
  }
  face(id) {
    $('faceCrook').style.backgroundImage = `url(${this.mug[id] || ''})`;
    $('faceCop').style.backgroundImage = `url(${this.mug[`cop:${this.app.save.officer}`] || ''})`;
  }
  put(key, v, fn) {
    if (this.last[key] !== v) {
      this.last[key] = v;
      fn(v);
    }
  }
  frame(o) {
    const span = 42,
      k = Math.max(0, Math.min(1, (o.gap - 1) / span));
    this.put('gap', Math.round(k * 250) / 250, v => $('chaser').style.setProperty('--k', v));
    this.put('m', Math.max(0, Math.round(o.gap)), v => ($('gapText').textContent = `${v} m`));
    this.put('near', o.can, v => {
      $('hud').classList.toggle('near', v);
    });
    this.put('don', o.donuts, v => ($('donuts').textContent = v));
    this.put('meter', Math.round((o.dash > 0 ? o.dash : o.fly > 0 && o.meter < 1 ? o.fly : o.meter) * 100), v => $('action').style.setProperty('--m', v / 100));
    this.put('mode', o.can ? 'grab' : o.dash > 0 ? 'dash' : o.meter >= 1 ? 'ready' : o.fly > 0 ? 'fly' : 'fill', v => {
      $('action').className = v;
      $('actText').textContent = v === 'grab' ? 'GRAB!' : v === 'fly' ? 'FLYING' : 'SIREN';
    });
    if (o.patrol) {
      this.put('time', Math.ceil(o.timer), v => {
        $('van').textContent = `${v}s`;
        $('van').classList.toggle('low', v <= 10);
      });
      this.put('cuffs', o.caught, v => ($('cuffs').innerHTML = `${CUFF}<b>${v}</b>`));
    } else {
      this.put('van', Math.max(0, Math.round((1 - o.crook) * 100)), v => {
        $('road').style.setProperty('--v', 1 - v / 100);
      });
      this.put('cuffs', o.left, v => {
        $('cuffs').innerHTML = o.left > 1 || o.left < this.app.game.case.grabs ? `${CUFF}<b>×${v}</b>` : '';
      });
    }
    this.put('mode2', !!o.patrol, v => $('hud').classList.toggle('patrol', v));
  }
  bumpDonut() {
    const d = $('donutBox');
    d.classList.remove('hop');
    void d.offsetWidth;
    d.classList.add('hop');
  }
  /** Say he or she to suit whoever is being chased. */
  who(t) {
    return this.app.game?.crook?.crookId === 'light' ? her(t) : t;
  }
  pop(t, cls = '') {
    t = this.who(t);
    const p = el('div', `pop ${cls}`, t);
    const box = $('pops');
    if (cls.includes('smash') || cls.includes('huge')) box.querySelectorAll('.smash,.huge').forEach(q => q.remove());
    while (box.children.length > 2) box.firstChild.remove();
    box.append(p);
    setTimeout(() => p.remove(), cls.includes('warn') || cls.includes('big') ? 1700 : 950);
  }
  hint(id) {
    const h = HINTS[id],
      b = $('hint');
    if (!h) return;
    b.innerHTML = `<b class="t">${this.who(h[0])}</b><span>${this.who(this.touch ? h[2] : h[1])}</span>`;
    b.classList.add('on');
    clearTimeout(this.ht);
    this.ht = setTimeout(() => b.classList.remove('on'), 3600);
  }
  card(c) {
    const b = $('card');
    if (!c) {
      b.classList.remove('on');
      return;
    }
    const g = this.app.game;
    b.innerHTML = g.patrol
      ? `<em>NIGHT PATROL</em><strong>${c.name}</strong><span>Catch as many as you can before your shift ends!</span>`
      : `<em>CASE ${CASES.indexOf(c) + 1} · ${PLACES[c.place].name}</em><strong>${c.name}</strong><span>${c.crime}</span>`;
    b.classList.add('on');
  }
  stamp(t, cls = '') {
    if (t) t = this.who(t);
    const s = $('stamp');
    if (!t) {
      s.className = '';
      return;
    }
    s.textContent = t;
    s.className = '';
    void s.offsetWidth;
    s.className = `on ${cls}`;
  }
  say(t, at) {
    const s = $('say');
    if (!t) {
      s.classList.remove('on');
      this.sayAt = null;
      return;
    }
    s.textContent = t;
    this.sayAt = at;
    s.classList.add('on');
  }
  float(t, at, cls) {
    const f = el('div', `float ${cls}`, t);
    $('floats').append(f);
    const o = { f, at, t: 0 };
    this.floats.push(o);
    setTimeout(
      () => {
        f.remove();
        this.floats.splice(this.floats.indexOf(o), 1);
      },
      cls === 'mark' ? 900 : 650,
    );
  }
  /** Keep bubbles pinned to things in the 3D world. */
  track() {
    const g = this.app.game;
    const put = (e, at, top = -1e4) => {
      const q = g.project(at);
      q.y = Math.max(q.y, top);
      e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
      e.style.visibility = q.ok ? 'visible' : 'hidden';
    };
    if (this.sayAt) put($('say'), this.sayAt, $('say').offsetHeight * 1.5 + 10); // never off the top
    for (const o of this.floats) put(o.f, o.at);
  }
}
