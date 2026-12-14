# Gemeinsame Work-Werkzeuge · 14. Dezember 2026

Vorbereitet in einer getrennten Arbeitskopie auf `ebd6abc5`. Keine Veröffentlichung, Main-Integration, Datenmigration oder Änderung echter Konten. Der gesonderte Anmeldefix ist nicht Bestandteil dieses Pakets.

## Verhalten

- Ein Werkzeugkatalog: Moodboards, Grundrisse, Shotmaker, Continuity. Ohne neue native Capability bleibt Continuity eine verständlich bezeichnete App-Funktion ohne scheinbaren Startknopf.
- „Auf diesem Gerät“ ist ein untergeordneter Einstieg in der Projektübersicht. Projektanlage, bestehende Teams und Teamverwaltung bleiben erreichbar, auch bei noch keinen Teams.
- Ein gemeinsames „Hinzufügen“-Menü im geöffneten Projekt ersetzt den zweiten Projektkatalog und die allgemeine Erstellungsleiste im Editor. Die drei vorhandenen Erstellungswege behalten das ausgewählte Projekt und den bestehenden Entwurfsschutz. Spezifische Neu-Aktionen in Werkzeuglisten bleiben erhalten.
- Datei-Upload aus einem Werkzeug landet in einem normalen Ordner desselben Projekts und zeigt anschließend das bestätigte Ziel. Wiederaufnahme bleibt an den bereits gewählten Ordner gebunden.
- Native Scan-/Continuity-Aktionen nennen ausdrücklich die lokale Projektwahl. Keine automatische Verbindung, ID-Übertragung oder Vermischung von lokalen und Website-Projekten.
- 17 Web-Sprachkataloge ergänzt; zusätzlich nur die zwei vereinbarten `NativeRoomScanner`-Schlüssel aus dem aktuellen App-Kandidaten übernommen.

## App-Vertrag

Die bestehende siebenfeldrige `__cgNativeWorkBrowserContainer`-Bindung bleibt unverändert. Nur eine zusätzliche Capability `__cgNativeWorkTools` mit exakt `version` und `destinations` wird akzeptiert. Pflichtziele sind `deviceFiles` und `continuity`, `scan` ist optional; unbekannte/duplizierte Werte werden verworfen. Die Capability benötigt weiterhin den gültigen bestehenden `/work`-Container.

`openNative` wird nur aus einer aktuellen, bereiten und prüfbaren Sitzung mit frischer UUID versendet: exakt die sieben Bindungsfelder, `action` und `destination`. Kein URL-, Datei- oder Projektpayload, kein vorgeschalteter Web-Leave. Native übernimmt den vorhandenen Entwurfsschutz einmal und prüft danach den Kontext nochmals. Cover/Wiederaufnahme startet keine vorgemerkte Aktion automatisch.

Der übergebene Native-Quellenstand wurde vollständig gegen sein Manifest geprüft. Ursprung, Hauptframe, Konto/Sitzung, Lease, aktive Darstellung, Hardwareverfügbarkeit, Replay-Schutz und Kontextnachprüfung wurden lesend gegengeprüft. Dies ist kein Beleg für einen realen Geräteablauf. APP hat umgekehrt Bridge, Hook, Integration und gemeinsamen Werkzeug-/Projektpfad gelesen; zunächst kein konkreter Befund, letzte CSS-Nacharbeit wird separat gebunden.

## Prüfungen und Grenzen

- 84 gezielte Bridge-/Routingfälle bestanden, einschließlich alter Reader, falscher/fehlender Capability, Hardwareziele, exakter Nachrichtenschlüssel, fehlender Bereitschaft, Entwurfsschutz und Cover/Wiederaufnahme.
- 33 tatsächliche Chromium-Navigationskonfigurationen bestanden: normaler Browser, alter Reader, neuer Reader ohne/mit Scanner, Teamverwaltung, Menübedienung und 17 Sprachen bei 320 px. Native Handler, Auth und Speicher sind künstliche Adapter; React-Komponenten und lokale SQL-Verträge sind echt.
- Vier zusätzliche tatsächliche Speicherabläufe bestanden: Moodboard, Grundriss und Shotmaker mit bestätigter Datei-Verknüpfung sowie Upload aus dem Grundrissordner in ein sichtbares normales Ziel desselben Projekts.
- 17 Kataloge/13.795 Schlüssel, gemeinsame Designprüfung (22 Fälle) und gezieltes ESLint bestanden.
- Die letzte mobile Sichtprüfung fand einen zu engen Projekttitel und ein links angeschnittenes Menü. Eng auf die Projektleiste unter 640 px begrenzt korrigiert; alle 33 abschließenden Browserkonfigurationen bestanden einschließlich beider horizontaler Menükanten in 17 Sprachen. Die vier Speicherabläufe binden denselben Produktcode; danach änderte sich ausschließlich diese CSS-Regel.
- Erste eigenständige Typprüfung am lokalen Standardlimit von 2 GB mit OOM abgebrochen; zweiter Lauf mit lokalem 4-GB-Rahmen endete ohne Compilerdiagnose mit 143; kein bestandener Typnachweis daraus. Beide Versuche bleiben getrennt vom nachfolgenden vollständigen Next-Bau. Keine Anbieter-/Tarif-/Produktionsänderung.
- Frühe Browserprüfannahmen korrigiert: DOM-Markierung erst nach vorhandenem Dokument, erwartete Commit-Vorprobe `uploadNotConfirmed` ist kein endgültiger Speicherfehler, Datei-Verknüpfung statt Zwischenstatus abwarten. Ursprüngliche Fehlprotokolle bleiben erhalten.
- Keine echte Anmeldung, Kundenmail, gehostete Mutation, Veröffentlichung, Apple-Installation oder physische iPad-/Android-/Safari-Abnahme. PostHog-Fehlerleserecht steht weiterhin nicht zur Verfügung, der tägliche Prüfagent bleibt aus.

Prüfunterlagen: `/tmp/cg-work-tools-20261214/` sowie `/tmp/cg-work-tools-*-20261214.log`. Der endgültige Build- und Quellenabschluss wird nach dem gegenseitigen Review separat gebunden.

Visuell geprüfte tatsächliche Screenshots im Belegordner: `tools-web-320.png`, `project-add-web-320.png` (abschließend volle Titelzeile und vollständig sichtbares Menü), `tools-scan-1280.png`, `project-add-scan-1280.png`. Browser- und Speicherbelege: `browser.safe.json`, `flows.safe.json`.
