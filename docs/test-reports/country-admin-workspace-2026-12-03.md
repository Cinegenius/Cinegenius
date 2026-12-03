# Länderadministration · Auftrag und Kandidat · 3. Dezember 2026

Status: geprüfter Kandidat, nicht veröffentlicht. Ausgangspunkt `c94c5699`, freigegebene Collage unter `laender-admin-collage-2026-12-03`. Die Collage enthält ausschließlich Beispieldaten; daraus wurden keine Rechte, Länder oder Profile angelegt.

Markus bestätigt: Länderleitungen übernehmen die täglichen Adminaufgaben ihres zugewiesenen Landes, insbesondere Profilprüfung, offene Einrichtungen und Verifizierung. Hauptadmins behalten den Gesamtzugriff und die Rechteverwaltung. Rollen bleiben nach Bereich getrennt; vorhandene Prüfberechtigungen werden nicht automatisch erweitert.

## Abnahmepunkte

- Gemeinsame Länderübersicht für Hauptadmins und eigene Aufgabenübersicht für Länderleitungen.
- Profile und offene Einrichtungen, Verifizierungen, Firmen, Locations, Marktplatz, Jobs/Projekte, News/Community, Meldungen und Support entsprechend ausdrücklicher Bereichsrechte.
- Echte bestehende Veröffentlichungs- und Prüfverträge wiederverwenden; kein bloßer optischer Länderfilter und kein Umdeuten eines Länderleiters zu einem globalen Admin.
- Aktuelle Länderzuordnung, Quellenrevision und Rechteentzug bei jeder Lese-/Schreiboperation einschließlich Medien prüfen. Kein Datenzugriff allein durch einen geratenen Link.
- Unbekannte/mehrdeutige Länder bleiben bei Hauptadmins. Länderzuordnung nicht aus Sprache, Namen, IP oder Herkunft einer meldenden Person erfinden.
- Private Supportgespräche und interne Notizen behalten ihre Gesprächs-/Ländergrenze; keine automatische Freigabe alter Gespräche durch einen späteren Wohnortwechsel.
- Bearbeitungsstand, übernehmende Person und begründete Entscheidungen bleiben nachvollziehbar. Eine Profilprüfung verleiht nicht automatisch ein Verifizierungsabzeichen und veröffentlicht kein Profil.
- Hauptadmin bleibt zuständig für Rechte, globale Einstellungen, Dienstzugänge und kontoübergreifende Eingriffe.
- Alle 17 Sprachen, mobile Bedienung, Tastatur, Lade-/Fehlerfälle, Kontowechsel, widerrufene Rechte und bestehende Serviceabläufe prüfen.

Keine produktiven Rechte-/Bestandsänderungen, keine Kundenmail, keine Appinstallation und kein Livegang allein aus dieser Umsetzung. Der tatsächliche Umfang und die Nachweisgrenzen sind nachfolgend getrennt festgehalten.

## Umgesetzter Bedienweg

`/services/admin` ist über die Hauptadministration sowie „Team & Services“ erreichbar. Hauptadmins können alle Länder oder ein einzelnes Land anzeigen; Länderkräfte erhalten ausschließlich ihre ausdrücklich zugewiesenen Bereiche. Elf getrennte Rechte: `people` (Profile/Einrichtung), `profile` (bestehende Verifizierungsanträge), `company`, `location`, `market`, `job`, `project`, `news`, `community`, `report`, `support`. Die vier bisherigen Rechte erhalten ihre Bedeutung. Lesen und Entscheiden bleiben getrennt.

Die Listen haben Suche, Filter, begrenzte Seiten und kompakte Detailansichten. Verifizierung und Firmen-/Inseratsfreigaben verwenden die vorhandenen geschützten Prüfseiten. Projektkorrekturen/Freigaben, Newsprüfung, Community-Ausblendung und Meldungsentscheidungen prüfen erneut Quelle, Land, Rechte und Revision innerhalb derselben Transaktion. Die Freigabe einer Organisation oder Löschung einer Serienwurzel darf keine fremden Landesbeiträge mittelbar verändern. Unbekannte Zuordnungen erscheinen nur bei Hauptadmins; eine bewusste Arbeitszuordnung verändert keine öffentlichen Ortsangaben.

Offene Einrichtungen werden anhand des bestehenden Einrichtungsabgleichs erkannt. Die Länderzuordnung kommt aus kanonischen gespeicherten Orten; mehrdeutige Anbieterziele bleiben zentral. Die Identitätsabfrage ist begrenzt, auf Vollständigkeit geprüft und wird vor Ausgabe nochmals autorisiert. Kein neuer globaler Kontodaten-Cache. Die Kennzahlen der Startansicht zählen gespeicherte Prüffälle; die getrennte Ansicht „Einrichtung offen“ lädt Konten bei Bedarf und ist kein technisch bewiesener Fehlerzähler.

