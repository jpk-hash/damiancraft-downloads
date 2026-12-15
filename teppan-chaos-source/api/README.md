# Teppan Chaos API (PHP 8 + PDO)

Accounts, server-side profile, shop, coin awards and leaderboard for Teppan Chaos.
It runs on plain shared hosting (Infomaniak standard web hosting): PHP 8.1+ with `pdo_mysql`
(or `pdo_sqlite` for local dev). It needs no mod_rewrite, Composer or Node.

The Node real-time multiplayer server (deployed separately) talks to this API with
HMAC-signed requests (see [HMAC contract](#hmac-contract-for-the-node-game-server)).

```
api/
  index.php            front controller (all endpoints)
  install.php          one-time table creation (key-protected)
  config.sample.php    copy to config.php
  .htaccess            optional hardening (denies config/lib/data/tests, passes Authorization)
  lib/                 http, db (+schema), auth, catalog (shop), game rules, handlers
  data/                local SQLite files (denied by .htaccess, gitignored)
  tests/run.sh         integration tests (php -S + temporary SQLite)
```

## Deploying on Infomaniak

1. **Create the database.** In the Infomaniak Manager, go to Web hosting > your site >
   Databases > Create a MySQL database. Note the host (e.g. `xxxx.myd.infomaniak.com`), the
   database name (prefixed, e.g. `ab12_teppan`), and a DB user with all rights on it.
2. **Configure.** Copy `api/config.sample.php` to `api/config.php` and fill in:
   - `db_dsn` = `mysql:host=xxxx.myd.infomaniak.com;dbname=ab12_teppan;charset=utf8mb4`, plus `db_user` and `db_pass`
   - `server_secret`: generate with `php -r 'echo bin2hex(random_bytes(32)), "\n";'`. Use the same value in the Node server's env.
   - `install_key`: any long random string (12 or more characters), used only once.
   - `cors_origins`: the page origins that may call the API from the browser. The game is served from
     GitHub Pages (`https://jpk-hash.github.io/damiancraft-downloads/teppan-chaos/`) and linked from
     damiancraft.com, so the sample already lists `https://jpk-hash.github.io`, `https://damiancraft.com`
     and `https://www.damiancraft.com`. An origin is scheme + host (+ port), never a path. Use `[]` only if
     the game and the API share one origin. Add e.g. `http://localhost:8080` while testing locally.
3. **Upload** the contents of `api/` into the folder served as `https://damiancraft.com/teppan-api/`
   (e.g. `/sites/damiancraft.com/teppan-api/`) with FTP/SFTP or the Manager's file manager, including
   the hidden `.htaccess`. Do not upload `tests/` or `data/` (you may, but they're denied anyway).
   The game's `js/config.js` points at this URL (`API_URL = 'https://damiancraft.com/teppan-api/'`);
   change it there if you pick another folder.
4. **Install.** Open `https://damiancraft.com/teppan-api/install.php?key=<install_key>` once.
   It prints one `ok` line per table and index. Running it again is harmless (it skips what exists).
   If you have SSH, `php install.php` does the same without a key.
5. **Lock it.** Set `'install_key' => ''` in `config.php` (the script then answers 403) or delete `install.php`.
6. **Check.** `GET https://damiancraft.com/teppan-api/?r=health` should return `{"ok":true,...,"installed":true,"serverAuth":true}`.
7. In the Manager, make sure the site runs **PHP 8.1 or newer** (8.3 recommended).

Notes:
- **Cross-origin (CORS).** Every reply, errors included, carries `Access-Control-Allow-Origin` for an
  allow-listed `Origin`, so the browser can read error codes like `bad_credentials`. `OPTIONS` preflights
  answer `204` with `Access-Control-Allow-Methods: GET, POST, OPTIONS` and
  `Access-Control-Allow-Headers: Content-Type, Authorization, X-Auth-Token`. The client sends the token in
  both `Authorization: Bearer` and `X-Auth-Token`, and never sends cookies. Quick check from a shell:
  `curl -si -X OPTIONS -H 'Origin: https://jpk-hash.github.io' -H 'Access-Control-Request-Method: POST' 'https://damiancraft.com/teppan-api/index.php?r=login'`.
- Keep `debug => false` in production. Errors are logged with `error_log()`, never sent to clients.
- If `Authorization: Bearer` gets stripped by the host's CGI setup, the `.htaccess` passes it through.
  As a last resort, the API also accepts the token in an `X-Auth-Token` header.
- `trust_proxy_ip` stays `false` unless you put the site behind a proxy you control. Infomaniak's
  front-ends set `REMOTE_ADDR` correctly.
- To share one MySQL DB with other apps, change `table_prefix` (default `tc_`).

### Portability (MySQL vs SQLite)

The schema is generated per driver in `lib/db.php` (`Db::schema()`):
- MySQL: `InnoDB`, `utf8mb4_unicode_ci`, `INT UNSIGNED AUTO_INCREMENT`, `MEDIUMTEXT` for JSON blobs
  (stored as text, not the `JSON` type, for MariaDB/SQLite compatibility), and foreign keys with `ON DELETE CASCADE`.
- SQLite: `INTEGER PRIMARY KEY AUTOINCREMENT` and `TEXT`.
- Coin changes run in a transaction. MySQL row-locks the user with `SELECT ... FOR UPDATE`. SQLite uses
  `BEGIN IMMEDIATE` instead, because it has no `FOR UPDATE`.
- MySQL has no `CREATE INDEX IF NOT EXISTS`, so the installer treats error 1061 (duplicate key name) as "exists".
- Timestamps are unix seconds in integer columns, so there are no timezone or DATETIME differences.
- The tests only run against SQLite (no local MySQL server). The MySQL-specific paths are the DDL
  variants above and `FOR UPDATE`.

## Tests

```
api/tests/run.sh          # starts php -S on 127.0.0.1:8099 with a temp SQLite DB; exit 0 = pass
```

The suite has 85 checks. It covers every endpoint and these failure cases: validation, duplicate
user, bad password, login and register rate limits, unauthorized access, buying an unaffordable,
unknown or owned item, equipping an unowned item or the wrong slot, the guest-import cap and
re-import, solo caps (`too_soon`, per day, per hour, take cap, replayed `ref`), a bad, missing or
tampered HMAC, a stale `ts`, a replayed `server_result`, CORS (GitHub Pages preflight with
`Authorization` + `X-Auth-Token`, cross-origin Bearer / X-Auth-Token requests, readable 401 errors),
405/413/415 and PATH_INFO routing.

## Conventions

- **URL:** `api/index.php?r=<route>`. The trailing `index.php` can usually be dropped (`api/?r=login`).
  `api/index.php/<route>` (PATH_INFO) also works. `shop/buy` is the same as `shop_buy`.
- **POST bodies** are JSON with `Content-Type: application/json` (otherwise 415). The size limit is `max_body_bytes` (64 KB, 413 above that).
- **Auth:** `Authorization: Bearer <token>`. A token is 64 hex chars and is valid for 30 days.
  Only `sha256(token)` is stored.
- **Success:** `{"ok": true, ...}` with HTTP 200.
- **Errors:** `{"ok": false, "error": "<code>", "msg": "<human text>", ...extra}` with a matching HTTP status.
  429 responses carry `retryAfter` and a `Retry-After` header.

| status | error codes |
|---|---|
| 400 | `bad_json`, `invalid_username`, `invalid_password`, `invalid_itemId`, `invalid_slot`, `wrong_slot`, `invalid_summary`, `invalid_chef`, `invalid_ref`, `invalid_profile`, `invalid_board`, `invalid_roomRef`, `invalid_players` |
| 401 | `unauthorized`, `bad_credentials`, `bad_signature`, `stale_request` |
| 402 | `insufficient_coins` (+`price`, `coins`) |
| 403 | `not_owned`, `solo_disabled` |
| 404 | `not_found`, `unknown_item`, `invalid_token` |
| 405 / 413 / 415 | `method_not_allowed` / `too_large` / `unsupported_media_type` |
| 409 | `username_taken`, `already_owned`, `already_imported` |
| 429 | `rate_limited` |
| 500 / 503 | `server_error`, `not_configured` / `server_auth_disabled` |

## The profile object

Every endpoint that changes the player returns the full `profile`. It has the same shape as the
client's `Profile` (DESIGN.md §3.10) minus `settings`, which stay local:

```json
{
  "v": 1, "id": "u7", "userId": 7, "username": "alice", "name": "alice",
  "coins": 1850,
  "owned": ["hat_toque", "hat_tall", "spat_steel", "apron_white", "flame_orange"],
  "equipped": {"hat": "hat_tall", "spatula": "spat_steel", "apron": "apron_white", "flame": "flame_orange"},
  "stats": {"days": 3, "shutdowns": 0, "totalEarnings": 1500, "bestDay": 600, "dishes": 40, "perfect": 20,
            "burnt": 2, "trolls": {"toss": 5, "catch": 0, "smack": 0, "squirt": 0, "volcano": 0, "spin": 0, "prank": 0},
            "walkouts": 1, "fevers": 2, "bestCombo": 6, "kidsBooped": 0, "nappersWoken": 0,
            "awards": {"chaosLord": 2}},
  "guestImported": true, "createdAt": 1797264041, "remote": true
}
```

`owned` is in catalog order and always includes the 4 default items. `awards` is `{}` when empty.

## Endpoints

### `GET ?r=health`
`{"ok":true,"version":"1.0.0","db":"mysql","installed":true,"time":1797264041,"serverAuth":true,"soloRewards":true}`

### `POST ?r=register` `{username, password}`
The username is lowercased and must be 3–16 characters `[a-z0-9_]`. The password must be 8–128 characters.
The hash is argon2id where available, otherwise PHP's `PASSWORD_DEFAULT` (bcrypt). Each IP can make
`register_max_per_ip` accounts per hour.
```
→ {"ok":true,"token":"<64 hex>","expiresIn":2592000,"profile":{...}}
```

### `POST ?r=login` `{username, password}`
After 5 failed attempts from one IP within 60 s, every attempt answers `429 rate_limited`,
even with the right password. Unknown users and wrong passwords both return `401 bad_credentials`
and take the same time (a dummy hash is verified).
```
→ {"ok":true,"token":"...","expiresIn":2592000,"profile":{...}}
```

### `POST ?r=logout` `{}` or `{all:true}` (auth)
Revokes this token, or every session of the user with `all:true`. → `{"ok":true}`

### `GET ?r=profile` (auth)
→ `{"ok":true,"profile":{...}}`

### `POST ?r=import_guest` `{profile}` (auth)
This works once per account; after that it returns `409 already_imported`. Send the whole local guest
profile. The import does the following:
- Adds `min(coins, 2000)` coins to the account.
- Merges `owned` after filtering it against the catalog.
- Takes `equipped` if every item is owned and in the right slot. Any invalid slot falls back to its default.
- Sums `stats` into the account (bestDay and bestCombo use max). This is for display only:
  imported days never reach the leaderboard.
```
→ {"ok":true,"importedCoins":2000,"profile":{...}}
```

### `POST ?r=shop_buy` `{itemId}` (auth)
The price comes from `lib/catalog.php`. Buying does not equip the item.
Errors: `unknown_item`, `already_owned`, `insufficient_coins`. → `{"ok":true,"profile":{...}}`

### `POST ?r=shop_equip` `{slot, itemId}` (auth)
`slot` is one of `hat|spatula|apron|flame`. Errors: `invalid_slot`, `unknown_item`, `wrong_slot`, `not_owned`.
→ `{"ok":true,"profile":{...}}`

### `POST ?r=solo_result` `{summary, chefId?, ref?}` (auth)
Send this after an offline/solo day when the player is logged in.
- `summary` is the exact `dayEnd` summary from `js/sim/scoring.js summary()`.
- `chefId` defaults to the only non-bot chef.
- `ref` is an optional client-generated id (8–64 chars `[A-Za-z0-9_-]`). It makes retries idempotent.

The server recomputes everything; `take`, `perfectPct` and unknown awards are ignored or recomputed.
It then applies these steps in order:
1. **Too soon:** if fewer than `min_interval_sec` (300) seconds have passed since the last rewarded
   claim, it returns `coins:0, capped:"too_soon", retryAfter` and records nothing.
2. **Formula:** `floor(take/4) + 10*floor(rep) + 20*awards`, ×0.5 if `shutDown`. `take` is capped
   at `max_take` (2500).
3. **Caps:** `max_coins_per_day` (400), then the remaining hourly (800) and 24 h (4000) budgets.
   `capped` names the last cap that applied (`take|day|hour|24h`), or is `null`.
4. **Stats:** stats, `best_day`, `total_earnings` and `days_played` are updated. These are
   leaderboard values marked as unverified.
```
→ {"ok":true,"coins":175,"coinsRaw":175,"capped":null,"profile":{...}}
```
Show `coins` (not the local formula) as the "+N coins" in online-profile mode.

### `POST ?r=server_result` (HMAC, Node server only)
```json
{"ts": 1797264041, "roomRef": "room-ABCD-17",
 "players": [
   {"token": "<player token>", "chefId": 1, "coins": 180, "summary": { "...full day summary..." }},
   {"userId": 12,              "chefId": 2, "coins": 95,  "summary": { "..." }}
 ]}
```
- `players` holds 1–4 entries. Each one needs `token` or `userId`, plus `chefId` (its row in
  `summary.chefs`) and `coins`.
- Each player's `coins` is capped at `server.max_coins_per_player`.
- A top-level `summary` can replace per-player ones.
- `roomRef` (1–100 chars `[A-Za-z0-9_.:-]`) is **idempotent**: a replay returns `duplicate:true` and changes nothing.
- Players who can't be resolved are reported, not fatal.
- Updates both the normal and the *verified* leaderboard columns.
```
→ {"ok":true,"duplicate":false,"results":[
     {"index":0,"ok":true,"userId":7,"username":"alice","coins":180,"balance":2030},
     {"index":2,"ok":false,"error":"unknown_player"}]}
```

### `POST ?r=server_verify` `{ts, token}` (HMAC, Node server only)
Resolves a player token, which the client sends in `hello {token}`.
→ `{"ok":true,"userId":7,"username":"alice","equipped":{...}}`. If the token is unknown or expired, it returns `404 invalid_token`.

### `GET ?r=leaderboard&board=bestDay|totalEarnings&limit=20`
`limit` is clamped to 1–100. The values are dollars of personal take. With
`leaderboard_mode = 'verified'`, only days from the Node server count. The response's `mode` says
which mode is active.
```
→ {"ok":true,"board":"bestDay","mode":"all","entries":[
     {"rank":1,"username":"bob","value":2500,"equipped":{"hat":"hat_toque",...}}]}
```

## HMAC contract for the Node game server

- **Secret:** `server_secret` from `config.php`, shared with the Node server (e.g. env `TEPPAN_API_SECRET`).
- **Request:** `POST <api>/index.php?r=server_result` (or `server_verify`) with
  `Content-Type: application/json`.
- **Body:** must include `"ts": <unix seconds, integer>`, within ±300 s of the API's clock (`server.max_skew_sec`).
- **Header:** `X-Signature: sha256=<hex HMAC-SHA256(secret, rawBodyBytes)>`. The `sha256=` prefix is optional.
  Sign the exact bytes you send, and serialize once.
- **Errors:** a bad or missing signature returns `401 bad_signature`. A missing or old `ts` returns
  `401 stale_request`. A secret shorter than 16 chars returns `503 server_auth_disabled`.

```js
import { createHmac } from 'node:crypto';
async function apiCall(route, payload) {
  const body = JSON.stringify({ ...payload, ts: Math.floor(Date.now() / 1000) });
  const sig = createHmac('sha256', process.env.TEPPAN_API_SECRET).update(body).digest('hex');
  const r = await fetch(`${process.env.TEPPAN_API_URL}/index.php?r=${route}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature': `sha256=${sig}` }, body });
  return r.json();
}
// on hello {token}: const who = await apiCall('server_verify', { token });
// on day end:       await apiCall('server_result', { roomRef: `${roomCode}-${dayIndex}-${seed}`, players });
```

Use a `roomRef` that is unique per finished day (room code + day counter + seed), so that retrying
after a network error is safe.

## Keeping the catalog in sync

`lib/catalog.php` (`SHOP_CATALOG`, `DEFAULT_EQUIPPED`) **must match `js/config.js` `SHOP` /
`DEFAULT_COSMETICS`**. The coin formula in `lib/game.php` mirrors `js/sim/scoring.js coinsFor()`.
If you change either one on the client, change it here too.
