"use client";

import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/nextjs";
import { AuthOptions } from "@/components/AuthOptions";
import { browserAuthCapabilities, canResumeRegistration, providerRedirect, type SocialStrategy } from "@/lib/auth-options";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations , useLocale } from "next-intl";
import { localizeAuthMessage } from "@/lib/i18n/auth-messages";
import { Eye, EyeOff } from "lucide-react";
import { finalizeThenNavigate, getMfaResendChannel, getPasswordSignInAction, resolveAuthNavigationUrl, selectSecondFactor, shouldRedirectForActiveSession } from "@/lib/sign-in-flow";
import { classifyPasswordResetError, getPasswordResetRequestErrorMessage, PASSWORD_RESET_NEUTRAL_MESSAGE, PASSWORD_RESET_RESEND_COOLDOWN_SECONDS, validateNewPassword } from "@/lib/password-reset-flow";
import { authErrorMessageKey, readableAuthError, type AuthErrorContext } from "@/lib/auth-error-message";
import { useSetupAnalytics } from "@/lib/use-setup-analytics";
import { REGISTRATION_TERMS_VERSION, REGISTRATION_TERMS_METADATA_KEY } from "@/lib/registration-terms";

// Clerk can finish loading before React hydrates. Keep the server and first
// client render identical, then enable the currently available methods.
const subscribeHydration = () => () => {};
function useReadyAuth() {
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const { isLoaded, isSignedIn } = useAuth();
  return { isLoaded: hydrated && isLoaded, isSignedIn: hydrated && isSignedIn };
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

async function runAuthAction<T>(translate: (key: string, values?: Record<string, string | number>) => string, action: () => Promise<T>, setError: (message: string) => void, fallback: string, context: AuthErrorContext = "sign-in"): Promise<T | undefined> {
  try {
    return await action();
  } catch (error) {
    setError(readableAuthError(translate, error, fallback, context));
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
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useReadyAuth();
  const [recoveringPassword, setRecoveringPassword] = useState(recovery);
  const [email, setEmail] = useState("");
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
  const [issue, setError] = useState<string | { credentials: "invalid" | "edited" }>("");
  // Keep a rejected password attempt neutral even if Clerk associates the
  // same failure with a specific field until the next request.
  const credentialIssue = typeof issue !== "string";
  const error = !credentialIssue ? issue : issue.credentials === "invalid" ? t("credentialsError") : "";
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const signInAttemptStarted = useRef(false);
  const navigationStarted = useRef(false);
  const busy = fetchStatus === "fetching" || submitting;
  // A restored Clerk attempt can already require a new password before this
  // component's local step has changed. Do not replace or reset that attempt.
  const step = isLoaded && signIn.status === "needs_new_password" ? "new-password" : storedStep;
  const showCredentialHelp = step === "credentials" && !recoveringPassword && credentialIssue && !!error;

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
      void navigateOnce(destination).catch((error) => setError(readableAuthError(uiText, error, t("finishError"))));
    }
  }, [destination, error, isLoaded, isSignedIn, navigateOnce, t, uiText]);

  const completeSignIn = async () => {
    const result = await runAuthAction(uiText,
      () => finalizeThenNavigate(
        (params) => signIn.finalize(params),
        destination,
        navigateOnce,
      ),
      setError,
      uiText("auth.finishError"),
    );
    if (!result) {
      signInAttemptStarted.current = false;
      return;
    }
    if (result.error) {
      setError(readableAuthError(uiText, result.error, uiText("auth.finishError")));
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
      setError(uiText("auth.unsupportedChallenge"));
      return;
    }
    setFactor(selected);
    setStep("mfa");
    setCode("");
    if (selected === "email_code") {
      const result = await runAuthAction(uiText, () => signIn.mfa.sendEmailCode(), setError, uiText("auth.codeSendError"));
      if (!result) return;
      if (result.error) setError(readableAuthError(uiText, result.error, uiText("auth.codeSendError")));
      else setMessage(uiText("auth.sentEmail"));
    } else if (selected === "phone_code") {
      const result = await runAuthAction(uiText, () => signIn.mfa.sendPhoneCode(), setError, uiText("auth.codeSendError"));
      if (!result) return;
      if (result.error) setError(readableAuthError(uiText, result.error, uiText("auth.codeSendError")));
      else setMessage(uiText("auth.sentPhone"));
    } else {
      setMessage(selected === "totp" ? uiText("auth.authenticatorInstruction") : uiText("auth.backupInstruction"));
    }
  };

  const resendSecondFactorCode = async () => {
    const channel = getMfaResendChannel(factor);
    if (!channel || !beginSubmission()) return;
    setError("");
    setMessage("");
    try {
      const fallback = uiText("Ui.text_62939a0448e348");
      const result = await runAuthAction(uiText,
        () => channel === "email" ? signIn.mfa.sendEmailCode() : signIn.mfa.sendPhoneCode(),
        setError,
        fallback,
      );
      if (!result || result.error) {
        if (result?.error) setError(readableAuthError(uiText, result.error, fallback));
        return;
      }
      setCode("");
      setMessage(channel === "email"
        ? uiText("Ui.text_a61a03e5cd6b6a")
        : uiText("Ui.text_463bc84306a541"));
    } finally {
      finishSubmission();
    }
  };

  const chooseFactor = async (choice: string) => {
    if (!beginSubmission()) return;
    setError("");
    setMessage("");
    try { await prepareSecondFactor(choice); }
    finally { finishSubmission(); }
  };

  const alternative = async (provider?: SocialStrategy) => {
    if (!beginSubmission()) return;
    signInAttemptStarted.current = true;
    setError("");
    setMessage("");
    try {
      const result = provider
        ? await signIn.sso(providerRedirect(provider, destination))
        : await signIn.passkey({ flow: "discoverable" });
      if (result.error) throw result.error;
      if (signIn.status === "complete") await completeSignIn();
      else if (getPasswordSignInAction(signIn.status) === "mfa") await prepareSecondFactor();
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else if (!provider) setError(t("passkeyFailed"));
    } catch (error) {
      signInAttemptStarted.current = false;
      setError(readableAuthError(uiText, error, provider ? t("providerFailed") : t("passkeyFailed")));
    } finally { finishSubmission(); }
  };

  const secondFactors = step === "mfa" && isLoaded ? signIn.supportedSecondFactors.map(entry => entry.strategy) : [];
  const offersPasskey = secondFactors.includes("passkey");
  const canUseSecondPasskey = offersPasskey && browserAuthCapabilities().passkey;
  const verifySecondPasskey = async () => {
    if (!browserAuthCapabilities().passkey || !signIn.supportedSecondFactors.some(entry => entry.strategy === "passkey") || !beginSubmission()) return;
    setMessage("");
    setError("");
    try {
      const result = await signIn.mfa.passkey();
      if (result.error) throw result.error;
      if (signIn.status === "complete") await completeSignIn();
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else setError(t("unsupportedChallenge"));
    } catch { setError(t("passkeyFailed")); }
    finally { finishSubmission(); }
  };

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    signInAttemptStarted.current = true;
    setError("");
    setMessage("");
    try {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
        signInAttemptStarted.current = false;
        setError(uiText("auth.invalidEmail"));
        return;
      }
      try {
        const result = await signIn.password({ emailAddress: email.trim(), password });
        if (result.error) throw result.error;
      } catch (cause) {
        signInAttemptStarted.current = false;
        const key = authErrorMessageKey(cause);
        setError(key === "auth.credentialsError" ? { credentials: "invalid" } : uiText(key ?? "auth.loginError"));
        return;
      }
      const nextAction = getPasswordSignInAction(signIn.status);
      if (nextAction === "complete") await completeSignIn();
      else if (nextAction === "mfa") await prepareSecondFactor();
      else if (nextAction === "new-password") {
        setStep("new-password");
        setMessage(uiText("auth.passwordChangeRequired"));
      } else {
        signInAttemptStarted.current = false;
        setError(uiText("Ui.text_fe3e3d3d3203bd"));
      }
    } finally {
      finishSubmission();
    }
  };

  const sendEmailCode = async () => {
    if (!email.trim() || !beginSubmission()) return;
    signInAttemptStarted.current = true;
    setError("");
    setMessage("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      signInAttemptStarted.current = false;
      setError(uiText("auth.invalidEmail"));
      finishSubmission();
      return;
    }
    try {
      const result = await runAuthAction(uiText, () => signIn.emailCode.sendCode({ emailAddress: email.trim() }), setError, uiText("Ui.text_1ff24e3645f178"));
      if (!result || result.error) {
        signInAttemptStarted.current = false;
        if (result?.error) setError(readableAuthError(uiText, result.error, uiText("Ui.text_1ff24e3645f178")));
      }
      else {
        setStep("email-code");
        setCode("");
        setMessage(uiText("Ui.text_84e09ad283b71c"));
      }
    } finally {
      finishSubmission();
    }
  };

  const submitCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if ((step === "mfa" && !factor) || !beginSubmission()) return;
    setError("");
    setMessage("");
    try {
      const result = await runAuthAction(uiText, async () => step === "mfa"
        ? factor === "email_code" ? await signIn.mfa.verifyEmailCode({ code: code.trim() })
          : factor === "phone_code" ? await signIn.mfa.verifyPhoneCode({ code: code.trim() })
            : factor === "totp" ? await signIn.mfa.verifyTOTP({ code: code.trim() })
              : await signIn.mfa.verifyBackupCode({ code: code.trim() })
        : await signIn.emailCode.verifyCode({ code: code.trim() }), setError, uiText("auth.codeError"));
      if (!result || result.error) {
        if (result?.error) setError(readableAuthError(uiText, result.error, uiText("Ui.text_db77886f4bf574")));
        return;
      }
      if (signIn.status === "complete") await completeSignIn();
      else if (signIn.status === "needs_second_factor" || signIn.status === "needs_client_trust") await prepareSecondFactor();
      else if (signIn.status === "needs_new_password") {
        setStep("new-password");
        setMessage(uiText("auth.passwordChangeRequired"));
      } else setError(uiText("Ui.text_61796f18c9376c"));
    } finally {
      finishSubmission();
    }
  };

  const startPasswordReset = async () => {
    if (!isLoaded || !signIn || busy) return;
    if (resetCooldownSeconds > 0) {
      setResetEmailError(uiText("Ui.text_2bfda3734735f4", { value1: String(resetCooldownSeconds) }));
      return;
    }
    if (!email.trim()) {
      setResetEmailError(uiText("auth.emailFirst"));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setResetEmailError(uiText("auth.invalidEmail"));
      return;
    }
    if (!beginSubmission()) return;
    setResetRequestInProgress(true);
    signInAttemptStarted.current = false;
    setError("");
    setMessage("");
    setResetEmailError("");
    setResetCodeError("");
    try {
      const resetResult = await signIn.reset();
      if (resetResult.error) {
        setError(uiText("auth.recoveryError"));
        return;
      }

      const startResult = await signIn.create({ identifier: email.trim() });
      if (startResult.error) {
        const kind = classifyPasswordResetError(startResult.error);
        if (kind === "account-unavailable") {
          setStep("reset-code");
          setCode("");
          setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
          setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
        } else {
          setError(getPasswordResetRequestErrorMessage(kind));
          if (kind === "rate-limited") setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
        }
        return;
      }

      const codeResult = await signIn.resetPasswordEmailCode.sendCode();
      if (codeResult.error) {
        const kind = classifyPasswordResetError(codeResult.error);
        if (kind === "account-unavailable") {
          setStep("reset-code");
          setCode("");
          setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
          setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
        } else {
          setError(getPasswordResetRequestErrorMessage(kind));
          if (kind === "rate-limited") setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
        }
        return;
      }

      setStep("reset-code");
      setCode("");
      setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
      setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
    } catch {
      setError(getPasswordResetRequestErrorMessage("temporary"));
    } finally {
      setResetRequestInProgress(false);
      finishSubmission();
    }
  };

  const submitResetCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signIn || !beginSubmission()) return;
    setError("");
    setMessage("");
    setResetCodeError("");
    if (!code.trim()) {
      setResetCodeError(uiText("auth.enterEmailCode"));
      finishSubmission();
      return;
    }
    try {
      const result = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
      if (result.error) setResetCodeError(readableAuthError(uiText, result.error, uiText("Ui.text_7a8518e113003d")));
      else if (signIn.status === "needs_new_password") setStep("new-password");
      else setResetCodeError(uiText("Ui.text_e142fb710b14e3"));
    } catch {
      setResetCodeError(uiText("Ui.text_7454aaf04edc68"));
    } finally {
      finishSubmission();
    }
  };

  const resendPasswordResetCode = async () => {
    if (!isLoaded || !signIn || busy) return;
    if (resetCooldownSeconds > 0) {
      setError(uiText("Ui.text_e03259f7102497", { value1: String(resetCooldownSeconds) }));
      return;
    }
    if (!beginSubmission()) return;
    setError("");
    setMessage("");
    setResetCodeError("");
    try {
      const resetResult = await signIn.reset();
      if (resetResult.error) {
        setError(uiText("auth.recoveryError"));
        return;
      }
      const startResult = await signIn.create({ identifier: email.trim() });
      if (startResult.error) {
        const kind = classifyPasswordResetError(startResult.error);
        if (kind === "account-unavailable") setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
        else setError(getPasswordResetRequestErrorMessage(kind));
        if (kind === "rate-limited") setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
        return;
      }
      const result = await signIn.resetPasswordEmailCode.sendCode();
      if (result.error) {
        const kind = classifyPasswordResetError(result.error);
        if (kind === "account-unavailable") setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
        else setError(getPasswordResetRequestErrorMessage(kind));
        if (kind === "rate-limited") setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
        return;
      }
      setCode("");
      setResetCooldownSeconds(PASSWORD_RESET_RESEND_COOLDOWN_SECONDS);
      setMessage(PASSWORD_RESET_NEUTRAL_MESSAGE);
    } catch {
      setError(getPasswordResetRequestErrorMessage("temporary"));
    } finally {
      finishSubmission();
    }
  };

  const startEmailCodeSignIn = async () => {
    if (!signIn || !beginSubmission()) return;
    setError("");
    setMessage("");
    try {
      const resetResult = await signIn.reset();
      if (resetResult.error) {
        setError(uiText("Ui.text_de55d536eaca2a"));
        return;
      }
      const result = await signIn.emailCode.sendCode({ emailAddress: email.trim() });
      if (result.error) {
        setError(readableAuthError(uiText, result.error, uiText("Ui.text_1ff24e3645f178")));
        return;
      }
      setStep("email-code");
      setCode("");
      setMessage(uiText("Ui.text_b6dbc6d6e4cf17"));
    } catch {
      setError(uiText("Ui.text_638260a6b0785b"));
    } finally {
      finishSubmission();
    }
  };

  const submitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!signIn || !beginSubmission()) return;
    setError("");
    setMessage("");
    setNewPasswordError("");
    setConfirmPasswordError("");
    const validation = validateNewPassword(newPassword, confirmNewPassword);
    if (validation.passwordError || validation.confirmationError) {
      setNewPasswordError(validation.passwordError);
      setConfirmPasswordError(validation.confirmationError);
      finishSubmission();
      return;
    }
    signInAttemptStarted.current = true;
    try {
      const result = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
      if (result.error) {
        signInAttemptStarted.current = false;
        setNewPasswordError(readableAuthError(uiText, result.error, uiText("auth.passwordSaveError"), "new-password"));
        return;
      }
      const nextAction = getPasswordSignInAction(signIn.status);
      if (nextAction === "complete") {
        setMessage(uiText("auth.passwordSuccess"));
        await completeSignIn();
      } else if (nextAction === "mfa") {
        setMessage(uiText("auth.passwordSecurity"));
        await prepareSecondFactor();
      } else {
        signInAttemptStarted.current = false;
        setError(uiText("auth.passwordUnconfirmed"));
      }
    } catch (error) {
      signInAttemptStarted.current = false;
      setError(readableAuthError(uiText, error, uiText("Ui.text_a1d773d89cdd06"), "new-password"));
    } finally {
      finishSubmission();
    }
  };

  const resetFlow = async () => {
    if (!signIn || !beginSubmission()) return;
    try {
      const result = await signIn.reset();
      if (result.error) {
        setError(uiText("auth.restartError"));
        return;
      }
      setStep("credentials");
      setFactor(null);
      setCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setResetCodeError("");
      setNewPasswordError("");
      setConfirmPasswordError("");
      setResetCooldownSeconds(0);
      setMessage("");
      setError("");
    } finally {
      finishSubmission();
    }
  };

  return (
    <div className="w-full" data-native-auth-ready={isLoaded && !isSignedIn && !!signIn && !busy ? "v1" : undefined}>
      {step === "credentials" && !recoveringPassword && isLoaded && !isSignedIn &&
        <AuthOptions busy={busy} onProvider={alternative} onPasskey={() => void alternative()} />}
      {step === "credentials" && (
        <form onSubmit={recoveringPassword ? (event) => {event.preventDefault(); void startPasswordReset();} : submitPassword} className="space-y-5" noValidate>
          {recoveringPassword && <p className="text-sm text-text-secondary">{uiText("AdminAccess.resetIntro")}</p>}
          <label className="block text-sm font-medium text-text-primary">
            {t("email")}<input id="sign-in-email" autoComplete="email" autoCapitalize="none" autoCorrect="off" type="email" inputMode="email" required value={email}
              onChange={(event) => { setEmail(event.target.value); setResetEmailError(""); if (showCredentialHelp) setError({ credentials: "edited" }); }}
              className={inputClass} placeholder={uiText("Ui.text_990cce75c691b0")} aria-invalid={!!resetEmailError || showCredentialHelp}
              aria-describedby={resetEmailError ? "reset-email-error" : showCredentialHelp ? "sign-in-credentials-error" : undefined} />
            {!credentialIssue && errors.fields.identifier && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.identifier, t("invalidEmail"))}</span>}
            {resetEmailError && <span id="reset-email-error" className="mt-1 block text-sm text-red-400">{localizeAuthMessage(resetEmailError, t)}</span>}
          </label>
          {!recoveringPassword && <label className="block text-sm font-medium text-text-primary">
            {t("password")}<input autoComplete="current-password" type="password" required value={password}
              onChange={(event) => { setPassword(event.target.value); if (showCredentialHelp) setError({ credentials: "edited" }); }}
              className={inputClass} placeholder={t("yourPassword")} aria-invalid={showCredentialHelp} aria-describedby={showCredentialHelp ? "sign-in-credentials-error" : undefined} />
            {!credentialIssue && errors.fields.password && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.password, t("credentialsError"))}</span>}
          </label>}
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>
            {!isLoaded ? t("loadingService") : busy ? t("signingIn") : recoveringPassword ? t("forgotPassword") : t("signIn")}
          </button>
          {showCredentialHelp && <div ref={revealCredentialHelp} className="space-y-3 scroll-mb-[calc(1rem+env(safe-area-inset-bottom))]">
            <p role="alert" id="sign-in-credentials-error" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>
            <div className="flex flex-wrap gap-2">
              <Link prefetch href={signUpDestination} onNavigate={() => prepareRegistration(email, destination)} className={credentialActionClass}>{t("createAccount")}</Link>
              <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => void startPasswordReset()} className={credentialActionClass}>
                {resetCooldownSeconds > 0 ? t("retrySeconds", {seconds: resetCooldownSeconds}) : t("resetPassword")}
              </button>
            </div>
          </div>}
          {recoveringPassword && <button type="button" onClick={() => setRecoveringPassword(false)} className="min-h-11 text-sm text-gold">{t("backSignIn")}</button>}
          {!recoveringPassword && <div className={showCredentialHelp ? "flex justify-center text-sm" : "flex flex-wrap items-center justify-between gap-3 text-sm"}>
            {!showCredentialHelp && <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => {
              if (email.trim()) void startPasswordReset();
              else { setError(""); setResetEmailError(""); setRecoveringPassword(true); }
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
          {(step === "email-code" || factor === "email_code") && <p className="text-sm text-text-secondary"><bdi className="break-all">{email.trim()}</bdi> {t("spamHint")}</p>}
          {(step !== "mfa" || factor) && <>
          <label className="block text-sm font-medium text-text-primary">
            {step === "mfa" && factor === "totp" ? t("authenticatorCode") : step === "mfa" && factor === "backup_code" ? t("recoveryCode") : factor === "phone_code" ? t("smsCode") : t("emailCode")}
            <input autoComplete="one-time-code" inputMode={factor === "backup_code" ? "text" : "numeric"} required value={code} onChange={(event) => setCode(event.target.value)} className={inputClass} placeholder={t("verificationCode")} />
            {errors.fields.code && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.code, t("codeError"))}</span>}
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
          <label className="block text-sm font-medium text-text-primary">{t("recoveryCode")}<input autoComplete="one-time-code" inputMode="numeric" required value={code} onChange={(event) => { setCode(event.target.value); setResetCodeError(""); }} className={inputClass} placeholder={t("codeFromEmail")} aria-invalid={!!resetCodeError} />
            {errors.fields.code && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.code, t("codeError"))}</span>}
            {resetCodeError && <span className="mt-1 block text-sm text-red-400">{localizeAuthMessage(resetCodeError, t)}</span>}
          </label>
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>{busy ? t("checkingCode") : t("verifyCode")}</button>
          <button type="button" disabled={!isLoaded || !signIn || busy || resetCooldownSeconds > 0} onClick={() => void resendPasswordResetCode()} className={`${secondaryButtonClass} w-full`}>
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
              <input id="reset-new-password" autoComplete="new-password" type={showNewPassword ? "text" : "password"} minLength={8} required value={newPassword} onChange={(event) => { setNewPassword(event.target.value); setNewPasswordError(""); setError(""); }} className={`${inputClass} pe-12`} placeholder={t("minimumPassword")} aria-invalid={!!newPasswordError} aria-describedby="reset-password-requirement reset-password-error" />
              <button type="button" onClick={() => setShowNewPassword((visible) => !visible)} aria-label={showNewPassword ? t("hidePassword") : t("showPassword")} aria-pressed={showNewPassword} className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-2 text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                {showNewPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
            <span id="reset-password-requirement" className="mt-1 block text-xs text-text-muted">{t("passwordRules")}</span>
            {errors.fields.password && <span className="mt-1 block text-sm text-red-400">{readableAuthError(uiText, errors.fields.password, t("passwordSaveError"), "new-password")}</span>}
            {newPasswordError && <span id="reset-password-error" className="mt-1 block text-sm text-red-400">{localizeAuthMessage(newPasswordError, t)}</span>}
          </div>
          <div>
            <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-text-primary">{t("confirmPassword")}</label>
            <div className="relative">
              <input id="reset-confirm-password" autoComplete="new-password" type={showConfirmNewPassword ? "text" : "password"} required value={confirmNewPassword} onChange={(event) => { setConfirmNewPassword(event.target.value); setConfirmPasswordError(""); setError(""); }} className={`${inputClass} pe-12`} placeholder={t("repeatNewPassword")} aria-invalid={!!confirmPasswordError} aria-describedby="reset-confirm-password-error" />
              <button type="button" onClick={() => setShowConfirmNewPassword((visible) => !visible)} aria-label={showConfirmNewPassword ? t("hidePassword") : t("showPassword")} aria-pressed={showConfirmNewPassword} className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-2 text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                {showConfirmNewPassword ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            </div>
            {confirmPasswordError && <span id="reset-confirm-password-error" className="mt-1 block text-sm text-red-400">{localizeAuthMessage(confirmPasswordError, t)}</span>}
          </div>
          <button type="submit" disabled={!isLoaded || !signIn || busy} className={buttonClass}>{busy ? t("savingPassword") : t("savePassword")}</button>
          <button type="button" disabled={busy} onClick={() => void resetFlow()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("cancelSignIn")}</button>
        </form>
      )}

      {!error && (message || step === "new-password") && <p role="status" className="mt-4 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-text-primary">{message ? localizeAuthMessage(message, t) : t("passwordChangeRequired")}</p>}
      {error && !showCredentialHelp && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{localizeAuthMessage(error, t)}</p>}
      <p className="mt-6 text-center text-sm text-text-muted">
        {error && step === "credentials" ? t("unfinished") : t("noAccount")}{" "}
        <Link prefetch href={signUpDestination} className="font-semibold text-gold hover:text-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm">{error && step === "credentials" ? t("resume") : t("registerNow")}</Link>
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
  const { isLoaded, isSignedIn } = useReadyAuth();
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
  const [issue, setIssue] = useState<{ message: string; field?: RegistrationField } | null>(null);
  const setError = (message: string, field?: RegistrationField) => setIssue(message ? { message, field } : null);
  const [requiredFields, setRequiredFields] = useState<string[]>([]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [legalAccepted, setLegalAccepted] = useState(false);
  const legalInput = useRef<HTMLInputElement>(null);
  const signUpAttemptStarted = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionInFlight = useRef(false);
  const busy = fetchStatus === "fetching" || submitting;
  const required = useMemo(() => new Set([...(signUp?.requiredFields ?? []), ...requiredFields]), [requiredFields, signUp]);

  // Clerk can also supply a field error separately from the action result.
  function sdkIssue(field: RegistrationField, cause: { code: string } | null) {
    if (!cause) return null;
    const key = authErrorMessageKey(cause, "sign-up");
    if (cause.code === "form_param_format_invalid" || cause.code === "form_param_nil") {
      const fallback = field === "email" ? "invalidEmail" : field === "verification_code" ? "codeIncorrect" : "requiredFields";
      return { field, message: t(fallback) };
    }
    return {
      field: registrationErrorField(step, key) === field ? field : undefined,
      message: key ? uiText(key) : step === "verify" ? t("codeError") : t("registrationError"),
    };
  }

  const visibleIssue = issue ?? (!isLoaded || busy || message ? null : step === "verify"
    ? sdkIssue("verification_code", errors.fields.code)
    : sdkIssue("email", errors.fields.emailAddress) ?? sdkIssue("password", errors.fields.password)
      ?? (required.has("first_name") ? sdkIssue("firstName", errors.fields.firstName) : null)
      ?? (required.has("last_name") ? sdkIssue("lastName", errors.fields.lastName) : null)
      ?? sdkIssue("terms", errors.fields.legalAccepted));
  const error = visibleIssue?.message;
  const errorField = visibleIssue?.field && (step === "verify") === (visibleIssue.field === "verification_code") ? visibleIssue.field : undefined;
  const captureSetup = useSetupAnalytics({flow: "registration", step, area: "unselected", ready: isLoaded && !isSignedIn && !busy,
    errorCode: errorField ? "invalid_field" : error || errors.global ? "validation_or_request" : null, errorField});

  function fieldProps(field: RegistrationField) {
    return errorField === field ? {"aria-invalid": true, "aria-describedby": "registration-field-error"} : {};
  }

  function fieldHint(field: RegistrationField) {
    return error && errorField === field && <span id="registration-field-error" role="alert"
      className="mt-1 block text-sm text-red-400">{localizeAuthMessage(error, t)}</span>;
  }

  function clearField(field: RegistrationField) {
    // Suppress Clerk's previous field error while the user corrects the value.
    if (errorField === field) setIssue({ message: "" });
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
    setError(key ? uiText(key) : step === "verify" ? t("codeError") : t("registrationError"), registrationErrorField(step, key));
    return false;
  }

  const beginSubmission = () => {
    if (!isLoaded || !signUp || busy || submissionInFlight.current) return false;
    submissionInFlight.current = true;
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
    const result = await runAuthAction(uiText,
      () => finalizeThenNavigate(
        (params) => signUp.finalize(params),
        destination,
        (url) => {
          // Clerk calls this only after committing a session without pending tasks.
          captureSetup("setup_completed");
          return finishNavigation(url, destination, (target) => clerk.navigate(target, { replace: true }));
        },
      ),
      setError,
      uiText("Ui.text_dadb5ea5e4bbac"),
    );
    if (!result || result.error) {
      signUpAttemptStarted.current = false;
      if (result?.error) setError(readableAuthError(uiText, result.error, uiText("Ui.text_dadb5ea5e4bbac")));
    }
  };

  const startProvider = async (provider: SocialStrategy) => {
    if (!beginSubmission()) return;
    setMessage("");
    setError("");
    try {
      // Ask Clerk for an existing identity first, even from the registration page.
      const result = await signIn.sso(providerRedirect(provider, providerDestination));
      if (result.error) throw result.error;
    } catch (error) { setError(readableAuthError(uiText, error, t("providerFailed"))); }
    finally { finishSubmission(); }
  };

  const submitSignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    captureSetup("setup_submitted");
    try {
      setError("");
      setMessage("");
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
        setError(uiText("auth.invalidEmail"), "email");
        return;
      }
      if (password.length < 8) {
        setError(uiText("auth.passwordLength"), "password");
        return;
      }
      if (required.has("first_name") && !firstName.trim()) {
        setError(t("requiredFields"), "firstName");
        return;
      }
      if (required.has("last_name") && !lastName.trim()) {
        setError(t("requiredFields"), "lastName");
        return;
      }
      if (!legalAccepted) {
        setError(uiText("auth.requiredFields"), "terms");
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
        setError(uiText("auth.registrationError"));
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
        setError(uiText("auth.requiredFields"), missing);
        return;
      }
      setStep("verify");
      setPassword("");
      const verification = await runAuthAction(uiText, () => signUp.verifications.sendEmailCode(), setError, uiText("auth.codeSendError"));
      if (!verification || verification.error) {
        if (!verification) return;
        setError(readableAuthError(uiText, verification.error, uiText("auth.codeSendError")));
        return;
      }
      setCooldown(30);
      setMessage(uiText("auth.accountCreated"));
    } finally {
      finishSubmission();
    }
  };

  const verifySignUp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!beginSubmission()) return;
    captureSetup("setup_submitted");
    try {
      setError("");
      setMessage("");
      if (!code.trim()) {
        setError(t("codeFromEmail"), "verification_code");
        return;
      }
      if (!await submitFields(() => signUp.verifications.verifyEmailCode({ code: code.trim() }))) return;
      if (signUp.status === "complete") await finalizeSignUp();
      else if (signUp.missingFields.length > 0) {
        setRequiredFields(signUp.missingFields);
        setStep("credentials");
        setError(uiText("Ui.text_b4abaca3b3197e"), missingRegistrationField(signUp.missingFields));
      } else setError(uiText("Ui.text_2b7bd895a01ba7"));
    } finally {
      finishSubmission();
    }
  };

  const resendCode = async () => {
    if (cooldown > 0 || !beginSubmission()) return;
    setMessage("");
    try {
      setError("");
      const result = await runAuthAction(uiText, () => signUp.verifications.sendEmailCode(), setError, uiText("auth.codeSendError"));
      if (!result) return;
      if (result.error) setError(readableAuthError(uiText, result.error, uiText("auth.codeSendError")));
      else {
        setCode("");
        setCooldown(30);
        setMessage(uiText("Ui.text_2e266434078269"));
      }
    } finally {
      finishSubmission();
    }
  };

  const resetSignUp = async () => {
    if (!beginSubmission()) return;
    try {
      const previousEmail = signUp.emailAddress;
      const result = await runAuthAction(uiText, () => signUp.reset(), setError, uiText("Ui.text_7a0b0cb6f5506e"));
      if (!result || result.error) {
        if (result?.error) setError(readableAuthError(uiText, result.error, uiText("Ui.text_7a0b0cb6f5506e")));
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
      setError("");
    } finally {
      finishSubmission();
    }
  };

  return (
    <div className="w-full" data-native-auth-ready={isLoaded && !isSignedIn && !!signUp && !busy ? "v1" : undefined}>
      {step === "credentials" && isLoaded && !isSignedIn && <AuthOptions busy={busy} onProvider={startProvider} />}
      {step === "credentials" ? (
        <form onSubmit={submitSignUp} className="space-y-5" noValidate>
          <label className="block text-sm font-medium text-text-primary">{t("email")}<input autoComplete="email" autoCapitalize="none" autoCorrect="off" type="email" inputMode="email" required value={email} {...fieldProps("email")} onChange={(event) => { setEmail(event.target.value); clearField("email"); }} className={inputClass} placeholder={uiText("Ui.text_990cce75c691b0")} />
            {fieldHint("email")}
          </label>
          <label className="block text-sm font-medium text-text-primary">{t("password")}<input autoComplete="new-password" type="password" minLength={8} required value={password} {...fieldProps("password")} onChange={(event) => { setPassword(event.target.value); clearField("password"); }} className={inputClass} placeholder={t("minimumPassword")} />
            {fieldHint("password")}
          </label>
          {required.has("first_name") && <label className="block text-sm font-medium text-text-primary">{t("firstName")}<input autoComplete="given-name" required value={firstName} {...fieldProps("firstName")} onChange={(event) => { setFirstName(event.target.value); clearField("firstName"); }} className={inputClass} />
            {fieldHint("firstName")}
          </label>}
          {required.has("last_name") && <label className="block text-sm font-medium text-text-primary">{t("lastName")}<input autoComplete="family-name" required value={lastName} {...fieldProps("lastName")} onChange={(event) => { setLastName(event.target.value); clearField("lastName"); }} className={inputClass} />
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
          <label className="block text-sm font-medium text-text-primary">{t("verificationCode")}<input autoComplete="one-time-code" inputMode="numeric" required value={code} {...fieldProps("verification_code")} onChange={(event) => { setCode(event.target.value); clearField("verification_code"); }} className={inputClass} placeholder={t("codeFromEmail")} />
            {fieldHint("verification_code")}
          </label>
          <button type="submit" disabled={!isLoaded || !signUp || busy} className={buttonClass}>{busy ? t("verifying") : t("verifyEmail")}</button>
          <button type="button" disabled={!isLoaded || !signUp || busy || cooldown > 0} onClick={() => void resendCode()} className={`${secondaryButtonClass} w-full`}>{cooldown ? t("retrySeconds", {seconds: cooldown}) : t("resendCode")}</button>
          <button type="button" disabled={busy} onClick={() => void resetSignUp()} className="min-h-11 w-full text-sm text-text-muted hover:text-text-primary">{t("changeEmail")}</button>
        </form>
      )}
      {message && !error && <p role="status" className="mt-4 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-text-primary">{localizeAuthMessage(message, t)}</p>}
      {error && !errorField && <p role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{localizeAuthMessage(error, t)}</p>}
      <p className="mt-6 text-center text-sm text-text-muted">
        {t("existingAccount")}{" "}
        <Link prefetch href={signInDestination} className="font-semibold text-gold hover:text-gold-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm">{t("signIn")}</Link>
      </p>
    </div>
  );
}
