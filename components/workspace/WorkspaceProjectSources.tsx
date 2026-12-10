"use client";

import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {useTranslations} from 'next-intl';
import {flushSync} from 'react-dom';
import Link from 'next/link';
import {ExternalLink,Link2,Plus,Search,Trash2} from 'lucide-react';
import MessagingDialog from '@/components/messaging/MessagingDialog';
import MediaImage from '@/components/MediaImage';
import {useFormNavigation} from '@/contexts/FormDraftContext';
import {useExistingDraftProtection} from '@/lib/use-form-draft';
import type {WorkspaceBrowserProject} from '@/lib/workspace-browser-types';
import type {WorkspaceProjectClient,WorkspaceProjectReference,WorkspaceProjectSource,WorkspaceProjectSourceKind} from '@/lib/workspace-project-types';
import styles from './Workspace.module.css';

type Props={project:WorkspaceBrowserProject;client:WorkspaceProjectClient;kind:WorkspaceProjectSourceKind;assertCurrent:()=>void;registerResumeCheck:(check:()=>Promise<void>)=>()=>void};
function errorKey(cause:unknown){const status=(cause as {status?:number})?.status;return status===409?'conflict':[401,403,404].includes(status??0)?'permissionLost':'loadFailed';}

/** Project notes and canonical source data deliberately have separate edit paths. */
export default function WorkspaceProjectSources({project,client,kind,assertCurrent,registerResumeCheck}:Props){
  const t=useTranslations('BrowserWorkspace'),{leave}=useFormNavigation();
  const [references,setReferences]=useState<WorkspaceProjectReference[]>([]),[cursor,setCursor]=useState<string|null>(null),[canEdit,setCanEdit]=useState(false);
  const [busy,setBusy]=useState(true),[error,setErrorKey]=useState(''),[refresh,setRefresh]=useState(0),[picker,setPicker]=useState(false),[removing,setRemoving]=useState<WorkspaceProjectReference|null>(null);
  const generation=useRef(0),pending=useRef(false),seen=useRef(new Set<string>()),latest=useRef(references),dirtyReferences=useRef(new Set<string>());
  const [removedIds,setRemovedIds]=useState<Set<string>>(()=>new Set());
  const reportDirty=useCallback((id:string,dirty:boolean)=>{if(dirty)dirtyReferences.current.add(id);else dirtyReferences.current.delete(id);},[]);
  useLayoutEffect(()=>{latest.current=references;},[references]);
  const projectRef=useRef(project),currentCheck=useRef(assertCurrent);useLayoutEffect(()=>{currentCheck.current=assertCurrent;projectRef.current=project;},[assertCurrent,project]);
  useEffect(()=>{
    const sequence=generation,request=++sequence.current;seen.current.clear();pending.current=true;
    void client.references(projectRef.current,{kind}).then(page=>{
      currentCheck.current();if(request!==generation.current)return;
      setReferences(page.references);setRemovedIds(new Set());setCursor(page.nextCursor);setCanEdit(page.canEdit);setErrorKey('');
    }).catch(cause=>{if(request===generation.current){setReferences([]);setCursor(null);setCanEdit(false);setErrorKey(errorKey(cause));}}).finally(()=>{if(request===generation.current){setBusy(false);pending.current=false;}});
    return()=>{sequence.current++;};
  },[client,project.id,project.scope,project.teamId,kind,refresh]);
  // Resume refreshes current source visibility without replacing unsaved notes.
  useEffect(()=>registerResumeCheck(async()=>{
    const request=++generation.current, wanted=new Set(latest.current.map(item=>item.id)), loaded:WorkspaceProjectReference[]=[];
    const visited=new Set<string>();let next:string|undefined,editable=false;
    pending.current=true;setBusy(true);
    try{
      do{const page=await client.references(projectRef.current,{kind,cursor:next});currentCheck.current();if(request!==generation.current)throw new Error('Source selection changed');
        editable=page.canEdit;loaded.push(...page.references);for(const item of page.references)wanted.delete(item.id);next=page.nextCursor??undefined;
        if(next){if(visited.has(next))throw new Error('Repeated reference page');visited.add(next);}
      }while(next&&wanted.size);
      // A peer may unlink a row while its local note is dirty. Keep only its
      // in-memory editor, with no stale source title/image/links or saved notes.
      const removed=latest.current.filter(item=>wanted.has(item.id)&&dirtyReferences.current.has(item.id)).map(item=>({...item,source:null,state:'unavailable' as const,role:'',note:''}));
      const fresh=[...loaded,...removed];latest.current=fresh;setReferences(fresh);setRemovedIds(new Set(removed.map(item=>item.id)));setCursor(next??null);setCanEdit(editable);setErrorKey('');
    }finally{if(request===generation.current){pending.current=false;setBusy(false);}}
  }),[client,project.id,project.scope,project.teamId,kind,registerResumeCheck]);
  const reload=()=>{setBusy(true);setReferences([]);setCursor(null);setRefresh(value=>value+1);};
  async function more(){
    if(!cursor||pending.current)return;const request=generation.current,next=cursor;pending.current=true;setBusy(true);setErrorKey('');
    try{
      if(seen.current.has(next))throw new Error('Repeated reference page');
      const page=await client.references(projectRef.current,{kind,cursor:next});assertCurrent();if(request!==generation.current)return;
      if(page.nextCursor===next||page.nextCursor&&seen.current.has(page.nextCursor))throw new Error('Repeated reference page');
      seen.current.add(next);setReferences(previous=>[...previous,...page.references.filter(item=>!previous.some(existing=>existing.id===item.id))]);setCursor(page.nextCursor);setCanEdit(page.canEdit);
    }catch(cause){if(request===generation.current){setErrorKey(errorKey(cause));if([401,403,404].includes((cause as {status?:number}).status??0)){setReferences([]);setCursor(null);setCanEdit(false);}}}
    finally{if(request===generation.current){setBusy(false);pending.current=false;}}
  }
  async function remove(){
    if(!removing||pending.current)return;const request=generation.current;pending.current=true;setBusy(true);setErrorKey('');
    try{await client.removeReference(project,removing);assertCurrent();if(request!==generation.current)return;setRemoving(null);reload();}
    catch(cause){if(request===generation.current)setErrorKey(errorKey(cause));}
    finally{if(request===generation.current){setBusy(false);pending.current=false;}}
  }
  return <div className={styles.dashboard}>
    <header className={styles.dashboardHeading}><div><span className={styles.eyebrow}>{project.title}</span><h1>{t('projectSources_'+kind)}</h1><p>{t('projectSourcesHint')}</p></div>{canEdit&&<button type="button" className={styles.primary} disabled={busy} onClick={()=>leave(()=>{reload();setPicker(true);},{withinSurface:true})}><Plus size={18}/>{t('linkExistingSource')}</button>}</header>
    {error&&<div role="alert" className={styles.error}>{t(error)}<button type="button" disabled={busy} onClick={()=>leave(reload,{withinSurface:true})}>{t('refresh')}</button></div>}
    {busy&&<p role="status" className={styles.hint}>{t('loading')}</p>}
    <div className={styles.referenceList}>{references.map(reference=><ReferenceRow key={reference.id} project={project} reference={reference} removed={removedIds.has(reference.id)} onDirty={reportDirty} canEdit={canEdit&&!removedIds.has(reference.id)} busy={busy} client={client} assertCurrent={assertCurrent} onSaved={fresh=>{latest.current=latest.current.map(item=>item.id===fresh.id?fresh:item);setReferences(latest.current);}} onRemove={()=>leave(()=>{const selected=latest.current.find(item=>item.id===reference.id);reload();if(selected)setRemoving(selected);},{withinSurface:true})}/>)}</div>
    {!busy&&!error&&!references.length&&<p className={styles.emptyMessage}>{t('noProjectSources')}</p>}
    {cursor&&<button type="button" disabled={busy} onClick={()=>void more()}>{t('moreFiles')}</button>}
    {picker&&<WorkspaceSourcePicker project={project} client={client} kind={kind} assertCurrent={assertCurrent} onClose={()=>setPicker(false)} onChoose={async source=>{await client.addReference(project,{kind:source.kind,sourceId:source.sourceId});assertCurrent();setPicker(false);reload();}}/>}
    {removing&&<MessagingDialog open compact title={t('unlinkSource')} onClose={()=>{if(!busy)setRemoving(null);}} busy={busy} footer={<><button type="button" disabled={busy} onClick={()=>setRemoving(null)}>{t('cancelAction')}</button><button type="button" disabled={busy} className={styles.danger} onClick={()=>void remove()}>{t('unlinkSource')}</button></>}><p>{t('unlinkSourceHint')}</p></MessagingDialog>}
  </div>;
}

