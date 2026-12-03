# Teamdateien und endgültige Löschung · aktueller Serverkandidat

## Auftrag und tatsächlicher Veröffentlichungsstand

Markus hat „stell live“ durch die ausdrückliche Auswahl **„Beides“** auf Shots-Fotoeditor und Teamkandidat bezogen. Diese Freigabe ist vorhanden; eine erneute gleiche Veröffentlichungsfrage ist nicht erforderlich. Der unabhängige Shots-Editor ist als `7af1620b` live. Dieser Teamkandidat ist **nicht veröffentlicht, nicht migriert und nicht aktiviert**. Native **1.0(21)** bleibt unverändert installiert; kein neuer signierter Bau, keine Geräteaktion.

Neue direkte Vorgabe: **„keine sicherung was gelöscht ist ist gelöscht“**. Teamdateien, Ordner und ganze Teams erhalten keinen Produkt-Papierkorb und keinen Wiederherstellungsweg. Der Löschumfang umfasst die zugehörigen Teamchats und Anhänge. Eigene private „Meins“-Originale bleiben nach der vorher bestätigten Regel erhalten. Dauerhafte minimale ID-/Pfadsperren verhindern Wiederholung und späte Uploads; sie sind keine Sicherung des gelöschten Inhalts. Die Vorgabe ist kein Auftrag zur pauschalen Löschung aller Infrastrukturbackups oder Quellarchive.

## Quellen und gezielte Übernahme

Isolierte Branch `codex/app-team-release-20261203`, Basis aktueller veröffentlichter Hauptstand `7af1620b0a34b0f41e3e9f8b69edfd107b6700a1`. Ausgangspunkt ist der erhaltene Teamstand `f048cffa92df808a4b17834cccc44a624b762279`; kein Merge seiner alten vollständigen Branch. 104 ausgewählte Produktpfade wurden dreifach gegen die gemeinsame Basis übernommen, ergänzt um ausschließlich die drei Team-/Account-Namensräume der 17 aktuellen Kataloge, den lesbaren eingebetteten Teamhost, die exakten Schedulerpfade und aktuelle Tests.

Erhalten sind der veröffentlichte Shots-Fotoeditor, Firmenübersicht, Einrichtungsstatus, Reminder-Verwaltung und Tokenfilterung. Unveröffentlichtes Projektpaging, alte Shots-Dateien, rechtliche Texte und native Quellen wurden nicht übernommen. Die aktuelle eigene Erinnerungsliste wird erst nach validierter dauerhafter Kontolöschannahme exakt über `user_id` gelöscht; derselbe Schritt wird im Worker vor weiterem Fortschritt wiederholt. Fehler geben 503 statt falschem Erfolg, die bereits angenommene Operation bleibt wiederholbar. Fremde Erinnerungszeilen bleiben unverändert.

Die drei neuen Scheduler erreichen durch den tatsächlichen Proxy ausschließlich als exakter GET ihren eigenen Secret-/Produktions-/Featurecheck. HEAD, andere Methoden und Nachbarpfade bleiben geschützt. Bestehende Schedules bleiben erhalten. Der zentrale Account-/signierte Clerk-Weg ersetzt den direkten früheren Shots-Hook erst in diesem unveröffentlichten Kandidaten. Die SQL-Bridge wartet auf bestätigte Shots-Bereinigung vor Identitätsverlust.

## Rechte und Schnittstellen

Aktive Mitglieder können ausschließlich ihre ursprünglich selbst hochgeladenen Dateien endgültig löschen; aktive Admins sämtliche Dateien, rekursive Ordner und das gesamte Team. `uploaded_by` bleibt der Eigentümer auch nach neuer Version, Umbenennung oder Verschiebung. Vorschau und Bestätigung sind an aktuelle Sitzung, Konto, Team, Adminrolle, Revision und Umfang gebunden. 202 bedeutet nur angenommen; Abschluss erst nach unabhängiger bestätigter Bereinigung. Bei verlorener Antwort erfolgt Statusprüfung, kein automatischer zweiter Löschauftrag. Unklare Providerantworten und unbekannte Schreiber sind kein Abwesenheitsbeleg.

Vorhandene Datei-v1- und Reconcile-v2-Verträge bleiben erhalten. Das getrennte minimale Upload-Disposition-Format gibt nur `unresolved`/`deleting`/`deleted` für eigene Uploads zurück, ohne fremde Metadaten oder neue Schreibrechte. Bearbeitbare Grundriss-/Shotmaker-Originale benötigen die zusätzliche Dokumentfähigkeit. Native21-Dateifähigkeiten sind davon getrennt; der neuere native Journal-/Dokumentkandidat ist nicht installiert. Formate, Versionsgrenzen und Konto-/Team-/Lease-Prüfungen werden nicht aufgeweicht.

