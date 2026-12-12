# Kompakte Startseiten-Direktlinks · 12. Dezember 2026

## Auftrag und Ergebnis

Ausgewählte dritte Collage: zehn kompakte Direktlinks in zwei Reihen am Laptop und zwei Spalten am Handy. Direkte Bau-/Livefreigabe im laufenden Gespräch: „perfekt so machen wir es“, anschließend „stell es dann auch live“.

Die bestehenden sechs großen Karten werden durch Crew & Talente, Locations, Marktplatz, Firmen, Jobs, Schulen & Akademien, News, Produktionen, Organisationen und Apps & Tools ersetzt. Pfade und Beschriftungen stammen aus dem vorhandenen Navigationsmodell und den 17 Sprachkatalogen. Die vorhandene Homepage-Crew-Beschriftung bleibt erhalten. Farben stammen aus der bestehenden Kartenpalette, Schulen/Apps verwenden wie in der Collage Lime. Keine neue Taxonomie, API, Datenbankabfrage, Kundendaten- oder Rechteänderung. Der bestehende Hintergrund samt Ausschnitt/Abdunklung und alle angrenzenden Bereiche bleiben unverändert.

Die neue Serverkomponente benötigt keinen neuen Clientzustand. Ganze Bezeichnungen bleiben sichtbar; enge Breiten lassen sie umbrechen, sämtliche Links bleiben gleich hoch und mindestens 56px hoch. Fünf Spalten ab 1024px, darunter zwei. Originale Schriftfamilien, Tastaturfokus und reduzierte Bewegung werden berücksichtigt.

## Prüfung

- 103 abschließende Startseiten-/Navigationsfälle bestanden. Die 40 bestehenden Kartenfälle bestanden im vorherigen gemeinsamen Durchlauf; dort scheiterte genau eine überholte Erwartung des entfernten News-Beschreibungstexts. Nur diese Erwartung und der bisherige Sechs-Ziele-Fall wurden an die ausdrücklich genehmigte Ansicht angepasst, der echte Komponentenloader ergänzt. Originalprotokoll erhalten; überlappende Läufe werden nicht addiert.
- Gemeinsame Designprüfung erkannte zunächst zwei direkte Verbraucher des vollständigen Menümodells. Öffentliche Zielauflösung nun als kleiner Helfer im bestehenden Navigationsmodul, weiterhin genau ein vollständiges Seitenmenü. Keine Abschwächung der Prüfregel.
- 39 reale Chromium-Konfigurationen: alle 17 Sprachen bei 320/1024px, zusätzlich Deutsch bei 393/768/1200/1440/1920px. Tatsächliche Komponente mit Next Link, Original-CSS und Schriftdateien. Zehn eindeutige Ziele, Tastatur, Navigation/Zurück, 44px-Mindesttrefffläche, gleiche Höhe und kein Überlauf; keine Seiten-/Konsolenfehler. Zielseiten im lokalen Komponentenprüfstand sind einfache Navigationsantworten, keine Behauptung einer vollständigen lokalen Backendabnahme.
- Vorlage und Browserbilder nebeneinander visuell geprüft; gemeinsamer Webseitenrand statt Collagenrahmen bewusst beibehalten. Siehe `design-qa.md`.
- Gezieltes ESLint und Diffprüfung bestanden. 17 Kataloge/13781 Schlüssel ohne neue Textliterale geprüft. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/145,410 Sekunden. Von 3712 erfassten Dateien wurde währenddessen ausschließlich `design-qa.md` als Prüfbericht fortgeschrieben; alle 3711 Programmeingaben sind bytegleich. Der Bau protokolliert erwartete fehlende lokale Datenbankzugänge bei dynamischen Pfaden; keine lokalen Produktionsschlüssel hinzugefügt.

## Veröffentlichung und Grenzen

Noch nicht veröffentlicht. Regulärer vollständiger gehosteter Bau und lesende Liveprüfung folgen nach erfolgreichem lokalen Bau.

Browser-Plugin nicht verfügbar, vorhandener Playwright-Chromiumzugang verwendet. Keine physische Handy-/Safari-/native oder angemeldete Prüfung. PostHog-Fehlerzugriff weiterhin durch fehlendes `error_tracking:read` begrenzt; keine neue Messung und täglicher Prüfagent bleibt aus. Keine Datenmigration, Kundenmail, native Installation oder Tarif-/Projekteinstellungsänderung. Belege: `/srv/cinegenius/handoffs/20261212-home-discovery-links/`.
