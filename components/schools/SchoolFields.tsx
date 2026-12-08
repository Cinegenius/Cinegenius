'use client';
import {useRef} from 'react';
import {useTranslations} from 'next-intl';
import CompanyLogoBackgroundField from '@/components/CompanyLogoBackgroundField';
import MediaImage from '@/components/MediaImage';
import {SCHOOL_KINDS, COURSE_KINDS, schoolImages, type SchoolDetails, type SchoolCourse} from '@/lib/schools';

const field = 'mt-1 min-h-11 w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-text-primary';
export default function SchoolFields({value, onChange, disabled, onBusy, onError}: {value: SchoolDetails; onChange: (value: SchoolDetails) => void; disabled: boolean; onBusy: (value: boolean) => void; onError: () => void}) {
  const t = useTranslations('Schools'), org = useTranslations('Organizations');
  const pending = useRef(false);
  const images = schoolImages(value);
  const course = (id: string, patch: Partial<SchoolCourse>) => onChange({...value, courses: value.courses.map(c => c.id === id ? {...c, ...patch} : c)});
  async function upload(files: FileList | null) {
    if (!files?.length || disabled || pending.current) return;
    pending.current = true; onBusy(true);
    let next = value;
    try {
      for (const file of [...files].slice(0, 8 - images.length)) {
        const data = new FormData(); data.append('file', file);
        const response = await fetch('/api/upload', {method: 'POST', body: data, signal: AbortSignal.timeout(30_000)});
        const result = await response.json();
        if (!response.ok || typeof result.url !== 'string') throw new Error('upload');
        next = {...next, cover: next.cover || result.url, images: [...next.images, result.url]};
        onChange(next);
      }
    } catch { onError(); } finally { pending.current = false; onBusy(false); }
  }
  return <div className="min-w-0 space-y-5">
    <CompanyLogoBackgroundField value={value.logoBackground ?? "none"} onChange={logoBackground => onChange({...value, logoBackground})}/>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="text-sm">{t('kind')}<select className={field} value={value.kind} onChange={e => onChange({...value, kind: e.target.value as SchoolDetails['kind']})}>{SCHOOL_KINDS.map(k => <option key={k} value={k}>{t(`kinds.${k}`)}</option>)}</select></label>
      <label className="text-sm">{t('subjects')}<input className={field} maxLength={500} value={value.subjects} onChange={e => onChange({...value, subjects: e.target.value})}/></label>
    </div>
    <fieldset className="min-w-0 rounded-xl border border-border p-4"><legend className="px-1 text-sm">{t('images')}</legend>
      <p className="mb-3 text-xs text-text-muted">{t('imageHelp')}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{images.map(url => <div key={url} className="min-w-0">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-bg-primary"><MediaImage src={url} alt="" fill sizes="160px" className="object-contain"/></div>
        <button type="button" disabled={url === value.cover} className="min-h-11 text-xs text-gold disabled:text-text-muted" onClick={() => onChange({...value, cover: url})}>{url === value.cover ? t('cover') : t('makeCover')}</button>
        <button type="button" className="block min-h-11 text-xs text-text-secondary" onClick={() => onChange({...value, cover: value.cover === url ? images.find(image => image !== url) ?? '' : value.cover, images: images.filter(image => image !== url)})}>{org('removeImage')}</button>
      </div>)}</div>
      {images.length < 8 && <label className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-border px-4 text-sm">{org('uploadImage')}<input className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e => {void upload(e.target.files); e.currentTarget.value = '';}}/></label>}
    </fieldset>
    <label className="block text-sm">{t('showreel')}<input type="url" className={field} maxLength={2048} value={value.showreel} onChange={e => onChange({...value, showreel: e.target.value})}/></label>
    <fieldset className="min-w-0 space-y-4"><legend className="mb-2 text-lg font-semibold">{t('courses')}</legend>
      {value.courses.map((c, index) => <fieldset key={c.id} className="min-w-0 rounded-xl border border-border p-4"><legend className="max-w-full break-words px-2 text-sm">{c.title || t('courseNumber', {number: index + 1})}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{org('title')}<input required className={field} maxLength={180} value={c.title} onChange={e => course(c.id, {title: e.target.value})}/></label>
          <label className="text-sm">{t('courseKind')}<select className={field} value={c.kind} onChange={e => course(c.id, {kind: e.target.value as SchoolCourse['kind']})}>{COURSE_KINDS.map(k => <option key={k} value={k}>{t(`courseKinds.${k}`)}</option>)}</select></label>
          {(['duration', 'languages', 'qualification'] as const).map(key => <label key={key} className="text-sm">{t(key)}<input className={field} maxLength={key === 'duration' ? 120 : key === 'languages' ? 160 : 180} value={c[key]} onChange={e => course(c.id, {[key]: e.target.value})}/></label>)}
          <label className="text-sm">{org('formatLabel')}<select className={field} value={c.format} onChange={e => course(c.id, {format: e.target.value as SchoolCourse['format']})}>{(['onsite', 'online', 'hybrid'] as const).map(f => <option key={f} value={f}>{org(`format.${f}`)}</option>)}</select></label>
          <label className="text-sm sm:col-span-2">{t('applicationUrl')}<input type="url" className={field} maxLength={2048} value={c.applicationUrl} onChange={e => course(c.id, {applicationUrl: e.target.value})}/></label>
        </div>
        <button type="button" className="mt-2 min-h-11 text-sm text-text-secondary" onClick={() => onChange({...value, courses: value.courses.filter(item => item.id !== c.id)})}>{t('removeCourse')}</button>
      </fieldset>)}
      {value.courses.length < 30 && <button type="button" className="min-h-11 rounded-xl border border-border px-4 text-sm text-gold" onClick={() => onChange({...value, courses: [...value.courses, {id: crypto.randomUUID(), title: '', kind: 'degree', duration: '', languages: '', qualification: '', format: 'onsite', applicationUrl: ''}]})}>{t('addCourse')}</button>}
    </fieldset>
  </div>;
}
