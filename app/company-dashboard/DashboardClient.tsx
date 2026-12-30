"use client";
import { useFormNavigation } from "@/contexts/FormDraftContext";
import { useAuth } from "@clerk/nextjs";
import CompanyServiceImport from "@/components/companies/CompanyServiceImport";
import ServicePrice from "@/components/companies/ServicePrice";
import CompanyCatalogManager from "@/components/companies/CompanyCatalogManager";
import CompanyWebsiteConnection from "@/components/companies/CompanyWebsiteConnection";
import CompanyLogo from "@/components/CompanyLogo";
import { companyNewsHref } from "@/lib/company-news";
import { readLocationSettings } from "@/lib/profile-locations";
import CompanyOfferEntry from "@/components/CompanyOfferEntry";
import type { CompanyLogoBackground } from "@/lib/company-logo-background";
import CurrencySelect from "@/components/CurrencySelect";
import { storedCurrency, formatOfferAmount, isCurrencyCode } from "@/lib/currency";
import { useTranslations , useLocale } from "next-intl";
import OfferModerationStatus from "@/components/OfferModerationStatus";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LayoutDashboard, Package, Users, Settings,
  ExternalLink, Plus, Pencil, Trash2, Loader2, X, Check,
  Truck, Shield, CheckCircle,
  Clock, UserMinus, Crown, ArrowUpRight, ToggleLeft, ToggleRight,
  AlertCircle, Briefcase,
} from "lucide-react";
import {
  EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_BY_ID,
  CONDITION_LABELS, CONDITION_COLORS, SERVICE_TYPES, companyServiceLabel,
} from "@/lib/equipment-categories";
import { CompanyMemberInvitations } from "@/components/CompanyMemberInvitations";
import { canCompanyRoleManageTarget, normalizeCompanyPublicTitles, COMPANY_PUBLIC_TITLE_SUGGESTIONS } from "@/lib/company-roles";
import { uiErrorMessage } from "@/lib/ui-error-message";

// ─── Types ────────────────────────────────────────────────────────────────────

type Company = {
  id: string; slug: string; name: string; logo_url: string | null; logo_background?: CompanyLogoBackground;
  website?: string | null; city: string; categories: string[]; published: boolean;
  location_settings?: unknown;
  tagline: string | null; description: string | null;
  social_links: Record<string, string> | null;
};

type ServiceItem = {
  id: string; company_id: string; type: string; title: string;
  description: string | null; use_cases: string[]; price_on_request: boolean;
  price_note: string | null; order: number; marketplace_visible: boolean;
};

type EquipmentItem = {
  published?: boolean; moderation_status?: string; moderation_reason?: string | null;
  id: string; company_id: string; category: string; subcategory: string | null;
  name: string; brand: string | null; model: string | null; description: string | null;
  images: string[]; condition: string; available: boolean; price_day: number | null;
  price_week: number | null; price_on_request: boolean; currency: string;
  pickup_available: boolean; delivery_available: boolean; delivery_radius_km: number | null;
  shipping_available: boolean; insured: boolean; deposit_required: boolean;
  deposit_amount: number | null; quantity: number;
};

type Member = {
  id: string; user_id: string; role?: string; title: string | null; public_titles?: string[]; status: string;
  request_message?: string; created_at?: string;
  profile: { display_name: string; avatar_url: string | null; slug: string | null; role: string | null } | null;
};

type TitleChangeRequest = {
  id: string; company_id: string; company_member_id: string; user_id: string;
  requested_public_titles: string[]; current_public_titles: string[]; message: string;
  status: string; created_at: string;
  profile: { display_name: string; avatar_url: string | null; slug: string | null; role: string | null } | null;
};

type Tab = "overview" | "services" | "team" | "catalog" | "website";

// ─── Main component ────────────────────────────────────────────────────────────

