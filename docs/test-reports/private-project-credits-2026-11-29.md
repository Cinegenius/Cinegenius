# Private Projektmitwirkungen und administrative Projektrechte

Status: Am 29.11.2026 nach Markus’ „stell live“ veröffentlicht. Runtime `50e913fd68f2e36596f89b8d42009cc9859d154f`, Vercel `dpl_B1brYCGUufTicfYXcxz9f4hBJqk5` READY; `www.cinegenius.co` und `cinegenius.co` zeigen nachweislich auf diese Fassung. Ausgangspunkt: `b83953905233239c0dfedab163284dd6d48025e9` (`origin/main`, vor dem sauberen Fast-forward erneut abgeglichen). Beide gezielten Migrationen sind angewandt. Keine native Quelldatei, Floor-Scanner-Fassung oder Geräteinstallation geändert.

## Betreiberentscheidung

Tobi darf beim Anlegen eines Projekts Martin Maier als Mitwirkenden notieren. Ohne Martins eigenes Profil und seine Bestätigung bleibt dieser Eintrag privat. Nach Martins Profilerstellung wird anhand seines gespeicherten Namens eine mögliche Mitarbeit angeboten. „Ja, das war ich“ übernimmt genau diese Mitarbeit; „Nein“ verwirft den Vorschlag für dieses Konto; „Später“ verändert keine gespeicherte Zuordnung. Keine automatische Zuordnung aller gleichnamigen Personen oder Projekte, keine Einladung oder E-Mail.

Die Bestätigung ist eine authentifizierte Selbstauskunft, kein unabhängiger Identitätsnachweis oder Verifizierungsabzeichen. Normalisierter exakter Name (Groß-/Kleinschreibung und Leerraum) liefert nur Vorschläge. Unterschiedliche Schreibweisen werden nicht geraten. Gleichnamige Konten können dieselben noch offenen Vorschläge sehen; der erste ausdrücklich bestätigte Eintrag wird atomar gebunden. Falsche Selbstauskünfte bleiben über die bestehende Admin-Credit-Verwaltung korrigierbar. Die eigene Mitarbeit lässt sich weiterhin entfernen oder bearbeiten.

Wer ein Projekt veröffentlicht, erhält dadurch keine Projektadministration. Nur konfigurierte CineGenius-Admins ändern oder löschen veröffentlichte Projektdaten. Private neue Entwürfe bleiben durch ihre Autoren bearbeitbar und veröffentlichbar. Gemeinsame Projekte und fremde Mitwirkungen bleiben nach Kontolöschung des Erstellers erhalten. Diese Regel betrifft den gemeinsamen Projektkatalog; Work-Teamrollen sind kein Teil dieser Änderung.

## Umsetzung und Grenzen

