"use client";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import NativeDirectoryMapEntry, { useNativeDirectorySelection } from "@/components/app/NativeDirectorySelection";
import { directoryLocationItems } from "@/lib/directory-location-items";
import { useDiscoveryPlaceLabels } from "@/lib/use-discovery-place-labels";
import NativeBrowsePlaceFilters from "@/components/app/NativeBrowsePlaceFilters";
import { matchesBrowseLocation, matchesBrowsePlace } from "@/lib/browse-radius";
import { useNativeBrowseRadius } from "@/lib/use-native-browse-radius";
import { canonicalCompanyServiceIds } from "@/lib/company-service-filter";
import { companyDirectoryCategories, companyDirectorySections, companyDirectoryServiceIds, companyMatchesAnyCategory } from "@/lib/company-directory-sections";
import { CompanyCategoryIcon } from "@/components/companies/CompanyCategoryIcon";
import DirectoryCategorySections from "@/components/DirectoryCategorySections";
import BrowseGeography from "@/components/BrowseGeography";
import { prioritizeGeographically } from "@/lib/browse-geography";
import { useBrowseGeography } from "@/lib/use-browse-geography";


import DirectoryMap from "@/components/DirectoryMap";
import DirectoryResults from "@/components/DirectoryResults";
import DirectoryViewControls,{ type DirectoryView } from "@/components/DirectoryViewControls";
import FloatingMapToggle from "@/components/FloatingMapToggle";
import PlaceFilters from "@/components/PlaceFilters";
import CityPlaceFilter from "@/components/CityPlaceFilter";
import type { DirectoryCompany as Company } from "@/lib/company-directory";
import { useDirectoryMap } from "@/lib/use-directory-map";

import { animalCategoryLabel,animalCompanySearchText,isAnimalCompany } from "@/lib/animal-taxonomy";
import { canonicalFilterValue,placeDisplay,browsePlaceOptions as placeOptions, UNASSIGNED_COUNTRY,placeSearchMatches } from "@/lib/places/core";

import { useViewState } from "@/lib/use-view-state";

import { companyCardDescription } from "@/lib/company-card-description";
import CompanyLogo from "@/components/CompanyLogo";
import MobileBrowseControls,{ type BrowseChip } from "@/components/MobileBrowseControls";
import { CATERING_COMPANY_CATEGORY,getCateringCompanySearchTerms,normalizeCateringCompanyDetails } from "@/lib/catering-taxonomy";
import { COMPANY_CATEGORIES,COMPANY_CATEGORY_BY_ID,companyCategoryMatchesQuery,isDigitalIntermediateQuery } from "@/lib/companyCategories";
import { taxonomyLabel } from "@/lib/departments";
import { safetyMedicalCompanyCategoryLabel } from "@/lib/safety-medical-taxonomy";
import {
Building2,
CheckCircle,
MapPin
} from "lucide-react";
import { useLocale,useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition,useCallback,useEffect,useMemo,useOptimistic,useRef } from "react";


const PAGE_SIZE = 24;

// ── Category icons ────────────────────────────────────────────────


function cateringSearchText(company: Company): string {
  const details = normalizeCateringCompanyDetails(company.catering_details);
  return [
    ...details.serviceTypes, details.serviceAreas, String(details.capacity ?? ""),
    ...details.dietaryOptions, ...details.mobileEquipment,
    ...(company.categories.includes(CATERING_COMPANY_CATEGORY.id) ? getCateringCompanySearchTerms() : []),
  ].join(" ").toLocaleLowerCase("de");
}

// ─── FilterDropdown ───────────────────────────────────────────────


