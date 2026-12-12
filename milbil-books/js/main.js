// ---------- Milbil Books ----------
//
// Wires the whole thing together. Five tabs along the bottom:
//
//   ✏️ Create        start a new book, or carry on with one you're making
//   📚 Library       every finished book, on a shelf, to read — and ✏️ Edit
//   📰 Stream        a new comic every day, made by the milbils (see stream.js)
//   📮 Requests      ask the milbils for a comic of your own (see requests.js)
//   🎧 Soundtracks   books somebody has recorded themselves reading, to listen to
//
// Over the top of those there can be the editor (making a book), the studio
// (recording a soundtrack, over the editor), the reader (reading one), at most
// one sheet sliding up from the bottom, and a card.
//
// A book is a draft until you tap ✓ Done in the editor; then it goes on the
// shelf in the Library. Editing it again later doesn't take it off the shelf.

import { openStore, onLateOpen, loadBooks, putBook, removeBook, removeTrack, getTrack, trackIds, settings, loadSettings, saveSettings, storageMode } from './store.js';
import { makeCopy, copyName, readCopy, restoreSounds } from './backup.js';
import { newBook, repairBook, COVER_COLOURS } from './model.js';
import { CAST, castHTML, who } from './cast.js';
import { Editor, pickTitle } from './editor.js';
import { Reader } from './reader.js';
import { Studio } from './studio.js';
import { trackName, clock, seenIn, missingNote, Player } from './tracks.js';
import { tidyClips } from './voice.js';
import { PageView } from './view.js';
import { canSpeak, SPEEDS, say, wake } from './aloud.js';
import * as stream from './stream.js';
import { requests, addRequest, removeRequest, markSent, requestText, issueURL, newIdea,
         KINDS, KIND, ABOUT_MAX, CAST_MAX } from './requests.js';
import { $, $$, esc, Sheet, card, toast, sfx, setSound, confetti, ago, plural } from './ui.js';

const NAMES = ['Greta', 'Milly', 'Bil', 'Pip', 'Sprout', 'Nugget', 'Pickle', 'Bean', 'Tilly', 'Ro', 'Mo', 'Dot'];
const GRETA = ['chomp', 'hattie', 'petal', 'scoop', 'sunny'];

let books = [];
let sheet, editor, reader, studio;
const tunes = new Player();      // the soundtrack playing in 🎧 Soundtracks
let covers = [];               // the little cover pictures on screen, to tidy up
let warned = false;
const view = $('#view');

const byId = (id) => books.find(b => b.id === id) || null;
const any = (list) => list[Math.floor(Math.random() * list.length)];

// ================================================================== saving ===

async function save(book){
  const safe = await putBook(book);
  if (!safe && !warned){
    warned = true;
    toast("⚠️ This browser won't let Milbil Books save, so your books will go when the page is closed.", { ms: 7000 });
  }
}

// ==================================================================== tabs ===

const TABS = ['create', 'library', 'stream', 'requests', 'sounds'];

function setTab(name){
  if (!TABS.includes(name)) name = 'create';
  settings.tab = name;
  saveSettings();
  for (const b of $$('#tabbar .tab')) b.classList.toggle('on', b.dataset.tab === name);
  paint();
  window.scrollTo(0, 0);
}

function paint(){
  for (const v of covers) v.destroy();
  covers = [];
  tunes.unload();
  if (settings.tab === 'library') paintLibrary();
  else if (settings.tab === 'stream') paintStream();
  else if (settings.tab === 'requests') paintRequests();
  else if (settings.tab === 'sounds') paintSounds();
  else paintCreate();
}

/** A small, still picture of a book's cover. */
function coverInto(host, book){
  if (!host) return;
  const v = new PageView(host, { thumb: true });
  v.render(book.cover, { book });
  covers.push(v);
  return v;
}

// ----------------------------------------------------------------- create ---

function paintCreate(){
  const drafts = books.filter(b => b.status === 'draft').sort((a, b) => b.updated - a.updated);
  const done = books.filter(b => b.status === 'done').length;
  view.innerHTML = `
    <section class="hero card">
      <div class="hero-cast">${GRETA.slice(0, 3).map(id => `<span>${castHTML(id)}</span>`).join('')}</div>
      <h2>Make a book</h2>
      <p>Pull your panels to the size you want, put milbils in them, give them something to say,
        and draw whatever you like. Pages number themselves.</p>
      <button type="button" class="btn go big wide" data-act="new">✨ Start a new book</button>
    </section>
    ${drafts.length ? `<h3 class="list-h">Books you're making</h3>
      <div class="drafts">${drafts.map(b => `
        <div class="draft">
          <button type="button" class="draft-main" data-act="continue" data-id="${b.id}">
            <span class="mini-cover" data-cover-of="${b.id}"></span>
            <span class="draft-txt"><b>${esc(b.title || 'My Book')}</b>
              <small>${plural(b.pages.length, 'page')} · ${ago(b.updated)}</small></span>
            <span class="draft-go">Keep going ›</span>
          </button>
          <button type="button" class="draft-x" data-act="bin" data-id="${b.id}" aria-label="Throw this book away">🗑️</button>
        </div>`).join('')}</div>` : ''}
    <p class="foot-note">${done
      ? `${done === 1 ? 'One finished book is' : `${done} finished books are`} on the shelf in the 📚 Library. Open one and tap ✏️ Edit to change it.`
      : 'When you tap ✓ Done on a book, it goes on the shelf in the 📚 Library.'}</p>`;
  for (const b of drafts) coverInto($(`[data-cover-of="${b.id}"]`, view), b);
}

// ---------------------------------------------------------------- library ---

let justShelved = null;

