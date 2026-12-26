"use client";

import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { AuthOptions } from "@/components/AuthOptions";
import { browserAuthCapabilities, canResumeRegistration, providerRedirect, type SocialStrategy } from "@/lib/auth-options";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations, useLocale } from "next-intl";
import { isValidAuthEmail } from "@/lib/auth-email";
import { AuthServiceNotice } from "@/components/AuthServiceNotice";
import { Eye, EyeOff } from "lucide-react";
import { finalizeThenNavigate, getMfaResendChannel, getPasswordSignInAction, resolveAuthNavigationUrl, selectSecondFactor, shouldRedirectForActiveSession } from "@/lib/sign-in-flow";
import { classifyPasswordResetError, PASSWORD_RESET_RESEND_COOLDOWN_SECONDS, validateNewPassword } from "@/lib/password-reset-flow";
import { authErrorMessageKey, readableAuthError, type AuthErrorContext } from "@/lib/auth-error-message";
import { useSetupAnalytics } from "@/lib/use-setup-analytics";
import { useRegistrationDaily } from "@/lib/use-registration-daily";
import { REGISTRATION_TERMS_VERSION, REGISTRATION_TERMS_METADATA_KEY } from "@/lib/registration-terms";

// Clerk can finish loading before React hydrates. Keep the server and first
// client render identical, then enable the currently available methods.
const subscribeHydration = () => () => {};
function useReadyAuth(serviceLoaded: boolean) {
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const { isLoaded, isSignedIn } = useAuth();
  return { isLoaded: hydrated && serviceLoaded && isLoaded, isSignedIn: hydrated && isSignedIn };
}

type AuthMode = "sign-in" | "sign-up";
type SignInStep = "credentials" | "email-code" | "mfa" | "reset-code" | "new-password";

type AuthFormProps = {
  mode: AuthMode;
  recovery?: boolean;
  providerDestination?: string;
  resumeChallenge?: boolean;
  destination: string;
  signUpDestination?: string;
  signInDestination?: string;
};

const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-border bg-bg-secondary px-4 text-base text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-gold focus:ring-2 focus:ring-gold/20";
const buttonClass = "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-gold px-5 text-base font-bold text-bg-primary transition-colors hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButtonClass = "inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-text-secondary transition-colors hover:border-gold hover:text-gold disabled:opacity-60";
const credentialActionClass = "inline-flex min-h-11 min-w-0 flex-1 basis-44 items-center justify-center rounded-xl border border-gold/60 bg-gold/5 px-3 py-2 text-center text-sm font-semibold text-gold [overflow-wrap:anywhere] hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-60";

