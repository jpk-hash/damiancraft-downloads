// window.__game test/debug API, error capture, optional FPS/debug panel (?debug).
import { VERSION, STEP, BOT_NAMES, BOT_LEVEL_KEYS } from './config.js';
import { LocalNet } from './net/localNet.js';

export const errors = [];
export function installErrorCapture() {
  window.addEventListener('error', (e) => { errors.push(String(e.message || e.error || e)); });
  window.addEventListener('unhandledrejection', (e) => { errors.push('unhandledrejection: ' + String(e.reason && e.reason.message ? e.reason.message : e.reason)); });
}

export function simulateDay({ seed = 1, chefs = 4, levels = ['pro', 'clown', 'rookie', 'pro'], dayLength } = {}) {
  const list = [];
  for (let i = 0; i < chefs; i++) list.push({ name: BOT_NAMES[i % BOT_NAMES.length], isBot: true, botLevel: levels[i % levels.length] || 'pro', station: [1, 2, 0, 3][i] });
  const net = new LocalNet({ seed, chefs: list, dayLength });
  for (let i = 0; i < 30 * 60 * 30; i++) {
    net.tick(STEP);
    for (const e of net.drainEvents()) if (e.e === 'dayEnd') return e.summary;
  }
  return null;
}

export function installGameApi(app) {
  const ring = [];
  app.recordEvents = (events) => {
    for (const e of events) { ring.push(e); if (ring.length > 500) ring.shift(); }
  };
  const api = {
    version: VERSION,
    get screen() { return app.screen; },
    get state() { return app.net ? app.net.state : null; },
    get timeScale() { return app.timeScale; },
    set timeScale(v) { app.timeScale = Math.max(0.25, Math.min(60, Number(v) || 1)); },
    get paused() { return app.paused; },
    set paused(v) { if (v) app.pause(); else app.resume(); },
    startDay(cfg = {}) { return app.startDay(cfg); },
    fastForward(sec) { return app.fastForward(sec); },
    finishDay() { return app.finishDay(); },
    act(a) { if (!app.net) return false; app.net.sendAction({ ...a }); return true; },
    get localChef() { return app.localChef; },
    get summary() { return app.summary; },
    get profile() { return app.profile; },
    saveProfile() { return app.saveProfile(); },
    resetProfile() { return app.resetProfile(); },
    get store() { return app.store; },
    get events() { return ring; },
    get errors() { return errors; },
    get audio() { return { unlocked: app.audio.unlocked, muted: app.audio.muted, ctxState: app.audio.ctxState, master: app.audio.master ? app.audio.master.gain.value : null }; },
    get render() { return app.renderer.stats; },
    simulateDay,
    goto(name, data) { return app.goto(name, data); },
    get replay() { return app.net && app.net.state.actionLog ? JSON.stringify({ seed: app.net.state.seed, log: app.net.state.actionLog }) : null; },
    project(x, y, z) { const p = app.renderer.rig.project({ x, y, z, isVector3: true }); return { x: p.x, y: p.y }; },
    /** screen position of an item / plate / customer for tests */
    screenOf(kind, id) { return app.screenOf(kind, id); },
    get camera() { const r = app.renderer.rig; return { portrait: r.portrait, camX: r.camX, mode: r.mode, fp: r.fp, fov: r.camera.fov, pitch: r.fpBasePitch + r.pitch, yaw: r.yaw }; },
    get rig() { return app.renderer.rig; },
    get world() { return app.renderer.world; },
    get controller() { return app.controller; },
    get renderer() { return app.renderer; },
    botLevels: BOT_LEVEL_KEYS,
    get online() { return app.online; },
    get account() { return app.account; },
    /** multiplayer test hooks: room info, and drop() simulates a network loss (the client then rejoins) */
    mp: {
      get room() { return app.ws ? app.ws.room : null; },
      get connected() { return !!(app.ws && app.ws.connected); },
      get reconnecting() { return !!(app.ws && app.ws.reconnecting); },
      drop() { if (app.ws && app.ws.ws) { app.ws.ws.close(); return true; } return false; },
    },
  };
  window.__game = api;
  return api;
}

export class DebugPanel {
  constructor(app) {
    this.app = app;
    this.el = document.createElement('div');
    this.el.className = 'debug-panel';
    document.body.appendChild(this.el);
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
    if (this.t < 0.25) return;
    this.t = 0;
    const r = this.app.renderer.stats;
    const s = this.app.net && this.app.net.state;
    this.el.textContent = `fps ${r.fps}  calls ${r.drawCalls}  tris ${r.triangles}  px ${r.pixelRatio}\n` +
      (s ? `tick ${s.tick} t ${s.time.toFixed(1)} ${s.phase} rep ${s.rep.toFixed(2)} chaos ${s.chaos.value.toFixed(0)}\nitems ${s.items.length} cust ${s.customers.length} proj ${s.projectiles.length} x${this.app.timeScale}` : '');
  }
}
