# Shared Moodboard v5 contract · WEB / APP · 11 December 2026

Work and Workplace name the **same project workspace**. This contract extends its existing moodboard document and original-file pipeline. It does not define a second project, library, account, team, or source collection.

This is the implementation handoff contract, not a release report, deployment authorization, or native acceptance record. The APP coordination previously failed at transport and is currently blocked by automatic approval review; fresh supplemental permission was requested. **Delivery, receipt, acknowledgement, and native acceptance are not established.** Bound Native37 archive sources were inspected read-only for import safety, not modified or accepted as a native v5 implementation. Browser release evidence is separate in [the release report](test-reports/moodboard-usability-2026-12-11.md).

## Wire format and version boundary

The authoritative reader, writer, types, and limits are in [browser-workspace-moodboard.ts](../lib/browser-workspace-moodboard.ts). Encoding is UTF-8 JSON, format `cinegenius.workspace.moodboard`, stored through the existing moodboard library as `text/plain` with the filename `<lowercase-document-id>.cgmood.txt`.

A v5 root has exactly `format`, `version`, `id`, `title`, `description`, `cards`, and `groups`. `version` is the number `5`; `id` is the existing document UUID. `groups` is required, including when empty. Card order, group order, explicit field values, UUID spelling/case, and absent optional fields are preserved. UUID references compare case-insensitively; new UUIDs are not assigned during a read. Card IDs and group IDs are unique within their respective arrays.

v1–v4 remain readable with their original version-specific validators. v1 forbids `groups`; v2–v5 require it. The old card kinds and fields remain supported: notes, images, links, colors, v3 shapes/connectors/project references/placement/crop/film/favorites, and v4 audio/video/purpose/feedback/image annotations/group presentation choices. v1–v4 reject v5-only fields and drawings; v3–v4 retain their two shape names, `rectangle` and `ellipse`.

A read or ordinary content edit must not blanket-upgrade an older document. Use `upgradeWorkspaceMoodboardV5(board)` explicitly when introducing a v5 feature; preserve the existing document ID and content. Spatial and workflow helpers preserve an existing v5 version, as do paste and duplication. **No automatic downgrade is permitted.** Do not relabel v5 as v4, drop unfamiliar cards or fields, substitute rectangles, flatten editable drawings into images, or save an empty replacement after a read error.

Canonical encode/decode/encode bytes are stable for the supplied fixtures. This is not a claim that arbitrary JSON whitespace or alternate number spellings survive re-encoding. The original-file download and its hash refer to the exact stored bytes; preserve that original independently of an in-memory decoded model.

## Common card and placement fields

Every card requires `id: UUID`, `kind`, and `span: 1 | 2`. The following common fields remain optional in v5, with their existing closed nested schemas: `placement`, `favorite`, `film`, `purpose`, `feedback`, `groupId`, `category`, and `source`. v5 adds optional `bundleId: UUID`. There are no account, owner, role, permission, project, storage-path, or receipt fields in the card or root.

`category` remains one of `look`, `light`, `camera`, `art`, `mood`. `source` is provenance `{label, url}`, not an authorization or licence claim. `film` contains exactly `framing`, `angle`, `movement`, `lens`, and `lighting`. Feedback contains `{id, text, resolved}` without an importable author identity. These common metadata fields also apply to drawing cards; a drawing has no drawing-specific `text` field.

When present, `placement` contains all seven keys:

```ts
type WorkspaceBoardPlacement = {
  x: number; y: number;
  width: number; height: number;
  rotation: number; locked: boolean; layer: number;
};
```

Coordinates are world units. `x/y` describe the unrotated box; rotation is in degrees about its center, with positive rotation following SVG's screen-coordinate convention. Layer is separate from card/presentation array order. Missing placement is valid and is not inserted by decoding; `placementFor(card,index)` supplies the historical display fallback. Group placement uses the same schema.

## Shape cards and style

