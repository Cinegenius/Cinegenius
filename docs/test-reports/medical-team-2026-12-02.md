# Medical Team: Crewberufe und Firmen

Stand: 2. Dezember 2026. Nach Markus’ ausdrücklicher Freigabe einschließlich Set Medic veröffentlicht: Runtime `1b74a5b8d2cd0fe2610b2835feca6cf96ddc767e`, Deployment `dpl_9fG68FZCXdQJwGTyjQp5f6HUG3n5`. Basis `6653860c635ce08ca0929562b286452abdd5dc67`; die jüngere Firmenanlage und Erinnerungsautomation bleiben enthalten.

## Verhalten

Das bestehende Gewerk erscheint als **Medical Team & Set-Sicherheit**, die bestehende Firmenkategorie als **Medical Team & Brandwache**. „Medical Team“, „Set Medic“, „Sanitätsdienst“ und „Brandwache“ finden dieselbe Firmenkategorie. Kein zusätzliches konkurrierendes Gewerk und keine Änderung vorhandener Firmenzuordnungen.

Zu Set Medic, Rettungssanitäter/in und Betriebssanitäter/in kommen **Arzt/Ärztin am Set** und **Notfallsanitäter/in** als eigenständige auswählbare Berufe hinzu. Der gemeinsame Katalog versorgt Profileinrichtung, Profilbearbeitung, Crewfilter sowie Job-/Projektrollen. Unternehmen können zusätzlich **Ärztlicher Dienst am Set** und **Medizinische Fachberatung** wählen. Bekannte Leistungen erscheinen übersetzt in der Auswahl, Abschlussübersicht, Bearbeitung und öffentlichen Firmendarstellung. Frei eingegebene Leistungstexte bleiben unverändert.

