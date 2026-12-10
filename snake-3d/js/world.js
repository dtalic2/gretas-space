// ---------- The arena, as numbers ----------
//
// Everything that decides who eats whom lives here, with no three.js in sight.
// That separation is what makes the Sim Lab possible: the same World runs
// behind the 3D view when you play, and on its own, hundreds of times faster
// than real time, when the AI is training.
//
// The rules, all in one place:
//
//  * Every snake has a level. Eating is done with your head: your head
//    touching ANY part of another snake (head or body) is a bite, and if your
//    level is the same or higher, you eat the whole snake.
//  * So the danger is a bigger snake's HEAD reaching any part of you. Running
//    your own head into a bigger snake's body just bounces you off it.
//  * Two heads meeting: the bigger one eats the smaller; at the same level
//    they bump off each other and nobody gets eaten.
//  * Eating a snake gives you its level in XP. Going from level L to L+1 takes
//    L XP, so eating a snake of your own level is exactly one level up, and
//    eating tiddlers at a high level barely moves the bar.
//  * Coins are money, not food. They never give XP. Eaten snakes burst into
//    coins, and the bigger the snake the bigger the pile.
//  * A snake that has just spawned is protected for a few seconds: it can't
//    eat or be eaten, and everything passes through it.

import { mulberry32 } from './rng.js';
import { decide, defaultGenome, mutate } from './brain.js';

export const ARENA_R = 80;
export const MAX_LEVEL = 99;
export const SPAWN_PROTECT = 3;
/** Sprint multiplier. Yours is a little stronger than a rival's: you are the
 *  one being hunted by forty snakes, so you get the better escape. */
export const BOOST = 1.75;
export const RIVAL_BOOST = 1.45;

export const needXp = (level) => level;
/** Level plus how far the XP bar is filled: 4.5 is halfway from 4 to 5. */
export const progressOf = (s) => s.level + (s.level >= MAX_LEVEL ? 0 : s.xp / needXp(s.level));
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
   * @param {number} [o.coins]     how many coins to keep on the board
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
    this.coinTarget = o.coins ?? 200;
    this.pool = o.pool || null;
    this.learn = o.learn !== false;
    this.headless = !!o.headless;

    this.snakes = [];
    this.coins = [];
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
      protect: SPAWN_PROTECT,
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

  /** What level should a new rival be? Mostly small, some near you, a few above. */
  _spawnLevel(boss){
    const h = this.hero ? this.hero.level : 1;
    const r = this.rng();
    if (boss) return Math.min(MAX_LEVEL, Math.max(12, h + 8 + Math.floor(this.rng() * 18)));
    // Food: your level or below, more of them the smaller they are.
    if (r < 0.7) return 1 + Math.floor(Math.pow(this.rng(), 1.5) * h);
    // A step or two above you.
    if (r < 0.88) return h + 1 + Math.floor(this.rng() * 2);
    // Well above.
    return Math.min(MAX_LEVEL, h + 3 + Math.floor(this.rng() * (3 + h * 0.5)));
  }

  _spawnEnemy(boss){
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
    const level = this._spawnLevel(boss);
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

  _spawnCoin(x, z, v = 1, scatter = false){
    if (x === undefined){
      const a = this.rng() * Math.PI * 2;
      const d = Math.sqrt(this.rng()) * (this.R - 3);
      x = Math.cos(a) * d; z = Math.sin(a) * d;
      v = this.rng() < 0.06 ? 5 : 1;
    }
    this.coins.push({ x, z, v, t: this.time, drop: scatter });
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

    // Keep the board stocked.
    for (let k = 0; k < 3 && this.coins.length < this.coinTarget; k++) this._spawnCoin();

    // Bring eaten rivals back after a short pause.
    for (let i = this.respawns.length - 1; i >= 0; i--){
      if (this.time >= this.respawns[i].at){
        const boss = this.respawns[i].boss;
        this.respawns.splice(i, 1);
        const s = this._spawnEnemy(boss);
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
      } else if (a.level >= hit.level){
        this._eat(a, hit);
      } else {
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

  _eat(eater, victim){
    victim.alive = false;
    victim.died = this.time;
    victim.killedBy = eater;
    eater.kills++;

    const before = eater.level;
    eater.xp += victim.level;
    while (eater.level < MAX_LEVEL && eater.xp >= needXp(eater.level)){
      eater.xp -= needXp(eater.level);
      eater.level++;
    }
    if (eater.level >= MAX_LEVEL) eater.xp = 0;
    if (eater.level !== before){
      eater.r = radiusFor(eater.level);
      eater.n = segCountFor(eater.level);
      eater.peak = Math.max(eater.peak, eater.level);
    }

    this._dropCoins(victim);

    this.events.push({ type: 'eat', eater, victim, x: victim.x, z: victim.z, levelUp: eater.level - before });

    if (victim.hero){
      this.events.push({ type: 'heroDied', by: eater });
    } else {
      this._report(victim);
      this.respawns.push({ at: this.time + 1.5 + this.rng() * 3, boss: victim.boss });
    }
  }

  _dropCoins(s){
    const value = 2 + Math.round(s.level * 1.6);
    let gems = Math.floor(value / 10);
    let ones = value - gems * 5;
    const pieces = gems + ones;
    const n = s.sx.length;
    for (let p = 0; p < pieces && p < 46; p++){
      const i = Math.min(n - 1, Math.floor((p / pieces) * n));
      const jx = (this.rng() - 0.5) * s.r * 2.2, jz = (this.rng() - 0.5) * s.r * 2.2;
      const v = gems > 0 ? 5 : 1;
      if (gems > 0) gems--; else ones--;
      this._spawnCoin(s.sx[i] + jx, s.sz[i] + jz, v, true);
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
          if (s.hero){
            s.coinsGot += c.v;
            this.events.push({ type: 'coin', v: c.v, x: c.x, z: c.z });
          }
        }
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
