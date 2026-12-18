// ---------- The arcade's own four ----------
//
// Four small games that drill the things the lessons teach: snake with times
// tables on the pellets, place value, multiples against the clock, and
// equivalent fractions floating past.
//
// **None of them pays anything.** No XP, no coins, no rank. They never call
// earn() and they never touch S.xp — the only thing a good run changes is the
// best score written beside the game's name. That is on purpose: the arcade
// is for playing, and a child who grinds Times Table Tap for an hour should
// not out-earn one who did their lessons.
//
// Every game is the same shape to the launcher:
//
//   new Game(host, { onEnd })     draws itself into host and starts
//   game.destroy()                stops every timer and listener
//
// and calls onEnd(score) exactly once when it is over.

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--){ const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);

/** The strip across the top of every game: what you are on, and how you are doing. */
function hudHTML(left, right){
  return `<div class="g-hud"><span class="g-hud-l">${left}</span><span class="g-hud-r">${right}</span></div>`;
}

const hearts = (n, of = 3) => '❤️'.repeat(n) + '🖤'.repeat(Math.max(0, of - n));

/**
 * A base that remembers what needs tearing down.
 *
 * Every game adds its timers and listeners here instead of keeping its own
 * bookkeeping, so destroy() cannot miss one and leave a loop running behind
 * the lesson you went back to.
 */
class Mini {
  constructor(host, { onEnd, buddy = '' } = {}){
    this.host = host;
    this.onEnd = onEnd || (() => {});
    this.buddy = buddy;                      // your milbil, drawn by the launcher
    this.timers = [];
    this.frame = 0;
    this.offs = [];
    this.over = false;
  }
  every(ms, fn){ const id = setInterval(fn, ms); this.timers.push(id); return id; }
  stop(id){ clearInterval(id); this.timers = this.timers.filter(t => t !== id); }
  loop(fn){                                  // a requestAnimationFrame loop
    const step = (t) => { if (this.over) return; fn(t); this.frame = requestAnimationFrame(step); };
    this.frame = requestAnimationFrame(step);
  }
  on(target, type, fn, opts){ target.addEventListener(type, fn, opts); this.offs.push(() => target.removeEventListener(type, fn, opts)); }
  $(sel){ return this.host.querySelector(sel); }
  end(score){
    if (this.over) return;
    this.over = true;
    this.halt();
    this.onEnd(score);
  }
  halt(){
    for (const t of this.timers) clearInterval(t);
    cancelAnimationFrame(this.frame);
    for (const off of this.offs) off();
    this.timers = []; this.frame = 0; this.offs = [];
  }
  destroy(){ this.over = true; this.halt(); this.host.innerHTML = ''; }
}

// ====================================================== 1 · Snake Edition ===

/** The facts the pellets ask: tables, their divisions, and a few integers. */
function snakeFact(){
  const kind = rnd(10);
  if (kind < 5){
    const a = 2 + rnd(11), b = 2 + rnd(11);
    return { q: `${a} × ${b}`, a: a * b };
  }
  if (kind < 8){
    const b = 2 + rnd(11), ans = 2 + rnd(11);
    return { q: `${b * ans} ÷ ${b}`, a: ans };
  }
  const a = 2 + rnd(18), b = 2 + rnd(18);
  return rnd(2) ? { q: `${a} + ${b}`, a: a + b } : { q: `${a + b} − ${b}`, a };
}

/** Three plausible wrong answers, near the right one and never repeating it. */
function nearMisses(right, howMany = 2){
  const out = new Set();
  let guard = 0;
  while (out.size < howMany && guard++ < 60){
    const off = pick([-12, -10, -9, -8, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12]);
    const v = right + off;
    if (v > 0 && v !== right) out.add(v);
  }
  while (out.size < howMany) out.add(right + out.size + 1);
  return [...out];
}

export class SnakeEdition extends Mini {
  static meta = {
    id: 'snake-ed', name: 'Snake Edition', icon: '🐍',
    blurb: 'Steer the snake onto the right answer. Swallow a wrong one and it costs a heart.',
    skill: 'Times tables, division facts and integers',
    how: 'Swipe, use the arrow keys, or press the buttons under the board.',
    unit: 'right',
  };

