// ---------- What the game remembers ----------
//
// Coins, upgrades, skins, your recent games, and everything the AI has learned
// (the Sim Lab champion and the rival gene pool). All of it goes to
// localStorage under one key, so clearing site data is a full reset.

import { GenePool } from './brain.js';
import { SKINS, skinById } from './skins.js';

const KEY = 'snake3d.save.v1';

export const MAX_START_LEVEL = 30;
export const MAX_START_SPEED = 10;

/** Price to raise your starting level from `L` to `L + 1`. */
export const levelCost = (L) => Math.round(20 * Math.pow(L, 1.55));
/** Price to raise your starting speed from `s` to `s + 1`. */
export const speedCost = (s) => Math.round(35 * Math.pow(s, 1.7));

/** The window a game is scored over, matching the Sim Lab's games. */
export const RATE_WINDOW = 150;

export class GameState {
  constructor(){
    this.coins = 0;
    this.lifetime = 0;
    this.startLevel = 1;
    this.startSpeed = 1;
    this.owned = ['classic'];
    this.skin = 'classic';
    this.sound = true;
    this.seenHelp = false;
    this.stats = { runs: 0, bestLevel: 1, kills: 0, bestCoins: 0, seconds: 0 };
    this.runs = [];                 // your most recent games, newest last
    this.brain = { champion: null, generation: 0, championFit: 0, championCurve: null, history: [], teachRivals: true };
    this.pool = new GenePool();
  }

  // ------------------------------------------------------------------ money
  spend(n){
    if (this.coins < n) return false;
    this.coins -= n;
    this.save();
    return true;
  }

  earn(n){
    this.coins += n;
    this.lifetime += n;
  }

  // ------------------------------------------------------------------ upgrades
  get nextLevelCost(){ return this.startLevel >= MAX_START_LEVEL ? null : levelCost(this.startLevel); }
  get nextSpeedCost(){ return this.startSpeed >= MAX_START_SPEED ? null : speedCost(this.startSpeed); }

  buyLevel(){
    const c = this.nextLevelCost;
    if (c === null || !this.spend(c)) return false;
    this.startLevel++;
    this.save();
    return true;
  }

  buySpeed(){
    const c = this.nextSpeedCost;
    if (c === null || !this.spend(c)) return false;
    this.startSpeed++;
    this.save();
    return true;
  }

  // ------------------------------------------------------------------ skins
  owns(id){ return this.owned.includes(id); }

  buySkin(id){
    const s = skinById(id);
    if (this.owns(id) || !this.spend(s.price)) return false;
    this.owned.push(id);
    this.skin = id;
    this.save();
    return true;
  }

  wear(id){
    if (!this.owns(id)) return false;
    this.skin = id;
    this.save();
    return true;
  }

  // ------------------------------------------------------------------ games
  /**
   * Fold a finished game into the record.
   * @param {object} r  { startLevel, peak, gainedAtWindow, seconds, curve, kills, coins }
   */
  recordRun(r){
    this.stats.runs++;
    this.stats.bestLevel = Math.max(this.stats.bestLevel, r.peak);
    this.stats.kills += r.kills;
    this.stats.bestCoins = Math.max(this.stats.bestCoins, r.coins);
    this.stats.seconds += r.seconds;
    // Levels per minute over the first 150 s, the same measure the Sim Lab
    // uses, so "how fast do you grow" and "how fast does the AI grow" are the
    // same question.
    const rate = r.gainedAtWindow / (RATE_WINDOW / 60);
    this.runs.push({
      start: r.startLevel, peak: r.peak, rate: Math.round(rate * 100) / 100,
      seconds: Math.round(r.seconds), kills: r.kills, coins: r.coins,
      curve: r.curve.slice(0, RATE_WINDOW / 5 + 1),
    });
    if (this.runs.length > 12) this.runs.shift();
    this.save();
  }

  /** Your average growth rate over your recent games (null if none yet). */
  get playerRate(){
    if (!this.runs.length) return null;
    const recent = this.runs.slice(-8);
    return recent.reduce((t, r) => t + r.rate, 0) / recent.length;
  }

  /** Your best recent game, for the level-over-time chart. */
  get playerBestRun(){
    if (!this.runs.length) return null;
    return this.runs.slice().sort((a, b) => b.rate - a.rate)[0];
  }

  // ------------------------------------------------------------------ disk
  save(){
    try {
      localStorage.setItem(KEY, JSON.stringify({
        coins: this.coins, lifetime: this.lifetime,
        startLevel: this.startLevel, startSpeed: this.startSpeed,
        owned: this.owned, skin: this.skin, sound: this.sound, seenHelp: this.seenHelp,
        stats: this.stats, runs: this.runs, brain: this.brain, pool: this.pool.toJSON(),
      }));
    } catch (_){ /* private browsing: the game still plays, it just forgets */ }
  }

  load(){
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (_){ return false; }
    if (!d) return false;
    this.coins = d.coins || 0;
    this.lifetime = d.lifetime || 0;
    this.startLevel = Math.min(MAX_START_LEVEL, Math.max(1, d.startLevel || 1));
    this.startSpeed = Math.min(MAX_START_SPEED, Math.max(1, d.startSpeed || 1));
    const known = new Set(SKINS.map((s) => s.id));
    this.owned = Array.isArray(d.owned) ? d.owned.filter((id) => known.has(id)) : ['classic'];
    if (!this.owned.includes('classic')) this.owned.unshift('classic');
    this.skin = this.owned.includes(d.skin) ? d.skin : 'classic';
    this.sound = d.sound !== false;
    this.seenHelp = !!d.seenHelp;
    this.stats = { ...this.stats, ...(d.stats || {}) };
    this.runs = Array.isArray(d.runs) ? d.runs : [];
    if (d.brain) this.brain = { ...this.brain, ...d.brain };
    if (d.pool) this.pool = new GenePool(d.pool);
    return true;
  }

  static clear(){
    try { localStorage.removeItem(KEY); } catch (_){ /* nothing to clear */ }
  }
}
