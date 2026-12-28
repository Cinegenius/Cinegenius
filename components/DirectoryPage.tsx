import type { ReactNode } from "react";
import { SiteBackdrop } from "@/components/PageHeader";

type DirectoryArea = "apps" | "crew" | "marketplace" | "news" | "locations" | "companies" | "projects" | "jobs" | "animals" | "spotlight";

/** The public directories share the homepage's photo-free backdrop. */
export default function DirectoryPage({ area, publicIndex, children }: { area: DirectoryArea; publicIndex?: boolean; children: ReactNode }) {
  return <div className="directory-page relative isolate min-h-screen" data-frame-directory={publicIndex ? area : undefined}>
    <SiteBackdrop className="directory-page-backdrop fixed inset-0 z-[-1]" />
    {children}
    <div aria-hidden="true" className="mobile-bottom-nav-clear" />
  </div>;
}
