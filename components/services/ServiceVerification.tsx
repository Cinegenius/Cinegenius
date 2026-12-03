'use client';
import {useState} from 'react';
import {useUser} from '@clerk/nextjs';
import {useRouter} from 'next/navigation';
import {useTranslations} from 'next-intl';
import Image from '@/components/MediaImage';
export default function ServiceVerification({id,revision,canDecide,status,notes,document,expectedAccount}:{expectedAccount:string;id:string;revision:string;canDecide:boolean;status:string;notes:string|null;document:string|null}){
 const t=useTranslations('VerificationReview'),r=useTranslations('AdminReview'),{user}=useUser(),router=useRouter();
 const [action,setAction]=useState('approve'),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const control='min-h-11 rounded-xl border border-border bg-bg-secondary p-3';
 if(user?.id!==expectedAccount)return <p role="alert">{r("forbidden")}</p>;
 return <section data-ph-no-capture data-sentry-mask className="site-container space-y-4 pb-24">
  {notes&&<p className="whitespace-pre-wrap break-words">{notes}</p>}
  {document&&<Image unoptimized src={document} width={960} height={960} alt={r('photos')} className="max-h-[70vh] w-full object-contain"/>}
  {canDecide&&status==='pending'&&<form className="space-y-3" onSubmit={async e=>{e.preventDefault();if(busy||!confirmed)return;setBusy(true);setError('');try{const res=await fetch(`/api/managed-services/reviews/profile/${id}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId:user?.id,revision,action,reason})});const b=await res.json();if(!res.ok)throw new Error(b.error||t('saveError'));setConfirmed(false);router.refresh();}catch(e){setError(e instanceof Error?e.message:t('saveError'));}finally{setBusy(false);}}}>
   <fieldset disabled={busy} className="space-y-3"><label className="block">{r('actions')}<select className={control+' block w-full'} value={action} onChange={e=>setAction(e.target.value)}><option value="approve">{t('approve')}</option><option value="reject">{t('reject')}</option></select></label>
   <label className="block">{r(action==='approve'?'reasonOptional':'reason')}<textarea maxLength={500} minLength={action==='reject'?5:undefined} required={action==='reject'} className={control+' block w-full'} value={reason} onChange={e=>setReason(e.target.value)}/></label>
   <label className="flex min-h-11 items-center gap-3"><input required type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{r('acknowledge')}</label><button disabled={!confirmed} className={control+' text-gold'}>{r(busy?'saving':'actions')}</button></fieldset>
  </form>}{error&&<p role="alert">{error}</p>}
 </section>;
}
