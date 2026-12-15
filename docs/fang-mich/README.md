# Fang mich! — Webgames

3D-Entenfangspiel aus dem vom Eigentümer bereitgestellten Archiv `Fang-mich.zip`.

- Im Browser: `https://jpk-hash.github.io/damiancraft-downloads/fang-mich/`
- Solo: drei Welten, ein bis fünf Bots, Runden von 60 Sekunden.
- Online: direkte PeerJS/WebRTC-Verbindungen mit bis zu sechs Spielern. Benötigt
  einen erreichbaren PeerJS-Signalisierungsdienst und eine Netzwerkverbindung,
  die WebRTC zulässt. GitHub Pages führt keinen eigenen WebSocket-Spielserver aus.
- Ein eigener Node.js-Server für private Runden ist im Originalarchiv enthalten.
  Siehe `Liesmich.txt` im Archiv. Er ist für den Solo-Modus nicht erforderlich.

Die eingebetteten Third-Party-Lizenzen im HTML bleiben erhalten. Das Originalarchiv
wird unverändert zum Download angeboten. Im veröffentlichten HTML wurden nur die
beiden Downloadpfade `/download` und `/server.zip` auf relative Links angepasst,
damit sie innerhalb des GitHub-Pages-Unterordners funktionieren.

## Prüfung

Solo wurde im Browser mit sechs Enten (fünf Bots) gespielt. Ein PeerJS-Raum konnte
angelegt werden; der Beitritt eines zweiten Browsers ließ sich in der Cloud-
Testumgebung nicht bestätigen. Daher ist die direkte Online-Verbindung hier nicht
als erfolgreich getestet ausgewiesen. Es wurde kein eigener Server veröffentlicht.
