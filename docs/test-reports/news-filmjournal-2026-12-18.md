# Kompaktes Filmjournal · 18. Dezember 2026

## Auftrag und Stand

Markus wählte Variante 3 „Filmjournal“ mit rotem NEWS-Schriftzug und bestätigte die Umsetzung. Seine nachfolgenden Korrekturen gelten zusätzlich: **die bisherige blau-graue Farbe behalten**, Aufbau und Typografie des braunen Entwurfs übernehmen, Bilder **ohne zusätzliche Balken oder farbige Einpassflächen** darstellen. Dieser neue Kandidat ist lokal umgesetzt und geprüft, **nicht veröffentlicht**. Der zuvor veröffentlichte Stand `5d4948f0` bleibt davon getrennt.

Referenz: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/news-neustart-20261218/variante-3-news-rot/`. Arbeitszweig: `codex/news-filmjournal-20261218`, Basis `d7bd1235`.

## Umsetzung und erhaltene Verträge

- Startseite: ein Aufmacher mit Text/Bild nebeneinander, kompakte weitere Überschriften und darunter zwei kleinere bebilderte Meldungen. Kein gestreckter Rasterbereich mit großer Leerfläche. Die bestehende begrenzte Auswahl und Deduplizierung bleiben erhalten; der vollständige Bereich ist verlinkt.
- `/news`: klarer Aufmacher, kurze Nebenmeldungen und kompakte Ergebniszeilen (zwei Spalten am Desktop, eine auf dem Handy). Alle 24 bereits gefilterten Einträge einer vollen Seite bleiben einmal vorhanden; Seitennavigation, Länder-/Themenwahl, Suche und weitere Filter bleiben erhalten. Nur eine Auswahl tatsächlich vorhandener Fotos wird geladen; keine Ersatzbilder oder erfundenen Rubriken.
- Organisationen: kleine echte Logos in einer horizontal bedienbaren Reihe, vollständige zugängliche Namen, mindestens 44px hohe Ziele. Die sichtbaren Namen werden auf dem Handy gekürzt. Keine zusätzlichen Herausgeberabfragen.
- Artikel: derselbe rote Schriftzug und dieselbe blau-graue Fläche, vollständige ungekürzte Überschrift, Vorspann, Herausgeber/Datum und lesbare Textspalte. Bestehende Quellen, Bildnachweise, Veranstaltungsdaten, Anmelde-/Firmen-/Organisationslinks und tatsächlicher Rückweg bleiben erhalten. Die bereits vorhandene Freigabeprüfung und kanonische Weiterleitung bleiben unverändert.
- Vorschaufotos und Artikelgalerie verwenden ihre natürlichen Seitenverhältnisse, transparente Umfelder und begrenzte Bildhöhe statt gefüllter fester Bildrahmen. Kein Zuschneiden oder Verändern der Originaldateien. Die vorhandene geschützte Medienkette und Vorschauderivate bleiben erhalten.
- `NewsGallery` erhält eine optionale natürliche Größenpräsentation für Artikel. Standarddarstellung anderer Verwendungen und der native Artikelrahmen bleiben erhalten. Eine gezielt gefundene Galerie-Überbreite wurde behoben: absolut platzierte Screenreader-Bildzähler sind nun im jeweiligen Bild verankert. Die gewählte Bildnummer wird für negative RTL-Scrollpositionen korrekt begrenzt.

Keine neuen Texte/Sprachen, Datenmigration, geänderten Veröffentlichungsrechte, produktiven Kundendaten, Authentifizierung, E-Mails oder neue Messung. Der tägliche Prüfagent bleibt aus.

## Ausgeführte Prüfungen

- 82 bestehende Fach-/Komponentenfälle bestanden, einschließlich 19 Sprachen, vollständiger/deduplizierter Ergebnisliste, leerer und fotoloser Ergebnisse, Quellen-/Lizenzinformationen, geschützter Vorschaumedien, Auswahl-/Filterverträge und NativeNews. Eine alte Bildanzahl-Erwartung wurde an die beabsichtigten textbasierten Nebenmeldungen angepasst (drei statt fünf Bilder im Testfall); alle Daten-/Quellenassertionen bleiben erhalten.
- 19 Sprachkataloge mit 14.126 Schlüsseln, 22 bestehende Designfälle und gezieltes ESLint bestanden. Kein neuer unübersetzter Text.
- 69 unterschiedliche echte lokale Chrome-Konfigurationen: Startseite, Übersicht und Artikel jeweils in allen 19 Sprachen bei 320 CSS-Pixeln, zusätzlich Deutsch bei 390/820/1040/1440 Pixeln. Keine Seitenüberbreite, vollständige ungekürzte Artikelüberschrift, eindeutige Einträge und natürliche Fotoabmessungen. Anfangs zu schmale Quellenlinks sowie der kurze koreanische Zurücklink wurden auf mindestens 44px korrigiert; 23 Artikelkonfigurationen und anschließend der gezielte koreanische Fall erneut geprüft. Die unveränderten übrigen Konfigurationen werden nicht doppelt gezählt.
- 19 lokale Bedienprüfungen bestanden: Themen-/Länderwahl, kombinierter Leerzustand und Zurücksetzen, Quellenaufklappen, zugängliche Organisationszeile, Verlinkung, Filterdialog/Escape, Suche, echter Artikelaufruf, vollständiger Titel, bestehende Aktionen, Rückweg mit gültigem vorbereiteten Navigationsdatensatz, Direktaufruf-Fallback, Bildwechsel/Keyboard und getrennte native Kopf-/Galeriedarstellung.
- Vier weitere Galerie-Konfigurationen (Deutsch/Arabisch, 320/1440px) mit tatsächlichen Wechseln 2 → 3 → 1 und unterschiedlichen Hoch-/Querformaten bestanden. Vor der Positionskorrektur wuchs die Dokumentbreite im 390px-Fall auf 696px; danach blieb sie bei 390px und das Dokument bei x=0. Keine zusätzliche farbige Einpassfläche, unveränderte Bildproportionen. Browserkonsole und Seitenfehler der erfolgreichen Läufe leer.
- Sichtvergleich mit derselben gewählten Referenz bei 1040/390px, zusätzlich fokussierte Prüfung der kleinen Logozeile und des Artikelfotos. Die neu ausdrücklich gewählte Farbe und rahmenlose Fotos ersetzen diese Details der braunen Referenz. Originale lange Überschriften, bestehende Filter, Bildnachweise und Aktionen machen die tatsächliche Oberfläche umfangreicher als die kurze Konzeptcollage; Artikel werden nicht redaktionell umgeschrieben. Siehe `design-qa.md`.

Der abschließende vollständige Next-/TypeScript-Bau einschließlich der Galerie-Korrekturen bestand mit **Exit 0/120,449 Sekunden**, **3815 unveränderten Eingaben** (`final/build-verified.result.json`, `final/verified-inputs.json`). Lokale fehlende Anbieter-Konfiguration auf unveränderten Prerenderpfaden führte zu protokollierten Daten-Fallbacks; dies ist keine Produktions-Datenabnahme. Danach wurden ausschließlich Prüfbericht, Inventare und der Designvergleich dokumentiert.

## Gegenbelege und Grenzen

Frühe Browserprüfskripte enthielten nicht unterstützte Textselektoren, erwarteten einen expliziten Dialog-`role` statt des nativen `dialog`-Elements, einen Submit- statt Suchbutton und einen unvollständigen Navigations-Testdatensatz. Ausschließlich diese Prüfschritte wurden berichtigt; die Originalprotokolle bleiben erhalten. Die gemischte Galerieprüfung fand dagegen eine echte Positions-/Überbreite und führte zur beschriebenen Produktkorrektur.

Der erste vollständige Bau hatte Exit 0/156,970s, aber währenddessen geänderte Eingaben und gilt nicht als Abschlussprüfung. Ein späterer Bau wurde für den koreanischen Tippzielbefund kontrolliert beendet (Exit -15/31,216s). Ein weiterer vollständiger Bau bestand mit Exit 0/145,554s und 3815 unveränderten Eingaben; er liegt vor der abschließenden Galerie-Positionskorrektur. Diese Vorläufe bleiben getrennt vom endgültigen Bau dokumentiert.

Die Browserprüfungen rendern reale Komponenten mit kontrollierten öffentlichen Beispielbildern und Daten, tatsächlichen Sprachkatalogen sowie einem vereinfachten Header. Einige Stressfixtures verwenden absichtlich künstliche Herausgeberzuordnungen und wiederholte Inhaltstexte bei eindeutigen IDs. Sie prüfen keine realen Organisationszuordnungen. Die getrennte Präsentationsvorschau verwendet passend benannte Logos und ist als Beispielinhalt bezeichnet. Keine echten angemeldeten Kundenabläufe, produktiven Datenbanklese-/Schreibnachweise, Safari-/WebKit- oder physischen Geräteabnahmen daraus ableiten. Inhaltsübersetzung und aktuelle Provider-Medienberechtigung sind vorhandene, unveränderte Schnittstellen und werden im Browserharness nicht live aufgerufen.

Belege: `/srv/cinegenius/handoffs/20261218-news-filmjournal/`. Lokale Vorschau: Port 4407, ausschließlich Loopback. Keine Produktionsveröffentlichung durch diesen Auftragsschritt.
