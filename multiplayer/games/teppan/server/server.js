// Teppan Chaos multiplayer server: static client + /health over HTTP, game protocol over WebSocket /ws.
// Env: PORT, STATIC_DIR, ALLOWED_ORIGINS, API_URL, SERVER_SECRET, MAX_ROOMS, MAX_CONNECTIONS, MAX_CONN_PER_IP,
//      TRUST_PROXY, BOT_LEVEL, RECONNECT_SECONDS, QUICK_AUTOSTART_SECONDS; test-only: DAY_SECONDS, TIME_SCALE.
import http from 'node:http';
import toni from '../../../party/hooks.cjs';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, realpath } from 'node:fs/promises';
import { join, resolve, extname, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { VERSION, DAY_LENGTH, BOT_LEVELS } from '../js/config.js';
import { RoomManager } from './rooms.js';
import { ApiClient } from './apiClient.js';
import {
  PROTOCOL_VERSION, MAX_MSG_BYTES, parseMessage, cleanName, cleanCosmetics, cleanToken, Bucket,
} from './protocol.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const env = process.env;
const num = (v, def, lo, hi) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };

export function loadConfig(e = env) {
  return {
    port: num(e.PORT, 8080, 0, 65535),
    host: e.HOST || undefined,
    staticDir: e.STATIC_DIR === '' ? null : resolve(HERE, e.STATIC_DIR || '..'),
    allowedOrigins: (e.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),
    apiUrl: e.API_URL || '',
    serverSecret: e.SERVER_SECRET || '',
    maxRooms: num(e.MAX_ROOMS, 200, 1, 100000),
    maxConns: num(e.MAX_CONNECTIONS, 1000, 1, 100000),
    maxConnsPerIp: num(e.MAX_CONN_PER_IP, 16, 1, 10000),
    trustProxy: e.TRUST_PROXY === '1' || e.TRUST_PROXY === 'true',
    botLevel: BOT_LEVELS[e.BOT_LEVEL] ? e.BOT_LEVEL : 'pro',
    reconnectMs: num(e.RECONNECT_SECONDS, 60, 5, 3600) * 1000,
    quickAutostartMs: num(e.QUICK_AUTOSTART_SECONDS, 20, 0.2, 600) * 1000,
    // test-only knobs: a shorter day and a faster clock
    dayLength: num(e.DAY_SECONDS, DAY_LENGTH, 10, 3600),
    timeScale: num(e.TIME_SCALE, 1, 0.1, 50),
    apiRetry: { attempts: num(e.API_RETRIES, 6, 1, 20), baseDelayMs: num(e.API_RETRY_MS, 1000, 10, 60000) },
    helloTimeoutMs: 10000,
  };
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary',
};
// top-level folders never served (server code, PHP API + its data, deps, tooling)
const BLOCKED_TOP = new Set(['server', 'api', 'node_modules', 'tools']);

