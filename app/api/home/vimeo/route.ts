import { auth } from "@clerk/nextjs/server";
import { homeVimeoReels } from "@/lib/home-vimeo";

const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };

export async function GET(request: Request) {
  try {
    const { userId } = await auth();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    return Response.json(await homeVimeoReels(userId, signal), { headers });
  } catch {
    return Response.json([], { status: 503, headers });
  }
}
