# Webgames · kurze Runden mit Freunden

Gemeinsamer Multiplayer-Server für sieben Spiele auf Render eingerichtet: siehe
[Einrichtung, unterstützte Spiele und Prüfungen](multiplayer/README.md).

[Webgames öffnen](https://damiancraft.com/): kleine, chaotische Browserspiele mit Raumcodes.
Im Fokus stehen Fang mich, Shopping Cart Chaos, Cheese Heist, Teppan Chaos und
3D Among Us. Zehn Spiele bleiben verfügbar; das alte Damiancraft-Downloadspiel
wird im Portal nicht mehr angeboten.

## Browser-Spiele

- [GTA 7 V20](https://jpk-hash.github.io/damiancraft-downloads/damiancity/): bisheriges Stadtspiel.
- [Grand City Dog 1 / GCD 1](https://jpk-hash.github.io/damiancraft-downloads/gcd1/): eigenständige Hundeversion in dritter Person.
- [Subcraftica](https://jpk-hash.github.io/damiancraft-downloads/subcraftica/): Unterwasser-Survival mit Crafting, Erkundung und Habitatbau.
- [Alle Spiele](https://jpk-hash.github.io/damiancraft-downloads/).

GCD 1 übernimmt die vorhandene Stadt, Fahrzeuge, Waffen, Autodiebstahl, Polizeiverfolgung, Jobs, Busse, Lifte und die Garage. Dazu kommen sechs wählbare Hunderassen mit Vorschau, vierbeinige Laufanimationen, Bellen, Schnüffeln, Sprintausdauer sowie Kameras und Fahrzeugdarstellung für den Hund. Waffen sind am Geschirr befestigt. Die Hundeversion hat eigene Spielstände und verändert GTA 7 nicht.

Die Spiele benötigen einen Desktop-Browser mit WebGL 2, Tastatur und Maus. Der Export ist ohne Threads gebaut und benötigt keine COOP/COEP-Header. Spielstände liegen lokal im jeweiligen Browserprofil; es gibt keine Onlinekonten.

Die Grafik und Figuren bleiben stilisierte Prototypen. GCD 1 erreicht keinen Fotorealismus und bildet nicht den gesamten Umfang von GTA V oder GTA VI nach.

## Start- und Grafikupdate

GCD 1 bietet komprimierte Downloads mit Cache und einem Rueckfall auf die Originaldateien, falls die Browser-Funktionen fehlen. Der Startdownload sinkt von etwa 56 auf 26 MB. Die Ladephase zeichnet die 3D-Stadt erst nach dem Zusammenbau. NPC-Bauteile werden pro Gelenk zusammengefasst, entfernte Baumkronen reduziert und Innenraeume erst in der Naehe geladen.

Pistole und Karabiner besitzen detailliertere Modelle mit PBR-Materialien, beweglicher Mechanik, Rueckstoss, Muendungsblitz und sichtbarer Magazinbewegung beim Nachladen. Ihre starren Teile bleiben in wenigen Meshes zusammengefasst.

Im Vergleich auf derselben Software-Grafik-Testmaschine: Stadtaufbau 47,3 statt 9,8 Sekunden nach der ersten Ladeoptimierung; Bildzeit 3231 statt 1598 ms nach der Grafikoptimierung. Das sind Vergleichswerte und keine FPS-Zusage fuer andere Geraete.

## Hosting und Downloads

GitHub Pages veröffentlicht `main`, Verzeichnis `/docs`. Bestehende Einstellungen bleiben erhalten. Keine Domain- oder DNS-Änderungen erforderlich.

Unter [GCD-1-Downloads](https://jpk-hash.github.io/damiancraft-downloads/gcd1/downloads.html) liegen der vollständige Godot-Quellstand, der Webexport und eine vorbereitete Startseite mit zusätzlichem GCD-1-Link für damiancraft.com. Die Startseite kann als kleine `index.html` ins bestehende Infomaniak-Starterhosting geladen werden; die Spieldateien bleiben auf GitHub Pages.

## Prüfung

GCD 1: 44 Prüfungen für Hunderassen, Kamera, Ganganimation, Waffen, Verfolgung, Autodiebstahl, Fahrzeuge, Bus, Lift, Vorschau und getrennte Spielstände. Zusätzlich 39 Prüfungen für Garage, Fahrräder, GPS und Fahrlicht. Weitere 15 Prüfungen decken Mesh-Gruppen, Innenraum-Streaming und Waffenanimationen ab. Loader-Tests prüfen komprimierte Dateien, Cache-Wiederverwendung, fehlende oder beschädigte Downloads und gesperrten Browser-Speicher. Der Webexport wird in Chromium mit WebGL 2 und echter Tastatureingabe geprüft.

## Lizenzen

Godot Engine: MIT, siehe `docs/gcd1/GODOT_LICENSE.txt` und `GODOT_COPYRIGHT.txt`. Fotografische CC0-Materialien und Himmel: `docs/gcd1/TEXTURE_SOURCES.txt`. Hundegeometrie wurde prozedural erstellt; keine fremden Spielmodelle werden verwendet.

## Kamera und Arsenal

Die Kamera verwendet getrennte Blickwinkel und einen stabilen Horizont. POS1 oder das Stadtmenue richten sie aus; das Menue kann einen feststeckenden Hund auf den naechsten Gehweg zuruecksetzen.

Fuenf Waffen (1–5) besitzen eigene Magazine, Schussintervalle, Reichweiten und Nachladezeiten. Rechtsklick zielt in dritter Person, das Mausrad wechselt Waffen. Q markiert eine Spur zum aktiven Einsatz, Lieferziel oder Zuhause auf dem GPS. Munition bleibt beim Waffenwechsel erhalten.

## Stadt- und Trefferupdate

Autoinnenraeume werden vorbereitet, zusammengefasst und wiederverwendet; Lichtknoten koennen vor dem Einsteigen bereitstehen. Sechs Ladentypen besitzen ausgeschilderte Filialen, unterschiedlich grosse Innenraeume, Produkte und ein GPS-Verzeichnis. Grundverkehr: 64 Autos und 184 Bewohner. Normale Fussgaenger bewegen sich entlang der Gehwege.

Projektile unterscheiden Kopf, Koerper und Beine, erzeugen kurze begrenzte Bluteffekte und einen kurzen NPC-Stoss. Fahrzeugkollisionen koennen NPCs fortschleudern, auch im KI-Verkehr, ohne dabei dem Spieler eine Fahndung anzulasten. Der eigene Hund erhaelt keinen Treffer-Knockback. Polizeiwagen nutzen eine detailliertere Karosserie mit Innenraum.

## Subcraftica

Unter `docs/subcraftica/` liegt das bereitgestellte HTML-Spiel mit lokal gebuendelten Schriftarten. Der Spiel-JavaScript-Code bleibt unveraendert; Claude und externe APIs werden nicht benoetigt. Ein vollstaendiger Hosting-Download liegt als `SUBCRAFTICA_WEB.zip` bei.

Die Infomaniak-Vorlage `docs/setup/damiancraft-index-mit-subcraftica.html` basiert auf der am 6. Dezember 2026 gelesenen Live-Startseite von damiancraft.com. Sie ergaenzt Subcraftica und behaelt bestehende Links und Bilder bei. Die Hosting-Eigentuemer muessen die vorbereitete index.html selbst bei Infomaniak hochladen; GitHub Pages veroeffentlicht das Spiel und den aktualisierten Spiele-Hub automatisch.

## Website-Update vom 6. Dezember 2026

`docs/setup/damiancraft-modern.html` ist die vorbereitete Startseite fuer Infomaniak. [Installation und echter Datei-Download](https://jpk-hash.github.io/damiancraft-downloads/setup/website-update.html). Sie basiert auf der Live-Seite, behaelt alle vier Spiele und vorhandenen Galerien bei und ergaenzt einen kompakten responsiven Aufbau, dezente Animationen mit Reduced-Motion-Unterstuetzung, ein DC-Favicon, komprimierte Bilder, einen kurzen In-Game-Kameraeinblick, Feedback und eine als Vorschlag gekennzeichnete Roadmap. Die neue HTML-Datei ist kleiner als die vorherige; Medien, CSS und JavaScript liegen auf GitHub Pages. Die Infomaniak-Datei muss der Hosting-Eigentuemer ersetzen.

[Download-Hilfe](https://jpk-hash.github.io/damiancraft-downloads/downloads/) nennt die tatsaechlich veroeffentlichte 0.1 Beta, Dateigroessen, Installationsschritte und SHA-256-Pruefsummen. Weder die Spiel-Releases noch die Browser-Spiele wurden geaendert. 27 Browserchecks decken die Layouts 390/768/1440 Pixel, Video-Wiedergabe, Bilder, Zoom-Dialog, Dateidownload, Linkziele, Reduced Motion und Nutzung ohne JavaScript ab.

## Anzeigename GTA 7

Die Stadtversion wird auf den Webseiten und in ihrem Browser-Spiel als GTA 7 angezeigt. Bestehende URLs, Dateinamen, Spielstand-Namensraeume und Migrationspfade bleiben aus Kompatibilitaetsgruenden erhalten.

Der neue [Game-Showcase](https://jpk-hash.github.io/damiancraft-downloads/showcase/) ist ein 32-Sekunden-Zusammenschnitt aus Spielaufnahmen und animierten Screenshots, mit eigener Instrumentalmusik. Er zeigt Damiancraft, GTA 7, SUS STATION, Subcraftica und die separate Hundeversion Grand City Dog 1.

Beat Edit 02 ersetzt auf der Showcase-Seite und in der vorbereiteten Infomaniak-Startseite den ersten Film: 25,6 Sekunden, 26 auf 150 BPM geschnittene Einstellungen, große Spieltitel und eine neue originale elektronische Tonspur. Die erste Filmdatei bleibt als bestehender Download erreichbar.

VFX Reel 03 ersetzt den eingebetteten Film: 18,75 Sekunden im Hochformat (720x1280, 24 fps), ausschließlich bewegte In-Engine-Aufnahmen, inszenierte Garage mit am 3D-Rad befestigtem Neon, kurze Flammen-Sequenz, dezente Übergänge und eigene 128-BPM-Musik. Keine Bildschirmfoto-Slides oder großen Titelkarten. Die VFX sind Filmgestaltung, keine neuen Spielfunktionen. Frühere Filmdateien bleiben erreichbar; die Infomaniak-Startseite muss weiterhin manuell ersetzt werden.

Validierung fuer Reel 03: 31 Browserchecks bestanden, einschließlich Portrait-Wiedergabe mit Ton im Startseiten- und Einzelplayer, korrektem Bildformat, Mobile-Layouts, allen Galeriebildern, echtem index.html-Download und unveraenderten Spiel-/Release-Links.

Ingame Edit 04 (7. Dezember 2026) ersetzt den aktuellen Film auf Wunsch durch echte Ingame-Bilder: 20 Sekunden Breitbild, 17 animierte Screenshot-Schnitte und neue eigene Edit-Musik mit 144 BPM. Die inszenierten Auto-/Garage-Aufnahmen wurden aus dem aktuellen Edit entfernt. Die vorbereitete Infomaniak-index.html verweist auf die neue Datei; die frueheren versionierten Videos bleiben erhalten.

Smooth Hard Edit 05 (7. Dezember 2026): gleicher 20-Sekunden-Ingame-Zusammenschnitt jetzt mit 60 FPS, kontinuierlichen weichen Zoombewegungen, kurzen Ueberblendungen innerhalb der Spiele und sauberen Beat-Schnitten beim Spielwechsel. Die Schwarzblenden und Zoomspruenge aus Edit 04 sind entfernt. Komplett neue haertere eigene Phonk-Musik mit verzerrtem Bass und kraeftigerer Kick. Aktueller Player und vorbereitete Infomaniak-Startseite zeigen Edit 05.

Phonk Edit 06 (8. Dezember 2026) verwendet den veroeffentlichten Track [Phonk von APALONBeats](https://pixabay.com/music/phonk-phonk-633765/) unter der Pixabay Content License. Der 24-Sekunden-Ausschnitt ersetzt die selbst synthetisierte Musik; Bildwechsel sind bei unveraendertem Musiktempo auf 120 BPM neu gerendert, weiterhin mit 60 FPS. Song und Lizenz sind auf der Player-Seite verlinkt; keine separate Audiodatei wird veroeffentlicht.

GTA-7-Spielbuttons (8. Dezember 2026): Die vorbereitete Infomaniak-Startseite und der GitHub-Spiele-Hub starten standardmaessig die Hundeversion unter /gcd1/. Karte, Details, Spielbilder und strukturierte Daten kennzeichnen Grand City Dog 1 als Hundeversion. Die Menschenversion /damiancity/ bleibt separat erreichbar. Die Spielexporte und Spielstaende bleiben unveraendert.

GCD-1-Arsenal (8. Dezember 2026): Raketenwerfer (6), neue RPG (8) und fiktive AK 14 (9) sind regulär auswählbar. Eigenes Magazin, Nachladen, Dauerfeuer für AK 14 und kollidierende Explosivprojektile. Modelle erhalten eigene Holz-, Metall- und Kunststoffoberflächen, die auch nach Mesh-Zusammenfassung erhalten bleiben. 31 Tests am exportierten PCK bestanden: Waffenwahl, Munition, Nachladen, Wandkollision, Explosions-Sichtschutz, begrenzte Effekte und getrennte Flugberechtigung. Web-/Godot-Downloads und Cache-Manifest werden zusammen aktualisiert.

Stadtupdate 08.12.2026: Hundeversion mit 240 Bewohnern, 90 Autos, 36 Velos, treffbaren Radfahrern, fünf Fahndungsstufen, maximal sieben Polizeieinheiten und zwei Helikoptern, SWAT ab Stufe vier. Neue begrenzte Raketen-/Raucheffekte, Waffen-, Motor-, Aufprall-, Schritt- und Helikoptersounds, feinere Waffenoberflächen und 4x MSAA im Details-Profil. 42 Gameplay-Prüfungen decken unter anderem Eskalation, Luftunterstützung, Sichtschutz, Radfahrerreaktion und Effektgrenzen ab. Menschliche Stadtversion erhält feinere Schatten und dezente Farbkorrektur; Subcraftica einen kantenabhängigen Postprozess und schwächere Caustics, ohne Spielstände zu ändern. Spendenbereich ist vorbereitet, aber ohne vom Eigentümer angegebenen Zahlungslink verborgen (support-config.json). Desktop-Damiancraft unverändert, da nur fertige Release-Dateien vorliegen. Among-Us-Fix ist im zugehörigen Sites-Quellrepository separat veröffentlicht.

GCD-1-Leistungsupdate (8. Dezember 2026): Ferner Verkehr verwendet routengebundene grobe Simulation ohne Kollisionsabfragen; nahe Interaktionen und sichtbare Treffer-Collider bleiben erhalten. Profilabhaengige Verkehrs-Sichtweite, gedrosselte ferne NPC-Animationen und automatische 3D-Aufloesung/Schatten/MSAA-Anpassung mit Hysterese. Browser-Standardprofil Schnell wird jetzt tatsaechlich angewandt. Gesamte Bevoelkerung und Fahrzeuge bleiben erhalten, vorhandene Spielstaende und manuelle Profile werden weiter geladen.

Spieleportal (9. Dezember 2026): Helle Oberfläche mit violetten, türkisfarbenen und limettengrünen Akzenten; alle fünf bisherigen Spiele, Suche/Kategorien, Merkliste und lokale zuletzt geöffnete Spiele. Stumme echte Ingame-Vorschauen laden erst nach Zeiger-/Tastaturabsicht oder explizitem Vorschauklick auf Touchgeräten; nur eine Vorschau gleichzeitig, automatische Wiedergabe aus bei reduzierter Bewegung/Datensparen. Der Katalog docs/site-assets/games.json ist um weitere Spiele erweiterbar; Anleitung unter docs/setup/SPIELE_HINZUFUEGEN.md. Das vorhandene site-v3.js aktualisiert die aktuelle Infomaniak-Startseite nach erfolgreichem Laden von Portal-HTML/CSS/JS; bei fehlgeschlagenen Assets bleibt die alte Seite bestehen. Vollständige statische index.html bleibt über den Downloadhelfer verfügbar. Keine Änderungen an den Spielen oder gespeicherten Spielständen. Spenden bleiben ohne öffentlichen Eigentümer-Zahlungslink verborgen.

Portal-Design 2 (9. Dezember 2026): dunkles Arcade-Portal mit kompakter Seitenleiste/Suche, violetten Akzenten, dichteren Bildkarten und ueberlagerten Spieltiteln. Eigene Damiancraft-Marke bleibt erhalten; keine CrazyGames-Logos oder Assets uebernommen. Alle fuenf Spiele, Katalog, Vorschaulogik und lokale Merkliste/Verlauf bleiben erhalten. Neue Darstellung unter portal-v2.css/js, bestehende Infomaniak-Startseite wird weiterhin ueber site-v3.js aktualisiert.

Webgames (10. Dezember 2026): Portalmarke und Browser-Titel heissen Webgames, die Domain bleibt damiancraft.com und das Spiel Damiancraft behält seinen Namen. Neue eigene W-/Play-Symbole. Vorschaumedien mit 30 fps, H.264 Constrained Baseline, ohne B-Frames, kurzem GOP und Soft-Loop; kleine Karten bekommen 480x270, die große Subcraftica-Karte optional 768x432. Wiedergabe zeigt erst einen dekodierten Frame, setzt pausierte Clips fort, puffert maximal drei Videos und verhindert veraltete Startanfragen sowie Flackern am Kartenrand. Alte Merkliste und Spielstaende bleiben erhalten.
Der vorhandene Phonk-Trailer wurde zusaetzlich auf 960x540/30 fps mit unveraenderter AAC-Musik umgerechnet; die Datei ist rund ein Drittel kleiner.

Neue Spiele auf Webgames: WORLDGLITCH aus der bereitgestellten Standalone-Datei als Browser-Solospiel unter /worldglitch/; sein Multiplayer benoetigt einen separat laufenden Node/WebSocket-Server. AFTERSHIFT wird auf Wunsch des Eigentuemers oeffentlich ueber die vorhandene Sites-Adresse verlinkt. Beide mit echten Spielaufnahmen, Vorschaubildern, Infokarten und Galerie. Der Katalog und die statischen Startseiten enthalten nun sieben Spiele. Neuer 24-Sekunden-Trailer mit Gameplay aus allen sieben Spielen und unveraenderter Phonk-Musik.

## Webgames: kurze Runden mit Freunden

Der Katalog stellt fünf Partyspiele voran: Fang mich, Shopping Cart Chaos,
Cheese Heist, Teppan Chaos und 3D Among Us. Gruppengröße, tatsächliche Raumkapazität
und Beitrittsschritte helfen bei der Auswahl. Alle sieben Online-Spiele werden
als solche gefiltert; zwei längere Onlinewelten und drei Solospiele bleiben erreichbar.
Damiancraft wird im Portal nicht mehr beworben. Alte Releases bleiben erhalten.

Die neue Oberfläche liegt in `docs/site-assets/portal-v4.css/js`. Der bisherige
`portal-v3.js`-Pfad bleibt als Einstieg für vorhandene Infomaniak-Dateien bestehen.
`node tools/build-party-portal.cjs` erzeugt die vier identischen Startseiten aus
`portal-source/index.template.html` und dem Katalog, einschließlich Offline-Rückfall,
strukturierten Daten und Prüfsummen. Anleitung: `docs/setup/SPIELE_HINZUFUEGEN.md`.

Cheese Heist und Cart Chaos lassen Raumcodes mit Enter absenden. Ihre Raumcodes
sind auswählbar; Clipboard-Sperren verhindern das manuelle Kopieren nicht mehr.
Die Portal-Überarbeitung verbessert Auswahl und Einstieg. Sie ist keine Behauptung,
dass Grafik oder Bildrate sämtlicher Spiele überarbeitet wurden.

Portal-Prüfung: `node tools/test-party-portal.cjs` mit installiertem Playwright
und Chromium; `CHROMIUM_PATH` kann den Browserpfad vorgeben. Die 55 Browserchecks
decken Gruppenfilter, Suche, Spielstände, Clipboard-Sperren, mobile Layouts,
Vorschauen, Offline-Katalog, statischen Rückfall und die alte Einstiegs-URL ab.
