# Teppan Chaos multiplayer server (Node 20+, `ws`)

A server-authoritative room server. It imports the same pure sim as the browser (`../js/sim`, `../js/bots`,
`../js/config.js`), runs each room at a 30 Hz fixed step, and streams full-state snapshots plus events at 10 Hz.
The same process can also serve the static game, so the WebSocket is same-origin.

```
server/
  server.js     HTTP (static client + /health) and WebSocket /ws, connection handling, config from env
  rooms.js      Room (lobby, day loop, bots, takeover/reconnect, day-end report) and RoomManager (matchmaking, caps)
  protocol.js   message parsing, name/cosmetic/action sanitizing, token buckets
  apiClient.js  HMAC-signed calls to the PHP API (server_verify, server_result with retry)
  test/run.mjs  end-to-end test (php -S API + server + ws clients)
```

## Run locally

```
cd server
npm install
npm start                 # http://localhost:8080 serves the game, ws://localhost:8080/ws is the game server
npm test                  # end-to-end test (about 20 s); needs `php` with pdo_sqlite for the account checks
```

In the game, open `http://localhost:8080/?server` and press Multiplayer (`?server` = this host's `/ws`).
`?server=ws://host:port/ws` points the client at another server without editing config.

## Environment variables

| var | default | meaning |
|---|---|---|
| `PORT` | `8080` | HTTP + WS port (`0` = random, printed on start) |
| `HOST` | all interfaces | bind address (e.g. `127.0.0.1` behind a reverse proxy) |
| `STATIC_DIR` | `..` (repo root) | folder with `index.html`; **empty string = don't serve static files** (game hosted elsewhere) |
| `ALLOWED_ORIGINS` | (none) | comma list of page origins allowed to open `/ws`, e.g. `https://damiancraft.com,https://www.damiancraft.com`. Same-origin pages and non-browser clients are always allowed; `*` allows all |
| `API_URL` | (none) | base URL of the PHP API folder, e.g. `https://damiancraft.com/teppan-api` |
| `SERVER_SECRET` | (none) | the API's `server_secret` (16+ chars). Accounts are off unless both are set |
| `MAX_ROOMS` | `200` | room cap |
| `MAX_CONNECTIONS` | `1000` | socket cap |
| `MAX_CONN_PER_IP` | `16` | sockets per IP |
| `TRUST_PROXY` | off | `1` = take the client IP from `X-Forwarded-For` (only behind your own proxy) |
| `BOT_LEVEL` | `pro` | level of the bots filling empty slots (`rookie`/`pro`/`clown`). Takeover bots are always `pro` |
| `RECONNECT_SECONDS` | `60` | rejoin window after a disconnect |
| `QUICK_AUTOSTART_SECONDS` | `20` | quick-room autostart countdown |
| `DAY_SECONDS` | `390` | **test only**: day length in sim seconds (min 10) |
| `TIME_SCALE` | `1` | **test only**: sim speed multiplier |
| `API_RETRIES`, `API_RETRY_MS` | `6`, `1000` | `server_result` retry count and first backoff (doubles each time) |

Static serving never exposes `server/`, `api/`, `node_modules/`, `tools/`, the root `package*.json`,
or any dotfile/dot-folder (`.git`, `.env`, ...), including through symlinks. `GET /health` returns
`{ok, version, protocol, rooms, playing, conns, accounts, uptime}`.

## Protocol (v1): JSON text frames on `/ws`, every message is `{t: <type>, ...}`

Client → server

| message | notes |
|---|---|
| `hello {v:1, name, cosmetics, token?}` | must come first (10 s timeout). `token` = the API login token; when valid, name = username and cosmetics = the account's equipped items |
| `quick {}` | join the fullest open public lobby or open a new one |
| `create {priv?:true}` | new room; private by default |
| `join {code, rtoken?}` | join a lobby by code; with `rtoken`, resume your chef in a running day (within 60 s) |
| `ready {on}` / `start {}` | `start` is host-only (any room). Public rooms also autostart after 20 s, or when ≥2 humans are all ready |
| `act {seq, a}` | `a` is a sim Action without `chef` (the server sets it). 20 actions/s |
| `emote {k}` | `k` = `[a-z0-9_]{1,16}`, 1/s, broadcast as `emote {chef, k}` |
| `leave {}` | leave the room (no rejoin; a bot finishes your shift) |
| `ping {tc}` | answered by `pong {tc, ts}` (`tc` echoed; `ts` = server ms). The type key is `t`, so the time field is `tc` |

Server → client

| message | notes |
|---|---|
| `welcome {pid, v, name, cosmetics, user, accounts, authErr?}` | `user` = `{userId, username}` or `null` (guest). `authErr` = `invalid_token`, `api_unreachable`, `api_disabled`, ... |
| `room {code, pub, host, status, day, autostartIn, slots[4], you, rtoken}` | sent on every lobby change and once a second while a public lobby counts down. `host` is a pid. `slots[i] = {chef, pid, name, isBot, cosmetics, ready, empty?, account?, away?}`; empty lobby slots are `isBot:true, empty:true` and become bots at start. `you` = your chef id |
| `start {code, seed, chefId, rtoken, resume, tick, state}` | the full sim state. `resume:true` after a reconnect |
| `snap {tick, s}` | full state, 10 Hz (real time) |
| `ev {tick, list}` | sim events since the previous snapshot, each stamped with its own `tick`; sent right after the `snap` it belongs to, only when non-empty |
| `ack {seq, ok, err?}` | one per `act`, after it was applied (or refused) on the next tick. `err` = a `validateAction` code (`notYours`, `cooldown`, ...) or `bad`, `rate`, `busy`, `notPlaying`, `claimLimit` |
| `end {chefId, summary, coins, account, roomRef}` | the day summary (same object as the `dayEnd` event), your coins per `coinsFor`, and whether they go to your account. The room is back in `lobby` right after |
| `credit {roomRef, ok, coins, balance?, err?}` | accounts only: result of `server_result` |
| `emote {chef, k}`, `pong {tc, ts}`, `error {code, msg}` | `error` codes: `hello`, `bad`, `rate`, `version`, `noRoom`, `inProgress`, `roomFull`, `badToken`, `expired`, `left`, `notHost`, `notLobby`, `full`, `replaced` |

Rules as implemented (DESIGN.md §2.4): `action.chef` is overwritten with the socket's chef; actions are
rebuilt from whitelisted fields, then checked with the sim's `validateAction` at apply time. Refused
actions are answered with `ack {ok:false}` only (no `denied` event is broadcast). Humans may send the
bots' `claim` action (for autoplay) but hold at most 2 claims. On a disconnect a Pro bot takes the
chef over (`state.chefs[i].isBot = true`), and `join {code, rtoken}` hands it back within
`RECONNECT_SECONDS`. A newer connection with the same `rtoken` replaces a half-open one. A room with
nobody connected (and nobody within the rejoin window) is deleted. Frames are limited to 4 KB,
40 messages/s, and 30 malformed messages close the socket. Pings every 30 s drop dead sockets.
`permessage-deflate` is on (a snapshot is about 7–11 KB of JSON, about 2 KB compressed).

Accounts: at day end the server computes `coinsFor(summary, chef)` for each account player who is
still connected (or dropped but inside the rejoin window), then POSTs `server_result`
`{ts, roomRef, summary, players:[{userId, chefId, coins}]}` signed with
`X-Signature: sha256=HMAC(SERVER_SECRET, body)`. `roomRef` = `CODE-day-seed-time` is unique per day,
so retries (network error, 5xx, 429, `stale_request`; exponential backoff) can never pay twice.

## Deploy

The server needs a long-running Node process with WebSockets. Standard Infomaniak *web hosting* (PHP)
can't run it. Keep the game and the PHP API there, and run this server somewhere else, or on an
Infomaniak Node.js site if your plan includes one.

### (a) Infomaniak Node.js site (if your plan offers "Node.js" sites)

1. Upload the repo (at least `js/`, `index.html`, `css/`, `vendor/` and `server/`) and keep `server/`
   next to `js/`, because the server imports `../js/sim`.
2. In the Manager, create the Node.js site: folder `server/`, build command `npm install`, start
   command `npm start` (Node 20+). Infomaniak provides `PORT`.
3. Set the env vars `API_URL`, `SERVER_SECRET` (same value as `server_secret` in `api/config.php`), and
   `ALLOWED_ORIGINS` if the page is on another domain. To have this site serve the game too, leave
   `STATIC_DIR` unset. TLS is handled by Infomaniak, so the client uses `wss://<that domain>/ws`.

### (b) Any small VPS / Node host (Hetzner, Fly.io, Render, Railway, ...)

```
git clone <repo> teppan && cd teppan/server && npm ci --omit=dev
PORT=8080 HOST=127.0.0.1 STATIC_DIR= ALLOWED_ORIGINS=https://jpk-hash.github.io,https://damiancraft.com,https://www.damiancraft.com \
API_URL=https://damiancraft.com/teppan-api SERVER_SECRET=<secret> TRUST_PROXY=1 node server.js
```

Run it under systemd or pm2. Put a reverse proxy with TLS in front so browsers on an `https://`
page can use `wss://`. Example with Caddy (automatic certificates):

```
play.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

With nginx, `location /ws { proxy_pass http://127.0.0.1:8080; proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; proxy_read_timeout 120s; }`.

### Pointing the client at the server

- `SERVER_URL = null` in `js/config.js` (the default) means "no server": Multiplayer shows the offline
  fallback and never opens a socket.
- **Game on GitHub Pages / damiancraft.com, server elsewhere (the planned setup):** set
  `export const SERVER_URL = 'wss://play.example.com/ws';` in `js/config.js`. On the server set `STATIC_DIR=`
  (empty), `ALLOWED_ORIGINS=https://jpk-hash.github.io,https://damiancraft.com,https://www.damiancraft.com`,
  `API_URL=https://damiancraft.com/teppan-api` and `SERVER_SECRET` = the API's `server_secret`.
  For a quick test without editing, use `?server=wss://play.example.com/ws`.
- **Same origin** (the Node server also serves the game): open the game with a bare `?server`
  (= `wss://<page host>/ws`), or set `SERVER_URL` to that URL.
- `API_URL` must reach the same PHP API the client logs in with: the token from `hello` is checked there.
