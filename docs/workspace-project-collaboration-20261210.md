# Projektbeteiligung und Quellen — Implementierungsvertrag R2

Basis 5465ea94, 10.12.2026. Innerhalb des vollständigen Nutzerauftrags; keine Liveanwendung oder echte Einladung. Dieser Vertrag konkretisiert den isolierten neuen Modus. Bestehende Projekte bleiben unverändert verfügbar.

## Identität und Speicher

Neuer fachlicher Modus `scope: "project"`. Eine explizite Projektregistrierung bindet genau eine neue Browserprojekt-ID an genau einen ausschließlich diesem Projekt gehörenden Dateispeichercontainer. Vorhandene Meins-/Teamprojekte werden nicht umgeschaltet, kopiert oder automatisch migriert. Die private Meins-Scope-/Owner-Regel bleibt unverändert. Native lokale IDs werden nicht über Titel zusammengeführt.

Der abgeschlossene neue Container verwendet intern die vorhandenen workspace_teams/files/folders/version/upload-Tabellen, aber ist kein sichtbares dauerhaftes Team. Er hat keine Kanäle/Gespräche, erscheint nicht in Teamlisten und kann nicht über alte Teamverwaltungswege betreten werden. Dadurch bleiben geprüfte Dateiversionierung, Uploadjournal, Quoten, physische Löschung und Restoreverträge verwendbar. Kein zusätzlicher Provider/Bucket und keine zweite Löschmaschine.

Projektmitgliedschaft ist ausschließlich über den neuen Projektvertrag veränderbar. Der bestehende Speichermotor bekommt abgeleitete Mitgliedschaftszeilen für genau diesen einzelnen Container. Das ist keine Mitgliedschaft in einem vorhandenen Team. Neue Projektrollen sind kanonisch, legacy Rollen allein verleihen im neuen Modus keine Rechte. Keine Aufrufe als fremder Eigentümer.

## Rollen und Einladungen

`manager | editor | viewer`; Status aus expliziter Einladung/Annahme. Manager verwaltet Titel/Mitglieder/Rollen und kann das Projekt nach genauer Vorschau löschen. Editor bearbeitet Projektmaterial und Verweise. Viewer liest. Manager/Editor dürfen Projektdateien gemeinsam bearbeiten, jeweils nur mit genauer geöffneter Revision. Uploader und Urheberdaten bleiben erhalten.

Anlage = ein aktiver Manager. Einladung = bestehendes Konto auswählen, Status invited, keinerlei Material-/Quellenzugriff. Empfänger nimmt selbst an oder lehnt ab. Manager kann Einladung widerrufen oder Rollen ändern. Aktive Mitglieder können austreten; der letzte Manager muss vorher ausdrücklich einen anderen Manager bestimmen oder das Projekt löschen. Kein Hintergrundversand von Mail/Chat/Push. Blockierte/nicht verfügbare Empfänger dürfen nicht eingeladen werden. Alle Mutationen tragen erwartete Projektrevision und stabilen Requestkey; identische Wiederholung ist sicher, geänderte Nutzlast mit gleichem Key ist Konflikt.

## Gate für sämtliche Dateien/Medien

Ein service-only SQL-Gateway prüft Akteur, aktuellen Kontostatus, Sitzung, aktive Mitgliedschaft, Projektrolle und aktuelle Container-/Purge-/Restorezustände und setzt einen nur für diesen Transaktionsaufruf gültigen Projektkontext. Der ursprüngliche Akteur bleibt unverändert. Vorhandene Team-/Browser-Dateifunktionen prüfen für registrierte neue Container diesen Kontext zusätzlich; direkter alter Team-/Browseraufruf ohne Gate scheitert. Viewer dürfen nur die ausdrücklich benannten Leseaktionen.

Gate umfasst Bibliothek/Ordner, native Working-Auswahl und Quelle, Uploadreserve/Ticket/Commit/Resume, Download und Bild, CAS, Wiederaufnahme und Purgevorschau/-Bestätigung/-Status. Bilder/Downloads prüfen nach dem Lesen nochmals Mitgliedschaft und Version. Die bisherigen serverseitigen Formatinhalte-/Hash-/Bildprüfungen bleiben bestehen. Signierte Uploadtickets sind kein Commitrecht; Widerruf verhindert Fertigstellung, vorhandene Bereinigung räumt verwaiste Bytes auf.

