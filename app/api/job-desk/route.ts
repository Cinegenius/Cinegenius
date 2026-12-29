import { db } from "@/lib/db";
import { publishRequest } from "@/lib/job-desk-publisher";

export const maxDuration=45;
export function POST(req:Request) {
  return publishRequest(req,{
    async managed(nrw) {
      const {data,error}=await db.from("job_proposals").select("source_key")
        .eq("created_by",nrw?"service:job-search-nrw":"service:job-search-se").eq("status","approved").eq("revision",2)
        .not("auto_until","is",null).order("id").limit(501);
      if (error || !data || data.length>500) throw Error("managed_unavailable");
      return data.map(row=>row.source_key);
    },
    async sync(id,proposal,until) {
      const {data,error}=await db.rpc(id.startsWith("nrw:")?"sync_nrw_notice":"sync_jobsearch_notice",{p_key:id,p_data:proposal,p_until:until});
      if (error || typeof data!=="string") throw Error("sync_failed");
      return data;
    }
  },process.env);
}
