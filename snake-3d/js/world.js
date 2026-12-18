// ---------- The arena, as numbers ----------
//
// Everything that decides who eats whom lives here, with no three.js in sight.
// That separation is what makes the Sim Lab possible: the same World runs
// behind the 3D view when you play, and on its own, hundreds of times faster
// than real time, when the AI is training.
//
// The rules, all in one place:
//
//  * Every snake has a level, and levels are food: they move from snake to
//    snake, and are never made out of nothing (except when a new snake
//    arrives). Biting is done with your head.
//  * Bite ANY snake's body, big or small, and you eat a piece off its tail:
//    those levels come off it and go to you. The further up its body you
//    bite, the bigger the piece, but one bite holds at most a quarter of
//    your own level (and always at least one), so little snakes take little
//    bites. Near the tail tip it is one level.
//  * A tail bite never kills. It never takes a snake's last level, and a
//    level 1 snake has no tail to spare, so biting one just bounces you off.
//    A snake that was just bitten can't be bitten again for a moment.
//  * Only a head bite kills, and only a bigger snake can eat your head (two
//    heads at the same level bump off each other). The eater only gets the
//    head: the rest of the snake turns into snake balls, and all its balls
//    together are worth exactly the levels it had. Anyone can eat them.
//  * A level can be part-way: 4.5 is halfway from 4 to 5, and the bar under
//    your level shows how far.
//  * Gold coins on the board are food too: each one is a level, for any
//    snake that eats it. They keep appearing, a few a second, which is
//    where new levels come from.
//  * Gems sometimes appear on the board, at most a couple at a time. Only
//    you can pick them up: they're money for the shop, not levels.
//  * A snake that has just spawned is protected for a few seconds: it can't
//    eat or be eaten, and everything passes through it.

import { mulberry32 } from './rng.js';
import { decide, defaultGenome, mutate } from './brain.js';

export const ARENA_R = 80;
export const MAX_LEVEL = 99;
export const SPAWN_PROTECT = 3;
/** After a tail bite, how long before the same snake can be bitten again. */
export const BITE_COOL = 1.5;
/** The most levels one bite can hold: a quarter of the biter's level, at least 1. */
export const mouthFor = (level) => Math.max(1, Math.ceil(level / 4));
/** Snake balls left lying around fade away after this many seconds. */
export const BALL_LIFE = 45;
/** A dead snake splits into at most this many balls; bigger ones are worth more. */
const MAX_BALLS = 40;
export const ballRadius = (v) => 0.62 + 0.3 * Math.sqrt(v);
/** Levels in one gold coin. */
export const COIN_LEVELS = 1;
/** New gold coins per second, up to the board's target. */
const COIN_RATE = 2.5;
/** Gems: at most this many on the board, a new one every GEM_EVERY seconds or so. */
const GEM_MAX = 2;
const GEM_EVERY = 50;
/** Sprint multiplier. Yours is a little stronger than a rival's: you are the
 *  one being hunted by forty snakes, so you get the better escape. */
export const BOOST = 1.75;
export const RIVAL_BOOST = 1.45;

export const needXp = (level) => level;
/** Level plus how far the XP bar is filled: 4.5 is halfway from 4 to 5. */
export const progressOf = (s) => s.level + (s.level >= MAX_LEVEL ? 0 : s.xp / needXp(s.level));

/** Set a snake's level, part-way levels included (4.5 = halfway to 5). */
export function setProgress(s, p){
  p = Math.max(1, Math.min(MAX_LEVEL, p));
  const level = Math.floor(p + 1e-9);
  s.xp = level >= MAX_LEVEL ? 0 : (p - level) * needXp(level);
  if (level !== s.level){
    s.level = level;
    s.r = radiusFor(level);
    s.n = segCountFor(level);
    if (level > s.peak) s.peak = level;
  }
}
export const addLevels = (s, d) => setProgress(s, progressOf(s) + d);

