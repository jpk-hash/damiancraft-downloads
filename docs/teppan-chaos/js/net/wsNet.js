// WsNet: server-authoritative multiplayer client (protocol v1, see server/README.md).
// One WebSocket carries the lobby and the day. During a day it implements the Net interface:
// `state` is the latest snapshot (10 Hz) with timers extrapolated locally between snapshots, events from
// `ev` messages are queued for drainEvents(), actions go out as {t:'act', seq, a} and refused acks become
// local `denied` events. A dropped socket reconnects with the room code + rejoin token.
import { currentStep } from '../sim/cooking.js';

const PROTOCOL = 1;
const MAX_EXTRAPOLATE = 0.35;               // seconds past the last snapshot we keep advancing timers
const RECONNECT_DELAYS = [500, 1000, 2000, 3000, 5000, 5000, 8000, 8000, 10000, 10000]; // ~52 s < 60 s window
const FATAL_JOIN = new Set(['expired', 'left', 'noRoom', 'inProgress', 'roomFull', 'replaced', 'version']);

/**
 * Advance the visible timers of a snapshot by dt without running sim rules (no state transitions,
 * no events). The next snapshot replaces everything, so this only smooths what the player sees.
 */
export function extrapolate(st, dt) {
  if (!st || dt <= 0 || st.phase === 'ended') return;
  if (st.phase === 'intro') st.introT = Math.max(0, st.introT - dt);
  else if (st.phase === 'open' || st.phase === 'lastCall') st.time = Math.min(st.dayLength, st.time + dt);
  else if (st.phase === 'closed') st.closeT += dt;
  for (const p of st.projectiles) p.t = Math.min(p.dur * 0.999, p.t + dt);
  for (const c of st.customers) {
    if (c.splat > 0) c.splat = Math.max(0, c.splat - dt);
    switch (c.state) {
      case 'walkIn': case 'think': case 'eating': case 'leaving': case 'stormOff':
        c.t = Math.max(0.001, c.t - dt); break;
      case 'waiting':
        c.waitT += dt;
        c.patience = Math.max(0.001, c.patience - dt);
        break;
      case 'asleep': c.waitT += dt; break;
      default: break;
    }
  }
  for (const it of st.items) {
    if (!it.loc || it.loc.k !== 'slot') continue;
    if (it.status === 'cooking') {
      const s = currentStep(it);
      if (s && s.d) it.prog = Math.min(s.d * 0.999, it.prog + dt);
    } else if (it.status === 'needsAction') it.wait += dt;
    else if (it.status === 'done') it.doneT += dt;
  }
  for (const ch of st.chefs) {
    for (const k in ch.cd) if (ch.cd[k] > 0) ch.cd[k] = Math.max(0, ch.cd[k] - dt);
    if (ch.dazed > 0) ch.dazed = Math.max(0, ch.dazed - dt);
  }
}

export class WsNet {
  /**
   * @param {{url:string, name:string, cosmetics:object, token?:string|null, handlers?:object}} opts
   * handlers: onRoom(room), onStart(msg), onEnd(msg), onCredit(msg), onError(msg), onStatus(kind, info), onEmote(msg)
   */
  constructor(opts = {}) {
    this.mode = 'ws';
    this.opts = opts;
    this.url = opts.url;
    this.h = opts.handlers || {};
    this.ws = null;
    this.state = null;
    this.localChef = -1;
    this.events = [];
    this.seq = 0;
    this.pid = null;
    this.welcome = null;
    this.room = null;
    this.code = null;
    this.rtoken = null;
    this.playing = false;
    this.closed = false;
    this.reconnecting = false;
    this.sinceSnap = 0;
    this.rtt = 0;
    this.pingTimer = null;
  }

  get isHost() { return !!(this.room && this.pid && this.room.host === this.pid); }
  get connected() { return !!(this.ws && this.ws.readyState === 1 && this.welcome); }

  /** open the socket and say hello; resolves the welcome message, or null (offline / timeout) */
  connect(timeoutMs = 90000) {
    return new Promise((resolve) => {
      if (!this.url || typeof WebSocket === 'undefined') return resolve(null);
      let done = false;
      const finish = (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
      const timer = setTimeout(() => { if (!done) { this.dropSocket(); finish(null); } }, timeoutMs);
      let ws;
      try { ws = new WebSocket(this.url); } catch (_) { return finish(null); }
      this.ws = ws;
      this.welcome = null;
      ws.onopen = () => {
        const hello = { t: 'hello', v: PROTOCOL, name: this.opts.name || 'Chef', cosmetics: this.opts.cosmetics || {} };
        if (this.opts.token) hello.token = this.opts.token;
        this.sendRaw(hello);
      };
      ws.onmessage = (m) => {
        let msg;
        try { msg = JSON.parse(m.data); } catch (_) { return; }
        if (msg.t === 'welcome' && !done) { this.onMessage(msg); finish(msg); return; }
        this.onMessage(msg);
      };
      ws.onerror = () => { /* onclose follows */ };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.stopPing();
        if (!done) { finish(null); return; }
        this.onDrop();
      };
    });
  }

  dropSocket() {
    const ws = this.ws;
    this.ws = null;
    if (ws) { ws.onclose = null; ws.onmessage = null; try { ws.close(); } catch (_) { /* ignore */ } }
    this.stopPing();
  }

