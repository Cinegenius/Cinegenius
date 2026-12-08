# Schulen, Akademien und Ausbildungsstand · 8. Dezember 2026

## Stand und Umfang

Erste Version lokal auf `codex/schools-education-20261208`, aufbauend auf dem separat vorbereiteten Admin-Navigationspaket `46f4e550` und Hauptstand `4ad16495`. Nicht veröffentlicht; keine gehostete Migration, Mitgliederdatenänderung, Kundenmail oder native Installation. Die bisherigen Datenschutzänderungen bleiben erhalten. Das abschließende „ok“ beauftragt die lokale Umsetzung, keine neue Produktionsveröffentlichung.

Die internationale Recherche liegt unter `/srv/cinegenius/handoffs/20261208-film-schools-research/brief.md`. Reale Schulen oder deren Medien wurden nicht importiert. Die Vorschaubilder zeigen ausdrücklich ein Musterprofil.

## Benutzung

- Öffentlicher Einstieg „Schulen & Akademien“ unter Mehr führt zu `/schools`. Das Verzeichnis startet weltweit, zeigt nur gefüllte Schularten und bietet Länder-, Typ- und Textfilter. Jede Einrichtung erscheint einmal; gefilterte Ergebnisse sind paginiert. Die Datenabfrage berücksichtigt auch Datensätze jenseits einer einzelnen Provider-Antwort.
- „Meine Schule“ führt nach Anmeldung zu `/schools/manage`. Persönliche Konten und bestehende Organisationseinladungen verwalten Einrichtungen; kein geteilter Schul-Login. Accountgebundene Wiederaufnahme verwendet eigene neue Schulentwurfsschlüssel. Fehler erhalten Eingaben und erlauben Wiederholen.
- `/schools/[slug]` zeigt ausschließlich freigegebene Einrichtungen: Logo mit wählbarem Hintergrund, Titelbild, Beschreibung, Fachrichtungen, Galerie mit Großansicht, Studiengänge/Kurse und externe offizielle Links. Maximal acht verschiedene Titel-/Galeriebilder und 30 Kursangaben. Alte Organisationslinks einer ausdrücklich als Schule gespeicherten Einrichtung leiten unter Erhalt der Auswahl weiter.
- Bestehende moderierte Organisationsbeiträge dienen für Austausch, Workshops, Termine und Neuigkeiten. Schulverwaltung und Beitragsbrowser begrenzen sich auf die berechtigt lesbaren Schulen. Es gibt noch kein zusätzliches Campusforum, keinen Schulchat und keine automatisch verknüpften Studierendenlisten.
- Optionaler Ausbildungsstand: Studium, Ausbildung, Berufseinstieg oder keine Angabe. Bei Studium/Ausbildung/Einstieg reicht im Crew-Einrichtungsablauf ein Fachgebiet; ein erfundener Berufstitel ist nicht erforderlich. Der Stand kann später geändert werden und erscheint in Crewansicht und persönlichem Profil. Bestehende Berufsangaben bleiben möglich. Dies ist eine Selbstauskunft, kein verifizierter Abschluss und keine nachgewiesene Schulzugehörigkeit. Genaue Fachgebiete bleiben als `careerDepartments` erhalten: Kamera und Grip werden beispielsweise trotz gemeinsamer alter Profiltyp-Gruppe nicht verwechselt. Lernende ohne Tätigkeit erscheinen im ausgewählten Fachgebietsfilter, jedoch nicht automatisch im DoP-/Gaffer-Berufsfilter. Im Profil sind die Fachgebiete bearbeitbar. Ältere Clients, die diese Felder auslassen, entfernen die Auswahl nicht.

## Freigaben, Medien und Datenvertrag

Die optionale Organisationsspalte `school_details` erweitert den bestehenden Organisationsvertrag. Das Thema Bildung allein macht eine Organisation nicht zur Schule. Bestehende Organisationseigentümer, aktive berechtigte Mitglieder, Verantwortliche, Einladungen, Moderation und Kontobindung bleiben maßgeblich.

