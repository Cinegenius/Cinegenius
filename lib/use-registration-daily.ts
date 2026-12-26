"use client";

import { useEffect, useState } from "react";
import { readAnalyticsConsent } from "@/lib/analytics-consent";
import { registrationDays, type RegistrationStep } from "@/lib/registration-daily";

/** Only this mounted email form remembers which steps it has already reported. */
export function createRegistrationCounter() {
  let day: string | undefined;
  const sent = new Set<RegistrationStep>();
  return (step: RegistrationStep) => {
    try {
      if (typeof window === "undefined" || window.location.pathname !== "/sign-up" ||
          readAnalyticsConsent() !== "accepted" || sent.has(step)) return;
      if (step === "started") day = registrationDays()[0];
      if (!day) return;
      sent.add(step);
      void fetch("/api/registration/metrics", {
        method: "POST", credentials: "omit", mode: "same-origin", cache: "no-store",
        redirect: "error", referrerPolicy: "origin", keepalive: true,
        headers: { "X-Analytics-Consent": "accepted", "X-Registration-Day": day, "X-Registration-Step": step },
      }).catch(() => {});
    } catch {
      // An unavailable counter must never interrupt registration or its redirect.
    }
  };
}

export function useRegistrationDaily(hasInputIssue: boolean) {
  const [mark] = useState(createRegistrationCounter);
  useEffect(() => {
    if (hasInputIssue) mark("input");
  }, [hasInputIssue, mark]);
  return mark;
}
