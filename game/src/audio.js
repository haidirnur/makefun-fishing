// audio.js — every sound in Ember Tide is synthesised here with WebAudio.
// No samples, no files: water, splashes, reel clicks and a small catch jingle.

export class TideAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  // Slow filtered-noise water lapping against the pier posts.
  startAmbient() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.10;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.045;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
    this.ambientNodes = { src, lfo };
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, { freq = 900, gain = 0.25, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  play(eventType) {
    if (!this.ctx || this.muted) return;
    switch (eventType) {
      case 'cast':
        this.noiseBurst(0.35, { freq: 1600, gain: 0.10 });
        break;
      case 'splash':
        this.noiseBurst(0.28, { freq: 700, gain: 0.22 });
        this.tone(320, 0.18, { slideTo: 140, gain: 0.06 });
        break;
      case 'nibble':
        this.tone(880, 0.07, { type: 'triangle', gain: 0.07 });
        break;
      case 'bite':
        this.tone(1240, 0.12, { type: 'square', gain: 0.10 });
        this.tone(1560, 0.16, { type: 'square', gain: 0.10, delay: 0.09 });
        this.noiseBurst(0.3, { freq: 800, gain: 0.26 });
        break;
      case 'hook':
        this.tone(520, 0.14, { type: 'triangle', gain: 0.16, slideTo: 780 });
        break;
      case 'leap':
        this.noiseBurst(0.4, { freq: 1100, gain: 0.18 });
        break;
      case 'snap':
        this.tone(1900, 0.22, { type: 'sawtooth', gain: 0.14, slideTo: 240 });
        break;
      case 'escape':
        this.tone(420, 0.4, { type: 'triangle', gain: 0.12, slideTo: 180 });
        break;
      case 'catch':
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone(f, 0.28, { type: 'triangle', gain: 0.16, delay: i * 0.09 }));
        break;
      case 'coins':
        [1318, 1568, 2093].forEach((f, i) =>
          this.tone(f, 0.16, { type: 'square', gain: 0.06, delay: i * 0.06 }));
        break;
      case 'buy':
        this.tone(740, 0.14, { type: 'triangle', gain: 0.14 });
        this.tone(1108, 0.2, { type: 'triangle', gain: 0.14, delay: 0.08 });
        break;
      case 'dayend':
        [392, 494, 587].forEach((f, i) =>
          this.tone(f, 0.5, { type: 'sine', gain: 0.12, delay: i * 0.16 }));
        break;
      default:
        break;
    }
  }

  reelClick() {
    this.tone(2100 + Math.random() * 500, 0.03, { type: 'square', gain: 0.025 });
  }
}
