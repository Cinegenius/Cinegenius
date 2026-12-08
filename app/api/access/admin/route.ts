import {auth, clerkClient} from '@clerk/nextjs/server';
import {NextRequest, NextResponse} from 'next/server';
import {db} from '@/lib/db';
import {rateLimit} from '@/lib/rateLimit';
import {isConfiguredAdmin} from '@/lib/admin-policy';
import {adminPasswordCookie, ADMIN_PASSWORD_HEADERS, ADMIN_PASSWORD_SECONDS} from '@/lib/admin-password-policy';
import {adminPasswordTokenExpiry, issueAdminPasswordToken} from '@/lib/admin-password-token';

const reply = (body: unknown, status = 200) => NextResponse.json(body, {status, headers: ADMIN_PASSWORD_HEADERS});
const cookieOptions = {httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/'};
async function eligible(userId: string) {
  if (isConfiguredAdmin(userId, process.env.ADMIN_USER_IDS)) return true;
  const {data, error} = await db.rpc('service_access', {p_actor: userId, p_admin: false, p_scope: null});
  if (error) throw new Error('access_unavailable');
  return data === true;
}
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session.userId || !session.sessionId) return reply({code: 'account'}, 401);
  try {
    if (!await eligible(session.userId)) return reply({code: 'denied'}, 403);
    return reply({expires: adminPasswordTokenExpiry(request.cookies.get(adminPasswordCookie())?.value, session, process.env.CLERK_SECRET_KEY)});
  } catch { return reply({code: 'unavailable'}, 503); }
}
export async function POST(request: NextRequest) {
  // This credential exchange is same-origin only, including between www and apex.
  if (request.headers.get('origin') !== request.nextUrl.origin) return reply({code: 'denied'}, 403);
  const session = await auth();
  if (!session.userId || !session.sessionId) return reply({code: 'account'}, 401);
  try {
    if (!await eligible(session.userId)) return reply({code: 'denied'}, 403);
    if (!(await rateLimit(`admin-password:${session.userId}`, 8, 15 * 60)).allowed) return reply({code: 'limit'}, 429);
    if (Number(request.headers.get('content-length')) > 8192) return reply({code: 'invalid'}, 400);
    const text = await request.text();
    if (text.length > 8192) return reply({code: 'invalid'}, 400);
    let body;
    try {body = JSON.parse(text);} catch {return reply({code: 'invalid'}, 400);}
    if (!body || typeof body !== 'object') return reply({code: 'invalid'}, 400);
    if (body.accountId !== session.userId || body.sessionId !== session.sessionId) return reply({code: 'account'}, 409);
    if (typeof body.password !== 'string' || !body.password || body.password.length > 1024) return reply({code: 'invalid'}, 400);
    const client = await clerkClient();
    const user = await client.users.getUser(session.userId);
    if (user.banned || user.locked) return reply({code: 'denied'}, 403);
    if (!user.passwordEnabled) return reply({code: 'passwordRequired'}, 409);
    // Only Clerk verifies the existing password. Never persist/log it or provider errors.
    const result = await client.users.verifyPassword({userId: session.userId, password: body.password});
    if (result.verified !== true) return reply({code: 'invalid'}, 400);
    // A grant revoked during verification cannot create a new unlock.
    if (!await eligible(session.userId)) return reply({code: 'denied'}, 403);
    const {token, expires} = issueAdminPasswordToken(session, process.env.CLERK_SECRET_KEY);
    const response = reply({expires});
    response.cookies.set(adminPasswordCookie(), token, {...cookieOptions, maxAge: ADMIN_PASSWORD_SECONDS});
    return response;
  } catch (error) {
    const codes = (error as {errors?: {code?: string}[]})?.errors?.map(e => e.code) ?? [];
    if (codes.some(c => c === 'form_password_incorrect' || c === 'verification_failed')) return reply({code: 'invalid'}, 400);
    return reply({code: 'unavailable'}, 503);
  }
}
export async function DELETE(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return reply({code: 'denied'}, 403);
  const response = reply({locked: true});
  response.cookies.set(adminPasswordCookie(), '', {...cookieOptions, maxAge: 0});
  return response;
}
