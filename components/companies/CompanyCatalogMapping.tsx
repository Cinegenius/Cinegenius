'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Sparkles } from 'lucide-react';
import { requiredCatalogHeaders } from '@/lib/company-catalog';
import { marketplaceCategory } from '@/lib/marketplaceCategories';
import { marketplaceCategoryLabel } from '@/lib/marketplace-offer';
import { CATALOG_ASSIST_LIMIT, catalogAssistTargets, eligibleCatalogLabel } from '@/lib/company-catalog-assist-policy';
import { applyCatalogMapping, type inspectCatalogMapping } from '@/lib/company-catalog-mapping';

type Props = {
  account: string;
  companyId: string;
  csv: string;
  mapping: ReturnType<typeof inspectCatalogMapping>;
  onApply: (text: string) => void;
};
type Choices = Record<number, string>;
type Feedback = 'aiUnavailable' | 'aiLimited' | 'aiEmpty' | 'aiInvalid' | 'aiReview';
const button = 'inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-medium disabled:opacity-50';

// The generic accessory groups otherwise share the same name in each department.
export function catalogCategoryTitle(id: string, t: (key: string) => string) {
  const title = marketplaceCategoryLabel(id, t);
  const department = id.endsWith('-other') && marketplaceCategory(id)?.department;
  return department ? t('categories.' + department) + ' – ' + title : title;
}

