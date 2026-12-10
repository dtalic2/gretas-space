// ---------- The Sim Lab ----------
//
// "Versions of the game where the AI is the character." Each generation:
//
//  1. Take the current champion brain and make a handful of variations of it
//     (small random changes, plus one cross with the best rival in the pool).
//  2. Put each one in charge of YOUR snake, starting at your level and speed,
//     in the same few simulated arenas (same seeds, so it's a fair race).
//  3. Measure how fast each one grew: levels gained per minute, the same unit
//     your own games are scored in.
//  4. The fastest grower is the new champion. It gets handed to the rival gene
//     pool, so the snakes in your real games learn from it too.
//
// The champion is always re-run alongside its challengers, so a lucky score
// from last generation can't hold the title by itself.
//
// All of this runs on the page's main thread, a few milliseconds at a time
// between animation frames, so the lab stays responsive while it works.

import { World, progressOf } from './world.js';
import { cloneGenome, crossover, defaultGenome, mutate } from './brain.js';
import { mulberry32, randomSeed } from './rng.js';

export const SIM_SECONDS = 150;
const DT = 1 / 30;

/** One simulated game with `genome` steering the hero. Advance it in slices. */
export class SimRun {
  constructor({ genome, seed, level, speed, pool, seconds = SIM_SECONDS }){
    this.seconds = seconds;
    this.world = new World({ seed, pool, learn: true, headless: true });
    this.hero = this.world.addHero({ level, speed, genome: cloneGenome(genome), name: 'AI' });
    this.world.populate();
    this.done = false;
  }

  /** Run until done or until `ms` have been spent. */
  advance(ms){
    const end = performance.now() + ms;
    const w = this.world;
    while (!this.done){
      for (let i = 0; i < 30; i++){
        w.step(DT);
        if (!this.hero.alive || w.time >= this.seconds){ this.done = true; break; }
      }
      if (performance.now() > end) break;
    }
    if (this.done) w.finish();
    return this.done;
  }

  get result(){
    const h = this.hero;
    const gained = progressOf(h) - h.startLevel;
    return {
      gained,
      peak: h.peak,
      kills: h.kills,
      survived: Math.min(this.world.time, this.seconds),
      alive: h.alive,
      curve: h.curve.slice(),
      fitness: gained / (this.seconds / 60),
    };
  }
}

export class Trainer {
  /**
   * @param {object} brain  saved lab state from GameState (mutated in place)
   * @param {import('./brain.js').GenePool} pool
   */
  constructor(brain, pool){
    this.brain = brain;
    this.pool = pool;
    if (!this.brain.champion) this.brain.champion = defaultGenome();
    this.rand = mulberry32(randomSeed());
    this.busy = false;
    this.stopRequested = false;
    this.paused = false;
    this.sliceMs = 12;
  }

  get champion(){ return this.brain.champion; }

  /**
   * Run one generation. Resolves with the generation's record.
   * onProgress(fraction, note) is called as it goes.
   */
  async generation({ level, speed, onProgress = () => {}, seeds = 4, challengers = 5 }){
    this.busy = true;
    const rand = this.rand;
    const champ = this.champion;

    const candidates = [{ g: cloneGenome(champ), tag: 'champion' }];
    for (let i = 0; i < challengers - 1; i++){
      // Most variations are small; one in four is a bigger leap.
      const sigma = i % 4 === 3 ? 0.25 : 0.12;
      candidates.push({ g: mutate(champ, rand, sigma, 0.6), tag: 'variation' });
    }
    candidates.push({ g: mutate(crossover(champ, this.pool.best().g, rand), rand, 0.05), tag: 'cross' });

    const seedList = Array.from({ length: seeds }, () => (rand() * 2 ** 31) | 0);
    const total = candidates.length * seedList.length;
    let finished = 0;

    for (const c of candidates){
      c.runs = [];
      for (const seed of seedList){
        const run = new SimRun({ genome: c.g, seed, level, speed, pool: this.pool });
        // While you are playing, `paused` holds training so your game
        // keeps every millisecond of the frame.
        while (this.paused || !run.advance(this.sliceMs)){
          onProgress((finished + run.world.time / run.seconds) / total, c.tag);
          await nextFrame();
          if (this.stopRequested) break;
        }
        c.runs.push(run.result);
        finished++;
        onProgress(finished / total, c.tag);
        if (this.stopRequested) break;
      }
      c.fitness = c.runs.reduce((t, r) => t + r.fitness, 0) / c.runs.length;
      if (this.stopRequested) break;
    }

    if (this.stopRequested){
      this.stopRequested = false;
      this.busy = false;
      return null;
    }

    candidates.sort((a, b) => b.fitness - a.fitness);
    const best = candidates[0];
    const prevFit = candidates.find((c) => c.tag === 'champion').fitness;

    this.brain.champion = cloneGenome(best.g);
    this.brain.generation = (this.brain.generation || 0) + 1;
    this.brain.championFit = best.fitness;
    // The best single run, for the level-over-time chart.
    const bestRun = best.runs.slice().sort((a, b) => b.gained - a.gained)[0];
    this.brain.championCurve = bestRun.curve;

    const record = {
      gen: this.brain.generation,
      best: round2(best.fitness),
      avg: round2(candidates.reduce((t, c) => t + c.fitness, 0) / candidates.length),
      peak: Math.max(...best.runs.map((r) => r.peak)),
      newChamp: best.tag !== 'champion' && best.fitness > prevFit,
      startLevel: level,
    };
    // The very first generation also measured the beginner brain: keep that
    // as generation 0, the starting line the chart grows from.
    const baseline = (this.brain.history || []).length === 0 && record.gen === 1
      ? [{ gen: 0, best: round2(prevFit), avg: round2(prevFit), peak: 0, newChamp: false, startLevel: level }]
      : [];
    this.brain.history = (this.brain.history || []).concat(baseline, record).slice(-200);

    // Teach the rivals.
    if (this.brain.teachRivals !== false) this.pool.inject(best.g, best.fitness);

    this.busy = false;
    return record;
  }

  stop(){ if (this.busy) this.stopRequested = true; }

  reset(){
    this.brain.champion = defaultGenome();
    this.brain.generation = 0;
    this.brain.championFit = 0;
    this.brain.championCurve = null;
    this.brain.history = [];
  }
}

const round2 = (v) => Math.round(v * 100) / 100;
const nextFrame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));
