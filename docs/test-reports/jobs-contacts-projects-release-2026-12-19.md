# Jobs, Kontakte und öffentliche Produktionsphasen · Veröffentlichung 19. Dezember 2026

Nach dem ausdrücklichen, von APP weitergegebenen Liveauftrag gemeinsam veröffentlicht. Abschließende Runtime `5c08b196001b72f4eb965d6c1f32e357a3cbfbd7`, Deployment `dpl_F5gMyqLXU9qBa86NADzD72sW1ZPM`, READY am 19. Dezember 2026 um 12:48:16.789 UTC. Beide .co-Einstiege geprüft; .de ist ausschließlich Anbieter-Aliasmetadatum. Die Funktionen sind live, eine gesonderte Browser-Lademeldung auf `/jobs` bleibt offen. Keine pauschale fehlerfreie Gesamtabnahme.

## Ergebnis

Jobs verlangen beim Bearbeiten/Einreichen „Anzeige sichtbar bis“, einschließlich gespeicherter Zeitzone. Nach dem inklusiven Tagesende sind sie öffentlich ausgeblendet; im eigenen Bereich bleiben sie zum Verlängern erhalten. Verlängerungen durchlaufen die bestehende Moderation. Private unvollständige Entwürfe und unveränderte undatierte Altjobs bleiben erhalten; keine automatische Änderung vorhandener Kundeneinträge, keine Löschung von Bewerbungen und keine neue Mail. Bestehende Cache-/Neuladegrenzen gelten weiterhin.

Im Website-Nachrichtenkopf führen „Homies“ und „Kollegen“ direkt zur vorhandenen privaten Kontaktliste und deren Favoriten. Suche, Nachrichten, kontogebundene Rechte, Entwurfsschutz und tatsächliches Zurück bleiben erhalten; native Kopfleiste unverändert.

Öffentliche Produktionen verwenden die sieben vorhandenen Phasen. „In Planung“ bündelt Entwicklung und Finanzierung. Unbekannte Altwerte bleiben unbekannt, private Work-Daten und Crew-Credits unverändert. Der öffentliche Bestand enthielt bei der Prüfung 122 Produktionen und keinen Planungstreffer; ein tatsächlich öffentlich geplantes Serienteil konnte deshalb nicht live geprüft werden. Dieser Fall ist nur durch die dokumentierten lokalen SQL-/Browserfixtures abgedeckt.

## Datenbank: einmalige Anwendung vor dem Websitebau

Die beiden geprüften Migrationen wurden am 19. Dezember 2026 um 12:26:53.816297–12:27:01.597251 UTC gemeinsam atomar angewendet:

- `20261219112942_job_listing_expiry.sql`, SHA256 `e0a8cdc0d63d820c1322fc8df9fb97a198e97daa7062b98ea0b6ed929a260bb4`.
- `20261219143000_project_planning_phases.sql`, SHA256 `2ffc10ca91e68ade39337b3ba20a0c929912314329bf1a954a5d8380d196829c`.

Aktuelles gehostetes PostgreSQL 17.6 berücksichtigt; eine zunächst abweichende lokale PostgreSQL-18-Katalogkopie vor Anwendung verworfen und auf isoliertem PostgreSQL 17.5 neu geprüft. Zwei Operator-Klammern für JSON-Pfeil/Minus-Präzedenz nach echter fehlgeschlagener Rücknahmeprobe korrigiert. Separate Nachlese bestätigte vollständigen Rollback; zweite vollständige Probe ebenfalls zurückgenommen. Eine zu strikte Aliasassertion ausschließlich im Prüfer berichtigt; unabhängiger vollständiger Projektionsvergleich blieb erhalten. Alle Gegenbelege sind gespeichert.

Fünf bestehende Funktionskörper gezielt ergänzt, vier neue Funktionen und zwei neue Trigger; öffentliche Projektion um berechtigte Ablaufangabe erweitert. Bestehende OIDs, Besitzer, Rechte, Typen und Indizes erhalten. Sieben vollständige Bestandsdigests unverändert: 258 Inserate, 122 Projekte, 178 Entwürfe, 178 Credits, 24 unbeanspruchte Profile, 227 Aktualitätsstände und 800 Moderationsereignisse. Aktive Kontobereinigung bleibt an, endgültiger Anbieter-/Backupabschluss bleibt aus.

