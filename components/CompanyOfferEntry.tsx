"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

export default function CompanyOfferEntry({ companyId, canEdit }: { companyId: string; canEdit: boolean }) {
  const t = useTranslations("CompanyOffers");
  const nav = useTranslations("nav");
  return <section className="min-w-0 space-y-3 rounded-xl border border-border bg-bg-secondary p-4">
    <h2 className="text-base font-semibold text-text-primary">{t("offersTitle")}</h2>
    <p className="text-sm leading-6 text-text-muted">{t("offersHelp")}</p>
    {canEdit && <div className="flex flex-wrap gap-3"><Link href={`/inserat?company_id=${encodeURIComponent(companyId)}`}
      className="inline-flex min-h-11 max-w-full items-center justify-center rounded-xl bg-gold px-4 py-3 text-center text-sm font-semibold text-bg-primary hover:bg-gold-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
      {nav("createListing")}
    </Link><Link href="/dashboard?tab=listings" className="inline-flex min-h-11 max-w-full items-center justify-center rounded-xl border border-border px-4 py-3 text-center text-sm text-gold hover:border-gold">{t("manageOffers")}</Link></div>}
  </section>;
}
