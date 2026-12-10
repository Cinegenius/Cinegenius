# CineGenius Moodboard Studio · 10. Dezember 2026

## Bestandsbewertung und Umsetzung

Der bisherige Editor verwaltet geprüfte v1-/v2-Dokumente, Bilder aus der privaten Projektablage, Notizen, Links, Gruppen, Farben, bestätigte Revisionen und eigenständige Exporte. Die Oberfläche war ein Formular-/Kartenraster. Projektmitgliedschaft, Medienprüfung, Upload-Wiederaufnahme, private Originale und bestehende Quellen sind wiederverwendbar. Ein zweiter Medienkatalog oder eine zusätzliche Teamstruktur wären doppelte Pflege.

Der neue Editor verwendet denselben Speicherweg. Ein Board bleibt ein eigenständiges Filmkonzept ohne Pflicht für Drehbuch, Szene oder Shot. WEB CODEX betreut den übrigen Workspace; dessen geprüfter Einstieg 4ffa60d ist konfliktfrei integriert. Material bleibt aus dem Menü entfernt; direkte Dateiablage und erster Upload ohne Ordner-Vorlage bleiben erhalten.

## Funktionierender Kern

- Freie Arbeitsfläche mit Zoom, Verschieben, Auswahl, Mehrfachauswahl per Umschalt, Gruppieren, benannten Präsentationsbereichen, Ebenen, Sperren, Größenänderung, Drehung, Ausrichten und automatischer Anordnung. Umschalt beim Ziehen rastet am 20-Pixel-Raster ein. Pfeile bleiben mit ihren Elementen verbunden.
- Bestehende Projektbilder, geschützte neue Bild-Uploads und einzelner Dateidrop, Textnotizen, Links, Farben, Rechtecke/Ellipsen und Projektquellen. Fehlende Bilder haben einen sichtbaren Wiederholungszustand. Originale bleiben erhalten.
- Kontextbezogene Eigenschaften, Filmnotizen zu Einstellungsgröße, Perspektive, Bewegung, Brennweite und Licht; Bildformatvorschauen und unabhängiger Ausschnitt je Verwendung.
- Rückgängig/Wiederholen, Duplizieren, Löschen, private Kopie im geöffneten Board und Tastaturkürzel. Die Kopie hält den Inhalt zum Kopierzeitpunkt auch nach Löschen des Originals fest.
- Echte automatische Speicherung nach einer Bearbeitungspause mit bestätigtem Status. Unbekannte Speicherergebnisse sperren weitere Änderungen bis zur ausdrücklichen Wiederaufnahme desselben Standes. Ein fremder neuerer Stand wird nicht überschrieben.
- Elf frei veränderbare Startstrukturen: Filmlook, Treatment, Kamera/Licht, Szene, Locations, Casting/Crew, Kostüm/Ausstattung, Werbefilm/Musikvideo, Dokumentarrecherche, Pitch und Storyboard-Referenzen. Sie ergänzen bestehende Inhalte, ohne sie zu ersetzen oder räumlich zu überdecken.
- Präsentation ohne Eigenschaften/Werkzeuge, geordnete Bereiche und eigene Navigation. Ein ausgewählter Bereich zeigt nur seine Elemente. Browser-Vollbild ist optional.
- Eigenständiger SVG-Bildexport der freien Anordnung. Der HTML-Export enthält nur bewusst exportierte Inhalte und eingebettete erlaubte Bilder, benötigt keine externen Bildabrufe und hat eine A3-Querformat-Druckansicht für »Als PDF speichern«. Jeder Bereich erhält eine eigene Druckseite. SVG ist eine Übersicht, HTML/PDF eine geordnete Präsentation.
- 17 Sprachkataloge. Auf schmalen Bildschirmen bleiben Bilder, Hochladen und Text direkt erreichbar; weitere Werkzeuge liegen im aufklappbaren Menü. Eigenschaften stehen unter der Arbeitsfläche.

## Daten- und Rechtevertrag

`cinegenius.workspace.moodboard` bleibt das Format. v1 und v2 bleiben lesbar; reines Öffnen schreibt keine neuen Bytes. Erst eine räumliche oder andere v3-Bearbeitung ergänzt Version 3. Die bisherigen IDs, Medienbindungen, Kategorien, Quellenangaben und Gruppen bleiben erhalten. Die Array-Reihenfolge der Referenzen und die räumliche Position sind unabhängig.

