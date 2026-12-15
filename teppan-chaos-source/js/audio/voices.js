// Gibberish "voice" synth: sawtooth at the customer's pitch through two formant bandpasses, with emotion contours.
const VOWELS = [[730, 1090], [270, 2290], [530, 1840], [570, 840], [300, 870]]; // a, i, e, o, u

export class Voices {
  constructor(ctx, out, noiseBuf) {
    this.ctx = ctx; this.out = out; this.noise = noiseBuf;
    this.active = 0;
  }

  /**
   * @param {{pitch:number, speed:number}} voice
   * @param {'happy'|'angry'|'question'|'sad'|'ouch'|'neutral'|'wow'} mood
   */
  speak(voice, mood = 'neutral', syllables = 2, delay = 0, vol = 1, force = false) {
    const c = this.ctx;
    if (!c || (!force && this.active >= 4)) return;
    if (!force) this.active++;
    const pitch = (voice && voice.pitch) || 240;
    const speed = (voice && voice.speed) || 1;
    let t = c.currentTime + 0.01 + delay;
    const start = t;
    for (let i = 0; i < syllables; i++) {
      const dur = (0.07 + Math.random() * 0.04) / speed * (mood === 'sad' ? 1.6 : 1);
      const k = i / Math.max(1, syllables - 1);
      let f0 = pitch, f1 = pitch;
      switch (mood) {
        case 'happy': f0 = pitch * (1 + k * 0.25); f1 = f0 * 1.12; break;
        case 'question': f0 = pitch * (i === syllables - 1 ? 1.1 : 1); f1 = i === syllables - 1 ? f0 * 1.45 : f0 * 0.97; break;
        case 'angry': f0 = pitch * 0.8; f1 = f0 * 0.85; break;
        case 'sad': f0 = pitch * (1 - k * 0.2); f1 = f0 * 0.85; break;
        case 'ouch': f0 = pitch * 1.6; f1 = pitch * 1.1; break;
        case 'wow': f0 = pitch * 0.9; f1 = pitch * 1.5; break;
        default: f0 = pitch * (1 + (Math.random() - 0.5) * 0.15); f1 = f0 * (0.95 + Math.random() * 0.1);
      }
      this.syllable(t, dur, f0, f1, VOWELS[Math.floor(Math.random() * VOWELS.length)], mood === 'angry', vol);
      t += dur + 0.025;
    }
    if (!force) setTimeout(() => { this.active--; }, (t - start + delay + 0.1) * 1000);
  }

  syllable(t, dur, f0, f1, vowel, growl, vol) {
    const c = this.ctx;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.linearRampToValueAtTime(f1, t + dur);
    if (growl) {
      const lfo = c.createOscillator(); const lg = c.createGain();
      lfo.frequency.value = 28; lg.gain.value = f0 * 0.06;
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.015);
    g.gain.setValueAtTime(0.5 * vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const f of vowel) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6;
      osc.connect(bp); bp.connect(g);
    }
    g.connect(this.out);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  cheer(n = 5, base = 260) {
    const c = this.ctx;
    if (!c) return;
    for (let i = 0; i < n; i++) {
      this.speak({ pitch: base * (0.7 + Math.random() * 0.8), speed: 1.2 }, 'happy', 2, i * 0.07, 0.6, true);
    }
    const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    src.connect(f); f.connect(g); g.connect(this.out);
    src.start(t, 0, 1.3);
  }

  boo(n = 3) {
    for (let i = 0; i < n; i++) this.speak({ pitch: 130 + Math.random() * 60, speed: 0.7 }, 'sad', 2, i * 0.1, 0.5, true);
  }
}
