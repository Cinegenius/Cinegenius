# Teamdateien für die App: aktueller Integrationsauftrag

Stand: 30. November 2026, Europe/Berlin. **Gezielte Integration implementiert und lokal geprüft; keine Veröffentlichung, Migration oder Aktivierung.** Der Entwicklungsauftrag „dann bau alles“ umfasst die fehlende Teamablage für bewusst ausgewählte Plan-, Shotlisten- und PDF-Exporte. Er ersetzt keine gesonderte Produktionsfreigabe und keine reale Datei-/Geräteabnahme.

## Zuständigkeit und aktuelle Basis

- APP auf cinegenius-server übernimmt den gezielten Teamdatei-Anschluss auf `codex/app-team-files-20261130`, Basis `origin/main` = `5a241e83f006dad1f81dc0076aec46a4c981b854` (frisch gelesen/abgeglichen).
- WEB CODEX bleibt Owner von Shots/Privatarchiv und hat den exakten zentralen Nachfolger der Account-/Clerk-Webhook-Routen abgestimmt. Nur dieser bestätigte Nachfolger wurde übernommen; keine parallelen Accountänderungen.
- APP auf dem Mac bearbeitet die native PDF-Auswahl, Vorschau, Freigabe und bewusste Teamübertragung. Dieser Serverauftrag nimmt keine Geräteinstallation vor.
- Die fertige Projektbeschleunigung auf `324eb592`/`db5dd4d9` bleibt als eigener geprüfter, unveröffentlichter Zweig erhalten. Der Teamdateizweig übernimmt weder diese Änderungen noch den separaten Genie-Diagnosekandidaten beiläufig.

Die veröffentlichte Laufzeit `1d1899d3` enthält Teams, aber keine Teamdateirouten. Der vorangegangene lesende Abgleich ist unter `/srv/cinegenius/handoffs/20261130-shotmaker-team-files-contract/` gebunden. Ein anonymes401 beweist nur den vorgelagerten Anmeldeschutz, keine existierende Uploadroute. Der gemeinsame API-Vertrag liegt im [separaten Vertragsabgleich](app-shotmaker-team-files-contract-20261130.md).


## Umgesetzter gemeinsamer Kandidat

Der geprüfte Altbestand wurde gezielt integriert, einschließlich gemeinsamem Bildwriter, Account-Worker, Dateitab, privaten Formularentwürfen, Kontolöschoberfläche und17 Sprachkatalogen. Mittiger Teamtitel, einzelner Zurückpfeil und aktuelle Tastatur-/Leaseprüfungen bleiben erhalten. Ein expliziter teamloser Dateieinstieg führt bei freigegebener Funktion zur Teamauswahl und danach direkt in Dateien. Datei- und Ordnermenüs nehmen eine eigene Zeile ein, damit der Name auf320px nicht zusammengedrückt wird.

Shots stammt ausschließlich aus dem69-Dateien-Delta des Owner-Commits `c51c229e5f462816de50226a4c10746e3cc58503`; dessen unveröffentlichte Performance-Vorfahren wurden nicht übernommen. Private Fotos/Videos bleiben nach24 Stunden erhalten. Account und signierter Clerk-Webhook gehen über den von WEB bestätigten zentralen Auftrag; kein konkurrierender direkter Löschweg. `20261130203354_account_erasure_shots_bridge.sql` bindet eigene Shots und bestehende Reparaturjobs atomar an den Accountauftrag. Identitäts-/Abschlussfreigabe wartet auf die tatsächliche Bereinigung samt den drei schon bestehenden Nachprüfungen. Nicht zuordenbare alte Reparaturdaten bleiben zur Prüfung stehen. Eigene aktuelle Projektmitwirkungen/-antworten sind erfasst; gemeinsamer Katalog und fremde Credits bleiben erhalten.

Die zusätzliche `20261130205757_workspace_team_file_reconcile_v2.sql` und der neue lesende HTTP-Weg beheben die nachgewiesenen v1-Grenzen beim Neulogin und bei einer neueren fremden Kopfversion. Ursprüngliche Reservierung und ursprüngliche Version werden gebunden gelesen; neue Sitzungen erhalten keine Schreibrechte für alte Uploads. Noch nicht sicher abgeschlossene oder unbekannte Vorgänge bleiben unbekannt. Die DB-Sperre verhindert einen späteren Commit einer bereits positiv bereinigten Reservierung. Keine neue Belegablage oder Aufbewahrungsfrist; alte v1-Endpunkte und Native17 bleiben erhalten. [Exakter v2-Vertrag](app-team-files-reconcile-20261130.md). Der neue Native-Client ist ein separater Mac-Auftrag, noch keine Installation oder Geräteabnahme.

