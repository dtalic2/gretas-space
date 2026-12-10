// ---------- 📮 Requests: asking the milbils for a comic ----------
//
// The Stream makes a new comic every day on its own. This is how to ask for a
// particular one — "Chomp and a massive water slide" — and keep track of what
// you've asked for.
//
// A request waits on this device until it's sent. Whoever makes the comic puts
// the request's code in the comic's script (`"request": "R-7F3K"`, see
// stream/README.md); the code comes down in the Stream's index.json, and then
// the request says ✅ Made! and opens the comic.

const KEY = 'milbil-books-requests-v1';
const KEPT = 60;                 // how many requests are kept, newest first

export const ABOUT_MAX = 180;    // letters in "what should it be about"
export const CAST_MAX = 4;       // milbils you can ask for in one comic

/** What sort of story it is. The Stream's writers go by these. */
export const KINDS = [
  { id:'mixup',     icon:'🙃', name:'a mix-up' },
  { id:'mystery',   icon:'🔎', name:'a mystery' },
  { id:'race',      icon:'🏁', name:'a race' },
  { id:'party',     icon:'🎉', name:'a party' },
  { id:'making',    icon:'🔨', name:'making something' },
  { id:'dayout',    icon:'🚌', name:'a day out' },
  { id:'invention', icon:'💡', name:'a silly invention' },
  { id:'game',      icon:'🎮', name:'a game' },
  { id:'wish',      icon:'⭐', name:'a wish' },
  { id:'weather',   icon:'🌦️', name:'the weather' },
  { id:'show',      icon:'🎪', name:'a show' },
  { id:'adventure', icon:'🗺️', name:'an adventure' },
];
export const KIND = Object.fromEntries(KINDS.map(k => [k.id, k]));

/** 🎲 thinks of something to ask for. */
export const IDEAS = [
  'Chomp and a massive water slide',
  "Hattie's hat blows away in a storm",
  'Scoop builds the tallest ice cream in the world',
  'Petal finds a tiny door in the garden',
  'Sunny is cheerful about a very rainy day',
  'Sporty races a snail and nearly loses',
  'Boo the ghost is scared of the dark',
  'Royal loses the crown down a drain',
  'Brainy invents shoes that walk by themselves',
  "Wizzle turns the dinner into frogs",
  'Everybody builds a snowman as big as a house',
  "Chomp's birthday cake runs away",
  'Snooze falls asleep in the funniest place',
  'Chef Bil makes a pancake the size of the table',
  'Giggle cannot stop laughing in the library',
  'Toothy finds something that cheers him right up',
  'Freckles follows some very strange footprints',
  'Cosy knits a scarf that goes on and on',
  'Sprouty grows a bean plant up to the clouds',
  'Bobbin mends something nobody thought could be mended',
  'Puddle jumps in the biggest puddle ever',
  'Marzi finds a sweet shop with no shopkeeper',
  'Tumble trips over and lands somewhere amazing',
  'Zig hides the whole picnic as a joke',
  'Golden has a day being perfectly ordinary',
  'Rainbow paints the sky all the wrong colours',
  'Floaty holds on to a balloon and floats away',
  'Everybody puts on a show in the back garden',
  'A treasure hunt where the treasure is a sandwich',
  'The milbils find a very long, very curly slide',
  'Chomp and Scoop swap places for a day',
  'A trip to the beach where the sea runs away',
  'A race down the longest hill in Milbil Town',
  'The night the stars came down for a visit',
  'Hattie opens a shop that sells only hats',
];

// -------------------------------------------------------------- the list ---

// No 0, O, 1 or I in a code: a code gets read out and typed in by hand.
const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const makeCode = () => `R-${Array.from({ length: 4 }, () => pick(LETTERS)).join('')}`;

let list = null;

const clean = (r) => {
  if (!r || typeof r !== 'object') return null;
  const id = typeof r.id === 'string' && /^R-[A-Z0-9]{4}$/.test(r.id) ? r.id : null;
  const about = String(r.about ?? '').trim().slice(0, ABOUT_MAX);
  if (!id || !about) return null;
  return {
    id,
    about,
    cast: (Array.isArray(r.cast) ? r.cast : []).filter(x => typeof x === 'string').slice(0, CAST_MAX),
    kind: KIND[r.kind] ? r.kind : '',
    made: Number(r.made) || Date.now(),
    sent: !!r.sent,
  };
};

/** Every request on this device, newest first. */
export function requests(){
  if (list) return list;
  list = [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (Array.isArray(raw)) list = raw.map(clean).filter(Boolean).slice(0, KEPT);
  } catch {}
  return list;
}

function save(){
  try { localStorage.setItem(KEY, JSON.stringify(requests().slice(0, KEPT))); } catch {}
}

/** Ask for a comic. Gives back the new request, with its code. */
export function addRequest({ about, cast = [], kind = '' }){
  const r = clean({ id: makeCode(), about, cast, kind, made: Date.now(), sent: false });
  if (!r) return null;
  const taken = new Set(requests().map(x => x.id));
  while (taken.has(r.id)) r.id = makeCode();
  requests().unshift(r);
  list = list.slice(0, KEPT);
  save();
  return r;
}

export function removeRequest(id){
  list = requests().filter(r => r.id !== id);
  save();
}

/** Remember that a request has been sent, so the card can stop nagging. */
export function markSent(id){
  const r = requests().find(x => x.id === id);
  if (r && !r.sent){ r.sent = true; save(); }
}

export const newIdea = (not = '') => {
  let idea = pick(IDEAS);
  for (let i = 0; i < 8 && idea === not; i++) idea = pick(IDEAS);
  return idea;
};

// ------------------------------------------------------- sending one off ---

const when = (ts) => new Date(ts).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * The request in words, to send to whoever makes the comics. `names` turns
 * milbil ids into names.
 */
export function requestText(r, { name = '', names = (id) => id } = {}){
  const lines = [
    '📮 A comic request for Milbil Books',
    '',
    `Please make a comic about ${r.about.replace(/\.$/, '')}.`,
  ];
  if (r.cast.length){
    const who = r.cast.map(names);
    lines.push(`Who's in it: ${who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0]}`);
  }
  if (r.kind) lines.push(`What sort of story: ${KIND[r.kind].name}`);
  lines.push(`Asked for by ${name || 'Greta'} on ${when(r.made)}`);
  lines.push('');
  lines.push(`Request code: ${r.id}`);
  lines.push(`(Whoever makes it: put "request": "${r.id}" in the comic's script, so it turns up as ✅ Made! back in Milbil Books.)`);
  return lines.join('\n');
}

const REPO = 'dtalic2/gretas-space';

/**
 * GitHub's page for posting a request as an issue in the game's own
 * repository, all written out. The milbils' daily job looks for requests
 * there every night and makes them by itself (stream/README.md). It's for a
 * grown-up: posting needs somebody signed in to GitHub.
 */
export function issueURL(r, opts){
  const q = {
    title: `📮 Comic request ${r.id}: ${r.about.replace(/\.$/, '')}`,
    body: requestText(r, opts),
    labels: 'book-request',
  };
  return `https://github.com/${REPO}/issues/new?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}
