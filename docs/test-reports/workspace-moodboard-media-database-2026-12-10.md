# Private Moodboard-Medien: Datenbankvertrag und Prüfgrenzen

Stand: 10. Dezember 2026, Datenbankänderung angewandt und unabhängig nachgelesen. Exakte Produktquelle `e0a125fe4283c810b98038b4bd9ee3834c772376`, Migration `20261210221915_workspace_moodboard_media.sql`, SHA256 `3f370207e467d5d7707431df30d94ed4f544cdc7dd5ba8613ef5d91b18ff0a42`. WEB hat Markus’ direkten Liveauftrag nachgelesen und besitzt den Website-Livegang. Diese Datenbankprüfung allein veröffentlicht keine Oberfläche und installiert keine native App.

## Enger Änderungsumfang

Zwei bestehende Funktionskörper werden additiv erweitert: `workspace_team_files_v1` akzeptiert vier weitere Dateitypen; `workspace_team_file_browser_library` prüft verifizierte Audio-/Videoverweise auf dasselbe berechtigte Projekt. Keine Tabellen, Funktionen, Identitäten, Rechte, Piloten oder öffentlichen Medien-URLs kommen hinzu. Der private Bucket `workspace-team-files` erhält ausschließlich MP4, WebM, MP3 und WAV zusätzlich zu seinen elf bestehenden MIME-Typen. Seine 25-MiB-Grenze und sämtliche übrigen Felder bleiben erhalten.

Der Veröffentlichungsoperator bindet den vollständigen aktuellen Katalog einschließlich 393 Funktionen, alle alten Identitäten, 187 Datenbereiche, Laufzeitkontrollen und Wiederherstellungsbindungen. Alle Bucketzeilen werden zusätzlich vollständig gebunden. Ausschließlich die genaue, duplikatfreie Vereinigung der bisherigen MIME-Liste mit den vier benannten Typen des einen Buckets darf abweichen. Andere Bucketzeilen, Größenlimit, Privatstatus und alle übrigen Felder müssen exakt gleich bleiben. Prüfungen erfolgen vor und nach der Änderung sowie nach der Bindung der Laufzeitprüfsummen innerhalb derselben Transaktion.

## Prüfungen und Anwendung

- PostgreSQL 17.5 als lokale WASM-Laufzeit: beide alten Funktionskörper bytegleich zur frisch gelesenen gehosteten Datenbank, exakt zwei neue Körper, sonstige Katalogmetadaten und Identitäten unverändert; vollständige Rücknahme geprüft.
- 22 tatsächliche lokale Operatorfälle bestanden: vollständige Probe, Rücknahme und Anwendung; gezielte Abweisung zusätzlicher Formate, entfernter alter Formate, doppelter MIME-Werte, fremder Bucketänderungen, Quoten-/Rechte-/Aufbewahrungsänderungen sowie später Fehler nach Bindungsänderung.
- 19 gezielte Wiederherstellungs-/Löschsperrfälle bestanden. Zusätzlicher erster Lauf enthielt drei unverändert alte Maintenance-Testfixtures mit fehlendem `admin-password-policy`-Mock; Originalfehler bleiben erhalten, keine behauptete vollständige Maintenance-Abnahme.
- Erste lokale Operatorfassung scheiterte an SQL-Operatorpräzedenz in einer neuen Vergleichsklausel. Klammerung vor jeder gehosteten Mutation korrigiert; ursprünglicher Fehler bleibt erhalten.
- Unabhängige WEB-Prüfung rekonstruiert beide erwarteten Funktionskörper aus den drei unveränderten Migrationsankern und bestätigt sämtliche übrigen Metadaten.
- Gehostete ROLLBACK-Probe am 10. Dezember um 22:49:24 UTC erfolgreich. Separate Nachlese um 22:49:33 UTC bestätigt den vollständigen alten Katalog, Identitäten, Kontrollen, Bucketzeilen, Prüfsummen, Bereitschaft, Registry und Operator-Kontext. Strikter Gesamtvergleich bleibt fehlgeschlagen: allein `public.rate_limit_buckets` hat bei unverändert 520 Zeilen einen anderen Inhaltshash; 186 andere Datentabellen unverändert. Der einzelne Schreiber ist nicht zugeordnet. Keine nachträgliche Lockerung der SQL-Prüfungen.

- Erster echter Anwendungsversuch am 10. Dezember um 22:52:20 UTC vor jeder Migration durch die unveränderte Datenprüfung gestoppt. Frische unabhängige Nachlese bestätigt den alten Gesamtzustand; allein der technische Anfragezähler hatte sich seit der gebundenen Baseline fortgeschrieben. Neue Baseline und neue unabhängige Freigabe, keine Lockerung oder blinde Wiederholung.
- Abschließende atomare Anwendung am 10. Dezember um 22:53:34 UTC. Separate Nachlese um 22:53:42 UTC: **alle 16 strikten Prüfgruppen bestanden**, exakt zwei neue Funktionskörper unter 393 bestehenden Funktionen, sämtliche Identitäten/Rechte/Kontrollen erhalten. Alle 186 übrigen Datentabellen einschließlich Anfragezähler exakt unverändert; ausschließlich die erlaubte MIME-Ergänzung des einen Buckets. Registry weiterhin nachweislich nicht vorhanden, keine neue Historientabelle erzeugt.
- Wiederherstellungsbindung um 22:54:04 UTC aktualisiert. Abschließende lesende Kontrolle um 22:54:05 UTC bestätigt neue Funktionshashes, Bucketkonfiguration und Übereinstimmung mit den externen Prüfsummen. Aktive Bereinigung an, endgültiger Abschluss aus. Fünf bereits bestehende Provider-Sicherheitswarnungen einschließlich aller Metadaten unverändert, keine neuen Befunde.

## Wiederherstellung und Native

Die vier gebundenen Wiederherstellungsquellen werden separat geprüft. Nur `lib/work-team-files.ts` ändert vier MIME-Konstanten; die von der Wiederherstellung verwendeten UUID-/Hash-Helfer und alle übrigen Bytes bleiben gleich. Die drei anderen Quellen und der Runner bleiben exakt erhalten. Die neue Quellbindung erfolgte nach bestätigter Anwendung:  Quelle zuerst, Prüfsummenbindung zuletzt. Eine Unterbrechung dazwischen wird vom unveränderten Runner wegen unterschiedlicher Hashes abgewiesen. Kein Wiederherstellen, Replay, Ledger-Lesen oder Öffnen von Traffic ist Teil dieser Arbeit.

Native37 enthält noch keinen entsprechenden Audio-/Videodownloadpfad. Der getrennte native Vertragsentwurf ist keine Implementierung oder Geräteabnahme. Aktive Löschbereinigung bleibt eingeschaltet; endgültiger Anbieter-/Backupabschluss bleibt ausgeschaltet, unbekannte Aufbewahrungsfristen bleiben NULL. Keine Kundenmail, Kundentestdaten, zusätzlichen Kontorechte oder kostenpflichtigen Tests.

Belege: `/srv/cinegenius/handoffs/20261210-moodboard-workflow/app-database/`. Echte angemeldete Bedienung, Safari/WebKit und physische Geräte sind eigene Prüfgrenzen.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261210-moodboard-workflow/app-database/receipt.safe.json`, SHA256 `406c50ce42178eb1be99ba495693e72533c6d5d832e953a0b94b3def0ef42356`. 35 gebundene Belege. Der Website-Livegang einschließlich zusätzlicher Canvas-Bedienwünsche bleibt bei WEB; diese Arbeit macht keine Aussage über dessen späteren Abschluss.
