// Rooms: lobby (quick / private), the server-authoritative day (30 Hz sim, 10 Hz snapshots), bots,
// disconnect takeover + reconnect, day-end coin reporting. See DESIGN.md §2.2–2.4 and README.md.
import toni from '../../../party/hooks.cjs';
import { randomBytes, randomInt } from 'node:crypto';
import { STEP, MAX_CHEFS, BOT_THINK_TICKS, BOT_NAMES, DEFAULT_COSMETICS } from '../js/config.js';
import { createState, isWaiting } from '../js/sim/state.js';
import { step, applyAction, validateAction } from '../js/sim/sim.js';
import { coinsFor } from '../js/sim/scoring.js';
import { BotBrain } from '../js/bots/bot.js';
import { cleanCode, sanitizeAction } from './protocol.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I / O
const SNAP_MS = 100;                              // 10 Hz snapshots
const TICK_MS = 33;                               // 30 Hz fixed step driver
const MAX_QUEUE = 256;
const MAX_HUMAN_CLAIMS = 2;                       // a human may hold at most this many bot-order claims
const humanClaims = (st, chef) => st.customers.filter((c) => isWaiting(c) && st.botClaims[c.id] === chef).length;

const send = (conn, obj) => conn && conn.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
const nowMs = () => Date.now();

export class Room {
  /**
   * @param {RoomManager} mgr
   * @param {string} code
   * @param {boolean} pub  public quick-match room (autostarts) vs private (host starts)
   */
  constructor(mgr, code, pub) {
    this.mgr = mgr;
    this.cfg = mgr.cfg;
    this.code = code;
    this.pub = pub;
    this.createdAt = nowMs();
    /** @type {Array<null|{pid:string,name:string,cosmetics:object,ready:boolean,userId:number|null,username:string|null,rtoken:string,conn:object|null,disconnectedAt:number,left:boolean}>} */
    this.slots = new Array(MAX_CHEFS).fill(null);
    this.hostPid = null;
    this.status = 'lobby';
    this.dayIndex = 0;
    this.autostartAt = pub ? nowMs() + this.cfg.quickAutostartMs : null;
    this.state = null;
    this.bots = new Map();
    this.queue = [];
    this.evBuf = [];
    this.timer = null;
    this.destroyed = false;
  }

  // ------------------------------------------------------------ membership
  humans() { return this.slots.filter(Boolean); }
  connected() { return this.slots.filter((s) => s && s.conn); }
  freeIndex() { return this.slots.findIndex((s) => s == null); }
  canJoin() { return this.status === 'lobby' && this.freeIndex() >= 0 && !this.destroyed; }
  slotOf(conn) { return conn.chef != null && this.slots[conn.chef] && this.slots[conn.chef].conn === conn ? this.slots[conn.chef] : null; }

  addPlayer(conn) {
    const i = this.freeIndex();
    if (i < 0 || this.status !== 'lobby') return false;
    this.slots[i] = {
      pid: conn.pid, name: conn.name, cosmetics: conn.cosmetics, ready: false,
      userId: conn.user ? conn.user.userId : null, username: conn.user ? conn.user.username : null,
      rtoken: randomBytes(16).toString('hex'), conn, disconnectedAt: 0, left: false,
    };
    conn.room = this; conn.chef = i;
    if (!this.hostPid) this.hostPid = conn.pid;
    if (this.pub && this.autostartAt == null) this.autostartAt = nowMs() + this.cfg.quickAutostartMs;
    this.broadcastRoom();
    return true;
  }

  /** @param {'leave'|'disconnect'} why */
  removePlayer(conn, why) {
    const s = this.slotOf(conn);
    conn.room = null; conn.chef = null;
    if (!s) return;
    const i = this.slots.indexOf(s);
    if (this.status === 'lobby') {
      this.slots[i] = null;
    } else {
      // playing: a Pro bot takes over the chef; a disconnect may come back with the reconnect token
      s.conn = null;
      s.ready = false;
      s.left = why === 'leave';
      s.disconnectedAt = nowMs();
      this.botTakeover(i);
    }
    if (this.hostPid === s.pid) {
      const next = this.connected()[0];
      this.hostPid = next ? next.pid : null;
    }
    if (!this.maybeDestroy()) this.broadcastRoom();
  }

