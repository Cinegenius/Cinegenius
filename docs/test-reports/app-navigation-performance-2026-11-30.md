# App-Projekte: Abruf und Kartendarstellung – Kandidat 30.11.2026

**Historischer Teil1-Beleg:** Der darauf aufbauende [Teil2-Kandidat](app-project-pages-2026-11-30.md) implementiert inzwischen den begrenzten Datenabruf und die geprüfte Rückkehr. Die unten beschriebenen offenen Implementierungspunkte beziehen sich auf Teil1; beide Teile bleiben unveröffentlicht und ohne Geräteabnahme.

Basis `5a241e83` (frisch geprüftes origin/main), eigener Branch `codex/app-navigation-performance-20261130`. Kein Livegang, keine Migration, keine nativen Quellen/Geräteaktionen, keine bezahlten Anbieteraufrufe. Der veröffentlichte Stand mit kompakten Filmografien/Dublettenprüfung bleibt erhalten.

## Implementierter Teil

`getBrowseProjects` sammelt Credits in geordneten Seiten bei höchstens drei gleichzeitigen100er-Projektbatches. Eindeutige Personen werden über Batch-/Seitengrenzen dedupliziert und danach in100er-Gruppen frisch auf öffentliche Sichtbarkeit und vorhandenen Anzeigenamen geprüft. Keine neue gemeinsame Zwischenspeicherung. Private Fremdeinträge, Ghost/private/members und namenlose Profile bleiben aus den öffentlichen Zählern; Serien zählen eine Person nur einmal. Datenbankfehler liefern keine teilweise erfolgreiche Übersicht; Fehler der Sichtbarkeitsabfrage bleiben wie bisher geschlossen.

Nur im App-Look zeigt die Ergebnisliste zunächst24 Karten und ergänzt per „Weitere anzeigen“ jeweils24. Suche, alle Facetten, Sortierung, Geopräferenz und explizite Seriengruppierung laufen weiter **vor** der Begrenzung auf dem gesamten Katalog. Die gewöhnliche Website behält ihre gesamte Ergebnisliste und bisheriges Prefetch-Verhalten. Native Projektkarten starten keine automatischen Link-Prefetches.

Der geladene Darstellungsumfang liegt mit Filter-/Sprach-/Konto-/Sitzungsschlüssel an der echten History. Back stellt ihn wieder her; veränderte Filter zeigen ihre vollständigen Treffer innerhalb eines neuen24er-Fensters, beim Wiederherstellen desselben Filters passt der gespeicherte Umfang wieder. Entfernte Treffer begrenzen den Umfang auf den neuen Bestand. Während ungeklärter Clerk-Auflösung mountet die App noch keinen Browser mit Gastdefaults über den gespeicherten Mitgliedereinstellungen. Kein neuer Tab- oder Ergebnis-Cache; ein echter neuer Tab-Eintrag beginnt bei24.

## Messungen mit identischen synthetischen Eingaben

| Umfang | Vorher DB-Reads | Nachher DB-Reads | Kritischer Abfragepfad vorher/nachher | Gleichzeitige Reads nachher | JSON-Projektion |
|---|---:|---:|---:|---:|---:|
|107 Projekte,214 Credits,12 unterschiedliche Benutzer|7|5|7 / 4|2|13.705 Bytes, identisch|
|107 Projekte,856 Credits,12 unterschiedliche Benutzer|16|8|16 / 7|2|13.705 Bytes, identisch|

Mit4ms synthetischer Verzögerung je Read:61,42→28,77ms bzw.161,97→86,02ms in diesem Lauf. Das sind kontrollierte Testwerte einschließlich Laufzeitrauschen, **keine echte Supabase-/Geräte- oder Live-Latenz**. Weitere Gegenproben:307 Projekte/2456 Credits sowie303 unterschiedliche Personen; maximal3 parallele Reads, vollständige Counts und jede Person einmal im Berechtigungsabruf.

Native DOM-Gegenprobe:107 Rohprojekte werden zu106 Gruppentreffern; vorher106, nachher24 gemountete Karten. Die Datenübertragung bleibt vollständig. Die Website/SSR-Projektion wird dadurch nicht kleiner. Keine behauptete neue API-/RSC-Paginierung oder gemessene Produktions-Byte-Ersparnis. APP Entwicklung hat separat anonyme Produktions-HTTP-Werte aufgezeichnet; diese sind kein Vorher/Nachher dieses unveröffentlichten Kandidaten.

## Prüfbelege

Belegordner `/srv/cinegenius/handoffs/20261130-app-navigation-performance-web/`:

