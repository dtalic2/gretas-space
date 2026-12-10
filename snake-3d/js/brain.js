// ---------- How an AI snake thinks, and how it learns ----------
//
// Every computer snake is steered by the same little routine, `decide()`. What
// makes one snake different from another is its genome: eleven numbers that
// say how much it cares about each thing it can see. A snake with high `hunt`
// and long `vision` charges across the arena at anything it can eat; one with
// high `fear` and a big `fearR` gives bigger snakes a wide berth.
//
// Nothing here is hand-tuned to play well. The starting genome is deliberately
// a bit naive (short-sighted, more interested in shiny coins than in eating,
// which is how levels are actually won) and the learning has to find better:
//
//  * The gene pool is a population of genomes with a fitness score each. A
//    rival that spawns in your game takes a parent from the pool (the fitter of
//    two picked at random), copies it with small random changes, and when that
//    rival dies it reports how fast it grew. If it grew faster than the weakest
//    genome in the pool, it takes that genome's place. So the rivals in your
//    games slowly get better at levelling up, a few snakes at a time.
//
//  * The Sim Lab (trainer.js) is the fast version: it puts a genome in charge of
//    *your* snake in simulated games, tries variations of it on the same arenas,
//    keeps whichever grew the most levels, and hands the winner to the pool.
//
// Fitness everywhere is the same unit — levels gained per minute — so a rival's
// score, the Sim Lab champion's and your own can be compared directly.

import { gauss } from './rng.js';

export const GENES = [
  { key: 'hunt',      label: 'Hunting',            min: 0,   max: 3,   def: 0.9,  tip: 'How hard it goes after snakes it can eat' },
  { key: 'fear',      label: 'Caution',            min: 0,   max: 4,   def: 1.0,  tip: 'How hard it steers away from bigger snakes' },
  { key: 'fearR',     label: 'Danger distance',    min: 3,   max: 28,  def: 7,    tip: 'How close a bigger snake gets before it worries' },
  { key: 'vision',    label: 'Vision',             min: 8,   max: 50,  def: 14,   tip: 'How far away it notices food' },
  { key: 'greed',     label: 'Coin chasing',       min: 0,   max: 2,   def: 1.1,  tip: 'Coins never level you up. Does it learn that?' },
  { key: 'lead',      label: 'Cutting off',        min: 0,   max: 1.5, def: 0.05, tip: 'Aims where its prey is going, not where it is' },
  { key: 'bigPrey',   label: 'Picks big prey',     min: 0,   max: 1,   def: 0.1,  tip: 'Prefers prey near its own level (more XP)' },
  { key: 'boostHunt', label: 'Sprints to catch',   min: 0,   max: 1,   def: 0.15, tip: 'Uses its sprint to close on prey' },
  { key: 'boostFlee', label: 'Sprints to escape',  min: 0,   max: 1,   def: 0.25, tip: 'Uses its sprint to get away' },
  { key: 'wall',      label: 'Wall sense',         min: 0.3, max: 3,   def: 1.0,  tip: 'How early it turns away from the edge' },
  { key: 'wander',    label: 'Wandering',          min: 0,   max: 1,   def: 0.6,  tip: 'Random drifting when nothing is around' },
];

export function defaultGenome(){
  const g = {};
  for (const d of GENES) g[d.key] = d.def;
  return g;
}

export function cloneGenome(g){ return { ...g }; }

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Copy with each gene nudged, on average, by `sigma` of its full range. */
export function mutate(g, rand, sigma = 0.08, rate = 0.5){
  const out = cloneGenome(g);
  for (const d of GENES){
    if (rand() < rate) out[d.key] = clamp(out[d.key] + gauss(rand) * sigma * (d.max - d.min), d.min, d.max);
  }
  return out;
}

export function crossover(a, b, rand){
  const out = {};
  for (const d of GENES) out[d.key] = rand() < 0.5 ? a[d.key] : b[d.key];
  return out;
}

/** 0..1 for drawing a gene as a bar. */
export const geneFraction = (g, d) => (g[d.key] - d.min) / (d.max - d.min);

// ------------------------------------------------------------------ the brain