function paintLibrary(){
  const done = books.filter(b => b.status === 'done')
    .sort((a, b) => (b.finished || b.updated) - (a.finished || a.updated));
  if (!done.length){
    view.innerHTML = `
      <section class="empty card">
        <div class="empty-pic">${castHTML('hattie')}</div>
        <h2>The shelf is empty</h2>
        <p>Make a book in ✏️ Create. When you tap <b>✓ Done</b>, it comes here to be read.</p>
        <button type="button" class="btn go big" data-act="new">✨ Start a new book</button>
      </section>`;
    return;
  }
  view.innerHTML = `
    <section class="lib-top">
      <h2>📚 The Library</h2>
      <p>${done.length === 1 ? 'One book' : `${done.length} books`} on the shelf. Tap one to read it.</p>
    </section>
    <div class="shelf">${done.map(b => `
      <div class="book${b.id === justShelved ? ' new' : ''}" data-id="${b.id}">
        <button type="button" class="book-open" data-act="read" data-id="${b.id}" aria-label="Read ${esc(b.title || 'My Book')}">
          <span class="book-cover" data-cover-of="${b.id}"></span>
        </button>
        <span class="book-txt"><b>${esc(b.title || 'My Book')}</b>
          <small>${b.author ? `by ${esc(b.author)} · ` : ''}${plural(b.pages.length, 'page')}</small></span>
        <span class="book-btns">
          ${canSpeak() ? `<button type="button" class="book-act" data-act="aloud" data-id="${b.id}">🔊 Read Aloud</button>` : ''}
          <button type="button" class="book-act" data-act="edit" data-id="${b.id}">✏️ Edit</button>
        </span>
      </div>`).join('')}</div>`;
  for (const b of done) coverInto($(`[data-cover-of="${b.id}"]`, view), b);
}

// ----------------------------------------------------------------- stream ---

let streamList = null;            // every comic in the Stream, once it's been fetched
const streamBooks = new Map();    // comics put together already, by date

async function paintStream(){
  if (!streamList) view.innerHTML = '<p class="finding">📰 Getting the comics…</p>';
  try { streamList = await stream.loadIndex(); }
  catch {
    if (settings.tab !== 'stream') return;
    if (!streamList){
      view.innerHTML = `
        <section class="empty card">
          <div class="empty-pic">${castHTML('sunny')}</div>
          <h2>The Stream can't be reached</h2>
          <p>The comics come over the internet. Check it's on, and try again.</p>
          <button type="button" class="btn go big" data-act="stream-again">🔄 Try again</button>
        </section>`;
      return;
    }
  }
  if (settings.tab !== 'stream') return;
  const day = stream.today();
  const out = stream.outNow(streamList, day);
  markStream(out);
  if (!out.length){
    view.innerHTML = `
      <section class="empty card">
        <div class="empty-pic">${castHTML('chomp')}</div>
        <h2>The first comic is nearly ready</h2>
        <p>A new comic comes out here every day, made by the milbils. Come back tomorrow!</p>
      </section>`;
    return;
  }
  const read = new Set(settings.streamRead);
  const isNew = (c) => (read.has(c.date) ? '' : ' unread');
  const newTag = (c) => (read.has(c.date) ? '' : '<span class="st-new">NEW</span>');
  const [top, ...rest] = out;
  view.innerHTML = `
    <section class="lib-top">
      <h2>📰 The Stream</h2>
      <p>A new comic every day, made by the milbils. Tap one to read it.</p>
    </section>
    <article class="st-today card${isNew(top)}" data-day="${top.date}">
      <button type="button" class="book-open" data-act="stream-read" data-date="${top.date}" aria-label="Read ${esc(top.title)}">
        <span class="book-cover" data-stream-cover="${top.date}"></span>${newTag(top)}
      </button>
      <div class="st-txt">
        <small class="st-day">${top.date === day ? "✨ Today's comic"
          : stream.dayName(top.date, day) === 'Yesterday' ? "Yesterday's comic" : `The newest comic · ${esc(stream.dayName(top.date, day))}`}</small>
        <b>${esc(top.title)}</b>
        <small>by ${esc(top.author || stream.AUTHOR)} · ${plural(Number(top.pages) || 0, 'page')}</small>
        <span class="st-btns">
          <button type="button" class="btn go" data-act="stream-read" data-date="${top.date}">📖 Read it</button>
          ${canSpeak() ? `<button type="button" class="btn ghost" data-act="stream-aloud" data-date="${top.date}">🔊 Read Aloud</button>` : ''}
        </span>
      </div>
    </article>
    ${rest.length ? `<h3 class="list-h">Earlier</h3>
    <div class="shelf">${rest.map(c => `
      <div class="book${isNew(c)}" data-day="${c.date}">
        <button type="button" class="book-open" data-act="stream-read" data-date="${c.date}" aria-label="Read ${esc(c.title)}">
          <span class="book-cover" data-stream-cover="${c.date}"></span>${newTag(c)}
        </button>
        <span class="book-txt"><b>${esc(c.title)}</b>
          <small>${esc(stream.dayName(c.date, day))} · ${plural(Number(c.pages) || 0, 'page')}</small></span>
        ${canSpeak() ? `<span class="book-btns"><button type="button" class="book-act" data-act="stream-aloud" data-date="${c.date}">🔊 Read Aloud</button></span>` : ''}
      </div>`).join('')}</div>` : ''}`;
  // the covers, put together from the index one at a time
  for (const c of out){
    const host = $(`[data-stream-cover="${c.date}"]`, view);
    if (!host) continue;
    let b;
    try { b = await stream.buildCover(c); } catch { continue; }
    if (!host.isConnected) return;
    coverInto(host, b);
  }
}

/** A dot on 📰 Stream when its newest comic hasn't been read yet. */
function markStream(out = stream.outNow(streamList || [])){
  const unread = !!out[0] && !settings.streamRead.includes(out[0].date);
  $('#tabbar .tab[data-tab="stream"]')?.classList.toggle('dot', unread);
  markRequests();
}

/** Look for a new comic: when the game starts, and whenever it comes back into view. */
async function checkStream(){
  try { streamList = await stream.loadIndex(); } catch { return; }
  markStream();
  if (['stream', 'requests'].includes(settings.tab) && !reader.isOpen && !editor.isOpen) paint();
}

async function openStreamComic(date, { aloud = false, linked = false } = {}){
  if (aloud) wake();                  // from the tap, so the device will let it talk
  let book = streamBooks.get(date);
  if (!book){
    try { book = await stream.loadComic(date); }
    catch (e){
      // a link sent the moment a comic was made can beat GitHub Pages to it by a minute or two
      if (linked && /^comic 404$/.test(e.message)){
        toast("📰 That comic isn't here yet. If it's only just been made, wait a minute and open the link again.", { ms: 7000 });
      } else toast("📰 That comic wouldn't open. Check the internet, and try again.");
      sfx('nope');
      return;
    }
    streamBooks.set(date, book);
  }
  if (!settings.streamRead.includes(date)){
    settings.streamRead = [...settings.streamRead, date].slice(-200);
    saveSettings();
  }
  for (const el of $$(`[data-day="${date}"]`, view)){ el.classList.remove('unread'); el.querySelector('.st-new')?.remove(); }
  markStream();
  openReader(book);
  if (aloud) reader.startReading();
}

