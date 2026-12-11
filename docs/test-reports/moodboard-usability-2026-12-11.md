# Moodboard aus Nutzersicht · 11. Dezember 2026

Status: Browserpaket nach erneuter direkter Livefreigabe veröffentlicht: Runtime `b67497ce77d2d98837f3523bbf088bea02534f93`, Deployment `dpl_HgYxZPWDUT2SSbCyJCD95muvQkBG`, Abschluss 11. Dezember 2026 um 11:47:45 Uhr MEZ. Ausgangsstand `dbbdfa71f0b240ce6b4d280b819a94521321666c`. Der vorausgehende Moodboard-Release bleibt separat dokumentiert.

## Auftrag und Verhalten

Der neue Auftrag verlangt eine nachvollziehbare Werkzeugleiste, begrenzte Menüs, neun bearbeitbare Formen, verlässliche Auswahl/Geometrie, einheitlichen Bildimport und tatsächliche Bediennachweise. Hinzu kamen Vorlagen für Gewerke und Zusammenarbeit, Continuity sowie Stifte auf iPad/Android. Website Work/Arbeitsplatz und native Workplace bezeichnen denselben Bereich.

Die Browseroberfläche hat beschriftete Einfügewerkzeuge, schnelle Maus-/Tastatur-Tooltips, unabhängige Eigenschaftenspalte, begrenzte Panels und direkte Anordnungsaktionen. Ein Klick nach einer Mehrfachauswahl wählt wieder das angeklickte Element; gemeinsames Ziehen erhält die Auswahl. Vier skalierungsunabhängige Eckgriffe, Drehung, explizites Einrasten, Seitenverhältnis und ein Rückgängig-Schritt pro Geste sind enthalten. Gesperrte Bereiche schützen auch Karten und strukturelle Entfernung.

Neun Formen mit Füllung, Rahmen, Deckkraft und geeigneten Texten; 20 additive Vorlagen, getrennt nach Gewerken und gemeinsamer Arbeit, einschließlich Continuity. Zeichnen mit Maus und Stift speichert normalisierte Punkte und Druckwerte im gemeinsamen Dokument. Neue Bilder verwenden zunächst das vollständige Seitenverhältnis. Dateiauswahl, Projektbibliothek, Drop und Zwischenablage teilen den Importweg. Byte-/Asset-Wiederholungen erzeugen keine zusätzlichen Karten; parallele Importwege werden gegenseitig gesperrt.

## Gemeinsamer Datenvertrag

[Version 5 und native Integrationsgrenze](../workspace-moodboard-v5-20261211.md). Bestehende Projekt-, Datei-, Dokument-, Karten- und Quellenidentitäten sowie Rechte und Originaldateien bleiben erhalten. Keine neue Datenbankmigration, Freigabeliste, Rolle oder öffentliche Veröffentlichung. Alte Dokumente v1–v4 bleiben lesbar; v5 wird nicht zurückgestuft. Gemeinsame Vorlagen erteilen keine Zugriffsrechte.

Die Serverkommunikation verwendet die vorhandenen geprüften Pfade. Die tatsächlichen lokalen Browserabläufe schreiben und lesen über diese Pfade und deren lokale SQL-Nachbildung, nicht über einen reinen Zustandssimulator. Clerk, Next-Router und Bildkomponente sind Adapter; alle Konten und Inhalte sind synthetisch. Das ist keine angemeldete Produktionsabnahme.

## Frische Gegenbelege und Korrekturen

Der unveränderte vorherige Produktstand wurde separat aufgebaut. Fünf Fehler bzw. fehlende Funktionen wurden frisch nachgewiesen: Mehr-Leiste verbreitert den Dockbereich, kein schneller eigener Tooltip, nur ein Eckgriff, nur zwei Formen, neue Bilder mit Füllzuschnitt. Vorherbilder und `before.safe.json` sind erhalten.

Die anschließenden Browserläufe fanden echte Integrationsfehler: Tooltip-Timer durch Effektwechsel zurückgesetzt, tatsächliche Panelhöhe unterschätzt, gültige Bruchwerte durch implizite Ganzzahlschritte beim Speichern blockiert, Mehrfachauswahl beim Einzelklick nicht aufgelöst. Der unabhängige Review fand außerdem die Rückkopplung einer Feedbackeingabe auf ihre eigene Sperre, unvollständige Bereichssperren und einen konkurrierenden Importpfad. Diese Befunde wurden korrigiert; ursprüngliche Fehlerausgaben bleiben erhalten.

