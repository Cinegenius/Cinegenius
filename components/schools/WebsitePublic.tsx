import {getTranslations} from 'next-intl/server';
import {publicWebsiteEvents} from '@/lib/website-sync/server';
import {publicCompanyWebsiteEvents} from '@/lib/website-sync/company';
import WebsiteEvents from './WebsiteEvents';
export default async function WebsitePublic({organizationId,companyId}:({organizationId:string;companyId?:never}|{companyId:string;organizationId?:never})) {
 const t=await getTranslations('WebsiteSync');
 let data:Awaited<ReturnType<typeof publicWebsiteEvents>>=null,failed=false;
 try {data=await (companyId?publicCompanyWebsiteEvents(companyId):publicWebsiteEvents(organizationId!));}catch{failed=true;}
 if(failed)return <p role="status" className="my-4 text-sm text-text-muted">{t('problem')}</p>;
 if(!data)return null;
  return <section className="my-6 min-w-0" aria-label={t('events')}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl text-text-primary">{t('events')}</h2><a className="inline-flex min-h-11 items-center text-sm text-gold" href={data.sourceUrl} target="_blank" rel="noopener noreferrer">{t('source')}</a></div><WebsiteEvents events={data.events}/></section>;
}
