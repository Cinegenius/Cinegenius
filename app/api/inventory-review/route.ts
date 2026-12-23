import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { fundusKind } from "@/lib/fundus";
import { ALL_VALUES } from "@/lib/marketplaceCategories";
import { rateLimit } from "@/lib/rateLimit";

// Shared with publicFundus. Never accept section membership or a list of
// entries to keep from a caller. Both are resolved again at confirmation.
const kinds = Object.fromEntries(ALL_VALUES.flatMap(value => {
  const kind = fundusKind(value);
  if (!kind) return [];
  const alias = value.normalize("NFKC").trim().toLocaleLowerCase("de");
  return [[value, kind], [alias, kind]];
}));
const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const companyId = new RegExp("^" + uuid + "$");
const entryId = new RegExp("^(catalog|listing|personal):" + uuid + "$");
const maxBytes = 512 * 1024;

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const params = new URL(request.url).searchParams;
  const company = params.get("company");
  const personal = params.get("personal");
  if (params.size > 1 || (params.size === 1 && !companyId.test(company ?? "") && personal !== "1")) {
    return reply({ code: "invalid" }, 400);
  }
  const detail = params.size === 1;
  try {
    if (detail && !(await rateLimit("inventory-detail:" + auth.userId, 60, 60)).allowed) {
      return reply({ code: "limit" }, 429);
    }
    const { data, error } = await db.rpc("inventory_review_read", {
      p_actor: auth.userId, p_company: company, p_detail: detail, p_kinds: company ? {} : kinds,
    });
    if (error) return reply({ code: "failed" }, 503);
    if (detail && !data?.review) return reply({ code: "unavailable" }, 404);
    if (!detail && !Array.isArray(data?.scopes)) return reply({ code: "failed" }, 503);
    return reply(detail ? { account: auth.userId, review: data.review } : { account: auth.userId, scopes: data.scopes });
  } catch { return reply({ code: "failed" }, 503); }
}

async function readConfirmation(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let size = 0, text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      size += value.length;
      if (size > maxBytes) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const body = await readConfirmation(request).catch(() => null);
  if (!body || body.account !== auth.userId) return reply({ code: "conflict" }, 403);
  const { companyId: company, version, remove } = body;
  if ((company !== null && (typeof company !== "string" || !companyId.test(company))) ||
      typeof version !== "string" || !/^[0-9a-f]{32}$/.test(version) ||
      !Array.isArray(remove) || !remove.every(id => typeof id === "string" && entryId.test(id)) ||
      new Set(remove).size !== remove.length) return reply({ code: "invalid" }, 400);
  try {
    if (!(await rateLimit("inventory-review:" + auth.userId, 20, 60)).allowed) return reply({ code: "limit" }, 429);
    const { data, error } = await db.rpc("inventory_review_confirm", {
      p_actor: auth.userId, p_company: company, p_version: version, p_remove: remove, p_kinds: company ? {} : kinds,
    });
    if (error?.code === "PT409") return reply({ code: "conflict" }, 409);
    if (error || data?.ok !== true || data.removed !== remove.length || !data.confirmedAt || !data.dueAt) {
      return reply({ code: "failed" }, 503);
    }
    if (data.removed) {
      try {
        revalidateTag("listings", { expire: 0 });
        revalidateTag("profiles", { expire: 0 });
        revalidatePath("/props");
        if (company) revalidatePath("/companies", "layout");
      } catch { console.error("[inventory-review] refresh unavailable after withdrawal"); }
    }
    return reply({ ok: true, confirmedAt: data.confirmedAt, dueAt: data.dueAt, removed: data.removed });
  } catch { return reply({ code: "failed" }, 503); }
}
