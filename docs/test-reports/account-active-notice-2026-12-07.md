# Kontolöschung: Bestätigung der aktiven Löschung · 7. Dezember 2026

## Anbieteranfragen · 7. Dezember 2026 · versendet und zugestellt

Nach Markus’ direktem „ja“ zur konkreten Versandfrage wurden die drei vorbereiteten Anfragen um 19:30 Uhr MEZ an privacy@clerk.dev, support@resend.com und privacy@supabase.com über den vorhandenen CineGenius-Versandzugang versendet. Absender und Antwortadresse: hello@cinegenius.co. Alle drei Providerannahmen HTTP200 mit eigener stabiler Idempotenzkennung; anschließende Einzelabfragen bestätigen exakt Empfänger, Absender, Betreff und Text sowie jeweils `delivered`. Kein Nachweis einer fachlichen Antwort oder abgeschlossenen Restdatenbereinigung.

Nur die Resend-Anfrage enthält einen privaten Anhang mit der verifizierten Empfängeradresse und 86 zugehörigen Nachrichten-IDs (85 historische plus aktive Bestätigung). Clerk und Supabase bekommen nur die für ihren Vorgang erforderlichen Konto-/Projektkennungen. Keine Zugangsdaten, Inhalte fremder Mitglieder oder pauschalen Projekt-/Backuplöschaufträge. Supabase erhält ausdrücklich keinen Auftrag, ein Projekt oder eine ganze Sicherung zu löschen, anzuhalten oder wiederherzustellen. Erforderliche weitere Kontoverifikation bei den Anbietern bleibt deren Antwort vorbehalten.

