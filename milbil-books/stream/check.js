#!/usr/bin/env node
// ---------- Checking the Stream's comics ----------
//
// Run from anywhere:
//
//   node milbil-books/stream/check.js                 check the comics still to come (and today's)
//   node milbil-books/stream/check.js 2026-12-01 …    check these ones
//   node milbil-books/stream/check.js --all           check every comic
//   node milbil-books/stream/check.js --due           just say which days need a comic writing
//   node milbil-books/stream/check.js --next          just say the first day from today with no comic
//   node milbil-books/stream/check.js --requests      just list the 📮 comics asked for on GitHub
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
const addDays = (date, n) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const TODAY = new Date().toISOString().slice(0, 10);          // UTC
// Comics are written up to a day ahead: far enough that a missed night doesn't
// leave a gap, near enough that a comic somebody asks for comes out tomorrow.
const AHEAD = 1;
const REPO = 'dtalic2/gretas-space';
// Where the game is published. Every comic has a link of its own, which opens it
// straight away, whatever its day: SITE + '?comic=2026-12-13'.
const SITE = 'https://dtalic2.github.io/gretas-space/milbil-books/';
let errors = 0;

// ------------------------------------------------------------ every comic

const comics = [];
for (const f of fs.readdirSync(COMICS).sort()){
  if (!f.endsWith('.json')) continue;
  const date = f.slice(0, -5);
  if (!isDate(date)){ console.log(`✗ comics/${f}: a comic's file is called after its date, like 2026-12-01.json`); errors++; continue; }
  try { comics.push({ date, s: JSON.parse(fs.readFileSync(path.join(COMICS, f), 'utf8')) }); }
  catch (e){ console.log(`✗ ${date}: that isn't JSON the game can read — ${e.message}`); errors++; }
}

if (has('--due')){
  // the days from today (UTC) to AHEAD days on with no comic yet, earliest first; two at most
  const due = [];
  for (let i = 0; i <= AHEAD; i++){
    const d = addDays(TODAY, i);
    if (!fs.existsSync(path.join(COMICS, `${d}.json`))) due.push(d);
  }
  console.log(due.slice(0, 2).join('\n') || 'none — today and tomorrow have their comics');
  process.exit(0);
}

if (has('--next')){
  // the first day from today (UTC) that hasn't got a comic, however far ahead:
  // for a comic somebody asked for when today's and tomorrow's are written
  let d = TODAY;
  while (fs.existsSync(path.join(COMICS, `${d}.json`))) d = addDays(d, 1);
  console.log(d);
  process.exit(0);
}

if (has('--requests')){
  // 📮 Comics asked for on GitHub: open issues that look like requests, from the
  // family — the repository's owner or a collaborator; it's public, so anybody
  // could open one — oldest first, less the ones a comic has been made for.
  const { execFileSync } = require('node:child_process');
  let issues;
  try {
    // --requests-from FILE reads GitHub's answer from a file instead: for trying it out
    issues = JSON.parse(opt('--requests-from') ? fs.readFileSync(opt('--requests-from'), 'utf8')
      : execFileSync('curl', ['-sSf', '-m', '20', '-H', 'Accept: application/vnd.github+json',
        `https://api.github.com/repos/${REPO}/issues?state=open&per_page=100&sort=created&direction=asc`], { encoding: 'utf8' }));
  } catch (e){ console.log(`✗ GitHub couldn't be asked for the requests: ${String(e.message).split('\n')[0]}`); process.exit(1); }
  const codeOf = (i) => (`${i.title}\n${i.body || ''}`.match(/\bR-[A-Z0-9]{4}\b/) || [])[0] || null;
  const looks = (i) => !i.pull_request && (i.title.startsWith('📮') || /Request code:\s*R-/.test(i.body || '')
    || (i.labels || []).some(l => l.name === 'book-request'));
  const family = (i) => ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(i.author_association);
  const codes = new Set(comics.map(c => String(c.s?.request ?? '').trim().toUpperCase()).filter(Boolean));
  const numbers = new Set(comics.map(c => c.s?.issue).filter(Number.isInteger));
  const made = (i) => numbers.has(i.number) || (codeOf(i) && codes.has(codeOf(i)));
  const asked = issues.filter(i => looks(i) && family(i));
  const todo = asked.filter(i => !made(i));
  for (const i of todo){
    console.log(`#${i.number}${codeOf(i) ? `  ${codeOf(i)}` : ''}  ${i.title}   (asked ${i.created_at.slice(0, 10)})`);
    const body = String(i.body || '').trim();
    if (body) console.log(`${body.split('\n').map(l => `    ${l}`).join('\n')}\n`);
  }
  if (!todo.length) console.log('none — nobody is waiting for a comic');
  const doneOpen = asked.filter(made);
  if (doneOpen.length) console.log(`(made already, but still open on GitHub: ${doneOpen.map(i => `#${i.number}`).join(', ')})`);
  const strangers = issues.filter(i => looks(i) && !family(i));
  if (strangers.length) console.log(`(left alone — not from the repository's owner or a collaborator: ${strangers.map(i => `#${i.number}`).join(', ')})`);
  process.exit(0);
}

// ------------------------------------------------------------- the index

const entry = ({ date, s }) => {
  const e = { date, title: String(s?.title ?? '').trim() };
  if (s?.author) e.author = String(s.author).trim();
  if (s?.color) e.color = s.color;
  if (s?.titleFont) e.titleFont = s.titleFont;
  // the code off a 📮 request, so Milbil Books can say the comic was made for it
  if (s?.request) e.request = String(s.request).trim().toUpperCase();
  e.cover = s?.cover && typeof s.cover === 'object' ? s.cover : {};
  e.pages = Array.isArray(s?.pages) ? s.pages.length : 0;
  return e;
};
const index = comics.filter(c => c.s && typeof c.s === 'object').map(entry);
fs.writeFileSync(path.join(__dirname, 'index.json'),
  `{"v":1,"comics":[\n${index.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`);
console.log(`index.json: ${index.length} comic${index.length === 1 ? '' : 's'}, ${index[0]?.date || '–'} to ${index[index.length - 1]?.date || '–'}.`);

// -------------------------------------------------- put together and look

const wanted = args.filter(a => isDate(a));
const dates = wanted.length ? wanted
  : has('--all') ? comics.map(c => c.date)
  : comics.map(c => c.date).filter(d => d >= addDays(TODAY, -1));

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
    const c = comics.find(x => x.date === date);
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
    console.log(`   its link, once it's pushed: ${SITE}?comic=${date}`);
  }
  await browser.close();
  server.close();
  finish();
})().catch(e => { console.log(`✗ ${e.message}`); process.exit(1); });

function finish(){
  console.log(errors ? `\n${errors} thing${errors === 1 ? '' : 's'} to fix (✗) before the comic can go out.` : '\nAll good.');
  process.exit(errors ? 1 : 0);
}
