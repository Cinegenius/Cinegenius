# Browser Work: Projekte, Teams und Moodboards — 10. Dezember 2026

## Auftrag und Umfang

Markus beauftragte im lokalen APP-Chat die weitere Browser-Work-Ausarbeitung und ausdrücklich „stell dann auch live“. Die frische menschliche Nachricht wurde gelesen. Weiterhin nur die drei bereits bestätigten Konten Markus, Mathias und Molo. Die Benennung einer Regionalleitung Berlin erteilt keine zusätzlichen Verwaltungsrechte. WEB übernimmt UI/Integration/Veröffentlichung, APP Entwicklung Backend/Migration, Root APP die unabhängige Nachlese. Native Quellen und Installation bleiben separat.

- Work-Navigation vollständig unter der globalen Navbar; sichtbarer Rückweg von der Teamverwaltung zur Teamübersicht.
- Private und gemeinsame Projektübersichten, bestehende Teams und tatsächliche Teamerstellung mit bestätigten Kontakten und ausdrücklichen Einladungen.
- Film-, Werbe- und Ausbildungsvorlagen ergänzen Ordner idempotent. Eigene Unterordner und projekt-/ordnergebundene Entwürfe; bestehende Namen, native Rootordner, IDs und Dateien erhalten.
- Private Moodboards mit Bildern, Notizen, Links, Bildbeschreibungen, Reihenfolge, breiten/hervorgehobenen Karten und Präsentation. Versioniertes Speichern/Öffnen, geschützte Originaldownloads und bestehende bestätigte Datei-Löschung.
- Unbestätigte Speicherung hält genau den übermittelten Stand fest und bietet bewusstes Wiederholen. Bis zur Bestätigung keine weiteren Mutationen. Ein inzwischen neuerer Stand wird nie als eigener Entwurf bestätigt; bewusster Reload bewahrt den Konfliktschutz.
- Native Grundriss-/Shotmaker-Verträge erhalten. Für weitere Altordner wird nur der hier fehlende Browsereditor benannt; kein pauschales Versprechen eines entfernten App-Editors. Private Container werden nicht als Teamverwaltung geöffnet.

## Quellen und Tests

Finaler Produktstand `90f1aa8de189a4b8f1cfe76b56e67f6e74b49c68`: funktionaler Vorgänger `b8ad6e05`, reine 17-Sprachen-Textkorrektur `e4e7647d`, zusätzlicher tatsächlicher Regressiontest `163840cf`, abschließende Wiederaufnahme-Korrektur in zwei UI-Dateien. Backend aus `7b6d711a` als `94f2b577`; Backendprodukt und SQL danach unverändert. SQL `20261210083010_browser_workspace_library.sql`, SHA256 `1f97a9eb4cf69fb2fb5403360d387dad4a2778323cf99f94c22818d3726ad393`. [Datei-/Schemavertrag](../browser-workspace-library-20261210.md).

130 unterschiedliche Fachfälle: ursprüngliche 129 und genau ein ergänzter Lost-ACK-Gegenfall. Alle 21 Bibliotheksfälle am Schluss erneut bestanden; überlappende Wiederholungen nicht addiert. ESLint, 22 Gestaltungsfälle und 17 Sprachkataloge/13.153 Schlüssel bestanden. Je Sprache 76 neue BrowserWorkspace-Schlüssel; frühere Werte und andere Namensräume unverändert. Nur der neue nativeFolderHint wurde anschließend neutral präzisiert.

54 abschließende Chromium-Fälle: 20 Abläufe/Geometriefälle und 34 Konfigurationen über 17 Sprachen. 36 vorherige WebKit-Konfigurationen decken die normalen Abläufe bei 1280/393 Pixeln ab; die abschließend geänderten Lost-ACK-/Peer-Konfliktwege zusätzlich in vier WebKit-Fällen, mit zwölf überlappenden Setupprüfungen. Keine unerwarteten Seiten-/Konsolenfehler; bewusst erzeugte 503-Antworten sind Gegenfälle. Tatsächliche Komponenten, Fassaden, Routen und lokale PGlite-Datenbank; externe Anmeldung, Navigation und Anbieterspeicher synthetisch. Keine echten Kundendateien oder Einladungen.

