# Mehrere Profilstandorte und Stückzahlen im Marktplatz

Stand: 9. Dezember 2026. Auf `e19ac0e26e9578056afe75a4c05e40966bd23e01` vorbereitet, Branch `codex/multiple-profile-locations-20261209`. **Als Runtime `5620ea6e` veröffentlicht; nachträglich gefundene Firmen-Angebotsregression wurde im Rigging-Folgepaket `6eb79a9d` korrigiert.** Die unveröffentlichten älteren Adminpakete bleiben auf ihrem bisherigen Zweig.

## Umfang

Crew und Firmen erhalten einen Hauptort und bis zu 20 zusätzliche feste Standorte/Filialen oder Einsatzorte. Feste Standorte haben eine eigene Kartenwahl; neue zusätzliche Punkte beginnen ausgeschaltet. Einsatzorte sind auffindbar, erhalten jedoch keinen Kartenpunkt. Persönliche Orte und neue Firmenfilialen verwenden ausschließlich Stadtmittelpunkte. Ein Hauptortwechsel tauscht die bestehenden Daten und Kartenwahlen. Keine zusätzlichen Konten, keine mehrfachen Verzeichniseinträge; mehrere Kartenpunkte verlinken dasselbe Profil.

Die vorhandene Marktplatz-Stückzahl ist direkt bei den Preisangaben sichtbar. Optionaler Preisbezug: `per_item` oder `whole_offer`, angezeigt als „pro Stück“ oder „gesamt“. Der Betrag wird niemals automatisch mit dem Bestand multipliziert. Bei drei Lampen sind beispielsweise 40 €/Tag pro Stück oder 100 €/Tag für alle drei möglich. Die Stückzahl wird in den Angebotsdetails angezeigt. Sie ist eine Anbieterangabe, kein Buchungsbestand. Dienstleistungen haben keine Stückzahl-/Preisbezugsfelder. Bestehende Preise ohne ausdrückliche Zuordnung bleiben unverändert.

## Fachprüfungen

444 unterschiedliche Fachfälle bestanden, ohne Doppelzählung der wiederholten Fälle. Enthalten sind 205 Marktplatz-/Preis-/Formularfälle. Die Standortrunde mit 182 Fällen hatte zunächst genau einen fehlenden Testadapterimport; nach dessen enger Korrektur bestanden beide betroffenen Firmenfilterfälle. Der abschließende Standort-/Smart-/Einrichtungsdurchlauf mit 148 Fällen bestand vollständig. Die genaue deduplizierte Liste und jeder Lauf bleiben im Belegordner.

Geprüft wurden insbesondere:

- kanonische und manuelle Orte, unzulässige Anschriften/Koordinaten, doppelte IDs, Mengenbegrenzung, Hauptorttausch und Kartenregeln;
- Ghost-/Orts-/Kartensichtbarkeit, Firmenbesitzer/-editoren, abgewiesene fremde und anonyme Änderungen;
- tatsächliche Profil- und Firmenhandler mit synthetischem Transport: Speichern, Änderungen, absichtliches Entfernen und Erhalt beim Weglassen durch ältere Clients;
- Orts-/Länder-/Radiusfilter auf derselben Filiale, Reihenfolge vor Seitenteilung, ein Ergebnis je Firma, passende Punkte je Filter;
- tatsächliche Inseratshandler mit synthetischem Transport: drei Lampen anlegen, lesen, Einzelpreis in Gesamtpreis ändern, ungültige Stückzahlen abweisen, Werte bewusst entfernen;
- Preisarten Miete/Kauf/beides, Festpreis/VB/Anfrage, alte Preise ohne vermuteten Preisbezug, Dienstleistungsabgrenzung und bestehende geführte Inseratswege.

Die neue Firmenmigration wurde in lokalem PGlite ausgeführt; vorhandene Zeilen bleiben unverändert/NULL, gültige Werte werden angenommen und ungültige JSON-Formen abgewiesen. Anschließend kontrolliert auf dem aktuellen gehosteten Schema angewendet: 93 bestehende Firmenzeilen, 298 bestehende Funktionen und alte Spalten/Rechte erhalten; Konto-/Team-/Restoreverträge frisch geprüft und gebunden. Keine automatische Kundenstandortänderung.

## Tatsächliche Browserprüfungen

73 Chromium-Konfigurationen bestanden: 38 für Standorte und 35 für Marktplatz-Stückzahlen. Beide verwenden die tatsächlichen Produktkomponenten mit aktuellem Tailwind-CSS und allen 17 Katalogen, keine nachgebauten UI-Attrappen.

Die Standortprüfung enthält Crew/Firmen in allen Sprachen bei 393 px sowie Deutsch bei 320/1440 px. Der echte Ortskatalog-Endpunkt, die gemeinsame echte Kartenkomponente und die serverseitige Ortsnormalisierung sind eingebunden. Geprüft: Hinzufügen/Entfernen mit Fokus, Kartenwahl, Einsatzorte, Hauptorttausch, synthetisches Speichern, Länderfilter, mehrere Punkte/eine Firma und Tastaturwahl der Stadt São Paulo. Telefon- und Desktopbilder wurden visuell angesehen.

Die Stückzahlprüfung enthält alle Sprachen bei 320/1280 px und einen Dienstleistungsfall bei 393 px. Geprüft: direkt sichtbare Felder, drei Stück, Einzel-/Gesamtpreis, Wiederöffnen mit denselben Werten, öffentliche Zusammenfassung, Ganzzahlprüfung, 44-px-Feldhöhe, kein horizontaler Überlauf und keine Seiten-/Konsolenfehler.

