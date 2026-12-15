// Procedural music: lookahead step sequencer, original songs as pattern data, intensity layers, day-end jingle.
const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

// chords per bar (Am - F - C - G)
const ROOTS = [45, 41, 48, 43];
const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
const BASS = [[0, 0, 2], [3, 12, 1], [6, 0, 1], [8, 0, 2], [10, 7, 1], [11, 12, 1], [14, 10, 2]];
// lead melodies: per bar [step, note, len]
const MEL_A = [
  [[0, 76, 2], [2, 74, 2], [4, 72, 2], [6, 69, 4], [12, 72, 2], [14, 74, 2]],
  [[0, 72, 3], [4, 69, 2], [6, 67, 2], [8, 69, 6]],
  [[0, 76, 2], [2, 79, 2], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 74, 4]],
  [[0, 74, 2], [2, 72, 2], [4, 74, 4], [8, 67, 4], [12, 69, 4]],
  [[0, 81, 2], [2, 79, 2], [4, 76, 2], [6, 79, 2], [8, 76, 2], [10, 74, 2], [12, 72, 4]],
  [[0, 69, 2], [4, 72, 2], [6, 74, 2], [8, 72, 8]],
  [[0, 76, 2], [3, 76, 1], [4, 79, 2], [6, 81, 2], [8, 79, 4], [12, 76, 4]],
  [[0, 74, 4], [4, 72, 2], [6, 74, 2], [8, 69, 8]],
];
const MEL_B = [
  [[0, 72, 1], [1, 72, 1], [2, 76, 2], [4, 79, 2], [6, 76, 2], [8, 79, 4], [12, 81, 4]],
  [[0, 77, 2], [2, 76, 2], [4, 72, 4], [8, 69, 4], [12, 72, 4]],
  [[0, 79, 2], [2, 79, 1], [3, 81, 1], [4, 79, 2], [6, 76, 2], [8, 72, 8]],
  [[0, 74, 2], [2, 76, 2], [4, 79, 2], [6, 83, 2], [8, 79, 8]],
  [[0, 72, 1], [1, 72, 1], [2, 76, 2], [4, 79, 2], [6, 76, 2], [8, 81, 4], [12, 84, 4]],
  [[0, 81, 2], [2, 79, 2], [4, 77, 4], [8, 76, 4], [12, 72, 4]],
  [[0, 79, 2], [2, 79, 1], [3, 81, 1], [4, 79, 2], [6, 76, 2], [8, 74, 4], [12, 76, 4]],
  [[0, 76, 4], [4, 74, 4], [8, 69, 8]],
];

const SONGS = {
  title: { bpm: 108, kick: [0, 8, 10], snare: [12], hat: [2, 6, 10, 14], chordsKind: 'pad', chordSteps: [0], mel: [MEL_A, MEL_A], melOct: 0, swing: 0.08 },
  shop: { bpm: 96, kick: [0, 8], snare: [12], hat: [2, 6, 10, 14], chordsKind: 'pad', chordSteps: [0], mel: [MEL_B, MEL_A], melOct: -12, swing: 0.12 },
  service: { bpm: 124, kick: [0, 6, 8, 11], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], chordsKind: 'stab', chordSteps: [2, 7, 10], mel: [MEL_A, MEL_B], melOct: 0, swing: 0.04, layered: true },
};
const LAYERS = ['drums', 'bass', 'chords', 'lead', 'perc', 'arp'];
const INTENSITY = [
  { drums: 1, bass: 1, chords: 0, lead: 0, perc: 0, arp: 0 },
  { drums: 1, bass: 1, chords: 1, lead: 0, perc: 0, arp: 0 },
  { drums: 1, bass: 1, chords: 1, lead: 1, perc: 1, arp: 0 },
  { drums: 1, bass: 1, chords: 1, lead: 1, perc: 1, arp: 1 },
];
const LAYER_VOL = { drums: 0.9, bass: 0.55, chords: 0.3, lead: 0.28, perc: 0.35, arp: 0.18 };

