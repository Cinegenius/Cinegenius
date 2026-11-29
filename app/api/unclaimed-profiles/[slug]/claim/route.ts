import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";

// A known name/slug and a session do not prove identity. The old automatic
// migration stays closed until verified, explicit acceptance is implemented.
// This endpoint does not read, reassign or delete any original record.
export async function POST() {
  const t = await getTranslations();
  return NextResponse.json({ error: t("System.m_621ca4c037d3") }, {
    status: 404, headers: { "Cache-Control": "private, no-store" },
  });
}