Alle 17 Website-Sprachen erhalten die Anzeigen und die drei ausdrücklichen Berufsformen. Frühere missverständliche Set-Medic-Anzeigen in Französisch, Portugiesisch und Niederländisch (einschließlich Belgien) sind als Sanitäts-/Erste-Hilfe-Tätigkeit präzisiert; die gespeicherten Werte bleiben erhalten. Die Bezeichnungen beschreiben Tätigkeiten; sie bestätigen keine Qualifikation und erklären nationale Ausbildungen nicht für gleichwertig. Der bestehende Qualifikationshinweis bleibt erhalten. Zur redaktionellen Einordnung: [M-SERV](https://www.medical-serv.de/), [Pandemedics – Set Medics](https://www.pandemedics.de/set-medics/), [IATSE 856 – Medic Job Description](https://iatse856.com/wp-content/uploads/2024/03/Medic-Job-Description-2024.pdf).

## Gespeicherte Werte und App-Vertrag

- Unveränderte Gewerk-ID: `sicherheit-sanitaetsdienst`; Firmenkategorie: `sanitaetsdienst-brandschutz`.
- Alle 25 Gewerke und die 962 bisherigen Rollen-/Übersetzungsschlüssel bleiben erhalten; danach 964 Berufsoptionen und weiterhin 46 Firmenkategorien.
- Neue Jobrollen-IDs: `arzt-am-set`, `notfallsanitaeter`.
- Neue Profilwerte: `Arzt/Ärztin am Set`, `Notfallsanitäter/in`; Referenzen wie bisher `departmentId/encodeURIComponent(canonicalTitle)`.
- Neue Taxonomy-Rollenschlüssel: `r_f4b88b991a38` und `r_5b27b013e59d` im bestehenden Gewerk.
- Neue Leistungs-IDs `set-doctor`, `medical-consulting`; gespeichert werden wie bisher die kanonischen deutschen Leistungswerte. Alte Leistungswerte bleiben unverändert.
- Historischer Alias `Set-Arzt` bleibt beim bisherigen Set-Medic-Wert; `Paramedic` bleibt beim bisherigen Rettungssanitäter-Wert. Keine automatische Hochstufung von Bestandsprofilen. Die neue ärztliche Rolle hat deshalb die konfliktfreie Job-ID `arzt-am-set`.

Keine Migration, keine Bestandsänderung, kein zusätzlicher KI-Aufruf, keine Nachricht und keine native Installation. Native Quellen bleiben unverändert. APP Entwicklung erhält die geprüfte Website-Fassung separat; ein Browsernachweis ist keine Geräteabnahme.

## Prüfungen

- 259 gezielte Modell-/Katalog-/Formular-/Such-/API-Fälle bestanden. Nach der Sprachpräzisierung zusätzlich 165 betroffene Sprach-/Such-/Auswahlfälle bestanden; nach Erhalt des kanonischen Firmenlabels 48 Kategorie-/Leistungs-/Sprachfälle bestanden. Wiederholungen sind keine zusätzlichen unabhängigen Testfälle.
- 38 reale Komponenten-Browserkonfigurationen in Chromium/WebKit bestanden: alle 17 Sprachen bei 320px, Deutsch zusätzlich bei 393/1280px. Geprüft: Suchbegriffe, Auswahl/Abwahl, Erhalt alter Leistungen, neue Leistungen, getrennte Berufsoptionen, Hauptberuf, Tastatur, mindestens 44px Bedienziele der geprüften Knöpfe, kein horizontaler Seitenüberlauf. Sechs abschließende Chromium-/WebKit-Gegenproben bei 320/393/1280px auf dem finalen kanonischen Firmenlabel bestanden.
- 17 Sprachkataloge mit 12060 Schlüsseln geprüft; keine neuen ungeklärten Quelltexte. Designprüfung bestanden. Lint-Vergleich ohne neue Befunde gegenüber zehn bestehenden Meldungen in den betroffenen Dateien.
- Vollständiger lokaler Next-/TypeScript-Build bestanden (Exit 0, 99,27 s), 1597 gebundene Eingaben danach unverändert. Vorige Läufe wurden für Sprach-/Kompatibilitätskorrekturen beendet oder von der ausführenden Sitzung unterbrochen; sie gelten nicht als Buildabnahme. Der abschließende Build lief mit eigener Prozesssitzung vollständig durch. Ohne produktive Datenbankzugangsdaten protokolliert der lokale Build abgefangene Datenladehinweise auf statischen Projektseiten; das ist kein Live-Datenabgleich.

Die Browserprüfungen verwenden echte Komponenten mit React und dem unveränderten gemeinsamen CSS, aber einen synthetischen Formularrahmen und einen lokalen Übersetzungsadapter; keine vollständige Anmeldung oder Speicherung mit einem realen Mitglied. Echte angemeldete Speicherung, native Katalogdarstellung und physische Geräteprüfung bleiben separat.

Belegordner: `/srv/cinegenius/handoffs/20261202-medical-team/`.

Die erste Vergleichsrunde identifizierte sieben schon auf der unveränderten Basis fehlschlagende Alttests: sechs fehlende Logo-Modulzuordnungen im Suchtest und eine veraltete Profil-API-Testumgebung. Die Umgebungen werden um die realen aktuellen Module ergänzt; die Profilprüfung berücksichtigt die bereits veröffentlichte freiwillige Zusatztätigkeit. Dafür wird kein produktiver API-Code geändert. Ein durch die neue ärztliche Job-ID verursachter Namenskonflikt wurde vor Fertigstellung korrigiert; Alt-Aliasse bleiben erhalten.

## Veröffentlichungsbeleg

Nach Markus’ „stell live“ und „auch live stellen“ veröffentlicht: Runtime `1b74a5b8` / Deployment `dpl_9fG68FZCXdQJwGTyjQp5f6HUG3n5`, READY und beide .co-Adressen geprüft. Medical Team bei Crew und Firmen einschließlich **Set-Sanitäter/in / Set Medic**, getrenntem Arzt/Ärztin am Set und Notfallsanitäter/in; Firmenleistungen für Set-Sanitätsdienst, ärztlichen Dienst und medizinische Fachberatung. 17 Sprachkataloge, 22 Designfälle, gezielte Tests und vollständiger lokaler/gehosteter Next-/TypeScript-Bau bestanden. 20 anonyme Live-HTTP-Fälle und 24 Live-Browserfälle in Chromium/WebKit bei 393/1280px bestanden. 1597 Baueingaben und alle 25 Umgebungsmetadaten unverändert; keine Migration, Bestandsänderung oder native Installation. Echte angemeldete Speicherung und physische Geräteabnahme bleiben separat. Beleg: `/srv/cinegenius/handoffs/20261202-medical-team/production/receipt.safe.json`.

Die echten Live-Browserfälle prüfen die drei kanonischen Berufslinks einschließlich sichtbarer übersetzter Filterchips, Firmenansicht samt ausgelieferten Medical-Team-Sprachwerten und geschützte Einstiege zur Profil-/Firmenanlage. Sie erstellen keine Profile oder Firmen. Die ersten Prüfskriptläufe verwendeten eine unzutreffende erwartete Arzt-Anzeige beziehungsweise verglichen ein HTML-serialisiertes Ampersand ohne Dekodierung; nach Korrektur der Prüfscripte ist die vollständige Runde bestanden. Für WebKit wurde ausschließlich im Prüfprozess der vorhandene TLS-Modulpfad gesetzt. Keine Änderung am veröffentlichten Produkt dafür.

APP-Vertragsgegenprobe: `/srv/cinegenius/handoffs/20261202-medical-team/app-contract-readback.safe.json`. Native Darstellung/Installation bleibt ein gesonderter App-Auftrag.