  /** Reattach a dropped player (join {code, rtoken}) within the reconnect window. */
  reconnect(conn, rtoken) {
    const i = this.slots.findIndex((s) => s && s.rtoken === rtoken);
    if (i < 0) return 'badToken';
    const s = this.slots[i];
    if (s.left) return 'left';
    if (s.conn && s.conn !== conn) {
      // the old socket is half-open (mobile network switch): replace it
      const old = s.conn;
      old.room = null; old.chef = null;
      send(old, { t: 'error', code: 'replaced', msg: 'Reconnected from another connection.' });
      try { old.close(4000, 'replaced'); } catch { /* ignore */ }
    } else if (!s.conn && this.status === 'playing' && nowMs() - s.disconnectedAt > this.cfg.reconnectMs) {
      return 'expired';
    }
    s.conn = conn; s.disconnectedAt = 0;
    s.pid = conn.pid; s.name = conn.name; s.cosmetics = conn.cosmetics;
    if (conn.user) { s.userId = conn.user.userId; s.username = conn.user.username; }
    conn.room = this; conn.chef = i;
    if (!this.hostPid) this.hostPid = conn.pid;
    if (this.status === 'playing') {
      this.bots.delete(i);
      const ch = this.state.chefs[i];
      ch.isBot = false; ch.botLevel = null; ch.name = s.name;
      this.sendStart(s, i, true);
    }
    this.broadcastRoom();
    return null;
  }

  botTakeover(i) {
    if (!this.state) return;
    const ch = this.state.chefs[i];
    ch.isBot = true; ch.botLevel = 'pro';
    this.bots.set(i, new BotBrain(i, 'pro', this.state.seed));
  }

  setReady(conn, on) {
    const s = this.slotOf(conn);
    if (!s || this.status !== 'lobby') return;
    s.ready = !!on;
    if (this.pub && this.autostartAt == null && s.ready) this.autostartAt = nowMs() + this.cfg.quickAutostartMs;
    const hs = this.connected();
    if (this.pub && hs.length >= 2 && hs.every((h) => h.ready)) return this.start();
    this.broadcastRoom();
  }

  requestStart(conn) {
    if (this.status !== 'lobby') return 'notLobby';
    if (conn.pid !== this.hostPid) return 'notHost';
    this.start();
    return null;
  }

  /** Called once per second by the manager. */
  housekeeping(now) {
    if (this.destroyed) return;
    if (this.status === 'lobby' && this.pub && this.autostartAt != null && now >= this.autostartAt && this.connected().length) {
      this.start();
      return;
    }
    if (this.status === 'playing') {
      // drop expired reconnect slots from the account list; the bot keeps cooking
      for (const s of this.slots) if (s && !s.conn && !s.left && now - s.disconnectedAt > this.cfg.reconnectMs) s.left = true;
    }
    this.maybeDestroy();
  }

