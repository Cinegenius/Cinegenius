import {requireAdminPasswordPage} from '@/lib/admin-password-server';
import AdminPasswordBoundary from '@/components/admin/AdminPasswordBoundary';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser, isAdminSession } from '@/lib/auth';
import AdminSectionLayout from '@/components/admin/AdminSectionLayout';
import FeedbackCoordination from '@/components/FeedbackCoordination';
export const dynamic = 'force-dynamic';
export const metadata = { robots: {index:false,follow:false} };
export default async function FeedbackCoordinationPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in?redirect_url=%2Fmitgestalten%2Fkoordination');
  const expires = await requireAdminPasswordPage("/mitgestalten/koordination");
  if (!await isAdminSession()) redirect('/mitgestalten');
  const t = await getTranslations('Feedback');
  return <AdminPasswordBoundary initialExpires={expires}><AdminSectionLayout global><main className="site-container pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6">
    <header className="mb-6"><h1 className="font-display text-3xl text-text-primary">{t('overview')}</h1><p className="mt-2 max-w-3xl text-sm text-text-secondary">{t('inviteHint')}</p></header>
    <div className="py-6"><FeedbackCoordination accountId={user.userId} key={user.userId} /></div>
  </main></AdminSectionLayout></AdminPasswordBoundary>;
}
