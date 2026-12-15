# Gemeinsame Work-Werkzeuge · 14. Dezember 2026

## Ergänzung vom 15. Dezember: Native 1.0 (40) in TestFlight

Der APP-Operator bestätigte den tatsächlichen Abschluss in Safari/App Store Connect, zuletzt am 15. Dezember 2026 um 11:44:19.005 UTC / 12:44:19 Uhr MEZ. Apple-Build-ID `ae2b2756-40d4-41b6-935d-0648285f76d9`, Version 1.0 (40), Metadaten „Überprüft“, Upload „Abgeschlossen“ und Hauptliste „Im Test“.

| Bestehende Gruppe | Tatsächlich beobachteter Build-Status | Nachlese am 15. Dezember, MEZ |
| --- | --- | --- |
| CineGenius Intern | 1.0 (40), Im Test | 12:43:52 |
| Mathias | 1.0 (40), Im Test | 12:43:29 |
| Molo | 1.0 (40), Im Test | 12:43:37 |

Alle drei Gruppen behalten jeweils einen Tester. Keine neuen Gruppen oder Tester, keine Zuordnung zu den zwei anderen Gruppen. Deutsche Testhinweise wurden gespeichert; „Tester automatisch benachrichtigen“ war aktiviert und die Übermittlung endete um 12:42:44 Uhr MEZ. Dies belegt keine Zustellung in den Postfächern, Geräteinstallation oder physische Bedienungsabnahme. Keine öffentliche App-Store-Einreichung.

Der ursprüngliche Uploadversuch scheiterte vor der Übertragung am Xcode-Konto und bleibt unverändert dokumentiert. Nach tatsächlicher frischer Anmeldung und bestätigter Abwesenheit von Build 40 erhielt genau ein begrenzter, unabhängig geprüfter Recovery-Upload am 15. Dezember um 11:34:59 UTC den Apple-Erfolgsnachweis (Exit 0, 182,334 Sekunden). Beide Upload-Intents bleiben verbraucht. Der Quellenabschluss bindet unveränderte Originalquellen, Archiv und exportierte IPA; die Dokumentationsübernahme führt keinen weiteren Upload aus.

### Serverseitige Nachlese und Belegbindung

Alle 16 übertragenen Dateien wurden auf dem Server gegen `artifacts.sha256.json` geprüft. Die Abschlussangaben zu Build, Apple-Verarbeitung, drei bestehenden Gruppen und Benachrichtigung stimmen zwischen `completion.safe.json` und `apple-and-groups.safe.json` überein. Das ist eine Nachprüfung der übertragenen Operatorbelege, keine zusätzliche Apple-UI- oder Gerätebedienung durch WEB.

Belegverzeichnis: `/srv/cinegenius/handoffs/20261214-work-tools-unification/native40-completion-20261215-r1/`.

- `completion.safe.json`: SHA256 `9e27db56854a416e0acb580f3de89d9a13376689384af38bd5e6194966aedc93`.
- `apple-and-groups.safe.json`: SHA256 `05b72ecb94a45fada4210f28f89eeff3ae5553fb2eaca33acc689d82c0ec6b00`.
- `artifacts.sha256.json`: SHA256 `155f31b3ed67d32e29537214428c72e379395b1b151cbd3ced5872bae11817e0`.

Der frische lesende Vercel-Abgleich vom 15. Dezember um 11:30:39 UTC bestätigt beide .co-Aliase auf Runtime `a53b19bb6770d0bb91cac3a33da168370db505ed`, Deployment `dpl_BZQxBmwzuDWHJgfsYpxYYcUkUjpm`, production/READY. Work-Release `7c045da0` ist ein Vorfahr; seine sieben geänderten Code-/Vertragsdateien (sechs Produktdateien und ein Test) sowie acht relevante Namensräume in allen 17 Sprachkatalogen sind in Runtime und damaligem sauberem Main `7475c0cb` identisch. Beleg: `/srv/cinegenius/handoffs/20261215-work-web-readonly/20261215T113039Z/receipt.safe.json`, SHA256 `52607349a90e354c770cd9ed9c5f65867d165274f22e87eb008d112a1cefefc0`.

