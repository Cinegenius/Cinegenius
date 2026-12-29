export const PLACE_REVIEW_TABLES = ['profiles', 'companies', 'listings', 'projects', 'organizations', 'organization_entries', 'community_posts'] as const;
export type AdminAttentionShortcut = { id: string; label: string; detail?: string; tab?: string; fields?: Record<string, unknown>; query?: Record<string, string>; href?: string };
export const ADMIN_ATTENTION_SHORTCUTS: AdminAttentionShortcut[] = [
  { id: "pendingSpotlight", label: "FocusPdf.queueTitle", href: "/admin/spotlight" },
  { id: "pendingApps", label: "Apps.title", detail: "Apps.status.pending", href: "/services/apps" },
  { id: 'pendingProjects', label: 'nav.projects', detail: 'ProjectReview.pending', tab: 'projects', fields: { projectReviewStatus: 'pending', projectReviewPage: 1, projectReviewSearch: '' } },
  { id: 'pendingEquipment', label: 'AdminReview.types.company_equipment', detail: 'OfferModeration.statuses.pending', tab: 'reviews', query: { queue: 'company_equipment' }, fields: { reviewKind: 'company_equipment', reviewStatus: 'pending', reviewPage: 1, reviewSearch: '', reviewCompany: '', reviewFocus: '' } },
  { id: 'pendingOffers', label: 'profile.tabListings', detail: 'OfferModeration.statuses.pending', tab: 'reviews', query: { queue: 'listing' }, fields: { reviewKind: 'listing', reviewStatus: 'pending', reviewPage: 1, reviewSearch: '', reviewCompany: '', reviewFocus: '' } },
  { id: 'pendingVerifications', label: 'Ui.text_b39c94aea8390f', tab: 'verifications', fields: { 'admin.verificationsStatus': 'pending', 'admin.verificationsPage': 1 } },
  { id: 'pendingReports', label: 'Ui.text_8c5b9a37f10f1e', tab: 'reports', fields: { 'admin.reportsStatus': 'pending', 'admin.reportsPage': 1 } },
  { id: 'companyClarifications', label: 'Ui.text_11fb4985b1dbca', tab: 'companies' },
  { id: 'pendingOrganizations', label: 'Places.areas.organizations', detail: 'Organizations.status.submitted', tab: 'organizations', fields: { 'admin.organizationSection': 'organizations' } },
  { id: 'pendingArticles', label: 'Places.areas.organization_entries', detail: 'Organizations.status.submitted', tab: 'organizations', fields: { 'admin.organizationSection': 'entries' }, query: { news_status: 'submitted' } },
  { id: 'legacyOffers', label: 'profile.tabListings', detail: 'OfferModeration.statuses.legacy_review_required', tab: 'reviews', fields: { reviewKind: 'listing', reviewStatus: 'legacy_review_required', reviewPage: 1, reviewSearch: '', reviewCompany: '', reviewFocus: '' } },
  { id: 'legacyEquipment', label: 'AdminReview.types.company_equipment', detail: 'OfferModeration.statuses.legacy_review_required', tab: 'reviews', fields: { reviewKind: 'company_equipment', reviewStatus: 'legacy_review_required', reviewPage: 1, reviewSearch: '', reviewCompany: '', reviewFocus: '' } },
  ...PLACE_REVIEW_TABLES.map(table => ({ id: `places_${table}`, label: `Places.areas.${table}`, detail: 'Places.reviewTitle', href: `/admin/places?table=${table}` })),
];

export type QuickReviewKind = "company_equipment" | "listing";

export function readReviewQueue(params: URLSearchParams): QuickReviewKind | null {
  if (params.get("tab") !== "reviews" || params.has("supportThread") || params.getAll("queue").length !== 1) return null;
  const queue = params.get("queue");
  return queue === "company_equipment" || queue === "listing" ? queue : null;
}

export function isQuickReview(shortcut: AdminAttentionShortcut) {
  return shortcut.id === "pendingEquipment" || shortcut.id === "pendingOffers";
}

export function quickReview(kind: QuickReviewKind, company = ""): AdminAttentionShortcut {
  const shortcut = ADMIN_ATTENTION_SHORTCUTS.find(item => item.query?.queue === kind)!;
  return { ...shortcut, fields: { ...shortcut.fields, reviewCompany: kind === "company_equipment" ? company : "" } };
}
