"use client";

import { useLayoutEffect } from "react";
import { useViewState } from "./use-view-state";

let checkedDocumentReload = false;

/** Keep Back/filter/paging stable, but let a hard reload start the new period. */
export function useCreatorMixEpoch(initialEpoch: number): number {
  const [epoch, setEpoch] = useViewState("crew.mixEpoch", initialEpoch);
  useLayoutEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const reload = !checkedDocumentReload && navigation?.type === "reload"
      && new URL(navigation.name).pathname === "/creators";
    checkedDocumentReload = true;
    // Persist even a first render: otherwise Back could adopt a later server epoch.
    setEpoch(previous => reload || !Number.isSafeInteger(previous) ? initialEpoch : previous);
  }, [initialEpoch, setEpoch]);
  return epoch;
}
