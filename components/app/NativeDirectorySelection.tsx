"use client";

import { useMemo, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import { useViewState } from "@/lib/use-view-state";
import { hasCoordinates, inMapBounds, type MapBounds } from "@/lib/location-map";
import styles from "../DirectoryResults.module.css";

type Point = { id: string; entityId?: string; lat?: number | null; lng?: number | null };

/** Selection is a view control on the existing account-owned history entry.
 * Only current public points can be selected; branch IDs retain their entity. */
export function useNativeDirectorySelection(key: string, items: readonly Point[], bounds: MapBounds | null) {
  const enabled = useNativeFilmjournal();
  const [savedId, setSavedId] = useViewState<string | null>(`filmjournal.${key}.selection`, null);
  const points = useMemo(() => items.filter(item => hasCoordinates({ lat: item.lat ?? null, lng: item.lng ?? null })), [items]);
  const active = enabled ? points.find(item => item.id === savedId && (!bounds || inMapBounds({lat:item.lat ?? null,lng:item.lng ?? null}, bounds))) : undefined;
  return {
    enabled,
    activeId: active?.id ?? null,
    entityId: active ? active.entityId ?? active.id : null,
    select: (id: string | null) => {
      if (enabled && (id === null || points.some(item => item.id === id))) setSavedId(id);
    },
    pointFor: (entityId: string) => points.find(item => (item.entityId ?? item.id) === entityId && (!bounds || inMapBounds({ lat: item.lat ?? null, lng: item.lng ?? null }, bounds)))?.id,
  };
}

/** The original link remains the detail action. Map selection is a separate
 * keyboard/touch target, never a nested button or an intercepted navigation. */
export default function NativeDirectoryMapEntry({ id, title, selection, map, children }: {
  id: string; title: string; selection: ReturnType<typeof useNativeDirectorySelection>; map: boolean; children: ReactNode;
}) {
  const t = useTranslations("locations");
  if (!selection.enabled || !map) return children;
  const point = selection.pointFor(id);
  return <div className={styles.mapEntry} data-selected={selection.entityId === id || undefined}>
    <div className={styles.mapEntryContent}>{children}</div>
    {point && <button type="button" aria-label={`${t("viewMap")}: ${title}`} aria-pressed={selection.entityId === id}
      className={styles.selectPin} onClick={() => selection.select(point)}><MapPin size={20} aria-hidden="true" /></button>}
  </div>;
}
