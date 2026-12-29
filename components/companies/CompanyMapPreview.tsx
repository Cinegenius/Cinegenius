"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Handshake, Package, Store, X } from "lucide-react";
import type { DirectoryMapItem } from "@/components/DirectoryMap";
import type { DirectoryPin } from "@/lib/marketplace-company-pins";
import ListingImage from "@/components/ListingImage";
import { TranslatedText } from "@/components/ContentTranslation";

const control = "inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-bg-elevated hover:text-gold focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-35";
const panel = "min-w-0 overflow-hidden rounded-xl border border-border bg-bg-secondary text-text-primary";

function Close({ close }: { close: () => void }) {
  const t = useTranslations("locationMap");
  return <button type="button" data-company-close onClick={close} aria-label={t("closePreview")} className={control}><X size={18} /></button>;
}

export function MapCompanyChoices({ choices, choose, close }: {
  choices: DirectoryPin[]; choose: (id: string) => void; close: () => void;
}) {
  const t = useTranslations("directoryMap");
  return <section data-map-companies className={panel}>
    <div className="flex items-center justify-between gap-2 ps-4">
      <h3 className="truncate text-sm font-semibold">{choices[0]?.city || t("marketplace")}</h3>
      <Close close={close} />
    </div>
    <div className="max-h-56 overflow-y-auto overscroll-contain">
      {choices.map(pin => <button key={pin.id} type="button" data-map-company={pin.catalogCompany?.slug}
        className="flex min-h-14 w-full items-center gap-3 border-t border-border px-4 py-2 text-start hover:bg-bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold"
        onClick={() => choose(pin.id)}>
        {pin.offers ? <Store size={19} className="shrink-0 text-gold" /> : <Package size={19} className="shrink-0" />}
        <span className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]">
          {pin.offers ? pin.title : <TranslatedText kind="listing" id={pin.id} field="title">{pin.title}</TranslatedText>}
          <span className="block text-xs font-normal text-text-secondary">
            {pin.offers ? t("companyOffers", { count: pin.offers.length }) : pin.priceLabel}
          </span>
        </span>
        <ChevronRight size={16} className="shrink-0 rtl:rotate-180" />
      </button>)}
    </div>
  </section>;
}

export default function CompanyMapPreview({ slug, offers, selectedId, back, close }: {
  slug: string; offers: DirectoryMapItem[]; selectedId?: string | null; back?: () => void; close: () => void;
}) {
  const t = useTranslations("directoryMap"), catalog = useTranslations("CompanyCatalog");
  const format = useFormatter();
  const container = useRef<HTMLElement>(null);
  const [size, setSize] = useState(2);
  const [index, setIndex] = useState(() => Math.max(0, offers.findIndex(offer => offer.id === selectedId)));
  const [total, setTotal] = useState<number | null>(null);
  const start = Math.floor(Math.min(index, offers.length - 1) / size) * size;
  const end = Math.min(start + size, offers.length);
  const servicesOnly = offers.every(offer => offer.companyService);
  const hasCatalog = !servicesOnly && (total === null
    ? offers.some(offer => !offer.companyService && !offer.catalogCompany?.standalone)
    : total > 0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect.width >= 500 ? 3 : 2));
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  // Fetch one public count on selection only. A slow or unavailable count must
  // never prevent browsing the matching offers or opening the full catalog.
  useEffect(() => {
    if (servicesOnly) return;
    const controller = new AbortController();
    void fetch(`/api/company-catalog?slug=${encodeURIComponent(slug)}&summary=1`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(body => {
        const count = body?.summary?.total;
        if (!controller.signal.aborted && Number.isSafeInteger(count) && count >= 0) setTotal(count);
      }).catch(() => {});
    return () => controller.abort();
  }, [slug, servicesOnly]);

  return <section ref={container} data-company-preview className={panel}>
    <div className="directory-map-company-heading flex items-center gap-1 px-1 py-2">
      {back && <button type="button" data-company-back className={control} onClick={back} aria-label={t("backToSelection")}><ArrowLeft size={18} className="rtl:rotate-180" /></button>}
      <div className={`min-w-0 flex-1 ${back ? "" : "ps-3"}`}>
        <div className="directory-map-company-name flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-base font-bold [overflow-wrap:anywhere]" title={offers[0].catalogCompany?.name}><bdi>{offers[0].catalogCompany?.name}</bdi></h3>
          <span className="truncate text-xs text-text-secondary">{offers[0].city}</span>
        </div>
        <p className="text-xs font-semibold text-gold">{t("companyOffers", { count: offers.length })}</p>
      </div>
      <Close close={close} />
    </div>
    <div className={`directory-map-offers grid gap-3 px-3 pb-3 ${size === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
      {offers.slice(start, end).map(offer => <Link href={offer.href} key={offer.id} prefetch={false}
        className="directory-map-offer group flex min-w-0 flex-col rounded-lg focus-visible:outline-2 focus-visible:outline-gold">
        <div className="directory-map-offer-photo relative mb-1.5 flex h-24 items-center justify-center overflow-hidden rounded-lg bg-white text-gray-500">
          {offer.image ? <ListingImage src={offer.image} alt="" fill mediaSize="thumbnail" sizes="200px" className="object-contain" />
            : offer.companyService ? <Handshake size={26} aria-hidden="true" /> : <Package size={26} />}
        </div>
        <span className="line-clamp-2 text-xs font-semibold group-hover:text-gold [overflow-wrap:anywhere]" title={offer.title}>
          {offer.companyService ? <TranslatedText kind="service" id={offer.id} field="title">{offer.title}</TranslatedText> : offer.title}
        </span>
        {offer.priceLabel && <span className="mt-auto pt-1 text-xs text-text-secondary [overflow-wrap:anywhere]">{offer.priceLabel}</span>}
      </Link>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-1 border-t border-border ps-3">
      <Link href={`/companies/${encodeURIComponent(slug)}${hasCatalog ? "#catalog" : ""}`} prefetch={false} className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-gold hover:underline">
        {t(hasCatalog ? "catalogLink" : "company")}{hasCatalog && total !== null && total > 0 && ` · ${format.number(total)}`}<ArrowUpRight size={15} className="shrink-0 rtl:-rotate-90" />
      </Link>
      {offers.length > size && <div className="ms-auto flex items-center">
        <button type="button" data-company-prev className={control} disabled={!start} aria-label={catalog("previous")} onClick={() => setIndex(start - size)}><ChevronLeft size={16} className="rtl:rotate-180" /></button>
        <bdi dir="ltr" aria-live="polite" className="min-w-[5ch] text-center text-xs tabular-nums text-text-secondary">{format.number(start + 1)}–{format.number(end)}</bdi>
        <button type="button" data-company-next className={control} disabled={end >= offers.length} aria-label={catalog("next")} onClick={() => setIndex(end)}><ChevronRight size={16} className="rtl:rotate-180" /></button>
      </div>}
    </div>
  </section>;
}