/**
 * A link straight to one of the Stream's comics, …/milbil-books/?comic=2026-12-13,
 * the kind that gets sent when a comic is made. It opens that comic whatever
 * its day. The address is tidied straight after, so the game doesn't open the
 * comic again every time it's reloaded.
 */
function linkedComic(){
  let date;
  try {
    const u = new URL(location.href);
    date = u.searchParams.get('comic');
    if (date === null) return null;
    u.searchParams.delete('comic');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch { return null; }
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

/** ✏️ Make my own copy: a comic from the Stream, as a book of your own to change. */
async function makeOwnCopy(src){
  const b = stream.ownCopy(src);
  books.push(b);
  await save(b);
  openEditor(b, 'create');
  toast(`✏️ Your own copy of “${esc(b.title)}”. Change anything you like — it's yours now.`, { ms: 5000 });
}

// --------------------------------------------------------------- requests ---
//
// Asking the milbils for a comic. What's half-written sits in `draft` so it
// survives a wander off to another tab, and goes into the list below it when
// 📮 Ask the milbils is tapped.

const ISSUES = 'https://github.com/dtalic2/gretas-space/issues';
const draft = { about: '', cast: [], kind: '' };

/**
 * The Stream's comic for a request, as soon as it's made — even when its day
 * in the Stream is tomorrow: it's the one she asked for, so she needn't wait.
 */
function comicFor(r){
  if (!streamList || !r.id) return null;
  return streamList.find(c => c.request === r.id) || null;
}

function paintRequests(){
  const mine = requests();
  view.innerHTML = `
    <section class="hero card">
      <div class="hero-cast">${['chomp', 'petal', 'sunny'].map(id => `<span>${castHTML(id)}</span>`).join('')}</div>
      <h2>Ask for a comic</h2>
      <p>Tell the milbils what you'd like a comic about, and they'll make it and put it in the
        📰 Stream.</p>
    </section>

    <section class="card ask-form">
      <label class="field"><span>What should the comic be about?</span>
        <span class="set-row">
          <textarea class="in ask-about" id="askAbout" rows="2" maxlength="${ABOUT_MAX}" spellcheck="false"
            placeholder="Chomp and a massive water slide">${esc(draft.about)}</textarea>
          <button type="button" class="btn ghost dice" data-act="ask-dice" aria-label="Think of something for me">🎲</button>
        </span></label>

      <div class="field"><span>Who's in it? <small>up to ${CAST_MAX} — or leave it to the milbils</small></span>
        <div class="star-row">${CAST.map(c => `
          <button type="button" class="star${draft.cast.includes(c.id) ? ' on' : ''}" data-pick="${c.id}"
            aria-pressed="${draft.cast.includes(c.id)}" aria-label="${esc(c.name)}">${castHTML(c.id)}</button>`).join('')}</div></div>

      <div class="field"><span>What sort of story? <small>leave it if you don't mind</small></span>
        <div class="kinds">${KINDS.map(k => `
          <button type="button" class="chip${draft.kind === k.id ? ' on' : ''}" data-kind="${k.id}"
            aria-pressed="${draft.kind === k.id}">${k.icon} ${esc(k.name)}</button>`).join('')}</div></div>

      <button type="button" class="btn go big wide" data-act="ask-send">📮 Ask the milbils</button>
    </section>

    ${mine.length ? `<h3 class="list-h">What you've asked for</h3>
    <div class="asks">${mine.map(r => askHTML(r)).join('')}</div>` : `
    <section class="empty card">
      <div class="empty-pic">${castHTML('hattie')}</div>
      <h2>Nothing asked for yet</h2>
      <p>Ask for anything you like — the sillier the better. Everything you ask for waits here
        until it turns up in the 📰 Stream.</p>
    </section>`}

    <p class="foot-note">The milbils can't see this tablet by themselves, so a grown-up passes each request
      on. When a comic gets made from one, it says ✅ Made! here straight away, and you can read it.
      <br><small>Grown-ups: <b>📮 Post on GitHub</b> puts a request on GitHub, all written out, for you to
      submit. The milbils look there every night and make it, so it's ready by the next morning, with a link
      to it on the GitHub page. <b>📤 Send it</b> gives you the same words to pass on any other way.
      Requests on GitHub are all at <a href="${ISSUES}" target="_blank" rel="noopener">github.com/dtalic2/gretas-space/issues</a>.</small></p>`;

  const box = $('#askAbout', view);
  box?.addEventListener('input', () => { draft.about = box.value; });
}

function askHTML(r){
  const comic = comicFor(r);
  const k = KIND[r.kind];
  return `
    <article class="ask card${comic ? ' done' : ''}">
      <div class="ask-top">
        <span class="ask-state${comic ? ' ok' : ''}">${comic ? '✅ Made!' : r.sent ? '📮 Asked for' : '✏️ Not sent yet'}</span>
        <small>${esc(r.id)} · ${ago(r.made)}</small>
      </div>
      <p class="ask-what">${esc(r.about)}</p>
      ${r.cast.length || k ? `<p class="ask-bits">
        ${r.cast.map(id => `<span class="ask-who" title="${esc(who(id).name)}">${castHTML(id)}</span>`).join('')}
        ${k ? `<span class="ask-kind">${k.icon} ${esc(k.name)}</span>` : ''}</p>` : ''}
      <div class="ask-btns">
        ${comic
          ? `<button type="button" class="btn sm go" data-act="stream-read" data-date="${comic.date}">📖 Read “${esc(comic.title)}”</button>`
          : `<button type="button" class="btn sm go" data-act="ask-share" data-ask="${r.id}">📤 Send it</button>
             <a class="btn sm ghost" data-act="ask-github" data-ask="${r.id}" target="_blank" rel="noopener"
               href="${esc(issueURL(r, { name: settings.name, names: (i) => who(i).name }))}"
               title="For grown-ups: post it on GitHub, where the milbils look every night">📮 Post on GitHub</a>`}
        <button type="button" class="btn sm ghost ask-x" data-act="ask-bin" data-ask="${r.id}" aria-label="Throw this request away">🗑️</button>
      </div>
    </article>`;
}

/** Tap a milbil to put them in it, tap again to take them out. */
function pickCast(btn){
  const id = btn.dataset.pick;
  const had = draft.cast.includes(id);
  if (!had && draft.cast.length >= CAST_MAX){
    toast(`👾 ${CAST_MAX} milbils is plenty for one comic. Tap one of them again to swap.`);
    sfx('nope');
    return;
  }
  draft.cast = had ? draft.cast.filter(x => x !== id) : [...draft.cast, id];
  btn.classList.toggle('on', !had);
  btn.setAttribute('aria-pressed', String(!had));
  sfx('pick');
}

/** One sort of story at a time; tapping the one that's on turns it off again. */
function pickKind(btn){
  const id = btn.dataset.kind;
  draft.kind = draft.kind === id ? '' : id;
  for (const c of $$('[data-kind]', view)){
    const on = c.dataset.kind === draft.kind;
    c.classList.toggle('on', on);
    c.setAttribute('aria-pressed', String(on));
  }
  sfx('pick');
}

function askDice(){
  const box = $('#askAbout', view);
  if (!box) return;
  draft.about = newIdea(draft.about);
  box.value = draft.about;
  sfx('pick');
}

async function askSend(){
  const about = (draft.about || '').trim();
  if (!about){
    const box = $('#askAbout', view);
    box?.focus();
    toast('✏️ Say what the comic should be about first — or tap 🎲 for an idea.');
    sfx('nope');
    return;
  }
  const r = addRequest({ about, cast: draft.cast, kind: draft.kind });
  if (!r) return;
  draft.about = ''; draft.cast = []; draft.kind = '';
  sfx('cheer');
  confetti(40);
  paint();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast(`📮 Asked for! Your request is ${r.id}.`, { ms: 3200 });
  shareRequest(r.id);
}

/** Pass a request on: the tablet's own share, or the clipboard, or by hand. */
async function shareRequest(id){
  const r = requests().find(x => x.id === id);
  if (!r) return;
  const text = requestText(r, { name: settings.name, names: (i) => who(i).name });
  const title = 'A comic request for Milbil Books';
  if (navigator.share){
    try { await navigator.share({ title, text }); markSent(id); paint(); sfx('pop'); return; }
    catch (e){ if (e?.name === 'AbortError') return; }     // they changed their mind
  }
  try {
    await navigator.clipboard.writeText(text);
    markSent(id);
    paint();
    sfx('pop');
    toast('📋 Copied! Paste it wherever the milbils will see it.', { ms: 4000 });
    return;
  } catch {}
  askByHand(r, text);
}

/** Nothing would send it, so put the words up to be copied by hand. */
function askByHand(r, text){
  card(`<h3>📤 Send your request</h3>
    <p class="ask-note">This tablet won't pass it on by itself. Copy these words and send them
      however you like — or a grown-up can put them on GitHub.</p>
    <pre class="ask-text">${esc(text)}</pre>`,
    [{ label: 'Done', cls: 'go', value: 'ok' }],
    { cls: 'ask-card', onOpen: (wrap) => {
      const pre = $('.ask-text', wrap);
      const sel = () => {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const s = getSelection();
        s.removeAllRanges(); s.addRange(range);
      };
      pre.addEventListener('click', sel);
      sel();
    } }).then(() => { markSent(r.id); paint(); });
}

async function binRequest(id){
  const r = requests().find(x => x.id === id);
  if (!r) return;
  const yes = await card(`<h3>Throw this request away?</h3>
    <p class="ask-note">“${esc(r.about)}”</p>`,
    [{ label: 'Keep it', cls: 'ghost', value: null }, { label: 'Throw it away', cls: 'danger', value: 'yes' }]);
  if (yes !== 'yes') return;
  removeRequest(id);
  sfx('bin');
  paint();
}

/** A dot on 📮 Requests when something you asked for has turned up. */
function markRequests(){
  const made = requests().some(r => {
    const c = comicFor(r);
    return c && !settings.streamRead.includes(c.date);
  });
  $('#tabbar .tab[data-tab="requests"]')?.classList.toggle('dot', made);
}

// ------------------------------------------------------------ soundtracks ---

function paintSounds(){
  const list = books.filter(b => b.track).sort((a, b) => (b.track.at || 0) - (a.track.at || 0));
  if (!list.length){
    view.innerHTML = `
      <section class="empty card">
        <div class="empty-pic">${castHTML('petal')}</div>
        <h2>No soundtracks yet</h2>
        <p>A soundtrack is somebody reading one of your books out loud, to listen to when there isn't time
          to read. Open a book to change it, tap <b>🎙️ Soundtrack</b> at the top, and then <b>🔴 Record</b>.</p>
      </section>`;
    return;
  }
  view.innerHTML = `
    <section class="lib-top">
      <h2>🎧 Soundtracks</h2>
      <p>Books being read out loud, for when there isn't time to read. 📖 Read along turns the pages too.</p>
    </section>
    <div class="tracks">${list.map(b => `
      <div class="trk" data-id="${b.id}">
        <button type="button" class="trk-cover" data-act="along" data-id="${b.id}" aria-label="Read along with ${esc(trackName(b))}">
          <span data-cover-of="${b.id}"></span></button>
        <div class="trk-main">
          <b>${esc(trackName(b))}</b>
          <small>${b.author ? `by ${esc(b.author)} · ` : ''}<span class="trk-time">${clock(b.track.secs)}</span></small>
          <span class="trk-bar" aria-hidden="true"><i></i></span>
          <span class="trk-note"${missingNote(b) ? '' : ' hidden'}>📄 ${esc(missingNote(b))}</span>
          <span class="trk-btns">
            <button type="button" class="btn go trk-play" data-act="play" data-id="${b.id}">▶️ Listen</button>
            <button type="button" class="btn ghost" data-act="along" data-id="${b.id}">📖 Read along</button>
            <button type="button" class="btn ghost trk-rec${missingNote(b) ? ' due' : ''}" data-act="rerecord" data-id="${b.id}">🔴 New recording</button>
          </span>
        </div>
      </div>`).join('')}</div>`;
  for (const b of list) coverInto($(`[data-cover-of="${b.id}"]`, view), b);
  // the newest is the one most likely to be played: have it ready for the first tap
  tunes.load(list[0].id);
  // A soundtrack from before the game kept count of its pages: find out which
  // it has, so it can say if the book has more now.
  (async () => {
    for (const b of list.filter(x => !Array.isArray(x.track.seen))){
      const t = await getTrack(b.id).catch(() => null);
      if (!t || !b.track) continue;
      b.track.seen = seenIn(t);
      await save(b);
      const row = $(`.trk[data-id="${b.id}"]`, view), note = missingNote(b);
      if (!row || !note) continue;
      const el = row.querySelector('.trk-note');
      el.textContent = `📄 ${note}`;
      el.hidden = false;
      row.querySelector('.trk-rec')?.classList.add('due');
    }
  })();
  // tidy away any that have lost their sound (a browser that cleared its storage, say)
  trackIds().then(ids => {
    const lost = list.filter(b => !ids.has(b.id));
    if (!lost.length || settings.tab !== 'sounds') return;
    for (const b of lost){ delete b.track; save(b); }
    paint();
  });
}

/** Show one soundtrack in the list as playing, or not, `t` seconds in. */
function paintTune(id, t, on){
  const r = $(`.trk[data-id="${id}"]`, view);
  const secs = byId(id)?.track?.secs || 0;
  if (!r) return;
  r.classList.toggle('on', on);
  r.querySelector('.trk-time').textContent = on || t ? `${clock(t)} / ${clock(secs)}` : clock(secs);
  r.querySelector('.trk-bar i').style.transform = `scaleX(${Math.min(1, t / secs || 0).toFixed(4)})`;
  r.querySelector('.trk-play').textContent = on ? '⏸ Pause' : t ? '▶️ Carry on' : '▶️ Listen';
}

/** ▶️ / ⏸ on one soundtrack in the list. */
async function playTune(book){
  if (tunes.track?.id === book.id && tunes.playing){ tunes.pause(); return; }
  tunes.unlock();                             // from the tap, before anything is waited for
  const was = tunes.track?.id;
  if (was && was !== book.id) paintTune(was, 0, false);
  const track = await tunes.load(book.id);
  if (!track){ toast("Couldn't find that soundtrack."); sfx('nope'); return; }
  tunes.on.time = (t) => paintTune(book.id, t, true);
  tunes.on.stop = () => paintTune(book.id, tunes.time, false);
  tunes.on.end = () => paintTune(book.id, 0, false);
  try { await tunes.play(); paintTune(book.id, tunes.time, true); }
  catch { toast("It wouldn't start. Tap ▶️ again."); }
}

view.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const book = byId(b.dataset.id);
  switch (b.dataset.act){
    case 'new': newBookCard(); break;
    case 'continue': if (book) openEditor(book, 'create'); break;
    case 'read': if (book) openReader(book); break;
    case 'aloud': if (book){ openReader(book); reader.startReading(); } break;
    case 'edit': if (book) openEditor(book, 'library'); break;
    case 'bin': if (book) binBook(book); break;
    case 'play': if (book?.track) playTune(book); break;
    case 'along': if (book?.track){ openReader(book); reader.listen(); } break;
    case 'rerecord': if (book){ tunes.pause(); sheet.close(); studio.open(book); } break;
    case 'stream-read': openStreamComic(b.dataset.date); break;
    case 'stream-aloud': openStreamComic(b.dataset.date, { aloud: true }); break;
    case 'stream-again': paint(); break;
    case 'ask-dice': askDice(); break;
    case 'ask-send': askSend(); break;
    case 'ask-share': shareRequest(b.dataset.ask); break;
    // the link opens GitHub by itself; this just remembers it's been sent
    case 'ask-github': markSent(b.dataset.ask); setTimeout(() => { if (settings.tab === 'requests') paint(); }, 400); break;
    case 'ask-bin': binRequest(b.dataset.ask); break;
  }
});

