# Private Projektabfragen: Sperrreihenfolge

Am 10. Dezember meldeten gleichzeitige Work-Abfragen nach dem Planungsrelease `40P01` und `55P03`. Das betroffene bestehende Projekt ist privat (`mine`), kein neues gemeinsames Projekt. Der alte Helfer sperrte zuerst die Projektzeile; die Planung zuerst den Teamcontainer. Library, Referenzen und Dateien konnten dadurch gegenseitig warten.

Die gezielte Migration ergänzt ausschließlich im bestehenden Projekthelfer die Reihenfolge Teamcontainer → Projekt. Die Containerzuordnung ist durch den vorhandenen Identitätstrigger unveränderlich. Nach der Teamsperre wird die Projektzeile erneut gelesen und gesperrt. Kontoschutz, Eigentum, Mitgliedschaft, Archivierung, Löschsperren sowie der Kontextschutz gemeinsamer Projekte bleiben erhalten. Virtuelle native Teamwurzeln behalten ihre ursprüngliche Identität.

## Prüfungen vor Anwendung

- Reale, getrennte PostgreSQL-16.16-Verbindungen auf einem isolierten Unixsocket: alter Ablauf reproduziert `40P01`. Die erste Sperre wird ausdrücklich als Testbarriere gehalten; die anschließenden Planung-/Library-Aufrufe verwenden die echten Funktionen.
- Korrigierter Ablauf: ein wartender Library-Aufruf hält keine Projektzeilensperre; die andere Verbindung kann Planung abschließen. Danach 72 echte parallele RPC-Aufrufe über Projekt, Library, Referenzen und Planung, ohne Wiederholungslogik.
- Fremde private Projekte, archivierte/fehlende Teams und direkter Zugriff ohne gemeinsamen Projektkontext werden verweigert. Native virtuelle Teamwurzel bleibt erreichbar; Containerwechsel wird abgewiesen. Der bestehende Kontoschutz verhindert einen gleichzeitigen Mitgliedsentzug; nach regulär abgeschlossenem Entzug scheitert die nächste Abfrage.
- Getrennte PostgreSQL-17.5-WASM-Probe: genau ein Funktionskörper geändert, alle Objektidentitäten, Rechte, Daten und Betriebseinstellungen erhalten; vollständige Rücknahme geprüft. WASM gilt nicht als Mehrverbindungsprüfung.
- Aktuelle reine SELECT-Projektionen für die drei Pilotkonten durch die tatsächlichen Clientparser und Projektgruppierung geprüft: keine ungültigen Formen oder doppelten IDs. Das ist keine angemeldete Browserprüfung und erklärt allein nicht den Screenshot mit dem allgemeinen Ladefehler.

Die frühen Prüfläufe sind separat erhalten: Composite-Rückgabe des nativen PostgreSQL-Treibers, erwarteter Fehlercode und der bestehende exklusive Kontoschutz wurden ausschließlich im Test richtiggestellt. Keine Schutzprüfung im Produkt entfernt.

Belege: `/srv/cinegenius/handoffs/20261210-workspace-load-investigation/app/`, insbesondere `concurrency-v5.safe.json`, `root-parser.safe.json` und `database/local-model-pg17/receipt.safe.json`. Alle Testinhalte sind synthetisch. PostgreSQL dokumentiert die konsistente Sperrreihenfolge unter [Deadlocks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-DEADLOCKS).

## Tatsächliche Anwendung und Prüfgrenzen

Nach unabhängiger WEB-Review unter Markus’ bestehendem Korrektur-/Liveauftrag am 10. Dezember um **22:14:24 UTC / 23:14:24 MEZ** atomar angewandt. Quellcommit `fae57434`, auf sauberem `main = origin/main` als `1e06f7dd` integriert. Migration SHA-256 `345b918103b5879900c2486d570706584a7f9cb0c902c841b1dcf4e6ea6bc54f`. Genau ein Körper unter 393 bestehenden Funktionen; keine neue Funktion, Tabelle, Berechtigung oder Betriebsregel. Alle alten Objektidentitäten erhalten.

15 lokale Fälle für den erzeugten Operator prüfen vollständige Rücknahme, Berechtigungs-/RLS-/Sequenz-/Fristen-/Kontrollabweichungen und Abbruch nach internen Prüfpins. Erste gehostete Probe vor der Migration wegen eines regulär fortgeschrittenen Worker-Zeitstempels abgewiesen; Originalfehler und unveränderter Zustand nachgelesen. Neue unabhängig gebundene Ausgangslage, erfolgreiche vollständige Probe mit Rücknahme und anschließend genau eine Anwendung. Kein Schutz gelockert und keine Anwendung wiederholt.

Während der atomaren Anwendung waren alle 187 Datentabellen unter Sperren unverändert. Die separate Nachlese um 22:14:26 UTC bestätigt den erwarteten vollständigen Katalog, Identitäten, Kontrollen, Prüfpins und 186 unveränderte Datentabellen. **Der strikte Gesamtnachlesetest bleibt ausdrücklich fehlgeschlagen:** ausschließlich `public.rate_limit_buckets` hat bei weiterhin 519 Zeilen einen anderen Inhaltshash. Der bestehende Anfragezähler kann nach Freigabe der Transaktionssperren weiterschreiben; der konkrete Schreiber wurde nicht einer Anfrage zugeordnet. Diese Abweichung wurde unabhängig geprüft und eng für die anschließende externe Pinbindung akzeptiert. Originalfehler, Prüfer und SQL-Schutz bleiben unverändert.

Externe Wiederherstellungsbindung um 22:16:28 UTC aktualisiert: nur Datenbank-/Teamprüfwerte geändert, bisheriger Restorewert, vier Quellen, Runner und externe Belegidentität erhalten. Kein Restore oder Wiederabspielen ausgeführt. Frische reine Nachlese um 22:16:49 UTC bestätigt aktuellen Helferkörper, passende externe Prüfpins, aktive Bereinigung und weiterhin gesperrten endgültigen Abschluss. Sicherheitsprüfung bytegleich zum vorherigen Release: fünf bestehende Warnungen, keine neuen.

Abschlussbeleg mit 35 gebundenen Dateien: `/srv/cinegenius/handoffs/20261210-workspace-load-investigation/app/database/receipt.safe.json`, SHA-256 `e0d4e759615d2f13c88c7790c573fe774ab3c9a10d4001090dcdd4a4ca0744d2`.

Die separate UI-/Scrollkorrektur von WEB ist als Runtime `6db9fe83` veröffentlicht. Dieser Datenbankabschluss verursacht keinen weiteren Websitebau oder eine native Installation. Öffentliche Schnittstellen und Sprachtexte bleiben gleich. Keine angemeldete Browser- oder physische iPhone-Abnahme; insbesondere ist damit nicht bewiesen, dass sämtliche Ursachen des allgemeinen Ladefehler-Screenshots behoben sind. Der tägliche Prüfagent bleibt aus.
