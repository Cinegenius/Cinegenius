# News als Zeitung · 18. Dezember 2026

## Auftrag und Umfang

Markus hat nach dem Startseitenrelease die eigenständige Newsseite, vollständig sichtbare Vorschaubilder auf Desktop/Handy und deutlichere Organisationslogos verlangt. Die neue Zeitungscollage wurde mit „passt erstmal“ gewählt; der vorherige ausdrückliche Bau-/Liveauftrag bleibt maßgeblich. Referenz: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/news-zeitung-20261218/cinegenius-news-zeitung-collage.png`.

Gemeinsamer roter Serifenschriftzug, Slate-Fläche, Zeitungslinien, Aufmacher und kleinere Nebenmeldungen für Startseite und `/news`. Alle Vorschaufotos und Logos werden vollständig eingepasst; gespeicherte Originale, Bildnachweise und geschützte Medienwege bleiben erhalten. Organisationsnamen stehen neben/unter echten Logos; fehlende Logos haben ein neutrales Bibliothekssymbol. Keine erfundenen Artikelbilder.

Die Newsseite verwendet weiterhin ihre freigegebenen, gefilterten Einträge und echte Seitennavigation. Drei bebilderte Einträge der aktuellen Seite bilden bevorzugt den Aufmacherbereich; jeder übrige Eintrag folgt genau einmal. Länder-/Themenfilter sind sofort erreichbar, Suche, Typenfilter, Sortierung, Chips und Zurück bleiben bestehen. Die Organisationszeile nutzt bereits geladene, freigegebene Herausgeber einschließlich ihrer Logos; keine zusätzliche Datenbankabfrage. Startseitenabfragen bleiben begrenzt und unverändert. Kein Umschreiben von Artikeln, Rubriken, Bildern, Organisationen oder Rechten.

Der gemeinsame NativeNews-Rahmen erhält nur einen ausschließlich im Websitezweig gezeigten Kopfbereich. Native Listen/Karten, Toolbar, Organisationseinstieg und Datenverträge bleiben erhalten. Keine native Installation oder physische Geräteabnahme.

## Prüfungen

- 113 gezielte Fach-/Komponentenfälle bestanden (`tests-refined.log`), einschließlich aller 19 Kataloge, sämtlicher 24 Ergebnisse einer vollen Newsseite, leerer/fotoloser Seiten, Bildquellen/Lizenzen, Filter-/Paginglinks und nativer Darstellung. Erster Lauf hatte fünf fehlende Testmodul-Mocks; nur Fixtures korrigiert, Gegenbeleg erhalten.
- 22 bestehende verpflichtende Designprüfungen und gezieltes ESLint bestanden. 19 Sprachkataloge mit 14.126 Schlüsseln; keine neue unübersetzte Oberfläche.
- 44 tatsächliche lokale Chromium-Konfigurationen: beide Bereiche in allen 19 Sprachen, zusätzlich Deutsch bei 320/820/1440 Pixeln. Keine horizontale Inhaltsüberschreitung, alle geladenen Fotos/Logos vollständig eingepasst, sechs Fixture-Artikel jeweils genau einmal. Der äußere Werkzeugmonitor meldete nach dem vollständig gespeicherten Ergebnis 143; das abgeschlossene 44-Zeilen-Protokoll ist separat erhalten.
- Elf ausgeführte lokale Interaktionsprüfungen: Länderwahl, Zurücksetzen, Suche/Leerzustand, Filterdialog/Escape/Fokusrückkehr, Bildnachweise, Artikel-/Organisationslinks und echtes Browser-Zurück. Zusätzlich Themenwahl Technologie: drei Texte, keine erfundenen Fotos. Keine Seitenfehler nach frischem Laden. Statische Fixture-Zielseiten sind kein Beweis echter Live-Artikelseiten.
- Sichtvergleich in gleichen 1440-/390-Pixel-Ansichten mit der freigegebenen Collage. Erste Probleme (umgebrochener Wortmarkenpunkt, überlange rechte Spalte) korrigiert; neue Aufnahmen geprüft. Such-/Typ-/Länderbedienung und sämtliche echten Artikel bleiben bewusst umfangreicher als die Konzeptcollage. Reale Titel werden nicht redaktionell umgeschrieben. Auf dem Handy werden lange Nebenüberschriften auf vier Zeilen begrenzt; Fotos bleiben vollständig.

## Gegenbelege und Grenzen

Der erste vollständige Bau wurde vom Übersetzungscheck bei „CineGenius ·“ gestoppt. Markenname und Trennzeichen jetzt semantisch getrennt, vorhandener Marken-Ausnahmekatalog unverändert; kein Prüfskript umgangen. Der erste isolierte Browserharness fehlte die Next-Umgebungsersetzung (`process`); ausschließlich der Harness wurde berichtigt. Sein vereinfachter Header und kontrollierte Daten ersetzen keine Prüfung der vollständigen veröffentlichten Website. Produktionsdaten, Anmeldung, Safari und physische Geräte werden nicht aus diesen lokalen Fällen abgeleitet.

Erste direkte Vercel-Lesenachfrage 403; reguläres CLI-`whoami` bestätigte den vorhandenen Benutzer, danach funktionierte derselbe Identitätsleser. Keine Rechte-/Tarif-/Umgebungsänderung. Abschließender vollständiger lokaler Next-/TypeScript-Bau Exit 0/120.063 Sekunden; 3814 unveränderte Eingaben. Ein vorheriger Lauf lieferte fertige Next-Ausgabe, aber Monitor-143 ohne Abschlussbeleg und wird nicht als Exit-0-Bau gezählt. Neu unabhängig gestarteter vollständiger Bau mit dauerhaftem Ergebnisbeleg bestanden. Lokale Empfehlungen-/Konfigurationsfallbacks bei fehlenden Produktionsgeheimnissen separat protokolliert, keine Geheimnisse in den Arbeitszweig kopiert.

Belege: `/srv/cinegenius/handoffs/20261218-news-directory-editorial/`. Keine Migration, Kundenmail, neue Messung oder Aktivierung des täglichen Prüfagenten.

## Veröffentlichung

Noch nicht veröffentlicht. Sämtliche lokalen Prüfungen einschließlich vollständigem Bau bestanden; regulärer geschützter Livegang vorbereitet.