Die Browserseiten sind lokale Komponentenintegrationen; die Konten-/Firmen-/Inseratshandler wurden separat mit synthetischen Abhängigkeiten getestet. Das ist **keine echte angemeldete Live-Speicherung, keine native Installation und kein physischer Gerätetest**. WebKit und tatsächliche Kundenbedienung bleiben getrennt.

## Bau und Qualität

Der vollständige Standort-Next-/TypeScript-Bau bestand mit Exit 0; alle 2880 gebundenen Eingaben waren danach unverändert. Anschließend kam Markus’ zusätzlicher Stückzahlwunsch hinzu. Der vollständige abschließende Next-/TypeScript-Gesamtbau mit dieser Erweiterung bestand mit Exit 0 in 97,591 Sekunden; alle 2880 gebundenen Eingaben blieben unverändert. Ein vorheriger Gesamtbau wurde nach erfolgreicher Kompilierung während TypeScript mit Exit 143 beendet, ohne fachliche Fehlermeldung; die Ursache ist nicht belegt und der Vorlauf bleibt erhalten. 22 Designfälle bestanden. ESLint über 37 geänderte Produktdateien meldet 20 bereits auf dem Ausgangsstand vorhandene Befunde und keine neu eingeführten. `git diff --check` bestanden.

17 Sprachkataloge mit 12.928 Schlüsseln bestehen die Übersetzungsprüfung. Keine neuen Analytikereignisse, Rechtevergaben oder Kundenmails. Produktionsveröffentlichung siehe unten.

## Aufbewahrte Gegenläufe und Grenzen

Frühe Testloaderfehler, veraltete generierte Next-Typen des vorherigen Zweigs und der bewusst unterbrochene erste Standortbau bleiben separat erhalten. Browser-Vorläufe enthalten einen Testserverstartfehler (`next/server` unter Node), eine fehlende UTF-8-Kennung der lokalen Testseite, zu breite Selektoren und einen während des Arbeitswechsels beendeten lokalen Server. Der letzte Stadtselektorfehler bezog Länderoptionen in die Tastaturzählung ein; nur der Test wurde auf die tatsächliche Stadt-Listbox begrenzt. Der produktive Ortskatalog wurde deshalb nicht verändert.

Die Smart-Suche bleibt eine Suche nach dem Hauptort; sie respektiert den Hauptkarten-Schalter, ist aber noch keine vollständige Filialsuche. Bestehende Startseiten- und Adminländerzuständigkeiten beruhen weiterhin auf dem Hauptort. Preisbezug ist freiwillig; bei alten Inseraten ohne Angabe wird keiner angenommen. Buchungsabgleich/automatischer Lagerabzug sind nicht Bestandteil der Stückzahl.

PostHog kann mit der aktuellen Verbindung keine Fehlernachlese liefern: `error_tracking:read` fehlt. Daraus wird weder Fehlerfreiheit noch Erfolg abgeleitet. Keine zusätzliche Messung; täglicher Websiteprüfagent bleibt deaktiviert.

Vertrag: [Mehrere Standorte](../multiple-profile-locations.md). Belege: `/srv/cinegenius/handoffs/20261209-profile-locations/`.

## Produktionsnachprüfung und Folgekorrektur

Deployment `dpl_2ZS2mZumVgUEDh3QG2VLSKq3v1Jz`, Abschluss 15:19:56 UTC. Vollständiger normaler gehosteter Bau Exit 0/188,887 Sekunden, 2880 unveränderte Eingaben und 42 Umgebungsmetadaten. 20 HTTP-Fälle und sechs anonyme Chromium-Konfigurationen bestanden. Frühere Selektor-/Timing-/Test-Routenfehler separat erhalten; abschließend `cg_content_original=1`, dadurch keine automatischen Übersetzungs-Schreibaufrufe. Die erste Browserprüfung prüfte Profilaufruf und Rückweg, nicht enthaltene Firmenangebote.

Runtime-Nachlese fand zehn `42703`-Fehler in der Firmen-Angebotsabfrage: `location_settings` gehört zur Firma, nicht zur Tabelle `listings`. Die fremde Spalte wurde gezielt entfernt. Ein schemawacher Test reproduziert vor der Änderung die leere Angebotsliste und besteht danach; bestehende Privatheits-/Filtertests bleiben erhalten. Lesend wurden zehn weiterhin veröffentlichte Angebote der geprüften Firma bestätigt. Zusätzliche vier Community-Fotofehler kamen auch vor diesem Release vor; daraus wird kein neuer Fehler und keine pauschale Fehlerfreiheit abgeleitet. Finale tatsächliche Angebotsprüfung gehört zum Folgebeleg unter `20261209-rigging-categories/production`.

Gehostete Sicherheitswarnungen auf gleicher WARN-Stufe verglichen: fünf vorher und nachher, keine neue; zusätzliche INFO-Zeilen sind kein neuer WARN-Befund. Kein abschließender Anbieter-/Backupabschluss einer Kontolöschung aktiviert. Originalbeleg: `/srv/cinegenius/handoffs/20261209-profile-locations/production/receipt.safe.json`.

Folgekorrektur abgeschlossen: Runtime `6eb79a9d` / Deployment `dpl_GX67XCzJEDFPGMJEwS4hneUFLYAd`. Die vier neuen Live-Browserkonfigurationen belegen alle zehn Angebote der betroffenen Testfirma samt Detail/Rückweg auf beiden .co-Einstiegen. Originalfehler und erste unzureichende Browserprüfung bleiben dokumentiert. [Folgebericht](rigging-categories-2026-12-09.md).
