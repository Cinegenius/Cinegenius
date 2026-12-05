# Camera body metadata in Team documents

Status: separate unpublished successor to the lighting preparation `0ff1490274e32fea6bedbabb8dbcb25280f69b10`. The prior commit and its evidence remain unchanged. Native product sources, SQL, flags, production data and installations are outside this change.

## Reproduced gap

The previous server camera shape rejected the `body` field in every placement. A synthetic portable floor with an exact ARRI ALEXA 35 snapshot reproduces the rejection before the port. A valid body combined with environment or lighting data therefore could not be accepted as a Team source. This baseline is explicitly synthetic, not a newly executed native export.

## Exact native contract

The actual `FilmPlanCameraBody.swift`, `FilmPlanEquipment.swift`, `TeamWorkDocument.swift` and `Shotmaker.swift` were read from the independently verified 203-payload native package. Their hashes and the extracted catalog are bound under `/srv/cinegenius/handoffs/20261205-floor-light-environment/server-body-r1/source-readback.safe.json`.

The new optional body has exactly four allowed keys: required `type` and optional `manufacturer`, `model`, `catalogID`. Eleven original types and 26 exact original catalog snapshots are preserved. Known IDs require the original type, manufacturer and model together. Unknown bounded future IDs keep their own supplied snapshot; there is no nearest-model mapping. A model requires its manufacturer, and a catalog ID requires both names. Manufacturer/model are nonempty, trimmed, at most 100 grapheme clusters and contain no control/format scalars. Portable optional values are omitted rather than explicit null, because the native lossless roundtrip would otherwise remove them.

Body selection is descriptive only. Existing lens, focal length, sensor, field-of-view, camera-role and ownership rules remain unchanged; choosing a body fills none of those fields automatically. The native catalog-ID regular expression is initially shared with the existing bounded-ID helper. Terminal line-ending parity remains an explicit pending native check rather than an invented stricter contract or a change to old optics/sensor IDs.

`camera-bodies-v1` is content-derived in the **outer portable feature union**. It is not added to `SavedFloorPlan.requiredFeatures`; the existing twelve inner features and their canonical order remain unchanged. Floor objects, all Shotmaker bases including unused bases, setup cameras, shot camera settings and camera-profile defaults are inspected. Removing a necessary feature or claiming one without corresponding content fails. Validation includes the actual source bytes inside a working file, not just its manifest or checksum.

## Current checks and remaining evidence

42 new synthetic cases pass, including the 26 exact snapshots, all eleven types, missing/null/unknown fields, names and Unicode limits, dependent fields, all five Shotmaker placements, unused-base rejection, combined body/environment/rig preservation, unchanged optics failures and matching-hash invalid working sources. The initial complete targeted run passed 236 cases including the 194 predecessor tests. After adding the separately verified native rig originals, the latest complete targeted run passed all 274 cases. Targeted ESLint passes. These counts overlap in behavior and are not separate genuine user journeys.

The native-generated Body originals and native Unicode/catalog-ID parity are still pending. The separate 48-representation Rig package has arrived and passed 38 additional tests; both independent source-review originals are verified. The narrow Body review confirms the exact four-hunk source delta, all 11/26 catalog entries and feature placements, while explicitly leaving actual native parity open. The current discovery response therefore remains **13 floorplan / 20 Shotmaker tags and does not advertise camera bodies**. A final full Next/TypeScript build must bind the completed product after those comparisons. The predecessor's successful full build is not claimed for this changed source.

No physical iPhone acceptance, signed-in two-account transfer, hosted storage operation, provider request, migration, feature activation, publication or device installation was performed. Original result logs and the narrow review snapshot are under `/srv/cinegenius/handoffs/20261205-floor-light-environment/server-body-r1/`.
