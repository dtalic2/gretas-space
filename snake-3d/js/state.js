// ---------- What the game remembers ----------
//
// Star coins, gems, upgrades, skins, achievements, your recent games, and
// everything the AI has learned
// (the Sim Lab champion and the rival gene pool). All of it goes to
// localStorage under one key, so clearing site data is a full reset.

import { GenePool, defaultGenome } from './brain.js';
import { SKINS, skinById, isFree } from './skins.js';

const KEY = 'snake3d.save.v1';
/**
 * Which rules the AI learned under. 2: tail bites, head kills, snake balls,
 * levels that move from snake to snake. 3: gold coins on the board are a
 * level each, too. What was learned or measured under older rules doesn't
 * carry over (how fast snakes grow changes a lot), so those saves keep their
 * money, upgrades and skins but start the AI and the growth records over.
 */
const RULES = 3;

/**
 * How money works. 2: gold coins on the board are levels, not money; you
 * earn star coins (⭐) from achievements and find gems (💎), and those pay
 * for upgrades and skins. Older saves kept gold coins as money: they're
 * swapped for star coins once (see load()).
 */
const MONEY = 2;
/** Old gold coins per star coin, for that one-off swap. */
const OLD_COINS_PER_STAR = 8;
/** One gem swaps for this many star coins. */
export const GEM_STARS = 25;

/** Everyone starts on this level before buying any upgrades. */
export const BASE_START_LEVEL = 5;
export const MAX_START_LEVEL = 30;
export const MAX_START_SPEED = 10;

/** What a level cost in the old gold coins (only used to pay back old saves). */
const oldLevelCost = (L) => Math.round(20 * Math.pow(L, 1.55));

// Prices are { stars } or { gems }. The first steps of each upgrade cost
// star coins; the big ones cost gems.
/** Price to raise your starting level from `L` to `L + 1`. */
export const levelPrice = (L) => L < 15 ? { stars: Math.round(2 * Math.pow(L, 1.5)) } : { gems: 1 + Math.floor((L - 15) / 5) };
/** Price to raise your starting speed from `s` to `s + 1`. */
export const speedPrice = (s) => s < 5 ? { stars: Math.round(15 * Math.pow(s, 1.4)) } : { gems: Math.ceil((s - 3) / 2) };

/** The window a game is scored over, matching the Sim Lab's games. */
export const RATE_WINDOW = 150;

export class GameState {
  constructor(){
    this.stars = 0;
    this.gems = 0;
    /** Everything ever earned, refunds and swaps not counted. */
    this.earned = { stars: 0, gems: 0 };
    /** How many times each achievement has been won, by id. */
    this.ach = {};
    this.startLevel = BASE_START_LEVEL;
    /** Star coins an old save got for its gold coins when it was loaded (see load()), for a message. */
    this.swappedOnLoad = null;
    this.startSpeed = 1;
    this.owned = ['classic'];
    this.skin = 'classic';
    this.sound = true;
    this.seenHelp = false;
    this.stats = { runs: 0, bestLevel: BASE_START_LEVEL, kills: 0, seconds: 0 };
    this.runs = [];                 // your most recent games, newest last
    this.brain = { champion: null, generation: 0, championFit: 0, championCurve: null, history: [], teachRivals: true };
    this.pool = new GenePool();
  }

  // ------------------------------------------------------------------ money
  canPay(p){ return this.stars >= (p.stars || 0) && this.gems >= (p.gems || 0); }

  /** What's still missing to pay `p`, e.g. { stars: 10, gems: 0 }. */
  short(p){ return { stars: Math.max(0, (p.stars || 0) - this.stars), gems: Math.max(0, (p.gems || 0) - this.gems) }; }

  pay(p){
    if (!this.canPay(p)) return false;
    this.stars -= p.stars || 0;
    this.gems -= p.gems || 0;
    this.save();
    return true;
  }

  /** Money back from ditching. Not earnings, so `earned` stays the same. */
  _refund(p){
    this.stars += p.stars || 0;
    this.gems += p.gems || 0;
  }

  /** Earnings: achievements and gems found on the board. */
  earn(p){
    this.stars += p.stars || 0;
    this.gems += p.gems || 0;
    this.earned.stars += p.stars || 0;
    this.earned.gems += p.gems || 0;
    this.save();
  }

