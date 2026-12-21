// WORLDGLITCH — multiplayer game server
// Serves the game from ./public and runs rooms over WebSocket (/ws):
//  • room codes, public/private worlds, up to 16 players, server-authoritative glitch clock
//  • shared bases (with owner locks), resource depletion, vehicles (one driver each), trading, chat
//  • creature simulation is delegated to one player per room (the "host") and handed over on leave
//  • rate limits, payload validation, heartbeats, reconnect with the same identity
//  • worlds are saved to ./data/rooms.json so bases and vehicles survive restarts
//
//   npm install && npm start          PORT (default 8080), HOST (default 0.0.0.0)
//   ALLOWED_ORIGINS=https://my.site    optional comma-separated list of pages allowed to connect
//   DATA_DIR=./data                    where worlds are saved
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GLITCHES, MAX_PLAYERS, pickGlitch, glitchDur, warnFor } from './public/src/shared.js';
import { PIECES, ITEMS } from './public/src/items.js';
import { sanitizeLook, EMOTES, OPTIONS } from './public/src/looks.js';
import { TRACKS, raceCheckpoints, RACE_GLITCH_IDS, MATCH_KINDS, TITAN_MP, COUNTDOWN, ZONE_PHASES, ROYALE_GLITCH, CRATES } from './public/src/tracks.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, 'public');
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(HERE, 'data'));
const SAVE_FILE = path.join(DATA_DIR, 'rooms.json');
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const SALT = process.env.ID_SALT || 'worldglitch';
const DAY_LENGTH = 16 * 60; // seconds per day/night cycle (matches client)
const MAX_ROOMS = 8, MAX_BUILDS = 4000, MAX_VEHICLES = 200, MAX_OWNED_VEHICLES = 12;
const EMPTY_ROOM_TTL = 10 * 60 * 1000, SAVED_ROOM_TTL = 14 * 24 * 3600 * 1000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8', '.webmanifest': 'application/manifest+json' };

const rooms = new Map();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
// guardian telegraphs / projectiles: only known fields, clamped
const colorOk = (c) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#ffffff');
const clampN = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : 0));
const FX_EFF = new Set(['burn', 'poison', 'chill', 'lift']), FX_VIS = new Set(['boom', 'ice', 'acid', 'shards', 'pixels']);
function guardianFx(k, o) {
  const eff = FX_EFF.has(o.eff) ? o.eff : undefined, name = String(o.name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, 30), col = colorOk(o.col), dmg = clampN(o.dmg, 0, 40);
  if (k === 'proj') return { p: [0, 1, 2].map((i) => clampN(o.p?.[i], -5000, 5000)), v: [0, 1, 2].map((i) => clampN(o.v?.[i], -200, 200)), dmg, eff, col, name };
  const out = { s: o.s === 'l' ? 'l' : o.s === 'q' ? 'q' : 'c', x: clampN(o.x, -5000, 5000), z: clampN(o.z, -5000, 5000), r: clampN(o.r, 0, 40), t: clampN(o.t, 0.2, 4), dmg, eff, col, name,
    fx: FX_VIS.has(o.fx) ? o.fx : undefined, knock: clampN(o.knock, 0, 20), grounded: !!o.grounded, square: !!o.square };
  if (out.s === 'l') Object.assign(out, { a: clampN(o.a, -10, 10), L: clampN(o.L, 0, 80), w: clampN(o.w, 0, 20), beam: !!o.beam });
  if (o.by !== undefined) out.by = clampN(o.by, -5000, 5000);
  return out;
}
const clean = (s, n = 24) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
const num = (v, lim = 1e5) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? v : 0);
const EVENT_KINDS = new Set(['invasion', 'meteors', 'herd', 'treasure', 'rescue', 'crash', 'radio', 'portal', 'worldboss', 'disaster', 'skywhale', 'golden']);
const newCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 5 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; };
const pidOf = (uid) => crypto.createHash('sha256').update(SALT + ':' + uid).digest('hex').slice(0, 12);

function makeRoom({ name, isPublic, mode, interval } = {}, code) {
  const r = {
    code: code || newCode(), name: clean(name, 32) || 'Unnamed world', public: !!isPublic, mode: mode === 'pvp' ? 'pvp' : 'coop',
    interval: [30, 90, 180, 300].includes(interval) ? interval : 300,
    players: new Map(), builds: new Map(), nodes: new Map(), vehicles: new Map(), boss: false, created: Date.now(), touched: Date.now(), host: null,
    glitch: { nextAt: 0, active: null, upcoming: null, history: [] }, dirty: true,
  };
  r.glitch.nextAt = Date.now() + r.interval * 1000;
  rooms.set(r.code, r); return r;
}
const pub = (r) => ({ code: r.code, name: r.name, public: r.public, mode: r.mode, interval: r.interval });

