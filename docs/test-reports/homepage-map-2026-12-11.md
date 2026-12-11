# Anonyme Startseitenkarte · 11. Dezember 2026

## Auftrag und Umfang

Markus ersetzt die Crew-Vorschau der Website-Startseite durch eine übersichtliche Karte mit kleiner farbiger Legende. Der genehmigte Entwurf behält den Originalhintergrund. Die ergänzende ausdrückliche Datenschutzvorgabe verlangt, dass Kartenklicks keine Mitglieder oder Angebote zeigen. Anschließend erfolgte der direkte Auftrag „stell auch live“.

Die erste Version verwendete die bestehenden App-Bereichsfarben für Crew, Locations, Marktplatz, Firmen, Jobs, Filmtiere, Projekte, News und Organisationen einschließlich Schulen. Auf Markus’ Rückmeldung werden diese neun Farben für die Startseite deutlicher getrennt; die übrigen Kartenpaletten bleiben eigenständig. Nur vorhandene öffentliche, kartentaugliche Stadtorte werden gezählt. Apps besitzen keine geografische Quelle. Nicht zuordenbare Orte werden nicht erfunden. Standortzahlen sind keine Zahl eindeutiger Mitglieder über alle Städte und Bereiche.

## Datenschutz und Verhalten

Der neue GET-Endpunkt `/api/home/map` gibt ausschließlich `area`, `lat`, `lng`, `count` zurück. Die serverintern benötigte Identität dient nur zur Deduplizierung je Bereich und Stadt. Keine Mitglieds-/Angebots-IDs, Namen, Bilder, Links oder Anschriften werden in diesen Datensatz übernommen. Sämtliche Punkte verwenden Stadtmittelpunkte; auch öffentliche Locations geben hier nicht ihre bisherige ungefähre Objektposition aus. Die Karte bietet bei Klick nur Zoom, auch am maximalen Zoom kein Detailfenster oder Weiterleitung. Das bedeutet eine Übersicht ohne Identitätsdaten; eine statistische Unidentifizierbarkeit kleiner Stadtgruppen wird nicht behauptet.

Crew wird ausschließlich anhand aktueller öffentlicher Profil-/Kartenrechte aufgenommen. Ghost, private oder nur für Mitglieder sichtbare Profile und ausgeblendete Standorte bleiben ausgeschlossen. Die vorhandene Startseiten-Einstellung `show_in_home_crew` bleibt wirksam und wird in allen 17 Sprachen als anonyme Kartenbeteiligung erklärt. Es werden keine gespeicherten Zustimmungen verändert. Firmen müssen veröffentlicht sein; gleiche Haupt-/Filialstadt zählt pro Firma einmal. Bestehende öffentliche Listen-/Projekt-/News-/Organisationsregeln bleiben erhalten. Andere Homepagebereiche und Verzeichnisse behalten ihre bisherigen eigenständigen Inhalte und Berechtigungen.

Anfragen laden erst in der Nähe des sichtbaren Bereichs. Drei begrenzte parallele Quellen werden vollständig seitenweise gelesen, ohne KI, GPS, zusätzliche Geokodierung oder gemeinsamen Berechtigungscache. Fehler liefern 503 und eine sichtbare Wiederholung statt stillschweigend unvollständiger Ergebnisse. Antworten sind privat/no-store; öffentlich ist nur GET, mit vorhandenem IP-Limit. Großansicht öffnet und schließt mit einem Klick, Escape und Fokuswiederherstellung. Scrollen auf der normalen Seite bleibt über der Karte per Mausrad und einzelnem Touch möglich. Normale Verzeichniskarten behalten ihre bisherigen Vorschauen und Navigation.

## Prüfungen

