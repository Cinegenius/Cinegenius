# Kontolöschung und Admin-Übersicht · 21. Dezember 2026

Veröffentlichte Websiteänderung auf Basis von `9254f654` mit Dokumentationsstand `07552f85`. Keine Änderung der Betriebsregeln oder nachträgliche Erweiterung vorhandener Löschanfragen. Die gemeinsam verwendete Kontoseite und der Admin-Bereich benötigen keinen neuen nativen Einstieg.

## Auswahl im Konto

Die persönliche Löschanfrage funktioniert weiter ohne Zusatzauswahl. Die optionale, anfangs leere Checkbox zeigt die Namen der geeigneten eigenen Firmen sowie die Anzahl von Firmen, Inseraten, Katalogartikeln, Dienstleistungen, Beiträgen und geschützten Dateien. Nullwerte entfallen. Die Bestätigung wiederholt den Umfang. Die Auswahl bezieht sich auf alle angezeigten Inhalte zusammen. Neue Sitzung, geänderter Umfang oder fehlgeschlagene Bestätigung erfordern eine erneute Prüfung. Ein verlorener Rückgabestatus löst ausschließlich eine Statusabfrage aus.

Die bestehende persönliche Bereinigung, das Löschjournal und die getrennte Prüfung von Dienstleistern und Sicherungskopien bleiben erhalten. Eine abgewählte Firma kann weiter eine manuelle Prüfung erfordern. Organisationen, Apps, geteilte Projekte und Teams werden durch die Auswahl nicht gelöscht. Firmen mit anderen Mitgliedern, Einladungen, Organisationsverknüpfungen, fremden Inseraten, kostenpflichtigen Rechten oder ungeklärten Medien bleiben ausgenommen. Auch Angebote mit Buchungen, Bewerbungen, zugehörigen Unterhaltungen oder Servicefällen sowie Beiträge mit fremden Antworten sind ausgenommen. Verbleibende Prüfprotokolle und andere persönliche Verknüpfungen können weiter eine Prüfung auslösen.

## Verarbeitung

`GET /api/account` mit `X-Owned-Preview: 1` liefert bei noch fehlendem Auftrag einen kontogebundenen Umfang. `DELETE /api/account` kann dessen geprüfte Version in `X-Erase-Owned` übernehmen. Ohne diese Angabe bleibt es beim bisherigen Verhalten. Die private Vorschau enthält keine frei wählbaren Ziel-IDs. Vor dem Schreiben prüft der Server Sitzung, Umfang und bisherigen Auftrag. Die Datenbank sperrt die betroffenen Eltern und prüft die Auswahl im selben Vorgang wie die Löschung. Die Wiederherstellungssperre muss bestätigt sein. Jede Ablehnung innerhalb der Transaktion nimmt die Inhaltsänderungen zurück. Der Dienst für Kontolöschungen löscht die zugehörigen eigenen Dateien über die bestehende, einzeln bestätigte Dateiliste. Nur Anzahlen und der Prüfhinweis werden als Ereignis gespeichert. Bei bereits bestehenden Anfragen, Webhooks und Wiederholungen gibt es keine nachträgliche Mitlöschung.

## Admin-Bereich

Unter `/admin/privacy-requests` stehen Prüffälle zuerst. Die Filter zählen alle Anfragen und laden jeweils bis zu 50 weitere Fälle. Angezeigt werden Zeit, Antwortfrist, Grund, nächste Handlung, zusätzliche Löschumfänge sowie verbleibende Firmen mit Anzahl weiterer Mitglieder, Einladungen und Inserate. Aktive Identitäten werden bei Bedarf über die bestehende Anmeldung aufgelöst. Bei gelöschten Konten bleibt eine Vorgangsnummer. Kein zusätzlicher Identitätsspeicher. Technische Tabellennamen sind eingeklappt. Eine erneute Prüfung startet erst über die Detailansicht und setzt eine passende Revision voraus. Sie ändert keine Einwilligung.

## Betrieb und Prüfgrenzen

Auf ausdrücklichen Liveauftrag wurden die Migrationen `20261221080000_account_owned_content.sql` und `20261221080100_account_review_queue.sql` vor der Website angewendet. Die bisherigen Funktionskörper, Prüfwerte, Fristen und Zeitpläne bleiben unverändert. Bei einer Rücknahme zuerst die frühere Website herstellen. Bereits ausgeführte Löschungen sind endgültig.

