# Sunset District · Living City 0.5

Ein kostenloser 3D-Sandbox-Prototyp für den Browser. Die Spielmenüs sind auf Englisch. Das ZIP enthält das Spiel und seine Laufzeitbibliotheken. Für den Start brauchst du einen Mac oder PC mit [Node.js LTS](https://nodejs.org/) ab Version 22.13 und einen Browser mit WebGL 2.

## Auf dem Mac starten

1. Entpacke das ZIP und öffne Terminal.
2. Tippe `cd ` inklusive Leerzeichen ein, ziehe den entpackten Ordner **game** ins Terminal und drücke die Eingabetaste.
3. Gib `npm run host` ein. Lass das Terminal offen.
4. Öffne [localhost:3000](http://localhost:3000) und wähle **Enter city**. Falls das Spiel ruckelt, wähle **Settings → Graphics → Balanced** oder **Performance**.
5. Freunde im selben vertrauenswürdigen WLAN öffnen die im Terminal angezeigte Netzwerkadresse. Auf dem Mac muss Node eventuell Zugriff auf das lokale Netzwerk erhalten. Drückt **J**, wählt bei **Change** denselben Raumnamen und tretet demselben Auftrag bei. Für einen Test auf einem Rechner könnt ihr zwei Browserprofile nutzen.

Mit **Ctrl+C** im Terminal beendest du den Server. Der Raumname ist kein Passwort. Der Server ist für ein privates Netzwerk mit Freunden gedacht. Die Cloud-Vorschau ist privat. Der Host muss während des Spiels erreichbar bleiben.

## Erste Runde

Du startest in der Nähe der Aurora Bank. Mit **WASD** läufst oder fährst du, mit **Shift** sprintest oder bremst du. Ziehe die Maus zum Umsehen. Mit **F** steigst du ein und aus. **M** öffnet die Karte. Wähle unter **Banks & shops** ein Ziel und folge der violetten Route. **Find car** zeigt den Weg zu deinem geparkten Auto. Du kannst dich nicht teleportieren. Mit **V** siehst du die Stadt aus der Luft. Die Uhr und laufende Missionen laufen weiter.

- Mit **E** sprichst du am Schalter, am Bauplatz oder mit der Bankkonsole. Mit **T** redest du mit Passanten. Die Sprachausgabe hängt vom Browser und den installierten Stimmen ab.
- Halte **Q** und fahre mit der Maus über eine Waffe. Lass **Q** zum Auswählen los. **1** steckt die Waffe weg, **2** wählt die Startpistole. **3–5** sind nach dem Kauf verfügbar. Ziehe mit der rechten Maustaste zum Zielen, feuere mit links und lade mit **R** nach.
- **H** benutzt ein gekauftes Medkit. Bei mindestens 80 % Schaden kannst du im Auto **G** für eine Notreparatur drücken. **Redline** repariert das Auto vollständig.
- Im Viertel **Canal Row** findest du **Corsa Motors** für Autos, **Iron Point** für Waffen, Munition und Schutzwesten, **Sunny Side** für Essen und **Everwell** für Medkits. Gehe zu Fuß durch die offene Tür bis zum Tresen. Dein neues Auto steht am bisherigen Parkplatz.
- Die Bauaufträge am goldenen Symbol, **Cash Rush** oder ein Bankraub bringen euch Geld. Ausrüstung, Kontostand und Fahrzeugzustand bleiben im Browser gespeichert.

## Blackout im Team

Wählt unter **J** eine Bank und **Blackout**. Teilt euch für die beiden grünen Energiekerne auf. Der erste startet den gemeinsamen Countdown von 210 Sekunden. Aktiviert beide Konsolen in der Bank. Am Tresor muss die Crew dreimal **E** drücken, während der Zeiger im mintgrünen Bereich ist. Ein Fehler kostet fünf Sekunden.

Nehmt mit **E** das Gold und flieht innerhalb von 75 Sekunden. Ein Läufer kann seine Tasche mit **E** an einen nahen Fahrer übergeben. Ein Auto muss durch den violetten Ring, bevor das Gold am Ziel abgegeben werden kann. Schickt dafür einen Fahrer ohne Gold voraus. Das bringt allen 2.100 Dollar extra. Allein kannst du den Ring mit der Beute durchfahren und erhältst 700 Dollar extra.

## Umfang

Die Server synchronisieren die Crew, Fahrzeuge, Ausrüstung am Charakter, gemeinsame Ziele und Auszahlungen. Fußgänger, Verkehr, Fahndung und Treffer laufen lokal. Andere Spieler können nicht getroffen werden. Kinder und Jugendliche sind geschützt. Erwachsene reagieren mit vereinfachter Physik und erholen sich danach. Die Figuren haben geskriptete Verhaltensweisen. Die 136 Geschäfte und sieben Banken sind begehbar. Viele andere Gebäude und kleinere Dekorationen sind Kulisse. Es gibt keinen öffentlichen Onlinedienst.
