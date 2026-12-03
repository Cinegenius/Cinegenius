import { serviceConversationNames } from "@/lib/managed-services-server";
import { SUPPORT_ACTOR_ID, SUPPORT_NAME } from "@/lib/support-identity";
import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/requireAdmin";
import { resolveAdminSupportTarget, SupportTargetError, type AdminSupportTargetType } from "@/lib/admin-support";
import { sendNewMessageEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";
import { getTranslations } from "next-intl/server";
import { SETUP_TEMPLATE_KEY, setupSupportTemplate } from "@/lib/support-setup-template";
import { adminSupportParticipants } from "@/lib/admin-support-participants";
import { STARTED_OFFER_TEMPLATE_KEY, startedOfferTemplate } from "@/lib/support-started-offer-template";
import { getTranslations as getResponseTranslations } from "next-intl/server";

const PAGE_SIZE = 30;

export async function GET(request: NextRequest) {
  const tResponse = await getResponseTranslations();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const page = Math.max(1, Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1);
  const { data, error, count } = await db.from("conversations")
    .select("id, support_user_id, member_support_contact, support_target_type, support_target_id, support_target_label, support_edit_url, created_by, created_at, updated_at, messages(id, sender_id, content, created_at)", { count: "exact" })
    .eq("kind", "support").order("updated_at", { ascending: false })
    .order("created_at", { ascending: false, referencedTable: "messages" })
    .limit(1, { referencedTable: "messages" })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) return NextResponse.json({ error: tResponse('System.m_5cd067189f0d') }, { status: 503 });
  const rows = data ?? [];
  const serviceNames = await serviceConversationNames(rows.map(row=>row.id));
  const userIds = [...new Set(rows.map((row) => row.support_user_id).filter((id): id is string => Boolean(id)))];
  const [{ data: profiles, error: profileError }, { data: unread, error: unreadError }] = await Promise.all([
    userIds.length
      ? db.from("profiles").select("user_id, display_name, slug, avatar_url").in("user_id", userIds)
      : Promise.resolve({ data: [], error: null }),
    db.rpc("unread_message_counts", { p_user_id: SUPPORT_ACTOR_ID }),
  ]);
  if (profileError || unreadError) return NextResponse.json({ error: tResponse('System.m_3fad376bd8ef') }, { status: 500 });
  let profileMap;
  try { profileMap = await adminSupportParticipants(userIds, profiles ?? []); }
  catch { return NextResponse.json({ error: tResponse('System.m_3fad376bd8ef') }, { status: 503 }); }
  const profileIds = new Set((profiles ?? []).map(profile => profile.user_id));
  const unreadMap = new Map<string, number>((unread ?? []).map((row: { conversation_id: string; unread_count: number }) => [row.conversation_id, Number(row.unread_count)]));
  return NextResponse.json({
    threads: rows.map((thread) => {
      const user = profileMap.get(thread.support_user_id ?? "");
      const latest = thread.messages?.[0] ?? null;
      return {
        id: thread.id, targetType: thread.support_target_type, targetId: thread.support_target_id,
        targetLabel: thread.support_target_label, editUrl: thread.support_edit_url,
        userId: thread.support_user_id, userName: user?.display_name ?? "Mitglied", memberInitiated: thread.member_support_contact === true,
        userProfileUrl: user && profileIds.has(user.user_id) ? "/profile/" + encodeURIComponent(user.slug || user.user_id) : null,
        userAvatarUrl: user?.avatar_url ?? null, createdAt: thread.created_at, updatedAt: thread.updated_at,
        unreadCount: unreadMap.get(thread.id) ?? 0,
        latest: latest ? {
          id: latest.id, content: latest.content, createdAt: latest.created_at,
          senderName: latest.sender_id === SUPPORT_ACTOR_ID ? (serviceNames.get(thread.id) ?? SUPPORT_NAME) : (user?.display_name ?? "Mitglied"),
          fromSupport: latest.sender_id === SUPPORT_ACTOR_ID,
        } : null,
      };
    }),
    total: count ?? 0, page, pageSize: PAGE_SIZE,
    unreadCount: [...unreadMap.values()].reduce((sum, value) => sum + value, 0),
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

export async function POST(request: NextRequest) {
  const tResponse = await getResponseTranslations();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const { allowed } = await rateLimit("admin-support-send:" + admin.userId, 30, 60);
  if (!allowed) return NextResponse.json({ error: tResponse('System.m_cd1c186115c3') }, { status: 429 });
  const body = await request.json().catch(() => null);
  const type = body?.targetType;
  const id = typeof body?.targetId === "string" ? body.targetId : "";
  const templateKey = typeof body?.templateKey === "string" ? body.templateKey : "";
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const idempotencyKey = typeof body?.idempotencyKey === "string" ? body.idempotencyKey : "";
  if (!["profile", "company", "listing", "started_offer"].includes(type) || !id || id.length > 160 || !content || content.length > 5000 || !/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
    return NextResponse.json({ error: tResponse('System.m_d18b2c288ec2') }, { status: 400 });
  }
  const { data: savedTemplate, error: templateError } = await db.from("support_message_templates")
    .select("template_key, body, enabled").eq("template_key", templateKey).maybeSingle();
  if (templateError) return NextResponse.json({ error: tResponse('System.m_6a6d03717659') }, { status: 503 });
  const template = savedTemplate ?? (templateKey === SETUP_TEMPLATE_KEY ? setupSupportTemplate(await getTranslations({ locale: "en", namespace: "AdminAccounts" }))
    : templateKey === STARTED_OFFER_TEMPLATE_KEY ? startedOfferTemplate(await getTranslations({ locale: "en", namespace: "AdminStartedOffers" })) : null);
  if (!template?.enabled) return NextResponse.json({ error: tResponse('System.m_6ca43ca7ff72') }, { status: 400 });
  if (/\{\{[^}]+\}\}/.test(content)) return NextResponse.json({ error: tResponse('System.m_7a1d20a89ba5') }, { status: 400 });

  let target;
  try {
    target = await resolveAdminSupportTarget(type as AdminSupportTargetType, id, admin.userId);
  } catch (error) {
    return NextResponse.json({ error: error instanceof SupportTargetError ? error.message : tResponse("ServerCopy.s_b85590688b34") }, { status: error instanceof SupportTargetError ? error.status : 500 });
  }
  if (templateKey === STARTED_OFFER_TEMPLATE_KEY && !target.startedOffer) {
    return NextResponse.json({ error: (await getTranslations("AdminStartedOffers"))("unavailable") }, { status: 409 });
  }
  if (templateKey === SETUP_TEMPLATE_KEY && !target.setupIncomplete) {
    const t = await getTranslations("AdminAccounts");
    return NextResponse.json({ error: t("setupAlreadyComplete") }, { status: 409 });
  }
  if (template.body.includes("{{fehlendeAngaben}}") && !target.missingFields.length) {
    return NextResponse.json({ error: tResponse('System.m_8347e71a0f57') }, { status: 400 });
  }
  const expectedEditUrl = new URL(target.editUrl, request.nextUrl.origin).toString();
  if (template.body.includes("{{Bearbeitungslink}}") && !content.includes(expectedEditUrl)) {
    return NextResponse.json({ error: tResponse('System.m_d9171818a396') }, { status: 400 });
  }

  const { data, error } = await db.rpc("create_support_conversation", {
    p_admin_user_id: admin.userId, p_recipient_user_id: target.recipientUserId,
    p_target_type: target.targetType, p_target_id: target.targetId, p_target_label: target.targetLabel,
    p_edit_url: target.editUrl, p_content: content, p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("[admin support] conversation persistence failed");
    return NextResponse.json({ error: tResponse('System.m_ef269828a1cc') }, { status: 503 });
  }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.conversation_id || !result?.message_id) {
    return NextResponse.json({ error: tResponse('System.m_95c7c83e2bbe') }, { status: 503 });
  }
  if (result.created) {
    try {
      const { data: settings } = await db.from("user_settings").select("email_new_message")
        .eq("user_id", target.recipientUserId).maybeSingle();
      if (settings?.email_new_message !== false) {
        const client = await clerkClient();
        const member = await client.users.getUser(target.recipientUserId);
        const email = member.emailAddresses[0]?.emailAddress;
        if (email) await sendNewMessageEmail(email, SUPPORT_NAME, content, result.conversation_id, "en");
      }
    } catch { /* in-app message remains the durable source; email is optional */ }
  }
  return NextResponse.json({ success: true, duplicate: !result.created, conversationId: result.conversation_id });
}

