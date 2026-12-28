import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { jobAgent, submitProposal } from "@/lib/external-jobs-server";

// A dedicated, explicitly provisioned Clerk account can submit only. No queue reads or decisions.
export async function POST(req: Request) {
  const actor = await requireAuth();
  if (actor instanceof NextResponse) return actor;
  if (!jobAgent(actor.userId)) return new NextResponse(null, {status:403});
  return submitProposal(req, actor.userId, true);
}