- `query-comparison.json`, `performance-tests.log`: identische öffentliche Ergebnisse, Abfragezahl und begrenzte Parallelität; entzogenes Recht beim folgenden Abruf, leere Kataloge, Seiten >250, namenlose/externe Personen und Fehler.
- `final-focused.log`:86 bestandene Projekt-, Privacy-, Serien-, native Ergebnis-, Navigations-/History-/Bridge-Prüfungen.
- `final-authgate.log`:22 bestandene native Ergebnis-/Gatefälle;21 davon überlappen die vorherige Suite. Zusätzlicher Zwischenzustand mit bekannter Benutzer-ID und fehlender Sitzungskennung wird geschlossen gehalten, gewöhnliche Website bleibt öffentlich.
- `project-localization-focused.log`:10 bestandene gezielte Projektfälle einschließlich Eintrag107 und Serie/Jahr außerhalb des ersten Fensters.
- Der historische gemischte Jobs/Projekte-Prüfer hat31 bereits bestehende Jobs-Fehler (u.a. fehlende aktuelle Places-Mocks). Exakte ursprüngliche Test-/ProjectsContent-Fassung separat gegengeprüft:60 Fälle,29bestanden/31fehlgeschlagen; erste Kandidatenfassung61Fälle,30bestanden/31fehlgeschlagen. Keine unbelegte Gesamtsuite-Abnahme; Jobs-Produktcode unverändert. Die gezielten Projektprüfungen sind grün.
- `browser/results.json` / `browser/final-check.log`:38 bestandene Browser-Szenarien. `browser/`: kontrollierter Komponentenprüfstand mit tatsächlichen `ProjectsContent`, Ergebnisrenderern/CSS, `useViewState` und `NavigationRestoration`; Router/Clerk/Daten/Toolbar-Zulieferung synthetisch. Browserplugin war nicht vorhanden, vorhandenes Playwright verwendet. Chromium und WebKit,17Sprachen,393px; zusätzliche Website-Gegenprobe1280px. Keine echte Next-Navigation, vollständige AppChrome- oder physische Geräteabnahme daraus ableiten. Screenshots zeigen synthetische Bedienelemente und sind keine neue Designfreigabe.
- Browserfälle:24/48/72Karten; vollständigeZähler; letzterTitel, benannteletzteFolge, letztesJahr/Regie; Listen-/Rasterwechsel; Detail→echtesBrowserBack mit72Karten/Scroll; Same-Target-Work-Cover ohneRemount; neueTabnavigation; Sprache,Konto,Sitzung; entfernteErgebnisse. VerzögerteAuthauflösung2,8s sowie bekannteBenutzer-ID/nochfehlendeSitzungskennung undScroll3500px jenseitsderersten24 werden in beidenEngines getrennt geprüft.
- `lint.log`, `design.log`, `build.log`/`build-result.json`: gezieltes ESLint, gemeinsame verpflichtende Designchecks,17Sprachkataloge und vollständiger Next-/TypeScript-Build. FinalerBuild: Exit0 nach171,64s,1092 Runtimeeingaben nach Abschluss unverändert gehasht (`runtime-verification.json`). Der lokale Build hatte keine produktiven Supabase-Umgebungswerte; entsprechende statische Vorabrufwarnungen sind keine Live-Abnahme. `initial-build*` und `before-session-gate-build*` dokumentieren nur erfolgreiche Zwischenbauten.

## Nicht abgeschlossen

Das Gesamtziel „vorher besuchte Bereiche sofort wiederverwenden und Daten nur bedarfsweise laden“ ist noch offen. Es gibt keinen neuen paginierten Datenendpunkt und keine gehaltenen Bereichskomponenten. News hat bereits serverseitige Seiten, Smart/Shots eigene konto-/rechtegebundene Lesewege; diese wurden vergleichend gelesen, nicht verändert. Native17 hält eine aktuelle Community-WKWebView; Same-Target-Work-Return und Wechsel nach zwischenzeitlicher anderer Community-Seite sind unterschiedliche Fälle. Kein belegter nativer Neubaufehler und kein neuer Native-Fix.

Der [konkrete Folgeentwurf](../app-projects-pagination-resume-contract-20261130.md) benennt RPC/API, vollständige Facetten, Serien-/Sortiersemantik, signierte Cursor, fehlende Projektionsrevision/Trigger, Normalisierungs-/Kollationsabhängigkeiten und Wiederaufruf/Invalidierung. Kein globales staleTimes; keine Freigabe alter privater Daten durch TTL. SQL/API/Retention-Implementierung und reale Geräte-Gegenprobe bleiben Folgearbeit im App-Auftrag.
