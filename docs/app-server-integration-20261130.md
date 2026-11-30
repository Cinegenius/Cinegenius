# Gemeinsamer App-Serverkandidat: Integration und spätere Freischaltung

Stand: 30. November 2026, Europe/Berlin. **Isolierte Quellintegration; keine Veröffentlichung, Migration, Aktivierung oder Geräteinstallation.** Die Freigabe zum Bauen ist keine Produktionsfreigabe.

## Gebundener Stand

Regulärer Merge von `db5dd4d9cc76223c900ee89c2d7646bce83a9bc3` (einschließlich `324eb5925136616d2947ee54d628c050269d58c5`) in `b5faffd0a43f666e67d9e4df11e02ea6786ce938`, auf `codex/app-server-integration-20261130`. Der direkte Teamdatei-Vorgänger bleibt separat erhalten. Frisch gelesenes Remote-main ist `5a241e83f006dad1f81dc0076aec46a4c981b854`; beide Produktionsaliase zeigen READY auf `1d1899d3b3340f28d39c8cd43630f46e8f1cead4`, Deployment `dpl_8GAYHzbcvvihusntSBqbADG2hAfe`. Keine Änderungen an main oder der separaten Genie-Diagnose.

Die vier Konflikte betreffen nur additive Statusabschnitte. Alle25 unveränderten Performance-Quelldateien und114 übrigen Teamdatei-/Shots-/Account-Quelldateien stimmen bytegenau mit ihren Ownerständen überein. Die17 Sprachkataloge wurden gegen beide Eltern und die gemeinsame Basis semantisch geprüft. Zwei zusätzliche Teständerungen: Der gemeinsame Account-/Shots-Test lädt jetzt auch die echte Performance-Migration und prüft die Entwertung alter Projektseiten nach Kontolöschung. Die bestehende Jobs-/Projekt-Sprachfixture erhält sieben Zeilen für bislang fehlende native Inaktiv-Adapter und echte reine Geohilfen; Metadaten dürfen die Detail-Serienabfrage ausdrücklich nicht aufrufen. Keine Erwartungen oder Produktquellen abgeschwächt. Keine Änderung an nativen Quellen, Navigation, UI-Verträgen oder den von WEB bestätigten Account-/Clerk-Routen.

Prüfbelege, Manifest und finaler Commit: `/srv/cinegenius/handoffs/20261130-app-server-integration/`. Der abschließende [Prüfbericht](test-reports/app-server-integration-2026-11-30.md) trennt neue Integrationsläufe von älteren Ownerbelegen. Frühere Dokumente zu getrennten Kandidaten bleiben zeitgebundene Historie.

## Frischer Produktionspreflight: ausschließlich Metadaten

Der Supabase-Managementweg bestätigte `transaction_read_only=on`. Gelesen wurden Tabellen-/Spalten-/Funktions-/Trigger-/RLS-/Constraintdefinitionen, Bucketkonfiguration und das Vorhandensein des Migrationsregisters. Keine privaten Konten, Dateien, Storageobjektzeilen oder Medienbytes gelesen; keine Geschäfts-RPC ausgeführt. Die erste Prüfskriptfassung behandelte den erfolgreichen HTTP201 fälschlich als Fehlschlag; der korrigierte Lauf akzeptiert200/201 und verlangt weiterhin den nachgewiesenen Read-only-Modus. Dieser reine Prüfskriptfehler änderte keine Daten oder Produktquellen.

