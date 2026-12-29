import { getCurrentUser } from "@/lib/auth";
import { cachedCommunityPreview, resizeCommunityPreview } from "@/lib/community-preview-server";
import { parseFocusUpload } from "@/lib/focus-media";
import { readableFocusUpload } from "@/lib/focus-upload-server";
import { clipResponse } from "@/lib/school-video";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store", "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
};
const reject = (status: number) => new Response(null, {status, headers});
type Context = {params: Promise<{owner:string; file:string}>};

export async function GET(request: Request, {params}: Context) {
  try {
    const {owner, file} = await params;
    const reference = "/api/media/focus/" + owner + "/" + file;
    const parsed = parseFocusUpload(reference);
    const url = new URL(request.url);
    const size = url.searchParams.get("size");
    if (!parsed || url.pathname !== reference || url.searchParams.size !== (size ? 1 : 0) ||
        (size !== null && (parsed.mime !== "image/webp" || (size !== "thumbnail" && size !== "detail"))))
      return reject(404);
    const viewer = (await getCurrentUser())?.userId ?? null;
    // No object or cached preview may be read before the current permission check.
    const asset = await readableFocusUpload(reference, viewer);
    if (!asset) return reject(404);
    const bytes = size
      ? await cachedCommunityPreview("focus:" + asset.path + ":" + size, async () =>
        resizeCommunityPreview(await asset.read(), size))
      : await asset.read();
    if (request.signal.aborted || (await readableFocusUpload(reference, viewer))?.path !== asset.path) return reject(404);
    if (asset.mime === "application/pdf") return new Response(new Uint8Array(bytes), {headers:{
      ...headers, "Content-Type":asset.mime, "Content-Disposition":'attachment; filename="Spotlight.pdf"',
      "X-Robots-Tag":"noindex, nofollow, noarchive",
    }});
    if (asset.mime === "video/mp4") return clipResponse(bytes, request.headers.get("range"));
    return new Response(new Uint8Array(bytes), {headers:{ ...headers, "Content-Type":"image/webp" }});
  } catch {
    return reject(503);
  }
}
