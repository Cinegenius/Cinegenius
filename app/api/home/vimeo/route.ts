import { auth } from "@clerk/nextjs/server";
import { homeVimeoReels } from "@/lib/home-vimeo";

const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const { userId } = await auth();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    return Response.json(await homeVimeoReels(userId, signal, new URL(request.url).searchParams.get("gallery") === "1"), { headers });
  } catch {
    return Response.json([], { status: 503, headers });
  }
}
