// Calm generative background music: a slow parlor waltz in F major, in the spirit of a 1900s
// station waiting room. Soft piano "oom-pah-pah", a music-box melody that never repeats exactly,
// and a quiet string pad, all synthesized with Web Audio and sent through a small reverb.
// During a "time slip" (talking to a spirit) the music is filtered like an old gramophone.

const BPM = 70;
const BEAT = 60 / BPM;
const BAR = BEAT * 3;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// [bass, chord tones] per bar. F – Dm – Gm – C7 – F – B♭ – B♭m – C7, then a second phrase.
const PROGRESSION = [
  [41, [65, 69, 72]], [38, [62, 65, 69]], [43, [62, 67, 70]], [36, [64, 67, 70]],
  [41, [65, 69, 72]], [46, [62, 65, 70]], [46, [61, 65, 70]], [36, [64, 67, 70]],
  [41, [65, 69, 72]], [45, [64, 69, 72]], [38, [62, 65, 69]], [43, [62, 67, 70]],
  [46, [62, 65, 70]], [41, [65, 69, 72]], [43, [62, 67, 70]], [36, [64, 67, 70]],
];
// Melody notes allowed (F major, upper register).
const SCALE = [72, 74, 76, 77, 79, 81, 82, 84];

export class Music {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 7000;
    this.tone.Q.value = 0.4;
    // Reverb: generated impulse response (no audio files).
    this.verb = ctx.createConvolver();
    this.verb.buffer = this._impulse(3.2, 2.6);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.42;
    this.dry = ctx.createGain(); this.dry.gain.value = 0.8;
    this.bus = ctx.createGain();
    this.bus.connect(this.dry).connect(this.tone);
    this.bus.connect(this.verb).connect(this.wet).connect(this.tone);
    this.tone.connect(this.out).connect(destination);
    this.bar = 0;
    this.melody = 77;
    this.timer = null;
  }

  _impulse(seconds, decay) {
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  start(volume = 2.6) {
    if (this.timer) return;
    const c = this.ctx;
    this.next = c.currentTime + 0.3;
    this.out.gain.cancelScheduledValues(c.currentTime);
    this.out.gain.setValueAtTime(this.out.gain.value, c.currentTime);
    this.out.gain.linearRampToValueAtTime(volume, c.currentTime + 4);
    this.timer = setInterval(() => this._schedule(), 120);
    this._schedule();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    const c = this.ctx;
    this.out.gain.setTargetAtTime(0, c.currentTime, 0.6);
  }

  /** Muffled "gramophone" color while a spirit is speaking. */
  setTimeslip(on) {
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t);
    this.tone.frequency.setTargetAtTime(on ? 1100 : 7000, t, 0.35);
    this.wet.gain.setTargetAtTime(on ? 0.7 : 0.42, t, 0.4);
  }

  _schedule() {
    const c = this.ctx;
    while (this.next < c.currentTime + 0.6) {
      this._playBar(this.next, PROGRESSION[this.bar % PROGRESSION.length]);
      this.next += BAR;
      this.bar++;
    }
  }

  _playBar(t, [bass, chord]) {
    // Pad: the chord held softly across the bar.
    for (const m of chord) this._pad(mtof(m - 12), t, BAR + 0.4);
    // Piano waltz: bass on 1, soft chord on 2 and 3.
    this._piano(mtof(bass), t, 0.11, 2.4);
    for (const beat of [1, 2]) chord.forEach((m, i) => this._piano(mtof(m - 12), t + beat * BEAT + i * 0.012, 0.03, 1.2));
    // Music-box melody: sparse, stepwise, mostly chord tones.
    const phraseEnd = this.bar % 4 === 3;
    const rests = Math.random() < 0.22 && !phraseEnd;
    if (!rests) {
      this.melody = this._nextMelody(chord);
      this._bell(mtof(this.melody), t, phraseEnd ? 0.06 : 0.05);
      if (!phraseEnd && Math.random() < 0.55) {
        this.melody = this._nextMelody(chord, true);
        this._bell(mtof(this.melody), t + 2 * BEAT, 0.04);
      }
    }
  }

  _nextMelody(chord, passing = false) {
    const tones = chord.map((m) => m + 12).filter((m) => m >= 72 && m <= 84);
    const pool = passing ? SCALE : (tones.length ? tones : SCALE);
    const near = pool.filter((m) => Math.abs(m - this.melody) <= 4 && m !== this.melody);
    const pick = near.length ? near : pool;
    return pick[Math.floor(Math.random() * pick.length)];
  }

  _env(t, peak, attack, decay) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  _piano(f, t, vol, decay) {
    const c = this.ctx;
    const g = this._env(t, vol, 0.008, decay);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    for (const [mult, amp, type] of [[1, 1, 'triangle'], [2, 0.25, 'sine'], [3, 0.08, 'sine']]) {
      const o = c.createOscillator(), a = c.createGain();
      o.type = type; o.frequency.value = f * mult; a.gain.value = amp;
      o.connect(a).connect(lp);
      o.start(t); o.stop(t + decay + 0.1);
    }
    lp.connect(g).connect(this.bus);
  }

  _bell(f, t, vol) {
    const c = this.ctx;
    const g = this._env(t, vol, 0.004, 2.2);
    for (const [mult, amp] of [[1, 1], [2.01, 0.18], [4.02, 0.06]]) {
      const o = c.createOscillator(), a = c.createGain();
      o.type = 'sine'; o.frequency.value = f * mult; a.gain.value = amp;
      o.connect(a).connect(g);
      o.start(t); o.stop(t + 2.4);
    }
    g.connect(this.bus);
  }

  _pad(f, t, len) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.012, t + 0.9);
    g.gain.setValueAtTime(0.012, t + len - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    for (const det of [-6, 5]) {
      const o = c.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(lp);
      o.start(t); o.stop(t + len + 0.05);
    }
    lp.connect(g).connect(this.bus);
  }
}