// ---------------------------------------------------------------- Stage 4c matches (one at a time per room)
// The server owns the match clock, who is in it, eliminations, loot claims, checkpoints and results; clients simulate
// the rest (zone and crates come from the shared seed, guardians from the room's creature host).
const matchInfo = (r) => (r.match && r.match.state !== 'done' ? { kind: r.match.kind, track: r.match.track, state: r.match.state, ids: [...r.match.ids] } : null);
function startMatch(r, by, kind, track) {
  const now = Date.now(), ids = [...r.players.keys()];
  const m = { kind, track: kind === 'race' ? track : undefined, seed: crypto.randomInt(1e9), ids: new Set(ids), alive: new Set(ids), names: new Map(ids.map((id) => [id, r.players.get(id).name])), state: 'count', startAt: now + COUNTDOWN * 1000, stage: 0, prog: new Map(), lastCp: new Map(), fin: [], taken: new Set(), glAt: 0, firstFin: 0 };
  r.match = m;
  if (kind === 'race') { // race glitches replace the world's glitch clock until the race ends
    r.glitch.pausedFor = 'race'; r.glitch.nextAt = now + 3600e3; r.glitch.upcoming = null; m.glAt = m.startAt + 20000;
    broadcast(r, { t: 'gsched', in: 3600, id: null });
  }
  broadcast(r, { t: 'mstart', kind, track: m.track, seed: m.seed, cd: COUNTDOWN, ids, by: by.name });
  log(`[${r.code}] ${by.name} started ${kind}${m.track ? ' (' + m.track + ')' : ''} with ${ids.length} player(s)`);
}
function endMatch(r, extra = {}) {
  const m = r.match; if (!m || m.state === 'done') return; m.state = 'done'; r.match = null;
  broadcast(r, { t: 'mend', kind: m.kind, ...extra });
  if (r.glitch.pausedFor) { r.glitch.pausedFor = null; r.glitch.nextAt = Date.now() + 60000; broadcast(r, { t: 'gsched', in: 60, id: null }); }
  log(`[${r.code}] ${m.kind} ended${extra.winner ? ': ' + extra.winner + ' won' : ''}`);
}
function raceResults(r, m) {
  const out = m.fin.map((f) => ({ id: f.id, name: f.name, time: f.time }));
  for (const id of m.ids) if (!m.fin.some((f) => f.id === id)) out.push({ id, name: m.names.get(id) || '?', time: null });
  return out;
}
function royaleCheck(r) {
  const m = r.match; if (!m || m.kind !== 'royale') return;
  if (m.alive.size <= 1) { const w = [...m.alive][0]; endMatch(r, { winner: w ? m.names.get(w) : null, winnerId: w || null }); }
}
function matchLeave(r, p) {
  const m = r.match; if (!m || !m.ids.has(p.id)) return;
  if (m.kind === 'royale' && m.alive.has(p.id)) { m.alive.delete(p.id); broadcast(r, { t: 'mout', id: p.id, name: p.name, by: 'leaving', left: m.alive.size }); royaleCheck(r); return; }
  if (m.kind === 'race' || m.kind === 'titan') { m.alive.delete(p.id); if (!m.alive.size) endMatch(r, { reason: 'Everyone left the match.', results: m.kind === 'race' ? raceResults(r, m) : undefined }); }
}
// effective glitch interval: Battle Royale shortens it every storm phase
function glitchInterval(r) {
  const m = r.match; if (!m || m.kind !== 'royale' || m.state !== 'run') return r.interval;
  let t = (Date.now() - m.startAt) / 1000, ph = 0; for (const [w, sh] of ZONE_PHASES) { if (t < w + sh) break; t -= w + sh; ph++; }
  return Math.min(r.interval, ROYALE_GLITCH[Math.min(ph, ROYALE_GLITCH.length - 1)]);
}
function broadcast(r, m, except) { const s = JSON.stringify(m); for (const p of r.players.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(s); }
function sendTo(p, m) { if (p && p.ws.readyState === 1) p.ws.send(JSON.stringify(m)); }
const dayOf = (r) => ((Date.now() - r.created) / 1000 / DAY_LENGTH + 0.3) % 1;
const playerInfo = (p) => ({ id: p.id, pid: p.pid, name: p.name, look: p.look, s: p.s });
function pickHost(r) {
  if (r.host && r.players.has(r.host)) return;
  const first = [...r.players.values()].sort((a, b) => a.joined - b.joined)[0];
  r.host = first ? first.id : null;
  if (first) broadcast(r, { t: 'host', id: r.host });
}

// ---------------------------------------------------------------- persistence
function saveRooms() {
  const out = [];
  for (const r of rooms.values()) {
    if (!r.builds.size && !r.vehicles.size && !r.boss) continue;
    out.push({ code: r.code, name: r.name, public: r.public, mode: r.mode, interval: r.interval, created: r.created, touched: r.touched, boss: r.boss, builds: [...r.builds.values()], vehicles: [...r.vehicles.values()].filter((v) => !String(v.id).startsWith('mr_')).map((v) => ({ ...v, driver: null })) });
  }
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(SAVE_FILE + '.tmp', JSON.stringify(out)); fs.renameSync(SAVE_FILE + '.tmp', SAVE_FILE); }
  catch (e) { log('save failed:', e.message); }
  for (const r of rooms.values()) r.dirty = false;
}
function loadRooms() {
  try {
    const list = JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8')); let n = 0;
    for (const d of list) {
      if (Date.now() - (d.touched || 0) > SAVED_ROOM_TTL) continue;
      const r = makeRoom({ name: d.name, isPublic: d.public, mode: d.mode, interval: d.interval }, d.code);
      r.created = d.created || Date.now(); r.touched = d.touched || Date.now(); r.boss = !!d.boss;
      for (const b of d.builds || []) r.builds.set(String(b.id), b);
      for (const v of d.vehicles || []) r.vehicles.set(String(v.id), v);
      r.dirty = false; n++;
    }
    log(`restored ${n} saved world(s) from ${SAVE_FILE}`);
  } catch (e) { if (e.code !== 'ENOENT') log('could not read saved worlds:', e.message); }
}

