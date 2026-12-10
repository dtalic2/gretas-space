// ---------- The Stream ----------
//
// A new comic every day, made by the milbils. Each one is a little script in
// stream/comics/<date>.json — who is in each panel, what they say, the
// captions — and stream/index.json lists them all (stream/check.js writes it).
// stream/README.md says how to write one.
//
// 📮 Somebody can also ask for a book about anything they like: the request
// goes to GitHub as an issue, and the book comes out in the Stream too, as
// stream/comics/<date>-<name>.json, with a `request` saying what was asked
// for. A comic's id is its file's name, so a day can have more than one.
//
// This turns a script into a real book, laid out the way the editor lays out
// a book somebody makes: milbils stood in their panels, bubbles as close as
// they'll go to just above the speaker's head, captions along the edges. It is
// done on the device that reads it, so every word is measured in that
// device's own fonts, just like Greta's own books.
//
// A comic comes out on its date: the Stream shows every comic up to today, by
// this device's clock, newest first.

import {
  uid, clamp, newCover, newPage, box, addMilbil, placeMilbil, fitContents, placeWords,
  layoutCaptions, makeRoomForCaption, isStrip, extent, bodyHalf, mbWidth, allPages, fitsOnPage,
  TEMPLATE, PANEL_BG, CAPTION_FILLS, COVER_COLOURS, TEXT_SIZE, FS_MIN, FS_MAX, MB_MIN, FRAME,
} from './model.js';
import { WHO, who } from './cast.js';
import { isStyle, fontReady, STYLES } from './styles.js';
import * as sizing from './sizing.js';
import { linesFor, readingOrder } from './aloud.js';

export const STREAM = 'stream/';           // next to index.html
export const AUTHOR = 'the Milbils';       // who a comic is by, unless its script says
export const REPO = 'dtalic2/gretas-space';            // where 📮 requests are posted, as issues
export const REQUEST = '📮 Book request: ';            // ...each one's title starts with this

const SIZES = { small: TEXT_SIZE.s, middle: TEXT_SIZE.m, big: TEXT_SIZE.l, huge: 96 };
const KIND = { says: 'say', thinks: 'think', shouts: 'shout' };
const COVER_H = [720, 720, 620, 520, 450, 390];     // how tall milbils stand on a cover, by how many
const pad = (n) => String(n).padStart(2, '0');

/** A day as 'YYYY-MM-DD', by this device's clock. */
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** A comic's id, its file's name: its date, and a name after it if it isn't the day's own comic. */
export const isId = (s) => typeof s === 'string' && s.length <= 60 && /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/.test(s);

/** Requests compared the way a person would: never mind capitals, spaces and punctuation. */
const plain = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const sameRequest = (a, b) => !!plain(a) && plain(a) === plain(b);

