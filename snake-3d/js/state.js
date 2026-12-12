// ---------- What the game remembers ----------
//
// Coins, upgrades, skins, your recent games, and everything the AI has learned
// (the Sim Lab champion and the rival gene pool). All of it goes to
// localStorage under one key, so clearing site data is a full reset.

import { GenePool, defaultGenome } from './brain.js';
import { SKINS, skinById } from './skins.js';

const KEY = 'snake3d.save.v1';
/**
 * Which rules the AI learned under. 2: tail bites, head kills, snake balls,
 * levels that move from snake to snake. What was learned or measured under
 * older rules doesn't carry over (growth used to be ~1 level a minute, now
 * it is tens), so those saves keep their coins, upgrades and skins but start
 * the AI and the growth records over.
 */
const RULES = 2;

/** Everyone starts on this level before buying any upgrades. */
export const BASE_START_LEVEL = 5;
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
    this.startLevel = BASE_START_LEVEL;
    /** Coins handed back when this save was loaded (see load()), for a message. */
    this.refundedOnLoad = 0;
    this.startSpeed = 1;
    this.owned = ['classic'];
    this.skin = 'classic';
    this.sound = true;
    this.seenHelp = false;
    this.stats = { runs: 0, bestLevel: BASE_START_LEVEL, kills: 0, bestCoins: 0, seconds: 0 };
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

  // ------------------------------------------------------------------ ditching
  // Anything you bought can be ditched for all its coins back: an upgrade
  // one step at a time (you get back what that step cost), a skin whole.
  // Refunds are not earnings, so they don't count towards `lifetime`.

  /** Coins back for ditching one starting level (null at the base level). */
  get levelRefund(){ return this.startLevel > BASE_START_LEVEL ? levelCost(this.startLevel - 1) : null; }
  get speedRefund(){ return this.startSpeed > 1 ? speedCost(this.startSpeed - 1) : null; }

  /** @returns {number} coins given back, 0 if there was nothing to ditch */
  sellLevel(){
    const r = this.levelRefund;
    if (r === null) return 0;
    this.startLevel--;
    this.coins += r;
    this.save();
    return r;
  }

  sellSpeed(){
    const r = this.speedRefund;
    if (r === null) return 0;
    this.startSpeed--;
    this.coins += r;
    this.save();
    return r;
  }

  /** The starter skin is free and can't be ditched; if you were wearing it, you're back in it. */
  sellSkin(id){
    const s = skinById(id);
    if (!s || !s.price || !this.owns(id)) return 0;
    this.owned = this.owned.filter((k) => k !== id);
    if (this.skin === id) this.skin = 'classic';
    this.coins += s.price;
    this.save();
    return s.price;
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
        stats: this.stats, rules: RULES, base: BASE_START_LEVEL, runs: this.runs, brain: this.brain, pool: this.pool.toJSON(),
      }));
    } catch (_){ /* private browsing: the game still plays, it just forgets */ }
  }

  load(){
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (_){ return false; }
    if (!d) return false;
    this.coins = d.coins || 0;
    this.lifetime = d.lifetime || 0;
    const bought = Math.min(MAX_START_LEVEL, Math.max(1, d.startLevel || 1));
    this.startLevel = Math.max(BASE_START_LEVEL, bought);
    this.startSpeed = Math.min(MAX_START_SPEED, Math.max(1, d.startSpeed || 1));
    const known = new Set(SKINS.map((s) => s.id));
    this.owned = Array.isArray(d.owned) ? d.owned.filter((id) => known.has(id)) : ['classic'];
    if (!this.owned.includes('classic')) this.owned.unshift('classic');
    this.skin = this.owned.includes(d.skin) ? d.skin : 'classic';
    this.sound = d.sound !== false;
    this.seenHelp = !!d.seenHelp;
    this.stats = { ...this.stats, ...(d.stats || {}) };
    if (d.rules === RULES){
      this.runs = Array.isArray(d.runs) ? d.runs : [];
      if (d.brain) this.brain = { ...this.brain, ...d.brain };
      if (this.brain.champion) this.brain.champion = { ...defaultGenome(), ...this.brain.champion };
      if (d.pool) this.pool = new GenePool(d.pool);
    }
    // Saves from when everyone started lower (level 1): the levels bought
    // below today's starting level are free now, so their coins come back.
    const oldBase = d.base || 1;
    if (oldBase < BASE_START_LEVEL){
      for (let L = oldBase; L < Math.min(bought, BASE_START_LEVEL); L++) this.refundedOnLoad += levelCost(L);
      this.coins += this.refundedOnLoad;
      this.save();
    }
    return true;
  }

  static clear(){
    try { localStorage.removeItem(KEY); } catch (_){ /* nothing to clear */ }
  }
}
