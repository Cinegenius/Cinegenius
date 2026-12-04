# Team folders and complete working documents — 4 December 2026

The app can save a complete editable tool document to its real Team folder and let a colleague continue the same document. Finished files retain the existing Team upload/download route. This candidate includes the previously unactivated Team file, deletion and account-cleanup prerequisites, selectively integrated onto `ad3c2a1a260552ca4564edf87950c528780d432d`; it does not replace the current website with an old branch.

## User behavior

- Every existing and new Team receives stable folders for floor plans, Shotmaker, Continuity, call sheets, screenplays, schedules, production templates and analysis. Existing system IDs and custom folder names remain. Deliberately deleted tool folders are not silently recreated.
- Editable documents contain the original structured document and its referenced original assets. Partially uploaded bundles are invisible. One atomic manifest commit publishes a complete revision.
- A colleague opens a local incoming copy and explicitly saves a new revision to the same Team root. Concurrent saves require the exact selected head; a changed head causes a conflict and retains the unsaved work. This is revision-based continuation, not simultaneous live text editing.
- Original creator and last editor are distinct. Editing does not transfer the creator's deletion ownership. The UI shows the creator for finished files and creator/last editor for working documents.
- Members permanently delete their own files; active admins may delete all Team files, folders and the Team. Private Meins originals remain independent.
- Finished PDF/export and editable working-copy actions use the actual supported tool routes. Continuity and Shotmaker retain their existing direct Team export paths; other finished exports can be uploaded through the common Team file route. Do not describe every tool as having an identical one-screen PDF-to-Team chooser.

## Protocol and access

Working documents use a separately opted-in protocol. Legacy lists, four-tool hints and reconcile-v2 keep their closed shapes. The old client does not receive unsupported editable manifests. New tool folders are returned only through the new opted-in listing.

The original file/version/upload identities remain canonical. The request binds account, active membership, Team, folder, selected file/head, expected revision, exact asset identities, SHA-256 and size. Direct protected-media originals are immutable; the final manifest names only assets from the same canonical file. HEIC is limited to canonical Team originals and still requires native ImageIO validation; the server does not claim a full HEIC image decoder.

Lost reserve/commit replies are resolved through durable status. A fresh session must explicitly resume an unfinished upload before obtaining new write permission. Minimal deletion dispositions remain read-only: unresolved or deleting never becomes deleted/notCommitted. Account, scope and lifecycle changes invalidate stale selections and requests.

The native implementation separately covers eight tool families, 26 real materializer fixtures, durable save/download/import journals and the actual native-to-HTTP test route. Its unsigned complete SDK build is separate evidence; it is not an installed or physically accepted release.

## Cleanup and restoration boundary

The actual pinned Storage SDK's metadata `info` result proves absence only for the exact structured object-not-found result. Generic HTTP errors, missing permission, bucket errors or network failures do not prove deletion. Worker leases bind the reviewed schema, helper bodies, ACLs and configured inventory rows. Active cleanup is separate from final account closure. Unknown provider/backup end periods remain unknown and block final completion/mail, rather than becoming zero days.

Before durable destructive acceptance, the current canonical scope is read, a minimal intent is written and read back from a dedicated private store outside the restored database, then current session and scope are rechecked before the original database acceptance. No lock crosses provider I/O. An outside intent alone is neither current deletion, acceptance nor completion.

The independent store contains HMAC-derived technical subjects, a pinned ledger/project identity and a key-bound identity marker, without names, document bytes or content backups. Exact retries do not overwrite. A missing store, wrong key/identity, altered bytes or uncertain write blocks acceptance. DNS case is normalized using the URL parser; userinfo, query/fragment changes and foreign origins remain rejected.

Restore replay requires both website hosts in explicit maintenance and the provider Data API restricted to the empty closed schema. The operator never opens traffic automatically. A restored intent conservatively quarantines affected scopes. Canonical Team closure also blocks legacy chat/direct Team readers; account-derived Team provenance remains attached to the account proof, without inventing a Team intent. Quarantine retains old rows for operator review and never fabricates a deletion job/completion.

## Required unapplied migrations, in order

The first eight files are existing reviewed prerequisites that were not previously activated. The final four were generated with the pinned Supabase CLI; their exact hashes are checked by the reproducible test command.

1. `20261125165142_account_erasure_requests.sql`
2. `20261126084543_workspace_team_files.sql`
3. `20261126130731_workspace_team_file_erasure_addon.sql`
4. `20261127113835_workspace_team_file_permanent_delete.sql`
5. `20261130205757_workspace_team_file_reconcile_v2.sql`
6. `20261202160054_workspace_team_editable_documents.sql`
7. `20261203085421_workspace_team_permanent_delete.sql`
8. `20261203104132_workspace_team_layout.sql`
9. `20261204002241_team_working_documents.sql`
10. `20261204002242_account_active_cleanup.sql`
11. `20261204002243_restore_acceptance_fence.sql`
12. `20261204002244_restore_quarantine_gate.sql`

