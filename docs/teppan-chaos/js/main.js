// Boot: URL params, profile store, audio, renderer, input, UI; screen state machine; RAF loop.
import { STEP, STATION_X, BOT_NAMES, SHOP, SHOP_SLOTS, DEFAULT_COSMETICS, GRILL_Y } from './config.js';
import { parseParams } from './params.js';
import { installErrorCapture, installGameApi, DebugPanel, errors } from './debug.js';
import { LocalProfileStore } from './profile/localProfile.js';
import {
  ApiClient, RemoteProfileStore, apiUrl, loadAuth, saveAuth, guestHasProgress, importDeclined, declineImport,
} from './profile/remoteProfile.js';
import { AudioEngine } from './audio/audio.js';
import { Renderer } from './render/renderer.js';
import { createNet, serverUrl } from './net/net.js';
import { WsNet } from './net/wsNet.js';
import { coinsFor } from './sim/scoring.js';
import { Input } from './input/input.js';
import { Controller } from './input/controller.js';
import { Hud } from './ui/hud.js';
import { Bubbles } from './ui/bubbles.js';
import { Screens } from './ui/screens.js';
import { h } from './ui/dom.js';
import { t, setLang, detectLang, displayName } from './i18n.js';

installErrorCapture();
const P = parseParams();

const app = {
  P, screen: 'boot', paused: false, timeScale: P.speed || 1, net: null, demo: null, localChef: 0, summary: null,
  profile: null, store: null, local: new LocalProfileStore(), api: null, account: null, ws: null, online: false,
  touch: matchMedia('(pointer: coarse)').matches,
  lastDayCfg: null, controller: null, acc: 0, recordEvents: () => {},
};

app.store = app.local;

async function boot() {
  if (P.resetProfile) await app.store.reset();
  app.profile = await app.store.load();
  app.api = new ApiClient(apiUrl(P.api));
  const S = app.profile.settings;
  if (P.mute) S.muted = true;
  setLang(detectLang(P.lang, S.lang, navigator.language));
  app.audio = new AudioEngine(S);
  // manual setting > automatic choice remembered from a slow device > auto
  const quality = P.quality || (S.quality !== 'auto' ? S.quality : S.autoQuality === 'low' ? 'low' : 'auto');
  const ui = document.getElementById('ui');
  app.renderer = new Renderer(document.getElementById('c'), { quality });
  app.renderer.rig.reduceMotion = !!S.reduceMotion;
  if (!P.quality && S.quality === 'auto') app.renderer.onQualityDrop = (q) => { app.profile.settings.autoQuality = q; app.saveProfile(); };
  app.renderer.rig.mode = S.camera === 'overview' ? 'overview' : 'fp';
  ui.classList.toggle('fp', app.renderer.rig.mode === 'fp');
  ui.classList.toggle('touch', app.touch); // no keyboard hints on touch screens
  document.body.classList.toggle('reduce-motion', !!S.reduceMotion);
  app.ui = ui;
  app.hud = new Hud(ui, {
    spawn: (k) => app.controller && app.controller.spawn(k),
    ability: (k) => app.controller && app.controller.ability(k),
    pan: (d) => app.controller && app.controller.pan(d),
    pause: () => app.pause(),
    mute: () => app.setMuted(!app.audio.muted),
  });
  app.hud.setMuted(app.audio.muted);
  app.bubbles = new Bubbles(ui, app.renderer.rig);
  app.bubbles.onIndicator = (seat) => {
    const s = app.net && app.net.state.seats[seat];
    if (!s) return;
    if (app.renderer.rig.fp) app.renderer.rig.lookToward(s.x, s.z); else app.renderer.rig.panTo(s.x);
  };
  app.screens = new Screens(ui, app);
  app.input = new Input(document.getElementById('c'), {
    tap: (x, y) => app.controller && app.screen === 'day' && !app.paused && app.controller.tap(x, y),
    dragStart: (x, y, long) => !!(app.controller && app.screen === 'day' && !app.paused && app.controller.dragStart(x, y, long)),
    dragMove: (x, y) => app.controller && app.controller.dragMove(x, y),
    dragEnd: (x, y) => app.controller && app.controller.dragEnd(x, y),
    hover: (x, y) => app.controller && app.screen === 'day' && app.controller.hover(x, y),
    cancel: () => app.controller && app.controller.cancel(),
    slowTap: (x, y) => { if (!app.controller) return; if (app.screen === 'day' && !app.paused) app.controller.slowTap(x, y); else app.controller.cancel(); },
    look: (dx, dy) => app.controller && app.screen === 'day' && !app.paused && app.controller.look(dx, dy),
    key: (e) => onKey(e),
  });
  app.input.haptics = S.haptics !== false;
  // first gesture unlocks audio (no AudioContext before that)
  const unlock = () => { app.audio.unlock(); };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 150));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (app.screen === 'day' && !app.paused && !app.online) app.pause(); app.audio.suspend(); }
    else app.audio.resume();
  });
  window.addEventListener('blur', () => { if (app.screen === 'day' && !app.paused && !P.debug && !app.online) app.pause(); });
  installGameApi(app);
  if (P.debug) app.debugPanel = new DebugPanel(app);
  onResize();
  if (P.start) app.startDay({});
  else app.goto('title');
  app.last = performance.now();
  requestAnimationFrame(frame);
  window.__gameReady = true;
  restoreSession();
}

