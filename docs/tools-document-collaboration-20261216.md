# Tools: document-scoped collaboration (prepared, not published)

Local/source implementation from `cee25bc8`. No hosted SQL, environment/pilot change,
main integration, deployment, customer invitation, native installation or Apple
upload is authorized by this implementation receipt. Old project/team/planning
storage and native formats remain present and are not converted or exposed by the
new Tools list. Existing documents require a separate explicit import/copy design;
no owner proxy, reparenting, broad project enrollment or ID equivalence is inferred.

## Closed protocol

All JSON requests use the existing authenticated session, `X-Team-Account`, same-
origin mutation boundary and no-store response policy. The tools caller verifies
an actual current Clerk account (missing/banned/locked fails closed), independently
of the unchanged legacy browser three-account pilot. Existing files/working/
documents runtime flags remain checked; this source does not turn them on.
Every successful JSON reply is `{version:1,accountId,...payload}` and also carries
`X-Team-Account`. Errors retain `{version:1,code,error}` and HTTP
400/401/403/404/409/410/413/429/503 semantics. JSON has an exact key set at each
mutation boundary; client-supplied verified/registration fields are rejected.

* `GET /api/work/tools/documents?tool=moodboard|plans|shotmaker|continuity&cursor=UUID&limit=1..50`
  returns `{documents,invitations,nextCursor}`. One ordered UUID cursor window
  covers accepted AND pending rows; pages never repeat the entire invitation set.
* `POST /api/work/tools/documents` body
  `{version:1,accountId,action:'create',p:{key,documentId,tool,title}}` returns
  `{document,transferContext}`. Initial title is trimmed, 1–80 characters. The
  caller-generated document UUID and idempotency key are immutable. A retry with
  changed input is a conflict. A new document is an empty private draft.
* `GET /api/work/tools/documents/{id}` returns `{document,transferContext}` after
  fresh current authority. No storage project ID is returned.
* `POST /api/work/tools/documents/{id}` supports only `action:'rename'` with
  `p:{key,revision,title}` for an unpublished draft. Saved titles come from verified
  committed native manifests/Moodboard content, atomically with the canonical
  version. There is no unconfirmed direct DELETE operation; permanent deletion
  continues to require the canonical preview/restore-fence/purge workflow.
* `GET /api/work/tools/accounts?search=NAME&cursor=user_ID` searches 2–80 literal
  name characters. It returns `{accounts,nextCursor}` in pages up to 20. Only
  canonical registered account IDs, current readable profiles and current
  messaging/privacy eligibility are considered; a selected identity is freshly
  checked against Clerk. No email lookup, account creation or private directory.
  Ghost/blocked/deleting/unreadable accounts are omitted; unavailable identity
  provider fails closed. Unsupported legacy avatar URLs become null; supported
  relative `/api/media/`, `/api/profile/`, `/avatars/` references stay private.
* `GET /api/work/tools/documents/{id}/members` returns `{document,members}`.
* `POST .../{id}/members` body `{version:1,accountId,action,p}` where
  `p:{key,revision,userId?,role?}`. Actions: `invite`/`set_role` require userId and
  `editor|viewer`; `remove` requires userId; `accept|decline|leave` have neither.
  Only the immutable owner invites/changes/removes people. Owner cannot be
  downgraded, removed, transferred, or silently promoted from an editor. Pending
  membership exposes invitation metadata only and grants no document/assets.
  Accept uses the current locked document revision, rechecks current recipient
  privacy, and an exact acknowledged retry is idempotent. Current rights precede
  every replay. Invitations are in-app state; no email/push delivery is claimed.

`ToolDocument` has exact fields
`id,tool,title,revision,role,state,file,canEdit,canInvite`. Public roles are
`owner|editor|viewer`, state `draft|ready`; file is null or
`{id,versionId,revision,modifiedAt}`. Capability booleans are authoritative: owner
and editor may temporarily be read-only. In particular a blocked/deleting owner
keeps existing collaborators read-only until a separate ownership review; no
promotion and no write/upload before that review. Accepted roles remain intact.

`transferContext` is private to client/native transfer code:
`{teamId,teamRevision,folderId,folderRevision,fileId,versionId,revision}`. Its file
triple describes a confirmed head only, all null while draft. An unconfirmed
reservation remains bound internally; the existing native journal resolves its
own exact file/bundle/key. These storage IDs are not project UI and are never
identified with a local project/source ID.

## Existing editors and native transfers

* `/documents/{id}/library` keeps the existing Moodboard library JSON actions and
  wire, except no template/create-folder/general-file operation. It lists exactly
  the one document folder. Only one `.cgmood.txt` root (board.id = document.id) and
  its private image/audio/video dependencies can be uploaded. Foreign documents,
  external folder IDs, ordinary PDF/text roots and arbitrary assets are rejected.
