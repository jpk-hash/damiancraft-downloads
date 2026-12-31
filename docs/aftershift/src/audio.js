export class AudioField {
  constructor() {
    this.level = .5;
    this.untilStep = 0;
    this.untilSiren = 0;
    this.untilPulse = 0;
    this.untilAmbience = 2;
  }

  start() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Context) return;
      try { this.ctx = new Context(); } catch { return; }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.level * .38;
      this.master.connect(this.ctx.destination);
      const noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = noise.getChannelData(0);
      let sample = 0;
      for (let i = 0; i < data.length; i++) {
        sample = sample * .78 + (Math.random() * 2 - 1) * .22;
        data[i] = sample;
      }
      this.noise = noise;
      this.wind = this.ctx.createBufferSource();
      this.wind.buffer = noise;
      this.wind.loop = true;
      this.breeze = this.ctx.createGain();
      this.breeze.gain.value = .07;
      this.wind.connect(this.breeze).connect(this.master);
      this.wind.start();
    }
    this.ctx.resume().catch(() => {});
  }

  volume(level) {
    this.level = level;
    if (this.master) this.master.gain.value = level * .38;
  }

  tone(freq, end, duration, level, type = 'sine', pan = 0) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    const stereo = this.ctx.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    stereo.pan.value = pan;
    envelope.gain.setValueAtTime(.001, at);
    envelope.gain.linearRampToValueAtTime(level, at + .035);
    envelope.gain.exponentialRampToValueAtTime(.001, at + duration);
    oscillator.connect(envelope).connect(stereo).connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  rustle(pan, level) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const low = this.ctx.createBiquadFilter();
    low.type = 'bandpass';
    low.frequency.value = 440;
    low.Q.value = .65;
    const gain = this.ctx.createGain();
    const stereo = this.ctx.createStereoPanner();
    stereo.pan.value = pan;
    gain.gain.setValueAtTime(.001, at);
    gain.gain.linearRampToValueAtTime(level, at + .08);
    gain.gain.exponentialRampToValueAtTime(.001, at + .45);
    source.connect(low).connect(gain).connect(stereo).connect(this.master);
    source.start(at, Math.random() * .5, .5);
  }

  radio() {
    this.rustle(-.16, .22);
    this.tone(580, 310, .14, .075, 'triangle', -.16);
  }

  update(dt, state) {
    if (!this.ctx) return;
    this.breeze.gain.setTargetAtTime(state.active ? state.night ? .15 : .07 : .02, this.ctx.currentTime, .4);
    if (!state.active) return;
    this.untilStep -= dt;
    this.untilSiren -= dt;
    this.untilAmbience -= dt;
    this.untilPulse -= dt;
    if (state.moving && this.untilStep <= 0) {
      this.tone(state.car ? 42 : 91, state.car ? 57 : 44, state.car ? .3 : .13, state.car ? .14 : .19, 'triangle');
      this.untilStep = state.car ? .26 : state.sprint ? .28 : .42;
    }
    if (state.warning && this.untilSiren <= 0) {
      this.tone(205, 470, 1.3, .23, 'triangle');
      this.tone(100, 195, 1.1, .15);
      this.untilSiren = 3;
    }
    if (state.night && this.untilAmbience <= 0) {
      const pan = Math.random() * 1.6 - .8;
      this.tone(54, 40, 3.1, .072, 'sine', pan);
      this.rustle(pan, .067);
      this.untilAmbience = 6 + Math.random() * 5;
    }
    if ((state.stress > .15 || state.threat) && this.untilPulse <= 0) {
      this.tone(56, 35, .17, .09 + state.stress * .11, 'sine');
      this.untilPulse = .95 - state.stress * .35;
    }
    this.untilGrowl = (this.untilGrowl ?? 0) - dt;
    if (state.threat && this.untilGrowl <= 0) {
      this.tone(84, 28, .9, .17, 'sawtooth', state.pan);
      this.rustle(state.pan, .09);
      this.untilGrowl = 2.6 + Math.random() * 3;
    }
  }
}
