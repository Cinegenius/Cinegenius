"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

/** Search fragments stay in browser history for Back and reload. They are
 * excluded from HTTP request URLs and referrers. Older query links still work. */
export function useSearchLocation() {
  const params = useSearchParams();
  const [fragment, setFragment] = useState("");
  useEffect(() => {
    const read = () => setFragment(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
    };
  }, [params]);
  const combined = new URLSearchParams(params);
  const data = new URLSearchParams(fragment);
  for (const key of ["q", "plan"]) {
    if (!combined.has(key) && data.has(key)) combined.set(key, data.get(key)!);
  }
  return combined;
}
