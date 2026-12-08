import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import {requireAdminPassword} from '@/lib/admin-password-server';
import { isConfiguredAdmin } from '@/lib/admin-policy';
import { validFormDraftData } from '@/lib/form-draft';
import { db } from '@/lib/db';
import { rateLimit } from '@/lib/rateLimit';

const headers = { 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' };
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });
async function draft(request: NextRequest, write: boolean) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) { auth.headers.set('Cache-Control', headers['Cache-Control']); return auth; }
  if (request.headers.get('origin') && request.headers.get('origin') !== request.nextUrl.origin) return json({ code: 'forbidden' }, 403);
  if (Number(request.headers.get('content-length')) > 300000) return json({ code: 'invalid' }, 413);
  const body = write ? await request.json().catch(() => null) : null;
  const key = write ? body?.key : request.nextUrl.searchParams.get('key');
  const account = write ? body?.account : request.headers.get('X-Draft-Account');
  if (account !== auth.userId) return json({ code: 'account' }, 403);
  if (typeof key !== 'string' || key.length > 100 || !/^service:(global|[0-9a-f-]{36}):(vendor|listing|case|reply|chat|profile|inquiry):([0-9a-f-]{36}|new|own|team|international|admins)$/.test(key)
    || write && (!Number.isSafeInteger(body?.revision) || body.revision < 0 || body.data !== null && !validFormDraftData(body.data))) return json({ code: 'invalid' }, 400);
  // Customers keep their own inquiry draft; staff keys still require an unlock.
  const inquiry = key.split(':')[2] === 'inquiry';
  if (!inquiry) {const passwordError = await requireAdminPassword(); if (passwordError) return passwordError;}
  if (!(await rateLimit(`service-draft:${auth.userId}`, 120, 60)).allowed) return json({ code: 'rate_limit' }, 429);
  try {
    const { data, error } = await db.rpc('service_draft', {
      p_actor: auth.userId, p_admin: !inquiry && isConfiguredAdmin(auth.userId, process.env.ADMIN_USER_IDS), p_key: key,
      p_write: write, p_revision: write ? body.revision : 0, p_data: write ? body.data : null,
    }).abortSignal(AbortSignal.any([request.signal, AbortSignal.timeout(8000)]));
    if (error) return json({ code: error.code === 'PT409' ? 'conflict' : error.code === '42501' ? 'forbidden' : 'unavailable' }, error.code === 'PT409' ? 409 : error.code === '42501' ? 403 : 503);
    if (!Number.isSafeInteger(data?.revision)) return json({ code: 'unavailable' }, 503);
    return json(data);
  } catch { return json({ code: 'unavailable' }, 503); }
}
export const GET = (request: NextRequest) => draft(request, false);
export const PUT = (request: NextRequest) => draft(request, true);
