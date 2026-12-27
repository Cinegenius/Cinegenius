import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { GenieError } from "@/lib/genie-error";

export { GenieError };
export const JSON_BODY_MAX_BYTES = 40 * 1024;

/** Bound actual streamed bytes, including requests without Content-Length. */
export async function readBoundedBytes(source: Request | Response, maxBytes: number, error: GenieError): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(source.headers.get("content-length")) > maxBytes || !source.body) throw error;
  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw error;
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function readBoundedJson(source: Request | Response, maxBytes: number, error: GenieError): Promise<unknown> {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await readBoundedBytes(source, maxBytes, error)));
}

export async function readRequestBody(request: Request): Promise<unknown> {
  if (!request.body || !/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) throw new GenieError("invalid_request", 400);
  try { return await readBoundedJson(request, JSON_BODY_MAX_BYTES, new GenieError("invalid_request", 413)); }
  catch (error) {
    if (error instanceof GenieError) throw error;
    throw new GenieError("invalid_request", 400);
  }
}

export function trustedClientIp(request: Request): string {
  // Vercel supplies these headers at its edge. Other runtimes share a safe
  // fallback bucket instead of trusting arbitrary client forwarding headers.
  if (process.env.VERCEL !== "1") return "untrusted-runtime";
  const forwarded = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for");
  const candidate = forwarded?.trim() ?? "";
  return candidate.length <= 45 && isIP(candidate) ? candidate : "unknown";
}

/** Anonymous catalogue reads have their own durable bucket and never spend AI quota.
 * Missing configuration shares one conservative bucket; client IDs cannot split it.
 */
export function publicSearchGuestRateKey(request: Request): string {
  const key = process.env.SEARCH_RATE_LIMIT_SECRET?.trim() || process.env.CLERK_SECRET_KEY?.trim();
  const digest = key ? createHmac("sha256", key).update(`smart:guest:${trustedClientIp(request)}`).digest("hex") : "shared";
  return `unified-search:guest:${digest}`;
}
