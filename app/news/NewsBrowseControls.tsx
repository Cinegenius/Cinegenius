"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import MobileBrowseControls, { MobileFilterField, MobileFilterSelect } from "@/components/MobileBrowseControls";
import { countryName, UNASSIGNED_COUNTRY } from "@/lib/places/core";
import { BrowsePreferenceControl } from "@/components/BrowseGeography";
import NewsCountrySelect from '@/components/organizations/NewsCountrySelect';
import { rememberNewsCountry, newsCountryCodes, type NewsRegion } from '@/lib/news-region';
import { rememberNewsTopic } from '@/lib/news-topic';
import { ORGANIZATION_ENTRY_TYPES, ORGANIZATION_TOPICS } from "@/lib/organization-taxonomy";
import { NativeBrowseQuickFilter } from "@/components/app/NativeBrowseToolbar";
import { Globe, Search, Tag, X } from "lucide-react";
import NewsTopicLinks from '@/components/organizations/NewsTopicLinks';
import BrowseSelect from '@/components/BrowseSelect';
import styles from './NewsJournalControls.module.css';

type Filters = { q: string; type?: string; topic?: string; country: string };
export type NewsBrowseControlsProps = { filters: Filters; facets: { type: string; topic: string; country: string }[]; count: number; region: NewsRegion; topicCookieName: string; nativeViewControls?: ReactNode; nativeJournal?: boolean };
export default function NewsBrowseControls({ filters, facets, count, region, topicCookieName, nativeViewControls, nativeJournal = false }: NewsBrowseControlsProps) {
  const t = useTranslations("Organizations"), ui = useTranslations();
  const locale = useLocale();
  const [draft, setDraft] = useState(filters);
  const [topicChanged, setTopicChanged] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const change = (patch: Partial<Filters>) => {
    if (Object.hasOwn(patch, 'topic')) setTopicChanged(true);
    setDraft(current => ({ ...current, ...patch }));
  };
  const apply = (values = draft, saveTopic = topicChanged) => {
    if (!rememberNewsCountry(region.cookieName, values.country)) { setSaveError(true); return; }
    if (saveTopic && !rememberNewsTopic(topicCookieName, values.topic || 'all')) { setSaveError(true); return; }
    setSaveError(false);
    setTopicChanged(false);
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
    query.set('topic', values.topic || 'all');
    startTransition(() => router.push(query.size ? `/news?${query}` : "/news", { scroll: false }));
  };
  const reset = () => { const values = { ...draft, q: "", type: "", topic: "", country: "all" }; setDraft(values); setTopicChanged(true); apply(values, true); };
  const chips = (["type", "topic", "country"] as const).flatMap(key => draft[key] && (key !== 'country' || !['auto', 'all'].includes(draft.country)) ? [{ id: key, label: draft[key] === UNASSIGNED_COUNTRY ? ui("NewsRegion.unassignedCountry") : key === "country" ? (ui.has(`CountryNames.${draft[key]}`) ? ui(`CountryNames.${draft[key]}`) : draft[key]!) : t(`${key === "type" ? "entryType" : "topic"}.${draft[key]}`), onRemove: () => { const next = { ...draft, [key]: key === 'country' ? 'all' : '' }; setDraft(next); if (key === 'topic') setTopicChanged(true); apply(next, key === 'topic' || topicChanged); } }] : []);
  const preference = <BrowsePreferenceControl active={draft.country === 'auto'} label={ui(draft.country === 'auto' ? 'Places.allCountries' : 'NewsRegion.automatic')} onClick={() => { const next = {...draft, country: draft.country === 'auto' ? 'all' : 'auto'}; setDraft(next); apply(next); }} />;
  const codes = newsCountryCodes(facets.filter(row =>
    (!draft.topic || row.topic === draft.topic) && (!draft.type || row.type === draft.type)
  ));
  const countryLabel = (code: string) => code === UNASSIGNED_COUNTRY ? ui("NewsRegion.unassignedCountry") : countryName(code, locale);
  const availableCountries = codes.filter(code => code !== UNASSIGNED_COUNTRY).sort((a, b) => countryLabel(a).localeCompare(countryLabel(b), locale));
  const countryOptions = [
    { value: "auto", label: draft.country === "auto" && region.country ? ui("NewsRegion.automaticCountry", { country: countryLabel(region.country) }) : ui("NewsRegion.automatic") },
    { value: "all", label: ui("Places.allCountries") },
    ...(codes.includes(UNASSIGNED_COUNTRY) || draft.country === UNASSIGNED_COUNTRY ? [{ value: UNASSIGNED_COUNTRY, label: countryLabel(UNASSIGNED_COUNTRY), disabled: !codes.includes(UNASSIGNED_COUNTRY) }] : []),
    ...(!["auto", "all", UNASSIGNED_COUNTRY].includes(draft.country) && !availableCountries.includes(draft.country) ? [{ value: draft.country, label: countryLabel(draft.country), disabled: true }] : []),
    ...availableCountries.map(value => ({ value, label: countryLabel(value) })),
  ];
  const topicOptions: { value: string; label: string; disabled?: boolean }[] = [{ value: "", label: t("all") }, ...ORGANIZATION_TOPICS.filter(topic => topic === draft.topic || facets.some(row => row.topic === topic)).map(topic => ({ value: topic, label: t(`topic.${topic}`), disabled: !facets.some(row => row.topic === topic) }))];
  const typeOptions = ORGANIZATION_ENTRY_TYPES.filter(type => type === draft.type || facets.some(row => row.type === type)).map(type => ({ value: type, label: t(`entryType.${type}`), disabled: !facets.some(row => row.type === type) }));
  const applyType = (type: string) => { const next = { ...draft, type }; setDraft(next); apply(next); };
  const applyTopic = (topic: string) => { const next = {...draft, topic}; setDraft(next); setTopicChanged(true); apply(next, true); };
  const quickFilters = [
    <NativeBrowseQuickFilter key="country" kind="country" label={ui("NewsRegion.countryLabel")} value={draft.country} options={countryOptions} icon={<Globe size={18} />} onChange={country => { const next = { ...draft, country }; setDraft(next); apply(next); }} />,
    <NativeBrowseQuickFilter key="topic" kind="topic" label={t("topicLabel")} value={draft.topic ?? ""} options={topicOptions} icon={<Tag size={18} />} onChange={topic => { const next = { ...draft, topic }; setDraft(next); setTopicChanged(true); apply(next, true); }} />,
  ];
  if (nativeJournal) {
    // Presentation order only: availability and labels still come from the shared catalogue/facets.
    const order = ['industry', 'technology', 'education', 'networking', 'funding', 'sustainability'];
    const topics = topicOptions.filter(option => option.value && !option.disabled)
      .sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value));
    return <section className={styles.controls} data-native-news-controls aria-busy={pending}>
      <NewsTopicLinks label={t('topics')} pending={pending} onSelect={applyTopic}
        topics={[{value:'', label:ui('HomeNews.now'), active:!draft.topic},
          ...topics.map(option => ({...option, active:draft.topic === option.value}))]} />
      <form className={styles.search} role="search" onSubmit={event => {event.preventDefault(); apply();}}>
        <Search size={18} aria-hidden="true" />
        <input type="search" aria-label={t('search')} placeholder={t('search')} value={draft.q}
          onChange={event => change({q:event.target.value})} enterKeyHint="search" />
        <button type="submit" aria-label={t('search')} disabled={pending}><Search size={18} aria-hidden="true" /></button>
      </form>
      <div className={styles.filters}>
        <BrowseSelect className={draft.type ? styles.activeFilter : undefined} label={t('type')} value={draft.type ?? ''} compactEmptyLabel disabled={pending}
          options={[{value:'', label:t('all')}, ...typeOptions]} onChange={applyType} />
        <NewsCountrySelect value={draft.country} country={region.selection === 'auto' ? region.country : ''}
          codes={codes} disabled={pending} onChange={country => {const next={...draft,country};setDraft(next);apply(next);}} />
        <BrowseSelect className={draft.topic ? styles.activeFilter : undefined} label={t('topicLabel')} value={draft.topic ?? ''} compactEmptyLabel disabled={pending}
          options={topicOptions} onChange={applyTopic} />
      </div>
      <div className={styles.actions}>
        {chips.length || draft.q.trim() ? <button className={styles.reset} type="button" onClick={reset} disabled={pending}>
          <X size={16} aria-hidden="true" />{ui('projects.resetFilters')}</button> : <span>{ui('jobs.sortNewest')}</span>}
        {nativeViewControls}
      </div>
      <p className={styles.count} role="status">{pending ? ui('MarketplaceNavigation.loading') : ui('BrowseFilters.results', {count})}</p>
      {saveError && <p role="alert">{ui('NewsRegion.saveError')}</p>}
    </section>;
  }
  return <div aria-busy={pending}><MobileBrowseControls query={draft.q} onQueryChange={q => change({ q })} searchPlaceholder={t("search")}
    sortValue="newest" sortOptions={[{ value: "newest", label: ui("jobs.sortNewest") }]} onSortChange={() => {}}
    categoryLabel={t("type")} allCategoryLabel={t("all")} categoryValue={draft.type ?? ""} onCategoryChange={type => change({ type })}
    categories={typeOptions}
    primaryFilters={() => <div className="grid min-w-0 grid-cols-3 items-end gap-3">
      <MobileFilterField label={t('type')}><MobileFilterSelect label={t('type')} value={draft.type ?? ''} onChange={applyType} placeholder={t('type')} options={typeOptions} /></MobileFilterField>
      <MobileFilterField label={ui("NewsRegion.countryLabel")}><NewsCountrySelect value={draft.country} country={region.selection === 'auto' ? region.country : ''} codes={codes} disabled={pending} onChange={country => { const next={...draft,country};setDraft(next);apply(next); }}/></MobileFilterField>
      <MobileFilterField label={t('topicLabel')}><MobileFilterSelect value={draft.topic ?? ''} onChange={topic => {const next={...draft,topic};setDraft(next);setTopicChanged(true);apply(next,true);}} placeholder={t('topicLabel')} options={topicOptions.filter(option => option.value)} /></MobileFilterField>
    </div>}
    nativeQuickFilters={quickFilters} nativeViewControls={nativeViewControls}
    resultCount={pending ? null : count} resultSummary={pending ? ui("MarketplaceNavigation.loading") : ui("BrowseFilters.results", { count })}
    filterCount={chips.length} chips={chips} onReset={reset} resetLabel={ui("projects.resetFilters")} showResultsLabel={t("search")} onSearch={() => apply()} preference={preference}>
    <NewsCountrySelect value={draft.country} country={region.selection === 'auto' ? region.country : ''} onChange={country => change({ country })} codes={codes} disabled={pending}/>
    <MobileFilterField label={t("topicLabel")}><MobileFilterSelect value={draft.topic ?? ""} onChange={topic => change({ topic })} placeholder={t("all")} options={ORGANIZATION_TOPICS.filter(topic => topic === draft.topic || facets.some(row => row.topic === topic)).map(topic => ({ value: topic, label: t(`topic.${topic}`), disabled: !facets.some(row => row.topic === topic) }))} /></MobileFilterField>
  </MobileBrowseControls>{saveError && <p role="alert" className="site-container py-2 text-sm text-text-secondary">{ui('NewsRegion.saveError')}</p>}</div>;
}
