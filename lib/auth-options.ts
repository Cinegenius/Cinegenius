export const socialStrategies = ["oauth_google", "oauth_apple"] as const;
export type SocialStrategy = typeof socialStrategies[number];

export function isSocialStrategy(value: unknown): value is SocialStrategy {
  return socialStrategies.some(strategy => strategy === value);
}

type Settings = {
  authenticatableSocialStrategies?: string[];
  social?: Record<string, { enabled?: boolean; authenticatable?: boolean; not_selectable?: boolean }>;
  attributes?: { passkey?: { enabled?: boolean; used_for_first_factor?: boolean } };
};

/** Only decoration. Clerk still verifies every provider, credential and challenge. */
export function availableAuthOptions(settings: Settings | undefined, embedded: boolean, webAuthn: boolean) {
  const providers = embedded ? [] : socialStrategies.filter(strategy => {
    const provider = settings?.social?.[strategy];
    return settings?.authenticatableSocialStrategies?.includes(strategy)
      && provider?.enabled && provider.authenticatable && !provider.not_selectable;
  });
  const key = settings?.attributes?.passkey;
  return { providers, passkey: !embedded && webAuthn && !!key?.enabled && !!key.used_for_first_factor };
}

export function browserAuthCapabilities() {
  if (typeof window === "undefined" || typeof document === "undefined") return { embedded: true, passkey: false };
  // The app removes the appearance marker on auth routes but keeps its app marker.
  const embedded = document.documentElement.hasAttribute("data-cg-native-community-appearance")
    || document.documentElement.getAttribute("data-cg-native-simple-app") === "v1"
    || !!(window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.()
    || /FBAN|FBAV|Instagram|Line\/|; wv\)|(?:iPhone|iPad|iPod).*AppleWebKit(?!.*Safari)/i.test(navigator.userAgent);
  const passkey = !embedded && window.isSecureContext && !!window.PublicKeyCredential && typeof navigator.credentials?.get === "function";
  return { embedded, passkey };
}

export function browserAuthOptions(clerk: unknown) {
  // The loaded SDK already has the instance settings. Fail closed if the SDK changes shape.
  const settings = (clerk as { __internal_environment?: {userSettings?: Settings} })?.__internal_environment?.userSettings;
  const { embedded, passkey } = browserAuthCapabilities();
  return availableAuthOptions(settings, embedded, passkey);
}

export function canResumeRegistration(attempt: {
  id?: string; status: string | null; hasPassword: boolean; emailAddress: string | null;
  unverifiedFields: readonly string[]; missingFields: readonly string[];
}) {
  return !!attempt.id && attempt.status === "missing_requirements" && attempt.hasPassword
    && !!attempt.emailAddress && attempt.unverifiedFields.includes("email_address") && !attempt.missingFields.length;
}

export function providerRedirect(provider: SocialStrategy, destination: string) {
  // destination has already been validated by the page. Validate again on return.
  const callback = "/sign-in/provider?" + new URLSearchParams({ provider, redirect_url: destination });
  return { strategy: provider, redirectCallbackUrl: callback, redirectUrl: callback };
}
