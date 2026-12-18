# Design QA · News-Filmjournal · 18. Dezember 2026

final result: passed

## Vergleichsgrundlage und Zustand

Gewählt: Variante 3 „Filmjournal“ mit rotem NEWS. Markus änderte danach ausdrücklich die Farbe auf das bestehende Blau-Grau und verlangte natürlich proportionierte Fotos ohne zusätzliche Einpassflächen. Diese beiden Abweichungen von der braunen Referenz sind gewollt.

Quellverzeichnis: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/news-neustart-20261218/variante-3-news-rot/`.

- `3-desktop.png`: 1040×797 Pixel, 1040 CSS-Pixel breit.
- `3-mobile.png`: 390×685 Pixel, 390 CSS-Pixel breit.
- `3-article.png`: 390×838 Pixel, 390 CSS-Pixel breit.

Gerenderte Umsetzung: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/news-filmjournal-20261218/`.

- `desktop.png`: 1040×1161 Pixel bei 1040 CSS-Pixeln.
- `mobile.png`: 390×1256 Pixel bei 390 CSS-Pixeln.
- `article.png`: 390×1394 Pixel bei 390 CSS-Pixeln.
- `news-vorschau.png`: zusammengestellte Präsentation aller drei tatsächlich gerenderten Ansichten, als Beispielinhalt gekennzeichnet.

Chrome, Dichte 1; keine Hochskalierung für den Vergleich. Browser-/Headerumfeld aus dem Inhaltsvergleich entfernt. Vollständige Vergleichsbilder unter `/srv/cinegenius/handoffs/20261218-news-filmjournal/final/`: `comparison-home-desktop.png`, `comparison-home-mobile.png`, `comparison-article-mobile.png`. Fokussierter Logo-Vergleich: `comparison-logos.png` (beide Ausschnitte gleich vergrößert). Fotos und Artikel wurden zusätzlich in Originalgröße geöffnet.

Die Mockup-Kurztexte unterscheiden sich absichtlich von den langen vorhandenen Beitragstiteln; die Komponentenprüfungen enthalten künstliche Herausgeberzuordnungen als Stressfixture. Dies ist kein Nachweis tatsächlicher Herausgeberdaten. Die Präsentation verwendet passend bezeichnete Logos. Zusätzliche bestehende Filter, Quellenrechte und Artikelaktionen bleiben funktionsfähig und erklären die größere tatsächliche Gesamthöhe. Keine erfundenen Laufzeiten, Leseminuten oder redaktionellen Titelumschreibungen.

## Befunde, Korrekturen und erneuter Vergleich

- **P2, behoben – Bildrahmen:** Die vorherige Umsetzung und der braune Artikelentwurf enthielten feste Einpassflächen. Nach Markus’ Korrektur sind Bildumfelder transparent, Breite/Höhe folgen dem Originalformat, mit maximaler Bildhöhe. Der erneute Artikel-/Startseitenvergleich zeigt keine zusätzlichen Balken und keine abgeschnittenen Motive. Unterschiedliche Hoch-/Querformate wurden anhand natürlicher und gerenderter Maße überprüft.
- **P2, behoben – mobile Quellen-/Zurückziele:** Mehrere Quellenlinks und der kurze koreanische Zurücklink waren unter 44px breit. Mindestbreite und -höhe korrigiert; 23 Artikelkonfigurationen nachgeprüft und der letzte koreanische Fall anschließend separat bestanden. Layout bleibt kompakt, Text vollständig.
- **P2, behoben – Galerieüberbreite:** Gemischte Bildformate machten bei 390px die Seite 696px breit. Der absolut platzierte Screenreader-Zähler lag außerhalb eines positionierten Bildcontainers. Jeder `figure` ist nun relativ positioniert. Nachher bleiben Dokumentbreite 390px und x=0 bei Bildwechsel 2→3→1. Zusätzlich vier Konfigurationen Deutsch/Arabisch bei 320/1440px bestanden; RTL-Auswahl berücksichtigt negative Scrollwerte. Gegenbelege `gallery-mixed-first.json/.png`; Nachweise `gallery-recheck.log`, `gallery-ltr-rtl.json`, `gallery-de-320.png`, `gallery-ar-320.png`.

Keine offenen P0/P1/P2-Befunde in den geprüften Zuständen.

## Fünf geprüfte Gestaltungsflächen

