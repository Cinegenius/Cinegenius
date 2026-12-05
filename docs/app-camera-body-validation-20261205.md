# Camera body metadata in Team documents

Publication update: the reviewed server product is now live as `c5511ab5`; see [actual release evidence and limits](app-native30-server-release-20261205.md). The preparation/no-publication statements below record their earlier checkpoint, not the current server runtime. Native installation remains separate.

Status: tested, unpublished successor to the lighting preparation `0ff1490274e32fea6bedbabb8dbcb25280f69b10`. The prior commit and its evidence remain unchanged. Native product sources, SQL, flags, production data and installations are outside this change.

## Reproduced gap

The previous server camera shape rejected the `body` field in every placement. A synthetic portable floor with an exact ARRI ALEXA 35 snapshot reproduces the rejection before the port. A valid body combined with environment or lighting data therefore could not be accepted as a Team source. This baseline is explicitly synthetic, not a newly executed native export.

## Exact native contract

The actual `FilmPlanCameraBody.swift`, `FilmPlanEquipment.swift`, `TeamWorkDocument.swift` and `Shotmaker.swift` were read from the independently verified 203-payload native package. Their hashes and the extracted catalog are bound under `/srv/cinegenius/handoffs/20261205-floor-light-environment/server-body-r1/source-readback.safe.json`.

The new optional body has exactly four allowed keys: required `type` and optional `manufacturer`, `model`, `catalogID`. Eleven original types and 26 exact original catalog snapshots are preserved. Known IDs require the original type, manufacturer and model together. Unknown bounded future IDs keep their own supplied snapshot; there is no nearest-model mapping. A model requires its manufacturer, and a catalog ID requires both names. Manufacturer/model are nonempty, trimmed, at most 100 grapheme clusters and contain no control/format scalars. Portable optional values are omitted rather than explicit null, because the native lossless roundtrip would otherwise remove them.

Body selection is descriptive only. Existing lens, focal length, sensor, field-of-view, camera-role and ownership rules remain unchanged; choosing a body fills none of those fields automatically. Actual native and Node comparisons reject all seven supplied catalog-ID line-ending cases equally. The suspected JavaScript/native mismatch did not reproduce: all 80 portable originals already matched before changing discovery. The existing bounded-ID regular expression remains unchanged, including the old optics/sensor paths.

`camera-bodies-v1` is content-derived in the **outer portable feature union**. It is not added to `SavedFloorPlan.requiredFeatures`; the existing twelve inner features and their canonical order remain unchanged. Floor objects, all Shotmaker bases including unused bases, setup cameras, shot camera settings and camera-profile defaults are inspected. Removing a necessary feature or claiming one without corresponding content fails. Validation includes the actual source bytes inside a working file, not just its manifest or checksum.

## Original native evidence

The separately retained Body package at `/srv/cinegenius/handoffs/20261205-floor-light-environment/addon-body-r1/payload/` has manifest SHA-256 `6ea1e6b330e852c892ad461939c75885cdaee2affe8c1021d17ebb600d23f71b`. All 184 payload hashes and sizes match independently. Current and archived Native29 each have 30 complete original source bindings checked against the native SDK2 / installed29 input maps, including both complete working-wrapper/Continuity sources. The generator and actual Root execution receipts bind current353-Core and old29 compile/run exit zero; the preparer's earlier README is retained as historical preparation, not misreported as execution.

All 96 generated representations are preserved under `lib/fixtures/team-camera-body/native-r1/`, without replacing previous environment, rig or lamp-parity packages. The native fixture manifest is `d94425205359e44f524833ea8c7b1bc72f83a7d739cfe5df3d75632ca44d0330`. The 32 main representations cover floor-only/body+environment and profile-only, shot-only, setup-only, unused-base, environment+body and full environment+body+rig Shotmaker variants. A further 26 exact model snapshots, eleven type-only cases and 27 parity cases complete the 96 representations.

All 80 portable native observations agree with the server: 57 accepted and 23 rejected. Eight working originals validate their actual source bytes; eight raw local archives remain outside the portable server format. The separately recorded old29 reader accepts 61 and rejects 35 representations, including twelve valid environment originals it cannot preserve. Its 27 direct Body decoder outcomes agree with the current native type. These are actual local native decoder executions on synthetic fixtures, not genuine user transfers or physical phone tests.

Unicode checks include 100/101 grapheme limits, one 1,701-UTF-16-unit grapheme, Unicode control/format rejection, nonbreaking-space trim, three optional nulls and a null body. Optional nulls can decode locally but are rejected by the portable lossless roundtrip. All seven catalog-ID end cases are rejected by both native and unchanged JavaScript validation. Their exact scalars, hashes and native observations are retained; no inferred regex difference was turned into an unnecessary product change.

Both independent source-review originals are verified. The Body review binds the exact `cb41cf6d…` source delta, all 11/26 catalog entries and feature placements without a concrete source blocker. The only product delta after that review is adding the now byte-verified `camera-bodies-v1` to the shared discovery feature union: **14 floorplan / 21 Shotmaker tags**, with unchanged seven-root-field response shape, old configuration routes and private/current-account/team/revision checks. Inner floor feature order remains unchanged.

## Verification and limits

The final targeted suite passes **368 cases**, including all previous parser/HTTP/SQL/working tests, the 42 synthetic Body cases, the 38 rig-original cases, the 91 new native Body evidence cases and three additional real route/isolated SQL cases. Those routes cover reservation, content validation, commit, download and the full working source with Body+environment+rig. Internally matching checksums never authorize invalid Body content, and the existing membership-revocation/lost-response/reconcile tests remain passing. These cases overlap in behavior and are not 368 genuine user journeys.

Targeted ESLint and 22 shared design checks passed. The final complete Next/TypeScript build passed with all 2,616 inputs unchanged. Seventeen language catalogs / 12,726 keys passed. The build runs without production credentials; the existing homepage/project prerender fallback messages are recorded separately and do not establish live-data acceptance. Only the task-owned temporary generated cache was removed afterward; originals, archives and other worktrees were preserved. The old lighting build is not substituted for this changed product. Earlier 42/236/274 results and the standalone frozen-lighting-commit readback remain as predecessor evidence.

No UI or translation strings changed. No physical iPhone acceptance, signed-in two-account transfer, hosted storage operation, paid provider request, SQL migration, flag change, publication or device installation was performed. Native rendering and visible interaction remain the Mac APP owner's separate checks. Provider/backup retention and deletion policies were not changed.

Original result logs, readbacks, review snapshots and the final build records are under `/srv/cinegenius/handoffs/20261205-floor-light-environment/server-body-r1/`.
