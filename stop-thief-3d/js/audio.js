// ---------- Sound ----------
// Every sound is synthesised, so there is nothing to download. The audio context starts on
// the first tap or key press, because browsers block it before that.

let ctx = null,
  master,
  sfxBus,
  musBus,
  noiseBuf;
let soundOn = true,
  musicOn = true;
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.ratio.value = 5;
  const out = ctx.createGain();
  out.gain.value = 0.85;
  master.connect(out).connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = soundOn ? 0.9 : 0;
  sfxBus.connect(master);
  musBus = ctx.createGain();
  musBus.gain.value = musicOn ? 0.34 : 0;
  musBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const setSound = on => {
  soundOn = on;
  if (sfxBus) sfxBus.gain.value = on ? 0.9 : 0;
};
export const setMusic = on => {
  musicOn = on;
  if (musBus) musBus.gain.value = on ? 0.34 : 0;
};
export const pauseAudio = p => {
  if (ctx) p ? ctx.suspend() : ctx.resume();
};

function tone(f, dur, { type = 'sine', vol = 0.2, to = 0, delay = 0, bus = sfxBus, att = 0.004, vib = 0, vibF = 30, lp = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(25, to), t + dur);
  if (vib) {
    const l = ctx.createOscillator(),
      lg = ctx.createGain();
    l.frequency.value = vibF;
    lg.gain.value = vib;
    l.connect(lg).connect(o.frequency);
    l.start(t);
    l.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o;
  if (lp) {
    const q = ctx.createBiquadFilter();
    q.type = 'lowpass';
    q.frequency.value = lp;
    n.connect(q);
    n = q;
  }
  n.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.03);
}
function noise(dur, { vol = 0.3, f = 1200, to = 0, q = 0.8, type = 'lowpass', delay = 0, bus = sfxBus, att = 0.003 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay,
    s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  b.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(bus);
  s.start(t, Math.random());
  s.stop(t + dur + 0.03);
}
const R = (a, b) => a + Math.random() * (b - a);

let siren = null;
const hums = {},
  vol0 = v => Math.max(0.0001, v);
// pitch, wave, wobble speed, wobble depth, muffle, loudness
const HUMS = { plane: [92, 'sawtooth', 23, 14, 620, 0.075], drone: [310, 'square', 31, 16, 1500, 0.02], boat: [58, 'sawtooth', 13, 9, 420, 0.075] };
export const sfx = {
  step(wet) {
    noise(0.05, { vol: 0.05, f: R(500, 800) });
    if (wet) noise(0.09, { vol: 0.045, f: 3000, type: 'bandpass' });
  },
  jump() {
    tone(260, 0.2, { type: 'triangle', vol: 0.2, to: 620 });
  },
  land() {
    noise(0.08, { vol: 0.16, f: 420 });
    tone(120, 0.08, { vol: 0.18, to: 70 });
  },
  slide() {
    noise(0.42, { vol: 0.18, f: 2200, to: 600, type: 'bandpass', q: 0.6 });
  },
  donut(n = 0) {
    const k = Math.pow(1.0595, Math.min(n, 14));
    tone(880 * k, 0.07, { type: 'square', vol: 0.045 });
    tone(1318 * k, 0.12, { type: 'square', vol: 0.045, delay: 0.05 });
  },
  smash(kind) {
    noise(0.32, { vol: 0.42, f: 1600, to: 260 });
    tone(170, 0.16, { type: 'square', vol: 0.12, to: 60 });
    if (kind === 'glass') for (let i = 0; i < 9; i++) tone(R(2200, 6200), R(0.08, 0.28), { type: 'triangle', vol: 0.05, delay: R(0, 0.25) });
    else if (kind === 'soft') noise(0.28, { vol: 0.22, f: 700 });
    else for (let i = 0; i < 5; i++) tone(R(220, 620), 0.06, { type: 'triangle', vol: 0.13, delay: R(0.02, 0.24), to: R(120, 200) });
  },
  wall() {
    noise(0.6, { vol: 0.62, f: 900, to: 120 });
    tone(90, 0.45, { type: 'sawtooth', vol: 0.22, to: 36, lp: 400 });
    for (let i = 0; i < 9; i++) tone(R(140, 420), 0.07, { type: 'triangle', vol: 0.13, delay: R(0.04, 0.5), to: 90 });
  },
  farWall() {
    noise(0.4, { vol: 0.16, f: 500, to: 120 });
    tone(80, 0.3, { vol: 0.1, to: 40 });
  },
  bump() {
    tone(210, 0.3, { type: 'sawtooth', vol: 0.16, to: 70, lp: 900 });
    noise(0.16, { vol: 0.32, f: 500 });
    for (let i = 0; i < 4; i++) tone(1500 + i * 260, 0.09, { vol: 0.04, delay: 0.16 + i * 0.09, vib: 60, vibF: 18 });
  },
  slip() {
    tone(500, 0.42, { type: 'triangle', vol: 0.18, to: 1500 });
    tone(160, 0.2, { vol: 0.25, to: 60, delay: 0.42 });
  },
  boing() {
    tone(180, 0.45, { type: 'triangle', vol: 0.25, to: 420, vib: 80, vibF: 22 });
  },
  whistle(long) {
    for (const [d, l] of long
      ? [
          [0, 0.22],
          [0.28, 0.62],
        ]
      : [[0, 0.3]]) {
      tone(2350, l, { type: 'square', vol: 0.055, delay: d, vib: 190, vibF: 34, att: 0.01 });
      tone(2480, l, { vol: 0.09, delay: d, vib: 200, vibF: 34, att: 0.01 });
      noise(l, { vol: 0.06, f: 2500, type: 'bandpass', q: 3, delay: d });
    }
  },
  power() {
    [440, 554, 659, 880].forEach((f, i) => tone(f, 0.14, { type: 'square', vol: 0.06, delay: i * 0.05 }));
  },
  bark() {
    for (const d of [0, 0.17]) {
      tone(430, 0.09, { type: 'sawtooth', vol: 0.14, to: 210, delay: d, lp: 1800 });
      noise(0.07, { vol: 0.1, f: 1500, delay: d });
    }
  },
  shield() {
    tone(1400, 0.5, { type: 'triangle', vol: 0.14, to: 500 });
    noise(0.25, { vol: 0.18, f: 5000, type: 'highpass' });
  },
  throwIt() {
    noise(0.25, { vol: 0.1, f: 900, to: 2400, type: 'bandpass' });
    tone(620, 0.18, { type: 'triangle', vol: 0.08, to: 900 });
  },
  near() {
    noise(0.22, { vol: 0.14, f: 1400, to: 500, type: 'bandpass', q: 1.2 });
  },
  dive() {
    noise(0.4, { vol: 0.2, f: 500, to: 2600, type: 'bandpass' });
    tone(300, 0.35, { type: 'triangle', vol: 0.14, to: 700 });
  },
  punch() {
    noise(0.08, { vol: 0.32, f: R(500, 1100) });
    tone(R(150, 240), 0.09, { type: 'square', vol: 0.1, to: 60 });
  },
  cuff() {
    for (const d of [0, 0.12]) {
      tone(3200, 0.05, { type: 'square', vol: 0.05, delay: d });
      noise(0.05, { vol: 0.16, f: 4200, type: 'bandpass', delay: d });
    }
  },
  /** A pair of handcuffs landing on something hard. */
  clink(v = 1) {
    for (const d of [0, 0.07]) tone(R(2300, 3600), 0.09, { type: 'triangle', vol: 0.055 * v, delay: d });
  },
  drop() {
    tone(900, 0.14, { type: 'sine', vol: 0.022, to: 420 });
  },
  zap() {
    for (let i = 0; i < 5; i++) tone(R(500, 2400), 0.05, { type: 'sawtooth', vol: 0.1, delay: i * 0.045, to: R(90, 300) });
    noise(0.3, { vol: 0.3, f: 3800, to: 600 });
  },
  click() {
    tone(720, 0.05, { type: 'triangle', vol: 0.12 });
  },
  no() {
    tone(200, 0.16, { type: 'square', vol: 0.07, to: 150 });
  },
  star(i = 0) {
    [0, 4, 7, 12].forEach((n, k) => tone(660 * Math.pow(2, (n + i * 2) / 12), 0.28, { type: 'triangle', vol: 0.15, delay: k * 0.05 }));
  },
  vroom() {
    tone(70, 1.4, { type: 'sawtooth', vol: 0.22, to: 230, lp: 700 });
    noise(1.2, { vol: 0.15, f: 500, to: 1400 });
  },
  skid() {
    noise(0.7, { vol: 0.18, f: 2600, to: 1500, type: 'bandpass', q: 5 });
  },
  pop() {
    tone(500, 0.08, { type: 'triangle', vol: 0.16, to: 900 });
  },
  gasp() {
    tone(500, 0.18, { type: 'triangle', vol: 0.12, to: 950 });
  },
  laugh() {
    for (let i = 0; i < 5; i++) tone(330 - i * 16, 0.09, { type: 'sawtooth', vol: 0.07, delay: i * 0.12, to: 250, lp: 1300 });
  },
  win() {
    const n = [523, 659, 784, 1047, 988, 1047, 1319];
    n.forEach((f, i) => {
      tone(f, i > 4 ? 0.5 : 0.2, { type: 'sawtooth', vol: 0.1, delay: i * 0.12, lp: 2600 });
      tone(f / 2, 0.22, { type: 'square', vol: 0.05, delay: i * 0.12, lp: 1200 });
    });
  },
  lose() {
    [392, 370, 349, 330].forEach((f, i) =>
      tone(f, i === 3 ? 0.9 : 0.28, { type: 'sawtooth', vol: 0.13, delay: i * 0.32, vib: i === 3 ? 14 : 0, vibF: 6, lp: 1000 }),
    );
  },
  thunder() {
    noise(1.8, { vol: 0.1, f: 180, to: 60, att: 0.05 });
  },
  whoosh() {
    noise(0.45, { vol: 0.2, f: 500, to: 2600, type: 'bandpass', q: 1.2, att: 0.12 });
  },
  beep() {
    for (const d of [0, 0.09]) tone(1500, 0.06, { type: 'square', vol: 0.05, delay: d, lp: 3500 });
  },
  net() {
    noise(0.22, { vol: 0.22, f: 1800, to: 500, type: 'bandpass', q: 1 });
    tone(210, 0.25, { type: 'triangle', vol: 0.22, to: 90 });
  },
  splash() {
    noise(0.9, { vol: 0.32, f: 2400, to: 400, att: 0.02 });
    noise(0.5, { vol: 0.14, f: 5000, type: 'highpass', delay: 0.08 });
  },
  horn(quack) {
    if (quack) for (const d of [0, 0.2, 0.36]) tone(420, 0.13, { type: 'sawtooth', vol: 0.13, to: 260, delay: d, lp: 1500, vib: 40, vibF: 60 });
    else for (const f of [174, 220]) tone(f, 0.55, { type: 'sawtooth', vol: 0.09, lp: 900 });
  },
  /** Engines that keep running until they are switched off: plane, drone or boat. */
  hum(name, on, soft = 1) {
    if (!ctx) return;
    const h = hums[name];
    if (on && !h) {
      const [f, type, wob, depth, lp, vol] = HUMS[name];
      const g = ctx.createGain(),
        q = ctx.createBiquadFilter(),
        l = ctx.createOscillator(),
        lg = ctx.createGain();
      q.type = 'lowpass';
      q.frequency.value = lp;
      l.frequency.value = wob;
      lg.gain.value = depth;
      l.connect(lg);
      const os = [1, 1.507].map(m => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f * m;
        lg.connect(o.frequency);
        o.connect(q);
        o.start();
        return o;
      });
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(vol * soft, ctx.currentTime + 0.25);
      q.connect(g).connect(sfxBus);
      l.start();
      hums[name] = { g, all: [...os, l] };
    } else if (!on && h) {
      delete hums[name];
      h.g.gain.cancelScheduledValues(ctx.currentTime);
      h.g.gain.setValueAtTime(vol0(h.g.gain.value), ctx.currentTime);
      h.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      for (const o of h.all) o.stop(ctx.currentTime + 0.45);
    }
  },
  siren(on) {
    if (!ctx) return;
    if (on && !siren) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        l = ctx.createOscillator(),
        lg = ctx.createGain(),
        f = ctx.createBiquadFilter();
      o.type = 'square';
      o.frequency.value = 780;
      l.type = 'square';
      l.frequency.value = 2.1;
      lg.gain.value = 130;
      f.type = 'lowpass';
      f.frequency.value = 1700;
      l.connect(lg).connect(o.frequency);
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.1);
      o.connect(f).connect(g).connect(sfxBus);
      o.start();
      l.start();
      siren = { o, g, l };
    } else if (!on && siren) {
      const s = siren;
      siren = null;
      s.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      s.o.stop(ctx.currentTime + 0.3);
      s.l.stop(ctx.currentTime + 0.3);
    }
  },
};

