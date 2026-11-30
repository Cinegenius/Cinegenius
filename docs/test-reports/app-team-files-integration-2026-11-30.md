# App-Teamdateien: gezielte Integration und Reconcile-v2

Stand30. November2026. **Implementierter, unveröffentlichter Kandidat.** Keine Migration, Produktionsdatenänderung, Flagaktivierung oder Geräteinstallation.

## Gebundener Umfang

Basis `5a241e83f006dad1f81dc0076aec46a4c981b854`, isolierter Zweig `codex/app-team-files-20261130`. Gezielt übernommener Team-/Accountbestand aus `/srv/cinegenius/handoffs/20261127-work-permanent-delete-source-review`, einschließlich finalem Metadaten-Scrub. Shots ausschließlich aus dem69-Dateien-Delta `c51c229e5f462816de50226a4c10746e3cc58503`, ohne dessen Performance-Vorfahren. Account-/Clerk-Routen sind der ausdrücklich mit WEB abgestimmte zentrale Nachfolger; nicht der eigenständige alte Shots-Hook.

Neu integriert sind Dateitab, serverseitige Dateiwege, gemeinsamer Bildwriter, private Teamdatei-Entwürfe, zentrale Löschoberfläche/Worker,17 Sprachkataloge und inert bleibende Cronwege. Die Account-Shots-Bridge verbindet vorhandene Bereinigung/Reparatur mit dem zentralen Abschluss. Eigene Projektcredits/-antworten sind erfasst; gemeinsamer Katalog/fremde Mitwirkungen bleiben erhalten. Neue Reconcile-v2-RPC und HTTP-Route lesen nach Neuanmeldung die ursprüngliche Reservierung und Version; keine neuen Ticket-/Commitrechte für die frische Sitzung. V1 bleibt erhalten. Datei-/Ordnermenüs stehen in einer eigenen Zeile statt den Namen beim Öffnen zusammenzudrücken.

## Tatsächlich ausgeführte Prüfungen

| Prüfung | Ergebnis und Grenze |
| --- | --- |
| Eingefrorene integrierte Basissuite |551/551 Fälle; tatsächliche SQL-/HTTP-/Client-/UI-Module, synthetische Daten.403,89s. `v1-checkpoint/final-tests.log`. |
| Erster vollständiger Build | Next/TypeScript und17 Kataloge mit12000 Schlüsseln bestanden;2081 Eingaben unverändert,545,91s. `v1-checkpoint/build-result.safe.json`. |
| Design |22/22 geometrische/CSS-Prüfungen; kein Ersatz für tatsächliche Geräteprüfung. |
| Erste Browsermatrix |68/68 Chromium/WebKit×17Sprachen×320/393px: Ordneranlage, tatsächliches Browser-Zurück,503/Wiederholen,44px-Ziele, Löschdialog-Abbruch, Kontowechsel. Visuell erkannte Menübreite anschließend korrigiert. |
| V1-Grenzen |2/2 zusätzliche SQL-Gegenproben reproduzieren alte Sitzungssperre und widersprüchlichen Original-/Kopfversionsbeleg. Kein falscher Erfolgsnachweis. |
| Reconcile-v2 und gemeinsamer Löschverbund |20/20 Fälle: zehn v2-SQL/HTTP-Fälle plus zehn Bridgefälle mit allen acht Migrationen, darunter tatsächlich erhaltene fremde Teamversion nach zentraler Löschung.20,77s. `v2-bridge-tests-final.log`. |
| Strikte Antwortgrenze nachgeschärft |10/10 v2-Fälle erneut, einschließlich v1/anderesKonto/fremdesTeam/zusätzlicherPfad/nullMIME/ungültigerProof;8,38s. `reconcile-boundary-final.log`. |
| Finale Menü-Komponenten |44/44 bestehende tatsächliche UI-Fälle;14,56s. `menu-ui-final.log`. |
| Lint |61 geänderte/neue TS-Dateien initial grün; v2 und finale Menüdatei separat grün. Adminseite14 und Dashboard7 ausschließlich schon bestehende Befunde, keine neuen. Kein pauschaler grüner Gesamtlint. |
| Unabhängige Quellkontrolle |WEB hat Account-Shots-Bridge sowie v2 und direkte Abhängigkeiten nur gelesen. Keine bestätigten Codefehler; inkonsistentes JSON-Dokumentationsbeispiel korrigiert. Keine eigenständigen Test-/Produktionsbelege daraus ableiten. |