export class Music {
  constructor(ctx, out, noise) {
    this.ctx = ctx; this.noise = noise;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass'; this.filter.frequency.value = 5000; this.filter.Q.value = 0.5;
    this.filter.connect(out);
    this.gains = {};
    for (const k of LAYERS) { const g = ctx.createGain(); g.gain.value = 0; g.connect(this.filter); this.gains[k] = g; }
    this.song = null; this.songKey = null;
    this.step = 0; this.nextT = 0;
    this.intensity = 0;
    this.timer = null;
    this.tempoMult = 1;
  }

  play(key) {
    if (this.songKey === key) return;
    this.songKey = key;
    this.song = SONGS[key] || null;
    const t = this.ctx.currentTime;
    if (!this.song) { for (const k of LAYERS) this.gains[k].gain.setTargetAtTime(0, t, 0.2); return; }
    this.step = 0;
    this.nextT = t + 0.08;
    this.applyLayers(t, true);
    if (!this.timer) this.timer = setInterval(() => this.tick(), 25);
  }

  stop() { this.play(null); }

  setIntensity(n) {
    n = Math.max(0, Math.min(3, n | 0));
    if (n === this.intensity) return;
    this.intensity = n;
    // fade on the next bar boundary
    const stepDur = this.stepDur();
    const toBar = (16 - (this.step % 16)) % 16;
    this.applyLayers(this.nextT + toBar * stepDur, false);
  }

  applyLayers(at, now) {
    const s = this.song;
    const lv = s && s.layered ? INTENSITY[this.intensity] : { drums: 1, bass: 1, chords: 1, lead: 1, perc: 0, arp: 0 };
    for (const k of LAYERS) this.gains[k].gain.setTargetAtTime((lv[k] || 0) * LAYER_VOL[k], Math.max(this.ctx.currentTime, at), now ? 0.3 : 0.15);
    const fever = s && s.layered && this.intensity === 3;
    this.tempoMult = fever ? 1.1 : 1;
    this.filter.frequency.setTargetAtTime(fever ? 12000 : s && s.layered && this.intensity >= 2 ? 7000 : 3800, Math.max(this.ctx.currentTime, at), 0.3);
  }

  stepDur() { return this.song ? 60 / (this.song.bpm * this.tempoMult) / 4 : 0.12; }