* `/documents/{id}/library/{fileId}` preserves private library version/revision/
  hash checks and binary headers; account-bound image reads are supported. Native
  bytes additionally have `X-Tool-Document:{documentUUID}`.
* `/documents/{id}/validate?tool=plans|shotmaker` uses the existing strict source
  parser, content hash and size bound, under current document authority.
* `/documents/{id}/working` preserves the existing generic CGWORK reservation,
  immutable upload journal, direct-upload ticket, parts, CAS and lost-ACK behavior.
  Native base POST uses `{version,accountId,p}`. The browser adapter additionally
  supports its existing `{version,accountId,action,p}` envelope. Native GET with
  `?team=...` is the exact original Working listing, without project/listing wrapper.
* Working suffixes: `config`, `features`, `uploads/{id}`,
  `uploads/{id}/resume|ticket|commit`, `uploads/resolve|disposition`,
  `files/{fileId}`, `files/{fileId}/metadata`. Inner request/response wire is the
  original generic transfer. The scoped gateway freshly binds every team/folder/
  root/bundle/version. The browser adapter receives a private synthetic project
  `{id:document.id,scope:'mine',title,revision,teamId:null,canEdit}` in the original
  project/listing framing; it is presentation compatibility, not authority.
* Browser source reads are also available at `/documents/{id}/files/{fileId}`.
  All verified byte responses preserve existing `X-Team-*` headers and add
  `X-Tool-Document`; binary is withheld until the second current-authority check.
* Original `.cgplan`, `.cgshot` and CGWORK v1 framing, all eight generic tool
  families, source IDs, manifests, deterministic asset IDs and media bindings
  remain unchanged. Only plans/shotmaker/continuity enter this new facade.
  CGWORK sourceID is content identity and may differ from cloud document ID; every
  source/manifest pair still has to match. Continuity uses the existing complete
  native series/photo/asset validator, not the browser one-source-asset adapter.

## Storage and preservation

One new immutable registry row owns one new hidden `scope:project` storage
container and one root file. No existing project/team identity is flipped.
The new document boundary is checked by the central legacy collaboration guard,
so a guessed old project/team/file/working/recovery API cannot bypass it. Hidden
containers are excluded from old project/team indexes. A file trigger rejects
second roots, foreign tools/folders and non-Moodboard dependencies. Original file/
version/upload identities, signed-upload final rechecks, same-file CGWORK links,
protected-media ledger, purge and account erasure remain canonical.

Registry/operation rows cascade from the canonical project; root/version/folder
references follow canonical deletion with SET NULL and immutable reserved root
identity. The owner is immutable and remains in guarded-table inventory. The new
registry account trigger guards insertion and actual owner-column writes, so
canonical FK maintenance does not require an exception in the existing account
write guard. Ordinary write gateways/file triggers reject owner-blocked documents.
Only the already leased account-erasure worker can perform its exact canonical
head/survivor/revision rewrite: existing request/token assertion, exact affected
file and complete allowed-field comparison. Unknown/expired/wrong leases confer
nothing. Shared erasure deliberately remains `needs_review`; no provider/backup
completion or automatic successor selection is introduced.

This migration changes no runtime/readiness/policy/retention flag or approval pin.
Hosted migration review, restore bindings, final integrated build, authenticated
browser/native/device validation and any publication remain separate work.

## Executed local evidence

19 new HTTP/SQL/private-byte cases passed on actual PostgreSQL 17.5, including
protected original+thumbnail Continuity transfer, independent native source ID,
CAS/lost ACK, pending denial/accept/revoke, combined pagination, legacy bypass,
canonical leased account cleanup and shared read-only review. The 23 existing
project collaboration/file/worker cases also passed with this migration installed.
A separate 51-case follow-up passed existing browser transfers and all 26 actual
native-produced CGWORK fixtures plus malformed framing/asset cases. The initial
combined adjacent invocation retained two harness failures (missing explicit
native fixture path and Node strip-only mode); only those two files were rerun
with the existing fixture path and transform-types flag. No product change was
made to explain away those harness failures.

Supabase CLI 2.76.8 actually created
`20261216083720_tool_document_collaboration.sql`. Its SHA256 is
`b9fc245c22055f4bd8bf150cb16b079ececdc07d179a1cac82ee32a00cd0b109`, byte-identical
to the fully executed draft SQL. The CLI origin receipt preserves the initial
manually named draft and the subsequent recording-wrapper errors; no hosted
command was run. A fresh final-path PG17 draft/create test passed after the rename.
ESLint and diff whitespace checks passed. Full Next/TypeScript, actual Clerk/
storage/network login, native runtime/device/installation and publication are not
claimed by these local in-memory provider/auth fixtures. WEB owns the next single
integrated full build; this backend branch does not start a competing build.

Evidence (including original negative/harness logs and actual synthetic HTTP
response JSON): `/srv/cinegenius/handoffs/20261216-tools-document-workspace/backend/`.
No real customer accounts or data occur in the synthetic responses.
