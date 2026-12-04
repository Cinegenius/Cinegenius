# Betreute Angebote · 4. Dezember 2026

## Auftrag und Status

Markus beauftragt eine interne Anwendung mit persönlichen Mitarbeiterkonten statt gemeinsamem Supportlogin. Hauptadmins sehen alle Länder, andere Mitarbeitende nur ausdrücklich zugewiesene Servicebereiche. Er hat „stell auch live“ freigegeben, den Opel in Johanniskirchen ausdrücklich Deutschland zugeordnet und die Übernahme auf das eigene Supportteam beschränkt. Er verlangt außerdem einen einfachen Inseratsweg. Veröffentlicht und gezielt übernommen am 04.12.2026, 12:47 Uhr MEZ: Runtime `a3d5b9de451dc3e10694f076f540c38bf3c46763` / Deployment `dpl_Gf717W3Axjsp7RK2rRaKpYrSPriH`, alle vier .co/.de-Adressen READY.

## Bedienung

`/services/offers` ist über die Adminübersicht und den bestehenden Servicebereich erreichbar. Kompakte, serverseitig gefilterte Liste mit Land, Stadt, Service, Anbieterakte und Freigabestatus; 30 Einträge je Seite. Suche und Filter wirken vor dem Paging. Keine zusätzlichen Mitarbeiterrechte werden vergeben.

„Angebot anlegen“ benötigt Land/Service und Titel, beim Marktservice zusätzlich den Angebotsbereich. Eine leere private Kontaktakte entsteht atomar; eine bestehende Akte kann optional ausgewählt werden. Anschließend normale Angebotsangaben, Bilder, Preise und freiwillige Produktionsdetails. Speichern bleibt ein Entwurf, Einreichen nutzt die bestehende Moderation. Fehlende Orts-/Kategorie-/Auftragsangaben werden angezeigt. Private Kontakte sind für den Entwurf keine Pflicht.

„Öffentliches Inserat“ und „Interne Anbieterakte“ sind getrennte Reiter. Die Akte enthält mehrere Ansprechpartner, E-Mail, Telefon, Sprache, ausschließlich HTTPS-Links, Notizen und Betreuungsabsprachen. Diese Daten liegen nicht in öffentlichen Inseratsmetadaten. Listen projizieren nur Aktenname und Hinweis auf vorhandene Kontakte. Öffentliche Anbieter bleiben CineGenius Location Service bzw. CineGenius Marktservice. Auch Tiere nutzen den gemeinsamen Marktservice-Kontaktweg.

## Eigentum, Bilder und Kontolöschung

Neue und ausdrücklich übernommene Angebote gehören einer festen, nicht anmeldbaren Serviceidentität. Der bearbeitende Mitarbeiter bleibt Akteur, nicht Eigentümer. Länderrechte werden bei jeder Abfrage und Speicherung geprüft; Konto-/Rechtewechsel entfernen die private Ansicht. Aktive Lösch-/Wiederherstellungssperren schließen auch wieder eingespielte Mitarbeiterrechte aus.

Uploads haben vor dem Speichern ein privates Journal mit Akteur, Sitzung, Ziel, Länderbereich, Revision, Pfad und Datei-Hash. Commit prüft aktuellen Zugriff und kanonischen Medienbezug; nach externem Transfer wird die identische aktive Clerk-Sitzung erneut geprüft. Eine verlorene Bestätigung wird anhand des exakten Journals, Elternangebots und heruntergeladenen Datei-Hashes bestätigt. Der allgemeine Medienleser bleibt unverändert. Bildvorschauen prüfen Zugriff und Sitzung nach dem Download erneut.

Ein gelöschtes Angebot lässt ungeklärte Uploadjournale mit ursprünglicher Ziel-ID erhalten. Bei gesperrtem Akteur kann der bestehende Schreibschutz die Löschung ausdrücklich zurückweisen. Ungeklärte Uploads bleiben in der Kontolöschung in Prüfung; eine vollständige automatische Bereinigung abgebrochener Uploads wird nicht behauptet. Bei geklärten gemeinsamen Angeboten werden Mitarbeiterzuschreibungen über die tatsächliche Löschlease anonymisiert, ohne Inhalt/Freigabe zu löschen. Alte Support-Medien behalten Eigentümer und Pfade; das Supportkonto wird nicht gelöscht. Vorhandene Unterhaltungen behalten ihren bisherigen Zugriff; neue Anfragen laufen über den Service.

## Begrenzte Übernahme

