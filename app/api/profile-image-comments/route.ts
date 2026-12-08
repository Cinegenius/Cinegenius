import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { canAccessProfileComments } from "@/lib/profile-comment-access";
import { visibleLinkedProfileIds } from "@/lib/linked-profile-access";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
function validTarget(profileId: unknown, imageUrl: unknown): profileId is string {
  return typeof profileId === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(profileId)
    && typeof imageUrl === "string" && imageUrl.length > 0 && imageUrl.length <= 2048 && !/[\u0000-\u001f\u007f]/.test(imageUrl);
}
function privateAuthFailure(response: NextResponse) {
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export async function GET(req: NextRequest) {
  const caller = await requireAuth();
  if (caller instanceof NextResponse) return privateAuthFailure(caller);
  const t = await getResponseTranslations();
  const profileId = req.nextUrl.searchParams.get("profile_id");
  const imageUrl = req.nextUrl.searchParams.get("image_url");
  if (!validTarget(profileId, imageUrl)) return json({ comments: [] });
  try {
    if (!await canAccessProfileComments(profileId, imageUrl!, caller.userId)) return json({ error: t("System.m_3fbd338c1d14") }, 404);
    const result = await db.from("profile_image_comments").select("id,author_id,text,created_at")
      .eq("profile_id", profileId).eq("image_url", imageUrl).order("created_at", { ascending: true }).limit(100);
    if (result.error) return json({ error: t("System.requestFailed") }, 503);
    const rows = result.data ?? [];
    const visibleIds = await visibleLinkedProfileIds(rows.map(row => row.author_id), caller.userId);
    const profiles = visibleIds.size
      ? await db.from("profiles").select("user_id,display_name,avatar_url").in("user_id", [...visibleIds])
      : { data: [], error: null };
    if (profiles.error) return json({ error: t("System.requestFailed") }, 503);
    const byId = new Map((profiles.data ?? []).map(profile => [profile.user_id, profile]));
    return json({ comments: rows.filter(row => visibleIds.has(row.author_id)).map(row => ({
      id: row.id, author_id: row.author_id, text: row.text, created_at: row.created_at,
      author_name: byId.get(row.author_id)?.display_name ?? t("Messaging.unknown"),
      author_avatar: byId.get(row.author_id)?.avatar_url ?? null,
    })) });
  } catch {
    return json({ error: t("System.requestFailed") }, 503);
  }
}

export async function POST(req: NextRequest) {
  const caller = await requireAuth();
  if (caller instanceof NextResponse) return privateAuthFailure(caller);
  const t = await getResponseTranslations();
  const body = await req.json().catch(() => null);
  if (!validTarget(body?.profile_id, body?.image_url) || typeof body?.text !== "string" || !body.text.trim()) {
    return json({ error: t("System.m_07b82fec11ca") }, 400);
  }
  const { profile_id, image_url } = body;
  try {
    if (!await canAccessProfileComments(profile_id, image_url, caller.userId)) return json({ error: t("System.m_3fbd338c1d14") }, 404);
    const { data: inserted, error } = await db.from("profile_image_comments")
      .insert({ profile_id, image_url, author_id: caller.userId, text: body.text.trim() })
      .select("id,author_id,text,created_at").single();
    if (error || !inserted) return json({ error: t("System.requestFailed") }, 503);
    const { data: profile } = await db.from("profiles").select("display_name,avatar_url").eq("user_id", caller.userId).maybeSingle();
    return json({ comment: {
      id: inserted.id, author_id: inserted.author_id, text: inserted.text, created_at: inserted.created_at,
      author_name: profile?.display_name ?? t("Messaging.you"), author_avatar: profile?.avatar_url ?? null,
    } });
  } catch {
    return json({ error: t("System.requestFailed") }, 503);
  }
}
