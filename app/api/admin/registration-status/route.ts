import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireAdmin } from "@/lib/auth";
import { readRegistrationStatus } from "@/lib/admin-registration-status";
import { rateLimit } from "@/lib/rateLimit";

const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
};

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;
  if (!(await rateLimit(`admin-registration-status:${admin.userId}`, 4, 60)).allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
  }
  try {
    return NextResponse.json(await readRegistrationStatus(request.signal), { headers });
  } catch {
    // Provider responses may contain identifiers. Never forward or log them.
    const t = await getTranslations("AdminRegistration");
    return NextResponse.json({ error: t("unavailable") }, { status: 503, headers });
  }
}
