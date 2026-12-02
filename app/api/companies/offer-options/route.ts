import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { editableCompanyIdsForUser } from "@/lib/listing-access";

/** Minimal, account-scoped choices. This is not the owner's company editor. */
export async function GET() {
  const auth = await requireAuth();
  const headers = { "Cache-Control": "private, no-store, max-age=0" };
  if (auth instanceof NextResponse) {
    auth.headers.set("Cache-Control", headers["Cache-Control"]);
    return auth;
  }
  try {
    const ids = await editableCompanyIdsForUser(auth.userId);
    if (!ids.length) return NextResponse.json({ data: [] }, { headers });
    const { data, error } = await db.from("companies").select("id,name").in("id", ids).order("name");
    if (error) throw error;
    return NextResponse.json({ data: data ?? [] }, { headers });
  } catch {
    const t = await getTranslations("CompanyOffers");
    return NextResponse.json({ error: t("error") }, { status: 503, headers });
  }
}
