# Freiwillige Zuordnungshilfe im Firmenkatalog

22. Dezember 2026. Bei unbekannten Spalten oder Kategorien kann die Firma selbst zuordnen oder einzelne Bezeichnungen für einen Vorschlag von OpenAI auswählen. Eine Zuordnung führt erneut zur Prüfung. Erst die getrennte Importbestätigung speichert Änderungen. Die Zuordnungshilfe ist auf 20 Anfragen je Konto und 400 insgesamt pro 24 Stunden begrenzt.

Produktstand `475e6308`. 69 Katalogtests, 22 Designprüfungen, 19 Sprachen und der vollständige lokale Produktionsbau bestanden. Lokale Browserprüfung mit simulierten KI-Antworten und getrennte Importprüfung mit 208 Artikeln ohne KI. Keine Änderung an Kundenkonten, kein neuer nativer Build.

## Bedienung und Datenfluss

Die Datei wird zunächst im Browser gelesen. Unbekannte Spaltennamen und nicht erkannte Kategorien lassen sich einzeln zuordnen. Sind alle drei Pflichtspalten unbekannt, muss die Person zuerst bestätigen, dass die erste Zeile Überschriften enthält. Bei Zubehör mit identischer Bezeichnung benennt die Auswahl zusätzlich den Fachbereich. Der Import berücksichtigt plausibel erkennbare ältere Windows-Exporte. Ungültige Dateien und uneindeutige Spalten bleiben geschützt.

Erst nach Auswahl und Klick werden die angekreuzten Bezeichnungen an CineGenius geschickt. Der Server prüft Herkunft, Sitzung, Konto und Bearbeitungsrecht der Firma. OpenAI erhält die ausgewählten Bezeichnungen mit Positionen und die möglichen Zuordnungen. Es werden weder die Datei noch Kontokennungen übergeben. Schon vor der Auswahl wird auf vertrauliche Inhalte hingewiesen. Ein Filter schließt beispielsweise E-Mail-Adressen aus, kann aber vertrauliche Angaben in frei benannten Feldern nicht immer erkennen.

Antworten dürfen nur bekannte Zielkennungen und gültige Positionen enthalten. Zeitüberschreitungen, leere Ergebnisse und ausgeschöpfte Kontingente lassen die manuelle Zuordnung verfügbar. Es gelten zusätzlich vier Anfragen pro Minute je Konto und höchstens 20 Bezeichnungen je Anfrage. Der Anbieteraufruf setzt `store: false`. Die Zuordnung ändert ausschließlich bestätigte Spaltennamen oder noch offene Kategorien. Der normale Import prüft die Datei und ihre Vorschau danach erneut. Die getrennte Warnung für das Auslassen von Spalten bleibt erhalten.

## Prüfung und Grenzen

- ESLint der geänderten Komponenten, API, Hilfsfunktionen und Tests ohne Befund. 19 Sprachkataloge mit 14.312 Schlüsseln, lokaler Next.js-Bau mit Typprüfung und Vergleich aller Eingaben.
- 22 lokale Ansichten der Zuordnungshilfe in Chromium, darunter alle Sprachen bei 320 Pixeln. Zusätzlicher Ablauf mit manueller Korrektur, fehlender Kopfzeile, möglicher Kontaktangabe, Seitenwechsel, Limits, Ausfall, später Antwort und Dateiwechsel. 23 Ansichten und neun Abläufe für die reguläre Vorschau. API-Antworten und Sitzung im Browser simuliert.
- Separater französischer Test mit 208 Artikeln aus einem Originalexport und einem Export im CineGenius-Format. Browser, Import-Handler und SQL-Funktionen mit flüchtiger Testdatenbank, simuliertem Firmenzugriff und abgeschalteten externen Anfragen. Alle 208 Artikel als private Entwürfe bestätigt und nachgelesen. Beim erneuten Einlesen 208 unveränderte Artikel, keine Duplikate.
- Der erste lokale Bau wurde für eine Textkorrektur beendet. Im parallelen Vorlauf verwendete ein älteres Browserpaket noch den vorherigen Fehlerhinweis. Bau und Browserprüfung wurden mit dem vollständigen Stand neu ausgeführt.
- Keine Übermittlung der Testdateien an OpenAI. Keine echte Anmeldung, kostenpflichtige Modellabfrage oder physische Geräteabnahme. Keine Datenbankmigration.

Interne Belege unter `/srv/cinegenius/handoffs/20261222-catalog-ai/`.

## Liveprüfung

Die Website verwendet seit 11:28:05 UTC den geprüften Stand `4525337c` über `dpl_E6HEG7S1uQ4ZhE96zUcLuTMYh9XL`. Zehn öffentliche HTTP-Prüfungen, zwei abgewiesene Gastanfragen an die Zuordnungshilfe und zwei Browserabläufe mit Anmelderückweg bestanden. Vier Domainzuordnungen beim Anbieter geprüft. Der private Import und echte KI-Antworten wurden auf der Live-Website nicht ausgeführt.

Geschützter Produktionsbau in 222.858 Sekunden. 4295 Eingaben und 44 Umgebungsmetadaten unverändert. Die beiden .co-Einstiege wurden mit öffentlichen Anfragen geprüft. Die .de-Domains wurden beim Anbieter abgeglichen. Der Beleg liegt unter `production/receipt.safe.json` im genannten Verzeichnis.