Kontaktquellen: [Clerk DPA](https://clerk.com/legal/dpa), [Resend Terms](https://resend.com/legal/terms-of-service), [Supabase Contact](https://supabase.com/contact-us). Versandvertrag: [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email). Keine Website-/SQL-/Rechteänderung oder erneute Veröffentlichung. Der endgültige Löschstatus bleibt offen; vorherige Vorbereitungsangaben unten sind historische Checkpoints.

Beleg: `/srv/cinegenius/handoffs/20261207-account-erasure-closure/provider-send/readback.safe.json`; exakte Sendepayloads und Hashes daneben, nur Betreiberzugriff. Vorheriger Abschlussbeleg unverändert unter `receipt.before-provider-requests.safe.json` erhalten.


## Tatsächlicher Abschlussstand

Die aktive Löschung ist bestätigt und die Korrektur veröffentlicht: Runtime `4fe832461b1c112bc1e2be4c3dfbea88a7ca62a5`, Deployment `dpl_t4wgMzF7wtt5XP48oZ61GLgLErLa`, regulärer Produktionsaufruf Exit0 / 176,156 Sekunden. Lokaler vollständiger Bau Exit0 / 144,509 Sekunden. Alle 3665 Eingaben unverändert beim Bau und Release, 42 Umgebungsmetadaten erhalten. Zwölf Live-HTTP-Fälle auf www/apex bestanden; .de nur Provider-READY-Metadatum.

Die gehostete Migration einschließlich eng gebundenem Wiederanlauf wurde zuvor mit Rollback geprüft und nach dem neuen Worker veröffentlicht. Genau der Dispatcher verändert, bestehende ACL/Flags und deaktivierte Abschlussregel erhalten. Accountpin `78c63546c9946cf510b1779cf8bf6551`, Teampin `966f5bad1870bcc2f7e9b65e5699d9c1`; Shot/Purge/Restore unverändert. Restoreoperator mit unveränderten Quellen/externem Ledger auf die tatsächliche Nachlese gebunden; kein Restore ausgeführt.

Der reguläre Worker bestätigt Versand am 07.12.2026 um 19:20:48 Uhr MEZ. Resend-Nachlese um 19:21 Uhr: genau eine passende aktive Nachricht, korrekter Empfänger aus dem geprüften Identitätssnapshot, Vorgangsnummer und exakter neuer Text; `delivered`. Kein Nachweis, dass der Empfänger sie gelesen hat oder dass sie im Posteingang statt Spam liegt. Keine endgültige Komplettlöschung versprochen.

Aktiver Bestand leer, Identität seit 18:50 Uhr MEZ entfernt. 23 Serviceangebote mit unverändertem Zeilenhash/Eltern/Servicebesitz, 13 Organisationen, 44 übertragene Beiträge, 57 unveränderte Fremdbeiträge und 149 Nachfolgemedien samt Storageobjekten erhalten. Keine alten Kontodateien im geprüften Bestand.

54 Fachfälle, 17 Sprachkataloge, ESLint und gemeinsame Designprüfung bestanden. 18 Chromium-Konfigurationen der tatsächlichen Admin-Komponente mit synthetischen Antworten: 320/1280px, alle 17 Sprachen, Statuswechsel, leere Datenprüfung, Fehler/Wiederholen, kein Überlauf und erreichbare Bedienelemente. Frühe WebKit-Laufzeitversuche vor Seitenstart scheiterten an vorhandener lokaler GStreamer-Abhängigkeit; kein WebKit-Erfolg behauptet. Tatsächliche angemeldete Adminbedienung und physisches Gerät bleiben ungetestet.

Die vollständige lesende Resend-Inventur der zu diesem Zeitpunkt verfügbaren 1416 Nachrichten findet 85 passende historische Nachrichten; eine aktive Bestätigung danach kommt hinzu. Kein Contactrecord. Das ist keine nachgewiesene Löschung beim Provider. Konkrete Anfragen an Clerk, Resend und Supabase vorbereitet, mangels ausdrücklichen Versandauftrags nicht geschickt. Finale Backup-/Provider-/Belegfristen bleiben NULL und die Abschlussregel deaktiviert; Vorgang wartet, statt fälschlich abgeschlossen zu werden.

PostHog erneut versucht: `query-run` entfernt; aktuelle Schemaabfrage benötigt hier das fehlende `action:read`. Personen-/Projektskillrechte fehlen ebenfalls. Private Löschung ist nicht instrumentiert. Keine Statistik als Erfolgsbeweis, keine neue Erfassung und kein Prüfagent aktiviert.

Beleg: `/srv/cinegenius/handoffs/20261207-account-erasure-closure/receipt.safe.json`. Die folgenden Abschnitte halten den vorherigen Vorbereitungscheckpoint fest.

Markus beauftragt „ok dann beende es“ zum bestehenden Löschvorgang. Die aktive Löschung ist bereits um 18:50 Uhr MEZ nachgewiesen; Konto beim Anmeldedienst fehlt, aktive Bestandsprüfung leer. Der bisherige Abschlussguard blockierte auch diese belegbare Zwischenbestätigung, weil keine geprüften Gesamtfristen für Dienstleister und Sicherungen vorliegen.

## Enger Kandidat

Eine ausdrücklich versionierte aktive Bestätigung setzt gelöschte Identität, vorbereitete Empfängerzuordnung, Zeitpunkt der aktiven Löschung, leeren aktiven Bestand, entfernte Dateien, gültige Lease und vorhandene Team-/Shot-/Schemaprüfungen voraus. Alte Worker dürfen bei unbekannten Fristen ihre alte Zusage weiterhin nicht versenden. Versandfehler werden nicht bestätigt. Nach erfolgreichem Versand bleibt der Vorgang wartend, ohne neue Claims bis zu einer späteren belegten Abschlussregel. Finaler Versand und endgültiger Abschluss behalten alle bestehenden Fristprüfungen.

Adminliste: aktive Löschung, Versand und endgültiger Abschluss getrennt; leere Datenprüfung erklärt den Befund. Alle 17 Kataloge einschließlich Mailtext angepasst. Kein automatisches Erfinden von Fristen, kein Providerwechsel, keine Änderung von Serviceangeboten, Organisationen oder Fremdinhalten.

## Prüfstand

54 gezielte Fälle bestanden: tatsächlicher SQL-/Workerablauf, fehlende Belege, alte Clients, Lease, aktiver Restbestand, Versandfehler, einmalige Nachricht, abgelaufene und noch nicht erreichte Abschlussfristen, 17 Mailsprachen und vorhandene Clientfälle. Tatsächlicher aktueller Katalog mit 296 Funktionskörpern lokal abgeglichen; genau ein Dispatcher verändert, OID/ACL/Owner/Config/Definer und Runtime-/Policyzeilen erhalten, Rollback geprüft. Lokale Fingerprints unterscheiden sich wegen rekonstruiertem Katalog von gehosteten Werten; gehostete Pins werden separat nachgelesen.

Browserabnahme und vollständiger Bau sowie Veröffentlichung stehen bei diesem Vorbereitungscheckpoint noch aus. Browser-Plugin nicht verfügbar; bestehendes Playwright für tatsächliche Komponente mit synthetischen Adminantworten. Erster WebKit-Aufruf ohne vorhandenen Bibliothekswrapper scheiterte vor Seitenstart; kein Produktfehler daraus abgeleitet. Erster Designaufruf hatte einen falschen Skriptnamen; korrigierter Aufruf separat.

## Abschlussgrenze

Kein vollständiger Provider-/Backupabschluss behauptet. Resend-Leseinventur enthält weiterhin historische Zustellrecords; kein Contactrecord zur geprüften Adresse. Offizielle Resend-Regeln sind tarifabhängig, einzelne E-Mails lassen sich nur über deren Support vorzeitig entfernen. Clerk-DPA-Frist bei Vertragsbeendigung ist keine belegte Frist für einen einzelnen gelöschten Endnutzer. Sieben vorhandene Supabasebackups belegen allein keine Vertragsfrist. Keine Provideranfrage wurde ohne gesonderten Auftrag geschickt.

PostHog verwendet aktuell person_profiles=never, flüchtige Kennungen und geschlossene Ereignisfelder. Das beweist keine historische Abwesenheit persönlicher Daten. Connectorrechte für Personenlesen/-löschen fehlen; keine zusätzliche Datenerfassung oder Schutzlockerung. Der alte tägliche Website-Prüfagent bleibt aus.

Belege privat: `/srv/cinegenius/handoffs/20261207-account-erasure-closure/`. Keine Zugangsdaten oder Empfängeradresse im Bericht.