export default function DashboardClient({ accountId, company, permissionRole, companyOptions = [] }: {
  accountId?: string; company: Company;
  permissionRole: "owner" | "admin" | "editor" | "member";
  companyOptions?: Array<Pick<Company, "id" | "name" | "slug" | "logo_url" | "city">>;
}) {
  const uiText = useTranslations();

  const searchParams = useSearchParams();
  const { userId } = useAuth();
  const { leave } = useFormNavigation();
  const [tab, setActiveTab] = useState<Tab>(() => {
    const requested = searchParams.get("tab");
    if (requested === "website" && (permissionRole === "owner" || permissionRole === "admin")) return "website";
    return requested === "catalog" || requested === "team" || requested === "services" ? requested : "overview";
  });
  const isOwner = permissionRole === "owner";
  const canManageTeam = permissionRole === "owner" || permissionRole === "admin";
  const setTab = (next: Tab) => { leave(() => setActiveTab(next)); };
  const canEditCompany = permissionRole !== "member";

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "overview",  label: uiText("nav.accountOverview"),  icon: LayoutDashboard },
    { id: "catalog", label: uiText("CompanyCatalog.title"), icon: Package },
    { id: "services",  label: uiText("AdminReview.fields.services"),   icon: Briefcase },
    { id: "team",      label: uiText("Ui.text_5985039f106df0"),       icon: Users },
    ...(canManageTeam ? [{id: "website" as const,label:uiText("CompanyWebsiteSync.tab"),icon:Clock}] : []),
  ];

  return (
    <div data-web-account="companies" className="pt-16 min-h-screen bg-bg-primary flex">

      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <aside className="hidden lg:flex flex-col w-56 shrink-0 border-r border-border bg-bg-secondary min-h-screen sticky top-16 self-start" style={{ height: "calc(100vh - 64px)" }}>

        {/* Company identity */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-14 h-9 rounded-lg bg-bg-elevated border border-border overflow-hidden flex items-center justify-center shrink-0">
              <CompanyLogo src={company.logo_url} name={company.name} background={company.logo_background} className="h-full w-full" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text-primary truncate">{company.name}</p>
              <p className="text-[11px] text-text-muted">{company.city}</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm mb-0.5 transition-colors text-left ${
                tab === id
                  ? "bg-gold/10 text-gold font-semibold"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-elevated"
              }`}>
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>

        {/* Footer links */}
        <div className="p-2 border-t border-border space-y-0.5">{uiText.rich("Ui.text_a09e8086ff3703", { value1: () => (canEditCompany && <Link href={`/company-setup?company_id=${company.id}`}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors">{uiText.rich("Ui.text_ca55b1b30a19f2", { part1: () => (<Settings size={14} />) })}</Link>), part3: () => (<ExternalLink size={14} />), part2: chunks => (<Link href={`/companies/${company.slug}`}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-text-muted hover:text-text-primary hover:bg-bg-elevated transition-colors">{chunks}</Link>) })}</div>
      </aside>

      {/* ── MAIN ──────────────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0">
        {companyOptions.length > 1 && (
          <div className="border-b border-border bg-bg-primary px-4 py-3 sm:px-6 lg:px-8">
            <label className="flex min-h-11 max-w-xl items-center gap-3 text-xs text-text-muted">
              <span className="shrink-0">{uiText("Ui.text_8caed0d961965e")}</span>
              <select value={company.id} onChange={(event) => window.location.assign(`/company-dashboard?company_id=${encodeURIComponent(event.target.value)}`)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-bg-secondary px-3 text-sm text-text-primary">
                {companyOptions.map((option) => <option key={option.id} value={option.id}>{option.name}{option.city ? uiText("Ui.text_f6b53f9c8ab3ef", { value1: String(option.city) }) : ""}</option>)}
              </select>
            </label>
          </div>
        )}

        {/* Mobile tab bar */}
        <div data-company-mobile-tabs="" className="lg:hidden flex border-b border-border bg-bg-secondary overflow-x-auto">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}
              className={`flex items-center gap-1.5 px-4 py-3 text-sm shrink-0 border-b-2 transition-colors ${
                tab === id
                  ? "border-gold text-gold font-semibold"
                  : "border-transparent text-text-muted hover:text-text-primary"
              }`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div data-company-workspace="" className="p-6 lg:p-8 max-w-3xl">
          {isOwner && userId && userId === accountId && company.published && (tab === "overview" || tab === "catalog") && (
            <Link href={`/dashboard/inventory-review?company=${encodeURIComponent(company.id)}`} prefetch={false}
              className="mb-3 inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-semibold text-gold hover:underline [overflow-wrap:anywhere]">
              <CheckCircle size={16} aria-hidden="true" className="shrink-0" />{uiText("InventoryReview.checkNow")}
            </Link>
          )}
          {tab === "website" && canManageTeam && accountId && <CompanyWebsiteConnection accountId={accountId} companyId={company.id} website={company.website??""} published={company.published}/>}
          {tab === "catalog" && <CompanyCatalogManager companyId={company.id} slug={company.slug} canEdit={canEditCompany}
            showMapInvite={!readLocationSettings(company.location_settings).primary.mapVisible} />}
          {tab === "overview"  && <OverviewTab company={company} setTab={setTab} canDelete={isOwner} canEdit={canEditCompany} />}
          {tab === "services" && userId && userId === accountId && <ServicesTab key={`${userId}:${company.id}`} companyId={company.id} canEdit={canEditCompany} />}
          {tab === "team"      && <TeamTab companyId={company.id} permissionRole={permissionRole} canManageTeam={canManageTeam} />}
        </div>
      </div>
    </div>
  );
}

// ─── Overview Tab ──────────────────────────────────────────────────────────────

function OverviewTab({ company, setTab, canDelete, canEdit }: { company: Company; setTab: (t: Tab) => void; canDelete: boolean; canEdit: boolean }) {
  const uiText = useTranslations();

  const [stats, setStats] = useState({ services: 0, members: 0 });
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/company-services?company_id=${company.id}`).then(r => r.json()),
      fetch(`/api/company-members?company_id=${company.id}`).then(r => r.json()),
    ]).then(([sv, tm]) => {
      setStats({
        services: sv.data?.length ?? 0,
        members: (tm.data ?? []).filter((m: Member) => m.status === "accepted").length,
      });
    });
  }, [company.id]);

  const hasSocialLinks = !!(company.social_links && Object.values(company.social_links).some(v => v?.trim()));
  const checks = [
    { label: uiText("Ui.text_d7188d45e384f6"),          done: !!company.logo_url },
    { label: uiText("Ui.text_ca253d14c2ae91"),    done: !!(company.tagline?.trim() || company.description?.trim()) },
    { label: uiText("Ui.text_c28cc9d984c456"),      done: stats.services > 0 },
    { label: uiText("Ui.text_981c8626ff01b9"),  done: stats.members > 0 },
    { label: uiText("Ui.text_6b212ae5c20cc4"), done: hasSocialLinks },
    { label: uiText("Ui.text_0642ef8281f506"),     done: company.published },
  ];
  const score = Math.round((checks.filter(c => c.done).length / checks.length) * 100);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-text-primary mb-1">{uiText("nav.accountOverview")}</h1>
        <p className="text-sm text-text-muted">{uiText("Ui.text_c9639d579cfb61")}</p>
        {canEdit && <div className="mt-4 space-y-2"><p className="max-w-2xl text-sm leading-6 text-text-secondary">{uiText("CompanyNews.description")}</p><Link href={companyNewsHref(company.id)} className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2 text-sm font-semibold text-gold">{uiText("CompanyNews.write")}</Link></div>}
      </div>

      {/* Stats */}
      <CompanyOfferEntry companyId={company.id} canEdit={canEdit} />
      <LegacyEquipment key={company.id} companyId={company.id} canEdit={canEdit} />
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: uiText("AdminReview.fields.services"),    value: stats.services,  tab: "services"  as Tab, icon: Briefcase },
          { label: uiText("Ui.text_9faed076e31cad"), value: stats.members, tab: "team"     as Tab, icon: Users },
        ].map(({ label, value, tab, icon: Icon }) => (
          <button key={label} onClick={() => setTab(tab)}
            className="p-4 bg-bg-secondary border border-border rounded-xl text-left hover:border-gold/40 transition-colors group">
            <Icon size={16} className="text-text-muted mb-2 group-hover:text-gold transition-colors" />
            <p className="text-2xl font-bold text-text-primary">{value}</p>
            <p className="text-xs text-text-muted mt-0.5">{label}</p>
          </button>
        ))}
      </div>

      {/* Completeness */}
      <div className="bg-bg-secondary border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-text-primary">{uiText("profile.completionTitle")}</p>
          <span className={`text-sm font-bold ${score === 100 ? "text-emerald-400" : "text-gold"}`}>{score}%</span>
        </div>
        <div className="w-full h-1.5 bg-bg-elevated rounded-full mb-4">
          <div className="h-full rounded-full bg-gold transition-all duration-500" style={{ width: `${score}%` }} />
        </div>
        <div className="space-y-2">
          {checks.map(({ label, done }) => (
            <div key={label} className="flex items-center gap-2 text-sm">
              {done
                ? <CheckCircle size={14} className="text-emerald-400 shrink-0" />
                : <AlertCircle size={14} className="text-text-muted shrink-0" />
              }
              <span className={done ? "text-text-secondary" : "text-text-muted"}>{label}</span>
              {!done && canEdit && (
                <Link href={`/company-setup?company_id=${encodeURIComponent(company.id)}`} className="ml-auto text-xs text-gold hover:underline">{uiText("profile.addPhoto")}</Link>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => setTab("services")}
          className="flex items-center gap-2 p-3 bg-bg-secondary border border-border rounded-xl text-sm text-text-secondary hover:border-gold/40 hover:text-gold transition-colors">{uiText.rich("Ui.text_4bde6f698a95a9", { part1: () => (<Plus size={14} />) })}</button>
        {canEdit && <Link href={`/company-setup?company_id=${encodeURIComponent(company.id)}`}
          className="flex items-center gap-2 p-3 bg-bg-secondary border border-border rounded-xl text-sm text-text-secondary hover:border-gold/40 hover:text-gold transition-colors">{uiText.rich("Ui.text_7bd40503e9c1f8", { part1: () => (<Settings size={14} />) })}</Link>}
        <Link href={`/companies/${company.slug}`}
          className="flex items-center gap-2 p-3 bg-bg-secondary border border-border rounded-xl text-sm text-text-secondary hover:border-gold/40 hover:text-gold transition-colors">{uiText.rich("Ui.text_59119c264e61b8", { part1: () => (<ExternalLink size={14} />) })}</Link>
      </div>

      {/* Danger zone */}
      {canDelete && <div className="border border-red-500/20 rounded-xl p-4 bg-red-500/5">
        <p className="text-sm font-semibold text-red-400 mb-1">{uiText("Ui.text_dae662e1cf5b2b")}</p>
        <p className="text-xs text-text-muted mb-3">{uiText("Ui.text_99625cac4d6f79")}</p>
        <button
          onClick={() => { setDeleteModal(true); setDeleteConfirm(""); setDeleteError(""); }}
          className="flex items-center gap-2 px-3 py-2 border border-red-500/30 text-red-400 rounded-lg text-xs font-semibold hover:bg-red-500/10 transition-colors"
        >{uiText.rich("Ui.text_8498f9df246fd7", { part1: () => (<Trash2 size={13} />) })}</button>
      </div>}

      {/* Delete confirmation modal */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-bg-secondary border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/25 flex items-center justify-center">
                <Trash2 size={18} className="text-red-400" />
              </div>
              <div>
                <h3 className="font-bold text-text-primary">{uiText("Ui.text_8f4467df06e29b")}</h3>
                <p className="text-xs text-text-muted">{uiText("Ui.text_659ab9a6fab051")}</p>
              </div>
            </div>
            <p className="text-sm text-text-muted mb-4">{uiText.rich("Ui.text_f15cd6a08d1adf", { value2: () => (company.name), part1: chunks => (<span className="font-bold text-text-primary">{chunks}</span>) })}</p>
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={company.name}
              className="w-full px-3 py-2.5 bg-bg-elevated border border-border rounded-xl text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-red-500/50 transition-colors mb-3"
            />
            {deleteError && (
              <p className="text-xs text-red-400 mb-3">{deleteError}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => setDeleteModal(false)}
                className="flex-1 px-3 py-2.5 border border-border text-text-secondary rounded-xl text-sm hover:border-border-hover transition-colors"
              >{uiText("home.boardCancel")}</button>
              <button
                disabled={deleteConfirm !== company.name || deleting}
                onClick={async () => {
                  setDeleting(true);
                  setDeleteError("");
                  try {
                    const res = await fetch("/api/companies", {
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: company.id }),
                    });
                    const json = await res.json();
                    if (!res.ok) throw new Error(json.error ?? uiText("Ui.text_0a51bff0e89d0f"));
                    window.location.href = "/dashboard";
                  } catch (err: unknown) {
                    setDeleteError(uiErrorMessage(err, uiText("profile.unknownError")));
                    setDeleting(false);
                  }
                }}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 bg-red-500 text-white rounded-xl text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {deleting ? uiText("Ui.text_161929fed42a9a") : uiText("Ui.text_6c1fd39216fe7e")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Services Tab ──────────────────────────────────────────────────────────────

const BLANK_SERVICE = { type: "equipment_rental", title: "", description: "", use_cases: [] as string[], price_on_request: true, price_note: "", marketplace_visible: false };

function ServicesTab({ companyId, canEdit }: { companyId: string; canEdit: boolean }) {
  const uiText = useTranslations();

  const {userId}=useAuth();
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadRequest = useRef<AbortController | null>(null);
  const [view, setView] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [form, setForm] = useState(BLANK_SERVICE);
  const [usecaseInput, setUsecaseInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const projectPrice = /^(\d{1,7}(?:\.\d{1,6})?) ([A-Z]{3}) \/ project$/.exec(form.price_note.trim());
  const hasProjectPrice = projectPrice && isCurrencyCode(projectPrice[2]) && Number(projectPrice[1]) > 0 && Number(projectPrice[1]) <= 1_000_000;

  const load = useCallback(() => {
    loadRequest.current?.abort();
    const controller = new AbortController();
    loadRequest.current = controller;
    setLoading(true);
    setLoadFailed(false);
    fetch(`/api/company-services?company_id=${companyId}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !Array.isArray(result?.data)) throw new Error();
        if (!controller.signal.aborted) setItems(result.data);
      })
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  }, [companyId]);

  useEffect(() => { load(); return () => loadRequest.current?.abort(); }, [load]);

  function openNew() {
    setEditing(null);
    setForm(BLANK_SERVICE);
    setUsecaseInput("");
    setError("");
    setView("form");
  }

  function openEdit(item: ServiceItem) {
    setEditing(item);
    setForm({ type: item.type, title: item.title, description: item.description ?? "", use_cases: item.use_cases ?? [], price_on_request: item.price_on_request, price_note: item.price_note ?? "", marketplace_visible: item.marketplace_visible === true });
    setUsecaseInput("");
    setError("");
    setView("form");
  }

  async function handleSave() {
    if (!userId || !canEdit) { setError(uiText("System.requestFailed")); return; }
    if (!form.title.trim()) { setError(uiText("Ui.text_c8ec0566a6a8f2")); return; }
    setSaving(true); setError("");
    try {
      const body = editing
        ? { id: editing.id, ...form }
        : { company_id: companyId, ...form };
      const res = await fetch("/api/company-services", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", "X-Company-Id": companyId, "X-Account-Id": userId },
        body: JSON.stringify(body),
      });
      const result = await res.json();
      if (res.status === 422 && result?.code === "marketplace_limit") {
        setError(uiText("CompanyCatalog.catalog_marketplace_limit")); return;
      }
      if (res.status === 422 && result?.code === "marketplace_place") {
        setError(uiText("ServiceImport.marketplacePlace")); return;
      }
      if (!res.ok || result?.error || !result?.data?.id) throw new Error(result?.error);
      load();
      setView("list");
    } catch (e: unknown) {
      setError(uiErrorMessage(e, uiText("Ui.text_f6cc01cb7edbf0")));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!userId || !canEdit) { setError(uiText("System.requestFailed")); return; }
    setSaving(true); setError("");
    try {
      const response = await fetch(`/api/company-services?id=${encodeURIComponent(id)}`, {
        method: "DELETE", headers: { "X-Company-Id": companyId, "X-Account-Id": userId },
      });
      if (!response.ok || (await response.json())?.success !== true) throw new Error();
      setItems(p => p.filter(x => x.id !== id));
    } catch {
      setError(uiText("System.requestFailed"));
    } finally {
      setSaving(false);
    }
  }

  if (view === "form" && canEdit) return (
    <div className="min-w-0 space-y-6 [overflow-wrap:anywhere]">
      <div className="flex items-center gap-3">
        <button aria-label={uiText("CompanyCatalog.close")} disabled={saving} onClick={() => { setError(""); setView("list"); }} className="flex size-11 shrink-0 items-center justify-center text-text-muted hover:text-text-primary transition-colors">
          <X size={18} />
        </button>
        <h2 className="font-display text-xl font-bold text-text-primary">
          {editing ? uiText("Ui.text_4ff98601faab62") : uiText("Ui.text_0388525dd5748d")}
        </h2>
      </div>

      <fieldset disabled={saving} className="min-w-0 space-y-4">
        <FormField label={uiText("projects.colType")}>
          <select value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}
            className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors">
            {SERVICE_TYPES.map(t => <option key={t.id} value={t.id}>{companyServiceLabel(t.id,uiText)}</option>)}
          </select>
        </FormField>

        <FormField label={uiText("projects.colTitle")} required>
          <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
            placeholder={uiText("Ui.text_71ad0e13bb9d02")}
            className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
        </FormField>

        <FormField label={uiText("setup.description")}>
          <textarea rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            placeholder={uiText("Ui.text_796715636c6201")}
            className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors resize-none" />
        </FormField>

        <FormField label={uiText("Ui.text_87c4c4d40d9627")}>
          <div className="space-y-2">
            {form.use_cases.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {form.use_cases.map(u => (
                  <span key={u} className="flex items-center gap-1 px-2.5 py-1 bg-bg-elevated border border-border rounded-full text-xs text-text-secondary">
                    {u}
                    <button onClick={() => setForm(p => ({ ...p, use_cases: p.use_cases.filter(x => x !== u) }))}>
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input value={usecaseInput} onChange={e => setUsecaseInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && usecaseInput.trim()) { e.preventDefault(); setForm(p => ({ ...p, use_cases: [...p.use_cases, usecaseInput.trim()] })); setUsecaseInput(""); }}}
                placeholder={uiText("Ui.text_b83f6de6db7413")}
                className="min-w-0 flex-1 bg-bg-secondary border border-border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-gold transition-colors" />
            </div>
          </div>
        </FormField>

        <button type="button" aria-pressed={form.price_on_request} onClick={() => setForm(p => ({ ...p, price_on_request: !p.price_on_request }))}
          className="flex min-h-11 items-center gap-3 text-start text-text-muted hover:text-gold transition-colors">
          {form.price_on_request ? <ToggleRight size={22} className="shrink-0 text-gold" /> : <ToggleLeft size={22} className="shrink-0" />}
          <span className="text-sm text-text-secondary">{uiText("AdminReview.fields.price_on_request")}</span>
        </button>

        {!form.price_on_request && (
          <FormField label={uiText("Ui.text_e281f58bb15f40")}>
            <input value={form.price_note} onChange={e => setForm(p => ({ ...p, price_note: e.target.value }))}
              placeholder={uiText("Ui.text_c2715e6201544c")}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
          </FormField>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="size-5 shrink-0 accent-gold" checked={form.marketplace_visible}
            onChange={e => { const checked = e.target.checked; setForm(p => ({ ...p, marketplace_visible: checked })); }}/>
          <span>{uiText("ServiceImport.marketplace")}</span>
        </label>
        {form.marketplace_visible && !form.price_on_request && !hasProjectPrice &&
          <p className="text-sm text-text-secondary">{uiText("ServiceImport.marketplaceNote")}</p>}
      </fieldset>

      {error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button onClick={handleSave} disabled={saving}
          className="flex min-h-11 items-center gap-2 px-5 py-2.5 bg-gold text-bg-primary rounded-xl text-sm font-semibold hover:bg-gold-light transition-colors disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {editing ? uiText("profile.save") : uiText("profile.addPhoto")}
        </button>
        <button disabled={saving} onClick={() => { setError(""); setView("list"); }} className="min-h-11 px-4 py-2.5 text-sm text-text-muted hover:text-text-primary transition-colors">{uiText("home.boardCancel")}</button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 [overflow-wrap:anywhere]">
        <div>
          <h2 className="font-display text-xl font-bold text-text-primary">{uiText("AdminReview.fields.services")}</h2>
          <p className="text-sm text-text-muted mt-0.5">{uiText("Ui.text_fada6ff49d041c")}</p>
        </div>
        {canEdit && <button onClick={openNew} disabled={saving}
          className="flex min-h-11 items-center gap-2 px-4 py-2 bg-gold text-bg-primary rounded-xl text-sm font-semibold hover:bg-gold-light transition-colors">{uiText.rich("Ui.text_3eba69d280403f", { part1: () => (<Plus size={14} />) })}</button>}
      </div>

      {canEdit && userId && <CompanyServiceImport key={userId} companyId={companyId} account={userId} onSaved={load}/>}
      {error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-gold" /></div>
      ) : loadFailed ? (
        <div role="alert" className="text-sm">
          <p>{uiText("System.requestFailed")}</p>
          <button onClick={load} className="min-h-11 font-semibold text-gold">{uiText("CompanyCatalog.retry")}</button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={uiText("Ui.text_8bae7dee2b1784")}
          description={uiText("Ui.text_c5d9f7094c143a")}
          action={canEdit ? uiText("Ui.text_0388525dd5748d") : undefined}
          onAction={canEdit ? openNew : undefined}
        />
      ) : (
        <div className="space-y-3">
          {items.map(item => (
            <div key={item.id} className="flex flex-wrap items-start gap-4 p-4 bg-bg-secondary border border-border rounded-xl group [overflow-wrap:anywhere]">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1 [overflow-wrap:anywhere]">
                  <span className="text-[10px] uppercase tracking-wide font-semibold text-text-muted px-2 py-0.5 bg-bg-elevated border border-border rounded-full">
                    {companyServiceLabel(item.type,uiText)}
                  </span>
                  {item.marketplace_visible && <span className="text-xs font-medium text-gold">{uiText("CompanyCatalog.marketplace")}</span>}
                  {!item.price_on_request && item.price_note && (
                    <span className="text-xs text-gold"><ServicePrice note={item.price_note}/></span>
                  )}
                </div>
                <p className="text-sm font-semibold text-text-primary">{item.title}</p>
                {item.description && <p className="text-xs text-text-muted mt-1 line-clamp-2">{item.description}</p>}
                {item.use_cases?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {item.use_cases.map(u => (
                      <span key={u} className="text-[10px] px-2 py-0.5 bg-bg-elevated rounded-full text-text-muted border border-border">{u}</span>
                    ))}
                  </div>
                )}
              </div>
              {canEdit && <div className="flex items-center gap-1 shrink-0">
                <button disabled={saving} aria-label={uiText("MarketplaceOffer.edit")} onClick={() => openEdit(item)} className="min-h-11 min-w-11 p-1.5 rounded-lg hover:bg-bg-elevated text-text-muted hover:text-gold transition-colors">
                  <Pencil size={13} />
                </button>
                <button disabled={saving} aria-label={uiText("CompanyCatalog.remove")} onClick={() => handleDelete(item.id)} className="min-h-11 min-w-11 p-1.5 rounded-lg hover:bg-crimson/10 text-text-muted hover:text-crimson-light transition-colors">
                  <Trash2 size={13} />
                </button>
              </div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Equipment Tab ─────────────────────────────────────────────────────────────

const BLANK_EQUIPMENT = {
  category: "kamera", subcategory: "", name: "", brand: "", model: "",
  description: "", condition: "gut", available: true,
  price_day: "", price_week: "", currency: "EUR", price_on_request: true,
  pickup_available: false, delivery_available: false, delivery_radius_km: "",
  shipping_available: false, insured: false, deposit_required: false, deposit_amount: "",
  quantity: "1",
};

function LegacyEquipment({ companyId, canEdit }: { companyId: string; canEdit: boolean }) {
  const uiLocale=useLocale();
  const uiText = useTranslations();
  const companyOffers = useTranslations("CompanyOffers");

  const moderation = useTranslations("OfferModeration");
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState("alle");
  const [view, setView] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<EquipmentItem | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [form, setForm] = useState<any>(BLANK_EQUIPMENT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    fetch(`/api/company-equipment?company_id=${companyId}`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("equipment_unavailable");
        const body = await response.json();
        if (!Array.isArray(body.data)) throw new Error("equipment_invalid");
        return body.data;
      }).then(data => setItems(data))
      .catch(() => setError(companyOffers("error")))
      .finally(() => setLoading(false));
  }, [companyId, companyOffers]);

  useEffect(() => { load(); }, [load]);

  const filtered = catFilter === "alle" ? items : items.filter(i => i.category === catFilter);
  const usedCats = [...new Set(items.map(i => i.category))];

  function openEdit(item: EquipmentItem) {
    setEditing(item);
    setForm({
      category: item.category, subcategory: item.subcategory ?? "",
      name: item.name, brand: item.brand ?? "", model: item.model ?? "",
      description: item.description ?? "", condition: item.condition,
      available: item.available, currency: storedCurrency(item.currency), price_day: item.price_day?.toString() ?? "",
      price_week: item.price_week?.toString() ?? "", price_on_request: item.price_on_request,
      pickup_available: item.pickup_available, delivery_available: item.delivery_available,
      delivery_radius_km: item.delivery_radius_km?.toString() ?? "",
      shipping_available: item.shipping_available, insured: item.insured,
      deposit_required: item.deposit_required, deposit_amount: item.deposit_amount?.toString() ?? "",
      quantity: item.quantity.toString(),
    });
    setError(""); setView("form");
  }

  async function handleSave() {
    if (!editing || !canEdit) return;
    if (!form.name.trim()) { setError(uiText("Ui.text_59f13e83da765f")); return; }
    setSaving(true); setError("");
    try {
      const payload = {
        id: editing.id,
        category: form.category,
        subcategory: form.subcategory || null,
        name: form.name.trim(),
        brand: form.brand || null,
        model: form.model || null,
        description: form.description || null,
        condition: form.condition,
        available: form.available,
        price_day: form.price_day ? Number(form.price_day) : null,
        price_week: form.price_week ? Number(form.price_week) : null,
        price_on_request: form.price_on_request,
        currency: form.currency,
        pickup_available: form.pickup_available,
        delivery_available: form.delivery_available,
        delivery_radius_km: form.delivery_radius_km ? Number(form.delivery_radius_km) : null,
        shipping_available: form.shipping_available,
        insured: form.insured,
        deposit_required: form.deposit_required,
        deposit_amount: form.deposit_amount ? Number(form.deposit_amount) : null,
        quantity: Number(form.quantity) || 1,
      };
      const res = await fetch("/api/company-equipment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const { error: err } = await res.json();
      if (err) throw new Error(err);
      load(); setView("list");
    } catch (e: unknown) {
      setError(uiErrorMessage(e, uiText("Ui.text_f6cc01cb7edbf0")));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/company-equipment?id=${id}`, { method: "DELETE" });
    setItems(p => p.filter(x => x.id !== id));
  }

  async function submitEquipment(item: EquipmentItem) {
    setError(""); setSaving(true);
    try {
      const response = await fetch(`/api/company-equipment/${item.id}/submit`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || moderation("saveError"));
      load();
    } catch (cause) { setError(uiErrorMessage(cause, moderation("saveError"))); }
    finally { setSaving(false); }
  }
  async function toggleAvailable(item: EquipmentItem) {
    await fetch("/api/company-equipment", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, available: !item.available }),
    });
    load();
  }

  const set = (k: string, v: unknown) => setForm((p: typeof BLANK_EQUIPMENT) => ({ ...p, [k]: v }));

  if (view === "form" && canEdit) return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setView("list")} className="text-text-muted hover:text-text-primary transition-colors"><X size={18} /></button>
        <h2 className="font-display text-xl font-bold text-text-primary">{uiText("Ui.text_5d659265888d38")}</h2>
      </div>

      <p className="text-sm leading-6 text-text-muted">{companyOffers("equipmentHelp")}</p>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField label={uiText("props.categoryBtn")} required>
            <select value={form.category} onChange={e => set("category", e.target.value)}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors">
              {EQUIPMENT_CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>)}
            </select>
          </FormField>
          <FormField label={uiText("MarketplaceOffer.subcategory")}>
            <input value={form.subcategory} onChange={e => set("subcategory", e.target.value)}
              placeholder={uiText("Ui.text_5d249ce72db4a6")}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
          </FormField>
        </div>

        <FormField label={uiText("Ui.text_9ef6768f0b5213")} required>
          <input value={form.name} onChange={e => set("name", e.target.value)}
            placeholder={uiText("Ui.text_07b7c6d1f98835")}
            className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label={uiText("Ui.text_9badc274ec9504")}>
            <input value={form.brand} onChange={e => set("brand", e.target.value)} placeholder={uiText("Ui.text_a7aa3dbf68cd2e")}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
          </FormField>
          <FormField label={uiText("MarketplaceOffer.fields.model")}>
            <input value={form.model} onChange={e => set("model", e.target.value)} placeholder={uiText("Ui.text_b29a7bcd2bf50f")}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField label={uiText("props.conditionLabel")}>
            <select value={form.condition} onChange={e => set("condition", e.target.value)}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors">
              {Object.entries(CONDITION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </FormField>
          <FormField label={uiText("Ui.text_7174de22bac650")}>
            <input type="number" min="1" value={form.quantity} onChange={e => set("quantity", e.target.value)}
              className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
          </FormField>
        </div>

        <FormField label={uiText("setup.description")}>
          <textarea rows={2} value={form.description} onChange={e => set("description", e.target.value)}
            placeholder={uiText("Ui.text_cc61d729495805")}
            className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors resize-none" />
        </FormField>

        {/* Preise */}
        <div className="pt-2 border-t border-border">
          <p className="text-[10px] uppercase tracking-[0.14em] text-text-muted font-semibold mb-3">{uiText("footer.links_pricing")}</p>
          <div className="flex items-center gap-3 mb-3">
            <button onClick={() => set("price_on_request", !form.price_on_request)} className="text-text-muted hover:text-gold transition-colors">
              {form.price_on_request ? <ToggleRight size={22} className="text-gold" /> : <ToggleLeft size={22} />}
            </button>
            <span className="text-sm text-text-secondary">{uiText("AdminReview.fields.price_on_request")}</span>
          </div>
          {!form.price_on_request && (
            <><CurrencySelect value={form.currency} onChange={currency => set("currency", currency)} /><div className="grid grid-cols-2 gap-4">
              <FormField label={uiText("Ui.text_4c6fd2ca5500b1")}>
                <input type="number" value={form.price_day} onChange={e => set("price_day", e.target.value)} placeholder="0"
                  className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
              </FormField>
              <FormField label={uiText("Ui.text_05a1e34e209a42")}>
                <input type="number" value={form.price_week} onChange={e => set("price_week", e.target.value)} placeholder="0"
                  className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
              </FormField>
            </div></>
          )}
        </div>

        {/* Logistik */}
        <div className="pt-2 border-t border-border">
          <p className="text-[10px] uppercase tracking-[0.14em] text-text-muted font-semibold mb-3">{uiText("Ui.text_520d980657c707")}</p>
          <div className="space-y-2">
            {[
              { key: "pickup_available", label: uiText("Ui.text_c7ef070c31ca76") },
              { key: "delivery_available", label: uiText("Ui.text_fbdfe95ce4cc83") },
              { key: "shipping_available", label: uiText("Ui.text_6c3f53e5c0fb0b") },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <button onClick={() => set(key, !form[key])} className="text-text-muted hover:text-gold transition-colors">
                  {form[key] ? <ToggleRight size={20} className="text-gold" /> : <ToggleLeft size={20} />}
                </button>
                <span className="text-sm text-text-secondary">{label}</span>
              </div>
            ))}
            {form.delivery_available && (
              <FormField label={uiText("Ui.text_fb766d9d823e26")}>
                <input type="number" value={form.delivery_radius_km} onChange={e => set("delivery_radius_km", e.target.value)} placeholder="50"
                  className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
              </FormField>
            )}
          </div>
        </div>

        {/* Versicherung */}
        <div className="pt-2 border-t border-border">
          <p className="text-[10px] uppercase tracking-[0.14em] text-text-muted font-semibold mb-3">{uiText("Ui.text_253decab349a98")}</p>
          <div className="space-y-2">
            {[
              { key: "insured", label: uiText("Ui.text_f89731ee0a1468") },
              { key: "deposit_required", label: uiText("Ui.text_e13ead5dc094ca") },
            ].map(({ key, label }) => (
              <div key={key} className="flex items-center gap-3">
                <button onClick={() => set(key, !form[key])} className="text-text-muted hover:text-gold transition-colors">
                  {form[key] ? <ToggleRight size={20} className="text-gold" /> : <ToggleLeft size={20} />}
                </button>
                <span className="text-sm text-text-secondary">{label}</span>
              </div>
            ))}
            {form.deposit_required && (
              <FormField label={uiText("Ui.text_f9544c043b107b")}>
                <input type="number" value={form.deposit_amount} onChange={e => set("deposit_amount", e.target.value)} placeholder="0"
                  className="w-full bg-bg-secondary border border-border rounded-xl px-3.5 py-3 text-sm focus:outline-none focus:border-gold transition-colors" />
              </FormField>
            )}
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-crimson-light">{error}</p>}

      <div className="flex gap-3">
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-gold text-bg-primary rounded-xl text-sm font-semibold hover:bg-gold-light transition-colors disabled:opacity-50">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {editing ? uiText("profile.save") : uiText("profile.addPhoto")}
        </button>
        <button onClick={() => setView("list")} className="px-4 py-2.5 text-sm text-text-muted hover:text-text-primary transition-colors">{uiText("home.boardCancel")}</button>
      </div>
    </div>
  );

  if (loading) return <p role="status" className="text-sm text-text-muted">{companyOffers("loading")}</p>;
  if (!items.length && !error) return null;
  return (
    <details className="min-w-0 rounded-xl border border-border p-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-text-secondary">{companyOffers("legacyTitle")}</summary>
      <div className="space-y-4 pt-3">
      <p className="text-sm leading-6 text-text-muted">{companyOffers("equipmentHelp")}</p>
      <p className="text-sm leading-6 text-text-muted">{moderation("publicNotice")}</p>{error && <p role="alert" className="text-sm text-crimson-light">{error}</p>}
      {error && <button type="button" onClick={load} className="min-h-11 rounded-lg border border-border px-3 text-sm text-gold">{companyOffers("retry")}</button>}
      {/* Category filter */}
      {usedCats.length > 1 && (
        <div className="flex gap-1.5 flex-wrap">
          {["alle", ...usedCats].map(cat => {
            const info = cat === "alle" ? null : EQUIPMENT_CATEGORY_BY_ID[cat];
            return (
              <button key={cat} onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  catFilter === cat
                    ? "bg-gold/10 border-gold/30 text-gold"
                    : "bg-bg-secondary border-border text-text-muted hover:text-text-primary hover:border-border-hover"
                }`}>
                {info ? uiText("Ui.text_4040b7c06c4e87", { value1: String(info.emoji), value2: String(info.label) }) : uiText("common.all")}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-gold" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title={catFilter === "alle" ? uiText("Ui.text_d6d6aacfe8530a") : uiText("Ui.text_13a15ea9efa92f")}
          description={uiText("Ui.text_f4c60c62000133")}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map(item => {
            const cat = EQUIPMENT_CATEGORY_BY_ID[item.category];
            return (
              <div key={item.id} className="flex items-center gap-4 p-3.5 bg-bg-secondary border border-border rounded-xl group">
                <div className="w-8 h-8 rounded-lg bg-bg-elevated border border-border flex items-center justify-center shrink-0 text-base">
                  {cat?.emoji ?? "📦"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-text-primary truncate">{item.name}</p><OfferModerationStatus item={item} />
                    {item.brand && <span className="text-xs text-text-muted">{item.brand}</span>}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${CONDITION_COLORS[item.condition]}`}>
                      {CONDITION_LABELS[item.condition]}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 text-[11px] text-text-muted">
                    {cat && <span>{cat.label}</span>}
                    {item.subcategory && <span>· {item.subcategory}</span>}
                    {!item.price_on_request && item.price_day && <span className="text-gold">{formatOfferAmount(item.price_day, item.currency, uiLocale)}{uiText("common.perDay")}</span>}
                    {item.delivery_available && <span className="flex items-center gap-0.5">{uiText.rich("Ui.text_b1074837744a9d", { part1: () => (<Truck size={9} />) })}</span>}
                    {item.insured && <span className="flex items-center gap-0.5">{uiText.rich("Ui.text_f321771ee0c0bb", { part1: () => (<Shield size={9} />) })}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canEdit && !item.published && item.moderation_status !== "pending" && <button disabled={saving} onClick={() => void submitEquipment(item)} className="min-h-11 rounded-lg border border-gold/30 px-3 text-xs text-gold">{moderation("submit")}</button>}
                  {canEdit && <button onClick={() => toggleAvailable(item)} title={item.available ? uiText("common.available") : uiText("common.unavailable")}
                    className={`text-xs px-2 py-1 rounded-full border font-medium transition-colors ${item.available ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" : "text-text-muted bg-bg-elevated border-border"}`}>
                    {item.available ? uiText("common.available") : uiText("common.unavailable")}
                  </button>}
                  {canEdit && <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(item)} className="p-1.5 rounded-lg hover:bg-bg-elevated text-text-muted hover:text-gold transition-colors">
                      <Pencil size={12} />
                    </button>
                    <button onClick={() => handleDelete(item.id)} className="p-1.5 rounded-lg hover:bg-crimson/10 text-text-muted hover:text-crimson-light transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>
    </details>
  );
}

// ─── Team Tab ──────────────────────────────────────────────────────────────────

function TeamTab({ companyId, permissionRole, canManageTeam }: { companyId: string; permissionRole: "owner" | "admin" | "editor" | "member"; canManageTeam: boolean }) {
  const uiText = useTranslations();

  const [members, setMembers] = useState<Member[]>([]);
  const [titleChangeRequests, setTitleChangeRequests] = useState<TitleChangeRequest[]>([]);
  const [teamView, setTeamView] = useState<"members" | "requests" | "invitations" | "add">(canManageTeam ? "requests" : "members");
  const [loading, setLoading] = useState(true);
  const [inviteRole, setInviteRole] = useState<"admin" | "editor" | "member">("member");
  const [inviteTitles, setInviteTitles] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [membersResponse, titleRequestsResponse] = await Promise.all([
        fetch(`/api/company-members?company_id=${companyId}`),
        canManageTeam ? fetch(`/api/company-member-title-change-requests?company_id=${companyId}`) : Promise.resolve(null),
      ]);
      const [memberResult, titleRequestResult] = await Promise.all([
        membersResponse.json().catch(() => ({})),
        titleRequestsResponse?.json().catch(() => ({})) ?? Promise.resolve({}),
      ]);
      if (!membersResponse.ok) throw new Error(memberResult.error ?? uiText("Ui.text_f1f44520495173"));
      setMembers(memberResult.data ?? []);
      if (titleRequestsResponse?.ok) setTitleChangeRequests(titleRequestResult.data ?? []);
    } catch (cause) {
      setError(uiErrorMessage(cause, uiText("Ui.text_f1f44520495173")));
    } finally { setLoading(false); }
  }, [canManageTeam, companyId]);

  useEffect(() => { load(); }, [load]);

  const accepted = members.filter(m => m.status === "accepted").sort((a, b) => a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0);
  const pending  = members.filter(m => m.status === "pending");
  const requestCount = pending.length + titleChangeRequests.length;

  async function handleAccept(id: string, rawTitles: string) {
    const public_titles = normalizeCompanyPublicTitles(rawTitles);
    if (!public_titles.length) { setError(uiText("Ui.text_f742904f959bec")); return; }
    const response = await fetch("/api/company-members", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: "accepted", public_titles }) });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error ?? uiText("Ui.text_596f99d63a4be8")); return; }
    const result = await response.json().catch(() => ({}));
    setMembers((current) => current.map((member) => member.id === id ? { ...member, status: "accepted", public_titles, title: public_titles[0] } : member));
    setNotice(result.data?.public_titles?.join(" · ") ? uiText("Ui.text_5bca52e736814b", { value1: String(result.data.public_titles.join(" · ")) }) : uiText("Ui.text_465d50a140ad02"));
  }

  async function handleRemove(id: string) {
    const pendingRequest = members.some((member) => member.id === id && member.status === "pending");
    const response = await fetch(`/api/company-members?id=${id}`, { method: "DELETE" });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error ?? uiText("Ui.text_cbff4222b4971f")); return; }
    setMembers((current) => current.filter((member) => member.id !== id));
    setNotice(pendingRequest ? uiText("Ui.text_fd57abaeed7bc5") : uiText("Ui.text_426414b7545464"));
  }

  async function handleRoleChange(id: string, role: string) {
    const response = await fetch("/api/company-members", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, role }) });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error ?? uiText("Ui.text_39c2098bbf518d")); return; }
    setMembers((current) => current.map((member) => member.id === id ? { ...member, role } : member));
  }

  async function handleTitlesChange(id: string, rawTitles: string) {
    const public_titles = normalizeCompanyPublicTitles(rawTitles);
    const response = await fetch("/api/company-members", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, public_titles }) });
    if (!response.ok) { const result = await response.json().catch(() => ({})); setError(result.error ?? uiText("Ui.text_976c08e817fd8f")); return; }
    setMembers((current) => current.map((member) => member.id === id ? { ...member, public_titles, title: public_titles[0] ?? null } : member));
  }

  async function handleTitleRequestDecision(id: string, status: "accepted" | "rejected", rawTitles = "") {
    const public_titles = status === "accepted" ? normalizeCompanyPublicTitles(rawTitles) : undefined;
    if (status === "accepted" && !public_titles?.length) { setError(uiText("Ui.text_97c60b2fb99b23")); return; }
    const response = await fetch("/api/company-member-title-change-requests", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, ...(public_titles ? { public_titles } : {}) }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { setError(result.error ?? uiText("Ui.text_850ca047766faa")); return; }
    setTitleChangeRequests((current) => current.filter((request) => request.id !== id));
    if (status === "accepted" && result.data?.company_member_id) {
      setMembers((current) => current.map((member) => member.id === result.data.company_member_id
        ? { ...member, public_titles: public_titles ?? [], title: public_titles?.[0] ?? null }
        : member));
    }
    setNotice(status === "accepted" ? uiText("Ui.text_bee3112b20b3b4") : uiText("Ui.text_bc98a943ab28d5"));
  }

  async function createInvite() {
    setInviteBusy(true); setError(""); setNotice(""); setInviteUrl("");
    try {
      const response = await fetch("/api/company-invitations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ company_id: companyId, permission_role: inviteRole, public_titles: normalizeCompanyPublicTitles(inviteTitles) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? uiText("Ui.text_57e37222f852c5"));
      setInviteUrl(result.invite_url);
      setNotice(uiText("Ui.text_116f736fb56adf"));
    } catch (cause) { setError(uiErrorMessage(cause, uiText("Ui.text_57e37222f852c5"))); }
    finally { setInviteBusy(false); }
  }

  async function copyInvite() {
    try { await navigator.clipboard.writeText(inviteUrl); setNotice(uiText("Ui.text_2b76ccd5264ae5")); }
    catch { setError(uiText("Ui.text_fa12951d166104")); }
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-gold" /></div>;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-bold text-text-primary">{uiText("Ui.text_5985039f106df0")}</h2>
        <p className="text-sm text-text-muted mt-0.5">{uiText("Ui.text_12d05108d7c5de")}</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-crimson/20 bg-crimson/10 p-3 text-sm text-crimson-light">{error}</p>}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label={uiText("Ui.text_14ec021d69c3de")}>
        <button type="button" role="tab" aria-selected={teamView === "members"} onClick={() => setTeamView("members")}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium ${teamView === "members" ? "bg-bg-elevated text-gold" : "text-text-muted hover:bg-bg-secondary hover:text-text-primary"}`}>{uiText.rich("Ui.text_cf4cbb4b086f84", { value1: () => (accepted.length) })}</button>
        {canManageTeam && <button type="button" role="tab" aria-selected={teamView === "requests"} onClick={() => setTeamView("requests")}
          className={`min-h-11 rounded-lg px-4 text-sm font-medium ${teamView === "requests" ? "bg-bg-elevated text-gold" : "text-text-muted hover:bg-bg-secondary hover:text-text-primary"}`}>{uiText.rich("Ui.text_9aa9571e7fb080", { value1: () => (requestCount) })}</button>}
      </div>
      {canManageTeam && <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setTeamView("add")} className="min-h-11 rounded-lg border border-gold/30 px-4 text-sm text-gold">{uiText("Ui.text_33b98a70d653c4")}</button>
        <button type="button" onClick={() => setTeamView("invitations")} className="min-h-11 rounded-lg border border-border px-4 text-sm text-text-secondary">{uiText("OrganizationAccess.pendingInvites")}</button>
      </div>}
      {canManageTeam && (teamView === "add" || teamView === "invitations") && <CompanyMemberInvitations companyId={companyId} mode={teamView === "add" ? "add" : "list"} />}
      {canManageTeam && <datalist id="company-public-title-options">{COMPANY_PUBLIC_TITLE_SUGGESTIONS.map((title) => <option key={title} value={title} />)}</datalist>}

      {notice && <p role="status" className="rounded-xl border border-success/20 bg-success/5 p-3 text-sm text-success">{notice}</p>}

      {teamView === "requests" && canManageTeam && (
        <div>
          <p className="text-[10px] uppercase tracking-[0.14em] text-amber-400 font-semibold mb-3 flex items-center gap-1.5">{uiText.rich("Ui.text_b4ef2dcba589be", { part1: () => (<Clock size={10} />), value2: () => (requestCount) })}</p>
          {requestCount === 0 ? <p className="rounded-xl border border-border bg-bg-secondary p-4 text-sm text-text-muted">{uiText("Ui.text_2362604b52ea7e")}</p> : <div className="space-y-3">
            {pending.map((member) => <JoinRequestCard key={member.id} member={member}
              onAccept={(titles) => void handleAccept(member.id, titles)} onReject={() => void handleRemove(member.id)} />)}
            {titleChangeRequests.map((request) => <TitleChangeRequestCard key={request.id} request={request}
              onAccept={(titles) => void handleTitleRequestDecision(request.id, "accepted", titles)}
              onReject={() => void handleTitleRequestDecision(request.id, "rejected")} />)}
          </div>}
        </div>
      )}

      {teamView === "add" && canManageTeam && <details className="space-y-3 rounded-xl border border-border bg-bg-secondary p-4">
        <summary className="min-h-11 cursor-pointer text-sm font-semibold text-text-primary">{uiText("Ui.text_2efeff59c21eb1")}</summary>
        <p className="text-xs leading-5 text-text-muted">{uiText("Ui.text_cdb6944ad486c2")}</p>
        <label className="block text-xs text-text-secondary">{uiText.rich("Ui.text_16715b453b2529", { part1: () => (<input list="company-public-title-options" value={inviteTitles} onChange={(event) => setInviteTitles(event.target.value)} maxLength={400} placeholder={uiText("Ui.text_bcddc99e370c1f")} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary" />) })}</label>
        <label className="block text-xs text-text-secondary">{uiText("Ui.text_cebeb83543ef7f")}<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value as "admin" | "editor" | "member")} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary"><option value="member">{uiText("Ui.text_d8cd4be8c37da5")}</option><option value="editor">{uiText("Ui.text_501cf5ed46c1c0")}</option>{permissionRole === "owner" && <option value="admin">{uiText("Ui.text_6fac86f9bf3e9f")}</option>}</select></label>
        <button onClick={() => void createInvite()} disabled={inviteBusy} className="min-h-11 rounded-lg bg-gold px-4 text-sm font-bold text-bg-primary disabled:opacity-50">{inviteBusy ? uiText("Ui.text_07f24078a691fa") : uiText("OrganizationAccess.createInvite")}</button>
        {inviteUrl && <div className="space-y-2"><input readOnly value={inviteUrl} aria-label={uiText("Ui.text_7ec1900cd4f63e")} className="min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-xs text-text-primary" /><button onClick={() => void copyInvite()} className="min-h-10 rounded-lg border border-border px-3 text-xs text-gold">{uiText("Ui.text_6a752b442eff4e")}</button></div>}
        {notice && <p role="status" className="text-xs text-success">{notice}</p>}
      </details>}
      {teamView === "members" && <div className="space-y-6">
        <div>
        <p className="text-[10px] uppercase tracking-[0.14em] text-text-muted font-semibold mb-3">{uiText.rich("Ui.text_69b5b687a95edf", { value1: () => (accepted.length) })}</p>
        {accepted.length === 0 ? (
          <p className="text-sm text-text-muted">{uiText("Ui.text_440fa28a77e92f")}</p>
        ) : (
          <div className="space-y-2">
            {accepted.map(m => (
              <div key={m.id} className="flex items-center gap-3 p-3.5 bg-bg-secondary border border-border rounded-xl group">
                <MemberAvatar member={m} size={38} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/profile/${m.profile?.slug ?? m.user_id}`}
                      className="text-sm font-semibold text-text-primary hover:text-gold transition-colors truncate flex items-center gap-1">
                      {m.profile?.display_name ?? uiText("Ui.text_276ffa1fb4f970")}
                      <ArrowUpRight size={11} className="opacity-0 group-hover:opacity-60 transition-opacity" />
                    </Link>
                    {m.role === "owner" && <Crown size={11} className="text-gold shrink-0" />}
                  </div>
                  <p className="text-xs text-text-muted truncate">{uiText.rich("Ui.text_ea815298a33154", { value1: () => ((m.public_titles?.length ? m.public_titles : m.title ? [m.title] : []).join(" · ") || uiText("Ui.text_69130d18f7b19e")) })}</p>
                  {canManageTeam && <PublicTitlesEditor member={m} onSave={(value) => void handleTitlesChange(m.id, value)} />}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                {permissionRole === "owner" && m.role !== "owner" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <select value={m.role} onChange={e => handleRoleChange(m.id, e.target.value)}
                      aria-label={uiText("Ui.text_1db86f9402e8c6", { value1: String(m.profile?.display_name ?? uiText("Ui.text_4d338cce824968")) })}
                      className="text-xs bg-bg-elevated border border-border rounded-lg px-2 py-2 focus:outline-none focus:border-gold transition-colors">
                      <option value="admin">{uiText("OrganizationAccess.admin")}</option>
                      <option value="editor">{uiText("Ui.text_7adcec3de6f791")}</option>
                      <option value="member">{uiText("Ui.text_46a19d00aadaa0")}</option>
                    </select>
                  </div>
                )}
                {m.role !== "owner" && canCompanyRoleManageTarget(permissionRole, m.role) && <button onClick={() => void handleRemove(m.id)} aria-label={uiText("Ui.text_f10fe7a27ce274", { value1: String(m.profile?.display_name ?? uiText("Ui.text_4d338cce824968")) })} className="flex h-10 w-10 items-center justify-center rounded-lg text-text-muted hover:bg-crimson/10 hover:text-crimson-light"><UserMinus size={14} /></button>}
                </div>
              </div>
            ))}
          </div>
        )}
        </div>


      </div>}
    </div>
  );
}

