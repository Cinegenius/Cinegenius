'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { useFormNavigation } from '@/contexts/FormDraftContext';
import { adminReviewBack } from '@/lib/admin-navigation';

export default function AdminBackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const { userId } = useAuth();
  const router = useRouter();
  const { leave } = useFormNavigation();
  return <Link href={href} prefetch={false} data-context-back className={className} onClick={event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    leave(() => {
      const target = adminReviewBack(window.history.state, window.location.pathname, userId, !href.startsWith('/admin'));
      if (target.back) router.back(); else router.push(href);
    });
  }}>{children}</Link>;
}