1. **Typografie:** Playfair als bestehende Displayschrift, DM Sans für Oberfläche; Serifenschlagzeilen, kompakte serifenlose Handy-Nebenmeldungen und rote Wortmarke entsprechen der Auswahl. Übersichten begrenzen lange Titel; geöffnete Artikel zeigen sie vollständig. Fallbacks, Zeilenhöhen und Umbruch bei 320–1440px geprüft. Kein ungewöhnliches Abschneiden oder Verzerren der Schrift.
2. **Abstände und Aufbau:** Aufmacher Text links/Bild rechts, kompakte Meldungsspalte, zwei untere Meldungen und kleine Logozeile. Keine mehrzeilig gestreckten Rasterzellen mit großen Leerflächen. Handy stapelt die Bereiche, Organisationen sind horizontal bedienbar. Vollständige Quellenangaben und Artikelaktionen sind bewusst umfangreicher als das Mockup.
3. **Farben:** Bestehendes Blau-Grau `rgba(41,54,70,.98)`, Text `#f4f1eb`, sekundär `#c5cad1`, Trennlinien `#617085`, rote Wortmarke `#ff7276`, Rubriken `#f49396`. Die braunen Flächen und goldenen Rubriken wurden auf ausdrücklichen Wunsch ersetzt. Kein Hellmodus und keine zusätzlichen bunten Flächen.
4. **Bilder/Logos:** Vorhandene echte öffentliche Fotos/Logos, unverzerrt und ohne zusätzliche Matte oder Bildrahmen. Geschützte Vorschaumedien bleiben verwendet. Logos mobil 48×22px innerhalb mindestens 44px hoher Links; Namen visuell begrenzt, vollständig zugänglich. Fokussierte Nachprüfung bestätigt erkennbare Logos. Keine gezeichneten Ersatzassets.
5. **Inhalt:** Bestehende Titel, Vorschautexte, Termine, Autoren, Quellen-/Lizenzangaben und Linkziele erhalten. Kategorien beruhen auf Daten; keine erfundenen Rubriken. 19 Sprachkataloge erhalten. Vollständiger Artikeltext bleibt zugänglich; keine privaten Kontodaten in der Präsentation.

## Bedienung, Konsole und Grenzen

69 lokale Browserkonfigurationen, 19 Bedienprüfungen und vier weitere gemischte Galerie-Konfigurationen bestanden. Geprüft wurden Filter/Leerzustand/Reset, Suche/Dialog/Escape, Tastaturbedienung der Organisationen, Artikelziele, vollständige Überschrift, Quellenaufklappen, tatsächlicher Rückweg mit gültigem vorbereitetem Navigationsdatensatz, Direktaufruf und Galerie. Erfolgreiche Browserläufe ohne Seiten-/Konsolenfehler. Vollständiger finaler Bau Exit 0/120,449s, 3815 unveränderte Eingaben; 82 Fachfälle und 22 Designfälle bestanden.

Kontrollierter lokaler Datenharness mit realen Komponenten und vereinfachtem Header. Kein angemeldeter Kundenablauf, keine echte Provider-Medienrechte- oder Übersetzungsanfrage. Native Erscheinungsoption lokal geprüft, keine physische App-Installation. Safari/WebKit, gehosteter Bau und Liveprüfung bleiben getrennt. Nicht veröffentlicht.

## Abschlussliste

- [x] Freigegebenen Aufbau und spätere Farb-/Bildwünsche umgesetzt.
- [x] Vollansicht und fokussierte Logo-/Fotobereiche verglichen.
- [x] Bild-, Tippziel- und Galerieprobleme korrigiert und nachgeprüft.
- [x] Funktionen, responsive Zustände und Konsole lokal geprüft.
- [x] Vorschaubilder und Grenzen dokumentiert.

Optionale P3-Nachpflege: Redaktionell kürzere Beitragstitel würden auf dem Handy vollständige Überschriften öfter ermöglichen. Keine automatischen Textänderungen für diese Layoutaufgabe.

## Live-Nachprüfung

Auf ausdrücklichen nachfolgenden Liveauftrag am 18. Dezember als `3597cdf5` veröffentlicht. 16 unterschiedliche öffentliche Chrome-Konfigurationen bestanden, einschließlich tatsächlicher Fotos ohne Matte und Überbreite, mobiler Logos sowie Artikeln; 18 HTTP-Fälle und elf Live-Bedien-/Fehlerprüfungen bestanden. Reale Screenshots und Grenzen: `/srv/cinegenius/handoffs/20261218-news-filmjournal/production/`. Vollständiger gehosteter Bau Exit 0/139,548s; Browserkonsole und Seitenfehler leer. Safari und physische Geräte separat. Lokale Vorbereitungsangaben oben sind zeitlich vom Livegang getrennt.
