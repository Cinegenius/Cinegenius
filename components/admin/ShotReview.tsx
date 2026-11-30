"use client";
import {useEffect,useState} from 'react';
import {useAuth,useSession} from '@clerk/nextjs';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import MediaImage from '@/components/MediaImage';
type Review={id:string;kind:'photo'|'video';hidden:boolean;revision:number};
export default function ShotReview({id}:{id:string}){
 const {userId,sessionId,isLoaded,isSignedIn}=useAuth(),{session,isLoaded:sessionLoaded}=useSession();
 const verified=isLoaded&&sessionLoaded&&isSignedIn&&session?.status==='active'&&session.id===sessionId&&session.user.id===userId;
 return <AccountShotReview key={`${verified ? userId : 'unverified'}:${sessionId}:${id}`} id={id} accountId={verified?userId??null:null}/>;
}
function AccountShotReview({id,accountId}:{id:string;accountId:string|null}){
 const t=useTranslations('AppShots'),common=useTranslations('Messaging');
 const [item,setItem]=useState<Review|null>(null),[error,setError]=useState(false),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[version,setVersion]=useState(0);
 useEffect(()=>{const controller=new AbortController();if(!accountId)return;void fetch(`/api/admin/shots/${id}`,{cache:'no-store',signal:controller.signal}).then(async response=>{if(!response.ok)throw Error();const value=await response.json();if(!controller.signal.aborted){setItem(value);setError(false)}}).catch(()=>{if(!controller.signal.aborted){setItem(null);setError(true)}});return()=>controller.abort()},[id,version,accountId]);
 async function moderate(){
  if(!item||!accountId||busy||reason.trim().length<5)return;setBusy(true);setError(false);
  try{const response=await fetch(`/api/admin/shots/${id}`,{method:'PATCH',cache:'no-store',headers:{'Content-Type':'application/json','X-Shots-Account':accountId},body:JSON.stringify({hidden:!item.hidden,revision:item.revision,reason})});if(!response.ok)throw Error();setReason('');setVersion(v=>v+1)}catch{setError(true)}finally{setBusy(false)}
 }
 const source=`/api/admin/shots/${id}/media/full`;
 return <main className="site-container py-8"><Link href="/admin?tab=reports" className="inline-flex min-h-11 items-center">{common('back')}</Link><h1 className="text-2xl font-semibold">{t('reviewTitle')}</h1><p className="my-4">{t('reviewNote')}</p>{error&&<div role="alert"><p>{t('safetyError')}</p><button type="button" className="min-h-11 px-3" onClick={()=>setVersion(v=>v+1)}>{common('retry')}</button></div>}{!item&&!error&&<p role="status">{common('loading')}</p>}{item&&<><div className="my-4 max-w-xl">{item.kind==='video'?<video src={source} controls playsInline className="max-h-[60vh] w-full"/>:<MediaImage src={source} alt={t('preview')} width={800} height={600} unoptimized className="max-h-[60vh] w-full object-contain"/>}</div><label className="block">{t('reviewReason')}<textarea className="mt-2 block min-h-28 w-full max-w-xl rounded-xl border border-border p-3" maxLength={500} value={reason} onChange={event=>setReason(event.target.value)} /></label><button type="button" className="my-4 min-h-11 rounded-xl border border-gold px-4 text-gold" disabled={busy||reason.trim().length<5} onClick={()=>void moderate()}>{t(item.hidden?'restorePublic':'hidePublic')}</button></>}</main>
}