// ─── Main ─────────────────────────────────────────────────────────
export default function CompaniesContent({ initialCompanies }: { initialCompanies: Company[] }) {
  const filmjournal = useNativeFilmjournal();
  const nativeAppearance = useNativeAppAppearance();
  const uiText = useTranslations();

  const locale = useLocale();
  const t = useTranslations("companies");
  const directoryText = useTranslations("CompanyDirectory");
  const sectionText = useTranslations("DirectorySections");
  const animals = useTranslations("FilmAnimals");
  const safetyMedical = useTranslations("SafetyMedical");
  const companyCategoryLabel = useCallback((id: string, fallback: string) => safetyMedicalCompanyCategoryLabel(id, animalCategoryLabel(id, fallback, animals), safetyMedical), [animals, safetyMedical]);

  const [search, setSearch] = useViewState("companies.search", "");
  const router = useRouter(), pathname = usePathname(), params = useSearchParams();
  const [category, showCategory] = useOptimistic(params.get("category"));
  const selectedCategories = useMemo(() => {
    const ids = companyDirectoryCategories(category);
    return nativeAppearance ? ids.slice(0, 1) : ids;
  }, [category, nativeAppearance]);
  const selectedCategory = selectedCategories[0] ?? null;
  const setSelectedCategories = (ids: string[]) => {
    const value = ids.join(",") || null;
    if (value === category) return;
    const next = new URLSearchParams(params);
    if (value) next.set("category", value);
    else next.delete("category");
    // Reflect a second selection immediately while Next updates the current URL.
    startTransition(() => {
      showCategory(value);
      router.replace(pathname + (next.size ? `?${next}` : "") + window.location.hash, { scroll: false });
    });
  };
  const setSelectedCategory = (id: string | null) => setSelectedCategories(id ? [id] : []);
  const [cityFilter, setCityFilter] = useViewState("companies.cityFilter", "");
  const [countryFilter, setCountryFilter] = useViewState("companies.countryFilter", "");
  const [regionFilter, setRegionFilter] = useViewState("companies.regionFilter", "");
  const [radius, setRadius] = useNativeBrowseRadius("companies", cityFilter, true);
  const [verifiedOnly, setVerifiedOnly] = useViewState("companies.verifiedOnly", false);
  const [sortKey, setSortKey] = useViewState("companies.sortKey", "newest");
  const geography = useBrowseGeography(sortKey === "newest" && !countryFilter && !regionFilter && !cityFilter);
  const [viewMode, setViewMode] = useViewState<DirectoryView>("companies.viewMode", "grid");
  const [overviewMode, setOverviewMode] = useViewState<"categories" | "all">("companies.overviewMode", "categories");
  const [pageState, setPageState] = useViewState("companies.pageState", { filterKey: "", page: 1 });

  useEffect(() => {
    const country=canonicalFilterValue(countryFilter,initialCompanies,"country"),city=canonicalFilterValue(cityFilter,initialCompanies,"city");
    if(country!==countryFilter||city!==cityFilter)queueMicrotask(()=>{setCountryFilter(country);setCityFilter(city);});
  },[countryFilter,cityFilter,initialCompanies,setCountryFilter,setCityFilter]);
  const cityOptions = useMemo(() => placeOptions(initialCompanies, "city", locale, countryFilter), [initialCompanies,locale,countryFilter]);
  const countryOptions = useMemo(() => placeOptions(initialCompanies, "country", locale), [initialCompanies,locale]);
  const regionOptions = useMemo(() => placeOptions(initialCompanies, "region", locale), [initialCompanies,locale]);


  const placeLabels = useDiscoveryPlaceLabels(cityFilter);
  const cityLabel = (value: string) => placeLabels("city", value, cityOptions.find(o => o.value === value)?.label ?? value);
  const countryLabel = (value: string) => value === UNASSIGNED_COUNTRY ? uiText("Places.countryUnassigned") : placeLabels("country", value, countryOptions.find(o => o.value === value)?.label ?? value);
  const regionLabel = (value: string) => placeLabels("region", value, regionOptions.find(option => option.value === value)?.label ?? value);

  const { matches, placeRows, categoryIds, hasVerified } = useMemo(() => {
    let result = initialCompanies;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const di = isDigitalIntermediateQuery(q);
      result = result.filter((c) => {
        const textMatch = di
          ? [c.name, c.description, ...c.services].some(text => /\b(?:d\.?\s?i|digital intermediate)\b/i.test(text))
          : c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q) || placeSearchMatches(c,q) ||
            c.services.some((s) => s.toLowerCase().includes(q)) ||
            cateringSearchText(c).includes(q) || (isAnimalCompany(c.categories) && animalCompanySearchText(c.animal_details, c.categories).toLowerCase().includes(q));
        return textMatch || [...new Set([...c.categories, ...canonicalCompanyServiceIds(c)])].some(id =>
          companyCategoryMatchesQuery(id, q, taxonomyLabel(companyCategoryLabel(id, COMPANY_CATEGORY_BY_ID[id]?.label ?? id), uiText)));
      });
    }
    // Use every public company before pagination. Each picker ignores its own
    // restriction so users can switch places or add another service.
    const matches: Company[] = [], placeRows: Company[] = [];
    const categoryIds = new Set(selectedCategories);
    const place = { country: countryFilter, region: regionFilter, city: cityFilter };
    let hasVerified = false;
    for (const company of result) {
      const inPlace = matchesBrowsePlace(company, place, radius);
      const inCategory = companyMatchesAnyCategory(company, selectedCategories);
      const verified = !verifiedOnly || company.verified;
      if (inPlace && verified) {
        const services = companyDirectoryServiceIds(company);
        if (!services.length) categoryIds.add("sonstiges");
        for (const id of services) categoryIds.add(id);
      }
      if (inCategory && verified) placeRows.push(company);
      if (inCategory && inPlace) {
        if (company.verified) hasVerified = true;
        if (verified) matches.push(company);
      }
    }
    return { matches, placeRows, categoryIds, hasVerified };
  }, [initialCompanies, search, selectedCategories, cityFilter, countryFilter, regionFilter, verifiedOnly, radius, companyCategoryLabel, uiText]);

  const availableCountryCodes = useMemo(() => {
    const countries = new Set(placeOptions(placeRows, "country", locale).map(option => option.value));
    if (countryFilter) countries.add(countryFilter);
    countries.delete(UNASSIGNED_COUNTRY);
    return [...countries];
  }, [placeRows, countryFilter, locale]);
  const filtered = useMemo(() => {
    const result = [...matches];
    if (sortKey === "newest") result.sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (sortKey === "name") result.sort((a, b) => a.name.localeCompare(b.name, locale));
    return prioritizeGeographically(result, geography.preferred);
  }, [matches, sortKey, locale, geography.preferred]);

  const filterKey = JSON.stringify([search, selectedCategories.join(",") || null, cityFilter, countryFilter, regionFilter, verifiedOnly, sortKey, geography.key, radius]);
  const acceptsMapPlace = useMemo(() => (place: object) => matchesBrowseLocation(place, {country: countryFilter, region: regionFilter, city: cityFilter}, radius), [countryFilter, regionFilter, cityFilter, radius]);
  const map = useDirectoryMap("companies", filterKey, filtered, viewMode === "map", acceptsMapPlace);
  const resultsRef = useRef<HTMLDivElement>(null);
  const mapItems = useMemo(() => filtered.flatMap(company => directoryLocationItems({
    id: company.id, title: company.name, city: placeDisplay(company, company.city, locale),
    subtitle: company.categories.map(id => taxonomyLabel(companyCategoryLabel(id, COMPANY_CATEGORY_BY_ID[id]?.label ?? id), uiText)).join(" · "),
    href: `/companies/${company.slug}`, image: company.logo_url ?? "", logoBackground: company.logo_background, lat: company.lat, lng: company.lng,
  }, company, locale, acceptsMapPlace)), [filtered, locale, companyCategoryLabel, uiText, acceptsMapPlace]);
  const selection = useNativeDirectorySelection("companies", mapItems, map.bounds);
  const resultKey = JSON.stringify([filterKey, viewMode === "map" ? map.bounds : null]);
  const page = pageState.filterKey === resultKey ? pageState.page : 1;
  const resetPage = () => setPageState({ filterKey: resultKey, page: 1 });
  const changePage = (next: number | ((current: number) => number)) =>
    setPageState({ filterKey: resultKey, page: typeof next === "function" ? next(page) : next });

  const paginated = map.rows.slice(0, page * PAGE_SIZE);
  const hasMore = paginated.length < map.rows.length;
  // Public cards are usable before the optional regional ordering arrives.
  const awaitingGeography = nativeAppearance && geography.eligible && geography.enabled && !geography.ready;
  const canShowOverview = !filmjournal && viewMode === "grid" && !selectedCategory && !search.trim() && sortKey === "newest";
  const overview = canShowOverview && overviewMode === "categories";
  const sections = useMemo(() => companyDirectorySections(filtered), [filtered]);
  const categoryLabel = (id: string) => taxonomyLabel(companyCategoryLabel(id, COMPANY_CATEGORY_BY_ID[id]?.label ?? id), uiText);

  const clearAll = () => {
    setRadius(null); setSearch(""); setSelectedCategory(null); setCityFilter("");
    setCountryFilter(""); setRegionFilter(""); setVerifiedOnly(false); setSortKey("newest"); map.setBounds(null); resetPage();
  };

  const hasAnyFilter = Boolean(regionFilter || search || selectedCategory || cityFilter || countryFilter || verifiedOnly || (viewMode === "map" && map.bounds));

  const mobileChips: BrowseChip[] = [
    ...selectedCategories.map(id => ({
      id: nativeAppearance ? "category" : `category:${id}`, label: categoryLabel(id),
      onRemove: () => setSelectedCategories(selectedCategories.filter(value => value !== id)),
    })),
    ...(cityFilter ? [{ id: "city", label: cityLabel(cityFilter), onRemove: () => setCityFilter("") }] : []),
    ...(countryFilter ? [{ id: "country", label: countryLabel(countryFilter), onRemove: () => { setCountryFilter(""); setRegionFilter(""); setCityFilter(""); } }] : []),
    ...(regionFilter ? [{ id: "region", label: regionLabel(regionFilter), onRemove: () => { setRegionFilter(""); setCityFilter(""); } }] : []),
    ...(radius ? [{ id: "radius", label: uiText("locations.inRadius", { radius: radius.km }), onRemove: () => setRadius(null) }] : []),
    ...(verifiedOnly ? [{ id: "verified", label: t("filterVerified"), onRemove: () => setVerifiedOnly(false) }] : []),
  ];

  return (
    <div className="min-h-screen mobile-bottom-nav-clear">

      {!filmjournal && <FloatingMapToggle mapActive={viewMode === "map"} onToggle={() => {
        setViewMode(viewMode === "map" ? "list" : "map");
        requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }} />}
      <MobileBrowseControls nativePlaceLabel={[cityFilter ? cityLabel(cityFilter) : countryFilter, radius ? uiText("locations.inRadius",{radius:radius.km}) : ""].filter(Boolean).join(" · ")} primaryFilters={category => <CityPlaceFilter surface="directory" areas={["companies"]} availableCountryCodes={availableCountryCodes} layout="toolbar" value={{country:countryFilter,region:regionFilter,city:cityFilter}} label={cityFilter ? cityLabel(cityFilter) : ""} onChange={value => {geography.setEnabled(false);setRadius(null);setCountryFilter(value.country);setRegionFilter(value.region);setCityFilter(value.city);}} radiusKm={radius?.km ?? null} onRadiusChange={(km,city) => setRadius(km && city?.center ? {...city.center,city:city.id,km} : null)}>{category}</CityPlaceFilter>}
        nativePlaceFilters={<NativeBrowsePlaceFilters area="companies" rows={initialCompanies} value={{country:countryFilter,region:regionFilter,city:cityFilter}} onChange={value => {geography.setEnabled(false);setCountryFilter(value.country);setRegionFilter(value.region);setCityFilter(value.city);}} radius={radius} onRadiusChange={setRadius} />} nativeFilterArea="companies" placeFilters={(!!placeRows.length || !!countryFilter || !!regionFilter || !!cityFilter) && <PlaceFilters rows={placeRows} value={{country:countryFilter,region:regionFilter,city:cityFilter}} onChange={value => {geography.setEnabled(false);setRadius(null);setCountryFilter(value.country);setRegionFilter(value.region);setCityFilter(value.city);}} />} preference={<BrowseGeography geography={geography} />}
        query={search}
        onQueryChange={setSearch}
        searchPlaceholder={t("searchPlaceholder")}
        sortValue={sortKey}
        sortOptions={[{ value: "newest", label: geography.preferred ? uiText("BrowseGeography.recommended") : uiText("jobs.sortNewest") }, { value: "name", label: uiText("Ui.text_7ed96629073e83") }]}
        onSortChange={value => { geography.setEnabled(false); setSortKey(value); }}
        categoryLabel={t("filterCategory")}
        allCategoryLabel={uiText("Ui.text_aecf68fa0908cc")}
        categories={COMPANY_CATEGORIES.filter(category => categoryIds.has(category.id)).map(category => ({ value: category.id, label: categoryLabel(category.id) }))}
        categoryValues={selectedCategories} onCategoryValuesChange={setSelectedCategories}
        categoryValue={selectedCategory ?? ""}
        onCategoryChange={(value) => setSelectedCategory(value || null)}
        resultCount={filtered.length} resultSummary={`${filtered.length} ${t("resultsCount")}`}
        viewControls={<DirectoryViewControls value={viewMode} onChange={setViewMode} />}
        filterCount={mobileChips.length}
        chips={mobileChips}
        onReset={clearAll}
        resetLabel={t("resetFilters")}
        showResultsLabel={uiText("Ui.text_4d89b095821660", { value1: String(filtered.length) })}
      >

        {(verifiedOnly || hasVerified) && <label className="flex min-h-11 items-center gap-3 text-sm text-text-secondary"><input type="checkbox" className="size-4 accent-gold" checked={verifiedOnly} onChange={(event) => setVerifiedOnly(event.target.checked)} />{t("filterVerified")}</label>}
      </MobileBrowseControls>

      {/* ── Filter Bar ───────────────────────────────────── */}


      {/* ── Results ──────────────────────────────────────── */}
      <div className="site-container py-3 sm:py-6">
        <div className="flex gap-8 items-start">

          {/* Main content */}
          <div ref={resultsRef} className="flex-1 min-w-0 scroll-mt-24">
            {canShowOverview && <div className="company-directory-modes" role="group" aria-label={directoryText("viewLabel")}>
              <button type="button" aria-pressed={overviewMode === "categories"} onClick={() => {setOverviewMode("categories"); resetPage();}}>{directoryText("byCategory")}</button>
              <button type="button" aria-pressed={overviewMode === "all"} onClick={() => {setOverviewMode("all"); resetPage();}}>{directoryText("allCompanies")}</button>
            </div>}
            {selectedCategory && <button type="button" className="mb-4 min-h-11 text-sm text-gold" onClick={() => {setSelectedCategory(null); setSearch(""); setSortKey("newest"); setViewMode("grid"); setOverviewMode("categories"); resetPage();}}>{sectionText("back")}</button>}
            {awaitingGeography ? <div role="status" className="py-16 text-center text-sm text-text-muted">{uiText("Ui.text_8cd626fb7674ab")}</div> :
            <DirectoryResults filmjournal={filmjournal} view={viewMode} map={<DirectoryMap fitResults={!!(cityFilter || countryFilter || regionFilter)} selection={filmjournal ? {...selection, select: id => {selection.select(id); const entity = mapItems.find(item => item.id === id)?.entityId; const index = map.rows.findIndex(item => item.id === entity); if (index >= paginated.length) changePage(Math.ceil((index+1)/PAGE_SIZE));}} : undefined} compact kind="companies" onShowAll={() => { map.setBounds(null); setViewMode("list"); }} items={mapItems} bounds={map.bounds} onBoundsChange={map.setBounds} />}>
            {paginated.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-16 h-16 rounded-2xl bg-bg-secondary border border-border flex items-center justify-center mx-auto mb-5">
                  <Building2 size={28} className="text-text-muted opacity-40" />
                </div>
                {hasAnyFilter ? (
                  <>
                    <p className="text-text-primary font-semibold mb-1">{t("emptyFilteredTitle")}</p>
                    <p className="text-text-muted text-sm mb-5">{t("emptyFilteredDesc")}</p>
                    <button onClick={clearAll} className="min-h-11 px-5 py-2.5 border border-border rounded-xl text-sm text-text-secondary hover:border-gold hover:text-gold transition-colors">
                      {t("resetFilters")}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-text-primary font-semibold mb-1">{t("emptyTitle")}</p>
                    <p className="text-text-muted text-sm mb-5 max-w-xs mx-auto">{t("emptyDesc")}</p>
                  </>
                )}
              </div>
            ) : overview ? <DirectoryCategorySections compactCompanies companyStateKey={filterKey} renderIcon={nativeAppearance ? undefined : id => <CompanyCategoryIcon id={id} />} sections={sections} label={categoryLabel}
              onSelect={id => {setSelectedCategory(id); resetPage(); resultsRef.current?.scrollIntoView({block:"start"});}}
              renderCard={company => <CompanyCard key={company.id} company={company} serviceLabels={companyDirectoryServiceIds(company).map(categoryLabel)} />} /> : viewMode === "grid" ? (
              <div className="directory-cards company-directory-grid">
                {paginated.map((company) => <CompanyCard key={company.id} company={company} serviceLabels={companyDirectoryServiceIds(company).map(categoryLabel)} />)}
              </div>
            ) : (
              <div className="directory-list">
                  {paginated.map((company) => <NativeDirectoryMapEntry key={company.id} id={company.id} title={company.name} selection={selection} map={viewMode === "map"}><CompanyListRow company={company} /></NativeDirectoryMapEntry>)}
              </div>
            )}

            {!overview && hasMore && (
              <div className="mt-8 text-center">
                <button onClick={() => changePage((p) => p + 1)}
                  className="min-h-11 px-6 py-2.5 border border-border rounded-xl text-sm text-text-secondary hover:border-gold hover:text-gold transition-colors">
                  {t("loadMore", { count: map.rows.length - paginated.length })}
                </button>
              </div>
            )}
            </DirectoryResults>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A logo stays whole; names and places share the same compact hierarchy in every view. */
function CompanyIdentity({ company, serviceLabels = [] }: { company: Company; serviceLabels?: string[] }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const description = companyCardDescription(company.description);
  return <div className="directory-entry-body">
    <div className="directory-company-title">
      <h3 className="directory-entry-title" title={company.name}>{company.name}</h3>
      {company.verified && <CheckCircle size={13} aria-label={t("verified")} />}
    </div>
    {serviceLabels.length > 0 && <p className="directory-company-services" title={serviceLabels.join(" · ")}>{serviceLabels.join(" · ")}</p>}
    {description && <p className="directory-company-description">{description}</p>}
    {company.city && <p className="directory-entry-place"><MapPin size={11} aria-hidden="true" /><span title={placeDisplay(company, company.city, locale)}>{placeDisplay(company, company.city, locale)}</span></p>}
  </div>;
}

function CompanyCard({ company, serviceLabels }: { company: Company; serviceLabels: string[] }) {
  return <article className="browse-card directory-entry directory-company">
    <Link href={`/companies/${company.slug}`} className="directory-entry-link">
      <CompanyLogo src={company.logo_url} name={company.name} background={company.logo_background} className="directory-company-logo" />
      <CompanyIdentity company={company} serviceLabels={serviceLabels} />
    </Link>
  </article>;
}

function CompanyListRow({ company }: { company: Company }) {
  return <article className="directory-entry directory-company">
    <Link href={`/companies/${company.slug}`} className="directory-entry-link">
      <CompanyLogo src={company.logo_url} name={company.name} background={company.logo_background} className="directory-company-logo" />
      <CompanyIdentity company={company} />
    </Link>
  </article>;
}
