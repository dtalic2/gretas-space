// ---------- The guided tour ----------
//
// Each stage is a walk somewhere. You come in at one end, every lesson takes
// you a bit further along the path, and between the lessons you pass things —
// a café, a noticeboard, the Ningy-Ningy canteen parked up by the pond. When
// the stage ends you have walked out the other side, and the next one starts
// somewhere else entirely.
//
//   1  The Park      in through the gates, round the pond, out past the oaks
//   2  The Beach     down the dunes, along the sand, up the lighthouse steps
//   3  The Swamp     onto the boardwalk, through the reeds, over the bridge
//   4  The Mountain  up through the pines, past the falls, to the summit
//
// A `stop` sits after the lesson named in `after`, so the walk and the lessons
// alternate. The drawings are inline SVG against the theme's own colour
// variables, so they turn into chalk on the Blackboard theme and glow in Night
// Mode without a second copy of anything.

const INK = 'var(--ink)';
const MUTE = 'var(--muted)';

const glyph = (inner) =>
  `<svg class="stop-svg" viewBox="0 0 64 48" role="img" aria-hidden="true">${inner}</svg>`;

const scene = (inner) =>
  `<svg class="place-svg" viewBox="0 0 320 96" role="img" aria-hidden="true">${inner}</svg>`;

// ---------------------------------------------------------------- glyphs ---
// Small, flat and reused across places where the thing is the same thing.