function onKey(e) {
  if (app.screen === 'day' && app.controller) {
    if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && app.paused) { app.resume(); return true; }
    if (app.paused) return false;
    return app.controller.key(e);
  }
  if (e.key === 'm' || e.key === 'M') { app.setMuted(!app.audio.muted); return true; }
  if (e.key === 'Escape' && app.screen === 'pause') { app.resume(); return true; }
  return false;
}

function layoutClass() {
  const W = window.innerWidth, H = window.innerHeight;
  const portrait = W / H < 1.1;
  const ui = app.ui;
  ui.classList.toggle('portrait', portrait);
  ui.classList.toggle('landscape', !portrait);
  ui.classList.toggle('compact', !portrait && H < 500);
  ui.classList.toggle('narrow', W < 380);
}

function onResize() {
  layoutClass();
  updateInsets();
  app.renderer.resize();
}

function updateInsets() {
  const rig = app.renderer.rig;
  if (app.screen === 'day' || app.screen === 'pause') {
    const ins = app.hud.insets();
    rig.setInsets(ins.top, ins.bottom, ins.right);
  } else rig.setInsets(0, 0);
}

// ---------------------------------------------------------------- screens
const MENU_SCREENS = new Set(['title', 'setup', 'shop', 'stats', 'multiplayer', 'lobby', 'account', 'leaderboard', 'import']);
// screens that keep the multiplayer connection open
const MP_SCREENS = new Set(['multiplayer', 'lobby', 'day', 'pause', 'summary', 'settings', 'howto']);
app.goto = (name, data) => {
  const prev = app.screen;
  if (MENU_SCREENS.has(name) || ((name === 'settings' || name === 'howto') && !(data && data.back === 'pause'))) {
    if (prev === 'day' || prev === 'pause' || prev === 'summary') endDay();
    if (!app.demo) startDemo();
  }
  if (app.ws && !MP_SCREENS.has(name)) app.closeOnline();
  app.screen = name;
  app.screens.show(name, data);
  app.hud.show(name === 'day');
  app.input.reset();
  if (name === 'shop') app.audio.setScene('shop');
  else if (MENU_SCREENS.has(name)) app.audio.setScene('title');
  updateInsets();
  app.renderer.rig.fit();
};

