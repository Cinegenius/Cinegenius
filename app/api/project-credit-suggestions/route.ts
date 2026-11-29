import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export async function GET() {
  const actor = await requireAuth();
  if (actor instanceof NextResponse) { actor.headers.set("Cache-Control", "private, no-store"); return actor; }
  const t = await getTranslations("ProjectCreditConsent");
  if (!(await rateLimit(`credit-suggestions:${actor.userId}`, 30, 60)).allowed) return json({ error: t("error") }, 429);
  // The database derives the name from this authenticated account; no search name is accepted.
  const { data, error } = await db.rpc("project_credit_suggestions", { p_actor: actor.userId });
  if (error) return json({ error: t("error") }, 503);
  return json({ suggestions: data ?? [] });
}

export async function POST(req: NextRequest) {
  const actor = await requireAuth();
  if (actor instanceof NextResponse) { actor.headers.set("Cache-Control", "private, no-store"); return actor; }
  const t = await getTranslations("ProjectCreditConsent");
  if (!trustedMutationOrigin({ requestUrl: req.url, origin: req.headers.get("origin"), referer: req.headers.get("referer"), development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL })) return json({ error: t("error") }, 403);
  if (!(await rateLimit(`credit-consent:${actor.userId}`, 20, 60)).allowed) return json({ error: t("error") }, 429);
  const raw = await req.text();
  if (raw.length > 4096) return json({ error: t("error") }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: t("error") }, 400); }
  if (!body || !uuid(body.credit_id) || !uuid(body.project_id) || !["accepted", "declined"].includes(body.response)
    || typeof body.own_name !== "string" || body.own_name.length > 200 || typeof body.role !== "string" || body.role.length > 500
    || !(body.project_revision === null || (typeof body.project_revision === "string" && Number.isFinite(Date.parse(body.project_revision))))) return json({ error: t("error") }, 400);
  const { data, error } = await db.rpc("respond_project_credit", { p_actor: actor.userId, p_credit: body.credit_id,
    p_response: body.response, p_name: body.own_name, p_role: body.role, p_project: body.project_id, p_revision: body.project_revision });
  if (error || typeof data !== "string") return json({ error: t(error?.code === "PT409" ? "changed" : "error") }, error?.code === "PT409" ? 409 : error?.code === "PT404" ? 404 : 503);
  if (body.response === "accepted") {
    revalidatePath(`/projects/${data}`);
    revalidatePath(`/profile/${actor.userId}`);
    revalidateTag("projects", { expire: 0 });
    revalidateTag("profiles", { expire: 0 });
  }
  return json({ projectId: data, response: body.response });
}
