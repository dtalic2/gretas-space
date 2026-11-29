// ---------- How big words are ----------
//
// Measuring words, and how big they are allowed to be: as big as anybody
// likes, so long as they fit on the page (a caption strip, in its panel) and no
// word has to be broken in two. The editor uses all this when somebody is
// making a book, and the Stream (stream.js) when it puts a comic together by
// itself, so the two come out the same.

import {
  box, fontSize, isStrip, isSound, voiceOnly, soundSize, keepWordsOnPage, stripTextWidth,
  fitsOnPage, textRoom, FRAME, CAP_PADY, TEXT_SIZE, FS_MAX,
} from './model.js';
import { measure, longestWord, MAX_W } from './bubbles.js';

/** How wide the longest word is with writing this size, and a little to spare. */
const wordWidth = (long, fs) => (long ? Math.ceil(long * fs / TEXT_SIZE.m * 1.02) + 2 : 0);

/** How big some words come out with their writing this size: { w, h }, in page units. */
export function dims(p, t, fs = fontSize(t), long){
  // a strip that's all voice is one line deep, with its 🔊 in the middle
  if (isStrip(t)) return measure(voiceOnly(t) ? ' ' : t.text, 'caption', fs, stripTextWidth(p), t.font);
  // a sound button is round; a bubble that's all voice is just big enough for its 🔊
  if (isSound(t)){ const d = soundSize(fs); return { w: d, h: d }; }
  if (voiceOnly(t)) return { w: Math.round(fs * 2), h: Math.round(fs * 1.35) };
  return measure(t.text, t.kind, fs, wrapAt(p, t, fs, long ?? longest(t)), t.font);
}

/**
 * How long a line of words can be before it wraps. Bigger writing has longer
 * lines, in step, so a bubble made bigger keeps the same words on each line;
 * a caption box keeps inside its panel; a line is always long enough for the
 * longest word, so no word is broken in two; and nothing is too wide to fit
 * across the page.
 */
function wrapAt(p, t, fs, long){
  let max = (MAX_W[t.kind] || MAX_W.say) * fs / TEXT_SIZE.m;
  if (t.kind === 'caption') max = Math.min(max, Math.max(120, box(p).w - 80));
  return Math.round(Math.min(textRoom(t.kind), Math.max(max, wordWidth(long, fs))));
}

/** How wide the longest word in some words is, at the middle size. */
export function longest(t){
  if (isSound(t) || voiceOnly(t)) return 0;
  return longestWord(t.text, isStrip(t) ? 'caption' : t.kind, t.font);
}

/** How tall a caption strip can be: as tall as its panel, less the other strips in it. */
export function stripRoom(p, t){
  return box(p).h - 2 * FRAME - p.words.reduce((n, o) => n + (isStrip(o) && o !== t ? o.sh || 0 : 0), 0);
}

/** The longest a line of some words can ever be: across their strip, or across the page. */
const lineRoom = (p, t) => (isStrip(t) ? stripTextWidth(p) : textRoom(t.kind));

/** Would every word still be in one piece with writing this size? */
export const whole = (p, t, fs, long = longest(t)) => wordWidth(long, fs) <= lineRoom(p, t);

/**
 * Would some words fit with their writing this size? All of them on the page
 * — a caption strip, inside its panel — and, if `whole`, every word in one
 * piece.
 */
function fitsAt(p, t, fs, long, whole = false){
  if (whole && wordWidth(long, fs) > lineRoom(p, t)) return false;
  if (isStrip(t)) return dims(p, t, fs).h + 2 * CAP_PADY <= stripRoom(p, t);
  return fitsOnPage({ ...t, fs, ...dims(p, t, fs, long) });
}

/**
 * The biggest some words' writing can be: as big as anybody likes, so long
 * as they still fit, and without breaking a word in two that isn't broken
 * already. Never smaller than it is now.
 */
export function biggest(p, t){
  const now = fontSize(t), long = longest(t);
  const whole = wordWidth(long, now) <= lineRoom(p, t);
  const ok = (fs) => fitsAt(p, t, fs, long, whole);
  if (!ok(now + 1)) return now;
  if (ok(FS_MAX)) return FS_MAX;
  let lo = now + 1, hi = FS_MAX;
  while (hi - lo > 1){
    const mid = (lo + hi) >> 1;
    if (ok(mid)) lo = mid; else hi = mid;
  }
  return lo;
}

/**
 * Big writing that doesn't fit any more — more words in it, a spikier
 * bubble, or copied into a bigger panel — is made as big as does fit, with
 * every word in one piece if they can be. Writing no bigger than Big is left
 * alone, as it always was.
 */
export function shrinkToFit(p, t){
  const now = fontSize(t), floor = Math.min(now, TEXT_SIZE.l);
  if (now <= floor) return;
  const long = longest(t);
  const whole = wordWidth(long, floor) <= lineRoom(p, t);
  const ok = (fs) => fitsAt(p, t, fs, long, whole);
  if (ok(now)) return;
  let lo = floor, hi = now;
  while (hi - lo > 1){
    const mid = (lo + hi) >> 1;
    if (ok(mid)) lo = mid; else hi = mid;
  }
  t.fs = lo;
}

/** Measure a caption strip at the width of its panel. */
export function measureCaption(p, t){
  Object.assign(t, dims(p, t), { mw: stripTextWidth(p) });
}

/**
 * Measure some words again — after their writing changed size, say. With
 * `fit`, big writing that has stopped fitting is made smaller first (see
 * shrinkToFit). `long` saves measuring the longest word again.
 */
export function remeasure(p, t, { fit = false, long } = {}){
  if (fit) shrinkToFit(p, t);
  if (isStrip(t)){ measureCaption(p, t); return; }
  Object.assign(t, dims(p, t, fontSize(t), long));
  keepWordsOnPage(t);
}