- Öffentliche Crewlisten, Metadaten, Detail-API und Projektzähler geben unbestätigte oder nicht sichtbare Identitäten weder als Namen noch als „Unbekannt“ oder leere Rollenreihen aus. Profil- und Blockregeln gelten weiter. Verwaiste Credits ohne Personenprofil zählen nicht als sichtbare Crew.
- Alte öffentliche `/person/[slug]`-Seiten liefern 404 ohne Identitätsabfrage und mit `noindex`. Die alte pauschale Übernahme per Slug ist geschlossen. Personeneinträge gelangen auch nicht mehr über die Übersetzungsfunktion an einen KI-Anbieter.
- Bestehende private Namenssuche/-details sind authentifiziert und auf den Eintragenden begrenzt. Neue interne Slugs sind zufällig, auch für nichtlateinische Namen. Die administrative Einsicht bleibt erhalten.
- `/api/project-credit-suggestions` liest ausschließlich Vorschläge zum serverseitig ermittelten Konto. Antworten sind privat/nicht cachebar, POST prüft Herkunft, Rate-Limit und Eingaben. Kein frei übergebener Suchname oder Zielnutzer.
- Die neue Datenbankfunktion prüft Konto, aktuellen Profilnamen, Projekt, Projektfassung und Rolle nochmals unter Sperren. Sie bindet genau einen Credit, nie den gesamten externen Datensatz. Doppelte Bestätigung ist idempotent; konkurrierende Übernahme, eigene bereits vorhandene Credits und veränderte Daten werden abgefangen. Private Notizen im Rollenanhang sind kein Vorschlagstext.
- Rückfrage direkt auf dem Abschlussbildschirm der Profilerstellung und später unter Mein Bereich. Kein zusätzlicher Pflichtschritt. Kontowechsel entfernt die Ansicht und bricht ausstehende Browseranfragen ab. Keine Hintergrundabfragen in Schleifen.
- Projektbearbeitung, Löschung und Festivaländerung sind serverseitig auf Admins begrenzt. Auch ältere Entwürfe des ursprünglichen Erstellers können das nicht umgehen; sie bleiben privat lesbar und als Entwurf verwerfbar. „Meine Projekte“ vereinigt selbst angelegte Projekte mit bestätigten eigenen Mitwirkungen, ohne daraus Änderungsrechte abzuleiten. Veröffentlichen eines neuen eigenen Projekts bleibt möglich.
- Administrative Projektänderung und -löschung benötigen eine Begründung und eine passende Fassung. Die Transaktion prüft den privaten Auditbeleg und führt Erfolgseintrag und Inhaltsänderung gemeinsam aus. Ein Fehler bei abhängigen Löschungen rollt alles zurück. Administrative Bearbeitung fügt den Admin nicht als Mitwirkenden hinzu und erzeugt keine Kopien alter Crewlisten.
- Unveränderte Bilder behalten ihre bisherigen Rechteangaben. Neue administrativ bestätigte Medien speichern den tatsächlichen Bestätiger und einen projektgebundenen Auditbeleg (Rechteformat v2); die ursprüngliche Urheberschaft des Projekts wird dafür nicht umgeschrieben. Normale Neuveröffentlichungen können dieses Format nicht selbst setzen. Browserprojektion und Medienfreigabe prüfen dieselbe Bindung.
- Kontolöschung entfernt ausschließlich die eigenen Projektcredits, Antworten und Entwürfe; der Projektkatalog und Einträge anderer Personen werden nicht mitgelöscht. Der vorhandene allgemeine Kontolöschablauf wurde nicht vollständig neu entworfen.
- Alle neuen Texte sind in den 17 vorhandenen Sprachkatalogen enthalten.

## Prüfungen

Ausführbare Datenbanktests in `lib/private-project-credits.test.mjs` wenden beide neuen Migrationen auf eine isolierte PGlite-Datenbank an. API- und Berechtigungsprüfungen stehen in `lib/project-credit-privacy-routes.test.mjs`; bestehende Projekt-, Rechte-, Sichtbarkeits- und Übersetzungstests werden mitgeprüft.

Sechs Browserfälle: Chromium und WebKit jeweils 320, 393 und 1280 px, tatsächliche neue React-Komponente und Crewkomponente mit echten Styles; ausschließlich synthetische Konten und API-Antworten. Geprüft: Ja/Nein/Später, kein Schreiben bei Später, gespeicherte Bestätigung, sichtbarer Konflikthinweis, Kontowechsel während langsamer Antwort, keine unbekannten/geheimen Crewzeilen, kein horizontaler Überlauf und mindestens 44 px hohe Tasten. Zusätzlich bestanden 17 WebKit-Sprachfälle bei 320 px mit allen tatsächlichen Sprachkatalogen: passende Beschriftungen, kein horizontaler Überlauf, mindestens 44×44 px große Antwortknöpfe. Browser-Plugin nicht verfügbar; vorhandenes lokales Playwright genutzt. Die erwarteten HTTP-409-Konsolenmeldungen kommen aus der absichtlichen Konfliktgegenprobe; keine JavaScript-Laufzeitfehler. Linux-Browser mit lokalen Ersatzschriften, keine identische iPhone-Schriftdarstellung zugesichert.