v3 ergänzt streng validierte Platzierung, Ausschnitt, Favoriten, optionale Filmhinweise sowie Form-, Verbindungs- und Referenzkarten. Zahlen sind endlich und begrenzt. Keine Konto-, Projektrollen- oder Berechtigungsbehauptung ist Teil des Dokuments. Die bisherigen Grenzen bleiben: 200 Elemente, 32 Gruppen, 1 MiB Dokument; keine eingebetteten Bildoriginale im Boardformat. Große Medien bleiben in der vorhandenen Ablage und im begrenzten Exportpfad.

Eine Referenzkarte speichert ausschließlich `WorkspaceProjectReference.id` und eine private Boardnotiz. Name, Profilbild, öffentlicher Link und aktuelle Lesbarkeit werden erneut über den vorhandenen Projektquellen-Endpunkt bestimmt. `available` ist eine aktuelle Lesbarkeit, keine Verfügbarkeits-, Anfrage- oder Buchungsbestätigung. Originaldaten, Projektrolle/Notiz und Boardgestaltung bleiben getrennt. Es gibt weder neue Quellenfelder noch einen zweiten Crew-/Location-/Equipmentbestand. Entfernte oder nicht mehr lesbare Quellen liefern keine alten Profilkopien im Export.

Exportiert wird eine frisch geprüfte exakte gespeicherte Revision. Der Export prüft aktuelle Medienrechte und die noch gültige Boardberechtigung. Für Referenzkarten werden ihre aktuellen Quellen nochmals aufgelöst; private Quellenbilder werden nicht als verdeckter Exportkanal übernommen. Heruntergeladene bewusste Kopien sind eingefroren und können nachträglich nicht zurückgerufen werden.

Keine neue Datenbankmigration, kein Anbieter, keine KI-Verarbeitung, kein öffentlicher Freigabelink und keine Erweiterung der bestehenden Pilot-/Projektrollen. Vorhandene Konto-/Sitzungswechselprüfung, Rechte, Originalbindungen und bestätigte Versionen bleiben verbindlich.

## Begründete weitere Ausbaustufen

1. Eigene Video-/Audioinhalte mit geschützten Dateibindungen, Wiedergabe und Zeitmarken; unterstützte Einbettungen erst mit ehrlicher Anbieter-/Datenschutzbehandlung. Gewöhnliche Referenzlinks sind bereits möglich.
2. Storyboard/Shotlist über die vorhandenen Shot-IDs verbinden. Die Vorlage »Storyboard-Referenzen« erzeugt bewusst noch keine zweite Shotliste. Animatic erst danach.
3. Elementkommentare mit eigenem Kommentarrecht, Gästezugang, benannte Versionen/Freigaben und bewusst veröffentlichte Website-Ansichten. Bestehende Projektbetrachter sehen die Präsentation; es gibt keinen behaupteten separaten Kommentarmodus oder anonymen Linkzugang.
4. Freihandzeichnungen, feinere Verteilung/Hilfslinien, Farbauswahl aus Bildern und erweiterte Licht-Draufsichten.
5. KI-Assistenz erst nach tatsächlicher Anbindung, Kostenanzeige und ausdrücklicher Übernahme. Der Kern benötigt keine KI.

## Recherchegrundlage

Milanote: https://milanote.com/guide/film-moodboard — Bild, Text und bewegte/akustische Referenzen als zusammenhängendes Filmbriefing.

PureRef: https://www.pureref.com/handbook/2.0/images/organize/ und https://www.pureref.com/handbook/features/ — freie Anordnung, Gruppieren, Fokus und Organisation.

Boords: https://boords.com/docs/storyboard-views und https://boords.com/learn/start-a-board — mehrere Ansichten auf geordnete Storyboardinhalte, keine Gleichsetzung mit freier Position.

Adobe: https://www.adobe.com/learn/firefly/web/create-moodboard-with-firefly-boards — organisierte freie Referenzfläche; generative Werkzeuge sind eine spätere optionale Ergänzung.

StudioBinder: https://www.studiobinder.com/shot-list-storyboard/ — Anschluss von Bildreferenzen an strukturierte Filmplanung.

## Rechtliche Einordnung dieser Änderung

Geprüft werden ausschließlich die tatsächlichen Änderungen: private Projektinhalte werden jetzt nach einer sichtbaren Bearbeitungspause im bestehenden autorisierten Speicherweg bestätigt; Referenzdaten werden nicht dupliziert; der ausdrückliche Export erzeugt eine private Kopie. Bestehende Konten, Dienstleister, Zugriffsrollen und Aufbewahrungs-/Löschwege bleiben gleich. Die Informationspflicht für kontobezogene Inhalte und Speicheranbieter sowie der bestehende Nutzungsrechtevertrag bleiben einschlägig; diese Editoränderung begründet keine neue Veröffentlichung oder KI-Datennutzung. Die UI erklärt Autosave, unveränderte Originale und den privaten eingefrorenen Export.