  constructor(host, opts){
    super(host, opts);
    this.W = 11; this.H = 11;
    this.lives = 3;
    this.score = 0;
    this.dir = { x: 1, y: 0 };
    this.want = { x: 1, y: 0 };
    this.snake = [{ x: 3, y: 5 }, { x: 2, y: 5 }, { x: 1, y: 5 }];
    this.speed = 460;

    host.innerHTML = `
      <div class="g-wrap snake-ed">
        ${hudHTML('<b id="sfQ">…</b>', '<span id="sfLives"></span> · <b id="sfScore">0</b>')}
        <div class="sf-board" id="sfBoard" aria-label="Snake board"></div>
        <div class="sf-pad">
          <button type="button" class="sf-key" data-d="up">▲</button>
          <div class="sf-row">
            <button type="button" class="sf-key" data-d="left">◀</button>
            <button type="button" class="sf-key" data-d="down">▼</button>
            <button type="button" class="sf-key" data-d="right">▶</button>
          </div>
        </div>
      </div>`;

    this.board = this.$('#sfBoard');
    this.cells = [];
    for (let i = 0; i < this.W * this.H; i++){
      const c = document.createElement('i');
      this.board.appendChild(c);
      this.cells.push(c);
    }

    this.on(window, 'keydown', (e) => {
      const d = { ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right',
                  w:'up', s:'down', a:'left', d:'right' }[e.key];
      if (d){ e.preventDefault(); this.steer(d); }
    });
    this.on(this.$('.sf-pad'), 'click', (e) => {
      const b = e.target.closest('[data-d]');
      if (b) this.steer(b.dataset.d);
    });
    let sx = 0, sy = 0;
    this.on(this.board, 'touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    this.on(this.board, 'touchend', (e) => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.hypot(dx, dy) < 24) return;
      this.steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    }, { passive: true });

    this.ask();
    this.draw();
    this.tick = this.every(this.speed, () => this.step());
  }

  steer(d){
    const v = { up:{x:0,y:-1}, down:{x:0,y:1}, left:{x:-1,y:0}, right:{x:1,y:0} }[d];
    // No turning straight back on yourself: that is just eating your own neck.
    if (!v || (v.x === -this.dir.x && v.y === -this.dir.y)) return;
    this.want = v;
  }

  /** A new question, and three pellets on free squares. */
  ask(){
    const fact = snakeFact();
    this.fact = fact;
    const vals = shuffle([fact.a, ...nearMisses(fact.a, 2)]);
    const taken = new Set(this.snake.map(s => `${s.x},${s.y}`));
    this.pellets = [];
    for (const v of vals){
      let x, y, guard = 0;
      do { x = rnd(this.W); y = rnd(this.H); guard++; }
      while (guard < 200 && (taken.has(`${x},${y}`) || this.pellets.some(p => p.x === x && p.y === y)));
      taken.add(`${x},${y}`);
      this.pellets.push({ x, y, v, right: v === fact.a });
    }
    this.$('#sfQ').textContent = `${fact.q} = ?`;
  }

  step(){
    this.dir = this.want;
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= this.W || head.y >= this.H) return this.bump('the wall');
    if (this.snake.some(s => s.x === head.x && s.y === head.y)) return this.bump('yourself');

    this.snake.unshift(head);
    const hit = this.pellets.find(p => p.x === head.x && p.y === head.y);
    if (hit && hit.right){
      this.score++;
      this.$('#sfScore').textContent = this.score;
      this.speed = Math.max(190, this.speed - 14);
      this.stop(this.tick);
      this.tick = this.every(this.speed, () => this.step());
      this.ask();
    } else {
      this.snake.pop();
      if (hit){ this.pellets = this.pellets.filter(p => p !== hit); this.hurt(); }
    }
    this.draw();
  }

  bump(){ this.hurt({ reset: true }); }

  hurt({ reset = false } = {}){
    this.lives--;
    this.host.classList.add('g-flash');
    setTimeout(() => this.host?.classList.remove('g-flash'), 220);
    if (this.lives <= 0){
      this.draw();                           // show the last heart going out
      return this.end(this.score);
    }
    if (reset){
      this.snake = [{ x: 3, y: 5 }, { x: 2, y: 5 }, { x: 1, y: 5 }];
      this.dir = { x: 1, y: 0 }; this.want = { x: 1, y: 0 };
      this.ask();
    }
    this.draw();
  }

  draw(){
    const q = this.$('#sfLives');
    if (q) q.textContent = hearts(Math.max(0, this.lives));
    for (const c of this.cells){ c.className = ''; c.textContent = ''; }
    for (const p of this.pellets){
      const c = this.cells[p.y * this.W + p.x];
      c.className = 'sf-pellet';
      c.textContent = p.v;
    }
    this.snake.forEach((s, i) => {
      const c = this.cells[s.y * this.W + s.x];
      c.className = i ? 'sf-body' : 'sf-head';
      if (!i) c.textContent = '';
    });
  }
}

