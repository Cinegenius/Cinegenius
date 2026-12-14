# Firmenkatalog und Marktplatz-Auswahl

Stand: 14. Dezember 2026, Website veröffentlicht als Runtime `a53b19bb` mit geprüfter Produktionsmigration. [Live-Nachweis und Prüfgrenzen](test-reports/company-catalog-2026-12-14.md).

## Vereinbarter Umfang

Firmen verwalten ihren Katalog unter `/company-dashboard` → **Firmenkatalog**. Im Firmenprofil erscheinen bis zu **200 veröffentlichte Artikel**, durchsuchbar und nach belegten Kategorien, Miete/Kauf sowie Name/Preis filterbar. Die Firma wählt bis zu **50 Katalogartikel** zusätzlich für den normalen Marktplatz aus. Auswahl allein veröffentlicht keinen Entwurf. Artikel behalten dieselbe `company_equipment.id`; es werden keine zweiten Inserate erzeugt.

Der Marktplatz zeigt Miet-, Kauf- und kombinierte Angebote ausdrücklich an. Ein Anbieterfilter und eine anbieterübergreifende Standardsortierung verhindern, dass ein großer Katalog allein die ersten Plätze belegt. Bewusste Preis-/Ortsfilter bleiben erhalten. Individuelle Inserate behalten ihren bisherigen Erstellungs-, Veröffentlichungs- und Nachrichtenweg.

## CSV

Vorlage und gültige Kategoriecodes stehen in der Firmenverwaltung. UTF-8 mit oder ohne BOM, Semikolon, Komma oder Tabulator; doppelt zitierte Felder dürfen Trennzeichen und Zeilenumbrüche enthalten. Maximal 3 MB und 5.000 Zeilen pro Datei; maximal 5.000 gespeicherte Katalogartikel einschließlich Entwürfen je Firma im Startplan.

| Spalte | Bedeutung |
| --- | --- |
| reference | Eindeutige, unveränderliche Artikelreferenz innerhalb dieser Firma |
| name | Artikelname |
| category | Bestehende feste Marktplatz-Unterkategorie, z. B. `kamera-kameras` |
| mode | `rent`, `sale` oder `both` |
| currency | ISO-Währung, z. B. EUR; keine automatische Umrechnung |
| rent_price | Mietpreis; leer bedeutet Preis auf Anfrage |
| sale_price | Verkaufspreis; leer bedeutet Preis auf Anfrage |
| unit | `hour`, `day`, `week`, `month`, `project` |
| quantity | Positive ganze Stückzahl; keine Zusage aktueller Verfügbarkeit |
| brand, model | Optionale Hersteller-/Modellangaben |
| description | Optionaler Text |

Deutsche/englische/französische geläufige Spaltennamen und Modusbezeichnungen werden auf dieselben Felder abgebildet. Kategorien werden nicht aus frei geschriebenen Titeln geraten. Fehler nennen Zeile und Feld. Unbekannte Spalten werden erst nach ausdrücklicher Bestätigung ignoriert; dies gilt auch für Bild-URLs.

Der erste Schritt ist eine schreibfreie Vorschau. Import und Aktualisierung sind atomar und an die tatsächlich geprüfte Vorschau gebunden; konkurrierende Änderungen werden zurückgewiesen. Wiederholte Referenzen aktualisieren vorhandene Artikel, fehlende Artikel bleiben erhalten. Ein unverändert erneut importierter Artikel wird nicht angefasst. Inhaltliche Änderungen an freigegebenen Artikeln durchlaufen erneut die bestehende Prüfung.

Neue Artikel sind private Entwürfe. Die Firma reicht sie ausdrücklich über die vorhandene Artikelprüfung ein. Veröffentlichungs- und Marktplatzlimits gelten in der Datenbank, auch für andere bestehende Schreibwege. Bilder werden über den vorhandenen geschützten Upload ergänzt; vorhandene Bilder bleiben bei CSV-Aktualisierungen erhalten. Der Import holt keine externen Bilder ab und synchronisiert keine fremde Website automatisch.

## Anfrage und Rechte

Öffentliche Artikel öffnen `/companies/<slug>/catalog/<id>`. **Artikel anfragen** führt über den bestehenden Firmenkontakt ins CineGenius-Postfach. Firmeninhaber, veröffentlichte Firma und zugehöriger veröffentlichter Artikel werden serverseitig geprüft. Ein Artikelbezug kann ausdrücklich an vorhandenen Nachrichtentext angehängt werden. Kein automatischer Versand, keine Buchung, Zahlung, E-Mail-Weiterleitung oder neue Team-Postfachberechtigung.

Private Bearbeitung erfordert aktuelle Firmenrechte; gespeicherte Entwürfe sind konto- und firmengebunden. Import/Änderung prüfen diese Rechte auch im Datenbankvorgang. Fotos bleiben im bestehenden MediaImage-/Upload-/Berechtigungsweg. Öffentliche Projektionen enthalten keine privaten Anschriften oder internen Eigentümerfelder. Die Kartenwahl der Firma bleibt wirksam; nur öffentliche Stadtmittelpunkte sind möglich.

## Kosten und spätere Erweiterung

Der Startplan ist kostenlos. Eine ausschließlich serverseitig verwaltete Kontingenttabelle trennt Planname, Veröffentlichungs-, Marktplatz- und Speicherlimit. Das bereitet spätere Pakete vor, aktiviert jedoch keinerlei Abonnement, Provision oder Zahlung. Ein späterer Checkout, seine Preise und Freigaben sind eigene Arbeit.

## Aktivierung

Vor Veröffentlichung ist `20261214153049_company_catalog_import.sql` auf dem aktuellen Schema zu prüfen und kontrolliert anzuwenden. Neue Tabellen hängen per Löschweitergabe an Firma bzw. Artikel. Bestehende Kontolösch-/Wiederherstellungsprüfungen und Schema-Bindungen müssen bei der gehosteten Ergänzung frisch abgeglichen werden. Erst danach darf abhängiger Websitecode über den geschützten Produktionsweg veröffentlicht werden.

Native Clients müssen `catalog_source=company_catalog`, `company_slug` und Artikel-ID als Firmenartikel behandeln; normale Inserataktionen dürfen nicht mit einer Firmenartikel-ID aufgerufen werden. Der Web-Marktplatz verwendet diese Unterscheidung. Eine native Veröffentlichung oder Geräteabnahme gehört nicht zu diesem Paket.

Keine echte Pixloc-Datei liegt vor; es wurden keine Kundendaten importiert oder Nachrichten versandt. Prüfdetails: [Prüfbericht](test-reports/company-catalog-2026-12-14.md).
