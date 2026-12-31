# Sunset District · Living City 0.5

[Deutsche Startanleitung](START-DE.md)

A free, original browser game set in Vista Bay. Its two fictional islands cover 7.16 km² and connect by two drivable suspension bridges. This alpha uses procedural geometry, scripted characters and arcade driving.

![Sunset on Ocean Avenue](Vista.jpg)

## One continuous city

Select **Enter city** to start in free roam. You and your car stay in the world when you accept, join or leave a job. Reloading the same tab restores your last street position and your car. Your crew can see where you park.

Press **M** and choose a venue, a landmark or a road to set a violet GPS route. Follow the turn cues across the road grid and bridges. Dotted lines show the approximate last few metres to the door. Use **Find car** if you parked far away. Choose **Clear pin** to return to gold mission directions. There is no fast travel.

![Cross-island GPS route](GPS.jpg)

## Play with friends on a Mac

1. Install [Node.js LTS](https://nodejs.org/) version 22.13 or later on the host computer. The download includes the game libraries. Friends only need a WebGL 2 browser.
2. Extract the ZIP. Open Terminal, type `cd ` with a trailing space, drag the extracted **game** folder into Terminal and press Return. Run `npm run host`. If you have a source checkout without the libraries, run `npm ci` first.
3. Open <http://localhost:3000> on the host. Friends on the same trusted Wi-Fi open the local network address printed by Terminal. If more than one address appears, use the one matching the Mac’s Wi-Fi IP. If macOS asks for network access, allow local connections for Node. Keep Terminal open until you finish. Control–C stops the host.
4. Select **Enter city** and press **J** for Crew jobs. Use **Change** to choose the same room on all devices. The first player selects a branch and the others choose **Join Blackout** or **Join Bank heist**. Players can also explore separately. Open two browser profiles to try two roles on one computer.

The cloud preview is private to its owner. A room code groups players connected to the same server. It does not secure a room or connect separate servers. Keep this development server on a trusted network. It listens on all interfaces and has no accounts or anti-cheat system. Cash and shopping progress live in each browser. Room state lives in server memory. Rejoin a mission after reconnecting.

## Choose a job

**Blackout** — Choose any bank. Split up for two power cores and activate both consoles within 210 seconds of the first pickup. At the vault, use E on the mint zone three times. A missed pulse costs five seconds. The first bag starts a 75-second escape. Send a driver without a bag through the violet relay for a $2,100 bonus, or cross with the gold for $700. Deliver gold for a base $9,500 each, plus relay and extra bag rewards.

![Aurora Bank and loadout](Living.jpg)

**Bank heist** — Choose any of seven branches and drive or walk there. Park nearby for the escape. Press E at each illuminated console. The first console starts a 150-second countdown. Split up or light both yourself. Collect a bag at the vault to start the 75-second escape. Up to three crew members can carry gold. A runner can press E within five metres of a teammate in a car to pass a bag, or use F to drive their own. Take any bag by car to the marked drop. Everyone on the job gets $5,000 plus $1,500 per extra bag carried. Watch for red drone beams and use mint gates for speed. The drop alternates north and south across runs.

**Cash Rush** — Choose Cash Rush and head to the closest green case. The first pickup starts a shared 135-second timer. Split up and race through all seven. Each crew member earns $3,500 on success.

**Free roam** — Press M, then choose **Banks & shops**. Follow the route, walk to the clerk and press E. Visit Daybreak for a free espresso, upgrade the car at Redline, try on a backpack at Studio 9, grab trail mix at Fresh Stop, beat the reaction timer at Orbit Arcade or collect a charm from each Opaline location. The seven charms unlock a $2,000 bonus. There are 136 store locations across the two islands. Enter a bank lobby in free roam to start a job there.

Follow the gold diamond on the radar for three construction contracts. Take the order to the depot, then bring the supplies back to the builder. Completed buildings appear for everyone in your room. Most other buildings are exterior scenery.

![Ocean Avenue in a downpour](Rain.jpg)

## Street life

Canal Row and 15 shopping streets now have dealerships, diners, pharmacies and equipment shops. Corsa Motors switches your vehicle at its current parking spot. Ranger takes less damage and Vela GT has a higher speed limit. Crashes dent the body, shed trim, cause smoke and reduce speed. Get a free repair at Redline. Iron Point sells three additional weapons and armor and offers free sidearm refills. Sunny Side restores health. Everwell sells first aid and medkits.

Pedestrians follow scripted shopping and patrol routines. Talk to nearby people to hear their lines if your browser supports speech synthesis. Shots and collisions with adults can trigger pursuit. Adult pedestrians recover from knockdowns. Children and teens are protected. Police can fine you up to $150 and remove you from the active job. NPCs, traffic and wanted levels run locally. Crew members see each other’s loadout, flashes, vehicles and damage. There is no PvP damage.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk or steer | WASD or arrows | Left stick |
| Look around | Drag the view | Drag the view |
| Sprint or brake | Shift | Running figure |
| Talk, shop, collect, deliver or pass | E | Gold action button |
| Enter or leave car | F | Vehicle prompt |
| Chat with locals | T | Talk prompt |
| Loadout | 1–5 or hold Q and hover | Tap a slot |
| Aim and fire | Right drag, left click | Drag, Fire |
| Reload | R | Tap ammo |
| Use medkit | H | Keyboard |
| Roadside repair at 80% damage | G | Repair |
| Crew jobs | J | Chat with locals | T | Talk prompt |
| Loadout | 1–5 or hold Q and hover | Tap a slot |
| Aim and fire | Right drag, left click | Drag, Fire |
| Reload | R | Tap ammo |
| Use medkit | H | Keyboard |
| Roadside repair at 80% damage | G | Repair |
| Crew jobs |
| Map | M | Tap radar |
| Aerial camera | V | Airplane button |
| Menu | Esc | Pause button |

Open Crew jobs and choose Free roam to leave a mission. The V camera previews the same map from above and never moves the player or car. The city clock and any active countdown continue while viewing menus or the aerial camera.

![Island overview](Islands.jpg)

**High** is the desktop default for new players with hardware acceleration. Software rendering defaults to Performance. It adds planar reflections on wet streets, finer shadowed mist, contact shadows and higher resolution. Choose **Balanced** on a Mac if you need a smoother frame rate. Saved settings are preserved. **Performance** reduces detail and skips shadows and post-processing. The renderer needs hardware acceleration and WebGL 2. HDR effects depend on floating-point render targets. The game clock cycles every eight real minutes. An independent 337-second weather cycle moves from clear skies through overcast, rain, a downpour and coastal fog. The street surface dries gradually. Everyone uses the server clock.

## Development

Run `npm ci` to install the full dependency set, including Playwright. Run `npx playwright install chromium` if no compatible Chromium is installed.

- `npm test` checks the weather cycle, parked vehicles, GPS routing, road access, all 14 routes, branch objectives, timeouts, room isolation, builds and reconnections.
- `npm run test:crew` uses two browser contexts to test joining, vault access, a bag handoff, payment, ten shop types, ammo, reload, 143 entrances and starting Cash Rush. The test begins with two parked cars outside Union Trust, then steers to the drop using the normal driving controls. Separate fixtures cover the retail counters.
- `npm run playtest` covers both bridge crossings, construction jobs, tour, map and narrow-screen controls. Both browser scripts step the simulation without drawing each frame.
- [Design notes](DESIGN.md) and [asset licenses](CREDITS.md)
