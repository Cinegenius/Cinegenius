# Firmenübersicht · 3. Dezember 2026

## Auftrag und Umfang

Markus hat die Firmenübersicht-Collage vom 3. Dezember mit „collage passyt“ bestätigt. Umgesetzt wird ausschließlich die allgemeine Firmenübersicht `/companies`. Nachfolgende Korrektur von Markus: „nein der hintergrund muss so bleiben ist ja unser bild“. Diese Vorgabe ersetzt ausschließlich den schlichten Hintergrund aus der Collage. Die Collage liegt unter `/home/cinegenius/.codex/visualizations/2026/12/03/company-overview/collage.png`.

Der Kandidat basiert auf `origin/main` / `bff58053f32be9adb3e327c1c3f45afcba3cce67`, einschließlich des jüngsten Shots-Betriebsstands. Der ältere Kandidat `8722ed10` bleibt auf seinem bisherigen Zweig erhalten. Nach ausdrücklicher Zusatzfreigabe wird nur seine Einrichtungsstatuskorrektur in die gemeinsame Veröffentlichung aufgenommen; Verzeichnis-/Community-Stabilisierung bleibt separat. Keine Rücksetzung des aktuellen App-/Webstands.

## Umsetzung

- Eigene Rasterklasse ausschließlich an der Firmenübersicht: zwei Spalten auf kleinen Displays, drei ab 768px, vier ab 1024px.
- Zentrierte, proportional vollständig sichtbare Logos mit reservierter Fläche: 96px mobil, 108px Desktop. Vorhandene Bildquellen, MediaImage-Zugriff, Logo-Unterlagen und Originalfarben bleiben erhalten.
- Firmenname und Ort direkt darunter; lange Ortsnamen dürfen umbrechen. Vollständige Namen bleiben im Linktext und `title` erhalten; defekte/fehlende Logos verwenden weiterhin den bestehenden beschrifteten Ersatz.
- Die Firmenübersicht und ihr Ladezustand behalten das vorhandene `/hero-bg-v2.jpg`, seinen Ausschnitt `80% 42%`, die bisherige Abdunklung und den Bildhinweis unverändert. `DirectoryPage.tsx` und `app/companies/page.tsx` entsprechen wieder bytegleich der Basis `bff58053`; die neuen Firmenkarten und ihre Ladegeometrie bleiben erhalten.
- Platzhalter übernehmen die Logo- und Kartenabmessungen. Der vorhandene Seitenkopf, die gemeinsame Navigation, Such-/Filter-/Sortierfunktionen und Listen-/Kartenansicht bleiben erhalten.
- Einzelne Firmenprofile, Startseiten-Partner, Smart-Suche sowie native Quellen wurden nicht geändert. Die eingebettete App behält über ihre bestehenden CSS-Regeln ihre bisherige Logoanordnung und ihren eigenen Hintergrund.

## Prüfungen des Erstkandidaten `9344446e`