Run `npm run test:team-collaboration` for the isolated real-route/SDK/SQL suites, including the in-repository synthetic native fixture corpus. No production credentials are needed. Migration pins are in `scripts/team-collaboration-migrations.json`.

## Evidence and concrete limits

The preparation receipt and product delta are also retained in `docs/test-reports/team-collaboration-20261204/`. Originals are retained outside the checkout at `/srv/cinegenius/handoffs/20261203-team-collaboration/`.

- `final-server-checks-r4`: 772 targeted tests, all 17 catalogues/12,506 keys, design checks and actual whole-repository baseline lint comparison passed. Whole lint still has the same 38 pre-existing errors; it is not claimed green. Its subsequent build failed on one implicit cursor type. The single explicit annotation emits byte-identical JavaScript; the failure and correction remain recorded.
- `working-types-final-r62`: full nonincremental TypeScript check, exit 0.
- `working-full-build-r2`: full configured Next/TypeScript/page build exit 0 in 87.064 seconds; all 2,556 physical candidate inputs unchanged.
- `working-parent-browser-r7` and binding: actual parent/child, validators and draft hook, combined freshly compiled CSS; 34 Chromium/WebKit configurations over 17 languages, 306 checks, no page errors. Tests cover the eight folders, literal custom names, original author, exact native message, real Back, small/short viewports and account invalidation. Auth, API, navigation gate and native handler are controlled adapters; Navbar/BottomNav are inactive mocks. This is not a complete signed-in AppChrome/UIKit/physical-iPhone test.
- `production-rollback-probe-r2`: all twelve exact migrations executed against the actual hosted schema inside a deliberately rolled-back subtransaction. All three existing Teams had all eight tool folders (39 folders total). All six existing Team-table contents matched their original hash after rollback; new schema/table absent. No migration was permanently applied by this probe.
- `ledger-private-resource/provider-probe.safe.json`: actual SDK/provider immutable write, exact readback and retry; wrong key/origin rejected; anonymous HTTP 403. Only a synthetic technical intent was recorded. No content backup or live user deletion.
- Full old embedded PostgreSQL binary data directory restored in a separate process: original row returned, external intent survived, restored Team list/direct lookup/legacy chat denied, other Team preserved. This is not a hosted Supabase or provider-backup restoration test.

Earlier failed tests, bad fixture assumptions, TypeScript diagnostics and the first provider URL mismatch are retained. Overlapping suite counts must not be summed. No independent peer review, genuine multi-user login, physical phone interaction, VoiceOver or complete provider-backup erasure is claimed from these checks.

## Preparation status at this documentation checkpoint

Dedicated private store `cinegenius-app-restore-deny` in Frankfurt is provisioned and probed. Six purpose-specific production environment entries were added without replacing the original 28 entries. All credentials/configuration files are private and outside Git. Existing store, both live aliases and runtime `66866831` remain unchanged. No Team/account activation, permanent migration or native installation has occurred at this checkpoint. The final source-bound rerun also passed all 772 cases on exactly the same inputs as the successful build and browser run. Final activation and device evidence must be added as actual later outcomes.

## Actual release and activation — 4 December 2026

Am 4. Dezember um 03:26 MEZ ist der gezielte Teamverbund tatsächlich aktiviert: Runtime95d9c89e8059da61ae2622c59dad7e15954b6730 / dpl_DfmhXKjd6jCpaoqgRYEK2fWuxWnv, alle vier.co/.de-Aliase READY. Zwölf exakt geprüfte Migrationen angewandt; sechs bisherige Teamtabellen inhaltlich unverändert, drei bestehende Teams mit acht stabilen Werkzeugordnern. Vollständige bearbeitbare Originale/Assets, getrennte Ersteller-/Bearbeiteranzeige, genaue Versionskonflikte und Mitglied-eigene/Admin-alle-Löschrechte sind aktiviert. Die Teamlöschung wurde erst nach1805 tatsächlich verstrichenen Sekunden für alte unprotokollierte Chat-Schreiber freigeschaltet; keine Produktionslöschung oder künstliche Abschlussquittung zum Testen.

772 gezielte Fälle, vollständige lokale/gehostete Next-/TypeScript-Bauten,34 Komponenten-Konfigurationen/17Sprachen,22 aktuelle Live-HTTP- und19 Zugriffssperrenprüfungen sowie vier aktuelle Chromium/WebKit-Konfigurationen belegt. Vollständiger App-Bau 1.0(26) und separate Signatur-/Profilprüfung mit507Eingaben bestanden; installiert bleibt1.0(25), frische Home-/Gespeichert-Antwort für26 noch offen. Kein echter Zwei-Konten-/iPhone-/VoiceOver- oder gehosteter Backup-Restore-Nachweis. Gesamt-Lint behält38 exakt alte Fehler, keine neuen. Fertige PDF-/Exportwege unterscheiden sich je vorhandenem Werkzeug; keine universelle identische Ein-Knopf-Oberfläche oder gleichzeitige Live-Textbearbeitung behaupten.

