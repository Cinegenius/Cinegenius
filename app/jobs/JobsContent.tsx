"use client";
import JobDataCredit from "@/components/JobDataCredit";
import { useDiscoveryPlaceLabels } from "@/lib/use-discovery-place-labels";
import NativeBrowsePlaceFilters from "@/components/app/NativeBrowsePlaceFilters";
import DirectoryMap from "@/components/DirectoryMap";
import DirectoryResults from "@/components/DirectoryResults";
import DirectoryViewControls, {type DirectoryView} from "@/components/DirectoryViewControls";
import {useNativeAppAppearance} from "@/lib/use-native-app-appearance";
import {useDirectoryMap} from "@/lib/use-directory-map";
import {matchesBrowsePlace} from "@/lib/browse-radius";
import {useNativeBrowseRadius} from "@/lib/use-native-browse-radius";

import { TranslatedText } from "@/components/ContentTranslation";


import BrowseGeography from "@/components/BrowseGeography";
import MobileBrowseControls,{ MobileFilterField,MobileFilterSelect,type BrowseChip } from "@/components/MobileBrowseControls";
import PageHeader from "@/components/PageHeader";
import PlaceFilters from "@/components/PlaceFilters";
import { prioritizeGeographically } from "@/lib/browse-geography";
import { taxonomyLabel } from "@/lib/departments";
import { FILM_DEPARTMENTS } from "@/lib/filmRoles";
import { normalizeGripDepartmentId,normalizeGripRoleId } from "@/lib/gripTaxonomy";
import { canonicalJobPayType,jobDateLabel,jobFacts,jobPayLabel,jobRateLabel,type BrowseJob as Job } from "@/lib/job-metadata";
import type { JobNotice } from "@/lib/external-jobs";
import { jobOccupation } from "@/lib/job-occupation";
import { placeDisplay,browsePlaceOptions as placeOptions, UNASSIGNED_COUNTRY,placeSearchMatches } from "@/lib/places/core";
import { normalizedCatalogueSearch,projectTypeLabel } from "@/lib/project-type-labels";
import { useBrowseGeography } from "@/lib/use-browse-geography";
import { useViewState } from "@/lib/use-view-state";
import { useViewUrl } from "@/lib/use-view-url";
import { ArrowUpRight,Briefcase,Calendar,MapPin } from "lucide-react";
import { useLocale,useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense,useMemo,type ReactNode } from "react";

const PAGE_SIZE = 24;


type JobsContentProps = { serverJobs: (Job & {external?: JobNotice})[]; children?: ReactNode };