Die bisherigen Website-Livebelege, Build-39-Abschlüsse und früheren Fehlversuche bleiben erhalten. Diese Ergänzung verändert nur die bestehenden Serverunterlagen; kein Website-Deploy, Produktcode, Datenbank, Flag, neuer Testlauf oder native Eingriff. Die folgenden Abschnitte beschreiben ihre jeweiligen früheren Vorbereitungs- und Veröffentlichungsstände.

## Tatsächliche Website-Veröffentlichung am 14. Dezember

Nach Markus’ direktem Liveauftrag und bestätigter signierter/exportierter Native40-Fassung als Runtime `7c045da0` / Deployment `dpl_8QrLN9Rcu8pXSifkdPvjtCxfiMjH` am 14. Dezember um 13:46:29 UTC veröffentlicht. Gemeinsamer Work-Werkzeugkatalog, untergeordnete Gerätedateien und projektgebundenes „Hinzufügen“; bestehender Entwurfsschutz, Rollen und alte Reader erhalten. Neue native Ziele nur mit eigener Capability; keine automatische Vermischung lokaler und Website-Projekte. Aktuelle Location-Bildfreigabe und Crew-Hauptstandortregel vollständig erhalten.

Neuer integrierter lokaler Next-/TypeScript-Bau auf `650d9f36` Exit0/304,400s mit2.994 unveränderten Produkteingaben; anschließender Releasecommit7c045 nurDokumentation. Regulärer vollständiger gehosteter Bau Exit0/146,649s,4.063 Releaseeingaben und44Umgebungsmetadaten unverändert. 22Live-HTTP-Fälle und4abschließende anonymeChromium-Konfigurationen auf beiden.co-Einstiegen bei320/1440px bestanden: Work-Anmeldegrenzen, geladene Crewlisten, keine Überbreite, keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Erster mobiler Überschriftenselektor traf sichtbaren und versteckten Streaminginhalt; nurHarnesskorrigiert, Vorlauf erhalten. Zwei zusätzliche Paint-Aufnahmen sind keine weiteren unabhängigenFälle. KurzzeitigeRuntime-Nachlese bis13:49:35.986UTC ohneFehlerdatensätze; keinDauerbeweis. BekannteRecommendations-Warnung imBau erhalten.

Native40-Archiv, Signatur, Export und Verteilungsprüfung über9übertrageneArtefakte frisch gebunden; native Apple-Auslieferung und physische/angemeldete Geräteabnahme bleiben getrennte APP-Schritte. Keine neueMigration, Kundenmail, Konten-/Rechte-/Tarifänderung. PostHog weiterhin ohne`error_tracking:read`, täglicherPrüfagent aus; .de nurProvider-Metadatum. Beleg:`/srv/cinegenius/handoffs/20261214-work-tools-unification/production40/current-main/production/receipt.safe.json`.

Die folgenden Vorbereitungsabschnitte dokumentieren ihre jeweiligen früheren Stände; der aktuelle Website-Status steht oben. Die signierte native40-Quittung `feb84f32…` bindet exakt Runtime7c045 und Produkt650. Der zusätzliche unabhängige Native-Ausgabeabschluss wurde von APP als PASS gemeldet; diese Websiteprüfung ersetzt keine lokale Geräteabnahme.

## Ursprüngliche Vorbereitung

Ursprünglich vorbereitet in einer getrennten Arbeitskopie auf `ebd6abc5`. Keine Veröffentlichung, Main-Integration, Datenmigration oder Änderung echter Konten. Der gesonderte Anmeldefix ist nicht Bestandteil dieses Pakets.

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

Der übergebene Native-Quellenstand wurde vollständig gegen sein Manifest geprüft. Ursprung, Hauptframe, Konto/Sitzung, Lease, aktive Darstellung, Hardwareverfügbarkeit, Replay-Schutz und Kontextnachprüfung wurden lesend gegengeprüft. Dies ist kein Beleg für einen realen Geräteablauf. APP hat umgekehrt Bridge, Hook, Integration und gemeinsamen Werkzeug-/Projektpfad gelesen. Die anschließende visuelle Gegenprüfung fand unzureichenden Kontrast in neuen nativen Hilfstexten. Eine ausschließlich an den bestehenden nativen Container gebundene Regel verwendet nun den vorhandenen helleren Textwert für diese Hinweise; normale Website und Canvas-Ausnahmen bleiben unverändert. APP hat diesen konkreten P2 vor dem abschließenden Bau ausdrücklich geschlossen; kein weiterer konkreter Befund. Der Gegenreview ist in `mutual-review.safe.json` gebunden.

