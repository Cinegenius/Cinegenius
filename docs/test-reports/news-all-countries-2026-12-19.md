# Länderübergreifende allgemeine News · 19. Dezember 2026

Markus verlangt, dass allgemeine Meldungen wie Technik-News in allen Ländern erscheinen und nicht ausschließlich unter „Neutral“. Länderneutrale Beiträge der Art `news` werden deshalb zusätzlich zu den regionalen Meldungen angezeigt. Beiträge mit einer tatsächlichen Länderzuordnung bleiben regional. Workshops und Veranstaltungen ohne Länderzuordnung werden nicht als internationale Termine behandelt. Es erfolgt keine Änderung gespeicherter Beiträge, Orte, Freigaben oder Organisationen.

Eine gemeinsame Prüfung gilt im Entdeckungsindex, vor Zählung/Seiteneinteilung und nach dem Laden der aktuellen Beiträge. Startseitenvorschauen einschließlich bebilderter Auswahl verwenden dieselbe Regel. Die Länderwahl bietet bei vorhandenen neutralen News alle unterstützten Länder an – auch ohne lokalen Verlag. Das gilt für die gemeinsamen Website-/App-Filter; die Organisationen behalten ihren getrennten Ortsfilter. „Neutral“ bleibt als gezielte Auswahl verfügbar. Suche, Themen, Beitragsart und bestehende Freigabeprüfungen bleiben erhalten.

## Nachweise

- 83 Fachfälle bestanden; anschließend 25 Filterfälle inklusive eines zusätzlichen Falls bestanden (24 davon überlappen: insgesamt 84 unterschiedliche Fälle). Enthalten sind reale lokale PostgreSQL-Fälle für gemischte regionale/globale Ergebnisse, Suche, Moderationsrücknahme und stabile Seitengrenzen.
- Alle Länderkennungen im gemeinsamen Katalog gegen neutrale News, lokale News und Workshops geprüft.
- Lesender Abruf des aktuellen öffentlichen Bestands mit den tatsächlichen geänderten Abfragefunktionen: 138 Beiträge, neun neutrale Technik-News. Unter DE/KE/TZ/JP/US jeweils neun Techniktreffer und sechs bebilderte Startseitenvorschauen. Vorherige strikte Länderregel liefert in diesen Fällen null. Keine Live-Testdaten angelegt.
- ESLint und 22 Designprüfungen bestanden. 19 Sprachkataloge geprüft, keine neuen Texte/Sprachschlüssel.
- Vollständiger integrierter Next-/TypeScript-Bau Exit 0 in 238,460 Sekunden; 4217 unveränderte Eingaben. APP-Produkt 74ba5c66 und Dokumentationsfolge ada4f0b0 erhalten.
- Zwei tatsächliche lokale Chromium-Abläufe (320px Deutsch und 1280px Englisch): DE → JP → KE mit denselben neun Technikartikeln, Thema erhalten, Zurück nach JP, Startseite mit Kenia und vier Technikvorschauen. Kein horizontaler Überlauf oder Produktfehler; je zwei bekannte lokale Clerk-400-Ressourcenmeldungen separat protokolliert.
- Unabhängige lesende Gegenprüfung durch AGENT TECHNIK: keine Regression gefunden, eigener gezielter Lauf mit 84 bestandenen Fällen.
- 19 Kataloge mit 14.171 Schlüsseln nach APP-Integration bestanden. PostHog vor Veröffentlichung erneut geprüft: fehlendes error_tracking:read, keine neue Erfassung.
- APP gab den Slot nach seinem belegten Abschluss frei. Anschließender geschützter Produktionsbau auf sauberem main=origin/main Exit0/140,532s,4218 unveränderte Eingaben und44 unveränderte Umgebungsmetadaten. Runtime28ecedf6,Deploymentdpl_Ha5mXqkMRfEotBacCem2J4YigG5p,READY2026-12-19T20:48:56.029Z.
- Acht tatsächliche öffentliche HTTP-Prüfungen auf beiden.co-Einstiegen: DE/KE/JP liefern dieselben neun Technikmeldungen; Startseite mit Kenia/Technik liefert vier Vorschauen.
- Tatsächlicher Live-Chromium-Ablauf bei320px Deutsch: Länderwechsel,Thema,Zurück undHome bestanden;nullSeiten-/Konsolenfehler.
- Runtimefehlerfenster20:48:56.029–20:49:20.650UTC ohneRecords;keinDauerbeweis. PostHog nachVeröffentlichung weiterhin ohneerror_tracking:read. .de ausschließlichAnbietermetadaten.
- Abschließende Dokumentationsfolge ohne zweiten Deploy. Produktionsbeleg: `/srv/cinegenius/handoffs/20261219-news-all-countries/production/receipt.safe.json`.

Belege: `/srv/cinegenius/handoffs/20261219-news-all-countries/`. Quellencommit `23127690` auf `a8e7e1bb`; APP-Korrektur und Abschlussdokumentation vollständig integriert. Echte Anmeldung und physische Safari-/iPhone-Prüfung bleiben separat. Täglicher Prüfagent bleibt deaktiviert.