Reine Prüfprobleme sind separat: zunächst falscher TypeScript-Testmodus, überbreite bzw. fehlende Selektoren, falsche Erwartung eines Rohdokuments im Präsentations-HTML, künstliches PointerEvent ohne aktiven Browserzeiger. Der abschließende Stiftfall nutzt den Browser-Eingabekanal mit `pointerType: pen`. Die erste isolierte TypeScript-Prüfung lief mit dem Standard-Heap in Speichermangel; sie zählt nicht als bestandener Typnachweis. Der erste vollständige Bau kompilierte erfolgreich, scheiterte aber an TS2339 in der Prüfung auf fehlende Popover-Unterstützung (Launcher-Exit 143). Die Funktionserkennung und der sichtbare Fallback wurden gezielt korrigiert; dieser erste Vollbau bleibt separat dokumentiert.

## Prüfungen

- 284 Fach-/Interaktionsfälle in einem vollständigen gezielten Lauf: Altdokumente, strikte v5-Grenzen, Geometrie, Sperren, Gruppierung, Vorlagen, Zeichnungen, SVG/HTML und bestehende Medienabläufe. Untergruppen sind enthalten und werden nicht addiert.
- 28 tatsächliche Chromium-Bediengruppen im vollständigen Work-Rahmen: neun Formen anlegen/speichern, vier Ecken, Drehung, Ziehen/Rückgängig, Gruppieren/Auflösen, Feedback, vier Bildeinstiege, Original-/Kartendeduplizierung, Continuity und gemeinsame Vorlage, Maus- und simulierte Stiftzeichnung, Vollbild, Wiederöffnen, Präsentation und heruntergeladener selbstenthaltender HTML-/Druckexport. Keine Seiten-/Konsolenfehler im abschließenden Lauf.
- Vier Breiten innerhalb dieser 28 Gruppen: 1440×900, 1280×650, 393×800, 320×700. Panel innerhalb des Fensters, kein horizontaler Seitenüberlauf; normale Canvasflächen jeweils rund 1122×593, 962×360, 391×500 und 318×400 Pixel.
- 34 zusätzliche Sprach-/Breitenkonfigurationen: alle 17 Sprachen jeweils 1280×650 und 320×700; Formen-, Vorlagen- und Mehr-Panels vollständig im Fenster. Keine muttersprachliche Textabnahme behauptet.
- Acht zusätzliche Entwurfs-/Scroll-/Rechtefälle: sieben bestanden im dritten Lauf, ausschließlich der zuvor durch einen verdeckten Testselektor blockierte Leserechtefall im gezielten Nachlauf. Link-/Bereichseingaben bleiben bei Escape, Außenklick und tatsächlichem Zurück → Bleiben erhalten; unbestätigte Speicherung friert Bearbeitung bis zur ausdrücklichen Wiederaufnahme ein, genau eine neue Version. Leserechte sperren Werkzeuge/Tastatur/Griffe, veraltete Schreibbelege und nach Entzug auch Originalzugriff. Mobiler Maus-/Touchlauf scrollt ohne Dokumentänderung; im kurzen Desktopfall ohne scrollbaren Vorfahren wird das normale Mausrad nicht abgefangen. Keine Seiten-/Konsolenfehler.
- Drei unabhängige Browsergegenfälle für konkurrierende Importe bestanden: Warteschlange/Bibliothek schließen sich aus, Wiederholen/Fertig/Abbrechen lösen die Sperre korrekt, kein Verlust/Duplikat/Versionsdowngrade. Echte Komponenten, simulierte Upload-/Speicherantworten; Quellhashes gebunden.
- Sechs abschließende echte Panel-Konfigurationen nach der engen Typ-/Fallback-Korrektur bestanden: native, fehlende und werfende Popover-API jeweils bei 1280/320 Pixeln; sichtbar begrenzt, Außenklick/Escape und Fokusrückkehr ohne Konsolenfehler. Die vorherigen 28/34/8 Browsergruppen binden den unmittelbar vorherigen gemeinsamen Produktstand; diese sechs Fälle binden zusätzlich die einzige letzte Paneländerung.
- Gezieltes ESLint bestanden; 17 Kataloge mit 13.721 Schlüsseln und 22 Designfälle bestanden. Vollständiger Next-/TypeScript-Bau Exit 0 nach 115,203 Sekunden, 3.685 gebundene Eingaben unverändert. Ausschließlich lokaler Heap von 4096 MiB; keine Tarif-/Produktionsänderung. Der lokale Bau meldet erwartete fehlende Supabase-Produktionsvariablen bei öffentlichen Fallback-Abfragen; keine angemeldete oder datenbelegte Produktionsabnahme daraus ableiten.

