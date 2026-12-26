"use client";

import { TranslatedText } from "@/components/ContentTranslation";


import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { MapPin, RotateCcw, X } from "lucide-react";
import ListingImage from "@/components/ListingImage";
import BrowseResultCount from "@/components/BrowseResultCount";
import { listingPriceLabel } from "@/lib/listing-price";
import { placeDisplay } from "@/lib/places/core";
import { locationCategoryLabel } from "@/lib/location-category-labels";
import { readPublicLocationArea } from "@/lib/location-privacy";
import { hasCoordinates, inMapBounds, type MapBounds } from "@/lib/location-map";
import { isFramesMap, mapLabelExpression } from "@/lib/map-style";
import { homeMapLabel } from "@/lib/home-map-label";
import { mapMarkerStyle } from "@/lib/smart-search-map";
import type { Map as VectorMap } from "maplibre-gl";
import type * as Leaflet from "leaflet";
import styles from "./LocationMap.module.css";

type Location = {
  id: string; title: string; type: string; city: string;
  price: number; image: string; lat: number | null; lng: number | null;
  metadata?: Record<string, unknown>;
  focalPoint?: { x: number; y: number } | null;
  markerColor?: string;
  companyMarker?: string;
  /** Anonymous homepage totals; ordinary directory locations always count as one. */
  count?: number;
  titleContent?: ReactNode;
};
export type HomeMapSelection = { lat: number; lng: number; label: string };
type Props = {
  onHomePoint?: (point: HomeMapSelection | null) => void;
  presentation?: "directory" | "home";
  /** Embedded homepage maps leave one-finger/wheel scrolling to the page. */
  pageScroll?: boolean;
  preserveViewport?: boolean;
  /** Native Smart keeps the map mounted while hidden; pause zero-size work. */
  viewportActive?: boolean;
  labels?: { label: string; results: string; empty: string; unknownCoordinates: string; cluster?: (count: number) => string; error?: string; applyArea?: string; nativeApplyArea?: string };
  renderPreview?: (location: Location) => ReactNode;
  renderCompanyPanel?: (options: {
    selected?: Location; choices: Location[]; choose: (id: string | null) => void; close: () => void;
  }) => ReactNode;
  readOnly?: boolean;
  onBoundsChange?: (bounds: MapBounds) => void;
  visibleCount?: number;
  countPending?: boolean;
  locations: Location[];
  /** An opt-in directory owns the pin and list selection together. */
  selectionControlled?: boolean;
  activeId: string | null;
  onHover: (id: string | null) => void;
  userLocation: [number, number] | null;
  radiusKm: number;
  appliedBounds: MapBounds | null;
  onApplyBounds: (bounds: MapBounds | null) => void;
};

function viewportReady(active: boolean | undefined, container: HTMLDivElement | null) {
  return active === undefined || !!active && !!container && container.clientWidth > 0 && container.clientHeight > 0;
}

// Mount neither the map engine nor its external tile/font sources before a
// deliberate activation. The choice only lasts while this map is mounted.
export default function LocationMap(props: Props) {
  const [active, setActive] = useState(false);
  const t = useTranslations("directoryMap");
  if (active) return <ActiveLocationMap {...props} />;
  return <div className="flex h-full min-h-0 w-full flex-col overflow-y-auto rounded-xl border border-border bg-bg-secondary px-4 py-3 text-center text-sm text-text-secondary">
    <div className="m-auto w-full max-w-lg [overflow-wrap:anywhere]">
      <button type="button" className="mb-2 inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 py-2 font-semibold text-text-primary hover:border-gold"
        onClick={() => setActive(true)}>{t("loadExternal")}</button>
      <p>{t.rich("providerNotice", {provider: chunks =>
        <a className="inline-flex min-h-11 items-center text-gold underline" href="https://openfreemap.org/privacy/" target="_blank" rel="noreferrer">{chunks}</a>})}</p>
    </div>
  </div>;
}