  maybeDestroy() {
    if (this.destroyed) return true;
    const anyConn = this.slots.some((s) => s && s.conn);
    const anyPending = this.slots.some((s) => s && !s.conn && !s.left && nowMs() - s.disconnectedAt <= this.cfg.reconnectMs);
    if (anyConn || (this.status === 'playing' && anyPending)) return false;
    this.destroy();
    return true;
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const s of this.slots) if (s && s.conn) { s.conn.room = null; s.conn.chef = null; }
    this.mgr.removeRoom(this);
  }

  // ------------------------------------------------------------ day
  start() {
    if (this.status !== 'lobby' || !this.connected().length) return;
    // drop slots whose players are gone (e.g. dropped during the previous end screen)
    for (let i = 0; i < this.slots.length; i++) if (this.slots[i] && !this.slots[i].conn) this.slots[i] = null;
    const seed = randomInt(1, 0xffffffff);
    const botNames = BOT_NAMES.slice();
    const chefs = this.slots.map((s) => {
      if (s) return { name: s.name, isBot: false, cosmetics: s.cosmetics };
      const name = botNames.splice(randomInt(0, botNames.length), 1)[0] || 'Chef Bot';
      return { name, isBot: true, botLevel: this.cfg.botLevel, cosmetics: { ...DEFAULT_COSMETICS } };
    });
    this.state = createState({ seed, chefs, dayLength: this.cfg.dayLength });
    this.bots.clear();
    for (const ch of this.state.chefs) if (ch.isBot) this.bots.set(ch.id, new BotBrain(ch.id, ch.botLevel || 'pro', seed));
    this.status = 'playing';
    this.dayIndex++;
    this.dayRef = `${this.code}-${this.dayIndex}-${seed.toString(36)}-${nowMs().toString(36)}`;
    this.autostartAt = null;
    this.queue = [];
    this.evBuf = [];
    this.acc = 0;
    this.lastT = performance.now();
    this.lastSnap = 0;
    for (const s of this.slots) if (s) { s.ready = false; }
    for (let i = 0; i < this.slots.length; i++) if (this.slots[i]) this.sendStart(this.slots[i], i, false);
    this.broadcastRoom();
    this.timer = setInterval(() => this.loop(), TICK_MS);
    this.mgr.log(`room ${this.code} day ${this.dayIndex} started: ${this.connected().length} human(s), seed ${seed}`);
  }

  sendStart(s, chefId, resume) {
    send(s.conn, { t: 'start', code: this.code, seed: this.state.seed, chefId, rtoken: s.rtoken, resume, tick: this.state.tick, state: this.state });
  }

  /** Queue a client action; acked when it is applied on the next sim tick. */
  act(conn, seq, raw) {
    const s = this.slotOf(conn);
    seq = Number.isInteger(seq) ? seq : null;
    if (!s || this.status !== 'playing') return send(conn, { t: 'ack', seq, ok: false, err: 'notPlaying' });
    if (!conn.actBucket.take()) return send(conn, { t: 'ack', seq, ok: false, err: 'rate' });
    const a = sanitizeAction(raw);
    if (!a) return send(conn, { t: 'ack', seq, ok: false, err: 'bad' });
    if (this.queue.length >= MAX_QUEUE) return send(conn, { t: 'ack', seq, ok: false, err: 'busy' });
    a.chef = conn.chef; // the server decides who you are
    this.queue.push({ a, conn, seq });
  }

  emote(conn, k) {
    const s = this.slotOf(conn);
    if (!s || typeof k !== 'string' || !/^[a-z0-9_]{1,16}$/.test(k) || !conn.emoteBucket.take()) return;
    this.broadcast(JSON.stringify({ t: 'emote', chef: conn.chef, k }));
  }

  loop() {
    if (this.status !== 'playing' || this.destroyed) return;
    const now = performance.now();
    const scale = this.cfg.timeScale;
    this.acc += Math.min(0.25, (now - this.lastT) / 1000) * scale;
    this.lastT = now;
    const maxSteps = Math.ceil(8 * scale);
    let steps = 0;
    let ended = false;
    while (this.acc >= STEP && steps < maxSteps) {
      this.acc -= STEP; steps++;
      if (this.simStep()) { ended = true; break; }
    }
    if (steps >= maxSteps) this.acc = 0; // overloaded: drop time rather than spiral
    if (ended || now - this.lastSnap >= SNAP_MS) { this.lastSnap = now; this.flush(); }
    if (ended) this.endDay();
  }

  /** One fixed step. Returns true when the day just ended. */
  simStep() {
    const st = this.state;
    for (const [id, b] of this.bots) {
      if ((st.tick + id) % BOT_THINK_TICKS === 0) for (const a of b.think(st)) this.queue.push({ a, conn: null, seq: null });
    }
    if (this.queue.length) {
      const q = this.queue; this.queue = [];
      for (const { a, conn, seq } of q) {
        if (conn) {
          // the player may have dropped (bot took over) between receive and apply
          if (conn.room !== this || conn.chef !== a.chef) continue;
          const v = a.t === 'claim' && humanClaims(st, a.chef) >= MAX_HUMAN_CLAIMS ? { ok: false, err: 'claimLimit' } : validateAction(st, a);
          if (!v.ok) { send(conn, { t: 'ack', seq, ok: false, err: v.err }); continue; }
          for (const e of applyAction(st, a)) this.evBuf.push(e);
          send(conn, { t: 'ack', seq, ok: true });
        } else {
          for (const e of applyAction(st, a)) if (e.e !== 'denied') this.evBuf.push(e);
        }
      }
    }
    let ended = false;
    for (const e of step(st, STEP)) {
      this.evBuf.push(e);
      if (e.e === 'dayEnd') { ended = true; this.daySummary = e.summary; }
    }
    return ended || st.phase === 'ended';
  }

  /** Send the snapshot, then the events since the last one (clients apply snap, then consume ev). */
  flush() {
    const tick = this.state.tick;
    this.broadcast(`{"t":"snap","tick":${tick},"s":${JSON.stringify(this.state)}}`);
    if (this.evBuf.length) {
      this.broadcast(`{"t":"ev","tick":${tick},"list":${JSON.stringify(this.evBuf)}}`);
      this.evBuf = [];
    }
  }

  endDay() {
    clearInterval(this.timer); this.timer = null;
    const sum = this.daySummary;
    const entries=this.slots.map((s,i)=>({s,i})).filter(x=>x.s?.conn);
    toni.complete(entries.map(x=>x.s.conn.ws),entries.map(x=>sum.chefs.find(c=>c.id===x.i)?.take||0));
    const now = nowMs();
    const credit = [];
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s) continue;
      const coins = coinsFor(sum, i);
      // accounts are credited if still here, or dropped but within the reconnect window
      const eligible = s.userId != null && (s.conn || (!s.left && now - s.disconnectedAt <= this.cfg.reconnectMs));
      if (eligible && this.mgr.api.enabled) credit.push({ slot: s, chefId: i, coins });
      send(s.conn, { t: 'end', chefId: i, summary: sum, coins, account: eligible && this.mgr.api.enabled, roomRef: this.dayRef });
    }
    this.mgr.log(`room ${this.code} day ${this.dayIndex} ended (${credit.length} account(s) to credit)`);
    if (credit.length) this.report(credit, sum, this.dayRef);
    // back to the lobby with the players still here
    this.status = 'lobby';
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s && !s.conn) this.slots[i] = null;
      else if (s) s.ready = false;
    }
    this.bots.clear();
    this.queue = [];
    this.lastSummary = sum;
    if (!this.hostPid || !this.connected().some((s) => s.pid === this.hostPid)) {
      const h = this.connected()[0]; this.hostPid = h ? h.pid : null;
    }
    if (!this.maybeDestroy()) this.broadcastRoom();
  }

  async report(credit, sum, roomRef) {
    const payload = { roomRef, summary: sum, players: credit.map((c) => ({ userId: c.slot.userId, chefId: c.chefId, coins: c.coins })) };
    const res = await this.mgr.api.result(payload, this.cfg.apiRetry);
    if (!res.ok) this.mgr.log(`room ${this.code}: server_result ${roomRef} failed: ${res.error}`);
    credit.forEach((c, idx) => {
      const r = res.ok ? (res.results || []).find((x) => x.index === idx) : null;
      const conn = c.slot.conn || this.mgr.connByUser(c.slot.userId);
      const msg = { t: 'credit', roomRef, ok: !!(r && r.ok) || !!res.duplicate, coins: r && r.ok ? r.coins : c.coins };
      if (r && r.ok) msg.balance = r.balance;
      if (res.duplicate) msg.duplicate = true;
      if (!msg.ok) msg.err = (r && r.error) || res.error;
      send(conn, msg);
    });
  }

  // ------------------------------------------------------------ broadcast
  broadcast(str) { for (const s of this.slots) if (s && s.conn) s.conn.send(str); }

  roomInfo() {
    const botNames = BOT_NAMES;
    return {
      t: 'room', code: this.code, pub: this.pub, host: this.hostPid, status: this.status, day: this.dayIndex,
      autostartIn: this.status === 'lobby' && this.autostartAt != null ? Math.max(0, Math.ceil((this.autostartAt - nowMs()) / 1000)) : null,
      slots: this.slots.map((s, i) => {
        if (this.status === 'playing' && this.state) {
          const ch = this.state.chefs[i];
          return { chef: i, pid: s && s.conn ? s.pid : null, name: ch.name, isBot: ch.isBot, cosmetics: ch.cosmetics, ready: false, away: !!(s && !s.conn) };
        }
        if (!s) return { chef: i, pid: null, name: botNames[i % botNames.length], isBot: true, cosmetics: { ...DEFAULT_COSMETICS }, ready: true, empty: true };
        return { chef: i, pid: s.pid, name: s.name, isBot: false, cosmetics: s.cosmetics, ready: s.ready, account: s.userId != null };
      }),
    };
  }

  broadcastRoom() {
    if (this.destroyed) return;
    const base = this.roomInfo();
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s && s.conn) send(s.conn, { ...base, you: i, rtoken: s.rtoken });
    }
  }
}

