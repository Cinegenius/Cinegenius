export const SITE_NAV_MENU_ID = "site-navigation-menu";
export const SITE_NAV_SIGN_OUT_EVENT = "cinegenius:request-sign-out";

export type SiteNavigationIcon = "crew" | "locations" | "messages" | "account" | "more" | "home" | "marketplace" | "jobs" | "companies" | "projects" | "news" | "ai" | "organizations" | "profile" | "offers" | "saved" | "contacts" | "homies" | "bookings" | "notifications" | "payments" | "settings" | "analytics" | "security" | "help" | "support" | "schools" | "apps";
export type PrimaryNavigationId = "crew" | "locations" | "marketplace" | "jobs" | "companies" | "messages" | "news" | "account" | "more";
type NavigationLink = { readonly id: string; readonly href: string; readonly key: string; readonly icon: SiteNavigationIcon };
type PrimaryNavigationItem = { readonly id: string; readonly key: string; readonly icon: SiteNavigationIcon } & ({ readonly kind: "link"; readonly href: string } | { readonly kind: "menu"; readonly href?: never });

/** Public header: one direct link and three stable disclosure groups. */
export const PRIMARY_NAV_ITEMS: readonly PrimaryNavigationItem[] = [
  { id: "crew", kind: "link", href: "/creators", key: "crew", icon: "crew" },
  { id: "production", kind: "menu", key: "forShoot", icon: "locations" },
  { id: "education", kind: "menu", key: "jobsEducation", icon: "jobs" },
  { id: "explore", kind: "menu", key: "explore", icon: "news" },
];

export const BROWSE_NAV_ITEMS: readonly NavigationLink[] = [
  { id: "home", href: "/", key: "home", icon: "home" },
  { id: "crew", href: "/creators", key: "crew", icon: "crew" },
  { id: "locations", href: "/locations", key: "locations", icon: "locations" },
  { id: "marketplace", href: "/props", key: "marketplace", icon: "marketplace" },
  { id: "jobs", href: "/jobs", key: "jobs", icon: "jobs" },
  { id: "companies", href: "/companies", key: "companies", icon: "companies" },
  { id: "news", href: "/news", key: "news", icon: "news" },
  { id: "focus", href: "/spotlight", key: "focus", icon: "projects" },
  { id: "schools", href: "/schools", key: "schools", icon: "schools" },
  { id: "organizations", href: "/organizations", key: "organizations", icon: "organizations" },
  { id: "projects", href: "/projects", key: "productions", icon: "projects" },
  { id: "apps", href: "/apps", key: "apps", icon: "apps" },
];

/** Reuse a public destination without creating another site-wide menu. */
export function publicNavigationItem(id: SiteNavigationIcon) {
  const item = BROWSE_NAV_ITEMS.find(item => item.id === id);
  if (!item) throw new Error(`Unknown public navigation destination: ${id}`);
  return item;
}

export const DESKTOP_NAV_ITEMS = PRIMARY_NAV_ITEMS;
export const NAVIGATION_GROUPS = [
  { id: "production", key: "forShoot", hintKey: "productionHint", ids: ["locations", "marketplace", "companies"] },
  { id: "education", key: "jobsEducation", hintKey: "educationHint", ids: ["jobs", "schools"] },
  { id: "explore", key: "explore", hintKey: "exploreHint", ids: ["news", "focus", "projects", "organizations", "apps"] },
].map(group => ({ ...group, items: group.ids.map(id => BROWSE_NAV_ITEMS.find(item => item.id === id)!) }));

// On wide screens, put the most used destinations directly in the header.
// The remaining entries follow the same order as in the compact menu.
export const WIDE_HEADER_LINKS = (["crew", "companies", "locations", "marketplace", "jobs", "schools", "news"] as const)
  .map(id => publicNavigationItem(id));
export const WIDE_HEADER_MORE = {
  id: "more", key: "more", hintKey: "",
  items: NAVIGATION_GROUPS.flatMap(group => group.items).filter(item => !WIDE_HEADER_LINKS.includes(item)),
};

export function headerGroupsFit(available: number, required: number) {
  return Number.isFinite(available) && Number.isFinite(required) && required > 0 && available >= required + 2;
}

export function navigationSearchMatches(query: string, ...labels: string[]) {
  const normalize = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const words = normalize(query.trim()).split(/\s+/).filter(Boolean);
  const text = normalize(labels.join(" "));
  return words.every(word => text.includes(word));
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