function JobsInner({ serverJobs, children }: JobsContentProps) {
  const ui = useTranslations(), t = useTranslations("jobs"), copy = useTranslations("JobsRefresh"), locale = useLocale();
  const params = useSearchParams();
  const nativeAppearance = useNativeAppAppearance();
  const [nativeView,setNativeView] = useViewState<DirectoryView>("jobs.nativeView","list");
  const [query, setQuery] = useViewState("jobs.query", () => params.get("q") ?? "");
  const [storedDepartments, setStoredDepartments] = useViewState<string | null>("jobs.selectedDeptId", () => params.get("dept"));
  const selectedDeptIds = useMemo(() => {
    const ids = (storedDepartments ?? "").split(",").map(normalizeGripDepartmentId);
    return [...new Set(ids.filter((id): id is string => !!id && FILM_DEPARTMENTS.some(row => row.id === id)))];
  }, [storedDepartments]);
  const [selectedRoleId, setSelectedRoleId] = useViewState<string | null>("jobs.selectedRoleId", () => normalizeGripRoleId(params.get("role")));
  const [activeType, setActiveType] = useViewState("jobs.activeType", () => params.get("type") ?? "");
  const [urgentOnly, setUrgentOnly] = useViewState("jobs.urgentOnly", () => params.get("urgent") === "1");
  const [storedPay, setPayTypeFilter] = useViewState("jobs.payTypeFilter", () => params.get("pay") ?? "");
  const payTypeFilter = String(canonicalJobPayType(storedPay));
  const [jobTypeFilter, setJobTypeFilter] = useViewState("jobs.jobTypeFilter", () => params.get("employment") ?? "alle");
  const [cityFilter, setCityFilter] = useViewState("jobs.cityFilter", () => params.get("city") ?? "");
  const [radius,setRadius] = useNativeBrowseRadius("jobs",cityFilter);
  const [cityText, setCityText] = useViewState("jobs.cityText", () => params.get("cityText") ?? "");
  const [countryFilter, setCountryFilter] = useViewState("jobs.countryFilter", () => params.get("country") ?? "");
  const [regionFilter, setRegionFilter] = useViewState("jobs.regionFilter", () => params.get("region") ?? "");
  const placeLabels = useDiscoveryPlaceLabels(cityFilter);
  const [sortKey, setSortKey] = useViewState("jobs.sortKey", () => params.get("sort") ?? "newest");
  const [pagination, setPagination] = useViewState("jobs.pagination", { filterKey: "", visibleCount: PAGE_SIZE });
  const geography = useBrowseGeography(sortKey === "newest" && !countryFilter && !regionFilter && !cityFilter && !cityText);
  const allJobs = useMemo(() => serverJobs.map(job => {
    const occupation = jobOccupation(job);
    const departments = FILM_DEPARTMENTS.filter(row => occupation?.department === row.id || job.category === row.label).map(row => row.id);
    return { ...job, facts: jobFacts(job), occupation, departments };
  }), [serverJobs]);
  const selectedDepartments = useMemo(() => FILM_DEPARTMENTS.filter(row => selectedDeptIds.includes(row.id)), [selectedDeptIds]);
  const employments = [{ value: "freelance", label: t("filterFreelance") }, { value: "festanstellung", label: t("filterFulltime") }, { value: "praktikum", label: t("filterInternship") }];
  const sorts = [{ value: "newest", label: geography.preferred ? ui("BrowseGeography.recommended") : t("sortNewest") }, { value: "rate", label: t("sortRateDesc") }, { value: "urgent", label: t("sortUrgent") }];
  const updatePlaceFilters = (value: { country: string; region: string; city: string }) => { setCountryFilter(value.country); setRegionFilter(value.region); setCityFilter(value.city); if (value.city) setCityText(""); };
  const changeDepartments = (values: string[]) => {
    setStoredDepartments(values.join(",") || null);
    setSelectedRoleId(null);
  };
  const changeDepartment = (value: string) => changeDepartments(value ? [value] : []);
  const url = new URLSearchParams();
  for (const [key, value] of Object.entries({ dept: selectedDeptIds.join(","), role: selectedRoleId, type: activeType, pay: payTypeFilter, employment: jobTypeFilter === "alle" ? "" : jobTypeFilter, city: cityFilter, country: countryFilter, region: regionFilter, sort: sortKey === "newest" ? "" : sortKey, urgent: urgentOnly ? "1" : "" })) if (value) url.set(key, value);
  useViewUrl(url.size ? `/jobs?${url}` : "/jobs", 300, (text, place) => { setQuery(text); setCityText(place); });
  const preferred = geography.preferred;
  const facets = useMemo(() => {
    const needle = normalizedCatalogueSearch(query, locale);
    const place = { country: countryFilter, region: regionFilter, city: cityFilter };
    const hits: typeof allJobs = [], placeRows: typeof allJobs = [];
    const departments = new Set(selectedDeptIds), roles = new Set<string>();
    const types = new Set<string>(), pay = new Set<string>(), employment = new Set<string>();
    let urgent = false;
    for (const job of allJobs) {
      const facts = job.facts;
      if (needle && ![job.title, facts.company, facts.roleLabel, taxonomyLabel(facts.roleLabel, ui), facts.projectType, projectTypeLabel(facts.projectType, ui), facts.description, job.location].some(value => normalizedCatalogueSearch(value, locale).includes(needle)) && !placeSearchMatches(job, query)) continue;
      if (cityText && !radius && !placeSearchMatches(job, cityText) && !normalizedCatalogueSearch(job.location, locale).includes(normalizedCatalogueSearch(cityText, locale))) continue;

      // One pass over the whole public list, before sorting and pagination.
      // A job missing one filter can still supply alternatives for that filter.
      const jobPay = canonicalJobPayType(facts.payType);
      const match = {
        department: !selectedDeptIds.length || job.departments.some(id => selectedDeptIds.includes(id)),
        role: !selectedRoleId || job.occupation?.role === selectedRoleId,
        type: !activeType || facts.projectType === activeType,
        urgent: !urgentOnly || facts.urgent,
        pay: !payTypeFilter || jobPay === payTypeFilter,
        employment: jobTypeFilter === "alle" || facts.jobType === jobTypeFilter,
        place: matchesBrowsePlace(job, place, radius),
      };
      const misses = Object.values(match).filter(value => !value).length;
      if (misses > 1) continue;
      const hit = misses === 0;
      if (hit) hits.push(job);
      if (hit || !match.place) placeRows.push(job);
      if (hit || !match.department) for (const id of job.departments) departments.add(id);
      if ((hit || !match.role) && job.occupation) roles.add(job.occupation.role);
      if ((hit || !match.type) && facts.projectType) types.add(facts.projectType);
      if ((hit || !match.pay) && jobPay) pay.add(jobPay);
      if ((hit || !match.employment) && facts.jobType) employment.add(facts.jobType);
      if ((hit || !match.urgent) && facts.urgent) urgent = true;
    }
    // Restored links and a changed search may temporarily have no hits.
    if (selectedRoleId) roles.add(selectedRoleId);
    if (activeType) types.add(activeType);
    if (payTypeFilter) pay.add(payTypeFilter);
    if (jobTypeFilter !== "alle") employment.add(jobTypeFilter);
    return { hits, placeRows, departments, roles, types, pay, employment, urgent };
  }, [allJobs, query, locale, selectedDeptIds, selectedRoleId, activeType, urgentOnly, payTypeFilter, jobTypeFilter, countryFilter, regionFilter, cityFilter, cityText, ui, radius]);

  const departments = FILM_DEPARTMENTS.filter(row => facets.departments.has(row.id)).map(row => ({ value: row.id, label: taxonomyLabel(row.label, ui) })).sort((a, b) => a.label.localeCompare(b.label, locale));
  const roles = [...new Map(FILM_DEPARTMENTS.flatMap(row => row.roles).filter(role => facets.roles.has(role.id)).map(role => [role.id, { value: role.id, label: taxonomyLabel(role.label, ui) }])).values()];
  const types = [...facets.types].map(value => ({ value, label: projectTypeLabel(value, ui) }));
  const payTypes = [...facets.pay].map(value => ({ value, label: jobPayLabel(value, ui) }));
  const employmentOptions = employments.filter(option => facets.employment.has(option.value));
  const filtered = useMemo(() => {
    const rows = [...facets.hits];
    rows.sort((a, b) => {
      const time = (Date.parse(b.createdAt ?? "") || 0) - (Date.parse(a.createdAt ?? "") || 0);
      if (sortKey === "urgent") return Number(b.facts.urgent) - Number(a.facts.urgent) || time;
      if (sortKey === "rate" || sortKey === "rate-desc") {
        const amount = (job: typeof a) => (!job.facts.payType || canonicalJobPayType(job.facts.payType) === "Paid") && job.price ? job.price : -1;
        return amount(b) - amount(a) || time;
      }
      return time;
    });
    return prioritizeGeographically(rows, preferred);
  }, [facets, sortKey, preferred]);
  const clearAll = () => { setRadius(null); setQuery(""); changeDepartments([]); setActiveType(""); setUrgentOnly(false); setPayTypeFilter(""); setJobTypeFilter("alle"); setCityText(""); updatePlaceFilters({ country: "", region: "", city: "" }); };
  const chips: BrowseChip[] = [
    ...selectedDepartments.map(row => ({
      id: `department:${row.id}`, label: taxonomyLabel(row.label, ui),
      onRemove: () => changeDepartments(selectedDeptIds.filter(id => id !== row.id)),
    })),
    ...(selectedRoleId ? [{ id: "role", label: roles.find(row => row.value === selectedRoleId)?.label ?? selectedRoleId, onRemove: () => setSelectedRoleId(null) }] : []),
    ...(activeType ? [{ id: "type", label: projectTypeLabel(activeType, ui), onRemove: () => setActiveType("") }] : []),
    ...(payTypeFilter ? [{ id: "pay", label: jobPayLabel(payTypeFilter, ui), onRemove: () => setPayTypeFilter("") }] : []),
    ...(jobTypeFilter !== "alle" ? [{ id: "employment", label: employments.find(row => row.value === jobTypeFilter)?.label ?? jobTypeFilter, onRemove: () => setJobTypeFilter("alle") }] : []),
    ...(urgentOnly ? [{ id: "urgent", label: t("filterUrgentLabel"), onRemove: () => setUrgentOnly(false) }] : []),
    ...(cityText ? [{ id: "cityText", label: cityText, onRemove: () => setCityText("") }] : []),
    ...(["country", "region", "city"] as const).flatMap(kind => { const value = { country: countryFilter, region: regionFilter, city: cityFilter }[kind]; return value ? [{ id: kind, label: value === UNASSIGNED_COUNTRY ? ui("Places.countryUnassigned") : placeLabels(kind, value, kind === "country" ? (ui.has(`CountryNames.${value}`) ? ui(`CountryNames.${value}`) : value) : placeOptions(allJobs, kind, locale).find(row => row.value === value)?.label ?? value), onRemove: () => kind === "country" ? updatePlaceFilters({ country: "", region: "", city: "" }) : kind === "region" ? updatePlaceFilters({ country: countryFilter, region: "", city: "" }) : setCityFilter("") }] : []; }),
  ];
  const fields = [{ label: copy("role"), value: selectedRoleId ?? "", onChange: (value: string) => setSelectedRoleId(value || null), options: roles },
    { label: t("filterProjectType"), value: activeType, onChange: setActiveType, options: types },
    { label: t("filterPay"), value: payTypeFilter, onChange: setPayTypeFilter, options: payTypes },
    { label: copy("employment"), value: jobTypeFilter === "alle" ? "" : jobTypeFilter, onChange: (value: string) => setJobTypeFilter(value || "alle"), options: employmentOptions }].filter(field => field.options.length || field.value);
  const placeFields = (!!facets.placeRows.length || !!countryFilter || !!regionFilter || !!cityFilter) && <PlaceFilters rows={facets.placeRows} value={{ country: countryFilter, region: regionFilter, city: cityFilter }} onChange={value => { geography.setEnabled(false); updatePlaceFilters(value); }} />;
  const urgentField = (urgentOnly || facets.urgent) && <label className="flex min-h-11 items-center gap-3 text-sm text-text-secondary"><input type="checkbox" className="size-4 accent-gold" checked={urgentOnly} onChange={event => setUrgentOnly(event.target.checked)} />{t("filterUrgentLabel")}</label>;
  const filterKey = `${url}:${geography.key}:${JSON.stringify(radius)}`, visibleCount = pagination.filterKey === filterKey ? pagination.visibleCount : PAGE_SIZE;

  const map = useDirectoryMap("jobs",filterKey,filtered,nativeAppearance && nativeView === "map");
  const jobs = nativeAppearance ? map.rows : filtered;
  const mapItems = filtered.map(job => ({id:job.id,title:job.title,city:placeDisplay(job,job.location,locale),subtitle:job.facts.company,href:job.external ? `/jobs/external?job=${job.external.id}` : `/jobs/${job.id}`,image:"",lat:job.lat,lng:job.lng}));

  const cards = <>


      {filtered.length === 0 ? <div className="browse-card p-6 text-center sm:p-10"><Briefcase size={28} className="mx-auto mb-3 text-text-muted" aria-hidden="true" /><h2 className="text-lg font-semibold">{allJobs.length ? t("emptyTitleFiltered") : t("emptyTitle")}</h2><p className="mt-2 text-sm text-text-secondary">{allJobs.length ? t("emptyDescFiltered") : t("emptyDesc")}</p><div className="mt-5 flex flex-wrap justify-center gap-3">{(chips.length > 0 || query) && <button className="min-h-11 rounded-xl border border-border px-4 text-sm" onClick={clearAll}>{t("emptyReset")}</button>}<Link className="inline-flex min-h-11 items-center rounded-xl bg-gold px-4 text-sm font-semibold text-bg-primary" href="/inserat?group=jobs">{t("postJobBtn")}</Link></div></div> : <div className={nativeAppearance && nativeView === "grid" ? "directory-cards" : "space-y-3"}>
        {jobs.slice(0, visibleCount).map(job => {
          if (job.external) {
            const notice = job.external;
            return <article key={job.id} data-directory-job data-external-job className="browse-card p-4 sm:p-5 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-text-secondary">
                <span>{ui("ExternalJobs.desk")}</span>
                <span className="text-gold">{ui(`ExternalJobs.${notice.pay}`)}</span>
              </div>
              <h2 className="mt-2 text-base font-semibold leading-snug sm:text-lg">
                <Link className="inline-flex min-h-11 items-center gap-2 hover:text-gold" href={`/jobs/external?job=${notice.id}`}>
                  {job.title}<ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
                </Link>
              </h2>
              <p className="text-sm text-text-secondary"><bdi>{notice.employer}</bdi></p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-text-secondary sm:text-sm">
                <span className="inline-flex items-center gap-1.5"><MapPin size={14} aria-hidden="true" />{placeDisplay(job,job.location,locale)}</span>
                <span className="inline-flex items-center gap-1.5"><Calendar size={14} aria-hidden="true" />{ui("ExternalJobs.deadline")} {new Date(notice.deadline).toLocaleDateString(locale,{timeZone:"UTC"})}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 border-t border-border/60 pt-1 text-sm">
                <a href={notice.source_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center gap-1 text-text-secondary underline">
                  {ui("OrganizationBrowser.source")} ↗
                </a>
                <a href={notice.apply_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center gap-1 font-semibold text-gold">
                  {ui("ExternalJobs.apply")} ↗
                </a>
              </div>
              <JobDataCredit sources={[notice.source_url]} label={ui("ExternalJobs.adapted")} provider={ui("ExternalJobs.nrwProvider")} license={ui("ExternalJobs.nrwLicense")} />
            </article>;
          }
          const facts = job.facts, dates = jobDateLabel(job, locale);
          return <article key={job.id} className="browse-card group" data-directory-job><Link href={`/jobs/${job.id}`} className="block p-4 sm:p-5">
            <div className="flex items-start gap-3"><div className="hidden size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-bg-elevated sm:flex"><Briefcase size={18} className="text-text-muted" aria-hidden="true" /></div><div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3"><h2 className="break-words text-base font-semibold leading-snug text-text-primary group-hover:text-gold sm:text-lg"><TranslatedText kind="listing" id={job.id} field="title">{job.title}</TranslatedText></h2><ArrowUpRight size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-text-muted" /></div>
              <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-text-secondary sm:text-sm">{[facts.company, facts.roleLabel && facts.roleLabel !== job.title && taxonomyLabel(facts.roleLabel, ui), facts.projectType && projectTypeLabel(facts.projectType, ui), facts.jobType && employments.find(row => row.value === facts.jobType)?.label].filter(Boolean).join(" · ")}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-text-secondary sm:text-sm">{job.location && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={14} aria-hidden="true" className="shrink-0 text-text-muted" />{placeDisplay(job, job.location, locale)}</span>}{dates && <span className="inline-flex min-w-0 items-center gap-1.5"><Calendar size={14} aria-hidden="true" className="shrink-0 text-text-muted" />{dates}</span>}</div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs sm:text-sm"><span className="font-medium text-gold">{jobRateLabel(job, ui, locale)}</span><div className="flex flex-wrap items-center gap-3">{facts.urgent && <span className="text-text-secondary">{t("urgentBadge")}</span>}{job.createdAt && Number.isFinite(Date.parse(job.createdAt)) && <time dateTime={job.createdAt} className="text-xs text-text-muted">{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(job.createdAt))}</time>}</div></div>
            </div></div>
          </Link></article>;
        })}
      </div>}
      {visibleCount < filtered.length && <div className="mt-6 text-center"><button type="button" className="min-h-11 rounded-xl border border-border px-5 text-sm text-text-secondary" onClick={() => setPagination({ filterKey, visibleCount: visibleCount + PAGE_SIZE })}>{t("loadMore", { count: filtered.length - visibleCount })}</button></div>}
</>;

  return <main className="min-h-screen mobile-bottom-nav-clear">
    <PageHeader withBackdrop={false} directoryTitle={ui("nav.jobs")} badge={t("heroBadge")} title={t("heroTitle")} titleHighlight={t("heroTitleHighlight")} description={copy("intro")} cta={{ label: t("postJobBtn"), href: "/inserat?group=jobs" }} />
    {children}
    <MobileBrowseControls nativeMoreCategory nativeViewControls={<DirectoryViewControls value={nativeView} onChange={setNativeView} />} nativePlaceFilters={<NativeBrowsePlaceFilters area="jobs" rows={allJobs} value={{country:countryFilter,region:regionFilter,city:cityFilter}} onChange={value => {geography.setEnabled(false);updatePlaceFilters(value);}} radius={radius} onRadiusChange={setRadius} />} nativeFilterArea="jobs" placeFilters={placeFields} nativeCategory={{label:ui("BrowseFilters.jobs"),value:jobTypeFilter === "alle" ? "" : jobTypeFilter,options:employmentOptions,onChange:value => setJobTypeFilter(value || "alle")}} nativeCategoryKind="departments" preference={<BrowseGeography geography={geography} />} query={query} onQueryChange={setQuery} searchPlaceholder={t("searchPlaceholder")} sortValue={sortKey} sortOptions={sorts} onSortChange={value => { geography.setEnabled(false); setSortKey(value); }}
      categoryLabel={t("filterDeptRole")} allCategoryLabel={ui("Ui.text_bc0b501bb3186b")} categories={departments} categoryValue={selectedDeptIds[0] ?? ""} onCategoryChange={changeDepartment}
      categoryValues={selectedDeptIds} onCategoryValuesChange={changeDepartments}
      resultCount={filtered.length} resultSummary={t("results", { count: filtered.length })} filterCount={chips.length} chips={chips} onReset={clearAll} resetLabel={t("emptyReset")} showResultsLabel={t("results", { count: filtered.length })}>

      {fields.map(field => <MobileFilterField key={field.label} label={field.label}><MobileFilterSelect {...field} placeholder={ui("common.all")} /></MobileFilterField>)}
      {urgentField}
    </MobileBrowseControls>
    <section className="site-container py-4 sm:py-6">
      {nativeAppearance ? <DirectoryResults view={nativeView} map={<DirectoryMap fitResults={!!(cityFilter || cityText || countryFilter || regionFilter)} compact kind="jobs" items={mapItems} bounds={map.bounds} onBoundsChange={map.setBounds} onShowAll={() => map.setBounds(null)} />}>{cards}</DirectoryResults> : cards}

    </section>
  </main>;
}

export default function JobsContent(props: JobsContentProps) {
  return <Suspense><JobsInner {...props} /></Suspense>;
}
