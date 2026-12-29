import { readRequestBody } from "@/lib/bounded-request";

/** Web forms send text in a bounded body. Older clients may still use GET. */
export async function peopleSearchInput(request: Request, company = false) {
  if (request.method === "GET") {
    const params = new URL(request.url).searchParams;
    return { q: params.get("q") ?? "", companyId: params.get("company_id") ?? "" };
  }
  const input = await readRequestBody(request).catch(() => null);
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const fields = input as Record<string, unknown>;
  if (typeof fields.q !== "string" || Object.keys(fields).some(key => key !== "q" && (!company || key !== "company_id"))) return null;
  if (company && typeof fields.company_id !== "string") return null;
  return { q: fields.q, companyId: typeof fields.company_id === "string" ? fields.company_id : "" };
}
