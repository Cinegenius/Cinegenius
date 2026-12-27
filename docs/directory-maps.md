# Shared directory maps

Crew, marketplace, locations and companies use `LocationMap`. Company list, filters
and map share the same published rows. The server reads the company directory in
stable pages instead of stopping at 200; query failures use the page error/retry
boundary. Private companies, responsible-person snapshots and street addresses are
not part of this projection. Coordinates are approximate public city centres from
the existing canonical place resolver, not inferred private addresses.

The original CineGenius style in `lib/map-style.ts` uses muted blue water and warm
sage land, with distinct natural colors for forests, meadows, fields, sand and rock.
Built-up areas use subdued warm tones; larger nature areas are visible from the
overview zoom. Dark brand controls and green markers remain recognizable. It uses OpenFreeMap vector tiles
with the documented OpenMapTiles schema. It is not a copy of a proprietary map
style. OpenFreeMap explicitly allows commercial website/app use and currently
requires neither a subscription nor an API key. Its public service has no SLA.
Keep the visible linked OpenMapTiles and OpenStreetMap attribution; OpenFreeMap is
also credited. GeoNames attribution below directory maps remains necessary for
the separate city-coordinate catalogue.

Sources checked 13 November 2026:

- https://openfreemap.org/ (commercial use, attribution, public service)
- https://openfreemap.org/tos/ (service terms; no availability guarantee)
- https://openfreemap.org/privacy/ (technical requests, possible CDN, logs)
- https://openmaptiles.org/docs/schema/ (CC BY schema and required attribution)
- https://www.openstreetmap.org/copyright (ODbL map data)
- https://github.com/maplibre/maplibre-gl-js (BSD-3-Clause renderer)
- https://github.com/maplibre/maplibre-gl-leaflet (ISC integration)

The renderer and its worker are bundled locally. Opening a map loads the
background through the same-origin `/api/basemap/` routes. The server retrieves
only the permitted OpenFreeMap dataset metadata, tile coordinates and glyph ranges.
It rebuilds the tile template to point at CineGenius. It sends a fixed identifier
without forwarding incoming cookies, IP headers, credentials or page URLs.
OpenFreeMap can see the server address, request time and requested tile area.
The client must never fall back to direct provider requests after an error.
Keep provider attribution visible and the privacy notice aligned with this flow.

Keep the existing Leaflet viewport, clusters, approximate-location circles and
history behavior. MapLibre only renders the background; locale changes update its
labels without recreating the map. Two workers bound background processing. Errors
keep the list available and offer an explicit retry; unsupported WebGL must fail
visibly rather than leave a silent empty map. Browser simulations do not establish
native iOS/Android compatibility or physical-device GPU performance.
