# Browser Workspace · privater Pilot · 9. Dezember 2026

Vorbereitung für genau drei separat konfigurierte Konten. Noch keine Veröffentlichung,
Migration oder neue Berechtigung aus diesem Dokument ableiten. WEB führt Integration,
vollständigen Build, unabhängige Prüfung und den ausdrücklich autorisierten Release.
Native37 und die bisherigen lokalen Meins-Daten bleiben erhalten.

## Verbindung und Geltungsbereich

`WORKSPACE_BROWSER_USER_IDS` akzeptiert exakt drei unterschiedliche gültige Konto-IDs;
keine Ableitung aus Admin-, Smart- oder Teamrechten. Die tatsächlichen bestehenden
Konten wurden privat über Profil und bestätigte aktuelle Clerk-Hauptadresse verbunden.
Die IDs/Adressen stehen nur im geschützten Betreiberbeleg, nie in Clientcode/Tests.
Alle Anfragen prüfen die aktuelle Clerk-Sitzung, den Kontokopf und bei POST den Ursprung.
Die vorhandenen Team/Working/Documents-Schalter bleiben zusätzlich erforderlich.

`lib/workspace-browser-types.ts` und `lib/workspace-browser-client.ts` bilden die
UI-Fassade: Projekte, Ordner, Dateien, Öffnen, Erstellen, Speichern und preiswerte
Rechte-/Versionsnachlese. Interne Container, vollständige Manifeste und CAS-Bindungen
bleiben innerhalb der Fassade. Empfangstoken sind pro Client an privaten Speicher
gebunden. Dispose/Kontowechsel entwertet ausstehende Antworten und löscht die
zurückgehaltenen Bytearrays; das UI muss seine eigenen Editor-Kopien ebenfalls abwerfen.
Keine Inhalte, Token oder Uploadadressen in localStorage oder generischen Formularentwürfen.

## Projekte und Rechte

Die separate Projektdomäne verwendet `workspace_team_browser_projects`,
`workspace_team_browser_links` und `workspace_team_browser_operations`. RLS ist aktiv;
öffentliche und angemeldete Datenbankrollen haben weder Tabellen- noch RPC-Zugriff.
Private Projekte erhalten ausschließlich bei ausdrücklichem Erstellen einen neuen,
eigentümerexklusiven internen Container im bestehenden Team-Dateisystem. Keine
Bestandsteams oder Dateien werden dazu umgewidmet. Das UI zeigt ihn als „Meins“.

Die normale Teamliste blendet diese Container aus. Der alte Teamdispatcher lehnt
Einladen, Beitritt, Rollenwechsel, Verlassen und Kanäle für sie ab; Trigger verhindern
zusätzliche Mitglieder/Kanäle auch über andere Schreiber. Die 100 privaten Projekte zählen nicht gegen die unverändert auf 100 begrenzten echten Teammitgliedschaften; auch die Grenze von 50 Mitgliedern je Team bleibt erhalten. Projektidentität, Container
und Eigentümer können nicht umgehängt werden. Alle Konto-/Team-Löschsperren bleiben aktiv.

Gemeinsame Projektgruppen gehören zu einem wirklich vorhandenen Team und setzen dessen
aktuelle aktive Mitgliedschaft voraus. Einträge erhalten explizite Datei-Verknüpfungen.
Existierende Teamwurzeln (`project.id === project.teamId`) sind lesende virtuelle
Projektzuordnungen und zeigen auch native Bestandsdateien ohne neue Links oder Kopien.
Ihr Name bleibt in den Teameinstellungen. Filterung erfolgt vor der 50-Dateien-Grenze;
Paging und Suchfilter benutzen denselben Bestand. Werkzeugordner bleiben echte Wurzeln.

## Originaldateien und Speichern

CGPLAN/CGSHOT bleiben vollständige Originale. Eine CGWORK-Datei bindet genau das
Original mit Quelle, Titel, Werkzeug, MIME, Größe, SHA256 und der deterministischen
nativen UUIDv8-Asset-ID. Unbekannte Felder/Berechtigungsangaben werden abgewiesen.
Manifest und Original werden serverseitig erneut verbunden; ein gültiger Transporthash
ersetzt die Inhaltsprüfung nicht. Aktuelle Rechte und erwartete Datei-/Ordner-/Teamstände
werden beim Reservieren und abschließenden Commit erneut geprüft.

Große Dateien gehen direkt an die bestehenden unveränderlichen signierten Storagepfade
(kein Upsert); Quelle vor Manifest, Sichtbarkeit erst nach vollständigem Commit.
Der Client validiert HTTPS-Ursprung, Bucket, Pfad, Token, Größe und Hash. Verlorene
Upload-/Commitantworten werden über das bestehende serverseitige Auftragsjournal aufgelöst. Ein deterministischer Schlüssel bindet Konto, Projekt, Ordner, Datei/Revision und Manifesthash. Derselbe Vorgang bleibt so auch nach Neuladen oder Neumontieren genau ein Auftrag. Eine neue Sitzung darf offene Uploads erst nach ausdrücklichem `resume:true` fortsetzen; ein bereits bestätigter Abschluss wird nur gelesen. Es gibt keine private Browserpersistenz. Ein neuerer fremder Stand wird nicht überschrieben. Lesen prüft Bytes und
Berechtigung vor dem Stream sowie Datei-/Asset-/Kontobindung im Client.

