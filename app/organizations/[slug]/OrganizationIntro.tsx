'use client';

import {useState, type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';
import {useTranslations} from 'next-intl';

export default function OrganizationIntro({children, collapsible}: {children: ReactNode; collapsible: boolean}) {
  const [expanded, setExpanded] = useState(false);
  const t = useTranslations('Schools');
  return <>
    <p id="organization-intro" data-compact={collapsible && !expanded}
      className="whitespace-pre-line break-words text-sm leading-7 text-text-secondary sm:text-base">
      {children}
    </p>
    {collapsible && <button type="button" data-org-expand className="hidden" aria-expanded={expanded}
      aria-controls="organization-intro" onClick={() => setExpanded(!expanded)}>
      {t(expanded ? 'less' : 'more')} <ChevronDown size={16} aria-hidden className={expanded ? 'rotate-180' : ''} />
    </button>}
  </>;
}