function ActiveLocationMap({ presentation = "directory", onHomePoint, pageScroll = false, preserveViewport = false, viewportActive, readOnly = false, locations, activeId, onHover, selectionControlled = false, userLocation, radiusKm, appliedBounds, onApplyBounds, onBoundsChange, visibleCount, countPending = false, labels, renderPreview, renderCompanyPanel }: Props) {
  const managesViewport = viewportActive !== undefined;
  const clusterLabel = labels?.cluster;
  const t = useTranslations("locationMap");
  const mapUi = useTranslations("directoryMap"), commonUi = useTranslations("notifications");
  const zoom = useRef<Leaflet.Control.Zoom | null>(null);
  const zoomLabels = useRef({ zoomInTitle: mapUi("zoomIn"), zoomOutTitle: mapUi("zoomOut") });
  const privacyText = useTranslations("locationPrivacy");
  const priceText = useTranslations("MarketplaceOffer");
  const locale = useLocale();
  const categoryText = useTranslations("menu");
  const locationsText = useTranslations("locations");
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const fittedMap = useRef<Leaflet.Map | null>(null);
  const previousAppliedBounds = useRef<MapBounds | null>(appliedBounds);
  const pendingResetFit = useRef(false);
  const pendingInitialBounds = useRef<MapBounds | null>(null);
  const viewportActivity = useRef(viewportActive);
  const [map, setMap] = useState<Leaflet.Map | null>(null);
  useEffect(() => {
    if (presentation !== "home" || !map || !appliedBounds || viewportActive === false) return;
    map.fitBounds([[appliedBounds.south, appliedBounds.west], [appliedBounds.north, appliedBounds.east]], { animate: false });
  }, [presentation, map, appliedBounds, viewportActive]);
  useEffect(() => {
    if (!map || presentation !== "home") return;
    if (pageScroll) map.scrollWheelZoom.disable(); else map.scrollWheelZoom.enable();
    if (pageScroll && window.matchMedia("(pointer: coarse)").matches) map.dragging.disable(); else map.dragging.enable();
  }, [map, pageScroll, presentation]);
  useEffect(() => {
    viewportActivity.current = viewportActive;
    if (viewportActive !== undefined && map && mapRef.current === map && viewportReady(viewportActive, containerRef.current)) {
      map.invalidateSize();
      const restore = pendingInitialBounds.current;
      if (restore && !pendingResetFit.current) {
        pendingInitialBounds.current = null;
        map.fitBounds([[restore.south, restore.west], [restore.north, restore.east]], { animate: false });
      }
    }
  }, [viewportActive, map]);
  const [moved, setMoved] = useState(false);
  const [basemapReady, setBasemapReady] = useState(false);
  const initialLocale = useRef(locale);
  const vectorMap = useRef<VectorMap | null>(null);
  useEffect(() => {
    initialLocale.current = locale;
    if (!basemapReady || !vectorMap.current) return;
    for (const layer of vectorMap.current.getStyle().layers) {
      if (layer.type === "symbol") vectorMap.current.setLayoutProperty(layer.id, "text-field", mapLabelExpression(locale));
    }
  }, [locale, basemapReady]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectionKey = locations.map(location => location.id).join(",");
  const [selection, setSelection] = useState<{ scope: string; id: string | null; cluster: string[] }>({ scope: selectionKey, id: null, cluster: [] });
  if (selection.scope !== selectionKey) setSelection({ scope: selectionKey, id: null, cluster: [] });
  const hoverRef = useRef(onHover);
  const controlledActive = useRef(activeId);
  const markerMembers = useRef(new WeakMap<Leaflet.Marker, string[]>());
  useEffect(() => { controlledActive.current = activeId; }, [activeId]);
  const boundsChangeRef = useRef(onBoundsChange);
  const locationsRef = useRef(locations);
  const automaticBounds = Boolean(onBoundsChange);
  const hasMapPoints = locations.some(hasCoordinates);
  useEffect(() => { boundsChangeRef.current = onBoundsChange; }, [onBoundsChange]);
  useEffect(() => { locationsRef.current = locations; }, [locations]);
  const initialBounds = useRef(appliedBounds);
  useEffect(() => { initialBounds.current = appliedBounds; }, [appliedBounds]);
  useEffect(() => {
    const container = zoom.current?.getContainer();
    for (const [selector, label] of [[".leaflet-control-zoom-in", mapUi("zoomIn")], [".leaflet-control-zoom-out", mapUi("zoomOut")]]) {
      const control = container?.querySelector(selector);
      control?.setAttribute("title", label); control?.setAttribute("aria-label", label);
    }
  }, [map, mapUi]);
  useEffect(() => { hoverRef.current = onHover; }, [onHover]);
  const selected = selectionControlled ? locations.find(location => location.id === activeId && hasCoordinates(location))
    : selection.scope === selectionKey ? locations.find(location => location.id === selection.id) : undefined;
  const clusterLocations = selection.scope === selectionKey ? locations.filter(location => selection.cluster.includes(location.id)) : [];
  const select = (id: string | null, cluster: string[] = []) => {
    setSelection({ scope: selectionKey, id, cluster });
    onHover(id);
  };

  const companyPanel = presentation !== "home" && (selected?.companyMarker || (!selected && clusterLocations.some(row => row.companyMarker)))
    ? renderCompanyPanel?.({ selected, choices: clusterLocations, choose: id => select(id, selection.cluster), close: () => select(null) })
    : null;

  useEffect(() => {
    if (!map) return;
    let previousBounds = "";
    const updateBounds = () => {
      if (mapRef.current !== map || !viewportReady(viewportActivity.current, containerRef.current) || pendingResetFit.current || pendingInitialBounds.current) return;
      if (!automaticBounds) { setMoved(true); return; }
      // Do not lock an empty initial map before asynchronously loaded results can fit.
      if (!hasMapPoints) return;
      const bounds = map.getBounds();
      const next = {south: bounds.getSouth(), north: bounds.getNorth(), west: bounds.getWest(), east: bounds.getEast()};
      const key = JSON.stringify(next);
      if (key === previousBounds) return;
      previousBounds = key;
      boundsChangeRef.current?.(next);
      setSelection(current => {
        if (!current.id && !current.cluster.length) return current;
        const point = locationsRef.current.find(location => location.id === current.id);
        // Focusing a marker near an edge can pan Leaflet after the tap. Keep
        // its preview while the point remains visible; cluster choices expire.
        if (point && hasCoordinates(point) && inMapBounds(point, next)) return current;
        return {...current, id: null, cluster: []};
      });
      if (!selectionControlled) hoverRef.current(null);
    };
    map.on("moveend", updateBounds);
    if (automaticBounds) {
      map.on("zoomend", updateBounds);
      map.on("resize", updateBounds);
      updateBounds();
    }
    return () => { map.off("moveend", updateBounds); map.off("zoomend", updateBounds); map.off("resize", updateBounds); };
  }, [map, automaticBounds, hasMapPoints, viewportActive, selectionControlled]);

  useEffect(() => {
    let cancelled = false;
    let instance: Leaflet.Map | null = null;
    const observer = new ResizeObserver(() => {
      if (viewportReady(viewportActivity.current, containerRef.current)) instance?.invalidateSize();
    });
    async function initialize() {
      try {
        const [leaflet, { createBasemap }] = await Promise.all([import("leaflet"), import("@/lib/map-basemap")]);
        const L = leaflet.default;
        if (cancelled || !containerRef.current) return;
        const animate = !(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
        instance = L.map(containerRef.current, { center: [51, 10], zoom: 6, minZoom: presentation === "home" ? 0 : 2, maxZoom: 19, maxBounds: [[-85, -Infinity], [85, Infinity]], maxBoundsViscosity: 1, zoomControl: false, zoomAnimation: animate, fadeAnimation: animate,
          // Native Smart's observer owns resize while its mounted map is hidden.
          // Leaflet's independent window handler would otherwise measure 0px.
          trackResize: !managesViewport });
        mapRef.current = instance;
        const bounds = initialBounds.current;
        pendingInitialBounds.current = null;
        if (bounds) {
          if (viewportReady(viewportActivity.current, containerRef.current)) instance.fitBounds([[bounds.south, bounds.west], [bounds.north, bounds.east]], { animate: false });
          else pendingInitialBounds.current = bounds;
        }
        instance.attributionControl.setPrefix(false);
        const basemap = createBasemap(initialLocale.current).addTo(instance);
        vectorMap.current = basemap.getMaplibreMap();
        basemap.getMaplibreMap().on("load", () => { if (!cancelled) setBasemapReady(true); });
        basemap.getMaplibreMap().on("error", () => { if (!cancelled) setFailed(true); });
        zoom.current = L.control.zoom({ position: "topright", ...zoomLabels.current }).addTo(instance);
        observer.observe(containerRef.current);
        setMap(instance);
      } catch (error) {
        if (!cancelled) { console.error("Map initialization failed", error); setFailed(true); }
      }
    }
    void initialize();
    return () => {
      cancelled = true;
      observer.disconnect();
      if (instance) {
        // Leaflet 1.9.4 leaves a 250ms zoom-end timer alive after remove(). Its
        // callback checks this flag before touching panes that no longer exist.
        (instance as Leaflet.Map & { _animatingZoom?: boolean })._animatingZoom = false;
        instance.remove();
      }
      mapRef.current = null;
      vectorMap.current = null;
      zoom.current = null;
    };
  }, [attempt, managesViewport, presentation]);

  // Hover only changes marker styling; it never destroys an open touch preview.
  useEffect(() => {
    if (!map) return;
    let cancelled = false;
    let group: Leaflet.LayerGroup | undefined;
    async function initializeMarkers() {
      const L = (await import("leaflet")).default;
      if (cancelled || mapRef.current !== map) return;
      const framesHome = presentation === "home" && isFramesMap() && !!onHomePoint;
      group = L.layerGroup().addTo(map!);
      let renderedViewport = "";
      const render = () => {
        if (mapRef.current !== map) return;
        const bounds = map!.getBounds();
        const viewport = {south: bounds.getSouth(), north: bounds.getNorth(), west: bounds.getWest(), east: bounds.getEast()};
        const key = JSON.stringify([map!.getZoom(), viewport]);
        // A completed zoom emits both zoomend and moveend for the same view.
        if (key === renderedViewport) return;
        renderedViewport = key;
        group!.clearLayers();
        const pending = locations.filter(hasCoordinates).filter(location => !automaticBounds || inMapBounds(location, viewport));
        const projected = new Map(pending.map(location => [location.id, map!.latLngToLayerPoint([location.lat, location.lng])]));
        for (const location of pending) {
          const area = readPublicLocationArea(location.metadata);
          if (area) L.circle([area.lat, area.lng], { radius: area.radius_meters, color: "#C2F135", fillOpacity: 0.07, weight: 1.5, interactive: false }).addTo(group!);
        }
        const used = new Set<string>();
        for (const location of pending) {
          if (used.has(location.id)) continue;
          const point = projected.get(location.id)!;
          const members = pending.filter(other => !used.has(other.id)
            && point.distanceTo(projected.get(other.id)!) <= 44);
          members.forEach(member => used.add(member.id));
          const total = presentation === "home" ? members.reduce((sum, member) => sum + (member.count ?? 1), 0) : members.length;
          const clustered = total > 1;
          const company = !clustered && location.companyMarker;
          const showChoices = clustered && members.some(row => row.companyMarker)
            && members.every(row => row.lat === location.lat && row.lng === location.lng);
          const markerStyle = framesHome ? "" : mapMarkerStyle(members.map(member => member.markerColor), clustered);
          const marker = L.marker([
            presentation === "home" ? location.lat : members.reduce((sum, member) => sum + member.lat, 0) / members.length,
            presentation === "home" ? location.lng : members.reduce((sum, member) => sum + member.lng, 0) / members.length,
          ], {
            title: showChoices ? mapUi("showAll", { count: total })
              : clustered ? (clusterLabel?.(total) ?? t("cluster", { count: total })) : company || location.title,
            icon: L.divIcon({ className: "location-map-marker", iconSize: [44, 44], iconAnchor: [22, 22],
              html: company
                ? '<span class="location-map-marker__store"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 11v10h16V11M3 3h18l2 6a3 3 0 0 1-5.5 1.5 3.2 3.2 0 0 1-5.5 0 3.2 3.2 0 0 1-5.5 0A3 3 0 0 1 1 9zM10 21v-6h4v6"/></svg></span>'
                : `<span class="location-map-marker__dot${clustered ? " location-map-marker__cluster" : ""}"${markerStyle ? ` style="${markerStyle}"` : ""}>${clustered ? total : ""}</span>` }),
          }).addTo(group!);
          if (company) {
            const element = marker.getElement();
            element?.setAttribute("data-company-pin", "");
            element?.setAttribute("aria-label", company);
            // Keep the compact store icon near other markers and at map edges.
            const screen = map!.latLngToContainerPoint([location.lat, location.lng]);
            if (screen.x >= 75 && screen.x <= map!.getSize().x - 75
              && !pending.some(row => row !== location && point.distanceTo(projected.get(row.id)!) < 148)) {
              const label = document.createElement("bdi");
              label.textContent = location.title;
              element?.querySelector(".location-map-marker__store")?.append(label);
            }
          }
          markerMembers.current.set(marker, members.map(member => member.id));
          if (selectionControlled) marker.getElement()?.classList.toggle("location-map-marker--active", members.some(member => member.id === controlledActive.current));
          marker.on("click", () => {
            if (presentation === "home") {
              // A mixed cluster drills down. A single public point can show its
              // anonymous area totals, never an identity, profile or offer.
              if (framesHome) {
                if (members.every(member => member.lat === location.lat && member.lng === location.lng)) {
                  const { lat, lng } = location;
                  const label = homeMapLabel(vectorMap.current, lat, lng, initialLocale.current);
                  onHomePoint({ lat, lng, label });
                  return;
                }
                onHomePoint(null);
              }
              if (map!.getZoom() < 18) map!.fitBounds(L.latLngBounds(members.map(member => [member.lat, member.lng])), { padding: [50, 50], maxZoom: Math.min(18, map!.getZoom() + 3) });
              return;
            }
            if (readOnly) return;
            if (clustered) {
              if (showChoices || map!.getZoom() >= 18) {
                setSelection({ scope: locations.map(location => location.id).join(","), id: null, cluster: members.map(member => member.id) });
                if (selectionControlled) hoverRef.current(null);
              } else {
                map!.fitBounds(L.latLngBounds(members.map(member => [member.lat, member.lng])), { padding: [50, 50], maxZoom: Math.min(18, map!.getZoom() + 3) });
              }
            } else {
              setSelection({ scope: locations.map(location => location.id).join(","), id: location.id, cluster: [] }); hoverRef.current(location.id);
            }
          });
          marker.on("mouseover", () => { if (!selectionControlled && !clustered) hoverRef.current(location.id); });
          marker.on("mouseout", () => { if (!selectionControlled) hoverRef.current(null); });
        }
      };
      render(); map!.on("zoomend", render);
      if (automaticBounds) map!.on("moveend", render);
      cleanupRender = () => { map!.off("zoomend", render); map!.off("moveend", render); };
    }
    let cleanupRender = () => {};
    void initializeMarkers();
    return () => { cancelled = true; cleanupRender(); group?.remove(); };
  }, [map, locations, t, readOnly, automaticBounds, clusterLabel, presentation, selectionControlled, mapUi, onHomePoint]);

  useEffect(() => {
    if (!map || mapRef.current !== map) return;
    // Marker titles and DOM text are never interpreted as HTML.
    map.eachLayer(layer => {
      if (!("getElement" in layer)) return;
      const marker = layer as Leaflet.Marker;
      const location = locations.find(item => item.id === (selected?.id ?? activeId));
      const highlighted = selectionControlled
        ? Boolean(location && markerMembers.current.get(marker)?.includes(location.id))
        : location && hasCoordinates(location) && marker.getLatLng?.().equals([location.lat, location.lng]);
      marker.getElement()?.classList.toggle("location-map-marker--active", Boolean(highlighted));
    });
  }, [map, activeId, selected, locations, selectionControlled]);

  useEffect(() => {
    const reset = previousAppliedBounds.current !== null && appliedBounds === null;
    previousAppliedBounds.current = appliedBounds;
    if (reset && viewportActive !== undefined) { pendingResetFit.current = true; pendingInitialBounds.current = null; }
    if (!map || appliedBounds || !viewportReady(viewportActivity.current, containerRef.current)
      || (preserveViewport && fittedMap.current === map && !reset && !pendingResetFit.current)) return;
    const coords = locations.filter(hasCoordinates).map(location => [location.lat, location.lng] as [number, number]);
    if (coords.length) {
      void import("leaflet").then(({ default: L }) => {
        if (mapRef.current === map && !userLocation && viewportReady(viewportActivity.current, containerRef.current)) {
          fittedMap.current = map; pendingResetFit.current = false;
          // The inline web overview opens on Europe when it has public points
          // there. The reset control always fits *all* approved points worldwide.
          if (presentation === "home" && onHomePoint && coords.some(([lat, lng]) =>
            lat >= 44 && lat <= 56 && lng >= -5 && lng <= 22)) {
            map.setView([50, 9], map.getSize().x >= 760 ? 5 : 4, { animate: false });
          } else {
            map.fitBounds(L.latLngBounds(coords), { padding: [48, 48], maxZoom: 13, animate: false });
          }
          setMoved(false);
        }
      });
    }
  }, [map, locations, userLocation, appliedBounds, preserveViewport, viewportActive, presentation, onHomePoint]);

  useEffect(() => {
    if (!map || !userLocation) return;
    let cancelled = false;
    let circle: Leaflet.Circle | undefined;
    let marker: Leaflet.CircleMarker | undefined;
    void import("leaflet").then(({ default: L }) => {
      if (cancelled) return;
      circle = L.circle(userLocation, { radius: radiusKm * 1000, color: "#C2F135", fillOpacity: 0.07, weight: 1.5 }).addTo(map);
      marker = L.circleMarker(userLocation, { radius: 7, color: "white", fillColor: "#C2F135", fillOpacity: 1 }).addTo(map);
      marker.bindTooltip(t("yourLocation"));
      if (!appliedBounds) { map.fitBounds(circle.getBounds(), { padding: [32, 32], animate: false }); setMoved(false); }
    });
    return () => { cancelled = true; circle?.remove(); marker?.remove(); };
  }, [map, userLocation, radiusKm, t, appliedBounds]);

  return (
    <div className={`location-map relative isolate h-full min-h-0 w-full overflow-hidden rounded-xl border border-border bg-bg-secondary ${styles.surface}`} aria-label={labels?.label ?? t("label")}>
      <div ref={containerRef} className="h-full w-full" />
      {presentation === "home" && onHomePoint && map && hasMapPoints && <button type="button" className={styles.resetHome} aria-label={t("resetArea")} onClick={() => {
        onHomePoint(null);
        map.fitBounds(locations.filter(hasCoordinates).map(location => [location.lat, location.lng] as [number, number]), { padding: [48, 48], maxZoom: 13, animate: false });
      }}><RotateCcw size={17} aria-hidden="true" /></button>}
      {presentation !== "home" && <div className="location-map-count pointer-events-none absolute left-3 top-3 z-[500] text-xs font-medium">
        <BrowseResultCount count={countPending || (!basemapReady && !failed) ? null : visibleCount ?? locations.length}
          label={countPending ? labels?.results ?? mapUi("loading") : !basemapReady && !failed ? mapUi("loading") : labels?.results ?? locationsText("results", { count: visibleCount ?? locations.length })} />
      </div>}
      {!readOnly && !automaticBounds && <div className={`absolute left-3 top-16 z-[500] flex max-w-[calc(100%-5rem)] flex-wrap gap-2 ${labels?.nativeApplyArea ? styles.nativeActions : ""}`}>
        {moved && <button data-map-bounds-action="apply" type="button" onClick={() => { if (!map) return; const b = map.getBounds(); onApplyBounds({ south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() }); setMoved(false); }} className={`min-h-11 rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary ${labels?.nativeApplyArea ? `${styles.applyButton} ${styles.nativeApplyButton}` : ""}`}>
          {labels?.nativeApplyArea ? <><span className={styles.nativeCopy}><MapPin size={15} aria-hidden="true" />{labels.nativeApplyArea}</span>{" "}<span className={styles.webCopy}>{labels.applyArea ?? t("searchArea")}</span></> : labels?.applyArea ?? t("searchArea")}
        </button>}
        {appliedBounds && <button data-map-bounds-action="reset" type="button" aria-label={t("resetArea")} onClick={() => { onApplyBounds(null); setMoved(false); }} className={`min-h-11 rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary ${labels?.nativeApplyArea ? `${styles.applyButton} ${styles.resetButton}` : ""}`}>
          {labels?.nativeApplyArea ? <><span className={styles.nativeCopy} aria-hidden="true"><X size={16} /></span><span className={styles.webCopy}>{t("resetArea")}</span></> : t("resetArea")}
        </button>}
      </div>}
      {(labels?.unknownCoordinates ?? true) && locations.some(location => !hasCoordinates(location)) && <p className="absolute bottom-8 left-3 z-[400] rounded bg-bg-primary px-2 py-1 text-xs text-text-muted">{labels?.unknownCoordinates ?? t("unknownCoordinates")}</p>}
      {failed && <div role="alert" className={`${styles.errorState} absolute inset-x-3 top-16 z-[600] flex flex-wrap items-center gap-2 rounded-xl border border-border bg-bg-secondary p-3 text-sm text-text-secondary`}><p className="min-w-0 flex-1">{labels?.error ?? t("error")}</p><button type="button" onClick={() => { setFailed(false); setBasemapReady(false); setMap(null); setAttempt(value => value + 1); }} className="min-h-11 rounded-lg border border-border px-3 text-gold">{commonUi("retry")}</button></div>}
      {basemapReady && !failed && !countPending && (visibleCount ?? locations.length) === 0 && <p role="status" className={`${styles.emptyState} absolute inset-x-3 top-3 z-[500] rounded-lg border border-border bg-bg-primary p-4 text-sm text-text-secondary`}>{labels?.empty ?? t("empty")}</p>}
      {companyPanel}
      {!companyPanel && presentation !== "home" && (selected || clusterLocations.length > 0) && (
        <div className="location-map-preview absolute inset-x-3 bottom-16 z-[1100] mx-auto max-h-[calc(100%-9rem)] max-w-sm overflow-y-auto rounded-xl border border-border bg-bg-secondary shadow-xl">
          <button type="button" aria-label={t("closePreview")} onClick={() => { select(null); }} className="absolute right-0 top-0 z-10 flex size-11 items-center justify-center rounded-full bg-bg-primary/90 text-text-primary"><X size={18} /></button>
          {selected ? (renderPreview ? renderPreview(selected) : (
            <Link href={`/locations/${selected.id}`} className="block overflow-hidden rounded-xl p-3 focus-visible:outline-2 focus-visible:outline-gold">
              <div className="flex min-w-0 items-start gap-3">
                <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-bg-elevated">
                  {selected.image ? <ListingImage src={selected.image} alt="" fill mediaSize="thumbnail" sizes="48px" className="object-cover" style={{ objectPosition: selected.focalPoint ? `${selected.focalPoint.x}% ${selected.focalPoint.y}%` : "50% 50%" }} /> : <div className="flex h-full items-center justify-center text-text-muted"><MapPin size={22} aria-hidden="true" /></div>}
                </div>
                <div className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
                  <h3 className="line-clamp-2 pr-8 text-sm font-semibold text-text-primary" title={selected.title}>{selected.titleContent ?? <TranslatedText kind="listing" id={selected.id} field="title">{selected.title}</TranslatedText>}</h3>
                  <p className="line-clamp-2 text-xs text-text-muted">{placeDisplay(selected, selected.city, locale)} · {locationCategoryLabel(selected.type, categoryText)}</p>
                </div>
              </div>
              {readPublicLocationArea(selected.metadata) && <p className="mt-2 text-xs text-text-muted">{privacyText("publicArea")}</p>}
              <p className="mt-2 text-sm font-bold text-gold">{listingPriceLabel(selected.price, selected.metadata, "/Tag", locale, key => priceText(key))}</p>
              <span className="flex min-h-11 items-center text-sm font-medium text-gold">{t("details")} →</span>
            </Link>
          )) : <div className="max-h-60 overflow-y-auto p-3 pt-12">{clusterLocations.map(location => <button type="button" key={location.id} onClick={() => { select(location.id); }} className="block min-h-11 w-full border-b border-border p-2 text-left text-sm text-text-primary">{location.titleContent ?? <TranslatedText kind="listing" id={location.id} field="title">{location.title}</TranslatedText>}</button>)}</div>}
        </div>
      )}
    </div>
  );
}
