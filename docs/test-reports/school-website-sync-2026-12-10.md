# Schulwebsite-Anbindung · 10. Dezember 2026

## Auftrag und Zustand

Markus beauftragt die selbst bedienbare Verbindung bereits hinterlegter Schulwebsites mit dem jeweiligen CineGenius-Profil, aktuelle Seminare und Termine, möglichst sofortige Änderungen und geringe KI-Kosten. Livegang erneut ausdrücklich im WEB-Thread beauftragt (Nachricht `01a2606b-ef6b-7932-b75e-80c36696022a`, Turn `01a2603d-394c-7f70-adde-60da68093238`). Am 10. Dezember um 15:32:35 UTC nach kontrollierter Datenbankanwendung als Runtime `e69b7c69` veröffentlicht und öffentlich nachgeprüft. Die APEX-Erklärung hat Markus selbst versendet. Keine zweite Nachricht senden.

## Verhalten

- Unter `/organization-dashboard` und `/schools/manage` kann der aktuelle Organisationsinhaber oder aktive Organisationsadmin eine HTTPS-Seminar-/Kalenderseite derselben hinterlegten Website wählen. Vorschau, ausdrückliche Zustimmung und erneute Serverprüfung gehen der Aktivierung voraus. Nur administrativ freigegebene Organisationen können aktivieren.
- Quellen sind strukturierte Event-/Kursdaten, einfache iCalendar-Dateien und klar beschriftete Seminarabschnitte. Der öffentliche APEX-Abruf erkannte 13 Angebote; zusammengehörige mehrteilige Lehrgänge bleiben ein Angebot. Startangaben werden nicht zu erfundenen Enddaten. Bekannte abgelaufene Daten werden ausgefiltert.
- Keine KI-Aufrufe und keine Modellkosten. Normaler Abgleich alle zwei Minuten, begrenzte parallele Arbeit und Ausfallrückstellung. Optional meldet ein WordPress-Plugin veröffentlichte Änderungen unmittelbar an einen signierten Endpunkt; dessen Bestätigung bedeutet Annahme, nicht bereits fertige Synchronisierung.
- Die Angebote stehen als eigene Karten unter dem öffentlichen Organisations-/Schulprofil. Anmeldung erfolgt über die Originalwebsite. Manuell geschriebene Beiträge bleiben separat und unverändert.
- Pausieren verbirgt importierte Angebote. Entfernen löscht Verbindung, importierten Cache und Schlüsselhash. Organisationslöschung entfernt den Cache über den bestehenden Elternbezug. Bestehende APEX- oder andere Kundenverbindungen werden nicht automatisch aktiviert.

## Daten und Schutz

Migration `20261210142002_organization_website_sync.sql`, SHA256 `2aafd286e476f068b8bd4de776039019ed33cd6aa998bd66bfbf37242f4d1982`: eine organisationseigene Tabelle und drei ausschließlich serverseitig ausführbare Funktionen (configure/claim/finish). RLS aktiv, keine direkten Rechte für anonyme oder angemeldete Datenbankclients; keine kopierten Kontokontakte, privaten Website-Zugänge oder Uploads. Besitzer-/Mitgliedsrechte, aktuelle Website, Moderationszustand, Revision und begrenzte Lease werden erneut geprüft. Veraltete Abrufe können eine pausierte, entfernte oder erneut eingerichtete Quelle nicht reaktivieren.

Abrufe prüfen Host, DNS und öffentliche Zieladresse, binden DNS an die tatsächliche TLS-Verbindung, begrenzen gleichnamige Weiterleitungen, Typ, Größe und Dauer. HTML bleibt reiner Text. Webhookschlüssel wird nur einmal angezeigt, in CineGenius nur als Hash gespeichert; das WordPress-Plugin speichert den ausdrücklich eingerichteten Schlüssel als private Option. Keine Zugangsdaten oder Cookies an Schulwebsites.

Der bestehende Proxy lässt nur den exakten GET-Cronpfad zur eigenen Geheimnisprüfung durch. Der Schul-Webhook liegt im vorhandenen, unabhängig abgesicherten Webhookbereich; kein öffentlicher Organisationsschreibpfad. Cron läuft ausschließlich in Produktion.

## Prüfungen

- 74 abschließende Fachfälle bestanden: 12 Extraktions-/Abruffälle, 10 tatsächliche API-/Cronfälle, 11 echte lokale PGlite-Migrations-/Rechtefälle sowie 41 bestehende/ergänzte Proxyfälle. Keine Addition früherer überlappender Durchläufe.
- 19 tatsächliche Chromium-Komponentenkonfigurationen über 17 Sprachen, deutsche Breiten 320/393/1280, echte Produktkomponenten/CSS mit kontrollierten API-Antworten. Vorschau, Zustimmung, Verbindung, Token, Pause, Wiederaufnahme, Fehler/Wiederholen, Entfernung und Organisationswechsel. Screenshots bei 393/1280 visuell nachgelesen, kein Überlauf.
- PHP 8.3: Plugin-Syntax und 33 Assertions je 17 Sprachkonfigurationen mit ausdrücklich simulierten WordPress-Funktionen; nach der Pfadkorrektur deutsche Gegenprobe erneut bestanden. ZIP reproduzierbar aus dem enthaltenen PHP und Sprachquellen erstellt. Keine Installation in APEX-WordPress behauptet.
- 22 gemeinsame Designfälle, ESLint, 17 vollständige Kataloge mit 13.299 Schlüsseln und null neuen ungeprüften Quelltext-Literalen bestanden.
- Vollständiger finaler lokaler Next-/TypeScript-Bau: Exit 0, 234,848 Sekunden, 3633 unveränderte Eingaben. Vorheriger erfolgreicher Bau vor der Routingkorrektur separat erhalten, ersetzt die abschließende Prüfung nicht.

