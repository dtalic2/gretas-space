// ---------- The arcade, and where the time went ----------
//
// Six games sit behind the 🎮 tab. Four are written here in MilMATHS and drill
// something the lessons teach; two are whole games from elsewhere on this
// account, opened inside MilMATHS so the clock knows you are still here.
//
// **Nothing in the arcade pays.** No XP, no coins, no rank, no stars. A game
// keeps one number — your best run — and that is all. Lessons are where the XP
// is, and the arcade should never be the quicker way to it.
//
// Time is counted in three buckets that do not overlap in meaning:
//
//   lessons   a lesson, a test or a comic was on screen        (S.totalSecs)
//   arcade    a game was on screen                             (S.gameSecs)
//   the rest  the map, the library shelf, the shop, settings
//
// and the three together are the whole visit (S.appSecs).

import { S, bestScore, totalMinutes, gameMinutes, fmt } from './state.js';
import { esc } from './ui.js';
import { SnakeEdition, PlaceValue, TableTap, FractionCatch } from './minigames.js';

const built = (Game, topics) => ({ ...Game.meta, kind: 'built', Game, topics });

/**
 * Everything in the arcade.
 *
 * `kind: 'built'` is a game written here; `kind: 'link'` is another game on
 * this account, loaded in a frame from its own folder. Those two are not
 * maths games at all and are not supposed to be — a break is a break.
 */
export const GAMES = [
  built(SnakeEdition,  ['times', 'number']),
  built(PlaceValue,    ['place', 'decimal']),
  built(TableTap,      ['times', 'factor']),
  built(FractionCatch, ['fraction', 'percent']),
  {
    id: 'snake', kind: 'link', name: 'Snake', icon: '🟩', path: '../snake-3d/',
    blurb: 'The whole Snake game, from the rest of Greta\u2019s Space, without leaving MilMATHS.',
    skill: 'No maths at all — this one is just a break',
    how: 'Swipe or use the arrow keys. It keeps its own high score, over there.',
    unit: '', topics: [],
  },
  {
    id: 'eggs', kind: 'link', name: 'Egg Heist 3D', icon: '🥚', path: '../3x3-eggs-3d/',
    blurb: 'Egg Heist 3D, also from Greta\u2019s Space. Grab the eggs, don\u2019t get caught.',
    skill: 'No maths at all — this one is just a break',
    how: 'Follow the game\u2019s own instructions when it opens.',
    unit: '', topics: [],
  },
];

export const GAME = Object.fromEntries(GAMES.map(g => [g.id, g]));

// ------------------------------------------------- what to suggest, when ---

// Which game practises what. Matched against the lesson's name, most
// particular first, because "Decimal Place Value" is a place value lesson
// before it is a decimal one.
const MATCHES = [
  ['place-value',     ['place value', 'rounding', 'powers of 10', 'multiplying by 10', 'dividing by 10', 'multiples of 10', 'estimating']],
  ['fraction-catch',  ['fraction', 'percent', 'decimal', 'equivalent', 'ratio', 'tenths', 'hundredths']],
  ['table-tap',       ['factor', 'multiple', 'prime', 'composite', 'square', 'times', 'divisib']],
  ['snake-ed',        ['integer', 'negative', 'order of operations', 'adding', 'subtract', 'multiply', 'divide', 'mental']],
];

/** The game that drills what this lesson just taught. */
export function gameFor(lesson){
  const name = String(lesson?.name || '').toLowerCase();
  for (const [id, words] of MATCHES) if (words.some(w => name.includes(w))) return GAME[id];
  return GAME['snake-ed'];
}

/**
 * Should the results screen suggest a game?
 *
 * Every third lesson of the day, and again the first time a day's maths goes
 * past twenty minutes. Not on a lesson you failed — being sent off to play
 * right after missing three questions reads as a consolation prize — and not
 * twice in a row.
 */
let lastSuggestedAt = -1;
export function suggestAfter(lesson, res){
  if (!lesson || res?.failed || res?.isTest) return null;
  const done = S.log.lessons | 0;
  // Replaying a lesson does not move the counter, so without this the same
  // third-lesson offer would come up again on every single replay.
  if (done === lastSuggestedAt) return null;
  const mins = Math.floor(S.log.secs / 60);
  const third = done > 0 && done % 3 === 0;
  const longSit = mins >= 20 && done % 2 === 0;
  if (!third && !longSit) return null;
  lastSuggestedAt = done;
  const game = gameFor(lesson);
  return {
    game,
    why: longSit && !third
      ? `That's ${mins} minutes of maths today.`
      : `That's ${done} lessons today.`,
  };
}

// ------------------------------------------------------- the arcade shelf ---

