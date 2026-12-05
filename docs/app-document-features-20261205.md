# Optional team document feature discovery

Publication update: the reviewed server product is now live as `c5511ab5`; see [actual release evidence and limits](app-native30-server-release-20261205.md). The preparation/no-publication statements below record their earlier checkpoint, not the current server runtime. Native installation remains separate.

This report preserves the discovery-only checkpoint `cc424964`. The later light-environment and complete Shotmaker lighting validator on the same isolated branch is documented separately in [the successor report](app-floor-light-environment-20261205.md); its additional tags must be assessed against that report’s own native fixtures and build evidence. Neither preparation is published.

Status: prepared separately on `codex/app-document-features-20261205`, based on `363350647110ad0262ff676d64501f11acc79410`. Not published or activated. No migration, environment setting, native source or device change.

The Mac APP owner requested a separate read-only discovery endpoint before submitting future floorplan light-environment documents. Existing document and working-file configuration responses remain unchanged. This preparation does **not** implement or advertise `floorplan-light-environment-v1` or native lamp settings.

## Contract

`GET /api/work/team-files/documents/features?team=<UUID>` requires the existing authenticated session and exact `X-Team-Account` header. Exactly one `team` query parameter is accepted, with no additional parameters. Existing team-file and document rollout gates apply. The current `workspace_team_files_v1` list operation checks active membership and returns current revisions; its private rows never enter the response. No upload, reservation, Storage access or content mutation is performed by this endpoint.

The success response has exactly seven keys:

```ts
{
  version: 1,
  kind: "team_document_features",
  accountId: string,
  teamId: string,
  teamRevision: number,
  filesRevision: number,
  formats: [
    {kind: "floorplan", formatVersion: 1, features: string[]},
    {kind: "shotmaker", formatVersion: 1, features: string[]}
  ]
}
```

Both revisions are positive safe integers. Format entries contain exactly the three shown keys. Feature arrays are unique and sorted. They advertise the current byte validator's supported feature vocabulary, not the requirements of a particular file. The floorplan row currently contains its eleven existing feature tags plus `floorplan-v1`; Shotmaker adds `shotmaker-v1`, `camera-profiles-v1`, `simultaneous-shots-v1` and `movement-paths-v1`.

The discovery function uses the validator's own feature lists. Factoring its three existing Shotmaker tags and two base tags into constants changes no accepted document structure. Every call returns fresh arrays. Existing `.cgplan`/`.cgshot` feature derivation, closed object shapes, schema versions 1–6, canonical envelopes and size limits remain in effect. Working `.cgwork` source assets continue through the same validator.

Responses retain the existing private/no-store and same-origin headers. Error responses reuse the existing localized team-file contract, including disabled-service, invalid query, account mismatch and lost membership errors. No new language keys or UI are introduced.

## Native integration boundary

The new client should query this optional route only before a new reservation requiring a new feature. It must bind the result to its current account/session/source generation/team and discard stale results. Discovery is not upload or open authorization; existing checks and byte validation remain mandatory.

404, disabled service, failure or a missing required tag means preserve the local original and explain that this team transfer is unsupported. Never strip environment/lamp fields, relabel units, or downgrade the original silently. Existing status, reconciliation and recovery paths must remain usable without this endpoint. No extra fields were added to legacy config/list/reconcile or working manifests.

The light-environment validator, exact native lamp settings, object-kind allowlists, old-client rejection and unscaled sketch behavior remain a separate review package. Current server support must not be inferred from a newer native version or this prepared route. No new capability tag may be enabled solely because the client knows it.

## Verification

The focused suites cover actual route handlers against isolated PostgreSQL fixtures, supported original parsing, working manifests, immutable source hashes, fresh membership/account changes, disabled document gate, malformed/duplicate query parameters, exact response fields, and the absence of write/Storage calls. Existing document configuration and original upload/download paths are included. Only explicitly synthetic fixture data is used; no production query or provider operation is needed.

All 89 focused cases passed on the complete published dependency bundle (42 original/parser, 12 HTTP/isolated-SQL, 35 working-content cases). Targeted ESLint, 22 design checks and 17 language catalogs / 12,726 keys passed. The full Next/TypeScript build finished with exit 0, including the compiled discovery route; all 2,369 bound product/test inputs remained unchanged. These are overlapping protection scopes, not independent end-to-end user journeys. Original logs and input hashes: `/srv/cinegenius/handoffs/20261205-app-document-features/`.

The first full build stopped with `ENOSPC` while writing its generated Webpack cache. Its original log is retained as `build-enospc.log`. Only this task's generated cache was removed; the retry uses the same standard build command and unchanged source inputs with this worktree's `.next/cache` temporarily on RAM-backed `/dev/shm`. No other working tree, user file, archive or backup was removed. This is a local build-storage workaround, not a production setting or source modification.

The first retry exposed an incomplete existing `node_modules` in the release checkout: the already-required `@vercel/blob` was missing. `build-missing-dependency.log` retains that failure. This isolated worktree now uses the existing complete dependency bundle used for the published build; its source package and lock match this branch exactly. No package or lockfile was changed and nothing was installed. The targeted suites were rerun against that complete dependency bundle; its provenance is recorded in `build-dependencies.safe.json`.

The successful build ran without production Supabase credentials. Existing homepage/project prerender fallbacks logged unavailable recommendations/admin configuration; this does not establish live data access. `build-completion.safe.json` records exit status, the compiled route hash and the unchanged inputs. The task-owned RAM cache was removed after the build completed; built server outputs and all original logs remain.

There is no browser-visible UI change. Physical iPhone behavior, genuine signed-in team transfer, the Native29 decoder and the proposed light behavior are not verified by these server tests. No live publication is implied.