In addition to common card fields, a shape requires exactly `kind: 'shape'`, `shape`, `color`, and `text`; `style` is optional. `color` remains the fill color and `text` remains the existing member text, including an empty string. Neither field is replaced by the style object.

The exact, case-sensitive names in `WORKSPACE_MOODBOARD_SHAPES` are:

```text
rectangle roundedRectangle square ellipse circle triangle diamond line arrow
```

An explicitly present style must contain all four keys:

```ts
type WorkspaceMoodboardShapeStyle = {
  fill: 'solid' | 'none';
  stroke: string;       // exactly #RRGGBB, case-insensitive hex digits
  strokeWidth: number; // finite, 0 through 40 inclusive
  opacity: number;     // finite, 0 through 1 inclusive
};
```

No partial style, null style, CSS color name, short hex, alpha hex, CSS variable, URL, or arbitrary SVG attribute is accepted. There is no separate style fill-color field: solid fill uses the existing `card.color`.

Absent style is interpreted without writing defaults into the document:

| Shape | Effective fill | Effective stroke | Width | Opacity |
| --- | --- | --- | --- | --- |
| Closed shapes | `solid`, using `card.color` | `card.color` | 0 | 1 |
| `line`, `arrow` | `none` | `card.color` | 3 | 1 |

For open line/arrow geometry, effective fill is always `none`, even if an explicit stored style says `solid`; preserve that stored value on roundtrip. Other explicit style values are honored, including zero width or opacity. Shape text is escaped; its display opacity follows the effective shape opacity.

A free `shape: 'arrow'` is an independent card and has no `from`/`to` endpoints. The existing `kind: 'connector'` remains a different card with `from`, `to`, and `label`, referencing non-connector cards and following their movement. Never convert between these types implicitly.

`circle` and `square` have fixed visual aspect. The validator does not reject a nonsquare placement: rendering centers the shape in the smaller box dimension. Interactive resize passes ratio `1` to maintain equal dimensions. The historical rectangle corner radius remains 4 local units; `roundedRectangle` uses the shared larger bounded radius, and ellipse retains at least a one-unit edge inset.

## Drawing cards

In addition to common card fields, a drawing contains exactly `kind: 'drawing'` and `strokes`. It has no `text`, `shape`, `style`, `assetId`, SVG markup/path, timestamps, tilt attributes, or private media bytes.

```ts
type WorkspaceMoodboardDrawingPoint = {
  x: number; y: number; pressure: number;
};
type WorkspaceMoodboardDrawingStroke = {
  points: WorkspaceMoodboardDrawingPoint[];
  color: string;
  width: number;
  opacity: number;
};
```

A card has 0–64 strokes. Empty `strokes: []` is a valid empty drawing draft. Each stored stroke has 1–512 points; an empty point array is invalid. A one-point stroke is a dot. `x`, `y`, and `pressure` are finite numbers in `[0,1]`. Color is exactly six-digit hex; width is finite `[0,40]` in local/world units and opacity is finite `[0,1]`. All keys shown above are required at their level. Stroke and point array order is significant and preserved.

Point coordinates map directly to `(x * placement.width, y * placement.height)`, then receive the card translation and center rotation. This `[0,1]` drawing scale is distinct from existing image annotation coordinates in `[0,100]`. Resizing changes the rendered point positions without rewriting normalized coordinates or pressure; the stored width remains the stroke width in local units.

The shared pressure outline uses diameter `width * (0.25 + 0.75 * pressure)`. Zero pressure remains visible for nonzero width; width zero produces an empty path. Duplicate points are valid. One filled path per stroke combines point discs and joining segments with consistent winding and the nonzero fill rule. Apply opacity once per stroke, not per segment: self-overlap within a stroke must not multiply opacity. Separate strokes composite normally. Derived path numbers are rounded to six decimal places; stored coordinates/pressure are not rounded by decoding or rendering.