// ---------------------------------------------------------------- validation
function validBuild(p, ownerPid) {
  if (!p || typeof p !== 'object' || !PIECES[p.type]) return null;
  const id = clean(p.id, 24); if (!id) return null;
  const b = { id, type: p.type, x: num(p.x, 5000), y: num(p.y, 5000), z: num(p.z, 5000), rot: (Number(p.rot) | 0) & 3, tier: Math.max(0, Math.min(2, Number(p.tier) | 0)), owner: ownerPid, locked: !!p.locked, open: !!p.open };
  if (p.hp !== undefined) b.hp = num(p.hp, 1e4);
  if (p.store) b.store = sanitizeStore(p.store);
  for (const k of ['text', 'col', 'on', 'lvl', 'crop', 'cropT', 'rcp']) if (p[k] !== undefined) { const x = buildField(k, p[k]); if (x !== undefined) b[k] = x; }
  return b;
}
function sanitizeStore(st) { return (Array.isArray(st) ? st : []).filter((x) => x && ITEMS[x.id]).slice(0, 20).map((x) => ({ id: x.id, n: Math.max(1, Math.min(9999, Number(x.n) | 0)) })); }
const BUILD_FIELDS = new Set(['tier', 'locked', 'open', 'hp', 'store', 'text', 'col', 'on', 'lvl', 'crop', 'cropT', 'rcp']);
const CROP_IDS = new Set(['', 'fruit', 'fiber', 'glowgel', 'crystal']);
// Building 2.0 fields: sanitised one by one (undefined = drop)
function buildField(k, v) {
  switch (k) {
    case 'store': return sanitizeStore(v || {});
    case 'tier': return Math.max(0, Math.min(2, Number(v) | 0));
    case 'text': return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').slice(0, 60) : undefined;
    case 'col': return /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
    case 'crop': return CROP_IDS.has(v) ? v : undefined;
    case 'rcp': return typeof v === 'string' && ITEMS[v] ? v : undefined;
    case 'lvl': return Math.max(0, Math.min(4, Number(v) | 0));
    case 'cropT': return Math.max(0, Math.min(1e4, Number(v) || 0));
    default: return typeof v === 'boolean' ? v : num(v, 1e4);
  }
}
const VTYPES = ['hoverboard', 'bike', 'buggy', 'racer', 'truck', 'rover', 'jetski', 'sub', 'flycar', 'gyro', 'ship', 'quad', 'monster', 'sedan', 'taxi', 'police', 'jet'];
function validVehicle(v, ownerPid) {
  if (!v || typeof v !== 'object' || !/^[\w-]{2,24}$/.test(String(v.id)) || !VTYPES.includes(v.type)) return null;
  return { id: String(v.id), type: v.type, x: num(v.x, 5000), y: num(v.y, 5000), z: num(v.z, 5000), yaw: num(v.yaw, 100), fuel: Math.max(0, Math.min(100, num(v.fuel, 100))), world: !!v.world, owner: v.world ? null : ownerPid, color: /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#46f0d2', skin: OPTIONS.vskin.includes(v.skin) ? v.skin : 'stock', driver: null };
}
const tradeItem = (x) => (x && ITEMS[x.id] ? { id: x.id, n: Math.max(1, Math.min(999, Number(x.n) | 0)) } : null);

// ---------------------------------------------------------------- HTTP
const fileCache = new Map(); // path -> { mtime, raw, gz }
function serveFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); return; }
    const ext = path.extname(file), type = MIME[ext] || 'application/octet-stream';
    let c = fileCache.get(file);
    const send = () => {
      const gz = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && c.gz;
      const h = { 'content-type': type, 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=300', 'x-content-type-options': 'nosniff', etag: c.etag };
      if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, h); res.end(); return; }
      if (gz) h['content-encoding'] = 'gzip'; h.vary = 'accept-encoding';
      res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : gz ? c.gz : c.raw);
    };
    if (c && c.mtime === st.mtimeMs) return send();
    fs.readFile(file, (e2, raw) => {
      if (e2) { res.writeHead(500); res.end(); return; }
      const compressible = /\.(html|js|css|json|svg|md)$/.test(ext);
      c = { mtime: st.mtimeMs, raw, gz: compressible ? zlib.gzipSync(raw, { level: 6 }) : null, etag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
      fileCache.set(file, c); send();
    });
  });
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/rooms') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify([...rooms.values()].filter((r) => r.public).map((r) => ({ ...pub(r), players: r.players.size, max: MAX_PLAYERS })).sort((a, b) => b.players - a.players).slice(0, 100)));
    return;
  }
  if (url.pathname === '/healthz') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: [...rooms.values()].reduce((n, r) => n + r.players.size, 0) })); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let p; try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  serveFile(req, res, file);
});