- `account_erasure_private`, `shots_private`, Teamdateitabellen und Projektseitenrevision/RPC sind nicht vorhanden. Keiner der39 in den neun Migrationen neu angelegten Tabellennamen kollidiert mit dem aktuellen Katalog. Das ist kein Nachweis unbekannter Datenbestände oder vollständiger Laufzeitkompatibilität.
- Die34 explizit geprüften erforderlichen Vorgängerspalten sind vorhanden, einschließlich Serien/Metadaten, Projektantworten, Bildinventur, Ghost-/Profil-/Homies- und Report-/Auditangaben. Die fünf vorhandenen Team-/Messaging-Funktionsdefinitionen stimmen in ihrer kanonischen DB-Darstellung exakt mit der getesteten Vorgängerfassung überein. Insbesondere wird kein unbekannter neuerer `workspace_teams_v1` überschrieben.
- Die neuen Buckets `workspace-team-files` und `shots-ephemeral-v1` fehlen. Der vorhandene `protected-media`-Bucket ist privat,4MiB, JPEG/PNG/WebP. Die Shots-/Teamgrenzen ersetzen diese bestehenden Bildgrenzen nicht.
- `reports_target_type_check` erlaubt derzeit user/listing/review. Die geprüfte Shots-v2-Migration erweitert dies gezielt; Melderechte und vorhandene Constraints bleiben Teil der Nachprüfung.
- Das historische `supabase_migrations.schema_migrations`-Register fehlt. Keine Historie erfinden, keine pauschale Nachregistrierung und kein allgemeines `db push`.
- Metadaten der24 vorhandenen Vercel-Einstellungen wurden ohne Entschlüsselung gelesen. Teamdatei-, Reconcile-, Shots-/Account-/Purge-Cron- und Projektpaging-Schalter sowie der eigene Projektcursor-Schlüssel fehlen; sie sind damit nach den expliziten Laufzeitbedingungen nicht freigegeben. Gmail und bestehende Geheimnisse wurden nicht geändert.

Die Belege gelten für ihren gespeicherten UTC-Zeitpunkt. Vor einem späteren Liveauftrag erneut prüfen; daraus folgt keine zukünftige Leere, aktuelle Sicherung oder Last-/Geräteabnahme.

## Die neun gezielten Migrationen

Erforderlich sind die acht bereits gebundenen Teamdatei-/Account-/Shots-Migrationen plus die Projektbeschleunigung. Eine getestete Reihenfolge ist unten angegeben. Die Projektmigration ist unabhängig von der Dateianlage, muss aber **vor** finalen Strukturfreigaben liegen, da sie weitere Trigger ergänzt.

| Reihenfolge | Quelldatei unter supabase/migrations | SHA-256 | Abhängigkeit/Bedeutung |
| --- | --- | --- | --- |
| 1 | `20261118231930_shots_ephemeral_v1.sql` | `e84f0e971f70dfa1b7f208dbf2d59c324a4b21fc1a6199afb44428cf5d003a48` | Shots-Grundlage; alter v1-Worker darf zwischenzeitlich nicht laufen. |
| 2 | `20261125165142_account_erasure_requests.sql` | `8ea59306c891779b4ea1572cf6d8442bff31c13db5e7109667f372e2859fa034` | Zentraler Accountauftrag, anfangs deaktivierte Betriebsregel. |
| 3 | `20261126084543_workspace_team_files.sql` | `704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411` | Teamordner, Versionen, Reservierungen, privater Bucket. |
| 4 | `20261126130731_workspace_team_file_erasure_addon.sql` | `d52cdc252c0c39192473b3865e29c7ab87964ad3e56a8006e1b339db9b2decbf` | Account-/Writer-Anschluss; ersetzt gezielt workspace_teams_v1. |
| 5 | `20261127113835_workspace_team_file_permanent_delete.sql` | `5661b0413d9f140a6db6be8996266f2cf05f613ecfc8978ca6a96eab19b161be` | Dauerhafte Löschsperren und bereinigte Belegmetadaten. |
| 6 | `20261130195935_shots_private_archive_v2.sql` | `bedcfdb9c7483d6a1c7b1c40d7d8237bec1eb0c8d9aa0cd1eb330c262e83e094` | Aktuelle24h-Öffentlichkeit mit privatem Archiv; ersetzt alte Ablauf-Löschung. |
| 7 | `20261130203354_account_erasure_shots_bridge.sql` | `b5016b4f8eea7621e997896894aa0d310b621e76a3ef19d0e422374d84642a0e` | Atomare Bindung eigener Shots/Repairjobs an den zentralen Accountauftrag. |
| 8 | `20261130205757_workspace_team_file_reconcile_v2.sql` | `b91855d54ebea184b2fdedb32c88ce48795c945c070de3d3b152e2581c02214d` | Nur lesende Wiederaufnahme ursprünglicher Reservierungen; unveränderliche Originalversion. |
| 9 | `20261130190416_app_project_browse_pages.sql` | `ade8fe68ee514ba45be87929091e14da4cf641d4dcdb41cf6d093b7b85476ae5` | Projektseiten-/Sichtbarkeitsrevision; vor endgültiger Schema-/Team-/Shot-Strukturfreigabe. |

