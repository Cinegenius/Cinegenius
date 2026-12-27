import { getTranslations } from "next-intl/server";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";

export async function generateMetadata() {
  const t = await getTranslations("ProjectMediaRights");
  return { alternates: { canonical: "https://www.cinegenius.co/bildrechte" }, title: t("pageTitle"), description: t("pageDescription") };
}
export default async function ImageRightsPage() {
  const t = await getTranslations("ProjectMediaRights");
  const original = await getTranslations("LegalAuditOriginal");
  const footer = await getTranslations("footer");
  const report = await getTranslations("PublicReport");
  return <main data-web-page="guide" className="min-h-screen pb-12">
    <PageHeader badge={t("pageTitle")} title={t("pageHeading")} description={t("pageDescription")} />
    <div className="site-container space-y-5 py-6 sm:py-9">
      <p className="max-w-3xl text-sm leading-7 text-text-secondary">{t("pageBody")}</p>
      <p className="max-w-3xl text-sm leading-7 text-text-secondary">{t("limitBody")}</p>
      <section lang="de" dir="ltr" className="max-w-3xl space-y-3 text-sm leading-7 text-text-secondary [overflow-wrap:anywhere]">
        <h2 className="font-display text-xl text-text-primary">{original("imageRightsTitle")}</h2>
        <p>{original("imageRightsBody")}</p>
        <p>{original("separateAdvertising")}</p>
      </section>
      <div className="flex flex-wrap gap-x-5 text-sm">
        <Link className="inline-flex min-h-11 min-w-11 items-center text-gold underline" href="/agb#nutzungsrechte">{footer("links_terms")}</Link>
        <Link className="inline-flex min-h-11 min-w-11 items-center text-gold underline" href="/datenschutz#rechte">{footer("links_privacy")}</Link>
        <Link className="inline-flex min-h-11 min-w-11 items-center text-gold underline" href="/melden">{report("footerLink")}</Link>
      </div>
      <section className="rounded-xl border border-border bg-bg-secondary p-5 sm:p-6"><h2 className="font-display text-xl text-text-primary">{t("reportTitle")}</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-text-secondary">{t("reportBody")}</p><a href="mailto:hello@cinegenius.co" className="mt-3 inline-flex min-h-11 items-center break-all text-sm text-gold hover:underline">{t("email")}</a></section>
    </div>
  </main>;
}
