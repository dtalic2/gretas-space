// ---------- Every sound, made on the spot ----------
//
// No audio files. Browsers will not play anything until the first tap, so the
// context is created lazily by unlock().

export class Sound {
  constructor(){
    this.ctx = null;
    this.enabled = true;
    this.ready = false;
  }

  unlock(){
    if (this.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.ready = true;
    } catch (e){ this.ready = false; }
  }

  _tone(freq, dur, { type = 'sine', gain = 0.15, delay = 0, sweep = 0 } = {}){
    if (!this.ready || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noise(dur, { freq = 800, q = 1, gain = 0.15, type = 'bandpass', delay = 0, sweepTo = 0 } = {}){
    if (!this.ready || !this.enabled) return;
    const ctx = this.ctx, t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  ui(){ this._tone(620, 0.05, { type: 'triangle', gain: 0.06 }); }
  deny(){ this._tone(160, 0.16, { type: 'square', gain: 0.07 }); }

  coin(){
    this._tone(1046, 0.08, { type: 'triangle', gain: 0.1 });
    this._tone(1568, 0.1, { type: 'sine', gain: 0.07, delay: 0.05 });
  }

  /** Lots of coins at once, for a big sale. */
  cash(){
    for (let i = 0; i < 6; i++) this._tone(1200 + Math.random() * 900, 0.08, { type: 'triangle', gain: 0.06, delay: i * 0.045 });
  }

  buy(){
    this._tone(523, 0.08, { type: 'triangle', gain: 0.1 });
    this._tone(784, 0.12, { type: 'triangle', gain: 0.1, delay: 0.06 });
  }

  fuel(){
    this._noise(0.35, { freq: 400, q: 2, gain: 0.12, sweepTo: 1400 });
    this._tone(300, 0.3, { type: 'sine', gain: 0.05, sweep: 300 });
  }

  launch(){
    this._noise(1.1, { freq: 200, q: 0.7, gain: 0.22, type: 'lowpass', sweepTo: 1800 });
    this._tone(90, 0.9, { type: 'sawtooth', gain: 0.05, sweep: 260 });
  }

  warp(){
    this._tone(110, 1.4, { type: 'sawtooth', gain: 0.06, sweep: 1600 });
    this._tone(220, 1.4, { type: 'sine', gain: 0.08, sweep: 2400, delay: 0.1 });
    this._noise(1.4, { freq: 300, q: 4, gain: 0.08, sweepTo: 5000 });
  }

  land(){
    [0, 7].forEach((s, i) => this._tone(659 * Math.pow(2, s / 12), 0.2, { type: 'triangle', gain: 0.12, delay: i * 0.09 }));
  }

  colony(){
    [0, 4, 7, 12].forEach((s, i) => this._tone(523 * Math.pow(2, s / 12), 0.22, { type: 'triangle', gain: 0.13, delay: i * 0.07 }));
  }

  discover(){
    [0, 7, 12, 19].forEach((s, i) => this._tone(880 * Math.pow(2, s / 12), 0.18, { type: 'sine', gain: 0.1, delay: i * 0.06 }));
  }

  water(){
    for (let i = 0; i < 5; i++) this._tone(500 + i * 140, 0.12, { type: 'sine', gain: 0.09, delay: i * 0.07, sweep: 380 });
  }

  survey(){
    this._tone(1400, 0.07, { type: 'sine', gain: 0.07 });
    this._tone(1400, 0.07, { type: 'sine', gain: 0.07, delay: 0.14 });
  }

  fanfare(){
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this._tone(523 * Math.pow(2, s / 12), 0.32, { type: 'triangle', gain: 0.15, delay: i * 0.08 }));
  }
}