/** "Today", "Yesterday", or "Monday 24 November". */
export function dayName(date, now = today()){
  if (date === now) return 'Today';
  const d = new Date(`${date}T12:00:00`);
  const y = new Date(`${now}T12:00:00`); y.setDate(y.getDate() - 1);
  if (date === today(y)) return 'Yesterday';
  return d.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ---------------------------------------------------------------- loading

/**
 * Every comic there is, newest first — including ones that aren't out yet. On
 * the same day, a book somebody asked for comes before the day's own comic.
 */
export async function loadIndex(){
  const r = await fetch(`${STREAM}index.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`index ${r.status}`);
  const data = await r.json();
  return (Array.isArray(data?.comics) ? data.comics : [])
    .filter(c => c && typeof c.title === 'string')
    .map(c => ({ ...c, id: c.id ?? c.date }))
    .filter(c => isId(c.id) && isDate(c.date) && c.id.startsWith(c.date))
    .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1)
      : !!b.request - !!a.request || (a.id < b.id ? -1 : 1)));
}

/** The comics that are out: everything up to and including today. */
export const outNow = (list, day = today()) => list.filter(c => c.date <= day);

/** One comic, by its id, put together and ready to read. */
export async function loadComic(id){
  if (!isId(id)) throw new Error('bad id');
  const r = await fetch(`${STREAM}comics/${id}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`comic ${r.status}`);
  return buildComic(await r.json(), id);
}

/**
 * Just a comic's cover, from its line in the index: enough to show it in the
 * Stream without fetching the whole comic.
 */
export async function buildCover(entry){
  const say = () => {};
  await fontsReady({ titleFont: entry.titleFont, cover: entry.cover });
  return { ...bookShell(entry, entry.id ?? entry.date, say), cover: coverPage(entry.cover, say), pages: [], count: Number(entry.pages) || 0 };
}

/** Your own copy of a comic, to change: a draft, with new ids all through. */
export function ownCopy(src){
  const b = JSON.parse(JSON.stringify(src));
  b.id = 'b' + uid();
  delete b.stream;
  delete b.count;
  delete b.request;
  b.status = 'draft';
  b.created = b.updated = Date.now();
  b.finished = null;
  for (const page of allPages(b)){
    page.id = uid();
    const ids = {};
    for (const p of page.panels){
      p.id = uid();
      for (const m of p.cast){ const n = uid(); ids[m.id] = n; m.id = n; }
    }
    for (const p of page.panels) for (const t of p.words){ t.id = uid(); if (t.from) t.from = ids[t.from] || null; }
  }
  return b;
}

// ------------------------------------------------------ putting one together

/**
 * Turn a comic's script into a book. Anything the script gets wrong is put
 * right as well as it can be (an unknown milbil is left out, say), and noted
 * in `problems` for stream/check.js to report. `id` is the comic's file's name.
 */
export async function buildComic(script, id, problems = []){
  const say = (level, where, msg) => problems.push({ level, where, msg });
  const s = script && typeof script === 'object' ? script : {};
  if (!script || typeof script !== 'object') say('error', 'comic', 'the comic is not a JSON object');
  await fontsReady(s);

  const book = { ...bookShell(s, id, say), cover: coverPage(s.cover, say), pages: [] };
  const pages = Array.isArray(s.pages) ? s.pages : [];
  if (!pages.length) say('error', 'comic', 'it has no pages');
  if (pages.length > 8) say('warning', 'comic', `${pages.length} pages is a lot — 3 to 5 is about right`);
  pages.forEach((spec, i) => book.pages.push(storyPage(spec, `page ${i + 1}`, say)));
  return book;
}

function bookShell(s, id, say){
  const date = String(id).slice(0, 10);
  let title = String(s.title ?? '').trim();
  if (!title){ say('error', 'comic', 'it has no title'); title = 'A Milbil Comic'; }
  if (title.length > 60){ say('error', 'comic', 'the title is longer than 60 letters'); title = title.slice(0, 60); }
  const color = /^#[0-9a-f]{6}$/i.test(s.color ?? '') ? s.color : COVER_COLOURS[0];
  if (s.color != null && color !== s.color) say('warning', 'cover', `"${s.color}" isn't a colour like "#ff8a3c"`);
  const when = new Date(`${date}T08:00:00`).getTime() || Date.now();
  const book = {
    id: `stream-${id}`, v: 1, stream: id, title,
    author: String(s.author ?? AUTHOR).trim().slice(0, 30), color,
    status: 'done', created: when, updated: when, finished: when,
  };
  if (s.titleFont != null){
    if (isStyle(s.titleFont)) book.titleFont = s.titleFont;
    else say('warning', 'cover', `there's no text style called "${s.titleFont}"`);
  }
  // 📮 what somebody asked for, if this is a book they asked for
  if (s.request != null){
    const text = String(s.request?.text ?? '').trim();
    if (!text || text.length > 200) say('error', 'request', 'a request needs its "text": what was asked for, exactly as it was asked, 200 letters at most');
    else book.request = { text };
    if (s.request?.issue != null && !(Number.isInteger(s.request.issue) && s.request.issue > 0)) say('error', 'request', '"issue" is the number of the GitHub issue it was asked for in');
    if (String(id).length === 10) say('warning', 'request', `a requested book goes in its own file, like comics/${date}-water-slide.json, so the day still has its own comic`);
  }
  return book;
}

/** Every font the comic uses, loaded — words are measured in their own font. */
async function fontsReady(s){
  const used = new Set();
  const add = (f) => { if (isStyle(f)) used.add(f); };
  add(s?.titleFont);
  const lines = (l) => (Array.isArray(l) ? l : l ? [l] : []).forEach(x => add(x?.font));
  lines(s?.cover?.line);
  for (const pg of Array.isArray(s?.pages) ? s.pages : []){
    for (const p of Array.isArray(pg?.panels) ? pg.panels : []){ lines(p?.lines); lines(p?.caption); }
  }
  await Promise.all([...used].map(f => fontReady(f)));
}

const castOf = (c) => {
  const o = typeof c === 'string' ? { who: c } : (c && typeof c === 'object' ? c : {});
  return { who: String(o.who ?? ''), flip: !!o.flip, size: Number(o.size) || 1 };
};

/** Stand everybody in a panel, left to right. Unknown milbils are left out. */
function standUp(page, p, list, where, say, { cover = false } = {}){
  const cast = (Array.isArray(list) ? list : list ? [list] : []).map(castOf).filter(c => {
    if (WHO[c.who]) return true;
    say('error', where, `there's no milbil called "${c.who}"`);
    return false;
  });
  if (cast.length > 4) say('warning', where, `${cast.length} milbils is a crowd — 4 at most fit nicely`);
  const H = COVER_H[Math.min(cast.length, COVER_H.length - 1)];
  const out = [];
  for (const c of cast){
    const m = cover ? placeMilbil(p, c.who, { h: Math.round(H * clamp(c.size, 0.4, 1.5)) }) : addMilbil(page, p, c.who).m;
    if (c.flip) m.flip = true;
    if (!cover && c.size !== 1) m.h = Math.round(clamp(m.h * clamp(c.size, 0.4, 2), MB_MIN, box(p).h));
    out.push(m);
  }
  spreadOut(p, out);
  if (!cover) fitContents(p);
  return out;
}

/** Everybody spread out evenly across their panel, left to right in the order the script lists them. */
function spreadOut(p, ms){
  if (ms.length < 2) return;
  const B = box(p);
  const widths = ms.map(mbWidth);
  const gap = (B.w - widths.reduce((a, b) => a + b, 0)) / (ms.length + 1);
  let at = B.x + gap;
  ms.forEach((m, i) => { m.x = Math.round(at + widths[i] / 2); at += widths[i] + gap; });
}

function sizeOf(size, where, say){
  if (size == null) return TEXT_SIZE.m;
  if (size === 'max') return 'max';
  if (SIZES[size]) return SIZES[size];
  const n = Number(size);
  if (Number.isFinite(n) && n >= FS_MIN && n <= FS_MAX) return Math.round(n);
  say('warning', where, `there's no size "${size}" — small, middle, big, huge or max`);
  return TEXT_SIZE.m;
}

function fontOf(font, where, say){
  if (font == null) return undefined;
  if (isStyle(font)) return font;
  say('warning', where, `there's no text style called "${font}"`);
  return undefined;
}

/** A line in a script — { who, says | thinks | shouts, font?, size? } — or null. */
function lineOf(l, where, say){
  const o = l && typeof l === 'object' ? l : {};
  const key = Object.keys(KIND).find(k => k in o);
  const text = String(key ? o[key] : '').trim();
  if (!key){ say('error', where, `a line needs "says", "thinks" or "shouts": ${JSON.stringify(l)}`); return null; }
  if (!text){ say('error', where, `${o.who || 'somebody'} ${key} nothing`); return null; }
  if (text.length > 160){ say('error', where, `“${short(text)}” is longer than 160 letters`); return null; }
  if (text.length > 70) say('warning', where, `“${short(text)}” is long for a bubble — under 70 letters reads best`);
  return { who: String(o.who ?? ''), kind: KIND[key], text, font: fontOf(o.font, where, say), size: sizeOf(o.size, where, say) };
}

/** Captions in a script: a string (a strip along the top), an object, or a list of them. */
function captionsOf(c, where, say){
  return (Array.isArray(c) ? c : c ? [c] : []).map(x => {
    const o = typeof x === 'string' ? { text: x } : (x && typeof x === 'object' ? x : {});
    const text = String(o.text ?? '').trim();
    if (!text){ say('error', where, 'a caption with nothing in it'); return null; }
    if (text.length > 200){ say('error', where, `the caption “${short(text)}” is longer than 200 letters`); return null; }
    const at = o.at ?? 'top';
    if (!['top', 'bottom', 'free'].includes(at)) say('warning', where, `a caption goes at "top", "bottom" or "free", not "${at}"`);
    const fill = CAPTION_FILLS.some(f => f.id === o.fill) ? o.fill : 'yellow';
    if (o.fill != null && fill !== o.fill) say('warning', where, `there's no caption colour "${o.fill}"`);
    return { text, at: ['top', 'bottom', 'free'].includes(at) ? at : 'top', fill, font: fontOf(o.font, where, say), size: sizeOf(o.size, where, say) };
  }).filter(Boolean);
}

/**
 * Words, measured and put in their place: as close as they'll go to just
 * above the speaker's head, but always where they'll be read after everything
 * said before them in the panel. `size` 'max' fills the panel.
 */
function addWords(p, t, size, m){
  p.words.push(t);
  if (size === 'max') t.fs = fillPanel(p, t, m);
  sizing.remeasure(p, t);
  if (isStrip(t)){ layoutCaptions(p); return; }
  const before = p.words.filter(o => !isStrip(o) && o !== t);
  placeWords(p, t, m, { ok: (x, y) => {
    const me = { ...t, x, y };
    return readingOrder([...before, me]).every((o, i) => o === (i < before.length ? before[i] : me));
  } });
}

/**
 * Writing as big as fits in its panel, with every word in one piece — above
 * the head of whoever says it, so they can still be seen; a caption strip as
 * big as it can be in its panel. Never smaller than Big.
 */
function fillPanel(p, t, m){
  if (isStrip(t)){ t.fs = TEXT_SIZE.l; return sizing.biggest(p, t); }
  const B = box(p);
  const strip = (at) => p.words.reduce((n, o) => n + (isStrip(o) && o.at === at && o !== t ? o.sh || 0 : 0), 0);
  const top = B.y + FRAME + strip('top');
  const floor = Math.min(B.y + B.h - FRAME - strip('bottom'), m ? m.y - m.h - 12 : Infinity);
  const room = { w: B.w - 30, h: floor - top - 18 };
  const long = sizing.longest(t);
  const ok = (fs) => {
    if (!sizing.whole(p, t, fs, long)) return false;
    const e = extent({ ...t, fs, ...sizing.dims(p, t, fs, long) });
    return 2 * e.rx <= room.w && 2 * e.ry <= room.h;
  };
  let lo = TEXT_SIZE.l, hi = FS_MAX;
  if (!ok(lo)) return lo;
  while (hi - lo > 1){
    const mid = (lo + hi) >> 1;
    if (ok(mid)) lo = mid; else hi = mid;
  }
  return lo;
}

/** Nobody's head under a caption strip along the top: they get a little shorter instead. */
function clearHeads(p){
  const B = box(p);
  const ceiling = B.y + FRAME + p.words.reduce((n, o) => n + (isStrip(o) && o.at === 'top' ? o.sh || 0 : 0), 0);
  for (const m of p.cast) if (m.y - m.h < ceiling + 8) m.h = Math.max(MB_MIN, Math.round(m.y - ceiling - 8));
}

/** Fill a panel: who's in it, its captions, and then what everybody says, in order. */
function fillPanelFrom(page, p, spec, where, say){
  if (spec.bg != null){
    if (PANEL_BG[spec.bg]) p.bg = spec.bg;
    else say('warning', where, `there's no background "${spec.bg}"`);
  }
  const cast = standUp(page, p, spec.cast, where, say);
  // caption strips first, so everybody can make room for them; boxes next
  const caps = captionsOf(spec.caption, where, say);
  for (const c of caps.filter(c => c.at !== 'free')){
    const t = { id: uid(), kind: 'caption', from: null, text: c.text, fs: c.size === 'max' ? TEXT_SIZE.l : c.size, fill: c.fill, at: c.at, x: 0, y: 0 };
    if (c.font) t.font = c.font;
    addWords(p, t, c.size, null);
    makeRoomForCaption(page, p, t);
    layoutCaptions(p);
  }
  clearHeads(p);
  for (const c of caps.filter(c => c.at === 'free')){
    const t = { id: uid(), kind: 'caption', from: null, text: c.text, fs: c.size === 'max' ? TEXT_SIZE.l : c.size, fill: c.fill, x: 0, y: 0 };
    if (c.font) t.font = c.font;
    addWords(p, t, c.size, null);
  }
  const lines = Array.isArray(spec.lines) ? spec.lines : spec.lines ? [spec.lines] : [];
  for (const raw of lines){
    const l = lineOf(raw, where, say);
    if (!l) continue;
    const m = cast.find(x => x.who === l.who);
    if (!m){ say('error', where, `${l.who || 'somebody'} isn't in this panel, so can't say “${short(l.text)}”`); continue; }
    const t = { id: uid(), kind: l.kind, from: m.id, text: l.text, fs: l.size === 'max' ? TEXT_SIZE.l : l.size, x: 0, y: 0 };
    if (l.font) t.font = l.font;
    addWords(p, t, l.size, m);
  }
}

function coverPage(spec, say){
  const cover = newCover();
  const p = cover.panels[0];
  const s = spec && typeof spec === 'object' ? spec : {};
  const cast = standUp(cover, p, s.cast, 'cover', say, { cover: true });
  const line = s.line ? lineOf(s.line, 'cover', say) : null;
  if (line){
    const m = cast.find(x => x.who === line.who);
    if (!m) say('error', 'cover', `${line.who || 'somebody'} isn't on the cover, so can't say “${short(line.text)}”`);
    else {
      const t = { id: uid(), kind: line.kind, from: m.id, text: line.text, fs: line.size === 'max' ? TEXT_SIZE.l : line.size, x: 0, y: 0 };
      if (line.font) t.font = line.font;
      addWords(p, t, line.size, m);
    }
  }
  return cover;
}

function storyPage(spec, where, say){
  const s = spec && typeof spec === 'object' ? spec : {};
  if (!TEMPLATE[s.layout] || s.layout === 'blank') say('error', where, `there's no layout "${s.layout}"`);
  const page = newPage(TEMPLATE[s.layout] && s.layout !== 'blank' ? s.layout : 'one');
  const panels = Array.isArray(s.panels) ? s.panels : [];
  if (panels.length > page.panels.length){
    say('error', where, `the "${s.layout}" layout has ${page.panels.length} panel${page.panels.length === 1 ? '' : 's'}, not ${panels.length}`);
  }
  page.panels.forEach((p, i) => {
    const spec = panels[i];
    if (!spec){ say('warning', `${where}, panel ${i + 1}`, 'the panel is empty'); return; }
    fillPanelFrom(page, p, spec, `${where}, panel ${i + 1}`, say);
  });
  return page;
}

// ---------------------------------------------------------------- checking

const short = (s) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > 34 ? `${t.slice(0, 32)}…` : t; };