view.addEventListener('click', (e) => {
  const star = e.target.closest('[data-pick]'), kind = e.target.closest('[data-kind]');
  if (star) pickCast(star);
  else if (kind) pickKind(kind);
});

// =============================================================== new book ===

async function newBookCard(){
  let title = '';
  let author = settings.name;
  let color = any(COVER_COLOURS);
  let star = any(GRETA);
  let preview = null;
  let cover = newBook({ star }).cover;      // made again only when the star changes
  const draw = () => preview?.render(cover, { book: { title: title || 'My Book', author, color } });

  const html = `
    <div class="nb">
      <div class="nb-cover" id="nbCover"></div>
      <div class="nb-fields">
        <h3>✨ A new book</h3>
        <label class="field"><span>What's it called?</span><span class="set-row">
          <input class="in" id="nbTitle" maxlength="60" placeholder="My Book" autocomplete="off" spellcheck="false">
          <button type="button" class="btn ghost dice" data-dice aria-label="Think of a title for me">🎲</button></span></label>
        <label class="field"><span>Made by</span>
          <input class="in" id="nbAuthor" maxlength="30" value="${esc(author)}" placeholder="Your name" autocomplete="off" spellcheck="false"></label>
      </div>
    </div>
    <div class="field"><span>Cover colour</span><div class="swatches">${COVER_COLOURS.map(c =>
      `<button type="button" class="sw big${c === color ? ' on' : ''}" data-colour="${c}" style="--c:${c}" aria-label="Cover colour"></button>`).join('')}</div></div>
    <div class="field"><span>Who's on the cover?</span><div class="star-row">${CAST.map(c =>
      `<button type="button" class="star${c.id === star ? ' on' : ''}" data-star="${c.id}" aria-label="${esc(c.name)}">${castHTML(c.id)}</button>`).join('')}</div></div>`;

  const out = await card(html, [
    { label: 'Not now', cls: 'ghost', value: null },
    { label: 'Start making →', cls: 'go', value: 'go' },
  ], {
    cls: 'new-card',
    onOpen: (wrap) => {
      preview = new PageView($('#nbCover', wrap), { thumb: true });
      draw();
      const t = $('#nbTitle', wrap), a = $('#nbAuthor', wrap);
      t.addEventListener('input', () => { title = t.value; draw(); });
      a.addEventListener('input', () => { author = a.value; draw(); });
      wrap.addEventListener('click', (e) => {
        const c = e.target.closest('[data-colour]'), s = e.target.closest('[data-star]'), d = e.target.closest('[data-dice]');
        if (c){ color = c.dataset.colour; $$('[data-colour]', wrap).forEach(x => x.classList.toggle('on', x === c)); sfx('pick'); draw(); }
        if (s){ star = s.dataset.star; cover = newBook({ star }).cover; $$('[data-star]', wrap).forEach(x => x.classList.toggle('on', x === s)); sfx('pick'); draw(); }
        if (d){ title = pickTitle(title); t.value = title; sfx('pick'); draw(); }
      });
      // On a computer the keyboard is ready; on a phone, don't throw it up over the cover.
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => t.focus(), 60);
    },
  });
  preview?.destroy();
  if (out !== 'go') return;

  const book = newBook({ title: title.trim(), author: author.trim(), color, star });
  books.push(book);
  if (book.author && !settings.name){ settings.name = book.author; saveSettings(); }
  await save(book);
  openEditor(book, 'create');
}

