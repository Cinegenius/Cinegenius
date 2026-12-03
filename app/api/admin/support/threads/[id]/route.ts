import { serviceConversationName } from "@/lib/managed-services-server";
import {attachMessageFiles} from "@/lib/message-attachment-server";
import { SUPPORT_ACTOR_ID, SUPPORT_AVATAR_URL } from "@/lib/support-identity";
import { NextRequest, NextResponse } from "next/server";
import { clerkClient } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/requireAdmin";
import { sendNewMessageEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rateLimit";
import { adminSupportParticipants } from "@/lib/admin-support-participants";
import { getTranslations as getResponseTranslations } from "next-intl/server";


export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tResponse = await getResponseTranslations();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const { id } = await params;
  const { data: thread, error } = await db.from("conversations")
    .select("id, support_user_id, member_support_contact, support_target_type, support_target_id, support_target_label, support_edit_url, created_at, updated_at")
    .eq("id", id).eq("kind", "support").maybeSingle();
  if (error) return NextResponse.json({ error: tResponse('System.m_046a38993569') }, { status: 500 });
  if (!thread) return NextResponse.json({ error: tResponse('System.m_0eaf1e833b5a') }, { status: 404 });
  const officialName = await serviceConversationName(id);
  const before = request.nextUrl.searchParams.get("before");
  const beforeId = request.nextUrl.searchParams.get("before_id");
  if ((before || beforeId) && (!before || !beforeId || Number.isNaN(Date.parse(before)) || !/^[0-9a-f-]{36}$/i.test(beforeId))) {
    return NextResponse.json({ error: tResponse('System.m_b9644bfee79d') }, { status: 400 });
  }
  let query = db.from("messages").select("id, sender_id, content, created_at").eq("conversation_id", id);
  if (before && beforeId) query = query.or(`created_at.lt.${before},and(created_at.eq.${before},id.lt.${beforeId})`);
  const [{ data: profile, error: profileError }, { data: rawMessages, error: messagesError }] = await Promise.all([
    db.from("profiles").select("user_id, display_name, slug, avatar_url").eq("user_id", thread.support_user_id).maybeSingle(),
    query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(201),
  ]);
  if (profileError || messagesError) return NextResponse.json({ error: tResponse('System.m_ece7dc87613b') }, { status: 500 });
  let participant = profile;
  if (!participant) {
    try { participant = (await adminSupportParticipants([thread.support_user_id], [])).get(thread.support_user_id) ?? null; }
    catch { return NextResponse.json({ error: tResponse('System.m_ece7dc87613b') }, { status: 503 }); }
  }
  const hasOlder = (rawMessages?.length ?? 0) > 200;
  let messages;try{messages=await attachMessageFiles((rawMessages ?? []).slice(0, 200).reverse());}catch{return NextResponse.json({error:tResponse("Messaging.attachmentLoadError")},{status:503});}
  const messageIds = (messages ?? []).map((message) => message.id);
  const { data: receipts, error: receiptsError } = messageIds.length
    ? await db.from("message_reads").select("message_id, read_at").eq("user_id", SUPPORT_ACTOR_ID).in("message_id", messageIds)
    : { data: [], error: null };
  if (receiptsError) return NextResponse.json({ error: tResponse('System.m_9ca5cc3fc595') }, { status: 500 });
  const receiptMap = new Map((receipts ?? []).map((receipt) => [receipt.message_id, receipt.read_at]));
  return NextResponse.json({
    hasOlder,
    nextCursor: hasOlder && messages.length ? { before: messages[0].created_at, before_id: messages[0].id } : null,
    thread: {
      id: thread.id, targetType: thread.support_target_type, targetId: thread.support_target_id,
      targetLabel: thread.support_target_label, editUrl: thread.support_edit_url,
      userId: thread.support_user_id, userName: participant?.display_name ?? "Mitglied", memberInitiated: thread.member_support_contact === true,
      userProfileUrl: profile?.slug || profile?.user_id ? "/profile/" + encodeURIComponent(profile.slug || profile.user_id) : null,
      userAvatarUrl: profile?.avatar_url ?? null, createdAt: thread.created_at,
    },
    messages: (messages ?? []).map((message) => ({
      id: message.id, content: message.content, createdAt: message.created_at, attachments:message.attachments,
      senderName: message.sender_id === SUPPORT_ACTOR_ID ? officialName : (participant?.display_name ?? "Mitglied"),
      senderAvatarUrl: message.sender_id === SUPPORT_ACTOR_ID ? SUPPORT_AVATAR_URL : profile?.avatar_url ?? null,
      fromSupport: message.sender_id === SUPPORT_ACTOR_ID,
      readAt: message.sender_id === SUPPORT_ACTOR_ID ? null : receiptMap.get(message.id) ?? null,
    })),
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tResponse = await getResponseTranslations();
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  const { allowed } = await rateLimit("admin-support-reply:" + admin.userId, 30, 60);
  if (!allowed) return NextResponse.json({ error: tResponse('System.m_43c23b0f3421') }, { status: 429 });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const idempotencyKey = typeof body?.idempotencyKey === "string" ? body.idempotencyKey : "";
  if (!content || content.length > 5000 || !/^[0-9a-f-]{36}$/i.test(idempotencyKey)) {
    return NextResponse.json({ error: tResponse('System.m_6c73017a4059') }, { status: 400 });
  }
  const { data: thread, error: threadError } = await db.from("conversations")
    .select("id, support_user_id").eq("id", id).eq("kind", "support").maybeSingle();
  if (threadError) return NextResponse.json({ error: tResponse('System.m_c85ebb0aa9a2') }, { status: 500 });
  if (!thread?.support_user_id) return NextResponse.json({ error: tResponse('System.m_0eaf1e833b5a') }, { status: 404 });

  const { data, error } = await db.rpc("send_support_message", {
    p_conversation_id: id, p_admin_user_id: admin.userId, p_content: content, p_idempotency_key: idempotencyKey,
  });
  if (error) {
    console.error("[admin support] reply persistence failed");
    return NextResponse.json({ error: tResponse('System.m_4843a832e8db') }, { status: 503 });
  }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.message_id) return NextResponse.json({ error: tResponse('System.m_ed5aa68825d9') }, { status: 503 });
  if (result.created) {
    try {
      const { data: settings } = await db.from("user_settings").select("email_new_message")
        .eq("user_id", thread.support_user_id).maybeSingle();
      if (settings?.email_new_message !== false) {
        const client = await clerkClient();
        const member = await client.users.getUser(thread.support_user_id);
        const email = member.emailAddresses[0]?.emailAddress;
        if (email) await sendNewMessageEmail(email, await serviceConversationName(id), content, id, "en");
      }
    } catch { /* stored in-app response remains authoritative */ }
  }
  return NextResponse.json({ success: true, duplicate: !result.created, messageId: result.message_id });
}

