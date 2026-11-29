// Every sound in the game, made from oscillators and noise at runtime.

let ctx = null;
let master = null;
let musicBus = null;
let muted = false;
let musicOn = true;
let noiseBuf = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = musicOn ? 0.18 : 0;
    musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.05);
}

export function setMusic(on) {
  musicOn = on;
  if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.18 : 0, ctx.currentTime, 0.2);
}

function tone({ type = 'sine', f = 440, f2 = null, dur = 0.15, vol = 0.3, at = 0, attack = 0.005, bus = null }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus || master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.3, at = 0, freq = 1200, q = 1, type = 'bandpass', f2 = null }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.setValueAtTime(freq, t);
  if (f2) filt.frequency.exponentialRampToValueAtTime(f2, t + dur);
  filt.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export const sfx = {
  step(soft) { noise({ dur: 0.06, vol: soft ? 0.025 : 0.07, freq: soft ? 500 : 900, q: 0.8 }); },
  jump() { tone({ type: 'square', f: 300, f2: 620, dur: 0.14, vol: 0.06 }); },
  land() { noise({ dur: 0.1, vol: 0.08, freq: 400, q: 0.7 }); },
  grab() {
    [72, 76, 79].forEach((n, i) => tone({ type: 'triangle', f: NOTE(n), dur: 0.12, vol: 0.18, at: i * 0.06 }));
  },
  stir() { tone({ type: 'sine', f: 180, f2: 140, dur: 0.35, vol: 0.12 }); },
  roar() {
    noise({ dur: 0.9, vol: 0.35, freq: 600, f2: 180, q: 0.9, type: 'lowpass' });
    tone({ type: 'sawtooth', f: 110, f2: 55, dur: 0.9, vol: 0.18, attack: 0.05 });
    tone({ type: 'square', f: 82, f2: 50, dur: 0.8, vol: 0.08, attack: 0.05 });
  },
  alert() {
    tone({ type: 'square', f: NOTE(84), dur: 0.08, vol: 0.08 });
    tone({ type: 'square', f: NOTE(88), dur: 0.12, vol: 0.08, at: 0.09 });
  },
  stomp() { noise({ dur: 0.12, vol: 0.12, freq: 160, q: 0.6, type: 'lowpass' }); },
  caught() {
    tone({ type: 'sine', f: 600, f2: 120, dur: 0.5, vol: 0.25 });
    noise({ dur: 0.6, vol: 0.12, freq: 2000, f2: 300, q: 0.5 });
  },
  boing() { tone({ type: 'sine', f: 160, f2: 420, dur: 0.25, vol: 0.2 }); },
  safe() {
    [67, 72, 76, 79].forEach((n, i) => tone({ type: 'triangle', f: NOTE(n), dur: 0.2, vol: 0.16, at: i * 0.07 }));
  },
  correct() {
    tone({ type: 'triangle', f: NOTE(76), dur: 0.12, vol: 0.2 });
    tone({ type: 'triangle', f: NOTE(83), dur: 0.22, vol: 0.2, at: 0.09 });
  },
  wrong() {
    tone({ type: 'sawtooth', f: 180, f2: 150, dur: 0.25, vol: 0.1 });
    tone({ type: 'sawtooth', f: 150, f2: 120, dur: 0.3, vol: 0.1, at: 0.15 });
  },
  key() { tone({ type: 'sine', f: 900, dur: 0.04, vol: 0.06 }); },
  crack() {
    for (let i = 0; i < 4; i++) noise({ dur: 0.05, vol: 0.2, freq: 2500 + Math.random() * 2000, q: 2, at: i * 0.11 });
  },
  hatch(rarity) {
    const scale = [60, 64, 67, 72, 76, 79, 84, 88];
    const n = 3 + rarity;
    for (let i = 0; i < n; i++) {
      tone({ type: rarity >= 3 ? 'square' : 'triangle', f: NOTE(scale[i] + (rarity >= 4 ? 12 : 0)), dur: 0.18, vol: 0.12, at: i * 0.08 });
    }
    if (rarity >= 3) tone({ type: 'sine', f: NOTE(96), dur: 0.8, vol: 0.08, at: n * 0.08 });
  },
  coin() { tone({ type: 'square', f: NOTE(88), dur: 0.05, vol: 0.06 }); tone({ type: 'square', f: NOTE(93), dur: 0.12, vol: 0.06, at: 0.05 }); },
  buy() {
    [72, 79, 84].forEach((n, i) => tone({ type: 'square', f: NOTE(n), dur: 0.1, vol: 0.08, at: i * 0.05 }));
  },
  portal() {
    tone({ type: 'sine', f: 200, f2: 1600, dur: 0.9, vol: 0.18 });
    noise({ dur: 0.9, vol: 0.1, freq: 400, f2: 4000, q: 1.5 });
  },
  deny() { tone({ type: 'square', f: 220, dur: 0.1, vol: 0.08 }); tone({ type: 'square', f: 165, dur: 0.16, vol: 0.08, at: 0.1 }); },
  click() { tone({ type: 'sine', f: 660, dur: 0.05, vol: 0.08 }); },
};

// ── A small generative tune ────────────────────────────────────────────────
// Calm pentatonic plucks while exploring; a pounding bass line under a chase.

const PENTA = [0, 2, 4, 7, 9];
let beat = 0;
let nextBeat = 0;
let chase = 0;
let root = 60;

export function setMusicRoot(realmIndex) {
  root = 57 + ((realmIndex * 5) % 12);
}

export function musicTick(chasing) {
  if (!ctx || muted || !musicOn) return;
  chase += ((chasing ? 1 : 0) - chase) * 0.05;
  const now = ctx.currentTime;
  if (nextBeat < now - 0.5) nextBeat = now;
  const step = chase > 0.5 ? 0.16 : 0.32;
  while (nextBeat < now + 0.1) {
    const at = nextBeat - now;
    if (chase > 0.5) {
      if (beat % 2 === 0) tone({ type: 'sawtooth', f: NOTE(root - 24 + (beat % 8 < 4 ? 0 : 3)), dur: 0.14, vol: 0.5, at, bus: musicBus });
      if (beat % 4 === 2) tone({ type: 'square', f: NOTE(root + 12 + PENTA[(beat >> 2) % 5]), dur: 0.1, vol: 0.2, at, bus: musicBus });
    } else {
      if (beat % 8 === 0) tone({ type: 'sine', f: NOTE(root - 12), dur: 1.2, vol: 0.5, at, attack: 0.08, bus: musicBus });
      if (Math.random() < 0.45) {
        const n = root + PENTA[Math.floor(Math.random() * 5)] + (Math.random() < 0.3 ? 12 : 0);
        tone({ type: 'triangle', f: NOTE(n), dur: 0.5, vol: 0.32, at, bus: musicBus });
      }
    }
    beat++;
    nextBeat += step;
  }
}