app.saveProfile = () => app.store.save(app.profile);
/** camera: 'fp' (first person, default) or 'overview' (classic overhead view); saved in the profile settings */
app.setCameraMode = (mode, save = true) => {
  const m = mode === 'overview' ? 'overview' : 'fp';
  app.profile.settings.camera = m;
  if (save) app.saveProfile();
  app.ui.classList.toggle('fp', m === 'fp');
  const rig = app.renderer.rig;
  rig.mode = m;
  if (app.controller) app.controller.cancel();
  updateInsets();
  rig.fit();
  requestAnimationFrame(() => { updateInsets(); rig.fit(); });
};
app.resetProfile = async () => { app.profile = await app.store.reset(); app.audio.setVolumes(app.profile.settings); app.hud.setMuted(app.audio.muted); return app.profile; };
app.setMuted = (m) => {
  app.audio.setVolumes({ muted: m });
  app.profile.settings.muted = m;
  app.hud.setMuted(m);
  app.saveProfile();
};
// ---------------------------------------------------------------- accounts (PHP API)
const setStore = (store) => { app.store = store; app.profile = store.profile; };
function useRemote(rs, auth) {
  rs.onUnauthorized = () => { if (app.store === rs) { app.dropSession(); app.hud.toast(t('err.unauthorized'), 'bad'); } };
  app.api.token = auth.token;
  app.account = { username: auth.username, userId: auth.userId };
  setStore(rs);
}
/** boot: a saved token is checked in the background; until (unless) it answers we stay the local guest */
async function restoreSession() {
  const auth = loadAuth();
  if (!auth || !app.api.enabled) return;
  app.api.token = auth.token;
  const rs = new RemoteProfileStore(app.api, app.local);
  const r = await rs.load();
  if (!r.ok) {
    app.api.token = null;
    if (r.error === 'unauthorized' || r.error === 'invalid_token') saveAuth(null);
    return;
  }
  if (app.store !== app.local) return;
  useRemote(rs, { ...auth, username: r.profile.username, userId: r.profile.userId });
  if (app.screen === 'title' || app.screen === 'account') app.screens.show(app.screen);
}
/** register or log in; resolves the API reply ({ok, error, retryAfter, ...}) */
app.login = async (username, password, register) => {
  const r = register ? await app.api.register(username, password) : await app.api.login(username, password);
  if (!r.ok || !r.token || !r.profile) return r;
  const auth = { token: r.token, username: r.profile.username, userId: r.profile.userId };
  saveAuth(auth);
  app.api.token = r.token;
  const rs = new RemoteProfileStore(app.api, app.local);
  rs.adopt(r.profile);
  useRemote(rs, auth);
  return r;
};
/** offer the one-time guest import? */
app.canImport = () => !!(app.account && app.profile && !app.profile.guestImported && guestHasProgress(app.local.profile));
app.shouldOfferImport = () => app.canImport() && !importDeclined(app.account.userId);
app.declineImport = () => { if (app.account) declineImport(app.account.userId); };
app.importGuest = async () => {
  if (!app.account || !app.store.remote) return { ok: false, err: 'unauthorized' };
  const r = await app.store.importGuest(app.local.profile);
  if (r.ok) { app.local.profile.coins = 0; await app.local.save(); } // coins move into the account (cosmetics stay)
  app.profile = app.store.profile;
  return r;
};
app.dropSession = () => {
  saveAuth(null);
  app.api.token = null;
  app.account = null;
  setStore(app.local);
};
app.logout = () => {
  if (app.api.token) app.api.logout(); // fire and forget
  app.dropSession();
};
app.refreshProfile = async () => {
  if (!app.store.remote) return app.profile;
  app.profile = await app.store.refresh();
  return app.profile;
};

// ---------------------------------------------------------------- multiplayer (WsNet)
/** connect (or reuse the connection); resolves the welcome message or null when the server is offline */
app.mpConnect = async () => {
  if (app.ws && app.ws.connected) return app.ws.welcome;
  if (app.ws) app.closeOnline();
  if (!globalThis.WebgamesMultiplayer) {
    try { await import('https://jpk-hash.github.io/damiancraft-downloads/site-assets/multiplayer-config.js?v=1'); } catch (_) {}
  }
  const configured = globalThis.WebgamesMultiplayer?.enabled ? globalThis.WebgamesMultiplayer.endpoint('teppan') : undefined;
  const url = serverUrl(P.server, configured);
  if (!url) return new Promise((r) => setTimeout(() => r(null), 900));
  const ws = new WsNet({
    url, token: app.account ? app.api.token : null,
    name: app.account ? app.account.username : onlineGuestName(),
    cosmetics: { ...app.profile.equipped },
    handlers: {
      onRoom: (m) => onRoom(ws, m), onStart: (m) => app.ws === ws && app.startOnline(m), onEnd: (m) => app.ws === ws && onOnlineEnd(m),
      onCredit: (m) => app.ws === ws && onCredit(m), onError: (m) => app.ws === ws && onMpError(m), onStatus: (k, i) => app.ws === ws && onMpStatus(k, i),
    },
  });
  app.ws = ws;
  const w = await ws.connect(90000);
  if (!w) { if (app.ws === ws) app.ws = null; ws.close(); return null; }
  return w;
};
/** guests get a short tag from their profile id so two "Guest Chef"s in one kitchen can be told apart */
function onlineGuestName() {
  const n = displayName(app.profile.name);
  if (n !== t('guestChef')) return n;
  const tag = String(app.profile.id || '').replace(/[^a-z0-9]/gi, '').slice(-2).toUpperCase();
  return tag ? `${n} ${tag}` : n;
}
app.closeOnline = () => {
  const ws = app.ws;
  app.ws = null;
  app.online = false;
  if (app.net === ws) app.net = null;
  if (ws) ws.close();
};
app.leaveOnline = () => { app.closeOnline(); app.goto('title'); };