Purge wird über denselben abgeschlossenen Container mit bestehendem Restoreledger und Worker durchgeführt. Projektlöschung benötigt Manager, exakte Vorschau und explizite Bestätigung; Dateien/Ordner Editor oder Manager. Bei abgeschlossenem Containerpurge werden Projekt-/Mitgliedschafts-/Referenzmetadaten mit entfernt. Keine erfundenen Providerabschlussfristen. Nach Kontolöschung keine Rechte aus verwaisten Rollen; bestehende fremde Dateiversionen und Teams bleiben geschützt. Neue Tabellen/Funktionen/Indizes/Trigger fließen in Fingerprints und lokale Account-/Purgeprüfungen ein. DB-Anwendung erst nach unabhängiger Nachlese und geprüftem Integrationskandidaten.

## API-/Clientvertrag für WEB

Bestehender Browserclient bleibt für Meins/Teams nutzbar. Seine Types werden additiv um `scope:"project"` und optionalen Capabilityblock ergänzt:
`role`, `isShared`, `canEdit`, `capabilities:{canManage,canInvite,canLinkSources,canDeleteProject}`. isShared zählt nur aktuelle aktive nicht gesperrte Teilnehmer, keine offenen Einladungen.
`teamId:null` im sichtbaren neuen Projekt; interne Speicher-ID bleibt nur in Datei-/Löschfassade. Alte Projekt-Capabilities werden aus bisherigen Regeln abgeleitet, nicht fälschlich als neue Projektmitgliedschaft ausgegeben.

- GET `/api/work/browser/projects?scope=project`: eigene aktive neue Projekte; separate Einladungsliste durch neuen Collaborationclient. Bestehende mine/team-Scopes unverändert, neue Container dort ausgeschlossen.
- POST gleicher Projekteinstieg: create_project mit scope project; rename_project über aktuelle projectId/revision/key. Bestehende Datei-/Bibliotheksclients arbeiten über neue serverseitige Gateway-RPCs weiter.
- Neue `/api/work/browser/collaboration`-Fassade: GET list (Einladungen) bzw. projectId (Mitglieder); POST action `invite|accept|decline|leave|remove|set_role` mit projectId, revision, key, je nach Aktion userId/role. Zurückgabe aktuelle Projektprojektion und beim Mitgliederlesen datensparsame Mitglieds-IDs/Rollen/Status; Profile werden nur bei aktueller Sichtbarkeit aufgelöst.
- Neue `/api/work/browser/projects/[id]/references`: GET optionale cursor/kind; POST `add|update|remove` mit key und je nach Aktion Quelle/refId/revision/role/note. Auch bestehende echte mine/team-Projekte können Quellen verknüpfen; virtual Team roots bleiben reine Sammlungen. Legacy-Admins bearbeiten, aktuelle Mitglieder lesen; private Meins-Rechte bleiben unverändert.
- Neue Quellenauswahl-/Auflösungsfassade im selben Client: erlaubte bestehende Crew/Location/Markt auswählen; ausschließlich serverseitige Sichtbarkeitsprüfung. Exakte Signaturen werden als `lib/workspace-project-types.ts` und `lib/workspace-project-client.ts` geliefert; UI soll nur diese Fassade verwenden.

Alle Requests: existierende echte Sitzung, X-Team-Account, same-origin Mutation und Limits. No-store. 400 ungültig, 401/403 Konto/Rechte, 404 nicht verfügbar, 409 veraltet/beschäftigt/Keykonflikt, 413 Grenze, 503 Infrastruktur. Bestehende übersetzte Fehlermeldungen wiederverwenden; neue UI-Labels bei WEB. Keine rohen Datenbankfehler. Kontowechsel/dispose verwirft späte Antworten. Projekt-/Mitgliederlisten durch kleine feste Quoten vollständig, Referenzen Cursor50 mit Filter vor Limit; keine exakten Trefferzahlen aus gekürzter Vorschau ableiten.

## Typisierte Quellen und öffentliche Ziele

Referenz besitzt ID, Projekt, Typ `crew|location|marketplace`, kanonischen Quellschlüssel (`profiles.user_id` bzw. `listings.id`), projektbezogene Rolle/Notiz, Revision. Eindeutig pro Projekt+Quelle; keine Kopien von Namen/Bildern/Preisen/Kontakten. Datenbank prüft Typ und Existenz. Referenzverwaltung erfordert Editor/Manager, keine Quellbearbeitung.