function ReferenceRow({project,reference,removed,onDirty,canEdit,busy,client,assertCurrent,onSaved,onRemove}:{project:WorkspaceBrowserProject;reference:WorkspaceProjectReference;removed:boolean;onDirty:(id:string,dirty:boolean)=>void;canEdit:boolean;busy:boolean;client:WorkspaceProjectClient;assertCurrent:()=>void;onSaved:(reference:WorkspaceProjectReference)=>void;onRemove:()=>void}){
  const t=useTranslations('BrowserWorkspace'),source=reference.source;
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
    <header>{source?.image&&<MediaImage src={source.image} alt="" width={64} height={64} className={styles.referenceImage}/>}<div><h2>{source?.title??t('sourceUnavailable')}</h2>{source?.publication&&<span className={styles.hint}>{t('sourcePublication_'+source.publication)}</span>}</div>{canEdit&&<button type="button" disabled={busy||saving} aria-label={t('unlinkSource')} onClick={onRemove}><Trash2 size={17}/></button>}</header>
    {source?<div className={styles.toolstrip}>{(!source.publication||source.publication==='public')&&<Link className={styles.quietLink} href={source.href}>{t('openSource')}<ExternalLink size={15}/></Link>}{source.editHref&&<Link className={styles.quietLink} href={source.editHref}>{t('editSourceOriginal')}</Link>}{source.previewHref&&<Link className={styles.quietLink} href={source.previewHref}>{t('previewSource')}</Link>}</div>:<p className={styles.hint}>{t('sourceUnavailableHint')}</p>}
    {canEdit||value!==ack?<details className={styles.cardMetadata}><summary>{t('projectOnlyNotes')}</summary><form className={styles.referenceForm} onSubmit={event=>{event.preventDefault();void save();}}><label>{t('projectSourceRole')}<input maxLength={100} value={value.role} disabled={busy||saving} readOnly={!canEdit} onChange={event=>{setValue({...value,role:event.target.value});}}/></label><label>{t('projectSourceNote')}<textarea aria-label={t('projectSourceNote')} maxLength={2000} value={value.note} disabled={busy||saving} readOnly={!canEdit} onChange={event=>{setValue({...value,note:event.target.value});}}/></label><p className={styles.hint}>{t('projectOnlyNotesHint')}</p>{!canEdit&&<p role='alert'>{t(removed?'conflict':'readOnly')}</p>}{error&&<p role="alert">{t(error)}</p>}<button type="submit" disabled={busy||saving}>{t('save')}</button></form></details>:<>{reference.role&&<p>{reference.role}</p>}{reference.note&&<p className={styles.boardDescription}>{reference.note}</p>}</>}
  </article>;
}