function onRoom(ws, m) {
  if (app.ws !== ws) return;
  if(window.ToniParty?.config && !ws._toniReady){ws._toniReady=true;ws.ready(true);window.ToniParty.ready(m.code);}
  if (app.screen === 'lobby') app.screens.refreshLobby();
  else if (app.screen === 'multiplayer' && m.status === 'lobby') app.goto('lobby');
  else if ((app.screen === 'day' || app.screen === 'pause') && app.online && m.status === 'lobby' && !app.summary) app.goto('lobby');
}
function onMpError(m) {
  if (app.screen === 'multiplayer' || app.screen === 'lobby') app.screens.mpMessage(t('mperr.' + m.code) !== 'mperr.' + m.code ? t('mperr.' + m.code) : (m.msg || m.code));
}
function onMpStatus(kind, info) {
  if (kind === 'reconnecting') app.hud.toast(t('reconnecting'), 'bad');
  else if (kind === 'reconnected') app.hud.toast(t('reconnected'), 'gold');
  else if (kind === 'lost') {
    const inDay = app.screen === 'day' || app.screen === 'pause';
    app.closeOnline();
    if (inDay || app.screen === 'lobby' || app.screen === 'multiplayer') app.goto('multiplayer', { msg: t(info && info.code === 'expired' ? 'mperr.expired' : 'connLost') });
  }
}
function onOnlineEnd(m) {
  app.lastEnd = m;
  if (app.resolveEnd) { app.resolveEnd(m); app.resolveEnd = null; }
  if (!app.summary && app.online && app.net) onDayEnd(m.summary);
}
function onCredit(m) {
  app.lastCredit = m;
  if (m.ok && typeof m.balance === 'number' && app.profile && app.account) {
    app.profile.coins = m.balance;
    app.refreshProfile();
  }
  if (app.screen === 'summary') app.screens.showCredit(m);
}

function randomCosmetics(rnd) {
  const c = {};
  for (const slot of SHOP_SLOTS) {
    const opts = SHOP.filter((x) => x.slot === slot);
    c[slot] = rnd() < 0.4 ? DEFAULT_COSMETICS[slot] : opts[Math.floor(rnd() * opts.length)].id;
  }
  return c;
}

function makeChefs(cfg, withHuman) {
  const bots = Math.max(0, Math.min(3, cfg.bots ?? 2));
  const levels = cfg.levels || ['pro', 'clown', 'rookie'];
  const station = Math.max(0, Math.min(3, cfg.station ?? 1));
  const chefs = [];
  if (withHuman) chefs.push({ name: app.profile.name ? displayName(app.profile.name) : t('you'), isBot: false, station, cosmetics: { ...app.profile.equipped } });
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const free = [1, 2, 0, 3].filter((s) => !withHuman || s !== station);
  for (let i = 0; i < bots; i++) {
    chefs.push({ name: names[i], isBot: true, botLevel: levels[i] || 'pro', station: free[i], cosmetics: randomCosmetics(Math.random) });
  }
  return chefs;
}

function startDemo() {
  const chefs = makeChefs({ bots: 3, levels: ['pro', 'clown', 'pro'] }, false);
  app.demo = createNet('local', { seed: (Math.random() * 1e9) >>> 0, chefs, localChef: -1 });
  // jump ahead so the room is already lively
  for (let i = 0; i < 30 * 40; i++) app.demo.tick(STEP);
  app.demo.drainEvents();
  app.renderer.world.build(app.demo.state, -1);
  app.bubbles.clear();
  app.renderer.rig.orbit = true;
}

