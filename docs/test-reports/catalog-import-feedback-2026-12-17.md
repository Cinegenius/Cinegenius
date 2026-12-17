# Katalogimport: Rückmeldung und Wiederholung · 17. Dezember 2026

Status: lokal vorbereitet, nicht veröffentlicht. Keine Kundenmail, kein echter Import, keine Datenmigration.

## Befund

Die eng begrenzte lesende PIXLOC-Prüfung fand einen privaten Vorlagenartikel mit Referenz DEMO-001 und keinen Treffer für die im Screenshot aktive Suche „caméras“. Der übermittelte ursprüngliche Katalog mit 208 Referenzen wurde dadurch nicht als importiert bestätigt. Die Bestandsaufnahme sagt nichts über andere spätere Versuche aus.

Nach erfolgreichem Import leerte die Oberfläche nur den gelesenen CSV-Text. Das native Dateifeld und der zusätzliche Dateiname blieben belegt, während der Vorschauknopf deaktiviert war. Suche, Status und Seite konnten die gespeicherten Artikel weiter ausblenden. Im echten Komponenten-Browser mit simuliertem API-/Speicherzugriff auf dem alten Quellstand reproduziert.

## Änderung

Nach bestätigtem Erfolg werden Dateifeld und Dateiname geleert, Suche/Status/Seite zurückgesetzt und die vom Server bestätigten Anzahlen für neue, geänderte und unveränderte Artikel angezeigt. Dieselbe Datei kann wieder ausgewählt werden. Fehlgeschlagene Importe erhalten Datei und Filter. Leere Dateien erhalten eine ausdrückliche Fehlermeldung; veraltete Dateilesefehler dürfen eine neuere Auswahl nicht überschreiben.

Artikelnamen erhalten außerdem eine Mindestbasis in den flexiblen Ergebniszeilen, damit die Bedienelemente den Namen auf mittleren Breiten nicht auf wenige Zeichen zusammendrücken.

Berechtigungen, Parser, atomare Importregeln, Kontingente und ausdrückliche Adminmoderation unverändert. CSV-Import erstellt weiterhin private Entwürfe, keine automatische Veröffentlichung.

## Testdatei

`/home/cinegenius/.codex/exports/CineGenius-Katalog-Test.csv`: fünf französisch bezeichnete Musterartikel, Referenzen CG-TEST-001 bis CG-TEST-005, Kamera/Objektiv/Licht/Mikrofon/Stativ. UTF-8 mit BOM und Semikolon. Ohne Preise und Bilder; Preis auf Anfrage. Eindeutig als TEST bezeichnet mit Hinweis „Ne pas publier“. Mit dem echten Parser und erneut vom Datenträger eingelesen geprüft: fünf Zeilen, keine Fehler oder ignorierten Spalten. Nicht in ein Kundenkonto importiert.

## Prüfung und Grenzen

38 bestehende Katalog-Fachfälle bestanden. Browsernachweis nutzt tatsächliche Komponente, Sprachkataloge, CSS und Parser; Anmeldung, API und Speicherung sind lokale Prüfdaten. Die alte Darstellung wurde vor der Änderung reproduziert. 18 abschließende Chromium-Konfigurationen (die vorherige überlappende Runde wird nicht zusätzlich gezählt): 17 Sprachen bei 320 px und Französisch bei 1440 px; fünf sichtbare Entwürfe nach Erfolg, Filter-/Dateifeldrücksetzung, erneute Dateiauswahl, Erhalt bei 503 sowie leere und nur aus Leerraum bestehende Dateien. Keine Seiten-/Konsolenfehler oder horizontale Überläufe. Französische mobile und Desktopdarstellung als Bilder erhalten. Kein echter angemeldeter Live-Import oder physischer Gerätetest.

Die Sichtprüfung der ersten Nachher-Runde fand auf mittlerer Inhaltsbreite zu schmale Artikelnamen. Mindestbasis ergänzt und die abschließende Browserprüfung um eine tatsächliche Mindestbreite des Namens erweitert; ursprüngliches Bild erhalten. Der erste Vollbau wurde dafür gezielt beendet (143), nicht als bestanden gewertet.

Erster Vorher-Browserbau scheiterte an der Paketauflösung der außerhalb des Repositories gespeicherten alten Quelldatei. Nur den Prüfaufbau um den bestehenden node_modules-Pfad ergänzt; Gegenbeleg erhalten. Erste lesende SQL-Abfrage verwendete eine nicht vorhandene updated_at-Spalte, danach auf created_at begrenzt. Keine Produktionsdaten verändert.

Vollständiger finaler Next-/TypeScript-Websitebau Exit 0, 17 Sprachkataloge, gezieltes ESLint und 22 gemeinsame Designfälle bestanden. Markus hat danach die Veröffentlichung sowie den echten Chrome-Uploadtest in seinem bestehenden CineGenius-Firmenprofil beauftragt; dieser folgt erst nach bestätigtem Livegang.

Belege und ausführbare lokale Browserprüfung: `/srv/cinegenius/handoffs/20261217-pixloc-catalog-retry/`.
