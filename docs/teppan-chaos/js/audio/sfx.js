// Procedural SFX recipes (oscillators + shared noise buffer + filters with envelopes).
export function makeNoiseBuffer(ctx, seconds = 2) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export class Sfx {
  constructor(ctx, out, noiseBuf) {
    this.ctx = ctx; this.out = out; this.noise = noiseBuf;
    this.last = {};
  }

  // ---- primitives
  tone(type, f0, f1, t, dur, vol, o = {}) {
    const c = this.ctx;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * (o.glide || 1));
    if (o.detune) osc.detune.value = o.detune;
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g);
    g.connect(o.dest || this.out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    return osc;
  }

  hiss(t, dur, vol, type = 'bandpass', f0 = 1000, f1 = null, Q = 1, o = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter();
    f.type = type; f.Q.value = Q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    const a = o.attack ?? 0.003;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || this.out);
    const off = Math.random() * (this.noise.duration - dur - 0.1);
    src.start(t, Math.max(0, off), dur + 0.05);
    return src;
  }

  // ---- recipes
  play(name, o = {}) {
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime;
    if (this.last[name] && now - this.last[name] < 0.04) return;
    this.last[name] = now;
    const t = now + 0.005;
    const v = o.vol ?? 1;
    switch (name) {
      case 'place': this.tone('sine', 140, 55, t, 0.1, 0.5 * v); this.hiss(t, 0.06, 0.08 * v, 'lowpass', 900); break;
      case 'chop': this.hiss(t, 0.045, 0.35 * v, 'bandpass', 3000, null, 2); this.tone('square', 900, 700, t, 0.03, 0.08 * v); break;
      case 'flip': this.tone('sine', 300, 900, t, 0.13, 0.25 * v); this.hiss(t, 0.15, 0.1 * v, 'highpass', 800, 4000); break;
      case 'stir': this.hiss(t, 0.08, 0.18 * v, 'bandpass', 2200, 1200, 3); this.hiss(t + 0.1, 0.08, 0.15 * v, 'bandpass', 1800, 2600, 3); break;
      case 'crack': this.tone('square', 1800, 1200, t, 0.02, 0.1 * v); this.tone('square', 1500, 900, t + 0.04, 0.02, 0.1 * v); this.hiss(t + 0.03, 0.06, 0.15 * v, 'highpass', 4000); break;
      case 'throw': this.hiss(t, 0.25, 0.22 * v, 'bandpass', 400, 2000, 2); break;
      case 'splat': this.hiss(t, 0.18, 0.4 * v, 'lowpass', 600, 200); this.tone('sine', 220, 55, t, 0.18, 0.35 * v); break;
      case 'smack':
        this.tone('square', 180, 120, t, 0.04, 0.2 * v); this.hiss(t, 0.05, 0.5 * v, 'highpass', 2500);
        this.tone('sine', 620, 300, t + 0.02, 0.22, 0.35 * v); break;
      case 'squirt': {
        const src = this.hiss(t, 0.35, 0.3 * v, 'bandpass', 900, 500, 6);
        src.playbackRate.setValueAtTime(1, t); src.playbackRate.linearRampToValueAtTime(0.6, t + 0.3);
        this.tone('sine', 300, 120, t, 0.15, 0.12 * v); break;
      }
      case 'volcano':
        this.tone('sine', 50, 42, t, 1.6, 0.5 * v, { attack: 0.6 });
        this.hiss(t, 1.6, 0.35 * v, 'lowpass', 300, 900, 1, { attack: 0.8 });
        for (let i = 0; i < 10; i++) this.hiss(t + 0.6 + i * 0.12 + Math.random() * 0.08, 0.04, 0.25 * v, 'highpass', 3000);
        this.hiss(t + 0.5, 0.9, 0.3 * v, 'bandpass', 800, 3000, 1); break;
      case 'serve': case 'ding':
        this.tone('triangle', 1320, 1320, t, 0.4, 0.18 * v); this.tone('triangle', 1760, 1760, t + 0.04, 0.5, 0.14 * v); break;
      case 'plate': this.tone('triangle', 1100, 1050, t, 0.12, 0.1 * v); this.hiss(t, 0.04, 0.06 * v, 'highpass', 5000); break;
      case 'sparkle': [1568, 2093, 2637].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.06, 0.25, 0.08 * v)); break;
      case 'cash': this.tone('square', 1046, 1046, t, 0.08, 0.08 * v, { lp: 4000 }); this.tone('square', 1568, 1568, t + 0.07, 0.25, 0.08 * v, { lp: 4000 }); this.hiss(t, 0.05, 0.15 * v, 'highpass', 3000); break;
      case 'tip':
        this.play('cash', o);
        for (let i = 0; i < 5; i++) { const f = 2000 + Math.random() * 2000; this.tone('sine', f, f, t + 0.1 + i * 0.05, 0.12, 0.05 * v); }
        break;
      case 'denied': this.tone('square', 220, 200, t, 0.07, 0.06 * v, { lp: 1500 }); this.tone('square', 170, 150, t + 0.09, 0.1, 0.06 * v, { lp: 1500 }); break;
      case 'burn': this.tone('triangle', 700, 300, t, 0.4, 0.08 * v); break;
      case 'combo': { const n = o.n || 2; for (let i = 0; i < n; i++) this.tone('square', 440 * Math.pow(1.19, i + n), 440 * Math.pow(1.19, i + n), t + i * 0.05, 0.1, 0.06 * v, { lp: 3000 }); break; }
      case 'fever':
        this.tone('sawtooth', 200, 1600, t, 1.2, 0.12 * v, { lp: 3000 });
        this.hiss(t, 1.2, 0.2 * v, 'bandpass', 500, 5000, 1, { attack: 0.8 }); break;
      case 'feverEnd': this.tone('sawtooth', 900, 150, t, 0.6, 0.08 * v, { lp: 2000 }); break;
      case 'trash': this.tone('square', 160, 80, t, 0.12, 0.1 * v, { lp: 800 }); this.hiss(t, 0.15, 0.15 * v, 'lowpass', 1500); break;
      case 'bonk': this.tone('sine', 900, 300, t, 0.2, 0.3 * v); this.tone('square', 1200, 1200, t, 0.03, 0.05 * v); break;
      case 'gulp': this.tone('sine', 300, 120, t, 0.12, 0.35 * v); this.tone('sine', 200, 500, t + 0.12, 0.12, 0.2 * v); break;
      case 'spin': this.tone('triangle', 400, 1200, t, 0.6, 0.12 * v, { glide: 1 }); this.hiss(t, 0.6, 0.12 * v, 'bandpass', 600, 3000, 3); break;
      case 'arm': this.tone('square', 660, 990, t, 0.08, 0.06 * v, { lp: 3000 }); break;
      case 'stomp': for (let i = 0; i < 4; i++) this.tone('sine', 110, 50, t + i * 0.13, 0.1, 0.35 * v); break;
      case 'gong': this.tone('sine', 196, 190, t, 1.5, 0.25 * v); this.tone('sine', 293, 290, t, 1.2, 0.12 * v); this.tone('triangle', 587, 580, t, 0.8, 0.06 * v); break;
      case 'bell': [880, 1320, 880].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.25, 0.6, 0.12 * v)); break;
      case 'sad': [392, 370, 349, 330].forEach((f, i) => this.tone('sawtooth', f, i === 3 ? f * 0.94 : f, t + i * 0.35, i === 3 ? 0.9 : 0.33, 0.09 * v, { lp: 1200 })); break;
      case 'click': this.tone('square', 1200, 900, t, 0.025, 0.05 * v, { lp: 4000 }); break;
      case 'lift': this.tone('sine', 400, 700, t, 0.07, 0.12 * v); break;
      case 'buy': [784, 988, 1175, 1568].forEach((f, i) => this.tone('square', f, f, t + i * 0.06, 0.15, 0.06 * v, { lp: 3500 })); break;
      case 'countTick': this.tone('square', 1500 + (o.n || 0) * 5, 1500, t, 0.03, 0.04 * v, { lp: 5000 }); break;
      case 'pop': this.tone('sine', 500, 900, t, 0.06, 0.15 * v); break;
      default: break;
    }
  }
}