export const radiusFor = (level) => 0.6 + 0.022 * Math.min(level, 60);
export const segCountFor = (level) => Math.min(8 + Math.round(level * 2.4), 180);
export const BASE_SPEED = 6.5;
/** Your Speed upgrade (1-10) as a multiplier on the base speed: 1.0 to 1.9. */
export const paceFor = (stat) => 1 + (stat - 1) * 0.1;
export const turnRateFor = (level) => 3.6 / (1 + (level - 1) * 0.012);
export const headRadius = (s) => s.r * 1.25;
export const spacingFor = (r) => r * 0.8;

/** Body beads shrink toward the tail. */
export function segRadius(s, i){
  if (i === 0) return headRadius(s);
  const f = i / Math.max(1, s.n - 1);
  return s.r * (1 - 0.55 * Math.pow(f, 1.6));
}

const NAMES = [
  'Noodle', 'Slinky', 'Sir Hiss', 'Wiggles', 'Zigzag', 'Pickle', 'Sprout', 'Biscuit',
  'Pretzel', 'Lasso', 'Squiggle', 'Mango', 'Bubbles', 'Ziggy', 'Spaghetti', 'Twix',
  'Hissy Fit', 'Slithers', 'Banjo', 'Velvet', 'Comet', 'Jellybean', 'Doodle', 'Rascal',
  'Sneaky Pete', 'Kiwi', 'Pebble', 'Ribbon', 'Scribble', 'Tango', 'Wasabi', 'Zippy',
  'Nugget', 'Pip', 'Ramen', 'Scooter', 'Tofu', 'Waffles', 'Yo-yo', 'Coily',
  'Fizz', 'Gizmo', 'Jinx', 'Marbles', 'Nacho', 'Pudding', 'Rolo', 'Sushi',
];
const BOSS_NAMES = [
  'Big Bertha', 'King Coil', 'Lady Fang', 'Mega Noodle', 'The Hissmaster',
  'Gulp', 'Old Scaly', 'Countess Constrictor', 'Sir Swallows-a-Lot', 'Grand Wiggle',
];

export class World {
  /**
   * @param {object} o
   * @param {number} [o.seed]
   * @param {number} [o.enemies]   how many rivals share the arena
   * @param {number} [o.coins]     how many gold coins the board fills up to
   * @param {import('./brain.js').GenePool} [o.pool]  where rival brains come from
   * @param {boolean} [o.learn]    report rival results back to the pool
   * @param {boolean} [o.headless] no one is watching: skip render-only events
   */
  constructor(o = {}){
    this.seed = o.seed ?? 1;
    this.rng = mulberry32(this.seed);
    this.R = o.radius ?? ARENA_R;
    this.enemyCount = o.enemies ?? 44;
    this.bossCount = o.bosses ?? 3;
    this.coinTarget = o.coins ?? 70;
    this.coinClock = 0;
    this.pool = o.pool || null;
    this.learn = o.learn !== false;
    this.headless = !!o.headless;

    this.snakes = [];
    this.coins = [];
    this.gems = [];
    this.gemClock = GEM_EVERY * 0.4;
    this.balls = [];
    this.respawns = [];
    this.events = [];
    this.time = 0;
    this.nextId = 1;
    this.hero = null;
    this.input = { angle: null, turn: 0, boost: false };

    // Uniform grid over the arena for body segments, rebuilt every step.
    this.cell = 3;
    this.gridN = Math.ceil((this.R * 2 + 20) / this.cell);
    this.grid = Array.from({ length: this.gridN * this.gridN }, () => []);
    this.used = [];
  }

  // ------------------------------------------------------------------ set-up

  addHero({ level = 1, speed = 1, genome = null, name = 'You' }){
    const a = this.rng() * Math.PI * 2;
    const d = this.rng() * this.R * 0.3;
    this.hero = this._make({
      x: Math.cos(a) * d, z: Math.sin(a) * d, angle: this.rng() * Math.PI * 2,
      level, speed, hero: true, genome, name,
    });
    this.hero.protect = 4;
    this.hero.curve = [level];
    this.hero.coinsGot = 0;
    this.hero.gemsGot = 0;
    this.snakes.push(this.hero);
    return this.hero;
  }