- 175 Fachfälle zu Aggregation, Datenschutz, Pagination, Orten, Karten- und Proxyregressionen bestanden.
- 19 Startseiten-/Streamingfälle sowie zwei abschließende Avatar-/Anonymitätsfälle bestanden. Die beiden anfänglichen Avatarfehler waren fehlende bestehende Abhängigkeiten im Testadapter und sind samt Gegenbelegen erhalten.
- 39 tatsächliche Chromium-Konfigurationen/-Abläufe bestanden: 17 Sprachen bei 320/1280 Pixeln, Klickanonymität, Zoomgrenze, Großansicht, Escape/Fokus, Rad-/Touchscrollen, Lazyload, Leerzustand und API-Fehler/Wiederholung. Tatsächliche Kartenkomponenten und Basemap, synthetische anonyme Daten und angepasste Next-Ränder. Keine echte Geräteabnahme daraus ableiten.
- 22 Designfälle, gezieltes ESLint und 17 vollständige Sprachkataloge bestanden.
- Vollständiger lokaler Next-/TypeScript-Bau Exit 0 in 228,6 Sekunden; alle 3707 Eingaben währenddessen unverändert. Anschließend ausschließlich eine Leerzeile am Ende einer Testdatei entfernt und Dokumentation ergänzt. Frühere kontrolliert beendete Bauten für die neue Datenschutzvorgabe und die visuelle Zoomkorrektur separat erhalten.
- Echte rein lesende Datenprobe: 21 Datenbank-GETs jeweils HTTP 200, 135 anonyme Stadt-/Bereichspunkte aus allen neun Bereichen; 5643 ms. Exakte ausgegebene Feldliste geprüft. Keine Datenänderung, Namen oder Rohzeilen gespeichert. Der erste Prüfskriptaufruf scheiterte vor jedem Datenzugriff am externen Paketpfad; nur dieser Adapterpfad wurde korrigiert.
- WebKit konnte wegen fehlender Serverbibliotheken nicht starten. Keine Safari-/physische Abnahme behauptet.
- PostHog-Fehlernachlese durch fehlendes `error_tracking:read` blockiert. Keine neue Erfassung und täglicher Prüfagent bleibt aus.

## Veröffentlichung

Livegang ausdrücklich beauftragt; abschließender Produktionsbeleg folgt nach READY und tatsächlichen öffentlichen HTTP-/Browserprüfungen. Keine Migration, Rechteänderung, neue Kundenverknüpfung, Kundenmail, native Installation oder Tarifänderung erforderlich. Native Kartenfarben werden wiederverwendet; die eigenständige App-Navigation und ihre Kartenbedienung ändern sich nicht.

Lokale Belege: `/srv/cinegenius/handoffs/20261211-homepage-map/checks/`. Produktionsbelege: `/srv/cinegenius/handoffs/20261211-homepage-map/production/`.


## Livebefunde und gezielte Korrektur

Die erste Veröffentlichung `82942e6f` bestand den vollständigen geschützten gehosteten Bau (213,299 Sekunden), acht Live-HTTP-Fälle und den ersten Desktop-Browserablauf. Die anschließende 320-Pixel-Prüfung fand eine echte Darstellungslücke: Mindestzoom 2 schnitt weltweite Punkte ab. Die ursprüngliche lokale Weltansicht prüfte europäische Testorte; diese Einschränkung bleibt dokumentiert. Der neue ausschließlich für die Startseite geltende Mindestzoom 0 und die horizontale Steuerzeile erhalten alle initialen weltweiten Punkte im Ausschnitt. Übrige Verzeichnisse behalten Mindestzoom 2.

Der lesende Einzelabgleich ergab außerdem 102 veröffentlichte, kanonisch gespeicherte Angebote in Campinas, die beim erneuten Parsen ihrer übersetzten Ortsbeschriftung wegfielen. `executeUnifiedSearch` besitzt dafür einen internen optionalen Stadtmodus: Er verwendet die kanonische Ortsprojektion und ersetzt nur im Stadtmodus die genauere öffentliche Location-Fläche. Bestehende externe API-Aufrufe und normale Karten bleiben unverändert. Die Startseite übernimmt die Stadtkoordinate direkt und verwirft weiter Identitäten, Text, Links und Flächenradien. Die Regression prüft Campinas mit gespeicherter GeoNames-ID sowie den Unterschied zwischen normaler Location-Fläche und anonymem Stadtmittelpunkt.

Sammelpunkte der Startseite werden an einem tatsächlich enthaltenen Stadtpunkt verankert. Mittelwerte zwischen Städten konnten zuvor einen nicht existierenden Standort suggerieren. Keine freigegebene Crew-Stadt in Funchal und keine veröffentlichte Location in Barcelona wurden gefunden; keine beliebigen Mitglieder diesen Orten zugeordnet. Die korrigierte reine GET-Datenprobe enthält 136 Stadt-/Bereichspunkte mit 602 Einträgen: Crew 304, Locations 35, Marktplatz 155, Firmen 77, Jobs 1, Filmtiere 1, Projekte 14, News 12, Organisationen 3. Diese Momentaufnahme zählt Einträge an öffentlichen Standorten, keine eindeutigen Mitglieder.

