'use client';

import {memo, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useTranslations} from 'next-intl';
import {catalogCategoryIds} from '@/lib/company-catalog';
import {catalogPhotoKind, photoKinds, type PhotoKind} from '@/lib/company-catalog-photos';
import {DEPARTMENTS, marketplaceOptionSections} from '@/lib/marketplaceCategories';
import {catalogCategoryTitle} from './CompanyCatalogMapping';

const control = 'mt-1 min-h-11 w-full min-w-0 max-w-full rounded-xl border border-border bg-bg-primary px-3 py-2 text-base text-text-primary';
const label = 'block min-w-0 text-sm text-text-secondary';

// Keep the actual list of options scoped to this area, even in a mixed catalogue.
const CategoryOptions = memo(function CategoryOptions({kind, preferred}: {kind: PhotoKind; preferred?: string}) {
  const t = useTranslations('MarketplaceCatalog');
  const departments = DEPARTMENTS.filter(d => d.id !== 'dienstleistungen');
  if (preferred) departments.sort((a, b) => Number(b.id === preferred) - Number(a.id === preferred));
  return <>{departments.flatMap(department => marketplaceOptionSections(department).map(section => {
    const groups = section.groups.filter(group => catalogPhotoKind(group.id) === kind);
    const labelKey = section.id === department.id ? "categories." : "subcategories.";
    return groups.length ? <optgroup key={section.id} label={t(labelKey + section.id)}>
      {groups.map(group => <option key={group.id} value={group.id}>{catalogCategoryTitle(group.id, t)}</option>)}
    </optgroup> : null;
  }))}</>;
});

type Props = {value: string; change: (value: string) => void; categories?: string[]};
export default function CompanyCatalogCategory({value, change, categories = []}: Props) {
  const ui = useTranslations(), t = useTranslations('MarketplaceCatalog');
  const query = useSearchParams();
  const id = query.get('tab') === 'catalog' ? query.get('department') : null;
  const preferred = DEPARTMENTS.find(d => d.id === id && d.id !== 'dienstleistungen');
  const initial = preferred?.groups[0] ? catalogPhotoKind(preferred.groups[0].id) : '';
  const [picked, setPicked] = useState<PhotoKind | ''>('');
  const kinds = new Set(categories.filter(id => catalogCategoryIds.has(id)).map(catalogPhotoKind));
  const kind = value ? catalogPhotoKind(value) : picked || (kinds.size === 1 ? [...kinds][0] : initial);
  return <>
    <label className={label}>{ui('Fundus.group')}
      <select className={control} data-catalog-area value={kind} required onChange={e => {
        setPicked(e.target.value as PhotoKind);
        if (value) change('');
      }}>
        <option value="" disabled>{ui('MarketplaceOffer.choose')}</option>
        {photoKinds.map(id => <option key={id} value={id}>{ui('Fundus.kind.' + id)}</option>)}
      </select>
    </label>
    <label className={label}>{ui('MarketplaceNavigation.category')}
      <select className={control} data-catalog-group value={value} disabled={!kind} required onChange={e => change(e.target.value)}>
        <option value="" disabled>{ui('MarketplaceOffer.choose')}</option>
        {value && !catalogCategoryIds.has(value) && <option value={value}>{catalogCategoryTitle(value, t)}</option>}
        {kind && <CategoryOptions kind={kind} preferred={preferred?.id}/>}
      </select>
    </label>
  </>;
}