export const GLYPHS = {
  gate: () => glyph(`
    <path d="M14 40 V14 M50 40 V14" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M14 18 Q32 6 50 18" stroke="${INK}" stroke-width="2.5" fill="none"/>
    ${[20,26,32,38,44].map(x => `<path d="M${x} 40 V20" stroke="${MUTE}" stroke-width="1.6"/>`).join('')}
    <path d="M6 40 H58" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`),

  pond: () => glyph(`
    <ellipse cx="32" cy="30" rx="22" ry="11" fill="var(--accent)" opacity=".35" stroke="${INK}" stroke-width="2"/>
    <path d="M18 30 q4 -3 8 0 M38 33 q4 -3 8 0" stroke="${INK}" stroke-width="1.6" fill="none"/>
    <path d="M40 22 q3 -5 6 0 q-3 2 -6 0Z" fill="var(--accent)"/>
    <circle cx="26" cy="24" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`),

  bandstand: () => glyph(`
    <path d="M12 38 H52" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M16 38 V24 M32 38 V24 M48 38 V24" stroke="${INK}" stroke-width="2.2"/>
    <path d="M10 24 Q32 8 54 24 Z" fill="var(--accent)" opacity=".5" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="32" cy="10" r="2.4" fill="${INK}"/>`),

  cafe: () => glyph(`
    <rect x="14" y="20" width="24" height="18" rx="2" fill="var(--tint)" stroke="${INK}" stroke-width="2"/>
    <path d="M38 24 h6 a4 4 0 0 1 0 8 h-6" fill="none" stroke="${INK}" stroke-width="2"/>
    <path d="M20 16 q2 -4 0 -7 M27 16 q2 -4 0 -7" stroke="${MUTE}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M10 40 H48" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`),

  canteen: () => glyph(`
    <rect x="8" y="18" width="34" height="16" rx="3" fill="var(--accent)" opacity=".6" stroke="${INK}" stroke-width="2"/>
    <path d="M42 24 h8 l4 6 v4 h-12 Z" fill="var(--tint)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="13" y="22" width="12" height="7" rx="1" fill="#fff" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="19" cy="37" r="4" fill="#fff" stroke="${INK}" stroke-width="2"/>
    <circle cx="46" cy="37" r="4" fill="#fff" stroke="${INK}" stroke-width="2"/>`),

  sign: () => glyph(`
    <rect x="12" y="12" width="40" height="20" rx="2" fill="var(--tint)" stroke="${INK}" stroke-width="2"/>
    ${[18,23,28].map(y => `<path d="M18 ${y} H46" stroke="${MUTE}" stroke-width="1.6"/>`).join('')}
    <path d="M32 32 V42" stroke="${INK}" stroke-width="2.5"/>
    <path d="M24 42 H40" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`),

  tree: () => glyph(`
    <path d="M32 42 V28" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="32" cy="20" r="13" fill="var(--accent)" opacity=".55" stroke="${INK}" stroke-width="2"/>
    <circle cx="23" cy="25" r="7" fill="var(--accent)" opacity=".45" stroke="${INK}" stroke-width="1.6"/>
    <path d="M20 42 H44" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`),

  bench: () => glyph(`
    <path d="M14 24 H50 M14 30 H50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 24 V40 M46 24 V40" stroke="${INK}" stroke-width="2.4"/>
    <path d="M14 18 H50" stroke="${MUTE}" stroke-width="2.4" stroke-linecap="round"/>`),

  bridge: () => glyph(`
    <path d="M6 34 Q32 12 58 34" fill="none" stroke="${INK}" stroke-width="3"/>
    ${[16,26,38,48].map(x => `<path d="M${x} ${x===16||x===48?28:22} V38" stroke="${MUTE}" stroke-width="1.8"/>`).join('')}
    <path d="M6 40 H58" stroke="var(--accent)" stroke-width="2.4" opacity=".6"/>`),

  hut: () => glyph(`
    <rect x="16" y="24" width="30" height="16" fill="var(--tint)" stroke="${INK}" stroke-width="2"/>
    <path d="M12 24 L31 12 L50 24 Z" fill="var(--accent)" opacity=".55" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="27" y="31" width="9" height="9" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`),

  pier: () => glyph(`
    <path d="M4 22 H58" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    ${[12,24,36,48].map(x => `<path d="M${x} 22 V38" stroke="${INK}" stroke-width="2.2"/>`).join('')}
    <path d="M4 40 q8 -4 14 0 q8 -4 14 0 q8 -4 14 0 q8 -4 14 0" fill="none" stroke="var(--accent)" stroke-width="2"/>`),

  icecream: () => glyph(`
    <path d="M26 24 L32 42 L38 24 Z" fill="var(--tint)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="32" cy="19" r="8" fill="var(--accent)" opacity=".6" stroke="${INK}" stroke-width="2"/>
    <circle cx="28" cy="13" r="5" fill="#fff" stroke="${INK}" stroke-width="1.8"/>`),

  lighthouse: () => glyph(`
    <path d="M24 42 L27 18 H37 L40 42 Z" fill="var(--tint)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M26 28 H38 M25 35 H39" stroke="var(--accent)" stroke-width="3"/>
    <rect x="26" y="11" width="12" height="7" rx="1.5" fill="var(--gold)" stroke="${INK}" stroke-width="1.8"/>
    <path d="M14 14 H20 M44 14 H50" stroke="var(--gold-d)" stroke-width="2" stroke-linecap="round"/>`),

  gull: () => glyph(`
    <path d="M8 26 q8 -10 16 0 q8 -10 16 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M38 36 q6 -8 12 0" fill="none" stroke="${MUTE}" stroke-width="2.2" stroke-linecap="round"/>`),

  reeds: () => glyph(`
    ${[16,24,32,40,48].map((x,i) => `<path d="M${x} 42 Q${x + (i%2?3:-3)} 26 ${x} ${12 + i*2}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
       <ellipse cx="${x}" cy="${11 + i*2}" rx="2.4" ry="5" fill="var(--accent)" opacity=".6"/>`).join('')}
    <path d="M6 42 H58" stroke="var(--accent)" stroke-width="2.2" opacity=".5"/>`),

  frog: () => glyph(`
    <ellipse cx="32" cy="30" rx="15" ry="11" fill="var(--accent)" opacity=".6" stroke="${INK}" stroke-width="2"/>
    <circle cx="26" cy="20" r="5" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="38" cy="20" r="5" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="26" cy="20" r="1.8" fill="${INK}"/><circle cx="38" cy="20" r="1.8" fill="${INK}"/>
    <path d="M26 33 q6 4 12 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`),

  boardwalk: () => glyph(`
    <path d="M10 42 L22 16 M54 42 L42 16" stroke="${INK}" stroke-width="2.4"/>
    ${[18,24,30,36].map((y,i) => `<path d="M${13 + i*2.4} ${42 - i*6.5} H${51 - i*2.4}" stroke="${INK}" stroke-width="2"/>`).join('')}`),

  pines: () => glyph(`
    ${[[20,0],[32,-4],[44,0]].map(([x,d]) => `<path d="M${x} ${40+d} L${x-8} ${40+d} L${x} ${14+d} L${x+8} ${40+d} Z" fill="var(--accent)" opacity=".55" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`).join('')}
    <path d="M8 44 H56" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`),

  waterfall: () => glyph(`
    <path d="M18 8 H46 V18 Q32 24 18 18 Z" fill="${MUTE}" opacity=".3" stroke="${INK}" stroke-width="1.8"/>
    ${[24,32,40].map(x => `<path d="M${x} 18 V38" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" opacity=".7"/>`).join('')}
    <ellipse cx="32" cy="41" rx="16" ry="5" fill="var(--accent)" opacity=".35" stroke="${INK}" stroke-width="1.8"/>`),

  cairn: () => glyph(`
    <ellipse cx="32" cy="40" rx="14" ry="4" fill="${MUTE}" opacity=".4"/>
    <path d="M22 38 h20 l-3 -7 h-14 Z" fill="var(--tint)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M25 31 h14 l-3 -7 h-8 Z" fill="var(--tint)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M28 24 h8 l-3 -6 h-3 Z" fill="var(--tint)" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`),

  summit: () => glyph(`
    <path d="M6 42 L24 14 L34 28 L44 10 L58 42 Z" fill="var(--tint)" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M44 10 L50 22 H38 Z" fill="#fff" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M44 10 V2 M44 3 h8 v4 h-8" fill="var(--gold)" stroke="${INK}" stroke-width="1.6"/>`),
};

export const glyphFor = (name) => (name && GLYPHS[name]) ? GLYPHS[name]() : '';

// ---------------------------------------------------------------- places ---

export const PLACES = {

  1: {
    name: 'The Park',
    walk: 'In through the gates, round the pond, out past the oaks.',
    arrive: 'The park gates are open and the path runs off between the trees.',
    leave: 'The far gate. Beyond it you can hear the sea.',
    scene: () => scene(`
      <rect width="320" height="96" fill="var(--tint)"/>
      <ellipse cx="160" cy="112" rx="210" ry="40" fill="var(--accent)" opacity=".28"/>
      <path d="M126 62 Q160 40 194 62 Z" fill="var(--accent)" opacity=".5" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M132 62 V78 M160 62 V78 M188 62 V78" stroke="${INK}" stroke-width="2"/>
      <path d="M126 78 H194" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      ${[34, 68, 268].map((x, i) => `
        <path d="M${x} 82 V62" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${x}" cy="${50 - (i % 2) * 6}" r="${17 - (i % 2) * 4}" fill="var(--accent)" opacity=".5" stroke="${INK}" stroke-width="2"/>`).join('')}
      <ellipse cx="238" cy="80" rx="36" ry="10" fill="var(--blue)" opacity=".45" stroke="${INK}" stroke-width="2"/>
      <circle cx="228" cy="77" r="3.2" fill="#fff" stroke="${INK}" stroke-width="1.5"/>
      <path d="M18 96 Q60 90 96 82 Q134 74 160 78" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="5 5" opacity=".55"/>
      <path d="M0 90 H320" stroke="${INK}" stroke-width="2" opacity=".35"/>`),
    stops: [
      { after:2,  icon:'gate',      say:'Through the iron gates. A board by the path shows the whole park.' },
      { after:4,  icon:'sign',      say:'A noticeboard, half covered in flyers for a jumble sale that already happened.' },
      { after:6,  icon:'pond',      say:'The duck pond. Something is definitely watching you from under the lily pads.' },
      { after:8,  icon:'bench',     say:'A bench with a plaque on it. Somebody liked sitting exactly here.' },
      { after:10, icon:'canteen',   say:'The Ningy-Ningy canteen is parked up by the pond, doing a roaring trade in ice blocks.' },
      { after:12, icon:'bandstand', say:'The bandstand. Empty, but the echo is excellent, so you test it.' },
      { after:14, icon:'cafe',      say:'The park café. Chomp is at the window and has clearly been there a while.' },
      { after:16, icon:'tree',      say:'The big oak. Somebody has carved a very small sum into the bark.' },
      { after:18, icon:'gate',      say:'The far gate, and a path sloping down. You can hear the sea.' },
    ],
  },

  2: {
    name: 'The Beach',
    walk: 'Down the dunes, along the sand, up the lighthouse steps.',
    arrive: 'The path drops through the dunes and the whole bay opens up in front of you.',
    leave: 'The coast road bends inland, towards somewhere greener and much wetter.',
    scene: () => scene(`
      <rect width="320" height="96" fill="var(--tint)"/>
      <path d="M0 58 H320 V96 H0 Z" fill="var(--accent)" opacity=".3"/>
      ${[64, 72, 80].map((y, i) => `<path d="M0 ${y} q20 -5 40 0 q20 5 40 0 q20 -5 40 0 q20 5 40 0 q20 -5 40 0 q20 5 40 0 q20 -5 40 0 q20 5 40 0" fill="none" stroke="${INK}" stroke-width="1.6" opacity="${0.45 - i * 0.1}"/>`).join('')}
      <path d="M0 96 Q80 76 180 86 Q260 92 320 84 V96 Z" fill="var(--gold)" opacity=".4"/>
      <path d="M232 86 L236 36 H250 L254 86 Z" fill="#fff" opacity=".8" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M236 56 H250 M235 68 H251" stroke="var(--red)" stroke-width="3.5" opacity=".7"/>
      <rect x="235" y="26" width="16" height="10" rx="2" fill="var(--gold)" stroke="${INK}" stroke-width="1.8"/>
      <path d="M40 58 H140" stroke="${INK}" stroke-width="3"/>
      ${[48, 72, 96, 120].map(x => `<path d="M${x} 58 V82" stroke="${INK}" stroke-width="2.2"/>`).join('')}
      <path d="M60 24 q10 -9 20 0 q10 -9 20 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`),
    stops: [
      { after:2,  icon:'gull',      say:'A gull lands on the railing and looks at you as though you owe it something.' },
      { after:4,  icon:'pier',      say:'The pier. Every plank makes a different noise.' },
      { after:6,  icon:'icecream',  say:'An ice-cream van with a very long menu and a very long queue.' },
      { after:8,  icon:'bench',     say:'A bench facing the sea, crusted with salt. You sit for a minute.' },
      { after:10, icon:'canteen',   say:'The Ningy-Ningy canteen has beaten you here and parked on the promenade.' },
      { after:12, icon:'pond',      say:'Rock pools. Crabs, three kinds of weed, and one extremely annoyed limpet.' },
      { after:14, icon:'sign',      say:'A tide board. You work out you have about an hour before the path floods.' },
      { after:16, icon:'lighthouse',say:'The lighthouse. Ninety-four steps, and the view is worth every one.' },
      { after:18, icon:'sign',      say:'The coast road bends inland. A sign says BOARDWALK, and underneath, MIND THE FROGS.' },
    ],
  },

  3: {
    name: 'The Swamp',
    walk: 'Onto the boardwalk, through the reeds, over the bridge.',
    arrive: 'The ground goes soft, then goes away entirely. Somebody has built a boardwalk over it.',
    leave: 'The boardwalk ends at a stile, and the ground starts, unmistakably, to go up.',
    scene: () => scene(`
      <rect width="320" height="96" fill="var(--tint)"/>
      <path d="M0 62 H320 V96 H0 Z" fill="var(--accent)" opacity=".28"/>
      ${[30, 60, 262, 292].map((x, i) => `
        ${[0, 7, 14].map(d => `<path d="M${x + d} 88 Q${x + d + 3} 68 ${x + d} ${46 + i * 3}" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".8"/>`).join('')}`).join('')}
      <path d="M96 96 L120 52 M224 96 L200 52" stroke="${INK}" stroke-width="3"/>
      ${[0, 1, 2, 3, 4].map(i => `<path d="M${100 + i * 5} ${92 - i * 9} H${220 - i * 5}" stroke="${INK}" stroke-width="2.4"/>`).join('')}
      <ellipse cx="160" cy="40" rx="70" ry="14" fill="#fff" opacity=".35"/>
      <ellipse cx="60" cy="86" rx="16" ry="5" fill="var(--accent)" opacity=".5"/>
      <ellipse cx="258" cy="90" rx="20" ry="5" fill="var(--accent)" opacity=".5"/>`),
    stops: [
      { after:2,  icon:'boardwalk', say:'The boardwalk starts. The first plank gives slightly, which is not encouraging.' },
      { after:4,  icon:'reeds',     say:'Reeds well over your head. Something moves in them and you decide not to look.' },
      { after:6,  icon:'frog',      say:'A frog the size of a dinner plate. It blinks once and does not move.' },
      { after:8,  icon:'hut',       say:'The ranger’s hut. A kettle, a logbook and nobody in.' },
      { after:10, icon:'canteen',   say:'The Ningy-Ningy canteen, somehow, on the boardwalk. Nobody asks how.' },
      { after:12, icon:'pond',      say:'Open water, flat as glass, with one heron standing in it being patient.' },
      { after:14, icon:'sign',      say:'A sign pointing four ways, three of which are into the swamp.' },
      { after:16, icon:'bridge',    say:'A rope bridge over the deep channel. It sways. You do not look down.' },
      { after:18, icon:'boardwalk', say:'The boardwalk ends at a stile, and the ground starts to go up.' },
    ],
  },

  4: {
    name: 'The Mountain',
    walk: 'Up through the pines, past the falls, to the summit.',
    arrive: 'The last stage, and the only one that goes upwards the whole way.',
    leave: 'The summit cairn, the whole walk laid out below you, and nothing left to climb.',
    scene: () => scene(`
      <rect width="320" height="96" fill="var(--tint)"/>
      <path d="M-10 96 L70 30 L120 68 L180 12 L250 62 L300 34 L330 96 Z" fill="var(--accent)" opacity=".3" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M180 12 L198 30 H162 Z" fill="#fff" opacity=".85" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M70 30 L82 44 H58 Z" fill="#fff" opacity=".7" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
      ${[24, 44, 64, 258, 280, 300].map((x, i) => `<path d="M${x} 92 L${x - 7} 92 L${x} ${70 - (i % 3) * 5} L${x + 7} 92 Z" fill="var(--accent)" opacity=".55" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`).join('')}
      <path d="M118 96 Q140 74 160 66 Q182 58 196 34" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="5 5" opacity=".65"/>
      <path d="M180 4 V12 M180 4 h10 v5 h-10" fill="var(--gold)" stroke="${INK}" stroke-width="1.5"/>`),
    stops: [
      { after:2,  icon:'pines',     say:'Into the pines. The light goes green and the noise of the swamp stops dead.' },
      { after:4,  icon:'sign',      say:'A trail marker with the summit on it, and a distance you choose not to believe.' },
      { after:6,  icon:'waterfall', say:'The falls. You have to shout to be heard, so you do, for a while.' },
      { after:8,  icon:'bridge',    say:'A plank bridge over the gorge, with a handrail on one side only.' },
      { after:10, icon:'canteen',   say:'The Ningy-Ningy canteen, at nine hundred metres. The driver refuses to explain.' },
      { after:12, icon:'hut',       say:'A climbers’ hut. Somebody has left biscuits and a note saying HELP YOURSELF.' },
      { after:14, icon:'pines',     say:'The tree line. The last pine is small, bent and extremely determined.' },
      { after:16, icon:'cairn',     say:'A cairn. You add a stone, because that is what you do.' },
      { after:18, icon:'summit',    say:'The summit is in sight. One test between you and the top.' },
    ],
  },
};

export const placeOf = (stage) => PLACES[stage] || null;

/** The stop that comes after this lesson, if any. */
export const stopAfter = (stage, n) => (PLACES[stage]?.stops || []).find(s => s.after === n) || null;
