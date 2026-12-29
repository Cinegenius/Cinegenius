import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { hasCompanyCapability } from "@/lib/company-access";

export const serviceUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);

export function serviceReply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

// The headers bind a form to the account and company that opened it.
// Only the session and current company permissions can authorize a write.
export async function serviceEditor(req: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const company = req.headers.get("x-company-id")?.toLowerCase();
  if (!serviceUuid(company) || req.headers.get("x-account-id") !== auth.userId
    || !await hasCompanyCapability(company, auth.userId, "edit_offers")) {
    return serviceReply({ count: 0 }, 403);
  }
  return { company, userId: auth.userId };
}

export function serviceFailure(error?: { code?: string; message?: string } | null) {
  if (error?.code === "PT422") {
    if (error.message === "catalog_marketplace_limit") return serviceReply({ code: "marketplace_limit" }, 422);
    if (error.message === "marketplace_place") return serviceReply({ code: "marketplace_place" }, 422);
  }
  return serviceReply({ count: 0 }, error?.code === "23505" ? 409 : error?.code === "42501" ? 403 : 503);
}

export function refreshPublicServices() {
  // A failed cache refresh must not prompt a second submission after a committed write.
  try {
    revalidatePath("/props");
    revalidatePath("/marketplace");
    revalidatePath("/companies", "layout");
  } catch { /* Normal revalidation still applies. */ }
}
