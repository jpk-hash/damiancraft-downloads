# Webgames: Anmeldung und genau ein Admin

**Status:** Kostenloses Supabase-Projekt `Webgames Accounts` ist erstellt
(`fymcaziswvpzchcpkgya`, Zürich). Die Datenbank-Einrichtung wurde abgebrochen;
`auth-config.json` bleibt bis zur vollständigen Einrichtung ausgeschaltet. Die GitHub-Pages-
Website allein kann keine Benutzer sicher anmelden oder Adminrechte vergeben.

## Enthalten

- Optionale E-Mail-/Passwort-Anmeldung, Registrierung mit E-Mail-Bestätigung,
  Passwort-Reset mit PKCE und Abmeldung auf diesem Gerät.
- Ein Admin-Konto, fest über seine Benutzer-UUID gebunden. Alle anderen Konten
  sind normale Spieler. Keine Adminrechte für den ersten registrierten Besucher.
- Der Adminbereich zeigt die Anzahl registrierter und bestätigter Konten.
  Diese Abfrage ist auch auf dem Server geschützt.
- Keine Änderung an den Spielständen der einzelnen Spiele. Die Anmeldung ist
  kein gemeinsamer Cloud-Spielstand und lädt keine Spieledateien hoch.
- Das Auth-Modul lädt erst bei einem Klick auf „Anmelden“, einer vorhandenen
  Sitzung oder einem Bestätigungs-/Reset-Rücksprung. Ausfälle des Dienstes
  blockieren die Spiele nicht. Ohne konfigurierte Anmeldung gibt es kein
  Passwortformular und keine Auth-Anfragen.

## Einrichtung

1. Einen eigenen Supabase-Cloud-PostgreSQL-Dienst auf einem kostenlosen Tarif
   verbinden oder anlegen. Ein vorhandenes fremdes Projekt nicht ungeprüft
   verwenden. Es ist kein kostenpflichtiges Hosting für das Portal nötig.
2. In der SQL-Verwaltung als Datenbank-Eigentümer `001-owner-auth.sql` ausführen.
   Danach den E-Mail-Platzhalter in `002-bind-owner.sql` privat ersetzen und das
   Skript ausführen. Die Adresse wird reserviert; nur ein durch Supabase bestätigtes
   Konto mit dieser Adresse wird automatisch an die einzige Admin-UUID gebunden.
   Die echte E-Mail-Adresse gehört nicht ins öffentliche Repo.
3. Unter Authentication E-Mail-/Passwort-Registrierung und **Confirm email**
   aktivieren. Sichere E-Mail-Änderungen aktivieren. Passwort-Mindestlänge auf
   mindestens 10 Zeichen setzen. Die serverseitige Rate-Limit-Konfiguration
   und den Bot-Schutz passend zum öffentlichen Portal einrichten.
4. Site URL: `https://damiancraft.com/`. Als exakte Redirect URLs eintragen:
   - `https://damiancraft.com/`
   - `https://www.damiancraft.com/`
   Keine frei wählbaren externen Rücksprungadressen ergänzen.
5. E-Mail-Versand für die tatsächlichen Besucher konfigurieren und ausprobieren.
   Der Supabase-Testversand kann auf Organisations-Adressen und kleine Limits
   beschränkt sein; er ist kein Nachweis, dass öffentliche Registrierungen
   E-Mails erhalten. Für öffentliche Konten einen geeigneten SMTP-Dienst
   konfigurieren und die Bestätigungs-/Reset-Vorlagen auf Webgames abstimmen.
   SMTP-Zugangsdaten nur beim Anbieter speichern.
6. In `docs/site-assets/auth-config.json` die Projekt-URL und **nur den
   öffentlichen Publishable-/Anon-Key** eintragen und `enabled` auf `true`
   setzen. Ein `service_role`-Key, ein Secret-Key, Datenbank-/SMTP-Passwörter
   oder persönliche Zugangstokens dürfen niemals in diese Datei oder ins Repo.
7. Nach erfolgreich geprüfter Einrichtung die Website veröffentlichen. Der Besitzer
   erstellt sein Konto und bestätigt die E-Mail-Adresse. Der private Trigger bindet
   die UUID einmalig; eine spätere Registrierung kann sie nicht übernehmen.
8. Der Besitzer meldet sich erneut an: Der Button zeigt „Admin“. Mit einem
   zweiten normalen Konto müssen Admin-Button und Admin-API gesperrt sein.
   Abmeldung, Bestätigung und Passwort-Reset auf den echten erlaubten Domains
   prüfen. Erst dann ist die Einrichtung vollständig.

Wenn bereits ein anderer Besitzer gebunden ist, verweigert das zweite Skript
stille Übernahmen. Ein Besitzerwechsel erfordert eine ausdrückliche Änderung
über den privilegierten Datenbank-Zugang. Eine normale Browser-Sitzung, ein
selbst gesetztes `role: admin` in Benutzer-Metadaten und Änderungen im lokalen
Speicher können diese Bindung nicht ändern. Die private Besitzer-Tabelle ist
nicht für normale Konten lesbar oder beschreibbar; maximal eine Zeile ist erlaubt.

## Entwicklung und Prüfung

Der Quellcode und die genaue SDK-Version stehen im Ordner `client/`.

```sh
cd docs/setup/auth/client
npm ci
npm run build
npm run test:security
npm run test:browser
```

Der Sicherheitstest verwendet eine lokale PostgreSQL-Instanz über PGlite und
prüft die tatsächlichen SQL-Dateien: RLS/Schema-Zugriff, normale Benutzer,
Metadaten-Fälschungen, unbestätigte Adressen, Einzigartigkeit des Besitzers und
Zugriff auf die Admin-Abfrage. Der Browser-Test verwendet einen ausdrücklich
simulierten Auth-Dienst. Er testet Formulare, Anmeldung, Rollenanzeige, Reset,
Abmeldung, responsive Darstellung und den bestehenden Infomaniak-Startpfad.
Diese Tests ersetzen keine End-to-End-Prüfung des eingerichteten echten Dienstes
oder der Zustellung von Bestätigungs- und Reset-E-Mails.

Anmeldeformulare sind auf damiancraft.com und www.damiancraft.com beschränkt.
Die GitHub-Pages-Kopie verweist für die Anmeldung auf damiancraft.com; so liegen
Sitzungen nicht im selben Browser-Origin wie die separat gehosteten Spiele.

Sitzungen werden vom Supabase-SDK im lokalen Browser-Speicher unter
`webgames-account-v1` verwaltet. Tokens werden nur an die konfigurierte
Supabase-Projekt-URL gesendet. Es gibt keine öffentliche Client-API zum
Ernennen weiterer Administratoren.
