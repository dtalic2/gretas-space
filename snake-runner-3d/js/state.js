// ---------- What the game remembers between runs ----------
//
// A run itself is throwaway — score, hearts and length all reset. What persists
// is the bank: coins you have ever banked, the best score, which tables you are
// practising, the skin you wear and whether the sound is on.

import { DEFAULT_TABLES } from './mathq.js';
import { SKINS } from './skins.js';

const KEY = 'snakerunner.save.v1';

export class GameState {
  constructor(){
    this.coins = 0;              // spendable
    this.lifetime = 0;           // total ever banked — drives skin unlocks
    this.best = 0;
    this.bestLength = 0;
    this.runs = 0;
    this.correct = 0;            // lifetime right answers
    this.wrong = 0;
    this.tables = [...DEFAULT_TABLES];
    this.skin = 'lime';
    this.owned = ['lime'];
    this.sound = true;
    this.seenIntro = false;
  }

  // ------------------------------------------------------------------ tables
  toggleTable(t){
    const i = this.tables.indexOf(t);
    if (i >= 0){
      // Never leave the player with nothing to practise.
      if (this.tables.length > 1) this.tables.splice(i, 1);
    } else {
      this.tables.push(t);
    }
    this.tables.sort((a, b) => a - b);
    this.save();
  }

  // ------------------------------------------------------------------ skins
  /** Unlocks are by lifetime coins, so they can never be lost by spending. */
  unlockedSkins(){
    return SKINS.filter((s) => this.lifetime >= s.at).map((s) => s.id);
  }

  refreshUnlocks(){
    const now = this.unlockedSkins();
    const fresh = now.filter((id) => !this.owned.includes(id));
    this.owned = now;
    return fresh.map((id) => SKINS.find((s) => s.id === id));
  }

  wear(id){
    if (!this.owned.includes(id)) return false;
    this.skin = id;
    this.save();
    return true;
  }

  get skinDef(){ return SKINS.find((s) => s.id === this.skin) || SKINS[0]; }

  // ------------------------------------------------------------------ a run
  /** Fold a finished run into the bank. Returns the newly unlocked skins. */
  bank(run){
    this.coins += run.coins;
    this.lifetime += run.coins;
    this.runs++;
    this.correct += run.correct;
    this.wrong += run.wrong;
    this.best = Math.max(this.best, run.score);
    this.bestLength = Math.max(this.bestLength, run.length);
    const fresh = this.refreshUnlocks();
    this.save();
    return fresh;
  }

  // ------------------------------------------------------------------ disk
  save(){
    try {
      localStorage.setItem(KEY, JSON.stringify({
        coins: this.coins, lifetime: this.lifetime, best: this.best,
        bestLength: this.bestLength, runs: this.runs,
        correct: this.correct, wrong: this.wrong,
        tables: this.tables, skin: this.skin, owned: this.owned,
        sound: this.sound, seenIntro: this.seenIntro,
      }));
    } catch (_){ /* private browsing — the game still plays, it just forgets */ }
  }

  load(){
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (_){ return false; }
    if (!d) return false;

    this.coins = d.coins || 0;
    this.lifetime = d.lifetime || 0;
    this.best = d.best || 0;
    this.bestLength = d.bestLength || 0;
    this.runs = d.runs || 0;
    this.correct = d.correct || 0;
    this.wrong = d.wrong || 0;
    if (Array.isArray(d.tables) && d.tables.length) this.tables = d.tables;
    this.sound = d.sound !== false;
    this.seenIntro = !!d.seenIntro;

    this.owned = this.unlockedSkins();
    if (d.skin && this.owned.includes(d.skin)) this.skin = d.skin;
    return true;
  }

  static clear(){
    try { localStorage.removeItem(KEY); } catch (_){ /* nothing to clear */ }
  }
}
