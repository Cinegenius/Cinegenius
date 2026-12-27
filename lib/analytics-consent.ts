// One atomic, versioned choice per browser. No account, device or visitor ID.
export const ANALYTICS_CONSENT_KEY = "cg_analytics_consent_v5";
export const ANALYTICS_CONSENT_EVENT = "cg-analytics-consent-change";
export const ANALYTICS_SETTINGS_EVENT = "cg-analytics-settings";
export type AnalyticsConsent = "accepted" | "rejected" | null;
export type AnalyticsChoice = { pages: boolean; setup: boolean; apps: boolean };
let consentRevision = 0;
let blockedWindow: Window | undefined;
export function analyticsConsentRevision() { return consentRevision; }

export function analyticsChoice(): AnalyticsChoice | null {
  if (typeof window === "undefined" || blockedWindow === window) return null;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (raw !== null) {
      const v = JSON.parse(raw);
      if (!v || !Number.isSafeInteger(v.at) || v.at <= 0 ||
          typeof v.pages !== "boolean" || typeof v.setup !== "boolean" || typeof v.apps !== "boolean") return null;
      return {pages: v.pages, setup: v.setup, apps: v.apps};
    }
    for (const version of [4, 3, 2, 1]) {
      if (window.localStorage.getItem("cg_analytics_consent_v" + version) === "rejected") {
        return {pages: false, setup: false, apps: false};
      }
    }
  } catch { /* No accessible, valid choice. */ }
  return null;
}

function readPurpose(purpose: keyof AnalyticsChoice): AnalyticsConsent {
  const choice = analyticsChoice();
  return !choice ? null : choice[purpose] ? "accepted" : "rejected";
}
export function readAnalyticsConsent() { return readPurpose("pages"); }
export function readSetupConsent() { return readPurpose("setup"); }
export function readAppConsent() { return readPurpose("apps"); }

export function writeAnalyticsConsent(value: Exclude<AnalyticsConsent, null> | AnalyticsChoice): boolean {
  if (typeof window === "undefined") return false;
  const all = value === "accepted";
  const choice = typeof value === "string" ? {pages: all, setup: all, apps: all} : value;
  let saved = false;
  try {
    const receipt = JSON.stringify({...choice, at: Date.now()});
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, receipt);
    saved = window.localStorage.getItem(ANALYTICS_CONSENT_KEY) === receipt;
  } catch { /* Suspend measurement even if withdrawal could not be persisted. */ }
  blockedWindow = saved ? undefined : window;
  consentRevision++;
  try {
    // Prevent an older open tab from retaining a superseded blanket grant.
    if (window.localStorage.getItem("cg_analytics_consent_v4") === "accepted") window.localStorage.removeItem("cg_analytics_consent_v4");
    if (!saved) window.localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    if (saved) window.localStorage.setItem("cg_cookies_ok", "1");
  } catch { /* The legacy notice flag never authorizes analytics. */ }
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
  window.dispatchEvent(new Event("cg-cookie-preference-change"));
  return saved;
}

export function subscribeAnalyticsConsent(callback: () => void) {
  const onStorage = () => { consentRevision++; callback(); };
  window.addEventListener(ANALYTICS_CONSENT_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function openAnalyticsSettings() {
  window.dispatchEvent(new Event(ANALYTICS_SETTINGS_EVENT));
}
