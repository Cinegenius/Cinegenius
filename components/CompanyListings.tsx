"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Briefcase, Car, ChevronDown, ChevronRight, ChevronUp, Clapperboard, Home, LayoutGrid, Package, PawPrint, Users } from "lucide-react";
import { TranslatedText } from "@/components/ContentTranslation";
import ListingImage from "@/components/ListingImage";
import { groupCompanyListings, type CompanyListingGroup } from "@/lib/company-listing-groups";
import { listingDetailPath } from "@/lib/listing-routes";
import { listingPriceLabel } from "@/lib/listing-price";

export type CompanyListing = {
  id: string; title: string; type: string; category: string | null;
  price: number; price_currency?: string; marketplace?: unknown;
  rental_type?: string; price_negotiable?: unknown; price_on_request?: unknown;
  city: string; image_url: string | null; created_at: string;
};

const icons = {
  locations: Home, marketplace: Package, vehicles: Car, services: Clapperboard,
  animals: PawPrint, crew: Users, jobs: Briefcase, other: LayoutGrid,
};
const PREVIEW_COUNT = 4;

export default function CompanyListings({ listings, companySlug }: {
  listings: readonly CompanyListing[]; companySlug: string;
}) {
  const t = useTranslations("CompanyListings"), market = useTranslations("MarketplaceOffer"), locale = useLocale();
  const id = useId();
  const [selected, setSelected] = useState<CompanyListingGroup | "all">("all");
  const [expanded, setExpanded] = useState<ReadonlySet<CompanyListingGroup>>(() => new Set());
  const groups = groupCompanyListings(listings);
  const active = groups.some(group => group.key === selected) ? selected : "all";
  const number = new Intl.NumberFormat(locale);
  if (!groups.length) return null;

  return <section aria-labelledby={`${id}-title`} className="min-w-0 space-y-4">
    <div className="flex items-center gap-2">
      <h2 id={`${id}-title`} className="text-base font-semibold text-text-primary">{t("title")}</h2>
      <span className="text-sm tabular-nums text-text-muted">{number.format(listings.length)}</span>
    </div>
    {groups.length > 1 && <div role="group" aria-label={t("filterLabel")} className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {([{ key: "all", count: listings.length }, ...groups.map(group => ({ key: group.key, count: group.items.length }))] as const).map(({ key, count }) =>
        <button key={key} type="button" aria-pressed={active === key} aria-controls={`${id}-results`} onClick={() => setSelected(key)}
          className={`flex min-h-11 min-w-0 max-w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${active === key ? "border-gold/50 bg-gold/10 text-gold" : "border-border bg-bg-secondary text-text-secondary hover:border-gold/40"}`}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{t(key)}</span>
          <span className="shrink-0 text-xs tabular-nums">{number.format(count)}</span>
        </button>)}
    </div>}
    <div id={`${id}-results`} className="space-y-4">
      {groups.filter(group => active === "all" || group.key === active).map(group => {
        const Icon = icons[group.key], open = expanded.has(group.key);

        return <section key={group.key} aria-labelledby={`${id}-${group.key}-title`} className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg-secondary">
          <div className="flex min-h-11 items-center gap-2 border-b border-border px-3 py-2">
            <Icon size={16} aria-hidden="true" className="shrink-0 text-gold" />
            <h3 id={`${id}-${group.key}-title`} className="min-w-0 flex-1 text-sm font-semibold text-text-primary [overflow-wrap:anywhere]">{t(group.key)}</h3>
            <span className="shrink-0 text-xs tabular-nums text-text-muted">{number.format(group.items.length)}</span>
          </div>
          <ul id={`${id}-${group.key}-items`} className="divide-y divide-border">
            {group.items.map((listing, index) => {
              const href = listingDetailPath(listing.type, listing.id, companySlug);
              // Keep expandable destinations in the document without requesting
              // thumbnails or translations for cards that are still collapsed.
              if (!open && index >= PREVIEW_COUNT) return href
                ? <li key={listing.id} hidden><a href={href}>{listing.title}</a></li>
                : null;
              return <li key={listing.id}>
              <Link prefetch={false} href={href ?? `/companies/${encodeURIComponent(companySlug)}`}
                className="group flex min-h-11 items-center gap-3 px-3 py-3 transition-colors hover:bg-bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold">
                {listing.image_url
                  ? <ListingImage mediaSize="thumbnail" loading="lazy" src={listing.image_url} width={48} height={48} alt={listing.title} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-bg-elevated"><Icon size={18} aria-hidden="true" className="text-text-muted" /></div>}
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-text-primary transition-colors [overflow-wrap:anywhere] group-hover:text-gold"><TranslatedText kind="listing" id={listing.id} field="title">{listing.title}</TranslatedText></p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-text-muted [overflow-wrap:anywhere]">
                    {listing.city && <span className="min-w-0 max-w-full">{listing.city}</span>}
                    {listing.type !== "animal" && <span className="min-w-0 max-w-full text-gold">{listingPriceLabel(listing.price, listing, "/Tag", locale, market)}</span>}
                  </div>
                </div>
                <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-text-muted group-hover:text-gold" />
              </Link>
            </li>;
            })}
          </ul>
          {group.items.length > PREVIEW_COUNT && <button type="button" aria-expanded={open} aria-controls={`${id}-${group.key}-items`}
            onClick={() => setExpanded(current => { const next = new Set(current); if (next.has(group.key)) next.delete(group.key); else next.add(group.key); return next; })}
            className="flex min-h-11 w-full items-center justify-center gap-2 border-t border-border px-3 py-2 text-sm text-gold transition-colors hover:bg-bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold">
            {open ? t("showLess") : t("showAll", { count: number.format(group.items.length) })}
            {open ? <ChevronUp size={16} aria-hidden="true" className="shrink-0" /> : <ChevronDown size={16} aria-hidden="true" className="shrink-0" />}
          </button>}
        </section>;
      })}
    </div>
  </section>;
}