// ================================================== 2 · Milbil Place Value ===

/** A number and one of its digits, with what that digit is actually worth. */
function placeTask(){
  const decimal = rnd(10) < 4;
  let digits, point;
  if (decimal){
    point = 1 + rnd(2);                               // 1 or 2 decimal places
    digits = Array.from({ length: 2 + point }, () => rnd(10));
    if (digits[0] === 0) digits[0] = 1 + rnd(9);
  } else {
    point = 0;
    digits = Array.from({ length: 3 + rnd(3) }, () => rnd(10));
    if (digits[0] === 0) digits[0] = 1 + rnd(9);
  }
  // Never ask about a nought: "what is the 0 worth" has a dull answer.
  const spots = digits.map((d, i) => i).filter(i => digits[i] !== 0);
  const at = pick(spots);
  const whole = digits.length - point;
  const power = whole - at - 1;                       // 2 -> hundreds, -1 -> tenths
  const value = digits[at] * Math.pow(10, power);

  const text = digits.map((d, i) => (i === at ? `<b>${d}</b>` : d))
    .map((d, i) => (point && i === whole ? '.' + d : d)).join('');
  const NAMES = { 4:'ten thousands', 3:'thousands', 2:'hundreds', 1:'tens', 0:'ones',
                  '-1':'tenths', '-2':'hundredths' };
  const say = (v) => Number(v.toFixed(2)).toString();
  const wrong = new Set();
  for (const p of [power - 2, power - 1, power + 1, power + 2]){
    if (p === power || p > 4 || p < -2) continue;
    wrong.add(say(digits[at] * Math.pow(10, p)));
  }
  const picks = shuffle([say(value), ...shuffle([...wrong]).slice(0, 3)]);
  return { text, right: say(value), picks, name: NAMES[power], digit: digits[at] };
}

export class PlaceValue extends Mini {
  static meta = {
    id: 'place-value', name: 'Milbil Place Value', icon: '🔢',
    blurb: 'A milbil points at one digit. What is that digit actually worth?',
    skill: 'Place value, whole numbers and decimals',
    how: 'Tap the right card. A wrong one costs you three seconds.',
    unit: 'right',
  };

  constructor(host, opts){
    super(host, opts);
    this.score = 0;
    this.left = 60;
    host.innerHTML = `
      <div class="g-wrap place-value">
        ${hudHTML('<b id="pvTime">60s</b>', '<b id="pvScore">0</b> right')}
        <div class="pv-card card">
          <div class="pv-who">
            <span class="pv-buddy">${this.buddy}</span>
            <p class="pv-ask">What is the <b id="pvDigit">?</b> worth?</p>
          </div>
          <div class="pv-num" id="pvNum">0000</div>
        </div>
        <div class="pv-picks" id="pvPicks"></div>
      </div>`;
    this.on(this.$('#pvPicks'), 'click', (e) => {
      const b = e.target.closest('[data-v]');
      if (b) this.answer(b, b.dataset.v);
    });
    this.next();
    this.every(1000, () => {
      if (document.hidden) return;
      this.left--;
      this.show();
      if (this.left <= 0) this.end(this.score);
    });
  }