// ================================================================= editing ===

function openEditor(book, from){
  if (reader.isOpen) reader.close();
  tunes.pause();
  sheet.close();
  settings.open = book.id;
  settings.openFrom = from;
  settings.openPage = null;
  saveSettings();
  editor.open(book, { from });
  sfx('open');
}

function leaveEditor(){
  const from = editor.from;
  const book = editor.close();
  settings.open = null;
  saveSettings();
  tidy();
  return { book, from };
}

/** Clear away voice recordings no bubble uses any more (see voice.js), when nothing else is going on. */
function tidy(){
  setTimeout(() => { tidyClips(books).catch(() => {}); }, 3000);
}

/** ‹ in the editor: back to wherever the book was opened from. */
function back(){
  const { book, from } = leaveEditor();
  setTab(from === 'library' && book?.status === 'done' ? 'library' : 'create');
}

/** ✓ Done: check the title, then off it goes to the Library. */
async function done(book){
  editor.flush();
  const first = book.status !== 'done';
  const was = { title: book.title, author: book.author };
  let title = book.title;
  let author = book.author || settings.name;
  let preview = null;
  const draw = () => preview?.render(book.cover, { book: { ...book, title: title || 'My Book', author } });

  const html = `
    <div class="nb">
      <div class="nb-cover" id="finCover"></div>
      <div class="nb-fields">
        <h3>${first ? '📚 Finished?' : '📚 All done?'}</h3>
        <p class="muted">${first
          ? 'Your book goes on the shelf in the Library. You can always change it later with ✏️ Edit.'
          : 'Your changes are saved, and the book goes back on the shelf.'}</p>
      </div>
    </div>
    <label class="field"><span>Title</span><span class="set-row">
      <input class="in" id="finTitle" maxlength="60" value="${esc(title)}" placeholder="My Book" autocomplete="off" spellcheck="false">
      <button type="button" class="btn ghost dice" data-dice aria-label="Think of a title for me">🎲</button></span></label>
    <label class="field"><span>Made by</span>
      <input class="in" id="finAuthor" maxlength="30" value="${esc(author)}" placeholder="Your name" autocomplete="off" spellcheck="false"></label>`;

  const out = await card(html, [
    { label: 'Keep making', cls: 'ghost', value: null },
    { label: first ? 'Put it in the Library →' : 'Back on the shelf →', cls: 'go', value: 'go' },
  ], {
    cls: 'fin-card',
    onOpen: (wrap) => {
      preview = new PageView($('#finCover', wrap), { thumb: true });
      draw();
      const t = $('#finTitle', wrap), a = $('#finAuthor', wrap);
      t.addEventListener('input', () => { title = t.value; draw(); });
      a.addEventListener('input', () => { author = a.value; draw(); });
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('[data-dice]')){ title = pickTitle(title); t.value = title; sfx('pick'); draw(); }
      });
    },
  });
  preview?.destroy();
  if (out !== 'go'){
    // Keep making — but keep any name typed in, too.
    if (title.trim() !== was.title || author.trim() !== was.author){
      book.title = title.trim(); book.author = author.trim();
      editor.renderTop(); editor.renderPage(); editor.markDirty(book.cover.id); editor.renderStrip(); editor.flush();
    }
    return;
  }

  book.author = author.trim();
  // A book on the shelf has a name, even if nobody thought of one.
  book.title = title.trim() || (book.author ? `${book.author}'s Book` : 'My Book');
  if (book.author && !settings.name) settings.name = book.author;
  book.status = 'done';
  if (first) book.finished = Date.now();
  book.updated = Date.now();
  await save(book);
  leaveEditor();
  justShelved = book.id;
  setTab('library');
  flyOntoShelf(book, first);
}

