# Teppan Chaos: Design and Implementation Plan

Target: `/home/user/teppan-chaos/`. The project folder is empty right now. The npm registry has `three@0.187.0`.

**Vendoring note (checked):** in three r0.187, `build/three.module.js` does `import ... from './three.core.js'`. You must copy **both** `three.module.js` and `three.core.js` into `/vendor`.

---

## 0. Summary of key decisions

| Topic | Decision |
|---|---|
| Fantasy | A cartoon restaurant with one long, shared, steel teppan counter. Up to **4 chefs** stand on the near side. **10 customer seats**: 6 along the far side and 2 at each end. |
| Camera | Fixed perspective camera looking down at about 50° from behind the chefs. **Landscape** shows the whole table. **Portrait** frames your own station (about 9 units wide) and pans sideways. |
| Interaction | **Tap = do the next step** for whatever you tap: chop, flip, stir or crack a grill item; send a finished item to a plate; serve a plate to the best-matching customer. **Drag = manual move / throw**. Dropping an item on a customer throws it; dropping a plate on a customer serves it. The whole game works with taps alone, so touch is first-class. |
| Trolling | 6 troll actions: Food Toss, Mouth-Catch Trick, Spatula Smack, Sauce Squirt, Onion Volcano, Spin Serve. Plus one chef-on-chef prank (toss at a chef = daze). Customer personalities react differently. Trolls feed a team **Chaos Meter**, which triggers **CHAOS FEVER** (tips x2). Walkouts lower **Reputation**. Reputation at 0.5 or below = shut down early. |
| Multiplayer (Phase 2) | **Co-op shared restaurant** for up to 4 chefs, with personal scores and awards (friendly rivalry: serve first and you get the money). Bots fill empty slots. The server is **authoritative** and runs the *same* sim modules as the client. |
| Architecture | The `js/sim/` folder is pure, isomorphic, deterministic JS: no DOM, no three.js, seeded RNG, fixed 30 Hz step. It runs unchanged in the browser (LocalNet) and in Node (server, tests). Every change to the game state goes through serializable **actions**. Bots emit the same actions. |
| Rendering | three.js with WebGL, `MeshLambertMaterial` with flat shading, shared geometries and a cached material per colour, instanced particles. The UI is an **HTML overlay** (HUD, speech bubbles, menus). Icons are **inline SVG generated in code** (no emoji, which headless Linux may not have). |
| Audio | Web Audio only: a synth library for SFX, a step-sequencer music engine with intensity layers, gibberish "voice" bloops, and a noise-based sizzle loop. Master/music/SFX buses, plus mute and volume. |
| Persistence | A `ProfileStore` interface. Phase 1 uses `LocalProfileStore` (localStorage). Phase 3 uses `RemoteProfileStore` (HTTP API). |
| Deploy | Plain static folder with relative paths, an importmap and no build step. Upload it to e.g. `damiancraft.com/teppan-chaos/`. |

---

## 1. Game design

### 1.1 Layout and coordinates (world units, Y up)

- **Teppan steel surface:** x in [-8, 8], z in [-2.2, 2.2], y = 0.9 (the top of the counter).
  - A wood rim 0.5 wide goes around it.
  - A floor, a back wall and side walls make the room. Warm paper-lantern spheres (emissive) hang at the sides, not above the grill, so they don't block the camera.
- **Chef stations** `s = 0..3`, centred at `stationX = [-6, -2, 2, 6]`. Chefs stand at z = +3.0, facing -z.
- **Grill slots per station:** 3 columns x 2 rows = 6 slots.
  - Columns are at x = stationX + {-1.2, 0, +1.2}.
  - Rows are at z = -0.9 and z = +0.3.
  - Each slot is a 1.1 x 1.1 square with a subtle darker outline decal.
- **Plates per station:** 2 plates at z = +1.6, x = stationX + {-0.9, +0.3}.
- **Trash per station:** a small bin at x = stationX + 1.5, z = +1.7. Draw it as a dark cylinder with a lid.
- **Seats** (index, x, z, facing):
  - Seats 0–5 sit on the far side at z = -3.4, x = -7.5, -4.5, -1.5, 1.5, 4.5, 7.5. They face +z.
  - Seats 6–7 sit at the left end, x = -9.3, z = -1.4 / +0.6. They face +x.
  - Seats 8–9 sit at the right end, x = +9.3, z = -1.4 / +0.6. They face -x.
  - Each seat has a stool (a cylinder) and a small counter spot where its plate goes.
- **Unused stations** (fewer than 4 chefs) are drawn with a "CLOSED" sign and a cold, darker steel tint. All 10 seats are still used.

### 1.2 Camera

- `CameraRig.fit(aspect)`:
  - **Landscape (aspect ≥ 1.1):** fov 38. Fit the box x [-10.2, 10.2], z [-4.6, 3.6] with the camera at elevation angle 52°, looking at (0, 0.9, -0.5). Compute the distance so the box fits horizontally and vertically, using the viewport area above the HUD bar (pass an HUD inset in pixels).
  - **Portrait (aspect < 1.1):** fov 50, elevation 62°. The framed width is 9.5 units, centred on `camX`. `camX` defaults to your station's x and is clamped to [-5.5, 5.5].
    - Pan by dragging one finger on empty space (not on an item), or with the HUD arrow buttons.
    - While you drag an item within 40 px of a screen edge, auto-pan at 8 units/s.
- Off-screen customers (portrait only) show a small edge indicator with their dish icon and patience ring. Tapping it pans the camera there.
- **Camera shake:** `rig.shake(amp, dur)` for smacks, volcano and fever. Respect `settings.reduceMotion`.

### 1.3 Ingredients (8) and their step pipelines

Each ingredient has an ordered list of steps.

- **Action steps** (`chop` xN, `flip`, `stir`, `crack`) happen when a chef taps the item.
- **Cook steps** advance automatically while the item sits in a grill slot.
- Items with a pending `chop` or `crack` don't cook until that step is done.

| key | look (raw → cooked) | steps | total cook |
|---|---|---|---|
| shrimp | orange-pink torus arc → coral | cook 4 → **flip** → cook 3 | 7 s |
| steak | red-brown slab → seared brown with grill lines; 4 cubes when chopped | **chop x3** → cook 5 → **flip** → cook 4 | 9 s |
| chicken | pale beige slab → golden | **chop x3** → cook 5 → **flip** → cook 5 | 10 s |
| veggies | green/orange cones and spheres | **chop x2** → cook 4 → **stir** → cook 2 | 6 s |
| onion | stacked white torus rings (volcano shape!) | **chop x2** → cook 5 | 5 s |
| rice | white hemisphere cluster | cook 3 → **stir** → cook 3 | 6 s |
| egg | white egg sphere → flat white disc with yellow yolk | **crack** → cook 3 | 3 s |
| noodles | bundle of yellow thin cylinders | cook 3 → **stir** → cook 3 | 6 s |

**Done/quality windows** (time since the final cook step completed, while the item stays on the grill):

- 0–3 s = `perfect` (a sparkle effect plays)
- 3–7 s = `ok`
- 7–12 s = `overcooked` (the colour darkens)
- more than 12 s = `burnt` (black, smoke)

**Waiting on flip/stir:** once a cook step finishes and the next step is flip or stir, a "!" icon bounces over the item.

- After waiting 4 s, the item gets the `overcookedFlag`.
- After 8 s, it becomes `burnt`.

**Off the grill:** items on a plate or in flight stop cooking. Their quality freezes at the moment they left the grill.

**Visuals:** each item's colour lerps raw → cooked → burnt based on cook progress and quality.

### 1.4 Recipes (7)

Dishes are assembled on **plates**. A plate holds up to 3 items. When the plate's contents exactly match a recipe's multiset, it shows the dish icon and is "ready".

