# Separate Folgennummer und Folgentitel · 10. Dezember 2026

## Auftrag und Ergebnis

Markus wünscht ausdrücklich beide Angaben: „Folgennummer und Titel“. Die vorhandene Serienstruktur bleibt bestehen; `episode_number` ergänzt den bisherigen `episode_title` und die freiwillige `season_number`. Beispiel: **Die Chefin · Staffel 2 · Folge 5 · Die Zeugin**. Beide neuen/alten Folgenangaben sind unabhängig optional; benannte Filme ohne Nummer bleiben nutzbar. Keine Altfolge wird automatisch nummeriert oder einer anderen Serie zugeordnet.

- Eingabe in beiden neuen Projektformularen, privaten Einreichungen und Hauptadmin-/Länderadmin-Entwurfsprüfung. Bestehende öffentliche Teile werden über „Serie und Teile verwalten“ bearbeitet.
- Nummer und Titel erscheinen in der Serienauswahl auf der Projektseite, im Projektdetail, in Dublettenhinweisen und in den zugehörigen Profilmitwirkungen. Innerhalb eines Jahres und einer Staffel steht Folge 2 vor Folge 10; vorhandene benannte Teile bleiben erhalten.
- Alle expliziten Projekt-/Credit-/Profil-/Serienprojektionen einschließlich des bestehenden App-Browse-Snapshots führen die Nummer mit. Nutzertexte bleiben im Original.
- Gleiche effektive Serie (einschließlich einer nummerierten Serienwurzel), gleiche optionale Staffel und gleiche Folgennummer ergeben einen Konflikt, unabhängig von geändertem Titel oder Jahr. Ohne Staffel wird keine Staffel 1 erfunden. Nummernlose Alteinträge behalten ihre bisherige Identität.
- Alte Formularaufrufe ohne das neue Feld erhalten bestehende Nummern. Ein ausdrücklich geleertes Feld entfernt die Nummer. Entwurfswiederholung, Adminprüfung, Medienrechte, Herkunft der Credits und aktuelle Revisionen bleiben verbindlich.

## Datenvertrag

`episode_number` ist eine nullable Ganzzahl von 1 bis 9999. Ein Eingabefeld enthält höchstens vier Dezimalziffern; fehlend, null und leer sind zulässig. Keine Bool-/Array-/Objektwerte, Brüche, Hex- oder Exponentenschreibweisen als String. Die neuen RPCs heißen `find_project_duplicates_v2` und `admin_group_project_series_v2`; alte Signaturen bleiben erhalten. API-Nummer/Titel werden nur nach bestehender Authentifizierung und unveränderten Rechten verarbeitet.

[SQL-Vertrag, Idempotenz und Veröffentlichungsgrenzen](../project-episode-number-sql-20261210.md). Migration: `20261210124040_project_episode_number.sql`, SHA-256 `e6134df3a16544c96627282fbee79fa842f6e1364abc93d3e005ba87db8c88d6`.

## Prüfungen und ehrliche Grenzen

Die lokalen Prüfbelege liegen unter `/srv/cinegenius/handoffs/20261210-project-episode-number/`.

- 109 Fachfälle im gemeinsamen Lauf bestanden. Nach dem engen Root-/Child-SQL-Folgefix bestehen alle 31 tatsächlichen lokalen Datenbankfälle, davon sieben neu und 24 überlappend: insgesamt 116 unterschiedliche Fachfälle. Kein behaupteter Mehrverbindungs-Parallelitätstest.
- 19 tatsächliche Chromium-Komponentenkonfigurationen über alle 17 Sprachen bei 320 Pixeln sowie Deutsch bei 393/1280 Pixeln bestanden; keine Anwendungsfehler. Zusätzlich Nummer/Titel in der Überschrift nach Speichern und nach Leeren geprüft, auch bei veraltetem lokalen Detailzustand.
- 22 gemeinsame Designfälle, gezieltes ESLint und alle 17 Sprachkataloge mit 13.159 Schlüsseln bestanden.
- Unabhängige APP-Quellennachlese fand einen echten veralteten Überschriftzustand nach Adminspeicherung. Die Überschrift liest jetzt die frischen Server-/Serieneinträge; die anschließende Quellennachlese und tatsächlichen Browsergegenfälle bestätigen den engen Fix.
- Vollständiger lokaler Next-/TypeScript-Bau nach dieser UI-Korrektur bestanden: Exit 0, 245,753 Sekunden, 3559 unveränderte Eingaben. Auch der abschließende Gesamtbau mit Rootnummer-Korrektur ist bestanden: Exit 0, 108,024 Sekunden, alle 3559 Eingaben unverändert. Ohne lokale Produktionsschlüssel melden statische Projektvorläufe erwartete fehlende Datenbankkonfiguration; dies ist kein behaupteter Live-Datenbanktest.
- PostHog-Fehlerprüfung weiterhin durch fehlendes `error_tracking:read` blockiert. Keine neue Erfassung oder Erfolgsannahme aus fehlenden Daten.