export function WorkspaceSourcePicker({project,client,kind,inviteOnly=false,assertCurrent,onChoose,onClose,children}:{project:WorkspaceBrowserProject;client:WorkspaceProjectClient;kind:WorkspaceProjectSourceKind;inviteOnly?:boolean;assertCurrent:()=>void;onChoose:(source:WorkspaceProjectSource)=>Promise<void>;onClose:()=>void;children?:ReactNode}){
  const t=useTranslations('BrowserWorkspace'),nav=useTranslations('nav'),[query,setQuery]=useState(''),[own,setOwn]=useState(false),[items,setItems]=useState<WorkspaceProjectSource[]>([]),[cursor,setCursor]=useState<string|null>(null),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setErrorKey]=useState(''),[retry,setRetry]=useState(0);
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
    {error&&<div role="alert" className={styles.error}>{t(error)}<button type="button" disabled={busy||saving} onClick={()=>setRetry(value=>value+1)}>{t('refresh')}</button></div>}
    <div className={styles.sourceResults}>{items.map(source=><article key={source.kind+source.sourceId}><div>{source.image&&<MediaImage src={source.image} alt="" width={48} height={48}/>}<strong>{source.title}</strong></div><button type="button" disabled={busy||saving||inviteOnly&&!source.canInvite} onClick={()=>void choose(source)}><Link2 size={16}/>{t(inviteOnly?'chooseMember':'linkSource')}</button>{inviteOnly&&!source.canInvite&&<p className={styles.hint}>{t('workspaceInviteUnavailable')}</p>}</article>)}</div>
    {busy&&<p role="status">{t('loading')}</p>}{!busy&&!error&&!items.length&&<p className={styles.emptyMessage}>{t('noMatchingSources')}</p>}{cursor&&<button type="button" disabled={busy||saving} onClick={()=>void more()}>{t('moreFiles')}</button>}
  </MessagingDialog>;
}
