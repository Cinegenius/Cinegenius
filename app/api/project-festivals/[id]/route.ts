import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";

// DELETE /api/project-festivals/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const tResponse = await getResponseTranslations();
  const authResult = await requireAdmin();
  if (authResult instanceof NextResponse) return authResult;

  const { id } = await params;

  // Check the entry exists after verifying administrative rights.
  const { data: entry } = await db
    .from("project_festivals")
    .select("id")
    .eq("id", id)
    .single();

  if (!entry) {
    return NextResponse.json({ error: tResponse('System.m_df847a54c928') }, { status: 403 });
  }

  const { error } = await db
    .from("project_festivals")
    .delete()
    .eq("id", id);

  if (error) return NextResponse.json({ error: tResponse('System.requestFailed') }, { status: 500 });
  return NextResponse.json({ success: true });
}