// ---------- music: a sneaky-turned-frantic chase tune, dressed up for each place ----------
const SONGS = {
  market: { bpm: 138, root: 110.0, lead: 'square', lp: 2600, scale: [0, 2, 3, 5, 7, 8, 11], chords: [0, 0, 3, 4], swing: 0.12 },
  harbour: { bpm: 132, root: 98.0, lead: 'triangle', lp: 3000, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 6, 0, 4], swing: 0.2 },
  snow: { bpm: 142, root: 130.8, lead: 'triangle', lp: 5000, scale: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 4, 0], swing: 0.1, bells: 1 },
  neon: { bpm: 128, root: 87.3, lead: 'sawtooth', lp: 1700, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 4], swing: 0, synth: 1 },
  fair: { bpm: 152, root: 116.5, lead: 'square', lp: 2200, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 4, 0, 4], swing: 0, waltz: 0 },
};
const RIFF = [
    [0, null, 2, null, 4, null, 2, 4],
    [5, null, 4, 2, null, 4, 2, null],
    [0, null, 2, 4, 7, null, 6, 4],
    [5, 4, null, 2, 4, null, null, null],
  ],
  BASS = [0, null, 0, 7, null, 0, 5, 7];
let timer = null,
  song = null,
  stepN = 0,
  nextT = 0,
  heat = 0,
  quiet = false;