app.startDay = (cfg = {}) => {
  const full = {
    bots: cfg.bots ?? P.bots ?? app.profile.settings.lastSetup.bots ?? 2,
    levels: cfg.levels ?? app.profile.settings.lastSetup.levels,
    station: cfg.station ?? P.station ?? app.profile.settings.lastSetup.station ?? 1,
    autoplay: cfg.autoplay ?? P.autoplay,
    dayLength: cfg.dayLength ?? P.dayLength ?? undefined,
    seed: cfg.seed ?? P.seed ?? null,
  };
  app.lastDayCfg = { ...full };
  const seed = full.seed != null ? (full.seed >>> 0) : ((Math.random() * 0xffffffff) >>> 0);
  const chefs = makeChefs(full, true);
  if (app.ws) app.closeOnline();
  if (app.net) app.net.destroy();
  app.online = false;
  app.net = createNet('local', { seed, chefs, localChef: 0, dayLength: full.dayLength, record: P.debug, autoplay: !!full.autoplay });
  if (cfg.speed) app.timeScale = cfg.speed;
  enterDay(0);
  return seed;
};

/** a server day starts (or resumes after a reconnect) */
app.startOnline = (m) => {
  const ws = app.ws;
  if (!ws) return;
  if (app.net && app.net !== ws) app.net.destroy();
  if (app.screen === 'day' || app.screen === 'pause' || app.screen === 'summary' || app.screen === 'settings' || app.screen === 'howto') endDayView();
  app.net = ws;
  app.online = true;
  if (!m.resume || !app.resolveEnd) { app.lastEnd = null; app.lastCredit = null; app.endP = new Promise((r) => { app.resolveEnd = r; }); }
  enterDay(m.chefId);
};

function enterDay(localChef) {
  app.demo = null;
  app.localChef = localChef;
  app.summary = null;
  app.acc = 0;
  app.paused = false;
  const R = app.renderer;
  R.world.build(app.net.state, localChef);
  R.rig.orbit = false;
  R.rig.mode = app.profile.settings.camera === 'overview' ? 'overview' : 'fp';
  app.ui.classList.toggle('fp', R.rig.mode === 'fp');
  if (R.rig.mode === 'fp' && !app.fpHinted) { app.fpHinted = true; app.fpHintT = 7; }
  // private mode / blocked storage: tell once (the title notice is skipped by deep links)
  if (!app.local.persistent && !app.storageWarned) { app.storageWarned = true; app.storageNote = true; } // shown once the doors-open banner is gone
  R.rig.setHome(STATION_X[app.net.state.chefs[localChef].station]);
  app.bubbles.clear();
  app.controller = new Controller({
    net: app.net, rig: R.rig, world: R.world, hud: app.hud, local: localChef,
    callbacks: {
      pause: () => app.pause(), mute: () => app.setMuted(!app.audio.muted),
      toggleCamera: () => { app.setCameraMode(R.rig.mode === 'fp' ? 'overview' : 'fp'); app.hud.toast(t(R.rig.mode === 'fp' ? 'cam.fpOn' : 'cam.ovOn').replace(app.touch ? ' (V)' : '\u0000', ''), ''); },
      feedback: (k, c) => {
        if (k === 'denied') { app.audio.play('denied'); R.vm.play('denied'); }
        else if (k === 'busy') R.vm.play('poke');
        else if (k === 'soft') app.audio.play('denied');
        else if (k === 'miss') { app.audio.play('denied'); R.vm.play('denied'); app.hud.toast(t('armedMiss'), 'deny'); }
        else if (k === 'lift') app.audio.play('lift');
        else if (k === 'order' && c && c.order) app.hud.toast(t('wants', { name: t('rec.' + c.order) }), '');
      },
    },
  });
  app.screen = 'day';
  app.screens.hide();
  app.hud.show(true);
  app.audio.setScene('day');
  app.input.reset();
  layoutClass();
  requestAnimationFrame(() => { updateInsets(); R.rig.fit(); });
  updateInsets();
  R.rig.fit();
}

app.restartDay = () => app.startDay({ ...app.lastDayCfg });

