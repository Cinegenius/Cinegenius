# Work-Einstieg und Projektablage · 10. Dezember 2026

Status: zusammen mit Moodboard Studio als Runtime `e3bfe0ac96194b9b657334aa96501fc0842cb291` veröffentlicht. Ursprünglicher Einstiegsschnitt `4ffa60d`, im gemeinsamen Stand als `3d9093c6` integriert. Basis `7967c877ad08398e75a989f948636a5f1884ad56`. Die folgenden lokalen Prüfungen dokumentieren den ursprünglichen Schnitt; der gemeinsame Liveabschluss steht unten.

## Auftrag und Verhalten

Markus beanstandet den unklaren Work-Einstieg und ausdrücklich den zusätzlichen Menüpunkt „Material“. Dieser Menüpunkt entfällt. Alte Links mit `section=material` bleiben gültig und öffnen die Projektablage. Dateien und Unterlagen stehen unmittelbar in der Projektübersicht. Moodboards haben eine getrennte Liste, eine eindeutige Überschrift und die passende Neuanlage. Vorhandene verschachtelte Moodboards bleiben erreichbar; die reguläre Dateiliste zeigt sie nicht doppelt.

Die Startseite zeigt kompakte Filmprojekte und eine sichtbare Aktion „Neues Projekt“. Der bestehende gespeicherte Entwurf bleibt bei geschlossenem Formular erhalten. Suche und Filter erscheinen bei größerem Bestand, gemeinsamen Projekten oder aktiver Einschränkung. Teams und allgemeine Werkzeuge bleiben im zusätzlichen Menü zugänglich. Im Projekt sind Werkzeuge und vorhandene Ordner zunächst eingeklappt. Ordneranlage und Vorlagen sind optional innerhalb derselben Ordnergruppe erreichbar.

Ein ausdrücklicher erster Upload in ein neues Projekt ohne Vorlage nutzt die vorhandene Ordner-API zur Anlage der Projektwurzel und einer Dateiablage. Es wird keine komplette Vorlage angewandt. Weitere Uploads können die vorhandene Projektwurzel verwenden; ausgewählte Unterordner bleiben als Ziel erhalten. Die Wiederaufnahme einer unterbrochenen Bestätigung hält das ursprüngliche physische Uploadziel fest. Versions-, Konto- und Rechteprüfungen bleiben im bestehenden Client/Server verbindlich.

Keine Migration, Löschung, neue Team-/Pilotfreigabe oder Umstellung eines Dienstes. Moodboard-Editor, Modell und Export wurden in einem getrennten, ausdrücklich koordinierten Auftrag geprüft und anschließend gemeinsam mit diesem Einstieg veröffentlicht.

## Tatsächliche Prüfungen

- Sieben bestehende Navigations-/Auswahl-Fachfälle bestanden.
- 22 bestehende Designfälle und ESLint für die beiden bearbeiteten Komponenten bestanden.
- 17 Sprachkataloge mit 13.303 Schlüsseln geprüft; vier neue Texte und eine vorhandene Beschriftung je Sprache geändert.
- Zehn tatsächliche lokale Chromium-Abläufe: Einstieg, Projekterstellung, vorhandene Projektwurzel, Upload, Ordnerwahl, Reload und echtes Zurück, Moodboard-Neuanlage, alter Material-Link sowie 393/320-Pixel-Reflow.
- Sieben ergänzende lokale Chromium-Prüfgruppen: erster Upload ohne Vorlage, verlorene Commit-Bestätigung mit genau einer gespeicherten Datei, getrennte Dateien/Moodboards einschließlich bestehender verschachtelter Boards, erreichbare Werkzeuge und Teamverwaltung, echte lokale Lesemitgliedschaft ohne Schreibaktionen.
- 34 Sprachkonfigurationen: alle 17 Sprachen bei 320/1280 Pixeln, tatsächliche Projekt-/Formularbedienung, keine horizontale Seitenüberbreite und Bedienelementgrößen. Diese Konfigurationen überlappen die anderen Browserfälle; keine Addition zu unabhängigen End-to-End-Fällen.
- Finaler vollständiger lokaler Next-/TypeScript-Bau Exit 0 in 112,276 Sekunden mit bestehendem 4-GB-Heap. Kein gehosteter Bau. 20 geänderte Produktdateien nach dem Bau anhand SHA-256 unverändert nachgelesen; anschließend nur Dokumentation ergänzt.

## Grenzen und Gegenbelege

