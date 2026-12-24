"use client";

import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import AuthForm from "@/components/AuthForm";
import { AuthServiceNotice } from "@/components/AuthServiceNotice";
import { getAuthSwitchDestination, getSignUpSetupDestination } from "@/lib/auth-redirect";
import { finalizeThenNavigate, getPasswordSignInAction } from "@/lib/sign-in-flow";
import { REGISTRATION_TERMS_VERSION, REGISTRATION_TERMS_METADATA_KEY } from "@/lib/registration-terms";
import type { SocialStrategy } from "@/lib/auth-options";

// Unlike automatic transfer, a new account needs our explicit terms checkbox.
// An existing account never passes through signUp.create.
export default function ProviderReturn({ provider, destination }: { provider: SocialStrategy; destination: string }) {
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, setState] = useState<"waiting" | "consent" | "challenge" | "failed">("waiting");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const locked = useRef(false);
  const attempt = useRef<string | undefined>(undefined);
  const back = getAuthSwitchDestination("sign-in", destination);

  useEffect(() => {
    if (!isLoaded || clerk.loaded === false || started.current) return;
    started.current = true;
    async function resume() {
      if (isSignedIn) return clerk.navigate(destination, { replace: true });
      await clerk.__internal_resolvePendingProtectCheck?.("signIn");
      if (signIn.status === "complete") {
        const result = await finalizeThenNavigate(params => signIn.finalize(params), destination,
          url => clerk.navigate(url, { replace: true }));
        if (result.error) setState("failed");
      } else if (signIn.isTransferable && signIn.id && signIn.firstFactorVerification?.strategy === provider) {
        attempt.current = signIn.id;
        setState("consent");
      } else if (["mfa", "new-password"].includes(getPasswordSignInAction(signIn.status))) {
        setState("challenge");
      } else {
        setState("failed");
      }
    }
    void resume().catch(() => setState("failed"));
  }, [clerk, clerk.loaded, destination, isLoaded, isSignedIn, provider, signIn]);

  async function register() {
    if (!accepted || locked.current || state !== "consent") return;
    if (isSignedIn || clerk.user) {
      setState("failed");
      return;
    }
    locked.current = true;
    setFailed(false);
    setBusy(true);
    try {
      const response = await fetch("/api/registration/terms", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: true, version: REGISTRATION_TERMS_VERSION, provider, locale }) });
      const { receipt } = await response.json();
      if (!response.ok || typeof receipt !== "string" || !receipt) throw new Error("Consent unavailable");
      if (!attempt.current || signIn.id !== attempt.current || !signIn.isTransferable ||
          signIn.firstFactorVerification?.strategy !== provider || clerk.user) {
        setState("failed");
        return;
      }
      const result = await signUp.create({ transfer: true, legalAccepted: true, locale,
        unsafeMetadata: { [REGISTRATION_TERMS_METADATA_KEY]: receipt } });
      if (result.error || signUp.status !== "complete") {
        setState("failed");
        return;
      }
      const completed = await finalizeThenNavigate(params => signUp.finalize(params), getSignUpSetupDestination(destination),
        url => clerk.navigate(url, { replace: true }));
      if (completed.error) setState("failed");
    } catch { setFailed(true); }
    finally { setBusy(false); locked.current = false; }
  }

  if (state === "challenge") return <AuthForm mode="sign-in" resumeChallenge destination={destination}
    signUpDestination={getAuthSwitchDestination("sign-up", destination)} />;
  const ready = isLoaded && !isSignedIn && !busy && (state === "consent" || state === "failed");
  return <div className="space-y-5" aria-busy={busy}
    data-native-auth-ready={ready ? "v1" : undefined}
    data-native-auth-recovery={ready && state === "failed" ? "v1" : undefined}>
    <AuthServiceNotice waiting={state === "waiting" || busy} />
    {state === "waiting" && <p role="status">{t("signingIn")}</p>}
    {state === "consent" && <>
      <h1 className="font-display text-3xl font-bold text-text-primary">{t("createAccount")}</h1>
      <p className="text-sm text-text-secondary">{t("newProviderAccount", {provider: provider === "oauth_google" ? "Google" : "Apple"})}</p>
      <label className="flex min-h-11 items-center gap-3 text-sm text-text-primary">
        <input type="checkbox" checked={accepted} disabled={busy} onChange={event => setAccepted(event.target.checked)} className="size-5 shrink-0 accent-[var(--color-gold)]"/>
        <span>{t.rich("acceptTerms", {terms: chunks => <Link className="underline" href="/agb" target="_blank" rel="noopener noreferrer">{chunks}</Link>})}</span>
      </label>
      <p className="text-xs leading-5 text-text-muted">{t.rich("registrationPrivacyNotice", {
        terms: chunks => <Link className="underline" href="/agb" target="_blank" rel="noopener noreferrer">{chunks}</Link>,
        privacy: chunks => <Link className="underline" href="/datenschutz" target="_blank" rel="noopener noreferrer">{chunks}</Link>})}</p>
      <button type="button" disabled={!accepted || busy} onClick={register} className="min-h-12 w-full rounded-xl bg-gold px-4 font-bold text-bg-primary disabled:opacity-60">{t(busy ? "creatingAccount" : "createAccount")}</button>
    </>}
    {(state === "failed" || failed) && <p role="alert" className="text-sm text-text-secondary">{t("providerFailed")}</p>}
    {!busy && <Link replace href={back} className="inline-flex min-h-11 items-center text-sm text-gold">{t("backSignIn")}</Link>}
    <div id="clerk-captcha" />
  </div>;
}