Die unabhängige Nachlese um 12:27:01.749–12:27:05.142 UTC ist bytegleich mit dem Anwendungsergebnis (`37087a3943053f4ba9be5374a7ff9c6010d15de6064ad476cc94c9c0b75a9c5f`). `apply-verification.safe.json` bindet 28 Dateien und enthält 32 Prüfschlüssel einschließlich `allPassed`; dies sind keine 32 zusätzlichen unabhängigen Funktionstests. Weitere 16 tatsächliche lesende gehostete Kalender-/Zeitzonen-/Altbestand-/Projektionsprüfungen bestanden. APP hat Belege und Bindungen unabhängig nachgelesen.

Bestehende Wiederherstellungspins um 12:28:25.597600 UTC an genau diese beiden Migrationen und die frisch bestätigten Fingerprints gebunden; andere Felder, Operatorquellen und historische Belege erhalten. SHA256 der Pins `91734b225465b6d42aafadb87e32a88e85d946b180301842aabfcfe95057b410`. Keine Wiederherstellung ausgeführt, kein Ledger gelesen, keine Betriebsflags geändert. Die spätere reine Routerkorrektur benötigte keine erneute Datenbankanwendung.

## Veröffentlichung und nachgestellter Routerfehler

Erste Runtime `35b211b916e821bcdc7887c63e3d1fda5ea98ba4`, Deployment `dpl_9f7MvRtaxFsqzk95xEuqVKt3ZHTe`, READY 12:32:09.531 UTC. Regulärer geschützter vollständiger gehosteter Bau Exit 0/219,749 Sekunden. Die echte Liveprüfung fand danach: „Alle Phasen“ änderte die URL, aber der Next-Router behielt bis zum Neuladen den Planungszustand. Die früheren kontrollierten Routeradapter hatten diesen Integrationsfehler nicht abgedeckt.

Enge Korrektur ausschließlich in `app/projects/ProjectsContent.tsx`: bestehender Next-Router mit `router.replace(..., { scroll: false })` statt `history.replaceState(history.state, ...)`. Keine zusätzliche Historienstufe. Der übernommene Next-interne Historyzustand hatte zuvor dessen Synchronisierung umgangen. APP hat den Ein-Datei-Diff unabhängig geprüft.

Vollständiger lokaler Next-/TypeScriptbau auf `5c08b196`: Exit 0/134,750 Sekunden, 4.184 unveränderte Eingaben. Design/Lint und 19 Sprachkataloge mit 14.143 Schlüsseln bestanden. Normaler geschützter Produktionsaufruf von sauberem `main=origin/main` und geprüfter Projektidentität. Nach Upload/Baustart endete der äußere lokale Aufruf mit 143, Ursache unbelegt. Kein erneuter Upload: derselbe Anbieterbau beendete Kompilierung, Typprüfung, Seitengenerierung und Veröffentlichung erfolgreich und wurde unabhängig READY nachgelesen. Deshalb kein erfundener lokaler CLI-Exit 0. 4.184 Baueingaben und alle 44 Umgebungsmetadaten blieben unverändert.

## Ausgeführte Browser- und Liveprüfungen

Die ursprünglichen Fach-, Komponenten-, Sprach- und SQL-Prüfungen stehen in den beiden Vorbereitungsberichten; überlappende Fälle werden nicht addiert.

Nach Routerkorrektur drei echte vollständige lokale Next-Konfigurationen ohne Router-/Auth-/Komponentenmock: Website bei 393/1280px sowie native Darstellung bei 320px. Planung/Alle/exakte Phase, ungültige und doppelte Parameter, URL/aria/Ergebnisgleichheit, Suche, Zusatzparameter, unveränderte Historienlänge, tatsächlicher Artikelaufruf und zweimaliges Zurück bestanden. Sortierung und Listenansicht wurden in beiden normalen Websitekonfigurationen geprüft; das native `sortAndListPreserved:false` bezeichnet dort fehlende Prüfung. Der native paginierte Leser wurde tatsächlich verwendet. Scrollposition 393px 158→158→158, Desktop und native Prüfung jeweils 0→0→0; keine behauptete native Nichtnull-Scrollprüfung. Keine erfassten Fehler oder Schreibaufrufe in diesen drei finalen Konfigurationen.

