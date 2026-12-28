import "server-only";
import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { readRequestBody } from "@/lib/bounded-request";
import { parseProposal } from "@/lib/external-jobs";
import { trustedMutationOrigin } from "@/lib/request-origin";

export const PRIVATE = { "Cache-Control": "private, no-store" };

export function jobAgent(id: string) {
  return !!id && (process.env.JOB_PROPOSAL_AGENT_USER_IDS ?? "").split(",").some(v => id === v.trim());
}

export async function jobBody(req: Request) {
  if (!trustedMutationOrigin({ requestUrl:req.url, origin:req.headers.get("origin"), referer:req.headers.get("referer"),
    development:process.env.NODE_ENV === "development", deploymentHost:process.env.VERCEL_URL })) return null;
  return readRequestBody(req).catch(() => null);
}

export async function submitProposal(req: Request, actor: string, agent: boolean) {
  const t = await getTranslations();
  const payload = parseProposal(await jobBody(req));
  if (!payload || (agent && (!payload.trade || !payload.evidence || payload.permission === "required" ||
      Date.now() - Date.parse(payload.last_checked_at) > 86_400_000))) return NextResponse.json({ error:t("ExternalJobs.invalid") }, { status:400, headers:PRIVATE });
  const {data, error} = await db.rpc("submit_job_proposal", { p_data:payload, p_actor:actor, p_agent:agent });
  if (error?.code === "23505") return NextResponse.json({ error:t("ExternalJobs.duplicate") }, { status:409, headers:PRIVATE });
  if (error || !data) return NextResponse.json({ error:t("System.requestFailed") }, { status:503, headers:PRIVATE });
  return NextResponse.json({ id:data, status:"pending" }, { status:201, headers:PRIVATE });
}