Der normale `git diff --cached --check` meldet drei unverändert übernommene Whitespace-Stellen in den bereits SHA-gebundenen SQL-Quellen (Purge-Dateiende und zwei Shots-v2-Zeilen). Sie bleiben absichtlich bytegleich zum geprüften Owner-/Archivstand; keine neu eingeführten Whitespace-Befunde in den Anschlussdateien.

Die Zahlen gehören zu getrennten Läufen und enthalten Wiederholungen; nicht als Summe unabhängiger Testfälle ausgeben. Vorherige Fehlerprotokolle bleiben erhalten: fehlende aktuelle Entwurfsregistrierung/Dateiauswahl behoben, Archivtestpfade und Mockanschluss aktualisiert, generierte Sprachverwendung vor dem erfolgreichen Build erneuert. Eine zunächst zu strikte Browserassertion berücksichtigte den5px-WebKit-Scrollbar nicht; die finale Gegenprobe zieht ausschließlich dessen gemessenen Breitenunterschied ab und verlangt zusätzlich mindestens120px Namensbreite bei320px. Kein Produktfehler wird durch willkürliche Toleranz verdeckt.

Die finale Menümatrix ist mit **68/68** Fällen bestanden: Chromium/WebKit,17 Sprachen,320/393px, zusätzlich gemessene stabile Namensbreite beim geöffneten Menü und mindestens120px bei320px. Keine Browserfehler oder externen Netzaufrufe. `browser-menu-final-results.safe.json`; finale deutsche Ansichten bei320/393px visuell geprüft. Der **abschließende vollständige Next-/TypeScript-Build ist bestanden**:2085 Eingaben unverändert,316,65s,17 Kataloge/12000 Schlüssel; `final-checkpoint/build-result.safe.json`. Zusätzlich20/20 Scheduler-/Formularentwurfsfälle bestanden (`scheduler-draft-tests.log`); finale Designprüfung22/22 (`design-final.log`).

## Sicherheits- und Nachweisgrenzen

V2 authentifiziert frisch, prüft aktives Team und ursprünglichen Besitzer; Adminstatus erlaubt keinen Zugriff auf fremde Uploadbelege. Account-/Purge-Sperren bleiben wirksam. Antworten enthalten keine Storagepfade, Tickets oder historischen Sitzungshashes. Ein erfolgreicher Commitbeleg bindet exakt die ursprüngliche Version, unabhängig vom aktuellen Kopf. Terminal notCommitted erfordert positive Bereinigung nach bestehenden Fristen, keine Version/Storage-Reste/offenen Writer und die aktiv geprüfte monotone Commit-Sperre. Unbekannt, fehlende Metadaten oder404 sind niemals ein negativer Abschluss. Es entstehen keine zusätzliche Ablage oder neue Fristen. Native-v1-Verhalten bleibt geschlossen; native-v2-Anschluss/Abnahme erfolgt beim Mac.

PGlite verwendet einen lokalen Prozess/eine Sitzung und einen synthetischen Storage-Katalog. Unabhängige PostgreSQL-Mehrsessionrennen, echte Provider-Tickets/Bytes, reale Anmeldung und iPhone-App wurden hier nicht geprüft. Browserharness verwendet tatsächliche Komponenten/Client/Dialog/CSS/Schriften und Capabilityparser, aber synthetische Anmeldung, Entwurfspersistenz, API und Hosthülle. Es ist kein vollständiges natives Fenster und kein physischer Gerätetest. Keine bezahlten Provideraufrufe, E-Mails, Einladungen oder echten Nutzerinhalte.