Der private Operatorplan enthält genau 23 frisch gelesene IDs des ausdrücklich bestätigten Supportkontos: 21 Locations und zwei Fahrzeuge. Bestehende Angebote anderer Mitglieder sind ausgeschlossen. Zulässige Änderungen je Angebot: technischer Eigentümer, Entfernung des persönlichen Kontakt-Snapshots und ausschließlich beim bestätigten Opel das zuvor fehlende Land DE. IDs, Texte, Bilder, Bildpfade, öffentliche Freigaben und URLs bleiben erhalten. 23 private Akten mit zunächst leeren Kontakten/Links, passende Länderbereiche und Zuordnungen entstehen. Die interne Auftragsnotiz dokumentiert Markus’ Übernahmeauftrag und erfindet keine ursprüngliche Anbietervereinbarung.

Vor der Übernahme werden vollständige Datensätze verglichen. Änderungen seit der Vorschau stoppen die gesamte Transaktion. Alle übrigen Inserate, bestehenden Serviceakten, Rechte, Unterhaltungen und Medien werden auf Unverändertheit geprüft. Keine Kundenmail oder neue Veröffentlichung eines bisher privaten Angebots.

## Schema und Betriebsprüfung

Gezielte Migration: `20261204110300_service_offer_workspace.sql`. Eine private Uploadtabelle, eine private Links-Spalte, sechs neue Funktionskörper, zwei ausdrücklich umbenannte private Vorgänger und drei gezielt erweiterte bestehende Funktionen. Kein breiter Datenbankabgleich.

Die gehostete Rollbackprobe prüft alle 114 bisherigen öffentlichen Tabellen einschließlich Daten, RLS, Tabellen-/Spaltenrechten und Policies. Alte Funktionskörper und Trigger außerhalb des engen Änderungsumfangs bleiben unverändert. Die neuen Funktionen sind nur für die vorgesehene Serverrolle erreichbar; der private Inventarvorgänger bleibt auch ihr entzogen. Neue Uploadtabelle ohne öffentliche Rechte/Policies, mit aktiviertem Akteurschutz.

Der Produktivvorlauf zeigte bereits vor dieser Änderung einen Account-/Team-Fingerprint-Drift nach der vorherigen Länderübersicht-Korrektur: `active_ready=false`. Deren fünf Funktionskörper wurden gegen den unabhängigen vorigen Veröffentlichungsbeleg abgeglichen. Die neue gemeinsame Schemafreigabe verwendet die exakt in der Rollbackprobe geprüften Account-/Teamwerte. Kein neuer Löschauftrag, keine Workerprobe mit möglicher Kundenwirkung und keine pauschale Löschabschlussfreigabe.

Der bestehende Purge-Fingerprint bindet global alle Fremdschlüssel samt interner OID. Die beiden neuen Upload-Fremdschlüssel ändern ihn deshalb. Die Probe prüft exakt Quelle/Ziel/Spalten, SET NULL bzw. NO ACTION, UPDATE/MATCH/Deferrability/Validierung und alle alten FK-Metadaten. Ein temporärer Prüffingerprint schließt nur diese zwei nachgewiesenen OIDs aus und muss den alten Hash ergeben. Nur der geprüfte Reviewhash wird atomar nachgeführt. Produktive Fingerprintfunktion, Flags, Writerzeiten, Karenz, Evidence, Providerfristen und bestehende Aufträge bleiben erhalten. Restorehash bleibt gleich; Account-/Team-Pins für den späteren Restoreoperator werden als neuer gebundener Stand dokumentiert. Kein echter Restore wird ausgeführt.

## Nachweise und Grenzen

- 160 Fachfälle bestanden: neue Anlage/Privatakte/Länderrechte/CAS, tatsächliches SQL unter service_role, Bilder-Replay/Sitzungswechsel und bestehende Service-/Admin-/Medienwege. Die SQL-Fixture ergänzt Testrechte; exakte Produktionsrechte werden deshalb zusätzlich gehostet geprüft.
- 36 Komponenten-Browserkonfigurationen: Chromium/WebKit, 17 Sprachen, deutsch zusätzlich 393/1280px mit Speichern/Fehler/Wiederholen, privaten Links, einfacher Anlage und Rechteentzug. Synthetische Daten, keine echte Clerk-Anmeldung. Standard Playwright verwendet, da keine Browser-Plugin-Werkzeuge verfügbar waren.
- 17 Sprachkataloge einschließlich einfacher Anlage, vollständiger lokaler Next-/TypeScript-Bau und 22 Designfälle bestanden.
- Unabhängige APP-Gegenprüfung der Rechte-, Upload-, Lösch- und Wiederherstellungsgrenzen. Zwei konkrete Befunde (verlorene Uploadbestätigung, Sitzungsrevalidierung) behoben; vier Medienfälle und fünf API-Fälle unabhängig nachgeprüft.
- Erster Medien-Harnesslauf scheiterte am isolierten Importresolver, gezielt korrigiert; früherer allgemeiner Testaufruf benötigte vorhandenen Aliasloader und zwei dokumentierte SQL-Fixturepfade. Keine Produktfehler aus diesen Harnessabbrüchen behauptet.
- Gehostete Proben brachen zunächst bei der zusätzlichen Purge-Abhängigkeit und danach bei einem mehrdeutigen Variablennamen im Operator-Prüfskript ab. Beide wurden vor produktiver Anwendung erklärt/korrigiert. Die Proben enden ausschließlich mit ROLLBACK.
- Ein früher lokaler Bau wurde für Markus’ zusätzlichen Wunsch nach einfacherer Anlage beendet. Ausschließlich der vollständige Nachfolger gilt als Baunachweis.

