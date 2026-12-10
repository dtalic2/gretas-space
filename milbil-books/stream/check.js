#!/usr/bin/env node
// ---------- Checking the Stream's comics ----------
//
// Run from anywhere:
//
//   node milbil-books/stream/check.js                 check the comics still to come (and today's)
//   node milbil-books/stream/check.js 2026-12-01 …    check these ones (by their file's name)
//   node milbil-books/stream/check.js --all           check every comic
//   node milbil-books/stream/check.js --due           just say which days need a comic writing
//   node milbil-books/stream/check.js --requests      just list the 📮 books people have asked for
//                                                     that haven't been made yet
//
//   --out DIR    where to put the pictures of every page (it says where they went)
//   --read       also print what Read Aloud would read on every page
//
// Every time, it reads every comic in comics/ and writes index.json from them,
// so the Stream knows they're there. Then it puts each comic it's checking
// together in a real browser, exactly the way the game will, and reports
// anything wrong: ✗ is a mistake that has to be fixed before the comic goes
// out; ! is something to look at, and fix if it looks wrong in the pictures.
// It ends with "All good." or exits with an error. See README.md.

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');

const ROOT = path.resolve(__dirname, '..');            // milbil-books/
const COMICS = path.join(__dirname, 'comics');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const OUT = path.resolve(opt('--out') || path.join(os.tmpdir(), 'milbil-stream-check'));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
// a comic's file is called after its date — and, for a second comic that day (a book
// somebody asked for), a name after that: 2026-12-10-water-slide.json
const isId = (s) => s.length <= 60 && /^\d{4}-\d{2}-\d{2}(-[a-z0-9]+)*$/.test(s) && isDate(s.slice(0, 10));
const REPO = 'dtalic2/gretas-space', REQUEST = '📮 Book request: ';
const addDays = (date, n) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = new Date().toISOString().slice(0, 10);          // UTC
const AHEAD = 3;                                              // comics are written up to this many days ahead
let errors = 0;

// ------------------------------------------------------------ every comic

const comics = [];
for (const f of fs.readdirSync(COMICS).sort()){
  if (!f.endsWith('.json')) continue;
  const id = f.slice(0, -5);
  if (!isId(id)){ console.log(`✗ comics/${f}: a comic's file is called after its date, like 2026-12-01.json (or 2026-12-01-water-slide.json: small letters, numbers and dashes)`); errors++; continue; }
  try { comics.push({ id, date: id.slice(0, 10), s: JSON.parse(fs.readFileSync(path.join(COMICS, f), 'utf8')) }); }
  catch (e){ console.log(`✗ ${id}: that isn't JSON the game can read — ${e.message}`); errors++; }
}