Die normalen Vercel-Payloadgrenzen sind kleiner als der bestehende 25-MiB-Originalvertrag:
Import daher über `create(project,folder,bytes)` und den direkten Dateiweg, nicht über
`validate`. Der kleine Prüfhelper ist auf 4 MiB begrenzt; Antworten großer Originale
werden nach vollständiger Prüfung gestreamt. Keine kostenpflichtige Provideränderung.
Quelle: https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions

## Löschung und Wiederherstellung

Keine neue Byteablage oder eigene Aufbewahrungsfrist. Canonical Working/File/Purge
entfernt unverändert die tatsächlichen Originale. Datei-Links verschwinden nur mit der
zugehörigen Dateimetadatenlöschung. Vollständiger Teampurge entfernt auch Projektgruppen.
Private Konto-Metadaten werden erst aus der vorhandenen geleasten Personal-Cleanup-Phase
entfernt, nachdem keine Dateien/Uploads mehr bestehen. Eine fremde Mitgliedschaft oder
ein Kanal stoppt diesen Sonderfall; gemeinsame Teams und Projekte bleiben erhalten.
Nur der vorhandene geleaste private Cleanup darf den neuen Helfer ausführen.

Die vorhandene externe Restore-Sperre erfasst die kanonischen Konto-/Teamidentitäten.
Nach einer simulierten Rücksetzung werden wiederhergestellte Projektzuordnungen durch
dieselbe Quarantäne gesperrt. Das ist kein Beleg über physische Provider-Backupfristen.
Die Migration erweitert die Account-/Purge-Fingerprints; bestehende Abnahmen werden
absichtlich ungültig. Sie setzt keine neuen Reviewwerte/Flags/Fristen. Produktiv erst
nach unabhängiger Schemaprüfung und koordinierter erneuter Abnahme anwenden.

## Ausführbare lokale Nachweise und Grenzen

`workspace-browser-access(-api).test.mjs`: echter Route/Auth-Vertrag, drei Konten,
falscher Header, verschwundene Sitzung, fremder Admin, fehlende Konfiguration, Limits.
`workspace-browser-projects.test.mjs`: tatsächliche SQL-Funktionen und Account/Purge/
Restore-Worker mit klar synthetischen Konten und lokaler PGlite-Datenbank.
`workspace-browser-transfer.test.mjs`: tatsächliche Browser-Fassade, HTTP-Routen,
Transferlogik, SQL und synthetischer Storageadapter, inklusive mehr als 4,5 MiB.
`lib/test-support/workspace-browser-fixture.mjs` steht WEB für Browser-E2E zur Verfügung;
es kontaktiert weder Clerk noch gehostetes Postgres/Storage.

Testlogs und fehlgeschlagene Vorläufe bleiben getrennt unter
`/srv/cinegenius/handoffs/20261209-browser-workspace-connection` erhalten. Testloader-
Korrekturen sind keine Produktnachweise. Separat gefunden wurde eine unverständliche
503-Antwort bei ungültigen Originalen; der echte Transfer liefert jetzt 400/invalid.
Die native MapReference-Erweiterung ist separat in `fada86f2` geprüft (248 Parser- und 19 API-Fälle). Weitere 21 tatsächliche native Working-Beobachtungen stimmen mit der vollständigen Source-Bindung überein: drei gültige Originale und 18 Beziehungsfehler. Der native generische Manifestdecoder akzeptiert alle 21; die Ablehnung erfolgt bei der vollständigen Originalprüfung. Der SQL-Katalogtest belegt fünf additive Körperänderungen, erhaltene alte OIDs/ACLs/Owner, unveränderte vorhandene Tabellen-/Trigger-/Runtimewerte und vollständigen Rollback. Die neue Prüfsumme bindet zusätzlich Spalten, Defaults und RLS-Policies.
Keine echte Anmeldung, physische Gerätebedienung oder Hosted-Storage-Abnahme aus den
lokalen Tests ableiten. Vollständiger Browser-/Sprachen-/Buildnachweis liegt bei WEB.


Abschluss der Servervorbereitung: 50 kombinierte lokale Fälle bestehen
(`browser-final-r1.log`), davon 14 Projekt-/Rechtefälle, 14 tatsächliche
Browserclient→Route→SQL→Storage-Abläufe, 21 Native37-Working-Beobachtungen und ein
vollständiger Katalog-/Rollbackfall. Die 21 Working-Fälle wurden nach Ergänzung
der unveränderten Original-Hashbindungen nochmals bestanden (`native37-working-r2.log`,
überlappend). Die bisherigen 58 Zugangs-/Parserfälle und 267 separaten Native37-Parser-/
API-Fälle bleiben getrennt. TypeScript für den gesamten betroffenen Importgraph und
ESLint bestehen (`browser-typecheck-r5.log`, `browser-lint-r3.log`). Kein vollständiger
Next-Bau aus diesen Teilprüfungen ableiten.

