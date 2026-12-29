"use client";

import { useEffect, useLayoutEffect } from "react";
import { useRouter } from "next/navigation";
import { scheduleViewUrlReplace } from "@/lib/view-url-sync";
import { takeDirectorySearch } from "@/lib/directory-search";

/** Query changes replace only the current list entry; navigation always takes priority. */
export function useViewUrl(href: string, delay = 300, onLaunch?: (query: string, cityText: string) => void) {
  const router = useRouter();
  useLayoutEffect(() => {
    if (!onLaunch) return;
    const launch = takeDirectorySearch(window.location);
    if (!launch) return;
    onLaunch(launch.query, launch.cityText);
    // Keep the actual Next history entry, including the just-updated view controls.
    try {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    } catch { /* A restricted history API only leaves the opaque, already used fragment. */ }
  }, [onLaunch]);
  useEffect(() => scheduleViewUrlReplace(window, href, next => router.replace(next, { scroll: false }), delay), [href, delay, router]);
}
