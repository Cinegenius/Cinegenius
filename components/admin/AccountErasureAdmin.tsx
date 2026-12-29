'use client';
import AdminBackLink from '@/components/admin/AdminBackLink';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useFormatter,useTranslations} from 'next-intl';
import {ownedSummary,type OwnedCounts,type ErasureState} from '@/lib/account-erasure';
type Policy={active_cleanup_ready?:boolean;revision:number;enabled:boolean;evidence:string|null;valid_until:string|null;backup_days:number|null;provider_days:number|null;receipt_days:number|null};
const filters=['all','needs_review','processing','waiting','completed'] as const;
type Filter=typeof filters[number];
type Row={id:string;label:string|null;firms:{name:string;others:number;invitations:number;listings:number}[];owned:OwnedCounts|null;state:ErasureState;revision:number;requested_at:string;response_due_at:string;reason:string|null;active_removed_at?:string|null;active_notice_at?:string|null;notice_unavailable?:boolean};
type Inventory={schema:string;table:string;matchingRows:number};
export default function AccountErasureAdmin(){
 const {userId,sessionId,isLoaded,isSignedIn}=useAuth();
 if(!isLoaded||!isSignedIn||!userId||!sessionId)return null;
 return <AccountErasureAdminContent key={userId+':'+sessionId} userId={userId}/>;
}
function AccountErasureAdminContent({userId}:{userId:string|null}){
 const t=useTranslations('AccountErasure'),fmt=useFormatter(),label=useTranslations();
 const [filter,setFilter]=useState<Filter>('all');
 const [reading,setReading]=useState(false);
 const captions={all:label('AdminClarity.statuses.all'),needs_review:t('check'),processing:label('WorkspacePlanning.inProgress'),waiting:t('closure'),completed:label('AdminClarity.statuses.complete')};
 const groups:Record<string,string>={
   companies:label('UnifiedSearch.areas.companies'),company_members:label('WorkTeams.members'),
   listings:label('CompanyListings.title'),company_equipment:label('BrowseFilters.equipment'),
   community_posts:label('Organizations.entries'),community_replies:label('CountryAdmin.areas.community'),
   organizations:label('UnifiedSearch.areas.organizations'),organization_entries:label('Organizations.entries'),
   profiles:label('profile.tabProfile'),media_assets:label('WorkTeamFiles.files'),objects:label('WorkTeamFiles.files'),
   workspace_team_files:label('WorkTeamFiles.files'),messages:label('PushNotifications.messages'),
   projects:label('UnifiedSearch.areas.projects'),
 };
 const current=useRef<string|null>(userId);const generation=useRef(0),lock=useRef(false);
 const [data,setData]=useState<{account:string;counts:Record<Filter,number>;requests:Row[];policy:Policy;nextCursor:string|null}|null>(null);
 const [policy,setPolicy]=useState<Policy|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const [inventory,setInventory]=useState<{id:string;rows:Inventory[]}|null>(null);
 const load=useCallback(async(after?:string,selected:Filter='all')=>{
  if(!userId)return;const account=userId,version=++generation.current;
  setReading(true);setInventory(null);
  try{const response=await fetch('/api/admin/privacy-requests?filter='+selected+(after?'&after='+encodeURIComponent(after):''),{cache:'no-store',headers:{'X-Account-Id':account}});const body=await response.json();
   if(current.current!==account||version!==generation.current)return;
   if(!response.ok||body.accountId!==account||!Array.isArray(body.requests)||!body.counts||!body.policy)throw new Error();
   setError(false);setFilter(selected);
   setData(old=>{
    const rows=new Map<string,Row>();
    if(after&&old?.account===account)for(const row of old.requests)rows.set(row.id,row);
    for(const row of body.requests)rows.set(row.id,row);
    return {...body,account,requests:[...rows.values()]};
   });
   setPolicy(old=>old?.revision===body.policy.revision?old:body.policy);
  }catch{if(current.current===account&&version===generation.current)setError(true);}
  finally{if(current.current===account&&version===generation.current)setReading(false);}
 },[userId]);
 useEffect(()=>{current.current=userId;const timer=setTimeout(()=>void load(),0);return()=>{clearTimeout(timer);current.current=null;};},[load,userId]);
 async function submit(body:Record<string,unknown>){
  if(!userId||lock.current||reading||data?.account!==userId)return;const account=userId,version=++generation.current;lock.current=true;setBusy(true);setError(false);
  try{const response=await fetch('/api/admin/privacy-requests',{method:'POST',headers:{'Content-Type':'application/json','X-Account-Id':account},body:JSON.stringify(body)}),value=await response.json();
   if(current.current!==account||version!==generation.current)return;
   if(!response.ok||value.accountId!==account)throw new Error();
   if(value.policy)setPolicy(value.policy);
   await load(undefined,filter);
  }catch{if(current.current===account)setError(true);}
  finally{if(current.current===account){lock.current=false;setBusy(false);}}
 }
 async function inspect(id:string){
  if(!userId||reading||lock.current)return;
  if(inventory?.id===id){setInventory(null);return;}
  const account=userId,version=++generation.current;setInventory(null);setReading(true);setError(false);
  try{const response=await fetch('/api/admin/privacy-requests?inventory=1&id='+encodeURIComponent(id),{cache:'no-store',headers:{'X-Account-Id':account}}),body=await response.json();
   if(current.current!==account||version!==generation.current)return;
   if(!response.ok||body.accountId!==account||body.request?.id!==id||!Array.isArray(body.request?.inventory))throw new Error();
   setInventory({id,rows:body.request.inventory});
  }catch{if(current.current===account&&version===generation.current)setError(true);}
  finally{if(current.current===account&&version===generation.current)setReading(false);}
 }
 const rows=data&&data.account===userId?data.requests:[];
 return <main className="site-container min-w-0 [overflow-wrap:anywhere] space-y-5 pt-6 pb-[calc(7rem+env(safe-area-inset-bottom))]">
  <AdminBackLink href="/admin" className="inline-flex min-h-11 items-center underline">{t('back')}</AdminBackLink>
  <header className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-semibold">{t('adminTitle')}</h1>
    <button type="button" className="min-h-11 rounded-lg border border-border px-4 text-sm" disabled={busy||reading} onClick={()=>void load(undefined,filter)}>{t('refresh')}</button>
  </header>
  {error&&<p role="alert">{t('error')}</p>}
  {(!data&&!error||reading)&&<p role="status">{t('loading')}</p>}
  {data&&<nav aria-label={t('adminTitle')} className="grid grid-cols-2 gap-2 lg:grid-cols-5">
    {filters.map(key=><button key={key} type="button" aria-pressed={filter===key} disabled={busy||reading}
      className={`min-h-11 min-w-0 rounded-xl border p-3 text-start text-sm first:col-span-2 lg:first:col-span-1 ${filter===key?'border-gold bg-gold/5':'border-border bg-bg-secondary'}`}
      onClick={()=>void load(undefined,key)}>
      <span className={`block text-2xl font-semibold tabular-nums ${key==='needs_review'&&data.counts[key]?'text-amber-400':''}`}>{fmt.number(data.counts[key])}</span>
      {captions[key]}
    </button>)}
  </nav>}
  {data&&rows.length===0&&<p>{t('empty')}</p>}
  <div className="space-y-3">
  {rows.map(row=>{
    const stage=row.state==='pending'||row.state==='running'?'processing':row.state;
    const review=stage==='needs_review',closed=stage==='completed';
    const detail=inventory?.id===row.id?inventory.rows:null;
    const reason=['worker_unavailable','account_data_remaining','legacy_media','schema_changed','provider_review'].includes(row.reason??'')?row.reason:null;
    const date=(value:string)=>fmt.dateTime(new Date(value),{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Berlin'});
    return <section key={row.id} className={`min-w-0 space-y-3 rounded-xl border bg-bg-secondary p-4 text-sm sm:p-5 ${review?'border-amber-500/60':'border-border'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-base font-semibold"><bdi>{row.label||row.firms[0]?.name||t('case',{id:row.id.slice(0,8)})}</bdi></h2>
          <p className="text-xs text-text-muted">{date(row.requested_at)}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${review?'border-amber-500/50 text-amber-400':closed?'border-gold/40 text-gold':'border-border text-text-secondary'}`}>{captions[stage]}</span>
      </div>
      {row.firms.map((firm,index)=><div key={index} className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <strong><bdi>{firm.name}</bdi></strong>
        <span className="text-text-secondary">{t('otherMembers')} · {fmt.number(firm.others)}</span>
        <span className="text-text-secondary">{label('WorkTeams.invitations')} · {fmt.number(firm.invitations)}</span>
        <span className="text-text-secondary">{groups.listings} · {fmt.number(firm.listings)}</span>
      </div>)}
      {row.owned&&<p className="text-text-secondary">{t('included')} · {ownedSummary(row.owned,label)}</p>}
      {review&&<div className="space-y-1 rounded-lg bg-amber-500/5 p-3">
        <p className="font-medium">{reason?t('reasons.'+reason):t('states.needs_review')}</p>
        <p>{row.firms.length&&reason==='account_data_remaining'?t('handoff'):t('reviewHint')}</p>
      </div>}
      {stage==='processing'&&<p>{t('states.'+row.state)}</p>}
      {closed?<p>{t('states.completed')}</p>:<>
        {row.active_removed_at&&<ul className="space-y-1">
          <li>✓ {t('activeDeletedStatus')}</li>
          {!row.active_notice_at&&row.notice_unavailable===true
            ? <li className="text-text-muted">— {t('activeNoticeUnavailable')}</li>
            : <li>{row.active_notice_at?'✓':'○'} {t(row.active_notice_at?'activeNoticeSent':'activeNoticePending')}</li>}
          <li className="text-text-muted">○ {t('closureWaiting')}</li>
        </ul>}
        <p className="font-medium">{t('deadline',{date:date(row.response_due_at)})}</p>
      </>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="min-h-11 rounded-lg border border-border px-4 font-medium" disabled={busy||reading}
          aria-expanded={!!detail} onClick={()=>void inspect(row.id)}>{detail?label('WorkTeams.back'):t('inspect')}</button>
        <span className="text-xs text-text-muted">{t('receipt',{id:row.id})}</span>
      </div>
      {detail&&<div className="space-y-3 border-t border-border pt-3">
        {detail.length===0?<p role="status">{t('noActiveData')}</p>:<>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(detail.reduce<Record<string,number>>((s,item)=>{
              const group=groups[item.table]??label('Ui.text_e7aa6f052cee46');
              s[group]=(s[group]??0)+item.matchingRows;return s;
            },{})).map(([group,n])=><li key={group} className="flex justify-between gap-3 rounded-lg border border-border px-3 py-2">{group}<strong>{fmt.number(n)}</strong></li>)}
          </ul>
          <details><summary className="min-h-11 cursor-pointer py-3 text-text-muted">{label('props.detailsLabel')}</summary>
            <ul>{detail.map(item=><li key={item.schema+'.'+item.table}>{item.schema}.{item.table} · {fmt.number(item.matchingRows)}</li>)}</ul>
          </details>
        </>}
        {review&&<button type="button" className="min-h-11 rounded-lg border border-gold/50 px-4 text-gold" disabled={busy||reading}
          onClick={()=>void submit({action:'retry',id:row.id,revision:row.revision})}>{t('retry')}</button>}
      </div>}
    </section>;
  })}
  </div>
  {data?.nextCursor&&<button className="min-h-11 rounded-lg border border-border px-4" disabled={busy||reading} onClick={()=>void load(data.nextCursor!,filter)}>{t('more')}</button>}
  {data?.account===userId&&<p role="status" className="text-sm">{t('activeCleanupStatus',{status:t(data.policy.active_cleanup_ready?'enabled':'disabled')})}</p>}
  {data?.account===userId&&policy&&<details className="rounded-xl border border-border p-4"><summary className="min-h-11 cursor-pointer font-semibold">{t('closurePolicyTitle')} · {t(policy.enabled?'enabled':'disabled')}</summary>
   <form className="mt-3 grid max-w-3xl gap-4" onSubmit={event=>{event.preventDefault();if(!window.confirm(t('policyConfirm')))return;void submit({action:'policy',revision:policy.revision,enabled:policy.enabled,evidence:policy.evidence??'',validUntil:policy.valid_until,backupDays:policy.backup_days,providerDays:policy.provider_days,receiptDays:policy.receipt_days});}}>
    <p className="text-sm text-text-muted">{t('policyIntro')} {t('closureUnknown')}</p>
    <label className="grid gap-2">{t('evidence')}<textarea required minLength={20} maxLength={1000} value={policy.evidence??''} onChange={e=>setPolicy({...policy,evidence:e.target.value})} className="min-h-28 w-full rounded-lg border border-border bg-bg-secondary p-3"/></label>
    <div className="grid gap-4 sm:grid-cols-3">{(['backup_days','provider_days','receipt_days'] as const).map(field=><label key={field} className="grid min-w-0 gap-2">{t(field)}<input type="number" required min={field==='receipt_days'?1:0} max={365} value={policy[field]??''} onChange={e=>setPolicy({...policy,[field]:e.target.value===''?null:Number(e.target.value)})} className="min-h-11 w-full rounded-lg border border-border bg-bg-secondary px-3"/></label>)}</div>
    <label className="grid gap-2">{t('validUntil')}<input type="date" required value={policy.valid_until?.slice(0,10)??''} onChange={e=>setPolicy({...policy,valid_until:e.target.value?e.target.value+'T23:59:59Z':null})} className="min-h-11 min-w-0 rounded-lg border border-border bg-bg-secondary px-3"/></label>
    <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={policy.enabled} onChange={e=>setPolicy({...policy,enabled:e.target.checked})} className="h-5 w-5"/>{t('closureEnabled')}</label>
    <button type="submit" disabled={busy||reading} className="min-h-11 rounded-lg border border-border px-4 disabled:opacity-50">{t('save')}</button>
   </form></details>}
 </main>;
}
