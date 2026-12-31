# Rift Arena & Geo Trail

Original games added to Webgames; no Veck.io or WorldGuessr code or game assets.

- `arena.mjs`: shared deterministic first-person movement and authoritative
  combat. Four energy weapons, two original cover layouts, FFA/teams/Gun Ladder,
  bots, projectile travel, respawns and a two-minute match limit.
- `geo.mjs`: five-round shared-place geography scoring. Actual coordinates and
  round points stay on the server until every player locks a guess or time runs
  out. A continent hint reduces the round's score by 25%.
- `locations.json`: eleven real equirectangular photos from five countries.
  Individual author/source/license records are preserved in
  `docs/geo-trail/CREDITS.json`. Photos load one round at a time, not all at once.
- `server.mjs`: both room types under gateway `/v1/duo`; 2–8 human slots,
  game-specific room codes, input validation, rate limits, text-only chat,
  host migration and automatic cleanup. Arena simulates at 60 Hz, broadcasts at
  20 Hz. Geo snapshots are 2 Hz plus immediate guess/reveal updates.

Frontend source: `multiplayer/client-source/duo/`. Run
`node tools/build-duo-games.cjs` from the repository root after editing. Public
entries are `docs/rift-arena/` and `docs/geo-trail/`. Both have immediate solo
play and private online rooms; a room can start with one player for practice.

Controls are listed in the menus. Audio is off by default; optional effects are
original Sound-generated effects, trimmed to their active transient. Covers are
original generated illustrations. Silent previews and gallery images are captured
from the actual game clients, rather than generated gameplay footage.

Validation:

- `cd multiplayer && npm test`: all existing multiplayer protocols plus arena
  cover/collision/jump/slide/ammo/rocket/team rules and geography scoring, hidden
  answers, duplicate guesses, shared rooms, chat and host migration.
- `node tools/test-duo-browser.cjs`: local static server at 8796 and gateway at
  8894, two independent browser contexts, real client movement/shooting/guessing,
  mobile controls/layout and pause.
- `node tools/test-party-portal.cjs` and `node tools/test-game-media.cjs`: catalog,
  upgrade path, navigation and actual silent video decoding.

Limits: licensed photo pool, no continuous street navigation, room chat is not
persistent, no matchmaking/accounts, no reconnect resume after a service restart.
Photo attribution remains visible during guessing; its source link can reveal
place information, so this is a casual game rather than an anti-cheat contest.

## Walkable Geo Trail update

Geo Trail now offers two separate modes. Photo mode retains the licensed 360°
panoramas. The new walking mode uses original fictional neighbourhoods inspired
by those five countries, with language/architecture clues; it is not continuous
photographic Street View or a surveyed reconstruction of the answer coordinates.
WASD/joystick movement, building collisions and remote walkers are synchronized by
the room service. Walking rounds last 75 seconds; photo rounds stay at 45 seconds.
The host chooses the mode. Existing clients that omit `geoMode` keep photo rounds.