function usePasswordVisibility(id: string, busy: boolean) {
  const t = useTranslations("auth");
  const [visible, setVisible] = useState(false);
  return {
    hide: () => setVisible(false),
    inputProps: {
      id, type: visible ? "text" : "password", spellCheck: false, autoCorrect: "off", autoCapitalize: "none",
      className: `${inputClass} pe-14`,
    },
    toggle: <button type="button" aria-controls={id} aria-pressed={visible}
      aria-label={visible ? t("hidePassword") : t("showPassword")} disabled={busy}
      onMouseDown={event => event.preventDefault()} onClick={() => setVisible(shown => !shown)}
      className="absolute end-1 bottom-0.5 inline-flex size-11 items-center justify-center rounded-md text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
      {visible ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
    </button>,
  };
}

function revealCredentialHelp(panel: HTMLDivElement | null) {
  panel?.scrollIntoView({ block: "nearest" });
}

// Link.onNavigate runs only for a same-tab client transition. Discard the
// address on arrival, or shortly after an interrupted navigation.
let registrationPrefill: { email: string; destination: string; timer: number } | undefined;
function clearRegistrationPrefill() {
  if (registrationPrefill) window.clearTimeout(registrationPrefill.timer);
  registrationPrefill = undefined;
}

function prepareRegistration(email: string, destination: string) {
  clearRegistrationPrefill();
  registrationPrefill = { email: email.trim(), destination, timer: window.setTimeout(clearRegistrationPrefill, 15000) };
}

// Store only message keys, including when a request finishes after a language switch.
function failureKey(error: unknown, fallback: string, context: AuthErrorContext = "sign-in") {
  return authErrorMessageKey(error, context) ?? fallback;
}

async function runAuthAction<T>(action: () => Promise<T>, setErrorKey: (key: string) => void, fallback: string): Promise<T | undefined> {
  try {
    return await action();
  } catch (error) {
    setErrorKey(failureKey(error, fallback));
    return undefined;
  }
}

function finishNavigation(url: string, fallback: string, navigate: (url: string) => void | Promise<unknown>) {
  const target = resolveAuthNavigationUrl(url, window.location.origin, fallback);
  // The SDK awaits Next.js transitions and signals its own document redirects.
  // Bypassing it for Safari's ITP URL lets setActive refresh a departing page.
  return navigate(target);
}

export default function AuthForm({ mode, destination, signUpDestination, signInDestination, providerDestination = "/dashboard", resumeChallenge = false, recovery = false }: AuthFormProps) {
  return mode === "sign-in"
    ? <SignInForm resumeChallenge={resumeChallenge} recovery={recovery} destination={destination} signUpDestination={signUpDestination ?? "/sign-up"} />
    : <SignUpForm providerDestination={providerDestination} destination={destination} signInDestination={signInDestination ?? "/sign-in"} />;
}

function SignInForm({ destination, signUpDestination, recovery, resumeChallenge }: { resumeChallenge?: boolean; destination: string; signUpDestination: string; recovery: boolean }) {
  const uiText = useTranslations();

  const t = useTranslations("auth");
  const { signIn, errors, fetchStatus } = useSignIn();
  const { signUp } = useSignUp();
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useReadyAuth(clerk.loaded !== false);
  const [recoveringPassword, setRecoveringPassword] = useState(recovery);
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [resetEmailError, setResetEmailError] = useState("");
  const [resetCodeError, setResetCodeError] = useState("");
  const [newPasswordError, setNewPasswordError] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");
  const [resetCooldownSeconds, setResetCooldownSeconds] = useState(0);
  const [resetRequestInProgress, setResetRequestInProgress] = useState(false);
  const [storedStep, setStep] = useState<SignInStep>(resumeChallenge ? "mfa" : "credentials");
  const [factor, setFactor] = useState<"email_code" | "phone_code" | "totp" | "backup_code" | null>(null);
  const [message, setMessage] = useState("");
  const [issue, setErrorKey] = useState<string | { credentials: "invalid" | "edited" }>("");
  // Keep a rejected password attempt neutral even if Clerk associates the
  // same failure with a specific field until the next request.
  const credentialIssue = typeof issue !== "string";
  const error = !credentialIssue ? issue : issue.credentials === "invalid" ? "auth.credentialsError" : "";
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const signInAttemptStarted = useRef(false);
  const navigationStarted = useRef(false);
  const busy = fetchStatus === "fetching" || submitting;
  const visibility = usePasswordVisibility("sign-in-password", busy);
  // A restored Clerk attempt can already require a new password before this
  // component's local step has changed. Do not replace or reset that attempt.
  const step = isLoaded && signIn.status === "needs_new_password" ? "new-password" : storedStep;
  const showCredentialHelp = step === "credentials" && !recoveringPassword && credentialIssue && !!error;
  const pendingRegistration = isLoaded && !isSignedIn && !!signUp && canResumeRegistration(signUp);
  const offerResume = step === "credentials" && !recoveringPassword && (pendingRegistration || showCredentialHelp);

  useEffect(() => {
    if (resetCooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setResetCooldownSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resetCooldownSeconds]);

  const navigateOnce = useCallback(async (url: string) => {
    if (navigationStarted.current) return;
    navigationStarted.current = true;
    // Clerk's Next.js adapter resolves after the route transition commits.
    // A raw router.replace returns void and lets finalization refresh too early.
    try {
      return await finishNavigation(url, destination, (target) => clerk.navigate(target, { replace: true }));
    } catch (error) {
      navigationStarted.current = false;
      throw error;
    }
  }, [clerk, destination]);

  const beginSubmission = () => {
    if (!isLoaded || !signIn || busy || submissionInFlight.current) return false;
    submissionInFlight.current = true;
    visibility.hide();
    setSubmitting(true);
    return true;
  };

  const finishSubmission = () => {
    submissionInFlight.current = false;
    setSubmitting(false);
  };

  useEffect(() => {
    // If Clerk has activated a session but a later finalize step reports an
    // error, let the active session win and recover to the destination.
    if (shouldRedirectForActiveSession(isLoaded, !!isSignedIn, signInAttemptStarted.current && !error)) {
      void navigateOnce(destination).catch((error) => setErrorKey(failureKey(error, "auth.finishError")));
    }
  }, [destination, error, isLoaded, isSignedIn, navigateOnce]);

  const completeSignIn = async () => {
    const result = await runAuthAction(
      () => finalizeThenNavigate(
        (params) => signIn.finalize(params),
        destination,
        navigateOnce,
      ),
      setErrorKey,
      "auth.finishError",
    );
    if (!result) {
      signInAttemptStarted.current = false;
      return;
    }
    if (result.error) {
      setErrorKey(failureKey(result.error, "auth.finishError"));
      signInAttemptStarted.current = false;
      return;
    }
  };

  const prepareSecondFactor = async (choice?: string) => {
    const supported = signIn.supportedSecondFactors.map((entry) => entry.strategy);
    const selected = selectSecondFactor(choice ? supported.filter(s => s === choice) : supported);
    if (!selected && supported.includes("passkey")) {
      setStep("mfa");
      setFactor(null);
      setCode("");
      return;
    }
    if (!selected) {
      setErrorKey("auth.unsupportedChallenge");
      return;
    }
    setFactor(selected);
    setStep("mfa");
    setCode("");
    if (selected === "email_code") {
      const result = await runAuthAction(() => signIn.mfa.sendEmailCode(), setErrorKey, "auth.codeSendError");
      if (!result) return;
      if (result.error) setErrorKey(failureKey(result.error, "auth.codeSendError"));
      else setMessage("auth.sentEmail");
    } else if (selected === "phone_code") {
      const result = await runAuthAction(() => signIn.mfa.sendPhoneCode(), setErrorKey, "auth.codeSendError");
      if (!result) return;
      if (result.error) setErrorKey(failureKey(result.error, "auth.codeSendError"));
      else setMessage("auth.sentPhone");
    } else {
      setMessage(selected === "totp" ? "auth.authenticatorInstruction" : "auth.backupInstruction");
    }
  };

  const resendSecondFactorCode = async () => {
    const channel = getMfaResendChannel(factor);
    if (!channel || !beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    try {
      const fallback = "Ui.text_62939a0448e348";
      const result = await runAuthAction(
        () => channel === "email" ? signIn.mfa.sendEmailCode() : signIn.mfa.sendPhoneCode(),
        setErrorKey,
        fallback,
      );
      if (!result || result.error) {
        if (result?.error) setErrorKey(failureKey(result.error, fallback));
        return;
      }
      setCode("");
      setMessage(channel === "email"
        ? "Ui.text_a61a03e5cd6b6a"
        : "Ui.text_463bc84306a541");
    } finally {
      finishSubmission();
    }
  };

  const chooseFactor = async (choice: string) => {
    if (!beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    try { await prepareSecondFactor(choice); }
    finally { finishSubmission(); }
  };

  const alternative = async (provider?: SocialStrategy) => {
    if (!beginSubmission()) return;
    signInAttemptStarted.current = true;
    setSubmittedEmail("");
    setErrorKey("");
    setMessage("");
    try {
      const result = provider
        ? await signIn.sso(providerRedirect(provider, destination))
        : await signIn.passkey({ flow: "discoverable" });
      if (result.error) throw result.error;
      if (signIn.status === "complete") await completeSignIn();
      else if (getPasswordSignInAction(signIn.status) === "mfa") await prepareSecondFactor();
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else if (!provider) setErrorKey("auth.passkeyFailed");
    } catch (error) {
      signInAttemptStarted.current = false;
      setErrorKey(failureKey(error, provider ? "auth.providerFailed" : "auth.passkeyFailed"));
    } finally { finishSubmission(); }
  };

  const availableFactors = step === "mfa" && isLoaded ? signIn.supportedSecondFactors : [];
  const secondFactors = availableFactors.map(entry => entry.strategy);
  // A passkey or provider may belong to someone other than the typed address.
  // Only show a unique, masked factor or the address sent for this attempt.
  const emailFactors = availableFactors.filter(entry => entry.strategy === "email_code");
  const codeAddress = emailFactors.length === 1 && emailFactors[0].safeIdentifier
    ? emailFactors[0].safeIdentifier : submittedEmail;
  const offersPasskey = secondFactors.includes("passkey");
  const canUseSecondPasskey = offersPasskey && browserAuthCapabilities().passkey;
  const verifySecondPasskey = async () => {
    if (!browserAuthCapabilities().passkey || !signIn.supportedSecondFactors.some(entry => entry.strategy === "passkey") || !beginSubmission()) return;
    setMessage("");
    setErrorKey("");
    try {
      const result = await signIn.mfa.passkey();
      if (result.error) throw result.error;
      if (signIn.status === "complete") await completeSignIn();
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else setErrorKey("auth.unsupportedChallenge");
    } catch { setErrorKey("auth.passkeyFailed"); }
    finally { finishSubmission(); }
  };

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    signInAttemptStarted.current = true;
    setErrorKey("");
    setMessage("");
    try {
      setResetEmailError("");
      const validEmail = isValidAuthEmail(email);
      if (!validEmail || !password) {
        signInAttemptStarted.current = false;
        setErrorKey(validEmail ? "auth.enterPassword" : "auth.invalidEmail");
        return;
      }
      setSubmittedEmail(email.trim());
      try {
        const result = await signIn.password({ emailAddress: email.trim(), password });
        if (result.error) throw result.error;
      } catch (cause) {
        signInAttemptStarted.current = false;
        const key = authErrorMessageKey(cause);
        setErrorKey(key === "auth.credentialsError" ? { credentials: "invalid" } : key ?? "auth.loginError");
        return;
      }
      const nextAction = getPasswordSignInAction(signIn.status);
      if (nextAction === "complete") await completeSignIn();
      else if (nextAction === "mfa") await prepareSecondFactor();
      else if (nextAction === "new-password") {
        setStep("new-password");
        setMessage("auth.passwordChangeRequired");
      } else {
        signInAttemptStarted.current = false;
        setErrorKey("Ui.text_fe3e3d3d3203bd");
      }
    } finally {
      finishSubmission();
    }
  };

  const sendEmailCode = async () => {
    if (!beginSubmission()) return;
    setResetEmailError("");
    signInAttemptStarted.current = true;
    setErrorKey("");
    setMessage("");
    if (!isValidAuthEmail(email)) {
      signInAttemptStarted.current = false;
      setErrorKey("auth.invalidEmail");
      finishSubmission();
      return;
    }
    try {
      const address = step === "email-code" ? submittedEmail : email.trim();
      const result = await runAuthAction(() => signIn.emailCode.sendCode({ emailAddress: address }), setErrorKey, "Ui.text_1ff24e3645f178");
      if (!result || result.error) {
        signInAttemptStarted.current = false;
        if (result?.error) setErrorKey(failureKey(result.error, "Ui.text_1ff24e3645f178"));
      }
      else {
        setSubmittedEmail(address);
        setStep("email-code");
        setCode("");
        setMessage("Ui.text_84e09ad283b71c");
      }
    } finally {
      finishSubmission();
    }
  };

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ((step === "mfa" && !factor) || !beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    try {
      if (!code.trim()) {
        setErrorKey("auth.codeIncorrect");
        return;
      }
      const result = await runAuthAction(async () => step === "mfa"
        ? factor === "email_code" ? await signIn.mfa.verifyEmailCode({ code: code.trim() })
          : factor === "phone_code" ? await signIn.mfa.verifyPhoneCode({ code: code.trim() })
            : factor === "totp" ? await signIn.mfa.verifyTOTP({ code: code.trim() })
              : await signIn.mfa.verifyBackupCode({ code: code.trim() })
        : await signIn.emailCode.verifyCode({ code: code.trim() }), setErrorKey, "auth.codeError");
      if (!result || result.error) {
        if (result?.error) setErrorKey(failureKey(result.error, "Ui.text_db77886f4bf574"));
        return;
      }
      if (signIn.status === "complete") await completeSignIn();
      else if (signIn.status === "needs_second_factor" || signIn.status === "needs_client_trust") await prepareSecondFactor();
      else if (signIn.status === "needs_new_password") {
        setStep("new-password");
        setMessage("auth.passwordChangeRequired");
      } else setErrorKey("Ui.text_61796f18c9376c");
    } finally {
      finishSubmission();
    }
  };

  // Initial delivery and resend must give the same feedback, even when
  // the provider cannot issue a recovery code for this address.
  const startPasswordReset = async () => {
    if (!isLoaded || !signIn || busy || resetCooldownSeconds > 0) return;
    const address = email.trim();
    if (!isValidAuthEmail(address)) {
      setErrorKey("");
      setResetEmailError(email.trim() ? "auth.invalidEmail" : "auth.emailFirst");
      return;
    }
    if (!beginSubmission()) return;
    setResetRequestInProgress(true);
    signInAttemptStarted.current = false;
    setErrorKey("");
    setMessage("");
    setResetEmailError("");
    setResetCodeError("");
    try {
      const resetResult = await signIn.reset();
      if (resetResult.error) {
        setErrorKey("auth.recoveryError");
        return;
      }
      const attempt = await signIn.create({ identifier: address });
      const result = attempt.error ? attempt : await signIn.resetPasswordEmailCode.sendCode();
      if (result.error) throw result.error;
    } catch (error) {
      const kind = classifyPasswordResetError(error);
      if (kind !== "account-unavailable") {
        setErrorKey(kind === "rate-limited" ? "auth.rateLimited" : "auth.connectionError");
        if (kind === "rate-limited") setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
        return;
      }
    } finally {
      setResetRequestInProgress(false);
      finishSubmission();
    }
    setSubmittedEmail(address);
    setStep("reset-code");
    setCode("");
    setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
    setMessage("auth.neutralReset");
  };

  const submitResetCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signIn || !beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    setResetCodeError("");
    if (!code.trim()) {
      setResetCodeError("auth.enterEmailCode");
      finishSubmission();
      return;
    }
    try {
      const result = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (result.error) setResetCodeError(failureKey(result.error, "Ui.text_7a8518e113003d"));
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else setResetCodeError("Ui.text_e142fb710b14e3");
    } catch {
      setResetCodeError("Ui.text_7454aaf04edc68");
    } finally {
      finishSubmission();
    }
  };

  const startEmailCodeSignIn = async () => {
    if (!signIn || !beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    setResetCodeError("");
    try {
      const resetResult = await signIn.reset();
      if (resetResult.error) {
        setErrorKey("Ui.text_de55d536eaca2a");
        return;
      }
      const result = await signIn.emailCode.sendCode({ emailAddress: submittedEmail });
      if (result.error) {
        setErrorKey(failureKey(result.error, "Ui.text_1ff24e3645f178"));
        return;
      }
      setStep("email-code");
      setCode("");
      setMessage("Ui.text_b6dbc6d6e4cf17");
    } catch {
      setErrorKey("Ui.text_638260a6b0785b");
    } finally {
      finishSubmission();
    }
  };

  const submitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signIn || !beginSubmission()) return;
    setErrorKey("");
    setMessage("");
    setNewPasswordError("");
    setConfirmPasswordError("");
    const validation = validateNewPassword(newPassword, confirmNewPassword);
    if (validation.passwordError || validation.confirmationError) {
      setNewPasswordError(validation.passwordError ? "auth.passwordLength" : "");
      setConfirmPasswordError(validation.confirmationError ? "auth.mismatch" : "");
      finishSubmission();
      return;
    }
    signInAttemptStarted.current = true;
    try {
      const result = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
      if (result.error) {
        signInAttemptStarted.current = false;
        setNewPasswordError(failureKey(result.error, "auth.passwordSaveError", "new-password"));
        return;
      }
      const nextAction = getPasswordSignInAction(signIn.status);
      if (nextAction === "complete") {
        setMessage("auth.passwordSuccess");
        await completeSignIn();
      } else if (nextAction === "mfa") {
        setMessage("auth.passwordSecurity");
        await prepareSecondFactor();
      } else {
        signInAttemptStarted.current = false;
        setErrorKey("auth.passwordUnconfirmed");
      }
    } catch (error) {
      signInAttemptStarted.current = false;
      setErrorKey(failureKey(error, "Ui.text_a1d773d89cdd06", "new-password"));
    } finally {
      finishSubmission();
    }
  };

  const resetFlow = async () => {
    if (!signIn || !beginSubmission()) return;
    try {
      const result = await signIn.reset();
      if (result.error) {
        setErrorKey("auth.restartError");
        return;
      }
      setStep("credentials");
      setRecoveringPassword(false);
      setSubmittedEmail("");
      setResetEmailError("");
      setShowNewPassword(false);
      setShowConfirmNewPassword(false);
      signInAttemptStarted.current = false;
      setPassword("");
      setFactor(null);
      setCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResetCodeError("");
      setNewPasswordError("");
      setConfirmPasswordError("");
      setMessage("");
      setErrorKey("");
    } catch {
      setErrorKey("auth.restartError");
    } finally {
      finishSubmission();
    }
  };

  return (
    <div className="w-full" data-native-auth-ready={isLoaded && !isSignedIn && !!signIn && !busy ? "v1" : undefined}>
      <AuthServiceNotice waiting={!isLoaded || busy} />
      {step === "credentials" && !recoveringPassword && isLoaded && !isSignedIn &&
        <AuthOptions busy={busy} onProvider={alternative} onPasskey={() => void alternative()} />}
      {step === "credentials" && (
        <form onSubmit={recoveringPassword ? (event) => {event.preventDefault(); void startPasswordReset();} : submitPassword} className="space-y-5" noValidate>
          {recoveringPassword && <p className="text-sm text-text-secondary">{uiText("AdminAccess.resetIntro")}</p>}
          <label className="block text-sm font-medium text-text-primary">
            {t("email")}<input id="sign-in-email" autoComplete="email" autoCapitalize="none" autoCorrect="off" type="email" inputMode="email" required readOnly={busy} value={email}
              onChange={(event) => { if (submissionInFlight.current) return; setEmail(event.target.value); setResetEmailError(""); if (showCredentialHelp) setErrorKey({ credentials: "edited" }); else if (error === "auth.invalidEmail") setErrorKey(""); }}
              className={inputClass} placeholder={uiText("Ui.text_990cce75c691b0")} aria-invalid={!!resetEmailError || showCredentialHelp || error === "auth.invalidEmail"}
              aria-describedby={resetEmailError ? "reset-email-error" : showCredentialHelp ? "sign-in-credentials-error" : error === "auth.invalidEmail" ? "sign-in-error" : undefined} />
            {!credentialIssue && !error && !resetEmailError && errors.fields.identifier && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.identifier, t("invalidEmail"))}</span>}
            {resetEmailError && <span id="reset-email-error" role="alert" className="mt-1 block text-sm text-red-400">{uiText(resetEmailError)}</span>}
          </label>
          {!recoveringPassword && <div className="text-sm font-medium text-text-primary">
            <label htmlFor={visibility.inputProps.id} className="block">{t("password")}</label>
            <div className="relative">
              <input {...visibility.inputProps} autoComplete="current-password" required readOnly={busy} value={password}
                onChange={(event) => { setPassword(event.target.value); if (showCredentialHelp) setErrorKey({ credentials: "edited" }); else if (error === "auth.enterPassword") setErrorKey(""); }}
                placeholder={t("yourPassword")} aria-invalid={showCredentialHelp || error === "auth.enterPassword"} aria-describedby={showCredentialHelp ? "sign-in-credentials-error" : error === "auth.enterPassword" ? "sign-in-error" : undefined} />
              {visibility.toggle}
            </div>
            {!credentialIssue && !error && !resetEmailError && errors.fields.password && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.password, t("credentialsError"))}</span>}
          </div>}
          <button type="submit" disabled={!isLoaded || !signIn || busy || (recoveringPassword && resetCooldownSeconds > 0)} className={buttonClass}>
            {!isLoaded ? t("loadingService") : recoveringPassword && resetCooldownSeconds > 0 ? t("retrySeconds", {seconds: resetCooldownSeconds}) : recoveringPassword && busy ? t("recovering") : busy ? t("signingIn") : recoveringPassword ? t("forgotPassword") : t("signIn")}
          </button>
          {showCredentialHelp && <div ref={revealCredentialHelp} className="space-y-3 scroll-mb-[calc(1rem+env(safe-area-inset-bottom))]">
            <p role="alert" id="sign-in-credentials-error" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{uiText(error)}</p>
            <div className="flex flex-wrap gap-2">
              <Link prefetch href={signUpDestination} onNavigate={() => prepareRegistration(email, destination)} className={credentialActionClass}>{t("createAccount")}</Link>
              <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => void startPasswordReset()} className={credentialActionClass}>
                {resetCooldownSeconds > 0 ? t("retrySeconds", {seconds: resetCooldownSeconds}) : t("resetPassword")}
              </button>
            </div>
          </div>}
          {recoveringPassword && <button type="button" disabled={busy} onClick={() => { if (!submissionInFlight.current) { setRecoveringPassword(false); setResetEmailError(""); setErrorKey(""); } }} className="min-h-11 text-sm text-gold">{t("backSignIn")}</button>}
          {!recoveringPassword && <div className={showCredentialHelp ? "flex justify-center text-sm" : "flex flex-wrap items-center justify-between gap-3 text-sm"}>
            {!showCredentialHelp && <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => {
              if (email.trim()) void startPasswordReset();
              else { visibility.hide(); setErrorKey(""); setResetEmailError(""); setRecoveringPassword(true); }
            }} className="min-h-11 text-text-muted underline-offset-4 hover:text-gold hover:underline disabled:opacity-50">
              {resetRequestInProgress ? t("recovering") : resetCooldownSeconds > 0 ? t("retrySeconds", {seconds: resetCooldownSeconds}) : t("forgotPassword")}
            </button>}
            <button type="button" disabled={!isLoaded || !signIn || busy || !email.trim()} onClick={() => void sendEmailCode()} className="min-h-11 text-gold underline-offset-4 hover:underline disabled:opacity-50">
              {t("emailSignIn")}</button>
          </div>}
        </form>
      )}

      {(step === "email-code" || step === "mfa") && (
        <form onSubmit={submitCode} className="space-y-5">
          {step === "mfa" && <div className="flex flex-wrap gap-2">
            {isLoaded && !factor && !canUseSecondPasskey && !selectSecondFactor(secondFactors) &&
              <p role="alert" className="text-sm text-text-secondary">{t(offersPasskey ? "passkeyBrowser" : "unsupportedChallenge")}</p>}
            {canUseSecondPasskey &&
              <button type="button" className={secondaryButtonClass} disabled={busy} onClick={verifySecondPasskey}>{t("usePasskey")}</button>}
            {(["totp", "backup_code", "email_code", "phone_code"] as const).map(method =>
              method !== factor && secondFactors.includes(method) &&
              <button key={method} type="button" className={secondaryButtonClass} disabled={busy} onClick={() => void chooseFactor(method)}>
                {t(method === "totp" ? "authenticatorCode" : method === "backup_code" ? "recoveryCode" : method === "phone_code" ? "smsCode" : "emailCode")}
              </button>)}
          </div>}
          {(step === "email-code" || factor === "email_code") && <p className="text-sm text-text-secondary">{codeAddress && <bdi className="break-all">{codeAddress}</bdi>} {t("spamHint")}</p>}
          {(step !== "mfa" || factor) && <>
          <label className="block text-sm font-medium text-text-primary">
            {step === "mfa" && factor === "totp" ? t("authenticatorCode") : step === "mfa" && factor === "backup_code" ? t("recoveryCode") : factor === "phone_code" ? t("smsCode") : t("emailCode")}
            <input autoComplete="one-time-code" inputMode={factor === "backup_code" ? "text" : "numeric"} required readOnly={busy} value={code} onChange={(event) => setCode(event.target.value)} className={inputClass} placeholder={t("verificationCode")} />
            {!error && !resetCodeError && errors.fields.code && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.code, t("codeError"))}</span>}
          </label>
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>{busy ? t("checkingCode") : t("verifyCode")}</button>
          {step === "email-code" && <button type="button" disabled={!isLoaded || !signIn || busy} onClick={() => void sendEmailCode()} className={`${secondaryButtonClass} w-full`}>{t("sendNewCode")}</button>}
          {step === "mfa" && getMfaResendChannel(factor) && <button type="button" disabled={!isLoaded || !signIn || busy} onClick={() => void resendSecondFactorCode()} className={`${secondaryButtonClass} w-full`}>{t("sendNewCode")}</button>}
          </>}
          <button type="button" disabled={busy} onClick={() => void resetFlow()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("backSignIn")}</button>
        </form>
      )}

      {step === "reset-code" && (
        <form onSubmit={submitResetCode} className="space-y-5" noValidate>
          <p className="text-sm leading-relaxed text-text-muted">{t("recoveryInstructions")}</p>
          <label className="block text-sm font-medium text-text-primary">{t("recoveryCode")}<input autoComplete="one-time-code" inputMode="numeric" required readOnly={busy} value={code} onChange={(event) => { setCode(event.target.value); setResetCodeError(""); }} className={inputClass} placeholder={t("codeFromEmail")} aria-invalid={!!resetCodeError} />
            {!error && !resetCodeError && errors.fields.code && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.code, t("codeError"))}</span>}
            {resetCodeError && <span className="mt-1 block text-sm text-red-400">{uiText(resetCodeError)}</span>}
          </label>
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>{busy ? t("checkingCode") : t("verifyCode")}</button>
          <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => void startPasswordReset()} className={`${secondaryButtonClass} w-full`}>
            {busy ? t("sendingCode") : resetCooldownSeconds > 0 ? t("requestSeconds", {seconds: resetCooldownSeconds}) : t("requestCode")}
          </button>
          <button type="button" disabled={!isLoaded || !signIn || busy} onClick={() => void startEmailCodeSignIn()} className="min-h-11 w-full text-sm font-semibold text-gold hover:underline">
            {t("alternativeSignIn")}</button>
          <button type="button" disabled={busy} onClick={() => void resetFlow()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("backSignIn")}</button>
        </form>
      )}

      {step === "new-password" && (
        <form onSubmit={submitNewPassword} className="space-y-5" noValidate>
          <div>
            <label htmlFor="reset-new-password" className="block text-sm font-medium text-text-primary">{t("newPassword")}</label>
            <div className="relative">
              <input id="reset-new-password" autoComplete="new-password" type={showNewPassword ? "text" : "password"} minLength={8} required readOnly={busy} value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setNewPasswordError(""); setErrorKey(""); }} className={`${inputClass} pe-12`} placeholder={t("minimumPassword")} aria-invalid={!!newPasswordError} aria-describedby="reset-password-requirement reset-password-error" />
              <button type="button" onClick={() => setShowNewPassword((visible) => !visible)} aria-label={showNewPassword ? t("hidePassword") : t("showPassword")} aria-pressed={showNewPassword} className="absolute end-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md p-2 text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                {showNewPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
            <span id="reset-password-requirement" className="mt-1 block text-xs text-text-muted">{t("passwordRules")}</span>
            {!newPasswordError && errors.fields.password && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.password, t("passwordSaveError"), "new-password")}</span>}
            {newPasswordError && <span id="reset-password-error" className="mt-1 block text-sm text-red-400">{uiText(newPasswordError)}</span>}
          </div>
          <div>
            <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-text-primary">{t("confirmPassword")}</label>
            <div className="relative">
              <input id="reset-confirm-password" autoComplete="new-password" type={showConfirmNewPassword ? "text" : "password"} required readOnly={busy} value={confirmNewPassword} onChange={(event) => { setConfirmNewPassword(event.target.value); setConfirmPasswordError(""); setErrorKey(""); }} className={`${inputClass} pe-12`} placeholder={t("repeatNewPassword")} aria-invalid={!!confirmPasswordError} aria-describedby="reset-confirm-password-error" />
              <button type="button" onClick={() => setShowConfirmNewPassword((visible) => !visible)} aria-label={showConfirmNewPassword ? t("hidePassword") : t("showPassword")} aria-pressed={showConfirmNewPassword} className="absolute end-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-md p-2 text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                {showConfirmNewPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
            {confirmPasswordError && <span id="reset-confirm-password-error" className="mt-1 block text-sm text-red-400">{uiText(confirmPasswordError)}</span>}
          </div>
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>{busy ? t("savingPassword") : t("savePassword")}</button>
          <button type="button" disabled={busy} onClick={() => void resetFlow()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("cancelSignIn")}</button>
        </form>
      )}

      {!error && (message || step === "new-password") && <p role="status" className="mt-4 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-text-primary">{message ? uiText(message) : t("passwordChangeRequired")}</p>}
      {error && !showCredentialHelp && <p id="sign-in-error" role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{uiText(error)}</p>}
      <p className="mt-6 text-center text-sm text-text-muted">
        {offerResume ? t("unfinished") : t("noAccount")}{" "}
        <Link prefetch href={signUpDestination} className={offerResume ? `${credentialActionClass} mt-2 w-full` : "inline-flex min-h-11 items-center font-semibold text-gold hover:text-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm"}>{offerResume ? t("resume") : t("registerNow")}</Link>
      </p>
    </div>
  );
}