export function startServer(cfg = loadConfig(), log = (...a) => console.log(new Date().toISOString(), ...a)) {
  const api = new ApiClient({ url: cfg.apiUrl, secret: cfg.serverSecret, log });
  const mgr = new RoomManager(cfg, api, log);
  const ipCounts = new Map();
  let realRoot = null;

  // ---------------------------------------------------------------- HTTP
  async function serveStatic(req, res, pathname) {
    if (!cfg.staticDir) return notFound(res);
    let rel;
    try { rel = decodeURIComponent(pathname); } catch { return notFound(res); }
    if (rel.includes('\0') || rel.includes('\\')) return notFound(res);
    const parts = rel.split('/').filter(Boolean);
    if (parts.some((p) => p.startsWith('.') || p === '..')) return notFound(res);
    if (parts.length && BLOCKED_TOP.has(parts[0].toLowerCase())) return notFound(res);
    if (parts.length === 1 && /^package(-lock)?\.json$/i.test(parts[0])) return notFound(res);
    realRoot = realRoot || await realpath(cfg.staticDir);
    let file = join(realRoot, ...parts);
    let st = await stat(file).catch(() => null);
    if (st && st.isDirectory()) {
      if (!pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
      file = join(file, 'index.html');
      st = await stat(file).catch(() => null);
    }
    if (!st || !st.isFile()) return notFound(res);
    // symlinks must not escape the root or point into a blocked folder
    const real = await realpath(file).catch(() => null);
    if (!real || !(real + sep).startsWith(realRoot + sep)) return notFound(res);
    const relReal = real.slice(realRoot.length + 1).split(sep);
    if (BLOCKED_TOP.has(relReal[0].toLowerCase()) || relReal.some((p) => p.startsWith('.'))) return notFound(res);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  }
  function notFound(res) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found'); }

  const server = http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://x');
      if (pathname === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
        return res.end(JSON.stringify({ ok: true, version: VERSION, protocol: PROTOCOL_VERSION, ...mgr.stats(), accounts: api.enabled, uptime: Math.round(process.uptime()) }));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
      await serveStatic(req, res, pathname);
    } catch (e) {
      log('http error', e && e.message);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });

  // ---------------------------------------------------------------- WebSocket
  const wss = new WebSocketServer({
    noServer: true, maxPayload: MAX_MSG_BYTES,
    perMessageDeflate: { threshold: 1024, zlibDeflateOptions: { level: 3 }, serverNoContextTakeover: false },
  });

  const clientIp = (req) => {
    if (cfg.trustProxy && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
    return req.socket.remoteAddress || '?';
  };
  function originOk(req) {
    const origin = req.headers.origin;
    if (!origin) return true;                       // non-browser client
    if (cfg.allowedOrigins.includes('*') || cfg.allowedOrigins.includes(origin)) return true;
    try { return new URL(origin).host === req.headers.host; } catch { return false; } // same-origin
  }
  const reject = (socket, code, text) => {
    socket.write(`HTTP/1.1 ${code} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
  };

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname !== '/ws') return reject(socket, 404, 'Not Found');
    if (!originOk(req)) return reject(socket, 403, 'Forbidden');
    if (mgr.conns.size >= cfg.maxConns) return reject(socket, 503, 'Service Unavailable');
    const ip = clientIp(req);
    if ((ipCounts.get(ip) || 0) >= cfg.maxConnsPerIp) return reject(socket, 429, 'Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => { toni.attach(ws, req); onConnection(ws, ip); });
  });

  function onConnection(ws, ip) {
    ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);
    const conn = {
      pid: randomBytes(6).toString('hex'), ws, ip, hello: false, name: 'Chef', cosmetics: cleanCosmetics(null), user: null,
      room: null, chef: null, alive: true, strikes: 0,
      msgBucket: new Bucket(40, 80), actBucket: new Bucket(20, 20), emoteBucket: new Bucket(1, 3),
      chain: Promise.resolve(),
      send(str) { if (ws.readyState === 1) ws.send(str); },
      close(code, reason) { ws.close(code, reason); },
    };
    mgr.conns.add(conn);
    const err = (code, msg) => conn.send(JSON.stringify({ t: 'error', code, msg: msg || code }));
    const helloTimer = setTimeout(() => { if (!conn.hello) ws.close(4001, 'hello timeout'); }, cfg.helloTimeoutMs);

    ws.on('pong', () => { conn.alive = true; });
    ws.on('message', (data, isBinary) => {
      if (isBinary) { err('bad', 'text frames only'); return strike(); }
      if (!conn.msgBucket.take()) { err('rate', 'slow down'); return strike(); }
      const m = parseMessage(data);
      if (!m) { err('bad', 'unknown or malformed message'); return strike(); }
      // handle messages strictly in order (hello may await the accounts API)
      conn.chain = conn.chain.then(() => handle(m)).catch((e) => { log('handler error', e && e.stack); err('server', 'internal error'); });
    });
    ws.on('close', () => {
      clearTimeout(helloTimer);
      mgr.conns.delete(conn);
      const n = (ipCounts.get(ip) || 1) - 1;
      if (n <= 0) ipCounts.delete(ip); else ipCounts.set(ip, n);
      mgr.leave(conn, 'disconnect');
    });
    ws.on('error', () => {});

    function strike() { if (++conn.strikes > 30) ws.close(1008, 'too many bad messages'); }

    async function handle(m) {
      if (ws.readyState !== 1) return;
      if (m.t === 'ping') return conn.send(JSON.stringify({ t: 'pong', tc: typeof m.tc === 'number' ? m.tc : null, ts: Date.now() }));
      if (m.t === 'hello') {
        if (conn.hello) return err('again', 'already said hello');
        if (m.v !== PROTOCOL_VERSION) { err('version', `protocol v${PROTOCOL_VERSION} required`); return ws.close(4002, 'version'); }
        conn.name = cleanName(m.name);
        conn.cosmetics = cleanCosmetics(m.cosmetics);
        let authErr = null;
        const tok = m.token != null ? cleanToken(m.token) : null;
        if (m.token != null && !tok) authErr = 'invalid_token';
        else if (tok) {
          if (!api.enabled) authErr = 'api_disabled';
          else {
            const who = await api.verify(tok);
            if (who.ok) {
              conn.user = { userId: who.userId, username: who.username };
              conn.name = cleanName(who.username, conn.name);
              conn.cosmetics = cleanCosmetics(who.equipped);
            } else authErr = who.error;
          }
        }
        conn.hello = true;
        clearTimeout(helloTimer);
        const out = { t: 'welcome', pid: conn.pid, v: PROTOCOL_VERSION, name: conn.name, cosmetics: conn.cosmetics, user: conn.user, accounts: api.enabled };
        if (authErr) out.authErr = authErr;
        return conn.send(JSON.stringify(out));
      }
      if (!conn.hello) return err('hello', 'send hello first');
      switch (m.t) {
        case 'quick': {
          mgr.leave(conn);
          const e = mgr.quick(conn);
          if (e) err(e, 'No room available right now.');
          return;
        }
        case 'create': {
          mgr.leave(conn);
          const e = mgr.create(conn, m.priv !== false);
          if (e) err(e, 'Server is full.');
          return;
        }
        case 'join': {
          if (conn.room && conn.room.code === m.code && conn.room.slotOf(conn)) return conn.room.broadcastRoom();
          mgr.leave(conn);
          const e = mgr.join(conn, m.code, m.rtoken);
          if (e) err(e, { noRoom: 'No kitchen with that code.', inProgress: 'That day is already cooking.', roomFull: 'That kitchen is full.',
            expired: 'Too late to rejoin: a bot finished your shift.', left: 'You left that kitchen.', badToken: 'That rejoin ticket is not valid here.' }[e] || e);
          return;
        }
        case 'leave': return mgr.leave(conn, 'leave');
        case 'ready': return conn.room && conn.room.setReady(conn, m.on !== false);
        case 'start': {
          if (!conn.room) return err('noRoom', 'not in a room');
          const e = conn.room.requestStart(conn);
          if (e) err(e, e === 'notHost' ? 'Only the host can start.' : 'Already started.');
          return;
        }
        case 'act':
          if (!conn.room) return conn.send(JSON.stringify({ t: 'ack', seq: Number.isInteger(m.seq) ? m.seq : null, ok: false, err: 'notPlaying' }));
          return conn.room.act(conn, m.seq, m.a);
        case 'emote': return conn.room && conn.room.emote(conn, m.k);
        default: return err('bad');
      }
    }
  }

  // heartbeat: drop sockets that stop answering pings
  const hb = setInterval(() => {
    for (const c of mgr.conns) {
      if (!c.alive) { c.ws.terminate(); continue; }
      c.alive = false;
      try { c.ws.ping(); } catch { /* ignore */ }
    }
  }, 30000);
  hb.unref?.();

  server.listen(cfg.port, cfg.host, () => {
    const a = server.address();
    log(`Teppan Chaos server listening on port ${a.port} (ws path /ws, static ${cfg.staticDir || 'off'}, accounts ${api.enabled ? 'on' : 'off'}, day ${cfg.dayLength}s x${cfg.timeScale})`);
  });

  const close = () => new Promise((r) => {
    clearInterval(hb); mgr.close();
    for (const c of mgr.conns) c.ws.terminate();
    wss.close(); server.close(() => r());
  });
  return { server, wss, mgr, close };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = startServer();
  const shutdown = () => app.close().then(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