const inner = (t) => {                     // the middle of a bubble: the part that mustn't overlap
  const { rx, ry } = bodyHalf(t);
  return { x: t.x - rx * 0.78, y: t.y - ry * 0.78, w: rx * 1.56, h: ry * 1.56 };
};
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
                          Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const face = (m) => { const w = mbWidth(m); return { x: m.x - w * 0.32, y: m.y - m.h * 0.98, w: w * 0.64, h: m.h * 0.42 }; };

/**
 * Look over a comic once it's put together, the way a person would: is
 * everything on the page, does any bubble sit on another or on somebody's
 * face, and does it read in the order the script says? Adds to `problems`.
 */
export function checkComic(book, script, problems = []){
  const say = (level, where, msg) => problems.push({ level, where, msg });
  const specs = [script?.cover, ...(Array.isArray(script?.pages) ? script.pages : [])];
  allPages(book).forEach((page, i) => {
    const where = i ? `page ${i}` : 'cover';
    page.panels.forEach((p, j) => {
      const at = i ? `${where}, panel ${j + 1}` : where;
      const B = box(p);
      const words = p.words.filter(t => !isStrip(t));
      for (const t of words){
        if (!fitsOnPage(t)) say('error', at, `“${short(t.text)}” is too big for the page`);
        const e = extent(t);
        const r = { x: t.x - e.rx, y: t.y - e.ry, w: e.rx * 2, h: e.ry * 2 };
        if (overlap(r, B) < r.w * r.h * 0.7) say('warning', at, `“${short(t.text)}” sticks well out of its panel`);
      }
      words.forEach((a, k) => words.slice(k + 1).forEach(b => {
        const A = inner(a), Bb = inner(b);
        if (overlap(A, Bb) > Math.min(A.w * A.h, Bb.w * Bb.h) * 0.04) say('error', at, `“${short(a.text)}” and “${short(b.text)}” are on top of each other`);
      }));
      for (const t of words) for (const m of p.cast){
        const f = face(m);
        if (overlap(inner(t), f) > f.w * f.h * 0.3) say('warning', at, `“${short(t.text)}” covers ${who(m.who).name}'s face`);
      }
      p.cast.forEach((a, k) => p.cast.slice(k + 1).forEach(b => {
        const A = { x: a.x - mbWidth(a) / 2, y: a.y - a.h, w: mbWidth(a), h: a.h };
        const Bm = { x: b.x - mbWidth(b) / 2, y: b.y - b.h, w: mbWidth(b), h: b.h };
        if (overlap(A, Bm) > Math.min(A.w * A.h, Bm.w * Bm.h) * 0.3) say('warning', at, `${who(a.who).name} and ${who(b.who).name} are standing on top of each other`);
      }));
      const strips = p.words.reduce((n, t) => n + (isStrip(t) ? t.sh || 0 : 0), 0);
      if (strips > B.h - 2 * FRAME + 1) say('error', at, 'the captions are taller than the panel');
    });

    // the order Read Aloud reads it in is the order the script says it
    const spec = specs[i] && typeof specs[i] === 'object' ? specs[i] : {};
    const want = [];
    if (i === 0){ if (spec.line && typeof spec.line === 'object') want.push(textOf(spec.line)); }
    else {
      for (const ps of Array.isArray(spec.panels) ? spec.panels : []){
        if (!ps || typeof ps !== 'object') continue;
        const caps = (Array.isArray(ps.caption) ? ps.caption : ps.caption ? [ps.caption] : [])
          .map(c => (typeof c === 'string' ? { text: c } : c || {}));
        const capAt = (at) => caps.filter(c => (c.at ?? 'top') === at).map(c => String(c.text ?? '').trim());
        const lines = (Array.isArray(ps.lines) ? ps.lines : ps.lines ? [ps.lines] : []).map(textOf);
        want.push(...capAt('top'), ...capAt('free'), ...lines, ...capAt('bottom'));
      }
    }
    const got = linesFor(book, i).filter(l => !l.title).map(l => l.text);
    const clean = (list) => list.filter(Boolean).map(x => x.replace(/\s+/g, ' ').trim());
    if (JSON.stringify(clean(got)) !== JSON.stringify(clean(want))){
      say('error', where, `it reads in the wrong order: ${clean(got).map(short).map(x => `“${x}”`).join(' → ')}`);
    }
  });
  return problems;
}

const textOf = (l) => String(l?.says ?? l?.thinks ?? l?.shouts ?? '').trim();

/** Every text style's id, for stream/check.js to list. */
export const STYLE_IDS = STYLES.map(s => s.id);