- 17 vorhandene Fachfälle zu öffentlicher Firmenprojektion, geografischer Auswahl, Leistungsfiltern und Logo-Unterlagen bestanden.
- 42 Browserkonfigurationen der tatsächlichen Komponenten in Chromium/WebKit bestanden: alle 17 Sprachen bei 320px, Deutsch zusätzlich 393/1280px sowie die echte AppChrome-Hülle mit Cinema/Pure-Hoststyles. Keine horizontalen Überläufe, unerwarteten Abfragen oder Browserfehler. Echte Komponenten/Styles, kontrollierte Daten und Ports; äußere Website-Navigation und Kartenanbieter sind in diesem Komponentenlauf ersetzt.
- Deutsche Website-Fälle prüfen Suche, leere Ergebnisse, Zurücksetzen, Liste, Kartenübergabe, Rückkehr zum Raster, sichtbaren Tastaturfokus und Logo-/Platzhaltergeometrie. Lange Namen/Orte, fehlende/defekte Bilder, hochformatiges Logo und automatische Unterlage separat in beiden Browsern geprüft.
- Das App-Raster behält seine bestehenden 44px-Logos; Website-Raster und Ladeplatzhalter verwenden die neuen 96/108px. Die Unterlagenwahl bleibt in allen Fällen erhalten.
- 22 verpflichtende gemeinsame Designfälle und gezieltes ESLint ohne Befund bestanden. 17 Sprachkataloge / 12.140 Schlüssel geprüft, keine neuen UI-Texte.
- Vier zusätzliche anonyme Durchläufe am lokalen Produktionsbau mit echter Navigation und öffentlichem Firmenbestand bestanden: Chromium/WebKit bei 393/1280px, jeweils HTTP 200, 24 Karten, kein horizontaler Überlauf oder Browserfehler. Diese prüfen das öffentliche Rendering, keine angemeldeten Schreibvorgänge. Beim ersten Start verhinderte die lokale Hostweiterleitung den Durchlauf; der Start unter `localhost` wurde korrigiert, ohne Anwendungscode zu ändern. Lazy geladene Bilder unterhalb des sichtbaren Ausschnitts sind kein vollständiger Medienabrufnachweis.
- Vollständiger konfigurierter Next-/TypeScript-Bau erfolgreich: 1.775 Baueingaben vor/nach dem Bau identisch, keine ausgelassenen Typprüfungen.

Betriebsbelege: `/srv/cinegenius/handoffs/20261203-company-directory/`.

## Nachprüfung der Hintergrundkorrektur

Acht gezielte tatsächliche Komponenten-Browserkonfigurationen in Chromium/WebKit bestanden: Website bei 393/1280px plus AppChrome mit Cinema/Pure bei 393px. Vorhandenes Bild, Bildausschnitt, Logo-Größen, Suche, Listen-/Kartenwechsel, Fokus und Ladezustand nachgeprüft; keine Browserfehler oder unerwarteten Abfragen. 22 gemeinsame Designfälle, gezieltes Lint und Diffprüfung bestanden. Hintergrund/Firmenseite entsprechen exakt der geprüften Basis; Raster-/Logo-CSS und `CompaniesContent.tsx` sind bytegleich zum Erstkandidaten.

Die Belege des Erstkandidaten bleiben historisch erhalten; sie werden nicht als neuer vollständiger Bau der Korrektur ausgewiesen. Wegen des parallel reservierten App-Bauplatzes und knappen Serverplatzes wurde kein weiterer Vollbau gestartet. Der normale vollständige Releasebau bleibt vor Veröffentlichung erforderlich. Korrekturbelege: `/srv/cinegenius/handoffs/20261203-company-directory/background-correction/`.

## Veröffentlichung und Grenzen

Veröffentlichung durch Markus’ „stell live“ beauftragt, einschließlich der später ausdrücklich bestätigten Einrichtungsstatuskorrektur. Noch kein Veröffentlichungsnachweis; der geschützte vollständige Produktionsbau und Liveprüfungen folgen. Keine Datenbankmigration, Bestandsänderung, neue KI-Verarbeitung, Kundenmail oder native Installation. Komponenten-Browserprüfungen mit kontrollierten Testdaten ersetzen keine physische iPhone-/Android-Abnahme.

## Gemeinsamer Releaseabgleich · 3. Dezember 2026

Die neun übernommenen Status-/Testdateien entsprechen bytegleich dem geprüften Kandidaten `8722ed10`. Auf aktueller Basis mit Firmenübersicht: 97 gemeinsame Fachfälle bestanden, gezieltes ESLint ohne Fehler oder neue Warnung (zwei bestehende Hook-Warnungen gegen `origin/main` abgeglichen). 22 gemeinsame Designfälle und 17 Sprachkataloge bestanden. Die vollständige gehostete Produktionsprüfung erfolgt über den geschützten Releaseweg; kein zusätzlicher lokaler Vollbau. Belege unter `/srv/cinegenius/handoffs/20261203-company-directory/setup-release-check/`.