  sendRaw(obj) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try { this.ws.send(JSON.stringify(obj)); return true; } catch (_) { return false; }
  }

  // ------------------------------------------------------------ lobby commands
  quick() { this.sendRaw({ t: 'quick' }); }
  create(priv = true) { this.sendRaw({ t: 'create', priv }); }
  join(code) { this.sendRaw({ t: 'join', code: String(code || '').toUpperCase().trim() }); }
  ready(on) { this.sendRaw({ t: 'ready', on: !!on }); }
  start() { this.sendRaw({ t: 'start' }); }
  emote(k) { this.sendRaw({ t: 'emote', k }); }
  leave() {
    this.sendRaw({ t: 'leave' });
    this.room = null; this.code = null; this.rtoken = null; this.playing = false; this.state = null;
  }

  /** close for good (leaving multiplayer) */
  close() {
    this.closed = true;
    if (this.ws && this.ws.readyState === 1) this.sendRaw({ t: 'leave' });
    this.dropSocket();
    clearTimeout(this.reTimer);
  }

  // ------------------------------------------------------------ Net interface (during a day)
  sendAction(a) {
    if (!this.playing) return;
    const { chef, ...rest } = a; // the server decides who we are
    this.sendRaw({ t: 'act', seq: ++this.seq, a: rest });
  }
  tick(dt) {
    if (!this.state) return;
    const room = Math.max(0, MAX_EXTRAPOLATE - this.sinceSnap);
    const d = Math.min(dt, room);
    this.sinceSnap += dt;
    if (d > 0) extrapolate(this.state, d);
  }
  drainEvents() { const e = this.events; this.events = []; return e; }
  /** the day view is torn down; the connection stays for the lobby */
  destroy() { this.events = []; }

  // ------------------------------------------------------------ incoming
  onMessage(m) {
    switch (m.t) {
      case 'welcome':
        this.pid = m.pid; this.welcome = m;
        this.startPing();
        break;
      case 'room':
        this.room = m; this.code = m.code;
        if (m.rtoken) this.rtoken = m.rtoken;
        if (m.status !== 'playing') this.playing = false;
        this.reconnected();
        this.h.onRoom && this.h.onRoom(m);
        break;
      case 'start':
        this.code = m.code; this.rtoken = m.rtoken;
        this.localChef = m.chefId;
        this.state = m.state;
        this.sinceSnap = 0;
        this.events = [];
        this.playing = true;
        this.reconnected();
        this.h.onStart && this.h.onStart(m);
        break;
      case 'snap':
        if (!this.playing) break;
        this.state = m.s;
        this.sinceSnap = 0;
        break;
      case 'ev':
        if (!this.playing) break;
        for (const e of m.list) this.events.push(e);
        break;
      case 'ack':
        if (!m.ok && this.playing) this.events.push({ e: 'denied', chef: this.localChef, err: m.err, tick: this.state ? this.state.tick : 0 });
        break;
      case 'end':
        this.playing = false;
        this.h.onEnd && this.h.onEnd(m);
        break;
      case 'credit': this.h.onCredit && this.h.onCredit(m); break;
      case 'emote': this.h.onEmote && this.h.onEmote(m); break;
      case 'pong': if (typeof m.tc === 'number') this.rtt = performance.now() - m.tc; break;
      case 'error':
        if (this.reconnecting && FATAL_JOIN.has(m.code)) this.giveUp(m.code);
        if (m.code === 'replaced') { this.closed = true; }
        this.h.onError && this.h.onError(m);
        break;
      default: break;
    }
  }

  startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => this.sendRaw({ t: 'ping', tc: performance.now() }), 10000);
  }
  stopPing() { if (this.pingTimer) clearInterval(this.pingTimer); this.pingTimer = null; }

  // ------------------------------------------------------------ reconnect
  onDrop() {
    if (this.closed) return;
    if (!this.code) { this.h.onStatus && this.h.onStatus('lost', { code: 'closed' }); return; }
    this.reconnecting = true;
    this.attempt = 0;
    this.h.onStatus && this.h.onStatus('reconnecting');
    this.scheduleReconnect();
  }

  scheduleReconnect() {
    if (this.closed || !this.reconnecting) return;
    if (this.attempt >= RECONNECT_DELAYS.length) { this.giveUp('timeout'); return; }
    const delay = RECONNECT_DELAYS[this.attempt++];
    this.reTimer = setTimeout(async () => {
      if (this.closed || !this.reconnecting) return;
      const w = await this.connect(4000);
      if (this.closed || !this.reconnecting) return;
      if (!w) { this.scheduleReconnect(); return; }
      // success = start{resume} (day still running) or room (lobby); fatal errors arrive as error messages
      this.sendRaw({ t: 'join', code: this.code, rtoken: this.rtoken });
    }, delay);
  }

  reconnected() {
    if (!this.reconnecting) return;
    this.reconnecting = false;
    this.h.onStatus && this.h.onStatus('reconnected');
  }

  giveUp(code) {
    this.reconnecting = false;
    this.playing = false;
    this.code = null; this.rtoken = null;
    this.h.onStatus && this.h.onStatus('lost', { code });
  }
}
