import { eraseCountryAdminAccount } from "@/lib/country-admin-erasure";
import { eraseShotsForAccount } from "@/lib/shots-account";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// DELETE /api/account — delete all user data and Clerk account
export async function DELETE() {
  const authResult = await requireAuth();
  if (authResult instanceof NextResponse) return authResult;
  const { userId } = authResult;

  // Record durable Shots cleanup before removing this account's identity.
  try {
    await eraseShotsForAccount(userId);
  } catch {
    const t = await getTranslations("System");
    return NextResponse.json({ error: t("requestFailed"), code: "shots_unavailable" }, { status: 503 });
  }

  try { await eraseCountryAdminAccount(userId); }
  catch { return NextResponse.json({code:"unavailable"},{status:503}); }

  // Remove reminder payloads and bearer tokens as part of account deletion.
  const reminderCleanup = await db.from("setup_reminder_members").delete().eq("user_id", userId);
  if (reminderCleanup.error) return NextResponse.json({ code: "unavailable" }, { status: 503 });

  // Shared projects outlive their submitter. Remove only this account’s drafts,
  // participation and private responses; never other people’s credits or projects.
  await Promise.allSettled([
    db.from("project_credit_responses").delete().eq("user_id", userId),
    db.from("project_credits").delete().eq("user_id", userId),
    db.from("project_drafts").delete().eq("user_id", userId),
    db.from("profiles").delete().eq("user_id", userId),
    db.from("listings").delete().eq("user_id", userId),
    db.from("conversations").delete().or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
    db.from("messages").delete().eq("sender_id", userId),
    db.from("applications").delete().or(`applicant_id.eq.${userId},owner_id.eq.${userId}`),
    db.from("bookings").delete().eq("user_id", userId),
    db.from("reviews").delete().eq("reviewer_id", userId),
    db.from("blocks").delete().or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`),
    db.from("reports").delete().eq("reporter_id", userId),
    db.from("notifications").delete().eq("user_id", userId),
    db.from("favorites").delete().eq("user_id", userId),
    db.from("user_settings").delete().eq("user_id", userId),
  ]);

  // Delete Clerk user last (invalidates the session)
  const clerk = await clerkClient();
  await clerk.users.deleteUser(userId);

  return NextResponse.json({ success: true });
}