  /** An achievement won in a game: its reward, and one more on its count. */
  win(a){
    this.ach[a.id] = (this.ach[a.id] || 0) + 1;
    this.earn({ stars: a.stars, gems: a.gems || 0 });
  }

  /** Swap one gem for GEM_STARS star coins. */
  swapGem(){
    if (this.gems < 1) return false;
    this.gems--;
    this.stars += GEM_STARS;
    this.save();
    return true;
  }

  // ------------------------------------------------------------------ upgrades
  get nextLevelPrice(){ return this.startLevel >= MAX_START_LEVEL ? null : levelPrice(this.startLevel); }
  get nextSpeedPrice(){ return this.startSpeed >= MAX_START_SPEED ? null : speedPrice(this.startSpeed); }

  buyLevel(){
    const c = this.nextLevelPrice;
    if (c === null || !this.pay(c)) return false;
    this.startLevel++;
    this.save();
    return true;
  }

  buySpeed(){
    const c = this.nextSpeedPrice;
    if (c === null || !this.pay(c)) return false;
    this.startSpeed++;
    this.save();
    return true;
  }

  // ------------------------------------------------------------------ ditching
  // Anything you bought can be ditched for everything it cost back: an
  // upgrade one step at a time (you get back what that step cost, in star
  // coins or gems), a skin whole.

  /** What ditching one starting level gives back (null at the base level). */
  get levelRefund(){ return this.startLevel > BASE_START_LEVEL ? levelPrice(this.startLevel - 1) : null; }
  get speedRefund(){ return this.startSpeed > 1 ? speedPrice(this.startSpeed - 1) : null; }

  /** @returns {object|null} what was given back, null if there was nothing to ditch */
  sellLevel(){
    const r = this.levelRefund;
    if (r === null) return null;
    this.startLevel--;
    this._refund(r);
    this.save();
    return r;
  }

  sellSpeed(){
    const r = this.speedRefund;
    if (r === null) return null;
    this.startSpeed--;
    this._refund(r);
    this.save();
    return r;
  }

  /** The starter skin is free and can't be ditched; if you were wearing it, you're back in it. */
  sellSkin(id){
    const s = skinById(id);
    if (!s || isFree(s) || !this.owns(id)) return null;
    this.owned = this.owned.filter((k) => k !== id);
    if (this.skin === id) this.skin = 'classic';
    this._refund(s.price);
    this.save();
    return s.price;
  }

  // ------------------------------------------------------------------ skins
  owns(id){ return this.owned.includes(id); }

  buySkin(id){
    const s = skinById(id);
    if (this.owns(id) || !this.pay(s.price)) return false;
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
   * @param {object} r  { startLevel, peak, gainedAtWindow, seconds, curve, kills, stars }
   */
  recordRun(r){
    this.stats.runs++;
    this.stats.bestLevel = Math.max(this.stats.bestLevel, r.peak);
    this.stats.kills += r.kills;
    this.stats.seconds += r.seconds;
    // Levels per minute over the first 150 s, the same measure the Sim Lab
    // uses, so "how fast do you grow" and "how fast does the AI grow" are the
    // same question.
    const rate = r.gainedAtWindow / (RATE_WINDOW / 60);
    this.runs.push({
      start: r.startLevel, peak: r.peak, rate: Math.round(rate * 100) / 100,
      seconds: Math.round(r.seconds), kills: r.kills, stars: r.stars,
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
        stars: this.stars, gems: this.gems, earned: this.earned, ach: this.ach, money: MONEY,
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
    this.stars = Math.max(0, d.stars || 0);
    this.gems = Math.max(0, d.gems || 0);
    this.earned = { ...this.earned, ...(d.earned || {}) };
    this.ach = d.ach && typeof d.ach === 'object' ? d.ach : {};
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
    if ((d.money || 1) < MONEY){
      // A save from when gold coins were money. Levels it bought below
      // today's starting level are free now, so their coins come back first
      // (saves from when everyone started on level 1); then all its gold
      // coins become star coins.
      let old = Math.max(0, d.coins || 0);
      for (let L = d.base || 1; L < Math.min(bought, BASE_START_LEVEL); L++) old += oldLevelCost(L);
      const stars = Math.ceil(old / OLD_COINS_PER_STAR);
      this.stars += stars;
      this.swappedOnLoad = { coins: old, stars };
      this.save();
    }
    return true;
  }

  static clear(){
    try { localStorage.removeItem(KEY); } catch (_){ /* nothing to clear */ }
  }
}
