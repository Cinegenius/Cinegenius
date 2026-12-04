# Verzeichnisabrufe: Favoriten, Ortsuche und Karte · 4. Dezember 2026

Status: geprüfter, **nicht veröffentlichter** Kandidat auf `4e08bb0c`. Der bestehende Servicezugriffs-Fix `80157220` bleibt die veröffentlichte Runtime. Der aus dem Kostenchat übergebene Bauauftrag betrifft diese drei Abrufoptimierungen; er ist keine Freigabe für einen zusätzlichen Livegang, Tarifwechsel oder kostenpflichtige Diagnose.

## Verhalten und Grenzen

- `FavoriteButton` bündelt gleichzeitig benötigte Statuswerte über den bereits vorhandenen `GET /api/favorites?ids=…`-Vertrag. Bis zu 300 IDs und konservativ begrenzte URL-Länge pro Paket; doppelte Karten teilen Status, laufenden Schreibvorgang und Ergebnis. Die API selbst, ihre Kontoprüfung und ihre Sichtbarkeitsprüfungen bleiben unverändert.
- Der Speicher gehört exakt zu Konto **und Sitzung**. Er enthält nur flüchtige Statuswerte aktuell eingebundener Knöpfe, keine Inseratsmetadaten. Der letzte Abonnent entfernt den Speicher samt Fokuslistener und bricht alte Vorgänge ab. Neue Konten zeigen keine alten Werte. Späte Leseresultate überschreiben keine neuere Aktion. Ein verlorener Schreibbeleg wird mit derselben ausdrücklichen Zielaktion wiederholt. Fokuswechsel aktualisieren; Fehler bleiben sichtbar und gezielt wiederholbar. Eigenständige Favoritenverwaltungen in Marktplatz/Filmtiere/Favoritenseite bleiben unverändert.
- `/api/places` sucht ausschließlich im bestehenden öffentlichen Ortskatalog. Länderindex, vorbereitete Suchbegriffe, höchstens acht Länderindizes, 64 regionale Sprachansichten und maximal 128 Antwortwerte/2 Mio. Zeichen vermeiden wiederholte Normalisierung. Rückgaben sind unabhängige Kopien. Suchbegrenzung, Treffer, Reihenfolge, IDs, historische Namen und Sprachfallbacks bleiben gleich.
- Nur deterministische Katalogantworten erhalten fünf Minuten Browser- und eine Stunde CDN-Gültigkeit. Sprache, Land, Region und Suchtext stehen in der URL. `resolve` mit frei eingegebenem Text und ungültige Sprachen bleiben ausdrücklich `private, no-store`. `/api/places/options`, `/api/places/discovery`, Profile, private Medien, Favoriten und Berechtigungen werden nicht in einen gemeinsamen Cache verschoben. Headersemantik: [Vercel Cache-Control](https://vercel.com/docs/caching/cache-control-headers). Tatsächliche CDN-Treffer sind erst nach Veröffentlichung messbar.
- Locations, Marktplatz und Firmen nutzen den gemeinsamen `DirectoryMapPanel`; Crew erhält denselben Rahmen an seinem eigenen Einstieg. Die Karte wird erst beim ersten bewussten Öffnen geladen und bleibt beim Wechsel zur Liste/Rasteransicht erhalten. Verborgene Karten messen keine Nullgröße bei Resize. Navigation und Konto-/Sitzungswechsel räumen die Instanz auf. Bestehende native `viewportActive`-Angaben haben weiterhin Vorrang.
- Der vorhandene Ergebnisbereich wird vor dem ersten Anfügen der Basiskarte eingestellt. Keine unbeabsichtigte deutsche Startansicht vor vorhandenen brasilianischen Ergebnissen. Es wird keine zusätzliche Kostenersparnis für diesen Erstaufruf behauptet: In der kontrollierten Messung waren beide Erstaufrufe gleich groß.

## Messungen und Prüfungen

105 gezielte Node-Fälle bestanden: gemeinsame/duplizierte Favoriten, Konto- und Sitzungswechsel, alte Antworten, unterbrochene Schreibvorgänge, erneutes Lesen, Paketgrenzen, bestehende API-Rechte, 17 Sprachen der Ortsuche und bestehende Kartensteuerung. Die Suchtests vergleichen die vollständigen Antworten und ihre Reihenfolge mit der früheren Produktionsimplementierung.

Zwölf Browserkonfigurationen bestanden: unveränderte Ausgangskomponenten gegen Kandidat, Chromium und WebKit, jeweils 320/393/1280 CSS-Pixel. Tatsächliches React, Leaflet, MapLibre und History; synthetische Anmeldung, Inserate, Favoriten-API und externe Kartendaten. Browser-Plugin hier nicht verfügbar; vorhandenes Playwright verwendet. Kein echter Mitgliederzugang, keine physischen iPhone-/Android- oder VoiceOver-Prüfungen.

| Kontrollierter Vorgang | Ausgangsstand | Kandidat |
| --- | ---: | ---: |
| 24 gleichzeitig eingebundene Favoritenknöpfe | 24 GET | 1 GET |
| zusätzlicher Knopf für dieselbe sichtbare ID | 1 weiterer GET | 0 |
| Karteninstanzen nach Karte → Liste → Karte | 2 | 1 |
| externe Basiskartenabrufe beim Rückwechsel, 320/393px | 5 | 0 |
| externe Basiskartenabrufe beim Rückwechsel, 1280px | 7 | 0 |

Die Favoritenzahl betrifft die eigene API. Die letzten beiden Zeilen zählen die tatsächlichen von MapLibre angeforderten, im Test beantworteten OpenFreeMap-Ressourcen, **keine Vercel-Funktionsaufrufe** und keine gemessene Providerrechnung. Kameraposition bleibt bis auf Leaflets Rundung unter einem Pixel erhalten, Zoom und geöffnete Auswahl bleiben beim Umschalten erhalten. Filter entfernen Marker korrekt. Echter Wechsel auf eine Detailseite und Browser-Zurück stellen Kartenansicht und Ausschnitt wieder her, ohne zusätzliche künstliche History-Einträge. Kontowechsel und Fehler/Wiederholen bestanden. Keine unerklärten Konsolen- oder Kartenfehler; die absichtlich erzeugte HTTP-503-Antwort ist gesondert protokolliert.

Lokaler Vergleich der reinen Ortsuche (25 Wiederholungen je DE/BR/MX/MA; inklusive unabhängiger JSON-Rückgabe, ohne Netzwerk): Median bisher 5,8–28,3 ms, identische warme Anfrage jetzt 0,06–0,16 ms. Der einmalige Indexaufbau ist nicht durchgehend schneller: DE erster neuer Aufruf 83,3 ms gegenüber 53,1 ms zuvor. Gleichzeitiger lokaler Bau, keine Aussage über Live-Antwortzeiten oder eine Halbierung der Gesamtkosten.

Vollständiger lokaler Next-/TypeScript-Bau erfolgreich; acht Produktdateien seit Beginn des finalen Baus unverändert. 17 Kataloge/12.589 Schlüssel und gemeinsame Designprüfung bestanden. Der lokale Bau enthält erwartete Meldungen zur hier nicht bereitgestellten Supabase-Konfiguration; er ist kein gehosteter Datenbank-/Anmeldebeleg. Ein zusätzlicher HTTP-Aufruf am lokal gestarteten Produktionsbau endet mangels lokaler Clerk-Konfiguration bereits im Anmelde-Proxy mit 500; der direkte Kataloghandler samt Headern ist separat geprüft. Deshalb wird keine vollständige lokal angemeldete oder gehostete HTTP-Abnahme behauptet. Die sieben kleineren betroffenen Produktdateien sind lintfrei. `CreatorsContent` behält exakt seine drei vorhandenen Fehler und drei Warnungen; unabhängig am unveränderten Ausgangsstand verglichen.

Die zusätzlich geprüften älteren Locations-/Marktplatz-/Regionen-Fixtures bleiben mit **166 bereits am unveränderten Ausgangsstand vorhandenen Fehlern** rot (veraltete fehlende Mockmodule und neunsprachige Erwartungswerte bei inzwischen 17 Sprachen). Identische fehlgeschlagene Fallnamen, kein neuer Fehler; keine pauschal grüne Gesamtsuite behaupten. Die zwei ergänzten Panel-Mocks erhalten deren bisherigen Testumfang. Das aktuelle echte Komponentenverhalten wird separat durch die Browserkonfigurationen geprüft.

## Nachbesserungen während der Prüfung

Der erste Browserdurchlauf fand die unzulässige Bindung des nativen `fetch` an das neue Speicherobjekt. Der Transport ruft `fetch` nun ohne diese Bindung auf; eigener Regressionsfall und Browsernachprüfung bestanden. Frühere Fixturefehler (fehlender PNG-Loader, fehlende TileJSON-Layerangaben/CORS, veralteter Iconselektor, zu strenger Koordinatenvergleich und zwischenzeitlich gestoppter Prüfserver) sind getrennt erhalten. Der erste vollständige Bau wurde vor Abschluss unterbrochen, der finale Bau vollständig neu beendet. Keine dieser Vorläufe wird als bestandener Endbeleg gezählt.

## Belege und Veröffentlichung

Private lokale Belege: `/srv/cinegenius/handoffs/20261204-directory-request-cost/` mit `tests-targeted-final.log`, `browser/results-final.json`, Browserbildern, `places-benchmark.json`, `source-product-hashes.json`, `build.log`, Lint- und unveränderten Altfehlervergleichen.

Keine Datenbank-/Schema-/Rechte-/Umgebungsänderung, Migration, Kundenmail, Tarifänderung oder native Installation. Keine erneute Übernahme der 23 Supportangebote. Vor einem später freigegebenen Livegang: aktuellen Hauptstand abgleichen, geschützten Produktionsweg verwenden, anonym ausgelieferte Katalog-/Privatheader und aktuelle Assets prüfen; echte CDN-Wirkung und angemeldete Bedienung getrennt belegen. Keine Veröffentlichung aus dem Kandidatenstatus ableiten.
