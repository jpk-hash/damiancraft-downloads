# Cheese Heist · The Crown Job

Browser game: https://jpk-hash.github.io/damiancraft-downloads/cheese-heist/?v=6

Published from the owner's Xo58n-7g.zip, with the owner's Gulp.mp4 added as
caught-gulp.mp4 (original video and audio, unchanged). On a local player's cat
capture, the six-second scene plays once. Solo simulation pauses; online matches
continue. The scene fills the entire game viewport with no dialog frame. It preserves
the full video image (black bars on differently shaped screens), respects mute,
offers native playback controls and a corner skip button, returns automatically,
and has a 15-second network-stall fallback.
Lava, vacuum hazards and bots being caught do not trigger this scene.

The standalone HTML bundles its art, fonts and game code; keep caught-gulp.mp4
beside it. Three.js and font license files are retained.
[Updated source and runnable game](./Cheese-Heist-updated.zip) includes the clip,
source, build script and optional private Node server. Run npm install, npm test,
npm run build and npm start. The [original package](./Cheese-Heist.zip) is retained
unchanged for provenance.

Solo includes bots, seven maps, campaign jobs, classic modes and The Crown Job.
The published game connects private multiplayer rooms to the shared Webgames
server. Choose Multiplayer, create a room, share its code and start together.
The first server start may take about a minute. GitHub Pages hosts the client;
Render hosts the game server. The standalone ZIP still includes its own optional server.

Versions 3–4: all seven maps are 50% wider and deeper (2.25 times the area), with
matching room geometry, objective positions, tunnel exits, boundaries, minimap
and more distributed loot. Cats use a body-sized collision radius, collide with furniture and find paths around obstacles; mice retain
their collisions and hiding places. Both AI and playable cats can be juked: sprint with Shift,
then cut sharply with A/D near the cat pursuing you for a short stumble and
25 points. A cooldown prevents repeated rewards. The new shared simulation is
also included in the optional private server; replace both server and client
with this updated package when using private multiplayer.

Party-Einstieg: Raumcode per Enter absenden. Im Raum lässt sich der Code auswählen
und kopieren, auch wenn die automatische Zwischenablage gesperrt ist.