// ---------------------------------------------------------------- WebSocket
const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 128 * 1024, perMessageDeflate: false,
  verifyClient: ({ origin, req }) => { if (!ORIGINS.length || ORIGINS.includes(origin)) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } }, // the game's own page is always allowed
});
let nextId = 1;
wss.on('connection', (ws, req) => {
  let me = null, room = null;
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
  // token bucket: ~60 messages/s sustained, bursts of 120
  let tokens = 120, last = Date.now(), chatT = 0, strikes = 0;
  const allow = () => { const now = Date.now(); tokens = Math.min(120, tokens + (now - last) * 0.06); last = now; if (tokens < 1) { if (++strikes > 400) ws.close(1008, 'Too many messages'); return false; } tokens--; return true; };

  ws.on('message', (raw) => {
    if (!allow()) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) return hello(m);
    if (!room.players.has(me.id)) return;
    room.touched = Date.now();
    const relay = (extra) => { const p = room.players.get(m.to); if (p && p !== me) sendTo(p, { ...extra, from: me.id }); };
    switch (m.t) {
      case 's': if (Array.isArray(m.s) && m.s.length <= 14) me.s = m.s.map((v, i) => (i === 7 ? (typeof v === 'string' ? v.slice(0, 24) : 0) : num(v, 1e5))); break;
      case 'ping': sendTo(me, { t: 'pong', c: num(m.c, 1e15) }); break;
      case 'chat': { const now = Date.now(); if (now - chatT < 400) break; chatT = now; const msg = clean(m.msg, 200); if (msg) broadcast(room, { t: 'chat', from: me.name, msg }); break; }
      case 'vskin': { const v = room.vehicles.get(String(m.id)); if (v && !v.world && v.owner === me.pid && OPTIONS.vskin.includes(m.skin)) { v.skin = m.skin; room.dirty = true; broadcast(room, { t: 'vskin', id: v.id, skin: v.skin }, me); } break; }
      case 'look': { const now = Date.now(); if (now - (me.lookT || 0) < 1000) break; me.lookT = now; me.look = sanitizeLook(m.look); broadcast(room, { t: 'look', id: me.id, look: me.look }, me); break; }
      case 'emote': if (EMOTES.includes(m.e)) broadcast(room, { t: 'emote', id: me.id, e: m.e }, me); break;
      case 'build': { if (room.builds.size >= MAX_BUILDS) break; const b = validBuild(m.p, me.pid); if (!b || room.builds.has(b.id)) break; room.builds.set(b.id, b); room.dirty = true; broadcast(room, { t: 'build', p: b }, me); break; }
      case 'unbuild': { const id = String(m.id), b = room.builds.get(id); if (b && (!b.locked || b.owner === me.pid)) { room.builds.delete(id); room.dirty = true; broadcast(room, { t: 'unbuild', id }, me); } break; }
      case 'bupd': {
        const id = String(m.id), b = room.builds.get(id); if (!b || !m.f || typeof m.f !== 'object') break;
        if (b.locked && b.owner !== me.pid) break;
        if ('locked' in m.f && b.owner !== me.pid) break;
        const f = {}; for (const [k, v] of Object.entries(m.f)) if (BUILD_FIELDS.has(k)) { const x = buildField(k, v); if (x !== undefined) f[k] = x; }
        Object.assign(b, f); room.dirty = true; broadcast(room, { t: 'bupd', id, f }, me); break;
      }
      case 'node': if (Number.isInteger(m.id) && m.id >= 0 && m.id < 100000) { room.nodes.set(m.id, Date.now() + 180000); broadcast(room, { t: 'node', id: m.id, respawn: 180 }, me); } break;
      case 'prank': {
        if (!GLITCHES[m.id] || Date.now() - (me.prankT || 0) < 25000) break; me.prankT = Date.now();
        let hit = 0;
        for (const p of room.players.values()) if (p !== me && Math.hypot(p.s[0] - me.s[0], p.s[2] - me.s[2]) < 60) { sendTo(p, { t: 'prank', id: m.id, fromName: me.name }); hit++; }
        if (!hit) sendTo(me, { t: 'prank', id: m.id, fromName: 'Your own remote (nobody nearby)' });
        break;
      }
      case 'hit': if (room.mode === 'pvp' || (room.match?.kind === 'royale' && room.match.state === 'run' && room.match.alive.has(me.id) && room.match.alive.has(String(m.to)))) { const p = room.players.get(m.to); if (p && p !== me && Math.hypot(p.s[0] - me.s[0], p.s[2] - me.s[2]) < 80) sendTo(p, { t: 'hit', dmg: Math.min(40, Math.max(0, num(m.dmg))), fromName: me.name }); } break;
      case 'trade': relay({ t: 'trade', fromName: me.name, give: tradeItem(m.give), want: tradeItem(m.want), tid: clean(m.tid, 12) }); break;
      case 'tradeok': relay({ t: 'tradeok', fromName: me.name, give: tradeItem(m.give), want: tradeItem(m.want), tid: clean(m.tid, 12) }); break;
      case 'tradeno': relay({ t: 'tradeno', fromName: me.name }); break;
      case 'boss': if (m.id && m.id !== 'colossus') { broadcast(room, { t: 'boss', id: clean(m.id, 20) }, me); break; } if (!room.boss) { room.boss = true; room.dirty = true; broadcast(room, { t: 'boss' }, me); } break;
      // world events: only the host rolls them; everyone else just relays what the host announced
      case 'wev': if (room.host === me.id && m.e && typeof m.e === 'object') { const e = m.e; if (EVENT_KINDS.has(e.k)) broadcast(room, { t: 'wev', e: { id: clean(e.id, 16), k: e.k, sub: ['eruption', 'surge', 'sandstorm'].includes(e.sub) ? e.sub : null, x: num(e.x, 700), z: num(e.z, 700), seed: num(e.seed, 2e9) | 0, dur: Math.min(900, Math.max(10, num(e.dur, 900))), el: Math.max(0, num(e.el, 900)) } }, me); } break;
      case 'wevend': if (room.host === me.id) broadcast(room, { t: 'wevend', id: clean(m.id, 16) }, me); break;
      case 'dead': broadcast(room, { t: 'dead', id: me.id, cause: clean(m.cause, 30) }, me); break;
      // --- matches ---
      case 'mreq': {
        const kind = MATCH_KINDS.includes(m.kind) ? m.kind : null, track = TRACKS[m.track] ? m.track : 'glowcap'; if (!kind) break;
        if (room.match && room.match.state !== 'done') { sendTo(me, { t: 'sys', msg: 'A match is already running in this world.' }); break; }
        if (kind === 'royale' && room.players.size < 2) { sendTo(me, { t: 'sys', msg: 'Battle Royale needs at least 2 players in the world (single-player has a bot version on the main menu).' }); break; }
        if (Date.now() - (room.matchT || 0) < 15000) { sendTo(me, { t: 'sys', msg: 'Wait a few seconds before calling another match.' }); break; }
        room.matchT = Date.now(); startMatch(room, me, kind, track); break;
      }
      case 'mleave': if (room.match) matchLeave(room, me); break;
      case 'mnext': { const mt = room.match; if (!mt || mt.kind !== 'titan' || mt.state !== 'run' || room.host !== me.id || m.i !== mt.stage) break; mt.stage++; if (mt.stage >= TITAN_MP.length) endMatch(room, { cleared: true, time: (Date.now() - mt.startAt) / 1000 }); else broadcast(room, { t: 'mstage', i: mt.stage }); break; }
      case 'mloot': { const mt = room.match, i = Number(m.i); if (!mt || mt.kind !== 'royale' || !mt.alive.has(me.id) || !Number.isInteger(i) || i < 0 || i >= CRATES || mt.taken.has(i)) break; mt.taken.add(i); broadcast(room, { t: 'mloot', i, by: me.id }); break; }
      case 'mout': { const mt = room.match; if (!mt || mt.kind !== 'royale' || !mt.alive.has(me.id)) break; mt.alive.delete(me.id); broadcast(room, { t: 'mout', id: me.id, name: me.name, by: clean(m.by, 24), left: mt.alive.size }); royaleCheck(room); break; }
      case 'mcp': {
        const mt = room.match, k = Number(m.k); if (!mt || mt.kind !== 'race' || mt.state !== 'run' || !mt.alive.has(me.id)) break;
        const prev = mt.prog.get(me.id) || 0, now = Date.now(), T = TRACKS[mt.track], tot = raceCheckpoints(mt.track);
        // the gate must be the next one, actually be where you are, and be reachable since the last gate (straight-line distance at
        // 110 m/s, minus network jitter); if not, tell the client which gate the server still expects
        const cp = T.pts[k % T.pts.length], pc = T.pts[(k - 1 + T.pts.length) % T.pts.length], minMs = prev ? (Math.hypot(cp[0] - pc[0], cp[1] - pc[1]) / 110) * 1000 - 300 : 0;
        if (k !== prev + 1 || k > tot || now - (mt.lastCp.get(me.id) || mt.startAt) < minMs || Math.hypot(me.s[0] - cp[0], me.s[2] - cp[1]) > 45) { if (k > prev) sendTo(me, { t: 'mcpno', k: prev }); break; }
        mt.prog.set(me.id, k); mt.lastCp.set(me.id, now); broadcast(room, { t: 'mprog', id: me.id, k }, me);
        if (k === tot) {
          const time = (now - mt.startAt) / 1000; mt.fin.push({ id: me.id, name: me.name, time }); mt.alive.delete(me.id); if (!mt.firstFin) mt.firstFin = now;
          broadcast(room, { t: 'mfin', id: me.id, name: me.name, time, place: mt.fin.length });
          if (!mt.alive.size) endMatch(room, { results: raceResults(room, mt) });
        }
        break;
      }
      case 'respawn': broadcast(room, { t: 'respawn', id: me.id }, me); break;
      // --- creatures: snapshots from the simulating player; requests routed to whoever simulates ---
      case 'cs': if (Array.isArray(m.c) && m.c.length <= 150) broadcast(room, { t: 'cs', from: me.id, c: m.c.filter((e) => Array.isArray(e) && e.length <= 12).map((e) => e.map((v) => num(v, 1e6))) }, me); break;
      case 'chit': relay({ t: 'chit', cid: num(m.cid, 1e9), dmg: Math.min(400, Math.max(0, num(m.dmg))) }); break;
      case 'ctame': relay({ t: 'ctame', cid: num(m.cid, 1e9) }); break;
      case 'ctp': relay({ t: 'ctp', type: clean(m.type, 16), n: num(m.n, 99), of: num(m.of, 99) }); break;
      case 'ctamed': relay({ t: 'ctamed', type: clean(m.type, 16), p: Array.isArray(m.p) ? m.p.slice(0, 3).map((v) => num(v, 5000)) : [0, 0, 0] }); break;
      case 'cdmg': relay({ t: 'cdmg', dmg: Math.min(80, Math.max(0, num(m.dmg))), name: clean(m.name, 30), push: Array.isArray(m.push) ? m.push.slice(0, 3).map((v) => num(v, 40)) : null }); break;
      case 'cdrop': relay({ t: 'cdrop', type: clean(m.type, 16), giant: m.giant ? 1 : 0 }); break;
      case 'cfx': if ((m.k === 'tele' || m.k === 'proj') && m.o && typeof m.o === 'object') { broadcast(room, { t: 'cfx', k: m.k, o: guardianFx(m.k, m.o) }, me); break; }
        if (m.k === 'slam' || m.k === 'shard') broadcast(room, { t: 'cfx', k: m.k, p: Array.isArray(m.p) ? m.p.slice(0, 3).map((v) => num(v, 5000)) : [0, 0, 0], v: Array.isArray(m.v) ? m.v.slice(0, 3).map((v) => num(v, 200)) : undefined }, me); break;
      // --- vehicles ---
      case 'vadd': {
        if (room.vehicles.size >= MAX_VEHICLES) break;
        const owned = [...room.vehicles.values()].filter((v) => v.owner === me.pid).length; if (owned >= MAX_OWNED_VEHICLES) { sendTo(me, { t: 'sys', msg: `You can have at most ${MAX_OWNED_VEHICLES} vehicles deployed.` }); break; }
        const v = validVehicle({ ...m.v, world: false }, me.pid); if (!v || room.vehicles.has(v.id)) break;
        room.vehicles.set(v.id, v); room.dirty = true; broadcast(room, { t: 'vadd', v }, me); break;
      }
      case 'vdel': { const v = room.vehicles.get(String(m.id)); if (v && !v.world && v.owner === me.pid && !v.driver) { room.vehicles.delete(v.id); room.dirty = true; broadcast(room, { t: 'vdel', id: v.id }, me); } break; }
      case 'vclaim': {
        const id = String(m.id).slice(0, 24); if (!/^[\w-]{2,24}$/.test(id)) break;
        let v = room.vehicles.get(id);
        if (!v) { if (!/^w\d+$/.test(id) || !VTYPES.includes(m.type)) break; v = { id, type: m.type, world: true, owner: null, driver: null }; room.vehicles.set(id, v); } // world vehicle seen for the first time
        if (v.world && VTYPES.includes(m.type) && v.type !== m.type) v.type = m.type; // world layout changed since this room was saved
        if (v.driver && v.driver !== me.id && room.players.has(v.driver)) { sendTo(me, { t: 'vdeny', id }); break; }
        if (me.driving && me.driving !== id) releaseVehicle(room, me, null);
        v.driver = me.id; me.driving = id; broadcast(room, { t: 'vdrv', id, driver: me.id }); break;
      }
      case 'vrel': { const v = room.vehicles.get(String(m.id)); if (v && v.driver === me.id) releaseVehicle(room, me, m.v); else if (v && !v.driver && !v.world && v.owner === me.pid && m.v) { Object.assign(v, pose(m.v)); room.dirty = true; broadcast(room, { t: 'vdrv', id: v.id, driver: null, v: { ...v } }, me); } break; }
    }
  });
  ws.on('close', () => {
    if (!me || !room) return;
    if (room.players.get(me.id) !== me) return; // replaced by a newer connection
    releaseVehicle(room, me, null);
    for (const v of [...room.vehicles.values()]) if (String(v.id).startsWith('mr_') && v.owner === me.pid) { room.vehicles.delete(v.id); broadcast(room, { t: 'vdel', id: v.id }); } // race cars go with their driver
    room.players.delete(me.id); broadcast(room, { t: 'leave', id: me.id });
    if (room.match) matchLeave(room, me);
    if (room.host === me.id) { room.host = null; pickHost(room); }
    log(`[${room.code}] ${me.name} left (${room.players.size}/${MAX_PLAYERS})`);
  });

  function hello(m) {
    if (m.t !== 'hello') return;
    const uid = /^[\w-]{16,64}$/.test(String(m.uid || '')) ? String(m.uid) : crypto.randomUUID();
    if (m.create) { if (rooms.size >= MAX_ROOMS) return ws.send(JSON.stringify({ t: 'error', msg: 'The server is full right now. Try again later.' })); room = makeRoom(m.create); }
    else if (m.room) room = rooms.get(clean(m.room, 8).toUpperCase());
    else room = [...rooms.values()].filter((r) => r.public && r.players.size < MAX_PLAYERS).sort((a, b) => b.players.size - a.players.size)[0] || makeRoom({ name: 'Public world', isPublic: true });
    if (!room) return ws.send(JSON.stringify({ t: 'error', msg: 'No world with that room code.' }));
    const pid = pidOf(uid);
    // same browser reconnecting (or a second tab): the newer connection wins
    for (const p of room.players.values()) if (p.uid === uid) { sendTo(p, { t: 'kick', msg: 'You joined this world from another tab.' }); releaseVehicle(room, p, null); room.players.delete(p.id); broadcast(room, { t: 'leave', id: p.id }); if (room.host === p.id) room.host = null; try { p.ws.close(4000, 'replaced'); } catch { /* ignore */ } }
    if (room.players.size >= MAX_PLAYERS) return ws.send(JSON.stringify({ t: 'error', msg: `That world is full (${MAX_PLAYERS}/${MAX_PLAYERS}).` }));
    let name = clean(m.name) || 'Survivor'; const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
    for (let k = 2; taken.has(name.toLowerCase()); k++) name = clean(m.name, 20) + ' ' + k;
    const look = sanitizeLook(m.look); // every field must be a known cosmetic option
    me = { id: 'p' + nextId++, uid, pid, ws, name, look, s: [0, 20, 60, 0, 0, 0, 1, 0], joined: Date.now(), driving: null };
    room.players.set(me.id, me); room.touched = Date.now();
    pickHost(room);
    const g = room.glitch, now = Date.now();
    sendTo(me, {
      t: 'welcome', id: me.id, pid, name, room: pub(room), day: dayOf(room), boss: room.boss, host: room.host,
      players: [...room.players.values()].map(playerInfo),
      builds: [...room.builds.values()],
      vehicles: [...room.vehicles.values()].filter((v) => v.type),
      drivers: [...room.vehicles.values()].filter((v) => v.driver).map((v) => [v.id, v.driver]),
      nodes: [...room.nodes.entries()].map(([id, until]) => [id, Math.max(1, (until - now) / 1000)]),
      match: matchInfo(room),
      glitch: { next: (g.nextAt - now) / 1000, upcoming: g.upcoming, active: g.active ? { id: g.active.id, left: (g.active.end - now) / 1000, seed: g.active.seed } : null },
    });
    broadcast(room, { t: 'join', p: playerInfo(me) }, me);
    log(`[${room.code}] ${me.name} joined (${room.players.size}/${MAX_PLAYERS})${room.host === me.id ? ' [host]' : ''}`);
  }
});
function pose(v) { return { x: num(v?.x, 5000), y: num(v?.y, 5000), z: num(v?.z, 5000), yaw: num(v?.yaw, 100), fuel: Math.max(0, Math.min(100, num(v?.fuel, 100))) }; }
function releaseVehicle(room, p, v) {
  const id = p.driving; if (!id) return; p.driving = null;
  const veh = room.vehicles.get(id); if (!veh || veh.driver !== p.id) return;
  veh.driver = null;
  // final pose: from the release message, else from the driver's last state packet
  const s = p.s; const ps = v ? pose(v) : s.length >= 14 && s[7] === id ? { x: s[8], y: s[9], z: s[10], yaw: s[11], fuel: veh.fuel ?? 100 } : null;
  if (ps) Object.assign(veh, ps);
  room.dirty = true;
  broadcast(room, { t: 'vdrv', id, driver: null, v: veh.type ? { ...veh, world: !!veh.world } : null });
}