  show(){
    const t = this.$('#pvTime');
    if (t){ t.textContent = `${Math.max(0, this.left)}s`; t.classList.toggle('low', this.left <= 10); }
  }

  next(){
    const t = placeTask();
    this.task = t;
    this.$('#pvNum').innerHTML = t.text;
    this.$('#pvDigit').textContent = t.digit;
    this.$('#pvPicks').innerHTML = t.picks
      .map(v => `<button type="button" class="pv-pick" data-v="${esc(v)}">${esc(v)}</button>`).join('');
    this.show();
  }

  answer(btn, v){
    if (this.over) return;
    if (v === this.task.right){
      this.score++;
      this.$('#pvScore').textContent = this.score;
      btn.classList.add('right');
      setTimeout(() => !this.over && this.next(), 180);
    } else {
      btn.classList.add('wrong');
      btn.disabled = true;
      this.left = Math.max(0, this.left - 3);
      this.show();
      this.host.classList.add('g-flash');
      setTimeout(() => this.host?.classList.remove('g-flash'), 220);
    }
  }
}

// ==================================================== 3 · Times Table Tap ===

export class TableTap extends Mini {
  static meta = {
    id: 'table-tap', name: 'Times Table Tap', icon: '✖️',
    blurb: 'Find every multiple in the grid before the clock runs out.',
    skill: 'Multiples and times tables, 3 to 12',
    how: 'Tap all the multiples. A wrong tap costs three seconds.',
    unit: 'found',
  };

  constructor(host, opts){
    super(host, opts);
    this.score = 0;
    this.left = 50;
    host.innerHTML = `
      <div class="g-wrap table-tap">
        ${hudHTML('<b id="ttTime">50s</b>', '<b id="ttScore">0</b> found')}
        <p class="tt-ask">Tap every multiple of <b id="ttN">3</b></p>
        <div class="tt-grid" id="ttGrid"></div>
      </div>`;
    this.on(this.$('#ttGrid'), 'click', (e) => {
      const b = e.target.closest('[data-v]');
      if (b && !b.disabled) this.tap(b, Number(b.dataset.v));
    });
    this.deal();
    this.every(1000, () => {
      if (document.hidden) return;
      this.left--;
      this.show();
      if (this.left <= 0) this.end(this.score);
    });
  }

  show(){
    const t = this.$('#ttTime');
    if (t){ t.textContent = `${Math.max(0, this.left)}s`; t.classList.toggle('low', this.left <= 10); }
  }

  deal(){
    this.n = 3 + rnd(10);                               // 3 to 12
    const want = 5 + rnd(3);                            // how many are multiples
    const nums = new Set();
    while (nums.size < want) nums.add(this.n * (2 + rnd(11)));
    this.wanted = nums.size;
    while (nums.size < 16){
      const v = 4 + rnd(140);
      if (v % this.n !== 0) nums.add(v);
    }
    this.found = 0;
    this.$('#ttN').textContent = this.n;
    this.$('#ttGrid').innerHTML = shuffle([...nums])
      .map(v => `<button type="button" class="tt-cell" data-v="${v}">${v}</button>`).join('');
    this.show();
  }

  tap(btn, v){
    if (this.over) return;
    if (v % this.n === 0){
      btn.classList.add('right');
      btn.disabled = true;
      this.score++; this.found++;
      this.$('#ttScore').textContent = this.score;
      if (this.found >= this.wanted){
        this.left += 6;                                 // a clean board buys time
        setTimeout(() => !this.over && this.deal(), 420);
      }
    } else {
      btn.classList.add('wrong');
      btn.disabled = true;
      this.left = Math.max(0, this.left - 3);
      this.show();
      this.host.classList.add('g-flash');
      setTimeout(() => this.host?.classList.remove('g-flash'), 220);
    }
  }
}

// ====================================================== 4 · Fraction Catch ===