function JoinRequestCard({ member, onAccept, onReject }: { member: Member; onAccept: (titles: string) => void; onReject: () => void }) {
  const uiFormattingLocale = useLocale();

  const uiText = useTranslations();

  const [titles, setTitles] = useState((member.public_titles?.length ? member.public_titles : member.title ? [member.title] : []).join(", "));
  const name = member.profile?.display_name ?? "Unbekannt";
  const profileHref = `/profile/${member.profile?.slug ?? member.user_id}`;
  return (
    <article className="space-y-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
      <div className="flex items-start gap-3">
        <MemberAvatar member={member} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">{uiText.rich("Ui.text_7880cc54432071", { value2: () => (name), part1: chunks => (<Link href={profileHref} className="text-sm font-semibold text-text-primary hover:text-gold">{chunks}</Link>), value4: () => (member.created_at ? uiText("Ui.text_f6b53f9c8ab3ef", { value1: String(formatRequestDate(uiFormattingLocale, uiText, member.created_at)) }) : ""), part3: chunks => (<span className="text-[11px] text-amber-400">{chunks}</span>) })}</div>
          {member.profile?.role && <p className="text-xs text-text-muted">{member.profile.role}</p>}
        </div>
      </div>
      {member.request_message && <p className="rounded-lg border border-border bg-bg-primary/60 p-3 text-sm leading-relaxed text-text-secondary">„{member.request_message}“</p>}
      <label className="block text-xs text-text-secondary">{uiText.rich("Ui.text_ca915adabebf55", { part1: () => (<input list="company-public-title-options" value={titles} onChange={(event) => setTitles(event.target.value)} maxLength={400}
          className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary" />) })}</label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onReject} className="min-h-11 rounded-lg px-3 text-sm text-text-muted hover:bg-crimson/10 hover:text-crimson-light">{uiText("OfferModeration.reject")}</button>
        <button type="button" onClick={() => onAccept(titles)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-success/10 px-3 text-sm font-semibold text-success hover:bg-success/20">{uiText.rich("Ui.text_048edf533fa6f4", { part1: () => (<Check size={14} />) })}</button>
      </div>
    </article>
  );
}

function TitleChangeRequestCard({ request, onAccept, onReject }: { request: TitleChangeRequest; onAccept: (titles: string) => void; onReject: () => void }) {
  const uiFormattingLocale = useLocale();

  const uiText = useTranslations();

  const [titles, setTitles] = useState(request.requested_public_titles.join(", "));
  const name = request.profile?.display_name ?? "Unbekannt";
  return (
    <article className="space-y-3 rounded-xl border border-border bg-bg-secondary p-4">
      <div className="flex items-start gap-3">
        <MemberAvatar member={{ ...request, title: null, public_titles: request.requested_public_titles, status: request.status }} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">{uiText.rich("Ui.text_721bc869551ccb", { value2: () => (name), part1: chunks => (<Link href={`/profile/${request.profile?.slug ?? request.user_id}`} className="text-sm font-semibold text-text-primary hover:text-gold">{chunks}</Link>), value4: () => (formatRequestDate(uiFormattingLocale, uiText, request.created_at)), part3: chunks => (<span className="text-[11px] text-amber-400">{chunks}</span>) })}</div>
          <p className="mt-1 text-xs text-text-muted">{uiText.rich("Ui.text_d190a2564e3e50", { value1: () => (request.current_public_titles.join(" · ") || uiText("Ui.text_bfdc08cfd677d0")) })}</p>
        </div>
      </div>
      {request.message && <p className="rounded-lg border border-border bg-bg-primary/60 p-3 text-sm leading-relaxed text-text-secondary">„{request.message}“</p>}
      <label className="block text-xs text-text-secondary">{uiText.rich("Ui.text_ad102247f94b2b", { part1: () => (<input list="company-public-title-options" value={titles} onChange={(event) => setTitles(event.target.value)} maxLength={400}
          className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary" />) })}</label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onReject} className="min-h-11 rounded-lg px-3 text-sm text-text-muted hover:bg-crimson/10 hover:text-crimson-light">{uiText("OfferModeration.reject")}</button>
        <button type="button" onClick={() => onAccept(titles)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-success/10 px-3 text-sm font-semibold text-success hover:bg-success/20">{uiText.rich("Ui.text_048edf533fa6f4", { part1: () => (<Check size={14} />) })}</button>
      </div>
    </article>
  );
}

function formatRequestDate(locale: string, translate: (key: string) => string, value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? translate("Ui.text_c641e8c9b87351") : new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date);
}

function PublicTitlesEditor({ member, onSave }: { member: Member; onSave: (value: string) => void }) {
  const uiText = useTranslations();

  const [value, setValue] = useState((member.public_titles?.length ? member.public_titles : member.title ? [member.title] : []).join(", "));
  return <label className="mt-2 block text-[11px] text-text-muted">{uiText.rich("Ui.text_6b9a27efa8e57d", { part1: () => (<input list="company-public-title-options" value={value} onChange={(event) => setValue(event.target.value)} onBlur={() => onSave(value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onSave(value); } }} maxLength={400} placeholder={uiText("Ui.text_354d5eb293b0a9")} className="mt-1 min-h-10 w-full rounded-lg border border-border bg-bg-primary px-3 text-xs text-text-primary" />) })}</label>;
}

// ─── Shared helpers ────────────────────────────────────────────────────────────

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-[0.14em] text-text-muted font-semibold block mb-1.5">
        {label}{required && <span className="text-crimson-light ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action, onAction }: {
  icon: React.ElementType; title: string; description: string; action?: string; onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-12 h-12 rounded-2xl bg-bg-secondary border border-border flex items-center justify-center mb-4">
        <Icon size={20} className="text-text-muted" />
      </div>
      <p className="text-sm font-semibold text-text-primary mb-1">{title}</p>
      <p className={`text-xs text-text-muted max-w-xs ${action ? "mb-5" : ""}`}>{description}</p>
      {action && onAction && <button onClick={onAction}
        className="flex items-center gap-2 px-4 py-2 bg-gold text-bg-primary rounded-xl text-sm font-semibold hover:bg-gold-light transition-colors">
        <Plus size={14} /> {action}
      </button>}
    </div>
  );
}

function MemberAvatar({ member, size = 40 }: { member: Member; size?: number }) {
  const name = member.profile?.display_name ?? "?";
  return (
    <div className="rounded-full bg-bg-elevated border border-border overflow-hidden shrink-0 flex items-center justify-center"
      style={{ width: size, height: size, minWidth: size }}>
      {member.profile?.avatar_url
        ? <img src={member.profile.avatar_url} alt={name} className="w-full h-full object-cover" /> // eslint-disable-line @next/next/no-img-element
        : <span className="text-xs font-bold text-text-muted">{name[0]?.toUpperCase()}</span>
      }
    </div>
  );
}