| key | name | components | price | available |
|---|---|---|---|---|
| sizzle_shrimp | Sizzle Shrimp | shrimp, shrimp | $12 | all day |
| egg_rice | Egg Fried Rice | rice, egg | $10 | all day |
| yaki_noodles | Yaki Noodles | noodles, veggies | $12 | all day |
| chicken_teppan | Chicken Teppan | chicken, veggies | $16 | all day |
| fire_steak | Fire Steak | steak, onion | $20 | all day |
| volcano_rice | Volcano Rice | rice, onion, egg | $15 | from 18:30 |
| surf_turf | Surf & Turf | steak, shrimp | $24 | from 19:30 |

**Dish quality** is the worst quality among its items:

- perfect x1.25
- ok x1.0
- overcooked x0.6
- burnt x0: the customer refuses it, mood -30, reputation -0.1.

**Wrong dish** (a mismatched plate, or a "mystery mess" of unmatched contents): the customer is confused, mood -20. They don't eat it; the plate is returned to the trash. Fans still find it funny: +5 show, mood -5.

### 1.5 Day timeline (6.5 minutes of real time)

- `DAY_LENGTH = 390` sim-seconds. The game clock maps 17:00 → 23:30 (1 game hour = 60 s).
- Before the day: a 3 s "DOORS OPEN!" intro. It doesn't count toward the day.

| clock | phase | arrivals/min (base, 1 chef) | notes |
|---|---|---|---|
| 17:00–18:00 | warm-up | 2.0 | |
| 18:00–19:30 | **DINNER RUSH** | 4.0 | banner + music layer up; patience x0.85 |
| 19:30–20:30 | steady | 2.6 | |
| 20:30–21:30 | **LATE RUSH** | 3.6 | |
| 21:30–22:45 | wind-down | 2.0 | |
| 22:45 | **LAST CALL** | 0 | no new arrivals; banner |
| 23:30 | **CLOSING** | – | customers still waiting leave neutrally (no reputation loss); customers who are eating finish instantly and pay |

- **Effective arrival rate** = base x (0.55 + 0.45 x numChefs) x (0.7 + 0.1 x rep). Arrivals are capped by free seats.
- 20% of arrivals are pairs, if two adjacent seats are free.
- Arrivals use a Poisson-like accumulator driven by the seeded RNG.

### 1.6 Customers

**Lifecycle states:** `walkIn` (1.5 s) → `think` (1.5 s) → `waiting` (order bubble + patience ring) → `eating` (6 s) → `leaving` (1.5 s).

Other states:

- `stormOff`: angry walkout.
- `asleep`: Napper only.
- `reacting` is an overlay with `{kind, t}`. It is not a separate state.

**Seat assignment:** pick a random free seat, weighted toward seats near active stations.

**Mood** runs 0–100. While waiting, mood drains at (start mood / patience) per second. Reaching 0 means leaving unhappy:

- by patience → walkout, reputation -0.2
- by a troll → storm-off, reputation -0.3, chaos +5

**Order choice:** weighted by personality from the recipes currently available.

**Personalities (7)** (patience in s; start mood; tip multiplier; look):

| type | patience | mood | tipMult | look / behaviour |
|---|---|---|---|---|
| Regular | 60 | 60 | 1.0 | plain shirt in a random colour |
| Grump | 45 | 45 | 0.6 | grey, thick box eyebrows; **serve perfect within 20 s = "Impressed!" tip x3** |
| Fan | 70 | 70 | 1.3 | headband, raises arms; *wants* chaos |
| Kid | 40 | 65 | 0.5 (parent pays show bonus x1.5) | small body, propeller cap; loves mess |
| Critic | 55 | 50 | 0 | beret + monocle (torus), notepad. On leaving: **reputation +0.6** if perfect and never trolled; **-0.6** if trolled or angry |
| Influencer | 50 | 55 | 0.8 | holds a phone with a glowing screen. Each troll on them counts **x2 chaos**. On leaving: rep +0.3 if mood > 60, else -0.3 ("bad post") |
| Napper | 65 | 55 | 1.0 | necktie, droopy eyes. Falls **asleep** when patience < 40%: patience freezes but mood drains x2. A **Smack wakes him** ("I'm up!"), restores patience to 70%, +5 mood. The useful troll! |

**Order weights** (otherwise uniform over available recipes):

- Kid: egg_rice x3, sizzle_shrimp x2
- Critic: fire_steak / surf_turf x3
- Fan: volcano_rice x3

**Spawn mix** by time of day: Regular 30, Grump 12, Fan 15, Kid 12, Critic 8, Influencer 10, Napper 13.

**Serving and paying.** On a correct serve, eating starts. When eating ends, the customer pays:

- `sale = price x qualityMult`
- `tip = round(price x (mood/100) x 0.5 x tipMult + showPts x 0.4 x showMult)`
  - showMult: Kid 1.5, Fan 1.5, Influencer 1.2, others 1.0, Critic 0
  - during Fever: tip x2
- Mood on serve: +25 (perfect +35).
- The sale and base tip go to the serving chef.
- The show portion is split by each chef's contribution in `customer.show[chefId]`.

**Customer voice:** each customer has `voice = {pitch: 140–420 Hz by type (kids highest, grumps lowest), speed}`.

### 1.7 Troll actions

Every troll action:

- adds chaos
- increments the **combo** (another troll within 4 s → combo +1, max x5; the combo multiplies showPts and chaos)
- applies a per-personality effect: `{mood, show}` deltas

Effects table:

| action | how | cooldown | chaos | Regular | Grump | Fan | Kid | Critic | Influencer | Napper |
|---|---|---|---|---|---|---|---|---|---|---|
| **Food Toss** (any item/plate dropped on a customer) | drag item → customer | none (uses up the item) | 8 | -15 / +5 | -35 / 0 | +10 / +15 | +12 / +15 | -40 / 0 | -5 / +15 | -15 / +5 (wakes) |
| **Mouth Catch** (toss a *done* shrimp; rolls a catch chance) | same gesture with a done shrimp | – | 10 | 40%: +15/+15 | 10%: +5/+5 | 80%: +30/+25 | 50%: +20/+20 | 20%: 0/+5 | 60%: +20/+20 | 40%: +15/+15 |
| **Spatula Smack** (target seat within reach: \|seat.x - stationX\| ≤ 4; end seats reachable from stations 0/3 only) | Q / button → tap customer | 3 s | 10 | -25 / +5 | -40 / 0 | +5 / +10 ("Again!") | **gentle hat-boop**: +10 / +10 | -45 / 0 | -10 / +15 | wakes: +5 / +5 |
| **Sauce Squirt** (any seat; sauce arc) | W / button → tap customer | 5 s | 6 | -10 / +5 | -25 / 0 | +10 / +10 | +15 / +15 | -30 / 0 | 0 / +10 | -10 / +5 (wakes) |
| **Onion Volcano** (needs a *chopped* onion on your grill; flame column 2.5 s) | E / button → tap the onion (auto-targets if exactly one) | 20 s | 20 | +10 / +10 | -10 / 0 | +25 / +25 | +20 / +20 | 0 / 0 | +15 / +20 | wakes: 0 / +5 |
| **Spin Serve** (armed; your next serve does a 1.2 s fake-out spin before landing) | R / button toggles armed | 8 s after use | 6 | +5 / +5 | -15 / 0 | +15 / +15 | +15 / +10 | -10 / 0 | +10 / +10 | +5 / +5 |
| **Chef Prank** (toss an item at another chef: they're dazed for 1.2 s and can't act) | drag item → chef | – | 5 | – | – | – | – | – | – | – |

How to read and apply the table:

- Each cell is `moodDelta / showPts`.
- **Volcano** affects every customer within 5 units of the onion, with the table's values x0.5 beyond 3 units.
  - It also turns the onion straight to `done` (perfect).
  - It advances cook progress by 2 s on items in adjacent slots.
  - The flame colour comes from the chef's `flame` cosmetic.
