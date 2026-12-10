# Moodboard: Scrollen und direkter Vollbildwechsel · 10. Dezember 2026

Status: veröffentlicht am 10. Dezember 2026 um 22:04:31 UTC als Runtime `6db9fe83` / Deployment `dpl_WxTx3UXP5z1TwakX7EPca9N9ULcB`. Auftrag: normales Moodboard lässt sich nicht nach unten scrollen; Vollbild soll mit einem Klick geöffnet und geschlossen werden. Vorheriger aktueller Hauptstand 37d532eb, veröffentlichte Runtime fccadda5.

## Änderung und Ursache

Der normale Wheel-Handler verhinderte ausnahmslos Browser-Scrollen und verschob stattdessen die Zeichenfläche. Zusätzlich schrumpfte der Editor als Flexelement in der Desktop-Work-Shell bei verborgenem Überlauf, sodass der untere Inhalt unerreichbar war. Reproduziert im tatsächlichen AppChrome/BrowserWorkspace mit lokalem Datenbankfixture: pageScrolled=false, boardViewMoved=true. Vollbild war nur über das Mehr-Menü erreichbar.

Normaler Wheel und vertikale Touchgesten dürfen nun scrollen; der Editor besitzt einen echten vertikalen Scrollbereich. Handwerkzeug, fokussierte Leertaste, Mitteltaste/Alt und Ctrl/Meta-Zoom bleiben ausdrücklich bedienbar. Eine Touchgeste auf einer noch nicht ausgewählten Karte erlaubt Scrollen; eine ausgewählte Karte bleibt verschiebbar. Keine Änderung an Dokumentformat, Speicherung, Quellen oder Rollen.

Direkter beschrifteter Headerknopf zum Ein- und Ausschalten, am Handy als mindestens 44×44px großes Symbol mit zugänglichem Namen. Der Header bleibt im Editor sichtbar. Native Vollbild-API und gleichwertige vergrößerte Seitenansicht bei fehlender/verweigerter API, Escape und Rückkehr zur vorherigen Scrollposition. Der Editor wird nicht neu eingehängt. Gemeinsame Scrollsperre statt eigener body-Änderung; Bilddialoge behalten Escape und eigene Fokusführung. Alle 17 Sprachkataloge enthalten den Ausstieg. Zugänglicher Name des bereits vorhandenen mobilen Präsentationsknopfs ergänzt.

## Prüfung

86 bestehende Modell-/Layout-/Export-/Scrollsperrenfälle bestanden. 22 gemeinsame Designfälle und gezieltes ESLint bestanden. Tatsächliche Chromium-Komponenten im vollständigen Work-Rahmen mit synthetischen Clerk-/Routeradaptern und lokalem Datenbankfixture; keine echten Konten, keine Produktionsdaten. Maus-/Tastatur-/CDP-Touch, native und Ersatz-Vollbildansicht, 320/393/1280px, Vorschau, gespeichertes Dokument unverändert. Bildauswahl verwendet bestehenden lesenden POST select; keine Speicher-/Änderungsanfrage bei reinen Ansichtsaktionen. Vier gesonderte Fälle prüfen Summary-Fokus, Escape bei geöffnetem Bilddialog, verschachtelte Scrollsperren und Kontowechsel.

55 tatsächliche Bedien-/Breiten-/Sprachfälle, darunter 34 Konfigurationen aller 17 Sprachen bei 320/1280px, sowie die vier gesonderten Dialog-/Kontowechselfälle bestanden. Finaler vollständiger lokaler Next-/TypeScript-Bau Exit 0/140.606 Sekunden, alle 3658 Produkteingaben unverändert. Große parallele Moodboard-Medien-/Feedbackerweiterung bleibt ausgeschlossen.

## Gegenbelege und Grenzen

Ursprünglicher Fehler und erste unvollständige Wheel-Korrektur (noch verborgener Editorüberlauf) bleiben erhalten. Erster Teststart verwendete unpassenden strip-only-TypeScript-Lader; tatsächliche Syntax erforderte transform-types. Erster Browserlauf benannte den vorhandenen Handknopf im Prüfskript falsch. Eine zu breite POST-Assertion zählte den lesenden Dateiauswahlaufruf als Schreiben; Prüfung auf die konkrete Aktion korrigiert, Rohprotokolle erhalten. Native Escape wurde nach fehlendem Browser-Ausstieg explizit ergänzt; hierfür eigenen ersten vollständigen Bau kontrolliert unterbrochen. Der nächste vollständige lokale Bau wurde bei der Typprüfung mit Exit 137 beendet (3658 Eingaben unverändert); gleichzeitig liefen der lokale Datenbank-/Sprachbrowser und Lint. Ursache aus Exit allein nicht abschließend belegt. Eigene verwaiste Typprüfung beendet; abschließender vollständiger Bau ohne parallele große Prüfläufe. Keine Änderung von Heap, Prüfpflichten oder Tarif. Kein fehlgeschlagener Bau wird als bestanden gezählt.

Keine gehostete Migration, neue Pilotfreigabe, Rechte-/Anbieter-/Tarifänderung, Kundenmail, native Installation oder neue Messung. PostHog-Fehlerabfrage weiterhin ohne error_tracking:read; täglicher Prüfagent aus. Lokale Chromium-/CDP-Prüfungen sind keine echte Safari-/Geräteabnahme. Angemeldete Live-Bedienung bleibt separat.

Belege: `/srv/cinegenius/handoffs/20261210-moodboard-scroll-fullscreen/`.

Separater neuer Livebefund während der Freigabe: wiederholte Projektanfragen mit 40P01/55P03. Datenbanksperren werden in APP Entwicklung unabhängig untersucht; diese reine UI-Korrektur behauptet dafür keine Behebung. Beleg: `/srv/cinegenius/handoffs/20261210-workspace-load-investigation/`.

## Veröffentlichung und Nachlese

Regulärer geschützter Produktionsaufruf von sauberem main=origin/main mit vollem gehostetem Next-/TypeScript-Bau, Exit 0/139.350 Sekunden. Alle 3658 Produkteingaben und 44 Umgebungsmetadaten unverändert. 40 lesende HTTP-Fälle und vier anonyme Chromium-Konfigurationen bei 393/1280px auf beiden .co-Einstiegen bestanden; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Private Work-Einstiege leiten ohne Anmeldung korrekt weiter. .de ausschließlich als Provider-Metadatum bestätigt. Runtimefenster 22:04:31–22:05:01 UTC ohne erfasste Fehler; keine dauerhafte oder angemeldete Funktionsgarantie daraus. Keine zusätzliche Migration für diesen UI-Release.

Produktionsbeleg: `/srv/cinegenius/handoffs/20261210-moodboard-scroll-fullscreen/production/receipt.safe.json`.
