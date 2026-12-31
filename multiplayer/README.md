# Gemeinsamer Multiplayer-Server für Webgames

**Status: öffentlicher Server eingerichtet und mit getrennten Clients geprüft.**
Adresse: https://webgames-multiplayer.onrender.com
Die Konfiguration in `docs/site-assets/multiplayer-config.js` verweist auf diesen
Server. GitHub Pages veröffentlicht die Spielclients; Render führt die Node-Server aus.

## Betrieb ohne kostenpflichtigen Tarif

Die `render.yaml` im Repository beschreibt einen einzigen **kostenlosen**
Render-Web-Service mit Node 22. Der Gateway startet die benötigten Spielserver
erst beim Verbinden und beendet unbenutzte Prozesse nach zwei Minuten.
Der vorhandene Dienst liegt im bestätigten Workspace „My Workspace“, Region Frankfurt, Tarif Free. Die folgende Reihenfolge beschreibt Einrichtung und spätere Updates.

1. In Render einen Blueprint aus diesem Repository und dem Branch mit dieser
   Änderung erstellen. Alle Dienste müssen den Tarif **Free** verwenden.
2. Deployment abwarten und die tatsächliche öffentliche HTTPS-Adresse notieren.
3. `GET /healthz` prüfen und Räume mit zwei verschiedenen Browserprofilen testen.
4. Erst danach in `docs/site-assets/multiplayer-config.js` die bestätigte Adresse
   als `baseUrl` eintragen und `enabled: true` setzen. Die HTML-Dateien und diese
   Konfiguration zusammen auf GitHub Pages veröffentlichen.
5. Für 3D Among Us zusätzlich `client-source/sus/net.js` und `client-source/sus/relay-peer.js` nach `dist/` auf
   der vorhandenen SUS-STATION-Site veröffentlichen. Die Site-Adresse beibehalten:
   sonst liegen die bisherigen lokalen Spielstände unter einer anderen Origin.
6. Auch über die öffentlichen Spielseiten Erstellen, Beitreten, Start und
   Nachrichten/Bewegung prüfen. Der vorhandene Render-Dienst bezieht den Server aus
   `codex/online-multiplayer`; diesen Branch erhalten. Änderungen an `main` allein
   ersetzen diesen Serverstand nicht.

Der kostenlose Dienst kann bei Inaktivität einschlafen. Der erste Start kann
etwa eine Minute dauern; die Clients warten bis zu 90 Sekunden. Ein gesperrtes
Schulnetz kann trotzdem den Zugriff auf die Domain verhindern.

Die freien Instanzen haben keinen dauerhaften Datenträger. Laufende Räume und
WORLDGLITCH-Onlinewelten können bei Neustart/Deployment verloren gehen. Lokale
Solospielstände bleiben im bisherigen Browserprofil. Das ist kein Angebot für
unbegrenzt viele gleichzeitige Spieler: der Gateway begrenzt WebSockets auf 64,
die einzelnen Spiele begrenzen ihre Räume zusätzlich.

## Unterstützte Spiele

| Spiel | Öffentlicher Pfad | Verfahren |
| --- | --- | --- |
| Cheese Heist | `/v1/cheese` | ursprüngliche autoritative Simulation |
| Shopping Cart Chaos | `/v1/cart` | ursprüngliche autoritative Simulation |
| Fang mich | `/v1/fang` | WebSocket-Relay, Simulation beim Gastgeber |
| WORLDGLITCH | `/v1/worldglitch/ws`, `/v1/worldglitch/api/rooms` | ursprünglicher Weltserver |
| Teppan Chaos | `/v1/teppan` | ursprünglicher Küchenserver |
| GTA 7, Hundeversion | `/v1/gcd/api/*` | ursprünglicher HTTPS-Raumdienst mit SQLite-Adapter |
| 3D Among Us / SUS STATION | `/v1/peer` | WebSocket-Relay, Simulation beim Gastgeber |
| Stuble Guys | `/v1/stuble` | autoritative Rennsimulation, 2–8 Menschen und Bot-Füllung |

GTA 7 teilt Spielerpositionen, Chat und begrenzte Effekte; Verkehr und Missionen
laufen wie bisher auf jedem Gerät separat. Die Menschenversion wird durch diese
Änderung nicht nachträglich zu einem Multiplayer-Spiel. Subcraftica und andere
Solospiele bekommen keinen erfundenen Multiplayer-Modus.

Die Relay-Spiele benötigen einen anwesenden Gastgeber. Raumcodes sind Einladungen,
keine Konten oder Administratorrechte. Die vorhandene serverseitige Prüfung der
GCD-Besitzerberechtigung bleibt erhalten; private Schlüssel sind nicht enthalten.

## Lokal starten und prüfen

```sh
cd multiplayer
npm ci --ignore-scripts
npm test
npm start
```

Erforderlich: Node **22.13 oder neuer** (GCD nutzt `node:sqlite`).
Standard-Port: `8080`, konfigurierbar mit `PORT`.
Lokale Clients verwenden eine Test-Konfiguration mit der HTTP-Basisadresse des
Gateways; Produktionskonfigurationen dürfen nur auf den bestätigten HTTPS-Dienst zeigen.