function endDay() {
  if (app.net) app.net.destroy();
  app.net = null;
  app.online = false;
  endDayView();
}
function endDayView() {
  app.controller = null;
  app.paused = false;
  app.hud.show(false);
  app.bubbles.clear();
}

/** switch UI language at runtime (screens are rebuilt by the caller) */
app.setLanguage = (l) => { setLang(l); app.hud.applyLang(); };
app.quitToMenu = () => { if (app.online) { app.leaveOnline(); return; } endDay(); app.goto('title'); };

app.pause = () => {
  if (app.screen !== 'day' || app.paused) return;
  app.paused = true;
  app.controller && app.controller.cancel();
  app.screens.show('pause');
  app.screen = 'pause';
  app.audio.setIntensity(0);
  if (app.audio.sizzle) app.audio.sizzle.silence();
};
app.resume = () => {
  if (!app.net) return;
  app.paused = false;
  app.screen = 'day';
  app.screens.hide();
  app.hud.show(true);
  app.last = performance.now();
  // re-frame with the HUD visible again (a camera change in the pause settings fitted without it)
  updateInsets(); app.renderer.rig.fit();
  requestAnimationFrame(() => { updateInsets(); app.renderer.rig.fit(); });
};

function onDayEnd(summary) {
  if (app.summary) return;
  app.summary = summary;
  let award;
  if (app.online) {
    // server day: the server computes coins and credits the account itself; never touch the local profile
    award = (app.endP || Promise.resolve(app.lastEnd)).then((m) => ({ coins: m ? m.coins : coinsFor(summary, app.localChef), online: true, account: !!(m && m.account) }));
  } else {
    award = app.store.awardDay(summary, app.localChef).then((r) => { app.profile = r.profile; return r; });
  }
  app.summaryData = { summary, award, remote: !!app.store.remote, online: app.online, coins: app.online || app.store.remote ? null : coinsFor(summary, app.localChef) };
  app.controller && app.controller.cancel();
  app.screen = 'summary';
  app.hud.show(false);
  app.bubbles.clear();
  app.audio.setScene('summary');
  app.renderer.rig.orbit = true;
  app.renderer.rig.setInsets(0, 0);
  app.renderer.rig.fit();
  app.screens.show('summary', app.summaryData);
}

/** route a batch of sim events to every consumer */
function dispatch(events, fast) {
  if (!events.length) return;
  app.recordEvents(events);
  const st = app.net.state;
  app.audio.handle(events, { fast, local: app.localChef });
  app.renderer.world.consume(events, st);
  app.hud.consume(events, st, app.localChef);
  app.bubbles.consume(events, st, app.localChef, app.renderer.world);
  for (const e of events) if (e.e === 'dayEnd') onDayEnd(e.summary);
}

app.fastForward = (sec) => {
  if (!app.net || app.online) return 0;
  const n = Math.round(sec / STEP);
  let count = 0;
  for (let i = 0; i < n; i++) {
    app.net.tick(STEP);
    if (app.net.state.phase === 'ended') break;
  }
  const ev = app.net.drainEvents();
  count = ev.length;
  dispatch(ev, true);
  return count;
};
app.finishDay = () => {
  if (!app.net || app.online) return app.summary;
  let guard = 0;
  while (app.net.state.phase !== 'ended' && guard++ < 30 * 60 * 60) app.net.tick(STEP);
  const ev = app.net.drainEvents();
  dispatch(ev, true);
  return app.summary;
};

app.screenOf = (kind, id) => {
  const R = app.renderer, st = app.net && app.net.state;
  if (!st) return null;
  let pos = null;
  if (kind === 'item') { const v = R.world.items.get(id); if (v) pos = { x: v.mesh.position.x, y: GRILL_Y + 0.15, z: v.mesh.position.z }; }
  else if (kind === 'plate') { const p = st.plates.find((x) => x.id === id); if (p) pos = { x: p.x, y: GRILL_Y + 0.1, z: p.z }; }
  else if (kind === 'seat') { const s = st.seats[id]; if (s) pos = { x: s.x, y: 1.6, z: s.z }; }
  else if (kind === 'trash') { const c = st.chefs[id]; if (c) pos = { x: c.trashX, y: GRILL_Y + 0.35, z: c.trashZ }; }
  if (!pos) return null;
  const p = R.rig.project(pos);
  return { x: p.x, y: p.y };
};

