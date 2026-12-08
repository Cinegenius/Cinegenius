import {requireAdminPasswordPage} from '@/lib/admin-password-server';
import AdminPasswordBoundary from '@/components/admin/AdminPasswordBoundary';
import AdminSectionLayout from '@/components/admin/AdminSectionLayout';

export default async function ServicesLayout({ children }: { children: React.ReactNode }) {
  const expires = await requireAdminPasswordPage("/services");
  return <AdminPasswordBoundary initialExpires={expires}><AdminSectionLayout>{children}</AdminSectionLayout></AdminPasswordBoundary>;
}