## Prüfungen und Grenzen

- 84 gezielte Bridge-/Routingfälle bestanden, einschließlich alter Reader, falscher/fehlender Capability, Hardwareziele, exakter Nachrichtenschlüssel, fehlender Bereitschaft, Entwurfsschutz und Cover/Wiederaufnahme.
- 33 tatsächliche Chromium-Navigationskonfigurationen bestanden: normaler Browser, alter Reader, neuer Reader ohne/mit Scanner, Teamverwaltung, Menübedienung und 17 Sprachen bei 320 px. Native Handler, Auth und Speicher sind künstliche Adapter; React-Komponenten und lokale SQL-Verträge sind echt.
- Vier zusätzliche tatsächliche Speicherabläufe bestanden: Moodboard, Grundriss und Shotmaker mit bestätigter Datei-Verknüpfung sowie Upload aus dem Grundrissordner in ein sichtbares normales Ziel desselben Projekts.
- 17 Kataloge/13.795 Schlüssel, gemeinsame Designprüfung (22 Fälle) und gezieltes ESLint bestanden.
- Die letzte mobile Sichtprüfung fand einen zu engen Projekttitel und ein links angeschnittenes Menü. Eng auf die Projektleiste unter 640 px begrenzt korrigiert; alle 33 abschließenden Browserkonfigurationen bestanden einschließlich beider horizontaler Menükanten in 17 Sprachen. Die vier Speicherabläufe binden denselben Produktcode; danach änderte sich ausschließlich diese CSS-Regel.
- Vier enge tatsächliche Kontrastkonfigurationen bestanden: normale Website unverändert (7,56:1), alte/neue native Werkzeugkarten (6,87:1), native Projekthinweise (6,46:1). Berechnete Textfarbe und tatsächlich gerenderte Hintergrundpixel geprüft; künstlicher nativer Rahmen, keine physische Geräteabnahme.
- Erster vollständiger Next-Bau des Vorstands `d3ae41bd` nach Eingang des konkreten Kontrastbefunds kontrolliert während der Kompilierung beendet (143). Dieser Vorlauf ist kein bestandener Gesamtbau; Protokoll bleibt erhalten. Nach ausdrücklich geschlossenem Gegenreview bestand der nachfolgende volle Bau des korrigierten, eingefrorenen Stands; beide Läufe bleiben getrennt dokumentiert.
- Erste eigenständige Typprüfung am lokalen Standardlimit von 2 GB mit OOM abgebrochen; zweiter Lauf mit lokalem 4-GB-Rahmen endete ohne Compilerdiagnose mit 143; kein bestandener Typnachweis daraus. Beide Versuche bleiben getrennt vom nachfolgenden vollständigen Next-Bau. Keine Anbieter-/Tarif-/Produktionsänderung.
- Frühe Browserprüfannahmen korrigiert: DOM-Markierung erst nach vorhandenem Dokument, erwartete Commit-Vorprobe `uploadNotConfirmed` ist kein endgültiger Speicherfehler, Datei-Verknüpfung statt Zwischenstatus abwarten. Ursprüngliche Fehlprotokolle bleiben erhalten.
- Keine echte Anmeldung, Kundenmail, gehostete Mutation, Veröffentlichung, Apple-Installation oder physische iPad-/Android-/Safari-Abnahme. PostHog-Fehlerleserecht steht weiterhin nicht zur Verfügung, der tägliche Prüfagent bleibt aus.

Prüfunterlagen dauerhaft unter `/srv/cinegenius/handoffs/20261214-work-tools-unification/web/`; lokale Arbeitsbelege zusätzlich unter `/tmp/cg-work-tools-20261214/` und `/tmp/cg-work-tools-*-20261214.log`. Der endgültige Build- und Quellenabschluss ist in `final-build-process.safe.json` und `final-build-integrity.safe.json` gebunden.

Visuell geprüfte tatsächliche Screenshots im Belegordner: `tools-web-320.png`, `project-add-web-320.png` (abschließend volle Titelzeile und vollständig sichtbares Menü), `tools-scan-1280.png`, `project-add-scan-1280.png`. Browser- und Speicherbelege: `browser.safe.json`, `flows.safe.json`.

