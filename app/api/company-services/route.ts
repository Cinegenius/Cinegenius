import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasCompanyCapability } from "@/lib/company-access";
import { NextRequest, NextResponse } from "next/server";
import { getTranslations as getResponseTranslations } from "next-intl/server";
import { refreshPublicServices, serviceEditor, serviceFailure, serviceReply, serviceUuid } from "./write";

const columns = "id,company_id,type,title,description,use_cases,price_on_request,price_note,order,marketplace_visible";

export async function GET(req: NextRequest) {
  const tResponse = await getResponseTranslations();
  const companyId = req.nextUrl.searchParams.get("company_id");
  if (!serviceUuid(companyId)) return serviceReply({ error: tResponse('System.m_71d566d71666') }, 400);
  const caller = await getCurrentUser();
  if (!caller || !(await hasCompanyCapability(companyId, caller.userId, "read"))) {
    return serviceReply({ error: tResponse('System.m_df847a54c928') }, 403);
  }

  const { data, error } = await db.from("company_services").select(columns)
    .eq("company_id", companyId).order("order", { ascending: true });

  if (error || !Array.isArray(data)) return serviceReply({ error: tResponse('System.requestFailed') }, 500);
  return serviceReply({ data });
}

// Keep PATCH partial, including the distinction between an omitted selection and false.
function serviceFields(body: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  for (const key of ["type", "title"]) {
    if (!(key in body)) continue;
    const value = body[key];
    if (typeof value !== "string" || !value.trim()) return null;
    fields[key] = value.trim();
  }
  for (const key of ["description", "price_note"]) {
    if (!(key in body)) continue;
    const value = body[key];
    if (value !== null && typeof value !== "string") return null;
    fields[key] = value?.trim() || null;
  }
  for (const key of ["price_on_request", "marketplace_visible"]) {
    if (!(key in body)) continue;
    if (typeof body[key] !== "boolean") return null;
    fields[key] = body[key];
  }
  if ("use_cases" in body) {
    if (!Array.isArray(body.use_cases) || !body.use_cases.every(item => typeof item === "string")) return null;
    fields.use_cases = body.use_cases;
  }
  return fields;
}

async function save(req: NextRequest, create: boolean) {
  const editor = await serviceEditor(req);
  if (editor instanceof NextResponse) return editor;
  const { company } = editor;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return serviceReply({ success: false }, 400);
  if ((create || "company_id" in body) && (!serviceUuid(body.company_id) || body.company_id.toLowerCase() !== company)) {
    return serviceReply({ success: false }, 403);
  }

  const fields = serviceFields(body);
  if (!fields) return serviceReply({ success: false }, 400);
  if (create) {
    if (!fields.type || !fields.title) return serviceReply({ success: false }, 400);
    const { data, error } = await db.from("company_services").insert({
      company_id: company, order: 0, use_cases: [], price_on_request: true, marketplace_visible: false, ...fields,
    }).select(columns).single();
    if (error || !data || !serviceUuid(data.id) || data.company_id !== company) return serviceFailure(error);
    refreshPublicServices();
    return serviceReply({ data });
  }

  if (!serviceUuid(body.id)) return serviceReply({ success: false }, 400);
  if (Number.isInteger(body.order)) fields.order = body.order;
  if (!Object.keys(fields).length) return serviceReply({ success: false }, 400);
  // Scope the mutation itself. No lookup by an untrusted service ID from another company.
  const id = body.id.toLowerCase();
  const { data, error } = await db.from("company_services").update(fields)
    .eq("company_id", company).eq("id", id).select(columns).maybeSingle();
  if (error) return serviceFailure(error);
  if (!data) return serviceReply({ success: false }, 404);
  if (data.company_id !== company || data.id !== id) return serviceFailure();
  refreshPublicServices();
  return serviceReply({ data });
}

export function POST(req: NextRequest) { return save(req, true); }
export function PATCH(req: NextRequest) { return save(req, false); }

export async function DELETE(req: NextRequest) {
  const editor = await serviceEditor(req);
  if (editor instanceof NextResponse) return editor;
  const id = req.nextUrl.searchParams.get("id")?.toLowerCase();
  if (!serviceUuid(id)) return serviceReply({ success: false }, 400);
  const { data, error } = await db.from("company_services").delete()
    .eq("company_id", editor.company).eq("id", id).select("id").maybeSingle();
  if (error) return serviceFailure(error);
  if (!data) return serviceReply({ success: false }, 404);
  if (data.id !== id) return serviceFailure();
  refreshPublicServices();
  return serviceReply({ success: true });
}
