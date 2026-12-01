// ---------- The comic books ----------
//
// Forty comics, ten to a stage, sitting in front of every other lesson — so
// each one sets up the two Year 6 lessons that follow it.
// Every one is a scene from somewhere else on this account — the Milbil Café,
// the Lunchbox, the Garden, Ningy-Ningy's truck — with milbils you have met
// before working the idea out loud before you are asked to use it.
//
// A page is a list of panels, and a panel is one of three things:
//
//   { who:'sprouty', say:'…' }   somebody talking
//   { art:'fraction', cap:'…' }  a picture, with a line underneath
//   { cap:'…' }                  a caption box between the panels
//
// The pictures are inline SVG drawn against the theme's colour variables, so
// they turn into chalk on the Blackboard theme and glow in Night Mode without
// a second copy of anything.

import { drawLook, artHTML } from './milbil.js';
import { esc, mini } from './ui.js';

// Who turns up in the comics. Kept here rather than read out of the shop, so
// that a book reads the same whether or not you have bought anybody.
export const CAST = {
  sprouty:  { name:'Sprouty',  look:{ line:'#4cbb4a', hat:'sprout' } },
  giggle:   { name:'Giggle',   look:{ line:'#ff6fae', eyes:'happy', mouth:'open' } },
  toothy:   { name:'Toothy',   look:{ line:'#7d8cff', mouth:'teeth', eyes:'cross' } },
  snooze:   { name:'Snooze',   look:{ line:'#7aa7ff', eyes:'sleepy' } },
  freckles: { name:'Freckles', look:{ line:'#ff8a5b', extra:'freckles' } },
  brainy:   { name:'Brainy',   look:{ line:'#2bb5a0', extra:'glasses' } },
  sporty:   { name:'Sporty',   look:{ line:'#e05252', hat:'cap' } },
  cosy:     { name:'Cosy',     look:{ line:'#3f7fe0', hat:'beanie', extra:'scarf' } },
  wizzle:   { name:'Wizzle',   look:{ line:'#6a5cff', hat:'wizard' } },
  starry:   { name:'Starry',   look:{ line:'#ffc93c', eyes:'sparkle', badge:'star' } },
  royal:    { name:'Royal',    look:{ line:'#e0b000', hat:'crown', extra:'cape' } },
  chef:     { name:'Chef Bil', look:{ line:'#c86fd8', hat:'chef', extra:'apron' } },
  chomp:    { name:'Chomp',    art:'art/chomp.png' },
  petal:    { name:'Petal',    art:'art/petal.png' },
  sunny:    { name:'Sunny',    art:'art/sunny.png' },
  hattie:   { name:'Hattie',   art:'art/hattie.png' },
  scoop:    { name:'Scoop',    art:'art/scoop.png' },
};

export const castHTML = (id, cls = '') => {
  const c = CAST[id];
  if (!c) return '';
  return c.art ? artHTML(c.art, c.name, cls) : drawLook(c.look, { cls, title: c.name });
};

const INK = 'var(--ink)';
const MUTE = 'var(--muted)';

const box = (inner, w = 320, h = 120) =>
  `<svg class="art" viewBox="0 0 ${w} ${h}" role="img" aria-hidden="true">${inner}</svg>`;

const label = (x, y, text, size = 11, fill = MUTE) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" font-weight="700">${text}</text>`;

export const ART = {


  // 40 to 50, with 47 sitting much nearer the 50 end.
  numberline: () => box(`
    <line x1="30" y1="60" x2="290" y2="60" stroke="${INK}" stroke-width="2.5"/>
    ${[0, 1].map(i => `<line x1="${30 + i * 260}" y1="44" x2="${30 + i * 260}" y2="76" stroke="${INK}" stroke-width="3"/>`).join('')}
    ${Array.from({ length: 9 }, (_, i) => `<line x1="${56 + i * 26}" y1="53" x2="${56 + i * 26}" y2="67" stroke="${MUTE}" stroke-width="1.5"/>`).join('')}
    ${label(30, 94, '40', 14, INK)}${label(290, 94, '50', 14, INK)}
    <circle cx="212" cy="60" r="8" fill="var(--gold)" stroke="${INK}" stroke-width="2"/>
    ${label(212, 34, '47', 14, INK)}
    <text x="120" y="112" font-size="11" fill="${MUTE}" text-anchor="middle">7 steps</text>
    <text x="251" y="112" font-size="11" fill="${MUTE}" text-anchor="middle">3 steps</text>`),


  // A bar in four parts with three of them filled.
  fraction: () => box(`
    ${[0, 1, 2, 3].map(i => `<rect x="${44 + i * 58}" y="34" width="58" height="46"
        fill="${i < 3 ? 'var(--accent)' : 'var(--tint)'}" stroke="${INK}" stroke-width="2"/>`).join('')}
    <text x="160" y="22" font-size="12" fill="${MUTE}" text-anchor="middle">one whole, cut into 4 equal parts</text>
    <text x="160" y="104" font-size="15" fill="${INK}" text-anchor="middle" font-weight="900">3 of the 4 are shaded — that is 3/4</text>`),

  // Columns marching past the dot, each one ten times smaller.
  decimal: () => box(`
    ${['3', '.', '4', '7'].map((d, i) => {
      const x = 92 + i * 46;
      return d === '.' ? `<circle cx="${x}" cy="72" r="5" fill="var(--red)"/>`
        : `<rect x="${x - 22}" y="34" width="44" height="46" rx="7" fill="var(--tint)" stroke="${INK}" stroke-width="2"/>
           <text x="${x}" y="67" font-size="24" fill="${INK}" text-anchor="middle" font-weight="900">${d}</text>`;
    }).join('')}
    ${label(92, 26, 'ones')}${label(184, 26, 'tenths')}${label(230, 26, 'hundredths')}
    ${label(92, 100, '3', 13, INK)}${label(184, 100, '4/10', 13, INK)}${label(230, 100, '7/100', 13, INK)}`),

  // A hundred square with half of it coloured in.
  percent: () => box(`
    ${Array.from({ length: 100 }, (_, i) => {
      const r = Math.floor(i / 10), c = i % 10;
      return `<rect x="${105 + c * 11}" y="${12 + r * 11}" width="10" height="10"
        fill="${i < 50 ? 'var(--accent)' : 'var(--tint)'}" stroke="${INK}" stroke-width="0.6"/>`;
    }).join('')}
    <text x="160" y="137" font-size="13" fill="${INK}" text-anchor="middle" font-weight="800">50 squares out of 100 — that is 50%</text>`, 320, 144),

  // One rectangle, labelled twice: edge and inside.
  rect: () => box(`
    <rect x="86" y="24" width="148" height="62" fill="var(--tint)" stroke="${INK}" stroke-width="3"/>
    ${Array.from({ length: 6 }, (_, c) => Array.from({ length: 4 }, (_, r) =>
      `<rect x="${86 + c * 24.7}" y="${24 + r * 15.5}" width="24.7" height="15.5" fill="none" stroke="${MUTE}" stroke-width="0.7"/>`).join('')).join('')}
    ${label(160, 18, '6 cm', 13, INK)}${label(160, 100, '6 cm', 13, INK)}
    <text x="78" y="59" font-size="13" fill="${INK}" text-anchor="end" font-weight="700">4 cm</text>
    <text x="242" y="59" font-size="13" fill="${INK}" text-anchor="start" font-weight="700">4 cm</text>
    <text x="160" y="116" font-size="12" fill="${MUTE}" text-anchor="middle">round the edge 20 cm · inside 24 cm²</text>`),

  // The order, as a staircase.
  bidmas: () => box(`
    ${[['B', 'brackets'], ['I', 'indices'], ['DM', 'divide & multiply'], ['AS', 'add & subtract']].map(([k, t], i) => `
      <rect x="22" y="${10 + i * 27}" width="38" height="22" rx="6" fill="var(--accent)"/>
      <text x="41" y="${26 + i * 27}" font-size="13" fill="#fff" text-anchor="middle" font-weight="900">${k}</text>
      <text x="70" y="${26 + i * 27}" font-size="13" fill="${INK}" font-weight="700">${t}</text>`).join('')}
    <path d="M276 16 L276 104" stroke="${MUTE}" stroke-width="2" stroke-dasharray="4 4"/>
    <path d="M276 104 l-5 -8 h10 Z" fill="${MUTE}"/>
    <text x="288" y="62" font-size="11" fill="${MUTE}" text-anchor="middle" transform="rotate(90 288 62)">do these first</text>`, 320, 112),

  // Why 5² is called a square.
  square: () => box(`
    ${Array.from({ length: 25 }, (_, i) => {
      const r = Math.floor(i / 5), c = i % 5;
      return `<rect x="${114 + c * 18}" y="${16 + r * 18}" width="18" height="18" fill="var(--accent)" stroke="${INK}" stroke-width="1"/>`;
    }).join('')}
    ${label(159, 122, '5 across', 12)}
    <text x="106" y="60" font-size="12" fill="${MUTE}" text-anchor="end" font-weight="700">5 down</text>
    <text x="159" y="139" font-size="14" fill="${INK}" text-anchor="middle" font-weight="900">5 × 5 = 5² = 25</text>`, 320, 146),

};