Render filled paths with `stroke="none"`, in stroke order, and clip to the **rectangular** placement bounds. Points at an edge can have an outline outside that edge before clipping. There is no default opaque card background or rounded-corner clipping for drawings. Derived paths are presentation output, never extra wire fields.

## Bundles, presentation areas, and locks

`bundleId` is optional v5 selection/manipulation membership. Cards sharing it form a flat bundle; there is no root bundle table, hierarchy, title, or new source identity. It need not refer to `groups`. It grants no access or team membership.

`groupId` retains its separate meaning: membership in an existing presentation area from the board's `groups` array. A card can have both IDs. A group has required `id/title`, optional `placement`, and optional v4+ `present`. Templates append these ordinary content groups and notes; audience labels `general`, `department`, and `team` do not create ACLs or real teams. The 20-template catalogue includes `continuity` with `continuity/costume/makeup/props/lighting` sections.

`isBoardCardLocked(board,card)` is true when either the card placement or its referenced presentation-group placement is locked. Group ID matching is case-insensitive. Inherited locks must not be written into each member's own `locked` flag. Board editing helpers honor this effective lock, including cards without an explicit placement. A content lock is independent of authorization: an unlocked card still requires current write permission.

`expandBoardSelection` expands bundle membership. `bundleBoardSelection` and `unbundleBoardSelection` preserve effectively locked members and their existing membership; grouping requires at least two editable members. `transformBoard` and `alignBoardSelection` preserve effective locks. Alignment uses rotated visual bounds and preserves dimensions, rotation, layer, order, and unrelated content. Horizontal/vertical distribution uses edge gaps with fixed outer cards and locked interior anchors; crowded segments remain unchanged instead of acquiring negative gaps.

Explicit paste/duplication creates new card IDs and fresh bundle IDs shared among the copied members, remaps copied connector endpoints, and preserves media/reference IDs and content. Original cards are not unlocked or rewritten. Copies reset their own placement lock; a retained locked presentation group still supplies an effective lock. A `groupId` absent from the destination board is removed rather than inventing a destination presentation area. These are explicit copy operations, not read-time identity migration.

## Strict limits and rejection

All bounds are inclusive unless stated otherwise. Numbers are JSON numbers, not numeric strings or booleans. Unknown keys and invalid values are rejected rather than coerced, truncated, clamped, or silently discarded by the decoder.

| Field or boundary | Contract |
| --- | --- |
| Input and encoded document | At most 1,048,576 UTF-8 bytes (1 MiB) |
| Cards / presentation groups | At most 200 / 32 |
| Drawing strokes / points | At most 64 per drawing / 512 per stroke; at least one point per stroke |
| Drawing x/y/pressure | Finite `[0,1]` |
| Shape stroke width / drawing width | Finite `[0,40]` |
| Shape/drawing opacity | Finite `[0,1]` |
| Placement x/y | Finite `[-20000,20000]` |
| Placement width / height | Finite `[80,6000]` / `[60,6000]` |
| Rotation / layer | Finite `[-360,360]` degrees / `[-10000,10000]`; neither requires an integer |
| Root title / group title | Nonblank, at most 100 graphemes |
| Root description / shape text / purpose | At most 2000 graphemes; multiline allowed |
| Feedback | At most 32 per card, unique UUIDs, nonblank text at most 2000 graphemes |
| Existing image annotations | At most 64 per image; existing `[0,100]` coordinate scale |
| JSON parser | Maximum depth 12, maximum 24 keys per object, maximum 500,000 parsed values |

The global byte limit still applies even when stroke and point counts individually fit. Do not truncate a large drawing to make it fit. Optional v5 fields must be absent when unused; `null` and `undefined` are not substitutes. The pre-existing AV `end: null` exception still means file end and is unrelated to these optional fields.

