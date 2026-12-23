import { createHash } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { companyClipKey, PORTFOLIO_VIDEO_MAX_SIDE } from "@/lib/company-video";
import { db } from "@/lib/db";
import { protectedMediaUrl } from "@/lib/protected-media";
import { removeUnusedProtectedMedia, storeProtectedMedia } from "@/lib/protected-media-server";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { SCHOOL_VIDEO_BUCKET } from "@/lib/school-video";
import { normalizeShotVideo, SHOT_VIDEO_MAX_BYTES } from "@/lib/shots-video";
import { buildStoragePath, validateUpload } from "@/lib/uploadGuard";

const headers = {
  "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store", "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
};
const reject = (status: number) => new Response(null, { status, headers });

export async function POST(request: Request) {
  const actor = await getCurrentUser();
  if (!actor) return reject(401);
  const expectedAccount = request.headers.get("X-Profile-Account");
  if (expectedAccount !== null && expectedAccount !== actor.userId) return reject(409);
  if (!trustedMutationOrigin({ requestUrl: request.url, origin: request.headers.get("origin"),
    referer: request.headers.get("referer"), development: process.env.NODE_ENV === "development" })) return reject(403);
  if (!(await rateLimit("company-clips:" + actor.userId, 12, 60)).allowed) return reject(429);
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1 || length > SHOT_VIDEO_MAX_BYTES + 16384) return reject(413);
  const form = await request.formData().catch(() => null);
  const video = form?.get("video"), poster = form?.get("poster");
  const scope = form?.get("scope") ?? "company";
  if (!form || (scope !== "company" && scope !== "profile") || [...form.keys()].length !== (form.has("scope") ? 3 : 2) ||
      !(video instanceof File) || !(poster instanceof File) ||
      video.type !== "video/mp4" || video.size + poster.size > SHOT_VIDEO_MAX_BYTES) return reject(400);
  let bytes: Uint8Array;
  try { bytes = normalizeShotVideo(new Uint8Array(await video.arrayBuffer()), PORTFOLIO_VIDEO_MAX_SIDE); }
  catch { return reject(400); }
  const image = await validateUpload(poster, { maxBytes: SHOT_VIDEO_MAX_BYTES });
  if ("error" in image || image.mime !== "image/webp") return reject(400);
  const path = buildStoragePath(actor.userId, image.ext);
  const key = companyClipKey(protectedMediaUrl(path));
  if (!key) return reject(400);
  // The private clip bucket and its owner/uuid key pattern are already covered
  // by account erasure, including interrupted uploads without a poster.
  const bucket = db.storage.from(SCHOOL_VIDEO_BUCKET);
  const result = await bucket.upload(key, bytes, { contentType: "video/mp4", upsert: false, cacheControl: "0" });
  if (result.error) return reject(503);
  try {
    const url = await storeProtectedMedia(actor.userId, path, image.buffer, image.mime);
    const saved = await db.from("media_assets")
      .update({ portfolio_clip_scope: scope, portfolio_clip_bytes: bytes.byteLength,
        portfolio_clip_sha256: createHash("sha256").update(bytes).digest("hex") })
      .eq("storage_path", path).eq("owner_user_id", actor.userId).is("source_type", null)
      .is("portfolio_clip_bytes", null).select("storage_path").single();
    if (saved.error || saved.data?.storage_path !== path) throw new Error("portfolio_clip_registration");
    return Response.json({ url }, { headers });
  } catch {
    await Promise.allSettled([bucket.remove([key]), removeUnusedProtectedMedia(actor.userId, path)]);
    return reject(503);
  }
}

function byteRange(value: string, size: number) {
  const parts = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!parts || (!parts[1] && !parts[2])) return null;
  const first = Number(parts[1]), last = Number(parts[2]);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return null;
  const start = parts[1] ? first : Math.max(0, size - last);
  const end = parts[1] && parts[2] ? Math.min(size - 1, last) : size - 1;
  return start > end ? null : { start, end };
}

async function readClip(request: Request, head: boolean) {
  const params = new URL(request.url).searchParams;
  const poster = params.get("poster") ?? "";
  const key = companyClipKey(poster);
  if (!key || params.getAll("poster").length !== 1) return reject(404);
  const actor = await getCurrentUser();
  const readSize = async () => {
    const { data, error } = await db.rpc("readable_portfolio_clip", { p_poster: poster, p_viewer: actor?.userId ?? null });
    return !error && Number.isSafeInteger(data) && data >= 128 && data <= SHOT_VIDEO_MAX_BYTES ? Number(data) : null;
  };
  const size = await readSize();
  if (!size) return reject(404);
  const range = head ? null : request.headers.get("range");
  const span = range === null ? { start: 0, end: size - 1 } : byteRange(range, size);
  const output = new Headers({ ...headers, "Content-Type": "video/mp4", "Accept-Ranges": "bytes" });
  if (!span) {
    output.set("Content-Range", "bytes */" + size);
    return new Response(null, { status: 416, headers: output });
  }
  const length = span.end - span.start + 1;
  output.set("Content-Length", String(length));
  if (head) return new Response(null, { headers: output });
  const bucket = db.storage.from(SCHOOL_VIDEO_BUCKET);
  if (range !== null) {
    // Safari frequently probes just two bytes before starting playback.
    const portion = span.start + "-" + span.end;
    bucket.setHeader("Range", "bytes=" + portion);
    output.set("Content-Range", "bytes " + portion + "/" + size);
  }
  const file = await bucket.download(key, {}, { cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (file.error || !file.data || (file.data.size !== length && file.data.size !== size)) return reject(404);
  const bytes = file.data.size === length ? file.data : file.data.slice(span.start, span.end + 1);
  if (request.signal.aborted || await readSize() !== size) return reject(404);
  return new Response(bytes, { status: range === null ? 200 : 206, headers: output });
}

export async function GET(request: Request) { return readClip(request, false); }
export async function HEAD(request: Request) { return readClip(request, true); }
