# Damiancraft, Damiancity und Grand City Dog 1

Die bisherigen Damiancraft-Downloads bleiben unter [Releases](https://github.com/jpk-hash/damiancraft-downloads/releases) erreichbar.

## Zwei getrennte Browser-Spiele

- [Damiancity V20](https://jpk-hash.github.io/damiancraft-downloads/damiancity/): bisheriges Stadtspiel.
- [Grand City Dog 1 / GCD 1](https://jpk-hash.github.io/damiancraft-downloads/gcd1/): eigenständige Hundeversion in dritter Person.
- [Alle Spiele](https://jpk-hash.github.io/damiancraft-downloads/).

GCD 1 übernimmt die vorhandene Stadt, Fahrzeuge, Waffen, Autodiebstahl, Polizeiverfolgung, Jobs, Busse, Lifte und die Garage. Dazu kommen sechs wählbare Hunderassen mit Vorschau, vierbeinige Laufanimationen, Bellen, Schnüffeln, Sprintausdauer sowie Kameras und Fahrzeugdarstellung für den Hund. Waffen sind am Geschirr befestigt. Die Hundeversion hat eigene Spielstände und verändert Damiancity nicht.

Die Spiele benötigen einen Desktop-Browser mit WebGL 2, Tastatur und Maus. Der Export ist ohne Threads gebaut und benötigt keine COOP/COEP-Header. Spielstände liegen lokal im jeweiligen Browserprofil; es gibt keine Onlinekonten.

Die Grafik und Figuren bleiben stilisierte Prototypen. GCD 1 erreicht keinen Fotorealismus und bildet nicht den gesamten Umfang von GTA V oder GTA VI nach.

## Hosting und Downloads

GitHub Pages veröffentlicht `main`, Verzeichnis `/docs`. Bestehende Einstellungen bleiben erhalten. Keine Domain- oder DNS-Änderungen erforderlich.

Unter [GCD-1-Downloads](https://jpk-hash.github.io/damiancraft-downloads/gcd1/downloads.html) liegen der vollständige Godot-Quellstand, der Webexport und eine vorbereitete Startseite mit zusätzlichem GCD-1-Link für damiancraft.com. Die Startseite kann als kleine `index.html` ins bestehende Infomaniak-Starterhosting geladen werden; die Spieldateien bleiben auf GitHub Pages.

## Prüfung

GCD 1: 44 Prüfungen für Hunderassen, Kamera, Ganganimation, Waffen, Verfolgung, Autodiebstahl, Fahrzeuge, Bus, Lift, Vorschau und getrennte Spielstände. Zusätzlich 39 Prüfungen für Garage, Fahrräder, GPS und Fahrlicht. Der Webexport wird in Chromium mit WebGL 2 und echter Tastatureingabe geprüft.

## Lizenzen

Godot Engine: MIT, siehe `docs/gcd1/GODOT_LICENSE.txt` und `GODOT_COPYRIGHT.txt`. Fotografische CC0-Materialien und Himmel: `docs/gcd1/TEXTURE_SOURCES.txt`. Hundegeometrie wurde prozedural erstellt; keine fremden Spielmodelle werden verwendet.
