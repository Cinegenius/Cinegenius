import 'server-only';
import {auth} from '@clerk/nextjs/server';
import {cookies, headers} from 'next/headers';
import {NextResponse} from 'next/server';
import {redirect} from 'next/navigation';
import {getTranslations} from 'next-intl/server';
import {adminReturnPath} from './admin-navigation';
import {adminPasswordCookie, ADMIN_PASSWORD_HEADERS} from './admin-password-policy';
import {adminPasswordTokenExpiry} from './admin-password-token';

export async function adminPasswordExpiry() {
  const session = await auth();
  return adminPasswordTokenExpiry((await cookies()).get(adminPasswordCookie())?.value, session, process.env.CLERK_SECRET_KEY);
}
export async function requireAdminPassword() {
  if (await adminPasswordExpiry()) return null;
  return NextResponse.json({code: 'admin_password_required', error: (await getTranslations('AdminAccess'))('required')}, {status: 403, headers: ADMIN_PASSWORD_HEADERS});
}
export async function requireAdminPasswordPage(fallback: string) {
  const expires = await adminPasswordExpiry();
  if (expires) return expires;
  const returnPath = adminReturnPath((await headers()).get('X-CineGenius-Return-Path')) ?? fallback;
  redirect('/access/admin?returnTo=' + encodeURIComponent(returnPath));
}