## Enger Native-v1-Nachfolger nach `5cec77f9`

Der echte Native17-Client verlangt vor der Ordnerliste `/api/work/team-files/config?team=…`. Dieser Weg war im alten Quellvertrag nicht vorhanden und fiel auf den dynamischen Downloadhandler zurück (404 nach vorgelagerten Konto-/Flagprüfungen). Der additive Konfigurations-GET verwendet jetzt dieselbe authentifizierte Konto-/Teamprüfung und die beiden Revisionen des kanonischen Listen-RPC. Genau neun Felder entsprechen dem bestehenden Native-Vertrag; Storage-Origin aus der unabhängigen aktuellen Serverkonfiguration, Grenzwerte aus gemeinsamen Konstanten. Keine Signed-URL-Ableitung, Standardwerte bei Fehlern, nativen Vertrauensänderungen oder Datenmutationen. [Exakter Anschluss](app-shotmaker-team-files-contract-20261130.md). Sechs isolierte SQL-/HTTP-Fälle und vollständiger Next-/TypeScript-Build mit2087 unveränderten Eingaben bestanden; eigener Configweg im kompilierten Manifest bestätigt. Native Query-/Headervertrag separat vom Mac-Owner nachgelesen; kein nativer Patch dafür nötig. Abschließender Buildbeleg im Prüfbericht. Diese Ergänzung ist weiterhin unveröffentlicht/unaktiviert und erfordert keine zusätzliche Migration.

## Tatsächlich neue Prüfungen

- Eingefrorener integrierter v1-/Shots-/Account-Checkpoint: **551/551** gezielte Fälle, **22/22** Designprüfungen, **68/68** Chromium-/WebKit-Komponentenfälle in17 Sprachen bei320/393px, vollständiger Next-/TypeScript-Build;2081 Eingaben während des Builds unverändert.
- Zwei zusätzliche echte lokale SQL-Gegenproben reproduzieren die v1-Grenzen ausdrücklich; das sind Nachweise der Beschränkung, keine erfolgreichen Übertragungen.
- Nach visueller Menükorrektur und neuem v2-Weg: **54/54** gezielte SQL-/HTTP-/UI-Fälle. Gemeinsame acht Migrationen einschließlich v2 zusätzlich gegen Account/Team/Shot-Löschung geprüft. Finale Menümatrix68/68, erneute Designprüfung22/22,20/20 kombinierte Bridge-/v2-Fälle und vollständiger finaler Next-/TypeScript-Build mit2085 unveränderten Eingaben bestanden. Abschließende Laufzahlen und Quellhashes stehen im [Prüfbericht](test-reports/app-team-files-integration-2026-11-30.md).
-61 neue/geänderte TypeScriptdateien bestanden ESLint; die beiden großen bestehenden Admin-/Dashboardseiten haben keine neu eingeführten Befunde, aber insgesamt21 fortbestehende Befunde. Diese Altbefunde nicht als fehlerfreien Gesamtlint ausgeben. Neue v2-Dateien und Menükorrektur separat geprüft.

Belege: `/srv/cinegenius/handoffs/20261130-app-team-files-integration/`. Browserharness mit tatsächlicher Dateikomponente, Client, Dialog, aktuellen CSS/Schriften und nativer Capability-Auswertung; Anmeldung, Serverdaten, Entwurfsspeicher und App-Host synthetisch. PGlite mit tatsächlichen Migrationen und synthetischem Storage-Katalog; keine Providerbytes, echte Anmeldung oder gleichzeitigen unabhängigen PostgreSQL-Sitzungen geprüft. Historische Owner-Prüfungen werden getrennt vom neuen Integrationslauf geführt.

## Verbindliche spätere Freischaltungsgrenzen

Keine Migration wurde angewandt und keine Funktion aktiviert. Vor einer später ausdrücklich beauftragten Bereitstellung den frischen Datenbankbestand, Rechte, Speicher, Sicherung und bestehende Migrationshistorie prüfen; kein pauschales `db push` und keine nachträglich erfundene Historie. Erforderlicher Verbund: Shots-v1 `20261118231930`, Accountbasis `20261125165142`, Teamdateien `20261126084543`, Accountaddon `20261126130731`, dauerhafte Löschung `20261127113835`, Shots-v2 `20261130195935`, Account-Shots-Bridge `20261130203354`, Reconcile-v2 `20261130205757`. Accountbasis vor Addon, Shots-v2 vor Bridge, Reconcile zuletzt. Vorhandene Abhängigkeiten zu Messaging/Teams, Projekten und Medieninventur ebenfalls prüfen.