export class RoomManager {
  constructor(cfg, api, log = () => {}) {
    this.cfg = cfg;
    this.api = api;
    this.log = log;
    this.rooms = new Map();
    this.conns = new Set();
    this.hk = setInterval(() => this.housekeeping(), 1000);
    this.hk.unref?.();
  }

  stats() {
    let playing = 0;
    for (const r of this.rooms.values()) if (r.status === 'playing') playing++;
    return { rooms: this.rooms.size, playing, conns: this.conns.size };
  }

  connByUser(userId) {
    if (userId == null) return null;
    for (const c of this.conns) if (c.user && c.user.userId === userId) return c;
    return null;
  }

  newCode() {
    for (let n = 0; n < 1000; n++) {
      let c = '';
      for (let i = 0; i < 4; i++) c += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
      if (!this.rooms.has(c)) return c;
    }
    return null;
  }

  createRoom(pub) {
    if (this.rooms.size >= this.cfg.maxRooms) return null;
    const code = this.newCode();
    if (!code) return null;
    const r = new Room(this, code, pub);
    this.rooms.set(code, r);
    return r;
  }

  removeRoom(r) { if (this.rooms.get(r.code) === r) this.rooms.delete(r.code); }

  /** Quick match: the fullest open public lobby, else a new public room. */
  quick(conn) {
    let best = null;
    for (const r of this.rooms.values()) {
      if (!r.pub || !r.canJoin()) continue;
      if (!best || r.connected().length > best.connected().length) best = r;
    }
    const room = best || this.createRoom(true);
    if (!room) return 'full';
    return room.addPlayer(conn) ? null : 'full';
  }

  create(conn, priv) {
    const room = this.createRoom(!priv);
    if (!room) return 'full';
    room.addPlayer(conn);
    return null;
  }

  join(conn, code, rtoken) {
    code = cleanCode(code);
    const room = code && this.rooms.get(code);
    if (!room) return 'noRoom';
    if (typeof rtoken === 'string' && rtoken) {
      const err = room.reconnect(conn, rtoken);
      if (err !== 'badToken' || room.status !== 'lobby') return err;
    }
    if (room.status !== 'lobby') return 'inProgress';
    return room.addPlayer(conn) ? null : 'roomFull';
  }

  leave(conn, why = 'leave') { if (conn.room) conn.room.removePlayer(conn, why); }

  housekeeping() {
    const now = nowMs();
    for (const r of [...this.rooms.values()]) r.housekeeping(now);
    for (const r of this.rooms.values()) if (r.status === 'lobby' && r.pub && r.autostartAt != null) r.broadcastRoom();
  }

  close() {
    clearInterval(this.hk);
    for (const r of [...this.rooms.values()]) r.destroy();
  }
}
