'use client';

import {useLayoutEffect, useRef, useState} from 'react';
import {useAuth} from '@clerk/nextjs';
import {useLocale, useTranslations} from 'next-intl';
import {Images, X} from 'lucide-react';
import CurrencySelect from '@/components/CurrencySelect';
import FormDraftStatus from '@/components/FormDraftStatus';
import MediaImage from '@/components/MediaImage';
import {useFormDraft} from '@/lib/use-form-draft';
import {isOwnedProtectedMedia} from '@/lib/protected-media';
import {MAX_COMPANY_GALLERY_IMAGES} from '@/lib/company-media';
import {compressImage, MAX_FUNCTION_UPLOAD_BYTES} from '@/lib/compressImage';
import {uploadFundusImage} from '@/lib/fundus-upload';
import CompanyCatalogCategory from './CompanyCatalogCategory';
import {
  appendCatalogPhoto, changeDefaultCategory, changePhotoCategory, matchesPhotoDraft,
  MAX_PHOTO_ARTICLES, photoDescription, photoSaveRequest, photoSpecs, restoreCatalogPhotos,
  type CatalogPhotoDraft, type PhotoArticle, type PhotoSpec, type PhotoSave,
} from '@/lib/company-catalog-photos';
import {catalogCategoryTitle} from './CompanyCatalogMapping';

const control = 'mt-1 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-base text-text-primary';
const button = 'inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-center text-sm font-semibold whitespace-normal [overflow-wrap:anywhere] disabled:opacity-50';
const label = 'block min-w-0 text-sm text-text-secondary';
type Props = {
  companyId: string;
  categories?: string[];
  account: string;
  onClose: () => void;
  onSaved: (complete: boolean) => void;
};

