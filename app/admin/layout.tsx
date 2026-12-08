import { redirect } from "next/navigation";
import { isAdminSession } from "@/lib/requireAdmin";
import { getTranslations as getMetadataTranslations } from "next-intl/server";
import {requireAdminPasswordPage} from '@/lib/admin-password-server';
import AdminPasswordBoundary from '@/components/admin/AdminPasswordBoundary';
import AdminSectionLayout from '@/components/admin/AdminSectionLayout';

export async function generateMetadata(): Promise<import("next").Metadata> {
  const tMetadata = await getMetadataTranslations("Metadata");
  return {
  title: tMetadata('m_c1c224b03cd9'),
  robots: { index: false, follow: false },
};
}

/**
 * Server-side layout guard for all /admin pages.
 * The middleware.ts already blocks non-admins before this runs,
 * but this acts as a defence-in-depth second layer.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const expires = await requireAdminPasswordPage("/admin");
  const admin = await isAdminSession();
  if (!admin) redirect("/");
  return <AdminPasswordBoundary initialExpires={expires}><AdminSectionLayout global>{children}</AdminSectionLayout></AdminPasswordBoundary>;
}