// Every way of writing the same amount. The game floats these past and asks
// which ones match the target.
const SAME = [
  { of: 1/2,  as: ['1/2', '2/4', '4/8', '0.5', '50%', '5/10'] },
  { of: 1/4,  as: ['1/4', '2/8', '0.25', '25%', '3/12'] },
  { of: 3/4,  as: ['3/4', '6/8', '0.75', '75%', '9/12'] },
  { of: 1/3,  as: ['1/3', '2/6', '3/9', '4/12'] },
  { of: 2/3,  as: ['2/3', '4/6', '6/9', '8/12'] },
  { of: 1/5,  as: ['1/5', '2/10', '0.2', '20%'] },
  { of: 2/5,  as: ['2/5', '4/10', '0.4', '40%'] },
  { of: 1/10, as: ['1/10', '0.1', '10%'] },
  { of: 3/10, as: ['3/10', '0.3', '30%'] },
  { of: 1,    as: ['1', '4/4', '100%', '8/8'] },
];

export class FractionCatch extends Mini {
  static meta = {
    id: 'fraction-catch', name: 'Fraction Catch', icon: '🫧',
    blurb: 'Pop every bubble worth the same as the target. Let one float away and it costs a heart.',
    skill: 'Equivalent fractions, decimals and percentages',
    how: 'Tap the bubbles that match. Wrong ones cost a heart too.',
    unit: 'caught',
  };

  constructor(host, opts){
    super(host, opts);
    this.score = 0;
    this.lives = 3;
    this.bubbles = new Map();                 // id -> bubble, so ids never shift
    this.nextId = 0;
    this.last = 0;
    host.innerHTML = `
      <div class="g-wrap fraction-catch">
        ${hudHTML('Same as <b id="fcTarget">1/2</b>', '<span id="fcLives"></span> · <b id="fcScore">0</b>')}
        <div class="fc-sky" id="fcSky"></div>
      </div>`;
    this.sky = this.$('#fcSky');
    this.on(this.sky, 'click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) this.pop(Number(b.dataset.i));
    });
    this.retarget();
    this.paint();
    let t0 = performance.now();
    this.loop((t) => {
      const dt = Math.min(64, t - t0); t0 = t;
      this.advance(dt, t);
    });
  }

  retarget(){
    this.group = pick(SAME);
    this.target = pick(this.group.as);
    this.$('#fcTarget').textContent = this.target;
    this.caught = 0;
  }

  paint(){
    const l = this.$('#fcLives');
    if (l) l.textContent = hearts(this.lives);
    const s = this.$('#fcScore');
    if (s) s.textContent = this.score;
  }

  /** One bubble: sometimes a match, sometimes something close but not equal. */
  spawn(){
    const match = rnd(10) < 4;
    const others = SAME.filter(g => g !== this.group);
    const text = match
      ? pick(this.group.as.filter(a => a !== this.target)) || this.target
      : pick(pick(others).as);
    const id = this.nextId++;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'fc-bubble';
    el.dataset.i = String(id);
    el.textContent = text;
    const b = { el, match, y: 100, speed: 0.016 + Math.random() * 0.012 };
    el.style.left = (6 + Math.random() * 68) + '%';
    el.style.bottom = '-14%';
    this.sky.appendChild(el);
    this.bubbles.set(id, b);
  }

  advance(dt, now){
    if (now - this.last > 900){ this.last = now; this.spawn(); }
    for (const [id, b] of this.bubbles){
      b.y -= b.speed * dt;
      b.el.style.bottom = (100 - b.y) + '%';
      if (b.y < -16){
        this.bubbles.delete(id);
        b.el.remove();
        if (b.match) this.hurt();                       // a match got away
      }
    }
  }

  pop(i){
    const b = this.bubbles.get(i);
    if (!b || this.over) return;
    this.bubbles.delete(i);
    if (b.match){
      b.el.classList.add('right');
      this.score++;
      this.caught++;
      setTimeout(() => b.el.remove(), 200);
      if (this.caught >= 3) this.retarget();
    } else {
      b.el.classList.add('wrong');
      setTimeout(() => b.el.remove(), 200);
      this.hurt();
    }
    this.paint();
  }

  hurt(){
    this.lives--;
    this.paint();
    this.host.classList.add('g-flash');
    setTimeout(() => this.host?.classList.remove('g-flash'), 220);
    if (this.lives <= 0) this.end(this.score);
  }
}

export const BUILT_IN = [SnakeEdition, PlaceValue, TableTap, FractionCatch];
