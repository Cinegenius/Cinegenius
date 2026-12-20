"use client";

import { useViewState } from "@/lib/use-view-state";
import { useAuth, useSession } from "@clerk/nextjs";
import { nativeBootSession } from "@/lib/native-app-boot-readiness";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { useFormRouter } from "@/lib/use-form-router";
import NativeSimpleAreas from "./NativeSimpleAreas";
import { useNativeFilmjournal } from "@/lib/use-native-simple-app";
import styles from "./NativeSimpleDiscovery.module.css";

/** Empty entry only. Submission delegates to the existing permission/quote/result flow. */
export default function NativeSimpleSmart({ ready, denied, onRetry }: { ready: boolean; denied: boolean; onRetry: () => void }) {
  const t = useTranslations("NativeSimpleDiscovery"), search = useTranslations("UnifiedSearch"), common = useTranslations("common");
  const journal = useNativeFilmjournal(), film = useTranslations("Filmjournal");
  const router = useFormRouter();
  const auth = useAuth(), { session, isLoaded } = useSession();
  const bootSession = nativeBootSession({ authLoaded: auth.isLoaded, sessionLoaded: isLoaded,
    signedIn: auth.isSignedIn, userId: auth.userId, sessionId: auth.sessionId, session });
  // This public, empty entry has no result request to await. A usable entry or
  // explicit retry is ready only after the existing session contract resolves.
  // The global boot/auth-context signal remains exclusively owned by AppChrome.
  const routeReady = ready && (bootSession === "guest" || bootSession === "member");
  const [input, setInput] = useViewState("native.simple.smart.input", "");
  return <section className={`${styles.page} ${styles.smart} ${journal ? styles.filmjournal : ""}`} data-native-simple-smart="v1" data-native-smart-landing data-native-route-ready={routeReady ? "v1" : undefined} aria-labelledby="native-simple-smart-title">
    <h1 id="native-simple-smart-title">{journal ? film("smartTitle") : search("tab")}</h1>
    {!journal && <p className={styles.intro}>{t("smartIntro")}</p>}
    <form className={styles.search} onSubmit={event => {
      event.preventDefault();
      if (!routeReady || denied || !input.trim()) return;
      router.push(`/search?${new URLSearchParams({ smart: "1", q: input.trim() })}`);
    }}>
      <label htmlFor="native-simple-smart-query">{search("placeholder")}</label>
      <textarea id="native-simple-smart-query" name="q" disabled={!routeReady} value={routeReady ? input : ""} onChange={event => setInput(event.target.value)}
        rows={2} maxLength={2000} placeholder={journal ? film("smartExample") : t("smartExample")} enterKeyHint="search" />
      <button type="submit" aria-label={search("submit")} disabled={!routeReady || denied || !input.trim()}><Search size={23} aria-hidden="true" />{journal && <span>{search("submit")}</span>}</button>
    </form>
    {(!routeReady || denied) && <p role="status" className={styles.status}>{denied ? search("error") : common("loading")}
      {ready && denied && <button type="button" onClick={onRetry}>{search("retry")}</button>}
    </p>}
    <h2 className={styles.areaLabel}>{t("chooseArea")}</h2>
    <NativeSimpleAreas variant="smart" />
    <p className={styles.footnote}>{t("fourAreas")}</p>
  </section>;
}