## Prüfungen

Originalbelege liegen unter `/srv/cinegenius/handoffs/20261203-app-release/`:

- Der breite erste Integrationslauf enthält 606 Fälle: 571 bestanden, 35 fehlgeschlagen. Die Fehler betreffen alte Testadapter: ausgelassene nicht beauftragte Projektpaging-Migration, neuer Reminder-Löschschritt, aktueller Sentry-Import, tatsächlicher Storage-Abwesenheitshelfer und neue React-Zustände/Komponente. Originalfehlerlog bleibt erhalten.
- 48 gezielte Account-/Team-/Shots-Nachprüfungen bestanden nach Korrektur dieser Testgrenzen. 90 ergänzende Adapter-/Proxy-/Scheduler-/UI-Fälle bestanden, darunter sechs neue Tests der vollständigen tatsächlichen Proxy→Handler-Kette. Kein Umgehen der Produktwächter und keine Abschwächung der fremden Konto-/Dateirechte. Der gesonderte 28er-Accountlauf und zwei aktuellen Account-Routefälle überlappen diese Suiten; Zahlen nicht addieren.
- Der erste vollständige Next-/TypeScript-Bau bestand mit 2155 unveränderten Eingaben, 17 Katalogen und 22 Designprüfungen. Vier reine Testdateien wurden anschließend korrigiert/ergänzt; der gesonderte Nachbeleg weist sie aus. Kein Produktdelta in dieser Zwischenstufe.
- 42 Komponenten-Browserkonfigurationen mit tatsächlichem AppChrome, Teamoberfläche, Dialog, Entwurfswarteschlange und aktuellem CSS bestanden: Chromium/WebKit, alle 17 Kataloge, kleine Breiten, verlorene Antwort, Rechte-/Kontowechsel und erst bestätigter Abschluss. Anmeldung, Team und Netzwerkantworten sind ausdrücklich synthetisch.
- Bei zusätzlicher visueller Sichtung war im hellen WebKit-Dialog bei 320×330 px fremder Seitentext durch die Materialfläche sichtbar. Der enge Nachfolger verwendet für Datei-, Ordner- und Teamlöschbestätigungen die vorhandene opake Themefarbe; übrige Karten und Dialoge bleiben unverändert. Forced Colors verwendet weiterhin Canvas. 44 gezielte UI-Regressionsfälle bestanden. Vollbau und erneute Browserabnahme des Nachfolgers werden separat unter `team-r3/` gebunden; der erste grüne Funktionslauf allein ist kein visueller Abschluss.
- Mac-Root hat sechs kritische Account-/Reminder-/Clerk-/Proxyquellen und zusätzliche tatsächliche Cronhelper unabhängig gelesen und gebunden. Keine neuen konkreten Blocker in diesem engen Scope; kein eigener erneut ausgeführter Provider-/DB-/Compilerbeleg daraus.

SQLs behalten die exakten ursprünglichen Bytes; eine bereits im Ausgangskandidaten vorhandene leere EOF-Zeile ist keine neu bereinigte Migration. Kein privates Benutzerfoto oder Kundendatensatz wurde als Testfixture verwendet. Echte Anmeldung, Zwei-Konten-Bedienung, Providerlöschung und iPhone-Abnahme fehlen weiterhin.

## Produktionsvorprüfung und notwendige Schritte

Nur lesende Metadatenprüfung: vorhandenes Shots-Schema aktiv; neues Account-/Teamdatei-/Purge-Schema und privater Teamdateibucket fehlen. 32 neue Tabellennamen kollidieren nicht; neun bestehende Team-/Messaging-Funktionsdefinitionen sind gegenüber der früheren Vorprüfung unverändert. Kein Migrationsregister vorhanden, deshalb kein pauschaler Schema-Push. Keine privaten Zeilen, Storageobjekte oder Dateibytes gelesen. Acht genaue notwendige Migrationen mit SHA256 stehen in `team-migration-plan.safe.json`; bereits aktive Shots-Migrationen werden nicht wiederholt.

