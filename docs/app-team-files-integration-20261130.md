# Teamdateien für die App: aktueller Integrationsauftrag

Stand: 30. November 2026, Europe/Berlin. **Abhängigkeiten und Zuständigkeit geprüft; noch keine Integration, Veröffentlichung oder Aktivierung der Dateifunktion.** Der Entwicklungsauftrag „dann bau alles“ umfasst die fehlende Teamablage für bewusst ausgewählte Plan-, Shotlisten- und PDF-Exporte. Er ersetzt keine gesonderte Produktionsfreigabe und keine reale Datei-/Geräteabnahme.

## Zuständigkeit und aktuelle Basis

- APP auf cinegenius-server übernimmt den gezielten Teamdatei-Anschluss auf `codex/app-team-files-20261130`, Basis `origin/main` = `5a241e83f006dad1f81dc0076aec46a4c981b854` (frisch gelesen/abgeglichen).
- WEB CODEX bleibt alleiniger Owner von Shots/Privatarchiv sowie den gemeinsamen bestehenden Account-/Clerk-Webhook-Routen. Keine parallelen Änderungen derselben Account- oder WorkTeams-Dateien.
- APP auf dem Mac bearbeitet die native PDF-Auswahl, Vorschau, Freigabe und bewusste Teamübertragung. Dieser Serverauftrag nimmt keine Geräteinstallation vor.
- Die fertige Projektbeschleunigung auf `324eb592`/`db5dd4d9` bleibt als eigener geprüfter, unveröffentlichter Zweig erhalten. Der Teamdateizweig übernimmt weder diese Änderungen noch den separaten Genie-Diagnosekandidaten beiläufig.

Die veröffentlichte Laufzeit `1d1899d3` enthält Teams, aber keine Teamdateirouten. Der vorangegangene lesende Abgleich ist unter `/srv/cinegenius/handoffs/20261130-shotmaker-team-files-contract/` gebunden. Ein anonymes401 beweist nur den vorgelagerten Anmeldeschutz, keine existierende Uploadroute. Der gemeinsame API-Vertrag liegt im [separaten Vertragsabgleich](app-shotmaker-team-files-contract-20261130.md).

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
