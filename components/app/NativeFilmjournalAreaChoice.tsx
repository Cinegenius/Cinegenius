"use client";

import { useState, type ReactNode } from "react";
import { useAuth, useSession } from "@clerk/nextjs";
import { useLocale, useTranslations } from "next-intl";
import { Building2, MapPin, Search, ShoppingBag, UsersRound } from "lucide-react";
import { useViewState } from "@/lib/use-view-state";
import { useFormRouter } from "@/lib/use-form-router";
import { nativeBootSession } from "@/lib/native-app-boot-readiness";
import { unifiedSearchHref } from "@/lib/unified-search";
import { FILMJOURNAL_SEARCH_AREAS, nativeFilmjournalAreaPlan, nativeFilmjournalPlaceChoice, type FilmjournalSearchArea } from "@/lib/native-filmjournal-intent";
import styles from "./NativeFilmjournalAreaChoice.module.css";

const icons = { locations: MapPin, crew: UsersRound, marketplace: ShoppingBag, companies: Building2 };

/** Lazy Native43-only entry. Children (including interpretation effects) do not
 * mount until the complete request has been checked. No request is made here. */
export default function NativeFilmjournalAreaChoice({ requestText, children }: { requestText: string; children: ReactNode }) {
  const t = useTranslations("UnifiedSearch"), native = useTranslations("NativeSimpleDiscovery"), common = useTranslations("common");
  const locale = useLocale(), router = useFormRouter();
  const auth = useAuth(), { session, isLoaded } = useSession();
  const boot = nativeBootSession({ authLoaded: auth.isLoaded, sessionLoaded: isLoaded,
    signedIn: auth.isSignedIn, userId: auth.userId, sessionId: auth.sessionId, session });
  const ready = boot === "guest" || boot === "member";
  const [input, setInput] = useState(requestText);
  const [saved, setSaved] = useViewState<{ request: string; areas: FilmjournalSearchArea[] }>("filmjournal.smart.areaChoice", { request: requestText, areas: [] });
  const selected = saved?.request === requestText && Array.isArray(saved.areas)
    ? saved.areas.filter(area => FILMJOURNAL_SEARCH_AREAS.includes(area)) : [];
  const original = nativeFilmjournalPlaceChoice(requestText, locale);
  const choice = nativeFilmjournalPlaceChoice(input, locale);
  if (!original) return children;
  if (!ready) return <section className={styles.page}><p role="status">{common("loading")}</p></section>;
  return <section className={styles.page} data-native-filmjournal-area-choice data-native-route-ready="v1">
    <h1 className="sr-only">{t("tab")}</h1>
    <form onSubmit={event => {
      event.preventDefault();
      if (!ready || !input.trim()) return;
      const plan = nativeFilmjournalAreaPlan(input, selected);
      if (plan) router.push(unifiedSearchHref(plan));
      else if (!choice && input !== requestText) router.push(`/search?${new URLSearchParams({ smart: "1", q: input.trim() })}`);
    }}>
      <label className={styles.query}><span className="sr-only">{t("editQuery")}</span><Search size={18} aria-hidden="true" />
        <input value={input} maxLength={2000} onChange={event => setInput(event.target.value)} aria-label={t("editQuery")} />
      </label>
      {choice && <p className={styles.place}><MapPin size={18} aria-hidden="true" />{choice.label}</p>}
      <fieldset disabled={!choice} className={styles.areas}><legend>{native("chooseArea")}</legend>
        {FILMJOURNAL_SEARCH_AREAS.map(area => { const Icon = icons[area]; return <button key={area} type="button" aria-pressed={selected.includes(area)}
          onClick={() => setSaved({ request: requestText, areas: selected.includes(area) ? selected.filter(value => value !== area) : [...selected, area] })}>
          <Icon size={24} aria-hidden="true" /><span>{t(`areas.${area}`)}</span>
        </button>; })}
      </fieldset>
      <button className={styles.submit} type="submit" disabled={!input.trim() || (!!choice && !selected.length)}><Search size={19} aria-hidden="true" />{t("submit")}</button>
    </form>
  </section>;
}
