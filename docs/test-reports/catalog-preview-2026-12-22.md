# CSV-Vorschau und Bestätigung im Firmenkatalog

Stand vom 22. Dezember 2026. Die Änderungen betreffen die Katalogverwaltung im Firmendashboard und deren gemeinsame Importfunktion. Die Startstörung von App-Build 43 ist davon unabhängig und weiter offen.

## Befund

Die frühere Prüfung vom 17. Dezember hat die Bestätigung über ihren zugänglichen Namen angeklickt. In der tatsächlichen Darstellung hatten Text und Hintergrund der Schaltfläche dieselbe Farbe. Der Kontrast betrug in beiden Farbvarianten 1∶1. Bei fünf Beispielartikeln lag die Bestätigung zunächst außerhalb des Bildschirms. Die frühere Wiederholen-Aktion lud nur die Bestandsliste neu.

## Ablauf

Eine lokal geprüfte CSV löst eine Vorschau aus. Bei Änderungen warnt die Vorschau vor dem Ersetzen bisheriger Angaben. Bei unveränderten Artikeln bleibt der bisherige Veröffentlichungsstatus erhalten. Das Ergebnis zeigt die Anzahl neuer, geänderter und unveränderter Artikel, eine begrenzte Liste mit Beispielen und die getrennte Bestätigung. Erst diese speichert Änderungen. Der Browser markiert eine fehlerhafte Datei, zeigt die gemeldeten Zeilen und lässt die erneute Auswahl desselben Dateinamens zu. Nach geänderten Vorgaben oder einem Konflikt ist eine neue Vorschau erforderlich. Bei vorübergehenden Fehlern bleiben die Wiederholungsmöglichkeiten direkt im Import.

Fehler verweisen auf den Zeilenanfang des jeweiligen Datensatzes, auch nach Leerzeilen und mehrzeiligen Feldern. Die Dateiprüfung berücksichtigt UTF-8, UTF-16 mit Bytereihenfolgemarke und bei erkennbaren Katalogspalten Windows-1252. Sie verarbeitet auch Excel-Trennzeichenzeilen, französische Spaltennamen und leere unbenannte Spalten. Benannte unbekannte Spalten und befüllte unbenannte Spalten benötigen weiterhin eine ausdrückliche Zustimmung zum Auslassen. Größen-, Mengen-, Rollen- und Freigabegrenzen bleiben bestehen. Die Serverantwort muss den angeforderten Schritt, eine gültige Version und die vollständige Artikelanzahl bestätigen.

## Prüfung und Grenzen

- 48 Katalogtests einschließlich lokalem SQL und Fehlerfällen, 22 Designprüfungen, ESLint für die geänderten Quellen und Tests sowie 19 Sprachkataloge mit je 14.276 Schlüsseln bestanden. Der vollständige lokale Produktionsbau hat dieselben Eingabedateien vor und nach dem Lauf.
- Chromium mit echter Komponente, kompilierten Projektstilen, lokaler Testanmeldung und nachgebildetem Datenzugriff. Alle 19 Sprachen bei 320 Pixeln sowie Französisch bei 390 und 1.440 Pixeln in beiden Farbvarianten geprüft. Der Kontrast der aktiven Bestätigung beträgt 13,21∶1 im dunklen und 4,78∶1 im hellen Design. Eine erste Messung nach 100 Millisekunden lag noch in der Scrollbewegung. Nach deren Ende ist der Knopf sichtbar.
- Weitere Browserfälle umfassen den Vorlagendownload, leere und unlesbare Dateien, Größenlimit, doppelte Referenzen, erneute Auswahl, fehlgeschlagene Vorschau, veraltete Bestätigung, unterbrochenen Import, Zustimmung bei ausgelassenen Spalten, geänderte Vorgaben, Windows-1252, UTF-16, lange Dateinamen und den Rücksprung zur ersten Ergebnisseite.
- Eine vorhandene Datei vom 15. Dezember mit 208 Artikeln wurde getrennt in zwei Breiten und zusätzlich in einem zusammenhängenden lokalen französischen Browserablauf geprüft. Der zusammenhängende Test verbindet die echte Oberfläche, den tatsächlichen POST-Handler und die SQL-Importfunktion mit den Moderationstriggern in einer flüchtigen Datenbank. Eine zweite Datei im CineGenius-Spaltenformat ist mit denselben Datensätzen separat durch diesen Ablauf gelaufen. Sitzung, Berechtigung, Aufrufbegrenzung, HTTP-Transport, Lesebrücke und Cache-Aktualisierung waren simuliert. Die Vorschau ließ den einzigen Vorlageneintrag unverändert. Nach dem Bestätigen stimmten alle 208 eingelesenen Datensätze mit den gespeicherten Feldern überein. Nach erneuter Vorschau und Bestätigung weiterhin 209 private Einträge einschließlich Vorlage, keine Duplikate und keine Veröffentlichung.
- Kein echter Schreibzugriff im Kundenkonto, keine Kundenmail, keine Datenbankmigration und keine Prüfung auf einem physischen Mobilgerät. Aus der lokalen Prüfung lässt sich kein bestimmter Fehler im Historienverlauf eines einzelnen Kontos ableiten.

## Integration

Die unveränderte Katalogänderung wurde auf den neueren Hauptstand mit der separat entwickelten Kontolöschkorrektur übertragen. Die beiden Programmdifferenzen für den Katalog sind bytegleich. Die Tests für Katalog, Löschdateien und Schulvideos sowie der vollständige lokale Produktionsbau liefen am integrierten Stand. Die vorinstallierten lokalen Pakete stammten aus dem bestehenden Serverarbeitsplatz. Für den Serverbau beim Anbieter gilt die eingecheckte Paketbindung.

Ein vorangegangener Lauf wurde während der Typprüfung bei paralleler Serverlast abgebrochen. Ein Browserdurchgang endete im Zeitlimit und eine lokale Prüfung der konvertierten Datei wurde unterbrochen. Die abgeschlossenen Wiederholungen sind getrennt protokolliert. Die Telefonansichten wurden im Browser simuliert.

## Veröffentlichung

Die Website verwendet seit dem geprüften Livegang `989b9b1a` über `dpl_9XkYermx3hVX3Gz9ycp1hmGitHh1`. Zehn HTTP-Prüfungen auf beiden .co-Adressen und zwei Browserabläufe als Gast mit Rückweg bestanden. Die Anmeldung und der private Import wurden auf der Live-Website nicht mit einem Kundenkonto ausgeführt. Die vier Domainzuordnungen wurden beim Anbieter bestätigt. Geprüft wurden unter anderem die Anmeldung mit Rückkehr zum Firmenkatalog, die geschützte CSV-Vorlage und der öffentliche Katalog. Private Entwürfe und Artikelnummern blieben in den öffentlichen Antworten verborgen.