Die Datenbanktests verwenden isolierte PGlite-Daten mit den bestehenden Löschfunktionen und synthetischen Ergänzungen. Im ersten Medientest fehlte die Spalte für die bewertende Person in der Testtabelle. Nach Anpassung der Testdaten liefen die Dateientfernung und die aktive Benachrichtigung durch. Der erste Gesamtlauf enthielt drei fehlende Dateiverweise für den Test der Dienstleistungsdaten. Der Nachlauf mit den vorgesehenen Pfaden für `CG_WORKING_SQL` und `CG_ACTIVE_SQL` ist getrennt belegt.

Browserprüfung mit Playwright und Chromium, da das Browser-Plugin nicht verfügbar war. Beide tatsächlichen Komponenten mit lokaler Navigation, synthetischer Sitzung, simulierten Antworten und Projektstilen in 19 Sprachen bei 320 Pixeln. Auswahl, Abbruch, Bestätigung, Datenprüfung und Statusfilter geprüft. Deutsche Desktopansichten zusätzlich angesehen. Keine echte Anmeldung, kein physischer Gerätepass und keine produktiven Löschtests. Belege unter `/srv/cinegenius/handoffs/20261221-account-owned-content/`.

## Ergebnis

Die parallele Dokumentation zum App-Start aus `07552f85` ist erhalten. 80 gezielte Tests im letzten Durchlauf bestanden, einschließlich der drei Dienstleistungsfälle. Der breitere Vorlauf mit 228 von 231 erfolgreichen Tests überschneidet sich damit. ESLint für die geänderten Produktquellen, gemeinsame Designprüfung und 19 Sprachkataloge mit 14.235 Schlüsseln bestanden. Lokaler vollständiger Next-Build mit TypeScript und 213 erzeugten statischen Seiten beendet mit Exit 0. Beim Vorberechnen von Startseite und Projektübersicht fehlten lokale Datenbankvariablen. Die geschützten Löschseiten und Schnittstellen sind dynamisch. Der Build ist keine Bestätigung einer echten angemeldeten Sitzung.


## Liveprüfung

Der freigegebene Produktstand `4054381e` ist über `dpl_BKg71x81RygDnDsVaDo2fb236ztb` veröffentlicht. Die beiden Funktionen wurden in der verknüpften Datenbank zunächst in einer zurückgerollten Transaktion geprüft, anschließend gemeinsam eingerichtet und unabhängig nachgelesen. Die Funktionskörper entsprechen den geprüften Dateien. Direkte Aufrufe durch Gäste und angemeldete Standardrollen sind gesperrt. Der bestehende Prüfwert für die Kontolöschung blieb unverändert. Die Vorschau für eine zufällige synthetische Kennung und die zusammengefasste Admin-Abfrage wurden ohne neue Löschanfrage geprüft.

Nach Erneuerung der bestehenden CLI-Sitzung war der erste abgelehnte Anbieterabruf behoben. Der geschützte Produktionsbefehl lief in 157,368 Sekunden mit Exit 0. Der Anbieter bestätigte denselben Commit für alle vier Domainzuordnungen. Alle 4.268 Eingaben und die Metadaten der 44 Umgebungsvariablen blieben unverändert. Der Releaseprozess hat den Vergleich direkt durchgeführt. Den nachträglich für den Abschlussbericht benötigten zweiten Dateiabzug haben wir separat erstellt und erneut abgeglichen.

Zwölf lesende HTTP-Prüfungen auf beiden .co-Einstiegen und vier Chromium-Gastabläufe bei 390 und 1280 Pixeln bestanden. Die geschützten Bereiche führten zur sichtbaren Anmeldung mit korrektem Rückweg. Kontodaten und Admin-Übersicht blieben Gästen verwehrt. Die neuen deutschen Texte für Konto und Admin wurden in den ausgelieferten Sprachdaten nachgewiesen. Die lokal erzeugten Dateinamen zweier JavaScript-Pakete waren online nicht gültig. Daraus ergibt sich kein Vergleich der kompilierten Pakete. Die .de-Domains wurden nur anhand der Anbieterzuordnung geprüft. Die angemeldeten Dialoge wurden mit synthetischen Daten lokal geprüft. Keine reale Löschanfrage, kein Mailversand im Test und keine Geräteabnahme. Beleg unter `/srv/cinegenius/handoffs/20261221-account-owned-content/production/receipt.safe.json`.