/**
 * Point snake `s` somewhere and decide whether to sprint. Writes `s.want`
 * (the heading it would like) and `s.boostWant`. Called a few times a second
 * per snake, not every frame — real reaction time, and much cheaper.
 */
export function decide(s, w){
  const g = s.genome;
  const hx = s.x, hz = s.z;
  const vis = g.vision + s.r * 6;
  let ax = 0, az = 0;
  let nearThreat = Infinity;
  let preyDist = Infinity, preyW = 0, preyX = 0, preyZ = 0;

  for (const o of w.snakes){
    if (o === s || !o.alive || o.protect > 0) continue;
    const dx = o.x - hx, dz = o.z - hz;
    if (Math.abs(dx) > vis + o.len || Math.abs(dz) > vis + o.len) continue;
    const d = Math.hypot(dx, dz) || 0.001;

    if (o.level <= s.level){
      // Food. Head for it, or for where it is going to be. Snakes under a
      // third of your level are hardly worth the XP, so only snap at those
      // when they are right under your nose.
      if (o.level * 3 >= s.level || d < 6){
        // Any part of it is a meal, so go for the nearest part, not its head
        // (which is running away at the same speed you are).
        let bx = dx, bz = dz, bd = dx * dx + dz * dz;
        const stride = o.sx.length > 30 ? 3 : 2;
        for (let i = stride; i < o.sx.length; i += stride){
          const ex = o.sx[i] - hx, ez = o.sz[i] - hz;
          const ed = ex * ex + ez * ez;
          if (ed < bd){ bd = ed; bx = ex; bz = ez; }
        }
        bd = Math.sqrt(bd);
        if (bd < vis){
          const lead = g.lead * Math.min(bd, 24) * 0.5;
          const px = bx + Math.cos(o.angle) * lead;
          const pz = bz + Math.sin(o.angle) * lead;
          const pd = Math.hypot(px, pz) || 0.001;
          const value = 1 + g.bigPrey * 3 * (o.level / s.level);
          const wgt = g.hunt * value * 2 / (1 + bd * 0.12);
          // Commit to the single best meal. Adding up the pull of every
          // snake in sight aims you at the empty space between them.
          if (wgt > preyW){ preyW = wgt; preyX = px / pd; preyZ = pz / pd; preyDist = bd; }
        }
      }
    } else {
      // Bigger: its head is what eats you, so that is what to really keep
      // away from, along with the spot just ahead of it. Its body only
      // bounces you, but a body is where a head can come round from.
      const reach = g.fearR + o.r * 2;
      // sx.length, not o.n: a snake that just levelled up is still growing
      // into its new length, and the beads past sx.length don't exist yet.
      const stride = o.sx.length > 40 ? 3 : 2;
      for (let i = 0; i < o.sx.length; i += stride){
        const ex = hx - o.sx[i], ez = hz - o.sz[i];
        if (Math.abs(ex) > reach || Math.abs(ez) > reach) continue;
        const ed = Math.hypot(ex, ez) || 0.001;
        if (ed < reach){
          const k = 1 - ed / reach;
          const wgt = g.fear * k * k * (i === 0 ? 8 : 1.5);
          ax += (ex / ed) * wgt;
          az += (ez / ed) * wgt;
          if (i === 0 && ed < nearThreat) nearThreat = ed;
        }
      }
      // Where its head will be in a moment.
      const ahead = 3 + o.r * 2;
      const fx = hx - (o.x + Math.cos(o.angle) * ahead), fz = hz - (o.z + Math.sin(o.angle) * ahead);
      const fd = Math.hypot(fx, fz) || 0.001;
      if (fd < reach){
        const k = 1 - fd / reach;
        const wgt = g.fear * k * k * 6;
        ax += (fx / fd) * wgt;
        az += (fz / fd) * wgt;
        if (fd < nearThreat) nearThreat = fd;
      }
    }
  }

  ax += preyX * preyW;
  az += preyZ * preyW;

  // Coins: the most tempting one in reach (a gem is worth a detour).
  if (g.greed > 0.02){
    const cr = Math.min(vis * 0.7, 26);
    let cw = 0, cx = 0, cz = 0;
    for (const c of w.coins){
      const dx = c.x - hx, dz = c.z - hz;
      if (Math.abs(dx) > cr || Math.abs(dz) > cr) continue;
      const d = Math.hypot(dx, dz) || 0.001;
      const wgt = g.greed * (c.v > 1 ? 2 : 1) * 1.6 / (1 + d * 0.3);
      if (d < cr && wgt > cw){ cw = wgt; cx = dx / d; cz = dz / d; }
    }
    ax += cx * cw;
    az += cz * cw;
  }

  // The wall. Turn back toward the middle, sooner with more wall sense.
  const rr = Math.hypot(hx, hz) || 0.001;
  const margin = 5 + g.wall * 9;
  if (rr > w.R - margin){
    const k = (rr - (w.R - margin)) / margin;
    ax -= (hx / rr) * k * k * 10 * g.wall;
    az -= (hz / rr) * k * k * 10 * g.wall;
  }

  // Drift, and a little momentum so it doesn't twitch.
  s.wanderA += (w.rng() - 0.5) * 1.1;
  ax += Math.cos(s.wanderA) * g.wander * 0.7 + Math.cos(s.angle) * 0.35;
  az += Math.sin(s.wanderA) * g.wander * 0.7 + Math.sin(s.angle) * 0.35;

  const want = Math.atan2(az, ax);
  if (Number.isFinite(want)) s.want = want;

  const canSprint = s.stamina > (s.boosting ? 0.02 : 0.2);
  s.boostWant = canSprint && (
    nearThreat < g.fearR * g.boostFlee * 1.3 ||
    preyDist < 18 * g.boostHunt
  );
}

