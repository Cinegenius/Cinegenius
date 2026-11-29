import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";

const privateHeaders = { "Cache-Control": "private, no-store", "Vary": "Cookie, Authorization" };
const privateFields = "id, name, slug, primary_role, avatar_url, bio";

// POST — find-or-create unclaimed profile by name
export async function POST(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  const { allowed } = await rateLimit(`unclaimed:${userId}`, 20, 60);
  if (!allowed) return NextResponse.json({ error: tResponse('System.m_81fb442ffb75') }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: tResponse('System.m_0e4698bf4051') }, { status: 400 });

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
  if (!name) return NextResponse.json({ error: tResponse('System.m_b1f003b1a6b6') }, { status: 400 });

  // Reuse only this account’s private note, never somebody else’s namesake.
  const { data: existing, error: lookupError } = await db
    .from("unclaimed_profiles")
    .select(privateFields)
    .eq("created_by", userId)
    .ilike("name", name.replace(/[\\%_]/g, "\\$&"))
    .is("claimed_by", null)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503, headers: privateHeaders });
  if (existing) return NextResponse.json({ profile: existing, created: false }, { headers: privateHeaders });

  // Opaque private ID: no globally searchable name or cross-account collision lookup.
  const slug = `project-credit-${randomUUID()}`;

  const { data: profile, error } = await db
    .from("unclaimed_profiles")
    .insert({
      name,
      slug,
      primary_role: typeof body.primary_role === "string" ? body.primary_role.trim().slice(0, 100) || null : null,
      created_by: userId,
    })
    .select(privateFields)
    .single();

  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  return NextResponse.json({ profile, created: true }, { status: 201, headers: privateHeaders });
}

// GET — search only the current account’s private entries.
export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if (q.length < 2) return NextResponse.json({ profiles: [] }, { headers: privateHeaders });

  const { data, error } = await db
    .from("unclaimed_profiles")
    .select(privateFields)
    .eq("created_by", userId)
    .ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`)
    .is("claimed_by", null)
    .limit(10);

  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  return NextResponse.json({ profiles: data ?? [] }, { headers: privateHeaders });
}
