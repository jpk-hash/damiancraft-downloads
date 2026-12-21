# Spiele zu Webgames hinzufügen

Webgames konzentriert sich auf kleine, chaotische Browserspiele mit Freunden.
Fang mich, Shopping Cart Chaos, Cheese Heist, Teppan Chaos und 3D Among Us stehen
vorne. Onlinewelten und Solospiele bleiben unter den entsprechenden Filtern.
Damiancraft ist aus dem Katalog entfernt; vorhandene Releases bleiben archiviert.

## Ein neues Spiel aufnehmen

1. Lege das fertige Spiel in einem eigenen Ordner an, zum Beispiel
   `docs/mein-spiel/index.html`. Bestehende Spielordner und Spielstand-Schlüssel behalten.
2. Lege ein gut lesbares Vorschaubild unter `docs/site-assets/images/` ab.
   Etwa 640 × 360 Pixel als WebP reicht. Logos werden vollständig angezeigt.
3. Ergänze optional einen echten, kurzen Gameplay-Clip: MP4/H.264, 3–6 Sekunden,
   ohne Ton, 30 fps und etwa 480 × 270 Pixel. Er wird erst bei Vorschau-Absicht geladen.
4. Ergänze einen eindeutigen Eintrag in `docs/site-assets/games.json`.
   Das Wurzelfeld `catalogVersion: 4` beibehalten. Beispiel:

```json
{
  "id": "mein-partyspiel",
  "title": "Mein Partyspiel",
  "subtitle": "Ein kurzer, konkreter Satz zum Spiel.",
  "url": "https://jpk-hash.github.io/damiancraft-downloads/mein-spiel/",
  "image": "images/mein-spiel.webp",
  "preview": "previews/mein-spiel.mp4",
  "categories": ["mehrspieler", "action"],
  "platform": "browser",
  "badge": "2–4 Spieler",
  "accent": "#70e8dc",
  "description": "Was macht ihr gemeinsam? Was ist das Ziel?",
  "controls": "WASD bewegen · Leertaste springen",
  "gallery": ["images/mein-spiel-bild-1.webp"],
  "online": {
    "min": 2,
    "max": 4,
    "party": true,
    "round": "3 Minuten",
    "guide": "Online → Raum erstellen → Code teilen → starten."
  }
}
```

`online` nur eintragen, wenn Erstellen, Beitreten und gemeinsames Spielen mit
getrennten Clients funktionieren. Spielerzahl, Rundendauer und Anleitung müssen
zum tatsächlichen Spiel passen. `party: true` kennzeichnet kurze gemeinsame
Runden; `party: false` längere Onlinewelten. Bei Solospielen `online` weglassen.
Eine Kategorie oder ein Menüknopf allein stellt keinen Multiplayer-Server bereit.

Kategorien sind `abenteuer`, `bauen`, `action` und `mehrspieler`. Links müssen
HTTPS verwenden. Medienpfade beziehen sich auf `docs/site-assets/`.

5. Im Repository-Stamm ausführen:

```sh
node tools/build-party-portal.cjs
```

Das erzeugt vier identische statische Startseiten, eingebettete Katalogdaten als
Rückfall bei Netzwerkproblemen, strukturierte Daten und die aktualisierten
Portal-Prüfsummen. Die HTML-Datei bleibt unter der Starterhosting-Grenze von
34.965 Bytes. Der Build benötigt nur Node.js, keine zusätzlichen Pakete.

6. Änderungen auf `main` veröffentlichen und das erfolgreiche Pages-Deployment
   prüfen. Die Karten werden auch aus dem Katalog nachgeladen. Suche, Gruppenfilter
   und Merkliste funktionieren mit dem eingebetteten Katalog weiter, wenn dessen
   Netzwerkabruf fehlschlägt. Ohne JavaScript bleiben alle direkten Links sichtbar.

## Bestehendes Infomaniak-Hosting

Die vorhandenen `site-v3.js`-/`portal-v3.js`-URLs führen zur aktuellen
`portal-v4.js`-Oberfläche. Die alte Seite wird bei erfolgreichem Laden ersetzt;
bei ausgefallenen Assets bleiben ihre vorhandenen Links benutzbar.
`docs/setup/damiancraft-modern.html` kann zusätzlich als `index.html` bei
Infomaniak hochgeladen werden. Medien bleiben auf GitHub Pages.

## Pflege und Qualität

Vor dem Aufnehmen eines Partyspiels prüfen: zwei getrennte Spieler, korrekte
Raumcodes, klare Steuerung, Rundenergebnis, erneuter Start und Verlassen eines
Raums. Kleine Gruppen sollen ohne Installation und ohne Konto starten können.
Kapazitätsangaben sind technische Raumgrenzen, keine Leistungszusage für jedes Gerät.
Der kostenlose Spielserver kann beim ersten Start etwa eine Minute brauchen.

Spielzustand bleibt beim jeweiligen Spiel. Das Löschen von Portal-Merkliste und
Verlauf löscht keine Spielstände. Die freigegebenen Revolut-Spendenlinks bleiben
sichtbar; Änderungen erfolgen über `support-config.json`. Keine Zugangsdaten in
Katalog oder HTML eintragen.
