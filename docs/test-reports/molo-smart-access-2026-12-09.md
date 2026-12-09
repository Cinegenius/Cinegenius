# Gezielter Smart-Zugang

9. Dezember 2026. Markus beauftragt Smart-Zugang für Molo. Umsetzung auf `184c23fa`; Veröffentlichung noch ausstehend.

## Identität und Umfang

Das bestehende Mexiko-Konto wurde aktuell anhand der bestätigten primären Clerk-Adresse, des Profilnamens und zwölf aktiven Mexiko-Prüfrechten eindeutig zugeordnet. Die bekannte Workspace-Kontaktadresse ist kein eigenes CineGenius-Login. Konto-ID und genaue Zuordnung stehen ausschließlich im privaten Betriebsbeleg. Kein neues Konto, keine E-Mail und keine Änderung der Länder-/Servicerechte.

`SMART_BETA_USER_IDS` ist eine neue serverseitige Liste für Smart allein. Sie ergänzt die vorhandenen Administrator- und Genie-Betazugänge. Dieselbe strikte ID-Prüfung verwirft fehlende, fehlerhafte oder übergroße Listen. Die Einstellung fließt in den kontogebundenen Smart-Kontext, die Ergebnis-/Kartenabfrage, native Discovery und Genie-Interpretation ein. Sie verleiht weder globale Administration noch persönliche Genie-Qualität, Tageslimit-Ausnahmen oder native Dispo-/Work-Analyse. Die bisherigen Listen und der persönliche Owner bleiben unverändert.

Keine Clientrolle, E-Mail oder frei gesendete Konto-ID kann Zugriff erteilen. Andere Mitglieder bleiben gesperrt; Datensichtbarkeit, Profil-/Medienrechte, Kontobindung und Minutenlimits bleiben bestehen. Konfigurationsänderungen gelten erst in der nachfolgenden regulären Veröffentlichung, nicht rückwirkend in alten Deployments.

## Prüfungen

138 Fachfälle bestanden: getrennte Fähigkeiten, exakte ID, alte Admin-/Betazugänge, ungültige und entzogene Listen, Genie-Qualität/Tageslimit, tatsächliche Smart- und native Discovery-Handler mit synthetischer Identität, private Projektionen, Karten, Filter und Seitenwechsel. Keine echten Such-/KI-Aufrufe und keine Anmeldung im Namen des Mitglieds. Gezieltes ESLint und 17 Kataloge bestanden. Vollständiger lokaler und gehosteter Bau werden vor Freigabe im Betriebsbeleg nachgewiesen.

Die Oberfläche bleibt unverändert. Echte Anmeldung durch Molo, private Live-Suche, WebKit und physische App-/Gerätebedienung sind keine ausgeführten Prüfungen. Keine native Installation. PostHog erfasst die privaten Freigaben nicht; `error_tracking:read` fehlt weiterhin, kein neuer Messpunkt und kein täglicher Prüfagent.

Belege: `/srv/cinegenius/handoffs/20261209-molo-smart-access/`.