  populate(){
    for (let i = 0; i < this.enemyCount; i++) this._spawnEnemy(i < this.bossCount);
    while (this.coins.length < this.coinTarget) this._spawnCoin();
  }

  _make(o){
    const level = Math.max(1, Math.min(MAX_LEVEL, o.level | 0));
    const s = {
      id: this.nextId++,
      name: o.name,
      hero: !!o.hero,
      boss: !!o.boss,
      level, xp: 0, startLevel: level, peak: level,
      speedStat: o.speed || 1,
      pace: o.pace ?? paceFor(o.speed || 1),
      angle: o.angle, want: o.angle, wanderA: o.angle,
      x: o.x, z: o.z,
      r: radiusFor(level), n: segCountFor(level), len: 0,
      sx: [], sz: [],
      alive: true,
      protect: SPAWN_PROTECT, bitten: 0,
      stamina: 1, boosting: false, boostWant: false,
      kills: 0, born: this.time, died: 0,
      genome: o.genome || null,
      think: this.rng() * 0.2,
      look: o.look ?? ((this.rng() * 1e6) | 0),
      killedBy: null,
    };
    const sp = spacingFor(s.r);
    for (let i = 0; i < s.n; i++){
      s.sx.push(o.x - Math.cos(o.angle) * i * sp);
      s.sz.push(o.z - Math.sin(o.angle) * i * sp);
    }
    s.len = s.n * sp;
    return s;
  }

  /**
   * What level should a new rival be? At the start: mostly small, some near
   * you, a few above. Later arrivals come in small, because levels are food
   * and never vanish: the levels already in the arena just change hands, and
   * big snakes grow out of eating. Only bosses arrive big, so there is
   * always something to run from.
   */
  _spawnLevel(boss, later = false){
    const h = this.hero ? this.hero.level : 1;
    const r = this.rng();
    if (boss) return Math.min(MAX_LEVEL, Math.max(12, h + 8 + Math.floor(this.rng() * 18)));
    if (later){
      if (r < 0.75) return 1;
      if (r < 0.95) return 2 + Math.floor(this.rng() * 3);
      return Math.min(MAX_LEVEL, 5 + Math.floor(this.rng() * (5 + h * 0.3)));
    }
    // Food: your level or below, more of them the smaller they are.
    if (r < 0.7) return 1 + Math.floor(Math.pow(this.rng(), 1.5) * h);
    // A step or two above you.
    if (r < 0.88) return h + 1 + Math.floor(this.rng() * 2);
    // Well above.
    return Math.min(MAX_LEVEL, h + 3 + Math.floor(this.rng() * (3 + h * 0.5)));
  }

  _spawnEnemy(boss, later = false){
    // Somewhere not on top of you or anyone else.
    let x = 0, z = 0;
    for (let tries = 0; tries < 16; tries++){
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * this.R * 0.88;
      x = Math.cos(a) * d; z = Math.sin(a) * d;
      let ok = true;
      if (this.hero && this.hero.alive && Math.hypot(x - this.hero.x, z - this.hero.z) < 30) ok = false;
      for (const o of this.snakes){
        if (ok && o.alive && Math.hypot(x - o.x, z - o.z) < 8) ok = false;
      }
      if (ok) break;
    }
    const level = this._spawnLevel(boss, later);
    const names = boss ? BOSS_NAMES : NAMES;
    let name = names[(this.rng() * names.length) | 0];
    for (let k = 0; k < 6 && this.snakes.some((o) => o.alive && o.name === name); k++){
      name = names[(this.rng() * names.length) | 0];
    }
    const genome = this.pool ? this.pool.pick(this.rng) : mutate(defaultGenome(), this.rng, 0.05);
    const s = this._make({
      x, z, angle: this.rng() * Math.PI * 2, level, boss,
      // Little snakes are a touch slower than a starting player, so a level 1
      // can actually catch its dinner. Bosses are a touch faster.
      pace: boss ? 0.95 + this.rng() * 0.15 : level <= 2 ? 0.72 + this.rng() * 0.16 : 0.82 + this.rng() * 0.3,
      genome, name,
    });
    this.snakes.push(s);
    return s;
  }