Das endgültige Ausführungsartefakt erst gegen den frisch nachgeprüften Katalog und mit ausdrücklichem Auftrag vorbereiten. Quellen enthalten teilweise eigene BEGIN/COMMIT-Hüllen: Für einen gemeinsamen atomaren Ablauf dürfen diese nicht unbesehen ineinander verschachtelt werden. Ausschließlich die tatsächlichen äußeren Hüllen kontrolliert entfernen, Originalhashes und abgeleiteten Ausführungshash getrennt binden; keine PL/pgSQL-Blöcke verändern. Nach Fehler oder unklarem ACK Katalog nachlesen, nicht blind wiederholen. Keine nachfolgende CLI-Registrierung als vermeintlich vollständige Historie ausgeben.

## Reihenfolge einer später ausdrücklich beauftragten Bereitstellung

1. Frische Hauptstand-/Alias-/Katalogprüfung, konkrete Sicherungs-/Wiederherstellungsbelege und Rücknahmeplan. Änderungen an vorhandenen Funktionen, Constraints, Storagepolicies und Triggern vorab sichern. Sperr- und Schreiblast des gemeinsamen Projekt-Revisionsdatensatzes beurteilen; kein Produktionslasttest wurde hier durchgeführt. Quelle sauber auf aktuelles main integrieren; keine erzwungene Historie.
2. Betriebsentscheidungen und Nachweise vor der Veröffentlichung verbindlich klären: tatsächliche Backup-/Anbieter-/Belegfristen, Verantwortliche für Prüffälle und Moderation, Writer-/Storage-Abschlussverhalten, Kontolöschmitteilungen, Clerk-Webhooksubscription. Keine synthetischen Testfristen übernehmen. Keine bestehenden Geheimnisse neu erzeugen.
3. Ausschließlich den vollständig geprüften Schema-Verbund anwenden, während neue Upload-/Workerfunktionen aus bleiben. Unmittelbar danach Rollen/Grants, RLS/Storagepolicies, private Buckets, Reportconstraint, Guardtrigger, Funktionsdefinitionen und vorhandene Daten-/Rechteinvarianten nachprüfen. Diese Ausführung und Bestandsdatenprüfung sind **nicht** Teil des heutigen Metadatenauftrags.
4. **Schema vor Code:** `protected-media-server` benutzt den gemeinsamen Writer auch bei ausgeschalteter Teamdateiansicht. Fehlendes Schema würde normale geschützte Bild-Uploads abbrechen. Account-/Clerk benötigen zusätzlich den vollständigen Shots-/Account-Verbund; kein alter Sofortlöschweg oder Schema-Fallback. Vollständige Staging-/Providerprüfung und signierte freigegebene Quelle vor dem normalen geschützten Release (`main = origin/main`, richtige Projektidentität, `npm run deploy:production`).
5. Der Account-/Clerk-Nachfolger ist **nicht durch die Teamflags geschützt**: Er nimmt Löschaufträge bereits bei deaktivierter Betriebsregel an; der Worker bleibt dann stehen. Daher darf der Gesamtstand nicht mit „alle Flags aus, damit fertig“ freigegeben werden. Die genehmigte Betriebsregel, aktuelle Strukturfreigaben nach sämtlichen neun Migrationen, Writer-Nachweis und ein funktionierender, beobachteter Bearbeitungsweg sind zwingende Rolloutbedingungen. Offene Aufträge dürfen nicht unbegrenzt in einer stillgelegten Warteschlange verbleiben. Ohne diese Nachweise bleibt der Livegang des gesamten Kandidaten zurückgestellt.
6. Nach dem gebundenen Writerstand dessen tatsächlichen Einführungszeitpunkt und belegte Abschlussfrist erfassen; keine Rückdatierung oder geschätzte Anbietergrenze. Konto-/Team-/Shot-Fingerprints ausschließlich aus den abschließend überprüften Funktionen, Triggern und Tabellen freigeben. Nur dann Account-/Purge-Verarbeitung und ihre Überwachung nach ausdrücklicher Aktivierungsfreigabe bereitstellen. Vorhandene Pending-/Unknown-Vorgänge bleiben geschützt; ein Timeout gilt nicht als beendeter Upload.
7. Funktionen einzeln aktivieren und abnehmen (Tabelle unten). Neue produktive Testobjekte, Kontolöschungen, Nachrichten oder E-Mails erfordern einen dazu passenden konkreten Auftrag. Echte zwei Konten, Anmeldung, Widerruf, Sessionwechsel, schlechte Netze und Gerätewiederaufnahme getrennt von lokalen Tests nachweisen. Keine App-Store-Bereitschaft allein aus Compiler/HTTP200 ableiten.

