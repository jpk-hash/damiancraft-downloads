# Teppan Chaos

A chaotic 3D teppanyaki cooking and trolling browser game. Cook, flip and plate orders on a shared grill
with up to three bot chefs, and troll the customers for show tips: food tosses, mouth catches, spatula
smacks, sauce squirts, onion volcanoes and spin serves. One day lasts about 6.5 minutes (17:00 to 23:30
game time) and ends with a summary, awards and coins for the cosmetic shop.

Everything is procedural: low-poly 3D built in code with three.js, and music and sound effects
synthesized with Web Audio. There are no model, texture or audio files. It runs on desktop
(mouse and keyboard) and on phones and tablets (touch, portrait and landscape).

The UI is in German by default and also available in English (see [Language](#language)).

## Run locally

The game is plain static ES modules with an import map. There is no build step. It needs any static
HTTP server, because ES modules do not load from `file://`.

```
node tools/serve.mjs                 # http://localhost:8080  (zero-dependency static server)
node tools/serve.mjs --port 3000
node tools/serve.mjs --base /games/teppan-chaos/   # test serving from a subfolder
```

`python3 -m http.server` also works. three.js is vendored in `vendor/` (r0.187, MIT, see
`vendor/LICENSE-three.txt`), minified with esbuild and committed, so `npm install` is not needed to play.
`npm install && npm run vendor` only refreshes the vendored (minified) copy.

## Deploy

The game has three independent parts. Only the first is required; the other two switch on features.

| part | where | what it adds |
|---|---|---|
| static game (`index.html`, `css/`, `js/`, `vendor/`) | GitHub Pages (or any static host) | the whole single-player game with bots |
| PHP API (`api/`) | Infomaniak web hosting + MySQL | accounts, server-side coins, shop, guest import, leaderboard |
| Node server (`server/`) | a Node.js host (not set up yet) | online multiplayer rooms |

Two constants in `js/config.js` connect them:

```js
export const API_URL = 'https://damiancraft.com/teppan-api/';   // PHP API folder (trailing slash)
export const SERVER_URL = null;                                 // e.g. 'wss://play.example.com/ws' once hosted
```

### 1. Static game on GitHub Pages

Copy `index.html`, `css/`, `js/` and `vendor/` into the `teppan-chaos/` folder of the Pages repository
(published at `https://jpk-hash.github.io/damiancraft-downloads/teppan-chaos/`) and push. All paths are
relative, so any subfolder works, and FTP upload to any other web space works the same way.
`tools/`, `api/`, `server/`, `node_modules/`, `DESIGN.md` and the `package*.json` files are not needed there.

The static game never blocks on the online parts:
- With `SERVER_URL = null`, Multiplayer shows "Server offline – spiel mit Bots!" and offers solo play.
  No WebSocket is opened, so there are no console errors.
- The API is contacted only when a player opens Account / Leaderboard, or already has a saved login.
  If it can't be reached, the game silently keeps the local guest profile (`localStorage`).

### 2. PHP API on Infomaniak (`https://damiancraft.com/teppan-api/`)

Full details are in [`api/README.md`](api/README.md#deploying-on-infomaniak). In short:
1. Manager > Web hosting > Databases: create a MySQL database and user.
2. Copy `api/config.sample.php` to `api/config.php`, fill in `db_dsn`/`db_user`/`db_pass`, generate a
   `server_secret` (`php -r 'echo bin2hex(random_bytes(32)), "\n";'`) and set a one-time `install_key`.
   `cors_origins` already lists `https://jpk-hash.github.io`, `https://damiancraft.com` and
   `https://www.damiancraft.com` (the game is cross-origin from the API).
3. Upload the contents of `api/` (without `tests/`, `data/`) to the web folder served as `/teppan-api/`.
4. Open `https://damiancraft.com/teppan-api/install.php?key=<install_key>` once, then set `install_key` to `''`.
5. Check `https://damiancraft.com/teppan-api/?r=health` returns `"installed":true`.
6. If the API lives at another URL, change `API_URL` in `js/config.js`.

### 3. Node multiplayer server (later)

Standard Infomaniak web hosting can't run it (it needs a long-running Node process with WebSockets).
Use an Infomaniak Node.js site if the plan offers one, otherwise a small VPS (Hetzner, Fly.io, Render, ...)
behind TLS. See [`server/README.md`](server/README.md#deploy). The server needs these env vars:
`STATIC_DIR=` (empty: the game stays on GitHub Pages),
`ALLOWED_ORIGINS=https://jpk-hash.github.io,https://damiancraft.com,https://www.damiancraft.com`,
`API_URL=https://damiancraft.com/teppan-api`, and `SERVER_SECRET=<server_secret from api/config.php>`.
Then set `SERVER_URL = 'wss://<server host>/ws'` in `js/config.js` and redeploy the static game.

### Testing other endpoints without editing config

`?api=http://127.0.0.1:8098/` and `?server=ws://127.0.0.1:8090/ws` override the two constants for one
visit (`?api=off` / `?server=off` disable them, bare `?server` means `ws(s)://<page host>/ws`).

### Local end-to-end setup

```
# API: php -S with a SQLite config (see api/tests/run.sh for a template config.php)
TEPPAN_API_CONFIG=/tmp/tc/config.php php api/install.php
TEPPAN_API_CONFIG=/tmp/tc/config.php php -S 127.0.0.1:8098 -t api
# Node server serving the game too (short days for testing)
cd server && PORT=8090 DAY_SECONDS=60 API_URL=http://127.0.0.1:8098 SERVER_SECRET=<same secret> node server.js
# open http://127.0.0.1:8090/?server&api=http://127.0.0.1:8098/   (add http://127.0.0.1:8090 to cors_origins)
```

Progress for guests (coins, cosmetics, stats, settings) is stored per browser in `localStorage` under
`teppanChaos.profile.v1`; the login token under `teppanChaos.auth.v1`. Logged-in players keep coins,
cosmetics and stats on the server; settings always stay in the browser.

## Online play

- **Account** (title screen): register or log in. On the first login with guest progress in the browser,
  the game offers a one-time import (coins capped at 2000, moved into the account). Logged in, solo days
  report their summary to the API, which computes and caps the coins (anti-farming: at most one rewarded
  solo day per 5 minutes); the summary shows the server's number. The shop buys and equips on the server.
- **Leaderboard**: best day and total earnings.
- **Multiplayer**: Quick Match (public rooms start after 20 s or when everyone is ready), private kitchens
  with a 4-letter code (Copy button), or Join by code. Up to 4 chefs, bots fill free seats. If a player
  leaves or drops, a Pro bot takes over; a dropped player rejoins automatically within 60 s. Online coins
  are credited to the account by the server (guests see the amount but keep nothing).

## Controls

The game starts in **first person**: you stand at your station behind the grill, with your chef's hands
and equipped spatula in view, looking across your grill at the customers. **Settings > Camera** switches to
the classic **Overview** (whole table from above; `V` toggles in-game). The choice is saved in the profile.
The title-screen demo and the summary always use the overview orbit.

| | Touch | Mouse | Keyboard |
|---|---|---|---|
| Add an ingredient to your grill | ingredient buttons | ingredient buttons | `1`-`8` |
| Chop, crack, flip, stir, plate | tap the item when its badge pops up | click it | |
| Serve | tap a finished plate, or drag it onto a customer | same | |
| Throw food / mouth catch / chef prank | drag an item onto a customer (or a chef) | same | |
| Bin a plate nobody wants | tap the plate twice, or drag it to the bin | same | |
| Smack, Squirt, Volcano, Spin | ability button, then tap the target (button again cancels) | same | `Q` `W` `E` `R` |
| Lift precisely | long-press (300 ms) then drag; a long press without moving is a tap | | |
| Look around (first person) | drag empty space; arrow buttons in portrait | drag empty space (the world follows), or right-drag (mouse-look) | `A`/`D` or arrows turn, `C` recenters |
| Look around (overview, portrait) | drag empty space, or the arrow buttons | | `A`/`D` |
| Cancel | drag back | right-click | `Esc` |
| Camera first person / overview | Settings | Settings | `V` |
| Pause, mute | top bar buttons | | `Esc`/`P`, `M` |

First person details: while you carry food or a plate a dotted throw arc and a reticle show where it will land
(green = serve, pink = throw); carrying it to the left/right screen edge turns your head. Customers outside the
view get edge indicators with their order (tap one to turn toward them). Camera shake, head bob and the FOV
kick during Chaos Fever are reduced or off with **Settings > Reduce motion**. The field of view is fitted per
screen shape so your six grill cells, plates and the customers in front of you are always between the HUD bars.

## Grafik

- All textures are procedural and generated at startup. There are no image files.
  - One shared texture atlas holds the surfaces (wood, plaster, tiles, steel…), decals (neon sign, menu board, noren) and the character faces.
  - The grill top has its own texture.
- The restaurant is merged into a few meshes, and character arms are instanced. See DESIGN.md §3.11 for the budget.
- **Settings → Grafik:** *Auto* starts high on desktop and low on phones.
  - On a slow device it first lowers the pixel ratio. If that is not enough, it switches to low and remembers that.
  - *Niedrig* / *Hoch* are never changed automatically.
- `?quality=low|high` overrides the setting for one session.

## Language

All player-facing text goes through `js/i18n.js` (`t(key)` with `de` and `en` tables). The game name
"Teppan Chaos" is not translated. The language is chosen in this order:

1. the `?lang=de` / `?lang=en` URL parameter (for this visit only),
2. the language picked under Settings > Language (saved in the profile),
3. German if `navigator.language` starts with `de`, otherwise English.

## URL parameters

| param | effect |
|---|---|
| `?lang=de` / `?lang=en` | UI language for this visit |
| `?debug` | debug panel, event recording, no auto-pause on blur |
| `?seed=N` | fixed day seed (deterministic day) |
| `?speed=N` | time scale 0.25-60 (for example `?speed=20` runs a day in about 20 s) |
| `?bots=0..3`, `?station=0..3` | bot count and your station for `?start` |
| `?start` or `?skipIntro` | skip the menus and start a day immediately |
| `?autoplay` | a bot plays your chef too (attract or soak testing) |
| `?dayLength=S` | day length in seconds (20-3600) |
| `?mute` | start muted |
| `?quality=low` / `?quality=high` | force the graphics quality (default: auto, low on phones) |
| `?resetProfile` | wipe the local profile on load |
| `?server` / `?server=ws://host/ws` / `?server=off` | multiplayer server for this visit (bare = same host) |
| `?api=https://host/teppan-api/` / `?api=off` | accounts API for this visit |

With `?debug`, `window.__game` exposes test hooks: `startDay(cfg)`, `fastForward(sec)`, `finishDay()`,
`act(action)`, `state`, `events`, `errors`, `summary`, `profile`, `goto(screen)`, `project(x,y,z)`,
`screenOf(kind, id)`, `audio`, `render` (draw calls and triangles). The same object is present without
`?debug` so automated browser tests work against the normal build.

## Architecture

```
index.html            canvas + UI root, import map ("three" -> ./vendor/three.module.js)
css/style.css         HUD, bubbles and menu screens (HTML overlay, inline SVG icons)
js/config.js          all data and tuning: ingredients, recipes, timeline, customer types, trolls, shop
js/i18n.js            t(key) with German and English tables, language detection
js/sim/               deterministic, DOM-free game simulation (30 Hz fixed step, seeded RNG)
                      state, cooking, customers, trolls, scoring, timeline, events; applyAction/validateAction
js/bots/bot.js        bot chef brains (rookie / pro / clown) that send the same actions as players
js/net/               Net interface: LocalNet (runs sim + bots in the page), WsNet (server snapshots + events, rejoin)
js/profile/           ProfileStore interface; LocalProfileStore (localStorage), RemoteProfileStore + ApiClient (PHP API)
js/render/            three.js scene, procedural models, camera rig (auto-fit to screen and HUD),
                      state->scene sync, particles, sprite badges, renderer with adaptive quality
js/input/             pointer and keyboard gestures, picking, controller (gestures -> sim actions)
js/ui/                HUD, customer bubbles, menu screens (title, setup, pause, summary, shop, settings,
                      stats, how to play, multiplayer, lobby, account, guest import, leaderboard)
js/audio/             Web Audio engine: buses + compressor, synthesized SFX, voices, sizzle, sequenced music
js/main.js            boot, screen state machine, render loop
js/debug.js           error capture, window.__game test API, debug panel
tools/                serve.mjs, sim-day.mjs, sim-tests.mjs, vendor-three.mjs
api/, server/         optional online services (see their READMEs)
```

The sim never touches the DOM, `Math.random` or the clock, so the same code runs in the browser,
in Node tools and on the multiplayer server. Inputs become actions, the sim emits events, and the
renderer, audio and UI only read state and consume events.

## Tests

```
node tools/sim-day.mjs --seed 42 --chefs 4      # full bot day, JSON summary (also checks sim purity)
node tools/sim-day.mjs --runs 20 --quiet        # many seeds, one line each
node tools/sim-tests.mjs                        # headless rule checks (cooking, recipes, trolls, fever, shutdown)
bash api/tests/run.sh                           # PHP API integration tests (php -S + temp SQLite)
cd server && npm test                           # multiplayer server end-to-end (API + server + ws clients)
```
