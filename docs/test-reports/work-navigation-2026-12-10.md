# Projekteinstieg und klare Zugriffsbegriffe

## Auftrag und Verhalten

Markus empfindet die gleichrangigen Team-/Projekteinstiege und die Bezeichnung Crew als verwirrend. Der bestehende Korrektur-/Liveauftrag umfasst die bestätigte Vereinfachung: oben nur Projekte und Werkzeuge, bestehende Teams bei ihren bisherigen Ablagen. Im Projekt stehen Projektübersicht, Aufgaben, Kalender und gegebenenfalls Beteiligte & Rechte in einer Gruppe; Moodboards, Crewplanung, Locations und Equipment in der Planung.

Crewplanung verknüpft vorhandene Personen für die Produktion und vergibt keine Rechte. Gemeinsame Projekte verweisen dafür ausdrücklich auf Beteiligte & Rechte; alte private Projekte erhalten keinen Hinweis auf einen dort nicht verfügbaren Mitgliederpunkt. Bestehende Rollen, Zugangsprüfungen, Originale, Dateiformate und die drei Pilotkonten bleiben erhalten. Keine Teams oder Teamdateien entfernt; auch vorhandene Einladungen bleiben über die Teamablagen erreichbar.

Der Projektname bleibt einmal in der Pfadnavigation. Leere Locations zeigen eine klare Hinzufügen-Aktion und einen erklärenden Leerzustand; Suche und Filter erscheinen bei vorhandenen Verknüpfungen. Der Vergleich öffnet erst bei mindestens zwei ausgewählten Locations. Breitenabhängige Sidebar, Tastaturfokus und die bestehende mobile horizontale Navigation bleiben bedienbar.

## Prüfung und Grenzen

15 Fachfälle, 22 Designfälle, 15 lokale Chromium-Bediengruppen, 34 Sprach-/Breitenkonfigurationen, drei History-/Entwurfsgruppen, 17 Kataloge und gezieltes ESLint bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/143.438 Sekunden, 3660 Eingaben unverändert. Überschneidungen nicht addieren. Prüfungen und vollständiger Bau sind unter `/srv/cinegenius/handoffs/20261210-work-navigation/` gebunden. Lokale Browserabläufe verwenden echte Komponenten und lokale Datenbankfunktionen mit synthetischen Konten; Clerk und Next-Routing sind Testadapter. Keine Aussage über echte angemeldete Safari-/Gerätebedienung. Der große parallele Moodboard-Medien-/Feedbackausbau ist ausgeschlossen.

Frühe Gegenbelege bleiben erhalten: der Sprachscanner interpretierte zwei interne Gruppenkennungen als unübersetzte Labels; Konstruktion nutzt jetzt unmittelbar übersetzte Labels. Ein neuer Mehrsprachen-Test suchte zunächst den deutschen Bereichsnamen auch in Tschechisch; ausschließlich der Prüfselektor wurde berichtigt. Ein langer Sprachlauf endete nach 31 Konfigurationen mit 143; Originalausgabe erhalten, abschließende zwei kürzere Läufe vollständig bestanden. Die ersten Kernfälle nutzten einen bereits vorhandenen Browserbundle; anschließend endgültigen Bundle ausdrücklich im gebundenen Ausgabeordner neu gebaut und Kernprüfung wiederholt.

PostHog-Fehlernachlese am 10. Dezember weiterhin durch fehlendes `error_tracking:read` blockiert; keine neue Erfassung, täglicher Prüfagent aus. Keine neue Datenbankmigration in diesem Navigationspaket. Die separat bereits angewandte Sperrreihenfolge ist im [eigenen Bericht](workspace-project-lock-order-2026-12-10.md) dokumentiert.

Der lokale Seitenbau meldet wie der vorangegangene Bau zwei abgefangene fehlende Supabase-Konfigurationen bei öffentlichen Datenabfragen. Vollständiger Bau und Typprüfung enden mit 0; daraus wird kein lokaler Nachweis echter Produktionsdaten abgeleitet. Der gehostete Bau verwendet die vorhandene Produktionskonfiguration.

## Veröffentlichungsstand

Veröffentlicht als Runtime `563f5c24` / Deployment `dpl_5STjSwGE8U76gQWQe1vA2gJrCGKW`. Regulärer vollständiger gehosteter Bau Exit 0/137.077 Sekunden, 3660 unveränderte Eingaben und 44 unveränderte Umgebungsmetadaten. 40 lesende Live-HTTP-Fälle und 4 anonyme Chromium-Konfigurationen auf beiden .co-Einstiegen bestanden; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe. Kurze Runtime-Nachlese separat gebunden, keine dauerhafte oder echte angemeldete Safari-Abnahme. Beleg: `/srv/cinegenius/handoffs/20261210-work-navigation/production/receipt.safe.json`, SHA256 `5da313ddc3d2a307b823c3adbc0109b0075e0d9d1203368b47718cf873e31e9b`.

Der PostHog-Fehlerzugriff bleibt blockiert, täglicher Prüfagent aus. Genau die bestehenden Pilotkonten und Berechtigungen bleiben unverändert. Keine native Installation oder zusätzliche Datenbankmigration.
