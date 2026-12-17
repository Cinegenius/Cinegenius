# Firmenbereiche, Crew-Einstieg und Löschstatus · 17. Dezember 2026

Status: nach Markus’ ausdrücklichem „stell live“ veröffentlicht. Runtime `d3828dec`, Deployment `dpl_HToFiMTgXPqPQFE3c9HdUixCwT2W`, Abschluss 17. Dezember 2026 um 19:08:22 UTC. Ausgangspunkt `ec7683a1`; geprüft auf `codex/company-industry-expansion-20261217`, per Fast-forward in main übernommen.

## Auftrag und Umfang

Markus fordert eine umfassendere Auswahl von Film-/TV-Firmen, insbesondere Produktionsarten und Agenturen. Anschließend meldet er den unübersichtlichen Crew-Einstieg sowie eine nach Kontolöschung stehengebliebene Vormerkungsanzeige. Diese drei Aufgaben sind hier zusammen dokumentiert; der bestehende automatische Löschprozess wird nicht geändert.

- Firmen: 53 bisherige Kategorien bleiben mit ihren gespeicherten IDs erhalten. 87 Spezialisierungen ergänzen sie zu 140 Bereichen in 13 Gruppen. Produktion, Agenturen, Technik, Studios, Postproduktion, Ausstattung, Versorgung, Bildung, Tiere, Vertrieb und Unternehmensdienste bleiben durchsuchbar und mehrfach auswählbar. Die Werbe-/Contentagentur wird innerhalb der Auswahl unter Agenturen einsortiert; gespeicherte Kundenzuordnungen bleiben unverändert. Synonyme, Umlautschreibweisen und einzelne Tippfehler helfen bei der Suche; sie klassifizieren keine Firmen automatisch um. Gemeinsamer Katalog für Registrierung, Firmeneditor, Verzeichnis und APIfilter. Kein Anspruch, jede künftige Nische vollständig abzudecken.
- Crew/Talent: ein Suchfeld und bei Crew ein optionaler Gewerkfilter. Suchergebnisse behalten die kanonischen Berufskennungen und alle vorhandenen sprachlichen Formen. Gewählte Tätigkeiten stehen direkt oben und bleiben bei einem Filterwechsel erhalten. Zwölf Ergebnisse pro Abschnitt mit explizitem Nachladen ersetzen verschachtelte Scrolllisten; vorhandene Höchstzahl und gesonderte Haupttätigkeitswahl bleiben erhalten. Ausbildungsstand bleibt sichtbar; Lernende können weiterhin nur ein Fachgebiet wählen. Die optionale Darstellungsform ist eingeklappt erreichbar. Talent bleibt auf Cast beschränkt und behält den passenden Suchhinweis.
- Kontolöschung: pending/running werden sichtbar alle 15 Sekunden gelesen, höchstens 20mal; unsichtbare Tabs senden dabei keine Abfragen. Fehler, Statuswechsel, Sitzungswechsel und Unmount stoppen die Wiederholung. Manuelle Aktualisierung/Fokuswiederaufnahme bleiben möglich. Ein 401 nach bestätigter Anfrage erhält die Vorgangsnummer, ersetzt aber den veralteten Status durch eine neutrale Sitzungs-/E-Mail-Erklärung. Es wird daraus kein Löschabschluss abgeleitet. Ein bereits geladener abgemeldeter Zustand zeigt keinen Dauerloader mehr. Der waiting-Text behauptet keine noch ausstehende Nachricht. Kontakt und Aktualisieren stehen mit Abstand nebeneinander bzw. untereinander.

Alle Ergänzungen sind in 17 Sprachkatalogen vorhanden. APP lieferte abgegrenzte Übersetzungsfragmente und die lesende Diagnose; keine unabhängige muttersprachliche Fachredaktion behauptet.

## Recherche

Primäre Branchenquellen, abgerufen 17. Dezember 2026:

- [Berlin Brandenburg Film Commission – Firmenverzeichnis](https://www.bbfc-cloud.de/en/public/companies): Produktionsarten, Agenturen, technische und organisatorische Dienste, Ausstattung, Postproduktion und Spezialdienste.
- [MDM Production Guide](https://www.mdm-online.de/film-commission/production-guide): ergänzende deutsche Film-/Mediengewerke und Dienstleistungsbereiche. Einzelne Berufsrollen werden nicht pauschal zu Firmentypen.
- [Film London – Production Companies](https://filmlondon.org.uk/resource/lfp-production-companies) und [Agencies, Facilities & Suppliers](https://filmlondon.org.uk/resource/lfp-agencies-faclilties-suppliers): Abgleich internationaler Produktions-/Dienstleistertypen.

Behörden und öffentliche Stellen aus den Verzeichnissen wurden nicht als normale Firmenbranchen übernommen. Die spätere Aufnahme realer Firmen, Konten, Inhalte oder Rechte ist nicht Teil dieses Pakets.

## Löschdiagnose und Grenzen

APP las den vom Nutzer gezeigten Auftrag mit vorhandenen Leserechten nach. Laut gespeichertem Workflowstatus lagen aktive Datenentfernung und Identitätslöschung 78,375914 Sekunden nach Eingang vor; die aktive Benachrichtigung wurde anschließend vermerkt. 24 Cron-Aufrufe im betrachteten Zweistundenfenster lieferten 200. Der Screenshot belegt daher keinen stillstehenden Worker. Kein Konto wurde durch diese Diagnose gelöscht oder zugeordnet, kein Worker manuell gestartet, keine Rechte oder Schutzfreigaben geändert.

Der finale Anbieter-/Backupabschluss ist weiter offen. Workflowfelder sind kein unabhängiger Clerk-, E-Mail-Zustell- oder Backupnachweis. Eine aus der Leserolle abgewiesene Fingerprint-Funktion wurde nicht durch Rechteerweiterung umgangen. Diagnose und begrenzte Nachweise liegen unter `/srv/cinegenius/handoffs/20261217-account-erasure-pending-app/`.

## Prüfung

- 201 Fach-/Integrationsfälle für Firmenkategorien, tatsächliche Verzeichnis-APIfilter, mehrere Branchen, gespeicherte IDs, Sprachen, bestehende Dienstleistungszuordnungen, Crew-Navigation und Ausbildungsprofile bestanden.
- 53 tatsächliche Löschpanel-/Clientfälle einschließlich Sessionwechsel, unklarer Antwort, Doppelklick, 401, verstecktem Tab, begrenztem automatischem Lesen und ohne zusätzliche DELETE-Aufrufe bestanden.
- 24 lokale Chromium-Konfigurationen: 17 Sprachen bei 320px, Desktop und kurze Handyansicht, plus drei Ausbildungsstufen ohne Berufsbezeichnung und Talentabgrenzung. Tatsächlicher Wizard, Auswahl und Speicherung/Wiederaufnahme über synthetische lokale APIs; kein Kundenkonto.
- Fünf zusätzliche Browserfälle: vier Löschstatusabläufe bei 320/393/1280px sowie Crew-Auswahlgrenze und Validierungsfokus. Der Pollingtimer ist nur in dieser Browserfixture beschleunigt; die 15-Sekunden-/20-Tick-Regel wird in den Komponentenfällen unverändert geprüft.
- Gemeinsame Designprüfung bestanden. ESLint ohne Fehler; zwei bereits vorhandene uiText-Abhängigkeitshinweise im Setup unverändert. Übersetzungsprüfung: 17 Kataloge, 14120 Schlüssel; keine neuen ungeprüften Textliterale.
- Sechs zusätzliche Chromium-Fälle mit App-Darstellungsmerkmal: vier Löschstatusabläufe, Crew-Auswahlgrenze/Validierungsfokus sowie französischer Talent-Suchhinweis und Speicherung. Die ersten fünf überlappen fachlich die vorherigen Browserfälle; keine native Geräteabnahme.
- Vollständiger abschließender Next-/TypeScript-Bau Exit 0 in 156,191 Sekunden. Lokale Empfehlungen meldeten während der statischen Erzeugung erwartete fehlende Supabase-Produktionszugänge und nutzten ihren Fehlerpfad; keine bestätigte Live-Datenprüfung daraus. Produktcode während dieses abschließenden Baus unverändert, Dokumentation anschließend nachgeführt.

Frühere Gegenbelege bleiben erhalten: ein ursprünglicher Bau endete mit 143 nach Beginn der Typprüfung; ein weiterer wurde für den im Review aufgefallenen Talent-Suchhinweis ausdrücklich beendet. Fehlgeschlagene Browserselektoren (übersetztes Key-Grip-Label und japanischer Gruppenname) wurden nur im Prüflauf korrigiert. Zwei fehlende Suchaliasfälle wurden im Produkt ergänzt. Ein erster Navigationslauf fand noch nicht integrierte neue Übersetzungsschlüssel; vollständige spätere Kataloge bestehen. Keine dieser Vorstufen gilt als erfolgreiche Endabnahme.

Browser-Plugin nicht verfügbar, vorhandenes lokales Playwright genutzt. Keine physische Safari-/iPad-/Android-/native Geräteabnahme und keine angemeldete Produktionsbedienung. In der Vorbereitungsprüfung keine Veröffentlichung, Datenmigration, Umgebungsänderung, Mail oder zusätzliche Messung; tatsächlicher Livegang siehe unten. Täglicher Prüfagent bleibt aus.

Belege: `/srv/cinegenius/handoffs/20261217-company-industries/`.

## Veröffentlichung und Liveprüfung

Regulärer geschützter Produktionsaufruf vom sauberen main gleich origin/main: vollständiger gehosteter Next-/TypeScript-Bau Exit 0/167,434 Sekunden. 4141 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Beide .co-Einstiege sowie die .de-Provideraliase sind dem geprüften READY-Deployment zugeordnet; .de nicht als Browserprüfung ausgegeben.

18 lesende HTTP-Fälle sowie vier anonyme Firmen-Browserkonfigurationen bei 320/1280px auf beiden .co-Einstiegen bestanden: Stadt, Umkreis, Kategorie, Land, Rücksetzen, Escape, 44px und kein horizontaler Überlauf. Vier Anmelde-/Registrierungskonfigurationen bei 393/1280px mit vollständig geladenem Clerk bestanden. Keine Seiten-/Konsolen-/APIfehler oder API-Schreibaufrufe in der Firmenprüfung; keine fehlgeschlagenen Requests in der Auth-Prüfung. Kein echtes Kundenkonto verwendet, keine Kontolöschung ausgelöst. Kurzes Runtimefenster 19:08:22–19:09:13 UTC ohne Fehlerdatensätze; kein dauerhafter Wirksamkeitsbeweis.

Keine Datenmigration, Rechte-, Tarif- oder Konfigurationsänderung und keine Kundenmail. Der endgültige Anbieter-/Backupabschluss bestehender Löschaufträge bleibt getrennt. Angemeldete Live-Speicherung und physische Geräte bleiben Prüfgrenzen. Produktionsbeleg: `/srv/cinegenius/handoffs/20261217-company-industries/production/receipt.safe.json`.