/** The cover flies from the middle of the screen onto its place on the shelf. */
function flyOntoShelf(book, first){
  const slot = $(`.book[data-id="${book.id}"] .book-cover`, view);
  sfx('whoosh');
  if (first){ sfx('cheer'); setTimeout(() => confetti(), 450); }
  if (!slot) return;
  slot.style.visibility = 'hidden';
  slot.scrollIntoView({ block: 'nearest' });
  const to = slot.getBoundingClientRect();
  const W = Math.min(230, innerWidth * 0.55);
  const fly = document.createElement('div');
  fly.className = 'flyer';
  fly.style.cssText = `left:${(innerWidth - W) / 2}px;top:${Math.max(70, innerHeight * 0.18)}px;width:${W}px`;
  document.body.appendChild(fly);
  const v = new PageView(fly, { thumb: true });
  v.render(book.cover, { book });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const from = fly.getBoundingClientRect();
    fly.classList.add('go');
    fly.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}) rotate(360deg)`;
  }));
  setTimeout(() => {
    v.destroy();
    fly.remove();
    slot.style.visibility = '';
    slot.closest('.book')?.classList.add('landed');
    toast(first ? `📚 <b>${esc(book.title || 'Your book')}</b> is in the Library!` : '📚 Back on the shelf.');
  }, 950);
}

// ================================================================= reading ===

function openReader(book, at = 0){
  sheet.close();
  tunes.pause();
  reader.open(book, at);
  sfx('open');
}

async function binBook(book){
  const ok = await card(`
    <h3>🗑️ Throw away “${esc(book.title || 'My Book')}”?</h3>
    <p>The whole book goes, every page of it${book.track ? ', and its soundtrack' : ''}. This can't be undone.</p>`,
  [{ label: 'Keep it', cls: 'ghost', value: null }, { label: 'Throw it away', cls: 'danger', value: 'bin' }]);
  if (ok !== 'bin') return;
  await removeBook(book.id);
  await removeTrack(book.id);           // its soundtrack goes with it
  books = books.filter(b => b !== book);
  tidy();                               // and, a day later, the voices on its bubbles
  if (reader.isOpen) reader.close();
  paint();
  sfx('bin');
  toast('Book thrown away.');
}

// ================================================================== extras ===

