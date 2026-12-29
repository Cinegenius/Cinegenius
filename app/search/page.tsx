"use client";
import { requestCatalogue } from "@/lib/catalogue-request";
import BrowseResultCount from "@/components/BrowseResultCount";
import PageHeader from "@/components/PageHeader";
import { useNativeAppAppearance } from "@/lib/use-native-app-appearance";
import styles from "./Search.module.css";

import ResultCard, { getLocalizedTypeConfig } from "@/components/SearchResultCard";
import dynamic from "next/dynamic";

import { ANIMAL_DEPARTMENT_LABEL } from "@/lib/animal-taxonomy";
import { useSearchLocation } from "@/lib/use-search-location";
import { useViewUrl } from "@/lib/use-view-url";
import {
ArrowRight,
Briefcase,
Building2,
Car,
Loader2,
MapPin,
Package,
PawPrint,
Search,
Users,
X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { directoryDestination } from "@/lib/directory-search";
import { Suspense,useCallback,useEffect,useRef,useState } from "react";

// ─── Types ─────────────────────────────────────────────────────────────────────

type Result = {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  price: number;
  priceLabel?: string;
  image: string | null;
  available: boolean | null;
};

// ─── Config ────────────────────────────────────────────────────────────────────

// ─── Suggestion chips ──────────────────────────────────────────────────────────

// ─── Result Card ───────────────────────────────────────────────────────────────


function getLocalizedSUGGESTIONS(translate: (key: string) => string) { return ([
  translate("search.suggestion1"),
  translate("search.suggestion2"),
  translate("Ui.text_361a1ee712bf01"),
  translate("Ui.text_bc846b11ef2b96"),
  translate("Ui.text_6dfd6bbec03767"),
  translate("Ui.text_fb39eb3a7e4f5b"),
  translate("Ui.text_04c75c3932f8a1"),
  translate("Ui.text_ae6b424c00c367"),
]); }

function getLocalizedTABS(translate: (key: string) => string, native: boolean) {
  return ([
  { id: "all",      label: translate("common.all"),       icon: Search   },
  { id: "profile",  label: translate("nav.crew"),       icon: Users    },
  { id: "location", label: translate("nav.locations"),   icon: MapPin   },
  { id: "job",      label: translate("nav.jobs"),       icon: Briefcase },
  { id: "vehicle",  label: translate("footer.links_vehicles"),  icon: Car      },
  { id: "prop",     label: native ? translate("search.typeProps") : translate("nav.marketplace"), icon: Package  },
  { id: "company",  label: translate("nav.companies"),     icon: Building2 },
  {id:"animal", label:ANIMAL_DEPARTMENT_LABEL, icon:PawPrint},
] as const);
}

// ─── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ query }: { query: string }) {
  const uiText = useTranslations();

  return (
    <div data-search-empty="" className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-16 h-16 rounded-2xl bg-bg-elevated border border-border flex items-center justify-center mb-4">
        <Search size={24} className="text-text-muted" />
      </div>
      <h3 className="font-display text-lg font-bold text-text-primary mb-2">
        {query ? uiText("Ui.text_e1471e0fb6e53f", { value1: String(query) }) : uiText("Ui.text_4d58c218c80da9")}
      </h3>
      <p className="text-sm text-text-muted max-w-xs leading-relaxed">
        {query
          ? uiText("Ui.text_3e8f1535ea7b1b")
          : uiText("Ui.text_38381481ff29f2")}
      </p>
    </div>
  );
}

// ─── Main Search Content ───────────────────────────────────────────────────────

