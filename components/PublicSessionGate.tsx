"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeCapability } from "@/lib/use-native-capability";

// Only these exact public pages have been checked for guest rendering.
// New routes, account flows and the native bridge always get the real provider.
const guestPages = new Set([
  "/", "/search", "/creators", "/locations", "/props", "/companies", "/jobs", "/projects", "/news", "/spotlight",
  "/about", "/melden", "/newsletter/confirm", "/newsletter/unsubscribe",
  "/datenschutz", "/impressum", "/agb", "/bildrechte", "/ki-transparenz",
]);

export default function PublicSessionGate({ children, connected, needsSession }: {
  children: ReactNode; connected: ReactNode; needsSession: boolean;
}) {
  const pathname = usePathname();
  const native = useNativeAppAppearance();
  const bridge = useNativeCapability("workspace");
  const [activated, setActivated] = useState(false);
  const connect = needsSession || activated || native || bridge || !guestPages.has(pathname);
  useEffect(() => {
    // Keep Clerk mounted across sign-in redirects and subsequent session changes.
    if (connect) { setActivated(true); return; }
    // An account may have signed in in another tab. Only check for the marker,
    // never read a token or use this hint to establish identity or permissions.
    const check = () => {
      if (document.visibilityState === "hidden") return;
      try {
        if (/(?:^|;\s*)__client_uat(?:_[^=;]+)?=[1-9]/.test(document.cookie)) setActivated(true);
      } catch { /* A blocked cookie jar must not prevent public browsing. */ }
    };
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    return () => {
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [connect]);
  return connect ? connected : children;
}
