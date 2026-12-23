# Jahrescheck für Firmen und persönlichen Fundus · 23. Dezember 2026

## Bedienung

Unter `/dashboard/inventory-review` lassen sich der eigene Fundus und jedes veröffentlichte Firmenprofil einzeln prüfen. Der Einstieg steht auch im jeweiligen Firmenbereich und im persönlichen Fundus. Ein offener Check erscheint als Punkt an der Glocke und als Hinweis in den Mitteilungen. „Alle gelesen“ beeinflusst den Jahrescheck nicht.

Der erste Termin liegt ein Kalenderjahr nach Anlage der Firma oder des ältesten noch geteilten Fundusstücks. Nach der Bestätigung gilt ein neues Kalenderjahr. Die Berechnung erfolgt in UTC. Für den 29. Februar verwendet die Anwendung im Folgejahr den 28. Februar. Wer den Hinweis ignoriert, verliert durch diesen Check keine Inhalte. Es gibt keinen zusätzlichen E-Mail-Versand, keine automatische Deaktivierung und keine Änderung an der getrennten Laufzeit einzelner Inserate.

- „Alles ist aktuell“ bestätigt den vollständigen Bereich mit einem Klick. Der Suchbegriff und die Zahl der aktuell geladenen Zeilen schränken die Bestätigung nicht ein.
- „Ausblenden“ markiert einzelne Einträge. „Behalten“ nimmt die Markierung zurück. Eine zweite Ansicht nennt vor dem Speichern alle betroffenen Stücke. Abbrechen lässt die Auswahl unverändert.
- Bei Firmen werden das Profil mit Ort, Website und Beschreibung, die Produkte des Katalogs sowie separat veröffentlichte Ausstattung und Fahrzeuge berücksichtigt. Ein Firmenprofil kann auch ohne Artikel bestätigt werden. Für Änderungen führen Links zur Firmenbearbeitung, zum Katalog und zu den Angeboten.
- Bei Privatpersonen werden geteilte Stücke und ergänzende öffentliche Marktplatzangebote aus denselben Fundusbereichen berücksichtigt. Ein reiner Kostümfundus öffnet keine zusätzlichen Bereiche. Nicht geteilte Entwürfe und private Lagerorte fehlen im Check.

## Schutz und Datenhaltung

Die Prüfung ist dem persönlichen Konto oder dem aktuellen Firmeninhaber vorbehalten. Anmeldewechsel, abgelaufene Sitzungen und veraltete Bearbeitungsstände führen zu einem erneuten Laden. Der Server ermittelt selbst die betroffenen Bereiche und kontrolliert die Auswahl erneut unter Sperren. Änderungen an Beständen, bestätigtem Termin und Profil verhindern eine Bestätigung mit einem alten Stand. Die Bestätigung ändert keine Verfügbarkeit und keine Preise.

Die Migration `20261223104201_annual_inventory_review.sql` speichert nur den Bezug zur jeweiligen Firma oder zum Profil und den Zeitpunkt der letzten Bestätigung. Beim Löschen des Bezugs entfällt der Termin. Direkter Zugriff durch Gäste oder angemeldete Benutzer auf Tabelle und Datenbankfunktionen bleibt gesperrt. Der Schreibschutz für laufende Kontolöschungen wird auch für Firmen geprüft.

Die Ausblendung entfernt beim Firmenkatalog die betreffende Marktplatzauswahl und gibt deren Platz frei. Persönliche Fundusstücke wechseln zurück zu privat. Eigenständige Inserate werden aus der Veröffentlichung genommen. Einträge und Fotos bleiben gespeichert. Die ursprünglichen Prüfregeln gelten auch bei einer späteren Wiederveröffentlichung. Keine Bestätigung schaltet ein Angebot frei.

## Lokale Prüfung und Grenzen

