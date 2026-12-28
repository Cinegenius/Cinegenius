"use client";

import { ArrowUpDown,ChevronDown,Briefcase,Building2,Clapperboard,Home,MapPin,Search,SlidersHorizontal,Tag,UsersRound,X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Children,Fragment,cloneElement,isValidElement,useEffect,useId,useRef,useState,type ReactNode } from "react";
import BrowseSelect from "@/components/BrowseSelect";
import DirectoryChoices from "@/components/DirectoryChoices";
import { directoryFilterChips } from "@/lib/browse-filter-controls";
import BrowseResultCount from "@/components/BrowseResultCount";
import NativeBrowseToolbar, { NativeBrowseQuickFilter, type NativeBrowseQuickFilterKind } from "@/components/app/NativeBrowseToolbar";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import { useSwipeDismiss } from "@/lib/use-swipe-dismiss";
import { normalizeOccupation } from "@/lib/gripTaxonomy";
import NativeBrowseFilterPanel, { NativeFilterChoices, NativeFilterTrigger } from "./app/NativeBrowseFilterPanel";


export type BrowseOption = { value: string; label: string; shortLabel?: string; searchTerms?: readonly string[] };
export type BrowseChip = { id: string; label: string; onRemove: () => void };

type MobileBrowseControlsProps = {
  query: string;
  onQueryChange: (value: string) => void;
  searchPlaceholder: string;
  sortValue: string;
  sortOptions: BrowseOption[];
  onSortChange: (value: string) => void;
  categoryLabel: string;
  allCategoryLabel: string;
  categories: BrowseOption[];
  categoryValue: string;
  categoryValues?: string[];
  onCategoryValuesChange?: (values: string[]) => void;
  onCategoryChange: (value: string) => void;
  categoryPlacement?: "toolbar" | "filters";
  resultSummary: ReactNode;
  resultCount: number | null;
  resultActions?: ReactNode;
  viewControls?: ReactNode;
  nativeViewControls?: ReactNode;
  nativeQuickFilters?: ReactNode[];
  nativeCategoryKind?: NativeBrowseQuickFilterKind;
  /** Same real place fields in a separate dropdown in native appearance. */
  placeFilters?: ReactNode;
  nativePlaceFilters?: ReactNode;
  nativePlaceLabel?: string;
  /** Optional existing primary control, e.g. production phase, in Native43. */
  nativePrimaryControl?: ReactNode;
  /** Visible place/category controls on the website; native keeps its existing toolbar. */
  primaryFilters?: (category: ReactNode) => ReactNode;
  nativeAdditionalFilters?: ReactNode;
  nativeFilterArea?: "crew" | "marketplace" | "locations" | "companies" | "jobs" | "projects";
  nativeCategory?: { label: string; value: string; options: BrowseOption[]; onChange: (value: string) => void };
  nativeCategoryPanel?: ReactNode;
  nativeMoreCategory?: boolean;
  filterCount: number;
  chips?: BrowseChip[];
  onReset: () => void;
  resetLabel: string;
  showResultsLabel: string;
  preference?: ReactNode;
  onSearch?: () => void;
  onClearSearch?: () => void;
  children?: ReactNode;
};

