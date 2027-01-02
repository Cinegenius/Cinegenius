import { auth } from "@clerk/nextjs/server";
import { galleryReelPage, homeVimeoReels, latestGalleryReels } from "@/lib/home-vimeo";

const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const gallery = params.get("gallery") === "1";
  const raw = params.get("page");
  const latest = params.get("latest");
  const unavailable = raw === null && latest === null ? [] : { reels: [], next: null };
  if (latest !== null && (!gallery || params.size !== 2 || latest !== "8")) {
    return Response.json(unavailable, { status: 400, headers });
  }
  if (raw !== null && (!gallery || params.size !== 2 || !/^(0|[1-9]\d{0,14})$/.test(raw))) {
    return Response.json(unavailable, { status: 400, headers });
  }
  try {
    const { userId } = await auth();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(raw === null && latest === null ? 6500 : 12_000)]);
    if (latest !== null) {
      const reels = await latestGalleryReels(userId, signal);
      return Response.json({ reels, next: null }, { headers });
    }
    const result = raw === null
      ? await homeVimeoReels(userId, signal, gallery)
      : await galleryReelPage(userId, signal, Number(raw));
    return Response.json(result, { headers });
  } catch {
    return Response.json(unavailable, { status: 503, headers });
  }
}