Entwürfe und ihre gebundenen Medien bleiben privat. Neue Schulen und Änderungen an bereits freigegebenen Schulangaben durchlaufen die bestehende Adminprüfung. Hauptadmins sehen die gesamte Vorschau. Länderprüfer verwenden weiterhin ihren bestehenden Bereich „News & Organisationen“ (`news`); ein Land allein verleiht keine Prüf- oder Entscheidungsrechte. Vorschau-Medien laufen über die vorhandenen frisch berechtigungsgeprüften Endpunkte. Bearbeitungsrevisionen schützen vor Freigaben veralteter Angaben.

`20261208104331_schools_and_academies.sql` ergänzt die nullable Spalte, Größen-/Strukturprüfung, Medienursprungsprüfung und erneute Einreichung bei Schuländerungen. Der bestehende Medienprojektor wird ausschließlich im Organisationszweig erweitert; andere Quellen bleiben erhalten. Fremde oder unbekannte Medien sind keine zulässigen Schulbilder. Es werden keine neuen öffentlichen Tabellenrechte vergeben. Die Migration wurde nur in lokalen Tests ausgeführt. Vor einem später autorisierten Livegang sind der dann aktuelle gehostete Katalog, Medien-/Lösch-/Restorebindungen sowie das normale Migrations- und Veröffentlichungsverfahren zu prüfen. Eine vollständige gehostete Katalog- oder Restoreparität wird hier nicht behauptet.

Externe Links sind auf HTTP(S) ohne eingebettete Zugangsdaten beschränkt. Die Oberfläche rendert Text, kein frei eingegebenes HTML. Keine Ausweiskopien, Privatanschriften, Aktivitäts- oder Profilbesuchserfassung ergänzt.

## Prüfungen

Belege: `/srv/cinegenius/handoffs/20261208-schools/`. Fallzahlen überschneiden sich; nicht zu einer Gesamtzahl addieren.

| Prüfung | Ergebnis / Grenze |
| --- | --- |
| Finale Organisations-, Schul- und Profil-API-Fälle | 51 bestanden, `tests-feature-final.log`: tatsächliche Handler und lokales PostgreSQL/PGlite einschließlich neuer Migration, privater Medien, erneuter Prüfung, fremder Bilder, alter Clients und Katalog-Paging |
| Wiederaufnahme, Ausbildungsstand, Länder-Datenbankrechte | 36 bestanden, `tests-resume-final.log`: Abteilung ohne Berufsrolle, gespeicherte Auswahl, Länderwechsel, fremde Länder, Leserecht ohne Entscheidung und veraltete Revision |
| Tatsächliche öffentliche Serverkomponenten | 3 bestanden, `tests-pages.log`: weltweite Vorschau, einmalige Zuordnung, Filter/Paging, leere Treffer und veraltete Seitenzahl mit synthetischen Daten |
| Abschließende Fachgebiets-, Profil-API- und Anzeigenfälle | 47 bestanden, `tests-career-subjects-final.log`: genaue Zuordnung auch ohne Berufsrolle, alte Clients, bewusstes Entfernen, ungültige Fachgebiete, Profilanzeige und bestehende Berufsfilter |
| Frühere angrenzende Fachfälle | 114 bestanden, `tests-boundaries.log`; überlappen mit den finalen Gruppen |
| Tatsächliche React-Komponenten in Chromium | 19 Konfigurationen über 17 Sprachen, 320/393/1280 px: kein Überlauf, Bildöffnung/Escape/Fokusrückgabe, Kursbearbeitung, Ausbildungswahl, Fachgebietsauswahl, Bildwechsel und Uploadfehler |
| Tatsächliche Schulverwaltung in Chromium | 2 Konfigurationen, 320/1280 px: accountgebundener eigener Entwurf, fehlgeschlagene Anlage, erhaltene Eingaben und erfolgreiche Wiederholung mit synthetischen Netzwerkantworten |
| Gemeinsame Designprüfungen | 22 bestanden, `design-final.log` |
| Vollständiger finaler Next-/TypeScript-Bau | Exit 0, 208,226 Sekunden; 56 gebundene Produktdateien unverändert |
| Sprachkataloge | 17 Kataloge, 12.817 Schlüssel; keine zu prüfenden neuen Quelltextliterale |

