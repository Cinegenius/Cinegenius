import "server-only";
import {db} from "@/lib/db";
import {externalJobUrl, type JobNotice} from "@/lib/external-jobs";

// The same publication, expiry and withdrawal rules apply on all three surfaces.
// Keep the projection explicit. No agent identity, evidence or notes go to clients.
export async function noticePage(offset: number, count: number, id?: string): Promise<JobNotice[]> {
  if (process.env.EXTERNAL_JOB_NOTICES_ENABLED !== "1") return [];
  let query = db.from("external_job_notices")
    .select("id,title,employer,city,country,pay,source_url,apply_url,deadline");
  if (id) query = query.eq("id", id);
  const {data,error} = await query.order("deadline").order("id").range(offset,offset+count-1);
  if (error) throw new Error("external_jobs_read_failed");
  return data ?? [];
}

export async function externalFeed(surface: "home" | "jobs") {
  const notices: JobNotice[] = [];
  const size = surface === "home" ? 5 : 250;
  try {
    for (let start=0; ; start+=size) {
      const rows = await noticePage(start,size);
      for (const row of rows) {
        const source=externalJobUrl(row.source_url), apply=externalJobUrl(row.apply_url);
        if (source && apply) notices.push({...row,source_url:source.href,apply_url:apply.href});
      }
      if (surface === "home" || rows.length<size) return notices;
    }
  } catch {
    // A failing optional feed must never take the member listings offline.
    console.error("[external-jobs] Public notices unavailable");
    return [];
  }
}