Browsergruppen, Sprachkonfigurationen und Fachfälle sind verschiedene Nachweise und keine addierbare Gesamtabnahmezahl.

## Ansichten und Belege

Lokaler Prüfbestand: `/tmp/cinegenius-moodboard-usability-20261211/`. Dauerhafter Abschlussbestand: `/srv/cinegenius/handoffs/20261211-moodboard-usability/` (gesichert). Darin ursprüngliche Fehlversuche, Prüfscripte, Ergebnisse, Screenshots, Quellbindung und heruntergeladener Export.

Vorher/Nachher: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/moodboard-20261211/vergleich.png`. Mobile Vorlage: derselbe Ordner, `vorlagen-handy.png`. Dies sind tatsächliche lokale Browseraufnahmen mit Beispieldaten.

## Produktionsfreigabe und Nachlese

Der erste Git-Übernahmeversuch wurde vor Ausführung durch automatische Freigabeprüfung blockiert. Nach ausdrücklicher erneuter Antwort „stell live“ auf die konkrete Übernahme-/Push-/Veröffentlichungsfrage wurde der unveränderte geprüfte Commit regulär nach sauberem `main = origin/main` übertragen. Der geschützte `npm run deploy:production` führte den vollständigen gehosteten Next-/TypeScript-Bau aus, Exit 0/170,557 Sekunden; keine Prüfungen umgangen und keine zweite Veröffentlichung.

Alle 3685 gebundenen Eingaben und 44 Umgebungsmetadaten unverändert. Beide .co-Einstiege bestätigen denselben neuen READY-Stand. 44 lesende HTTP-Fälle und vier anonyme Chromium-Konfigurationen (393/1280 Pixel, beide Hosts) bestanden: öffentliche Seiten, geschützter Work-/Workspace-Einstieg und verweigerte private API-Zugriffe; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. .de ausschließlich als Provider-Metadatum geprüft. Kurze Runtime-Nachlese 10:47:45–10:48:23 UTC ohne Fehlereintrag; keine Aussage über dauerhafte Fehlerfreiheit oder angemeldete Bearbeitung.

Beleg: `/srv/cinegenius/handoffs/20261211-moodboard-usability/production/receipt.safe.json`, SHA-256 `739cc50ea87047dd108672977484cd7587c09ed3b57ca5e6041b45b17be4d7b7`. Kein Schema-/Rechte-/Pilot-/Tarifwechsel oder Kundenversand. Der normale Vercel-Anmeldeaufruf erneuerte den bestehenden Zugang nach einem anfänglichen 403; kein Anbieterwechsel oder neues Konto.

## Offene Grenzen

Keine produktive Datenänderung, echte Einladung, Kundenmail, native Installation oder Geräteabnahme. Native v5-Dekodierung/Darstellung und Bearbeitung sind noch nicht integriert oder abgenommen; Native37 hatte bereits die separate v4-AV-Grenze. Die gebundenen Native37-Importquellen prüfen Format/Werkzeug/Version vor dem ersten lokalen Schreibzugriff und importieren keine Moodboards; Quick Look hat keinen Rückspeicherpfad. Keine dedizierte Unsupported-Anzeige oder native Laufzeitabnahme nachgewiesen. Quelle und Hashes: `production/native-compatibility.safe.json`. Browser-Versionswechsel erfolgen auch bei Rechteck/Ellipse-Formaktionen, Stilen, Bündeln und Übernahme aus v5, nicht nur bei neuen Formen und Zeichnungen. Der gewöhnliche Öffnen-/Speichern-Weg erhält die Version. Nach früheren Transportfehlern blockierte die automatische Prüfung die APP-Übergabe; neue Zustimmung wurde angefragt, kein Versand/Empfang behauptet. Der Browser-Livegang behauptet keine vollständige native v5-Freigabe.

CDP-Stift/Touch und Browser-Mausrad sind simulierte Eingaben, kein Nachweis für einen physischen Apple Pencil, Android-Stift, Trackpad, Palm-Rejection, VoiceOver oder native Scrollträgheit. Safari/WebKit und echter System-PDF-Druckdialog sind nicht abgenommen. Präsentations-HTML enthält die gewählten Originale; keine Behauptung, es sei ein importierbares Rohprojekt.

Kein neues Tracking. PostHog wurde vor und nach dem Livegang angefragt; der vorhandenen Verbindung fehlt weiterhin `error_tracking:read`. Keine Fehlerfreiheit aus fehlendem Zugriff ableiten. Der tägliche Prüfagent bleibt aus. Der separat dokumentierte sporadische Startseitenfehler ist nicht Gegenstand dieser Änderung.
