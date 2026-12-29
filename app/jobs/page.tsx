import {nrwRules,nrwSource} from "@/lib/job-desk-nrw";
import { publicMapPoint } from "@/lib/places/public-map-point";
import { externalFeed } from "@/lib/external-job-feed";
import type { JobNotice } from "@/lib/external-jobs";
import { jobId, rules as editorialJobs } from "@/lib/job-desk-source";
import { FILM_DEPARTMENTS } from "@/lib/filmRoles";
import { jobRecord } from "@/lib/job-metadata";
import { placeReadFields } from "@/lib/places/catalog";
import { db } from "@/lib/db";
import Link from "next/link";
import JobsContent from "./JobsContent";
import DirectoryPage from "@/components/DirectoryPage";
import { getLocale } from "next-intl/server";
import { getTranslations as getMetadataTranslations } from "next-intl/server";

export const revalidate = 60;

export async function generateMetadata(): Promise<import("next").Metadata> {
  const tMetadata = await getMetadataTranslations("Metadata");
  return {
  alternates: { canonical: "https://www.cinegenius.co/jobs" },
  title: tMetadata('m_ee4fa112a614'),
  description: tMetadata('m_ac9c7a10f5b9'),
  keywords: [tMetadata('m_debd69fc6894'), tMetadata('m_db89b62c8660'), tMetadata('m_bd64ac3f5b34'), tMetadata('m_7b16cc55476e'), tMetadata('m_74ea5275bc3d'), tMetadata('m_c9940d827d94')],
  openGraph: {
    title: tMetadata('m_9139157fc1c9'),
    description: tMetadata('m_2f826b1246f3'),
  },
};
}

// Reuse the reviewed editorial mapping only for an exact public match. Never
// read proposal fields or infer an occupation from a word in the job title.
function noticeCategory(notice: JobNotice) {
  if (notice.country==="DE" && notice.source_url.startsWith(nrwSource) && /^[0-9a-f-]{36}$/.test(notice.source_url.slice(nrwSource.length))) {
    const rule=nrwRules.find(r=>r.employer===notice.employer && r.title===notice.title && r.city===notice.city);
    return FILM_DEPARTMENTS.find(row=>row.id===rule?.trade)?.label;
  }
  const source = "https://arbetsformedlingen.se/platsbanken/annonser/";
  if (notice.country !== "SE" || !notice.source_url.startsWith(source) ||
      !jobId.test(notice.source_url.slice(source.length))) return;
  const matches = editorialJobs.filter(rule => rule.title === notice.title &&
    rule.employer === notice.employer && rule.city === notice.city);
  if (matches.length !== 1) return;
  return FILM_DEPARTMENTS.find(row => row.id === matches[0].trade)?.label;
}

export default async function JobsPage() {
  const notices = externalFeed("jobs");
  const locale = await getLocale();
  const serverJobs = [];
  // Read complete bounded pages before applying client filters or geographic ordering.
  for (let offset = 0; ; offset += 250) {
    const { data, error } = await db.from("privacy_visible_listings")
      .select("place_country_code,place_region_id,place_city_id,place_city_name,place_region_name,place_status,id,title,category,city,price,description,created_at,price_currency:metadata->>price_currency,job:metadata->job,job_expiry:metadata->job_expiry")
      .eq("published", true).eq("type", "job").order("created_at", { ascending: false }).order("id")
      .range(offset, offset + 249);
    if (error) throw new Error("jobs_read_failed");
    serverJobs.push(...(data ?? []).map(row => ({ ...jobRecord(row), ...publicMapPoint(row), ...placeReadFields(row.city ?? "", row, locale) })));
    if (!data || data.length < 250) break;
  }

  const countries = new Intl.DisplayNames(locale, {type:"region"});
  for (const notice of await notices) {
    const place = placeReadFields(`${notice.city}, ${notice.country}`, undefined, locale);
    serverJobs.push({
      id: `external-${notice.id}`, title: notice.title, company: notice.employer, category: noticeCategory(notice),
      location: `${notice.city}, ${countries.of(notice.country)}`,
      ...place, ...publicMapPoint({...place,city:notice.city}),
      payType: notice.pay === "paid" ? "Paid" : "", external: notice,
    });
  }
  const external = process.env.EXTERNAL_JOB_NOTICES_ENABLED === "1";
  return <DirectoryPage area="jobs" publicIndex>
    <JobsContent serverJobs={serverJobs}>
      {external && <div className="site-container">
        <Link className="inline-flex min-h-11 items-center font-semibold text-gold" href="/jobs/external">{(await getMetadataTranslations("ExternalJobs"))("notices")} →</Link>
      </div>}
    </JobsContent>
  </DirectoryPage>;
}
