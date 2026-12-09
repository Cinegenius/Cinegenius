# Gezielter Smart-Zugang

9. Dezember 2026. Markus beauftragt Smart-Zugang für Molo. Auf aktuellem Hauptstand `184c23fa` vorbereitet und als Runtime `e963d2a0` / Deployment `dpl_7piG3teJfVpFCcMc6MWB18rLRYcn` am 9. Dezember um 16:46:36 UTC veröffentlicht. Beide .co-Einstiege nachgeprüft.

## Identität und Umfang

Das bestehende Mexiko-Konto wurde aktuell anhand der bestätigten primären Clerk-Adresse, des Profilnamens und zwölf aktiven Mexiko-Prüfrechten eindeutig zugeordnet. Die bekannte Workspace-Kontaktadresse ist kein eigenes CineGenius-Login. Konto-ID und genaue Zuordnung stehen ausschließlich im privaten Betriebsbeleg. Kein neues Konto, keine E-Mail und keine Änderung der Länder-/Servicerechte.

`SMART_BETA_USER_IDS` ist eine neue serverseitige Liste für Smart allein. Sie ergänzt die vorhandenen Administrator- und Genie-Betazugänge. Dieselbe strikte ID-Prüfung verwirft fehlende, fehlerhafte oder übergroße Listen. Die Einstellung fließt in den kontogebundenen Smart-Kontext, die Ergebnis-/Kartenabfrage, native Discovery und Genie-Interpretation ein. Sie verleiht weder globale Administration noch persönliche Genie-Qualität, Tageslimit-Ausnahmen oder native Dispo-/Work-Analyse. Die bisherigen Listen und der persönliche Owner bleiben unverändert.

Keine Clientrolle, E-Mail oder frei gesendete Konto-ID kann Zugriff erteilen. Andere Mitglieder bleiben gesperrt; Datensichtbarkeit, Profil-/Medienrechte, Kontobindung und Minutenlimits bleiben bestehen. Konfigurationsänderungen gelten erst in der nachfolgenden regulären Veröffentlichung, nicht rückwirkend in alten Deployments.

## Prüfungen

138 Fachfälle bestanden: getrennte Fähigkeiten, exakte ID, alte Admin-/Betazugänge, ungültige und entzogene Listen, Genie-Qualität/Tageslimit, tatsächliche Smart- und native Discovery-Handler mit synthetischer Identität, private Projektionen, Karten, Filter und Seitenwechsel. Keine echten Such-/KI-Aufrufe und keine Anmeldung im Namen des Mitglieds. Gezieltes ESLint und 17 Kataloge bestanden. Vollständiger lokaler Next-/TypeScript-Bau Exit 0/149,290 Sekunden; regulärer geschützter Produktionsaufruf einschließlich vollständigem gehostetem Bau Exit 0/130,492 Sekunden. Alle 2748 Baueingaben unverändert.

Die Oberfläche bleibt unverändert. Echte Anmeldung durch Molo, private Live-Suche, WebKit und physische App-/Gerätebedienung sind keine ausgeführten Prüfungen. Keine native Installation. PostHog erfasst die privaten Freigaben nicht; `error_tracking:read` fehlt weiterhin, kein neuer Messpunkt und kein täglicher Prüfagent.

Belege: `/srv/cinegenius/handoffs/20261209-molo-smart-access/`.

## Veröffentlichung und Nachprüfung

Die sensible Produktionseinstellung wurde einmal neu angelegt und mit genau der frisch bestätigten Konto-ID über Standardeingabe befüllt. Keine Kontodaten in Argumenten oder Logs. Providerbestätigung und Metadaten belegt; sensible Werte werden nicht wieder entschlüsselt ausgegeben. Alle 42 bisherigen Einstellungen unverändert, danach alle 43 beim Release erhalten. Sauberes main, origin/main und Remote identisch; Projektidentität vor dem regulären Produktionsaufruf geprüft. Keine Vorab-Bauübernahme oder Umgehung des geschützten Skripts.

14 Live-HTTP-Fälle bestätigen öffentliche Seiten, den geschützten Admineinstieg, anonyme/gefälschte native Anfragen, anonyme Smart-Abfragen und fremde Ursprünge. Antworten bleiben 401/403 und nicht zwischengespeichert. Die kanonische 308-Weiterleitung erhält beim gezielten POST-Prüffall Methode und Inhalt. Vier tatsächliche Chromium-Konfigurationen (beide .co-Einstiege, 393/1280 Pixel) bestätigen den Gast-Hinweis auf der Startseite, Escape und direkten Smart-Einstieg; keine Seiten-/Konsolenfehler oder API-Schreibaufrufe im Browser. Kein Nachweis einer echten freigeschalteten Live-Sitzung daraus.

Die ersten Prüfungen hatten falsche Annahmen über den vorgeschalteten `code:account`-Fehler, die lokalisierte CSRF-Meldung, die POST-Weiterleitung und sofortige Überschriftenzählung während dynamischem Einhängen. Originale Prüfdateien, Ausgaben und Bilder separat erhalten; nur Prüfabläufe angepasst, keine Produktänderung oder zweite Veröffentlichung. Abschließende Prüfungen bestehen. Runtime-Fehlernachlese vom Release bis 16:48:26 UTC ohne Treffer, ausdrücklich nur ein kurzes Fenster. Frischer PostHog-Aufruf scheitert an `error_tracking:read`, keine Erfolgsannahme daraus. .de ist ausschließlich als READY-Provideralias nachgewiesen.

Veröffentlichungsbeleg: `/srv/cinegenius/handoffs/20261209-molo-smart-access/production/receipt.safe.json`.
