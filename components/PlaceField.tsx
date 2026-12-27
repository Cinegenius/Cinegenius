'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, ChevronDown } from 'lucide-react';
import { fetchPlaceSearch, readPlaceSearchCities } from '@/lib/place-search-client';
import { COUNTRY_CODES } from '@/lib/places/countries';
import { countryCode, placeKey } from '@/lib/places/core';

type RegionOption = { id: string; name: string; aliases: string[] };
type CityOption = { id: string; name: string; canonicalName: string; regionId: string; region: string; district?: string; countryCode?: string };
type SearchResult = { country: string; locale: string; query: string; regionId: string; regions: RegionOption[]; cities: CityOption[]; regionOnly: RegionOption | null };
type PlaceFieldProps = {
  value: string;
  onChange: (value: string, cityId?: string) => void;
  id?: string;
  required?: boolean;
  /** Allow catalogue search before explicitly selecting a country. */
  cityFirst?: boolean;
  lockedCountry?: string;
  selectedCityId?: string;
  personal?: boolean;
  issue?: { country: boolean; message: string };
  onSelection?: (cityId: string) => void;
  /** Read-only filtering can consume resolved catalogue identities directly.
   * Manual labels never become verified region/city IDs. Existing writers keep onChange. */
  onFilterChange?: (place: {country:string;region:string;city:string}, label: string) => void;
};

/** The legacy text is a compatibility field. Selection IDs are explicit and
 * remain server-validated; typing a place never silently creates an identity. */