export default function CompanyCatalogMapping({ account, companyId, csv, mapping, onApply }: Props) {
  const t = useTranslations('CompanyCatalog');
  const taxonomy = useTranslations('MarketplaceCatalog');
  const [confirmedHeader, setConfirmedHeader] = useState(false);
  const [page, setPage] = useState(0);
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const [choices, setChoices] = useState<Choices>({});
  const [suggested, setSuggested] = useState<Choices>({});
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  // When required headers are missing, no cell values can be offered as categories.
  const kind = mapping.categories.length ? 'category' : 'header';
  // The first row may be an item if no required column could be identified.
  const needsConfirmation = kind === 'header' && requiredCatalogHeaders.every(id => mapping.available.includes(id));
  const ready = !needsConfirmation || confirmedHeader;
  const labels = kind === 'category'
    ? mapping.categories.map((label, index) => ({ label, index }))
    : mapping.headers;
  const targets = kind === 'category'
    ? catalogAssistTargets(kind).map(({ id }) => ({ id, label: catalogCategoryTitle(id, taxonomy) }))
    : mapping.available.map(id => ({ id, label: t(`aiFields.${id}`) }));
  const start = page * CATALOG_ASSIST_LIMIT;
  const visible = labels.slice(start, start + CATALOG_ASSIST_LIMIT);
  const eligible = (label: string) => eligibleCatalogLabel(label)
    && (kind === 'category' || mapping.headers.filter(row => row.label === label).length === 1);
  const canSuggest = visible.some(row => eligible(row.label) && !choices[row.index]);
  const selected = visible.filter(row => checked.has(row.index) && eligible(row.label) && !choices[row.index]);
  const changes = Object.entries(choices).filter(([, value]) => value).map(([index, target]) => ({ index: Number(index), target }));
  const taken = new Set(kind === 'header' ? changes.map(c => c.target) : []);

  async function suggest() {
    if (!ready || loading || !selected.length) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/company-catalog/assist', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(28_000)]),
        body: JSON.stringify({ account, company_id: companyId, kind, labels: selected.map(x => x.label), consent: true }),
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setFeedback(response.status === 429 ? 'aiLimited' : 'aiUnavailable');
        return;
      }
      const { suggestions } = await response.json();
      if (controller.signal.aborted) return;
      const next: Choices = {};
      const reserved = new Set(taken);
      for (const item of suggestions) {
        const source = Number.isInteger(item.index) && selected[item.index];
        if (!source || choices[source.index] || !targets.some(t => t.id === item.target) || reserved.has(item.target)) continue;
        next[source.index] = item.target;
        if (kind === 'header') reserved.add(item.target);
      }
      setChoices({ ...choices, ...next });
      setSuggested({ ...suggested, ...next });
      setChecked(new Set());
      setFeedback(Object.keys(next).length ? 'aiReview' : 'aiEmpty');
    } catch {
      if (!controller.signal.aborted) setFeedback('aiUnavailable');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function apply() {
    if (!ready || loading) return;
    try { onApply(applyCatalogMapping(csv, kind, changes)); }
    catch { setFeedback('aiInvalid'); }
  }

  function showPage(nextPage: number) {
    setPage(nextPage);
    setChecked(new Set());
    setFeedback(null);
  }

  return <div className="min-w-0 space-y-3 text-sm" data-catalog-mapping={kind}>
    <div className="space-y-1">
      <h4 className="font-semibold">{kind === 'header' ? t('aiHeaders') : t('aiCategories')} · {labels.length}</h4>
      <p className="text-text-secondary">{t('aiIntro')}</p>
      <p className="text-text-secondary">{kind === 'header' ? t('aiExplainHeader') : t('aiExplainCategory')}</p>
    </div>
    {needsConfirmation && <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border p-3">
      <input type="checkbox" className="size-5 shrink-0 accent-gold" checked={confirmedHeader} disabled={loading}
        onChange={event => {
          setConfirmedHeader(event.target.checked);
          setChecked(new Set());
          setChoices({});
          setSuggested({});
          setFeedback(null);
        }} />
      {t('aiHeaderConfirm')}
    </label>}
    {canSuggest &&
      <p className="text-xs leading-5 text-text-secondary">{t('aiConsent')}</p>}
    <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-xl border border-border bg-bg-primary px-3">
      {visible.map(({ label, index }) => {
        const canSend = eligible(label);
        const source = kind === 'header' ? t('aiColumn', { number: index + 1 }) + ' · ' + label : label;
        const value = choices[index] || '';
        return <li key={index} className="space-y-1 py-2">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3">
            <bdi className="min-w-0 font-medium [overflow-wrap:anywhere]">{source}</bdi>
            {canSend && !value ? <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs text-text-secondary">
              <input type="checkbox" className="size-5 shrink-0 accent-gold" disabled={!ready || loading}
                aria-label={t('aiSendLabel') + ' · ' + source}
                checked={checked.has(index)} onChange={event => {
                  const next = new Set(checked);
                  if (event.target.checked) next.add(index); else next.delete(index);
                  setChecked(next);
                }} />
              {t('aiSendLabel')}
            </label> : !canSend ? <span className="text-xs text-text-muted">{t('aiManualOnly')}</span>
              : suggested[index] === value && <span className="text-xs font-medium text-gold">{t('aiSuggested')}</span>}
          </div>
          <select className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-border bg-bg-secondary px-2 text-text-primary"
            aria-label={source} value={value} disabled={!ready || loading} onChange={event => {
              setChoices({ ...choices, [index]: event.target.value });
              const next = new Set(checked);
              next.delete(index);
              setChecked(next);
              setFeedback(null);
            }}>
            <option value="">{t('aiPick')}</option>
            {targets.map(target => <option key={target.id} value={target.id}
              disabled={target.id !== value && taken.has(target.id)}>{target.label}</option>)}
          </select>
        </li>;
      })}
    </ul>
    {labels.length > CATALOG_ASSIST_LIMIT && <div className="space-y-2">
      <p className="text-xs text-text-secondary">{t('aiBatch', { count: CATALOG_ASSIST_LIMIT })}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={button} disabled={loading || !page} onClick={() => showPage(page - 1)}>{t('previous')}</button>
        <span>{page + 1} / {Math.ceil(labels.length / CATALOG_ASSIST_LIMIT)}</span>
        <button type="button" className={button} disabled={loading || start + visible.length >= labels.length} onClick={() => showPage(page + 1)}>{t('next')}</button>
      </div>
    </div>}
    {canSuggest && <>
      <button className={button + ' w-full text-gold sm:w-auto'} type="button" disabled={!ready || loading || !selected.length} onClick={suggest}>
        <Sparkles aria-hidden="true" className="size-4 shrink-0" />
        <span>{t('aiSuggest')}{selected.length > 0 && ' · ' + selected.length}</span>
      </button>
    </>}
    <div role="status" aria-live="polite" className="text-text-secondary">
      {loading ? t('aiLoading') : feedback && t(feedback)}
    </div>
    {!!changes.length && <button className={button + ' w-full bg-gold text-bg-secondary sm:w-auto'} type="button" disabled={loading} onClick={apply}>
      {t('aiApply')} · {changes.length}<ArrowRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
    </button>}
  </div>;
}