export const artFor = (name) => (name && ART[name]) ? ART[name]() : '';

// Three more pictures, for the comics added when the stages grew to twenty
// lessons each.

Object.assign(ART, {

  angles: () => box(`
  <g stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round">
    <path d="M40 86 H96 M40 86 V30"/>
    <path d="M150 86 H260"/>
    <path d="M205 86 L252 46" />
  </g>
  <path d="M40 72 h14 v14" fill="none" stroke="${INK}" stroke-width="2.4"/>
  <path d="M225 86 A20 20 0 0 0 218 71" fill="none" stroke="var(--accent)" stroke-width="2.6"/>
  <path d="M170 86 A20 20 0 0 1 190 66" fill="none" stroke="var(--accent)" stroke-width="2.6"/>
  ${label(68, 108, 'a right angle · 90°', 12, INK)}
  ${label(205, 108, 'these two add to 180°', 12, INK)}`, 320, 118),

  hops: () => box(`
  <line x1="24" y1="78" x2="296" y2="78" stroke="${INK}" stroke-width="2.5"/>
  ${[0,1,2,3,4,5].map(i => `<line x1="${30 + i * 52}" y1="70" x2="${30 + i * 52}" y2="86" stroke="${INK}" stroke-width="2.5"/>
     ${label(30 + i * 52, 102, String(i * 3), 12, INK)}`).join('')}
  ${[0,1,2,3,4].map(i => `<path d="M${30 + i * 52} 74 Q${56 + i * 52} 38 ${82 + i * 52} 74" fill="none" stroke="var(--accent)" stroke-width="2.6"/>
     ${label(56 + i * 52, 34, '+3', 11)}`).join('')}
  <text x="160" y="118" font-size="12" fill="${MUTE}" text-anchor="middle">counting by 3s is the same hop, over and over</text>`, 320, 126),

  // Shallow trapezoid pans, so the labels sit inside them with room to spare.
  balance: () => box(`
  <path d="M160 100 V34 M104 34 H216" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <path d="M136 100 H184" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  ${[104, 216].map(x => `<path d="M${x} 34 V44" stroke="${INK}" stroke-width="2"/>
     <path d="M${x - 38} 44 H${x + 38} L${x + 28} 72 H${x - 28} Z" fill="var(--tint)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`).join('')}
  <text x="104" y="64" font-size="17" fill="${INK}" text-anchor="middle" font-weight="900">x + 7</text>
  <text x="216" y="64" font-size="17" fill="${INK}" text-anchor="middle" font-weight="900">12</text>
  <text x="160" y="118" font-size="12" fill="${MUTE}" text-anchor="middle">take 7 off BOTH sides and it still balances</text>`, 320, 126),
});

// ================================================================== comics ===
//
// Ten to a stage, in front of lessons 1, 3, 5, 7, 9, 11, 13, 15, 17 and 19.

export const BOOKS = [

// ---------------------------------------------------------------- stage 1 ---
{ id:'s1b1', stage:1, before:1, icon:'📗', name:'Below Zero',
  teaches:'Integers', where:'The freezer room behind the café',
  pages:[
    { scene:'Cosy is reading the thermometer and is not happy about it.', panels:[
      { who:'cosy', say:'Minus twelve. That is below nothing. How can there be less than nothing?' },
      { who:'snooze', say:'The number line does not stop at zero. It carries straight on underneath.' },
      { art:'numberline', cap:'Keep walking left past the nought and the numbers go negative.' },
      { who:'snooze', say:'Minus twelve is twelve steps below zero. Minus five is only five.' },
    ]},
    { scene:'Cosy works out which is colder and gets it backwards first.', panels:[
      { who:'cosy', say:'So minus twelve is BIGGER than minus five, because twelve is bigger.' },
      { who:'snooze', say:'Other way. The further below zero, the smaller — and the colder.' },
      { who:'cosy', say:'So minus one is nearly warm, and minus nine is miserable.' },
      { who:'snooze', say:'And if it rises five degrees from minus three, you land on two. Up through the nought.' },
    ]},
  ]},

{ id:'s1b2', stage:1, before:3, icon:'📙', name:'Twelve Dollars Overdrawn',
  teaches:'Integers in real life', where:'Milbil Town, the cash machine',
  pages:[
    { scene:'Chomp has just checked a balance and is staring at it.', panels:[
      { who:'chomp', say:'It says minus twelve dollars. I cannot have minus money.' },
      { who:'scoop', say:'You can owe it. Minus twelve means twelve dollars short of nothing.' },
      { who:'chomp', say:'So if I put thirty in, I do not have thirty.' },
      { who:'scoop', say:'No — you climb out of the hole first. −12 + 30 = 18.' },
    ]},
    { scene:'Scoop lists the other places negatives turn up.', panels:[
      { cap:'Below zero on a thermometer. Below ground in a lift. Below sea level. Overdrawn at the bank.' },
      { who:'scoop', say:'A diver 12 m down is at −12. Rise 7 m and they are at −5, still underwater.' },
      { who:'chomp', say:'And falling from 4°C to −6°C is a drop of ten, not two.' },
      { who:'scoop', say:'Count down to zero, then keep counting. That is the whole trick.' },
    ]},
  ]},

{ id:'s1b3', stage:1, before:5, icon:'📘', name:'Rows That Work',
  teaches:'Factors and multiples', where:'Milbil Café, laying out the chairs',
  pages:[
    { scene:'Twelve chairs and a floor plan.', panels:[
      { who:'cosy', say:'Twelve chairs. I want them in equal rows. What are my options?' },
      { who:'brainy', say:'Any arrangement that comes out exactly. Two rows of six. Three rows of four.' },
      { who:'cosy', say:'Four rows of three. Six rows of two. One long row of twelve.' },
      { who:'brainy', say:'Those numbers are the FACTORS of 12: 1, 2, 3, 4, 6 and 12.' },
    ]},
    { scene:'Cosy tries five rows and it does not work.', panels:[
      { who:'cosy', say:'Five rows leaves two chairs over.' },
      { who:'brainy', say:'Then 5 is not a factor of 12. A factor divides in exactly, with nothing left.' },
      { who:'brainy', say:'A MULTIPLE is the other way round — anything in a number’s times table.' },
      { who:'cosy', say:'So 12 is a multiple of 3, and 3 is a factor of 12. Same fact, read both ways.' },
    ]},
  ]},

{ id:'s1b4', stage:1, before:7, icon:'📕', name:'The Numbers That Will Not Split',
  teaches:'Prime and composite numbers', where:'Milbil Café, dividing up the biscuits',
  pages:[
    { scene:'Brainy has seven biscuits and a problem.', panels:[
      { who:'brainy', say:'Seven biscuits. Share them into equal rows. Go on.' },
      { who:'giggle', say:'Seven rows of one. Or one row of seven.' },
      { who:'brainy', say:'And nothing else. Seven has exactly two factors, so it is PRIME.' },
      { who:'giggle', say:'What about twelve? That split half a dozen ways.' },
    ]},
    { scene:'Brainy lines up the first few numbers.', panels:[
      { who:'brainy', say:'Twelve has lots of factors, so it is COMPOSITE. Primes have exactly two.' },
      { cap:'Primes below 20: 2, 3, 5, 7, 11, 13, 17, 19.' },
      { who:'giggle', say:'Two is in there, and two is even!' },
      { who:'brainy', say:'The only even one. Every other even number has 2 as a factor, so it splits.' },
    ]},
    { scene:'Giggle points at the 1.', panels:[
      { who:'giggle', say:'Is one prime? It only divides by itself.' },
      { who:'brainy', say:'One has only ONE factor, not two. So it is neither prime nor composite.' },
      { who:'giggle', say:'That feels like a loophole.' },
      { cap:'It is a rule worth remembering, because it catches people out.' },
    ]},
  ]},

{ id:'s1b5', stage:1, before:9, icon:'📗', name:'A Perfectly Square Patio',
  teaches:'Square numbers', where:'Milbil Town 3D, a building site',
  pages:[
    { scene:'Sunny is laying tiles. Starry is supervising from a deckchair.', panels:[
      { who:'sunny', say:'Five tiles across and five tiles down. How many tiles is that?' },
      { who:'starry', say:'Five squared. Twenty-five.' },
      { who:'sunny', say:'Squared?' },
      { art:'square', cap:'Five across, five down — it makes a perfect square.' },
    ]},
    { scene:'Starry does not get up.', panels:[
      { who:'starry', say:'5² means 5 × 5. The little 2 counts how many fives you multiply together.' },
      { who:'sunny', say:'So 5² is twenty-five, not ten. The little number is a count, not a times.' },
      { cap:'Square numbers: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144.' },
      { who:'starry', say:'And the square ROOT runs it backwards. What times itself gives 49? Seven.' },
    ]},
  ]},

{ id:'s1b6', stage:1, before:11, icon:'📙', name:'Stacking Triangles',
  teaches:'Triangular numbers', where:'Milbil Café, a pyramid of oranges',
  pages:[
    { scene:'Petal is building a stack on the counter.', panels:[
      { who:'petal', say:'One on top. Two under that. Three under that. It keeps making a triangle.' },
      { who:'chomp', say:'How many oranges altogether so far?' },
      { who:'petal', say:'One, then three, then six, then ten. Each row adds one more than the last.' },
      { cap:'1, 3, 6, 10, 15, 21, 28 — the triangular numbers.' },
    ]},
    { scene:'Chomp works out the next one without counting.', panels:[
      { who:'chomp', say:'So from ten, the next row has five, making fifteen.' },
      { who:'petal', say:'And the one after adds six: twenty-one.' },
      { who:'chomp', say:'You never have to recount. You just add the next counting number.' },
      { who:'petal', say:'Please do not eat the bottom row.' },
    ]},
  ]},

{ id:'s1b7', stage:1, before:13, icon:'📘', name:'The Dot',
  teaches:'Decimal place value', where:'Milbil Town, measuring up for a shelf',
  pages:[
    { scene:'Scoop has a tape measure. Sunny has a plank.', panels:[
      { who:'scoop', say:'Three point four seven metres.' },
      { who:'sunny', say:'What are the numbers after the dot even for?' },
      { who:'scoop', say:'The columns keep going. They just get ten times smaller each time.' },
      { art:'decimal', cap:'Ones, then tenths, then hundredths — and thousandths after that.' },
    ]},
    { scene:'Scoop cuts the plank.', panels:[
      { who:'scoop', say:'A decimal is only a fraction with the line taken out.' },
      { cap:'0.1 = 1/10 · 0.25 = 1/4 · 0.5 = 1/2 · 0.75 = 3/4' },
      { who:'sunny', say:'So three thousandths is 0.003, with two noughts holding the columns open.' },
      { who:'scoop', say:'Now hold the other end.' },
    ]},
  ]},

{ id:'s1b8', stage:1, before:15, icon:'📕', name:'Everything Slides Over',
  teaches:'Multiplying and dividing by powers of 10', where:'Milbil Garden, the seed scales',
  pages:[
    { scene:'Sprouty is weighing out seed and needs a hundred times as much.', panels:[
      { who:'sprouty', say:'Point six of a kilo, times a hundred. Do I add two noughts?' },
      { who:'brainy', say:'Careful. The DIGITS move, not the dot. Everything slides two columns left.' },
      { who:'brainy', say:'0.6 → 6 → 60.' },
      { who:'sprouty', say:'Sixty kilos. That is a great deal of seed.' },
    ]},
    { scene:'Brainy takes the bag back off Sprouty.', panels:[
      { who:'brainy', say:'Dividing slides them the other way. 72 ÷ 10 is 7.2.' },
      { who:'sprouty', say:'And 9 ÷ 1000? Three columns right — 0.9, 0.09, 0.009.' },
      { who:'brainy', say:'And times twenty is just times two, then times ten. Two easy steps.' },
      { cap:'Never "add a nought". Slide the digits and let the columns do the work.' },
    ]},
  ]},

{ id:'s1b9', stage:1, before:17, icon:'📗', name:'Which Signpost is Nearer?',
  teaches:'Rounding', where:'The road into Milbil Town',
  pages:[
    { scene:'Sporty and Snooze are walking. There is a signpost each way.', panels:[
      { who:'sporty', say:'We have gone 47 steps. How far is that, roughly?' },
      { who:'snooze', say:'Roughly? About fifty. Can we stop?' },
      { art:'numberline', cap:'47 is seven steps past 40, and only three short of 50.' },
      { who:'snooze', say:'Fifty is nearer. That is the whole rule. Pick the nearer signpost.' },
    ]},
    { scene:'Snooze sits down on the 50 signpost.', panels:[
      { who:'sporty', say:'What if we were on exactly 45? Dead in the middle?' },
      { who:'snooze', say:'Then maths picks for you. A half always rounds up.' },
      { who:'sporty', say:'Does it work on decimals too?' },
      { who:'snooze', say:'Same rule, one column along. 3.46 to one decimal place is 3.5, because the 6 pushes it up.' },
    ]},
  ]},

{ id:'s1b10', stage:1, before:19, icon:'📙', name:'Is That Even Sensible?',
  teaches:'Estimation', where:'The Ningy-Ningy till, a long queue',
  pages:[
    { scene:'Chef Bil has just typed something into the till.', panels:[
      { who:'chef', say:'Three point two kilos at four dollars. The till says one hundred and twenty-eight.' },
      { who:'freckles', say:'That cannot be right. Three times four is about twelve.' },
      { who:'chef', say:'So the answer should be around twelve, not a hundred and twenty-eight.' },
      { who:'freckles', say:'The dot went missing somewhere.' },
    ]},
    { scene:'Freckles shows the trick.', panels:[
      { who:'freckles', say:'Round everything to easy numbers FIRST, and keep that figure in your head.' },
      { who:'freckles', say:'4.9 × 21? Call it 5 × 20 — about a hundred.' },
      { who:'chef', say:'And 403 ÷ 19 is about 400 ÷ 20, which is twenty.' },
      { cap:'An estimate will not give you the answer. It will tell you when the answer is nonsense.' },
    ]},
  ]},

// ---------------------------------------------------------------- stage 2 ---
{ id:'s2b1', stage:2, before:1, icon:'📘', name:'Same Thing, Different Name',
  teaches:'Equivalent fractions', where:'The library, revising',
  pages:[
    { scene:'Brainy has written four fractions on the board and is pleased about it.', panels:[
      { who:'brainy', say:'One half. Two quarters. Five tenths. Fifty hundredths.' },
      { who:'snooze', say:'Those are four different fractions.' },
      { who:'brainy', say:'They are four different NAMES for the same amount. All of them are half.' },
      { who:'snooze', say:'Prove it.' },
    ]},
    { scene:'Brainy doubles everything.', panels:[
      { who:'brainy', say:'Multiply the top and the bottom by the same number and nothing changes.' },
      { who:'brainy', say:'1/2, double both, 2/4. Double again, 4/8. Same slice of pizza every time.' },
      { who:'brainy', say:'Go the other way and you are SIMPLIFYING. 6/9 both divide by 3, so it is 2/3.' },
      { who:'snooze', say:'And you stop when nothing divides both any more.' },
    ]},
  ]},

{ id:'s2b2', stage:2, before:3, icon:'📗', name:'Cutting Up the Pizza',
  teaches:'Comparing and ordering fractions', where:'Milbil Café, Friday night',
  pages:[
    { scene:'One pizza. Several opinions.', panels:[
      { who:'petal', say:'Cut it into four equal pieces. Each one is a quarter.' },
      { who:'giggle', say:'I will have an eighth. Eight is bigger than four, so it must be a bigger slice.' },
      { who:'petal', say:'Other way round. Cut it into eight and every slice is tiny.' },
      { art:'fraction', cap:'A bigger bottom number means a smaller piece.' },
    ]},
    { scene:'Petal has to settle an argument about 3/4 against 2/3.', panels:[
      { who:'giggle', say:'Which is bigger, three quarters or two thirds? They look close.' },
      { who:'petal', say:'You cannot compare them until the bottoms match. Make them both twelfths.' },
      { who:'petal', say:'3/4 is 9/12. 2/3 is 8/12. Now it is obvious.' },
      { who:'giggle', say:'Nine pieces beats eight. Three quarters wins.' },
    ]},
  ]},

{ id:'s2b3', stage:2, before:5, icon:'📙', name:'More Than a Whole',
  teaches:'Improper fractions and mixed numbers', where:'Milbil Cooking, counting out butter',
  pages:[
    { scene:'Chef Bil needs seven quarters of a block.', panels:[
      { who:'chef', say:'Seven quarters. Fetch me seven quarters.' },
      { who:'toothy', say:'But a block only HAS four quarters.' },
      { who:'chef', say:'Then fetch one whole block and three quarters of another.' },
      { cap:'7/4 = 4/4 + 3/4 = 1 and 3/4.' },
    ]},
    { scene:'Toothy works it the other way.', panels:[
      { who:'toothy', say:'So two and a half blocks is… two wholes is four halves, plus one more.' },
      { who:'chef', say:'Five halves. 5/2. That is an IMPROPER fraction — top heavier than the bottom.' },
      { who:'toothy', say:'And 9/3 is just three whole blocks, with nothing left over.' },
      { who:'chef', say:'Exactly. Now please stop and start the pastry.' },
    ]},
  ]},

{ id:'s2b4', stage:2, before:7, icon:'📕', name:'Make the Bottoms Match',
  teaches:'Adding and subtracting fractions', where:'The Ningy-Ningy truck, two half-empty jugs',
  pages:[
    { scene:'Chef Bil is pouring one jug into another.', panels:[
      { who:'chef', say:'Half a jug and a quarter of a jug. How much is that?' },
      { who:'freckles', say:'Three quarters. But I cannot see how to write it.' },
      { who:'chef', say:'You cannot add halves to quarters while they are different sizes.' },
      { who:'chef', say:'So turn the half into quarters first: 1/2 is 2/4.' },
    ]},
    { scene:'Freckles writes it out along the side of the truck.', panels:[
      { cap:'1/2 + 1/4 → 2/4 + 1/4 = 3/4.  Match the bottoms, then add the tops.' },
      { who:'freckles', say:'And taking away is the same. 5/6 − 1/3 → 5/6 − 2/6 = 3/6.' },
      { who:'chef', say:'Right. And never add the bottoms. The bottom only names the piece size.' },
      { who:'freckles', say:'Half plus a quarter is three quarters, not two sixths. That would be smaller!' },
    ]},
  ]},

{ id:'s2b5', stage:2, before:9, icon:'📗', name:'Lots of a Bit',
  teaches:'Multiplying fractions by whole numbers', where:'Milbil Café, five orders of cake',
  pages:[
    { scene:'Five milbils have each ordered a third of a cake.', panels:[
      { who:'royal', say:'Five orders, a third each. How many cakes do I cut?' },
      { who:'giggle', say:'Five thirds. 5 × 1/3 = 5/3.' },
      { who:'royal', say:'And how many whole cakes is five thirds?' },
      { who:'giggle', say:'Three thirds make one, so one whole cake and two thirds left over.' },
    ]},
    { scene:'Royal takes another order.', panels:[
      { who:'royal', say:'Now four orders of three eighths each.' },
      { who:'giggle', say:'Four lots of three eighths — that is twelve eighths.' },
      { who:'royal', say:'You multiplied the top and left the bottom alone. Which is the rule.' },
      { cap:'A whole number times a fraction: multiply the top, keep the bottom.' },
    ]},
  ]},

{ id:'s2b6', stage:2, before:11, icon:'📘', name:'Line Up the Dots',
  teaches:'Decimals and operations', where:'The Ningy-Ningy till, end of the day',
  pages:[
    { scene:'Chef Bil is adding up takings and has written the numbers crookedly.', panels:[
      { who:'chef', say:'Three twenty-five and one fifty. I keep getting different answers.' },
      { who:'scoop', say:'Because your dots are not lined up. Everything hangs off the dot.' },
      { who:'scoop', say:'Write 1.5 as 1.50 so both have two columns after it.' },
      { who:'chef', say:'3.25 and 1.50… four seventy-five.' },
    ]},
    { scene:'Scoop rules a vertical line straight through both dots.', panels:[
      { who:'scoop', say:'Hundredths under hundredths, tenths under tenths, ones under ones.' },
      { who:'chef', say:'And ten take two thirty-five?' },
      { who:'scoop', say:'7.65. Check by adding back — 7.65 and 2.35 makes ten.' },
      { cap:'A decimal is a fraction in disguise: 0.25 is 25/100, which is a quarter.' },
    ]},
  ]},

{ id:'s2b7', stage:2, before:13, icon:'📙', name:'Everything Half Price',
  teaches:'Percentages', where:'Milbil Café, the end-of-day sale',
  pages:[
    { scene:'A big handwritten sign in the window: 50% OFF.', panels:[
      { who:'royal', say:'Fifty per cent. Per cent means "out of a hundred".' },
      { who:'giggle', say:'Like a century. Or a hundred cents in a dollar.' },
      { who:'royal', say:'Exactly. So 50% is fifty out of a hundred, which is half.' },
      { art:'percent', cap:'Fifty of the hundred squares, coloured in.' },
    ]},
    { scene:'Giggle starts pricing things up.', panels:[
      { who:'royal', say:'Four to know by heart. 50% halve it. 25% halve it twice.' },
      { who:'royal', say:'10% divide by ten. 1% divide by a hundred.' },
      { who:'giggle', say:'Then 30% is three lots of 10%, and 75% is 50% plus 25%.' },
      { who:'royal', say:'And 45% is 40% plus 5%. You can build nearly anything from those four.' },
    ]},
  ]},

{ id:'s2b8', stage:2, before:15, icon:'📕', name:'Twenty Per Cent Off',
  teaches:'Percentage discounts', where:'Milbil Town, the sales',
  pages:[
    { scene:'Cosy is holding a coat with a big orange sticker on it.', panels:[
      { who:'cosy', say:'Seventy-five dollars, twenty per cent off. So I pay fifteen?' },
      { who:'scoop', say:'No — fifteen is what comes OFF. You still pay the rest.' },
      { who:'cosy', say:'Oh. Seventy-five take fifteen. Sixty dollars.' },
      { who:'scoop', say:'That is the bit everybody gets wrong. Two steps, not one.' },
    ]},
    { scene:'Scoop writes the two steps on the receipt.', panels:[
      { cap:'1. Work out the discount.   2. Take it off the price.' },
      { who:'scoop', say:'Or do it in one: 20% off means you pay 80% of it.' },
      { who:'cosy', say:'80% of seventy-five… 10% is 7.50, so 80% is sixty. Same answer.' },
      { who:'scoop', say:'Both work. Use whichever you trust more at the till.' },
    ]},
  ]},

{ id:'s2b9', stage:2, before:17, icon:'📗', name:'Which One Is Cheaper?',
  teaches:'Best buys and change', where:"Billy's, in front of the drinks fridge",
  pages:[
    { scene:'Two bottles, two prices, one undecided milbil.', panels:[
      { who:'giggle', say:'500 mL for two dollars, or a whole litre for three fifty. Which is better?' },
      { who:'scoop', say:'Put them on the same footing. Two of the small ones is a litre — for four dollars.' },
      { who:'giggle', say:'And the big one is three fifty for the same amount. So the big one wins.' },
      { who:'scoop', say:'Always compare the same quantity. Otherwise you are guessing.' },
    ]},
    { scene:'Giggle pays and waits for change.', panels:[
      { who:'giggle', say:'Three fifty from a ten. How much back?' },
      { who:'scoop', say:'Count UP. $3.50 and 50c is $4, and six more is $10.' },
      { who:'giggle', say:'Six dollars fifty.' },
      { cap:'Counting up beats taking away, every time, at a till.' },
    ]},
  ]},

{ id:'s2b10', stage:2, before:19, icon:'📙', name:'Close Enough in the Shop',
  teaches:'Estimating with fractions and percentages', where:'Milbil Town, a very long receipt',
  pages:[
    { scene:'Chomp is checking a bill in the doorway.', panels:[
      { who:'chomp', say:'Forty-eight per cent off two hundred dollars. I need a calculator.' },
      { who:'hattie', say:'You need a rough answer. 48% is nearly a half.' },
      { who:'chomp', say:'Half of two hundred is a hundred. So about a hundred off.' },
      { who:'hattie', say:'And now you would notice instantly if the till said twenty.' },
    ]},
    { scene:'Hattie keeps going while the queue builds.', panels:[
      { who:'hattie', say:'9% of 300? Call it 10% — thirty. The real answer is just under.' },
      { who:'chomp', say:'And $39.95 at half price is about twenty dollars.' },
      { who:'hattie', say:'Round to something friendly, work it out, then check the real answer is near it.' },
      { cap:'Estimating is not being lazy. It is how you catch a wrong answer.' },
    ]},
  ]},

// ---------------------------------------------------------------- stage 3 ---
{ id:'s3b1', stage:3, before:1, icon:'📗', name:'How Long Is a Milbil?',
  teaches:'Metric units', where:'The school hall, measuring everybody',
  pages:[
    { scene:'Scoop has a tape and a clipboard. Chomp is standing very straight.', panels:[
      { who:'scoop', say:'Eighty-five centimetres. Which is nought point eight five metres.' },
      { who:'chomp', say:'How do you keep swapping between them so easily?' },
      { who:'scoop', say:'Because the names tell you. CENTI means a hundredth. A hundred cm to a metre.' },
      { who:'scoop', say:'MILLI means a thousandth. KILO means a thousand.' },
    ]},
    { scene:'Chomp checks it against the bag of flour in the kitchen.', panels:[
      { who:'chomp', say:'So a KILOgram is a thousand grams. And a MILLIlitre is a thousandth of a litre.' },
      { who:'scoop', say:'Which makes 1.5 L 1500 mL, and 750 g 0.75 kg.' },
      { who:'chomp', say:'And you pick whichever one makes the number tidy.' },
      { cap:'milli = a thousandth · centi = a hundredth · kilo = a thousand' },
    ]},
  ]},

{ id:'s3b2', stage:3, before:3, icon:'📘', name:'Fence It or Turf It',
  teaches:'Perimeter and area', where:'Milbil Garden, a new vegetable patch',
  pages:[
    { scene:'Sprouty has a roll of fencing and a roll of turf and one rectangle of dirt.', panels:[
      { who:'sprouty', say:'Six metres one way, four the other. How much fence do I need?' },
      { who:'scoop', say:'Walk right round the edge and add up every side. 6 + 4 + 6 + 4.' },
      { who:'sprouty', say:'Twenty metres of fence.' },
      { art:'rect', cap:'Perimeter is the fence. Area is the carpet.' },
    ]},
    { scene:'Scoop unrolls the turf.', panels:[
      { who:'scoop', say:'Turf is different. That is the space inside — long times short.' },
      { who:'scoop', say:'6 × 4 = 24 square metres. That little 2 means squares, not a line.' },
      { who:'sprouty', say:'Twenty metres of fence and twenty-four square metres of turf.' },
      { who:'scoop', say:'Different KINDS of number. One is a line, one is a surface.' },
    ]},
  ]},

{ id:'s3b3', stage:3, before:5, icon:'📙', name:'Cut It Into Rectangles',
  teaches:'Area of compound shapes', where:'Milbil Town, carpeting an L-shaped room',
  pages:[
    { scene:'Hattie is staring at a floor plan shaped like an L.', panels:[
      { who:'hattie', say:'It is not a rectangle. There is no formula for whatever this is.' },
      { who:'scoop', say:'Then draw a line and make it two rectangles.' },
      { who:'hattie', say:'Four by three, and two by three. Twelve and six.' },
      { who:'scoop', say:'Eighteen square metres. Work out each piece and add them.' },
    ]},
    { scene:'Scoop shows the other way round.', panels:[
      { who:'scoop', say:'Or take the big rectangle and cut a bite out of it.' },
      { who:'scoop', say:'Six by five is thirty, take away the two-by-two corner — twenty-six.' },
      { who:'hattie', say:'So either add the pieces, or subtract the missing bit.' },
      { cap:'Any straight-sided shape can be chopped into rectangles. Then it is just times and add.' },
    ]},
  ]},

{ id:'s3b4', stage:3, before:7, icon:'📕', name:'Same Fence, Different Garden',
  teaches:'Comparing lengths and areas', where:'Milbil Garden, two plots and one roll of fence',
  pages:[
    { scene:'Sprouty has sixteen metres of fencing and a decision to make.', panels:[
      { who:'sprouty', say:'Sixteen metres of fence. I could do six by two, or four by four.' },
      { who:'brainy', say:'Both have a perimeter of sixteen. But work out the areas.' },
      { who:'sprouty', say:'Six by two is twelve. Four by four is… sixteen!' },
      { who:'brainy', say:'Same fence, four extra square metres of garden.' },
    ]},
    { scene:'Sprouty starts pacing out the square.', panels:[
      { who:'sprouty', say:'So equal perimeters do NOT mean equal areas.' },
      { who:'brainy', say:'Not even close. The squarer you make it, the more you fit inside.' },
      { who:'sprouty', say:'And a long skinny one wastes the fence.' },
      { cap:'Perimeter and area are different measurements. One does not fix the other.' },
    ]},
  ]},

{ id:'s3b5', stage:3, before:9, icon:'📗', name:'A Thousand Little Cubes',
  teaches:'Volume and capacity', where:'Milbil Cooking, a square plastic tub',
  pages:[
    { scene:'Chef Bil is filling a tub with centimetre cubes.', panels:[
      { who:'chef', say:'Ten across, ten back, ten up. How many cubes have I used?' },
      { who:'toothy', say:'Ten times ten times one hundred… no. Ten times ten is a hundred, times ten is a thousand.' },
      { who:'chef', say:'A thousand cubic centimetres. Long times wide times tall.' },
      { who:'toothy', say:'Three measurements instead of two, because it is a solid.' },
    ]},
    { scene:'Chef Bil tips the cubes out and pours water in instead.', panels:[
      { who:'chef', say:'Now guess how much water it holds.' },
      { who:'toothy', say:'…A thousand millilitres? A whole litre?' },
      { who:'chef', say:'Exactly one litre. One cubic centimetre holds exactly one millilitre.' },
      { cap:'1 cm³ = 1 mL, so 1000 cm³ = 1 litre. Volume and capacity are the same thing measured twice.' },
    ]},
  ]},

{ id:'s3b6', stage:3, before:11, icon:'📘', name:'The Corner of the Page',
  teaches:'Angles', where:'The art room, one very wonky shelf',
  pages:[
    { scene:'Cosy is holding a shelf up. Hattie is holding a piece of paper against it.', panels:[
      { who:'hattie', say:'Use the corner of this page. That corner is exactly ninety degrees.' },
      { who:'cosy', say:'And if it matches, the shelf is straight?' },
      { who:'hattie', say:'Then it is a right angle. Four of them make a full turn — three hundred and sixty.' },
      { art:'angles', cap:'A right angle is 90°. A straight line is two of them: 180°.' },
    ]},
    { scene:'Hattie explains what that buys you.', panels:[
      { who:'hattie', say:'Two angles on a straight line must add to 180. So if one is 128, the other is 52.' },
      { who:'cosy', say:'And all the way round a point adds to 360.' },
      { who:'hattie', say:'Which means you can always find the missing one by taking the others away.' },
      { cap:'Straight line 180° · all the way round 360° · a triangle 180°.' },
    ]},
  ]},

{ id:'s3b7', stage:3, before:13, icon:'📙', name:'Crossed Lines',
  teaches:'Vertically opposite angles', where:'Milbil Town, a crossroads',
  pages:[
    { scene:'Two roads crossing, and Scoop with a protractor.', panels:[
      { who:'scoop', say:'This corner is seventy degrees. What is the one straight across from it?' },
      { who:'sunny', say:'I would have to measure it.' },
      { who:'scoop', say:'You would not. Opposite corners are always equal. It is seventy too.' },
      { who:'sunny', say:'Why?' },
    ]},
    { scene:'Scoop draws the straight line through it.', panels:[
      { who:'scoop', say:'This one and that one sit on a straight line, so they add to 180.' },
      { who:'scoop', say:'So the next one is 110. And the one after THAT is back to 70.' },
      { who:'sunny', say:'So it goes 70, 110, 70, 110 all the way round. Adding to 360.' },
      { cap:'Cross two lines and you only ever need one angle. The rest follow.' },
    ]},
  ]},

{ id:'s3b8', stage:3, before:15, icon:'📕', name:'Across Then Up',
  teaches:'The Cartesian plane', where:'Milbil Go, reading the map',
  pages:[
    { scene:'Sporty is lost. Brainy has the map.', panels:[
      { who:'brainy', say:'The café is at (3, 5). Across three, up five.' },
      { who:'sporty', say:'Or up three and across five?' },
      { who:'brainy', say:'No — ACROSS always comes first. x then y. Get it backwards and you end up in the lake.' },
      { who:'sporty', say:'Across the hall, then up the stairs. I can remember that.' },
    ]},
    { scene:'Brainy unfolds the rest of the map, which goes negative.', panels:[
      { who:'brainy', say:'The map carries on left and down too. That is where negatives come in.' },
      { who:'brainy', say:'(−3, 4) is three LEFT and four up. (2, −5) is two right and five DOWN.' },
      { who:'sporty', say:'And moving a point just changes the numbers. Five right adds five to x.' },
      { who:'brainy', say:'Four down takes four off y — and y can drop below zero.' },
    ]},
  ]},

{ id:'s3b9', stage:3, before:17, icon:'📗', name:'Slice It And See',
  teaches:'Cross-sections and transformations', where:'Milbil Cooking, a very long carrot',
  pages:[
    { scene:'Chef Bil is chopping. Petal is watching the cut faces.', panels:[
      { who:'petal', say:'Every slice is the same circle, all the way along.' },
      { who:'chef', say:'Because it is a prism. A prism has the same cross-section from end to end.' },
      { who:'petal', say:'So a triangular prism slices into triangles, and a cube into squares.' },
      { who:'chef', say:'Slice it parallel to the end and you get the end shape, every time.' },
    ]},
    { scene:'Petal starts arranging the slices on the board.', panels:[
      { who:'petal', say:'If I slide them along without turning them — is that a special word?' },
      { who:'chef', say:'A translation. Flip one over and it is a reflection. Spin it and it is a rotation.' },
      { who:'petal', say:'None of which change the size. Just where it is and which way it faces.' },
      { who:'chef', say:'And if they fit together with no gaps, you have made a tessellation. Like tiles.' },
    ]},
  ]},

{ id:'s3b10', stage:3, before:19, icon:'📙', name:'The 15:45 Train',
  teaches:'Timetables and duration', where:'Milbil Town station',
  pages:[
    { scene:'Cosy is reading the departures board. It is all 24-hour time.', panels:[
      { who:'cosy', say:'Fifteen forty-five. There is no such time as quarter to sixteen.' },
      { who:'brainy', say:'It just keeps counting past twelve. 1 pm is 13:00, so 3:45 pm is 15:45.' },
      { who:'cosy', say:'And the morning?' },
      { who:'brainy', say:'The morning stays the same, with a nought in front. 9:20 am is 09:20.' },
    ]},
    { scene:'They work out how long the wait is.', panels:[
      { who:'cosy', say:'It is 08:45 now and the train gets in at 10:20. How long is that?' },
      { who:'brainy', say:'Hop to the next whole hour first. 08:45 to 09:00 is fifteen minutes.' },
      { who:'brainy', say:'Then a full hour to 10:00, and twenty more. Ninety-five minutes.' },
      { cap:'Hop to the hour, count the whole hours, then add the leftover minutes.' },
    ]},
  ]},

// ---------------------------------------------------------------- stage 4 ---
{ id:'s4b1', stage:4, before:1, icon:'📘', name:'Two Milbils, Two Answers',
  teaches:'Order of operations', where:'Milbil Café, at the till',
  pages:[
    { scene:'Chomp and Wizzle are adding up the same bill and have fallen out.', panels:[
      { who:'chomp', say:'Three coffees and four cakes at two dollars. 3 + 4 × 2. Fourteen dollars.' },
      { who:'wizzle', say:'Eleven dollars.' },
      { who:'chomp', say:'It cannot be both!' },
      { who:'wizzle', say:'No. Which is why everybody agreed on an order a very long time ago.' },
    ]},
    { scene:'Wizzle writes BIDMAS up the side of the menu.', panels:[
      { art:'bidmas', cap:'Brackets, Indices, Divide and Multiply, Add and Subtract.' },
      { who:'wizzle', say:'Multiplying happens before adding. 4 × 2 = 8, then 3 + 8 = 11.' },
      { who:'chomp', say:'So I went left to right and that was the mistake.' },
      { who:'wizzle', say:'And brackets beat everything. (3 + 4) × 2 really is fourteen.' },
    ]},
  ]},

{ id:'s4b2', stage:4, before:3, icon:'📗', name:'Keep Both Sides Equal',
  teaches:'Finding the unknown', where:'The science room, one pair of scales',
  pages:[
    { scene:'Scoop has balanced a mystery parcel and seven weights against twelve weights.', panels:[
      { who:'scoop', say:'The parcel plus seven balances twelve. How heavy is the parcel?' },
      { who:'starry', say:'Take seven off. But take it off BOTH sides, or it tips.' },
      { art:'balance', cap:'Whatever you do to one side, do to the other.' },
      { who:'scoop', say:'Twelve take seven is five. The parcel is five.' },
    ]},
    { scene:'Starry sets up the times-table version.', panels:[
      { who:'starry', say:'Now three identical parcels balance twenty-one.' },
      { who:'scoop', say:'Then one parcel is twenty-one divided by three. Seven.' },
      { who:'starry', say:'Adding is undone by subtracting. Times is undone by dividing.' },
      { cap:'Find the missing number by doing the opposite — to both sides.' },
    ]},
  ]},

{ id:'s4b3', stage:4, before:5, icon:'📙', name:'Undo It Backwards',
  teaches:'Two-step unknowns', where:'Milbil Town, a parcel and a puzzle',
  pages:[
    { scene:'Starry has written 2 × ? + 1 = 11 on the board.', panels:[
      { who:'toothy', say:'Two steps. I do not know which to undo first.' },
      { who:'starry', say:'Walk the sum forwards: you doubled it, THEN added one.' },
      { who:'starry', say:'So undo it backwards. Take the one off first.' },
      { who:'toothy', say:'Eleven take one is ten. Then halve it. Five!' },
    ]},
    { scene:'Starry adds a bracket to make it harder.', panels:[
      { who:'starry', say:'Now 2 × (? + 5) = 18.' },
      { who:'toothy', say:'The bracket is being doubled, so the bracket must be nine.' },
      { who:'toothy', say:'And if ? + 5 is nine, then ? is four.' },
      { cap:'Last thing done, first thing undone. Backwards through the sum.' },
    ]},
  ]},

{ id:'s4b4', stage:4, before:7, icon:'📕', name:'Hopping Along',
  teaches:'Growing patterns', where:'The hopscotch grid behind the school',
  pages:[
    { scene:'Sporty is hopping. Sprouty is keeping score.', panels:[
      { who:'sporty', say:'Twelve! Fifteen! Eighteen! …What comes next?' },
      { art:'hops', cap:'Every hop is the same size, so the pattern does the work.' },
      { who:'sprouty', say:'Twenty-one. You are adding three every time.' },
      { who:'sporty', say:'I did not even have to think about it.' },
    ]},
    { scene:'Sprouty lays out matchsticks in a growing pattern instead.', panels:[
      { who:'sprouty', say:'Three sticks, then five, then seven. How many in the next?' },
      { who:'sporty', say:'Nine. Two more each time.' },
      { who:'sprouty', say:'That is a GROWING pattern — it is made of shapes, but it is still a rule.' },
      { who:'sporty', say:'And 1, 4, 9, 16 grows by a different amount each time. Those are squares.' },
    ]},
  ]},

{ id:'s4b5', stage:4, before:9, icon:'📗', name:'What Is the Rule?',
  teaches:'Describing rules', where:'The library, a sequence on the board',
  pages:[
    { scene:'Brainy has written 2, 5, 11, 23 and is saying nothing.', panels:[
      { who:'snooze', say:'Add three. …No. Add six. …No.' },
      { who:'brainy', say:'The gaps are 3, 6, 12. They are doubling, so it is not a plain "add".' },
      { who:'snooze', say:'Then what IS it?' },
      { who:'brainy', say:'Double it and add one. 2×2+1 = 5. 5×2+1 = 11. 11×2+1 = 23.' },
    ]},
    { scene:'Brainy writes an easier one underneath.', panels:[
      { who:'brainy', say:'Always check the gaps first. Same gap every time means "add something".' },
      { who:'snooze', say:'80, 40, 20, 10 — the gaps shrink, so it must be halving.' },
      { who:'brainy', say:'And rules work on decimals and fractions too. 0.5, 1.0, 1.5 is "add a half".' },
      { cap:'Find the rule, then you can carry on for ever without drawing anything.' },
    ]},
  ]},

{ id:'s4b6', stage:4, before:11, icon:'📘', name:'The Digit Trick',
  teaches:'Divisibility', where:'Milbil Café, splitting a very large bill',
  pages:[
    { scene:'A bill for $234 and three milbils looking at it.', panels:[
      { who:'royal', say:'Two hundred and thirty-four. Does that split three ways?' },
      { who:'brainy', say:'Add the digits. Two, three, four — that is nine.' },
      { who:'brainy', say:'Nine divides by three, so 234 does too.' },
      { who:'royal', say:'You did not divide anything!' },
    ]},
    { scene:'Brainy lists the rest of the shortcuts.', panels:[
      { cap:'÷2 — ends in an even digit.   ÷5 — ends in 0 or 5.   ÷10 — ends in 0.' },
      { cap:'÷3 — the digits add to a multiple of 3.   ÷9 — the digits add to a multiple of 9.' },
      { who:'brainy', say:'And nine divides by nine as well, so 234 splits nine ways too.' },
      { who:'royal', say:'It does not help me pay it, but it is very satisfying.' },
    ]},
  ]},

{ id:'s4b7', stage:4, before:13, icon:'📕', name:'Two Classes, One Graph',
  teaches:'Comparing data sets', where:'The school hall, results on the wall',
  pages:[
    { scene:'Two sets of scores pinned side by side.', panels:[
      { who:'freckles', say:'Class A scored 5, 6, 7. Class B scored 4, 6, 8. Both add to eighteen.' },
      { who:'brainy', say:'Same total. So are they the same?' },
      { who:'freckles', say:'…No. Class B is more spread out. Four to eight, not five to seven.' },
      { who:'brainy', say:'That spread has a name: the RANGE. Biggest take smallest.' },
    ]},
    { scene:'Brainy writes both ranges underneath.', panels:[
      { cap:'Class A: range 2.   Class B: range 4.   Same total, very different classes.' },
      { who:'freckles', say:'So a total on its own does not tell you much.' },
      { who:'brainy', say:'Nor does one number of any kind. You need the middle AND the spread.' },
      { who:'freckles', say:'And the MODE — whichever score turned up most often.' },
    ]},
  ]},

{ id:'s4b8', stage:4, before:15, icon:'📗', name:'Nine Out of Ten Milbils',
  teaches:'Reading statistics critically', where:'Milbil Town, a very large billboard',
  pages:[
    { scene:'A poster reads: NINE OUT OF TEN MILBILS PREFER IT.', panels:[
      { who:'giggle', say:'Nine out of ten! That is almost everybody.' },
      { who:'brainy', say:'Out of how many, though? They asked ten milbils.' },
      { who:'giggle', say:'Ten? Out of the whole town?' },
      { who:'brainy', say:'And we do not know WHICH ten, or who paid for the poster.' },
    ]},
    { scene:'Brainy points at the graph in the corner.', panels:[
      { who:'brainy', say:'Look at the scale. It starts at ninety, not nought.' },
      { who:'giggle', say:'So that enormous bar is actually only a bit taller than the other one.' },
      { who:'brainy', say:'Cut the bottom off a graph and you can make anything look dramatic.' },
      { cap:'Ask: how many were asked, who were they, and where does the scale start?' },
    ]},
  ]},

{ id:'s4b9', stage:4, before:17, icon:'📙', name:'What Are the Odds?',
  teaches:'Probability', where:'The school fete, the lucky dip',
  pages:[
    { scene:'A bucket, five tickets, and a queue.', panels:[
      { who:'sporty', say:'Two red tickets and three blue. What is my chance of a red?' },
      { who:'brainy', say:'The ones you want over all the ones there are. Two out of five. 2/5.' },
      { who:'sporty', say:'And as a percentage?' },
      { who:'brainy', say:'2/5 is 0.4, which is forty per cent. Same chance, three ways of saying it.' },
    ]},
    { scene:'Sporty tries to find the limits.', panels:[
      { who:'sporty', say:'What is the chance of rolling a seven on a normal dice?' },
      { who:'brainy', say:'Nought. There is no seven, so it cannot happen.' },
      { who:'sporty', say:'And something certain?' },
      { who:'brainy', say:'One. Chance runs from 0 to 1 — or 0% to 100% — and never leaves that stretch.' },
    ]},
  ]},

{ id:'s4b10', stage:4, before:19, icon:'📕', name:'A Hundred Flips',
  teaches:'Chance experiments', where:'The classroom, one coin and a tally chart',
  pages:[
    { scene:'Starry has flipped a coin ten times and got seven heads.', panels:[
      { who:'starry', say:'Seven heads out of ten. This coin is bent.' },
      { who:'brainy', say:'Ten flips is nothing. Short runs are lumpy — that is normal.' },
      { who:'starry', say:'But I EXPECTED five.' },
      { who:'brainy', say:'Expected is what you get on average, not what you get every time.' },
    ]},
    { scene:'They flip it another ninety times.', panels:[
      { who:'starry', say:'Fifty-four heads out of a hundred. Much closer.' },
      { who:'brainy', say:'And it would be closer still after a thousand. More trials, less wobble.' },
      { who:'starry', say:'So you can never prove a coin is fair from ten flips.' },
      { cap:'Expected tells you where results settle. It does not promise any single run.' },
    ]},
  ]},

];

export const BOOK = Object.fromEntries(BOOKS.map(b => [b.id, b]));
export const ALL_BOOKS = BOOKS;
export const getBook = (id) => BOOK[id] || null;
export const bookBefore = (stage, n) => BOOKS.find(b => b.stage === stage && b.before === n) || null;
export const booksOf = (stage) => BOOKS.filter(b => b.stage === stage);

// --------------------------------------------------------------- drawing ---

/** One panel of a comic. */
export function panelHTML(p, i){
  if (p.art) return `<figure class="panel art-panel">${artFor(p.art)}${p.cap ? `<figcaption>${esc(p.cap)}</figcaption>` : ''}</figure>`;
  if (!p.who) return `<div class="panel cap-panel">${esc(p.cap ?? '')}</div>`;
  const c = CAST[p.who];
  return `<div class="panel say-panel${i % 2 ? ' flip' : ''}">
    <div class="panel-who">${castHTML(p.who)}<small>${esc(c?.name ?? '')}</small></div>
    <p class="panel-say">${esc(p.say ?? '')}</p>
  </div>`;
}

/** One page of a comic: the scene-setting line, then the panels. */
export function pageHTML(page){
  return `${page.scene ? `<p class="scene">${esc(page.scene)}</p>` : ''}
    <div class="panels">${page.panels.map(panelHTML).join('')}</div>`;
}
