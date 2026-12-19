# News – Aus der Filmwelt · 19. Dezember 2026

## Auftrag und Umfang

Markus bestätigte die beiden finalen Collagen für Startseite und News-Hauptseite und beauftragte den Livegang. Bestehendes Slate-Blau, rotes NEWS, Unterzeile „Aus der Filmwelt“, auffälliger „Alle News ansehen“-Button und „News veröffentlichen“. Eine Hauptmeldung, drei aktuelle Schlagzeilen, höchstens drei kompakte Themenvorschauen und die übrigen Seitenergebnisse in gleichmäßigen Reihen. Keine künstlichen Bildplatzhalter. Organisationen mit echten vorhandenen Logos; drei Spalten unter 700px. Bilder behalten ihre natürlichen Proportionen und Quellenangaben. Videos starten ausdrücklich inline; Text führt zum Artikel. Der Artikelkopf übernimmt dieselbe Unterzeile.

Bestehende öffentliche Freigaben, Datenabfragen, Filter/Facetten, Pagination und 24 eindeutige Ergebnisse bleiben erhalten. Auf der Homepage vier Vorschauen mit vollständigem gefiltertem Ziel. Mockup-Beispielüberschriften werden nicht in redaktionelle Daten geschrieben. Neue Oberflächetexte in allen 19 Katalogen. Kein neuer Übersetzungsdienst, kein KI-Aufruf.

## Prüfung

111 gezielte Fälle für Verzeichnis, Homepage, Layout, Themen und Videovorschau bestanden; wiederholte Läufe sind keine zusätzlichen Fälle. Gezieltes ESLint und 22 Designfälle bestanden. 19 Kataloge mit 14.150 Schlüsseln konsistent. Vollständiger lokaler Next-Bau: Kompilierung, 2,5 Minuten Typprüfung, 212 statische Seiten und abschließender Routenbericht fertig; BUILD_ID vorhanden. 4.204 gebundene Eingaben unverändert. Der äußere Runner ging verloren, deshalb ist der lokale Exitcode ausdrücklich unbekannt; kein nachträglich erfundener Exit0.

Alle acht ersten Browserkonfigurationen erreichten die Layoutassertionen, aber der schnelle Serienlauf erzeugte beim letzten Fall HTTP429. Der direkt anschließende Filterserienlauf bestand seine vier Bedienabläufe ebenfalls mit HTTP429 im Protokoll. Diese Läufe gelten nicht als fehlerfreie Abnahme. Bestehende 120/Minuten-Grenzen wurden nicht verändert; Dosierte Einzelprüfungen sind abgeschlossen: sechs Layoutkonfigurationen auf Startseite und News bei1440/390px Deutsch und390px Arabisch bestanden ohne fachliche Seiten-/Konsolenfehler. Je24/4 eindeutige Beiträge, tatsächliche Logos, dreispaltige Handyorganisationen, CTA samt Navigation und kein horizontaler Überlauf nachgewiesen.

Bereits getrennt bestanden: Arabisch393 Filter/Zurück ohne fachliche Seiten-/Konsolenfehler; NewsDesktop1280/Englisch mit drei tatsächlichen Inlinevideo-/Artikel-/Zurückabläufen; Homepage320/Deutsch mit zwei solchen Abläufen. Kein MP4-Abruf vor Play, echtes currentTime, playsInline und Bedienelemente, keine Popupnavigation. Bekannte Clerk400-Antworten auf localhost separat erfasst.

## APP42 und Grenzen

Gegen veröffentlichten 43aba8ae: 28 APP-Code-/Testdateien bytegleich. In 19 Sprachkatalogen bleiben sämtliche vorherigen Inhalte semantisch gleich; genau HomeNews.filmWorld, HomeNews.allNews und HomeNews.current sind addiert. Die geänderten Gesamtkatalogdateien werden nicht als bytegleich bezeichnet. Private Quellen, Rechte, Native-Chrome, beide Erscheinungsmarker, Work-Pause und Navigationsverträge erhalten. APP42-Abschlussdokumentation wird getrennt koordiniert; diese Websiteänderung führt keine Apple-Aktion aus.

Keine Datenmigration, Konten-/Newsdatenänderung, Nachricht, neue Messung, Tarif-/Provider-/Schalteränderung oder Geräteinstallation. PostHog erneut versucht, error_tracking:read fehlt weiterhin. Täglicher Website-Prüfagent bleibt aus. Physisches iPhone/Safari, echte Anmeldung und native Bedienung sind nicht durch Chromium-Simulationen abgenommen. Frühere Turbopack-Symlinkprobleme, unterbrochener Devserver, zwei bewusst unterbrochene Bauten und schnelle429-Vorläufe bleiben separat erhalten.

Belege: /srv/cinegenius/handoffs/20261219-news-filmwelt/. Die Produktionsquittung ist nach tatsächlichem Livegang unter production/receipt.safe.json abzulegen; bis dahin keine Veröffentlichung behauptet.

Die sieben reinen APP42-Abschlussdokumente aus e5596358 wurden vor dem Newscommit vollständig übernommen. 3.843 Produktdateien stimmen weiterhin mit dem abgeschlossenen lokalen Bau überein.