export const setHeat = v => {
  heat = v;
};
export function playMusic(id, calm = false) {
  if (!ctx) return;
  quiet = calm;
  if (song === SONGS[id] && timer) return;
  song = SONGS[id];
  stepN = 0;
  nextT = ctx.currentTime + 0.08;
  if (!timer) timer = setInterval(tick, 28);
}
export function stopMusic() {
  clearInterval(timer);
  timer = null;
  song = null;
}
function tick() {
  if (!ctx || ctx.state !== 'running' || !song) return;
  if (nextT < ctx.currentTime - 0.5) nextT = ctx.currentTime + 0.05;
  const S = song,
    st = 60 / (S.bpm * (quiet ? 0.78 : 1 + heat * 0.1)) / 2;
  const n = (deg, oct = 0) => {
    const L = S.scale.length,
      o = Math.floor(deg / L);
    return S.root * Math.pow(2, (S.scale[((deg % L) + L) % L] + 12 * (o + oct)) / 12);
  };
  while (nextT < ctx.currentTime + 0.14) {
    const i = stepN % 8,
      bar = Math.floor(stepN / 8),
      ch = S.chords[bar % 4],
      d = nextT - ctx.currentTime + (i % 2 ? S.swing * st : 0);
    const b = BASS[i];
    if (b !== null && !(quiet && i % 4))
      tone(n(ch, 0) * (b === 7 ? 1.5 : b === 5 ? 4 / 3 : 1), st * 1.5, {
        type: S.synth ? 'sawtooth' : 'triangle',
        vol: S.synth ? 0.26 : 0.42,
        delay: d,
        bus: musBus,
        lp: S.synth ? 520 : 0,
      });
    const r = RIFF[(bar + (bar >> 2)) % 4][i];
    if (r !== null && (!quiet || bar % 2 === 0)) {
      tone(n(r + ch, 2), st * (S.bells ? 2.2 : 0.95), { type: S.lead, vol: S.bells ? 0.17 : 0.1, delay: d, bus: musBus, lp: S.lp });
      if (S.bells) tone(n(r + ch, 4), st * 1.8, { vol: 0.05, delay: d, bus: musBus });
    }
    if (!quiet) {
      if (i === 2 || i === 6 || (heat > 0.5 && i === 5))
        for (const k of [0, 2, 4]) tone(n(ch + k, 1), st * 0.5, { type: 'sawtooth', vol: 0.045, delay: d, bus: musBus, lp: 1500 });
      if (i % 4 === 0) {
        tone(150, 0.13, { vol: 0.75, to: 42, delay: d, bus: musBus });
      }
      if (i % 4 === 2) noise(0.11, { vol: 0.26, f: 1900, type: 'bandpass', q: 0.6, delay: d, bus: musBus });
      noise(0.03, { vol: i % 2 ? 0.13 : 0.07, f: 8500, type: 'highpass', delay: d, bus: musBus });
      if (heat > 0.55 && i % 2 === 0) noise(0.03, { vol: 0.1, f: 8500, type: 'highpass', delay: d + st / 2, bus: musBus });
    }
    nextT += st;
    stepN++;
  }
}
