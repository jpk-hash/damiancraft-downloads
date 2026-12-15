// AudioEngine: lazily created AudioContext (on first user gesture), buses, volumes/mute, event -> sound mapping.
import { Sfx, makeNoiseBuffer } from './sfx.js';
import { Music } from './music.js';
import { Voices } from './voices.js';
import { Sizzle } from './sizzle.js';

const VOICE_FOR_REACT = { love: 'happy', laugh: 'happy', angry: 'angry', shock: 'question', wow: 'wow', cry: 'sad' };

export class AudioEngine {
  constructor(settings) {
    this.ctx = null;
    this.unlocked = false;
    this.settings = { master: 0.8, music: 0.6, sfx: 0.9, muted: false, ...(settings || {}) };
    this.scene = null;
    this.intensity = 0;
    this.pendingScene = null;
  }

  get ctxState() { return this.ctx ? this.ctx.state : 'none'; }
  get muted() { return !!this.settings.muted; }

  /** must be called from a user gesture handler */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = new AC({ latencyHint: 'interactive' });
      this.ctx = c;
      this.noise = makeNoiseBuffer(c, 2);
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4;
      this.master = c.createGain();
      this.sfxBus = c.createGain(); this.musicBus = c.createGain(); this.voiceBus = c.createGain();
      this.sfxBus.connect(this.master); this.musicBus.connect(this.master); this.voiceBus.connect(this.master);
      this.master.connect(this.comp); this.comp.connect(c.destination);
      this.sfx = new Sfx(c, this.sfxBus, this.noise);
      this.voices = new Voices(c, this.voiceBus, this.noise);
      this.music = new Music(c, this.musicBus, this.noise);
      this.sizzle = new Sizzle(c, this.sfxBus, this.noise);
      this.applyVolumes();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    this.unlocked = true;
    if (this.pendingScene) { const s = this.pendingScene; this.pendingScene = null; this.scene = null; this.setScene(s); }
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.settings, t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted ? 0 : s.master, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(s.sfx, t, 0.02);
    this.voiceBus.gain.setTargetAtTime(s.sfx * 0.8, t, 0.02);
    this.musicBus.gain.setTargetAtTime(s.music * 0.55, t, 0.02);
  }
  setVolumes(v) { Object.assign(this.settings, v); this.applyVolumes(); }
  toggleMute() { this.settings.muted = !this.settings.muted; this.applyVolumes(); return this.settings.muted; }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.unlocked && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }

  /** 'title' | 'day' | 'shop' | 'summary' | 'pause' */
  setScene(name) {
    if (!this.ctx) { this.pendingScene = name; return; }
    if (this.scene === name) return;
    this.scene = name;
    if (name === 'day') { this.music.play('service'); this.music.setIntensity(this.intensity); }
    else if (name === 'title' || name === 'setup') this.music.play('title');
    else if (name === 'shop') this.music.play('shop');
    else if (name === 'summary') { this.music.stop(); }
    if (name !== 'day' && this.sizzle) this.sizzle.silence();
  }
  setIntensity(n) { this.intensity = n; if (this.ctx && this.scene === 'day') this.music.setIntensity(n); }
  play(name, o) { if (this.ctx && this.unlocked) this.sfx.play(name, o); }
  ui(name = 'click') { this.play(name); }
  jingle() { if (this.ctx && this.unlocked) this.music.playJingle(this.sfxBus); }

  /** per-frame: sizzle level and music intensity */
  update(state, dt, local) {
    if (!this.ctx || !state || this.scene !== 'day') return;
    let n = 0;
    for (const it of state.items) if (it.loc.k === 'slot' && (it.status === 'cooking' || it.status === 'needsAction' || it.status === 'done' || it.status === 'burnt')) n++;
    this.sizzle.update(n, dt, state.chaos.fever > 0);
    let lvl = 0;
    if (state.phase === 'open' || state.phase === 'lastCall') lvl = 1;
    const seg = state.segKey;
    if ((seg === 'rush' || seg === 'late') && state.phase === 'open') lvl = 2;
    if (state.chaos.fever > 0) lvl = 3;
    if (state.phase === 'closed' || state.phase === 'ended') lvl = 0;
    if (lvl !== this.intensity) this.setIntensity(lvl);
  }

  /** map sim events to sounds. opts: {fast, local} */
  handle(events, opts = {}) {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;
    const L = opts.local;
    const S = (n, o) => this.sfx.play(n, o);
    const V = this.voices;
    for (const ev of events) {
      if (opts.fast && ev.e !== 'dayEnd') continue;
      const mine = ev.chef === L;
      const q = mine ? 1 : 0.45; // other chefs are quieter
      switch (ev.e) {
        case 'place': S('place', { vol: q }); break;
        case 'chop': S('chop', { vol: q }); break;
        case 'flip': S('flip', { vol: q }); break;
        case 'stir': S('stir', { vol: q }); break;
        case 'crack': S('crack', { vol: q }); break;
        case 'perfect': if (mine) S('sparkle', { vol: 0.8 }); break;
        case 'needs': if (mine) S('pop', { vol: 0.5 }); break;
        case 'burn': if (mine) S('burn'); break;
        case 'plateAdd': S('plate', { vol: q }); break;
        case 'plateReady': if (mine) S('ding', { vol: 0.7 }); break;
        case 'trash': S('trash', { vol: q }); break;
        case 'serve': S('serve', { vol: mine ? 1 : 0.5 }); break;
        case 'serveWrong': S('denied'); V.speak(ev.voice, 'question', 3); break;
        case 'serveBurnt': V.speak(ev.voice, 'angry', 3); break;
        case 'pay': S(ev.tip > 10 ? 'tip' : 'cash', { vol: mine ? 1 : 0.5 }); break;
        case 'arrive': V.speak(ev.voice, 'happy', 2, 0, 0.6); break;
        case 'order': V.speak(ev.voice, 'question', 3); break;
        case 'walkout': V.speak(ev.voice, 'sad', 3); break;
        case 'stormOff': S('stomp'); V.speak(ev.voice, 'angry', 4); V.boo(2); break;
        case 'sleep': V.speak({ pitch: 110, speed: 0.5 }, 'sad', 2, 0, 0.5); break;
        case 'wake': V.speak(ev.voice, 'wow', 2); break;
        case 'throw': S(ev.mode === 'serve' && !ev.spin ? 'plate' : 'throw', { vol: q }); break;
        case 'hit': S('splat'); if (ev.voice) V.speak(ev.voice, 'ouch', 1); break;
        case 'miss': S('splat', { vol: 0.5 }); break;
        case 'catch': S('gulp'); V.cheer(4, 300); break;
        case 'catchMiss': S('splat'); break;
        case 'smack': S('smack'); break;
        case 'squirt': S('squirt', { vol: q }); break;
        case 'volcano': S('volcano'); setTimeout(() => V.cheer(5, 280), 600); break;
        case 'spinServe': S('spin'); break;
        case 'spinArm': if (mine) S('arm'); break;
        case 'react':
          if (ev.kind !== 'angry' || Math.random() < 0.7) V.speak(ev.voice, VOICE_FOR_REACT[ev.kind] || 'neutral', ev.kind === 'love' ? 3 : 2);
          break;
        case 'combo': S('combo', { n: ev.n }); break;
        case 'prank': S('bonk'); break;
        case 'feverStart': S('fever'); V.cheer(6, 260); break;
        case 'feverEnd': S('feverEnd'); break;
        case 'rush': if (ev.on) S('gong'); break;
        case 'lastCall': S('bell'); break;
        case 'open': S('bell'); break;
        case 'shutdown': S('sad'); break;
        case 'dayEnd': this.jingle(); break;
        case 'denied': if (mine && ev.err !== 'cooking') S('denied'); break;
        case 'menu': S('ding', { vol: 0.6 }); break;
        default: break;
      }
    }
  }
}