Diese lokale Prüfung leitete ausschließlich innerhalb des isolierten Browsers den öffentlichen Host auf den eigenen Loopbackbau um. Lokale Paginierungsfreigabe und lokaler Cursor-Testschlüssel waren nur Prozesswerte; keine Provider-/Produktionskonfiguration verändert. Frühere Proxy-Abbau-, lokale Origin-/Freigabe-, Ladeasset- und Prüfselektorfehler sind separat erhalten. Der Testserver wurde beendet.

Nach dem endgültigen READY bestanden 20 Live-HTTP-Fälle und alle funktionalen Assertions in acht anonymen Chromium-Konfigurationen: beide .co-Einstiege jeweils 393/1280/320px normal plus 320px mit nativer Darstellungsmarkierung. Planung/Alle, exakte Phase, ungültige/doppelte Parameter, echte Detailseite und Zurück, geschützter Kontakteinstieg, Jobsdarstellung und kein horizontaler Überlauf. Keine API-Schreibaufrufe. Die native Markierung ist keine physische App-Abnahme; echte angemeldete Kontaktsuche und Jobverlängerung bleiben separat.

## Offener Jobs-Browserbefund

Die acht funktionalen Livekonfigurationen erfassten insgesamt drei React-418-Text-Hydrationmeldungen. Der Gesamtbrowserlauf endet deshalb mit Fehler und wird nicht als fehlerfrei ausgegeben. Zwei zusätzliche, überlappende Diagnosekonfigurationen ordneten den Fehler ausschließlich `/jobs` nach dem geschützten Nachrichten-/Anmeldeeinstieg zu; die Projektaktionen lieferten in diesen Diagnosen keine Fehler. Die ursprünglichen drei Meldungen hatten keine URL-Attribution und werden nicht rückwirkend alle derselben Stelle zugeschrieben.

Ein gezielter öffentlicher DOM-Vergleich bei zunächst angehaltenen Skripten belegt: derselbe Jobzeitraum hat vor Hydration dünne Leerzeichen (U+2009) um den Gedankenstrich, danach normale Leerzeichen (U+0020); gleichzeitig React 418. Der Sortiertitel ändert sich ebenfalls von „Neueste zuerst“ zu „Für dich empfohlen“, möglicherweise regulär durch den bestehenden Effekt. `jobDateLabel` verwendet `Intl.DateTimeFormat.formatRange`; eine kontrollierte kausale Gegenprobe steht aus. Keine unbelegte Aussage, der Fehler sei neu eingeführt oder bereits vorher vorhanden. `JobsContent.tsx` war im freigegebenen Delta unverändert. Der Befund ist offen, kein Datumsformatierungsfix in diesem Release.

Die kurze serverseitige Runtime-Nachlese umfasst tatsächlich 12:48:16.000–12:50:48.857 UTC mit null Fehlerereignissen; eine reine CLI-Zusammenfassungszeile ist kein Runtimeereignis. Dieses Zeitfenster widerlegt den beobachteten Browserfehler nicht und belegt keine dauerhafte Fehlerfreiheit. PostHog fehlt weiterhin `error_tracking:read`; keine neue Erfassung oder Rechteerweiterung. Täglicher Prüfagent bleibt aus.

## Belege und Grenzen

Gemeinsamer Abschlussbeleg: `/srv/cinegenius/handoffs/20261219-project-planning/receipt.safe.json`. Primärbelege unter `production/database/` sowie `router-followup/` im selben Verzeichnis, ursprüngliche Vorbereitung unter `web/` und `/srv/cinegenius/handoffs/20261219-job-expiry/`. Originale fehlgeschlagener Prüfungen bleiben erhalten. Keine echte Kundenanmeldung, physische iPhone-/Safariabnahme, neue native Installation, Kundenmail oder Änderung bestehender Kundeninhalte. Abschließende Bestands-/Prüfdokumentation separat als reiner Markdown-Commit; kein zusätzlicher Website-Deploy dafür.