if (has('--requests')){
  // the open issues whose titles start with "📮 Book request: ", oldest first, less the ones a comic has been made for
  const { execFileSync } = require('node:child_process');
  let issues;
  try {
    issues = JSON.parse(execFileSync('curl', ['-sSf', '-m', '20', '-H', 'Accept: application/vnd.github+json',
      `https://api.github.com/repos/${REPO}/issues?state=open&per_page=100&sort=created&direction=asc`], { encoding: 'utf8' }));
  } catch (e){ console.log(`✗ GitHub couldn't be asked for the requests: ${String(e.message).split('\n')[0]}`); process.exit(1); }
  const made = new Set(comics.map(c => c.s?.request?.issue).filter(Boolean));
  const looksAsked = (i) => !i.pull_request && (i.title.startsWith(REQUEST) || i.labels?.some(l => l.name === 'book-request'));
  // The repository is public, so anybody could open an issue: only the family's own
  // requests count (the game's 📮 Post it is sent from the grown-up's own account).
  const family = (i) => ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(i.author_association);
  const asked = issues.filter(i => looksAsked(i) && family(i));
  const strangers = issues.filter(i => looksAsked(i) && !family(i));
  const todo = asked.filter(i => !made.has(i.number));
  for (const i of todo) console.log(`#${i.number}  ${i.title.startsWith(REQUEST) ? i.title.slice(REQUEST.length) : i.title}   (asked ${i.created_at.slice(0, 10)})`);
  if (!todo.length) console.log('none — nobody is waiting for a book');
  const doneOpen = asked.filter(i => made.has(i.number));
  if (doneOpen.length) console.log(`(made already, but the issue is still open: ${doneOpen.map(i => `#${i.number}`).join(', ')})`);
  if (strangers.length) console.log(`(left alone — not from the repository's owner or a collaborator: ${strangers.map(i => `#${i.number}`).join(', ')})`);
  process.exit(0);
}

if (has('--due')){
  // the days from today (UTC) to AHEAD days on with no comic yet, earliest first; two at most
  const due = [];
  for (let i = 0; i <= AHEAD; i++){
    const d = addDays(TODAY, i);
    if (!fs.existsSync(path.join(COMICS, `${d}.json`))) due.push(d);
  }
  console.log(due.slice(0, 2).join('\n') || 'none — every day up to three days from now has its comic');
  process.exit(0);
}

// ------------------------------------------------------------- the index

const entry = ({ id, date, s }) => {
  const e = { id, date, title: String(s?.title ?? '').trim() };
  if (s?.author) e.author = String(s.author).trim();
  if (s?.color) e.color = s.color;
  if (s?.titleFont) e.titleFont = s.titleFont;
  e.cover = s?.cover && typeof s.cover === 'object' ? s.cover : {};
  e.pages = Array.isArray(s?.pages) ? s.pages.length : 0;
  if (s?.request && typeof s.request.text === 'string' && s.request.text.trim()) e.request = { text: s.request.text.trim() };
  return e;
};
const index = comics.filter(c => c.s && typeof c.s === 'object').map(entry);
fs.writeFileSync(path.join(__dirname, 'index.json'),
  `{"v":1,"comics":[\n${index.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`);
const asked = index.filter(e => e.request).length;
console.log(`index.json: ${index.length} comic${index.length === 1 ? '' : 's'}${asked ? ` (${asked} asked for)` : ''}, ${index[0]?.date || '–'} to ${index[index.length - 1]?.date || '–'}.`);

// -------------------------------------------------- put together and look

const wanted = args.filter(a => isId(a));
const dates = wanted.length ? wanted
  : has('--all') ? comics.map(c => c.id)
  : comics.filter(c => c.date >= addDays(TODAY, -1)).map(c => c.id);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain',
};

function serve(){
  const server = http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { p = '/'; }
    const file = path.join(ROOT, path.normalize(p.endsWith('/') ? `${p}index.html` : p));
    if (!file.startsWith(ROOT)){ res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err){ res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

(async () => {
  if (!dates.length){ console.log('No comics to check.'); finish(); return; }
  let chromium;
  try { ({ chromium } = require('playwright')); }
  catch { console.log('✗ Playwright isn\'t here, so the comics can\'t be put together and looked at.'); process.exit(1); }
  const server = await serve();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 1 });
  const trouble = [];
  page.on('pageerror', e => trouble.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/stream/check.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 15000 });

  for (const date of dates){
    trouble.length = 0;
    const c = comics.find(x => x.id === date);
    if (!c){ console.log(`\n✗ ${date}: there's no comics/${date}.json`); errors++; continue; }
    let r;
    try { r = await page.evaluate(d => window.checkComic(d), date); }
    catch (e){ r = { problems: [{ level: 'error', where: 'comic', msg: `it wouldn't go together: ${e.message.split('\n')[0]}` }], pages: 0, lines: [] }; }
    for (const t of trouble) r.problems.push({ level: 'error', where: 'comic', msg: `the game broke putting it together: ${t}` });
    const bad = r.problems.filter(p => p.level === 'error');
    const look = r.problems.filter(p => p.level !== 'error');
    errors += bad.length;
    console.log(`\n${bad.length ? '✗' : '✓'} ${date} — “${c.s?.title ?? ''}”, ${r.pages - 1} page${r.pages === 2 ? '' : 's'} and a cover`);
    for (const p of bad) console.log(`   ✗ ${p.where}: ${p.msg}`);
    for (const p of look) console.log(`   ! ${p.where}: ${p.msg}`);
    if (has('--read')){
      r.lines.forEach((ls, i) => console.log(`   ${i ? `page ${i}` : 'cover'}: ${ls.map(l => `“${l}”`).join(' → ') || '(nothing)'}`));
    }
    const dir = path.join(OUT, date);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.png')) fs.unlinkSync(path.join(dir, f));
    for (let i = 0; i < r.pages; i++){
      await page.locator(`.one[data-i="${i}"]`).screenshot({ path: path.join(dir, `${i ? `page-${i}` : 'cover'}.png`) });
    }
    if (r.pages) console.log(`   pictures: ${dir}/ (cover.png, page-1.png …)`);
  }
  await browser.close();
  server.close();
  finish();
})().catch(e => { console.log(`✗ ${e.message}`); process.exit(1); });

function finish(){
  console.log(errors ? `\n${errors} thing${errors === 1 ? '' : 's'} to fix (✗) before the comic can go out.` : '\nAll good.');
  process.exit(errors ? 1 : 0);
}
