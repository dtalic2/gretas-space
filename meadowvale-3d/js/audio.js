// ---------- Sound, made from nothing ----------
//
// No files: every noise here is an oscillator and an envelope. It keeps the game
// a folder of text, and it means a sound can be tuned by changing a number.
// Nothing starts until the first tap, because browsers say so.

export class Audio {
  constructor(){
    this.ctx = null;
    this.on = true;
    this.master = null;
  }

  start(){
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
    this.ambience();
  }

  resume(){ this.ctx?.resume?.(); }

  toggle(){
    this.on = !this.on;
    if (this.master) this.master.gain.value = this.on ? 0.32 : 0;
    return this.on;
  }

  /** One note with a percussive envelope. */
  blip(freq, { dur = 0.16, type = 'sine', gain = 0.5, at = 0, slide = 0 } = {}){
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + at;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  chord(freqs, opts = {}){ freqs.forEach((f, i) => this.blip(f, { ...opts, at: (opts.at ?? 0) + i * 0.045 })); }

  // ------------------------------------------------------------ the cues
  tap(){ this.blip(520, { dur: 0.07, gain: 0.22, type: 'triangle' }); }
  plant(){ this.blip(300, { dur: 0.13, gain: 0.3, type: 'triangle', slide: 140 }); }
  harvest(){ this.chord([660, 880], { dur: 0.14, gain: 0.3, type: 'triangle' }); }
  collect(){ this.chord([523, 659, 784], { dur: 0.16, gain: 0.28, type: 'sine' }); }
  coins(){ this.chord([880, 1174, 1568], { dur: 0.2, gain: 0.26, type: 'triangle' }); }
  build(){ this.blip(140, { dur: 0.28, gain: 0.5, type: 'square', slide: -60 }); this.blip(220, { dur: 0.2, gain: 0.2, at: 0.06 }); }
  levelUp(){ this.chord([523, 659, 784, 1046, 1318], { dur: 0.34, gain: 0.3, type: 'triangle' }); }
  error(){ this.blip(180, { dur: 0.16, gain: 0.3, type: 'sawtooth', slide: -60 }); }
  train(){ this.blip(160, { dur: 0.6, gain: 0.35, type: 'sawtooth' }); this.blip(120, { dur: 0.7, gain: 0.3, type: 'sawtooth', at: 0.12 }); }
  chopper(){ this.blip(90, { dur: 1.4, gain: 0.22, type: 'sawtooth' }); }

  /**
   * A hum of countryside under everything: two detuned oscillators through a
   * low-pass, plus a slow wobble. Barely audible on purpose — it stops the
   * silence between taps feeling like a broken page.
   */
  ambience(){
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0.05;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    for (const f of [55, 82.5]){
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(filter);
      o.start();
    }
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    lfo.start();
    filter.connect(g);
    g.connect(this.master);
  }
}
