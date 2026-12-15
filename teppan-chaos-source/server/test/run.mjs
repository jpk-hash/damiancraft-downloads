// Headless end-to-end test for the multiplayer server.
// Starts the PHP accounts API (php -S + temp SQLite), the Node server (short day, fast clock),
// connects several ws clients and checks the whole flow. Usage: node server/test/run.mjs  (exit 0 = pass)
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import WebSocket from 'ws';
import { BotBrain } from '../../js/bots/bot.js';
import { coinsFor } from '../../js/sim/scoring.js';
import { ApiClient } from '../apiClient.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = resolve(HERE, '..');
const ROOT = resolve(SERVER_DIR, '..');
const SECRET = 'test-secret-0123456789abcdef';
const procs = [];
let tmp = null;
let passed = 0, failed = 0;

function check(cond, label, extra) {
  if (cond) { passed++; console.log(`  ok   ${label}`); }
  else { failed++; console.log(`  FAIL ${label}`, extra === undefined ? '' : extra); }
  return cond;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

function cleanup() {
  for (const p of procs) { try { p.kill('SIGTERM'); } catch { /* ignore */ } }
  if (tmp) { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* ignore */ } }
}
process.on('exit', cleanup);

// ---------------------------------------------------------------- PHP API
async function startApi() {
  try { execFileSync('php', ['-v'], { stdio: 'ignore' }); } catch { return null; }
  tmp = mkdtempSync(join(tmpdir(), 'teppan-srv-'));
  const cfgPath = join(tmp, 'config.php');
  writeFileSync(cfgPath, `<?php
return [
  'db_dsn' => 'sqlite:${tmp}/test.sqlite', 'db_user' => null, 'db_pass' => null,
  'table_prefix' => 'tc_', 'server_secret' => '${SECRET}', 'cors_origins' => [],
  'leaderboard_mode' => 'all', 'debug' => true,
];
`);
  const envApi = { ...process.env, TEPPAN_API_CONFIG: cfgPath };
  execFileSync('php', [join(ROOT, 'api/install.php')], { env: envApi, stdio: 'ignore' });
  const port = await freePort();
  const p = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', join(ROOT, 'api')], { env: envApi, stdio: 'ignore' });
  procs.push(p);
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${url}/index.php?r=health`); if (r.ok) return url; } catch { /* not yet */ }
    await sleep(100);
  }
  throw new Error('php -S did not start');
}

// ---------------------------------------------------------------- Node server
async function startServer(extraEnv) {
  const p = spawn(process.execPath, [join(SERVER_DIR, 'server.js')], {
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', ...extraEnv }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  procs.push(p);
  let log = '';
  p.stderr.on('data', (d) => { log += d; process.stderr.write(d); });
  return new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error('server did not start: ' + log)), 5000);
    p.stdout.on('data', (d) => {
      log += d;
      if (process.env.VERBOSE) process.stdout.write(d);
      const m = /listening on port (\d+)/.exec(log);
      if (m) { clearTimeout(to); res({ port: Number(m[1]), proc: p, getLog: () => log }); }
    });
  });
}

// ---------------------------------------------------------------- ws client
class Client {
  constructor(url, opts) {
    this.msgs = [];
    this.waiters = [];
    this.ws = new WebSocket(url, opts);
    this.seq = 0;
    this.open = new Promise((res, rej) => { this.ws.once('open', res); this.ws.once('error', rej); });
    this.ws.on('message', (d) => {
      const m = JSON.parse(d.toString());
      this.msgs.push(m);
      if (this.onMsg) this.onMsg(m);
      for (const w of this.waiters.slice()) if (w.pred(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); w.res(m); }
    });
    this.closed = new Promise((res) => this.ws.once('close', res));
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  act(a) { const seq = ++this.seq; this.send({ t: 'act', seq, a }); return seq; }
  /** Resolves with the first message (already received after `since`, or future) matching pred. */
  wait(pred, ms = 5000, label = 'message', since = 0) {
    const hit = this.msgs.slice(since).find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { pred, res };
      this.waiters.push(w);
      setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) { this.waiters.splice(i, 1); rej(new Error(`timeout waiting for ${label}`)); } }, ms);
    });
  }
  next(pred, ms, label) { return this.wait(pred, ms, label, this.msgs.length); }
  last(t) { for (let i = this.msgs.length - 1; i >= 0; i--) if (this.msgs[i].t === t) return this.msgs[i]; return null; }
}

async function hello(url, extra = {}, opts) {
  const c = new Client(url, opts);
  await c.open;
  c.send({ t: 'hello', v: 1, name: extra.name || 'Tester', cosmetics: { hat: 'hat_crown', spatula: 'bogus' }, ...extra });
  c.welcome = await c.wait((m) => m.t === 'welcome' || m.t === 'error', 5000, 'welcome');
  return c;
}

/** Drive a client's chef with a Pro BotBrain on every snapshot it receives (like a human would). */
function autopilot(c, chefId, seed) {
  const brain = new BotBrain(chefId, 'pro', seed);
  c.okActs = 0;
  c.onMsg = (m) => {
    if (m.t === "ack" && m.ok) c.okActs++;
    if (m.t === 'start') { c.chefId = m.chefId; brain.chef = m.chefId; }
    if (m.t !== 'snap' || c.paused) return;
    for (const a of brain.think(m.s)) { delete a.chef; c.act(a); }
  };
}

// ---------------------------------------------------------------- main
async function main() {
  console.log('Teppan Chaos server test');
  const apiUrl = await startApi();
  console.log(apiUrl ? `  php API on ${apiUrl}` : '  php not found: account checks skipped');
  let token = null, startCoins = 0;
  if (apiUrl) {
    const r = await fetch(`${apiUrl}/index.php?r=register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'alice', password: 'correct-horse-1' }),
    }).then((x) => x.json());
    check(r.ok && /^[0-9a-f]{64}$/.test(r.token), 'API: registered alice');
    token = r.token; startCoins = r.profile.coins;
  }

  const srv = await startServer({
    DAY_SECONDS: '90', TIME_SCALE: '5', BOT_LEVEL: 'rookie', QUICK_AUTOSTART_SECONDS: '60', RECONNECT_SECONDS: '60',
    ALLOWED_ORIGINS: 'http://good.example', API_URL: apiUrl || '', SERVER_SECRET: apiUrl ? SECRET : '', API_RETRY_MS: '200',
  });
  const base = `http://127.0.0.1:${srv.port}`;
  const wsUrl = `ws://127.0.0.1:${srv.port}/ws`;
  console.log(`  server on ${base}`);

  // ---- HTTP
  const get = (p) => fetch(base + p).then(async (r) => ({ status: r.status, text: await r.text() }));
  const h = await get('/health');
  check(h.status === 200 && JSON.parse(h.text).ok === true, 'GET /health');
  check((await get('/')).status === 200, 'GET / serves index.html');
  check((await get('/js/config.js')).status === 200, 'GET /js/config.js');
  for (const p of ['/server/server.js', '/api/index.php', '/api/config.sample.php', '/node_modules/ws/package.json',
    '/.gitignore', '/.git/config', '/js/../server/rooms.js', '/%2e%2e/etc/passwd', '/server/', '/package.json']) {
    check((await get(p)).status === 404, `GET ${p} -> 404`);
  }

  // ---- origin checks
  const evil = new WebSocket(wsUrl, { origin: 'http://evil.example' });
  const evilRes = await new Promise((r) => { evil.on('open', () => r('open')); evil.on('error', (e) => r(e.message)); });
  check(/403/.test(evilRes), 'WS from a foreign Origin is refused', evilRes);
  const good = await hello(wsUrl, { name: 'Good' }, { origin: 'http://good.example' });
  check(good.welcome.t === 'welcome', 'WS from ALLOWED_ORIGINS is accepted');
  good.ws.close();

  // ---- hello / accounts
  const pre = new Client(wsUrl); await pre.open;
  pre.send({ t: 'quick' });
  check((await pre.wait((m) => m.t === 'error')).code === 'hello', 'messages before hello are refused');
  pre.send({ t: 'nonsense' });
  check((await pre.next((m) => m.t === 'error')).code === 'bad', 'unknown message type -> error bad');
  pre.ws.close();

  const X = await hello(wsUrl, { name: 'Mallory', token: 'ab'.repeat(32) });
  if (apiUrl) check(X.welcome.authErr === 'invalid_token' && X.welcome.user === null, 'hello with unknown token -> guest + authErr', X.welcome);
  check(X.welcome.cosmetics.hat === 'hat_crown' && X.welcome.cosmetics.spatula === 'spat_steel', 'guest cosmetics are sanitized');
  X.send({ t: 'ping', tc: 1234 });
  check((await X.wait((m) => m.t === 'pong')).tc === 1234, 'ping -> pong {tc}');
  X.ws.close();

  // ---- private room: create / join by code / host-only start / leave
  const C = await hello(wsUrl, { name: 'Carol' });
  const D = await hello(wsUrl, { name: 'Dave' });
  C.send({ t: 'create', priv: true });
  const cr = await C.wait((m) => m.t === 'room');
  check(cr.pub === false && /^[A-Z]{4}$/.test(cr.code) && cr.you === 0 && cr.host === C.welcome.pid, 'create private room', cr);
  D.send({ t: 'join', code: 'ZZZZ' === cr.code ? 'YYYY' : 'ZZZZ' });
  check((await D.wait((m) => m.t === 'error')).code === 'noRoom', 'join unknown code -> noRoom');
  D.send({ t: 'join', code: cr.code.toLowerCase() });
  const dr = await D.wait((m) => m.t === 'room' && m.code === cr.code);
  check(dr.you === 1 && dr.slots.filter((s) => !s.isBot).length === 2, 'join by code', dr);
  D.send({ t: 'start' });
  check((await D.next((m) => m.t === 'error')).code === 'notHost', 'non-host start refused');
  C.send({ t: 'start' });
  const cs = await C.wait((m) => m.t === 'start', 3000, 'private start');
  const ds = await D.wait((m) => m.t === 'start', 3000, 'private start');
  check(cs.chefId === 0 && ds.chefId === 1 && cs.state.chefs.length === 4 && cs.state.chefs[2].isBot, 'private start: 2 humans + 2 bots');
  C.send({ t: 'leave' }); D.send({ t: 'leave' });
  await sleep(300);
  const h2 = JSON.parse((await get('/health')).text);
  check(h2.rooms === 0, 'room destroyed when everyone left', h2);
  C.ws.close(); D.ws.close();

  // ---- quick match: A (account) + B (guest)
  const A = await hello(wsUrl, { name: 'ignored', token: token || undefined });
  if (apiUrl) check(A.welcome.user && A.welcome.user.username === 'alice' && A.welcome.name === 'alice', 'hello {token} -> server_verify resolves alice', A.welcome);
  const B = await hello(wsUrl, { name: 'Bob' });
  A.send({ t: 'quick' });
  const ar = await A.wait((m) => m.t === 'room');
  B.send({ t: 'quick' });
  const br = await B.wait((m) => m.t === 'room');
  check(ar.code === br.code && ar.pub === true, 'quick match puts both in the same public room');
  check(typeof ar.autostartIn === 'number' && ar.autostartIn > 0, 'quick room shows an autostart countdown', ar.autostartIn);
  A.send({ t: 'ready', on: true }); B.send({ t: 'ready', on: true });
  const as = await A.wait((m) => m.t === 'start', 3000, 'quick start');
  const bs = await B.wait((m) => m.t === 'start', 3000, 'quick start');
  check(as.chefId !== bs.chefId && as.seed === bs.seed, 'quick room autostarts when all humans are ready');
  check(as.state.chefs.length === 4 && as.state.chefs.filter((c) => c.isBot).length === 2, 'empty slots filled with bots');
  check(as.state.chefs[as.chefId].name === (apiUrl ? 'alice' : 'ignored') && typeof as.rtoken === 'string', 'start carries chefId, state, rtoken');
  const code = as.code;
  const aChef = as.chefId, bChef = bs.chefId;

  // snapshots
  const s1 = await A.next((m) => m.t === 'snap', 2000, 'snap');
  const s2 = await A.next((m) => m.t === 'snap', 2000, 'snap');
  check(s2.tick > s1.tick && s2.s.tick === s2.tick && Array.isArray(s2.s.chefs), 'snapshots stream with increasing ticks');
  await A.wait((m) => m.t === 'snap' && m.s.phase === 'open', 5000, 'phase open');

  // invalid / spoofed actions
  let seq = A.act({ t: 'tap', item: 999999 });
  let ack = await A.wait((m) => m.t === 'ack' && m.seq === seq);
  check(ack.ok === false && ack.err === 'notYours', 'invalid action rejected by validateAction', ack);
  seq = A.act({ t: 'hack', x: 1 });
  ack = await A.wait((m) => m.t === 'ack' && m.seq === seq);
  check(ack.ok === false && ack.err === 'bad', 'unknown action type rejected', ack);
  seq = A.act({ t: 'spawn', chef: bChef, ing: 'shrimp' });
  ack = await A.wait((m) => m.t === 'ack' && m.seq === seq);
  check(ack.ok === true, 'valid action acked', ack);
  const snapAfter = await A.next((m) => m.t === 'snap', 2000);
  const shrimp = snapAfter.s.items.filter((it) => it.ing === 'shrimp');
  check(shrimp.some((it) => it.chef === aChef) && !shrimp.some((it) => it.chef === bChef), 'action.chef is overwritten with the socket chef');
  const evMsg = await A.wait((m) => m.t === 'ev' && m.list.some((e) => e.e === 'place' && e.chef === aChef), 2000, 'place event');
  check(evMsg.list.every((e) => typeof e.tick === 'number'), 'events arrive stamped with ticks');

  // rate limit: 30 actions in one burst
  const firstSeq = A.seq + 1;
  for (let i = 0; i < 30; i++) A.act({ t: 'tap', item: 999999 });
  await A.wait((m) => m.t === 'ack' && m.seq === firstSeq + 29, 3000, 'burst acks');
  const rated = A.msgs.filter((m) => m.t === 'ack' && m.seq >= firstSeq && m.err === 'rate').length;
  check(rated >= 5 && rated <= 15, `rate limit 20/s (rate-limited ${rated} of 30)`);
  await sleep(1100);

  // both humans now play "for real" with the same choices a bot would make
  autopilot(A, aChef, as.seed);
  autopilot(B, bChef, bs.seed);
  await sleep(2500);
  const bActsBefore = B.okActs;

  // disconnect -> bot takeover
  const bRtoken = bs.rtoken;
  B.ws.terminate();
  const tk = await A.wait((m) => m.t === 'room' && m.slots[bChef].isBot && m.slots[bChef].away, 3000, 'takeover room msg').catch(() => null);
  check(!!tk, 'disconnect -> room shows a bot covering the chef');
  const sTk = await A.next((m) => m.t === 'snap', 2000);
  check(sTk.s.chefs[bChef].isBot === true && sTk.s.chefs[bChef].botLevel === 'pro', 'state marks the chef as a Pro bot');
  await sleep(800);

  // reconnect with code + rtoken
  const B2 = await hello(wsUrl, { name: 'Bob' });
  B2.send({ t: 'join', code, rtoken: 'f'.repeat(32) });
  check((await B2.wait((m) => m.t === 'error')).code === 'badToken', 'join a running day with a wrong rtoken -> badToken');
  B2.send({ t: 'join', code });
  check((await B2.next((m) => m.t === 'error')).code === 'inProgress', 'join a running day without rtoken -> inProgress');
  autopilot(B2, bChef, bs.seed);
  B2.send({ t: 'join', code, rtoken: bRtoken });
  const rs = await B2.wait((m) => m.t === 'start', 3000, 'resume start');
  check(rs.resume === true && rs.chefId === bChef && rs.state.tick > 0, 'reconnect within 60 s resumes the same chef');
  const sRe = await A.wait((m) => m.t === 'snap' && m.s.chefs[bChef].isBot === false, 2000, 'human back').catch(() => null);
  check(!!sRe, 'bot hands the chef back');

  // day end
  const aEnd = await A.wait((m) => m.t === 'end', 60000, 'end A');
  const bEnd = await B2.wait((m) => m.t === 'end', 5000, 'end B');
  const sum = aEnd.summary;
  check(A.okActs > 0 && bActsBefore + B2.okActs > 0 && A.okActs + bActsBefore + B2.okActs >= 5, `humans' real (BotBrain-chosen) actions applied (A ${A.okActs}, B ${bActsBefore + B2.okActs})`);
  check(sum && sum.chefs.length === 4 && sum.dayLength === 90, 'end {summary} arrives', sum && sum.dayLength);
  check(aEnd.coins === coinsFor(sum, aChef) && bEnd.coins === coinsFor(sum, bChef), `coins computed with coinsFor (A ${aEnd.coins}, B ${bEnd.coins})`);
  check(sum.chefs[aChef].isBot === false && sum.chefs[bChef].isBot === false, 'summary shows both humans as humans');
  console.log(`  day: served ${sum.totals.served}, take A $${sum.chefs[aChef].take}, B $${sum.chefs[bChef].take}, rep ${sum.rep}`);
  check(bEnd.account === false, 'guest end has account:false');
  const lobby = await A.wait((m) => m.t === 'room' && m.status === 'lobby' && m.day === 1, 3000, 'lobby after end').catch(() => null);
  check(!!lobby, 'room returns to lobby after the day');

  if (apiUrl) {
    check(aEnd.account === true, 'account end has account:true');
    const cr2 = await A.wait((m) => m.t === 'credit', 10000, 'credit');
    check(cr2.ok === true && cr2.coins === aEnd.coins && typeof cr2.balance === 'number', 'server_result credited alice', cr2);
    const prof = await fetch(`${apiUrl}/index.php?r=profile`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
    check(prof.profile.coins === startCoins + aEnd.coins && prof.profile.coins === cr2.balance, `API profile balance ${prof.profile.coins} = ${startCoins} + ${aEnd.coins}`);
    check(prof.profile.stats.days === 1, 'API recorded one played day');
    // replaying the same roomRef must not pay twice
    const api = new ApiClient({ url: apiUrl, secret: SECRET });
    const rep = await api.result({ roomRef: aEnd.roomRef, summary: sum, players: [{ userId: A.welcome.user.userId, chefId: aChef, coins: aEnd.coins }] }, { attempts: 1 });
    check(rep.ok && rep.duplicate === true, 'replayed roomRef -> duplicate:true');
    const bad = await new ApiClient({ url: apiUrl, secret: 'wrong-secret-0123456789' }).verify(token);
    check(!bad.ok && bad.error === 'bad_signature', 'wrong secret -> bad_signature');
  }

  // second day can start from the same room (host start)
  A.paused = true; B2.paused = true;
  const host = lobby && lobby.host === A.welcome.pid ? A : B2;
  host.send({ t: 'start' });
  const st2 = await host.wait((m) => m.t === 'start' && m.state.tick === 0 && m !== as && m !== rs, 3000, 'day 2').catch(() => null);
  check(!!st2, 'host can start another day');
  A.ws.close(); B2.ws.close();
  await sleep(400);
  const h3 = JSON.parse((await get('/health')).text);
  check(h3.conns === 0, 'connections cleaned up', h3);
}

const hard = setTimeout(() => { console.log('  FAIL global timeout'); cleanup(); process.exit(1); }, 150000);
main().then(() => {
  clearTimeout(hard);
  console.log(`\n${passed} passed, ${failed} failed`);
  cleanup();
  process.exit(failed ? 1 : 0);
}).catch((e) => {
  clearTimeout(hard);
  console.log('  FAIL', e.stack || e);
  console.log(`\n${passed} passed, ${failed + 1} failed`);
  cleanup();
  process.exit(1);
});
