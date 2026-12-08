export const SITE_NAV_MENU_ID = "site-navigation-menu";
export const SITE_NAV_SIGN_OUT_EVENT = "cinegenius:request-sign-out";

export type SiteNavigationIcon = "crew" | "locations" | "messages" | "account" | "more" | "home" | "marketplace" | "jobs" | "companies" | "projects" | "news" | "ai" | "organizations" | "profile" | "offers" | "saved" | "contacts" | "homies" | "bookings" | "notifications" | "payments" | "settings" | "analytics" | "security" | "help" | "support";
export type PrimaryNavigationId = "crew" | "locations" | "marketplace" | "jobs" | "companies" | "messages" | "news" | "account" | "more";
type NavigationLink = { readonly id: string; readonly href: string; readonly key: string; readonly icon: SiteNavigationIcon };
type PrimaryNavigationItem = { readonly id: PrimaryNavigationId; readonly key: string; readonly icon: SiteNavigationIcon } & ({ readonly kind: "link"; readonly href: string } | { readonly kind: "menu"; readonly href?: never });

/** Stable header destinations; the mobile bar uses direct links without a second menu. */
export const PRIMARY_NAV_ITEMS: readonly PrimaryNavigationItem[] = [
  { id: "crew", kind: "link", href: "/creators", key: "crew", icon: "crew" },
  { id: "locations", kind: "link", href: "/locations", key: "locations", icon: "locations" },
  { id: "marketplace", kind: "link", href: "/props", key: "marketplace", icon: "marketplace" },
  { id: "jobs", kind: "link", href: "/jobs", key: "jobs", icon: "jobs" },
  { id: "companies", kind: "link", href: "/companies", key: "companies", icon: "companies" },
  { id: "news", kind: "link", href: "/news", key: "news", icon: "news" },
  { id: "more", kind: "menu", key: "more", icon: "more" },
];

export const BROWSE_NAV_ITEMS: readonly NavigationLink[] = [
  { id: "home", href: "/", key: "home", icon: "home" },
  { id: "crew", href: "/creators", key: "crew", icon: "crew" },
  { id: "locations", href: "/locations", key: "locations", icon: "locations" },
  { id: "marketplace", href: "/props", key: "marketplace", icon: "marketplace" },
  { id: "jobs", href: "/jobs", key: "jobs", icon: "jobs" },
  { id: "companies", href: "/companies", key: "companies", icon: "companies" },
  { id: "news", href: "/news", key: "news", icon: "news" },
  { id: "schools", href: "/schools", key: "schools", icon: "organizations" },
  { id: "organizations", href: "/organizations", key: "organizations", icon: "organizations" },
  { id: "projects", href: "/projects", key: "projects", icon: "projects" },
  { id: "apps", href: "/apps", key: "apps", icon: "more" },
];

/** The logo already opens Home; every other public destination can fit in the header. */
export const DESKTOP_NAV_ITEMS = BROWSE_NAV_ITEMS.filter(item => item.id !== "home");

export function visibleHeaderItemCount(available: number, itemWidths: readonly number[], moreWidth: number) {
  if (!Number.isFinite(available) || available <= 0 || !Number.isFinite(moreWidth) || moreWidth <= 0) return 0;
  let used = moreWidth;
  let count = 0;
  for (const width of itemWidths) {
    if (!Number.isFinite(width) || width <= 0 || used + width > available) break;
    used += width;
    count += 1;
  }
  return count;
}

/** Planned areas have no destination until they are ready to use. */
export const UPCOMING_NAV_ITEMS: readonly Omit<NavigationLink, "href">[] = [
  { id: "ai", key: "ai", icon: "ai" },
];

export const MOBILE_NAV_ITEMS: readonly NavigationLink[] = [
  { id: "crew", href: "/creators", key: "crew", icon: "crew" },
  { id: "marketplace", href: "/props", key: "marketplace", icon: "marketplace" },
  { id: "news", href: "/news", key: "news", icon: "news" },
  { id: "locations", href: "/locations", key: "locations", icon: "locations" },
  { id: "companies", href: "/companies", key: "companies", icon: "companies" },
];

/** Direct desktop links stay reachable from the compact header menu on tablets. */
export function isPrimaryBrowseItem(id: string) {
  return PRIMARY_NAV_ITEMS.some(item => item.kind === "link" && item.id === id);
}

/** Compact portrait menu; management destinations live in Mein Bereich. */
export const ACCOUNT_NAV_ITEMS: readonly NavigationLink[] = [
  { id: "overview", href: "/dashboard", key: "personalArea", icon: "account" },
  { id: "public-profile", href: "/profile", key: "publicProfile", icon: "profile" },
  { id: "settings", href: "/dashboard?tab=settings", key: "accountSettings", icon: "settings" },
];

export const PERSONAL_CONTENT_ITEMS: readonly NavigationLink[] = [
  { id: "profile", href: "/profile", key: "myProfile", icon: "profile" },
  { id: "offers", href: "/dashboard?tab=listings", key: "myOffers", icon: "offers" },
  { id: "bookings", href: "/dashboard?tab=bookings", key: "bookings", icon: "bookings" },
  { id: "company", href: "/company-dashboard", key: "manageCompany", icon: "companies" },
  { id: "mySchool", href: "/schools/manage", key: "mySchool", icon: "organizations" },
  { id: "myApps", href: "/apps/manage", key: "myApps", icon: "more" },
];
export const PERSONAL_ACTIVITY_ITEMS: readonly NavigationLink[] = [
  { id: "messages", href: "/messages", key: "messages", icon: "messages" },
  { id: "contacts", href: "/messages?view=friends", key: "contacts", icon: "contacts" },
  { id: "homies", href: "/messages?view=friends&homies=1", key: "homies", icon: "homies" },
  { id: "saved", href: "/favorites", key: "savedItems", icon: "saved" },
];

export function routeMatches(pathname: string, route: string) {
  return pathname === route || (route !== "/" && pathname.startsWith(`${route}/`));
}

export function activeNavigationId(pathname: string): PrimaryNavigationId {
  if (routeMatches(pathname, "/creators") || routeMatches(pathname, "/person") || pathname.startsWith("/profile/")) return "crew";
  if (routeMatches(pathname, "/props")) return "marketplace";
  if (routeMatches(pathname, "/locations")) return "locations";
  if (routeMatches(pathname, "/jobs")) return "jobs";
  if (routeMatches(pathname, "/companies")) return "companies";
  if (routeMatches(pathname, "/messages") || routeMatches(pathname, "/notifications")) return "messages";
  if (routeMatches(pathname, "/news")) return "news";
  if (["/schools/manage", "/dashboard", "/profile", "/favorites", "/notifications", "/invoices", "/company-dashboard", "/organization-dashboard", "/inserat", "/admin"].some(route => routeMatches(pathname, route))) return "account";
  return "more";
}

export function activeMobileNavigationId(pathname: string) {
  if (routeMatches(pathname, "/jobs")) return "more";
  return activeNavigationId(pathname);
}

export function hideMobileNavigation(pathname: string, chatOpen: boolean) {
  return ["/sign-in", "/sign-up", "/profile-setup"].some(route => routeMatches(pathname, route))
    || (routeMatches(pathname, "/messages") && chatOpen);
}