Abschließende Ergebnisse:

- Breite Projektsuite: 103/103 bestanden. Nach den letzten Ergänzungen für „Meine Projekte“, lesbare Altentwürfe und leere historische Projektfassungen: 23/23 gezielte API-/Datenbankfälle bestanden; überlappende Fälle nicht als zusätzliche unabhängige Tests zählen.
- Vollständiger finaler `npm run build` mit Exit 0, einschließlich TypeScript und 17 Sprachkatalogen mit 11804 Schlüsseln, 0 neuen ungeklärten Textliteralen. Alle 2175 vor dem Build erfassten Quelldateien waren danach bytegleich; nur diese Prüfdokumentation wurde anschließend ergänzt.
- Gemeinsame Designprüfung einschließlich 22 Geometrie-/Regressionsfällen bestanden. ESLint: 0 Fehler; zwei unveränderte bestehende `uiText`-Abhängigkeitswarnungen im Profilassistenten.
- Der isolierte Build hat keine Produktions-Datenbankkonfiguration. Die protokollierten fehlenden Supabase-Werte begrenzen die statischen Datenabfragen; der erfolgreiche Build belegt keine Live-Datenabfrage. Kein lokal vorgebautes Produktionsdeployment.

Dauerhafte Prüfbelege einschließlich Logs, Browserfällen, Screenshots und Quellen-Hashes: `/srv/cinegenius/handoffs/20261129-private-project-credits/`. Der zusätzliche Admin-Altentwurf wurde per API/TypeScript geprüft, nicht als eigener vollständiger Browserablauf.

Die obigen Kandidatenprüfungen sind keine Prüfung echter Produktionskonten und keine iPhone-/Android-Geräteabnahme. Die nachfolgend getrennt belegte Veröffentlichung bestätigt das Produktionsschema und anonyme Livefälle.

## Tatsächliche Veröffentlichung · 29.11.2026

- Zielidentität, sauberer `main == origin/main`, Git-Identität und aktuelle Produktionsfunktionen vorab geprüft. Veröffentlichung ausschließlich über `npm run deploy:production`; vollständiger Vercel-Build mit TypeScript, 17 Sprachkatalogen und den verpflichtenden 22 Designprüfungen erfolgreich. Kein lokal vorgebautes Deployment. Der Build protokollierte einmal `Recommendations unavailable` beim statischen Startseitenlauf; der anschließende Startseitenabruf lieferte HTTP 200, daraus folgt keine gesonderte Abnahme der Empfehlungsdaten.
- Das bestehende Produktionsschema besitzt kein `supabase_migrations.schema_migrations`. Keine Registereinträge erfunden und kein pauschales `db push`: die beiden konkreten Migrationen wurden nach exaktem Funktionsabgleich in einer begrenzten, gesperrten Transaktion angewandt. Der externe Operationsbeleg hält die Quell- und Nutzlasthashes sowie das bestätigte COMMIT fest.
- Vorher-/Nachher-Fingerprints der vorhandenen Datensätze sind innerhalb derselben Transaktion identisch: 107 Projekte, 156 Credits, 156 Entwürfe, 24 private Personeneinträge, 0 Festivalzeilen. Keine echten Namen, Zustimmungen, Credits oder Projekte umgeschrieben bzw. gelöscht. Neue Antworttabelle zunächst leer.
- Nachprüfung: sechs Funktionskörper exakt zum Kandidaten, acht betroffene Tabellen mit RLS/serverseitigem Zugriff, keine Ausführungsrechte der neuen Funktionen für `anon`/`authenticated`. Der echte Serverzugang liefert für ein synthetisches, nicht existentes Konto eine leere Vorschlagsliste (HTTP 200); kein Produktionskonto dafür angenommen.
- Um 23:25 Uhr Europe/Berlin 15/15 anonyme Liveprüfungen bestanden: Startseite/Katalog, zwei Projektseiten und deren APIs mit exakt erwarteten sichtbaren Credits, sieben geschützte Lese-/Schreibzugriffe, alter Personenlink und geschlossene Sammelübernahme. Insgesamt 14 externe Credits der beiden Projekte nicht öffentlich ausgegeben. Keine Nutzerdaten durch diese Prüfungen geschrieben.
- Prüfskript korrigiert, nicht Produktverhalten: `Unbekannt` steht weiterhin als allgemeiner Text im unsichtbaren Übersetzungskatalog; geprüft wird der sichtbare Seiteninhalt plus vorhandene öffentliche Credit-IDs. Die bestehenden Clerk-Wachen für Projekt-PATCH/DELETE liefern eine gestreamte Nicht-gefunden-Seite mit HTTP 200. Nachgewiesen sind `signed-out`, `protect-rewrite` und `X-Matched-Path: /_not-found`; dies ist eine Sperre vor dem Handler, kein erfolgreicher Schreibzugriff. Die anfänglichen vier Prüfabweichungen bleiben im Originalbeleg erhalten.
- Deploymentbezogene Fehler-/HTTP-5xx-Abfragen bis 23:25:51 Europe/Berlin lieferten jeweils 0 Einträge ohne ausgelassene Intervalle; nur die kurze Veröffentlichungs-/Prüfphase, keine Aussage über zukünftige oder andere Deployments.