1. Tatsächliche Provider-/Aufbewahrungsregeln des zentralen Kontolöschsystems ermitteln und konfigurieren. Synthetische Nullwerte aus Tests sind keine Produktionswerte.
2. Wiederherstellung so absichern, dass vor jedem erneuten Lesen/Schreiben die aktuellen irreversiblen Löschsperren wieder angewandt sind. Dafür fehlen ein tatsächlich maßgeblicher minimaler Sperrbestand außerhalb des zurückgesetzten Datenbankzustands und eine isolierte Wiederherstellungsprobe. Ein altes Backup der Sperrtabelle allein reicht nicht.
3. Tatsächliche Provider-Endfristen laufender Uploadtickets und bekannte Writergrenzen prüfen. Unbekannte alte Schreiber bleiben in Prüfung, kein erfundener Karenzwert.
4. Vor Migration aktuelle Struktur-/Rechte-/Storageaufnahme wiederholen, acht genaue Migrationen gezielt anwenden und danach aktuelle Schema-/Policyfingerprints bestätigen. Gemeinsamer Bildwriter benötigt das vollständige Schema vor seinem Release.
5. Maschinenanmeldung, tatsächlichen Scheduler, begrenzte Providerbereinigung und späte Uploads mit ausdrücklich synthetischen Inhalten prüfen; erst danach veröffentlichen/aktivieren und unabhängig nachlesen.

Der zentrale Kontoweg nimmt dauerhafte Anfragen unabhängig vom Teamflag an. Eine Veröffentlichung mit deaktiviertem oder unkonfiguriertem Kontoworker wäre deshalb ein unvollständiger Löschbetrieb; „Teamflag aus“ ist kein ausreichender Freigabetrick.

## Sicherungen: Vorgabe und reale Grenze

Die aktuelle nur lesende Provideraufnahme zeigt sieben bestehende tägliche Datenbanksicherungen. Das beweist weder den maximalen tatsächlichen Aufbewahrungszeitraum noch eine erfolgreich geprüfte Wiederherstellung. Laut [Supabase-Primärdokumentation](https://supabase.com/docs/guides/platform/backups) werden Storage-Dateibytes nicht in Datenbanksicherungen mitgesichert; ein Datenbank-Restore stellt gelöschte Storageobjekte nicht wieder her. Text, Chats und Metadaten können dagegen in älteren Datenbankzuständen liegen. Die dort dokumentierten planabhängigen sichtbaren Backupfenster sind kein belegter sofortiger physischer Löschtermin bei allen Dienstleistern.

Die Vorgabe „gelöscht bleibt gelöscht“ ist verbindlich aufgenommen. Es wurde weder ein Papierkorb ergänzt noch eine sofortige restlose Löschung aus allen Anbieterbeständen behauptet. Die fehlende Betriebs-/Restoreprüfung ist technische Arbeit des Entwicklungsteams. Markus muss keine abstrakten Nachweisdokumente beschaffen; seine Veröffentlichungsfreigabe ist bereits vorhanden.


## Aufbewahrte Darstellungsnachprüfungen

Der erste R2-Opacitytest schlug tatsächlich fehl: die gemeinsame Materialregel hatte höhere CSS-Spezifität als der neue Hintergrundselektor. Der Fehler wurde nicht ausgefiltert. R3 setzt stattdessen ausschließlich im konkreten Löschdialog die bereits verwendete Materialfüllung auf die bestehende opake Themefarbe; die gemeinsame Materialregel bleibt zuständig. Zwei R2-Kontrastmodusfälle waren zuvor in Chromium bestanden, gelten aber nicht automatisch als R3-Abnahme. Alte Builds, Screenshots und Fehlerbelege bleiben getrennt erhalten.


## R3-Abschlussbindung

Der vollständige R3-Next-/TypeScript-Bau ist bestanden: 2155 unveränderte Eingaben, 99,35 Sekunden. Die opake Fläche ist im tatsächlichen Chromium- und WebKit-Dialog geprüft und der helle 320×330-Screenshot zusätzlich angesehen. Zwei eigene Chromium-Konfigurationen mit erzwungenen Systemfarben messen tatsächlich Canvas=weiß und CanvasText=schwarz, nicht bloß CSS-Quelltext; `forced-color-adjust:auto` bleibt erhalten.

Der R3-Browserprozess endete nach 28 abgeschlossenen fehlerfreien Konfigurationen mit SIGTERM/143 ohne Produktassertion; Ursache nicht belegt. Die 14 verbleibenden Konfigurationen sind getrennt unter `team-r3-resume/` erfolgreich abgeschlossen. 2155 Eingaben, transpilierte Module und CSS sind bytegleich gebunden; abgeschlossene Fälle werden nicht erneut gezählt. Der endgültige Beleg `team-receipt.safe.json` bindet alle 42 Fälle (28+14), die zwei getrennten Kontrastmodusfälle, den Vollbau, die unveränderten acht Migrationen und die sechs unveränderten unabhängig geprüften kritischen Quellen. Dies ist keine behauptete unterbrechungsfreie Einzelabnahme.