Echte Mitarbeiterspeicherung, echte Provider-Anmeldung und physische Gerätebedienung bleiben getrennte Prüfgrenzen. Keine native Quelle/Installation geändert. Nachweise unter `/srv/cinegenius/handoffs/20261204-service-offer-workspace/`; produktive Details und Übernahmepläne bleiben privat.

## Tatsächlicher Abschluss

Die kombinierte Schema-/Übernahmetransaktion wurde am 4. Dezember 2026 um 11:39:12 UTC bestätigt. Ihre vollständige Rollbackprobe und das angewandte SQL unterscheiden sich ausschließlich im letzten ROLLBACK/COMMIT. Enge Vollzeilenprüfung: genau 21 Locations und zwei Fahrzeuge des Supportkontos, einmal bewusst bestätigtes DE, keine übrigen Inseratsänderungen. Alle bisherigen Rechte und sonstigen Inhalte bleiben innerhalb der Transaktion erhalten. 23 private Akten mit leeren Kontakten/Links und vier passende Bereiche wurden ergänzt; bestehende Bereiche bleiben erhalten. 22 Angebote bleiben öffentlich, ein Entwurf bleibt privat. Keine alte Veröffentlichung wurde neu ausgelöst.

Unabhängige DB-Nachlese: alle 25 relevanten Funktionen einschließlich Körper, Owner, ACL, Suchpfad und Ausführungsrechte exakt; Journal-RLS und Actor-Guard bestätigt. Alle 23 Vollzeilen erneut rekonstruiert, Bindungen/Akten vollständig. Keine zeitgleiche Tabellenabweichung zum Applynachzustand in dieser Nachlese. Die 91 vorherigen Bildzugriffsentscheidungen bleiben gleich (85 öffentlich, sechs privat). 13 ausschließlich lesende beziehungsweise verweigerte PostgREST-Proben erfolgreich; Security-Advisors vor/nach exakt gleich.

Der endgültige Prüfabschnitt bricht bei active_ready IS DISTINCT FROM true oder closure_ready IS DISTINCT FROM false ab. Geprüfte Pins: database `49d0f18b082da6adf098686397b2bbef`, team `007edc4b75592baaefdde91b7559c1d5`; Restore unverändert. Purge-Hash entspricht dem überprüften tatsächlichen Wert, nur die zwei neuen exakt verifizierten FK-Identitäten erklären die Änderung. Runtimeflags, Policy, Writerzeiten, Providerfristen und bestehende Aufträge unverändert. Der neue Operator liegt versioniert unter `/srv/cinegenius/handoffs/20261204-service-offer-workspace/restore-operator/`; vier eingefrorene Quellen bytegleich zu den neuen Pins und main, Ledger-/Credentialpfade unverändert. Nur Quellen-/Syntaxprüfung dieses Nachfolgers; historische offene Restore-Abweisung im Runbook ausdrücklich als Vorgängerbeleg gekennzeichnet. Kein tatsächlicher Restore-/Claim-/Quarantäneaufruf.

Guarded Produktion aus sauberem main=origin/main: vollständiger gehosteter Next-/TypeScript-Bau erfolgreich. 2572 Eingaben und alle 42 Umgebungsmetadaten unverändert. 66 anonyme Live-HTTP-Fälle prüfen unter anderem alle 23 übernommenen Angebotsseiten, den weiterhin privaten Entwurf, sichtbare Serviceidentität, geschützte Einstiege und Originalbilder. 24 Live-Browserfälle in Chromium/WebKit bei 393/1280px mit frischem Kontext, geladenem Anmeldesystem und abgeklungenen Skriptanfragen; sichtbare Serviceanbieter und geladene Angebotsbilder geprüft. Keine echte Mitarbeiterspeicherung, Nachricht, Kundenfreigabe oder physische Gerätebedienung behauptet.

Beleg: `/srv/cinegenius/handoffs/20261204-service-offer-workspace/production/receipt.safe.json`. Private Datensätze/Operatorpläne bleiben außerhalb Git.
