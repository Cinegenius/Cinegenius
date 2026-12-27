"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { analyticsPage, analyticsProperties, newsAnalyticsSurface, newsAnalyticsProperties, type NewsAnalyticsEvent } from "@/lib/analytics-policy";
import { analyticsConsentRevision, readAnalyticsConsent, readSetupConsent, subscribeAnalyticsConsent } from "@/lib/analytics-consent";
import type { PostHog } from "posthog-js";
import { setupAnalyticsFlow, setupAnalyticsProperties, type SetupAnalyticsContext, type SetupAnalyticsError, type SetupAnalyticsEvent } from "@/lib/setup-analytics";

let client: PostHog | null = null;
let loading: Promise<PostHog> | null = null;
let lastPage: string | null = null;
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const newsSeen = new Map<string, number>();
const setupStepsSeen = new Set<string>();

async function getClient(purpose: "page" | "news" | "setup" = "page") {
  if (client) return client;
  loading ??= import("posthog-js").then(({ default: posthog }) => posthog).catch(error => { loading = null; throw error; });
  const posthog = await loading;
  const path = window.location.pathname;
  const allowed = purpose === "setup"
    ? readSetupConsent() === "accepted" && setupAnalyticsFlow(path)
    : readAnalyticsConsent() === "accepted" && (purpose === "news" ? newsAnalyticsSurface(path) : analyticsPage(path));
  if (!client && allowed && token) {
    posthog.init(token, {
      api_host: "https://eu.i.posthog.com",
      ui_host: "https://eu.posthog.com",
      persistence: "memory",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_conversations: true,
      disable_product_tours: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      capture_performance: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      rageclick: false,
      opt_out_capturing_persistence_type: "localStorage",
      advanced_disable_feature_flags: true,
      advanced_disable_feature_flags_on_first_load: true,
      person_profiles: "never",
      ip: false,
      save_referrer: false,
      save_campaign_params: false,
      before_send(event) {
        if (!event) return null;
        const consent = event.event.startsWith("setup_") ? readSetupConsent() : readAnalyticsConsent();
        if (consent !== "accepted") return null;
        const page = analyticsPage(window.location.pathname);
        const properties = event.event === "$pageview" && page ? analyticsProperties(page)
          : newsAnalyticsProperties(event.event, event.properties ?? {}, window.location.pathname)
            ?? setupAnalyticsProperties(event.event, event.properties ?? {}, window.location.pathname);
        if (!properties) return null;
        // Replace SDK-enriched properties to exclude titles, referrers, queries and IDs.
        return { event: event.event, uuid: event.uuid, timestamp: event.timestamp, properties: { ...properties, token, distinct_id: posthog.get_distinct_id(), $process_person_profile: false } };
      },
    });
    client = posthog;
  }
  return client;
}

/** Only closed setup events; capture failures never affect registration/saving. */
export async function captureSetup(event: SetupAnalyticsEvent, values: SetupAnalyticsContext & {error_code?: SetupAnalyticsError; error_field?: string}, stillCurrent: () => boolean = () => true) {
  try {
    if (typeof window === "undefined" || !token || readSetupConsent() !== "accepted") return false;
    const path = window.location.pathname;
    const revision = analyticsConsentRevision();
    const properties = setupAnalyticsProperties(event, values, path);
    if (!properties || !stillCurrent()) return false;
    // The warm path captures before navigation; no network wait in the user flow.
    const instance = client ?? await getClient("setup");
    if (!instance || readSetupConsent() !== "accepted" || analyticsConsentRevision() !== revision || window.location.pathname !== path || !stillCurrent()) return false;
    const stepKey = `${revision}:${properties.flow}:${properties.step}:${properties.area}`;
    if (event === "setup_step_viewed" && setupStepsSeen.has(stepKey)) return true;
    if (instance.has_opted_out_capturing()) instance.opt_in_capturing({captureEventName: false});
    instance.capture(event, properties);
    if (event === "setup_step_viewed") {
      setupStepsSeen.add(stepKey);
      if (setupStepsSeen.size > 150) setupStepsSeen.delete(setupStepsSeen.values().next().value!);
    }
    return true;
  } catch { return false; }
}

/** Called only by rendered public article/card observers, never from private editors. */
export async function captureNews(event: NewsAnalyticsEvent, articleId: string, stillVisible: () => boolean = () => true) {
  if (!token || readAnalyticsConsent() !== "accepted") return false;
  const revision = analyticsConsentRevision();
  const path = window.location.pathname;
  const properties = newsAnalyticsProperties(event, {article_id: articleId, surface: newsAnalyticsSurface(path)}, path);
  if (!properties || !stillVisible()) return false;
  const key = `${event}:${articleId}:${properties.surface}`, now = Date.now();
  if (now - (newsSeen.get(key) ?? 0) < 30 * 60_000) return true;
  try {
    const instance = await getClient("news");
    if (!instance || revision !== analyticsConsentRevision() || readAnalyticsConsent() !== "accepted" || window.location.pathname !== path || !stillVisible()) return false;
    if (now - (newsSeen.get(key) ?? 0) < 30 * 60_000) return true;
    if (instance.has_opted_out_capturing()) instance.opt_in_capturing({captureEventName: false});
    newsSeen.set(key, now);
    for (const [seen, at] of newsSeen) if (now - at >= 30 * 60_000 || newsSeen.size > 500) newsSeen.delete(seen);
    instance.capture(event, properties);
    return true;
  } catch { return false; }
}

export default function ProductAnalytics() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeAnalyticsConsent, readAnalyticsConsent, () => null);
  const setup = useSyncExternalStore(subscribeAnalyticsConsent, readSetupConsent, () => null);
  useEffect(() => {
    let cancelled = false;
    const page = analyticsPage(pathname ?? "");
    if (setup !== "accepted") setupStepsSeen.clear();
    if (consent !== "accepted") {
      if (setup !== "accepted") client?.opt_out_capturing();
      lastPage = null;
      newsSeen.clear();
      return;
    }
    if (!token || !page) { lastPage = null; return; }
    void getClient().then(instance => {
      if (cancelled || !instance || readAnalyticsConsent() !== "accepted") return;
      if (instance.has_opted_out_capturing()) instance.opt_in_capturing({ captureEventName: false });
      if (lastPage === page) return;
      lastPage = page;
      instance.capture("$pageview", analyticsProperties(page));
    }).catch(() => { lastPage = null; });
    return () => { cancelled = true; };
  }, [pathname, consent, setup]);
  return null;
}
