// Little sounds, made on the fly with Web Audio (no files to load).

let ctx = null;
let on = true;

function ac() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(v) { on = v; }
export function unlock() { ac(); }

function tone(freq, dur, type = 'sine', vol = 0.15, delay = 0, slide = 0) {
  if (!on) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.1, freq = 1200, delay = 0) {
  if (!on) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(t);
}

export const sfx = {
  tap: () => tone(660, 0.06, 'triangle', 0.08),
  pick: () => { tone(520, 0.08, 'triangle', 0.12); tone(780, 0.1, 'triangle', 0.1, 0.06); },
  drop: () => tone(300, 0.12, 'sine', 0.14, 0, -120),
  beep: () => tone(1320, 0.07, 'square', 0.05),
  till: () => { tone(880, 0.1, 'triangle', 0.12); tone(1100, 0.12, 'triangle', 0.12, 0.08); tone(1320, 0.25, 'triangle', 0.12, 0.16); noise(0.15, 0.06, 4000, 0.2); },
  coins: () => { for (let i = 0; i < 4; i++) tone(1200 + i * 180, 0.08, 'triangle', 0.08, i * 0.05); },
  water: () => { noise(0.6, 0.12, 900); noise(0.4, 0.06, 2400, 0.1); },
  plant: () => { noise(0.18, 0.12, 300); tone(440, 0.1, 'sine', 0.08, 0.12); },
  harvest: () => { tone(660, 0.08, 'triangle', 0.12); tone(880, 0.08, 'triangle', 0.12, 0.07); tone(990, 0.16, 'triangle', 0.12, 0.14); },
  dig: () => { noise(0.12, 0.18, 250); },
  bubble: () => tone(300 + Math.random() * 300, 0.1, 'sine', 0.06, 0, 300),
  ding: () => { tone(1568, 0.5, 'sine', 0.12); tone(2093, 0.6, 'sine', 0.08, 0.05); },
  wrong: () => tone(220, 0.2, 'sawtooth', 0.06, 0, -60),
  yay: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.09)); },
};
