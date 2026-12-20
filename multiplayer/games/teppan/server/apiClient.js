// Client for the PHP accounts API (api/README.md "HMAC contract for the Node game server").
// Every call is POST <API_URL>/index.php?r=<route> with a JSON body that carries an integer `ts`
// and the header `X-Signature: sha256=<hex HMAC-SHA256(SERVER_SECRET, rawBody)>`.
import { createHmac } from 'node:crypto';

export class ApiClient {
  /** @param {{url?:string, secret?:string, timeoutMs?:number, log?:Function}} opts */
  constructor(opts = {}) {
    this.url = (opts.url || '').replace(/\/+$/, '').replace(/\/index\.php$/, '');
    this.secret = opts.secret || '';
    this.timeoutMs = opts.timeoutMs || 6000;
    this.log = opts.log || (() => {});
  }

  get enabled() { return !!(this.url && this.secret.length >= 16); }

  /** One signed call. Resolves {status, body} (body is the parsed JSON or null); throws on network errors. */
  async call(route, payload) {
    const raw = JSON.stringify({ ...payload, ts: Math.floor(Date.now() / 1000) });
    const sig = createHmac('sha256', this.secret).update(raw).digest('hex');
    const res = await fetch(`${this.url}/index.php?r=${encodeURIComponent(route)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Signature': `sha256=${sig}` },
      body: raw,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    let body = null;
    try { body = await res.json(); } catch { /* non-JSON error page */ }
    return { status: res.status, body };
  }

  /**
   * Resolve a player's login token.
   * @returns {Promise<{ok:true,userId:number,username:string,equipped:object}|{ok:false,error:string}>}
   */
  async verify(token) {
    if (!this.enabled) return { ok: false, error: 'api_disabled' };
    try {
      const r = await this.call('server_verify', { token });
      if (r.body && r.body.ok) return { ok: true, userId: r.body.userId, username: r.body.username, equipped: r.body.equipped || {} };
      return { ok: false, error: (r.body && r.body.error) || `http_${r.status}` };
    } catch (e) {
      this.log('api verify failed:', e.message);
      return { ok: false, error: 'api_unreachable' };
    }
  }

  /**
   * Report a finished server-simulated day. Retries with exponential backoff on network errors,
   * 5xx, 429 and stale_request (each attempt is re-signed with a fresh ts). roomRef makes it idempotent.
   * @returns {Promise<{ok:boolean, duplicate?:boolean, results?:Array, error?:string}>}
   */
  async result(payload, { attempts = 6, baseDelayMs = 1000 } = {}) {
    if (!this.enabled) return { ok: false, error: 'api_disabled' };
    let lastErr = 'unknown';
    for (let i = 0; i < attempts; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** (i - 1)));
      try {
        const r = await this.call('server_result', payload);
        if (r.body && r.body.ok) return r.body;
        lastErr = (r.body && r.body.error) || `http_${r.status}`;
        const retryable = r.status >= 500 || r.status === 429 || lastErr === 'stale_request';
        if (!retryable) break;
      } catch (e) {
        lastErr = e.name === 'TimeoutError' ? 'timeout' : 'api_unreachable';
      }
      this.log(`api server_result attempt ${i + 1} failed: ${lastErr}`);
    }
    return { ok: false, error: lastErr };
  }
}
