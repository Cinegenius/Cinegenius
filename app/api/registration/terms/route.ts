import { trustedMutationOrigin } from "@/lib/request-origin";
import { isValidAuthEmail } from "@/lib/auth-email";
import { isAppLocale } from "@/lib/i18n/locales";
import { REGISTRATION_TERMS_VERSION } from "@/lib/registration-terms";
import { createProviderTermsReceipt, createRegistrationTermsReceipt } from "@/lib/registration-terms-server";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
const json = (body: object, status = 200) => Response.json(body, { status, headers });

/** A bounded, stateless receipt. No account creation, email, database write or tracking. */
export async function POST(request: Request) {
  if (!trustedMutationOrigin({ requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"),
    development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL })) return json({ code: "origin" }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return json({ code: "input" }, 415);
  if (Number(request.headers.get("content-length")) > 2048) return json({ code: "input" }, 413);
  let data;
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ code: "input" }, 400);
    const chunks: Uint8Array[] = []; let size = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length;
      if (size > 2048) { await reader.cancel(); return json({ code: "input" }, 413); } chunks.push(value); }
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch { return json({ code: "input" }, 400); }
  if (!data || data.accepted !== true || data.version !== REGISTRATION_TERMS_VERSION || !isAppLocale(data.locale)) return json({ code: "input" }, 400);
  try {
    if ((data.provider === "oauth_google" || data.provider === "oauth_apple") && data.email === undefined) {
      return json({ receipt: createProviderTermsReceipt(data.provider, data.locale) });
    }
    if (data.provider !== undefined || !isValidAuthEmail(data.email)) return json({ code: "input" }, 400);
    return json({ receipt: createRegistrationTermsReceipt(data.email, data.locale) });
  }
  catch { return json({ code: "unavailable" }, 503); }
}
