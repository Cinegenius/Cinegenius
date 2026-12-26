import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { parseRegistrationDays, registrationDays } from "@/lib/registration-daily";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
};

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  if (!(await rateLimit(`admin-registration-daily:${admin.userId}`, 20, 60)).allowed) {
    return new Response(null, { status: 429, headers });
  }
  try {
    const checkedAt = Date.now();
    const days = registrationDays(new Date(checkedAt));
    const { data, error } = await db.from("registration_daily_counts")
      .select("day,started,input,requested,verified,completed").in("day", days)
      .abortSignal(AbortSignal.any([request.signal, AbortSignal.timeout(8_000)]));
    if (error) throw new Error("registration_daily_failed");
    return NextResponse.json({ checkedAt, rows: parseRegistrationDays(data, days) }, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