## Bereitstellung bleibt separat

Der gemeinsame Bildwriter braucht sein Schema auch bei deaktivierter Dateiansicht. Zentraler Account-/Clerk-Weg braucht den vollständigen Shots-/Account-Verbund. Alle acht erforderlichen Migrationen und Reihenfolge stehen im [Integrationsdokument](../app-team-files-integration-20261130.md). Keine pauschale Migration/Aktivierung; aktuelle Bestands-/Rechte-/Sicherungsprüfung, Betriebsregel, Strukturfreigaben, Provider-/Aufbewahrungsnachweise, ausdrücklicher Liveauftrag und regulärer geschützter Hauptstandrelease bleiben erforderlich. Eine vollständig entfernte oder nie registrierte Reservierung bleibt unresolved; kein erfundener negativer Beleg. Das ist kein App-Store-fertiger Gesamtstand und keine vollständige Kontolösch-/Geräteabnahme.

Belegwurzel: `/srv/cinegenius/handoffs/20261130-app-team-files-integration/`. Exakter [v2-Vertrag](../app-team-files-reconcile-20261130.md). Native Quellen/Installationen, Gmail und separate Genie-/Performancekandidaten sind unverändert.


## Native17-Konfigurationsanschluss nach `5cec77f9`

Der tatsächliche native Shared-Client verlangt vor listFolders einen Konfigurations-GET mit exakt neun Feldern. Dieser vorher fehlende Weg ist additiv in `app/api/work/team-files/config/route.ts` implementiert. Bestehende Auth/Session-/Account-/Rate-/Featureprüfungen und kanonisches Listen-RPC erhalten; unabhängiger kanonischer HTTPS-Storage-Origin plus gemeinsame Konstanten. Keine neue Migration, kein Storageaufruf oder signiertes Ticket, keine native Quelländerung. Der neue feste Endpoint verhindert den früheren Rückfall auf den dynamischen Datei-Downloadhandler.

**6/6** isolierte tatsächliche HTTP-/SQL-Fälle in9,27s bestanden: exakte Nativeantwort und frische Revisionen ohne Datenänderung; Flags/Anmeldung/Sitzung/Konto/Ratenlimit; Einladung/Entzug/fremdesTeam/Archivierung/Kontolöschsperre; fehlende/ungültige Storagekonfiguration; ungültige oder fremde RPC-Metadaten; erneuerte Dateirevision nach Ordneranlage. Kein Default/Fallback, keine Rückgabe von Datei-/Ordnernamen oder Servicegeheimnissen. Gezieltes ESLint bestanden. Belege `native-config-tests.log`, `native-config-lint.log` unter derselben Handoffwurzel. Der neue vollständige Next-/TypeScript-Build ist bestanden:2087 Eingaben unverändert,296,22s,17 Kataloge/12000 Schlüssel. Das erzeugte App-Pfadmanifest enthält ausdrücklich `/api/work/team-files/config/route`, zusätzlich zum bisherigen dynamischen Downloadweg. Wie beim Basisbuild melden die öffentlichen Empfehlungen/Projekt-Prerenderpfade fehlende lokale Supabase-Einstellungen; dafür wurden keine Produktionsgeheimnisse geladen. Der lokale Build belegt daher keinen echten Datenabruf. Browser/UI, echte Anmeldung/Providerbytes und iPhone wurden für diesen Serveranschluss nicht neu geprüft; native Gegenprüfung bleibt beim Mac.

Der Mac-Owner hat den tatsächlichen Native-Callsite separat nachgelesen: lowercase `team`-Query, gemeinsamer frisch autorisierter Request mit `X-Team-Account`, same-origin credentials, no-store und abgewiesenen Redirects. Dies bestätigt die Quellvertragsübereinstimmung, keinen echten Onlineupload. Für den Konfigurationsanschluss ist kein nativer Patch erforderlich.