Retain the existing text, source-link, crop, UUID, media-interval and other card validation from the authoritative model. Source labels are bounded to 300 graphemes and URLs to 2048; source objects require both fields and at least one meaningful value. `film` strings are bounded to 300 graphemes. Invalid control characters and unpaired UTF-16 surrogates are rejected. [work-team-document-json.ts](../lib/work-team-document-json.ts) rejects duplicate keys, including escaped equivalents, invalid UTF-8, nonfinite numbers and trailing content. In-memory validation also rejects sparse arrays, accessors, hidden/symbol keys and nonplain records.

## Identity, current access, and original retention

| Identity / boundary | Required preservation |
| --- | --- |
| Project and library | Use the same existing project ID and authorized library/folder. Work/Workplace is one area. Opening a board must not create a replacement project or team. |
| File and selected revision | The existing library file ID stays the same for an edit. Save creates a new version through the existing expected file revision/version checks; it must not overwrite a newer selected head. |
| Document/source identity | Root `id` remains the document ID, also held as `sourceId` by the browser receipt. It is distinct from the library file ID and from project-reference IDs. Filename/document bindings remain checked. |
| Media and project sources | Existing image/audio/video `assetId` values remain canonical file IDs. A `reference` card retains its existing `referenceId`, not a copied profile or substitute source. |
| Account and session | The authenticated account/session remains the authority. Recheck account, project, file, version, revision, MIME, size and hash on read/save/export; discard stale account-scoped state after a switch. No account identity is imported from board JSON. |
| ACLs and roles | Existing project/team membership and current source permissions remain authoritative. Read permission does not grant write permission. Bundle IDs, presentation areas, template audiences and styling carry no permission. |

The [library client](../lib/workspace-browser-library-client.ts) binds open/save to the existing project/file/document receipt and verifies the downloaded bytes. The [library server](../lib/workspace-browser-library-server.ts) runs the same strict moodboard decoder before commit, checks the filename/document binding and supplies verified image/video/audio IDs to the existing transaction. Those files remain subject to same-project, current-access, MIME and bucket checks. Shapes and drawings add no external asset IDs. Project reference presentation still requires its current source lookup; a stored UUID is not permission to reveal the source.

Private media originals, native tool originals, previous retained versions, provenance and existing restore/erasure bindings remain in their existing stores. Drawing, crop, shape edits, templates and presentation exports do not rewrite or rasterize the source originals. Retention and authorized deletion continue under the existing policies; this is not a promise of indefinite storage or a new backup policy. Existing `.cgplan`/`.cgshot` formats and IDs are not converted to moodboards or renamed by this change.

**No database migration, DB data/ACL change, new MIME type, storage bucket, account, provider, or native installation is introduced by v5.** Existing v4 media capability remains a separate prerequisite already described by its own contract. This document neither changes that installed state nor authorizes a DB operation.

## Shared geometry and export entry points

The exact source helpers to port or call are:

| Source | Public API and meaning |
| --- | --- |
| [workspace-moodboard-shapes.ts](../lib/workspace-moodboard-shapes.ts) | `WORKSPACE_MOODBOARD_SHAPES`, `WorkspaceMoodboardShapeName`, `WorkspaceMoodboardShapeStyle`, `effectiveShapeStyle(card)`, `isFixedAspectShape(card)`, `shapePath(shape,width,height,inset=0)`, `shapeGeometry(card,width,height)`, `renderBoardShapeSVG(card,width,height)` |
| [workspace-moodboard-drawing.ts](../lib/workspace-moodboard-drawing.ts) | `WorkspaceMoodboardDrawing`, `WorkspaceMoodboardDrawingStroke`, `WorkspaceMoodboardDrawingPoint`, both drawing limit constants, `drawingStrokePath(stroke,width,height)`, `drawingGeometry(card,width,height)`, `renderBoardDrawingSVG(card,width,height)` |
| [workspace-moodboard-geometry.ts](../lib/workspace-moodboard-geometry.ts) | `boardPlacementBounds(p)`, `resizeBoardPlacement(p,corner,dxWorld,dyWorld,options?)`, `BoardResizeCorner`, `BoardResizeOptions` |
| [workspace-moodboard-layout.ts](../lib/workspace-moodboard-layout.ts) | Placement fallback, effective locks, spatial version preservation, alignment, bundle selection, paste/duplicate and template helpers; re-exports the geometry helpers |
| [workspace-moodboard-svg.ts](../lib/workspace-moodboard-svg.ts) | `renderWorkspaceBoardSVG`, using the same shape/drawing geometry and escaped text |
| [workspace-moodboard-export.ts](../lib/workspace-moodboard-export.ts) | `loadWorkspaceBoardExport`, `renderWorkspaceBoardExport`; exact saved-revision/current-access checks before producing the selected private presentation |