Dauerhafter Veröffentlichungsbeleg: `/srv/cinegenius/handoffs/20261129-private-project-credits/production-50e913fd/receipt.json`. Die Dokumentationsnachführung ist ein eigener Commit und keine weitere Runtime-Veröffentlichung.

Offen bleibt der echte angemeldete Ablauf mit zwei ausdrücklich freigegebenen Konten (Vorschlag bestätigen und Adminänderung); dafür wurden keine fremden Sitzungen genutzt oder Beteiligungen probeweise übernommen. Lokale Transaktions-/Berechtigungsprüfungen und anonyme Livekontrollen ersetzen diese Abnahme nicht. Ebenso kein echter Kontolöschversuch und keine neue Geräteinstallation.

## Veröffentlichungsfolge und verbleibende Abnahme

Nach Markus’ ausdrücklicher Freigabe und frischem Hauptstandsabgleich:

1. Produktions-Migrationsregister und aktuelle Definition von `publish_project_draft` gegen den Ausgangsstand prüfen. Keine pauschale Übernahme aller im Ordner vorhandenen Migrationen.
2. Gezielt `20261129215007_private_project_credits.sql` und danach `20261129215009_admin_project_management.sql` anwenden. Die zweite Migration ersetzt die bisherige Fünf-Parameter-Publikationsfunktion durch eine kompatibel aufrufbare Signatur mit zusätzlichem optionalem Auditbeleg. Neue Projekte bleiben auch für den alten Serveraufruf publizierbar; alte Bearbeitungsversuche veröffentlichter Projekte werden geschlossen abgewiesen.
3. Privilegien und Signaturen nachlesen: private Tabelle/Antworten/RPCs nicht für `anon`/`authenticated`, Ausführung nur durch den Server. Bestehende Projekte und Credits werden durch die Migration nicht umgeschrieben oder gelöscht.
4. Geprüften Commit auf sauberem `main` identisch zu `origin/main` ausschließlich über den geschützten Veröffentlichungsweg veröffentlichen. Keine alte Appfassung, kein direktes Ad-hoc-Deployment.
5. Öffentliche Sperr-/Listenfälle sind geprüft. Ein ausdrücklich freigegebener eigener Kontoablauf bleibt separat offen. Keine fremden Credits probeweise übernehmen und keine fremden Konten löschen.

Nicht auf eine alte Fassung zurückrollen, die unbestätigte Namen wieder veröffentlicht oder die alte pauschale Slug-Übernahme öffnet. Bei unerwarteten Problemen bleibt die private Zuordnung geschlossen, bis Ursache und Korrektur geprüft sind.