Die Browserläufe verwenden echte aktuelle Komponenten und bestehende API-/SQL-Logik mit lokalen synthetischen Konten, PGlite und Storage-Fixture. Externe Anmeldung und Next-Router werden adaptiert. Kein echtes Kundenkonto, kein gehosteter Schreibzugriff, keine Safari-/WebKit- oder physische Geräteprüfung. Der lokale Build enthält zwei vorhandene Meldungen über fehlende Produktions-Datenbankkonfiguration während öffentlicher Seitendatenermittlung; er beendet dennoch mit Exit 0. Produktionsdaten wurden dafür nicht nachgeladen.

Ein früher lokaler Bau endete während der Typprüfung mit 143; die Ursache ist nicht belegt. Er ist kein bestandener Bau. Die erste abschließende Fixture-Annahme einer schon vorhandenen Projektwurzel war falsch und deckte die fehlende Uploadaktion bei einem neuen Projekt auf; Produktkorrektur und echter Upload danach bestanden. Eine weitere Fixture-Annahme von null physischen Ordnern wurde auf den vorhandenen Systemordnerbestand korrigiert. Frühere Import-/Selektorfehler bleiben getrennt dokumentiert.

PostHog am 10. Dezember erneut lesend angefragt: `query-error-tracking-issues-list` ist wegen fehlendem `error_tracking:read` nicht zugänglich. Keine Aussage über aktuelle Livefehler daraus. Keine neue Erfassung, Aufzeichnung oder Flagänderung; täglicher Prüfagent bleibt deaktiviert.

Private Belege und ausführbare lokale Prüfskripte: `/srv/cinegenius/handoffs/20261210-work-entry-simple/`. Vorschauen enthalten ausschließlich Beispieldaten. Der nachfolgende direkte Liveauftrag „stell live was du kannst“ wurde über den geschützten Hauptstand ausgeführt.

## Work-Einstieg und Moodboard Studio · 10. Dezember 2026 · veröffentlicht

Nach Markus’ direktem „stell live was du kannst“ als Runtime `e3bfe0ac96194b9b657334aa96501fc0842cb291` / Deployment `dpl_7R5JbiDaC2bhpCpAjD4XFzPb2DMU` veröffentlicht; Abschluss am 10. Dezember um 20:06:00 UTC. Der aktuelle Hauptstand einschließlich Schulwebsite-Verbindung bleibt erhalten. Einfacher Projekteinstieg, direkte Dateiablage und Upload, getrennte Moodboards, optionale Ordner/Werkzeuge; „Material“ entfällt als Menüpunkt. Freie Moodboard-Fläche mit Mehrfachauswahl, Gruppen, Pfeilen, elf Vorlagen, bestehender Quellenbindung, bestätigtem Autosave, Präsentation und selbstenthaltendem SVG-/HTML-/PDF-Druckexport. Bestehende Originale, Rechte und genau die drei Pilotkonten bleiben erhalten.

Finaler integrierter lokaler Next-/TypeScript-Bau Exit 0/124,558 Sekunden; 120 Moodboard-Fachfälle, 13 Kern- und sieben Rechte-/Recovery-Browsergruppen sowie 34 Sprachkonfigurationen bleiben gebunden. Die separaten Einstiegsprüfungen stehen im Bericht; überlappende Fälle nicht addieren. Regulärer geschützter vollständiger gehosteter Bau Exit 0/161,875 Sekunden, alle 2760 Baueingaben und 44 Umgebungsmetadaten unverändert. 32 lesende Live-HTTP-Fälle und vier tatsächliche anonyme Chromium-Konfigurationen bei 393/1280 Pixeln auf beiden .co-Einstiegen bestanden, ohne Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurzes Runtimefenster bis 20:06:56 UTC ohne Fehler; kein dauerhafter Erfolgsbeweis.

Keine Migration, neue Pilot-/Teamrechte, Kundenmail, native Installation oder Tarif-/Anbieteränderung. Echte angemeldete Live-Bedienung, Safari/WebKit und physische Geräte bleiben separate Prüfgrenzen. PostHog weiterhin ohne `error_tracking:read`, keine neue Messung, täglicher Prüfagent aus; .de nur Provider-Metadatum. Weitergehende strukturierte Fachlisten, gemeinsame Aufgaben/Kalender und Produktionsplanung sind abgestimmt, aber nicht Bestandteil dieser Veröffentlichung.

[Einstieg und Prüfung](work-entry-simple-2026-12-10.md), [Moodboard-Vertrag](../workspace-moodboard-studio.md). Beleg: `/srv/cinegenius/handoffs/20261210-work-entry-simple/production/receipt.safe.json`, SHA256 `2f44fb1f92cfccd43dc5b9c079e93614b5dd57b5d0534a58c41cbbec540270df`.
