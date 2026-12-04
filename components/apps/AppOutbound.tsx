'use client';
import {useEffect} from 'react';
import {useTranslations} from 'next-intl';
import {ExternalLink} from 'lucide-react';
import {APP_PLATFORMS,type AppContent} from '@/lib/app-catalog';
import {readAnalyticsConsent,subscribeAnalyticsConsent} from '@/lib/analytics-consent';
const measured=new Set<string>();
function measure(id:string,event:'view'|'click',platform=''){
 if(readAnalyticsConsent()!=='accepted'||document.visibilityState!=='visible')return;
 const key=`${id}:${event}:${platform}`;if(measured.has(key))return;
 measured.add(key);
 void fetch('/api/apps/metrics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,event,platform,consent:true}),keepalive:true,credentials:'omit'}).catch(()=>{});
}
export default function AppOutbound({id,content}:{id:string;content:AppContent}){
 const t=useTranslations('Apps');
 useEffect(()=>{const view=()=>measure(id,'view');view();const stop=subscribeAnalyticsConsent(view);document.addEventListener('visibilitychange',view);return()=>{stop();document.removeEventListener('visibilitychange',view);};},[id]);
 return <div><div className="flex flex-wrap gap-2">{APP_PLATFORMS.filter(p=>content.links[p]).map(p=><a key={p} href={content.links[p]} target="_blank" rel="noopener noreferrer nofollow" onClick={()=>measure(id,'click',p)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-gold/50 bg-gold/10 px-4 py-2 text-sm font-semibold text-gold hover:bg-gold/20">{t('openPlatform',{platform:t(`platforms.${p}`)})}<ExternalLink size={15} aria-hidden="true"/></a>)}</div><p className="mt-2 text-xs text-text-muted">{t('externalNotice')}</p></div>;
}