`shapeGeometry` returns `{path,fill,stroke,strokeWidth,opacity}`; `fill` is already a resolved safe hex color or `none`. JSX uses its path/attributes and round joins/caps. The equivalent low-level call is `shapePath(card.shape,width,height,effectiveShapeStyle(card).strokeWidth/2)`. Shape/drawing helper dimensions use the valid placement bounds above. `shapePath` requires a finite nonnegative inset smaller than half the smaller dimension.

`drawingGeometry` returns one `{path,fill,opacity}` entry per stroke. The equivalent JSX path is `<path d={path} fill={fill} opacity={opacity} stroke="none"/>`, inside the card's rectangular clip and transform. Do not apply the pressure formula again or give every segment its own opacity.

For resize, `corner` is `nw | ne | sw | se`. Deltas are world-space totals measured from the drag-start placement. The helper applies inverse rotation, keeps the opposite world corner stationary, and enforces size bounds. `options` is `{ratio?: number; snap?: number}`: ratio must be finite, positive and feasible within the minimum/maximum dimensions; snap must be finite and positive. With ratio, the nearest diagonal projection sets width and height; snapping rounds width while retaining the ratio. Free resize snaps both dimensions. Callers pass ratio `1` for circle/square and check `isBoardCardLocked` before interaction because the pure placement helper only sees `p.locked`. Locked placement, zero delta, or a resulting x/y outside document limits is a no-op; malformed options throw. No modifier key or device-specific gesture is persisted in the document.

SVG and printable HTML use these shared paths. PDF is produced by printing the HTML presentation; it is not an editable moodboard interchange file. Export first validates the exact saved full document/revision and current sources, then projects selected cards/areas. It does not upgrade/downgrade the original. Media originals remain private; explicit self-contained copies retain the existing export access and size limits. In particular, the existing selected AV HTML appendix embeds full original AV bytes: playback start/end marks do not remove other parts of those originals. Browser output or static-path parity is not physical stylus, native renderer, or native PDF acceptance.

## Synthetic interchange fixture and roundtrip

All UUIDs below are synthetic. There are no real account, project, file, or permission claims. The fixture deliberately combines an absent-style circle, an explicitly styled free arrow, a pressure drawing, a bundle independent of its presentation group, and a group lock inherited by otherwise unlocked cards.

