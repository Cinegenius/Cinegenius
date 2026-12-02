'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { productionFields, type ProductionContext, type ProductionDetails } from '@/lib/listing-production-details';

export default function ListingProductionFields({ context, value, onChange }: {
  context: ProductionContext; value: ProductionDetails; onChange: (value: ProductionDetails) => void;
}) {
  const t = useTranslations('ListingProduction'), id = useId();
  const fields = productionFields(context), groups = [...new Set(fields.map(field => field.group))];
  const control = 'min-h-11 w-full min-w-0 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-base text-text-primary focus-visible:outline-2 focus-visible:outline-gold';
  return <div className="min-w-0 space-y-3" data-production-fields={context}>
    <p id={`${id}-help`} className="text-xs leading-5 text-text-muted">{t('help')}</p>
    {groups.map(group => <details key={group} className="min-w-0 rounded-xl border border-border p-3">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-text-primary">{t(`groups.${group}`)}</summary>
      <div className="mt-3 grid min-w-0 gap-4 sm:grid-cols-2">{fields.filter(field => field.group === group).map(field => <label key={field.id} className="block min-w-0 space-y-2 text-sm text-text-secondary">
        <span id={`${id}-${field.id}-label`}>{t(`fields.${field.id}`)}</span>
        {field.options ? <select className={`${control} cg-form-select`} value={value[field.id] ?? ''} aria-labelledby={`${id}-${field.id}-label`} aria-describedby={`${id}-help`} onChange={event => onChange({ ...value, [field.id]: event.target.value })}>
          <option value="">{t('notSpecified')}</option>
          {field.options.map(option => <option key={option} value={option}>{t(`options.${option}`)}</option>)}
        </select> : <textarea className={`${control} resize-y`} rows={2} maxLength={field.max} value={value[field.id] ?? ''} aria-labelledby={`${id}-${field.id}-label`} aria-describedby={`${id}-help`} onChange={event => onChange({ ...value, [field.id]: event.target.value })} />}
      </label>)}</div>
    </details>)}
  </div>;
}
