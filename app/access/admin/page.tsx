import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import {adminReturnPath} from '@/lib/admin-navigation';
import {adminPasswordExpiry} from '@/lib/admin-password-server';
import AdminPasswordForm from '@/components/admin/AdminPasswordForm';

export const metadata = {robots: {index: false, follow: false}};
export default async function AdminAccessPage({searchParams}: {searchParams: Promise<{returnTo?: string}>}) {
  const returnTo = adminReturnPath((await searchParams).returnTo) ?? '/services';
  const {userId} = await auth();
  if (!userId) redirect('/sign-in?redirect_url=' + encodeURIComponent('/access/admin?returnTo=' + encodeURIComponent(returnTo)));
  if (await adminPasswordExpiry()) redirect(returnTo);
  return <main className="site-container pb-28 pt-24"><AdminPasswordForm returnTo={returnTo}/></main>;
}
