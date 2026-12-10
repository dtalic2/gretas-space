// ---------- Sound, synthesised ----------
//
// Oscillators and one noise buffer, built at runtime — no audio files, so the
// folder stays a plain text checkout and runs offline. Nothing is created until
// unlock() is called from a real gesture, because browsers won't start an
// AudioContext before one.
//
// The coin blip is the sound you hear most, so it climbs a pentatonic ladder as
// a pickup streak builds and resets when you miss. That turns a long coin trail
// into a rising phrase instead of forty identical clicks.

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export class Audio {
  constructor(){
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
    this.streak = 0;
  }

  unlock(){
    if (this.ctx){ if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.75 : 0;
    this.master.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;

    this.ready = true;
  }

  setEnabled(on){
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.75 : 0;
  }

  // ------------------------------------------------------------------ voices
  _tone(freq, dur, { type = 'sine', gain = 0.2, sweep = 0, delay = 0 } = {}){
    if (!this.ready || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise(dur, { freq = 900, q = 1, gain = 0.2, type = 'bandpass' } = {}){
    if (!this.ready || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------------ events
  /** One coin. Pitch climbs with the streak so a trail sounds like a run-up. */
  coin(){
    const step = PENTATONIC[Math.min(this.streak, PENTATONIC.length - 1)];
    this.streak++;
    const f = 660 * Math.pow(2, step / 12);
    this._tone(f, 0.09, { type: 'triangle', gain: 0.16 });
    this._tone(f * 2, 0.07, { type: 'sine', gain: 0.06, delay: 0.02 });
  }

  resetStreak(){ this.streak = 0; }

  /** Right answer: a bright major arpeggio. */
  right(){
    this.resetStreak();
    [0, 4, 7, 12].forEach((s, i) => {
      this._tone(523.25 * Math.pow(2, s / 12), 0.16, {
        type: 'triangle', gain: 0.2, delay: i * 0.055,
      });
    });
  }

  /** Wrong answer: a short descending thud, not a punishing buzzer. */
  wrong(){
    this.resetStreak();
    this._tone(220, 0.3, { type: 'sawtooth', gain: 0.14, sweep: -120 });
    this._noise(0.22, { freq: 260, q: 0.7, gain: 0.16, type: 'lowpass' });
  }

  crash(){
    this.resetStreak();
    this._noise(0.4, { freq: 420, q: 0.5, gain: 0.26, type: 'lowpass' });
    this._tone(140, 0.36, { type: 'square', gain: 0.12, sweep: -70 });
  }

  /** Each new body segment gets a soft blip a touch above the last. */
  grow(n){
    this._tone(420 + Math.min(n, 40) * 9, 0.07, { type: 'sine', gain: 0.09 });
  }

  ui(){ this._tone(560, 0.06, { type: 'square', gain: 0.07 }); }
  deny(){ this._tone(180, 0.12, { type: 'square', gain: 0.09 }); }

  unlockFanfare(){
    [0, 4, 7, 12, 16].forEach((s, i) => {
      this._tone(392 * Math.pow(2, s / 12), 0.26, {
        type: 'triangle', gain: 0.18, delay: i * 0.08,
      });
    });
  }

  gameOver(){
    this.resetStreak();
    [0, -3, -7, -12].forEach((s, i) => {
      this._tone(440 * Math.pow(2, s / 12), 0.36, {
        type: 'triangle', gain: 0.16, delay: i * 0.13,
      });
    });
  }
}
