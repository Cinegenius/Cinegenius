"use client";

import { useRef, useState } from "react";
import SmartSearchExamples from "@/components/SmartSearchExamples";
import { directoryDestination } from "@/lib/directory-search";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Clapperboard, MapPin, Search, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";

function getLocalizedTabs(translate: (key: string) => string) {
  return [
    { id: "global", label: translate("nav.allAreas"), placeholder: translate("home.shootSearch"), href: "/search" },
    { id: "crew", label: translate("nav.crew"), placeholder: translate("Ui.text_323d7dd4417e20"), href: "/creators" },
    { id: "company", label: translate("nav.companies"), placeholder: translate("nav.companies"), href: "/search" },
    { id: "locations", label: translate("nav.locations"), placeholder: translate("Ui.text_64869d31081bb8"), href: "/locations" },
    { id: "marketplace", label: translate("nav.marketplace"), placeholder: translate("Ui.text_debf8074d5b54f"), href: "/props" },
    { id: "jobs", label: translate("nav.jobs"), placeholder: translate("Ui.text_73c2890fe0d243"), href: "/jobs" },
    { id: "all", label: translate("UnifiedSearch.tab"), placeholder: translate("UnifiedSearch.placeholder"), href: "/search" },
  ];
}

export default function HeroSearch() {
  const uiText = useTranslations();
  const tabs = getLocalizedTabs(uiText);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("global");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const queryInput = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const tab = tabs.find((t) => t.id === activeTab)!;
  const cityParam = "cityText";
  const hasCity = tab.href !== "/search";

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasCity) {
      router.push(directoryDestination(tab.href, query.trim(), city.trim()));
      return;
    }
    const params = new URLSearchParams();
    if (activeTab === "all") params.set("smart", "1");
    if (activeTab === "company") params.set("type", "company");
    const fragment = tab.href === "/search" && query.trim() ? `#${new URLSearchParams({ q: query.trim() })}` : "";
    const qs = params.toString();
    router.push(`${tab.href}${qs ? `?${qs}` : ""}${fragment}`);
  };

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return <div className="frame-search">
    <p><Clapperboard aria-hidden="true" /><span>{uiText("home.shootTitle")}</span></p>
    <form onSubmit={handleSearch} action={tab.href} method="get" role="search" aria-label={uiText("home.heroSearchAction")}>
      {activeTab === "all" && <input type="hidden" name="smart" value="1" />}
      {activeTab === "company" && <input type="hidden" name="type" value="company" />}
      <label className="frame-query" data-short-hint={activeTab === "global" ? uiText("UnifiedSearch.placeholder") : tab.label}>
        <Search size={21} aria-hidden="true" />
        <input type="search" name="q" maxLength={2000} ref={queryInput} aria-label={tab.placeholder}
          value={query} onChange={e => setQuery(e.target.value)} placeholder={tab.placeholder} />
      </label>
      {hasCity && <label className="frame-city">
        <MapPin size={18} aria-hidden="true" />
        <input type="text" name={cityParam} aria-label={uiText("creators.filterCity")} value={city}
          onChange={e => setCity(e.target.value)} placeholder={uiText("creators.filterCity")} />
      </label>}
      <details ref={menu} onKeyDown={e => {
        if (e.key === "Escape") { closeMenu(); menu.current?.querySelector("summary")?.focus(); }
      }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) closeMenu(); }}>
        <summary aria-label={`${uiText("nav.allAreas")} · ${tab.label}`}>
          <SlidersHorizontal size={18} aria-hidden="true" /><span>{tab.label}</span><ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div role="group" aria-label={uiText("nav.allAreas")}>
          {tabs.map(t => <button key={t.id} type="button" aria-pressed={activeTab === t.id}
            onMouseDown={e => e.preventDefault()}
            onClick={() => { setActiveTab(t.id); closeMenu(); queryInput.current?.focus({ preventScroll: true }); }}
          >{t.label}</button>)}
        </div>
      </details>
      <button type="submit" aria-label={uiText("home.heroSearchAction")}><ArrowRight size={25} aria-hidden="true" /></button>
    </form>
    {activeTab === "all" && <SmartSearchExamples onSelect={value => { setQuery(value); queryInput.current?.focus({ preventScroll: true }); }} />}
  </div>;
}
