import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { AdminNewsError, createAdminNews, readAdminNews, updateAdminNews } from '@/lib/admin-news';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' };

function authFailure(response: NextResponse) {
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
  return response;
}
function failure(error: unknown, fallback: string) {
  return NextResponse.json({ error: error instanceof AdminNewsError ? error.code : fallback }, {
    status: error instanceof AdminNewsError ? error.status : 503, headers,
  });
}

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return authFailure(admin);
  try { return NextResponse.json(await readAdminNews(new URL(request.url).searchParams, admin.userId), { headers }); }
  catch (error) { return failure(error, 'load'); }
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return authFailure(admin);
  try {
    return NextResponse.json(await createAdminNews(admin.userId, await request.json().catch(() => null)), { status: 201, headers });
  } catch (error) { return failure(error, 'save'); }
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return authFailure(admin);
  try {
    return NextResponse.json(await updateAdminNews(admin.userId, await request.json().catch(() => null)), { headers });
  } catch (error) { return failure(error, 'save'); }
}
