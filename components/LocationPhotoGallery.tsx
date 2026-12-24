"use client";

import {useAuth} from '@clerk/nextjs';
import {useCallback, useEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import Link from 'next/link';
import {LockKeyhole, RefreshCw} from 'lucide-react';
import ListingPhotoGallery, {type ListingPhotoGalleryProps} from './ListingPhotoGallery';
import mosaic from './LocationMosaic.module.css';
import FormDraftStatus from './FormDraftStatus';
import {useFormDraft} from '@/lib/use-form-draft';
import type {LocationPhotoState} from '@/lib/location-photos';

type Props = ListingPhotoGalleryProps & {listingId:string};
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-text-primary disabled:opacity-50';

export default function LocationPhotoGallery(props:Props) {
  const {userId, isLoaded} = useAuth();
  // Never reuse an authenticated photo or request after an account switch.
  return <PhotoAccess key={`${props.listingId}:${userId ?? 'guest'}`} {...props} account={userId ?? null} ready={isLoaded}/>;
}

function PhotoAccess({listingId, account, ready, ...gallery}:Props & {account:string|null;ready:boolean}) {
  const t = useTranslations('LocationPhotos');
  const [state, setState] = useState<LocationPhotoState|null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const alive = useRef(true);
  const sequence = useRef(0);
  const hasPrivate = !!gallery.lockedImages?.length;
  const endpoint = `/api/locations/${listingId}/photos`;
  const load = useCallback(async () => {
    if (!ready || !hasPrivate) return;
    const seq = ++sequence.current;
    setLoading(true); setError('');
    try {
      const response = await fetch(endpoint, {cache:'no-store', headers:{'X-Location-Account':account ?? ''}, signal:AbortSignal.timeout(12000)});
      const body = await response.json();
      if (!alive.current || seq !== sequence.current) return;
      if (!response.ok || body.accountId !== account || !body.state) throw new Error();
      setState(body.state);
    } catch {
      if (alive.current && seq === sequence.current) {setState(null); setError(t('unavailable'));}
    } finally {if (alive.current && seq === sequence.current) setLoading(false);}
  }, [ready, hasPrivate, endpoint, account, t]);
  useEffect(() => {
    alive.current = true;
    queueMicrotask(() => {if (alive.current) void load();});
    const refresh = () => {if (document.visibilityState === 'visible') void load();};
    document.addEventListener('visibilitychange', refresh);
    return () => {alive.current = false; document.removeEventListener('visibilitychange', refresh);};
  }, [load]);

  const perform = async (payload:Record<string,unknown>) => {
    if (!account || busy) return false;
    sequence.current++; setBusy(true); setError('');
    try {
      const response = await fetch(endpoint, {method:'POST', cache:'no-store', signal:AbortSignal.timeout(15000), headers:{'Content-Type':'application/json','X-Location-Account':account}, body:JSON.stringify(payload)});
      const body = await response.json();
      if (!alive.current) return false;
      if (!response.ok || body.accountId !== account || !body.state) throw new Error(body.error || t('unavailable'));
      setState(body.state); setShowForm(false); return true;
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error && cause.name === 'Error' ? cause.message : t('unavailable'));
      return false;
    } finally {if (alive.current) {setBusy(false); setLoading(false);}}
  };
  const request = state?.requests[0];
  const canRequest = !!account && !!state && !state.editor && !['pending','approved'].includes(request?.status ?? '');
  const requestPhotos = () => {setShowForm(true); panel.current?.scrollIntoView({behavior:'smooth',block:'center'});};
  const photos = state?.photos;
  return <>
    <ListingPhotoGallery {...gallery} className={gallery.locationMosaic ? mosaic.gallery : undefined} images={photos?.map(p=>p.reference) ?? gallery.images} lockedImages={photos?.filter(p=>p.locked).map(p=>p.reference) ?? gallery.lockedImages} onRequestPhotos={requestPhotos}/>
    {hasPrivate && state?.hasPrivate !== false && <div ref={panel} id="photo-access" className="mb-8 scroll-mt-28 rounded-xl border border-gold/25 bg-bg-secondary p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-text-primary"><LockKeyhole size={18} className="text-gold"/>{t(state?.editor ? 'manage' : 'heading')}</h2>
        <button type="button" className={button} disabled={busy || loading} onClick={()=>void load()} aria-label={t('refresh')}><RefreshCw size={16}/><span>{t('refresh')}</span></button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      {!state?.editor && <p className="mt-2 text-sm leading-relaxed text-text-secondary">{t('visitorHelp')}</p>}
      {!account && ready && <Link className={`${button} mt-3 text-gold`} href={`/sign-in?redirect_url=${encodeURIComponent(`/locations/${listingId}#photo-access`)}`}>{t('signIn')}</Link>}
      {state?.editor ? <div className="mt-4 space-y-3">
        <p className="text-sm text-text-muted">{t('ownerHelp')}</p>
        {state.requests.length === 0 && <p className="text-sm text-text-muted">{t('noRequests')}</p>}
        {state.requests.map(item=><article key={item.id} className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap justify-between gap-2 text-sm"><strong className="break-words text-text-primary">{item.name}</strong><span className="text-gold">{t(item.status)}</span></div>
          <p className="my-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-text-secondary">{item.context}</p>
          <div className="flex flex-wrap gap-2">{(item.status==='pending' ? ['approve','reject'] : item.status==='approved' ? ['revoke'] : []).map(action=><button key={action} type="button" className={button} disabled={busy || loading} onClick={()=>void perform({action,id:item.id,revision:item.revision})}>{t(action)}</button>)}</div>
        </article>)}
      </div> : <>
        {request && <div className="mt-3 text-sm"><p role="status" className="font-medium text-gold">{t(request.status)}</p><p className="mt-1 whitespace-pre-wrap break-words text-text-muted">{request.context}</p></div>}
        {canRequest && !showForm && <button type="button" className={`${button} mt-3 text-gold`} onClick={()=>setShowForm(true)}>{t('request')}</button>}
        {canRequest && showForm && <PhotoRequestForm listingId={listingId} busy={busy} submit={perform}/>}
      </>}
    </div>}
  </>;
}

function PhotoRequestForm({listingId,busy,submit}:{listingId:string;busy:boolean;submit:(p:Record<string,unknown>)=>Promise<boolean>}) {
  const t = useTranslations('LocationPhotos');
  const [form,setForm] = useState({context:'',key:''});
  const [saving,setSaving] = useState(false);
  const draft = useFormDraft({formKey:`location-photos:${listingId}`,value:form,restore:setForm,busy});
  return <form className="mt-4 space-y-3" onSubmit={async event=>{
    event.preventDefault(); if (busy || saving || form.context.trim().length<10 || !form.key) return;
    setSaving(true);
    try {if (await draft.flush() && await submit({action:'request',...form})) await draft.complete();}
    finally {setSaving(false);}
  }}>
    <label className="block text-sm text-text-primary">{t('context')}<textarea required minLength={10} maxLength={1500} rows={3} value={form.context} disabled={busy || saving} onChange={e=>setForm({context:e.target.value,key:crypto.randomUUID()})} placeholder={t('contextHint')} className="mt-2 block w-full rounded-lg border border-border bg-bg-primary p-3 text-sm"/></label>
    <p className="text-xs leading-relaxed text-text-muted">{t('shareNotice')}</p>
    <FormDraftStatus draft={draft}/>
    <button type="submit" disabled={busy || saving || draft.status==='loading' || form.context.trim().length<10} className={`${button} border-gold/40 text-gold`}>{t('send')}</button>
  </form>;
}
