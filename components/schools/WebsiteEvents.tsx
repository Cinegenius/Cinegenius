'use client';
import {useTranslations} from 'next-intl';
import {CalendarDays,ExternalLink} from 'lucide-react';
import type {WebsiteEvent} from '@/lib/website-sync/source';
export default function WebsiteEvents({events}:{events:WebsiteEvent[]}) {
 const t=useTranslations('WebsiteSync');
 return events.length?<div className="grid min-w-0 gap-3 sm:grid-cols-2">{events.map(event=><article key={event.id} className="browse-card min-w-0 p-4">
  <div className="flex items-start gap-3"><CalendarDays size={20} className="mt-1 shrink-0 text-gold"/><h3 className="min-w-0 break-words font-semibold text-text-primary">{event.title}</h3></div>
  {event.cancelled&&<p className="mt-2 text-sm text-red-400">{t('cancelled')}</p>}
  {event.date&&<p className="mt-3 whitespace-pre-line break-words text-sm text-gold">{event.date}</p>}
  {event.location&&<p className="mt-2 break-words text-sm text-text-secondary">{event.location}</p>}
  {event.text&&<details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-sm text-text-secondary">{t('details')}</summary><p className="whitespace-pre-line break-words text-sm leading-6 text-text-secondary">{event.text}</p></details>}
  <a href={event.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-gold">{t('open')}<ExternalLink size={16}/></a>
 </article>)}</div>:<p className="text-sm text-text-muted">{t('empty')}</p>;
}
