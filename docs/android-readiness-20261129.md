# Android-Vorbereitung · 29. November 2026

Markus hat die Fortsetzung für Android angefragt. Die vorhandene gemeinsame
Website und ihre Serverdienste bleiben die Basis. Die Android-Vorbereitung läuft
getrennt vom weiterhin offenen iPhone-Teams-Resume. Diese Bestandsaufnahme ist
keine Freigabe für einen Store-Release, eine Geräteinstallation oder neue
Cloudfunktionen.

## Nachgewiesener Ausgangspunkt

Geprüfte veröffentlichte Quellenbasis: `b83953905233239c0dfedab163284dd6d48025e9`.
`mobile/android` ist weiterhin die Entwicklungsvorschau vom 13. November:
Capacitor 8.6.2, Java 21, Compile/Target SDK 36 und Min SDK 24. Sie lädt die
vorhandene Website, verwendet deren Kontofluss, echtes WebView-Zurück und eine
lokale Fehlerseite. Sie enthält keine heutige native Work-/Dispo-/Scanner-Anbindung.

Die README-Angaben zu neun Sprachen und zum damaligen iOS-Quellstand sind
historisch. Die aktuelle gemeinsame Website hat 17 Kataloge; der Generator
`mobile/scripts/prepare-preview.mjs` verwendet die kanonische Sprachliste.
Die alte Vorschau im Repository ist nicht der Beleg für den installierten
iPhone-Stand Native 1.0(11). Aktuelle native Quellen und Archivverträge werden
durch APP Entwicklung beim Mac-Owner abgeglichen.

Der Server hat Java 21.0.13, Android SDK 36 sowie Build Tools 35.0.0/36.0.0 über
`cinegenius-app-tools`. Bei der Prüfung war kein Androidgerät angeschlossen,
kein Emulator verfügbar und `/dev/kvm` nicht vorhanden. Ein APK-Build ersetzt
deshalb keine Android-Bedienungsprüfung.

## Gemeinsame Teile und tatsächliche Lücken

| Bereich | Bereits vorhanden | Nächster Android-Schritt |
| --- | --- | --- |
| Community, Profile, Firmen, Angebote | Gemeinsame Website, Gestaltung, 17 Kataloge und bestehende Serverrechte | Darstellung, Zurück, Tastatur und Sitzungswechsel in einer echten Android-WebView prüfen |
| Anmeldung | Bestehender Clerk-Kontofluss; `/api/native/v1/session` prüft die aktuelle Sitzung | Anmeldung/MFA, Rückkehr aus externem Browser, Abmelden und Kontowechsel testen |
| Work-Konto | `/api/native/v1/workspace-account` liefert die berechtigten eigenen Locations | Keine vollständige Projekt-Cloud daraus ableiten; Kontobindung und lokale Projektmodelle mit dem heutigen iPhone-Vertrag abgleichen |
| Dispoanalyse | Bestehender Serverpfad `/api/native/v1/genie/[kind]` und gemeinsame Analysekerne | Dateiauswahl, unveränderte Quellenreferenzen, Anfrage/Abbruch, sichtbare Fehler und Ergebnisspeicherung anbinden |
| Teams | Gemeinsame `/api/work/teams`-Dienste und Weboberfläche | Android-Adapter für den tatsächlichen Containervertrag bauen und testen |
| Lokale Projekte und Grundrisse | Heutiger iPhone-Bestand außerhalb dieses alten Preview-Pakets | Versionierte Dateiformate und Konto-/Projektbindung übernehmen; keine automatische Migration oder Synchronisierung versprechen |
| Kamera, Scanner, Standort, Mitteilungen | Gerätespezifische iPhone-Funktionen beziehungsweise getrennte Aktivierungen | Android-Fähigkeiten einzeln prüfen und adapterweise ergänzen; fehlende Funktionen korrekt ausweisen |

Die bestehende Team-Anbindung prüft in `lib/native-work-team-container.ts`
explizit iOS-WebKit-Handler, Konto, Nonce und Lease. Auch Teile der Community-
Navigation erwarten native Handler. Ein HTML-Attribut oder ein nachgebildeter
iOS-Handler allein ergibt keine funktionsfähige oder autorisierte Android-Anbindung.
Darstellungssignale bleiben getrennt von echten Sitzungs- und Datenrechten.

Die Analyse ist gegenwärtig eine serverseitig begrenzte persönliche Testfunktion.
Die Android-Anbindung darf daraus keinen allgemeinen KI-Zugang machen oder
vorhandene Konto-, Sitzungs-, Quellen-, Origin- und Parallelitätsprüfungen lockern.
Keine geheimen Provider-Schlüssel im App-Paket.

## Reihenfolge bis zur ersten nutzbaren Android-Fassung

1. **Grundgerüst nachweisen:** unveränderte Android-Vorschau reproduzierbar bauen,
   APK und Konfiguration prüfen, dann eine passende Android-Testumgebung festlegen.
2. **Aktuelle Verträge abgleichen:** APP Entwicklung liefert die heutigen nativen
   Projekt-/Archiv-/Analyseverträge. Daraus eine konkrete Aufteilung gemeinsamer
   Logik und kleiner iOS-/Android-Geräteadapter festlegen. Kein pauschaler
   Frameworkwechsel und keine Rücksetzung bestehender iPhone-Funktionen.
3. **Einen vollständigen Ablauf bauen:** Anmeldung → Community → Work → ein
   Testprojekt → PDF auswählen → Analyseergebnis prüfen und speichern → App
   schließen und wieder öffnen. Erst mit diesem tatsächlich bedienten Ablauf
   Android-Work als umgesetzt markieren.
4. **Fehlerwege prüfen:** Offline, abgebrochener Upload, fehlgeschlagene Analyse,
   Tastatur, echtes Zurück, Hintergrund/Rückkehr sowie Abmelden/Kontowechsel ohne
   Datenverlust oder fremde Projektanzeige. Synthetische Dokumente und getrennte
   Testdaten verwenden; keine echten Nachrichten oder Einladungen aus UI-Prüfungen.
5. **Danach erweitern:** Teams, Dateien, Scanner/Grundriss und weitere Gerätefunktionen
   anhand derselben Verträge ergänzen. Cloud-, Mail-, Push- und Store-Aktivierungen
   bleiben eigenständige Schritte.

## Zuständigkeit und Belege

WEB CODEX prüft Android-Bauvoraussetzungen und gemeinsame Web-/API-Verträge.
APP Entwicklung koordiniert die aktuellen nativen Quellen und Geräteverträge mit
dem Mac-Owner. Eine zweite parallele Android-Implementierung wurde ausgeschlossen.

Der unveränderte Quellenstand wird außerhalb der aktiven Checkouts gebaut:
`/srv/cinegenius/handoffs/20261129-android-readiness-web/`.
Die drei vorhandenen Konfigurationstests, Erzeugung/Synchronisierung der
Vorschau und der aktuelle Debug-Build sind bestanden (93 Gradle-Aufgaben). Die
Debug-APK-Signatur wurde geprüft; das Paket enthält die korrekte HTTPS-Adresse,
alle 17 lokalisierten Fehleransichten und unveränderte Cookie-/HTTP-Grenzen.
APK und Quellenarchiv sind mit SHA-256 an `receipt.json` gebunden.
Android-Login, Work-Ablauf, Emulator und physische Geräte sind noch nicht geprüft.
Die bestehende Sperre für Release-Builds bleibt erhalten. Keine Änderung an
Produktionsdiensten, Konten, Datenbank oder installierter iPhone-App.