function helpSheet(){
  sheet.show({
    key: 'help', icon: '❓', title: 'How Milbil Books works',
    render: () => `<ul class="help">
      <li><b>✨ Start a new book</b> in Create. Give it a name, a colour and somebody on the cover.</li>
      <li><b>🔲 Panels</b> are the boxes on a page. Tap one and drag the blue dots on its corners to make it
        bigger or smaller, or drag the middle to move it. Panels never overlap.</li>
      <li><b>👾 Milbils</b> go in panels. Tap <b>Add a milbil</b> in an empty panel. If a panel is too small for
        everybody in it, it grows to fit.</li>
      <li><b>💬 Words</b>: tap a milbil, then <b>Talk</b>, and type. Bubbles can talk, think or shout, and the
        tail follows whoever is talking.</li>
      <li><b>✏️ Draw</b> anywhere on the page. Tap the colour button for every colour, the glow pen, and
        drawing <b>behind</b> the milbils for skies and grass. The slider makes the line thicker.</li>
      <li><b>🧽 Rubber</b> rubs out drawing, and only drawing.</li>
      <li><b>↩️ Undo</b> takes back anything. Pages number themselves.</li>
      <li><b>📜 Caption</b>: words with nobody talking, like a storyteller — "Once upon a time…". Pick a
        panel and put it in a strip along the top, along the bottom, or in a box you can move anywhere.</li>
      <li><b>Bigger or smaller words</b>: tap a bubble or caption, then drag its pink dot, or tap ➕ and ➖.
        Words can be as big as you like — as big as the whole page. (A caption strip can be as big as its panel.)</li>
      <li><b>🎙️ Your own voice on a bubble</b>: when you type what somebody says (or a caption), tap
        <b>🔴 Record</b> in the Voice row and say it. The bubble gets a 🔊 to tap, and Read Aloud plays your
        voice instead of its own. You don't even have to type anything — a bubble can be all voice.</li>
      <li><b>🔊 Sound</b> puts a sound button anywhere on a page: record a roar, a splash, a song — anything —
        and tap the button to hear it. Drag it wherever you like.</li>
      <li><b>Text style</b>: when you type words or a caption, pick how they're written — Comic, Bubbly,
        Marker, Fancy, Swirly, Blocky, Storybook, Spooky or Pixel. The next ones start in the style you picked
        last. The title has a style of its own: tap the title on the cover.</li>
      <li><b>⚙️ Settings</b> (in the row above the tools) shows everything in a panel — milbils and what they
        say, captions, and the drawing — and copies or moves the ones you tick into another panel, on this
        page or any other.</li>
      <li><b>💾 Keep your books safe</b>: ⚙️ Settings → <b>Save a copy</b> puts every book in a file.
        If the browser ever loses them, <b>📂 Bring books back</b> from that file — on this device or another.</li>
      <li><b>✓ Done</b> puts your book in the 📚 Library. Open it there and tap <b>✏️ Edit</b> at the bottom to
        change it whenever you like.</li>
      <li><b>📰 Stream</b>: a new comic every day, made by the milbils — a dot on the tab means there's one you
        haven't read. Read it, have it read to you, or tap <b>✏️ Make my own copy</b> to change it into a book
        of your own.</li>
      <li><b>📮 Requests</b>: ask the milbils for a comic of your own — "Chomp and a massive water slide" —
        and say who's in it and what sort of story it is. 🎲 thinks of something if you're stuck. A grown-up
        passes the request on with <b>📮 Post on GitHub</b> or <b>📤 Send it</b>; when a comic gets made from
        it, the request says <b>✅ Made!</b> and opens it, straight away, even before its day in the Stream.</li>
      <li><b>🔊 Read Aloud</b> reads your book to you: the captions and the words in every bubble, each
        milbil in their own voice, turning the pages as it goes. It's under every book on the shelf, and at
        the bottom of a book you're reading.</li>
      <li><b>🎙️ Soundtrack</b> (at the top while you're changing a book) records <i>you</i> reading it out loud.
        Turn the pages as you read. It's called after the book — a book called Chomp has the Chomp Soundtrack
        — and it's in <b>🎧 Soundtracks</b> to listen to whenever there isn't time to read, with the pages
        turning by themselves if you tap <b>📖 Read along</b>. Added pages since? <b>🔴 Record a new one</b>
        (in the studio, or <b>New recording</b> in 🎧 Soundtracks) replaces it — the game says which pages the
        old one is missing, ✕ Cancel keeps the old one, and Undo brings it back.</li>
    </ul>`,
  });
}

function settingsSheet(){
  const where = { idb: 'in this browser', local: 'in this browser (the small store)', memory: 'nowhere — this browser will not let it save' }[storageMode()];
  sheet.show({
    key: 'set', icon: '⚙️', title: 'Settings',
    render: () => `
      <label class="field"><span>Your name <small>(it goes on your covers)</small></span><span class="set-row">
        <input class="in" data-role="name" maxlength="30" value="${esc(settings.name)}" placeholder="Your name" autocomplete="off" spellcheck="false">
        <button type="button" class="btn ghost dice" data-act="dice" aria-label="Pick a name for me">🎲</button></span></label>
      ${canSpeak() ? `<div class="field"><span>🔊 Read Aloud speed</span><div class="opts3">${SPEEDS.map(sp =>
        `<button type="button" class="opt2${settings.readSpeed === sp.id ? ' on' : ''}" data-act="speed" data-id="${sp.id}"><i>${sp.icon}</i><b>${sp.name}</b></button>`).join('')}
        </div><button type="button" class="btn ghost sm try" data-act="try">▶️ Try it</button></div>` : ''}
      <div class="field"><span>Sound</span><div class="opts2">
        <button type="button" class="opt2${settings.sound ? ' on' : ''}" data-act="sound" data-id="on"><i>🔊</i><b>On</b></button>
        <button type="button" class="opt2${!settings.sound ? ' on' : ''}" data-act="sound" data-id="off"><i>🔇</i><b>Off</b></button>
      </div></div>
      <div class="field"><span>💾 Keep your books safe</span>
        <p class="sheet-note copy-note">Your books are kept by this browser, on this device. A browser can throw them away —
          Safari does if the game isn't opened for a week, and everything made in a Private tab goes when the tab closes.
          A copy in a file can always bring them back, here or on another device.</p>
        <div class="set-btns">
          <button type="button" class="btn go" data-act="copy"${books.length ? '' : ' disabled'}>💾 Save a copy</button>
          <button type="button" class="btn ghost" data-act="bring">📂 Bring books back</button>
        </div>
        <input type="file" class="copy-file" data-role="copy-file" accept=".json,application/json" tabindex="-1" aria-hidden="true">
        ${settings.savedCopy ? `<p class="sheet-note">Last copy saved ${ago(settings.savedCopy)}.</p>` : ''}</div>
      <p class="sheet-note">${plural(books.length, 'book')}, saved ${where}. Books stay on this device — they aren't sent anywhere.</p>`,
    onInput: (el) => { if (el.dataset.role === 'name'){ settings.name = el.value.slice(0, 30); saveSettings(); } },
    onChange: (el) => {
      if (el.dataset.role === 'copy-file' && el.files?.[0]){ const f = el.files[0]; el.value = ''; bringBack(f); }
    },
    onAct: (act, id) => {
      if (act === 'copy'){ saveCopy(); return; }
      if (act === 'bring'){ sheet.body.querySelector('[data-role="copy-file"]')?.click(); return; }
      if (act === 'sound'){ settings.sound = id === 'on'; setSound(settings.sound); saveSettings(); sheet.render(); sfx('pick'); }
      if (act === 'dice'){ settings.name = any(NAMES); saveSettings(); sheet.render(); sfx('pick'); }
      if (act === 'speed'){ settings.readSpeed = id; saveSettings(); sheet.render(); sfx('pick'); }
      if (act === 'try'){ wake(); say({ who: 'chomp', kind: 'say', text: "I'm going to read you a story!" }); }
    },
  });
}