  tick() {
    if (!this.song || this.ctx.state !== 'running') { if (this.song) this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05); return; }
    const horizon = this.ctx.currentTime + 0.12;
    if (this.nextT < this.ctx.currentTime - 0.3) this.nextT = this.ctx.currentTime + 0.02;
    while (this.nextT < horizon) {
      const sd = this.stepDur();
      const sw = (this.step % 2 === 1) ? this.song.swing * sd : 0;
      this.playStep(this.step, this.nextT + sw, sd);
      this.nextT += sd;
      this.step = (this.step + 1) % 256;
    }
  }

  on(k) { return this.gains[k].gain.value > 0.003 || this.intensityWants(k); }
  intensityWants(k) { const s = this.song; return !s.layered || INTENSITY[this.intensity][k] > 0; }

  playStep(step, t, sd) {
    const s = this.song;
    const bar = Math.floor(step / 16), st = step % 16;
    const ci = bar % 4;
    const G = this.gains;
    if (this.on('drums')) {
      if (s.kick.includes(st)) this.kick(t, G.drums);
      if (s.snare.includes(st)) this.snare(t, G.drums, s.layered ? 1 : 0.5);
      if (s.hat.includes(st)) this.hat(t, G.drums, st % 4 === 2 ? 0.35 : 0.2);
    }
    if (this.on('perc')) {
      this.hat(t, G.perc, 0.08 + (st % 2) * 0.05, 6000);
      if (st === 14 && bar % 2 === 1) this.snare(t, G.perc, 0.5);
    }
    if (this.on('bass')) {
      const root = ROOTS[ci];
      if (s.layered) { for (const [bs, off, len] of BASS) if (bs === st) this.bass(t, root + off, len * sd); }
      else if (st === 0 || st === 8) this.bass(t, root, sd * 6);
    }
    if (this.on('chords') && s.chordSteps.includes(st)) {
      if (s.chordsKind === 'stab') this.stab(t, CHORDS[ci], sd * 1.2);
      else this.pad(t, CHORDS[ci], sd * 16);
    }
    if (this.on('lead')) {
      const mel = s.mel[Math.floor(bar / 8) % s.mel.length];
      const mbar = mel[bar % 8];
      for (const [ms, n, len] of mbar) if (ms === st) this.lead(t, n + s.melOct, len * sd);
    }
    if (this.on('arp')) {
      const ch = CHORDS[ci];
      this.arp(t, ch[st % 3] + 12 + (st % 6 >= 3 ? 12 : 0), sd * 0.9);
    }
  }

  // ---- instruments
  env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  kick(t, out) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.003, 0.9, 0.22);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.25);
  }
  snare(t, out, v = 1) {
    const c = this.ctx;
    const n = c.createBufferSource(); n.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1500;
    const g = c.createGain(); this.env(g, t, 0.002, 0.45 * v, 0.13);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 1.5, 0.15);
    const o = c.createOscillator(), g2 = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    this.env(g2, t, 0.002, 0.35 * v, 0.09);
    o.connect(g2); g2.connect(out); o.start(t); o.stop(t + 0.1);
  }
  hat(t, out, v = 0.25, freq = 8000) {
    const c = this.ctx;
    const n = c.createBufferSource(); n.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = c.createGain(); this.env(g, t, 0.001, v, 0.035);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 1.8, 0.05);
  }
  bass(t, n, dur) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = mtof(n);
    f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(300, t + dur);
    this.env(g, t, 0.005, 0.5, Math.max(0.08, dur * 0.95));
    o.connect(f); f.connect(g); g.connect(this.gains.bass); o.start(t); o.stop(t + dur + 0.05);
  }
  stab(t, notes, dur) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 1800;
    this.env(g, t, 0.004, 0.22, dur);
    f.connect(g); g.connect(this.gains.chords);
    for (const n of notes) for (const det of [-8, 8]) {
      const o = c.createOscillator(); o.type = 'square'; o.frequency.value = mtof(n); o.detune.value = det;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  pad(t, notes, dur) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 1400;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.3); g.gain.linearRampToValueAtTime(0.1, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(this.gains.chords);
    for (const n of notes) {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(n); o.detune.value = (Math.random() - 0.5) * 10;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  lead(t, n, dur) {
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'square'; o.frequency.value = mtof(n);
    f.type = 'lowpass'; f.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.1, dur));
    o.connect(f); f.connect(g); g.connect(this.gains.lead); o.start(t); o.stop(t + dur + 0.05);
  }
  arp(t, n, dur) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = mtof(n);
    this.env(g, t, 0.003, 0.3, dur);
    o.connect(g); g.connect(this.gains.arp); o.start(t); o.stop(t + dur + 0.05);
  }

  /** one-shot ~3 s day-end fanfare (I - IV - V - I) */
  playJingle(out) {
    const c = this.ctx;
    const t0 = c.currentTime + 0.05;
    const prog = [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]];
    const mel = [[0, 72], [0.18, 76], [0.36, 79], [0.6, 77], [0.78, 81], [1.0, 79], [1.2, 83], [1.45, 84]];
    const dest = out;
    prog.forEach((ch, i) => {
      const t = t0 + i * 0.5, len = i === 3 ? 1.6 : 0.45;
      for (const n of ch) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.value = mtof(n);
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
        this.env(g, t, 0.01, 0.07, len);
        o.connect(f); f.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.05);
      }
      const b = c.createOscillator(), bg = c.createGain();
      b.type = 'triangle'; b.frequency.value = mtof(ch[0] - 24);
      this.env(bg, t, 0.01, 0.4, len);
      b.connect(bg); bg.connect(dest); b.start(t); b.stop(t + len + 0.05);
    });
    for (const [dt, n] of mel) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.value = mtof(n + 12);
      this.env(g, t0 + dt, 0.005, 0.18, dt > 1.4 ? 1.4 : 0.25);
      o.connect(g); g.connect(dest); o.start(t0 + dt); o.stop(t0 + dt + 1.5);
    }
    // cymbal swell at the end
    const n = c.createBufferSource(); n.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
    const g = c.createGain(); this.env(g, t0 + 1.5, 0.01, 0.15, 1.5);
    n.connect(f); f.connect(g); g.connect(dest); n.start(t0 + 1.5, 0, 1.6);
  }
}
