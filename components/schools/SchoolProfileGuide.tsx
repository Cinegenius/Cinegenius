import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {GraduationCap} from 'lucide-react';

/** Shared explanation: one school profile is discoverable through two directories. */
export default function SchoolProfileGuide({compact = false, initiallyOpen = false, showStartAction = false}: {compact?: boolean; initiallyOpen?: boolean; showStartAction?: boolean}) {
  const t = useTranslations('SchoolProfileGuide');
  const schools = useTranslations('Schools');
  const content = <div className="space-y-4 text-sm leading-6 text-text-secondary">
    <p>{t('visibility')}</p>
    <ul className="space-y-3">
      {(['presentation', 'posts', 'website'] as const).map(item => <li key={item}>
        <p className="font-semibold text-text-primary">{t(`${item}Title`)}</p>
        <p>{t(item)}</p>
      </li>)}
    </ul>
    <p>{t('account')}</p>
    <p className="text-text-muted">{t('path')}</p>
    {showStartAction && <Link href="/schools/manage" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2 font-semibold text-gold">{schools('create')} →</Link>}
  </div>;
  const surface = 'min-w-0 rounded-xl border border-border bg-bg-secondary p-4 sm:p-5';
  return compact ? <details open={initiallyOpen} className={surface}>
    <summary className="min-h-11 cursor-pointer break-words py-2 text-sm font-semibold text-gold">{t('signupTitle')}</summary>
    <div className="mt-3">{content}</div>
  </details> : <aside aria-label={t('title')} className={surface}>
    <h2 className="mb-3 flex items-start gap-2 text-base font-semibold text-text-primary"><GraduationCap size={20} aria-hidden className="mt-0.5 shrink-0 text-gold"/>{t('title')}</h2>
    {content}
  </aside>;
}
