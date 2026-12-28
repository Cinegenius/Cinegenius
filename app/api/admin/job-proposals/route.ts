import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth";
import { jobAgent, jobBody, PRIVATE, submitProposal } from "@/lib/external-jobs-server";
import { parseDecision } from "@/lib/external-jobs";
import { startAdminAudit, finishAdminAudit } from "@/lib/admin-audit";
import { db } from "@/lib/db";

async function reviewer() {
  const actor = await requireAdmin();
  if (actor instanceof NextResponse) return actor;
  if (jobAgent(actor.userId)) return new NextResponse(null,{status:403});
  return actor;
}

export async function GET(req: NextRequest) {
  const admin = await reviewer();
  if (admin instanceof NextResponse) return admin;
  const t = await getTranslations();
  const page = Math.max(0, Math.min(100000, Math.floor(Number(req.nextUrl.searchParams.get("page"))) || 0));
  const size = 20;
  let query = db.from("job_proposals").select(
    "id,title,employer,country,city,source_url,source_key,apply_url,permission,evidence,pay,deadline,last_checked_at,created_by,created_by_agent,agent_source,trade,language,review_note,status,revision,job_proposal_log(status,actor,reason,happened_at,revision)",
    {count:"exact"});
  if (req.nextUrl.searchParams.get("pending") === "1") {
    query = query.eq("status","pending").gte("deadline",new Date().toISOString().slice(0,10));
  }
  const {data,count,error} = await query.order("created_at",{ascending:false}).order("id").range(page*size,(page+1)*size-1);
  if (error) return NextResponse.json({error:t("System.requestFailed")},{status:503,headers:PRIVATE});
  return NextResponse.json({ proposals:data, more:(page+1)*size < (count ?? 0), actor:admin.userId },{headers:PRIVATE});
}

export async function POST(req: Request) {
  const admin = await reviewer();
  if (admin instanceof NextResponse) return admin;
  return submitProposal(req, admin.userId, false);
}

export async function PATCH(req: Request) {
  const admin = await reviewer();
  if (admin instanceof NextResponse) return admin;
  const t = await getTranslations();
  const decision = parseDecision(await jobBody(req));
  if (!decision) return NextResponse.json({error:t("ExternalJobs.invalid")},{status:400,headers:PRIVATE});
  const {action,id,revision,reason,evidence} = decision;
  const audit = await startAdminAudit({actorUserId:admin.userId,action:"external_job_"+action,entityType:"job_proposal",
    entityId:id,reason,metadata:{revision}});
  const unavailable = () => NextResponse.json({error:t("System.requestFailed")},{status:503,headers:PRIVATE});
  if (!audit) return unavailable();
  const {data,error} = await db.rpc("review_job_proposal",{
    p_id:id,p_actor:admin.userId,p_action:action,p_revision:revision,p_reason:reason,p_evidence:evidence,
  });
  const ok = !error && data === true;
  const recorded = await finishAdminAudit(audit,ok ? "succeeded" : "failed");
  if (error || !recorded) return unavailable();
  if (!ok) return NextResponse.json({error:t("ExternalJobs.conflict")},{status:409,headers:PRIVATE});
  return NextResponse.json({ok:true},{headers:PRIVATE});
}