/** 💾 Save a copy: every book, with its sounds, as a file to keep. */
async function saveCopy(){
  if (!books.length){ toast('There are no books to save yet.'); sfx('nope'); return; }
  let blob;
  try { blob = await makeCopy(books); }
  catch { toast("Sorry — the copy couldn't be made."); sfx('nope'); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = copyName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  settings.savedCopy = Date.now();
  saveSettings();
  if (sheet.open && sheet.cur?.key === 'set') sheet.render();
  sfx('pick');
  toast(`💾 ${plural(books.length, 'book')} saved in “${esc(copyName())}”. Keep it somewhere safe, like Files.`, { ms: 6000 });
}

/** 📂 Bring books back from a copy: every book in it that isn't here, or is newer than the one here. */
async function bringBack(file){
  let data;
  try { data = await readCopy(file); }
  catch {
    card(`<h3>📂 That isn't a copy of your books</h3>
      <p>Pick a file made with <b>💾 Save a copy</b> — it's called something like “Milbil Books ${new Date().getFullYear()}-….json”.</p>`,
    [{ label: 'OK', cls: 'go' }]);
    sfx('nope');
    return;
  }
  await restoreSounds(data);
  let added = 0, updated = 0, same = 0;
  for (const raw of data.books){
    const b = repairBook(raw);
    if (!b) continue;
    const had = byId(b.id);
    if (had && (Number(had.updated) || 0) >= (Number(b.updated) || 0)){ same++; continue; }
    if (had) books = books.filter(x => x !== had);
    books.push(b);
    await save(b);
    if (had) updated++; else added++;
  }
  sheet.close();
  paint();
  sfx(added || updated ? 'cheer' : 'pick');
  toast(added || updated
    ? `📂 ${[added && `${plural(added, 'book')} brought back`, updated && `${plural(updated, 'book')} brought up to date`].filter(Boolean).join(', ')}!`
    : same === 1 ? 'That book is here already.' : `Those ${same} books are all here already.`, { ms: 5000 });
  if (added || updated) setTimeout(() => confetti(), 200);
}

function welcome(){
  const w = $('#welcome');
  w.hidden = false;
  $('#welcomeCast').innerHTML = GRETA.map(id => `<span>${castHTML(id)}</span>`).join('');
  const input = $('#nameInput');
  input.value = settings.name;
  $('#nameDice').addEventListener('click', () => { input.value = any(NAMES); sfx('pick'); });
  const go = () => {
    settings.name = input.value.trim().slice(0, 30);
    settings.welcomed = true;
    saveSettings();
    w.hidden = true;
    sfx('open');
    paint();
  };
  $('#startBtn').addEventListener('click', go);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
}

// ==================================================================== boot ===

async function boot(){
  loadSettings();
  setSound(settings.sound);
  sheet = new Sheet($('#sheet'));
  // The studio opens over the editor (🎙️ Soundtrack) or straight from 🎧
  // Soundtracks (🔴 New recording); whichever it was, that's brought up to date after.
  const afterStudio = () => { if (editor.isOpen) editor.renderTop(); else paint(); };
  studio = new Studio($('#studio'), { save, close: afterStudio, changed: afterStudio });
  editor = new Editor($('#editor'), sheet, { save, back, done, studio: (book) => { sheet.close(); studio.open(book); } });
  reader = new Reader($('#reader'), {
    close: () => reader.close(),
    edit: (book) => (book.stream ? makeOwnCopy(book) : openEditor(book, 'library')),
    bin: (book) => { if (!book.stream) binBook(book); },
  });

  $('#brandCast').innerHTML = castHTML('chomp');
  $('#helpBtn').addEventListener('click', helpSheet);
  $('#setBtn').addEventListener('click', settingsSheet);
  for (const b of $$('#tabbar .tab')) b.addEventListener('click', () => { sfx('tap'); setTab(b.dataset.tab); });

  // Usually a moment; Safari can take a while to open its database.
  view.innerHTML = '<p class="finding">📚 Finding your books…</p>';
  // If the database opens only after the game stopped waiting for it, its
  // books are added to whatever is on screen.
  onLateOpen(async () => {
    let more = 0;
    for (const b of (await loadBooks()).map(repairBook).filter(Boolean)){
      const had = byId(b.id);
      if (!had){ books.push(b); more++; }
      // a newer copy than the one on screen, unless that one's open right now
      else if ((Number(b.updated) || 0) > (Number(had.updated) || 0) && editor.book !== had && reader.book !== had){
        books[books.indexOf(had)] = b;
      }
    }
    for (const b of books) await putBook(b);       // and anything made meanwhile goes into it
    if (more){ paint(); toast(`📚 Found ${plural(more, 'book')}.`); }
  });
  await openStore();
  books = (await loadBooks()).map(repairBook).filter(Boolean);
  const linked = linkedComic();
  setTab(linked ? 'stream' : settings.tab);

  if (linked) openStreamComic(linked, { linked: true });
  else if (!settings.welcomed) welcome();
  else if (settings.open && byId(settings.open)){
    editor.open(byId(settings.open), { from: settings.openFrom || 'create', page: settings.openPage });
  }

  tidy();
  checkStream();

  // Save on the way out, whatever way out it is — and coming back, there may be a new comic.
  const flush = () => { if (editor.isOpen) editor.flush(); };
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else checkStream(); });
}

boot();
