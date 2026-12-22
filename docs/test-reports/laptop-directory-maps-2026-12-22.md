# Karten in den Verzeichnissen auf dem Laptop

Veröffentlicht am 22. Dezember 2026. Quellstand `c77480518cf2e5893bd729c1335ace5a22261ade`, Veröffentlichung `dpl_EiEady1dHWd4kX6NyBN9uB18Ybkq`.

## Vergleich der Kartenhöhe

Die Messungen beziehen sich auf den Kartenrahmen in CSS-Pixeln. Gleiches Browserfenster, gleiche Zoomstufe des Browsers.

| Bereich | 1400 × 675 vorher | 1400 × 675 jetzt | 1280 × 720 jetzt |
| --- | ---: | ---: | ---: |
| Marktplatz mit Firmenangeboten | 240 | 475 | 520 |
| Firmen | 432 | 475 | 520 |
| Locations | 432 | 475 | 520 |
| Crew | 320 | 475 | 520 |

Die Anzeige reserviert auf dem Laptop keinen dauerhaften Platz für ungeöffnete Firmenangebote. Firmenauswahl und Vorschau teilen sich die Kartenfläche. Die Quellen bleiben erreichbar. Auf niedrigen Laptopbildschirmen stehen Produktfotos neben dem Text. Lange Firmennamen werden bei Bedarf gekürzt. Der vollständige Name bleibt im Titel und für Vorlesesoftware erhalten.

## Prüfungen

- 158 Fachtests, 22 Designprüfungen, statische Prüfung beider geänderten Komponenten und 19 Sprachkataloge bestanden. Lokaler und gehosteter Produktionsbau abgeschlossen. Alle 4.322 lokalen Eingaben unverändert. Die Freigabeprüfung bestätigte den sauberen Hauptzweig, die Projektverknüpfung und alle vier Domainzuordnungen.
- In Chromium die Karte auf Marktplatz, Firmen, Locations und Crew öffnen, zoomen, zur Liste und zurück wechseln. Lokale Breiten von 320 bis 1920 Pixeln. Die schmalen Kartenhöhen bei 320 und 390 Pixeln stimmen mit den Ausgangswerten überein. Die Startseite öffnet die Karte im Vollbild und schließt sie mit Escape. Die Smart-Suche wurde separat in vier Größen mit Testdaten geprüft.
- 38 Komponentenfälle in 19 Sprachen mit 194 Zuständen, simulierten Markern und kontrolliertem Ausfall der Katalogzahl. Die erste Prüfung des langen Namens wertete auch die gewollte Kürzung als Überlauf. Der Nachlauf prüft, dass die Überschrift im Rahmen bleibt und der komplette Name im Titel enthalten ist. Drei weitere Browserfälle mit Testdaten einschließlich arabischer Leserichtung, Anbieterwahl am gleichen Ort, Kategorie- und Textfilter sowie Blättern.
- Nach der Veröffentlichung zwölf öffentliche Seitenabrufe über beide .co-Adressen. Im Browser die vier Verzeichnisse und die Startseite geprüft. Im brasilianischen Beispiel erschienen 57 Angebote an einem Firmenpin. Zwei Seiten mit Preisen, Links und sechs Vorschaubildern kontrolliert. Der Pin blieb beim Öffnen und Blättern an der gleichen Stelle. Die Katalogfläche überdeckte im Test weder den mittigen Pin noch die Quellen.
- Der erste lokale Vergleichslauf erreichte bei einigen Startseitenfotos die Abrufgrenze. Weitere Läufe begrenzten optionale Bilder. Der lokale Sammellauf endete nach den vier Verzeichnissen mit Status 143. Die Startseite wurde anschließend einzeln erfolgreich geprüft. Bei beiden Bauten erschien die bekannte Warnung zu fehlenden Empfehlungen. Beide öffentlichen Startseiten lieferten bei der Nachkontrolle Locationlinks.

## Grenzen

Gastansicht in Chromium. Externe Anmeldung, Messung und kostenpflichtige Übersetzungen beim Test blockiert. Keine Anmeldung, keine Geräteabnahme, kein App-Paket und keine Änderung an Firmendaten oder Kartenfreigaben. Anbieterzuordnung für .de ausschließlich über die Projektmetadaten geprüft. Prüfbelege auf dem Server unter `/srv/cinegenius/handoffs/20261222-laptop-directory-maps/receipt.safe.json`.
