# Account erasure repair · 7 December 2026

**Published and active deletion verified; final provider/backup closure remains open.** Runtime `55b1232621e614b5d7e9581209be6a7c351a6011`, deployment `dpl_GHXAY85qcAodaTjYUBJsjSiR9qnq`, completed the guarded production release at 17:35:29 UTC. The later SQL-only successor `47df127a37aab8bb909cb50c068bdb307af99e4d` was applied with exact source and current-request guards; it did not require another website deployment.

The existing scheduled worker recorded active-data removal and identity deletion at **17:50:55 UTC**. The guarded active inventory is empty; a separate read from Clerk at **17:51:26 UTC** returned `404 resource_not_found` for the exact affected account. The request remains `needs_review / provider_review`, with no final completion timestamp. This is an actual account deletion observation, not a synthetic test or proof of removal from every backup/provider system. Final evidence: `/srv/cinegenius/handoffs/20261207-account-erasure-investigation/release/receipt.safe.json`.

Prepared against current main `38176b22`, preserving the company overview and Native36 companion. Production authorization and the explicit preservation of 23 managed service offers, 13 organizations and their 44 authored entries were supplied by Markus. The affected organizations have 101 entries in total; other authors' 57 entries are not re-created or attributed to the departing account.

## Concrete defect and change

The live worker called `shots_status`, but the deployed database dispatcher lacked that action and its durable domain binding. The existing deletion request therefore could not advance. The additive current-source Shots bridge preserves present Team Working, receipt and restore protections. Existing requests bind under a current lease; a missing or incomplete domain cannot be treated as erased.

Personal cleanup now removes own messages and attachments, memberships, friendships, profile interactions and reminder snapshots. Shared projects and peers' messages remain; personal authorship on retained shared parents is cleared. A foreign attachment on an own message preserves the attachment and neutralizes the own sender/text. Document objects use a separately validated `message-documents` manifest, and deletion acknowledgements bind both bucket and key. Own message images require exact owner, sender, source, reference, path and MIME agreement before Storage removal; their media journals are removed only after the recorded object removal. Late uploads remain blocked. Unsupported shared/business/provider records remain explicit review cases rather than a false completion.

## Authorized content handoff

149 shared images were copied to existing Location/Market service identities and an editorial service identity. Every destination was downloaded and matched to its recorded SHA-256 and byte size (28,802,270 bytes). The bounded transaction compares full original asset rows and full parent-row hashes, preserves null arrays and existing publication status, and changes only the approved account's shared image references and ownership/attribution. The regular leased erasure worker subsequently removed the 155 old-account objects (149 superseded shared copies and six personal objects). No unrelated member listings were transferred.

Post-deletion readback confirms all 23 managed offers still have existing parents and service owners, 13 organizations and 44 reassigned entries remain, and the other authors' 57 entries have unchanged full-row hashes. All 149 successor media records and objects remain; zero original account objects remain in the bound manifest. These are scoped evidence counts, not claims about unexamined provider backups. Existing organization publication states are preserved, including hidden entries.

## Unaccepted Team invitation follow-up

The first real cleanup stopped at an outstanding Team invitation. Migration `20261207174500_account_unaccepted_team_invites.sql` (SHA-256 `f27817a68bff59bed2e304b62af5aeaac339991e1c3e1f9cc57656c9601fd131`) changes only the existing leased personal-cleanup function: remove the affected account's membership row when `status = 'invited' AND joined_at IS NULL`. Teams, other memberships, active membership and stored joined membership remain protected. NULL establishes no stored join on the current invitation, not that the person never belonged historically.

The current worker/SQL suite passes 13 cases; an independent eight-case review overlaps four of those cases and is not added as a unique total. All 296 baseline function bodies were bound; only the intended helper body changed, preserving its OID, ACL, owner, configuration and definer status. Hosted rollback and actual apply were separately checked. The first rehearsal rejected a stale expected Team fingerprint; the first apply rolled back because the request had already changed to pending revision 26. The second exact-state apply preserved that pending request, bound the successor schema values, and the existing scheduled worker completed active removal. Failed attempts remain in the evidence directory.

Current Account pin: `01ce993397abfee5c4a29da6f36729bb`; Team: `052b26a9e3e5becc47bb883aa4e7becd`. Shots/Purge/Restore contracts remain unchanged from the applied bridge. The existing restore operator binding was updated to these exact pins; no restore or replay was performed.

## Verification and operation

Evidence is retained at `/srv/cinegenius/handoffs/20261207-account-erasure-investigation/`. The media R1 nullable comparison and null-array findings were corrected; R2 independently exercised 17 cases. Hosted rollback rehearsals preserve all existing function ACLs, existing content and runtime policy. The migration adds four private RLS tables and exactly three foreign keys. The purge fingerprint includes foreign-key OIDs: its actual committed value must be bound only after the allowed structural delta is verified, never copied from a rolled-back rehearsal.

Targeted checks include 21 current Shots bridge cases, 10 merged current worker/SQL cases, three file-manifest cases, 46 Team worker cases, 28 historical API cases using the actual successor acknowledgement body, and the existing service/UI/locale/webhook/mail/restore checks. Initial test harness failures (missing fixture SQL variables and the new import/acknowledgement contract) and failed rollback harness attempts remain recorded separately. Provider behavior is synthetic in local worker tests; real deletion progress is a separate production observation.

The first complete Next/TypeScript build passed with 3,659 unchanged inputs in 149.77 seconds. The final complete build after the message-image fix passed in 94.103 seconds with 3,660 unchanged inputs. All 17 locale catalogs and 22 design checks passed. The normal guarded hosted build/release passed with exit 0 in 186.376 seconds; all 3,660 inputs and 42 environment metadata records remained unchanged. An intervening build exit 143 has no established cause and is not counted as a pass.

22 live HTTP checks cover both .co entry points, public pages, protected endpoints and successor media behavior. A hidden organization's image correctly remains unavailable. .de is provider READY alias metadata only. The later SQL-only invitation repair has its separate worker/SQL/catalog evidence above; no new full website build is claimed for that migration.

PostHog's connector again refused the required `action:read` scope. Private account deletion is not inferred from absent analytics. No new tracking is enabled.

## Explicit remaining boundary

Active personal cleanup is distinct from final provider/backup closure. Existing closure policy remains disabled, with backup/provider/receipt periods NULL. Seven observed provider backup records do not establish a seven-day expiry contract. Shared backups were not deleted wholesale; the private deletion journal and restore-deny ledger remain for completion and restoration protection. No retention period or final deletion confirmation is invented. Shared business content explicitly preserved by Markus remains administered by CineGenius main admins. There is no new authenticated browser, physical-device, backup-restore or real new-user deletion test in this release. The existing real-account deletion is independently verified above.
