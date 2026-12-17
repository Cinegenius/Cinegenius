'use client';
import {useId} from 'react';
import {useTranslations} from 'next-intl';
import {Plus, Trash2} from 'lucide-react';
import {profileLinkUrl, type ProfileLink} from '@/lib/profile-links';

export default function ProfileLinksEditor({value, onChange, disabled = false, id: fieldId}: {value: ProfileLink[]; onChange: (value: ProfileLink[]) => void; disabled?: boolean; id?: string}) {
  const t = useTranslations('ProfileLinks');
  const id = useId();
  const rows = value.length ? value : [{label:'', url:''}];
  const urls = rows.map(row => profileLinkUrl(row.url));
  const update = (index: number, key: keyof ProfileLink, text: string) => onChange(rows.map((row, i) => i === index ? {...row, [key]: text} : row));
  return <fieldset id={fieldId} tabIndex={-1} disabled={disabled} className="min-w-0 space-y-3" aria-describedby={`${id}-help`}>
    <legend className="mb-2 text-sm font-semibold text-text-primary">{t('title')}</legend>
    <p id={`${id}-help`} className="text-xs leading-relaxed text-text-muted">{t('help')}</p>
    {rows.map((row, i) => {
      const invalid = Boolean((row.label.trim() || row.url.trim()) && (!urls[i] || urls.slice(0, i).includes(urls[i])));
      return <div key={i} className="min-w-0 rounded-xl border border-border bg-bg-secondary p-3">
        <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs text-text-muted">{t('number', {number:i+1})}</span><button type="button" onClick={() => onChange(rows.filter((_, index) => index !== i))} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-text-secondary hover:text-gold" aria-label={t('remove', {number:i+1})}><Trash2 size={16}/></button></div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <label className="min-w-0 text-xs text-text-secondary">{t('label')}<input value={row.label} maxLength={60} onChange={e => update(i,'label',e.target.value)} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary" placeholder={t('example')}/></label>
          <label className="min-w-0 text-xs text-text-secondary">{t('url')}<input value={row.url} maxLength={2000} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => update(i,'url',e.target.value)} aria-invalid={invalid} aria-describedby={invalid ? `${id}-${i}-error` : undefined} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-primary px-3 text-sm text-text-primary" placeholder="https://…"/></label>
        </div>
        {invalid && <p id={`${id}-${i}-error`} role="alert" className="mt-2 text-xs text-error">{t('invalid')}</p>}
      </div>;
    })}
    {rows.length < 2 && <button type="button" onClick={() => onChange([...rows, {label:'',url:''}])} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-gold"><Plus size={16}/>{t('add')}</button>}
  </fieldset>;
}