Tatsächliche Chromium-Komponentenabläufe benutzen die produktiven Felder, Serienanzeige, Adminbearbeitung, Dublettenhinweise und Filmografie mit ausdrücklich synthetischen lokalen API-Antworten. Geprüft werden getrennte Eingaben, Leeren, gespeicherte Ausgangswerte, Fehler/Wiederholung beim Speichern, beide übertragenen Angaben, numerische Reihenfolge, Spracherhalt und Breiten ab 320 Pixeln. Dies ist keine echte Kundenanmeldung, kein vollständiger Live-Formularablauf und keine physische Safari-/iPhone-Abnahme.

Frühe Fehler bleiben separat erhalten: Ein bestehender Draft-Save-Test fehlte der inzwischen verwendete Auth-Mock; ausschließlich dieser Prüfaufbau wurde ergänzt. Der erste Review-Gegenfall zeigte, dass ein fehlendes neues Feld nicht als explizites Löschen behandelt werden darf; der Patch bewahrt es jetzt. WEB entdeckte zudem den tatsächlichen SQL-Leerstringfehler, den drei rote Veröffentlichungsabläufe reproduzierten; der enge SQL-Folgecommit korrigiert ihn. Der erste Browseraufbau fehlte UTF-8 im lokalen HTML, und eine unvollständige synthetische Serienwurzel erzeugte einen falschen Kind-Hinweis; beide Testfixtures wurden berichtigt. Eine zu frühe Browserassertion auf die noch ladende Serienauswahl wurde im Harness auf tatsächliche Bereitschaft umgestellt. Keine Produktionsdaten dafür verändert.

Zusätzlicher echter SQL-Gegenfall: Die Suche und INSERT-Prüfung berücksichtigten nummerierte Serienwurzeln, UPDATE und der Index jedoch nicht. Sechs rote Fälle reproduzierten die widersprüchliche Zuordnung. Die abschließende Regel verwendet überall `coalesce(series_parent_id,id)`; auch bei im lokalen Test ausgeschaltetem Dublettentrigger verhindert der eindeutige Index beide Änderungsrichtungen. Alter Gruppierungsweg, veröffentlichter Edit und Staffelwechsel sind mitgeprüft.

Der erste Gesamtbau wurde nach dem gefundenen Überschriftfehler kontrolliert beendet (Exit −15); seine Quellen blieben bis zum Ende unverändert. Dieser ersetzte Versuch und alle frühen Gegenfälle bleiben separat erhalten.

## Stand: veröffentlicht

Nach Markus’ ausdrücklichem „dann stell live“ (Originalturn `01a2603d-ccbc-7143-8d8c-92fc4dad4c06`) und der zuvor abgeschlossenen Work-Veröffentlichung tatsächlich angewendet und am 10. Dezember um 15:32:35 UTC gemeinsam mit Organisationsfiltern und Schulwebsite-Verbindung veröffentlicht: Runtime `e69b7c6996767fd60ffbcb6cb8d92cedf9201667` / Deployment `dpl_BAHExF1aM2BwicgFygxcFqw9WoaE`. Regulärer vollständiger gehosteter Bau Exit 0/198,978 Sekunden; 3634 Eingaben und 44 Umgebungsmetadaten unverändert.

Exakte Folgenmigration nach tatsächlicher Rollbackprobe und frischer unabhängiger Katalog-/Identitäts-/Rechteprüfung mit genau einem COMMIT angewendet (HTTP 201/16,542 Sekunden). Innerhalb der gesperrten Transaktion alle 182 alten Tabellenbestände erhalten. Die separate erste Nachlese bestand 13 von 14 Prüfungen: ausschließlich `setup_reminder_settings` enthielt vorübergehend die Lease des gleichzeitig planmäßig gestarteten Erinnerungsjobs. Ursprünglicher Fehlbericht unverändert erhalten. Spätere lesende Prüfung bestätigte exakt den vollständigen früheren Zeilenhash; tatsächlicher `vercel-cron/1.0`-Lauf um 15:15:00 UTC mit HTTP 200 unabhängig belegt. `independent-review-web/concurrency-resolution.safe.json` bindet diese Befunde und die unveränderten anderen 181 Bestände. Kein DDL-Wiederholungsversuch, keine manuelle Datenkorrektur.

Account-/Team-/Restorebindung erst nach dieser engen Auflösung erneuert und separat nachgelesen. Die spätere Schulmigration erhielt diesen Stand und bestand alle 14 Nachprüfungen; aktive Bereinigung bleibt an, endgültiger Anbieter-/Backupabschluss aus, bestehende Fristen erhalten. Keine Altfolge nachnummeriert, keine echten neuen Projekt-/Kundendatensätze angelegt und keine Rechte erweitert. Die 26 öffentlichen HTTP-Fälle und vier anonymen Chromium-Konfigurationen des Gesamt-Releases sind keine Behauptung eines echten angemeldeten Folgen-Speichervorgangs. WebKit, physische Geräte, Kundenanmeldung separat; keine Kundenmail/native Installation, täglicher Prüfagent aus.

Datenbankbeleg: `/srv/cinegenius/handoffs/20261210-project-episode-number/database/receipt.safe.json`. Gemeinsamer Produktionsabschluss mit 51 erneut gehashten Datenbankbelegen: `/srv/cinegenius/handoffs/20261210-school-website-sync/production/receipt.safe.json`, SHA256 `ffff0fc559f6aa1a70b39e91dad3d05f816c1352266408f76cc69b6cb7be4a72`.