export default function CompanyCatalogPhotos({companyId, categories, account, onClose, onSaved}: Props) {
  const locale = useLocale();
  const ui = useTranslations(), t = useTranslations('FundusCompany'), catalog = useTranslations('CompanyCatalog');
  const market = useTranslations('MarketplaceOffer'), taxonomy = useTranslations('MarketplaceCatalog');
  const specLabel = (key: PhotoSpec) => ui('Fundus.spec.' + key);
  const [value, setValue] = useState<CatalogPhotoDraft>({separate: false, category: '', mode: 'rent', currency: 'EUR', rows: []});
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [uploading, setUploading] = useState(false);
  const uploadController = useRef<AbortController | null>(null);
  const pending = useRef(false), owner = useRef<string | null | undefined>(undefined);
  const {userId} = useAuth();
  const same = account === userId;
  // The parent keys the entire manager by actor and company. Stop between images and between writes on account changes.
  useLayoutEffect(() => {
    owner.current = userId;
    return () => {owner.current = undefined; uploadController.current?.abort();};
  }, [userId]);
  const draft = useFormDraft({
    formKey: 'company-catalog:' + companyId + ':photos', value, restore: setValue,
    merge: (base, saved) => restoreCatalogPhotos(base, saved, account), enabled: same, busy: !!progress,
  });
  const disabled = !!progress || !same || !draft.loaded;
  const max = value.separate ? MAX_PHOTO_ARTICLES : MAX_COMPANY_GALLERY_IMAGES;
  const remaining = max - (value.separate ? value.rows.length : value.rows[0]?.images.length ?? 0);

  function patch(row: PhotoArticle, changes: Partial<PhotoArticle>) {
    if (pending.current) return;
    setValue(old => ({...old, rows: old.rows.map(r => r.id === row.id ? {...r, ...changes} : r).filter(r => r.images.length)}));
  }

  async function upload(files: File[]) {
    if (pending.current || disabled || !files.length) return;
    if (files.length > remaining) {setError(t('limit', {count: remaining})); return;}
    pending.current = true;
    setError('');
    const controller = new AbortController();
    uploadController.current = controller;
    setUploading(true);
    let current = '';
    try {
      for (const [index, file] of files.entries()) {
        if (owner.current !== account) return;
        current = file.name;
        setProgress(t('upload', {current: index + 1, total: files.length}));
        const picture = await compressImage(file, {maxBytes: MAX_FUNCTION_UPLOAD_BYTES, translate: ui});
        if (owner.current !== account) return;
        const response = await uploadFundusImage(picture, controller.signal, seconds => {
          const wait = new Intl.NumberFormat(locale, {style: 'unit', unit: 'second'}).format(seconds);
          setProgress(ui('Fundus.limit') + ' · ' + wait);
        });
        const data = await response.json().catch(() => null);
        if (owner.current !== account || controller.signal.aborted) return;
        if (!response.ok || typeof data?.url !== 'string' || !isOwnedProtectedMedia(data.url, account)) {
          setError(current + ' · ' + (data?.error || catalog('unavailable')));
          return;
        }
        const id = crypto.randomUUID();
        setValue(old => appendCatalogPhoto(old, data.url, id));
      }
    } catch {
      if (!controller.signal.aborted && owner.current === account) setError(current + ' · ' + catalog('unavailable'));
    } finally {
      pending.current = false;
      uploadController.current = null;
      if (owner.current === account) {setProgress(''); setUploading(false);}
    }
  }

  async function saveArticle(request: PhotoSave) {
    let error = catalog('unavailable');
    try {
      const response = await fetch('/api/company-catalog', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(request), signal: AbortSignal.timeout(30_000),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && matchesPhotoDraft(data, request)) return '';
      if (typeof data?.error === 'string') error = data.error;
      if (!response.ok && response.status !== 409 && response.status < 500) return error;
    } catch { /* A response may be lost after insertion. Confirm before retrying this id. */ }
    if (owner.current !== account) return error;
    const query = new URLSearchParams({scope: 'manage', company: companyId, item: request.id});
    const found = await fetch('/api/company-catalog?' + query, {cache: 'no-store', signal: AbortSignal.timeout(15_000)});
    const data = await found.json();
    return found.ok && matchesPhotoDraft(data?.data?.[0], request) ? '' : error;
  }

  async function save() {
    if (pending.current || disabled || !value.rows.length) return;
    if (value.rows.some(row => !row.category || !row.name.trim())) {setError(catalog('invalid')); return;}
    pending.current = true;
    setError('');
    let confirmed = 0;
    try {
      // Save stable IDs privately before the first create, including for retries after a reload.
      if (!await draft.flush()) {setError(catalog('unavailable')); return;}
      for (const [index, row] of value.rows.entries()) {
        if (owner.current !== account) return;
        setProgress(t('saving', {current: index + 1, total: value.rows.length}));
        const failure = await saveArticle(photoSaveRequest(companyId, account, value, row, specLabel));
        if (owner.current !== account) return;
        if (failure) {setError(row.name + ' · ' + failure); return;}
        confirmed++;
        setValue(old => ({...old, rows: old.rows.filter(r => r.id !== row.id)}));
      }
      await draft.complete();
    } catch {
      if (owner.current === account) setError(catalog('unavailable'));
    } finally {
      pending.current = false;
      if (owner.current === account) {
        setProgress('');
        if (confirmed) onSaved(confirmed === value.rows.length);
      }
    }
  }

  if (!same) return null;
  return <form data-ph-no-capture data-sentry-mask data-catalog-photos onSubmit={event => {event.preventDefault(); void save();}}
    className="min-w-0 scroll-mt-24 space-y-4 rounded-2xl border border-border bg-bg-secondary p-3 [overflow-wrap:anywhere] sm:p-5">
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-semibold"><Images className="shrink-0 text-gold" aria-hidden="true" size={20}/>{t('start')}</h3>
      <button type="button" className={button} disabled={!!progress} aria-label={catalog('close')} onClick={async () => {
        if (!pending.current && (!draft.loaded || await draft.flush()) && owner.current === account) onClose();
      }}><X size={18} aria-hidden="true"/></button>
    </div>
    <FormDraftStatus draft={draft}/>
    <fieldset className="min-w-0 space-y-4" disabled={disabled}>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        {[false, true].map(separate => <button type="button" key={String(separate)} aria-pressed={value.separate === separate}
          disabled={value.rows.length > 0 && separate !== value.separate}
          className={button + (value.separate === separate ? ' border-gold/50 bg-gold/10 text-gold' : '')}
          onClick={() => setValue(old => ({...old, separate}))}>{t(separate ? 'many' : 'one')}</button>)}
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-3">
        <CompanyCatalogCategory categories={categories} value={value.category} change={category => setValue(old => changeDefaultCategory(old, category))}/>
        <label className={label}>{market('mode')}
          <select className={control} value={value.mode} onChange={e => setValue({...value, mode: e.target.value})}>
            {['rent', 'sale', 'both'].map(mode => <option key={mode} value={mode}>{market(mode)}</option>)}
          </select>
        </label>
      </div>
      <p className="text-sm text-text-secondary">{t('help', {count: max})}</p>
      <label className={button + ' relative w-full overflow-hidden border-dashed border-gold/60 text-gold focus-within:ring-2 focus-within:ring-gold has-disabled:opacity-50'}>
        <Images size={18} aria-hidden="true"/>{t('pick')}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={!remaining}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={e => {const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ''; void upload(files);}}/>
      </label>
    </fieldset>
    {uploading && <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-gold" role="status">{progress}</p>
      <button className={button} type="button" onClick={() => uploadController.current?.abort()}>{ui('ProfilePhotoCrop.cancel')}</button>
    </div>}
    {!!value.rows.length && <fieldset className="min-w-0 space-y-4" disabled={disabled}>
      {value.rows.map(row => <div key={row.id} className="grid min-w-0 items-start gap-4 rounded-xl border border-border bg-bg-primary p-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-wrap items-start gap-2">
          {row.images.map((image, i) => <div key={image} className={i ? 'relative w-16' : 'relative w-full'}>
            <MediaImage src={image} alt="" width={260} height={300}
              className={'w-full rounded-lg bg-bg-secondary object-contain ' + (i ? 'h-20' : row.category === 'kostuem-kleidung' ? 'h-60 sm:h-48' : 'h-40 sm:h-36')}/>
            <button type="button" className="absolute end-0 top-0 flex size-11 items-center justify-center rounded-xl bg-bg-primary/90 text-gold"
              aria-label={catalog('remove') + ' · ' + (row.name || String(value.rows.indexOf(row) + 1)) + ' · ' + (i + 1)}
              onClick={() => patch(row, {images: row.images.filter(url => url !== image)})}><X size={17} aria-hidden="true"/></button>
          </div>)}
        </div>
        <div className="min-w-0 space-y-3">
          <label className={label}>{catalog('name')}<input className={control} required maxLength={200} value={row.name} onChange={e => patch(row, {name: e.target.value})}/></label>
          <label className={label}>{ui('AdminReview.fields.description')}
            <textarea rows={2} maxLength={500} value={row.description} className={control} onChange={e => patch(row, {description: e.target.value})}/>
          </label>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-gold">{t('details')}{row.category && ' · ' + catalogCategoryTitle(row.category, taxonomy)}</summary>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              {value.separate && value.category && <CompanyCatalogCategory value={row.category} change={category => patch(row, changePhotoCategory(row, category))}/>}
              {photoSpecs(row.category).map(key => <label key={key} className={label}>{specLabel(key)}
                <input value={row.specs[key] ?? ''} className={control} maxLength={key === 'quantity' ? 7 : 80}
                  type={key === 'quantity' ? 'number' : 'text'} min={key === 'quantity' ? 1 : undefined} max={key === 'quantity' ? 1000000 : undefined}
                  onChange={e => patch(row, {specs: {...row.specs, [key]: e.target.value}})}/>
              </label>)}
            </div>
          </details>
          {photoDescription(row, specLabel) !== row.description.trim() && <p className="whitespace-pre-wrap text-sm leading-6 text-text-secondary">{photoDescription(row, specLabel)}</p>}
        </div>
      </div>)}
      <div className="grid gap-3 sm:grid-cols-2">
        <CurrencySelect value={value.currency} onChange={currency => setValue(old => ({...old, currency}))}/>
        <p className="self-center text-sm text-text-secondary">{market('request')} · {market(value.mode)}</p>
      </div>
    </fieldset>}
    {progress && !uploading && <p className="text-sm text-gold" role="status">{progress}</p>}
    {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
    {!!value.rows.length && <>
      <p className="text-sm leading-6 text-text-secondary">{catalog('reviewHelp')}</p>
      <button type="submit" disabled={disabled} className={button + ' w-full bg-gold text-bg-primary sm:w-auto'}>{t('save', {count: value.rows.length})}</button>
    </>}
  </form>;
}