- **Burnt item toss** ("Charcoal Surprise") doubles the toss effect.
- A **raw egg toss** gives a yellow splat decal on the customer for 5 s.
- **Fever modifier:** during Fever every troll's mood delta gets +10 (so even grumps grumble less), and showPts x1.5.
- A troll that drives mood to ≤ 0 triggers a storm-off. That chef's `walkoutsCaused` goes up by 1.

### 1.8 Chaos meter, Fever and Reputation

**Chaos meter:**

- `chaos.value` runs 0–100 and is team-shared.
- If 5 s pass with no troll, it decays at 3 per second.
- At 100: **CHAOS FEVER** for 15 s.
  - Tips x2 and showPts x1.5.
  - The grill gets red-orange emissive pulsing and the music switches to the fever layer.
  - Afterwards the meter resets to 0 and goes on a 10 s lockout.

**Reputation:**

- `rep` runs 0–5 stars and starts at 3.0.
- Changes:
  - +0.05 per perfect serve
  - +0.02 per ok serve
  - -0.2 per patience walkout
  - -0.3 per storm-off
  - -0.1 per burnt serve
  - critic and influencer effects as described above
- `rep ≤ 0.5` → **SHUT DOWN**. The day ends immediately with a red stamp on the summary, and coins earned are x0.5.

### 1.9 Scoring, coins, awards

Personal take = sales + tips + show bonus.

**Awards** at day end (each +20 coins):

- *Iron Spatula*: most dishes served
- *Chaos Lord*: most troll points
- *Tip Magnet*: most tips
- *Perfectionist*: highest perfect %
- *Zero Walkouts*: team award

**Coins earned** = `floor(personalTake / 4) + 10 x floor(rep) + 20 x awards`, then x0.5 if shut down.

A typical good solo day is about $500, which gives roughly 150–200 coins.

### 1.10 End-of-day summary screen

- A "CLOSED" sign animation, then a scoreboard table with one row per chef:
  - avatar hat icon
  - dishes served
  - perfect
  - burnt
  - trolls
  - best combo
  - catches
  - walkouts caused
  - sales / tips / show
- Below that:
  - Team stats: customers served/total, walkouts, fevers, final reputation stars.
  - Award badges.
  - **"+N coins"** counting up with a cash SFX and the day-end jingle.
- Buttons: **Next Day** (same setup), **Shop**, **Main Menu**.

### 1.11 Shop (cosmetic only)

Equip slots: `hat`, `spatula`, `apron`, `flame`. Items marked "default" are owned from the start.

| id | name | slot | price |
|---|---|---|---|
| hat_toque | Classic Toque | hat | default |
| hat_tall | Skyscraper Toque | hat | 150 |
| hat_headband | Sweat Band | hat | 120 |
| hat_bandana | Pirate Bandana | hat | 200 |
| hat_cone | Traffic Cone | hat | 250 |
| hat_propeller | Propeller Cap | hat | 300 |
| hat_viking | Horned Helmet | hat | 450 |
| hat_crown | Golden Crown | hat | 900 |
| hat_volcano | Volcano Hat (emissive flame tip) | hat | 1200 |
| spat_steel | Steel Spatula | spatula | default |
| spat_wood | Wooden Spatula | spatula | 100 |
| spat_fish | Fish Spatula | spatula | 500 |
| spat_neon | Neon Spatula (emissive) | spatula | 350 |
| spat_gold | Gold Spatula | spatula | 800 |
| apron_white | White Apron | apron | default |
| apron_red / apron_blue | Red / Blue Apron | apron | 80 each |
| apron_stripes | Striped Apron | apron | 200 |
| apron_galaxy | Galaxy Apron | apron | 600 |
| flame_orange | Classic Flame | flame | default |
| flame_blue / flame_green | Blue / Green Flame | flame | 300 each |
| flame_rainbow | Rainbow Flame | flame | 1000 |

- The shop shows a rotating 3D preview of your chef: a second small three.js scene, or the main renderer drawn into a preview viewport.
- Each item has a buy/equip button. "Not enough coins" shakes the button.

### 1.12 Controls

**Desktop:**

- `1`–`8` or a click on an HUD ingredient button: place that ingredient in your first free grill slot. If the grill is full, the slot outline flashes red and an error blip plays.
- Click an item on the grill = **next step**:
  - chop (a pending chop needs N clicks)
  - flip / stir / crack
  - if done or burnt: auto-plate (into the plate whose partial contents best fit a waiting order; otherwise the first plate with room)
- Click a plate = auto-serve to the waiting customer whose order matches; ties go to the lowest patience. With no match, the plate shakes.
- Drag (mouse down, then move more than 8 px):
  - carry an item → drop on a grill slot (move), plate (add), trash (discard), customer (**toss**) or chef (**prank**)
  - carry a plate → drop on a customer (**serve**; or a wrong-dish serve) or the trash (clear)
  - release anywhere else: it returns to where it was
- `Q` Smack, `W` Squirt, `E` Volcano, `R` Spin toggle.
  - After Q/W/E, valid targets glow. Click one; `Esc` or right-click cancels.
  - E auto-fires if you have exactly one chopped onion.
- `Esc` / `P` pause, `M` mute.
- Hover highlights the pickable thing under the cursor (emissive tint).

**Touch:**

- Tap = click; drag = drag.
- **Long-press 300 ms** on an item/plate lifts it so you can carry it without moving first (precision), with a 15 ms haptic.
- Ability buttons: tap to arm, tap a target, tap the button again to cancel.
- Portrait: pan the camera by dragging empty space, with edge auto-pan while carrying.
- `touch-action: none` on the canvas; viewport meta with `user-scalable=no`; block double-tap zoom and `contextmenu`.

**Picking (critical for phones):**

