# Browser Workspace library — 10 December 2026

Prepared extension to the three-account browser pilot. WEB owns integration,
full build, and the one guarded production release. This document is not a
publication or physical-device receipt.

## Data contract

`WorkspaceMoodboard` in `lib/browser-workspace-moodboard.ts` is a closed,
version-1 browser-only JSON document: ordered note/image/link cards in a
responsive grid. It does not modify native `.cgplan`, `.cgshot`, `.cgwork`,
Working tool keys or Root tool folders. There is no invented native notes tool.
The exact content is kept as a private immutable regular file version,
`<document UUID>.cgmood.txt`, with small metadata bound to that exact file/version.
The 1 MiB document, 200-card, Unicode, URL and duplicate-key limits are enforced
on client and server. Importing IDs grants no access. External links are text and
explicit navigation, never server-side fetching or automatic previews.

`createWorkspaceBrowserLibraryClient` owns project-scoped listing, templates,
folders, moodboard open/create/CAS save, normal file upload/download, private
image upload, and explicit deletion. It is separate from the existing native
Working facade. Opaque receipt identity and the authenticated account bind each
save. Disposal forgets receipts and prevents late responses from being accepted.
Binary downloads verify selected version, size, hash and account/project headers.

Images go through the existing bounded image decoder and `storeProtectedMedia`.
The existing Team commit binds their canonical first parent to the immutable
file version. `image.assetId` is the canonical file ID, never a public/signed URL.
The image endpoint verifies the current project, active membership, file head
and pending purge before and after private Storage access; the UI uses
`MediaImage` without shared optimization. A second actual synthetic member is
exercised independently of the uploader. Account and project changes do not
reuse private responses. Removing a card does not delete an independently saved
image file that another board may reference; explicit file/project deletion
uses the canonical purge flow.

## Structure and retry

Film, commercial and education templates add only missing fixed folder keys.
Labels are supplied from the shared localized UI. Reapplying a template or
changing language never overwrites/renames existing folders or files. Existing
native system/tool roots remain intact. Shared project groups have a stable
mapped root. Folder creation returns its exact ID so lost acknowledgements do
not depend on names or top-level assumptions.

Regular uploads use existing immutable reservations, quotas, signed upload-only
tickets, content validation and CAS. Stable intent keys resolve lost replies.
Explicit resume always creates a fresh provider identity/generation because
regular receipts, session bindings and commit deadlines are immutable. The old
journal and cleanup remain intact; superseded generations cannot commit through
the browser or bypass its initial-file guard via generic upload endpoints.
A generic native text upload cannot replace a managed moodboard head.

Existing native moves of managed regular files into another project's hidden
folder are rejected atomically, preserving both usable lists. This release does
not provide cross-project file transfer. Native Working file behavior and
unmanaged regular files keep their existing paths. Template folder moves also
preserve project membership. Lists, counts and pagination use project and purge
predicates before LIMIT, not filtering a truncated Team page.

## Deletion and schema

Migration `20261210083010_browser_workspace_library.sql` adds three RLS tables,
five service-only invoker functions and two narrow triggers. It changes no
existing function body or native document format. New metadata cascades from canonical
folders, uploads, files and versions, so the existing actual purge and leased
account cleanup own byte deletion. No new retention period, backup service,
admin role, membership, feature flag or pilot account is introduced. Existing
restore quarantine and reviewed fingerprints still apply. Preview is read-only;
only explicit confirmation records deletion. Accepted/pending is not completed.

The final hosted schema application must be bound to an exact migration/source
hash, current account/team/purge/restore pins, unchanged old identities/ACLs and
current clean release. A rollback rehearsal precedes application. Refreshing
existing review pins after the proved additive delta must not enable closure or
change policy/flags. WEB must not release dependent UI before that receipt.

## Verification scope

Evidence directory: `/srv/cinegenius/handoffs/20261210-workspace-expansion/`.
The independent pure module suite has 34 cases. The library suite exercises real
facade/HTTP routes/SQL, the real protected-media writer, RestoreFence and cleanup
workers against local PGlite with clearly synthetic accounts, bytes, provider
storage and external ledger acknowledgements. Original failed reserve-envelope
checks and the fixture's overly narrow field-name parser are retained separately.
Independent review identified and fixed shared-folder lost-ACK lookup and
cross-project native-move consistency; focused regressions are included.

A fresh hosted catalog was exported read-only and reconstructed locally; local
rehearsal preserves all 301 existing public/account/purge function definitions
and identities and fully rolls back. This is not a claim of full local hosted
ACL/index parity. WEB separately verifies the full AppChrome/Navbar layout,
languages and real component flows. Actual human sign-ins, hosted customer
uploads, physical iPhone/Android use and native installation remain separate.

Final focused run: 54/54 cases passed (34 pure +20 library). All 3842 recorded
inputs stayed unchanged during that run; afterward only one test title was
corrected to describe its existing revision-change assertion precisely. The
earlier 89-case adjacent run also passed and overlaps these tests; do not sum
the totals. Product lint passed. Full application type/build checks remain WEB-owned.
