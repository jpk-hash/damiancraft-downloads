# TONI Games party protocol

The gateway owns `/v1/party`, a six-person party independent of each game's room. No registration is required. The existing public domain and Revolut link stay unchanged.

Flow: create/join by six-character code → lobby → 20-second game vote → automatic game-room creation/join → all players ready → host game starts → server result → 3/2/1 party points. Tie ranks use competition ranking; tied winners each get a win. Only the host starts votes or ends a round. Leaving aborts the active round without points. Disconnected places are reserved for 60 seconds; sessionStorage holds a private resume token. Totals last for this in-memory party, not a permanent account. A service restart ends parties.

`hub.cjs` issues a fresh secret ticket to each member for each round. The portal sends only that player's ticket to the selected iframe over an origin-checked postMessage. Tickets do not appear in game URLs or shared invitations. `toni-bridge.js` adds the ticket to the game's WebSocket connection. The gateway strips incoming identity headers and sets its own validated internal headers. Ranked game servers send `toni-result` through a private child-process IPC channel using `hooks.cjs`. The hub checks route, round, membership, scores and phase and consumes the result once. Public WebSocket messages cannot submit scores.

Nine individual-score games are ranked. Fang mich, SUS STATION and the four exploration games are explicitly free play without individual victory points. Krillion is an external provider link and cannot join this shared session; its provider's Puffer Party remains available separately. Toni is the common party mascot; each game retains its own playable character.

The main HTML remains below the existing 34,965-byte Starterhosting budget. `tools/build-party-portal.cjs` regenerates all four portal copies and reinjects the shared bridge into owned games. Build game bundles first, then the portal. Legacy Fang and WORLDGLITCH adapters are source-controlled under `portal-source/toni/adapters` and injected at checked anchors; do not edit their minified bundles by hand.

Validation:
- `node multiplayer/test-party.cjs`: six slots, resume, permissions, voting, tickets, ready barrier, trusted result validation, scoring and host handoff.
- `node multiplayer/test-party-gateway.cjs`: actual six-player game and full engine-finish → gateway IPC → points. Run against a local gateway; override `TONI_TEST_SERVER` as needed.
- `node tools/test-toni-party.cjs`: two separate browser sessions through every owned game's automatic party adapter. Local QA uses a an HTTPS docs mirror on 8797, plus a local gateway on 8895 with the mirror origin allowed. The browser suite pauses only test iframe drawing after readiness and bypasses loopback browser restrictions; production code does not change its rendering rate. Set TONI_GAMES to a comma-separated subset, TONI_SHOTS for optional landing/lobby captures, or TONI_COMPLETE=1 with bomb-bump to exercise results and reload/resume.

Local browser test setup (Playwright and Chromium installed):

```sh
python tools/serve-toni-qa.py
# In a second terminal, from multiplayer/:
PORT=8895 CHILD_PORT_BASE=27400 ALLOWED_ORIGINS=https://127.0.0.1:8797 node server.cjs
# In a third terminal, from the repository root:
node tools/test-toni-party.cjs
```
