import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { externalJobUrl, type JobNotice } from "@/lib/external-jobs";

export const dynamic = "force-dynamic";

export default async function ExternalJobs({searchParams}:{searchParams:Promise<{page?:string}>}) {
  if (process.env.EXTERNAL_JOB_NOTICES_ENABLED !== "1") notFound();
  const [t,locale,params] = await Promise.all([getTranslations(),getLocale(),searchParams]);
  const page = Math.max(0,Math.min(100000,Math.floor(Number(params.page)) || 0));
  const {data,error} = await db.from("external_job_notices")
    .select("id,title,employer,city,country,pay,source_url,apply_url,deadline")
    .order("deadline").order("id").range(page*20,page*20+20);
  if (error) throw new Error("external_jobs_read_failed");
  const countries = new Intl.DisplayNames(locale,{type:"region"});
  const rows: JobNotice[] = data ?? [];
  return <main className="site-container py-8">
    <Link href="/jobs" className="text-gold">← {t("nav.jobs")}</Link>
    <h1 className="my-5 font-display text-4xl">{t("ExternalJobs.notices")}</h1>
    {!rows.length && <p>{t("ExternalJobs.empty")}</p>}
    {rows.slice(0,20).map(item=>{
      const source=externalJobUrl(item.source_url), apply=externalJobUrl(item.apply_url);
      if (!source || !apply) return null;
      return <article key={item.id} className="space-y-2 border-t border-border py-5 [overflow-wrap:anywhere]">
        <h2 className="text-xl font-bold">{item.title}</h2>
        <p>{item.employer} · {item.city}, {countries.of(item.country)}</p>
        <p><strong className={item.pay==="unpaid"?"text-gold":""}>{t("ExternalJobs."+item.pay)}</strong>
          {" · "}{t("ExternalJobs.deadline")} {new Date(item.deadline).toLocaleDateString(locale,{timeZone:"UTC"})} {t("ExternalJobs.zone")}</p>
        <div className="flex flex-wrap items-center gap-x-6">
          <a className="py-3 underline" href={source.href} rel="noopener noreferrer nofollow" target="_blank">{t("OrganizationBrowser.source")} ↗</a>
          <a className="py-3 font-bold text-gold" href={apply.href} rel="noopener noreferrer nofollow" target="_blank">{t("ExternalJobs.apply")} · {apply.hostname} ↗</a>
        </div>
      </article>;
    })}
    <div className="flex gap-6 text-gold">
      {page>0 && <Link href={`/jobs/external?page=${page-1}`}>{t("setup.copy99")}</Link>}
      {rows.length>20 && <Link href={`/jobs/external?page=${page+1}`}>{t("setup.copy102")}</Link>}
    </div>
  </main>;
}
