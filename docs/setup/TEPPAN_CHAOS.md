# Teppan Chaos – Einrichtung

Teppan Chaos ist ein chaotisches 3D-Koch- und Trollspiel in der Ego-Sicht. Es läuft im Browser auf Handy, Tablet und Computer, auf Deutsch und Englisch.

- Spiel: `docs/teppan-chaos/` → https://jpk-hash.github.io/damiancraft-downloads/teppan-chaos/
- Spielkarte auf damiancraft.com: Eintrag `teppan-chaos` in `docs/site-assets/games.json`
- Vollständiger Quellcode mit Konten-API, Multiplayer-Server, Tests und Design: [`teppan-chaos-source/` auf dem ursprünglichen Branch](https://github.com/jpk-hash/damiancraft-downloads/tree/claude/teppan-chaos/teppan-chaos-source). Die folgenden optionalen Server-Anleitungen beziehen sich auf diesen Quellcode.

Das Spiel hat drei Teile. **Nur Teil 1 ist nötig.** Die anderen beiden schalten zusätzliche Funktionen frei.

| Teil | Wo | Was er bringt | Stand |
|---|---|---|---|
| 1. Spiel | GitHub Pages | Das ganze Spiel mit Bot-Köchen, Münzen und Shop (im Browser gespeichert) | fertig, kommt mit `main` online |
| 2. Konten-API (PHP) | Infomaniak-Webhosting + MySQL | Konten, Münzen auf dem Server, Bestenliste | fertig, einmal einrichten (unten) |
| 3. Multiplayer-Server (Node.js) | ein Node.js-Hoster | Online-Spiel mit Freunden | fertig, braucht noch einen Hoster |

Ohne Teil 2 und 3 funktioniert das Spiel trotzdem komplett. „Mehrspieler“ zeigt dann „Server offline – spiel mit Bots!“, und „Anmelden“ meldet, dass der Server nicht erreichbar ist.

## 1. Spiel veröffentlichen

Das Spielverzeichnis, die Vorschaudateien und der Katalogeintrag werden aus `claude/teppan-chaos` nach `main` übernommen. Die bestehenden Spiele und der Revolut-Link bleiben im Katalog erhalten. GitHub Pages veröffentlicht die Dateien; die Startseite lädt ihren Katalog automatisch. Auf Infomaniak ist dafür keine zusätzliche Datei erforderlich.

## 2. Konten auf Infomaniak einrichten (optional, ca. 15 Minuten)

1. Im Infomaniak Manager unter **Webhosting → Datenbanken** eine MySQL-Datenbank und einen Benutzer anlegen. Host, Datenbankname, Benutzer und Passwort notieren.
2. Den Ordner `teppan-chaos-source/api/` herunterladen. `config.sample.php` kopieren und die Kopie `config.php` nennen. Darin eintragen:
   - `db_dsn`: `mysql:host=DEIN-HOST.myd.infomaniak.com;dbname=DEINE_DB;charset=utf8mb4`, dazu `db_user` und `db_pass`
   - `server_secret`: 64 zufällige Hex-Zeichen, zum Beispiel aus einem Passwort-Generator
   - `install_key`: ein langes zufälliges Wort, nur für die Installation
   - `cors_origins` so lassen, wie es ist (GitHub Pages und damiancraft.com sind schon eingetragen)
3. Per FTP oder mit dem Dateimanager den Inhalt von `api/` in einen neuen Ordner `teppan-api` auf damiancraft.com hochladen. Die versteckte Datei `.htaccess` muss mit, die Ordner `tests/` und `data/` nicht.
4. Einmal im Browser öffnen: `https://damiancraft.com/teppan-api/install.php?key=DEIN_INSTALL_KEY`
5. In `config.php` danach `install_key` wieder auf `''` setzen und die Datei erneut hochladen.
6. Prüfen: `https://damiancraft.com/teppan-api/?r=health` muss `"installed":true` zeigen.

Das Spiel benutzt diese Adresse schon (`API_URL` in `docs/teppan-chaos/js/config.js`). Liegt die API woanders, dort die Adresse anpassen.

**Wichtig:** `config.php` enthält Passwörter. Sie gehört nur auf Infomaniak und niemals ins GitHub-Repo.

## 3. Online-Multiplayer (später)

Das normale Infomaniak-Webhosting kann keinen dauerhaft laufenden Node.js-Server mit WebSockets betreiben. Dafür braucht man einen Node.js-Hoster, zum Beispiel eine Infomaniak-Node.js-Seite (falls im Abo verfügbar) oder einen kleinen VPS.

Die Anleitung steht in `teppan-chaos-source/server/README.md`. Wenn der Server läuft:

1. In `docs/teppan-chaos/js/config.js` die Zeile `SERVER_URL = null` auf `'wss://DEIN-SERVER/ws'` ändern.
2. In `games.json` bei `teppan-chaos` die Kategorie `"mehrspieler"` ergänzen, damit das Spiel unter „Mit Freunden“ erscheint.

## Geprüft

- Drei Testrunden mit echter Touch- und Mausbedienung auf iPhone SE, iPhone 13, Pixel 5, iPad und Desktop
- Simulations-Tests, 85 API-Tests und 60 Multiplayer-Server-Tests bestanden
- Online-Probespiel mit zwei Spielern, Konto, Münzen und Shop über einen lokal laufenden Server
- Ohne API und Server: keine Fehler und keine Anfragen an fremde Server
- Die Leistung auf echten Handys ist noch nicht gemessen. Bei Bedarf schaltet das Spiel automatisch auf niedrigere Grafik.