`npm test` öffnet separate echte Verbindungen für die sieben Protokolle. Es prüft
unter anderem gemeinsame Spielerslots, Gastbewegung, Rennen, Chat, Raumbeitritt,
die Ablehnung unberechtigter GCD-Flugrechte und die Ablehnung fremder Browser-Origins.
Die zusätzlichen Browserprüfungen für Cheese Heist und Shopping Cart Chaos
durchlaufen Erstellen, Beitreten und Start über die tatsächlichen Spielmenüs.
3D Among Us wurde außerdem mit seiner echten `RoomNetwork`-/`RoomGame`-Logik und
drei Spielern über den Relay auf gemeinsame Karte, Chat, Start und getrennte Rollen
geprüft. Die sieben Protokolltests bestehen zusätzlich am öffentlichen HTTPS-/WSS-Endpunkt.
Die beiden Browser-Menütests nutzten den öffentlichen Server über einen TLS-geprüften
Testproxy, weil Chromium im Testsystem dessen Proxy-Zertifikat nicht vertraut.

Zugelassene Browser-Origins stehen in `server.cjs`; zusätzliche können mit
`ALLOWED_ORIGINS` als kommaseparierte Liste angegeben werden. Der Gateway prüft
die öffentliche Origin, bevor er den internen Proxy-Hop setzt. Nur der Gateway-Port
wird veröffentlicht. Fehlende Origin-Header bei nativen Clients gelten nicht als
Authentifizierung; Raum- und Spielregeln bleiben in den jeweiligen Servern.

## Quellen und Builds

Die Spielserver stammen aus den bereitgestellten Spielpaketen bzw. den vorhandenen
Spielprojekten. Die mitgelieferten Lizenzhinweise bleiben erhalten. Gateway, Relay
und SQLite-Adapter verbinden diese vorhandenen Protokolle. `http-proxy` und `ws`
sind über das Lockfile festgelegt; `npm ci` reicht für den Serverbetrieb.

Editierbare Browserquellen für die beiden neu gebündelten Spiele liegen unter
`client-source/cheese` und `client-source/cart`. In dem jeweiligen Verzeichnis:

```sh
npm ci --ignore-scripts
node build.cjs
```

Die Builds schreiben nach `docs/cheese-heist` bzw. `docs/shopping-cart-chaos`.
Der Cart-Build aktualisiert auch den gebündelten Cart-Server. Die bisherigen
Standalone-ZIP-Downloads bleiben unverändert und können weiter mit ihrem eigenen
lokalen Server benutzt werden. Fang mich und WORLDGLITCH behalten ihre bisherigen
Bundles; dort sind die zentralen Endpunkte und längeren Verbindungszeiten ergänzt.
Manuell konfigurierte WORLDGLITCH-Server bleiben benutzbar.

Stuble Guys verwendet die Simulation aus dem bereitgestellten HTML-Spiel. Der Server
prüft Bewegung und Aktionen, verwaltet Raumcodes, Kartenvoting und Gastgeberrechte.
Optionale Party-Kräfte sind auf den jeweiligen privaten Spielraum begrenzt und
vergeben keine Website-Administratorrechte. `test-stuble.cjs` prüft zwei unabhängige
Clients, Bewegung/Sprung, Abstimmen, Startberechtigung und den privaten Kräftecode.

### Quick arcade rooms

The `arcade` route hosts Tokyo Drift, Sky Dash, Crystal Rush, Bomb Bump and
Neon Volley. Each uses the same server-authoritative simulation as solo mode.
Rooms hold 2–8 humans (2–4 in Neon Volley); bots fill up to four figures.
Rounds last 60 seconds after a three-second countdown. Room codes are private
and specific to each game. Only the room host starts a round. A disconnected
guest becomes a bot until the round ends; the host leaving closes the room.

`node tools/build-quick-play.cjs` from the repository root publishes the shared
client and simulation to `docs/quick-play` and generates the five game pages.
Scenery is batched by material to keep draw calls low. The optional pickup
sound was generated with Sound; original WAV and metadata are retained privately.

### AFTERSHIFT 0.7.1 static release

`multiplayer/client-source/aftershift/` retains the uploaded source, original asset
attributions and tests. `node tools/build-aftershift.cjs` emits subdirectory-safe
ES modules into `docs/aftershift/` and synchronizes the server simulation files.
Three.js 0.187.0 and its required addon graph are pinned and vendored beside the
client, with the upstream MIT license; the package archive was checked against
the SHA-512 integrity in the uploaded lockfile.

The client wakes the existing `aftershift` gateway route before connecting,
keeps input at 30 Hz independently of drawing, and offers room codes and invite
links. Survival rooms enable the uploaded Dispatch/campaign prologue; the
shared service also accepts the uploaded respawn action. Solo saves stay local.
Use `node --test multiplayer/client-source/aftershift/tests/simulation.test.js`
for the uploaded 22 simulation cases, `node multiplayer/test-new-worlds.cjs`
for shared protocol checks, and `node tools/test-aftershift-browser.cjs` with
`docs` served on port 8796 and the local gateway on 8890 for actual browser checks.

Tokyo Drift and Crystal Rush are retired from the portal and cover proposals.
Their standalone routes and source remain available so existing direct links
and browser saves are not destroyed.