Die dedizierte private Sperrbelegablage ist unabhängig von der Datenbank; tatsächlicher SDK-/Provider-Abgleich und Restore-Eingangssperre geprüft. Aktive Kontobereinigung ist freigegeben, endgültiger Kontoabschluss bei unbekannten Provider-/Sicherungsfristen bleibt gesperrt. Alle42 Einstellungen nach der ausdrücklich belegten Korrektur erhalten: Nur bei zwei bestehenden öffentlichen Supabasewerten wurde genau ein Zeilenumbruch entfernt; keine Schlüsselrotation, übrige40 unverändert. Der erste erfolgreiche Release blieb als Beleg erhalten; zweiter regulärer Release war diese reine Konfigurationskorrektur, kein Quellcode- oder Wiederholungsfehler. Alle2.556 lokalen Baueingaben bis zum Abschluss unverändert.

The immutable activation receipt is `docs/test-reports/team-collaboration-20261204/activation.safe.json`; its SHA-256 is `1e0218fe39351488bc2b8834df5b67f3efbb76e91bb4de229ad9d0cea310eb26`. Originals, deployed-configuration readback, actual scheduler records, read-only SDK object-absence probes and rollback-only hosted eight-tool tests are under `/srv/cinegenius/handoffs/20261203-team-collaboration/activation-r1/`. The restoration operator and operating runbook remain there with pinned source/schema identities. Actual open production correctly refuses restore entry; no live restore was performed.

Native26 source-mapSHA256 `ccd3f33f468519fbab90de1e68d75f8bccfdf19462d0b00c3f6faffda2164bda`, binarySHA256 `3072aced13464f053ef55aadc885d0195e0235567a61fc8140d408b43b3bcf5b`; exact two version changes after the frozen507-input functional candidate. Whole source backup has507 verified files. No phone call, install or physical acceptance has occurred for26.

## Actual native26 installation — 4 December 2026

Nach der frischen direkten Bereit-Bestätigung wurde der unveränderte signierte Appstand 1.0(26) regulär über Version25 installiert: Abschluss am4.Dezember2026 um09:28:20MEZ, normaler Apple-Start um09:28:29–30MEZ bestätigt. Alle sieben persistenten Ordner wurden unmittelbar zuvor frisch gesichert; alle292Dateien einschließlich15Grundrissarchiven waren vor dem ersten Start bytegleich,0Abweichungen. Keine Deinstallation oder Rücksetzung. Installierte Version und derselbe bekannte angeschlossene Telefonbestand wurden frisch geprüft; rohe Gerätedaten und Sicherungen bleiben privat auf dem Mac.

Enthalten sind die neuen gemeinsamen Arbeitsdateien für acht Werkzeugfamilien und der bereits aktivierte Teamserver. Die frische Serverprüfung08:26:29UTC bestätigt weiterhin Runtime95d9c89e / dpl_DfmhXKjd6jCpaoqgRYEK2fWuxWnv auf allen vier.co/.de-Adressen sowie die erforderlichen Team-/Arbeitsdatei-/Löschfähigkeiten. Es gab keinen neuen Serverrelease, keine neue Migration und keine produktiven Testlöschungen bei dieser Installation.

Apple bestätigt Installation und normalen Start, nicht die sichtbare Bedienung. Echte Anmeldung, Speichern/Öffnen mit zwei Teamkonten, Foto-/Videopicker, vollständige Work-Oberfläche, Geschwindigkeit und manuellesVoiceOver sind dadurch nicht abgenommen. Der Nutzer kann nun auf26 testen. Die ursprünglichen Vorbereitungs-/Installations-/Startbelege bleiben unverändert; der vom Server übernommene frühere Testumfangstext beschreibt ausdrücklich die damalige Vorbereitung und wird durch den tatsächlichen Installationsstatus im Abschluss ergänzt.

Original installation receipt SHA-256 `25d95b201260a4109a62f442735cb2477850aac4752ec8a01f5083cd01b31581`; original ordinary-launch receipt SHA-256 `fb1de4a694f7312b912011913f60ffa16fb09e3b99d3db28ea46b6a1269f079b`; fresh server companion SHA-256 `0314db6df4cd60db1e54fb63cd9b0d49b67d4cb8f7e14cbff2c519250bd7ba6d`. The first archive and separate-verifier receipts remain unchanged. The directly executed installer and launcher are retained with their actual hashes; no manual screen/UI observation or automated cloud-save claim is added.