// ---------------------------------------------------------------- loop
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min(0.1, Math.max(0, (now - app.last) / 1000));
  app.last = now;
  if(window.ToniParty?.active&&!app.online)return;
  try {
    let state = null, alpha = 0;
    if (app.net && (app.screen === 'day' || app.screen === 'pause' || app.screen === 'summary' || app.screen === 'settings' || app.screen === 'howto')) {
      state = app.net.state;
      if (app.online) {
        // server day: snapshots arrive by themselves; extrapolate timers, consume events even while the menu is open
        app.net.tick(realDt);
        const ev = app.net.drainEvents();
        dispatch(ev, app.screen !== 'day' || ev.length > 150);
        if (app.screen === 'day' && !app.paused) app.controller && app.controller.update(realDt);
        state = app.net && app.net.state;
      } else if (app.screen === 'day' && !app.paused) {
        app.acc += realDt * app.timeScale;
        let steps = 0;
        while (app.acc >= STEP && steps < 900) { app.net.tick(STEP); app.acc -= STEP; steps++; }
        if (steps >= 900) app.acc = 0;
        alpha = Math.min(1, app.acc / STEP);
        dispatch(app.net.drainEvents(), app.timeScale > 4);
        app.controller && app.controller.update(realDt);
      }
    } else if (app.demo) {
      app.acc += realDt;
      let steps = 0;
      while (app.acc >= STEP && steps < 10) { app.demo.tick(STEP); app.acc -= STEP; steps++; }
      const ev = app.demo.drainEvents();
      app.renderer.world.consume(ev, app.demo.state);
      if (app.demo.state.phase === 'ended') { app.demo = null; startDemo(); }
      state = app.demo && app.demo.state;
    }
    const inDay = app.screen === 'day' || app.screen === 'pause';
    const ctx = inDay && app.controller ? app.controller.ctx() : { highlights: [], drag: null };
    ctx.inDay = !!app.controller && app.screen !== 'summary';
    ctx.paused = !app.online && (app.screen === 'pause' || (app.screen !== 'day' && app.screen !== 'summary' && !!app.net));
    app.renderer.render(state, realDt, alpha, ctx);
    if (inDay && state) {
      app.bubbles.update(state, app.paused ? 0 : realDt, ctx);
      app.hud.update(state, app.localChef, { armed: ctx.armed, hasOnion: ctx.hasOnion, timeScale: app.timeScale, portrait: app.renderer.rig.portrait });
      if (app.fpHintT > 0 && !app.paused && state.phase !== 'intro') app.fpHintT -= realDt;
      if (app.storageNote && state.phase === 'open' && state.time > 2.6) { app.storageNote = false; app.hud.toast(t('storageOffShort'), 'deny', 4); }
      const fpHint = app.fpHintT > 0 && app.renderer.rig.fp && state.phase !== 'intro' ? t(app.touch ? (app.ui.classList.contains('narrow') ? 'fpHintTouchS' : 'fpHintTouch') : 'fpHintMouse') : '';
      app.hud.setHint(ctx.armed ? (ctx.armed === 'volcano' ? t('hintVolcano') : ctx.armed === 'smack' ? t('hintSmack') : t('hintAny')) : fpHint);
      app.audio.update(state, realDt, app.localChef);
    }
    app.screens.update(realDt);
    if (app.debugPanel) app.debugPanel.update(realDt);
  } catch (err) {
    errors.push(String(err && err.stack || err));
    if (P.debug) console.error(err);
  }
}

boot().catch((e) => {
  errors.push('boot: ' + (e && e.stack || e));
  document.getElementById('ui').appendChild(h('div', { class: 'fatal' }, 'Teppan Chaos failed to start. Please reload. ', String(e && e.message || e)));
});

window.ToniParty?.register({async join(c){const end=Date.now()+30000;while(!window.__gameReady&&Date.now()<end)await new Promise(r=>setTimeout(r,80));app.profile.name=c.name;const w=await app.mpConnect();if(!w)throw Error('offline');if(c.role==='host')app.ws.create(true);else app.ws.join(c.code);},start(){app.ws.start();},inspect(m){return m.t==='room'?{code:m.code,ready:false}:null}});
