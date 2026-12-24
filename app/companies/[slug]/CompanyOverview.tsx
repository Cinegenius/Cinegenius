"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft, ArrowUpRight, Calendar, Check, CheckCircle, ChevronDown, Clapperboard, Grid2X2,
  MapPin, Package, Users, Wrench, type LucideIcon,
} from "lucide-react";
import CompanyLogo from "@/components/CompanyLogo";
import type { CompanyListing } from "@/components/CompanyListings";
import type { CatalogPreview } from "@/components/companies/CompanyCatalog";
import ListingImage from "@/components/ListingImage";
import { TranslatedText } from "@/components/ContentTranslation";
import { catalogItemHref } from "@/lib/company-catalog";
import { marketplaceCategory } from "@/lib/marketplaceCategories";
import { marketplaceCategoryLabel } from "@/lib/marketplace-offer";
import type { PublicCatalogItem } from "@/lib/public-company-catalog";
import type { Company } from "./CompanyDetail";
import styles from "./CompanyOverview.module.css";

type Props = {
  company: Company;
  catalog: CatalogPreview | null;
  categories: string[];
  locations: CompanyListing[];
  teamSize: number;
  actions: ReactNode;
};

type Group = {label: string; icon: LucideIcon; entries: ReactNode[]};

// Prefer one image per category. The first public page is enough for this
// small preview; the overall count and available categories come from the summary.
function featuredItems(items: PublicCatalogItem[]) {
  const byCategory = new Map<string, PublicCatalogItem[]>();
  const seen = new Set<string>();
  for (const item of items) {
    const src = item.images?.[0];
    if (!src || item.available === false || seen.has(src)) continue;
    seen.add(src);
    const group = byCategory.get(item.category) ?? [];
    group.push(item);
    byCategory.set(item.category, group);
  }
  const groups = [...byCategory.values()].sort((a, b) => b.length - a.length);
  return [...groups.map(group => group[0]), ...groups.flatMap(group => group.slice(1))].slice(0, 3);
}

function HighlightCard({label, icon: Icon, entries}: Group) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);
  return <details open>
    <summary><Icon size={19} aria-hidden />{label}<ChevronDown size={16} aria-hidden /></summary>
    <ul>{(expanded ? entries : entries.slice(0, 3)).map((entry, i) => (
      <li key={i}><Check size={15} aria-hidden />{entry}</li>
    ))}</ul>
    {entries.length > 3 && <button type="button" className={styles.more} onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
      {expanded ? t("CompanyCatalog.showLess") : t("UnifiedSearch.more") + " (+" + (entries.length - 3) + ")"}
    </button>}
  </details>;
}

function Highlights({groups}: {groups: Group[]}) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 767px)");
    const arrange = () => wrap.current?.querySelectorAll<HTMLDetailsElement>(":scope > details").forEach((card, i) => {
      card.open = i === 0 || !mobile.matches;
    });
    arrange();
    mobile.addEventListener("change", arrange);
    return () => mobile.removeEventListener("change", arrange);
  }, [groups.length]);
  if (!groups.length) return null;
  return <div className={styles.highlights} ref={wrap}>
    {groups.map(group => <HighlightCard key={group.label} {...group}/>)}
  </div>;
}