Erste fehlende Cron-Weiterleitung durch echte negative Probe reproduziert und korrigiert. Frühere UTF-8-Testharnessfehler und eine falsche Erwartung zum bestehenden CSRF-Status wurden ausschließlich im Test korrigiert; Originalprotokolle erhalten. Erfolgreicher lokaler Bau ohne produktive Datenbankumgebung ist keine Prüfung echter Kontositzungen.

## Grenzen und Veröffentlichung

Nicht jede beliebige Website ist auslesbar. Wiederholungsregeln und benannte iCalendar-Zeitzonen sind in dieser Fassung nicht unterstützt; unbekannte Formate melden einen verständlichen Fehler. Bei Quellfehler bleibt der zuletzt bestätigte Cache erhalten, bekannte abgelaufene Termine werden ausgeblendet. Eine HTML-Seite ohne weiterhin erkennbaren Seminarabschnitt wird nicht automatisch als leere gültige Liste gewertet. Keine Garantie für sekundengenaue Aktualisierung, beliebig viele Quellen oder vollständige Terminerkennung.

Gehostete Migration nach dem getrennten Work-Datenbankpaket und der Folgennummernfolge mit frischer Schema-/Wiederherstellungsbindung tatsächlich angewendet. Produktionscode aus sauberem aktuellem main/origin/main über den geschützten regulären Vollbau veröffentlicht. Bestehende Rechte, Daten, Aufbewahrung und Abschlussflags erhalten. Reale angemeldete Schulbedienung, WebKit, native/physische Geräte und WordPress-Installation bleiben getrennte Prüfgrenzen. PostHog-Fehlerzugriff weiterhin nicht verfügbar (`error_tracking:read`); keine neue Erfassung, täglicher Prüfagent aus.

Belege: `/srv/cinegenius/handoffs/20261210-school-website-sync/`, mit unveränderten ursprünglichen Fehlversuchen, lokalen Browserbildern, öffentlichem APEX-Quellsnapshot und privaten getrennten Empfänger-/Versandinformationen.

## Tatsächlicher Produktionsabschluss

Runtime `e69b7c6996767fd60ffbcb6cb8d92cedf9201667`, Deployment `dpl_BAHExF1aM2BwicgFygxcFqw9WoaE`, vollständiger gehosteter Next-/TypeScript-Bau Exit 0/198,978 Sekunden; 3634 Releaseeingaben und 44 Umgebungsmetadaten unverändert. Geschützter erster Vorlauf stoppte vor dem Deployment wegen einer falschen Feldannahme im externen Abschlusshelfer; ausschließlich dessen Zuordnung auf die bereits vollständige Migrationsmap berichtigt. Genau ein tatsächlich gestarteter Schul-Website-Deploy.

Schulmigration: tatsächliche Rollbackprobe mit vollständiger Acht-Bereiche-Nachlese, anschließend genau ein COMMIT (HTTP 201/10,727 Sekunden), alle 14 Nachprüfungen bestanden. Alle 182 alten Tabellenbestände erhalten, neue Verbindungstabelle leer; aktuelle Restorebindung separat nachgelesen, alle sieben neuen Folgen-/Schul-RPCs lesend erreichbar. 51 Datenbankbelege einschließlich der vorangegangenen Folgenmigration im Produktionsabschluss gehasht. Keine Kundenverbindung eingerichtet, kein erneuter Versuch nach COMMIT.

26 lesende HTTP-Fälle auf beiden .co-Einstiegen und vier tatsächliche anonyme Chromium-Konfigurationen bei 393/1280 Pixeln bestanden. Suche APEX, Profilüberschrift, echter Rückweg mit erhaltener Suche, geschützte Verwaltung, kein horizontaler Überlauf und keine Seitenfehler/Schreibaufrufe. Screenshots visuell geprüft. Der erste HTTP-Aufbau erwartete fälschlich APEX-Inhalt am alten Organisationspfad: dessen Streaming-308-Marker verweist korrekt auf `/schools/apex-riggingschule`, separat mit Inhalt geprüft. Zweiter Aufbau erwartete einen anonymen ZIP-Download: dieser bleibt korrekt durch Anmeldung geschützt, Weiterleitung samt Rücksprungziel geprüft. Originalfehler und ursprüngliche Skripte bleiben erhalten; keine Produktkorrektur oder zweite Veröffentlichung. Authentifizierter ZIP-Download und WordPress-Installation bleiben ungeprüft; exakt gebundenes ZIP im Release 9109 Bytes, SHA256 `3770a50d13a4dabe193ecd9eaa9f6c7b54c44e829b510e09a48fe4f91055ef22`.

Regulärer `vercel-cron/1.0`-Aufruf von `/api/cron/school-websites` um 15:34:38.114 UTC mit HTTP 200 bestätigt. Drei absichtliche anonyme Prüferabrufe korrekt HTTP 401. Der ursprüngliche gemischte `allObservedSuccessful:false`-Beleg bleibt unverändert; `scheduled-sync-classified.safe.json` trennt die erwarteten Gruppen. Kein Reviewer-Start des Cronjobs und kein echter Kundenimport, da noch keine Verbindung aktiv. Kurzes Runtime-Fehlerfenster 15:32:35–15:35:32 UTC ohne Treffer, kein dauerhafter oder angemeldeter Erfolgsnachweis. .de ausschließlich Provider-Metadatum.

Abschluss: `/srv/cinegenius/handoffs/20261210-school-website-sync/production/receipt.safe.json`, SHA256 `ffff0fc559f6aa1a70b39e91dad3d05f816c1352266408f76cc69b6cb7be4a72`. Folgender Statuscommit enthält nur Dokumentation, keine weitere Veröffentlichung.
