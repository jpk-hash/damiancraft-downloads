# TONI Games party protocol

The gateway owns `/v1/party`, a six-person party independent of each game's room. No registration is required. The existing public domain and Revolut link stay unchanged.

Flow: create/join by six-character code → lobby → 20-second game vote → automatic game-room creation/join → all players ready → host game starts → server result → 3/2/1 party points. Tie ranks use competition ranking; tied winners each get a win. Only the host starts votes or ends a round. Leaving aborts the active round without points. Disconnected places are reserved for 60 seconds; sessionStorage holds a private resume token. Totals last for this in-memory party, not a permanent account. A service restart ends parties.

`hub.cjs` issues a fresh secret ticket to each member for each round. The portal sends only that player's ticket to the selected iframe over an origin-checked postMessage. Tickets do not appear in game URLs or shared invitations. `toni-bridge.js` adds the ticket to the game's WebSocket connection. The gateway strips incoming identity headers and sets its own validated internal headers. Ranked game servers send `toni-result` through a private child-process IPC channel using `hooks.cjs`. The hub checks route, round, membership, scores and phase and consumes the result once. Public WebSocket messages cannot submit scores.

Seven individual-score games are ranked. Fang mich, SUS STATION, Sunset District and Subcraftica are explicitly free play without individual victory points. Krillion is an external provider link and cannot join this shared session; its provider's Puffer Party remains available separately. Sky Dash, Bomb Bump, AFTERSHIFT and WORLDGLITCH are archived and excluded from both the catalog and party votes. Their game files and saves are preserved. Toni is the common party mascot; each game retains its own playable character.

`customize` accepts a whitelisted `look` object, defined by `avatar-options.json` and normalized by `looks.cjs`. The original vector mascot source under `portal-source/toni/` supplies the editor, six-slot bottom leaderboard and twelve game covers. The homepage opens directly to the catalog, with the party panel alongside it on desktop and behind the Party button on mobile.

Any member can send `finish-propose`. Its proposer votes yes automatically. `finish-vote` accepts a boolean `yes`; a majority of connected members must agree within 30 seconds. A declined or expired vote keeps the party running. Ending an unfinished round never adds points. A finished session has an immutable settlement ID and rows ordered by wins, then points for display. Equal win counts share their rank and reward. If at least one ranked round finished, each participant receives 20 coins plus five per win plus a placement bonus: 60/30/15/5 for first/second/third/other. With no ranked result, everyone receives zero coins. Only the host can use `new-series`, which resets points, wins and history while retaining the party code and creating a fresh settlement ID.

The portal applies its own row's settlement once to `toni-profile-v1` in localStorage. Coins and cosmetic purchases are local to that browser, not an account wallet or a tamper-proof financial balance. They have no cash value. Saved game data and existing favorites are separate. The editor offers free colors, eyes, caps and shoes; earned coins unlock accessories at fixed prices. Storage failures fall back to memory and are labelled in the editor.

The main HTML remains below the existing 34,965-byte Starterhosting budget. `tools/build-party-portal.cjs` regenerates the vector art, compiles the base and Toni CSS, regenerates all four portal copies and reinjects the shared bridge into active owned games. Build game bundles first, then the portal. Legacy adapters are source-controlled under `portal-source/toni/adapters` and injected at checked anchors; do not edit their minified bundles by hand.

Validation:
- `node multiplayer/test-party.cjs`: six slots, resume, permissions, voting, tickets, ready barrier, trusted result validation, scoring and host handoff.
- `node multiplayer/test-party-finale.cjs`: six-player majority decisions, avatar normalization, retired-game exclusion, wins before points, stable rewards, host-only reset and zero-game no-reward.
- `node tools/test-toni-profile.mjs`: local cosmetic purchases, receipt deduplication, reload persistence and blocked-storage behavior.
- `node multiplayer/test-party-gateway.cjs`: actual six-player game and full engine-finish → gateway IPC → points. Run against a local gateway; override `TONI_TEST_SERVER` as needed.
- `TONI_COMPLETE=1 node tools/test-toni-party.cjs`: two separate browser sessions exercise the catalog, customization, automatic game adapters, an actual Neon Volley finish, reload/resume, shared session ending, coins, a cosmetic purchase, look synchronization and a new series. The browser suite pauses only test iframe drawing after readiness and bypasses loopback browser restrictions; production code does not change its rendering rate. Set TONI_GAMES to a comma-separated subset (include neon-volley to complete a ranked round) and TONI_SHOTS for optional captures.
- `node tools/test-party-portal.cjs`: catalog search, filtering, previews, favorites, responsive widths, reduced motion, legacy Infomaniak mount, stale/network fallbacks and static links without JavaScript.

Local browser test setup (Playwright and Chromium installed):

```sh
python tools/serve-toni-qa.py --port 8798
# In a second terminal, from multiplayer/:
PORT=8899 CHILD_PORT_BASE=27800 ALLOWED_ORIGINS=https://127.0.0.1:8798 node server.cjs
# In a third terminal, from the repository root:
TONI_COMPLETE=1 node tools/test-toni-party.cjs
```
