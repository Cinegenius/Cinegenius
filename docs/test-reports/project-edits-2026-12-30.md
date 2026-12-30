# Projektprüfung, Orte und Bildnachweise

## Freigaben und Auslieferung

Alle drei Veröffentlichungen liefen nacheinander über den geschützten Produktionsablauf aus sauberem, synchronisiertem `main`. Vor jeder Veröffentlichung wurden Projekt, Team und Produktionszuordnung abgeglichen. Für beide öffentlichen .co-Adressen wurden die neue Zielversion, die geänderten Quelldateien und die Umgebungsmetadaten geprüft.

| Änderung | Webstand | Auslieferung |
|---|---|---|
| Ursprüngliche Ortsangaben erhalten | `85851335` | `dpl_7UQKgyo8SddZ6XYggjTZvXKpSHAY` |
| Eigene Änderungsentwürfe und Plakate | `b5f8d6f5` | `dpl_B4wqg284oAJGndNLCGsjYYsihebn` |
| Bildnachweise in Liste und Raster | `bed6d858` | `dpl_AYmPUQnNTmCEKPuB5tukYnPg7tTB` |

## Funktionsprüfungen

- **Orte.** Die Bestätigung behält die ursprüngliche Schreibweise. Die Projektänderung liest eine inzwischen bestätigte Stadt beim Veröffentlichen neu. 66 gezielte Fälle bestanden. Im breiteren Lauf bestanden 320 von 321. Ein bereits im Ausgangsstand fehlender Ersatz für die Komponente `JobDataCredit` betraf den Test der Ortsbezeichnungen. In der isolierten Gegenprobe mit diesem Ersatz bestanden alle sechs Fälle.
- **Plakat und Änderungsentwurf.** 177 gezielte und 51 teils überlappende Prüfungen bestanden. Eine weitere Vergleichsgruppe ergab vorher und nachher jeweils 99 bestandene und elf fehlgeschlagene Fälle. Die Testumgebung der Jobs kennt in diesen Fällen die Abhängigkeit `@/lib/job-desk-nrw` nicht.
- **Datenbank.** Die Migration `20261230221500_admin_project_poster.sql` ändert eine von 400 verglichenen Funktionen. Zugriffsschutz und Rollen blieben unverändert. Die elf zurückgerollten Datenbankfälle umfassten auch ein fremdes Bild, eine abweichende Fassung, einen nicht passenden Freigabenachweis und den öffentlichen Abruf. Keine synthetischen Einträge blieben erhalten. Der produktive Stand entsprach nach unabhängiger Abfrage dem Probelauf. Die Migration ist in den Wiederherstellungsvorgaben enthalten. Eine Wiederherstellung fand nicht statt.
- **Verzeichnis.** 93 gezielte Fälle bestanden. Entfällt die Freigabe oder gilt sie für ein anderes Bild, erscheint auch der bisherige Bildnachweis nicht mehr. Im Vergleichslauf bestanden 99 von 101 Fällen. Beide fehlgeschlagenen Prüfungen zum Zurücksetzen eines unpassenden Regiefilters nach Jahreswechsel scheitern auch am Ausgangsstand. Die drei statischen Warnungen in der Testdatei waren bereits vorhanden.
- **Bauten.** Pro Veröffentlichung bestanden die 22 Designprüfungen, der Abgleich der 24 Sprachkataloge und der vollständige lokale und gehostete Bau. Beim lokalen Bau fehlen absichtlich die produktiven Datenbankzugänge. Die Meldungen zum Vorladen der Projektübersicht und zu Empfehlungen auf der Startseite wurden deshalb durch direkte Prüfungen der öffentlichen Website ergänzt. Auf den Startseiten beider Adressen waren nach den jeweiligen Veröffentlichungen zehn unterschiedliche Locationlinks erreichbar.

## Browsergrenzen

68 lokale Fälle zum Bearbeitungsformular mit Testdaten, darunter 48 sprachabhängige Ansichten und die Rechteerklärung bei 320, 390 und 1440 Pixeln. Weitere 112 lokale Prüfungen des Verzeichnisses in Chromium und WebKit mit deutschen und arabischen Beispieldaten, darunter 72 simulierte eingebettete Ansichten. Die lokalen Prüfungen verwendeten simulierte Serverantworten und vereinfachte Link- und Bildkomponenten. Die Stile und Schriftdateien der Verzeichnisprüfung wurden mit dem gebauten Stand abgeglichen.

Während der öffentlichen Gastprüfung wurden nach dem zweiten Livegang die neun freigegebenen Projekte und sieben Projektseiten aus dem Bestand bei 390 und 1440 Pixeln geöffnet. Die geschützten Verwaltungsseiten führten für Besucher zur Anmeldung. Bei raschen Seitenwechseln meldete WebKit abgebrochene Bild- und Anmeldeabrufe. Die Einzelaufrufe von drei Seiten in getrennten Browserkontexten einschließlich zweier Plakate waren frei von Seiten- und Abruffehlern.

Nach dem dritten Livegang wurden als Gast zwei bereits bebilderte Projekte jeweils über die Titelsuche im Verzeichnis geöffnet. In Chrome bei 1440 Pixeln und WebKit bei 390 Pixeln waren die Bilder in der Liste und im Raster geladen. In allen acht Fällen stimmte der vollständige sichtbare Bildnachweis mit dem gespeicherten öffentlichen Text überein. Weder der Text noch die Seite liefen über. Die beiden Browser meldeten keine Seitenfehler.

Die inhaltliche Bearbeitung erfolgte über die persönliche Adminoberfläche. Tests mit Beispieldaten und tatsächliche redaktionelle Änderungen blieben getrennt. Keine Veröffentlichung eines nativen Programms und keine Abnahme auf physischen Mobilgeräten.
