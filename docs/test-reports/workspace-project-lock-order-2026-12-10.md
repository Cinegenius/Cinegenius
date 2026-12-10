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

## Veröffentlichungsgrenze

Beim Quellabschluss vorbereitet; kontrollierte gehostete Rücknahmeprobe, Anwendung und unabhängige Nachlese folgen separat. Keine neue Websiteveröffentlichung, native Installation oder physische Geräteabnahme aus diesen Tests ableiten. Die UI-/Scrollkorrektur wird getrennt von WEB veröffentlicht. Öffentliche Schnittstellen und Sprachtexte ändern sich hier nicht.