Bildquelle oder Projektzugriff erteilen keine zusätzliche Lizenz für eine Weiterveröffentlichung; §31 UrhG: https://www.gesetze-im-internet.de/urhg/__31.html . Datenminimierung und zweckgebundene Verarbeitung bleiben Maßstab; DSGVO Art.5/13, amtliche Fassung: https://eur-lex.europa.eu/eli/reg/2016/679/oj . Für spätere öffentliche Freigaben, Gastlinks oder externe Generierung müssen Information und tatsächlicher Vertrag erneut geprüft werden. Hierfür wird kein freier Zugriff vorweggenommen.

## Nachprüfung und Darstellungsgrenzen

Die Browserprüfung verwendet echte Produktkomponenten sowie bestehende API-/SQL-/Speicherwege mit ausschließlich synthetischen Konten und lokalen Dateien. Clerk, Next-Navigation und das Bild-Rendering sind im vorhandenen Harness adaptiert. Der Browser-Plugin-Skill ist in dieser Sitzung nicht verfügbar; automatisierte Abläufe werden mit vorhandenem Playwright ausgeführt. Das ist keine produktive Anmeldung, kein nativer App-/Gerätenachweis und keine Safari-Abnahme.

Die visuelle Referenz ist die vorhandene CineGenius-Work-Oberfläche: dunkle Flächen, bestehender Lime-Akzent, Lucide-Symbole, kompakte 44-Pixel-Bedienung und lokalisiertes UI. Ein Bildgenerierungswerkzeug für einen separaten Konzept-Screenshot ist hier nicht verfügbar; es wird keine formelle Übereinstimmung mit einem nicht vorhandenen genehmigten Rasterkonzept behauptet. Die QA-Bilder zeigen die tatsächlich laufende Anwendung mit gekennzeichneten Beispieldaten und Repository-eigenem Bildmaterial, keine voreingestellten Kundenboards.

Mehrfach verwendete Originale werden im gesamten HTML beziehungsweise je SVG genau einmal eingebettet. Die zweite SVG-Seite und ein tatsächlich erzeugtes PDF sind im Browser geprüft. Der Export bleibt auf dem vorhandenen 40-MiB-Leselimit und dem 60-MiB-Downloadlimit begrenzt.

Geprüfte Vergleichspunkte: (1) bestehende Work-Navigation einschließlich entferntem Materialeintrag, (2) Typografie und vollständige sichtbare Werkzeugbeschriftung, (3) dunkle Flächen/Lime-Akzent und einheitliche Symbolstriche, (4) großzügige, im Viewport bedienbare Arbeitsfläche statt Kartenformularraster, (5) Bildbeschnitt bei unveränderten Originalen, (6) ruhige Präsentation mit Bereichsfokus, (7) Reflow und erreichbare Werkzeuge bei 320/393 Pixeln. Gefundene Korrekturen: Auswahl-/Formularbeschriftungen, überhohe Arbeitsfläche, kompaktere mobile Leiste, ausreichend große Zoom-/Resize-Treffflächen, außerhalb vorhandener Referenzen angehängte Vorlagen sowie Kopierzeitpunkt und entfernte Gruppen beim Einfügen.

Nach dem abschließenden Handoff durch WEB CODEX auf Markus’ direkten Auftrag „stell live was du kannst“ gemeinsam mit dem vereinfachten Einstieg veröffentlicht. Der ursprüngliche lokale Prüfstand und seine Grenzen bleiben unten dokumentiert; der tatsächliche Liveabschluss folgt danach.

## Abschließender Prüfstand

120 unterschiedliche Fach-/Integrationsfälle bestanden (sieben gezielte Testdateien, Node-Transformmodus für den bestehenden Importgraphen). 13 Kernablaufgruppen und sieben Rechte-/Recoverygruppen mit echten Komponenten und lokaler SQL-/Speicherfixture bestanden. 34 zusätzliche Sprachkonfigurationen prüfen alle 17 Sprachen bei 320 und 1440 Pixeln; der Kernablauf zusätzlich bei 393 und 1600 Pixeln. Sprach- und Designprüfung sowie ESLint bestanden. Zwei Exportbereiche mit derselben Bilddatei verwenden nachweislich einen Payload; beide SVG-Verweise sind sichtbar aufgelöst, und ein tatsächliches PDF wurde erzeugt.