Browserfälle verwenden tatsächliche Produktkomponenten mit synthetischen Konten und gemockten Identitäts-/Netzwerkgrenzen. Sie sind keine echte angemeldete Liveabnahme. Desktop-/Mobilvorschauen: `browser/desktop.png`, `browser/mobile.png`. Das auf dem Handy zu enge Logo-/Namenslayout wurde vor den finalen Browserläufen korrigiert.

Der abschließende Vergleich der 38 geänderten TypeScript-Dateien mit `HEAD` ergab dieselben fünf bestehenden Hook-Lintfehler und elf Warnungen, keine hinzugekommenen Befunde (`eslint-comparison.json`). Keine pauschale fehlerfreie Repository-Lintprüfung behauptet. Die ergänzten Fachgebietsänderungen sind in diesem letzten Vergleich enthalten.

Frühe Fehler bleiben getrennt erhalten: Testannahme über leere SQL-Ergebnisse, Testserver-Retry und fehlende synthetische Verantwortlichen-/Zugriffsdaten wurden in den Testvorrichtungen berichtigt. Ein erster TypeScript-Lauf erschöpfte den lokalen Heap. Ein anschließender Lauf fand den fehlenden Pflichtwert `PageHeader.badge`, der korrigiert wurde. Drei Gesamtbau-Versuche wurden beendet; Ursache des externen Abbruchs nicht abschließend belegt. Ein weiterer Versuch nach höherer verfügbarer Speichermenge absolvierte Kompilierung (96 Sekunden), TypeScript (2,7 Minuten) und alle 205 statisch erzeugten Routen, der Befehlsmonitor endete dennoch mit 143; dies ist kein erfolgreicher Exit-Beleg. Bei diesem Bau meldeten öffentliche Projektseiten fehlende lokale Supabase-Konfiguration; echte Datenzugriffe sind damit nicht abgenommen. Der anschließende vollständige finale Bau einschließlich Fachgebietsfilter bestand mit Exit 0 in 208,226 Sekunden: Kompilierung 77 Sekunden, TypeScript 87 Sekunden, alle 205 statisch erzeugten Routen. Belege: `build-school-final.log` und `build-school-final.json`. Alle 56 gebundenen Produktdateien sind nach dem Bau unverändert (`final-inputs.json`). Auch der finale Bau meldet die fehlende lokale Supabase-Konfiguration beim bestehenden öffentlichen Projektdatenabruf; dieser Build ist kein Live-Datentest.

PostHog-Leseversuch ist durch fehlendes `action:read` blockiert. Keine neuen Messungen, kein Erfolgsbeweis aus fehlenden Ereignissen, täglicher Prüfagent weiter deaktiviert. WebKit, echte Safari-/Gerätebedienung, tatsächliche Anmeldung, Uploads und gehostete Freigaben bleiben offene Abnahmen. Native Ausbildungswahl wurde nicht eingebaut; ältere API-Clients erhalten den gespeicherten Stand.

## Separater vorheriger Admin-Navigationsstand

Commit `46f4e550` enthält das lokale Paket für gemeinsame Admin-/Service-Navigation, interne Rückwege und accountgebundene Länder-/Aufgabenfilter. Beleg: `/srv/cinegenius/handoffs/20261208-admin-navigation/receipt.safe.json`. Dort 94 Fachfälle, vier Serverroutenfälle, 22 Chromium-Konfigurationen/17 Sprachen und vollständiger Next-/TypeScript-Bau bestanden. Bestehende Lintbefunde und fehlende WebKit-Abhängigkeiten sind dokumentiert. Keine Veröffentlichung, neuen Mitarbeiterrechte, neue MFA-Einrichtung oder vollständige Neugestaltung aller Adminabläufe dadurch behauptet.