/** Shared compact search, sorting, category and filter panel for directory pages. */
export default function MobileBrowseControls({
  query, onQueryChange, searchPlaceholder, sortValue, sortOptions, onSortChange,
  categoryLabel, allCategoryLabel, categories, categoryValue, categoryValues, onCategoryValuesChange, onCategoryChange, categoryPlacement = "filters",
  resultSummary, resultCount, resultActions, viewControls, nativeViewControls, nativeQuickFilters, nativeCategoryKind = "category", placeFilters, nativePlaceFilters, nativePlaceLabel, nativePrimaryControl, primaryFilters, nativeAdditionalFilters, nativeFilterArea, nativeCategory, nativeCategoryPanel, nativeMoreCategory, filterCount: nativeFilterCount, chips: allChips = [], onReset, resetLabel, showResultsLabel, preference, onSearch, onClearSearch, children,
}: MobileBrowseControlsProps) {
  const uiText = useTranslations();
  const nativeAppearance = useNativeAppAppearance();
  const filmjournal = useNativeFilmjournal() && !!nativeFilterArea && ["crew", "locations", "marketplace", "companies", "projects"].includes(nativeFilterArea);

  const [open, setOpen] = useState(false);
  const [choicesOpen, setChoicesOpen] = useState(false);
  const choicesId = useId();
  const choicesTrigger = useRef<HTMLButtonElement>(null);
  const webDirectory = !nativeAppearance && (!!nativeFilterArea || categoryPlacement === "toolbar");
  const chips = webDirectory ? directoryFilterChips(allChips) : allChips;
  const filterCount = nativeAppearance ? nativeFilterCount : chips.length;
  const selectedCategories = categoryValues ?? (categoryValue ? [categoryValue] : []);
  const categoryOptions = categories.filter(option => option.value);
  const showCategory = webDirectory && (categoryOptions.length > 0 || selectedCategories.length > 0);
  const primaryRow = webDirectory && (!!primaryFilters || nativeFilterArea === "jobs");
  const hasDetails = !webDirectory || !!primaryFilters || Children.toArray(children).length > 0
    || (nativeFilterArea !== "jobs" && (!!placeFilters || sortOptions.length > 1 || !!preference));
  const categoryNames = selectedCategories.map(value => {
    const option = categoryOptions.find(item => item.value === value);
    return option?.shortLabel || option?.label || value;
  });
  const isDirectChoice = (chip: BrowseChip) => showCategory && categoryOptions.some(option =>
    chip.id === "category:" + option.value || chip.id === "department:" + option.value);
  const orderedChips = webDirectory ? [...chips.filter(chip => !isDirectChoice(chip)), ...chips.filter(isDirectChoice)] : chips;
  const hasFilters = filterCount > 0 || !!categoryValue;
  const [placeResetEpoch,setPlaceResetEpoch]=useState(0);
  const resetFilters = () => { setPlaceResetEpoch(epoch => epoch + 1); setChoicesOpen(false); onReset(); };
  const [nativePanel, setNativePanel] = useState<"place" | "category" | "more" | null>(null);
  const placeTrigger = useRef<HTMLButtonElement>(null), categoryTrigger = useRef<HTMLButtonElement>(null);
  const nativeCategoryValue = nativeCategory?.value ?? categoryValue;
  const nativeCategoryOptions = nativeCategory?.options ?? categories;
  const nativeCategoryChange = nativeCategory?.onChange ?? onCategoryChange;
  const nativeTitle = nativeCategory?.label ?? (nativeFilterArea ? uiText(`BrowseFilters.${nativeFilterArea}`) : categoryLabel);
  // The Jobs picker changes the department, not the employment type used by the app.
  const pickerLabel = nativeFilterArea === "jobs" ? uiText("BrowseFilters.crew")
    : nativeFilterArea === "projects" ? categoryLabel : nativeTitle;
  const CategoryIcon = nativeFilterArea === "crew" ? UsersRound : nativeFilterArea === "locations" ? Home : nativeFilterArea === "companies" ? Building2 : nativeFilterArea === "jobs" ? Briefcase : nativeFilterArea === "projects" ? Clapperboard : Tag;
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLElement>(null);
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const controls = useRef<HTMLElement>(null);
  const hasViewControls = !!viewControls;
  // Keep the floating map shortcut clear of the filters and reset buttons.
  useEffect(() => {
    const element = controls.current;
    if (!element || !primaryRow || !hasViewControls || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      element.toggleAttribute("data-filters-visible", entry.isIntersecting);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.removeAttribute("data-filters-visible");
    };
  }, [primaryRow, hasViewControls]);
  useSwipeDismiss(panel, open && nativeAppearance, () => setOpen(false));

  useEffect(() => {
    const element = dialog.current;
    if (!open || !nativeAppearance || !element) return;
    const trigger = filterTrigger.current;
    const previous = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    element.showModal();
    element.querySelector<HTMLButtonElement>("[data-filter-close]")?.focus({preventScroll: true});
    const viewport = window.visualViewport;
    const resize = () => {
      const height = viewport?.height ?? window.innerHeight;
      element.style.top = `${viewport?.offsetTop ?? 0}px`;
      element.style.height = `${height}px`;
      element.style.setProperty("--browse-panel-height", `${height * 0.88}px`);
      if (nativeAppearance && trigger) {
        const anchor = trigger.getBoundingClientRect();
        const top = viewport?.offsetTop ?? 0;
        const left = viewport?.offsetLeft ?? 0;
        const width = Math.min(328, (viewport?.width ?? window.innerWidth) - 24);
        const below = top + height - anchor.bottom - 20;
        const above = anchor.top - top - 20;
        const down = below >= Math.min(320, above);
        const room = Math.max(88, down ? below : above);
        const compactViewport = Math.max(below, above) < 160;
        element.style.setProperty("--native-filter-width", `${width}px`);
        element.style.setProperty("--native-filter-left", `${Math.max(left + 12, Math.min(anchor.right - width, left + (viewport?.width ?? window.innerWidth) - width - 12))}px`);
        element.style.setProperty("--native-filter-top", `${compactViewport ? top + 12 : down ? anchor.bottom + 8 : anchor.top - 8}px`);
        element.style.setProperty("--native-filter-height", `${compactViewport ? Math.max(88, height - 24) : Math.min(420, room)}px`);
        element.style.setProperty("--native-filter-shift", compactViewport || down ? "none" : "translateY(-100%)");
      }
    };
    const back = () => setOpen(false);
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    window.addEventListener("popstate", back);
    return () => {
      if (element.open) element.close();
      document.body.style.overflow = previous;
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
      window.removeEventListener("popstate", back);
      const restoreFocus = trigger?.isConnected ? trigger : previousFocus;
      if (restoreFocus instanceof HTMLElement && restoreFocus.isConnected) restoreFocus.focus({preventScroll: true});
    };
  }, [open, nativeAppearance]);

  const searchField = (
    <label className={`mobile-browse-search${nativeAppearance ? " native-browse-search" : ""}`}>
          {(nativeAppearance || !onSearch) && <Search size={18} aria-hidden="true" />}
          <span className="sr-only">{searchPlaceholder}</span>
          <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={nativeAppearance && !filmjournal ? uiText("UnifiedSearch.placeholder") : searchPlaceholder} onKeyDown={event => { if (event.key === "Enter" && onSearch) { event.preventDefault(); onSearch(); } }} />
          {onSearch && <button data-search-submit type="button" aria-label={uiText("Organizations.search")} onClick={onSearch}><Search size={18} /></button>}
          {query && <button type="button" aria-label={uiText("locations.landingClear")} onClick={() => !nativeAppearance && onClearSearch ? onClearSearch() : onQueryChange("")}><X size={17} /></button>}
        </label>
  );

  const categoryField = showCategory && (
    <div className="mobile-filter-field directory-category-field">
      <span>{categoryLabel}</span>
      <button type="button" ref={choicesTrigger} className="browse-filter-select directory-category-toggle"
        aria-label={[categoryLabel, ...categoryNames].join(", ")} aria-expanded={choicesOpen}
        aria-controls={choicesOpen ? choicesId : undefined}
        title={categoryNames.join(", ") || allCategoryLabel}
        onClick={() => { setOpen(false); setChoicesOpen(value => !value); }}>
        <span className="min-w-0 flex-1 truncate">{categoryNames.join(", ") || allCategoryLabel}</span>
        {categoryNames.length > 1 && <span className="mobile-browse-count">{categoryNames.length}</span>}
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
      </button>
    </div>
  );
  const choiceList = showCategory && <DirectoryChoices label={pickerLabel} options={categoryOptions} values={selectedCategories}
    list={primaryRow} multiple={!!onCategoryValuesChange}
    onChange={values => onCategoryValuesChange ? onCategoryValuesChange(values) : onCategoryChange(values[0] ?? "")} />;
  const sortControls = webDirectory && <>
    {sortOptions.length > 1 && <BrowseSelect label={uiText("creators.sort")} value={sortValue}
      options={sortOptions} onChange={onSortChange} icon={<ArrowUpDown size={15} />}
      triggerClassName="mobile-browse-sort" />}
    {preference}
  </>;

  return (
    <section ref={controls} data-filmjournal-controls={filmjournal || undefined} className={`mobile-browse-controls${primaryRow ? " mobile-browse-controls--primary" : ""}`} aria-label={uiText("Ui.text_18e437adcea246")}>
      <div className="site-container mobile-browse-controls__inner" onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented || !choicesOpen) return;
        setChoicesOpen(false);
        choicesTrigger.current?.focus({ preventScroll: true });
      }}>
        {primaryRow && <div className="mobile-browse-primary">
          {primaryFilters
            ? <Fragment key={placeResetEpoch}>{primaryFilters(categoryField)}</Fragment>
            : <div className="directory-job-fields">{categoryField}{placeFilters}</div>}
          {choicesOpen && <div id={choicesId}>{choiceList}</div>}
        </div>}
        {!filmjournal && searchField}
        {!nativeAppearance && (
          <div className="mobile-browse-controls__row">
            {hasDetails && <button ref={filterTrigger} type="button" className="mobile-browse-action"
              onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}
              onClick={() => { setChoicesOpen(false); setOpen(value => !value); }} aria-expanded={open}>
              {open ? <X size={17} aria-hidden="true" /> : <SlidersHorizontal size={17} aria-hidden="true" />}
              <span>{uiText(primaryRow ? "creators.moreFilters" : "locations.filterBtn")}</span>
              {filterCount > 0 && <span className="mobile-browse-count">{filterCount}</span>}
            </button>}
            {primaryRow && sortControls}
          </div>
        )}
        {!primaryRow && choiceList}

        {!nativeAppearance && hasDetails && open && (
          <div className="directory-inline-filters" onKeyDown={event => {
            if (event.key !== "Escape" || event.defaultPrevented) return;
            setOpen(false);
            filterTrigger.current?.focus();
          }}>
              {webDirectory && !primaryRow && <div className="directory-mobile-sort hidden">
                {sortOptions.length > 1 && <MobileFilterField label={uiText("creators.sort")}>
                  <BrowseSelect label={uiText("creators.sort")} value={sortValue} options={sortOptions} onChange={onSortChange} triggerClassName="browse-filter-select" />
                </MobileFilterField>}
                {preference}
              </div>}
            {!webDirectory && (categoryOptions.length > 0 || categoryValue) &&
              <MobileFilterField label={categoryLabel}>
                <MobileFilterSelect value={categoryValue} onChange={onCategoryChange} options={categoryOptions} placeholder={allCategoryLabel} />
              </MobileFilterField>}
            {!primaryRow && placeFilters && <div className="directory-inline-place">{placeFilters}</div>}
            {children}
            {primaryFilters && <div className="directory-refinements">
              {placeFilters && <details className="directory-place-facets">
                <summary>{uiText("Places.region")} · {uiText("Places.city")} <ChevronDown size={15} aria-hidden="true" /></summary>
                <div className="directory-inline-place">{placeFilters}</div>
              </details>}
              <p className="text-xs text-text-muted"><a href="https://www.geonames.org/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline">{uiText("Places.source")}</a>{" · "}<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline">{uiText("Places.sourceLicense")}</a>{" · "}{uiText("Places.sourceChanges")}</p>
            </div>}
            {!primaryRow && <div className="directory-inline-actions">
              <button type="button" onClick={resetFilters} className="mobile-filter-reset">{resetLabel}</button>
              <button type="button" className="mobile-filter-apply" onClick={() => {
                setOpen(false);
                filterTrigger.current?.focus({ preventScroll: true });
                onSearch?.();
              }}>{showResultsLabel}</button>
            </div>}
          </div>
        )}

        <div className="mobile-browse-summary">
          {nativeAppearance ? <NativeBrowseToolbar search={filmjournal ? searchField : undefined} count={resultCount} countLabel={resultSummary} viewControls={nativeViewControls ?? viewControls}
            keepTwoFilters={!!nativeFilterArea}
            filters={nativeFilterArea ? [
              filmjournal ? nativePrimaryControl ?? <button key="place" ref={placeTrigger} type="button" className="filmjournal-place-trigger" aria-label={[uiText("BrowseFilters.place"), nativePlaceLabel].filter(Boolean).join(": ")} aria-haspopup="dialog" aria-expanded={nativePanel === "place"} onClick={() => setNativePanel("place")}><MapPin size={18} aria-hidden="true" /><span>{nativePlaceLabel || uiText("BrowseFilters.place")}</span><ChevronDown size={14} aria-hidden="true" /></button> : <NativeFilterTrigger key="place" triggerRef={placeTrigger} label={uiText("BrowseFilters.place")} icon={<MapPin aria-hidden="true" />} open={nativePanel === "place"} onClick={() => setNativePanel("place")} />,
              <NativeFilterTrigger key="category" triggerRef={categoryTrigger} label={nativeTitle} icon={<CategoryIcon aria-hidden="true" />} active={!!nativeCategoryValue} open={nativePanel === "category"} onClick={() => setNativePanel("category")} />,
            ] : nativeQuickFilters ?? [
              ...(categories.length || categoryValue ? [<NativeBrowseQuickFilter key="category" kind={nativeCategoryKind} label={categoryLabel} value={categoryValue} onChange={onCategoryChange} options={[{value:"",label:allCategoryLabel},...categories]} />] : []),
              <NativeBrowseQuickFilter key="sort" kind="sort" label={uiText("creators.sort")} value={sortValue} options={sortOptions} onChange={onSortChange} icon={<ArrowUpDown size={18} />} />,
            ]}
            moreAction={<button ref={filterTrigger} type="button" onClick={() => nativeFilterArea ? setNativePanel("more") : setOpen(true)} aria-label={uiText("locations.filterBtn")} aria-haspopup="dialog" aria-expanded={nativePanel === "more" || open}><SlidersHorizontal size={17} aria-hidden="true" />{filmjournal && <span>{uiText("locations.filterBtn")}</span>}{filterCount > 0 && <span className="native-browse-filter-dot" aria-hidden="true" />}</button>} />
            : <div className="mobile-browse-summary-row">
                {resultActions ? <div className="mobile-browse-summary-with-actions">
                  <BrowseResultCount count={resultCount} label={resultSummary} />
                  <div className="mobile-browse-result-actions">{resultActions}</div>
                </div> : <BrowseResultCount count={resultCount} label={resultSummary} />}
                {webDirectory && !primaryRow && <div className="directory-order">{sortControls}</div>}
                {!webDirectory && preference}
                {viewControls}
              </div>}
          {(chips.length > 0 || (!nativeAppearance && hasFilters)) && (
            <div className="mobile-browse-chips" aria-label={uiText("Ui.text_75e581194056a5")}>
              <button type="button" data-directory-reset={webDirectory || undefined} className="min-h-11 px-2 text-xs underline" onClick={resetFilters}>{resetLabel}</button>
              {orderedChips.slice(0, 3).map((chip) => (
                <span key={chip.id} className="mobile-browse-chip" data-direct-choice={isDirectChoice(chip) || undefined}>
                  <span className="truncate">{chip.label}</span>
                  <button type="button" aria-label={uiText("Ui.text_f10fe7a27ce274", { value1: String(chip.label) })} onClick={chip.onRemove}><X size={13} /></button>
                </span>
              ))}
              {chips.length > 3 && (
                <details className="mobile-browse-chip-more">
                  <summary>{uiText.rich("Ui.text_4527b0695b24a0", { value1: () => (chips.length - 3) })}</summary>
                  <div className="mobile-browse-chips mobile-browse-chips--extra">
                    {orderedChips.slice(3).map((chip) => (
                      <span key={chip.id} className="mobile-browse-chip" data-direct-choice={isDirectChoice(chip) || undefined}>
                        <span className="truncate">{chip.label}</span>
                        <button type="button" aria-label={uiText("Ui.text_f10fe7a27ce274", { value1: String(chip.label) })} onClick={chip.onRemove}><X size={13} /></button>
                      </span>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
      </div>

      {nativeAppearance && nativePanel && <NativeBrowseFilterPanel
        title={nativePanel === "place" ? uiText("BrowseFilters.place") : nativePanel === "category" ? nativeTitle : uiText("locations.filterBtn")}
        trigger={nativePanel === "place" ? placeTrigger : nativePanel === "category" ? categoryTrigger : filterTrigger}
        onClose={() => setNativePanel(null)} onReset={nativePanel === "category" ? () => nativeCategoryChange("") : nativePanel === "place" ? () => {setPlaceResetEpoch(epoch=>epoch+1);onReset();} : onReset}>
        {nativePanel === "place" ? <Fragment key={placeResetEpoch}>{nativePlaceFilters ?? placeFilters}</Fragment> : nativePanel === "category" ? nativeCategoryPanel ?? <NativeFilterChoices label={nativeTitle}
          selected={[nativeCategoryValue]} options={[{ value: "", label: allCategoryLabel }, ...nativeCategoryOptions]}
          onChange={value => nativeCategoryChange(value === nativeCategoryValue ? "" : value)} /> : <div className="space-y-3">
          {filmjournal && nativePrimaryControl && <Fragment key={placeResetEpoch}>{nativePlaceFilters ?? placeFilters}</Fragment>}
          {filmjournal && <div><h3 className="mb-2 text-sm font-semibold">{nativeTitle}</h3>{nativeCategoryPanel ?? <NativeFilterChoices label={nativeTitle} selected={[nativeCategoryValue]} options={[{value:"",label:allCategoryLabel},...nativeCategoryOptions]} onChange={value => nativeCategoryChange(value === nativeCategoryValue ? "" : value)} />}</div>}
          {sortOptions.length > 1 && <MobileFilterField label={uiText("creators.sort")}><MobileFilterSelect label={uiText("creators.sort")} value={sortValue} options={sortOptions} onChange={onSortChange} placeholder={uiText("creators.sort")} /></MobileFilterField>}
          {nativeMoreCategory && <MobileFilterField label={categoryLabel}><MobileFilterSelect label={categoryLabel} value={categoryValue} options={categories} onChange={onCategoryChange} placeholder={allCategoryLabel} /></MobileFilterField>}
          {preference}{resultActions}{nativeAdditionalFilters ?? children}
        </div>}
      </NativeBrowseFilterPanel>}

      {nativeAppearance && open && (
        <dialog ref={dialog} className="mobile-filter-dialog" data-native-browse-dialog={nativeAppearance ? "v1" : undefined} aria-modal="true" aria-label={uiText("locations.filterBtn")} onCancel={event => { event.preventDefault(); setOpen(false); }}
          onKeyDown={event => {
            if (!nativeAppearance || event.key !== "Tab" || event.defaultPrevented) return;
            // WebKit can otherwise send Tab to browser chrome when its system
            // button-navigation preference is off. Keep this modal usable too.
            const targets = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button,a[href],input,select,textarea,[tabindex]"))
              .filter(element => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[hidden],[inert]") && element.getClientRects().length > 0);
            if (!targets.length) return;
            const current = targets.indexOf(document.activeElement as HTMLElement);
            const index = current < 0 ? (event.shiftKey ? targets.length - 1 : 0) : (current + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
            event.preventDefault();
            targets[index].focus();
          }}>
          <button tabIndex={-1} className="mobile-filter-dialog__backdrop" aria-label={uiText("Ui.text_5f423bd7da0e95")} onClick={() => setOpen(false)} />
          <section ref={panel} className="mobile-filter-panel browse-popup-surface">
            <div data-swipe-dismiss-handle className="mobile-filter-panel__handle" />
            <header data-swipe-dismiss-handle className="mobile-filter-panel__header">
              <h2>{uiText("locations.filterBtn")}</h2>
              <button data-filter-close type="button" aria-label={uiText("ProfilePhotoCrop.close")} onClick={() => setOpen(false)}><X size={20} /></button>
            </header>
            <div className="mobile-filter-panel__content">
              {nativeAppearance && <>
                {sortOptions.length > 1 && <MobileFilterField label={uiText("creators.sort")}><MobileFilterSelect label={uiText("creators.sort")} value={sortValue} options={sortOptions} onChange={onSortChange} placeholder={uiText("creators.sort")} /></MobileFilterField>}
                {preference}
                {resultActions && <div className="mobile-browse-result-actions">{resultActions}</div>}
              </>}
              {(categories.length > 0 || categoryValue) && <label className="mobile-filter-field">
                <span>{categoryLabel}</span>
                <MobileFilterSelect label={categoryLabel} value={categoryValue} onChange={onCategoryChange} options={categories.filter(option => option.value)} placeholder={allCategoryLabel} />
              </label>}
              {placeFilters}
              {children}

            </div>
            <footer className="mobile-filter-panel__footer">
              <button type="button" className="mobile-filter-reset" onClick={resetFilters}>{resetLabel}</button>
              <button type="button" className="mobile-filter-apply" onClick={() => { setOpen(false); onSearch?.(); }}>{showResultsLabel}</button>
            </footer>
          </section>
        </dialog>
      )}
    </section>
  );
}

export function MobileFilterField({ label, children }: { label: string; children: ReactNode }) {
  if (isValidElement<{ options?: BrowseOption[]; value?: string; label?: string }>(children) && children.type === MobileFilterSelect) {
    if (!children.props.value && !children.props.options?.length) return null;
    children = cloneElement(children, { label: children.props.label ?? label });
  }
  return <label className="mobile-filter-field"><span>{label}</span>{children}</label>;
}

export function MobileFilterSelect({ value, onChange, options, placeholder, label }: {
  value: string;
  onChange: (value: string) => void;
  options: BrowseOption[];
  placeholder: string;
  label?: string;
}) {
  return <BrowseSelect label={label ?? placeholder} value={value} onChange={onChange}
    triggerClassName="browse-filter-select"
    options={[
      { value: "", label: placeholder },
      ...(value && !options.some(option => option.value === value) ? [{ value, label: value, disabled: true }] : []),
      ...options,
    ]} />;
}

export function BrowseRoleFilter({ label, placeholder, options, selected, onChange }: { label: string; placeholder: string; options: BrowseOption[]; selected: Set<string>; onChange: (values: Set<string>) => void }) {
  const [query, setQuery] = useState("");
  const t = useTranslations("creators");
  if (!options.length && !selected.size) return null;
  const normalizedQuery = normalizeOccupation(query);
  const compactQuery = normalizedQuery.replaceAll(" ", "");
  const visible = options.filter(option => !normalizedQuery || [option.label, ...(option.searchTerms ?? [])].some(term => {
    const normalized = normalizeOccupation(term);
    return normalized.includes(normalizedQuery) || normalized.replaceAll(" ", "").includes(compactQuery);
  }));
  return <fieldset className="mobile-filter-field">
    <legend className="mb-2 text-xs text-text-muted">{label}</legend>
    <details className="rounded-xl border border-border bg-bg-primary">
      <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm text-text-secondary">{label}{selected.size > 0 && ` (${selected.size})`}</summary>
      <div className="space-y-2 px-3 pb-3">
        <input aria-label={placeholder} placeholder={placeholder} type="search" value={query} onChange={event => setQuery(event.target.value)} />
        <div className="max-h-64 overflow-y-auto overscroll-contain">
          {!visible.length && <p role="status" className="py-3 text-sm text-text-muted">{t("noRolesFound")}</p>}
          {visible.map(option => <label key={option.value} className="flex min-h-11 items-center gap-3 py-2 text-sm text-text-secondary">
            <input type="checkbox" className="browse-role-checkbox" checked={selected.has(option.value)} onChange={event => { const next = new Set(selected); if (event.target.checked) next.add(option.value); else next.delete(option.value); onChange(next); }} />
            <span>{option.label}</span>
          </label>)}
        </div>
      </div>
    </details>
  </fieldset>;
}
