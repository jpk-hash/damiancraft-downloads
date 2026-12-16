# Weitere Spiele zu Webgames hinzufügen

Die neue Startseite liest ihre Spielkarten aus `docs/site-assets/games.json`. Du brauchst keine neue Karte in HTML zu programmieren.

1. Lege dein fertiges Browserspiel in einem eigenen Ordner an, zum Beispiel `docs/mein-spiel/index.html`. Lade alle dazugehörigen Dateien mit hoch. Bestehende Spieleordner nicht überschreiben.
2. Lege ein Vorschaubild unter `docs/site-assets/images/` ab. WebP oder JPEG mit etwa 640 × 360 Pixeln reicht für die Karte.
3. Lege einen kurzen Gameplay-Clip unter `docs/site-assets/previews/` ab. Empfehlung: MP4/H.264, 3–6 Sekunden, ohne Ton, 30 Bilder pro Sekunde. Für kleine Karten sind 480 × 270 Pixel im H.264-Baseline-Format ausreichend. Eine größere Variante kann zusätzlich unter `previewLarge` verlinkt werden.
4. Ergänze in der Liste `games` in `docs/site-assets/games.json` einen Eintrag nach dem folgenden Muster. Zwischen den Einträgen muss ein Komma stehen. Die `id` muss neu und eindeutig sein.
5. Speichere die Änderungen auf GitHub im Branch `main`. Nach erfolgreichem Pages-Deployment die Startseite neu laden. Die neue Karte erscheint automatisch – auch auf der bestehenden Infomaniak-Startseite.

```json
{
  "id": "mein-spiel",
  "title": "Mein Spiel",
  "subtitle": "Ein kurzer Satz zum Spiel.",
  "url": "https://jpk-hash.github.io/damiancraft-downloads/mein-spiel/",
  "image": "images/mein-spiel.webp",
  "preview": "previews/mein-spiel.mp4",
  "categories": ["abenteuer"],
  "platform": "browser",
  "badge": "Neu dabei",
  "accent": "#00b6c6",
  "description": "Beschreibe hier dein Spiel und was man darin machen kann.",
  "controls": "WASD bewegen · Leertaste springen",
  "gallery": ["images/mein-spiel-bild-1.webp"]
}
```

Kategorien: `abenteuer`, `bauen`, `action`, `mehrspieler`. Mehrere sind möglich. `platform` ist `browser` oder `download`. Alle Spielelinks müssen mit `https://` beginnen. Bilder und Videos beziehen sich auf den Ordner `docs/site-assets/`.

Das Portal bietet keine öffentliche Uploadfunktion: Änderungen an deinen Spielen bleiben in deinem GitHub-Konto. Besucher brauchen kein Konto, um die Karten zu öffnen.

## Infomaniak und Speicherplatz

Die aktuelle Infomaniak-Seite lädt bereits `site-v3.js` von GitHub. Diese Datei lädt auf der Startseite die neue Portaloberfläche. Bilder und Clips bleiben auf GitHub, sodass dafür kein zusätzlicher Infomaniak-Speicher nötig ist. Falls die Portaldateien nicht erreichbar sind, bleibt die bisherige Startseite erhalten.

Für eine vollständige Umstellung, einschließlich der statischen HTML-Inhalte und Metadaten, kann zusätzlich `damiancraft-modern.html` als `index.html` bei Infomaniak hochgeladen werden. Die Datei ist kleiner als die bisherige Startseite. Der Downloadhelfer `website-update.html` liefert weiterhin genau diese Datei mit dem Namen `index.html`.

## Spenden

Der Spendenbereich bleibt verborgen, bis ein öffentlicher HTTPS-Zahlungslink des Eigentümers in `docs/site-assets/support-config.json` hinterlegt ist. Niemals Passwörter, private Schlüssel oder Kontozugangsdaten in den Katalog schreiben.

Mit `"featured": true` kann genau ein Spiel als hervorgehobenes Titelspiel markiert werden.
Es bekommt auf kleinen Bildschirmen die breite erste Karte. Ohne diese Angabe bleibt
Subcraftica das Titelspiel. Der goldene Spendenlink in der festen oberen Leiste
und der Spendenbereich verwenden denselben freigegebenen Revolut-Link.


## Start auf der bestehenden Infomaniak-Seite

Die im alten HTML verlinkte `site-v3.css` stellt vor dem ersten Bild eine neutrale
Webgames-Ladeansicht dar. `site-v3.js` lädt das Portal und aktiviert die alte Seite
nur bei einem Fehler als Rückfallebene. Ohne JavaScript wird sie nach acht Sekunden
wieder sichtbar. Ein hängender Portal-Aufruf wird nach zehn Sekunden abgebrochen.
Die vollständige `damiancraft-modern.html` kann weiterhin die alte Infomaniak-
`index.html` ersetzen; damit entfällt dieser nachträgliche Seitenwechsel vollständig.
