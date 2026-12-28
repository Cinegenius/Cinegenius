"use client";
import { parseProjectPhaseFilter } from "@/lib/project-phase";
import { projectPhaseLabel } from "@/lib/project-phase-labels";
import { setProjectRestore } from "@/lib/project-browse-memory";
import { useProjectPages } from "@/lib/use-project-pages";
import { appLocale } from "@/lib/i18n/locales";
import { useProjectBrowseMemory } from "@/components/NativeProjectBrowseMemory";
import { viewRecord } from "@/lib/navigation-context";
import MyProjectSubmissions from "@/components/MyProjectSubmissions";
import BrowseGeography,{ CountrySelect } from "@/components/BrowseGeography";
import { prioritizeGeographically } from "@/lib/browse-geography";
import { useBrowseGeography } from "@/lib/use-browse-geography";


import MobileBrowseControls,{ MobileFilterField,MobileFilterSelect,type BrowseChip } from "@/components/MobileBrowseControls";
import ProjectBrowseResults from "@/components/ProjectBrowseResults";
import NativeProjectResults from "./NativeProjectResults";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useNativeSimpleApp, useNativeFilmjournal } from "@/lib/use-native-simple-app";
import styles from "./NativeProjectResults.module.css";
import BrowseSelect from "@/components/BrowseSelect";
import DirectoryViewControls from "@/components/DirectoryViewControls";
import { UNASSIGNED_COUNTRY } from "@/lib/places/core";
import { PROJECT_CATEGORIES,type ProjectCategoryId } from "@/lib/project-category-filter";
import { projectTypeLabel } from "@/lib/project-type-labels";
import { projectBrowseSelection,sortProjects,type BrowseProject,type ProjectSort } from "@/lib/projects-browse";
import { useViewState } from "@/lib/use-view-state";
import { PROJECT_RESULT_BATCH, projectResultLimit, type ProjectResultWindow } from "@/lib/project-result-window";
import { ChevronDown,Clapperboard,LayoutGrid,LayoutList } from "lucide-react";
import { useLocale,useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/public-session";
import { useEffect,useMemo } from "react";

type ProjectsContentProps = { projects: BrowseProject[]; category?: ProjectCategoryId | null; paged?: boolean };

export default function ProjectsContent(props: ProjectsContentProps) {
  const nativeAppearance = useNativeAppAppearance();
  const { isLoaded, userId, sessionId } = useAuth();
  const t = useTranslations("common");
  // Do not overwrite a member's saved controls/extent with guest defaults while
  // Clerk resolves the returning session. NavigationRestoration waits separately.
  if (nativeAppearance && (!isLoaded || (userId && !sessionId))) return <p role="status" className="site-container py-6 text-text-secondary">{t("loading")}</p>;
  return <ProjectsBrowser {...props} />;
}

export function ProjectsBrowser({ projects, category = null, paged = false }: ProjectsContentProps) {
  const simpleApp = useNativeSimpleApp();
  const journal = useNativeFilmjournal();
  const nativeAppearance = useNativeAppAppearance();
  const t = useTranslations("projects");
  const ui = useTranslations();
  const locale = useLocale();

  const router = useRouter();
  const path = usePathname(), memory = useProjectBrowseMemory();
  const { userId, sessionId, isLoaded } = useAuth();
  const searchParams = useSearchParams();
  const rawCategories = !nativeAppearance && !category ? searchParams.get("categories") : null;
  const selectedCategories = useMemo(() => {
    if (category) return [category];
    const ids = new Set(rawCategories?.split(","));
    return PROJECT_CATEGORIES.map(item => item.id).filter(id => ids.has(id));
  }, [category, rawCategories]);
  const categoryQuery = selectedCategories.length > 1
    ? {category: null, categories: selectedCategories} : {category: selectedCategories[0] ?? null};
  const rawPhases = searchParams.getAll("phase");
  const parsedPhase = parseProjectPhaseFilter(rawPhases.length > 1 ? rawPhases : rawPhases[0]);
  const phase = parsedPhase.valid ? parsedPhase.value : null;
  const phaseValid = parsedPhase.valid;
  const phaseRoute = (target: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set("phase", value); else params.delete("phase");
    return `${target}${params.size ? `?${params}` : ""}`;
  };
  const setPhase = (value: string) => {
    // Update Next's query state as well as the URL, without adding a Back entry.
    router.replace(phaseRoute(path, value), { scroll: false });
  };
  const [query, setQuery] = useViewState("projects.query", "");
  const [typeFilter, setTypeFilter] = useViewState("projects.typeFilter", "");
  const [yearFilter, setYearFilter] = useViewState("projects.yearFilter", "");
  const [directorFilter, setDirectorFilter] = useViewState("projects.directorFilter", "");
  const [sort, setSort] = useViewState<ProjectSort>("projects.sort", "year_desc");
  const [country, setCountry] = useViewState("projects.country", "");
  const geography = useBrowseGeography(sort === "year_desc" && !country);
  const [savedView, setView] = useViewState<"list" | "grid" | null>("projects.view", null);
  const view = savedView ?? (nativeAppearance ? "list" : "grid");
  const [resultWindow, setResultWindow] = useViewState<ProjectResultWindow | null>("projects.resultWindow", null);
  const waitingForPlace = paged && geography.enabled && geography.eligible && !geography.ready;
  // A saved ordering preference is presentation only. Recheck it in parallel on
  // return; do not first fetch an unpreferred list and immediately discard it.
  const preferredCountry = geography.preferred?.country ?? (waitingForPlace ? memory?.page?.query.preferredCountry ?? "" : "");
  const requestedKey = JSON.stringify([userId ?? null, sessionId ?? null, isLoaded, selectedCategories, query, country, typeFilter, yearFilter, directorFilter, sort, locale, phase]);
  const remote = useProjectPages(paged && phaseValid && (!waitingForPlace || Boolean(memory?.page)), { locale: appLocale(locale) ?? "de", ...categoryQuery, query, country, type: typeFilter, year: yearFilter, director: directorFilter, phase, sort, preferredCountry }, projectResultLimit(resultWindow, requestedKey, 10000));
  useEffect(() => {
    if (!paged || !memory || remote.loading || !remote.page) return;
    const capture = () => {
      if (window.location.pathname !== path) return;
      const record = viewRecord(history.state, path, userId ?? "guest");
      const y = document.querySelector<HTMLElement>('main[data-native-app-surface="v1"]')?.scrollTop;
      memory.views.set(path, { ...record, ...(y === undefined ? {} : { nativeScroll: { session: sessionId ?? null, y } }) });
    };
    capture();
    document.addEventListener("click", capture, true); document.addEventListener("pointerdown", capture, true);
    window.addEventListener("pagehide", capture);
    return () => { document.removeEventListener("click", capture, true); document.removeEventListener("pointerdown", capture, true); window.removeEventListener("pagehide", capture); };
  });
  useEffect(() => {
    if (!paged || !memory || remote.loading || remote.error || !remote.page) return;
    const target = memory.restore;
    if (!target || target.path !== path || target.session !== (sessionId ?? null)) return;
    const frame = requestAnimationFrame(() => {
      if (memory.restore !== target) return;
      const scroller = document.querySelector<HTMLElement>('main[data-native-app-surface="v1"]');
      if (scroller) scroller.scrollTop = target.y;
      setProjectRestore(memory, null);
    });
    return () => cancelAnimationFrame(frame);
  }, [paged, memory, remote.loading, remote.error, remote.page, path, sessionId]);
  const selection = useMemo(() => projectBrowseSelection(projects, {
    categories: selectedCategories, query, country, type: typeFilter, year: yearFilter, director: directorFilter, phase,
  }, locale, ui), [projects, selectedCategories, query, country, typeFilter, yearFilter, directorFilter, locale, ui, phase]);
  const facets = paged ? remote.page?.facets : selection;
  const categories = PROJECT_CATEGORIES.filter(item => selectedCategories.includes(item.id) || facets?.categories.includes(item.id))
    .map(item => ({ value: item.id, label: t(item.labelKey) }));
  const { types: availableTypes = [], years: availableYears = [], directors = [], countries = [], phases = [] } = facets ?? {};
  const types = typeFilter && !availableTypes.some(option => option.value === typeFilter)
    ? [{ value: typeFilter, label: projectTypeLabel(typeFilter, ui) }, ...availableTypes] : availableTypes;
  const years = yearFilter && !availableYears.some(option => option.value === yearFilter)
    ? [{ value: yearFilter, label: yearFilter }, ...availableYears] : availableYears;
  const activeDirector = paged ? remote.page?.query.director ?? directorFilter : selection.director;
  useEffect(() => {
    if ((!paged || remote.page && !remote.checking) && directorFilter !== activeDirector) setDirectorFilter(activeDirector);
  }, [directorFilter, activeDirector, setDirectorFilter, paged, remote.page, remote.checking]);
  const sortOptions = [
    { value: "recent", label: t("sortRecent") },
    { value: "year_desc", label: geography.preferred ? ui("BrowseGeography.recommended") : t("sortNewest") },
    { value: "year_asc", label: t("sortOldest") },
    { value: "title_asc", label: t("sortAlpha") },
    { value: "crew_desc", label: t("sortCrew") },
  ];
  const localFiltered = useMemo(() => prioritizeGeographically(sortProjects(selection.projects, sort, locale), geography.preferred), [selection.projects, sort, locale, geography.preferred]);
  const filtered = paged ? remote.page?.items ?? [] : localFiltered;
  const total = paged ? remote.page?.total ?? 0 : filtered.length;
  const countReady = phaseValid && (!paged || Boolean(remote.page));
  const countSummary = !phaseValid ? ui("ProjectPhase.invalid") : countReady ? t("resultsCount", { count: total }) : ui(remote.error ? "System.requestFailed" : "common.loading");
  const resultKey = JSON.stringify([userId ?? null, sessionId ?? null, isLoaded, selectedCategories, query, country, typeFilter, yearFilter, activeDirector, sort, locale, phase]);
  const shown = projectResultLimit(resultWindow, resultKey, total);
  const visibleProjects = filtered.slice(0, shown);

  const changeCategories = (values: string[], resetPhase = false) => {
    const params = new URLSearchParams(searchParams.toString());
    if (resetPhase) params.delete("phase");
    if (values.length > 1) params.set("categories", values.join(","));
    else params.delete("categories");
    router.replace(`/projects/${values.length === 1 ? values[0] : "alle"}${params.size ? "?" + params : ""}`, { scroll: false });
  };
  const changeCategory = (value: string) => { setTypeFilter(""); setYearFilter(""); setDirectorFilter(""); router.push(phaseRoute(value ? `/projects/${value}` : "/projects/alle", phase), { scroll: false }); };
  const reset = () => { setQuery(""); setTypeFilter(""); setYearFilter(""); setDirectorFilter(""); setCountry(""); if (!nativeAppearance && selectedCategories.length) changeCategories([], true); else if (category) router.push(phaseRoute("/projects/alle", null), { scroll: false }); else setPhase(""); };
  const chips: BrowseChip[] = [
    ...(phase ? [{ id: "phase", label: projectPhaseLabel(phase, ui), onRemove: () => setPhase("") }] : []),
    ...selectedCategories.map(id => ({
      id: "category:" + id, label: categories.find(item => item.value === id)?.label ?? id,
      onRemove: () => nativeAppearance ? changeCategory("") : changeCategories(selectedCategories.filter(value => value !== id)),
    })),
    ...(country ? [{ id: "country", label: country === UNASSIGNED_COUNTRY ? ui("Places.countryUnassigned") : (ui.has(`CountryNames.${country}`) ? ui(`CountryNames.${country}`) : country), onRemove: () => setCountry("") }] : []),
    ...(typeFilter ? [{ id: "type", label: projectTypeLabel(typeFilter, ui), onRemove: () => setTypeFilter("") }] : []),
    ...(yearFilter ? [{ id: "year", label: yearFilter, onRemove: () => setYearFilter("") }] : []),
    ...(activeDirector ? [{ id: "director", label: activeDirector, onRemove: () => setDirectorFilter("") }] : []),
  ];
  const hasFilters = Boolean(query || chips.length);
  const views = <div className="flex shrink-0 rounded-xl border border-border bg-bg-elevated p-1" role="group" aria-label={ui("locations.viewLabel")}>
    {([{ value: "list", icon: LayoutList, label: ui("locations.viewList") }, { value: "grid", icon: LayoutGrid, label: ui("Ui.text_2cc48b15f4ffeb") }] as const).map(({ value, icon: Icon, label }) => <button type="button" key={value} aria-label={label} title={label} aria-pressed={view === value} onClick={() => setView(value)} className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${view === value ? "bg-gold/10 text-gold" : "text-text-muted hover:text-text-primary"}`}><Icon size={18} aria-hidden="true" /></button>)}
  </div>;
  const phaseOptions = phase && !phases.some(option => option.value === phase) ? [{ value: phase, label: projectPhaseLabel(phase, ui) }, ...phases] : phases;
  const fields = [{ label: ui("ProjectPhase.label"), value: phase ?? "", options: phaseOptions, onChange: setPhase }, { label: t("filterType"), value: typeFilter, options: types, onChange: setTypeFilter }, { label: t("filterYear"), value: yearFilter, options: years, onChange: setYearFilter }, { label: t("filterDirector"), value: activeDirector, options: directors, onChange: setDirectorFilter }];

  const browseControls = <MobileBrowseControls nativePrimaryControl={journal ? <BrowseSelect label={ui("ProjectPhase.label")} value={phase ?? ""} options={[{value:"",label:ui("ProjectPhase.all")}, ...phaseOptions.filter(option => option.value !== "")]} onChange={setPhase} /> : undefined} nativeMoreCategory nativeFilterArea="projects" placeFilters={(!!country || countries.length > 0) && <CountrySelect popup value={country} onChange={value => { geography.setEnabled(false); setCountry(value); }} codes={countries.map(option => option.value)} />} nativePlaceFilters={<><p className="mb-3 text-sm text-text-muted">{ui("BrowseFilters.projectPlaceUnavailable")}</p><CountrySelect popup value={country} onChange={value => { geography.setEnabled(false); setCountry(value); }} codes={countries.map(option => option.value)} /></>} nativeCategory={{label:t("filterType"),value:typeFilter,options:types,onChange:setTypeFilter}} nativeCategoryKind="projectType" preference={<BrowseGeography geography={geography} />} query={query} onQueryChange={setQuery} searchPlaceholder={t("searchPlaceholder")}
      sortValue={sort} sortOptions={sortOptions} onSortChange={value => { geography.setEnabled(false); setSort(value as ProjectSort); }}
      categoryLabel={ui("props.categoryBtn")} allCategoryLabel={ui("common.allProjects")} categories={categories} categoryValues={selectedCategories} onCategoryValuesChange={changeCategories} categoryValue={category ?? ""} onCategoryChange={changeCategory}
      nativeViewControls={<DirectoryViewControls views={journal ? ["grid", "list"] : undefined} value={view} onChange={value => { if (value !== "map") setView(value); }} unavailable={{map:ui("NativeBrowse.projectMapUnavailable")}} />}
      resultCount={countReady ? total : null} resultSummary={countSummary} viewControls={views} filterCount={chips.length} chips={chips} onReset={reset} resetLabel={t("resetFilters")} showResultsLabel={countReady ? ui("Ui.text_52ca04e867ebdc", { value1: String(total) }) : countSummary}>

      {fields.filter((field,index) => (!journal || index > 1) && (field.options.length || field.value)).map(field => <MobileFilterField key={field.label} label={field.label}><MobileFilterSelect value={field.value} onChange={field.onChange} options={field.options} placeholder={ui("common.all")} label={field.label} /></MobileFilterField>)}
    </MobileBrowseControls>;
  const hasPlanning = phaseOptions.some(option => option.value === "planung");
  const phaseControls = (!phaseValid || !!phase || hasPlanning) && <div className={`mb-4 flex flex-wrap gap-2 ${styles.phaseControls}`} role="group" aria-label={ui("ProjectPhase.label")}>
        {(["", "planung"] as const).filter(value => !value || hasPlanning).map(value => <button key={value} type="button" aria-pressed={phaseValid && (phase ?? "") === value}
          onClick={() => setPhase(value)} className={`min-h-11 rounded-xl border px-3 text-sm ${phaseValid && (phase ?? "") === value ? "border-gold/30 bg-gold/10 text-gold" : "border-border text-text-secondary"}`}>
          {ui(value ? "ProjectPhase.planning" : "ProjectPhase.all")}
        </button>)}
      </div>;

  return <div className="mobile-bottom-nav-clear">
    {journal ? browseControls : simpleApp ? <div className={`site-container ${styles.browseHeader}`}>
      {phaseControls}
      <details className={styles.filterDisclosure}>
        <summary><span>{ui("Organizations.search")} · {ui("locations.filterBtn")}{hasFilters && <small>{ui("Ui.text_75e581194056a5")}</small>}</span><ChevronDown size={15} aria-hidden="true" /></summary>
        <div className={styles.filterBody}>{browseControls}</div>
      </details>
    </div> : browseControls}

    <div className="site-container pb-8 pt-4 sm:pb-12">
      {!simpleApp && phaseControls}
      {!phaseValid && <p role="alert" className="py-4 text-crimson-light">{ui("ProjectPhase.invalid")}</p>}
      {(!paged || !remote.checking && !remote.error) && <MyProjectSubmissions key={sessionId ?? "guest"} />}
      {phaseValid && paged && remote.loading && <p role="status" className="py-5 text-text-muted">{ui("common.loading")}</p>}
      {phaseValid && paged && remote.error && <div role="alert" className="py-5"><p>{ui("System.requestFailed")}</p><button type="button" className="min-h-11 text-gold" onClick={remote.retry}>{ui("setup.copy49")}</button></div>}
      <div hidden={!phaseValid} aria-hidden={paged && (remote.checking || remote.error) || undefined} style={paged && (remote.checking || remote.error) ? { visibility: "hidden", pointerEvents: "none" } : undefined} inert={paged && (remote.checking || remote.error) || undefined}>


      {filtered.length === 0 && !(paged && (remote.checking || remote.error)) ? <div className="browse-card px-5 py-10 text-center">
        <Clapperboard size={30} className="mx-auto mb-3 text-text-muted" aria-hidden="true" />
        <h2 className="text-lg font-semibold">{t("emptyTitle")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">{hasFilters ? t("emptyFiltered") : t("emptyCategory")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          {hasFilters ? <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-border px-4 text-sm text-gold">{t("resetFilters")}</button> : <Link className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm text-gold" href="/projects">{ui("common.allProjects")}</Link>}
          <Link className="inline-flex min-h-11 items-center rounded-xl bg-gold px-4 text-sm font-semibold text-bg-primary" href="/projects/neu">{t("addProject")}</Link>
        </div>
      </div> : nativeAppearance ? <NativeProjectResults projects={visibleProjects} view={view} suspendMedia={paged && (remote.checking || remote.error)} /> : <ProjectBrowseResults projects={filtered} view={view} />}
      </div>
      {phaseValid && nativeAppearance && shown < total && <div className="mt-5 flex justify-center">
        <button type="button" className="min-h-11 rounded-xl border border-border bg-bg-elevated px-5 py-3 text-sm font-semibold text-gold" disabled={paged && (remote.loading || remote.error)} onClick={() => setResultWindow({ key: resultKey, count: shown + PROJECT_RESULT_BATCH })}>{t("showMore")}</button>
      </div>}
    </div>
  </div>;
}
