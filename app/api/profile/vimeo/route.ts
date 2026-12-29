import { auth } from "@clerk/nextjs/server";
import { profileVimeoPreviews } from "@/lib/profile-vimeo";

const headers = {
  "Cache-Control": "private, no-store",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
};

export async function GET(request: Request) {
  const params = [...new URL(request.url).searchParams];
  const [kind, id] = params[0] ?? [];
  if (params.length !== 1 || (kind !== "profile" && kind !== "company") ||
      !(kind === "profile" ? /^[A-Za-z0-9_-]{1,128}$/ : /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i).test(id)) {
    return Response.json({ videos: [] }, { status: 400, headers });
  }
  try {
    const { userId } = await auth();
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    const videos = await profileVimeoPreviews(kind, id, userId, signal);
    return Response.json({ videos }, { headers });
  } catch {
    return Response.json({ videos: [] }, { status: 503, headers });
  }
}