## Getrennte Funktionsschalter und Nachweise

| Bereich | Vor Aktivierung | Freigabe/Nachprüfung |
| --- | --- | --- |
| Teamdateien | Vollständiges Schema, privater Bucket, aktueller gemeinsamer Writer, Rechte-/Session-/Purge-Wachen | `WORK_TEAM_FILES_ENABLED`; schützt auch den Stage-Cleanup-Cron. Native ConfigGET → Liste → Reserve → PUT → Commit → Download mit eigenen freigegebenen Testdaten prüfen. |
| Reconcile-v2 | Teamdateien plus Migration20261130205757 | `WORK_TEAM_FILES_RECONCILE_V2_ENABLED` zusätzlich; Neulogin/neuere Fremdversion müssen den ursprünglichen Upload lesen. Niemals registriert oder vollständig entfernt bleibt unresolved. |
| Endgültige Dateibereinigung | Geprüfte Auswahl/Revision/Lease, Providerabwesenheit, aktuelle Struktur-/Writerfreigabe | `WORK_TEAM_FILES_PURGE_CRON_ENABLED`; Abbruch ist keine Mutation, Unknown ist kein Erfolg. |
| Zentrale Kontolöschung | Betriebsregel mit realen Fristen, aktuelle Schema-/Team-/Shotfreigaben, Provider-/Mail-/Clerknachweise, funktionierende Cleanup-Worker | `ACCOUNT_ERASURE_CRON_ENABLED` plus DB-Betriebsregel; HTTP202 bestätigt nur Annahme. Eigene Shots/Repairjobs vor Identität, fremde Versionen/Katalog erhalten. |
| Shots | v1 und v2 gemeinsam, private Buckets/Reports/Moderation; Cleanup und bestehende Nachprüfungen laufen nachweislich | `SHOTS_CLEANUP_CRON_ENABLED`, DB `enabled` und `cleanup_ready`; frisches `publishReady` und Schedulererfolge. 24h öffentlich, privat bis bewusster Löschung/Kontolöschung; keine alte30h-Löschsemantik. |
| Projektseiten | Migration20261130190416, Last-/Lockbeurteilung, eigener sicher gespeicherter Cursor-Schlüssel mit mindestens32Zeichen | `APP_PROJECT_BROWSE_ENABLED` und `PROJECT_BROWSE_CURSOR_SECRET`. Echter Back-/Work-Rückweg, Konto/Sprache/Revision und ordinary-web-Fallback prüfen. Keine Userdaten im History-/Local-/SessionStorage. |

Bestehenden CRON_SECRET erhalten. Neu eingetragene Zeitpläne und Antworten mit `status: disabled` sind keine Funktionsabnahme. Website-/App-Grenzen und Smart-Admin-/Genie-Betarechte werden nicht erweitert.

## Fehler und Rücknahme

Bei unklaren Mutationsergebnissen erst Beleg/Katalog nachlesen. Keine automatischen Wiederholungen von Migrationen, Löschungen oder Uploads. Neue Einstiege kontrolliert sperren, ausstehende berechtigte Löschungen weiter verfolgen. Keine Buckets/Accounts/Belege löschen, keine alte Shots-v1-Ablauflöschung und keinen alten direkten Accountlöschweg wieder aktivieren. Die zwei Shots-DB-Schalter sperren auch das Privatarchiv; eine Abschaltung hat deshalb sichtbare Folgen und ist keine reine Uploadpause. Der Projektpaging-Schalter kann den geprüften Bestandspfad wiederherstellen, ohne neue Daten zu löschen.

Eine native Installation, TestFlight/App-Store-Einreichung oder neue Provider-/Mailfreigabe folgt aus diesem Serverplan nicht. Mac bleibt nativer Owner; WEB bleibt Owner der übernommenen Shots-/Account-Quellen.