Markus beanstandete außerdem die zu ähnlichen Farben. Die Startseitenpalette trennt Crew/Korallrot, Locations/Blau, Marktplatz/Gelb, Firmen/Violett, Jobs/Limettengrün, Filmtiere/Grün, Projekte/Orange, News/Hellgrau und Schulen/Organisationen/Magenta. Eine einzige Farbquelle speist Legende und Punkte einschließlich gemischter Sammelpunkte. Auf seinen nächsten Wunsch ist die Handy-Legende standardmäßig eine 44-Pixel-Zeile mit kleinen Farbpunkten; ein beschrifteter Knopf klappt dieselbe Liste auf. Tastatur, `aria-expanded`, eindeutige `aria-controls` und Desktopdarstellung sind erhalten.

133 abschließende Fachfälle bestanden (69,85 Sekunden); ein vorheriger überlappender Paralleltest bestand ebenfalls, nicht addiert. Vier tatsächliche lokale Chromium-Weltansichten bei 320/393/768/1280 Pixeln prüfen Geometrie, Treffflächen, Farbgleichheit, Anonymität und Großansicht. 17 zusätzliche mobile Sprachkonfigurationen prüfen die kompakte Legende mit Tastatur und ohne Überlauf. ESLint und 22 gemeinsame Designfälle bestanden. Die erste Zusatz-Farbassertion nahm fälschlich neun einzelne Marker statt gemischter Cluster an; ausschließlich dieser Prüfadapter wurde berichtigt, Gegenbeleg erhalten. Ein erster Campinas-Test verwendete einen mehrdeutigen Legacy-Ort statt der tatsächlich gespeicherten kanonischen ID; Fixture korrigiert und ursprünglicher Fehler erhalten. Eigene vorläufige Bauten wegen CSS-/Useränderung abgebrochen, nicht als bestanden behauptet. Vorherige lokale Bauten decken nicht die endgültige Geografie-/Legendenfassung ab.

Der abschließende vollständige Bau, die Folge-Runtime, erneute tatsächliche Livebedienung und die kurze Fehlernachlese werden im Folgebeleg festgehalten. Keine Migration, Kundendatenänderung, Nachricht, neue Erfassung, Tarifänderung oder native Veröffentlichung. PostHog fehlt weiterhin `error_tracking:read`; Vercel-Fehlernachlese ist ein begrenztes Zeitfenster. Safari/WebKit und physische Geräte bleiben eigene Prüfgrenzen.

Abschließender vollständiger lokaler Next-/TypeScript-Bau am endgültigen Produktstand: Exit 0, 143,324 Sekunden, 3707 unveränderte Eingaben. 17 Kataloge mit 13.781 Schlüsseln und null neuen ungeprüften Quelltextliteralen bestanden. Nur diese Fassung bindet auch die letzte Handy-Legende. Veröffentlichung weiterhin separat zu bestätigen.


## Bestätigter Abschluss der Folgeversion

Als Runtime `cd2d69ca` / Deployment `dpl_Gy6dCvPvi3FLKdPnyiAeLuPskYx1` am 11. Dezember um 16:11:37 UTC veröffentlicht. Regulärer vollständiger gehosteter Bau Exit 0/145,261 Sekunden, 4022 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. Acht Live-HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 320/1280 Pixeln bestanden: alle initialen Punkte sichtbar/anklickbar, angezeigte Summe entspricht den anonymen API-Zahlen, neun Farben, kleine aufklappbare Handy-Legende, Großansicht/Escape/Fokus und Seitenscrollen. Der Prüfbrowser schloss sich im ersten vierten Ablauf; die drei bestandenen Fälle bleiben separat erhalten, genau dieser letzte Ablauf bestand im frischen Browser ohne Produktänderung. Kurzes Runtimefenster bis 16:13:54 UTC ohne Fehler; keine dauerhafte oder angemeldete Geräteabnahme.

