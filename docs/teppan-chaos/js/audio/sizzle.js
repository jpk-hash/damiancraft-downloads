// Continuous sizzle loop driven by how many items are cooking on the grill, with random crackle pops.
export class Sizzle {
  constructor(ctx, out, noise) {
    this.ctx = ctx;
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2000;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5000; bp.Q.value = 0.7;
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    // amplitude wobble LFO
    const lfo = ctx.createOscillator(); lfo.frequency.value = 7.3;
    const lg = ctx.createGain(); lg.gain.value = 0;
    lfo.connect(lg); lg.connect(this.gain.gain);
    this.lfoGain = lg;
    src.connect(hp); hp.connect(bp); bp.connect(this.gain); this.gain.connect(out);
    src.start(); lfo.start();
    this.out = out; this.noise = noise;
    this.level = 0; this.popT = 0;
  }
  /** n = number of items cooking */
  update(n, dt, fever) {
    const target = n > 0 ? 0.04 * Math.sqrt(n) * (fever ? 1.6 : 1) : 0;
    this.level += (target - this.level) * Math.min(1, dt * 3);
    const t = this.ctx.currentTime;
    this.gain.gain.setTargetAtTime(this.level, t, 0.1);
    this.lfoGain.gain.setTargetAtTime(this.level * 0.35, t, 0.1);
    this.popT -= dt;
    if (n > 0 && this.popT <= 0) {
      this.popT = 0.05 + Math.random() * (0.6 / Math.sqrt(n));
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500 + Math.random() * 3000; f.Q.value = 3;
      const g = c.createGain(); const st = t + 0.01;
      g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(this.level * 3, st + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.03);
      s.connect(f); f.connect(g); g.connect(this.out); s.start(st, Math.random() * 1.9, 0.04);
    }
  }
  silence() { this.level = 0; this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); this.lfoGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
}
