# AFTERSHIFT development

## 0.7 campaign and construction update

- Survival continues past the original three relays. Complete expeditions in Ash Row, South Estates, Floodway, and Hillcrest, tune the ghost frequency, and defend a 55-second transmission at the perimeter.
- Valve, freight seal, and receiver puzzles use clues in the equipment panels and radio transmissions. The journal tracks expedition stages and optional supply caches.
- Solo saves retain equipment progress, the transmission and active waves. New Survival crews share campaign progress through the server.
- Aim closer or farther by looking down. Foundation supports level the surface, walls and gates snap from a wider range, and the last placement can be undone and refunded. Added reclaimed wood and weathered metal textures for construction and furnishings.
- Low uses cheaper textured materials, shorter draw distances, a plain atmospheric sky, and lower internal resolution for software graphics. Scanned scenery switches to reduced geometry with distance.

## 0.6 city and loot update

- The playable city grew from 288 × 288 to 432 × 432 meters. The outer districts have street salvage, lighting, waypoints, and nearby creature spawns at midnight.
- All 112 procedural buildings have ground-floor interiors. Eight themes vary furniture, stock, entrances, colors, and partitions. The six handcrafted stores and safehouse remain accessible.
- Rare supply drops can arrive on eligible dawns with a 25% chance, a minimum three-night gap, and a one-time reward shared across the crew. Solo autosaves retain the drop and its timers.
- The hotbar uses illustrated item textures. The kit includes rare consumables and the HUD shows vest strength after equipping.
- Coarse spatial indexing bounds collision and loot searches. The renderer batches façades in sections, streams detail inside nearby buildings, caches the map background, and uses lighter road and facade shading in Low.

## 0.5 graphics update

- Belfast Sunset HDR sky and Modern Evening Street image-based lighting for window, paint, and damp road reflections.
- Reworked facade shaders with aligned normal, roughness, metalness, and emissive maps. The Blackout cuts building window illumination.
- Compact photo-scanned set dressing in the safehouse and Northline. Props include the dispatch radio, office desk, lamp, military supply cases, barriers, trees, and rubbish.
- High mode uses screen-space ambient occlusion, subtle bloom, SMAA, and higher-resolution shadows. Auto and Low retain the new materials and models with lighter rendering.
- Web kit runs from a subdirectory and includes an example iframe page. The full project provides the separate Node.js multiplayer server.

## 0.4 field operation

- New solo Survival runs begin with a radio check-in. Recorded clues stay in the field journal. The city map supports waypoints.
- Enemies can hear running and vehicles, lose sight behind walls, and navigate around obstacles. Watchers stop when observed.
- Native touch controls, reduced motion settings, load feedback, and adaptive render scaling.

## 0.3 horror and construction update

- Continuous terrain carries Northline uphill and drops toward Floodway. Players, vehicles, loot, and landmarks follow the same grade. Flood water pools in the low streets.
- Six storefronts have open entrances, stocked interiors, field loot, and store markers. Cafés, hardware, and records each have their own furniture.
- The six-slot hotbar gives quick access to light, healing, food, water, and construction. Direction indicators point toward nearby stores and the next objective.
- Foundations, walls, gates, and shelters have placement outlines. Foundations snap to each other, and walls and gates snap to their edges. Gates open and close, and survivors can reclaim materials from their own pieces.
- Blackout brings darker streets, emergency shop lamps, new creature silhouettes, directional sounds, and a heartbeat near danger.
- Version 1 saves migrate to the new terrain while preserving stock, structures, and progress.

## 0.2 streetscape update

- Northline Avenue now has the Bell Pharmacy frontage, transit shelter, checkpoint gantry, road markings, planters, utility cabinets, and a distant skywalk.
- Added high-resolution asphalt, concrete, and brick maps, more facade detail, and a shaped vehicle body with sloped windscreens.
- Shop and checkpoint lighting responds to the Blackout. Added distinct district landmarks at Relay Works, Glass District, and Old Market.
- New Survival solo runs have 95 seconds before the first breach. Older saves retain their clocks and move out of any newly occupied spot when loaded.

## Completed in 0.1

- A bounded 288 × 288 unit district with procedurally assembled blocks, four sectors, a safehouse interior, and a raised relay platform.
- A complete extraction loop with three recordings, a midnight prerequisite, and an ending.
- Midnight countdown and sirens, shifting lighting and weather, and three gameplay shifts. Dawn restores the streets.
- Health, hunger, thirst, stamina, temperature, inventory, loot, crafting, melee combat, jumping, crouching, swimming, and respawning.
- Roadster, Interceptor, and Utility truck with steering, braking, speed and damage, plus paint and field repairs.
- Shared barricades and field shelters with placement previews, material costs, collision and healing.
- Runner and Watcher AI with perception, pursuit, and remembered target positions.
- Survival, Creative, Extreme Survival, and Chaos rules for solo and multiplayer.
- Public and private WebSocket rooms, six-character codes, names, jacket colors, chat, and a server-authoritative simulation for up to 16 players.
- Versioned browser-local solo saves, interactive map and minimap, first- and third-person cameras, configurable keys, fullscreen, audio and graphics settings, and an FPS counter.
- Procedural facades, instanced city props, dynamic lighting and shadows, fog, rain, flood water, rifts, synthesized sirens, footsteps, vehicle sounds, and nearby creature cues.

## Known limitations

- The game requires WebGL 2 and supports keyboard, mouse, and on-screen touch controls. Chromium software rendering is substantially slower than a hardware-accelerated browser. A restrictive embedded browser may require the drag-to-look camera fallback.
- Creature movement uses direct pursuit and obstacle avoidance. A creature can stall at a corner or barricade.
- Cars use arcade kinematics with single seats. Building interiors cover ground floors. Upper floors and the skyline beyond the perimeter are scenery.
- Multiplayer rooms and player kits are held in server memory. A reconnect rejoins as a fresh survivor while the room's shared progress survives for the lifetime of that room.
- The production renderer ships as a separate lazy-loaded bundle. Vite may warn about the renderer exceeding its default chunk size target.

## Remaining work

- Expand the playable map with the airport, transit tunnels, harbour, forests, hospital, labs, and additional accessible interiors.
- Implement the other midnight shifts and creature types, the Architect encounter, and the seven-chapter campaign with alternate endings.
- Add advanced traversal, artifacts and skills, additional vehicles and passenger seats, deeper construction and blueprints, trading, revival, PvP rules, pranks, and the remaining game modes.
- Add persistent multiplayer accounts and rooms, reconnect continuity, larger-world streaming and profiling, controller support, and original recorded music.
