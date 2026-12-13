// ---------- Sound ----------
//
// Synthesised at runtime, no audio files. Nothing is created until unlock()
// runs from a real tap or key press, because browsers won't start audio
// before one.

export class Sound {
  constructor(){
    this.ctx = null;
    this.enabled = true;
    this.coinStep = 0;
    this.coinAt = 0;
  }

  unlock(){
    if (this.ctx){ if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.6 : 0;
    this.master.connect(this.ctx.destination);
  }

  setEnabled(on){
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.6 : 0;
  }

  _tone(freq, dur, { type = 'sine', gain = 0.18, sweep = 0, delay = 0 } = {}){
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  /** Coins in quick succession climb a scale. */
  coin(v = 1){
    const now = performance.now();
    this.coinStep = now - this.coinAt < 450 ? Math.min(this.coinStep + 1, 10) : 0;
    this.coinAt = now;
    const f = 880 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][this.coinStep] / 12);
    this._tone(f, 0.09, { type: 'triangle', gain: v > 1 ? 0.16 : 0.1 });
    if (v > 1) this._tone(f * 1.5, 0.14, { type: 'triangle', gain: 0.1, delay: 0.05 });
  }

  chomp(){
    this._tone(220, 0.12, { type: 'square', gain: 0.12, sweep: -120 });
    this._tone(330, 0.1, { type: 'triangle', gain: 0.12, sweep: 200, delay: 0.06 });
  }

  levelUp(){
    [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.16, { type: 'triangle', gain: 0.14, delay: i * 0.07 }));
  }

  bump(){ this._tone(160, 0.12, { type: 'sine', gain: 0.2, sweep: -60 }); }

  /** Something took a bite out of your tail. */
  bitten(){
    this._tone(300, 0.18, { type: 'sawtooth', gain: 0.08, sweep: -180 });
    this._tone(150, 0.14, { type: 'square', gain: 0.06, sweep: -60, delay: 0.05 });
  }

  /** A snake ball: a round, bubbly gulp that climbs if you keep eating. */
  ball(){
    const now = performance.now();
    this.ballStep = now - (this.ballAt || 0) < 500 ? Math.min((this.ballStep || 0) + 1, 8) : 0;
    this.ballAt = now;
    const f = 330 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14][this.ballStep] / 12);
    this._tone(f, 0.12, { type: 'sine', gain: 0.18, sweep: f * 0.6 });
  }

  eaten(){
    this._tone(392, 0.5, { type: 'sawtooth', gain: 0.1, sweep: -300 });
    this._tone(196, 0.6, { type: 'square', gain: 0.06, sweep: -120, delay: 0.1 });
  }

  buy(){
    [784, 988, 1319].forEach((f, i) => this._tone(f, 0.12, { type: 'triangle', gain: 0.12, delay: i * 0.06 }));
  }

  /** Ditching something: the buy jingle, backwards. */
  sell(){
    [1319, 988, 784].forEach((f, i) => this._tone(f, 0.1, { type: 'triangle', gain: 0.1, delay: i * 0.06 }));
    this.coin(5);
  }

  /** A gem: a bright, high sparkle. */
  gem(){
    [1568, 2093, 2637, 3136].forEach((f, i) => this._tone(f, 0.18, { type: 'sine', gain: 0.1, delay: i * 0.05 }));
  }

  /** An achievement: a little fanfare with a sparkle on the end. */
  achievement(){
    [523, 659, 784, 659, 1047].forEach((f, i) => this._tone(f, i === 4 ? 0.32 : 0.12, { type: 'triangle', gain: 0.14, delay: i * 0.09 }));
    this._tone(2093, 0.25, { type: 'sine', gain: 0.06, delay: 0.45 });
  }

  nope(){ this._tone(180, 0.16, { type: 'square', gain: 0.08 }); }
  click(){ this._tone(660, 0.04, { type: 'triangle', gain: 0.06 }); }
}