type RegistrationField = "email" | "password" | "firstName" | "lastName" | "terms" | "verification_code";

function registrationErrorField(step: "credentials" | "verify", key: string | null): RegistrationField | undefined {
  if (step === "verify") {
    if (key === "auth.codeIncorrect" || key === "auth.codeExpired") return "verification_code";
  } else if (key === "auth.accountExists") return "email";
  else if (key === "auth.passwordCompromisedSignup" || key === "auth.passwordRequirements" || key === "auth.passwordLength") return "password";
}

function missingRegistrationField(fields: readonly string[]): RegistrationField | undefined {
  if (fields.includes("first_name")) return "firstName";
  if (fields.includes("last_name")) return "lastName";
  if (fields.includes("legal_accepted")) return "terms";
}

function SignUpForm({ destination, signInDestination, providerDestination }: { providerDestination: string; destination: string; signInDestination: string }) {
  const activeLocale = useLocale();
  const uiText = useTranslations();

  const t = useTranslations("auth");
  const { signUp, errors, fetchStatus } = useSignUp();
  const { signIn } = useSignIn();
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useReadyAuth(clerk.loaded !== false);
  const router = useRouter();
  const [email, setEmail] = useState(() => registrationPrefill && registrationPrefill.destination === providerDestination ? registrationPrefill.email : "");
  useEffect(clearRegistrationPrefill, []);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [selectedStep, setStep] = useState<"credentials" | "verify" | null>(null);
  // Read only Clerk's current attempt. No password, address or code in browser storage.
  const resumable = isLoaded && !isSignedIn && canResumeRegistration(signUp);
  const step = selectedStep ?? (resumable ? "verify" : "credentials");
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(seconds => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  const [message, setMessage] = useState("");
  const [issue, setIssue] = useState<{ messageKey: string; field?: RegistrationField } | null>(null);
  const setErrorKey = (message: string, field?: RegistrationField) => setIssue(message ? { messageKey: message, field } : null);
  const [requiredFields, setRequiredFields] = useState<string[]>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [legalAccepted, setLegalAccepted] = useState(false);
  const legalInput = useRef<HTMLInputElement>(null);
  const signUpAttemptStarted = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const busy = fetchStatus === "fetching" || submitting;
  const visibility = usePasswordVisibility("sign-up-password", busy);
  const required = useMemo(() => new Set([...(signUp?.requiredFields ?? []), ...requiredFields]), [requiredFields, signUp]);

  // Clerk can also supply a field error separately from the action result.
  function sdkIssue(field: RegistrationField, cause: { code: string } | null) {
    if (!cause) return null;
    const key = authErrorMessageKey(cause, "sign-up");
    if (cause.code === "form_param_format_invalid" || cause.code === "form_param_nil") {
      const fallback = field === "email" ? "invalidEmail" : field === "verification_code" ? "codeIncorrect" : "requiredFields";
      return { field, messageKey: `auth.${fallback}` };
    }
    return {
      field: registrationErrorField(step, key) === field ? field : undefined,
      messageKey: key ?? (step === "verify" ? "auth.codeError" : "auth.registrationError"),
    };
  }

  const visibleIssue = issue ?? (!isLoaded || busy || message ? null : step === "verify"
    ? sdkIssue("verification_code", errors.fields.code)
    : sdkIssue("email", errors.fields.emailAddress) ?? sdkIssue("password", errors.fields.password)
      ?? (required.has("first_name") ? sdkIssue("firstName", errors.fields.firstName) : null)
      ?? (required.has("last_name") ? sdkIssue("lastName", errors.fields.lastName) : null)
      ?? sdkIssue("terms", errors.fields.legalAccepted));
  const error = visibleIssue?.messageKey;
  const errorField = visibleIssue?.field && (step === "verify") === (visibleIssue.field === "verification_code") ? visibleIssue.field : undefined;
  const countStep = useRegistrationDaily(step === "credentials" && !!errorField);
  const captureSetup = useSetupAnalytics({flow: "registration", step, area: "unselected", ready: isLoaded && !isSignedIn && !busy,
    errorCode: errorField ? "invalid_field" : error || errors.global ? "validation_or_request" : null, errorField});

  function fieldProps(field: RegistrationField) {
    return errorField === field ? {"aria-invalid": true, "aria-describedby": "registration-field-error"} : {};
  }

  function fieldHint(field: RegistrationField) {
    return error && errorField === field && <span id="registration-field-error" role="alert"
      className="mt-1 block text-sm text-red-400">{uiText(error)}</span>;
  }

  function clearField(field: RegistrationField) {
    // Suppress Clerk's previous field error while the user corrects the value.
    if (errorField === field) setIssue({ messageKey: "" });
  }

  // Only attribute explicit validation failures from the active action. Sending,
  // throttling, connectivity and finalization errors never implicate a code.
  async function submitFields(action: () => Promise<{ error: unknown }>) {
    let failure: unknown;
    try {
      const result = await action();
      if (!result.error) return true;
      failure = result.error;
    } catch (cause) {
      failure = cause;
    }
    const key = authErrorMessageKey(failure, "sign-up");
    setErrorKey(key ?? (step === "verify" ? "auth.codeError" : "auth.registrationError"), registrationErrorField(step, key));
    return false;
  }

  const beginSubmission = () => {
    if (!isLoaded || !signUp || busy || submissionInFlight.current) return false;
    submissionInFlight.current = true;
    visibility.hide();
    setSubmitting(true);
    return true;
  };

  const finishSubmission = () => {
    submissionInFlight.current = false;
    setSubmitting(false);
  };

  useEffect(() => {
    if (isLoaded && isSignedIn && !signUpAttemptStarted.current) router.replace(destination);
  }, [destination, isLoaded, isSignedIn, router]);

  const finalizeSignUp = async () => {
    const result = await runAuthAction(
      () => finalizeThenNavigate(
        (params) => signUp.finalize(params),
        destination,
        (url) => {
          // Clerk calls this only after committing a session without pending tasks.
          countStep("completed");
          captureSetup("setup_completed");
          return finishNavigation(url, destination, (target) => clerk.navigate(target, { replace: true }));
        },
      ),
      setErrorKey,
      "Ui.text_dadb5ea5e4bbac",
    );
    if (!result || result.error) {
      signUpAttemptStarted.current = false;
      if (result?.error) setErrorKey(failureKey(result.error, "Ui.text_dadb5ea5e4bbac"));
    }
  };

  const startProvider = async (provider: SocialStrategy) => {
    if (!beginSubmission()) return;
    setMessage("");
    setErrorKey("");
    try {
      // Ask Clerk for an existing identity first, even from the registration page.
      const result = await signIn.sso(providerRedirect(provider, providerDestination));
      if (result.error) throw result.error;
    } catch (error) { setErrorKey(failureKey(error, "auth.providerFailed")); }
    finally { finishSubmission(); }
  };

  const submitSignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    countStep("started");
    captureSetup("setup_submitted");
    try {
      setErrorKey("");
      setMessage("");
      if (!isValidAuthEmail(email)) {
        setErrorKey("auth.invalidEmail", "email");
        return;
      }
      if (password.length < 8) {
        setErrorKey("auth.passwordLength", "password");
        return;
      }
      if (required.has("first_name") && !firstName.trim()) {
        setErrorKey("auth.requiredFields", "firstName");
        return;
      }
      if (required.has("last_name") && !lastName.trim()) {
        setErrorKey("auth.requiredFields", "lastName");
        return;
      }
      if (!legalAccepted) {
        setErrorKey("auth.requiredFields", "terms");
        legalInput.current?.focus();
        return;
      }
      let receipt: string;
      try {
        const response = await fetch("/api/registration/terms", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accepted: true, version: REGISTRATION_TERMS_VERSION, email: email.trim(), locale: activeLocale }) });
        const data = await response.json();
        if (!response.ok || typeof data.receipt !== "string" || !data.receipt) throw new Error("Receipt unavailable");
        receipt = data.receipt;
      } catch {
        setErrorKey("auth.registrationError");
        return;
      }
      signUpAttemptStarted.current = true;
      const additionalFields = {
        ...(required.has("first_name") && firstName.trim() ? { firstName: firstName.trim() } : {}),
        ...(required.has("last_name") && lastName.trim() ? { lastName: lastName.trim() } : {}),
        legalAccepted: true,
        unsafeMetadata: { ...signUp.unsafeMetadata, [REGISTRATION_TERMS_METADATA_KEY]: receipt },
      };
      const submitted = await submitFields(() => signUp.password({ emailAddress: email.trim(), password, ...additionalFields, locale: activeLocale }));
      if (!submitted) {
        signUpAttemptStarted.current = false;
        setRequiredFields(signUp.missingFields);
        return;
      }
      if (signUp.status === "complete") {
        await finalizeSignUp();
        return;
      }
      setRequiredFields(signUp.missingFields);
      const missing = missingRegistrationField(signUp.missingFields);
      if (missing) {
        setErrorKey("auth.requiredFields", missing);
        return;
      }
      setStep("verify");
      setPassword("");
      countStep("requested");
      const verification = await runAuthAction(() => signUp.verifications.sendEmailCode(), setErrorKey, "auth.codeSendError");
      if (!verification || verification.error) {
        if (!verification) return;
        setErrorKey(failureKey(verification.error, "auth.codeSendError"));
        return;
      }
      setCooldown(30);
      setMessage("auth.accountCreated");
    } finally {
      finishSubmission();
    }
  };

  const verifySignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    captureSetup("setup_submitted");
    try {
      setErrorKey("");
      setMessage("");
      if (!code.trim()) {
        setErrorKey("auth.codeFromEmail", "verification_code");
        return;
      }
      if (!await submitFields(() => signUp.verifications.verifyEmailCode({ code: code.trim() }))) return;
      if (signUp.status === "complete" || signUp.verifications.emailAddress?.status === "verified") countStep("verified");
      if (signUp.status === "complete") await finalizeSignUp();
      else if (signUp.missingFields.length > 0) {
        setRequiredFields(signUp.missingFields);
        setStep("credentials");
        setErrorKey("Ui.text_b4abaca3b3197e", missingRegistrationField(signUp.missingFields));
      } else setErrorKey("Ui.text_2b7bd895a01ba7");
    } finally {
      finishSubmission();
    }
  };

  const resendCode = async () => {
    if (cooldown > 0 || !beginSubmission()) return;
    setMessage("");
    try {
      setErrorKey("");
      const result = await runAuthAction(() => signUp.verifications.sendEmailCode(), setErrorKey, "auth.codeSendError");
      if (!result) return;
      if (result.error) setErrorKey(failureKey(result.error, "auth.codeSendError"));
      else {
        setCode("");
        setCooldown(30);
        setMessage("Ui.text_2e266434078269");
      }
    } finally {
      finishSubmission();
    }
  };

  const resetSignUp = async () => {
    if (!beginSubmission()) return;
    try {
      const previousEmail = signUp.emailAddress;
      const result = await runAuthAction(() => signUp.reset(), setErrorKey, "Ui.text_7a0b0cb6f5506e");
      if (!result || result.error) {
        if (result?.error) setErrorKey(failureKey(result.error, "Ui.text_7a0b0cb6f5506e"));
        return;
      }
      setStep("credentials");
      setCooldown(0);
      if (previousEmail) setEmail(previousEmail);
      setCode("");
      setPassword("");
      setRequiredFields([]);
      setLegalAccepted(false);
      setMessage("");
      setErrorKey("");
    } catch {
      setErrorKey("auth.restartError");
    } finally {
      finishSubmission();
    }
  };

  return (
    <div className="w-full" data-native-auth-ready={isLoaded && !isSignedIn && !!signUp && !busy ? "v1" : undefined}>
      <AuthServiceNotice waiting={!isLoaded || busy} />
      {step === "credentials" && isLoaded && !isSignedIn && <AuthOptions busy={busy} onProvider={startProvider} />}
      {step === "credentials" ? (
        <form onSubmit={submitSignUp} className="space-y-5" noValidate>
          <label className="block text-sm font-medium text-text-primary">{t("email")}<input autoComplete="email" autoCapitalize="none" autoCorrect="off" type="email" inputMode="email" required readOnly={busy} value={email} {...fieldProps("email")} onChange={(event) => { if (submissionInFlight.current) return; setEmail(event.target.value); clearField("email"); }} className={inputClass} placeholder={uiText("Ui.text_990cce75c691b0")} />
            {fieldHint("email")}
          </label>
          <div className="text-sm font-medium text-text-primary">
            <label htmlFor={visibility.inputProps.id} className="block">{t("password")}</label>
            <div className="relative">
              <input {...visibility.inputProps} autoComplete="new-password" minLength={8} required readOnly={busy} value={password} {...fieldProps("password")} onChange={(event) => { setPassword(event.target.value); clearField("password"); }} placeholder={t("minimumPassword")} />
              {visibility.toggle}
            </div>
            {fieldHint("password")}
          </div>
          {required.has("first_name") && <label className="block text-sm font-medium text-text-primary">{t("firstName")}<input autoComplete="given-name" required readOnly={busy} value={firstName} {...fieldProps("firstName")} onChange={(event) => { setFirstName(event.target.value); clearField("firstName"); }} className={inputClass} />
            {fieldHint("firstName")}
          </label>}
          {required.has("last_name") && <label className="block text-sm font-medium text-text-primary">{t("lastName")}<input autoComplete="family-name" required readOnly={busy} value={lastName} {...fieldProps("lastName")} onChange={(event) => { setLastName(event.target.value); clearField("lastName"); }} className={inputClass} />
            {fieldHint("lastName")}
          </label>}
          <label className="flex min-h-11 items-center gap-3 text-sm text-text-secondary">
            <input ref={legalInput} id="registration-terms" name="legalAccepted" type="checkbox" required disabled={busy} checked={legalAccepted} {...fieldProps("terms")} onChange={(event) => { setLegalAccepted(event.target.checked); clearField("terms"); }} className="h-5 w-5 accent-[var(--color-gold)]" />
            <span>{t.rich("acceptTerms", {terms: chunks => <Link href="/agb" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold">{chunks}</Link>})}</span>
          </label>
          {fieldHint("terms")}
          <p className="text-xs leading-5 text-text-muted">{t.rich("registrationPrivacyNotice", {terms: chunks => <Link href="/agb" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold">{chunks}</Link>, privacy: chunks => <Link href="/datenschutz" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold">{chunks}</Link>})}</p>
          <button type="submit" disabled={!isLoaded || !signUp || busy || !legalAccepted} className={buttonClass}>{!isLoaded ? t("loadingService") : busy ? t("creatingAccount") : t("createAccount")}</button>
          <p className="text-center text-xs leading-5 text-text-muted">{t("accountOnly")}</p>
          <div id="clerk-captcha" />
        </form>
      ) : (
        <form onSubmit={verifySignUp} className="space-y-5">
          <p className="text-sm text-text-secondary"><bdi className="break-all font-semibold text-text-primary">{signUp.emailAddress || email.trim()}</bdi> {t("spamHint")}</p>
          <label className="block text-sm font-medium text-text-primary">{t("verificationCode")}<input autoComplete="one-time-code" inputMode="numeric" required readOnly={busy} value={code} {...fieldProps("verification_code")} onChange={(event) => { setCode(event.target.value); clearField("verification_code"); }} className={inputClass} placeholder={t("codeFromEmail")} />
            {fieldHint("verification_code")}
          </label>
          <button type="submit" disabled={!isLoaded || !signUp || busy} className={buttonClass}>{busy ? t("verifying") : t("verifyEmail")}</button>
          <button type="button" disabled={!isLoaded || !signUp || busy || cooldown > 0} onClick={() => void resendCode()} className={`${secondaryButtonClass} w-full`}>{cooldown ? t("retrySeconds", {seconds: cooldown}) : t("resendCode")}</button>
          <button type="button" disabled={busy} onClick={() => void resetSignUp()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("changeEmail")}</button>
        </form>
      )}
      {message && !error && <p role="status" className="mt-4 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-text-primary">{uiText(message)}</p>}
      {error && !errorField && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{uiText(error)}</p>}
      <p className="mt-6 text-center text-sm text-text-muted">
        {t("existingAccount")}{" "}
        <Link prefetch href={signInDestination} className="inline-flex min-h-11 items-center font-semibold text-gold hover:text-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm">{t("signIn")}</Link>
      </p>
    </div>
  );
}