**Schema vor Code:** Der gemeinsame Bildwriter benötigt das Dateischema auch bei deaktivierter Dateiansicht. Der zentrale Account-/Clerk-Nachfolger benötigt den vollständigen Shots-/Account-Verbund. Account-Betriebsregel, Strukturfreigaben, Writer-/Provider-Nachweise und Aufbewahrungsentscheidungen sind weiterhin offen/deaktiviert; keine Fristen erfinden und keinen Schutz umgehen. Ein schemaloser oder unaktivierter zentraler Löschweg ist kein App-Store-fertiger Kontolöschablauf. Die bestehenden Guard-/Policy-/Leaseprüfungen bleiben wirksam.

`WORK_TEAM_FILES_ENABLED`, `WORK_TEAM_FILES_RECONCILE_V2_ENABLED` und die drei neuen Wartungsflags bleiben unverändert/deaktiviert; neue Cronzeilen allein aktivieren nichts. Shots-Aktivierung, gehosteter Speicher, echte zwei Konten, native Lebenszyklen/Transfers sowie physische iPhone-Prüfung bleiben separat. Eine niemals registrierte oder bereits vollständig entfernte Reservierung bleibt auch in v2 unresolved; dafür wird kein negativer Abschluss erfunden. Gmail, Genie-Provider und Geräteinstallation sind nicht Teil dieses Kandidaten.

## Historischer Integrationsplan

Die folgenden Schritte dokumentieren die zuvor festgelegte Reihenfolge. Sie sind keine Aussage mehr, dass die Quellintegration noch fehlt.

## Geprüfte Abhängigkeitskette

Quelle ist ausschließlich der vorhandene Kandidat `/srv/cinegenius/handoffs/20261127-work-permanent-delete-source-review`, einschließlich seines letzten Metadaten-Scrub-Nachfolgers. Die zehn im Vertragsabgleich gebundenen Dateien sind ein Schnittstellenauszug, kein vollständiges unabhängig installierbares Paket.

| Baustein | Bestehende Quelle / Anschluss |
| --- | --- |
| Zentraler Kontolöschauftrag | `20261125165142_account_erasure_requests.sql`; stellt `account_erasure_private.requests`, Regeln, Strukturprüfung und Schutztrigger bereit. Laufzeit und Betriebsaktivierung bleiben gesondert. |
| Datei-Grundlage | `20261126084543_workspace_team_files.sql`; aktive Teammitgliedschaft, Ordner, Versionen, Reservierungen, Kontingente, private Speicherzuordnung. |
| Kontolösch-/Writer-Anschluss | `20261126130731_workspace_team_file_erasure_addon.sql`; benötigt die zentrale Kontolöschgrundlage, sperrt Konto-/Pfadwiederholungen und protokolliert noch laufende Bildkopien. |
| Dauerhaftes bewusstes Löschen | Finale Fassung `20261127113835_workspace_team_file_permanent_delete.sql`; Auswahlvorschau, Bestätigung, Revision, Lease, Dateisperre und bereinigte historische Metadaten. Alte Trash-/Restore-Anfragen bleiben abgewiesen. |
| Serverwege | `/api/work/team-files`, `/uploads`, `/[id]`, `/purges` plus vorhandene `work-team-file-*`-Module und eigener Wartungsweg. |
| Gemeinsamer Bildwriter | Aktueller `lib/protected-media-server.ts` plus enger Anschluss an `team-file-media-write-server.ts`. Nicht die gesamte alte Datei über neue Hauptstandänderungen kopieren. |
| Account-Worker | `account-team-files-erasure-server.ts` wird in den vorhandenen zentralen Accountauftrag eingebunden. Keine zweite sofortige Kontolöschung und kein Überschreiben des neuen Shots-Hooks. |
| App-Weboberfläche | `components/work/WorkTeamFiles.tsx`, gezielter Anschluss an die aktuelle `WorkTeams.tsx`, vorhandene Client-/Entwurfs-/Navigationswachen und `WorkTeamFiles`-Texte aller17 Sprachen. |

