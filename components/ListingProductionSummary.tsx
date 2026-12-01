'use client';

import { useTranslations } from 'next-intl';
import { productionFields, publicProductionDetails, type ProductionContext } from '@/lib/listing-production-details';

export default function ListingProductionSummary({ context, value }: { context: ProductionContext; value: unknown }) {
  const t = useTranslations('ListingProduction'), data = publicProductionDetails(value, context);
  const fields = productionFields(context).filter(field => data[field.id]);
  if (!fields.length) return null;
  return <section className="my-5 min-w-0 rounded-xl border border-border bg-bg-secondary p-4" data-production-summary={context}>
    <h2 className="mb-3 text-base font-semibold text-text-primary">{t('title')}</h2>
    {[...new Set(fields.map(field => field.group))].map(group => <div key={group} className="mb-4 last:mb-0">
      <h3 className="mb-2 text-sm font-medium text-text-primary">{t(`groups.${group}`)}</h3>
      <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">{fields.filter(field => field.group === group).map(field => <div key={field.id} className="min-w-0">
        <dt className="text-text-muted">{t(`fields.${field.id}`)}</dt>
        <dd className="whitespace-pre-wrap break-words text-text-secondary [overflow-wrap:anywhere]">{field.options ? t(`options.${data[field.id]}`) : data[field.id]}</dd>
      </div>)}</dl>
    </div>)}
    <p className="mt-3 text-xs leading-5 text-text-muted">{t('supplierValues')}</p>
  </section>;
}