// ------------------------------------------------------------------ the pool

const POOL_SIZE = 14;

export class GenePool {
  constructor(data){
    this.entries = [];
    this.reports = 0;
    this.improvements = 0;
    if (data && Array.isArray(data.entries) && data.entries.length){
      this.entries = data.entries.map((e) => ({ g: { ...defaultGenome(), ...e.g }, fit: +e.fit || 0 }));
      this.reports = data.reports || 0;
      this.improvements = data.improvements || 0;
    } else {
      this.reset();
    }
  }

  reset(){
    // Everyone starts as small variations on the naive default.
    const rand = Math.random;
    this.entries = [];
    for (let i = 0; i < POOL_SIZE; i++){
      this.entries.push({ g: i === 0 ? defaultGenome() : mutate(defaultGenome(), rand, 0.05), fit: 0.6 });
    }
    this.reports = 0;
    this.improvements = 0;
  }

  /** A genome for a newly spawned rival: fitter of two, lightly mutated. */
  pick(rand){
    const a = this.entries[(rand() * this.entries.length) | 0];
    const b = this.entries[(rand() * this.entries.length) | 0];
    const parent = a.fit >= b.fit ? a : b;
    return mutate(parent.g, rand, 0.06, 0.4);
  }

  worst(){
    let w = 0;
    for (let i = 1; i < this.entries.length; i++) if (this.entries[i].fit < this.entries[w].fit) w = i;
    return w;
  }

  best(){
    let b = 0;
    for (let i = 1; i < this.entries.length; i++) if (this.entries[i].fit > this.entries[b].fit) b = i;
    return this.entries[b];
  }

  mean(){
    return this.entries.reduce((t, e) => t + e.fit, 0) / this.entries.length;
  }

  /**
   * A rival finished a life. One life is a noisy measurement (it may just
   * have spawned next to a meal), so the score is pulled halfway toward the
   * pool's average before it competes for a place.
   */
  report(genome, fitness){
    this.reports++;
    const est = (fitness + this.mean()) / 2;
    const w = this.worst();
    if (est > this.entries[w].fit){
      this.entries[w] = { g: cloneGenome(genome), fit: est };
      this.improvements++;
    }
  }

  /** The Sim Lab measured this genome carefully; trust it more. */
  inject(genome, fitness){
    const w = this.worst();
    this.entries[w] = { g: cloneGenome(genome), fit: fitness };
    this.improvements++;
  }

  toJSON(){
    return {
      entries: this.entries.map((e) => ({ g: e.g, fit: Math.round(e.fit * 1000) / 1000 })),
      reports: this.reports, improvements: this.improvements,
    };
  }
}
