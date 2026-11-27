// Tiny Web Audio synth: every sound is generated, so there are no audio files to license.
import { Music } from './music.js';

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('eoud-muted') === '1';
    this.ambient = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('eoud-muted', m ? '1' : '0');
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.6, this.ctx.currentTime, 0.05);
  }

  _tone(freq, { t = 0, dur = 0.25, type = 'sine', vol = 0.2, attack = 0.01, glide } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime + t;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + dur + 0.05);
  }

  click() { this._tone(880, { dur: 0.06, type: 'triangle', vol: 0.08 }); }
  step() { this._tone(180, { dur: 0.18, type: 'sine', vol: 0.12, glide: 90 }); }
  info() { this._tone(660, { dur: 0.3, vol: 0.12 }); this._tone(990, { t: 0.08, dur: 0.35, vol: 0.08 }); }
  found() { [784, 988, 1175, 1568].forEach((f, i) => this._tone(f, { t: i * 0.07, dur: 0.4, type: 'triangle', vol: 0.1 })); }
  wrong() { this._tone(220, { dur: 0.35, type: 'sawtooth', vol: 0.07, glide: 150 }); }
  freed() { [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone(f, { t: i * 0.11, dur: 0.9, vol: 0.09 })); }
  echo() { this._tone(330, { dur: 1.2, vol: 0.06, attack: 0.3, glide: 300 }); this._tone(495, { dur: 1.2, vol: 0.04, attack: 0.4 }); }

  whistle(len = 1.6) {
    // Steam-whistle chord: three detuned voices through a band-pass.
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.12);
    g.gain.setValueAtTime(0.16, now + len - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, now + len);
    bp.connect(g).connect(this.master);
    for (const f of [440, 523, 659]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.97, now);
      o.frequency.linearRampToValueAtTime(f, now + 0.15);
      o.connect(bp); o.start(now); o.stop(now + len + 0.1);
    }
  }

  tick() { this._tone(1400, { dur: 0.03, type: 'square', vol: 0.03 }); }

  startMusic() {
    if (!this.ctx) return;
    if (!this.music) this.music = new Music(this.ctx, this.master);
    this.music.start(2.6);   // about -30 dBFS RMS: audible, but under the sound effects
    // Save battery and CPU when the tab is hidden.
    if (!this._vis) {
      this._vis = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
      });
    }
  }

  timeslip(on) { if (this.music) this.music.setTimeslip(on); }
}