- 461 von 461 Fällen aus 40 Testdateien bestanden. Darunter sind 22 Datenbankfälle im Fundus-Test mit echten lokalen Migrationsfunktionen und Testdaten. Ein früherer Lauf las während einer Katalogänderung unvollständiges JSON. Der vollständige Lauf bei unveränderten Dateien bestand.
- 208 Katalogartikel mit 50 Marktplatzplätzen, große Auswahlen über die Seiten hinweg, getrennte Firmen, alte Kategorien, Datumsgrenzen, nicht öffentliche Medien, konkurrierende Bearbeitung, Kontosperren und vollständiger Rücklauf bei abgewiesener Auswahl geprüft.
- 22 Designprüfungen und 19 Sprachkataloge bestanden. Die neuen Produktdateien bestanden die statische Prüfung. Die drei Fehler und drei Warnungen im vorhandenen Firmendashboard waren schon auf dem Ausgangsstand vorhanden.
- Chromium mit simulierten Konten, Antworten und Beispieldaten. 22 Abläufe mit 154 Zustandsprüfungen bei 320, 390 und 1.400 Pixeln sowie 21 Durchläufe für die Glocke und die Mitteilungen bis 1.440 Pixel. Die Prüfung umfasst alle 19 Sprachen, Wechsel des Kontos, Ablehnung bei veraltetem Stand, Wiederholung, Abbrechen und Zurückgehen.
- Der erste vollständige lokale Bau wurde während der Typprüfung mit Status 137 beendet. Der getrennte Lauf mit 4 GB Node-Speicherlimit bestand in 227,972 Sekunden. Die 4.353 Eingaben blieben unverändert. Beim Erstellen der Startseite erschien die bekannte Meldung zu fehlenden Empfehlungen. Bei der anschließenden Leseprüfung beider öffentlichen .co-Einstiege enthielten die Antworten jeweils zehn unterschiedliche Locationlinks.
- Die vorhandene Ereignismessung lieferte beim Vorabvergleich keine passenden Ereignisnamen für den Fundus oder den Katalog. Daraus lässt sich keine Aussage zur tatsächlichen Nutzung ableiten. Keine neue Messung und keine Aktivierung des täglichen Prüfagenten.

## Veröffentlichung und Nachprüfung

Webstand `217ba7cc` über `dpl_E46ofP1bv9Zk28UVftK5em1U1YZr` veröffentlicht. Der saubere Hauptzweig stimmte beim Start und nach dem geschützten Webbau mit dem Hauptzweig auf GitHub überein. Nach dem lokalen Bau kamen ausschließlich vier Dokumentationsänderungen hinzu. Alle 4.354 geprüften Dateien blieben während der Veröffentlichung unverändert. Der Anbieter bestätigte die vier Domainzuordnungen und die unveränderten Metadaten der 44 Umgebungseinträge.

Nach dem Probelauf wurde die Änderung zurückgenommen und der ursprüngliche Zustand durch eine unabhängige Abfrage bestätigt. Danach wurde die geprüfte Änderung einmal angewandt. Hinzu kamen die Bestätigungstabelle mit zwei Löschbezügen, zwei Datenbankfunktionen und eine Schreibsperre für laufende Kontolöschungen. Die Wiederherstellungsvorgaben enthalten die neue Migration. Die bisherigen Löschfunktionen blieben aktiv. Keine Wiederherstellung ausgeführt und keine Bestandsdaten geändert.

Der Datenbankdienst erhielt für eine zufällige, nicht vorhandene Kennung die erwarteten leeren Antworten. Die entsprechenden drei Gastabrufe wurden mit HTTP 401 abgewiesen. Die Datenbankprüfung bestätigte die Zugriffssperren für beide Browserrollen und wies Prüfversuche für unbekannte Einträge zurück.

20 HTTP-Prüfungen auf beiden .co-Einstiegen und zwei Chromium-Gastabläufe bei 320 Pixeln auf Deutsch und 1.440 Pixeln auf Englisch bestanden. Auch beim gehosteten Bau erschien der bekannte Hinweis zu fehlenden Empfehlungen. Bei der Liveprüfung enthielten beide Startseiten jeweils zehn unterschiedliche Locationlinks. Geprüft wurden die neue Versionskennung, der tatsächlich ausgelieferte Erinnerungscode, die Anmeldung mit Rückweg, der Weg zur Registrierung, die geschützten Datenabrufe, der Marktplatz und die Profilansicht. Der öffentliche PIXLOC-Katalog lieferte an beiden Einstiegen 208 Artikel.

Der Vergleich der letzten sieben Tage ergab vor und nach dem Livegang keine passenden Ereignisnamen in der bestehenden Messung. Daraus lässt sich die Nutzung nicht ableiten.

Das Bestätigen und das Ausblenden wurden ausschließlich mit lokalen Testdaten durchgespielt. Live wurde kein Kundenkonto verwendet, kein Artikel umgestellt und keine zusätzliche E-Mail versandt. Keine native Veröffentlichung und keine Abnahme auf physischen Geräten.

Interner Nachweis unter `/srv/cinegenius/handoffs/20261223-annual-review/receipt.safe.json`.
