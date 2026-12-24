"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

/** Each wait gets a fresh timer. Never replay a credential or send a second code. */
export function AuthServiceNotice({ waiting }: { waiting: boolean }) {
  return waiting ? <DelayedRecovery /> : null;
}

function DelayedRecovery() {
  const t = useTranslations("auth");
  const [show, setShow] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setShow(true), 10_000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (show) panel.current?.scrollIntoView({ block: "nearest" });
  }, [show]);

  if (!show) return null;
  return (
    <div ref={panel} data-native-auth-ready="v1" data-native-auth-recovery="v1"
      className="mb-4 scroll-mt-24 rounded-xl border border-gold/40 bg-gold/5 p-4 text-sm text-text-primary [overflow-wrap:anywhere]">
      <p role="alert">{t("serviceDelay")}</p>
      <button type="button" onClick={() => window.location.reload()}
        className="mt-2 min-h-11 w-full rounded-lg border border-gold/60 px-3 py-2 font-semibold text-gold hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-gold">
        {t("reloadPage")}
      </button>
    </div>
  );
}
