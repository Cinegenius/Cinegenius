import { publicProjectCredits } from "@/lib/project-media-rights";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;
  const { slug } = await params;

  const { data: profile, error: profileError } = await db
    .from("unclaimed_profiles")
    .select("id, name, slug, primary_role, avatar_url, bio")
    .eq("created_by", userId)
    .is("claimed_by", null)
    .eq("slug", slug)
    .maybeSingle();

  if (profileError) return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503 });
  if (!profile) return NextResponse.json({ error: tResponse('System.m_621ca4c037d3') }, { status: 404 });

  const { data: credits, error: creditsError } = await db
    .from("project_credits")
    .select("id, role, created_at, projects!inner(id, title, year, type, director, poster_url, metadata, created_by)")
    .eq("unclaimed_profile_id", profile.id)
    .eq("projects.created_by", userId)
    .order("created_at", { ascending: false });

  if (creditsError) return NextResponse.json({ error: tResponse("System.requestFailed") }, { status: 503 });
  return NextResponse.json({ profile, credits: publicProjectCredits(credits ?? []) }, { headers: { "Cache-Control": "private, no-store", "Vary": "Cookie, Authorization" } });
}
