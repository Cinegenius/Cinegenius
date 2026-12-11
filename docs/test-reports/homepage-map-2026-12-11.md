# Anonyme Startseitenkarte · 11. Dezember 2026

## Auftrag und Umfang

Markus ersetzt die Crew-Vorschau der Website-Startseite durch eine übersichtliche Karte mit kleiner farbiger Legende. Der genehmigte Entwurf behält den Originalhintergrund. Die ergänzende ausdrückliche Datenschutzvorgabe verlangt, dass Kartenklicks keine Mitglieder oder Angebote zeigen. Anschließend erfolgte der direkte Auftrag „stell auch live“.

Die Karte verwendet die bestehenden App-Bereichsfarben für Crew, Locations, Marktplatz, Firmen, Jobs, Filmtiere, Projekte, News und Organisationen einschließlich Schulen. Nur vorhandene öffentliche, kartentaugliche Stadtorte werden gezählt. Apps besitzen keine geografische Quelle. Nicht zuordenbare Orte werden nicht erfunden. Standortzahlen sind keine Zahl eindeutiger Mitglieder über alle Städte und Bereiche.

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
