import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { saveProjectDraft } from "@/lib/project-drafts-server";
import { publicProjectMedia } from "@/lib/project-media-rights";
import { getTranslations as getResponseTranslations } from "next-intl/server";

function privateNoStoreJson(body: unknown, status = 200) {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

// GET /api/projects?q=titel&limit=10&mine=true
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "20", 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 20;
  const mine = searchParams.get("mine") === "true";

  if (mine) {
    const authResult = await requireAuth();
    if (authResult instanceof NextResponse) return authResult;
    const { userId } = authResult;

    const columns = "id, title, year, type, director, poster_url, metadata, created_by";
    const [created, participated] = await Promise.all([
      db.from("projects").select(columns).eq("created_by", userId).order("created_at", { ascending: false }),
      db.from("project_credits").select(`projects!inner(${columns})`).eq("user_id", userId).order("created_at", { ascending: false }),
    ]);
    if (created.error || participated.error) return privateNoStoreJson({ error: tResponse("System.requestFailed") }, 500);
    const ownProjects = new Map<string, Record<string, unknown>>();
    for (const row of [...(created.data ?? []), ...(participated.data ?? []).flatMap(credit => Array.isArray(credit.projects) ? credit.projects : [credit.projects])]) {
      if (row && typeof row.id === "string") ownProjects.set(row.id, publicProjectMedia(row));
    }
    return privateNoStoreJson({ projects: [...ownProjects.values()] });
  }

  let query = db
    .from("projects")
    .select("id, title, year, type, director, poster_url, metadata, created_by")
    .order("year", { ascending: false })
    .limit(limit);

  if (q) {
    const term = q.slice(0, 150).replace(/[%,()"\\_*]/g, " ").trim();
    if (term) query = query.or(`title.ilike.%${term}%,metadata->project_details->>alt_title.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  return NextResponse.json({ projects: (data ?? []).map(project => publicProjectMedia(project)) }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

// POST /api/projects — create a private draft; publication is a separate action.
export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: tResponse('System.m_0e4698bf4051') }, { status: 400 });
  }
  const result = await saveProjectDraft(userId, { draftData: body, requestKey: typeof body.requestKey === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.requestKey) ? body.requestKey : undefined });
  if (result.error) return privateNoStoreJson({ error: result.error }, result.status);
  return privateNoStoreJson({ draft: result.draft, status: "draft" }, 201);
}
