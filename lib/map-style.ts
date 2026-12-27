import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

export const MAP_ATTRIBUTION = '<a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>';

export function mapLabelExpression(locale: string): ExpressionSpecification {
  return ["coalesce", ["get", `name:${locale.split("-")[0]}`], ["get", "name:latin"], ["get", "name"]];
}

/** The native surface keeps its original cartography and marker legend. */
export function isFramesMap() {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  return root?.getAttribute("data-cg-native-community-appearance") !== "app"
    && root?.getAttribute("data-cg-native-work-team-container") !== "v1"
    && root?.getAttribute("data-cg-native-work-browser-container") !== "v1";
}

// TileJSON also supplies URLs to the renderer. Keep every fetch on the relay,
// even if a response ever contains an unexpected external tile template.
export function basemapRequest(url: string, origin: string) {
  const target = new URL(url, origin);
  if (target.origin !== origin || target.username || target.password || !target.pathname.startsWith("/api/basemap/")) {
    throw new Error("Invalid basemap resource");
  }
  return { url: target.href, referrerPolicy: "no-referrer" as const };
}

/** Both palettes use the same OpenMapTiles sources, layers and localized labels. */
export function cinegeniusMapStyle(locale: string, frames = false): StyleSpecification {
  const ink = (original: string, dark: string) => frames ? dark : original;
  const name = mapLabelExpression(locale);
  const source = { source: "openmaptiles" };
  const text = { "text-field": name, "text-font": ["Noto Sans Regular"], "text-padding": 6 };
  const textPaint = { "text-color": ink("#384b49", "#c2c7c5"), "text-halo-color": ink("#e4e5d6", "#202526"), "text-halo-width": 1.5 };
  return {
    version: 8,
    glyphs: "/api/basemap/fonts/{fontstack}/{range}.pbf",
    sources: { openmaptiles: { type: "vector", url: "/api/basemap/planet" } },
    layers: [
      { id: "land", type: "background", paint: { "background-color": ink("#cdd0bd", "#343738") } },
      {
        id: "nature", type: "fill", ...source, "source-layer": "landcover",
        paint: {
          "fill-color": ["match", ["get", "class"],
            "wood", ink("#93ad85", "#2b3230"), "grass", ink("#b3c495", "#303834"), "farmland", ink("#d2c79e", "#393a36"),
            "rock", ink("#b5b1a5", "#403f3d"), "sand", ink("#dfc99e", "#45413a"), "ice", ink("#e7eae3", "#4f5657"),
            "wetland", ink("#96b6a1", "#2d3838"), ink("#b5c3a1", "#333936")],
          "fill-opacity": 0.8,
        },
      },
      {
        id: "landuse", type: "fill", ...source, "source-layer": "landuse", minzoom: 4,
        paint: {
          "fill-color": ["match", ["get", "class"],
            ["residential", "suburb", "quarter", "neighbourhood"], ink("#c2beb3", "#3f4243"),
            ["commercial", "retail", "industrial", "railway"], ink("#b9b8ad", "#393d3f"),
            ["cemetery", "pitch", "playground", "track"], ink("#a9bf94", "#32403b"),
            ["school", "university", "college", "hospital"], ink("#d4c8b4", "#42403e"), ink("#c8c5b6", "#3b3e3e")],
          "fill-opacity": 0.65,
        },
      },
      { id: "parks", type: "fill", ...source, "source-layer": "park", minzoom: 4, paint: { "fill-color": ink("#91b182", "#30413c"), "fill-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0.25, 10, 0.45] } },
      { id: "water", type: "fill", ...source, "source-layer": "water", paint: { "fill-color": ink("#88b5c4", "#192326") } },
      { id: "rivers", type: "line", ...source, "source-layer": "waterway", minzoom: 9, paint: { "line-color": ink("#88b5c4", "#192326"), "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.5, 16, 3] } },
      { id: "buildings", type: "fill", ...source, "source-layer": "building", minzoom: 14, paint: { "fill-color": ink("#b6b6a7", "#494d4d"), "fill-outline-color": ink("#9da798", "#555858") } },
      { id: "local-roads", type: "line", ...source, "source-layer": "transportation", minzoom: 11, filter: ["in", "class", "minor", "service", "track", "path"], paint: { "line-color": ink("#efebd9", "#606362"), "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.5, 16, 2.5] } },
      { id: "main-roads", type: "line", ...source, "source-layer": "transportation", minzoom: 5, filter: ["in", "class", "motorway", "trunk", "primary", "secondary", "tertiary"], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ink("#e5cc91", "#77776e"), "line-opacity": 0.8, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 11, 1.5, 16, 4] } },
      { id: "rail", type: "line", ...source, "source-layer": "transportation", minzoom: 12, filter: ["==", "class", "rail"], paint: { "line-color": ink("#8f9c8b", "#83847e"), "line-width": 1, "line-dasharray": [2, 3] } },
      { id: "regions", type: "line", ...source, "source-layer": "boundary", minzoom: 6, filter: ["==", "admin_level", 4], paint: { "line-color": ink("#9fa997", "#656767"), "line-width": 0.8, "line-dasharray": [3, 4] } },
      { id: "borders", type: "line", ...source, "source-layer": "boundary", filter: ["all", ["==", "admin_level", 2], ["!=", "maritime", 1]], paint: { "line-color": ink("#85938b", "#878783"), "line-width": 1, "line-dasharray": [4, 3] } },
      { id: "street-names", type: "symbol", ...source, "source-layer": "transportation_name", minzoom: 13, layout: { ...text, "symbol-placement": "line", "text-size": 11 }, paint: textPaint },
      { id: "neighborhoods", type: "symbol", ...source, "source-layer": "place", minzoom: 11, filter: ["in", "class", "suburb", "quarter", "neighbourhood", "hamlet"], layout: { ...text, "text-size": 11 }, paint: { ...textPaint, "text-color": ink("#526563", "#aeb4b1") } },
      { id: "towns", type: "symbol", ...source, "source-layer": "place", minzoom: 8, filter: ["in", "class", "town", "village"], layout: { ...text, "text-size": 12 }, paint: textPaint },
      { id: "cities", type: "symbol", ...source, "source-layer": "place", minzoom: 3, filter: ["==", "class", "city"], layout: { ...text, "text-size": ["interpolate", ["linear"], ["zoom"], 3, 11, 10, 15], "symbol-sort-key": ["coalesce", ["get", "rank"], 10] }, paint: { ...textPaint, "text-color": ink("#243b46", "#edeede") } },
      { id: "countries", type: "symbol", ...source, "source-layer": "place", maxzoom: 7, filter: ["==", "class", "country"], layout: { ...text, "text-size": 12, "text-letter-spacing": 0.12, "text-transform": "uppercase" }, paint: { ...textPaint, "text-color": ink("#526563", "#aeb4b1") } },
    ],
  };
}
