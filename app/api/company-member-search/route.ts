import { peopleSearchInput } from "@/lib/people-search-input";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getCompanyAccess } from "@/lib/company-access";
import { canCompanyRole } from "@/lib/company-roles";
import { rateLimit } from "@/lib/rateLimit";
import { getTranslations as getResponseTranslations } from "next-intl/server";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
async function search(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const caller = await requireAuth();
  if (caller instanceof NextResponse) return caller;
  const input = await peopleSearchInput(req, true);
  if (!input) return json({ error: tResponse('System.m_2b12c5519a91') }, 400);
  const { companyId } = input;
  const access = await getCompanyAccess(companyId, caller.userId);
  if (!access || !canCompanyRole(access.role, "manage_team")) return json({ error: tResponse('System.m_85582421f779') }, 403);
  const { allowed } = await rateLimit(`company-search:${caller.userId}`, 60, 60);
  if (!allowed) return json({ error: tResponse('System.m_bac60adc89bd') }, 429);
  const q = input.q.replace(/[^\p{L}\p{N}\s'’.-]/gu, " ").trim().slice(0, 80);
  if (q.length < 2) return json({ data: [] });
  const { data, error } = await db.rpc("search_company_candidates", { p_actor: caller.userId, p_company: companyId, p_query: q });
  if (error) return json({ error: tResponse('System.m_2b12c5519a91') }, 500);
  return json({ data: data ?? [] });
}

export { search as GET, search as POST };