Lesen löst aktuelle Quelle pro konkretem Leser frisch und minimal auf. Ghost, Blocks und Veröffentlichung gelten weiterhin. Nicht verfügbare Quelle ergibt sichtbar unavailable ohne alte Foto-/Kontaktkopie. Öffentliches Angebot und eigenes privates bearbeitbares Angebot getrennt: nur dessen tatsächlicher Owner/Editor erhält kanonischen editHref und Owner-Vorschau; andere Projektmitglieder sehen dadurch kein privates Angebot. Verweis entfernen erhält Quelle. Quelllöschung entfernt/verwaist ausschließlich Link, keine fremden Projektinhalte.

Erstes öffentliches Ziel ausschließlich bestehende eigene Location/Marktquelle über kanonischen Editor, Vorschau, echten Publish-/Withdrawstatus. Location-Review und Marketplace-Ownerpublish bleiben unverändert; Company-Savepolicy unberührt. Keine öffentliche Moodboard-/Workprojektseite, keine Filmkatalogänderung. Fehlende tatsächliche Owner-Vorschau/Withdraw wird separat konkret nachgewiesen und eng korrigiert, nicht über Referenzrechte simuliert.

## Zuständigkeiten und nächste Lieferung

APP-Backend: Schema, Gate/Account/Purgeintegration, Types/Fassade, Quellenauflösung und sinnvolle lokale Vertrags-/Route-/Medientests. WEB: Navigation, konkrete Member-/Quellen-UI, Übersetzungen, Browserabläufe. Root: Board-v2-Purecodec samt v1Lesbarkeit; native Formate unverändert. Keine gemeinsame Datei gleichzeitig ändern; Backend berührt bestehende Browserclient-Types/Fassaden gezielt und meldet diese früh. Migration/Release erst nach Gesamtintegration.


## Präzisierungen des geprüften Backendkandidaten

- Einladungsfähigkeit bleibt auf den bestehenden drei Konten des Workspace-Piloten. Sichtbare Nichtpiloten dürfen als Crew verknüpft werden; API weist deren Einladung ab. Keine E-Mail/Chat/Push wird versandt.
- Die neue Draft-RPC `workspace_team_file_browser_collaboration_draft(p_actor,p_project,p_folder)` prüft aktuelle Schreibrechte und echten Live-Ordner; WEB bindet sie an bestehende kontogebundene private Formulare. Kein synthetischer sessionHash, kein Draftzugang über versteckte Team-ID.
- Listing-Quell-UUIDs werden normalisiert; Clerk-IDs bleiben case-sensitiv. NUL/unerlaubte Steuerzeichen in Notizen werden vor SQL abgewiesen; Zeilenumbrüche und Tab bleiben erlaubt.
- Explizite `?preview=true` auf locations/props/vehicles benötigt aktuelles canEditListing. Normale URL zeigt auch für Owner ausschließlich öffentliche Sicht. Preview dynamisch, noindex, ohne eigene OG/JSON-LD. Metadaten und Body verwenden dieselben Rechte; öffentliche Providerprojektion und Feldauswahl. Private Produktionscredits werden auch bei Props vor Ausgabe entfernt.
- Ungeteilte neue Container nutzen nach bestätigter Medienbereinigung denselben no-files/no-foreignmember Abschluss wie Meins. Tatsächlich geteilte Projekte behalten den bestehenden needs_review-Weg der Kontolöschung; keine automatische Managerernennung, keine vorzeitige Tilgung kanonischer Rollen oder fremder Arbeit. Betroffenes Konto ist gesperrt, ein anderer berechtigter Manager arbeitet weiter. Keine geänderten Fristen, Provider-/Backup-/Closurezusagen.
- Alte Reconcile-/Disposition-/Restore-/Draftwege prüfen ebenfalls die neue Grenze. Bestehende native Dokumentformate und Dateien bleiben erhalten.

## Tatsächlich ausgeführte lokale Prüfungen

Belege: `/srv/cinegenius/handoffs/20261210-platform-unification/backend/`.

