# Fang mich! — Webgames

3D-Entenfangspiel aus dem vom Eigentümer bereitgestellten Archiv `Fang-mich.zip`.

- Im Browser: `https://jpk-hash.github.io/damiancraft-downloads/fang-mich/`
- Solo: sechs Welten, ein bis fünf Bots, Runden von 60 Sekunden.
- Online: bis zu sechs Enten über den gemeinsamen Webgames-WebSocket-Server.
  Raum erstellen, Code teilen und zusammen starten. Der Gastgeber bleibt im Spiel.
  Der erste Serverstart kann etwa eine Minute dauern.
- Ein eigener Node.js-Server für private Runden ist im Originalarchiv enthalten.
  Siehe `Liesmich.txt` im Archiv. Er ist für den Solo-Modus nicht erforderlich.

Die eingebetteten Third-Party-Lizenzen im HTML bleiben erhalten. Das Originalarchiv
wird unverändert zum Download angeboten. Im veröffentlichten HTML wurden nur die
Downloadpfade `/download` und `/server.zip` auf relative Links angepasst,
damit sie innerhalb des GitHub-Pages-Unterordners funktionieren.

## Prüfung

Die vorherige Version wurde im Browser mit sechs Enten (fünf Bots) gespielt. Ein PeerJS-Raum konnte
angelegt werden; der Beitritt eines zweiten Browsers ließ sich in der Cloud-
Testumgebung nicht bestätigen. Daher ist die direkte Online-Verbindung hier nicht
als erfolgreich getestet ausgewiesen. Dieser frühere Stand ist durch den gemeinsamen Server ersetzt: getrennte Clients
können jetzt am öffentlichen Server Raumdaten in beide Richtungen austauschen.

## Update: sechs Welten und Parkour

Aktualisiert aus dem vom Eigentümer bereitgestellten Archiv `Fang-mich(1).zip`.
Es ergänzt drei Welten, Doppelsprung, Rutschen, Wallruns und lokale XP, Münzen,
Skins und Erfolge. Das aktuelle Originalarchiv ist unter dem bisherigen Downloadnamen
`Fang-mich.zip` erreichbar. Die Spieladresse und vorhandene Browsereinstellungen bleiben
erhalten; das neue Profil wird unter `fangmich-profile-v2` im selben Browser gespeichert.

Geprüft in dieser Version: Auswahl aller sechs Welten, Doppelsprung und Rutschen
über Tastatur und Touch-Buttons, Rundenergebnis mit XP/Münzen sowie Speichern und
Neuladen des Profils. Sprache und Bot-Auswahl werden weiterhin berücksichtigt.