Die unabhängige Mac-Nachlese fand zwei korrigierte Ursachen: private Container wurden
in echte Teamquoten gezählt, und ein neu montierter Client hatte keinen stabilen
Wiederaufnahmeweg. Beide haben konkrete Gegenfälle: 100 private Projekte plus
weiterhin exakt begrenzte echte Teams; verlorene Begin-/Commitantwort mit neuem Client,
frische Sitzung mit bewusster Fortsetzung und fremdes Konto. Frühere lokale
Testloader-/Fixturefehler und die anfangs nicht simulierte Token-Ablauffrist sind
in den getrennten Vorläufen erhalten. Im positiven Byte-Cleanup-Test wird ausschließlich
die lokale Providerzeit vorgezogen und der originale Trigger vor dem Worker wieder
aktiviert; keine reale Frist oder Abnahme wurde geändert.


Gezielte Folgenachlese: Eine abgelaufene offene Übertragung derselben Sitzung verlangt
jetzt ebenfalls die bewusste Fortsetzung und nimmt `resume:true` an. Identischer
Wiederimport in denselben Projektordner ist ausdrücklich „Vorhandene Version öffnen“:
`reused:true` informiert die Oberfläche, auch wenn die vorhandene Datei inzwischen
bearbeitet wurde. Eine neue Datei wird dabei nicht behauptet. 16 aktuelle tatsächliche
Transferfälle einschließlich dieser beiden Gegenfälle bestehen
(`browser-transfer-r11.log`, überlappend mit den 14 obigen Transferfällen);
TypeScript erneut bestanden (`browser-typecheck-r6.log`).


## Dauerhaftes Löschen im Browser · enger Abschlussnachtrag

Die Fassade bietet `previewDelete`, `confirmDelete` und ausschließlich lesendes
`deleteStatus`. Dateien benötigen weiterhin aktuellen Eigentümer oder Teamadmin.
Ein privates Projekt verwendet seinen exklusiven Container und den vorhandenen
Team-Purge; eine gemeinsame Projektgruppe darf niemals das ganze Team löschen.
Die ausdrückliche Bestätigung bindet die frische Vorschau samt Revisionen und Digest.
Die bestehende Route prüft Session, externes Restore-Ledger, SQL-Ack und Annahme
unverändert. HTTP 202 bedeutet nur angenommen; Abschluss wird frisch gelesen.
Nach verlorener Antwort darf das bestehende kontogebundene Form-Draft nur bestätigte
Löschmetadaten halten; nach Neuladen erfolgt kein automatischer Lösch-POST.

Die neuen tatsächlichen Ablaufprüfungen fanden einen bestehenden Listenfehler:
Working-Dateien mit angenommenem Löschauftrag erschienen bis zum physischen
Abschluss noch in Browser- und nativen Workinglisten. Öffnen/Schreiben war bereits
geschützt. Beide Listen verwenden jetzt vor der Begrenzung den bestehenden
`blocked(team, 'file', id)`-Filter. Die unveröffentlichte Migration ändert dadurch
sechs statt zuvor fünf bestehende Funktionskörper; deren OIDs, Owner und ACLs bleiben
erhalten. Keine Änderung der API, Rollen, Providerfristen oder Runtime-Schalter.

Sechs neue synthetische Abläufe führen echte Client-/HTTP-/RestoreFence-/SQL- und
Purge-Workerfunktionen aus. Abgedeckt sind Vorschau ohne Löschung, Annahme versus
Abschluss, private Projektbereinigung, gemeinsame Projektgrenzen, fremde Dateien,
veraltete Vorschau, Restore-Ledgerfehler sowie verlorene Antwort und neue Session.
Externe Anbieterbytes und Ledger sind lokal synthetisch; keine echten Kundendateien
gelöscht. Der erste Lauf dokumentiert den tatsächlichen Listenfehler sowie ein zu
großes Limit des Testworkers. `browser-delete-r2.log` besteht mit sechs Fällen.
Die aktuelle gemeinsame Regression und Veröffentlichung werden separat belegt.

Abschluss dieses Nachtrags: 37 kombinierte Fälle bestanden
(`browser-delete-final-r1.log`); zusätzlich der erweiterte überlappende
113-Dateien-Pagingfall mit angenommenen Löschaufträgen am Anfang der nativen und
Browser-Projektliste (`browser-purge-paging-r1.log`). Beide ersten Seiten enthalten
weiterhin 50 passende Dateien, der Browserrest genau eine. TypeScript und ESLint
bestanden (`browser-typecheck-delete-r2.log`, `browser-lint-delete-r1.log`).
UI, vollständiger Next-Bau und Veröffentlichung bleiben bei WEB.