- `functional-bound.log` + `functional-process.safe.json`: 47/47, expliziter Subprozessabschluss Exit 0 in 50,361 Sekunden. Der vorherige Lauf `final-functional.log` hat ebenfalls eine vollständige 47/47-Passzusammenfassung, sein nachträglich abgeholter Shellmonitor meldete jedoch 143; dieser erste Prozessabschluss bleibt separat als ungeklärt erhalten. 15 echte SQL-/Rollengegenfälle; acht Dateiclient-/HTTP-/Purge-/Accountworkerfälle; neun SQL-gestützte Sources-/Membership-Clientfälle; 15 tatsächliche Page-/Metadata-Ausführungen für Location, Props und Vehicles mit synthetischen Datensätzen.
- `migration-parity.log`: eine vollständige lokale Anwendung und Rücknahme bestanden. 13 eng geänderte bestehende Funktionskörper, deren OID/Owner/ACL unverändert; alte Tabellenmetadaten und gelesene Runtime-/Reviewpins unverändert. Keine Behauptung vollständiger Hosted-Schemaparität.
- `codec-tests.log`: 60/60, Exit 0 am separaten Codeccommit 19c5a8cb; Originalparser unverändert. Überlappende Wiederholungen nicht addieren.
- `adjacent-final.log`: 77/77, Exit 0 mit den fünf tatsächlichen angrenzenden Bibliotheks-, Projekt-, Native37-Reader-, Lösch- und Restore-Testdateien. Die schon separat ausgeführten 15 Restorefälle sind darin enthalten.
- `restore-current-dispatch.log`: 15/15, Exit 0 mit echten alten Restore-/Account-/HTTP-/binären Wiederherstellungsfällen; leere synthetische neue Projektregistry bindet die beiden tatsächlichen neuen Delegationsfunktionen ein. Neue Projektgates werden zusätzlich über den vollständigen aktuellen lokalen Katalog geprüft.
- ESLint Exit 0; zuletzt eine bereits bestehende ungenutzte NextResponse-Testvariable. Voller gemeinsamer Next-/TypeScriptbau, 17 neue UI-Sprachkataloge und tatsächlich gerenderte UI liegen nach Integration bei WEB/Root. Die reinen 15 Pagefälle ersetzen keinen Browser-/Gerätetest.

Gefundene Fehler und Gegenbelege bleiben erhalten: SQL-Variable CURRENT_ROLE kollidierte mit reserviertem Namen und ließ Viewer schreiben (durch member_role ersetzt); neuer Client ließ version:1 im Mutation-Envelope aus (ergänzt); ungeteilter neuer Container wurde beim Accountcleanup nicht abgeräumt (enger bestehender Abschluss erweitert); Props gab explizit private Produktionscredits aus (vor öffentlicher Projektion gefiltert). Die Großschreibungsprobe einer ListingUUID scheiterte zuerst mit 400, nicht 404; neue SourceIDs werden gezielt normalisiert. NUL-Notizen werden vor JSONB abgewiesen.

Prüfablauffehler getrennt: fehlende Loader-/Transform-/Migrationsvariablen in ersten alten Suites; synthetischer direkt publizierter Seed vom echten Moderationstrigger korrekt verweigert; gemeinsamer Accounttest traf noch gültige Uploadtickets eines vorherigen Tests und meldete idle (lokale Uhrbedingungen für diesen Fall berichtigt). Diese ersten Ergebnisse werden nicht als erfolgreich verbucht. Standalone-Typprüfung scheiterte zunächst an Heapgrenze (134), späterer Lauf endete 143 ohne Diagnose; kein bestandener Vollbau daraus.

Keine gehostete Anwendung dieser Migration, Veröffentlichung, echte Einladung, Kundendatenmutation, native Installation oder physische Geräteprüfung. Die endgültige Datenbankprüfung und ihre gebundenen Freigaben erfolgen erst am integrierten Kandidaten. Die bestehende sharedAccount-Prüfgrenze ist keine Zusage vollständiger automatischer Löschung geteilter Konten oder Anbieter-/Sicherungskopien.

## Unabhängige Client-Vertragsnachprüfung

Nach der ersten Übergabe hat APP einen engen Antwortparser-Rand gefunden: bekannte Felder wurden validiert, unbekannte Felder aber durchgereicht; Enum-Konvertierung akzeptierte teilweise Arrays. Exakte Schlüsselmengen und primitive Strings sind nun für Quellen, Verweise, Mitglieder, kleine Profile, Einladungen und Projektrollen verpflichtend. 23 reine Gegen-/Positivfälle sowie neun erneut ausgeführte echte SQL-/HTTP-Sourcefälle bestehen zusammen als 32/32 mit explizitem Exit 0/8,753 Sekunden (`client-and-source-bound.log`, `client-and-source-process.safe.json`). Die neun Sourcefälle überlappen mit dem 47er-Lauf. Gezieltes ESLint bestanden. Die Datenbankmigration ist unverändert; keine Behauptung einer zuvor vorhandenen Server-Datenweitergabe.

Die Veröffentlichung des früheren Workspacepakets ist keine Freigabe dieses neuen Rollen-/Quellenpakets. Kandidat, Integration, Vorschau und lokaler vollständiger Bau sind autorisiert; gehostete Migration/Freigabepins, Hauptstandmerge und Veröffentlichung bleiben bis zur frischen Freigabe dieses fertigen Nachfolgers aus.
