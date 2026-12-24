"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { List, Maximize2, Minimize2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import LocationMap, { type HomeMapSelection } from "./LocationMap";
import HomeMapLegend from "./HomeMapLegend";
import { HOME_MAP_AREAS, HOME_MAP_COLORS, type HomeMapPoint } from "@/lib/home-map";
import { inMapBounds, type MapBounds } from "@/lib/location-map";
import { isFramesMap } from "@/lib/map-style";
import styles from "./HomeMap.module.css";

const noop = () => {};

function MapView({ entries, expanded, onToggle, initialBounds, onBoundsChange, active = true }: {
  entries: HomeMapPoint[]; expanded: boolean; onToggle: () => void;
  initialBounds: MapBounds | null; onBoundsChange: (bounds: MapBounds) => void; active?: boolean;
}) {
  const t = useTranslations("HomeMap"), areas = useTranslations("UnifiedSearch");
  const mapUi = useTranslations("locationMap");
  const frames = isFramesMap();
  const [hidden, setHidden] = useState(false);
  const [viewport, setViewport] = useState(initialBounds);
  const [selected, setSelected] = useState<HomeMapSelection | null>(null);
  const showPoint = useCallback((point: HomeMapSelection | null) => {
    setSelected(point);
    setHidden(false);
  }, []);
  const clusterLabel = useCallback((count: number) => t("entries", { count }), [t]);
  const trackBounds = useCallback((bounds: MapBounds) => {
    if (frames) {
      setViewport(bounds);
      setSelected(point => point && inMapBounds(point, bounds) ? point : null);
    }
    onBoundsChange(bounds);
  }, [frames, onBoundsChange]);
  const locations = useMemo(() => entries.map(entry => ({
    id: `${entry.area}:${entry.lat}:${entry.lng}`, type: entry.area,
    title: t("pointCount", { area: entry.area === "organizations" ? t("educationOrganizations") : areas(`areas.${entry.area}`), count: entry.count }),
    city: "", price: 0, image: "", lat: entry.lat, lng: entry.lng, count: entry.count,
    markerColor: HOME_MAP_COLORS[entry.area],
  })), [entries, t, areas]);
  const rows = frames ? locations.filter(row => selected
    ? row.lat === selected.lat && row.lng === selected.lng
    : viewport && inMapBounds(row, viewport)) : [];
  const breakdown = HOME_MAP_AREAS.map(area => ({
    area, count: rows.reduce((sum, row) => sum + (row.type === area ? row.count : 0), 0),
  })).filter(row => row.count > 0);
  const total = breakdown.reduce((sum, row) => sum + row.count, 0);
  return <div className={`${styles.frame} ${expanded ? styles.expanded : ""}`}>
    <div className={styles.map}>
      <LocationMap locations={locations} activeId={selected ? rows[0]?.id ?? null : null} onHover={noop} selectionControlled={frames} onHomePoint={frames ? showPoint : undefined} userLocation={null} radiusKm={50}
        preserveViewport viewportActive={active} appliedBounds={initialBounds} onApplyBounds={noop} onBoundsChange={trackBounds}
        presentation="home" pageScroll={!expanded}
        labels={{ label: t("label"), results: "", empty: t("empty"), unknownCoordinates: "", error: t("error"), cluster: clusterLabel }} />
      <button type="button" className={styles.expand} autoFocus={expanded} aria-label={expanded ? t("collapse") : t("expand")} onClick={onToggle}>
        {expanded ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}
      </button>
      {hidden && total > 0 && <button className={styles.reopen} type="button" aria-label={t("legend")} onClick={() => setHidden(false)}>
        <List size={18} aria-hidden="true" />
      </button>}
    </div>
    {!hidden && total > 0 && (
      <aside className={styles.summary} aria-live="polite" aria-label={t("legend")}>
        <button type="button" aria-label={mapUi("closePreview")} onClick={() => { setSelected(null); setHidden(true); }}><X size={17} aria-hidden="true" /></button>
        <h3><bdi>{selected?.label || t("legend")}</bdi><span aria-hidden="true">.</span></h3>
        <p>{total === 1 ? rows[0].title : clusterLabel(total)}</p>
        {total > 1 && <dl>
          {breakdown.map(row => <div key={row.area}>
            <dt>{row.area === "organizations" ? t("educationOrganizations") : areas(`areas.${row.area}`)}</dt>
            <dd>{row.count}</dd>
          </div>)}
        </dl>}
      </aside>
    )}
    <HomeMapLegend />
  </div>;
}

function ExpandedMap({ entries, initialBounds, onBoundsChange, onClose }: {
  entries: HomeMapPoint[]; initialBounds: MapBounds | null; onBoundsChange: (bounds: MapBounds) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = useTranslations("HomeMap");
  useEffect(() => {
    const node = dialog.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    node?.showModal(); document.body.style.overflow = "hidden";
    return () => { node?.close(); document.body.style.overflow = overflow; previousFocus?.focus(); };
  }, []);
  return createPortal(<dialog ref={dialog} className={styles.dialog} aria-label={t("label")} onCancel={event => { event.preventDefault(); onClose(); }}>
    <MapView entries={entries} expanded onToggle={onClose} initialBounds={initialBounds} onBoundsChange={onBoundsChange} />
  </dialog>, document.body);
}

export default function HomeMapCanvas({ entries, heading }: { entries: HomeMapPoint[]; heading?: string }) {
  const t = useTranslations("HomeMap");
  const [expanded, setExpanded] = useState<{ bounds: MapBounds | null } | null>(null);
  const [inlineBounds, setInlineBounds] = useState<MapBounds | null>(null);
  const bounds = useRef<MapBounds | null>(null);
  const rememberBounds = useCallback((value: MapBounds) => { bounds.current = value; }, []);
  const close = useCallback(() => { setInlineBounds(bounds.current); setExpanded(null); }, []);
  return <>
    {heading && <div className={styles.heading}><h2>{heading}</h2><button type="button" onClick={() => setExpanded({ bounds: bounds.current })}>{t("expand")}</button></div>}
    <MapView entries={entries} expanded={false} active={!expanded} onToggle={() => setExpanded({ bounds: bounds.current })} initialBounds={inlineBounds} onBoundsChange={rememberBounds} />
    {expanded && <ExpandedMap entries={entries} initialBounds={expanded.bounds} onBoundsChange={rememberBounds} onClose={close} />}
  </>;
}