Support erfordert ein zusätzliches Entscheidungsrecht. Ansprechpartner werden aus den bestehenden Konten/Angeboten aufgelöst, nicht aus eingegebenen Empfänger-IDs. Bestehende betreute Servicefälle bleiben in ihrem bisherigen Bereich. Neue allgemeine Supportgespräche erhalten eine gebundene Zuordnung; alte Gespräche werden nicht automatisch auf heutige Wohnorte verteilt. Wiederholungen mit demselben Schlüssel erzeugen keine zweite Nachricht. Benachrichtigungen verwenden die vorhandene englische E-Mail und Empfängerpräferenz. Ein E-Mail-Fehler macht eine gespeicherte Nachricht nicht nachträglich zu einem fehlgeschlagenen Versand.

## Löschvertrag der neuen internen Daten

Der service-only RPC `country_admin_erase_account(text)` wird nach der bestehenden Shots-Vormerkung, aber vor Identitätslöschung aufgerufen. Derselbe idempotente Schritt läuft bei einem verifizierten `user.deleted`-Webhook. Ein Fehler führt zu 503 und wird nicht als abgeschlossene Bereinigung bestätigt. Der geplante zentrale APP-Löschworker muss diesen Vertrag in sein eigenes Inventar, seine aktuelle Lease und Wiederherstellungssperre aufnehmen; der direkte Hook ersetzt diese spätere Einbindung nicht.

| Tabelle/Spalten | Lösch- und Erhaltungsregel |
| --- | --- |
| `country_admin_work`: `kind`, `source_id`, `country`, `note`, `assigned_to`, `updated_by` | Notizen zur eigenen Person, Verifizierungsanträgen, eigenen Supportgesprächen und privaten Projektentwürfen entfernen. Ebenso eigene persönliche Inserate ohne Firmenbindung, eigene Community-Beiträge sowie selbst gemeldete oder auf das eigene Personenprofil bezogene Meldungen. Das gilt auch vor der späteren Quellenlöschung im verifizierten Identitäts-Webhook. Beim Wegfall des tatsächlichen Quelldatensatzes alle zugehörigen Notizen entfernen. Zuweisung an gelöschten Mitarbeiter lösen; dessen zuletzt geschriebene Notiz leeren, Bearbeiter anonymisieren und Revision erhöhen. Andere Autoren und weiterhin bestehende gemeinsame Quellen erhalten. |
| `country_admin_routing`: `kind`, `source_id`, `source_binding`, `country`, `updated_by` | Gleiche quellgebundene Bereinigung; bei Ausscheiden des Bearbeiters nur dessen Identitätsverweis anonymisieren und Revision erhöhen. Keine neue öffentliche Ortszuordnung. |
| `country_admin_events`: `kind`, `source_id`, `actor`, `reason` | Gleiche quellgebundene Bereinigung; beim Ausscheiden des Autors dessen freie Begründung leeren und Actor anonymisieren. |
| `service_review_grants.user_id` | Alle Länderprüfrechte des gelöschten Kontos entfernen. Keine fremden Zugänge ändern. |
| `project_drafts.review_country_code` | Gehört zum bestehenden privaten Entwurf; endet mit dessen Löschung. Keine eigenständige Identität und keine Übertragung auf ein gemeinsames Projekt. |

Feste Löschtrigger binden die neuen Notizen/Zuweisungen/Ereignisse an tatsächlich entfernte Personen, Verifizierungsanträge, Firmen, Inserate, Projekte, Entwürfe, Organisationen, Beiträge, Community-Beiträge, Meldungen und Gespräche. Der Trigger darf ausschließlich den gelöschten Quellschlüssel bereinigen. Er erweitert keine Tabellenrechte. Die Kontooperation löscht ausdrücklich keine gemeinsamen Projekte oder Firmen und erhält fremd verfasste Notizen zu weiterhin bestehenden Firmeninseraten. Die unabhängige v2-Gegenprobe deckte den Webhook-Fall eigener noch bestehender Projektentwürfe auf; der Nachfolger bereinigt diese persönlichen Quellenmetadaten direkt und idempotent, statt auf eine spätere Quellenlöschung zu vertrauen. Bei durch Dritte verfassten Notizen zu weiterhin bestehenden gemeinsamen Vorgängen kann ein Freitext weitere Personen nennen; solche Inhalte müssen bei einer konkreten personenbezogenen Löschprüfung inhaltlich geprüft werden. Es wird weder eine automatische Namenserkennung noch eine vollständige Bereinigung aller bereits vorher vorhandenen Plattformtabellen behauptet.