function gameCardHTML(g){
  const best = bestScore(g.id);
  return `<li class="gcard card" data-game="${g.id}">
    <span class="gcard-icon">${g.icon}</span>
    <div class="gcard-txt">
      <b>${esc(g.name)}</b>
      <p>${esc(g.blurb)}</p>
      <small class="gcard-skill">${g.kind === 'built' ? '🎯' : '🎈'} ${esc(g.skill)}</small>
    </div>
    <div class="gcard-end">
      ${best && g.unit ? `<span class="gcard-best" title="your best">🏅 ${fmt(best)}<i>${esc(g.unit)}</i></span>` : ''}
      <button type="button" class="btn go sm" data-play="${g.id}">Play</button>
    </div>
  </li>`;
}

export function gamesHTML(){
  const ours = GAMES.filter(g => g.kind === 'built');
  const theirs = GAMES.filter(g => g.kind === 'link');
  return `
    <section class="arcade-top card">
      <h2>🎮 Games</h2>
      <p>Four of these drill what the lessons teach. Two are whole games from the rest of
        Greta's Space, in here so you don't have to go anywhere.</p>
      <p class="arcade-free"><b>Games pay nothing.</b> No XP, no coins, no stars — they don't
        count towards your maths minutes either. Play them because they're good.</p>
    </section>
    <h3 class="shelf-head">Maths games <small>${ours.length}</small></h3>
    <ul class="shelf">${ours.map(gameCardHTML).join('')}</ul>
    <h3 class="shelf-head">Just for fun <small>${theirs.length}</small></h3>
    <ul class="shelf">${theirs.map(gameCardHTML).join('')}</ul>
    <p class="arcade-foot">Played <b>${fmt(S.plays | 0)}</b> ${S.plays === 1 ? 'game' : 'games'} so far,
      for <b>${fmt(gameMinutes())}</b> minutes. See the ⏳ tab for where all your time has gone.</p>`;
}

// ---------------------------------------------------------- where it went ---

const mins = (secs) => Math.floor(secs / 60);

/** Seconds, minutes, or hours and minutes — whichever reads best. */
function spell(secs){
  const s = Math.max(0, secs | 0);
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** The three buckets, as a row of bars that add up to the whole visit. */
function splitHTML(learn, game, all){
  const rest = Math.max(0, all - learn - game);
  const total = Math.max(1, learn + game + rest);
  const pc = (n) => ((n / total) * 100).toFixed(2) + '%';
  return `
    <div class="split" role="img" aria-label="${mins(learn)} minutes on lessons, ${mins(game)} on games, ${mins(rest)} elsewhere">
      <i class="split-learn" style="width:${pc(learn)}"></i>
      <i class="split-game" style="width:${pc(game)}"></i>
      <i class="split-rest" style="width:${pc(rest)}"></i>
    </div>
    <ul class="split-key">
      <li><i class="split-learn"></i><span>Lessons, tests and comics</span><b>${spell(learn)}</b></li>
      <li><i class="split-game"></i><span>Games</span><b>${spell(game)}</b></li>
      <li><i class="split-rest"></i><span>The map, the library, the shop</span><b>${spell(rest)}</b></li>
    </ul>`;
}

export function timeHTML(){
  const t = S.log;
  return `
    <section class="card time-card">
      <h2>⏳ Where your time goes</h2>
      <p class="muted">Counted while MilMATHS is actually on screen. Put the tablet down and
        everything here stops.</p>
    </section>

    <section class="card time-card">
      <h3>Today</h3>
      <p class="time-big">${spell(t.appSecs | 0)}<small>here altogether</small></p>
      ${splitHTML(t.secs | 0, t.gameSecs | 0, t.appSecs | 0)}
      <ul class="tally">
        <li><b>${t.lessons | 0}</b> ${t.lessons === 1 ? 'lesson' : 'lessons'} finished</li>
        <li><b>${t.games | 0}</b> ${t.games === 1 ? 'game' : 'games'} played</li>
        <li><b>${fmt(t.xp | 0)}</b> XP earned — all of it from lessons</li>
      </ul>
    </section>

    <section class="card time-card">
      <h3>All time</h3>
      <p class="time-big">${spell(S.appSecs | 0)}<small>since you started</small></p>
      ${splitHTML(S.totalSecs | 0, S.gameSecs | 0, S.appSecs | 0)}
      <ul class="tally">
        <li><b>${S.days | 0}</b> ${S.days === 1 ? 'day' : 'days'} you have turned up</li>
        <li><b>${fmt(S.plays | 0)}</b> games played</li>
        <li><b>${fmt(totalMinutes())}</b> minutes of maths, <b>${fmt(gameMinutes())}</b> of games</li>
      </ul>
      <p class="muted">The maths gauge on Home counts the first bar only. Games sit in their own
        bar on purpose — they are good for you, but they are not lessons.</p>
    </section>`;
}
