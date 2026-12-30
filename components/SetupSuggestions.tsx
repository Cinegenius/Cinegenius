"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowRight, BriefcaseBusiness, Clapperboard, Film, GraduationCap, Lock,
  MapPin, Newspaper, Package, PawPrint, Plus, ShoppingBag, type LucideIcon,
} from "lucide-react";
import { companyRecommendations, type SetupRecommendation } from "@/lib/setup-recommendations";

type Destination = {
  icon: LucideIcon;
  title: string;
  prompt: string;
  action: string;
  href: string;
};

// Only explicit actions reach a form. No profile or offer data is written here.
function destination(item: SetupRecommendation, t: ReturnType<typeof useTranslations>, companyId?: string): Destination {
  const company = companyId ? "&company_id=" + encodeURIComponent(companyId) : "";
  const department = item.department ? "&department=" + encodeURIComponent(item.department) : "";
  const area = item.area ? "?area=" + item.area : "";
  const category = item.department ? " · " + t("MarketplaceCatalog.categories." + item.department) : "";
  switch (item.id) {
    case "spotlight": return {
      icon: Clapperboard, title: t("FocusInvitation.name"), prompt: t(item.writer ? "SetupSuggestions.script" : "SetupSuggestions.spotlight"),
      action: t("FocusInvitation.submit"), href: "/spotlight/einreichen",
    };
    case "projects": return {
      icon: Film, title: t("nav.projects"), prompt: t("SetupSuggestions.project"),
      action: t("projects.addProject"), href: "/projects/neu",
    };
    case "postJob": return {
      icon: BriefcaseBusiness, title: t("nav.jobs"), prompt: t("SetupSuggestions.postJob"),
      action: t("jobs.postJobBtn"), href: "/inserat?group=jobs" + company,
    };
    case "jobs": return {
      icon: BriefcaseBusiness, title: t("nav.jobs"), prompt: t("SetupSuggestions.jobs"),
      action: t("home.findJobsLink"), href: "/jobs",
    };
    case "location": return {
      icon: MapPin, title: t("nav.locations"), prompt: t(item.studio ? "SetupSuggestions.studio" : "SetupSuggestions.location"),
      action: t("home.offerLocationAction"), href: "/inserat?group=drehorte" + company,
    };
    case "locations": return {
      icon: MapPin, title: t("nav.locations"), prompt: t("SetupSuggestions.locations"),
      action: t("locations.landingDiscover"), href: "/locations",
    };
    case "services": return {
      icon: BriefcaseBusiness, title: t("MarketplaceCatalog.categories.dienstleistungen"), prompt: t("SetupSuggestions.services"),
      action: t("SetupSuggestions.offerService"), href: companyId ? "/company-dashboard?tab=services" + company : "/inserat?group=marktplatz&department=dienstleistungen",
    };
    case "marketplace": return {
      icon: ShoppingBag, title: t("nav.marketplace") + category, prompt: t("SetupSuggestions.marketplace"),
      action: t("SetupSuggestions.equipmentAction"), href: "/inserat?group=marktplatz" + department + company,
    };
    case "fundus": return {
      icon: Package, title: t("FundusEntry.name"), prompt: t("SetupSuggestions.fundus"),
      action: t("FundusProfile.setup"), href: "/dashboard/fundus" + area,
    };
    case "catalog": return {
      icon: Package, title: t("CompanyCatalog.title") + category, prompt: t("SetupSuggestions.catalog"),
      action: t("FundusEntry.company"), href: "/company-dashboard?tab=catalog" + company + department,
    };
    case "animals": return {
      icon: PawPrint, title: t("FilmAnimals.department"), prompt: t("SetupSuggestions.animals"),
      action: t("FilmAnimals.addPortfolio"), href: "/inserat?animal=1" + company,
    };
    case "schools": return {
      icon: GraduationCap, title: t("nav.schools"), prompt: t("SetupSuggestions.school"),
      action: t("Schools.create"), href: "/schools/manage",
    };
    case "news": return {
      icon: Newspaper, title: t("HomeNews.nameplate"), prompt: t("SetupSuggestions.news"),
      action: t("HomeNews.publishNews"), href: "/organization-dashboard",
    };
  }
}

