import JobDataCredit from "@/components/JobDataCredit";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { noticePage } from "@/lib/external-job-feed";
import { externalJobUrl } from "@/lib/external-jobs";

export const dynamic = "force-dynamic";

export default async function ExternalJobs({searchParams}:{searchParams:Promise<{page?:string;job?:string}>}) {
  if (process.env.EXTERNAL_JOB_NOTICES_ENABLED !== "1") notFound();
  const [t,locale,params] = await Promise.all([getTranslations(),getLocale(),searchParams]);
  const id = params.job;
  if (id !== undefined && (typeof id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) notFound();
  const page = id ? 0 : Math.max(0,Math.min(100000,Math.floor(Number(params.page)) || 0));
  const rows = await noticePage(page*20,id ? 1 : 21,id);
  const countries = new Intl.DisplayNames(locale,{type:"region"});
  return <main className="site-container pt-20 pb-8 [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border pb-2">
      <Link href="/jobs" className="inline-flex min-h-11 items-center text-gold">← {t("nav.jobs")}</Link>
      <p className="text-sm font-semibold text-text-muted">{t("ExternalJobs.desk")}</p>
    </div>
    <h1 className="my-5 font-display text-4xl">{t("ExternalJobs.notices")}</h1>
    {!rows.length && <p className="border-t border-border py-6 text-text-muted">{t("ExternalJobs.empty")}</p>}
    {rows.slice(0,20).map(item=>{
      const source=externalJobUrl(item.source_url), apply=externalJobUrl(item.apply_url);
      if (!source || !apply) return null;
      return <article key={item.id} className="space-y-2 border-t border-border py-5 [overflow-wrap:anywhere]">
        <h2 className="text-xl font-bold">{item.title}</h2>
        <p>{t("ExternalJobs.employer")} · <bdi>{item.employer}</bdi> · {item.city}, {countries.of(item.country)}</p>
        <p><strong className={item.pay==="unpaid"?"text-gold":""}>{t("ExternalJobs."+item.pay)}</strong>
          {" · "}{t("ExternalJobs.deadline")} {new Date(item.deadline).toLocaleDateString(locale,{timeZone:"UTC"})} {t("ExternalJobs.zone")}</p>
        <p className="text-sm text-text-muted">{t("ExternalJobs.attribution")}</p>
        <div className="flex flex-wrap items-center gap-x-6">
          <a className="py-3 underline" href={source.href} rel="noopener noreferrer nofollow" target="_blank">{t("OrganizationBrowser.source")} · <bdi>{source.hostname}</bdi> ↗</a>
          <a className="py-3 font-bold text-gold" href={apply.href} rel="noopener noreferrer nofollow" target="_blank">{t("ExternalJobs.apply")} · {apply.hostname} ↗</a>
        </div>
        <JobDataCredit sources={[source.href]} label={t("ExternalJobs.adapted")} provider={t("ExternalJobs.nrwProvider")} license={t("ExternalJobs.nrwLicense")} />
      </article>;
    })}
    <div className="flex gap-6 text-gold [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
      {id && <Link href="/jobs/external">{t("common.viewAll")} →</Link>}
      {page>0 && <Link href={`/jobs/external?page=${page-1}`}>{t("setup.copy99")}</Link>}
      {rows.length>20 && <Link href={`/jobs/external?page=${page+1}`}>{t("setup.copy102")}</Link>}
    </div>
  </main>;
}