  _spawnCoin(){
    const a = this.rng() * Math.PI * 2;
    const d = Math.sqrt(this.rng()) * (this.R - 3);
    this.coins.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, v: COIN_LEVELS, t: this.time });
  }

  /** A gem somewhere you can see it coming: not on top of you, not in the wall. */
  _spawnGem(){
    const h = this.hero;
    let x = 0, z = 0;
    for (let tries = 0; tries < 10; tries++){
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * (this.R - 6);
      x = Math.cos(a) * d; z = Math.sin(a) * d;
      if (!h || Math.hypot(x - h.x, z - h.z) > 18) break;
    }
    this.gems.push({ x, z, t: this.time });
  }

  // ------------------------------------------------------------------ a tick

  step(dt){
    if (this.headless) this.events.length = 0;
    this.time += dt;

    for (const s of this.snakes){
      if (s.alive) this._move(s, dt);
    }
    this._collide();
    this._pickCoins();
    this._pickBalls();
    this._pickGems();

    // Keep the board stocked, a few coins a second.
    this.coinClock += dt * COIN_RATE;
    while (this.coinClock >= 1){
      this.coinClock -= 1;
      if (this.coins.length < this.coinTarget) this._spawnCoin();
    }
    // Now and then a gem, for a hero to find. Simulations skip them.
    if (this.hero && !this.headless && this.hero.alive){
      this.gemClock -= dt;
      if (this.gemClock <= 0){
        this.gemClock = GEM_EVERY * (0.7 + this.rng() * 0.6);
        if (this.gems.length < GEM_MAX) this._spawnGem();
      }
    }

    // Bring eaten rivals back after a short pause.
    for (let i = this.respawns.length - 1; i >= 0; i--){
      if (this.time >= this.respawns[i].at){
        const boss = this.respawns[i].boss;
        this.respawns.splice(i, 1);
        const s = this._spawnEnemy(boss, true);
        if (!this.headless) this.events.push({ type: 'spawn', s });
      }
    }

    // Drop dead snakes once their burst has had time to play.
    if (this.snakes.length > this.enemyCount + 12){
      this.snakes = this.snakes.filter((s) => s.alive || s.hero || this.time - s.died < 1.5);
    }

    if (this.hero && this.hero.alive){
      const slot = Math.floor((this.time - this.hero.born) / 5);
      if (slot >= this.hero.curve.length) this.hero.curve.push(this.hero.level);
    }
  }

  _move(s, dt){
    if (s.protect > 0) s.protect -= dt;
    if (s.bitten > 0) s.bitten -= dt;

    // Who is steering?
    if (s.genome){
      s.think -= dt;
      if (s.think <= 0){
        s.think = 0.16 + this.rng() * 0.08;
        decide(s, this);
      }
    } else if (s.hero){
      const inp = this.input;
      if (inp.angle !== null && inp.angle !== undefined) s.want = inp.angle;
      else if (inp.turn) s.want = s.angle + inp.turn * 1.2;
      else s.want = s.angle;
      s.boostWant = !!inp.boost;
    }

    // Turn toward what it wants, no faster than its turn rate.
    let diff = s.want - s.angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const maxTurn = turnRateFor(s.level) * dt;
    s.angle += diff > maxTurn ? maxTurn : diff < -maxTurn ? -maxTurn : diff;

    // Sprint drains stamina; resting refills it.
    s.boosting = s.boostWant && s.stamina > 0.02;
    if (s.boosting) s.stamina = Math.max(0, s.stamina - dt * 0.42);
    else s.stamina = Math.min(1, s.stamina + dt * (s.hero ? 0.22 : 0.12));

    const v = BASE_SPEED * s.pace * (s.boosting ? (s.hero ? BOOST : RIVAL_BOOST) : 1);
    s.x += Math.cos(s.angle) * v * dt;
    s.z += Math.sin(s.angle) * v * dt;

    // Slide along the wall rather than through it.
    const hr = headRadius(s);
    const rr = Math.hypot(s.x, s.z);
    if (rr > this.R - hr){
      const nx = s.x / rr, nz = s.z / rr;
      s.x = nx * (this.R - hr);
      s.z = nz * (this.R - hr);
      let hx = Math.cos(s.angle), hz = Math.sin(s.angle);
      const dot = hx * nx + hz * nz;
      if (dot > 0){
        hx -= nx * dot * 1.05; hz -= nz * dot * 1.05;
        s.angle = Math.atan2(hz, hx);
        if (!s.genome) s.want = s.angle;
      }
    }

    // The body follows the head like a chain: each bead sits one spacing
    // behind the bead in front, in whatever direction it already was.
    const sp = spacingFor(s.r);
    const sx = s.sx, sz = s.sz;
    sx[0] = s.x; sz[0] = s.z;
    for (let i = 1; i < sx.length; i++){
      const dx = sx[i] - sx[i - 1], dz = sz[i] - sz[i - 1];
      const d = Math.hypot(dx, dz);
      if (d > 0.0001){
        sx[i] = sx[i - 1] + (dx / d) * sp;
        sz[i] = sz[i - 1] + (dz / d) * sp;
      }
    }
    // Growing: add a bead at the tail each tick until the body is long enough.
    if (sx.length < s.n){
      sx.push(sx[sx.length - 1]); sz.push(sz[sz.length - 1]);
    } else if (sx.length > s.n){
      sx.length = s.n; sz.length = s.n;
    }
    s.len = sx.length * sp;
  }

  // ------------------------------------------------------------------ bites

  _collide(){
    const { grid, used, cell, gridN } = this;
    for (const c of used) grid[c].length = 0;
    used.length = 0;
    const off = this.R + 10;

    const list = this.snakes;
    for (let si = 0; si < list.length; si++){
      const s = list[si];
      if (!s.alive) continue;
      for (let i = 0; i < s.sx.length; i++){
        const cx = ((s.sx[i] + off) / cell) | 0, cz = ((s.sz[i] + off) / cell) | 0;
        if (cx < 0 || cz < 0 || cx >= gridN || cz >= gridN) continue;
        const c = cz * gridN + cx;
        if (grid[c].length === 0) used.push(c);
        grid[c].push(si * 256 + i);
      }
    }

    for (let ai = 0; ai < list.length; ai++){
      const a = list[ai];
      if (!a.alive) continue;
      const hr = headRadius(a);
      const reach = Math.ceil((hr + 2.2) / cell);
      const hcx = ((a.x + off) / cell) | 0, hcz = ((a.z + off) / cell) | 0;
      let hit = null, hitSeg = -1;

      for (let cz = hcz - reach; cz <= hcz + reach && !hit; cz++){
        if (cz < 0 || cz >= gridN) continue;
        for (let cx = hcx - reach; cx <= hcx + reach && !hit; cx++){
          if (cx < 0 || cx >= gridN) continue;
          const bucket = grid[cz * gridN + cx];
          for (let k = 0; k < bucket.length; k++){
            const e = bucket[k];
            const bi = (e / 256) | 0;
            if (bi === ai) continue;
            const b = list[bi];
            if (!b.alive) continue;
            const j = e & 255;
            const dx = b.sx[j] - a.x, dz = b.sz[j] - a.z;
            const rr = hr + segRadius(b, j);
            if (dx * dx + dz * dz < rr * rr){ hit = b; hitSeg = j; break; }
          }
        }
      }
      if (!hit) continue;
      if (a.protect > 0 || hit.protect > 0) continue;

      if (hitSeg === 0){
        if (a.level === hit.level) this._bump(a, hit);
        else if (a.level > hit.level) this._eat(a, hit);
        else this._eat(hit, a);
      } else if (hit.bitten > 0){
        // Just bitten: its fresh stump can't be bitten again straight away,
        // so your head slips past instead of chewing it all up in a blink.
      } else if (!this._bite(a, hit, hitSeg) && a.level <= hit.level){
        // Nothing to bite off (it's level 1). If it's your size or bigger
        // you bounce off; a big snake just slides over a tiddler like that.
        this._bounce(a, hit, hitSeg);
      }
    }
  }

  /** A small head ran into a big body: push it back out and deflect it. */
  _bounce(a, b, j){
    let dx = a.x - b.sx[j], dz = a.z - b.sz[j];
    const d = Math.hypot(dx, dz) || 0.001;
    dx /= d; dz /= d;
    const out = headRadius(a) + segRadius(b, j) + 0.15;
    a.x = b.sx[j] + dx * out;
    a.z = b.sz[j] + dz * out;
    a.sx[0] = a.x; a.sz[0] = a.z;
    let hx = Math.cos(a.angle), hz = Math.sin(a.angle);
    const dot = hx * dx + hz * dz;
    if (dot < 0){
      hx -= 2 * dot * dx; hz -= 2 * dot * dz;
      a.angle = Math.atan2(hz, hx);
      if (a.genome) a.want = a.angle;
    }
    if (a.hero && !this.headless) this.events.push({ type: 'bump', a, b, x: a.x, z: a.z });
  }

  _bump(a, b){
    const dx = a.x - b.x, dz = a.z - b.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const push = (headRadius(a) + headRadius(b)) - d + 0.3;
    a.x += (dx / d) * push * 0.5; a.z += (dz / d) * push * 0.5;
    b.x -= (dx / d) * push * 0.5; b.z -= (dz / d) * push * 0.5;
    a.angle = a.want = Math.atan2(dz, dx);
    b.angle = b.want = Math.atan2(-dz, -dx);
    if (!this.headless) this.events.push({ type: 'bump', a, b, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  }

  /**
   * `a` bit `b`'s body at bead j and eats a piece off its tail: the levels
   * from there back, up to a mouthful (a quarter of a's level), and never b's last
   * level. Returns false if b had nothing to spare.
   */
  _bite(a, b, j){
    const p = progressOf(b);
    const spare = p - 1;
    if (spare < 0.25) return false;
    const keep = j / b.sx.length;
    const take = Math.min(spare, mouthFor(a.level), Math.max(1, Math.round(p * (1 - keep))));
    const before = a.level;
    const bx = b.sx[j], bz = b.sz[j];
    setProgress(b, p - take);
    addLevels(a, take);
    b.bitten = BITE_COOL;
    // The piece comes off the tail end: the body is now as long as its new
    // level says.
    const from = Math.max(2, Math.min(b.sx.length, b.n));
    let piece = null;
    if (!this.headless){
      piece = [];
      const step = Math.max(1, Math.floor((b.sx.length - from) / 10));
      for (let i = from; i < b.sx.length; i += step) piece.push(b.sx[i], b.sz[i]);
    }
    b.sx.length = b.sz.length = from;
    this.events.push({ type: 'bite', eater: a, victim: b, x: bx, z: bz, take, piece, levelUp: a.level - before });
    return true;
  }

  /** `eater` got `victim`'s head: it dies, and the rest of it becomes snake balls. */
  _eat(eater, victim){
    victim.alive = false;
    victim.died = this.time;
    victim.killedBy = eater;
    eater.kills++;

    const worth = progressOf(victim);
    const balls = this._dropBalls(victim, worth);

    this.events.push({ type: 'eat', eater, victim, x: victim.x, z: victim.z, worth, balls });

    if (victim.hero){
      this.events.push({ type: 'heroDied', by: eater });
    } else {
      this._report(victim);
      this.respawns.push({ at: this.time + 1.5 + this.rng() * 3, boss: victim.boss });
    }
  }

  /** A dead snake's levels, split into balls laid along its body. */
  _dropBalls(s, worth){
    const per = Math.max(1, Math.ceil(worth / MAX_BALLS));
    const values = [];
    let left = worth;
    while (left >= per - 1e-6){ values.push(per); left -= per; }
    if (left > 0.01) values.push(left);
    const n = s.sx.length;
    const out = [];
    for (let k = 0; k < values.length; k++){
      const i = Math.min(n - 1, Math.floor(((k + 0.5) / values.length) * n));
      const jx = (this.rng() - 0.5) * s.r * 1.6, jz = (this.rng() - 0.5) * s.r * 1.6;
      const b = { x: s.sx[i] + jx, z: s.sz[i] + jz, v: values[k], t: this.time, look: s.look, from: s.id, col: null };
      this.balls.push(b);
      out.push(b);
    }
    return out;
  }

  _pickBalls(){
    const balls = this.balls;
    for (let i = balls.length - 1; i >= 0; i--){
      if (this.time - balls[i].t > BALL_LIFE){ balls[i] = balls[balls.length - 1]; balls.pop(); }
    }
    if (!balls.length) return;
    for (const s of this.snakes){
      if (!s.alive) continue;
      const hr = headRadius(s) + 0.3;
      for (let i = balls.length - 1; i >= 0; i--){
        const b = balls[i];
        const pr = hr + ballRadius(b.v);
        const dx = b.x - s.x, dz = b.z - s.z;
        if (dx > pr || dx < -pr || dz > pr || dz < -pr) continue;
        if (dx * dx + dz * dz < pr * pr){
          balls[i] = balls[balls.length - 1];
          balls.pop();
          const before = s.level;
          addLevels(s, b.v);
          if (s.hero || !this.headless) this.events.push({ type: 'ball', s, v: b.v, x: b.x, z: b.z, col: b.col, levelUp: s.level - before });
        }
      }
    }
  }

  /** A rival's life is over: tell the pool how fast it grew. */
  _report(s){
    if (!this.learn || !this.pool || !s.genome || s.hero) return;
    const minutes = (this.time - s.born) / 60;
    if (minutes < 0.15) return;
    const gained = progressOf(s) - s.startLevel;
    this.pool.report(s.genome, gained / Math.max(minutes, 1.5));
  }

  _pickCoins(){
    const coins = this.coins;
    for (const s of this.snakes){
      if (!s.alive) continue;
      const pr = headRadius(s) + 0.8;
      for (let i = coins.length - 1; i >= 0; i--){
        const c = coins[i];
        const dx = c.x - s.x, dz = c.z - s.z;
        if (dx > pr || dx < -pr || dz > pr || dz < -pr) continue;
        if (dx * dx + dz * dz < pr * pr){
          coins[i] = coins[coins.length - 1];
          coins.pop();
          const before = s.level;
          addLevels(s, c.v);
          if (s.hero){
            s.coinsGot++;
            this.events.push({ type: 'coin', v: c.v, x: c.x, z: c.z, levelUp: s.level - before });
          }
        }
      }
    }
  }

  /** Gems are only for the hero. */
  _pickGems(){
    const h = this.hero;
    if (!h || !h.alive || !this.gems.length) return;
    const pr = headRadius(h) + 1.1;
    for (let i = this.gems.length - 1; i >= 0; i--){
      const g = this.gems[i];
      if (Math.hypot(g.x - h.x, g.z - h.z) < pr){
        this.gems.splice(i, 1);
        h.gemsGot = (h.gemsGot || 0) + 1;
        this.events.push({ type: 'gem', x: g.x, z: g.z });
      }
    }
  }

  /** The game is over: rivals still alive report too, so long lives count. */
  finish(){
    for (const s of this.snakes){
      if (s.alive && !s.hero && this.time - s.born > 30) this._report(s);
    }
  }

  /** Top snakes by level, for the scoreboard. */
  leaders(n = 5){
    return this.snakes.filter((s) => s.alive).sort((a, b) => b.level - a.level || b.xp - a.xp).slice(0, n);
  }
}
