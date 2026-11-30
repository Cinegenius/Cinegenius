# Firmenauswahl auf der Startseite · 30. November 2026

Status: lokaler Kandidat; keine Veröffentlichung beauftragt oder ausgeführt.

## Auftrag und Verhalten

Markus stimmt der vorgeschlagenen Mischung aus vier regionalen und zwei
internationalen Firmen zu. Anlass: Alkedo Produzioni aus Pisa war veröffentlicht,
fiel aber bei deutscher Länderpräferenz hinter den sechs deutschen Treffern weg.

- Höchstens sechs veröffentlichte Firmen: vier aus dem bevorzugten Land,
  zwei mit bekanntem anderen Land, sofern der Bestand dies ermöglicht.
- Freie Plätze werden aus der anderen Gruppe ergänzt. Firmen ohne gültige
  Länderzuordnung ergänzen verbleibende Plätze; sie gelten nicht als Nachweis
  eines internationalen Standorts. Ohne Länderpräferenz rotiert der gesamte
  veröffentlichte Bestand einschließlich der alten Einträge ohne Land.
- Die bestehende Ermittlung der Länderpräferenz bleibt erhalten. Innerhalb des
  Landes werden alle Firmen berücksichtigt, ohne dauerhafte Stadt-/Regionsauswahl.
- Alle 15 Minuten verschiebt sich die Auswahl auf Basis stabiler Firmen-IDs.
  Erstellungsdatum, Firmenname, Logo und Verifizierungsstatus beeinflussen diese
  Reihenfolge nicht. Bei konstantem Bestand kommt jede Firma der jeweiligen Gruppe
  zum Zug. Geöffnete Seiten springen nicht um; die nächste Anfrage übernimmt die
  neue Auswahl. Keine Client-Abfrage, kein Timer, kein KI-Aufruf.

## Datenzugriff und Grenzen

`homeCompanies` liest ausschließlich IDs und Länder der veröffentlichten Firmen
in Seiten zu 250 Zeilen. Erst danach werden die bestehenden sechs Kartenfelder
für maximal sechs Firmen geladen; `published = true` wird erneut geprüft. Kein
Kontakt-/Verantwortlichendatensatz gelangt in den Browser. Keine neuen Tabellen,
Migrationen, Schreibrechte, geografischen Ableitungen oder Veröffentlichung von
Firmen. Logos, Linkziele und Layout bleiben unverändert.

Bei derzeit 74 veröffentlichten Firmen sind das zwei Datenbankabfragen pro
Startseitenaufruf, anstelle der bisherigen ein bis vier geographischen Abfragen.
Keine zusätzliche Kostenersparnis behauptet. Bei gleichzeitiger Rücknahme einer
bereits ausgewählten Firma wird deren Karte sicher entfernt; der laufende Aufruf
kann dadurch weniger als sechs Karten enthalten. Der nächste Aufruf wählt neu.
Ein Fehler einer beliebigen Auswahlseite wird nicht als vollständiger Bestand
ausgegeben; die bestehende Startseiten-Fehleranzeige bleibt zuständig.

## Prüfungen

- 39 gezielte Tests für Auswahl, vollständige Pagination, frische Veröffentlichung,
  Fehler, Startseiten-Streaming, Logo-Bedienung und Firmenverzeichnis bestanden.
  Darin 243 Kombinationen kleiner regionaler/internationaler/unzugeordneter Bestände.
- Die bestehenden Startseitentests berücksichtigen die zusätzliche schlanke
  Bestandsabfrage ausdrücklich und prüfen die unveränderte gemeinsame Verwendung
  eines Ladeergebnisses. Zwei alte reine Abfragezähler wurden entsprechend angepasst.
- Schreibfreier Produktivabzug von 74 öffentlichen IDs/Ländern lokal ausgewertet:
  sechs Länder, jeweils 74 aufeinanderfolgende Auswahlzeiträume; alle Firmen mit
  Länderzuordnung erreichbar, keine doppelten Karten, vier/zwei bei genügend Bestand.
- Gemeinsame Designprüfung und 17 Sprachkataloge bestanden. Keine neuen UI-Texte.
- 38 Browserfälle in Chromium und WebKit: 17 Sprachen bei 320px sowie Deutsch
  bei 393/1280px. Tatsächlicher Selektor, Firmen-/Logokomponente und gemeinsame CSS;
  synthetische Firmen, Bildadapter, einfache Zielseiten und Ersatzschrift.
  Vier/zwei, keine horizontalen Überläufe, mindestens 44px Linkflächen, echte
  Browser-Zurück-Navigation, Auswahlwechsel beim nächsten Zeitraum und keine
  Laufzeitfehler. Screenshots gesichtet. Der WebKit-Harness zeigt die bestehende
  doppelseitige Testgrafik gespiegelt; Logo-Komponente und CSS sind gegenüber der
  veröffentlichten Basis bytegleich. Daraus folgt keine neue Logo-/Geräteabnahme.
- Gezieltes ESLint ohne Befunde. Der erste vollständige Build meldete erfolgreiche
  Kompilierung, TypeScript und Seitenübersicht, endete aber mit Prozessstatus 143.
  Er wird deshalb nicht als erfolgreicher Build gezählt. Der vollständige zweite
  Lauf in einer getrennten Prozessgruppe bestand mit Exitcode 0, einschließlich
  Next-/TypeScript- und Sprachprüfung. `build-result.json` dokumentiert den Abschluss.
  Lokale Bestandswarnungen wegen fehlender Supabase-Geheimnisse sind erhalten;
  der Build selbst gilt nicht als Produktivdaten- oder angemeldete Liveprüfung.

Belege: `/srv/cinegenius/handoffs/20261130-home-company-mix/`.

## App-Abgleich

Änderung ausschließlich an der serverseitigen Firmenauswahl der Website-Startseite.
Die eingebettete Startseite erhält nach einem gesondert freigegebenen Webrelease
dieselben sechs Karten. Keine nativen Quellen, API-Verträge, Sprachen, Smartfilter,
Firmenverzeichnisse oder Gerätedaten geändert. Browserprüfungen mit synthetischen
Daten sind kein Nachweis einer echten iPhone-/Android-Installation.