- Picking is not exact raycasting. Project every pickable anchor (items, plates, trash, customers' heads, chefs) to screen space. Pick the nearest within **max(44 px, 0.6 x projected slot size)**, with a priority order:
  1. what is being dragged onto: drop targets
  2. items
  3. plates
  4. customers
- Grill slots as drop targets use a ray–plane intersection with the y = 0.9 plane, then the nearest slot centre.

### 1.13 HUD layout (HTML)

- **Top bar:** clock (19:24) with a phase label (RUSH!), reputation stars (5 SVG stars, partial fill), money ("$342", your personal take), **chaos meter** (horizontal bar with combo text "x3"), pause button.
- **Bottom:**
  - **Ingredient bar**: 8 buttons with an SVG icon and a key hint. Landscape: one row at the bottom. Portrait: a 4x2 grid.
  - **Ability buttons**: Smack, Squirt, Volcano, Spin, each with a conic-gradient cooldown ring. Landscape: a vertical stack on the right edge. Portrait: a row above the ingredient grid.
- **World-anchored HTML:** speech bubbles above customers showing the dish icon, a small row of component icons, and a patience ring. They show reaction text ("LOL!", "HEY!", "!!@#", "Zzz", "WOW") for 1.2 s. Item step badges ("!" flip/stir, chop count dots, perfect sparkle) are better done as small three.js sprites or meshes to avoid DOM churn. Use DOM only for customer bubbles (max 10).
- **Toasts** (centre, stacked, auto-fade): "+$14 TIP", "COMBO x4!", "CHAOS FEVER!", "STORMED OFF -0.3★", "PERFECT!".
- All sizes in `clamp()`/`vmin`, with `env(safe-area-inset-*)` padding. Minimum touch target 48 px.

---

## 2. Multiplayer design (Phase 2/3). Phase 1 must stay compatible with this

### 2.1 Mode

- Co-op shared restaurant with 1–4 human chefs, bots filling the rest. Personal scores and awards.
- The sim already supports up to 4 chefs and all targeting rules, including chef pranks. The only difference online is *where* the sim runs.

### 2.2 Topology

- **Server-authoritative.** `server/server.js` (Node 22, `ws` package) imports `../js/sim/*.js`, `../js/bots/*.js` and `../js/config.js` directly as ES modules. The sim must have zero browser dependencies.
- Rooms run the sim at a 30 Hz fixed step (`setInterval` at 33 ms, with an accumulator).
- **Snapshots** go out at 10 Hz (full state JSON first; delta compression later). **Events** are sent with every snapshot (all events since the last one, stamped with their tick).
- The client in online mode (`WsNet`):
  1. sends actions `{seq, a}`
  2. renders the latest snapshot, extrapolating timers locally between snapshots (item `t`, customer `t`, projectile `t` advance by realDt), so 10 Hz looks smooth
  3. plays immediate local "pre-feedback" for its own actions (chop SFX, spatula swing) before the ack, without changing state
- Latency of 50–150 ms is fine for this game. No rollback or prediction of authoritative state.

### 2.3 Protocol (JSON over one WebSocket at path `/ws`)

Client to server:

```
hello  {v:1, name, cosmetics, token?}
quick  {}                      -> matchmake into an open public room
create {priv:bool}  join {code}
ready  {on}  start {}          (host only; quick rooms autostart 20 s after first player or when 4 ready)
act    {seq, a:Action}         emote {k}   leave {}   ping {t}
```

Server to client:

```
welcome {pid}
room    {code, host, slots:[{chef, name, isBot, cosmetics, ready}], status:'lobby'|'playing'}
start   {seed, chefId, state}
snap    {tick, s}
ev      {tick, list}            ack {seq, ok, err?}
end     {summary, coins?}
pong    {t}                     error {msg}
```

### 2.4 Rules

- The server overwrites `action.chef` with the socket's chef.
- It validates with the sim's own `validateAction` and rate-limits to 20 actions/s.
- **Disconnects:** a bot (`Pro`) takes over that chef. The player can rejoin with the room code plus their reconnect token within 60 s.
- Empty slots at start are filled with bots.
- **Static vs Node hosting:**
  - The Node app serves the client folder too, so WS is same-origin.
  - If the static game lives elsewhere, `js/config.js` exports `SERVER_URL` (default `null`, meaning auto: try `wss://${location.host}/ws` only when the user presses Multiplayer, with a 3 s timeout).
  - On failure: "Kitchen servers are offline – play solo with bots!" and the solo flow.
- **Infomaniak:**
  - Node app with `server/package.json` → `"start": "node server.js"`.
  - Listen on `process.env.PORT || 8080`.
  - No native modules: use `crypto.scrypt` instead of bcrypt, and a JSON-file store.

### 2.5 Phase 3 accounts

**HTTP JSON endpoints** on the same Node server:

- `POST /api/register {username, password}`
- `POST /api/login` → `{token}`
- `POST /api/logout`
- `GET /api/profile`
- `POST /api/shop/buy {itemId}`
- `POST /api/shop/equip {slot, itemId}`
- `GET /api/leaderboard?board=bestDay|totalEarnings`

**Security and storage:**

- Usernames: 3–16 characters, `[a-z0-9_]`.
- Passwords: `crypto.scrypt(pw, salt16, 64, {N:16384, r:8, p:1})` with `timingSafeEqual`.
- Tokens: 32 random bytes. Only the sha256 of each token is stored.
- Login: max 5 attempts per IP per minute.
- `server/store.js` is a JSON-file store: atomic write (tmp + rename), debounced 2 s, one file per collection (`users.json`, `sessions.json`). It sits behind an interface so it can later be swapped for `node:sqlite`.

**Coins:**

- Coins are awarded server-side only for server-simulated days.
- On first login, offer a one-time import of the local guest profile, with coins capped at 2000 and cosmetics owned kept.
- Offline solo continues to award coins into the local profile only.

### 2.6 Phase-1 compatibility obligations

The builder must honour these:

1. The sim is pure (state, dt) → events, deterministic, and doesn't touch `Math.random`, `Date`, DOM or three.
2. All mutations go through `applyAction(state, action)`. Input code never mutates state.
3. Bots produce actions through the same `net.sendAction`.
4. Render, audio and UI only *read* state and *consume* events.
5. The profile goes through the `ProfileStore` interface (async methods).
6. `Net` is an interface, with `LocalNet` used in Phase 1 and a `WsNet` stub file present.

---

## 3. Technical architecture

### 3.1 File tree

```
teppan-chaos/
  index.html              # importmap {"three":"./vendor/three.module.js"}, canvas, #ui root, boot <script type=module src=js/main.js>
  css/style.css
  vendor/three.module.js  vendor/three.core.js  vendor/LICENSE-three.txt
  js/
    main.js               # boot: parse URL params, create profile store, audio, renderer, input, UI; screen state machine; RAF loop
    config.js             # ALL tunables + data: ING, RECIPES, PERSONALITIES, TROLLS, TIMELINE, SEATS, STATIONS, SHOP, BOT_LEVELS, SERVER_URL
    params.js             # URL param parsing (?debug, ?seed, ?speed ...)
    sim/                  # ISOMORPHIC – no DOM, no three
      rng.js              # mulberry32: rngNext(state.rng) -> [0,1); helpers randInt, pick, weighted
      state.js            # createState({seed, chefs:[{name,isBot,botLevel,cosmetics}], dayLength}); getters (byId maps rebuilt lazily)
      sim.js              # step(state, dt): advances timeline/customers/cooking/projectiles/chaos; returns events[]; applyAction(); validateAction()
      cooking.js          # item creation, step pipeline, quality, plates & recipe matching
      customers.js        # spawning, seat choice, mood/patience, eating/paying, leaving
      trolls.js           # troll actions, projectile resolution, reactions table application, combo, fever
      scoring.js          # pay/tip/show split, awards, summary(state), coinsFor(summary, chefId)
      timeline.js         # clock mapping, phase, arrival rate
      events.js           # EV constants
    bots/
      bot.js              # class BotBrain {constructor(chefId, level, seed); think(state) -> Action[]}
    net/
      net.js              # JSDoc interface + createNet(mode)
      localNet.js         # owns state; runs bots + sim; queues actions
      wsNet.js            # Phase 2 stub (throws 'offline' in connect())
    profile/
      profileStore.js     # interface + defaultProfile() + migrate()
      localProfile.js     # localStorage 'teppanChaos.profile.v1'
      remoteProfile.js    # Phase 3 stub
    render/
      renderer.js         # WebGLRenderer setup, adaptive pixel ratio, resize, render(state, alpha)
      scene.js            # static restaurant: floor, walls, counter, grill, lanterns, stools, trash bins, station signs
      models.js           # procedural factories: makeChef(cos), makeCustomer(type, seedColor), makeIngredient(ing), makePlate(), makeHat(id), makeSpatula(id)...
      materials.js        # palette + cached Lambert materials (flatShading), shared geometries
      sync.js             # reconcile state -> meshes (Map id->obj), positions from loc, colour lerps, animations
      fx.js               # InstancedMesh particle pool (smoke, sparks, sauce, splat, coins, flame), decals
      cameraRig.js        # fit(), pan, shake, project(worldPos)->screen
      anim.js             # tiny tween helpers (squash/stretch, bob, arc)
    input/
      input.js            # pointer events -> gestures (tap, longpress, dragStart/Move/End), keyboard -> commands
      picking.js          # screen-space nearest picking + ray-plane for slots
      controller.js       # gestures/commands -> Actions for local chef (incl. auto-plate/auto-serve resolution helpers from sim)
    ui/
      dom.js  icons.js    # h() helper; SVG icon generator per ingredient/dish/ability/star
      hud.js              # top/bottom bars, cooldown rings, chaos meter, toasts
      bubbles.js          # customer speech bubbles & offscreen indicators
      screens.js          # title, setup, pause, summary, shop, settings, stats, howto
    audio/
      audio.js            # AudioEngine: ctx, buses, unlock(), setVolume(), mute; handleEvents(events)
      sfx.js              # synth recipes
      music.js            # sequencer + song data, setIntensity(0..3), playJingle()
      voices.js           # gibberish speech synth
      sizzle.js           # continuous sizzle loop driven by grill load
    debug.js              # window.__game API, FPS/debug panel, error capture
  tools/
    vendor-three.mjs      # copies node_modules/three/build/{three.module.js,three.core.js} + LICENSE into vendor/
    serve.mjs             # zero-dep static server (node:http) for dev/test, port 8080
    sim-day.mjs           # runs a full bot-only day in Node; prints JSON summary; --seed --chefs --runs
  server/                 # Phase 2/3 (create skeleton README only in Phase 1)
    package.json server.js rooms.js store.js auth.js README.md
  package.json            # devDependencies: three@0.187.0; scripts: vendor, serve, simtest
  README.md               # how to run, deploy (upload folder), params, architecture summary
```

All paths in HTML, CSS and JS are **relative**, so the game works in any subfolder. Commit `vendor/` files so deploy is just an upload.

### 3.2 State shape (plain JSON; arrays plus id counters)

```js
state = {
  v: 1, seed, rng: {s},            // uint32
  tick: 0, time: 0,                // sim seconds since doors open (intro excluded)
  dayLength: 390, phase: 'intro'|'open'|'lastCall'|'closed'|'ended', introT: 3,
  shutDown: false, rep: 3.0,
  chaos: {value: 0, idle: 0, fever: 0, lockout: 0, combo: 0, comboT: 0, fevers: 0, bestCombo: 0},
  nextId: 1,
  chefs: [{ id: 0, station: 0, name, isBot, botLevel, cosmetics: {hat, spatula, apron, flame},
            cd: {smack: 0, squirt: 0, volcano: 0, spin: 0}, spinArmed: false, dazed: 0,
            anim: {kind: 'idle', t: 0, x: stationX, target: null},  // render hint
            stats: {sales: 0, tips: 0, show: 0, served: 0, perfect: 0, burnt: 0, wrong: 0, catches: 0,
                    trolls: {toss: 0, catch: 0, smack: 0, squirt: 0, volcano: 0, spin: 0, prank: 0},
                    trollPts: 0, walkoutsCaused: 0, bestCombo: 0} }],
  slots:  [{ id, chef, i, x, z, item: null }],              // 6 per chef
  plates: [{ id, chef, i, x, z, items: [], recipe: null }],  // 2 per chef
  items:  [{ id, chef, ing, step: 0, chops: 0, prog: 0, wait: 0, doneT: 0,
             status: 'raw'|'cooking'|'needsAction'|'done'|'burnt', quality: 'perfect'|'ok'|'overcooked'|'burnt'|null,
             loc: {k: 'slot'|'plate'|'fly', id} }],
  customers: [{ id, seat, type, name, voice: {pitch, speed}, state, t, order, patience, patienceMax,
                mood, show: {/*chefId: pts*/}, trolled: false, servedBy: null, dish: null, quality: null,
                splat: 0, react: null /* {kind, t} */ }],
  seats: [{ i, x, z, face, cust: null }],
  projectiles: [{ id, kind: 'item'|'plate'|'sauce', ref, chef, from: {x, y, z}, to: {k: 'seat'|'chef', i}, t: 0, dur: 0.55, catchRoll: null, spin: false }],
  spawnAcc: 0,
  totals: {arrived: 0, served: 0, walkouts: 0, stormOffs: 0, burntServed: 0},
  actionLog: []   // only when recording (?debug), [tick, action]
}
```

Lookups use a helper `idx(state)` that caches Maps keyed by `state.nextId` / length. Or simply linear-scan: entity counts are small (fewer than 60).

### 3.3 Actions (the only way to mutate)

```js
{t: 'spawn',   chef, ing}                         // place on first free slot
{t: 'tap',     chef, item}                        // next step; done/burnt -> autoplate
{t: 'move',    chef, item, to: {k: 'slot'|'plate'|'trash', id}}
{t: 'tapPlate', chef, plate}                      // auto-serve
{t: 'serve',   chef, plate, seat}                 // explicit (drag); wrong dish allowed
{t: 'toss',    chef, item, to: {k: 'seat'|'chef', i}}   // item or plate id (ref kind inferred)
{t: 'clearPlate', chef, plate}
{t: 'ability', chef, ab: 'smack'|'squirt'|'volcano', target}  // seat index | item id (volcano)
{t: 'spinToggle', chef}
```

- `validateAction(state, a)` → `{ok, err}`. It checks ownership (slot, plate and item belong to the chef), cooldowns, reach, dazed status and phase (no actions after `closed`).
- `applyAction` returns events.
- Invalid actions yield an `{e: 'denied', chef, err}` event, which plays a soft error blip for local chefs only.

### 3.4 Events (consumed by render, audio, UI and the network)

`{e, ...}` with `e` one of:

| group | events |
|---|---|
| cooking | `place`, `chop`, `flip`, `stir`, `crack`, `done`, `perfect`, `burn`, `plateAdd`, `plateReady`, `trash` |
| serving | `serve`, `serveWrong`, `eatStart`, `pay` ({sale, tip, chef, seat}) |
| customers | `arrive`, `order`, `walkout`, `stormOff`, `sleep`, `wake` |
| trolling | `throw` (projectile spawned), `hit` ({seat\|chef, kind, ing}), `catch`, `catchMiss`, `smack`, `squirt`, `volcano`, `spinServe`, `react` ({seat, kind: 'love'\|'laugh'\|'angry'\|'shock'\|'cry'\|'wow'}), `combo` ({n}), `prank` |
| day / meters | `feverStart`, `feverEnd`, `rush` ({on}), `lastCall`, `closed`, `shutdown`, `dayEnd` ({summary}), `repChange` |
| errors | `denied` |

### 3.5 Game loop (main.js)

```
const STEP = 1/30
raf(now):
  realDt = min(0.1, (now - last)/1000)
  if screen === 'day' && !paused:
    acc += realDt * timeScale
    steps = 0
    while (acc >= STEP && steps < 900) {
      net.tick(STEP)   // LocalNet: bots think every 6 ticks -> queue; flush queued actions (applyAction);
                       //           ev = step(state, STEP); collect events
      acc -= STEP; steps++
    }
    events = net.drainEvents()
    audio.handle(events, {fast: timeScale > 4})   // when fast, only play summary/jingle-level events, throttle
    renderSync.consume(events); hud.consume(events)
  render(state, realDt)   // render runs even when paused (idle anims frozen)
```

`__game.fastForward(sec)` runs `net.tick` in a tight loop without rendering. A full day takes well under 1 s.

### 3.6 Bots (`bots/bot.js`)

- `BotBrain(chefId, level, seed)` has its own mulberry32 RNG (seed ^ (chefId+1) x 0x9E3779B1), so the whole LocalNet run is deterministic for a given seed.
- It thinks every 6 ticks (0.2 s) on sim time and keeps a `busyUntil` (reaction delay).

**Levels** (`config.BOT_LEVELS`):

| level | reaction (s) | mistake chance | troll chance per think while a likable target sits | notes |
|---|---|---|---|---|
| Rookie | 0.9–1.4 | 0.12 (forgets flips, picks the wrong plate) | 0.02 | |
| Pro | 0.35–0.6 | 0.02 | 0.01 | only trolls Fan/Kid/Influencer; smacks Nappers |
| Clown | 0.5–0.9 | 0.06 | 0.06 | volcanos whenever possible; mouth catches; pranks humans rarely (0.003) |

**Plan** (priority order, at most one action per think):

1. Any own item `needsAction` or pending chop/crack → `tap`.
2. Any own item `done` → `tap` (auto-plate).
3. Any own plate with a recipe matching a waiting customer → `tapPlate`.
4. Troll opportunity (roll vs chance; pick a target per the level's rules; prefer Fever-building when chaos > 70).
5. Claim the next order: choose the waiting customer with the lowest patience not in `state.botClaims` (a shared map `{custId: chefId}`, written via the `{t: 'claim'}` action, so it's legal state; humans ignore it). Then `spawn` the missing ingredients for that recipe, minus those already on its grill or plates.
6. Stuck plate (wrong contents for 10 s) → `clearPlate`.

Bots use the same `validateAction`. Denied actions are just ignored.

**Autoplay:** `?autoplay` attaches a Pro BotBrain to the human chef too (for the tester).

### 3.7 Rendering details

- **Renderer:**
  - `new WebGLRenderer({antialias: !isMobile, powerPreference: 'high-performance'})`, `outputColorSpace` sRGB.
  - Pixel ratio = `min(devicePixelRatio, isMobile ? 1.5 : 2)`.
  - **Adaptive quality:** if the rolling average frame time is over 22 ms for 2 s, step the pixel ratio down by 0.25 (floor 0.75). If it's under 12 ms for 5 s, step up.
- **Lighting:** `HemisphereLight` (sky #fff3e0, ground #5a3a2a, 1.1) plus one `DirectionalLight`.
  - Shadows only at quality `high` (desktop default): 1024 map, only the chefs, customers and items cast; the counter receives.
  - Mobile/`low`: no shadow maps; use a blob shadow (a transparent dark circle plane) under characters.
- **Materials:** `MeshLambertMaterial({color, flatShading: true})`. Materials are cached per hex. Emissive is used for lanterns, fever grill glow, the neon spatula and flames.
- **Geometries:** low segment counts (spheres 10x8, cylinders 10). Build once in `materials.js` and share.
- **Palette:** use this as base and stay vibrant.

  | element | colour |
  |---|---|
  | steel | #6f7782 |
  | hot steel | #8a5a4a |
  | wood | #b5713c |
  | floor | #3d2b52 |
  | walls | #ffb04a |
  | lanterns | #ff4f5e (emissive) |
  | sauce | #5a2a12 |
  | flame | #ff7a1a / #ffd23f |
  | customer shirts | #3bc9db, #ff6b6b, #845ef7, #51cf66, #fcc419, #ff922b |

- **Characters:**
  - A chef is a body cylinder + apron plane + head sphere + hat group + arm (a box) holding the spatula. Pose clips (swing, chop, flip, throw, smack-lean, dazed spin) are code tweens triggered by events, with the chef sliding in x toward the slot being worked (render-only).
  - A customer is a body + head + eyes (2 black spheres) + mouth (a torus arc whose rotation flips smile/frown by mood) + type accessories.
  - Reactions: bounce, arms up, shake, a red tint for angry, Zzz sprites for the Napper, phone held up for the Influencer.
- **Item positions:** derived from `loc` (slot centre / plate offset / projectile parabola from `t/dur`, peak height 2.5).
  - On flip: a 0.35 s spin-up tween.
  - On chop: the mesh is replaced by N small pieces.
- **FX:** a pooled InstancedMesh of 300 small icosahedra with per-instance colour.
  - Smoke from burning or burnt items.
  - Steam puffs from cooking items, throttled.
  - Splat bursts on hit.
  - Coin burst on pay.
  - Flame column for volcano (stacked scaled particles + a PointLight only on high quality).
  - Sauce arc.
- **Projection:** customer bubble anchors are projected each frame via `cameraRig.project()`. A bubble updates its style transform only if it moved more than 0.5 px.
- **Visibility:** on `visibilitychange` hidden → auto-pause and `audioCtx.suspend()`.

### 3.8 Audio engine

- `AudioEngine` creates the `AudioContext` lazily on the first user gesture (title screen "Tap to start" / any click). It exposes `unlocked`.
- Graph: `sfxBus` + `musicBus` + `voiceBus` → `master` gain → `DynamicsCompressor` → destination.
- Settings saved in the profile: `master` (0–1), `music` (0–1), `sfx` (0–1), `muted`.
- `sfx.js` exports `play(name, opts)` using short-lived oscillators, a shared 2 s white-noise buffer, and biquad filters with envelopes.

**SFX recipes:**

| sound | recipe |
|---|---|
| place | low thump: sine 120→60 Hz, 80 ms |
| chop | noise burst, bandpass 3 kHz, 40 ms, plus a 900 Hz click |
| flip | sine sweep up 300→900 Hz, 120 ms, plus a small whoosh (noise HP sweep) |
| stir | 2 quick filtered noise scrapes |
| crack | 2 clicks plus a high noise blip |
| throw | whoosh (noise bandpass sweep 400→2 kHz, 250 ms) |
| splat | lowpassed noise 300 Hz with a fast pitch-down sine 200→60 Hz |
| smack | square 180 Hz, 30 ms, plus a bright noise crack, plus a "bonk" sine 600→300 Hz |
| squirt | noise with a rapidly modulated bandpass ("pfft") |
| volcano | rumble (sine 50 Hz + LP noise) swelling 1.5 s, then crackling bursts |
| serve / plate ding | triangle 1320 Hz + 1760 Hz bell |
| perfect sparkle | 3-note arpeggio, high triangles |
| cash | 2 square notes (1046, 1568 Hz) plus a short noise "ka" |
| tip | cash + coin jingle (random high sines) |
| denied | 2 low square blips |
| burn alert | quiet descending triangle |
| combo | rising pitch ladder per combo n |
| fever | big riser sweep + crowd cheer |

- `sizzle.js`: a persistent noise source → highpass 2 kHz → bandpass 5 kHz (Q 0.7) → gain. Gain = 0.04 x sqrt(items cooking), smoothed. Random crackle: an amplitude-modulation LFO plus 30 ms pops scheduled at random.
- `voices.js`: `speak(voice, mood, syllables)`. Each syllable is a sawtooth at the voice pitch, with a pitch contour by emotion (happy rises, angry low and growly with vibrato, question rises at the end), through 2 parallel bandpass formants chosen from 5 vowel pairs, at 70–110 ms per syllable.
  - Crowd **cheer** = 5 voices staggered plus a noise swell; **boo/gasp** = low descending voices.
  - Max 4 concurrent voices.
- `music.js`: a lookahead scheduler (`setInterval` 25 ms, schedule 120 ms ahead), 16th-note steps.
  - Instruments: kick (sine 150→45 Hz), snare (noise + 180 Hz triangle), hat (HP noise 8 kHz, 30 ms), bass (saw → lowpass 600 Hz), chord stabs (2 detuned squares, lowpassed), lead pluck (square + fast decay), arp (triangle).
  - **Songs** (pattern data as arrays of note numbers per step, in A minor pentatonic + major-key bridge):
    - `title` ("Lantern Groove", 108 BPM)
    - `service` ("Hot Plate Funk", 124 BPM; 4 intensity layers: 0 = drums + bass, 1 = + chords, 2 (rush) = + lead + extra percussion, 3 (fever) = + arp, tempo x1.1, filter opened)
    - `shop` (title variant, 96 BPM)
    - `jingle` (a one-shot 3 s day-end fanfare, I–IV–V–I)
  - `setIntensity(n)` fades layers in and out on bar boundaries.
  - Chord progression per 4 bars: Am–F–C–G with a bass ostinato. Provide 2 lead melodies (A/B sections, 8 bars each) so it doesn't feel too repetitive.
- `audio.handle(events)` maps events → SFX/voices.
  - Customer voices: `arrive` 2 syllables, `order` 3 syllables, `hit` "ouch" (high, short), `react` by kind.
  - Throttle the same SFX to ≥ 40 ms apart.
  - At timeScale > 4, play nothing except `dayEnd`.
- `M` key and the HUD speaker button toggle mute. The settings screen has 3 sliders.

### 3.9 UI screens (HTML overlay, `ui/screens.js`)

The `screen` state machine:

`boot` → `title` → (`setup` → `day` ⇄ `pause`) → `summary` → `title` | `shop` | `setup`

Also `settings`, `stats` and `howto` (a 3-panel illustrated card: Cook, Serve, Troll), reachable from title and pause.

- **Title:** a big logo in CSS (stacked bold type with a flame gradient), a "Tap to start" unlock, then the menu: Play, Multiplayer (shows the online check, then the fallback message in Phase 1), Shop, Stats, Settings, How to Play. The title background is the 3D restaurant with idle customers and an orbiting camera.
- **Setup:**
  - Number of bot chefs (0–3; default 2).
  - Bot style per slot (Rookie/Pro/Clown; default mix Pro + Clown).
  - Your station (1–4; default 2).
  - Saved to `profile.settings.lastSetup`.

### 3.10 Profile (`ProfileStore` interface, all async)

```js
load(): Promise<Profile>
save(p): Promise<void>
awardDay(summary, chefId): Promise<{coins, profile}>
buy(itemId): Promise<{ok, err?, profile}>
equip(slot, itemId): Promise<{ok, profile}>
```

```js
Profile = { v: 1, id: 'guest-<rand>', name: 'Guest Chef', coins: 0,
  owned: ['hat_toque', 'spat_steel', 'apron_white', 'flame_orange'],
  equipped: {hat: 'hat_toque', spatula: 'spat_steel', apron: 'apron_white', flame: 'flame_orange'},
  stats: {days: 0, shutdowns: 0, totalEarnings: 0, bestDay: 0, dishes: 0, perfect: 0, burnt: 0,
          trolls: {toss: 0, catch: 0, smack: 0, squirt: 0, volcano: 0, spin: 0, prank: 0},
          walkouts: 0, fevers: 0, bestCombo: 0, kidsBooped: 0, nappersWoken: 0, awards: {}},
  settings: {master: 0.8, music: 0.6, sfx: 0.9, muted: false, quality: 'auto', reduceMotion: false, lastSetup: {...}} }
```

- `LocalProfileStore` uses the localStorage key `teppanChaos.profile.v1` with try/catch. If storage is unavailable (private mode), it falls back to memory and shows a small "progress won't save" notice.
- `migrate()` fills in missing fields from `defaultProfile()`.

### 3.11 Mobile performance budget

- Frame targets: 60 fps desktop; ≥ 30 fps on a mid-range 2021 phone.
- Draw calls: ≤ 150.
  - Static scene geometry is merged per material with our own `merge()` / `mergeT()` (`js/render/materials.js`), so no three.js addons are vendored. The restaurant is a handful of meshes: lit surfaces, unlit glow, neon sign, grill top, glow sprites, a swaying lantern, and the first-person ceiling and hood.
  - Character arms are 3 shared `InstancedMesh`es and chef hats are merged into the body mesh.
- Triangles: ≤ 80k on screen.
- Textures (all procedural, generated once at boot, no image files; `js/render/textures.js`):
  - One shared **texture atlas** CanvasTexture: 1024 px on high quality, 512 px on low.
    - Tileable 256-px cells: wood, planks, plaster, fabric, steel, noise, tiles. Each has a 224-px repeat period and a 16-px gutter so mipmaps never bleed.
    - Decals: neon sign halves, menu board, night city, noren, lantern paper, fan, drum, food details.
    - The 12 character face expressions.
  - Regions are addressed by name (`region()`). Geometry carries a per-vertex `uvRect` attribute, so one patched `MeshStandardMaterial` (`atlasMat()`) can tile any region. Sampling uses implicit LOD with a seam-safe layout.
  - The grill top is its own CanvasTexture: brushed steel plus a faint heat tint per active station, rebuilt and disposed per day build.
  - Plus a small glow sprite and the badge atlas sprites ("!", "Zzz", action icons).
- Adaptive quality:
  - The pixel ratio drops in 0.25 steps after 2 s of slow frames, down to 0.75.
  - If frames stay slow at the floor and the quality was chosen automatically, the renderer switches high → low at runtime (shadows and FX extras off; cheaper meshes from the next build). It stores `settings.autoQuality = 'low'` for the next start.
  - A manual quality setting is never overridden. Picking "auto" again clears the remembered choice.
- JS heap churn: no per-frame allocations in hot paths (reuse Vector3s). Pool item and particle meshes.
- DOM: at most ~40 HUD nodes updated per frame, and only on change (cache last values).

---

## 4. Build order (milestones)

Each milestone should leave the game loadable with no console errors.

### M0 – Scaffold (about 30 min)

- `package.json` with devDependency `three@0.187.0`; `npm install`.
- `tools/vendor-three.mjs` copies `three.module.js`, `three.core.js`, `LICENSE` and `examples/jsm/utils/BufferGeometryUtils.js` into `vendor/`.
- `tools/serve.mjs` serves `.js` as `text/javascript` (also `.mjs`, `.css`, `.html`, `.svg`).
- `index.html` with the importmap and the viewport meta `width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover`.
- `main.js` renders a rotating box. `window.__game = {ready: true}`.

### M1 – Sim skeleton + Node runner

- `config.js` data, `rng.js`, `state.js`, `timeline.js`, `customers.js` (spawn, order, patience, walkout), `sim.js` step.
- `tools/sim-day.mjs` runs 390 s with 0 chefs acting and prints totals: every customer should end as a walkout, and the phase reaches `ended`.

### M2 – Cooking, plates, serving, scoring, bots

- `cooking.js`, the serve/pay path, `scoring.js` summary and coins, `bot.js`, `localNet.js`.
- **Exit check:** `node tools/sim-day.mjs --seed 1 --chefs 4` → served ≥ 40, walkouts ≤ 25% of arrivals. With `--chefs 1` (one Pro bot) → served ≥ 15.
- The same seed gives an identical summary JSON (determinism).

### M3 – 3D scene and sync

- `scene.js`, `materials.js`, `models.js` (all characters, ingredients, hats), `sync.js`, `cameraRig.js` with landscape/portrait fit.
- A bot-only day plays visually at `?autoplay&speed=3`.

### M4 – Input and HUD (playable)

- `picking.js`, `input.js` (tap/drag/long-press/keyboard), `controller.js`, `hud.js`, `bubbles.js`, `icons.js`.
- A human can cook and serve every recipe.
- Portrait pan and edge indicators.

### M5 – Trolling

- `trolls.js`: projectiles, toss/catch/smack/squirt/volcano/spin/prank, reactions table, combo, chaos, Fever, reputation effects, storm-off, Napper sleep and wake, critic and influencer leave effects.
- Bots troll per level.
- Ability buttons with cooldown rings and target highlighting.

### M6 – Screens and profile

- Title, setup, pause, summary (with count-up), shop with 3D preview, stats, settings, how-to.
- `localProfile.js` with awardDay, buy and equip; cosmetics applied to the player chef; bots get random owned-agnostic cosmetics.

### M7 – Audio

- Engine, SFX, sizzle, voices, music with intensity layers driven by phase/rush/fever, jingle, mute/sliders, unlock flow.

### M8 – Juice

- Particles, splat decals, squash/stretch, hit-stop (60 ms sim-visual freeze on smack: render only), camera shake, toasts, rush/last-call banners, fever grill glow, perfect sparkles, customer face changes.

### M9 – Mobile and performance polish

- Adaptive pixel ratio, quality setting, safe areas, orientation change re-fit, landscape-phone compact HUD (height < 500 px), checking touch-target sizes.
- Pause on blur/visibility.

### M10 – Debug and test hooks, docs, server skeleton

- `debug.js` complete.
- `README.md` (run, deploy, params).
- `server/` skeleton: `package.json` with `ws`, plus `server.js`.
  - Serves static files on `PORT` and accepts WS `hello` → `welcome`. It also imports the sim and runs `tools/sim-day`-style headless rooms as a smoke check.
  - The protocol from §2 goes in `server/README.md`. Phase 2 implements the rest.

---

## 5. Debug and test hooks spec

### URL params (`params.js`)

| param | effect |
|---|---|
| `?debug` | FPS/draw-call panel, slot ids overlay, action log recording, verbose console |
| `?seed=N` | deterministic day seed (default: random per day, shown in the summary) |
| `?speed=N` | initial `timeScale` (0.25–60) |
| `?bots=N` | bot chef count (0–3) |
| `?station=N` | player station (0–3) |
| `?autoplay` | the player chef is bot-controlled (Pro) |
| `?skipIntro` / `?start` | boot directly into a day (skips title and setup; the audio unlock is deferred) |
| `?dayLength=N` | override day length in seconds (timeline scaled proportionally) |
| `?mute` | start muted |
| `?quality=low\|high` | force render quality |
| `?resetProfile` | wipe local profile on boot |

### `window.__game` (always present; set `window.__gameReady = true` when boot completes)

```js
__game.version                 // '1.0.0'
__game.screen                  // current screen name
__game.state                   // getter -> live sim state (read-only by convention)
__game.timeScale               // get/set
__game.paused                  // get/set
__game.startDay({seed, bots, station, autoplay, dayLength})  // from any screen
__game.fastForward(seconds)    // synchronous sim advance without rendering; returns events count
__game.finishDay()             // fastForward until phase === 'ended'; returns summary
__game.act(action)             // submit an action as the local chef (chef field filled in)
__game.localChef               // id
__game.summary                 // last day summary or null
__game.profile                 // current profile object; __game.saveProfile(); __game.resetProfile()
__game.events                  // ring buffer of last 500 events {tick, e,...}
__game.errors                  // captured window.onerror / unhandledrejection messages
__game.audio                   // {unlocked, muted, ctxState}
__game.render                  // {fps, drawCalls, triangles, pixelRatio}
__game.simulateDay({seed, chefs, levels})  // pure headless all-bot day, returns summary (no side effects)
__game.goto(screenName)        // navigation for tests
__game.replay                  // actionLog export (with ?debug)
```

DOM test ids: stable `data-testid` attributes on all buttons and screens:

- screens: `title`, `play`, `setup-start`, `hud`, `summary`, `summary-coins`, `next-day`, `shop`, `shop-item-<id>`, `settings`, `mute`, `pause`, `resume`
- HUD: `ing-<key>`, `ab-<name>`, `chaos-meter`, `clock`, `rep`

---

## 6. Acceptance criteria (tester checklist)

**Loading and robustness**

1. `node tools/serve.mjs` then loading `/` in headless Chromium: `__gameReady === true` within 5 s, and **zero** console errors/warnings from game code (three.js deprecation warnings are not allowed either). No network requests outside the origin.
2. The game works when served from a subfolder (e.g. `/games/teppan-chaos/`).

**Sim**

3. `node tools/sim-day.mjs --seed 42 --chefs 4` exits 0 in under 3 s. It prints a summary with phase `ended`, no NaN anywhere in state, every customer resolved, served ≥ 40.
4. Running it twice with the same seed gives byte-identical summary JSON. A different seed gives a different summary.
5. In the browser: `__game.startDay({seed: 7, bots: 3, autoplay: true}); __game.finishDay()` returns a summary. `__game.screen === 'summary'` after the next frame, and the summary DOM is visible with a coins value > 0.
6. A full day at `?speed=20&autoplay` running through the real RAF loop reaches the summary in about 20 s real time, without errors.

**Persistence**

7. After the summary, `__game.profile.coins` increased. After a reload, coins and stats are unchanged (localStorage persistence).
8. Buying a shop item with enough coins deducts the price, marks it owned and lets you equip it. After a reload it is still equipped and the player chef shows the hat. Buying without enough coins fails gracefully.

**Gameplay actions** (each produces its expected event)

9. Via `__game.act`, run spawn → tap (chops) → wait → tap (flip) → wait → tap (auto-plate) for each of the 8 ingredients. Each one reaches `done`, and each of the 7 recipes is recognised on a plate.
10. Serving a matching plate makes the customer eat and pay. `pay.sale > 0`, and the chef's sales increase.
11. Each troll action (toss, catch, smack, squirt, volcano, spin, prank) emits its events, changes customer mood per the config table, and adds chaos. Chaos 100 → `feverStart`, then `feverEnd` 15 s later.
12. Smack is denied out of reach and while on cooldown (`denied` event, no state change). Trolling a Grump repeatedly → `stormOff`, and reputation decreases.
13. Forcing reputation ≤ 0.5 → `shutdown` → summary shows the SHUT DOWN stamp.

**Controls and layout**

14. Touch: in a 390x844 mobile viewport (hasTouch, isMobile), a CDP tap on `ing-shrimp` spawns an item. Tapping the item's projected screen position (from `__game` / `cameraRig.project`) flips it. A long-press + drag of a done item onto a plate adds it. All HUD buttons are ≥ 44 px and fully on screen.
15. Rotating to 844x390 re-fits the camera and HUD. All 10 seats are visible in landscape, and nothing overlaps the ingredient bar.
16. Desktop: keys 1–8 spawn ingredients, Q/W/E/R arm abilities, Esc pauses, M toggles mute.

**Audio**

17. After a click, `__game.audio.ctxState === 'running'`. Muting sets the master gain to 0 and persists across reload. No audio is created before the user gesture (no autoplay warnings).

**Performance**

18. With 10 customers and 20 items, `__game.render.drawCalls ≤ 150`. The average frame time in headless is reasonable (sanity check only).

**Errors**

19. `__game.errors.length === 0` after the full simulated day and after visiting every screen.

---

## 7. Practical notes for the builder

- **Write the sim first and test it in Node** (M1–M2). It is the backbone for multiplayer, bots and tests.
  - Keep the per-personality reaction table, recipes and timings in `config.js` only.
  - Never import `config.js` things that touch `window`. Put `SERVER_URL` detection in `net/`, not in `config`.
- Auto-plate rule: prefer a plate whose current items + this item are a sub-multiset of some recipe ordered by a waiting customer; then any plate that is a sub-multiset of any recipe; then the first empty plate; otherwise deny ("plates full").
- Auto-serve rule: a plate with a recipe → among waiting customers ordering that recipe, the lowest `patience` wins. When spin is armed, the serve becomes a spin serve (a 1.2 s projectile with `spin: true`).
- Projectiles resolve in sim on arrival (`t ≥ dur`). The catch roll is made at launch (stored), so outcomes are deterministic.
- Don't use `Math.random()` anywhere under `js/sim` or `js/bots`. Add a quick grep check to `sim-day.mjs` (fail if found).
- Speech-bubble and toast text are short, original and family-friendly ("HEY!", "Do it again!", "My shirt!", "Zzz…", "Bravo!", "Unacceptable.", "Posting this!").
- Original character and restaurant naming only. Bot chef names from a list like Chef Pepper, Chef Wok-a-Doodle, Chef Sizzla, Chef Bonk, Chef Saucy, Chef Flipmaster, Chef Noodle.

---

### Critical Files for Implementation

- `/home/user/teppan-chaos/js/config.js`: all game data and tunables (ingredients, recipes, personalities, troll table, timeline, shop, bot levels)
- `/home/user/teppan-chaos/js/sim/sim.js`: plus `cooking.js`, `customers.js` and `trolls.js`; the deterministic, isomorphic simulation with `step()`, `applyAction()` and `validateAction()`
- `/home/user/teppan-chaos/js/net/localNet.js`: plus `bots/bot.js`; action queue, bot integration and the seam for Phase 2 `WsNet`
- `/home/user/teppan-chaos/js/main.js`: plus `input/controller.js`, `render/sync.js` and `debug.js`; boot, loop, input→action mapping, rendering sync and the `window.__game` test API
- `/home/user/teppan-chaos/js/audio/audio.js`: plus `sfx.js`, `music.js` and `voices.js`; the procedural Web Audio engine