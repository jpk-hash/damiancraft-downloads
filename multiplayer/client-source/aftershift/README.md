# AFTERSHIFT — The World After Midnight

**When midnight comes, nothing stays the same.**

AFTERSHIFT is an original browser-based 3D survival game. Explore eight neighborhoods across a 432 × 432 meter city, from the low Floodway to the raised Relay Works, reconnect the emergency grid, defend a live broadcast, and reach the extraction gate. Play alone or host a crew with up to 16 connected players.

## Start the game

Use Node.js 22.12 or newer, npm, and a desktop browser with WebGL 2. Play with a keyboard and mouse or use the on-screen touch controls.

```sh
cd /workspace/aftershift
npm ci
npm run dev
```

Open **http://localhost:3000** on the computer running those commands. The development server proxies WebSockets to the game server on port 3001. If you copied the project to another computer, run the commands from the copied directory.

For a single production process serving both the browser build and WebSocket connections:

```sh
npm ci
npm test
npm run build
PORT=3000 npm start
```

For multiplayer, every player opens the same server address. From **Multiplayer**, enter a name, choose a jacket color, and create or join a room. A public room appears in that server's room browser. A private room can be joined with its six-character code. The pause menu has the code and crew list. When sharing the game beyond a local network, serve it behind HTTPS and forward WebSocket upgrades for `/multiplayer`.

## Play

In a new solo Survival run, answer Dispatch from the safehouse. Search the nearby supply case, then follow the direction and distance under the objective. Press **J** for recovered radio recordings. Blue squares on the city map mark six walk-in shops with supplies. Open the map to find the Old Market, Relay Works, and Glass District transmitters. Approach a transmitter and interact to recover its recording. Use the concrete steps to reach the raised Relay Works transmitter. In the Survival campaign, the last recording unlocks three expeditions. Recover the Ash Row breaker and install it at the substation. Open the South Estates intake and divert the Floodway outlet. Find the freight seal in Hillcrest and open the transmitter cage. The map marks the next stop for each expedition, and the field journal lists your progress.

Once the grid is up, tune the two receivers. At the perimeter mast, gather supplies and start the final broadcast. Stay within 18 meters for 55 seconds while creatures approach. You can fall back and return to resume the signal. The gate unlocks after the transmission. Three optional supply caches appear on the map after the first relay.

Creative, Extreme Survival, and Chaos use the short relay extraction route. Existing completed saves can keep exploring, and **Start the new campaign** lets you begin a fresh Survival run.

Walk into the ground floor of any playable building. Look for rations in pantries, dressings in clinics, and electrical parts in workshops. Search the six shops or check vending machines, utility cabinets, and emergency lockers in the outer districts.

Rare supply drops can arrive at dawn after the second night. Look for a gold diamond on the map and follow the beacon. The first survivor to reach the crate after it lands gets a trauma kit, an impact vest, and three power cells. Use the trauma kit and vest from the inventory. The vest absorbs up to 45 points of creature damage.

Midnight selects one of three shifts. **The Blackout** shuts off streetlights and brings out more creatures. **The Flood** submerges the streets, slows vehicles and cools swimmers. **The Portal Storm** opens three linked rifts. The Watcher freezes while observed. The Runner can outrun a walking survivor. Use terrain, crouching, vehicles, and shelters to manage the threat.

**Choose game mode** opens the solo presets. **New room mode** sets the preset for a new multiplayer room.

| Mode | Rules |
| --- | --- |
| Survival | Standard scarcity, 95 seconds from solo check-in to the first shift, and 140-second days thereafter |
| Creative | Construction and crafting without material costs, with survival damage disabled |
| Extreme Survival | A shorter day, stronger creature attacks, faster needs depletion, and limited loot |
| Chaos | Midnight arrives in 60 seconds |

Solo autosaves to the current browser and origin. **Continue Solo** resumes the run. Multiplayer rooms live on the server and expire after ten minutes without players. A server restart clears multiplayer rooms.

Press **5** for a wall, **6** for a foundation, **7** for a gate, or **8** for a shelter. Look at the ground and click or press **E** when the outline is green. Foundations level themselves on moderate slopes. Pieces snap to nearby edges. **R** rotates, **G** toggles snapping, and **Z** undoes your latest placement within reach and refunds its materials. **X** salvages a piece you own. Press **Esc** to leave build mode. On touchscreens the build toolbar has rotate, snap, and undo buttons. Use **E** outside build mode to open or close gates.

### Default controls

| Input | Action |
| --- | --- |
| WASD, mouse | Move, look or steer |
| Space, Shift, Ctrl | Jump or swim up, sprint, crouch or brake |
| E, F, L, R | Interact or place a structure, enter or exit a vehicle, flashlight, repair or rotate |
| 1–8 | Torch, medkit, ration, water, wall, foundation, gate, shelter |
| G, Z | Toggle build snapping, undo last placement |
| Left click or X | Melee strike. X salvages in build mode. |
| Tab, B, M, J | Inventory and crafting, construction, map, field journal |
| V, T, Esc | Toggle camera view, crew chat, pause |

Rebind keyboard inputs under **Controls**. If pointer lock is unavailable, drag the game view to look and use **X** for melee. Auto graphics adapts to the browser. Use High on capable GPUs for ambient occlusion, subtle bloom, finer shadows, and smoothing. Low retains surface textures with lighter shaders, shorter draw distance, and simpler meshes for scenery viewed from farther away.

## Put it on a website

Use the Website kit for static solo play or host the full project with Node.js for multiplayer. Setup and iframe instructions are in `WEBSITE.md`.

## Test

```sh
npm test
npm run build
```

The test suite exercises the shared simulation and starts a temporary WebSocket server to verify real connections and room capacity.

## Source

- `src/world.js` defines the district, collision geometry, shift rules, and item catalog.
- `src/simulation.js` runs the fixed-step gameplay logic in solo and on the multiplayer server.
- `src/render.js`, `src/streetscape.js`, and `src/shops.js` build and animate the original Three.js environment.
- `src/main.js`, `src/ui.js`, `src/style.css`, and `src/audio.js` implement the browser experience.
- `server/index.js` serves the production build, manages rooms, and owns multiplayer state.

The menu artwork and illustrated hotbar icons were generated for this game. The city meshes, facade textures, and synthesized sound effects are generated in the project. Polished surfaces use CC0 scans and HDR photography from Poly Haven. Attribution is included under `public/materials/`, `public/models/`, and `public/lighting/`. Barlow Condensed, DM Sans, and IBM Plex Mono are bundled with their Open Font License texts under `public/fonts/`.