Die unabhängige Prüfung fand im ersten Kandidaten eine zu breite Projektrückgabe. SQL und Serverprojektion geben nach einer Mutation jetzt ausschließlich `saved` und gegebenenfalls die neue Projekt-ID zurück. Private Fremdnamen und weitere private Entwurfsdaten werden nicht zurückgegeben. Der Gegenfall läuft mit tatsächlicher SQL-Migration bis zur HTTP-Antwort.


## Prüfung und Veröffentlichungsgrenze

- 295 gezielte Fachfälle bestanden im abschließenden v3-Lauf, einschließlich des neuen persönlichen Löschumfangs und angrenzender Service-/Projekt-/Einrichtungswege. Die Fachtests führen die neue Migration zusammen mit den bestehenden Projekt-, Medien-, Nachrichten- und Moderationsverträgen in einer isolierten lokalen PostgreSQL-Umgebung aus. Die API-Fälle prüfen aktuelle Authentifizierung, Länder-/Bereichsrechte, unveränderte Fremdcredits, Schutz gegen geratene Medien-/Anhanglinks, Idempotenz und unterdrückte Backenddetails. Clerk, E-Mail und Produktionsdaten werden dabei nicht verändert.
- 50 Komponenten-Browserkonfigurationen bestanden in Chromium und WebKit: alle 17 Sprachen, schmale/breite Ansicht, Hauptadmin, Entscheider und reine Leserechte. Zusätzliche zehn Konfigurationen prüfen Hell/Dunkel sowie Chromium-Forced-Colors, lesbare Auswahlfelder, Teilentzug von Rechten und eine verspätete alte Antwort nach Kontowechsel. Tatsächliche Komponenten, Styles, Schriftdateien und Formular-Entwurfsschutz; künstliche Konten und API-Antworten. Dies ist keine echte Anmeldung eines Länderleiters oder physische Geräteabnahme.
- Vollständiger konfigurierter Next-/TypeScript-Abschlussbau bestanden (291 Sekunden, 1.835 Baueingaben unverändert). Keine zusätzlichen Sprach-/KI-Aufrufe zur Vorbereitung.
- Gemeinsame Designprüfung mit 22 Fällen sowie gezieltes ESLint bestanden. Die Sprachprüfung umfasst 17 Kataloge und 12.367 Schlüssel ohne offene Quelltext-Literale.
- Unabhängige Prüfung: erste breite Projektrückgabe korrigiert und gegengeprüft; ursprüngliche Lücke der Kontobereinigung um den verifizierten Webhook-Fall persönlicher Quellen erweitert. Die unabhängige v3-Nachprüfung bestätigt beide Befunde als behoben für den geprüften neuen Daten-/Eigentumsvertrag. DB/API/Erasure-Gegenproben liefen auch dort erfolgreich; Migration und neun relevante Dateien blieben bytegleich zu `candidate-v3.patch` (`a2e232a5c043df978f147320e6293b9374ef678af35dc43d2f7dc9fe2172af0b`). Keine konkreten verbleibenden Blocker dieser beiden Befunde. Die alten Patches bleiben als unveränderliche Prüfstände erhalten.

Prüfartefakte liegen unter `/srv/cinegenius/handoffs/20261203-country-admin/`: `tests-v3-final.log`, `tests-erasure-scope.log`, `browser-results/`, `browser-safety.log`, `design-final.log`, `lint-ui.log`, `lint-erasure.log` und der konfigurierte Abschlussbau `build.safe.json`/`build.log`. Der frühere erfolgreiche v2-Bau ist separat als `v2-build.safe.json` aufbewahrt; ein später wegen der weiteren Korrektur abgebrochener Zwischenlauf ist kein Abnahmenachweis.

Vor Veröffentlichung muss die gezielte Migration `20261203144831_country_admin_workspace.sql` vor dem abhängigen Webstand angewandt und auf Daten-/Rechteerhalt nachgelesen werden. Bestehende Länderrechte werden nicht pauschal erweitert, keine produktiven Rechte vergeben und keine vorhandenen Fälle automatisch freigegeben. Die Umsetzung ist noch nicht veröffentlicht; echte angemeldete Freigabe-/Supportabläufe bleiben nach dem Livegang gesondert zu prüfen. Es wurden keine Kundenmitteilungen, Provideraufrufe zur Bilderzeugung oder nativen Änderungen ausgelöst.