```json
{
  "format": "cinegenius.workspace.moodboard",
  "version": 5,
  "id": "00000000-0000-4000-8000-000000000001",
  "title": "Synthetic v5 interchange",
  "description": "Fixture only; no account or asset authority.",
  "cards": [
    {
      "id": "00000000-0000-4000-8000-000000000002",
      "span": 1,
      "kind": "shape",
      "shape": "circle",
      "color": "#A1b2C3",
      "text": "Keep original text",
      "bundleId": "00000000-0000-4000-8000-000000000200",
      "groupId": "00000000-0000-4000-8000-000000000100",
      "placement": {"x": 80, "y": 100, "width": 160, "height": 160, "rotation": 30, "locked": false, "layer": 0}
    },
    {
      "id": "00000000-0000-4000-8000-000000000003",
      "span": 1,
      "kind": "shape",
      "shape": "arrow",
      "color": "#cc6633",
      "text": "",
      "style": {"fill": "none", "stroke": "#12Ab34", "strokeWidth": 3, "opacity": 0.75},
      "groupId": "00000000-0000-4000-8000-000000000100",
      "placement": {"x": 280, "y": 100, "width": 200, "height": 80, "rotation": -15, "locked": false, "layer": 1}
    },
    {
      "id": "00000000-0000-4000-8000-000000000004",
      "span": 1,
      "kind": "drawing",
      "strokes": [
        {
          "points": [{"x": 0, "y": 1, "pressure": 0}, {"x": 0.5, "y": 0.5, "pressure": 0.5}, {"x": 1, "y": 0, "pressure": 1}],
          "color": "#12Ab34",
          "width": 9,
          "opacity": 0.35
        }
      ],
      "bundleId": "00000000-0000-4000-8000-000000000200",
      "groupId": "00000000-0000-4000-8000-000000000100",
      "placement": {"x": 80, "y": 320, "width": 300, "height": 180, "rotation": 37, "locked": false, "layer": 2}
    }
  ],
  "groups": [
    {
      "id": "00000000-0000-4000-8000-000000000100",
      "title": "Locked presentation area",
      "present": true,
      "placement": {"x": 40, "y": 40, "width": 800, "height": 600, "rotation": 0, "locked": true, "layer": -1}
    }
  ]
}
```

Roundtrip contract: parse this fixture, validate it, encode it, decode the encoded bytes, and re-encode. The decoded value must deep-equal the validated input and the two canonical byte arrays must match. Preserve the circle's absent `style`, each UUID, array order, pressure samples, stroke opacity, explicit arrow style and group/member lock distinction. Setting this same fixture's version to 4 must reject it rather than remove the new content. A reader lacking v5 support must return an explicit unsupported result before creating an editable replacement.

Executable counterparts are [workspace-moodboard-v5.test.mjs](../lib/workspace-moodboard-v5.test.mjs), [workspace-moodboard-drawing.test.mjs](../lib/workspace-moodboard-drawing.test.mjs), and the retained [legacy fixture](../lib/fixtures/workspace-moodboard-v1/browser-workspace-moodboard.ts). They exercise every shape with absent/solid/outline style, canonical roundtrip, rejection, pressure geometry, shared SVG/HTML paths, and lock-preserving edits. They provide browser-library fixtures for APP comparison, not proof that an unavailable native implementation passed.

The embedded fixture was checked against the current TypeScript validator, canonical encoder/decoder and shared export helpers when this document was prepared. APP should port the same fixture and the nine-shape/style cases into its decoder/encoder/renderer tests before enabling v5 edits; do not substitute a successful generic JSON parse for that check.

## Native capability and unsupported behavior

Native decoding, encoding, rendering, selection/manipulation, group locks and export handling must support the complete v5 document before edit/save is enabled. Implementing only a permissive JSON decoder or only shape icons is insufficient. If v5 or any required card capability is unsupported, report that explicitly, retain the original private file/version/identity, and block lossy editing or saving. An authorized original download or a clearly identified supported browser view may remain available through existing access checks.

The existing Native37 limitation predates v5: it did not support native opening of the v4 AV MIME types `video/mp4`, `video/webm`, `audio/mpeg`, and `audio/wav`, as recorded in the [existing workflow contract](workspace-moodboard-workflow.md). Do not label that gap a v5 regression or imply it has now been fixed. No native source change, decoder/renderer test, physical iPad/Android stylus acceptance, installation, or native release is established by this handoff.

APP delivery is still unconfirmed: earlier transport failure was followed by automatic approval rejection. Bound Native37 plan/shot import decoders reject moodboard content before their first import write; generic text Quick Look has no reverse-save path in the inspected source. This does not establish a dedicated unsupported-v5 message or native v5 editing. The common Work/Workplace area and this contract are the agreed integration target; there is no delivered-message or APP acceptance claim. Existing original retention and explicit unsupported rejection remain required while native support is pending.