Enge Kontrastnachprüfung: `contrast.safe.json`, `contrast-tools-web.png`, `contrast-tools-old.png`, `contrast-tools-scan.png` und `contrast-project-scan.png`. Website- und App-Produktübersicht führen diesen Kandidaten ausdrücklich als VORBEREITET; die belegten Veröffentlichungen `8a44d00c` / Build 39 bleiben erhalten.

## Abschließender lokaler Bau

Nach geschlossenem gegenseitigem Review vollständiger lokaler Next-/TypeScript-Bau auf `86b72d91c7ac1829e77f077f950aef3969bb0a1a` mit Exit 0 in 469,932 Sekunden bestanden. Die vorhandene vollständige Bauroutine blieb erhalten; nur der lokale Node-Speicherrahmen betrug 4 GB. Alle 4.051 getrackten Eingaben waren vor/nach dem Bau identisch, Arbeitskopie sauber. Der Bau meldete separat `[homepage] Recommendations unavailable`; daraus wird keine erfolgreiche Empfehlungsabfrage abgeleitet. Keine neue Work-Compiler- oder Typdiagnose. Anschließend ausschließlich diese Abschlussdokumentation, AGENTS und die beiden vorbereiteten Produktübersichten ergänzt; keine weitere Produktänderung.

Der Web-Kandidat ist lokal fertig geprüft und bleibt getrennt. Native Simulator-/Geräteabnahme und eine spätere gemeinsame Veröffentlichung sind eigene Schritte; diese Websiteprüfung belegt weder eine native Installation noch einen Livegang.

## Integrierte Vorbereitung auf aktuellem Hauptstand

Aktuelle Folgeintegration auf Hauptstand `c3f15061` als isolierter Kandidat `650d9f36`: vollständiger neuer Next-/TypeScript-Bau Exit 0/304,400 Sekunden mit 2.994 unveränderten Produkteingaben. Alle 24 Work-Produktdateien und 51 zwischenzeitlich live geänderten Produktdateien erhalten; 3.531 gespeicherte Produktdateien samt exakt kombinierten Sprachschlüsseln abgeglichen. Sechs erneut ausgeführte Work-Bridgefälle (Teilmenge der bisherigen 84), 17 Kataloge/13.831 Schlüssel und 22 Designfälle bestanden. Main und Produktion bleiben unverändert; Work wartet auf tatsächlich signierte/exportierte native Bereitschaft. Belege: `/srv/cinegenius/handoffs/20261214-work-tools-unification/production40/current-main/`.

Der frühere Location-/Work-Bau auf `98fdcc28` (359,399 Sekunden) bleibt separat erhalten. Der hier neu ausgeführte Gesamtbau bindet ausdrücklich den tatsächlichen `c3f15061`-Nachfolger einschließlich Crew-Korrektur; die alte `953b8545`-Kombination wurde nur auf Produktgleichheit verglichen, nicht als Bauabnahme umgedeutet. Ein erster Quellvergleich meldete die bestehende CRLF-Arbeitskopie von `mobile/android/gradlew.bat` gegenüber dem normalisierten Git-Blob. Ausschließlich der Prüfer wurde auf gespeicherte Blob-/Modusidentitäten mit sauberer Arbeitskopie korrigiert; ursprünglicher Fehlversuch und Skript bleiben erhalten.

Der lokale Bau verwendete die bestehende Prozessumgebung ohne Laden von Produktionsschlüsseln. Die dadurch gemeldeten fehlenden Supabase-Zugangsdaten während statischer Erzeugung sind keine erfolgreichen Datenabrufe; der vollständige Next-/TypeScript-Prozess endete mit 0. Keine gehostete Prüfung, echte Anmeldung oder native Geräteabnahme aus diesem lokalen Bau ableiten. Nach erfolgreichem Bau ausschließlich dieser Dokumentationsabschluss; Produktdateien bleiben unverändert. Hauptzweig/Produktion weiterhin `c3f15061`/Crew-Runtime `e8b593e8`; Work nicht veröffentlicht, keine zusätzliche Migration oder Kontenänderung. PostHog ohne Fehler-Leserecht, täglicher Agent aus.