export default function PlaceField({ issue, value, onChange, id, required = false, cityFirst = false, selectedCityId, onSelection, onFilterChange, lockedCountry, personal = false }: PlaceFieldProps) {
  const generated = useId(), base = id ?? generated;
  const warning = issue && <p id={`${base}-issue`} role="alert" className="mb-2 text-sm leading-5 text-red-300">{issue.message}</p>;
  const t = useTranslations('Places'), locale = useLocale(), countryText = useTranslations('CountryNames');
  const startsWithCity = cityFirst && !lockedCountry && !personal && !onFilterChange;
  const parts = value.split(','), code = lockedCountry ?? countryCode(parts.at(-1)?.trim() ?? '');
  // Preserve a trailing space while the user types a multi-word town.
  const city = code && parts.length === 1 ? '' : startsWithCity ? parts[0] : parts[0].trim();
  const region = code ? parts.slice(1, -1).map(part => part.trim()).join(', ') : '';
  const [result, setResult] = useState<SearchResult | null>(null);
  const [failed, setFailed] = useState(false), [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<{ id: string; raw: string; automaticCountry: boolean } | null>(null);
  const [open, setOpen] = useState(false), [activeIndex, setActiveIndex] = useState(-1);
  const cityInput = useRef<HTMLInputElement | null>(null), activeOption = useRef<HTMLButtonElement | null>(null);
  const current = result?.country === code && result.locale === locale ? result : null;
  const regions = current?.regions ?? [];
  const selectedRegion = regions.find(option => [option.name, ...option.aliases].some(name => placeKey(name) === placeKey(region)));
  const regionId = selectedRegion?.id ?? '';
  const matchingResult = current?.query === city && current.regionId === regionId ? current : null;
  const cities = matchingResult?.cities ?? [], regionOnly = matchingResult?.regionOnly ?? null;
  const selectionId = selectedCityId ?? (picked?.raw === value ? picked.id : '');
  // Editing the region invalidates the ID, but the country may still be
  // derived from the original city. A restored selection has the same rule.
  const automaticCountry = startsWithCity && (picked?.raw === value ? picked.automaticCountry : !!selectionId);
  const selectedCity = selectionId ? cities.find(option => option.id === selectionId) : null;
  const showSuggestions = open && cities.length > 0 && !regionOnly;
  // Keep an explicit choice reachable after blur and when editing a saved
  // unresolved place. Search filters have their own selection-only contract.
  const needsConfirmation = !onFilterChange && !selectionId && !open && city.trim().length >= 2 && cities.length > 0 && !regionOnly;
  const active = showSuggestions && activeIndex >= 0 && activeIndex < cities.length ? activeIndex : -1;
  const listId = `${base}-suggestions`;
  const optionId = (index: number) => `${base}-suggestion-${index}`;
  const countries = useMemo(() => COUNTRY_CODES.map(country => ({ value: country, label: countryText(country) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale)), [locale, countryText]);
  const ambiguousSelection = selectedCity && cities.filter(option => option.name === selectedCity.name && option.regionId === selectedCity.regionId).length > 1;
  function placeLabel(name: string, district: string | undefined, area: string, country: string) {
    return [name, district, startsWithCity && area === name ? '' : area, country && countryText(country)].filter(Boolean).join(', ');
  }
  const selectionLabel = placeLabel(selectedCity?.name ?? city, ambiguousSelection ? selectedCity?.district : '', selectedCity?.region ?? selectedRegion?.name ?? region, code);

  function emit(country: string, nextRegion: string, nextCity: string, keepAutomaticCountry = false) {
    const raw = [nextCity, nextRegion, country].join(', ');
    setPicked(keepAutomaticCountry ? { id: '', raw, automaticCountry: true } : null);
    setActiveIndex(-1);
    onChange(raw);
    const region = country === code ? regions.find(option => [option.name, ...option.aliases].some(name => placeKey(name) === placeKey(nextRegion))) : undefined;
    onFilterChange?.({country,region:region?.id ?? '',city:''},raw);
  }

  function editCity(next: string) {
    setOpen(true);
    if (startsWithCity && (selectionId || automaticCountry)) {
      emit(automaticCountry ? '' : code, '', next);
    } else {
      emit(code, region, next);
    }
  }

  function optionLabel(option: CityOption, includeCountry: boolean) {
    return placeLabel(option.name, option.district, option.region, includeCountry ? option.countryCode || code : '');
  }

  function choose(option: CityOption) {
    const country = option.countryCode || code;
    const raw = [option.name, option.region, country].join(', ');
    cityInput.current?.focus();
    setPicked({ id: option.id, raw, automaticCountry: !code || automaticCountry });
    setOpen(false);
    setActiveIndex(-1);
    onChange(raw, option.id);
    onSelection?.(option.id);
    onFilterChange?.({country,region:option.regionId,city:option.id},raw);
  }

  function handleCityKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setActiveIndex(-1);
      }
      return;
    }
    if (event.key === 'Tab') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && cities.length && !regionOnly) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(event.key === 'ArrowDown'
        ? !showSuggestions || active < 0 ? 0 : (active + 1) % cities.length
        : !showSuggestions || active < 0 ? cities.length - 1 : (active - 1 + cities.length) % cities.length);
    } else if (event.key === 'Enter' && showSuggestions && (active >= 0 || cities.length === 1)) {
      event.preventDefault();
      choose(cities[active >= 0 ? active : 0]);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!code && (!startsWithCity || city.trim().length < 2)) { setResult(null); setLoading(false); setFailed(false); return; }
      setLoading(true);
      setFailed(false);
      try {
        if (!code) {
          const data = await fetchPlaceSearch(new URLSearchParams({ mode: 'cities', q: city.trim(), locale }), controller.signal);
          if (!controller.signal.aborted) {
            setResult({ country: '', locale, query: city, regionId: '', regions: [], cities: readPlaceSearchCities(data), regionOnly: null });
            setActiveIndex(-1);
          }
          return;
        }
        const params = new URLSearchParams({ country: code, region: regionId, q: city, locale });
        const response = await fetch(`/api/places?${params}`, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw Error();
        const data = await response.json() as { regions: RegionOption[]; cities: CityOption[] };
        let regionOnly: RegionOption | null = null;
        const matches = data.regions.filter(option => [option.name, ...option.aliases].some(name => placeKey(name) === placeKey(city)));
        const hasExactCity = data.cities.some(option => [option.name, option.canonicalName].some(name => placeKey(name) === placeKey(city)));
        if (matches.length === 1 && !hasExactCity) {
          // Resolve without a region restriction: Berlin/Hamburg remain cities
          // even when the member has currently chosen a different region.
          try {
            const classification = await fetch(`/api/places?${new URLSearchParams({ resolve: [city, code].join(', '), locale })}`, { signal: controller.signal, cache: 'no-store' });
            if (classification.ok) {
              const place = await classification.json() as { city: string; regionId: string | null };
              if (!place.city && place.regionId === matches[0].id) regionOnly = matches[0];
            }
          } catch { /* Suggestions and manual input remain usable if classification is unavailable. */ }
        }
        if (!controller.signal.aborted) {
          setResult({ country: code, locale, query: city, regionId, regions: data.regions, cities: data.cities, regionOnly });
          setActiveIndex(-1);
        }
      } catch {
        if (!controller.signal.aborted) { setFailed(true); setResult(null); }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [code, city, regionId, locale, startsWithCity]);

  useEffect(() => {
    if (active >= 0) activeOption.current?.scrollIntoView({ block: 'nearest' });
  }, [active, showSuggestions]);

  const input = 'min-h-11 w-full min-w-0 rounded-xl border border-border bg-bg-secondary px-3 py-2.5 text-sm text-text-primary outline-none focus:border-gold';
  const manual = !selectionId && city.trim().length >= 2 && !!matchingResult && !cities.length && !regionOnly;
  const countryFields = <>
    {issue?.country && warning}
    <div><label className="mb-1 block text-sm text-text-secondary" htmlFor={`${base}-country`}>{t('country')}{startsWithCity && required && <span aria-hidden="true" className="text-gold"> *</span>}</label><div className="relative">
      <select id={`${base}-country`} aria-invalid={issue?.country || undefined} aria-describedby={issue?.country ? `${base}-issue` : undefined} autoComplete="country" required={required} value={code} disabled={!!lockedCountry} onChange={event => { setOpen(false); emit(event.target.value, '', code && (!startsWithCity || selectionId) ? '' : city); }} className={`${input} appearance-none pr-9`}>
        <option value="">{t('chooseCountry')}</option>{countries.map(country => <option key={country.value} value={country.value}>{country.label}</option>)}
      </select><ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted" />
    </div></div>
    {code && (regions.length > 0 || region || failed) && <div>
        <label className="mb-1 block text-sm text-text-secondary" htmlFor={`${base}-region`}>{t(code === 'CH' ? 'canton' : ['DE', 'AT'].includes(code) ? 'state' : 'region')}</label>
        <input id={`${base}-region`} autoComplete="address-level1" maxLength={100} list={`${base}-regions`} value={selectedRegion?.name ?? region} onChange={event => { setOpen(false); emit(code, event.target.value, city, automaticCountry); }} className={input} />
        <datalist id={`${base}-regions`}>{regions.map(option => <option key={option.id} value={option.name} />)}</datalist>
        <p className="mt-1 text-xs text-text-muted">{t('regionOptional')}</p>
      </div>}
  </>;
  return <fieldset className="min-w-0 space-y-3" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      // These choices are in normal document flow. Collapsing them between
      // pointerdown and click moves the following save/continue button away.
      // Keep member forms stable; Escape, Tab and selection still close them.
      if (onFilterChange) setOpen(false);
      setActiveIndex(-1);
    }
  }}>
    <legend className={startsWithCity ? 'sr-only' : 'mb-2 text-sm font-medium text-text-primary'}>{t('location')}</legend>
    {personal && <p className="text-sm leading-5 text-text-muted">{t('personalCityOnly')}</p>}
    {!startsWithCity && countryFields}
    {(startsWithCity || code) && <>
      <div>
        {!issue?.country && warning}
        <label className="mb-1 block text-sm text-text-secondary" htmlFor={base}>{t('city')}{startsWithCity && required && <span aria-hidden="true" className="text-gold"> *</span>}</label>
        <input ref={cityInput} id={base} role="combobox" aria-autocomplete="list" aria-haspopup="listbox" aria-expanded={showSuggestions} aria-controls={showSuggestions ? listId : undefined} aria-activedescendant={active >= 0 ? optionId(active) : undefined} aria-busy={loading} aria-invalid={regionOnly || (issue && !issue.country) ? true : undefined}
          autoComplete="address-level2" required={required} maxLength={100} placeholder={t('cityPlaceholder')} value={selectedCity?.name ?? city}
          onFocus={() => { if (!selectionId && city.trim().length >= 2) setOpen(true); }}
          onChange={event => editCity(event.target.value)} onKeyDown={handleCityKey}
          aria-describedby={[issue && !issue.country ? `${base}-issue` : "", `${base}-help`, regionOnly ? `${base}-region-warning` : '', selectionId && city && !regionOnly ? `${base}-selected` : ''].filter(Boolean).join(' ')} className={input} />
      </div>
      {regionOnly && <div id={`${base}-region-warning`} role="alert" className="text-sm text-text-secondary">
        <p>{t('regionInCity', { region: regionOnly.name })}</p>
        <button type="button" onClick={() => { setOpen(false); emit(code, regionOnly.name, ''); cityInput.current?.focus(); }} className="mt-2 min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-text-primary hover:bg-bg-elevated focus-visible:outline-gold">{t('useRegion')}</button>
      </div>}
      <div role="status" aria-live="polite" className="text-xs text-text-muted">
        {selectionId && city && !regionOnly ? <p id={`${base}-selected`} className="inline-flex items-center gap-1.5 text-text-secondary"><Check size={14} aria-hidden="true" />{t('selectedCity', { place: selectionLabel })}</p>
          : loading ? t('searching') : failed ? t('unavailable') : showSuggestions ? t('suggestionCount', { count: cities.length }) : open && manual ? t('noSuggestions') : ''}
      </div>
      {showSuggestions && <div className="rounded-xl border border-border bg-bg-primary">
        <p id={`${base}-suggestion-label`} className={startsWithCity ? 'sr-only' : 'px-3 pt-3 text-xs text-text-muted'}>{t('suggestions')}</p>
        <div id={listId} role="listbox" aria-labelledby={`${base}-suggestion-label`} className="max-h-60 overflow-y-auto">
          {cities.map((option, index) => <button id={optionId(index)} key={option.id} ref={index === active ? activeOption : undefined} type="button" role="option" tabIndex={-1} aria-selected={index === active}
            onMouseDown={event => event.preventDefault()} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}
            className={`block min-h-11 w-full break-words px-3 py-3 text-left text-sm hover:bg-bg-elevated focus-visible:outline-gold${index === active ? ' bg-bg-elevated' : ''}`}>
            {optionLabel(option, startsWithCity)}
          </button>)}
        </div>
      </div>}
      {needsConfirmation && <div className="rounded-xl border border-border bg-bg-primary p-3" aria-labelledby={`${base}-confirm-label`}>
        <p id={`${base}-confirm-label`} className="text-sm font-medium text-text-primary">{t('confirmPlaceTitle')}</p>
        <div className="mt-2 space-y-1">
          {cities.slice(0, 3).map(option => <button key={option.id} type="button" onClick={() => choose(option)}
            className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-border px-3 py-2 text-left text-sm text-text-primary hover:bg-bg-elevated focus-visible:outline-gold">
            <Check size={16} aria-hidden="true" className="shrink-0 text-gold" />
            <span className="min-w-0 break-words">{t('confirmPlace', { place: optionLabel(option, true) })}</span>
          </button>)}
          {cities.length > 3 && <button type="button" onClick={() => { cityInput.current?.focus(); setOpen(true); }}
            className="min-h-11 rounded-lg px-3 py-2 text-left text-sm text-gold focus-visible:outline-gold">{t('showAllPlaces')}</button>}
        </div>
        {!startsWithCity && <p className="mt-2 text-xs leading-5 text-text-muted">{t('confirmLater')}</p>}
      </div>}
      <p id={`${base}-help`} className={startsWithCity && (city.trim().length >= 2 || issue) ? 'sr-only' : 'text-xs leading-5 text-text-muted'}>{t('citySearchHelp')}</p>
      {!startsWithCity && (manual || failed) && <p className="text-xs leading-5 text-text-muted">{t('manualHelp')}</p>}
      {!startsWithCity && !onFilterChange && !selectionId && (manual || failed) && <p className="text-xs leading-5 text-text-muted">{t('confirmLater')}</p>}
    </>}
    {startsWithCity && countryFields}
    {!startsWithCity && !code && value && <p className="break-words text-xs text-text-muted">{t('legacy', { value })}</p>}
    <p className="text-xs text-text-muted"><a href="https://www.geonames.org/" target="_blank" rel="noreferrer">{t('source')}</a>{' · '}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">{t('sourceLicense')}</a>{' · '}{t('sourceChanges')}</p>
  </fieldset>;
}