// ---------------------------------------------------------------- clocks
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    if (!r.players.size) {
      const keep = r.builds.size || r.vehicles.size ? SAVED_ROOM_TTL : EMPTY_ROOM_TTL;
      if (now - r.touched > keep) { rooms.delete(r.code); log(`[${r.code}] closed (idle)`); }
      continue;
    }
    const g = r.glitch;
    if (!g.active && !g.upcoming && g.nextAt - now <= warnFor(r.interval) * 1000) {
      g.upcoming = pickGlitch(() => crypto.randomInt(1e9) / 1e9, { history: g.history, players: r.players.size });
      broadcast(r, { t: 'gsched', in: (g.nextAt - now) / 1000, id: g.upcoming });
    }
    if (!g.active && now >= g.nextAt) {
      let id = g.upcoming || 'speed';
      if ((GLITCHES[id].minPlayers || 1) > r.players.size) id = 'speed'; // e.g. body swap but the other player left
      const dur = glitchDur(id, r.interval);
      g.active = { id, end: now + dur * 1000, seed: crypto.randomInt(1e9) }; g.upcoming = null;
      g.history.unshift(id); g.history.length = Math.min(g.history.length, 4);
      const iv = glitchInterval(r); g.nextAt = now + iv * 1000;
      broadcast(r, { t: 'gstart', id, dur, seed: g.active.seed, next: iv });
    }
    if (g.active && now >= g.active.end) { g.active = null; broadcast(r, { t: 'gend' }); }
    for (const [id, until] of r.nodes) if (now > until) r.nodes.delete(id);
    const mt = r.match;
    if (mt) {
      if (mt.state === 'count' && now >= mt.startAt) { mt.state = 'run'; if (mt.kind === 'royale') { mt.alive = new Set([...mt.alive].filter((id) => r.players.has(id))); royaleCheck(r); } }
      if (mt.state === 'run') {
        const el = (now - mt.startAt) / 1000;
        if (mt.kind === 'royale') { const iv = glitchInterval(r); if (!g.active && g.nextAt - now > iv * 1000) { g.nextAt = now + iv * 1000; g.upcoming = null; broadcast(r, { t: 'gsched', in: iv, id: null }); } if (el > 900) endMatch(r, { winner: null, reason: 'Time ran out.' }); }
        if (mt.kind === 'race') {
          if (now >= mt.glAt) { mt.glAt = now + 28000 + crypto.randomInt(14000); broadcast(r, { t: 'mgl', id: RACE_GLITCH_IDS[crypto.randomInt(RACE_GLITCH_IDS.length)] }); }
          if ((mt.firstFin && now - mt.firstFin > 75000) || el > 720) endMatch(r, { results: raceResults(r, mt) });
        }
        if (mt.kind === 'titan' && el > 2400) endMatch(r, { reason: 'The hunt ran out of time (40 minutes).' });
      }
    }
  }
}, 250);
setInterval(() => { for (const r of rooms.values()) if (r.players.size > 1) broadcast(r, { t: 's', s: [...r.players.values()].map((p) => [p.id, p.s]) }); }, 1000 / 12);
setInterval(() => { for (const r of rooms.values()) if (r.players.size) broadcast(r, { t: 'time', day: dayOf(r) }); }, 15000);
// heartbeat: drop connections that stopped answering (closed laptops, dead mobile networks)
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch { /* ignore */ } } }, 20000);
setInterval(() => { if ([...rooms.values()].some((r) => r.dirty)) saveRooms(); }, 30000);

loadRooms();
const shutdown = () => { log('saving worlds and shutting down…'); saveRooms(); for (const ws of wss.clients) ws.close(1012, 'Server restarting'); process.exit(0); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
server.listen(PORT, HOST, () => log(`WORLDGLITCH server running: http://localhost:${PORT}  (WebSocket at /ws)${ORIGINS.length ? '  origins: ' + ORIGINS.join(', ') : ''}`));
