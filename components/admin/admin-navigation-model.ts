import { Activity, Building2, CalendarDays, ClipboardList, Clapperboard, CreditCard, Eye, FileImage, LayoutDashboard, List, MessageSquareText, ShieldCheck, Users } from 'lucide-react';
import type { AdminNavLink } from './AdminNavigation';
export type TabId = "reviews" | "overview" | "reports" | "verifications" | "users" | "accounts" | "started-offers" | "companies" | "organizations" | "listings" | "projects" | "bookings" | "media" | "support" | "newsletter" | "audit";

export function getLocalizedNavItems(translate: (key: string) => string): { icon: typeof LayoutDashboard; label: string; id: TabId; keywords?: string[] }[] {
  return ([
  { icon: LayoutDashboard, label: translate("nav.accountOverview"), id: "overview" },
  { icon: Eye, label: translate("AdminWorkspace.allSources"), id: "reviews", keywords: [translate("AdminReview.queueTitle")] },
  { icon: ClipboardList, label: translate("Ui.text_e6a6654d1758fd"), id: "reports" },
  { icon: ShieldCheck, label: translate("Ui.text_cf2a3edd7e38e8"), id: "verifications" },
  { icon: Users, label: translate("AdminWorkspace.profiles"), id: "users", keywords: [translate("AdminClarity.profilesTitle")] },
  { icon: Users, label: translate("AdminWorkspace.accounts"), id: "accounts",
    keywords: [translate("AdminAccounts.search"), translate("AdminRegistration.check"), translate("nav.signIn"), translate("AdminClarity.accountsTitle"), translate("AdminClarity.setup")] },
  { icon: List, label: translate("AdminStartedOffers.title"), id: "started-offers" },
  { icon: Building2, label: translate("nav.companies"), id: "companies", keywords: [translate("AdminWorkspace.companyChecks"), translate("Ui.text_11fb4985b1dbca")] },
  { icon: CalendarDays, label: translate("AdminOrganizations.title"), id: "organizations" },
  { icon: List, label: translate("profile.tabListings"), id: "listings" },
  { icon: Clapperboard, label: translate("nav.projects"), id: "projects" },
  { icon: CreditCard, label: translate("Ui.text_e78c4c0deca6a1"), id: "bookings" },
  { icon: FileImage, label: translate("Ui.text_32f875e643fb71"), id: "media" },
  { icon: MessageSquareText, label: translate("Ui.text_be91940b79f469"), id: "support" },
  { icon: MessageSquareText, label: translate("AdminNewsletter.title"), id: "newsletter" },
  { icon: Activity, label: translate("Ui.text_75c5b10d955fc7"), id: "audit" },
]);
}


export function getAdminNavLinks(t: (key: string) => string): AdminNavLink[] {
  return [
    { href: '/admin/spotlight', label: t('Focus.title'), group: 'content' },
    { href: '/admin/news', label: t('PublisherNews.adminTitle'), group: 'content' },
    { href: '/admin/team', label: t('AdminTeam.title'), group: 'system' },
    { href: '/admin/job-proposals', label: t('ExternalJobs.queue'), group: 'review', keywords: [t('nav.jobs'), t('ExternalJobs.desk')] },
    { href: '/services/apps', label: t('Apps.reviewTitle'), group: 'review' },
    { href: '/services/admin', label: t('CountryAdmin.globalTitle'), group: 'system' },
    { href: '/services/offers', label: t('ManagedServices.offersWorkspace'), group: 'content' },
    { href: '/services', label: t('ManagedServices.title'), group: 'system' },
    { href: '/admin/setup-reminders', label: t('SetupReminders.title'), group: 'support' },
    { href: '/admin/privacy-requests', label: t('AccountErasure.adminTitle'), group: 'support', keywords: [t('AccountErasure.title'), t('AccountErasure.delete')] },
    { href: '/admin/places', label: t('Places.reviewTitle'), group: 'review' },
    { href: '/admin/listing-freshness', label: t('AdminListingFreshness.title'), group: 'content' },
    { href: '/mitgestalten/koordination', label: t('AdminClarity.countryFeedback'), group: 'support' },
  ];
}