export default function CompanyOverview({ company, catalog, categories, locations, teamSize, actions }: Props) {
  const t = useTranslations();
  const categoryText = useTranslations("MarketplaceCatalog");
  const numbers = new Intl.NumberFormat(useLocale());
  const hero = useRef<HTMLDivElement>(null);
  const [wideLogo, setWideLogo] = useState<string>();
  useEffect(() => {
    // Measure the existing image, including cached logos loaded before hydration.
    const image = hero.current?.querySelector<HTMLImageElement>("[data-logo-surface] img");
    const src = company.logo_url;
    if (!image || !src) return;
    const measure = () => {
      if (image.naturalHeight && image.naturalWidth > 3 * image.naturalHeight) setWideLogo(src);
    };
    if (image.complete) measure();
    else image.addEventListener("load", measure, { once: true });
    return () => image.removeEventListener("load", measure);
  }, [company.logo_url]);
  const hasCatalog = !!catalog?.total;
  const products = !company.cover_url && hasCatalog ? featuredItems(catalog.data) : [];
  const hasVisual = !!company.cover_url || products.length > 0;
  const aboutField = company.bio_short ? "bio_short" : company.description ? "description" : "usp";
  const about = company[aboutField];
  const hasIntro = !!(about || hasCatalog || company.tagline);
  const facts = [
    { icon: MapPin, label: t("Places.location"), value: company.city },
    { icon: Calendar, label: t("Ui.text_cc02d0c045fba3"), value: company.founded_year },
    { icon: Users, label: t("Ui.text_5985039f106df0"), value: teamSize > 0 && numbers.format(teamSize) + " " + t(teamSize === 1 ? "Ui.text_6007db63e18e53" : "Ui.text_cf996a8dbe3635") },
    { icon: Package, label: t("CompanyCatalog.title"), value: hasCatalog && <a href="#catalog">{numbers.format(catalog.total)} <ArrowUpRight size={14} aria-hidden /></a> },
  ].filter(fact => fact.value);

  const catalogGroups = new Set<string>();
  const distinctDepartments = (catalog?.categories.length ?? 0) > 3;
  for (const id of catalog?.categories ?? []) {
    const entry = marketplaceCategory(id);
    if (!entry) continue;
    catalogGroups.add(distinctDepartments ? categoryText(`categories.${entry.department}`) : marketplaceCategoryLabel(id, categoryText));
  }
  const groups: Group[] = [];
  if (categories.length) groups.push({label:t("AdminReview.fields.services"), icon:Wrench, entries:categories});
  if (locations.length) groups.push({label:t("CompanyListings.locations"), icon:MapPin, entries:locations.map(row =>
    <Link prefetch={false} key={row.id} href={`/locations/${encodeURIComponent(row.id)}`}>{row.title}<ArrowUpRight size={14} aria-hidden /></Link>
  )});
  if (company.industry_focus?.length) groups.push({label:t("setup.industries"), icon:Clapperboard, entries:company.industry_focus});
  if (groups.length < 3 && hasCatalog && catalogGroups.size) groups.push({
    label:t("MarketplaceNavigation.title"), icon:Grid2X2, entries:[...catalogGroups],
  });

  return <section className={`site-container ${styles.overview}`} data-company-overview="" aria-labelledby="company-title">
    <Link className={styles.back} href="/companies" prefetch={false}><ArrowLeft size={15} aria-hidden />{t("nav.companies")}</Link>
    <div ref={hero} className={styles.hero} data-visual={hasVisual || undefined} data-logo={!!company.logo_url || undefined}
      data-wide-logo={!!wideLogo && wideLogo === company.logo_url || undefined}
      data-intro={hasIntro || undefined}>
      <div className={styles.titleRow}>
        <div className={styles.heading}>
          <h1 id="company-title" data-punctuated={/[.!?…。！？؟]$/u.test(company.name.trimEnd()) || undefined}>
            {company.name}{company.verified && <CheckCircle size={20} aria-hidden />}
          </h1>
          <p>{[...categories.slice(0, 2), company.city].filter(Boolean).join(" · ")}</p>
        </div>
        <div className={styles.contact}>{actions}</div>
      </div>
      {company.logo_url && <CompanyLogo src={company.logo_url} name={company.name} background={company.logo_background} className={styles.logo}/>}
      {hasVisual && <div className={styles.visual} data-products={products.length || undefined}>
        {company.cover_url ? <ListingImage fill src={company.cover_url} alt="" sizes="(max-width:767px) 100vw, 60vw" className="object-cover"/> :
          products.map(item => <Link key={item.listing?.href ?? item.id} prefetch={false} href={item.listing?.href ?? catalogItemHref(company.slug, item.id)}>
            <ListingImage src={item.images![0]} alt={item.name} fill mediaSize="thumbnail" sizes="(max-width:767px) 40vw, 260px" className="object-contain"/>
          </Link>)}
        {hasCatalog && <a className={styles.open} href="#catalog"><Grid2X2 size={16} aria-hidden />{t("CompanyCatalog.title")}</a>}
      </div>}
      {hasIntro && <div className={styles.intro}>
        <h2>{t("Ui.text_8750b74ea54ced")}</h2>
        {company.tagline && <p><TranslatedText kind="company" id={company.id} field="tagline">{company.tagline}</TranslatedText></p>}
        {about && <a className={styles.excerpt} href="#company-about">
          <TranslatedText kind="company" id={company.id} field={aboutField}>{about}</TranslatedText>
        </a>}
        {hasCatalog && <a className={styles.all} href="#catalog">{t("CompanyCatalog.showAll")} ({numbers.format(catalog.total)})<ArrowUpRight size={17} aria-hidden /></a>}
      </div>}
    </div>
    {facts.length > 0 && <dl className={styles.facts}>
      {facts.map(({icon: Icon, label, value}) => <div key={label}>
        <dt><Icon size={20} aria-hidden />{label}</dt><dd>{value}</dd>
      </div>)}
    </dl>}
    <Highlights groups={groups}/>
  </section>;
}
