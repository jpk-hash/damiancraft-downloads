// Online accounts: a tiny client for the PHP API (api/index.php?r=<route>) and RemoteProfileStore, the
// ProfileStore implementation used while logged in. Coins, cosmetics and stats live on the server;
// settings stay in the local guest profile (shared by reference). Every call resolves (never throws):
// network problems come back as {ok:false, error:'offline'} so the game can silently stay local.
import { API_URL } from '../config.js';
import { migrate } from './profileStore.js';

export const AUTH_KEY = 'teppanChaos.auth.v1';
const IMPORT_DECLINED_KEY = 'teppanChaos.importDeclined.v1';

/** API base URL ending in '/', or null. ?api=off disables accounts, ?api=http(s)://... overrides config. */
export function apiUrl(param, configured = API_URL) {
  let u = configured;
  if (param === 'off' || param === '0' || param === 'false') u = null;
  else if (param && /^https?:\/\//i.test(param)) u = param;
  if (!u) return null;
  u = String(u).replace(/index\.php.*$/, '');
  return u.endsWith('/') ? u : u + '/';
}

function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* private mode */ } }

export const loadAuth = () => { const a = lsGet(AUTH_KEY); return a && typeof a.token === 'string' && /^[a-f0-9]{64}$/.test(a.token) ? a : null; };
export const saveAuth = (a) => lsSet(AUTH_KEY, a);
export const importDeclined = (userId) => { const d = lsGet(IMPORT_DECLINED_KEY); return !!(d && d[userId]); };
export const declineImport = (userId) => { const d = lsGet(IMPORT_DECLINED_KEY) || {}; d[userId] = 1; lsSet(IMPORT_DECLINED_KEY, d); };

export class ApiClient {
  constructor(base) { this.base = base; this.token = null; }
  get enabled() { return !!this.base; }

  /** @returns {Promise<object>} the JSON reply plus {status}; {ok:false,error:'offline'} on network failure */
  async call(route, { method = 'GET', body, timeout = 8000 } = {}) {
    if (!this.base) return { ok: false, error: 'offline', status: 0 };
    // the server was unreachable this session: skip read-only requests (each failed fetch is a browser console error)
    if (this.down && method === 'GET') return { ok: false, error: 'offline', status: 0 };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
    try {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (this.token) { headers.Authorization = 'Bearer ' + this.token; headers['X-Auth-Token'] = this.token; }
      const res = await fetch(this.base + 'index.php?r=' + route, {
        method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
        mode: 'cors', credentials: 'omit', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined,
      });
      this.down = false;
      let j = null;
      try { j = await res.json(); } catch (_) { j = null; }
      if (!j || typeof j !== 'object') return { ok: false, error: res.ok ? 'bad_response' : 'http_' + res.status, status: res.status };
      if (!res.ok && j.ok !== false) j = { ok: false, error: 'http_' + res.status };
      j.status = res.status;
      return j;
    } catch (_) {
      this.down = true;
      return { ok: false, error: 'offline', status: 0 };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  post(route, body = {}, opts) { return this.call(route, { ...opts, method: 'POST', body }); }

  health() { return this.call('health', { timeout: 5000 }); }
  register(username, password) { return this.post('register', { username, password }); }
  login(username, password) { return this.post('login', { username, password }); }
  logout() { return this.post('logout', {}); }
  leaderboard(board, limit = 20) { return this.call(`leaderboard&board=${encodeURIComponent(board)}&limit=${limit}`); }
}

const randRef = () => 'solo-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 0xffffffff).toString(36);

/** ProfileStore backed by the API (DESIGN.md §3.10). `local` is the LocalProfileStore that keeps settings. */
export class RemoteProfileStore {
  constructor(api, local) {
    this.api = api;
    this.local = local;
    this.remote = true;
    this.persistent = true;
    this.profile = null;
    this.onUnauthorized = null;
  }

  /** take a server profile: client-shaped (migrate) + the local settings object */
  adopt(sp) {
    const p = migrate(JSON.parse(JSON.stringify(sp)));
    p.name = sp.username || sp.name;
    p.username = sp.username;
    p.userId = sp.userId;
    p.guestImported = !!sp.guestImported;
    p.remote = true;
    p.settings = this.local.profile.settings;
    this.profile = p;
    return p;
  }

  check(r) {
    if (!r.ok && (r.error === 'unauthorized' || r.error === 'invalid_token') && this.onUnauthorized) this.onUnauthorized();
    return r;
  }

  /** resolves {ok, profile} or {ok:false, error}; unlike LocalProfileStore it can fail */
  async load() {
    const r = this.check(await this.api.call('profile'));
    if (!r.ok || !r.profile) return { ok: false, error: r.error || 'bad_response' };
    return { ok: true, profile: this.adopt(r.profile) };
  }
  async refresh() { const r = await this.load(); return r.ok ? r.profile : this.profile; }

  /** only settings are stored, locally */
  async save(p = this.profile) {
    if (p && p.settings) this.local.profile.settings = p.settings;
    await this.local.save();
  }

  /** "reset progress" while logged in resets the guest profile in this browser (the account is untouched) */
  async reset() {
    await this.local.reset();
    if (this.profile) this.profile.settings = this.local.profile.settings;
    return this.profile;
  }

  /** solo day: the server computes and caps the coins */
  async awardDay(summary, chefId) {
    const body = { summary, chefId, ref: randRef() };
    let r = await this.api.post('solo_result', body, { timeout: 10000 });
    if (!r.ok && r.error === 'offline') r = await this.api.post('solo_result', body, { timeout: 10000 }); // same ref: idempotent
    this.check(r);
    if (!r.ok) return { coins: 0, err: r.error, retryAfter: r.retryAfter, profile: this.profile, remote: true };
    if (r.profile) this.adopt(r.profile);
    return { coins: r.coins | 0, capped: r.capped || null, retryAfter: r.retryAfter || 0, profile: this.profile, remote: true };
  }

  async buy(itemId) {
    const r = this.check(await this.api.post('shop_buy', { itemId }));
    if (r.ok && r.profile) return { ok: true, profile: this.adopt(r.profile) };
    const err = r.error === 'insufficient_coins' ? 'coins' : r.error === 'already_owned' ? 'owned' : r.error;
    return { ok: false, err, code: r.error, profile: this.profile };
  }

  async equip(slot, itemId) {
    const r = this.check(await this.api.post('shop_equip', { slot, itemId }));
    if (r.ok && r.profile) return { ok: true, profile: this.adopt(r.profile) };
    return { ok: false, err: r.error, code: r.error, profile: this.profile };
  }

  /** one-time import of the local guest profile into the account */
  async importGuest(guest) {
    const g = { coins: guest.coins, owned: guest.owned, equipped: guest.equipped, stats: guest.stats };
    const r = this.check(await this.api.post('import_guest', { profile: g }));
    if (r.ok && r.profile) this.adopt(r.profile);
    else if (r.error === 'already_imported' && this.profile) this.profile.guestImported = true;
    return { ok: !!r.ok, err: r.error, importedCoins: r.importedCoins | 0, profile: this.profile };
  }
}

/** does the guest profile hold anything worth importing? */
export function guestHasProgress(p) {
  return !!p && (p.coins > 0 || p.owned.length > 4 || (p.stats && p.stats.days > 0));
}
