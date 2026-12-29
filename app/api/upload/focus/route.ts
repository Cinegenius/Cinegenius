import { validFocusPdf } from "@/lib/focus-pdf";
import { getCurrentUser } from "@/lib/auth";
import { GenieError, readBoundedBytes, readRequestBody } from "@/lib/bounded-request";
import { PORTFOLIO_VIDEO_MAX_SIDE } from "@/lib/company-video";
import { removeUnusedFocusUpload, storeFocusUpload } from "@/lib/focus-upload-server";
import { PROFILE_MEDIA_SOURCE_MIME_TYPES } from "@/lib/profile-media";
import { rateLimit } from "@/lib/rateLimit";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { normalizeShotVideo, SHOT_VIDEO_MAX_BYTES } from "@/lib/shots-video";
import { MAX_UPLOAD_BYTES, validateUpload } from "@/lib/uploadGuard";

const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
const reject = (status: number) => new Response(null, {status, headers});

async function actor(request: Request) {
  if (!trustedMutationOrigin({
    requestUrl: request.url, origin: request.headers.get("origin"), referer: request.headers.get("referer"),
    development: process.env.NODE_ENV === "development", deploymentHost: process.env.VERCEL_URL,
  })) return reject(403);
  const user = await getCurrentUser();
  if (!user) return reject(401);
  if (request.headers.get("X-Focus-Account") !== user.userId) return reject(409);
  if (!(await rateLimit("focus:upload:" + user.userId, 24, 60)).allowed) return reject(429);
  return user.userId;
}

export async function POST(request: Request) {
  try {
    const owner = await actor(request);
    if (owner instanceof Response) return owner;
    const type = request.headers.get("content-type") ?? "";
    if (!/^multipart\/form-data\s*;/i.test(type)) return reject(400);
    const body = await readBoundedBytes(request, MAX_UPLOAD_BYTES + 16384, new GenieError("invalid_request", 413));
    const form = await new Response(body, {headers:{"Content-Type":type}}).formData().catch(() => null);
    const file = form?.get("file");
    if (!form || [...form.keys()].length !== 1 || !(file instanceof File) || !file.size) return reject(400);
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      if (file.size > MAX_UPLOAD_BYTES) return reject(413);
      if (!/\.pdf$/i.test(file.name) || !["", "application/pdf", "application/octet-stream"].includes(file.type)) return reject(415);
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!await validFocusPdf(bytes)) return reject(415);
      const url = await storeFocusUpload(owner, bytes, "application/pdf");
      return Response.json({url}, {headers});
    }
    if (file.type === "video/mp4") {
      if (file.size > SHOT_VIDEO_MAX_BYTES) return reject(413);
      let bytes: Uint8Array;
      try { bytes = normalizeShotVideo(new Uint8Array(await file.arrayBuffer()), PORTFOLIO_VIDEO_MAX_SIDE); }
      catch { return reject(415); }
      const url = await storeFocusUpload(owner, bytes, "video/mp4");
      return Response.json({url}, {headers});
    }
    const image = await validateUpload(file, { allowedMimeTypes: PROFILE_MEDIA_SOURCE_MIME_TYPES });
    if ("error" in image) return reject(image.status);
    if (image.mime !== "image/webp") return reject(415);
    const url = await storeFocusUpload(owner, new Uint8Array(image.buffer), "image/webp");
    return Response.json({url}, {headers});
  } catch (error) {
    return reject(error instanceof GenieError ? error.status : 503);
  }
}

export async function DELETE(request: Request) {
  try {
    const owner = await actor(request);
    if (owner instanceof Response) return owner;
    const body = await readRequestBody(request);
    if (!body || typeof body !== "object" || !("url" in body) || typeof body.url !== "string" ||
        Object.keys(body).length !== 1) return reject(400);
    if (!await removeUnusedFocusUpload(owner, body.url)) return reject(409);
    return new Response(null, {status:204, headers});
  } catch (error) {
    return reject(error instanceof GenieError ? error.status : 503);
  }
}
