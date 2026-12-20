'use client';
import {useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import CompanyLogoBackgroundField from '@/components/CompanyLogoBackgroundField';
import MediaImage from '@/components/MediaImage';
import {ArrowUp,ArrowDown,ImagePlus,Video,Trash2} from 'lucide-react';
import {importShotClip} from '@/lib/shots-video-client';
import s from './School.module.css';
import {SCHOOL_KINDS, COURSE_KINDS, courseFields, schoolGallery, schoolVideoUrl, type SchoolMedium, type SchoolDetails, type SchoolCourse} from '@/lib/schools';

import {SCHOOL_SUBJECTS, schoolSubjectIds, schoolMatchesSearch} from '@/lib/school-subjects';

const field = 'mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-text-primary';
export default function SchoolFields({value, onChange, disabled, onBusy, onError}: {value: SchoolDetails; onChange: (value: SchoolDetails) => void; disabled: boolean; onBusy: (value: boolean) => void; onError: () => void}) {
  const t = useTranslations('Schools'), org = useTranslations('Organizations');
  const pending = useRef(false);
  const [subjectQuery, setSubjectQuery] = useState('');
  const selected = schoolSubjectIds(value.subjectIds);
  const media = schoolGallery(value);
  const [videoError,setVideoError] = useState(false);
  const [project,setProject] = useState('');
  const [badProject,setBadProject] = useState(false);
  function addProject() {
    const match = /^https:\/\/(?:www\.)?cinegenius\.co\/projects\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/?(?:[?#].*)?$/i.exec(project.trim());
    setBadProject(!match);
    if (!match) return;
    onChange({...value,projectIds:[...new Set([...(value.projectIds??[]),match[1].toLowerCase()])]});
    setProject('');
  }
  function gallery(next:SchoolMedium[]) {
    onChange({...value,cover:next[0]?.url ?? '',images:next.map(m=>m.url),media:next});
  }
  function move(index:number, by:number) {
    const next = [...media];
    const [item] = next.splice(index,1);
    next.splice(index+by,0,item);
    gallery(next);
  }
  const course = (id: string, patch: Partial<SchoolCourse>) => onChange({...value, courses: value.courses.map(c => c.id === id ? {...c, ...patch} : c)});
  async function upload(files: FileList | null) {
    if (!files?.length || disabled || pending.current) return;
    pending.current = true; onBusy(true);
    setVideoError(false);
    const next = [...media];
    let video = false;
    try {
      for (const file of [...files].slice(0, 8 - media.length)) {
        const data = new FormData();
        video = file.type.startsWith('video/');
        if (video) {
          const poster = await importShotClip(file,AbortSignal.timeout(20000));
          data.append('video',file);
          data.append('poster',poster.blob,'poster.jpg');
        } else data.append('file',file);
        const response = await fetch(video?'/api/media/school-video':'/api/upload', {method:'POST',body:data,signal:AbortSignal.timeout(30000)});
        const result = await response.json();
        if (!response.ok || typeof result.url !== 'string') throw new Error('upload');
        next.push({url:result.url,video,title:''});
        gallery([...next]);
      }
    } catch { if (video) setVideoError(true); else onError(); }
    finally { pending.current = false; onBusy(false); }
  }
  return <div className="min-w-0 space-y-5">
    <CompanyLogoBackgroundField value={value.logoBackground ?? "none"} onChange={logoBackground => onChange({...value, logoBackground})}/>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm">{t('kind')}<select className={field} value={value.kind} onChange={e => onChange({...value, kind: e.target.value as SchoolDetails['kind']})}>{SCHOOL_KINDS.map(k => <option key={k} value={k}>{t(`kinds.${k}`)}</option>)}</select></label>
      <label className="text-sm">{t('subjectNotes')}<input className={field} maxLength={500} value={value.subjects} onChange={e => onChange({...value, subjects: e.target.value})}/></label>
    </div>
    <fieldset className="min-w-0 rounded-xl border border-border p-4" disabled={disabled}>
      <legend className="px-1 text-sm font-semibold">{t('subjects')}</legend>
      <p className="text-xs leading-5 text-text-muted">{t('subjectHelp')}</p>
      <label className="mt-3 block text-sm">{t('search')}<input type="search" value={subjectQuery} onChange={e => setSubjectQuery(e.target.value)} className={field}/></label>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">{SCHOOL_SUBJECTS.filter(id => selected.includes(id) || schoolMatchesSearch({name: '', city: null, subjects: '', subjectIds: [id]}, subjectQuery, id => t(`disciplines.${id}`))).map(id => <label key={id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-sm leading-5 ${selected.includes(id) ? 'border-gold/50 bg-gold/10 text-gold' : 'border-border text-text-secondary'} focus-within:outline-2 focus-within:outline-gold`}>
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-gold" checked={selected.includes(id)} onChange={e => onChange({...value, subjectIds: e.target.checked ? [...selected, id] : selected.filter(item => item !== id)})}/>{t(`disciplines.${id}`)}
      </label>)}</div>
    </fieldset>
    <fieldset className={'min-w-0 '+s.editor} disabled={disabled}>
      <h3 className="mb-3 text-lg font-bold">{t('images')} · {media.length}/8</h3>
      {media.length < 8 && <div className={s.mediaButtons} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();void upload(event.dataTransfer.files);}}>
        <label><ImagePlus size={17}/>{org('uploadImage')}<input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{void upload(e.target.files);e.currentTarget.value='';}}/></label>
        <label><Video size={17}/>{t('video')}<input className="sr-only" type="file" multiple accept="video/mp4" onChange={e=>{void upload(e.target.files);e.currentTarget.value='';}}/></label>
        <p className="w-full text-xs">{t('imageHelp')}</p>
      </div>}
      {videoError && <p role="alert" className="text-sm text-red-800">{org('saveError')} {t('imageHelp')}</p>}
      {media.map((m,i)=><div className={s.editRow} key={m.url}>
        <div className="relative aspect-video overflow-hidden rounded-lg">{m.video ?
          <video className="h-full w-full" controls playsInline preload="none" src={schoolVideoUrl(m.url)} poster={m.url} aria-label={m.title || t('video')}/> :
          <MediaImage src={m.url} alt={m.title} fill sizes="100px" className="object-contain"/>}</div>
        <label className="min-w-0 text-xs">{m.video?t('video'):t('photo')} {i+1}{i===0?' · '+t('cover'):''}
          <input aria-label={org('title')+' '+(i+1)} placeholder={org('title')} maxLength={160} value={m.title} onChange={e=>gallery(media.map(item=>item===m?{...m,title:e.target.value}:item))}/></label>
        <div className="flex">
          <button type="button" aria-label={t('previous')+' '+(i+1)} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={17}/></button>
          <button type="button" aria-label={t('next')+' '+(i+1)} disabled={i===media.length-1} onClick={()=>move(i,1)}><ArrowDown size={17}/></button>
          <button type="button" aria-label={t('remove')+' '+(i+1)} onClick={()=>gallery(media.filter(item=>item!==m))}><Trash2 size={17}/></button>
        </div>
      </div>)}
      <label className="mt-3 block text-sm">{t('showreel')}<input type="url" maxLength={2048} value={value.showreel} onChange={e=>onChange({...value,showreel:e.target.value})}/></label>
    </fieldset>
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className="text-lg font-semibold">{t('films')}</legend>
      {(value.projectIds ?? []).map(id=><div className="flex items-center justify-between gap-2" key={id}>
        <a className="min-h-11 break-all text-sm text-gold" href={'/projects/'+id} target="_blank" rel="noopener noreferrer">/projects/{id}</a>
        <button type="button" className="min-h-11 min-w-11" aria-label={t('remove')+' '+id} onClick={()=>onChange({...value,projectIds:value.projectIds?.filter(p=>p!==id)})}><Trash2 size={18}/></button>
      </div>)}
      {(value.projectIds?.length ?? 0)<12 && <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-48 text-sm">{t('production')} · CineGenius
          <input type="url" className={field} value={project} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addProject();}}} onChange={e=>{setProject(e.target.value);setBadProject(false);}} placeholder={t("projectExample")}/></label>
        <button className="min-h-11 text-sm text-gold" type="button" disabled={!project} onClick={addProject}>{t('addProject')}</button>
      </div>}
      {badProject && <p role="alert">{t('invalid')}</p>}
    </fieldset>
    <fieldset className="min-w-0 space-y-4"><legend className="mb-2 text-lg font-semibold">{t('courses')}</legend>
      {value.courses.map((c, index) => <fieldset key={c.id} className="min-w-0 rounded-xl border border-border p-4"><legend className="max-w-full break-words px-2 text-sm">{c.title || t('courseNumber', {number: index + 1})}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{org('title')}<input required className={field} maxLength={180} value={c.title} onChange={e => course(c.id, {title: e.target.value})}/></label>
          <label className="text-sm">{t('courseKind')}<select className={field} value={c.kind} onChange={e => course(c.id, {kind: e.target.value as SchoolCourse['kind']})}>{COURSE_KINDS.map(k => <option key={k} value={k}>{t(`courseKinds.${k}`)}</option>)}</select></label>
          {(['duration', 'languages', 'qualification'] as const).map(key => <label key={key} className="text-sm">{t(key)}<input className={field} maxLength={key === 'duration' ? 120 : key === 'languages' ? 160 : 180} value={c[key]} onChange={e => course(c.id, {[key]: e.target.value})}/></label>)}
          <label className="text-sm">{org('formatLabel')}<select className={field} value={c.format} onChange={e => course(c.id, {format: e.target.value as SchoolCourse['format']})}>{(['onsite', 'online', 'hybrid'] as const).map(f => <option key={f} value={f}>{org(`format.${f}`)}</option>)}</select></label>
          {(Object.keys(courseFields) as (keyof typeof courseFields)[]).map(key=><label className={key==='description'?'text-sm sm:col-span-2':'text-sm'} key={key}>
            {t(key==='description'?'courseDescription':key)}
            {key==='description' ? <textarea className={field} rows={4} maxLength={courseFields[key]} value={c[key]??''} onChange={e=>course(c.id,{[key]:e.target.value})}/> :
              <input className={field} type={key==='start'||key==='end'?'date':'text'} min={key==='end'?c.start:undefined} required={key==='start' && !!c.end} maxLength={courseFields[key]} value={c[key]??''} onChange={e=>course(c.id,{[key]:e.target.value})}/>}
          </label>)}
          <label className="text-sm sm:col-span-2">{t('applicationUrl')}<input type="url" className={field} maxLength={2048} value={c.applicationUrl} onChange={e => course(c.id, {applicationUrl: e.target.value})}/></label>
        </div>
        <button type="button" className="mt-2 min-h-11 text-sm text-text-secondary" onClick={() => onChange({...value, courses: value.courses.filter(item => item.id !== c.id)})}>{t('removeCourse')}</button>
      </fieldset>)}
      {value.courses.length < 30 && <button type="button" className="min-h-11 rounded-xl border border-border px-4 text-sm text-gold" onClick={() => onChange({...value, courses: [...value.courses, {id: crypto.randomUUID(), title: '', kind: 'degree', duration: '', languages: '', qualification: '', format: 'onsite', applicationUrl: ''}]})}>{t('addCourse')}</button>}
    </fieldset>
  </div>;
}