Die dritte Dateimigration greift ausdrücklich auf den zentralen Account-Privatbereich zu. Ohne diese Grundlage ist sie nicht installierbar. Der vorbereitete gemeinsame Bildwriter ruft `workspace_team_file_media_write_begin/end` auf; ohne passendes Schema würden auch normale geschützte Bild-Uploads scheitern. Deshalb zuerst den vollständigen tatsächlich benötigten Verbund prüfen und die spätere Schema-/Code-Reihenfolge verbindlich festhalten. Ein deaktivierter Teamdatei-Knopf schützt nicht vor einem ungeprüften Austausch dieses gemeinsamen Writers.

Der zentrale Kontolöschkandidat enthält zusätzlich eine deaktivierte Betriebsregel und offene Nachweise zu Aufbewahrung/Anbietern. Weder Fristen erfinden noch diese Betriebsschranke wegen des Dateianschlusses umgehen. Die Integration muss den vorhandenen Vertrag erhalten und die noch erforderlichen Aktivierungsentscheidungen ausdrücklich ausweisen.

## Reihenfolge der Umsetzung

1. Gezielte Quelldifferenz des vollständigen Verbunds gegen den aktuellen Hauptstand; eingefrorene Quellhashes und Abhängigkeitsliste sichern. Gemeinsame Account-/Webhook-Anschlussstelle mit WEB festlegen, bevor dort editiert wird.
2. Bestehende Servermodule und SQL-Verträge einzeln übernehmen. Aktuelle Team-/Sitzungsrechte, Revisionen, DeleteFence, Medienursprung und Entwurfswachen erhalten. Bestehende neue Projekt-/Creditregeln im zentralen Accountauftrag berücksichtigen; keine alte Vollkopie.
3. Den heutigen WorkTeams-Kopf mit mittigem Titel/einzelnem Pfeil und die Tastaturkorrektur erhalten. Nur die echte Dateioberfläche anschließen. Native Zielreferenz bleibt kontogebunden `{accountId,teamId,folderId}`; Einladungen sind keine Ablageberechtigung.
4. Mit synthetischen Konten, Teams, PDFs und Bildern den tatsächlichen Reserve → signiertes PUT → Commit → Status/Download-Vertrag sowie Fehler/Wiederholungen prüfen. Keine echten Teamordner, Nutzerdateien, Einladungen oder Nachrichten für Tests.
5. Gezielt integrierte UI/17 Sprachen und Browser prüfen. Anschließend vollständige TypeScript-/Next-Prüfung seriell mit WEB abstimmen; keine konkurrierenden Vollbuilds auf dem Server. Abgeschlossenen Quellstand committen und Schnittstellen-/Testbeleg an Mac übergeben.
6. Erst nach gesonderter Veröffentlichungsfreigabe: aktuelle Datenbank-/Speicher-/Rechteinventur und Sicherungsnachweis, ausschließlich die erforderlichen geprüften Migrationen, normaler geschützter Release und bewusste Flag-/Workeraktivierung. Keine automatische Aktivierung aus diesem Dokument.

## Verpflichtende gezielte Gegenproben

- Aktives Mitglied/Admin gegenüber Einladung, entferntem Mitglied, fremdem Team, anderem Konto und neuer Clerk-Sitzung.
- Verlorene Antwort bei Reservierung, Übertragung und Commit; derselbe Vorgang bleibt derselbe, keine Duplikate oder ungeprüften Ersatzdateien.
- Rechte-/Sitzungsentzug während Upload, Bildkopie, Commit und Download; späte Antworten und Storage-Tickets dürfen keinen Zugriff oder Commit wiederherstellen.
- Hash, Größe, erlaubtes Dateiformat, unveränderliche Version, Ordner-/Dateirevision und konservative Kontingente; PDF/Bild/CSV unterscheiden sich von nicht unterstützten editierbaren nativen Paketen.
- Dauerhafte Löschvorschau exakt an Auswahl gebunden; Abbrechen ohne Mutation; unbekannter Writer-/Storage-Ausgang verhindert falschen Abschluss. Kontolöschung entfernt nur die eigenen hochgeladenen Versionen, nicht fremde Versionen derselben Datei.
- Bekannte und neue normale Bild-Uploads, Projektcredits, bestehende Chats, aktuelle WorkTeams-Kopf-/Tastaturgeometrie und Entwurfserhalt als gemeinsame Regressionen.

Die bereits archivierten Prüfläufe sind historische Belege. Dieser neue Hauptstandabgleich führt sie nicht als neu bestanden. Quellübernahme, lokale SQL-/Storage-Simulation, Browseremulation, echte Anmeldung, gehosteter Speicher und physisches iPhone werden getrennt ausgewiesen.