function SearchContent() {
  const router = useRouter();
  const uiText = useTranslations();
  const SUGGESTIONS = getLocalizedSUGGESTIONS(uiText);

  const uiOptionLabels: Record<string, string> = {
    "Kamerafrau/-mann": uiText("search.suggestion1"),
    "Warehouse Berlin": uiText("search.suggestion2"),
    "Oldtimer 1960s": uiText("Ui.text_361a1ee712bf01"),
    "Regie Kurzfilm": uiText("Ui.text_bc846b11ef2b96"),
    "Studio München": uiText("Ui.text_6dfd6bbec03767"),
    "Schauspieler/in gesucht": uiText("Ui.text_fb39eb3a7e4f5b"),
    "Drohnenpilot/in": uiText("Ui.text_04c75c3932f8a1"),
    "Fotostudio Hamburg": uiText("Ui.text_ae6b424c00c367"),
  };

  const typeConfig = getLocalizedTypeConfig(uiText);
  const native = useNativeAppAppearance();
  const TABS = getLocalizedTABS(uiText, native);


  const t = useTranslations("search");
  const animals = useTranslations("FilmAnimals");
  const searchParams = useSearchLocation();

  const initialQ = searchParams.get("q") ?? "";
  const initialType = searchParams.get("type") ?? "all";

  const [query, setQuery] = useState(initialQ);
  const [inputValue, setInputValue] = useState(initialQ);
  const [activeTab, setActiveTab] = useState(initialType);
  // Browser Back and a new header search can reuse this mounted page.
  useEffect(() => { setInputValue(initialQ); }, [initialQ]);
  useEffect(() => { setActiveTab(initialType); }, [initialType]);
  const [results, setResults] = useState<Result[]>([]);
  const [availableTypes, setAvailableTypes] = useState<string[]>([]);
  const searchSerial = useRef({ value: 0 });
  const [searchError, setSearchError] = useState(false);
  const [loading, setLoading] = useState(initialQ.trim().length >= 2);
  const [hasSearched, setHasSearched] = useState(!!initialQ);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const doSearch = useCallback(async (q: string, tab?: string) => {
    const serial = ++searchSerial.current.value;
    setSearchError(false);
    if (q.length < 2) { setResults([]); setAvailableTypes([]); setLoading(false); setHasSearched(false); return; }
    setLoading(true);
    setHasSearched(true);
    const t = tab ?? activeTab;
    try {
      const res = await requestCatalogue(q, t);
      if (!res.ok) throw new Error("search_unavailable");
      const { results: data, availableTypes: types } = await res.json();
      if (serial !== searchSerial.current.value) return;
      setResults(data ?? []); setAvailableTypes(types ?? []);
    } catch {
      if (serial === searchSerial.current.value) { setResults([]); setSearchError(true); }
    } finally {
      if (serial === searchSerial.current.value) setLoading(false);
    }
  }, [activeTab]);

  // One debounced request per input/tab change, including the initial URL.
  useEffect(() => {
    const counter = searchSerial.current;
    ++counter.value;
    debounceRef.current = setTimeout(() => {
      if (!inputValue.trim()) {
        setAvailableTypes([]); setLoading(false); setResults([]); setQuery(""); setHasSearched(false); setSearchError(false);
        return;
      }
      setQuery(inputValue.trim());
      doSearch(inputValue.trim(), activeTab);
    }, 250);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); ++counter.value; };
  }, [inputValue, activeTab, doSearch]);

  const filterParams = new URLSearchParams();
  const terms = inputValue.trim() ? `#${new URLSearchParams({ q: inputValue.trim() })}` : "";
  if (activeTab !== "all") filterParams.set("type", activeTab);
  useViewUrl((filterParams.size ? `/search?${filterParams}` : "/search") + terms, 250);

  // Filter by active tab
  const filtered = activeTab === "all"
    ? results
    : results.filter((r) => {
        if (activeTab === "profile") return r.type === "profile" || r.type === "creator";
        return r.type === activeTab;
      });

  // Count per tab
  const countFor = (tabId: string) => {
    if (tabId === "all") return results.length;
    if (tabId === "profile") return results.filter((r) => r.type === "profile" || r.type === "creator").length;
    return results.filter((r) => r.type === tabId).length;
  };

  return (
    <div data-frame-search="" className={native ? "pt-16 min-h-screen" : styles.page}>
      {!native && <PageHeader
        badge={t("accessibleLabel")}
        title={uiText("Ui.text_a4f2922e2d958e")}
        description={t("hint")}
        withBackdrop={false}
      />}
      {/* ── Header / Search bar ── */}
      <div data-search-tools="" className={native ? "bg-bg-secondary border-b border-border" : "site-container"}>
        <div className={native ? "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8" : undefined}>
          {native && <div className="mb-2">
            <p className="text-xs uppercase tracking-widest text-gold font-semibold mb-1">{uiText("Ui.text_a4f2922e2d958e")}</p>
            <h1 className="font-display text-3xl font-bold text-text-primary">
              {query ? <>{uiText.rich("Ui.text_5e878a7206c9f4", { value2: () => (query), part1: chunks => (<span className="text-gradient-gold">{chunks}</span>) })}</> : uiText("Ui.text_2380dfc08d3487")}
            </h1>
          </div>}

          {/* Search input */}
          <div data-search-field="" className={native ? "relative mt-5" : "relative"}>
            {loading
              ? <Loader2 size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gold animate-spin" />
              : <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
            }
            <input
              aria-label={t("accessibleLabel")}
              ref={inputRef}
              enterKeyHint="search"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && inputValue.trim()) {
                  if (debounceRef.current) clearTimeout(debounceRef.current);
                  setQuery(inputValue.trim());
                  doSearch(inputValue.trim());
                }
              }}
              placeholder={t("inputPlaceholder")}
              className="w-full pl-11 pr-12 py-3.5 bg-bg-elevated border border-border rounded-xl text-base text-text-primary placeholder:text-text-muted focus:outline-none focus:border-gold transition-colors"
              autoFocus={!initialQ}
            />
            {inputValue && (
              <button
                type="button" aria-label={t("clearSearch")}
                onClick={() => { setInputValue(""); setResults([]); setHasSearched(false); inputRef.current?.focus(); }}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center text-text-muted hover:text-gold transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Suggestion chips — only when empty */}
          {!inputValue && (
            <div data-search-suggestions="" className="flex flex-wrap gap-2 mt-3">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => { setInputValue(s); }}
                  className="px-3 py-1.5 text-xs border border-border text-text-secondary rounded-full hover:border-gold/50 hover:text-gold transition-all"
                >
                  {(uiOptionLabels[s] ?? s)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Category Tabs ── */}
        <div className={native ? "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8" : undefined}>
          {searchError && <p role="alert" className="flex items-center gap-3 text-sm text-text-secondary">{uiText("System.requestFailed")}<button type="button" className="min-h-11 underline" onClick={() => doSearch(query)}>{uiText("MarketplaceNavigation.retry")}</button></p>}
          <div data-search-tabs="" hidden={!native && !hasSearched && activeTab === "all"} className="flex flex-wrap gap-1 pb-px">
            {TABS.filter(tab => tab.id === "all" || tab.id === activeTab || availableTypes.includes(tab.id)).map(({ id, label, icon: Icon }) => {
              const count = countFor(id);
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-search-tab={id}
                  aria-pressed={isActive}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-1.5 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-all ${
                    isActive
                      ? "border-gold text-gold"
                      : "border-transparent text-text-muted hover:text-text-secondary"
                  }`}
                >
                  <Icon size={13} />
                  {id === "animal" ? animals("portfolio") : label}
                  {results.length > 0 && count > 0 && (native || (id !== "all" && activeTab === "all")) && (
                    <span className={`ml-0.5 text-xs px-1.5 py-0.5 rounded-full ${isActive ? "bg-gold/15 text-gold" : "bg-bg-elevated text-text-muted"}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
            {!native && hasSearched && !searchError && (
              <span role="status" data-search-count="">{!loading && t("resultCount", { count: filtered.length })}</span>
            )}
          </div>
        </div>
      </div>

      {/* ── Results ── */}
      <div data-search-output="" aria-busy={loading} className={native ? "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8" : "site-container"}>
        {native && (hasSearched || loading) && (
            <div className="flex items-center justify-between mb-6">
              <BrowseResultCount count={loading ? null : filtered.length} label={uiText.rich("Ui.text_a225506f79fe9e", { count: filtered.length, part1: chunks => (<span className="font-semibold text-text-primary">{chunks}</span>), value4: () => (activeTab !== "all" && uiText("Ui.text_935a17e04ee5cc", { value1: String(TABS.find((t) => t.id === activeTab)?.label) })) })} />
            </div>
        )}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="flex items-center gap-3 text-text-muted">{uiText.rich("Ui.text_96a278ec9c0db8", { part1: () => (<Loader2 size={20} className="animate-spin text-gold" />), part2: chunks => (<span className="text-sm">{chunks}</span>) })}</div>
          </div>
        )}

        {!loading && !hasSearched && (
          <div data-search-start="" className="flex flex-col items-center justify-center py-20 text-center">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-10 max-w-lg mx-auto">
              {Object.entries(typeConfig).filter(([k]) => k !== "creator").map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <Link
                    key={key}
                    href={key === "profile" ? "/creators" : cfg.href("")}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border ${cfg.bgColor} hover:scale-105 transition-transform`}
                  >
                    <Icon size={18} className={cfg.color} />
                    <span className={`text-[10px] font-medium ${cfg.color}`}>{key === "animal" ? animals("portfolio") : key === "prop" && !native ? uiText("nav.marketplace") : cfg.pluralLabel}</span>
                  </Link>
                );
              })}
            </div>
            <p className="text-sm text-text-muted">{uiText("Ui.text_c8f0b7f17f7962")}</p>
          </div>
        )}

        {!loading && !searchError && hasSearched && filtered.length === 0 && (
          <EmptyState query={query} />
        )}

        {!loading && filtered.length > 0 && (
          <>


            <div data-frame-results="" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filtered.map((r) => (
                <ResultCard key={`${r.type}-${r.id}`} result={r} />
              ))}
            </div>

            {/* Quick links to category pages */}
            {query && (
              <div data-search-more="" className="mt-10 pt-8 border-t border-border">
                <p className="text-xs uppercase tracking-widest text-text-muted font-semibold mb-4">{uiText("Ui.text_dc1a8174b56c72")}</p>
                <div className="flex flex-wrap gap-3">
                  {[
                    { href: "/creators", label: uiText("Ui.text_eef367c607be80"), icon: Users },
                    { href: "/locations", label: uiText("locations.allLocations"), icon: MapPin },
                    { href: "/jobs", label: uiText("Ui.text_3743bce939bbde"), icon: Briefcase },
                    { href: "/props", label: native ? uiText("Ui.text_56e36065868342") : uiText("nav.marketplace"), icon: Package },
                    { href: "/vehicles", label: uiText("Ui.text_21411272cc2504"), icon: Car },
                  ].map(({ href, label, icon: Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      prefetch={false}
                      onNavigate={event => {
                        event.preventDefault();
                        router.push(directoryDestination(href, query.trim(), ""));
                      }}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-medium border border-border rounded-lg text-text-secondary hover:border-gold/40 hover:text-gold transition-all"
                    >
                      <Icon size={13} /> {label} <ArrowRight size={11} />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const UnifiedSearchResults = dynamic(() => import("@/components/UnifiedSearchResults"));
function SearchRoute() {
  const params = useSearchParams();
  const native = useNativeAppAppearance();
  if (!params.has("plan") && params.get("smart") !== "1") return <SearchContent />;
  return native ? <UnifiedSearchResults /> : <div className={styles.smart}><UnifiedSearchResults /></div>;
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="pt-32 flex items-center justify-center min-h-screen">
        <Loader2 size={24} className="animate-spin text-gold" />
      </div>
    }>
      <SearchRoute />
    </Suspense>
  );
}