export default function SetupSuggestions({ items, companyId }: { items: SetupRecommendation[]; companyId?: string }) {
  const t = useTranslations();
  const [collapsed, setCollapsed] = useState(false);
  const [areas, setAreas] = useState<string[]>(() => items[0]?.area ? [items[0].area] : []);
  const control = useRef<HTMLButtonElement>(null);
  const primary = useRef<HTMLAnchorElement>(null);
  if (!items.length) return null;
  const first = destination(items[0], t, companyId);
  const second = items[1] && destination(items[1], t, companyId);
  const isFundus = items[0].id === "fundus";
  const href = isFundus ? "/dashboard/fundus" + (areas.length ? "?" + areas.map(area => "area=" + area).join("&") : "") : first.href;
  function toggle() {
    setCollapsed(!collapsed);
    requestAnimationFrame(() => (collapsed ? primary : control).current?.focus());
  }
  if (collapsed) return (
    <button ref={control} type="button" onClick={toggle} aria-expanded={false}
      className="flex min-h-11 w-full items-center gap-2 text-start text-sm font-semibold hover:text-gold">
      <first.icon size={18} className="shrink-0 text-gold" aria-hidden />
      <span>{first.title}</span>
      <Plus size={16} className="ms-auto shrink-0 text-gold" aria-hidden />
    </button>
  );
  return (
    <section data-setup-suggestion={items[0].id} aria-label={first.title}
      className="min-w-0 space-y-3 border-b border-border pb-3 text-start text-text-primary [overflow-wrap:anywhere]">
      <h2 className="flex items-start gap-2 text-xl font-bold leading-tight sm:text-2xl">
        <first.icon size={23} className="mt-0.5 shrink-0 text-gold" aria-hidden />
        <span>{first.title}</span>
      </h2>
      <p className="text-sm leading-5 text-text-secondary">{first.prompt}</p>
      {isFundus && <>
        <div className="flex flex-wrap gap-2">
          {(["costume", "props", "equipment"] as const).map(area => {
            const active = areas.includes(area);
            return <button key={area} type="button" aria-pressed={active} data-setup-area={area}
              onClick={() => setAreas(current => current.includes(area) ? current.filter(id => id !== area) : [...current, area])}
              className={`min-h-11 min-w-0 grow rounded border px-2 text-sm font-semibold ${active ? "border-gold bg-gold/10 text-gold" : "border-border hover:border-gold/60"}`}>
              {t(area === "costume" ? "menu.marketCostumes" : area === "props" ? "menu.marketProps" : "Fundus.kind.equipment")}
            </button>;
          })}
        </div>
        <p className="flex gap-2 text-xs leading-5 text-text-secondary"><Lock size={14} aria-hidden className="mt-0.5 shrink-0"/>{t("FundusEntry.hint")}</p>
      </>}
      {items[0].id === "location" && <p className="text-xs leading-5 text-text-secondary">{t("SetupOffers.locationRule")}</p>}
      <Link ref={primary} href={href} prefetch={false}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded bg-gold px-3 py-2 text-center text-sm font-bold text-bg-primary">
        <span>{first.action}</span><ArrowRight size={16} className="shrink-0 rtl:rotate-180" aria-hidden />
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
        {second && <Link href={second.href} prefetch={false} data-setup-secondary={items[1].id}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 font-semibold hover:text-gold">
          <second.icon size={17} className="shrink-0 text-gold" aria-hidden />
          <span>{items[1].id === "spotlight" ? second.title + " · " : ""}{second.action}</span>
          <ArrowRight size={15} className="shrink-0 rtl:rotate-180" aria-hidden />
        </Link>}
        <button type="button" onClick={toggle} className="min-h-11 text-text-secondary hover:underline">
          {t("FocusInvitation.later")}
        </button>
      </div>
    </section>
  );
}

export function CompanySetupSuggestions({ companyId, categories, hasLocation }: {
  companyId: string; categories: string[]; hasLocation: boolean;
}) {
  const items = companyRecommendations(categories).filter(item => !hasLocation || item.id !== "location");
  return <SetupSuggestions items={items} companyId={companyId} />;
}