Keine Migration, Kundendaten-/Rechte-/Einstellungsänderung oder zweite technische Veröffentlichung dafür. Die gespeicherten ursprünglichen Fehler und abgebrochenen Zwischenbauten bleiben erhalten. PostHog vor/nach mit fehlendem Fehler-Leserecht, täglicher Agent aus; .de nur Provider-Metadatum, Safari/WebKit/physische Geräte nicht als geprüft behauptet.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261211-homepage-map/mobile-followup/production/receipt.safe.json`, SHA256 `60da4cb997aa9e6899459eef42a6e61713fd7ff199824687acdafc7084b02cc3`. Nach Abschluss nur dieser Veröffentlichungsvermerk in den Dokumentationsdateien; keine neue Websiteveröffentlichung.


## Schlichte Kartensteuerung

Auf Markus’ direkte Korrektur an der gerade veröffentlichten Karte: schwarze Zoomflächen und Trennlinien entfernt, gemeinsame Crew-Symbole mit unveränderter 44-Pixel-Trefffläche wiederverwendet. Auch das deaktivierte Minus hat keinen grauen Kasten; Vollbild wird als passendes freistehendes Symbol angezeigt. Produktänderung ausschließlich in `components/HomeMap.module.css`. Kleine Handy-Legende, Farben, Kartenpunkte, Datenschutz und übrige Karten bleiben erhalten.

Vier tatsächliche lokale Chromium-Breiten (320/393/768/1280), Vergleich mit der echten öffentlichen Crew-Karte und 22 gemeinsame Designfälle bestanden. Der erste Browseradapter hatte einen falschen lokalen Port; vor Seitenstart korrigiert und separat erhalten. Vollständiger endgültiger Next-/TypeScript-Bau Exit 0/98,018 Sekunden, 3707 unveränderte Produkteingaben. Zwei vorherige Verbindungs-/Prozessläufe endeten mit 143 ohne Abschlussbeleg; Ursache nicht belegt. Derselbe unveränderte Bau bestand anschließend als unabhängig gestarteter Prozess; keine Prüfungen oder Einstellungen geändert. Belege einschließlich Gegenversuchen unter `/srv/cinegenius/handoffs/20261211-homepage-map/controls-followup/`. Liveprüfung nach erfolgreicher Veröffentlichung abgeschlossen, siehe Abschluss unten. Kein neuer Datentest für die reine CSS-Änderung. PostHog-Fehlerleserecht weiterhin separat begrenzt; täglicher Prüfagent bleibt aus.

Browser-Plugin nicht vorhanden; vorhandenes Playwright ohne neue Abhängigkeiten verwendet. Geprüfter Ablauf: Startkarte öffnen, transparente und rahmenlose Knöpfe einschließlich deaktiviertem Minus und 44-Pixel-Treffflächen prüfen, hinein-/herauszoomen, anonymen Punkt anklicken, Großansicht öffnen/schließen. Screenshotvergleich mit `/creators?view=map`. Keine neue Übersetzung oder Änderung der Daten-/Interaktionslogik.

### Liveabschluss der Kartensteuerung

Runtime `fd387574`, Deployment `dpl_4rMubFj3Ff2r82oF1ubGH9HQ6mPb`, am 11. Dezember um 17:37 Uhr MEZ veröffentlicht. Regulärer vollständiger gehosteter Next-/TypeScript-Bau Exit 0/152,629 Sekunden, 4022 unveränderte Releaseeingaben und 44 unveränderte Umgebungsmetadaten. Acht Live-HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bei 393/1280 Pixeln bestanden. Alle vier Bedienelemente (Zoomgruppe, Plus, Minus, Vollbild) transparent, ohne Rahmen und Kastenschatten; Mindesttreffflächen 44 Pixel. Vergrößern/verkleinern, anonyme Marker, Legende, Großansicht, Escape/Fokusrückgabe, Seitenscrollen und fehlender horizontaler Überlauf bestätigt. Die sichtbare Umrandung des Vollbildsymbols nach Escape im Abschlussscreenshot ist ausschließlich der absichtliche Tastaturfokus, kein dauerhafter Kasten. Keine API-Schreibaufrufe, Seiten- oder Konsolenfehler. Kurze Fehlernachlese bis 16:38:45 UTC ohne Treffer; keine dauerhafte Fehlerfreiheit daraus ableiten. PostHog weiterhin ohne `error_tracking:read`, täglicher Agent aus. Safari/WebKit/physische Geräte nicht abgenommen; .de nur Provider-Metadatum.

Abschlussbeleg: `/srv/cinegenius/handoffs/20261211-homepage-map/controls-followup/production/receipt.safe.json`, SHA256 `6e4cf40d499187e169fd64a0aade6bc76f4d74f4dcca10dae16b4a991fa1dcc9`. Anschließend nur Dokumentation ergänzt; keine weitere Websiteveröffentlichung.
