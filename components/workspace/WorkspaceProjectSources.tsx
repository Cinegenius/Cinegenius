"use client";

import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {flushSync} from 'react-dom';
import Link from './WorkspaceLink';
import {ExternalLink,Link2,Plus,Search,Trash2} from 'lucide-react';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import MediaImage from '@/components/MediaImage';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useExistingDraftProtection} from '@/lib/use-form-draft';
import type {WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import type {WorkspaceProjectClient,WorkspaceProjectReference,WorkspaceProjectSource,WorkspaceProjectSourceKind} from '@/lib/workspace-project-types';
import styles from './Workspace.module.css';
import ui from './WorkspacePlanning.module.css';
import WorkspacePlanningDialog,{WorkspacePlanningLink,usePlanningNavigation} from './WorkspacePlanningDialog';
import type {WorkspacePlanningClient,WorkspacePlanningDetail} from '@/lib/workspace-planning-types';
import type {WorkspaceProjectMember} from '@/lib/workspace-project-types';
import {loadPlanning,loadReferences,planningSearch} from '@/lib/workspace-planning-view';
import {WorkspaceReferenceDetails} from './WorkspaceReferenceDetails';

type Props={project:WorkspaceBrowserProject;client:WorkspaceProjectClient;planning:WorkspacePlanningClient;kind:WorkspaceProjectSourceKind;assertCurrent:()=>void;registerResumeCheck:(check:()=>Promise<void>)=>()=>void};
function errorKey(cause:unknown){const status=(cause as {status?:number})?.status;return status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed';}

/** Project notes and canonical source data deliberately have separate edit paths. */
export default function WorkspaceProjectSources({project,client,planning,kind,assertCurrent,registerResumeCheck}:Props){
  const t=useTranslations('BrowserWorkspace'),p=useTranslations('WorkspacePlanning'),{leave}=useFormNavigation();
  const [references,setReferences]=useState<WorkspaceProjectReference[]>([]),[details,setDetails]=useState<WorkspacePlanningDetail[]>([]),[members,setMembers]=useState<WorkspaceProjectMember[]>([]);
  const [canEdit,setCanEdit]=useState(false),[busy,setBusy]=useState(true),[error,setErrorKey]=useState(''),[picker,setPicker]=useState(false),[removing,setRemoving]=useState<WorkspaceProjectReference|null>(null);
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[sort,setSort]=useState('name'),[view,setView]=useState<'list'|'cards'>('list'),[selected,setSelected]=useState<string|null>(null),[comparison,setComparison]=useState<string[]>([]),[compare,setCompare]=useState(false);
  const generation=useRef(0),latest=useRef(references),selectedRef=useRef(selected),pending=useRef(false),dirtyReferences=useRef(new Set<string>());
  const [removedIds,setRemovedIds]=useState<Set<string>>(()=>new Set());
  const reportDirty=useCallback((id:string,dirty:boolean)=>{if(dirty)dirtyReferences.current.add(id);else dirtyReferences.current.delete(id);},[]);
  useLayoutEffect(()=>{latest.current=references;selectedRef.current=selected;},[references,selected]);
  const refresh=useCallback(async()=>{
    const request=++generation.current;setBusy(true);setErrorKey('');
    try{
      const [page,planningPage,people]=await Promise.all([loadReferences(client,project,assertCurrent,kind),loadPlanning(planning,project,'detail',assertCurrent),planning.participants(project)]);assertCurrent();if(request!==generation.current)throw new Error('Work sources changed');
      const removed=latest.current.filter(item=>!page.items.some(fresh=>fresh.id===item.id)&&(selectedRef.current===item.id||dirtyReferences.current.has(item.id))).map(item=>({...item,source:null,state:'unavailable' as const,role:'',note:''}));
      const fresh=[...page.items,...removed];latest.current=fresh;setReferences(fresh);setDetails(planningPage.items);setMembers(people.participants.map(person=>({userId:person.userId,status:'active',role:'viewer',profile:person.displayName?{name:person.displayName,href:'',image:null}:null})));setRemovedIds(new Set(removed.map(item=>item.id)));setCanEdit(page.canEdit&&planningPage.canEdit);
      setComparison(old=>old.filter(id=>page.items.some(item=>item.id===id&&item.source)));
    }catch(cause){if(request===generation.current){if([401,403,404].includes((cause as {status?:number}).status??0)){setReferences([]);setDetails([]);setMembers([]);setCanEdit(false);setComparison([]);setSelected(null);}setErrorKey(errorKey(cause));}throw cause;}
    finally{if(request===generation.current)setBusy(false);}
  },[client,planning,project,assertCurrent,kind]);
  useEffect(()=>{const sequence=generation;let active=true;queueMicrotask(()=>{if(active)void refresh().catch(()=>{});});return()=>{active=false;sequence.current++;};},[refresh]);
  useEffect(()=>registerResumeCheck(refresh),[registerResumeCheck,refresh]);
  const reload=()=>void refresh().catch(()=>{});
  const selectedReference=references.find(item=>item.id===selected);
  const byId=new Map(details.map(item=>[item.id,item]));
  const shown=references.filter(item=>!removedIds.has(item.id)&&(!query||planningSearch([item.source?.title,item.role,item.note,byId.get(item.id)?.department,byId.get(item.id)?.functionName].join(' ')).includes(planningSearch(query)))&&(filter==='all'||filter==='unavailable'&&!item.source||byId.get(item.id)?.status===filter)).sort((a,b)=>sort==='department'?(byId.get(a.id)?.department??'').localeCompare(byId.get(b.id)?.department??'')||(a.source?.title??'').localeCompare(b.source?.title??''):(a.source?.title??'').localeCompare(b.source?.title??''));
  async function remove(){
    if(!removing||pending.current)return;pending.current=true;setBusy(true);setErrorKey('');
    try{await client.removeReference(project,removing);assertCurrent();setRemoving(null);setSelected(null);await refresh();}catch(cause){setErrorKey(errorKey(cause));}finally{pending.current=false;setBusy(false);}
  }
  const close=()=>setSelected(null);
  return <div className={styles.dashboard}>
    <header className={styles.dashboardHeading}><div><h1>{t('projectSources_'+kind)}</h1><p>{kind==='crew'&&project.scope==='project'?t('crewPlanningHint',{access:t('projectMembers')}):t('projectSourcesHint')}</p></div>{canEdit&&<button type='button' className={styles.primary} disabled={busy} onClick={()=>leave(()=>setPicker(true),{withinSurface:true})}><Plus size={18}/>{t(kind==='location'?'addLocation':'linkExistingSource')}</button>}</header>
    {error&&<div role='alert' className={styles.error}>{error==='conflict'?p('conflict'):t(error)}<button type='button' disabled={busy} onClick={()=>leave(reload,{withinSurface:true})}>{t('refresh')}</button></div>}
    {references.some(item=>!removedIds.has(item.id))&&<div className={ui.toolbar}><label>{t('searchAction')}<input type='search' maxLength={120} value={query} onChange={e=>setQuery(e.target.value)}/></label><label>{p('selection')}<select aria-label={p('selection')} value={filter} onChange={e=>setFilter(e.target.value)}>{['all','shortlisted','selected','rejected','unavailable'].map(s=><option key={s} value={s}>{p(s)}</option>)}</select></label><label>{p('sort')}<select aria-label={p('sort')} value={sort} onChange={e=>setSort(e.target.value)}><option value='name'>{p('name')}</option><option value='department'>{p('department')}</option></select></label><div className={ui.switch}>{(['list','cards'] as const).map(v=><button key={v} type='button' aria-pressed={view===v} onClick={()=>setView(v)}>{p(v)}</button>)}</div></div>}
    <div className={styles.toolstrip}><span className={ui.count}>{p('count',{count:shown.length})}</span>{kind==='location'&&comparison.length>=2&&<button type='button' disabled={busy} onClick={()=>setCompare(true)}>{p('compare')} ({comparison.length}/3)</button>}</div>
    {busy&&<p role='status' className={styles.hint}>{t('loading')}</p>}
    <div className={view==='cards'?ui.cards:ui.list}>{shown.map(reference=>{const detail=byId.get(reference.id);return <article key={reference.id} className={ui.row}><button type='button' className={ui.open} disabled={busy} onClick={()=>setSelected(reference.id)}>{reference.source?.image&&<MediaImage src={reference.source.image} alt='' width={56} height={56}/>}<span className={ui.title}><strong>{reference.source?.title??t('sourceUnavailable')}</strong><small>{[detail?.department,detail?.functionName||reference.role].filter(Boolean).join(' · ')||p('projectDetails')}</small>{detail?.status&&<span className={ui.badge}>{p(detail.status)}</span>}</span></button>{kind==='location'&&reference.source&&<label className={ui.select}><input type='checkbox' aria-label={p('compareItem',{name:reference.source.title})} checked={comparison.includes(reference.id)} disabled={busy||comparison.length===3&&!comparison.includes(reference.id)} onChange={e=>setComparison(old=>e.target.checked?[...old,reference.id]:old.filter(id=>id!==reference.id))}/></label>}</article>;})}</div>
    {!busy&&!error&&!shown.length&&<p className={ui.empty}>{references.length?t('noMatchingSources'):t(kind==='location'?'emptyLocations':'noProjectSources')}</p>}
    {selectedReference&&<WorkspacePlanningDialog title={selectedReference.source?.title??t('sourceUnavailable')} onClose={close}>
      <ReferenceRow key={selectedReference.id} project={project} reference={selectedReference} removed={removedIds.has(selectedReference.id)} onDirty={reportDirty} canEdit={canEdit&&!removedIds.has(selectedReference.id)} busy={busy} client={client} assertCurrent={assertCurrent} onSaved={fresh=>{latest.current=latest.current.map(item=>item.id===fresh.id?fresh:item);setReferences(latest.current);}} onRemove={()=>{setSelected(null);setRemoving(selectedReference);}}/>
      <WorkspaceReferenceDetails key={'detail'+selectedReference.id} project={project} referenceId={selectedReference.id} legacyRole={selectedReference.role} removed={removedIds.has(selectedReference.id)} details={byId.get(selectedReference.id)} client={planning} canEdit={canEdit&&!busy&&!removedIds.has(selectedReference.id)} members={members} assertCurrent={assertCurrent} onSaved={fresh=>setDetails(old=>[...old.filter(item=>item.id!==fresh.id),fresh])}/>
    </WorkspacePlanningDialog>}
    {compare&&<MessagingDialog open title={p('compare')} onClose={()=>setCompare(false)} className={ui.dialog}><p className={styles.hint}>{p('planningOnly')}</p><div className={ui.compare}>{comparison.map(id=>{const ref=references.find(item=>item.id===id),detail=byId.get(id);return ref?.source?<article key={id}>{ref.source.image&&<MediaImage src={ref.source.image} alt='' width={200} height={130}/>}<h3>{ref.source.title}</h3><dl><dt>{p('selection')}</dt><dd>{detail?.status?p(detail.status):p('unspecified')}</dd><dt>{p('from')} / {p('through')}</dt><dd>{detail?.deployment?detail.deployment.startDate+' – '+detail.deployment.endDate:p('unspecified')}</dd><dt>{p('estimatedCost')}</dt><dd>{detail?.estimatedCost?detail.estimatedCost.amount+' '+detail.estimatedCost.currency:p('unspecified')}</dd><dt>{t('notes')}</dt><dd>{ref.note||p('unspecified')}</dd></dl><Link className={styles.quietLink} href={ref.source.previewHref??ref.source.href}>{t('openSource')}<ExternalLink size={15}/></Link></article>:null;})}</div></MessagingDialog>}
    {picker&&<WorkspaceSourcePicker project={project} client={client} kind={kind} assertCurrent={assertCurrent} onClose={()=>setPicker(false)} onChoose={async source=>{await client.addReference(project,{kind:source.kind,sourceId:source.sourceId});assertCurrent();setPicker(false);await refresh();}}/>}
    {removing&&<MessagingDialog open compact title={t('unlinkSource')} onClose={()=>{if(!busy)setRemoving(null);}} busy={busy} footer={<><button type='button' disabled={busy} onClick={()=>setRemoving(null)}>{t('cancelAction')}</button><button type='button' disabled={busy} className={styles.danger} onClick={()=>void remove()}>{t('unlinkSource')}</button></>}><p>{t('unlinkSourceHint')}</p></MessagingDialog>}
  </div>;
}

function ReferenceRow({project,reference,removed,onDirty,canEdit,busy,client,assertCurrent,onSaved,onRemove}:{project:WorkspaceBrowserProject;reference:WorkspaceProjectReference;removed:boolean;onDirty:(id:string,dirty:boolean)=>void;canEdit:boolean;busy:boolean;client:WorkspaceProjectClient;assertCurrent:()=>void;onSaved:(reference:WorkspaceProjectReference)=>void;onRemove:()=>void}){
  const t=useTranslations('BrowserWorkspace'),p=useTranslations('WorkspacePlanning'),source=reference.source,navigate=usePlanningNavigation();
  const initial={role:reference.role,note:reference.note};
  const [draft,setDraft]=useState({value:initial,ack:initial,revision:reference.revision,observed:reference.revision}),[saving,setSaving]=useState(false),[error,setErrorKey]=useState('');
  if(draft.observed!==reference.revision)setDraft(draft.value===draft.ack?{value:initial,ack:initial,revision:reference.revision,observed:reference.revision}:{...draft,observed:reference.revision});
  const [wasRemoved,setWasRemoved]=useState(removed);
  if(removed&&!wasRemoved){
    setWasRemoved(true);
    // Recovery contains only locally changed fields, never unchanged saved notes.
    setDraft(previous=>({...previous,value:{role:previous.value.role!==previous.ack.role?previous.value.role:'',note:previous.value.note!==previous.ack.note?previous.value.note:''},ack:{role:'',note:''}}));
  }
  const {value,ack}=draft;
  useLayoutEffect(()=>{onDirty(reference.id,value!==ack);return()=>onDirty(reference.id,false);},[onDirty,reference.id,value,ack]);
  const setValue=(next:typeof value)=>setDraft(previous=>({...previous,value:next}));
  const pending=useRef(false),alive=useRef(true);useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useExistingDraftProtection({value,ready:true,busy:busy||saving,enabled:canEdit||value!==ack,saved:()=>value===ack,save});
  async function save():Promise<boolean>{
    if(!canEdit){setErrorKey(removed?'conflict':'permissionLost');return false;}if(pending.current||busy)return false;pending.current=true;setSaving(true);setErrorKey('');
    try{const fresh=await client.updateReference(project,{...reference,revision:draft.revision},value);assertCurrent();if(!alive.current)return false;// The navigation guard must observe the acknowledged value and idle state before save resolves.
      flushSync(()=>{setDraft({value,ack:value,revision:fresh.revision,observed:fresh.revision});setSaving(false);onSaved(fresh);});return true;}
    catch(cause){if(alive.current)setErrorKey(errorKey(cause));return false;}
    finally{pending.current=false;if(alive.current)setSaving(false);}
  }
  return <article className={styles.referenceCard}>
    <header>{source?.image&&<MediaImage src={source.image} alt="" width={64} height={64} className={styles.referenceImage}/>}<div><h2>{source?.title??t('sourceUnavailable')}</h2>{source?.publication&&<span className={styles.hint}>{t('sourcePublication_'+source.publication)}</span>}</div>{canEdit&&<button type="button" disabled={busy||saving} aria-label={t('unlinkSource')} onClick={()=>navigate(onRemove)}><Trash2 size={17}/></button>}</header>
    {source?<div className={styles.toolstrip}>{(!source.publication||source.publication==='public')&&<WorkspacePlanningLink className={styles.quietLink} href={source.href}>{t('openSource')}<ExternalLink size={15}/></WorkspacePlanningLink>}{source.editHref&&<WorkspacePlanningLink className={styles.quietLink} href={source.editHref}>{t('editSourceOriginal')}</WorkspacePlanningLink>}{source.previewHref&&<WorkspacePlanningLink className={styles.quietLink} href={source.previewHref}>{t('previewSource')}</WorkspacePlanningLink>}</div>:<p className={styles.hint}>{t('sourceUnavailableHint')}</p>}
    {canEdit||value!==ack?<details className={styles.cardMetadata}><summary>{t('projectOnlyNotes')}</summary><form className={styles.referenceForm} onSubmit={event=>{event.preventDefault();void save();}}><label>{t('projectSourceNote')}<textarea aria-label={t('projectSourceNote')} maxLength={2000} value={value.note} disabled={busy||saving} readOnly={!canEdit} onChange={event=>{setValue({...value,note:event.target.value});}}/></label><p className={styles.hint}>{t('projectOnlyNotesHint')}</p>{!canEdit&&<p role='alert'>{t(removed?'conflict':'readOnly')}</p>}{error&&<p role="alert">{error==='conflict'?p('conflict'):t(error)}</p>}<button type="submit" disabled={busy||saving}>{t('save')}</button></form></details>:<>{reference.note&&<p className={styles.boardDescription}>{reference.note}</p>}</>}
  </article>;
}

export function WorkspaceSourcePicker({project,client,kind,inviteOnly=false,assertCurrent,onChoose,onClose,children}:{project:WorkspaceBrowserProject;client:WorkspaceProjectClient;kind:WorkspaceProjectSourceKind;inviteOnly?:boolean;assertCurrent:()=>void;onChoose:(source:WorkspaceProjectSource)=>Promise<void>;onClose:()=>void;children?:ReactNode}){
  const t=useTranslations('BrowserWorkspace'),p=useTranslations('WorkspacePlanning'),nav=useTranslations('nav'),[query,setQuery]=useState(''),[own,setOwn]=useState(false),[items,setItems]=useState<WorkspaceProjectSource[]>([]),[cursor,setCursor]=useState<string|null>(null),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setErrorKey]=useState(''),[retry,setRetry]=useState(0);
  const generation=useRef(0),pending=useRef(false),seen=useRef(new Set<string>()),current=useRef({assertCurrent,onClose});
  useLayoutEffect(()=>{current.current={assertCurrent,onClose};});
  useEffect(()=>{const sequence=generation;const hide=()=>{if(document.visibilityState==='hidden')current.current.onClose();};document.addEventListener('visibilitychange',hide);return()=>{sequence.current++;document.removeEventListener('visibilitychange',hide);};},[]);
  const list=useCallback((next?:string)=>client.searchSources(project,{kind,search:query.trim(),own:kind==='crew'?undefined:own,cursor:next}),[client,project,kind,query,own]);
  useEffect(()=>{
    const sequence=generation,request=++sequence.current;seen.current.clear();pending.current=true;
    const timer=window.setTimeout(()=>{setBusy(true);setItems([]);setCursor(null);setErrorKey('');void list().then(page=>{current.current.assertCurrent();if(request!==generation.current)return;setItems(page.sources);setCursor(page.nextCursor);}).catch(cause=>{if(request===generation.current)setErrorKey(errorKey(cause));}).finally(()=>{if(request===generation.current){setBusy(false);pending.current=false;}});},query?250:0);
    return()=>{window.clearTimeout(timer);sequence.current++;};
  },[list,query,retry]);
  async function more(){
    if(!cursor||pending.current)return;const request=generation.current,next=cursor;pending.current=true;setBusy(true);setErrorKey('');
    try{if(seen.current.has(next))throw new Error('Repeated source page');const page=await list(next);assertCurrent();if(request!==generation.current)return;if(page.nextCursor===next||page.nextCursor&&seen.current.has(page.nextCursor))throw new Error('Repeated source page');seen.current.add(next);setItems(previous=>[...previous,...page.sources.filter(source=>!previous.some(old=>old.kind===source.kind&&old.sourceId===source.sourceId))]);setCursor(page.nextCursor);}
    catch(cause){if(request===generation.current){setErrorKey(errorKey(cause));if([401,403,404].includes((cause as {status?:number}).status??0)){setItems([]);setCursor(null);}}}
    finally{if(request===generation.current){pending.current=false;setBusy(false);}}
  }
  async function choose(source:WorkspaceProjectSource){if(pending.current)return;pending.current=true;setSaving(true);setErrorKey('');const request=generation.current;try{assertCurrent();await onChoose(source);}catch(cause){if(request===generation.current)setErrorKey(errorKey(cause));}finally{if(request===generation.current){pending.current=false;setSaving(false);}}}
  return <MessagingDialog open title={t(inviteOnly?'chooseProjectMember':'linkExistingSource')} onClose={()=>{if(!saving)onClose();}} busy={saving} className={styles.mediaPicker}>
    {children}<p className={styles.hint}>{t(inviteOnly?'workspacePilotInviteHint':'projectSourcesHint')}</p><label className={styles.imageSearch}><Search size={18}/><span className="sr-only">{t('searchProjectSources')}</span><input type="search" maxLength={120} disabled={saving} value={query} placeholder={t('searchProjectSources')} onChange={event=>{generation.current++;setItems([]);setCursor(null);setBusy(true);setQuery(event.target.value);}}/></label>
    {!inviteOnly&&kind!=='crew'&&<div className={styles.toolstrip}><Link className={styles.quietLink} href={`/inserat?group=${kind==='location'?'drehorte':'marktplatz'}`}>{nav('createListing')}</Link><Link className={styles.quietLink} href='/dashboard?tab=listings'>{nav('myOffers')}</Link></div>}
    {kind!=='crew'&&<label className={styles.checkboxLabel}><input type="checkbox" disabled={saving} checked={own} onChange={event=>{generation.current++;setItems([]);setCursor(null);setBusy(true);setOwn(event.target.checked);}}/>{t('onlyMySources')}</label>}
    {error&&<div role="alert" className={styles.error}>{error==='conflict'?p('conflict'):t(error)}<button type="button" disabled={busy||saving} onClick={()=>setRetry(value=>value+1)}>{t('refresh')}</button></div>}
    <div className={styles.sourceResults}>{items.map(source=><article key={source.kind+source.sourceId}><div>{source.image&&<MediaImage src={source.image} alt="" width={48} height={48}/>}<strong>{source.title}</strong></div><button type="button" disabled={busy||saving||inviteOnly&&!source.canInvite} onClick={()=>void choose(source)}><Link2 size={16}/>{t(inviteOnly?'chooseMember':'linkSource')}</button>{inviteOnly&&!source.canInvite&&<p className={styles.hint}>{t('workspaceInviteUnavailable')}</p>}</article>)}</div>
    {busy&&<p role="status">{t('loading')}</p>}{!busy&&!error&&!items.length&&<p className={styles.emptyMessage}>{t('noMatchingSources')}</p>}{cursor&&<button type="button" disabled={busy||saving} onClick={()=>void more()}>{t('moreFiles')}</button>}
  </MessagingDialog>;
}