Vollständiger finaler lokaler Next-/TypeScript-Bau Exit 0/157,691 Sekunden, Ende 09:15:46 UTC. 3554 Eingaben unverändert; Beleg web/build-r4.safe.json SHA256 `aab04574349bfd948c3338b475185c66ef40316de7478b9cf6c4fccf4be65127`. Erfolgreiche Vorgängerbauten 187,087 und 179,028 Sekunden separat gebunden. Erster Bau endete während der Typprüfung mit 143, Ursache nicht belegt. Lokaler Bau ohne Produktionsgeheimnisse: Supabase-/Homepage-Prerender-Ersatzhinweise bleiben erhalten; tatsächliche Produktionskonfiguration erst im regulären gehosteten Bau.

Alle Gegenbelege erhalten: unvollständige Test-Sitzungsbindung, ungültiges Test-PNG und fehlende synthetische Kontaktbeziehung wurden korrekt abgewiesen; zu breite/implizite Selektoren, doppelte Überschriften und eine zu frühe Reload-Wertprüfung wurden nur im Harness korrigiert. WebKit nutzte vorhandene Laufzeitbibliotheken ohne Installation. Die mobile Top-Aufnahme wartet nach der Scrollanimation auf scrollY=0: Navbar y=0/h=64, Meins y=112/h=44. Kein Überdecken. Tatsächliche Produktkorrekturen betreffen Layoutbreite, exakte Vorlagenlabels, Feldnamen, begrenzte Titelhöhe, Ordnerentwürfe und Wiederaufnahme.

Die vermutete doppelte Erstdatei nach verlorener Bestätigung wurde ausdrücklich widerlegt: Der bestehende kanonische Namensindex verhindert den zweiten Commit mit 409. Tatsächliche Datenbankzählung: eine Datei/eine Version; exakte Wiederholung und nachfolgendes CAS-Speichern ergeben dieselbe Datei/Version zwei. Keine zusätzliche Datenbank-/Facadeänderung daraus. Der UI-Nachfolger macht die Wiederaufnahme verständlich und schützt ihren ursprünglichen Stand.

## Datenbank und Veröffentlichung

Geprüftes atomares Apply am 10. Dezember um 09:08:32 UTC, nach damaliger finaler WEB-Freigabe und vor Eingang des späteren Lost-ACK-Prüfhinweises bereits gestartet. Tatsächlichen Abschluss nachgelesen, kein unklarer Abbruch. Drei zusätzliche leere Tabellen, fünf Funktionen, zwei Trigger; alte Identitäten/Rechte/Owner, vorhandene Funktionskörper, Aufbewahrungsregeln und Einstellungen erhalten. Aktive Bereinigung an, endgültiger Provider-/Backupabschluss aus. Frische Restore-/Kontobindungen und alle vier öffentlichen RPC-Metadaten über echte lesende OpenAPI-Abfrage bestätigt. Fünf bestehende Advisorwarnungen unverändert, keine neuen. Keine Kundeninhalte oder Mitgliedschaften geschrieben.

Beleg database/apply-receipt.safe.json SHA256 `7b279ae85f6b33015eef70812c422469e2e43f56af119879b79911f8ad422a20`. Die darin aufgezeichnete damalige UI-Pause wird durch den gesonderten finalen Produkt-/Browser-/Baubeleg aufgelöst. Veröffentlichung erfolgt erst über sauberes main=origin/main und den regulären geschützten Produktionsbau. Der tatsächliche Runtime-/Livebeleg folgt in production/receipt.safe.json; bis dahin keine behauptete Websiteveröffentlichung.

Keine zusätzliche Konto-/Adminfreigabe, Kundenmail, native Installation oder automatische Dokumentübernahme. 44 bestehende Produktionseinstellungen bleiben erhalten. PostHog-Fehlernachlese erneut ohne error_tracking:read; keine neue Messung, täglicher Prüfagent aus. Echte Anmeldung aller drei Personen, vollständige Zusammenarbeit und physische Geräte sind eigene Nachweise. `.de` nur Provider-Metadatum. Belege inklusive aller Vorläufe: `/srv/cinegenius/handoffs/20261210-workspace-expansion/`.