Finaler vollständiger Next-/TypeScript-Bau: Exit 0 nach 124,558 Sekunden. Alle 2760 erfassten Quell-/Konfigurationseingaben sind vor/nach dem Lauf unverändert. Der vorherige vollständige Bau bestand ebenfalls; nach der Export-Deduplizierung wurde der endgültige Stand erneut vollständig geprüft. Beide Läufe melden fehlende Supabase-Werte bei separater statischer Seitendatenermittlung, enden dennoch regulär mit Exit 0. Es wurden keine Produktionszugänge nachgeladen; daraus wird kein erfolgreicher Live-Datenabruf oder produktiver Benutzertest abgeleitet.

Belege und ausführbare Browser-/Druckharness-Dateien: `/srv/cinegenius/handoffs/20261210-moodboard-studio/`. Der reine Versionstest für künftig nicht unterstützte Formate wurde von 3 auf 4 fortgeschrieben; die nun unterstützte Version 3 ist durch eigene positive und negative Fälle geprüft. Frühe UI-Prüfungen fanden fehlende exakte Formularbeschriftung und einen aus dem Dokument ragenden versteckten Dateieingang; beide Fehler sind im endgültigen Browser-/Sprachlauf behoben.

Die letzte Geometrieprüfung stellt zusätzlich sicher, dass Verbindungspfeile an gedrehten Kartenrändern enden und beim Bewegen mitwandern. So bleiben Pfeilspitzen sichtbar, statt unter dem Zielbild zu verschwinden. Die abschließenden 120 Fachfälle, 13 Kern-Browsergruppen und der unveränderte Vollbau binden diese Korrektur ein.

## Work-Einstieg und Moodboard Studio · 10. Dezember 2026 · veröffentlicht

Nach Markus’ direktem „stell live was du kannst“ als Runtime `e3bfe0ac96194b9b657334aa96501fc0842cb291` / Deployment `dpl_7R5JbiDaC2bhpCpAjD4XFzPb2DMU` veröffentlicht; Abschluss am 10. Dezember um 20:06:00 UTC. Der aktuelle Hauptstand einschließlich Schulwebsite-Verbindung bleibt erhalten. Einfacher Projekteinstieg, direkte Dateiablage und Upload, getrennte Moodboards, optionale Ordner/Werkzeuge; „Material“ entfällt als Menüpunkt. Freie Moodboard-Fläche mit Mehrfachauswahl, Gruppen, Pfeilen, elf Vorlagen, bestehender Quellenbindung, bestätigtem Autosave, Präsentation und selbstenthaltendem SVG-/HTML-/PDF-Druckexport. Bestehende Originale, Rechte und genau die drei Pilotkonten bleiben erhalten.

Finaler integrierter lokaler Next-/TypeScript-Bau Exit 0/124,558 Sekunden; 120 Moodboard-Fachfälle, 13 Kern- und sieben Rechte-/Recovery-Browsergruppen sowie 34 Sprachkonfigurationen bleiben gebunden. Die separaten Einstiegsprüfungen stehen im Bericht; überlappende Fälle nicht addieren. Regulärer geschützter vollständiger gehosteter Bau Exit 0/161,875 Sekunden, alle 2760 Baueingaben und 44 Umgebungsmetadaten unverändert. 32 lesende Live-HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen bei 393/1280 Pixeln auf beiden .co-Einstiegen bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurzes Runtimefenster bis 20:06:56 UTC ohne Fehler; kein dauerhafter Erfolgsbeweis.

Keine Migration, neue Pilot-/Teamrechte, Kundenmail, native Installation oder Tarif-/Anbieteränderung. Echte angemeldete Live-Bedienung, Safari/WebKit und physische Geräte bleiben separate Prüfgrenzen. PostHog weiterhin ohne `error_tracking:read`, keine neue Messung, täglicher Prüfagent aus; .de nur Provider-Metadatum. Weitergehende strukturierte Fachlisten, gemeinsame Aufgaben/Kalender und Produktionsplanung sind abgestimmt, aber nicht Bestandteil dieser Veröffentlichung.

[Einstieg und Prüfung](test-reports/work-entry-simple-2026-12-10.md), [Moodboard-Vertrag](workspace-moodboard-studio.md). Beleg: `/srv/cinegenius/handoffs/20261210-work-entry-simple/production/receipt.safe.json`, SHA256 `2f44fb1f92cfccd43dc5b9c079e93614b5dd57b5d0534a58c41cbbec540270df`.
