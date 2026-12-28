import { localeDirection } from "@/lib/i18n/locales";
import { Anton, Playfair_Display, DM_Sans, JetBrains_Mono, Noto_Sans_Devanagari, Noto_Sans_Tamil, Noto_Sans_Telugu } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import PublicSessionGate from "@/components/PublicSessionGate";
import { ConnectedSession } from "@/lib/public-session";
import { arSA, hiIN, ptBR, taIN, teIN, trTR, deDE, enUS, esES, csCZ, huHU, itIT, nlNL, nlBE, svSE, frFR, plPL, ptPT, zhCN, jaJP, koKR, ruRU, ukUA } from "@clerk/localizations";
import AppIntlProvider from "@/components/AppIntlProvider";
import { getLocale, getMessages, getNow, getTimeZone } from "next-intl/server";
import { clientMessages } from "@/lib/i18n/client-messages";
import "./globals.css";
import "./fresh-frames.css";
import "./fresh-pages.css";
import "./fresh-account.css";
import "./fresh-header.css";
import "./fresh-home.css";
import "./fresh-directories.css";
import "./fresh-details.css";
import "./fresh-item-details.css";
import AppChrome from "@/components/AppChrome";
import { isConfiguredAdmin } from "@/lib/admin-policy";
import { canUseWorkspaceBrowser } from '@/lib/workspace-browser-access';
import { unifiedSearchAccess } from "@/lib/unified-search-access";
import { ServerSmartProvider } from "@/lib/server-smart-context";
import { ThemeProvider } from "@/components/ThemeProvider";
import GlobalEffects from "@/components/GlobalEffects";
import CookieBanner from "@/components/CookieBanner";
import ProductAnalytics from "@/components/ProductAnalytics";
import { ToastProvider } from "@/contexts/ToastContext";
import GlobalSearch from "@/components/GlobalSearch";
import FormDraftProvider from "@/contexts/FormDraftContext";
import AuthSessionBoundary from "@/components/AuthSessionBoundary";
import { AUTH_TASK_URLS } from "@/lib/auth-session-tasks";
import Genie from "@/components/Genie";
import { getTranslations as getMetadataTranslations } from "next-intl/server";

const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  display: "swap",
  preload: false,
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  preload: false,
  weight: ["400", "600", "700", "800"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  preload: false,
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  preload: false,
  weight: ["400", "500"],
});

// Next serves the font files locally. Keep the brand faces first for Latin
// names and only extend a page's font stacks for its selected script.
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], preload: false });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], preload: false });
const telugu = Noto_Sans_Telugu({ variable: "--font-telugu", subsets: ["telugu"], preload: false });

function scriptFontStyles(locale: string): React.CSSProperties | undefined {
  const font = locale === "hi" ? devanagari : locale === "ta" ? tamil : locale === "te" ? telugu : undefined;
  if (!font) return;
  const fallback = font.style.fontFamily;
  return {
    "--font-dm-sans": `${dmSans.style.fontFamily}, ${fallback}`,
    "--font-playfair": `${playfair.style.fontFamily}, ${fallback}`,
    "--font-anton": `${anton.style.fontFamily}, ${fallback}`,
    "--font-jetbrains": `${jetbrains.style.fontFamily}, ${fallback}`,
  } as React.CSSProperties;
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // enables safe-area-inset on iPhone
};

export async function generateMetadata(): Promise<import("next").Metadata> {
  const tMetadata = await getMetadataTranslations("Metadata");
  const locale = await getLocale();
  return {
  metadataBase: new URL("https://www.cinegenius.co"),
  title: {
    default: tMetadata('m_4cae16b2a04c'),
    template: "%s | CineGenius",
  },
  description:
    tMetadata('m_8bd0d66c1893'),
  keywords: [
    tMetadata('m_c6bc07f7fe22'), tMetadata('m_e54dabc25ec8'), tMetadata('m_debd69fc6894'), tMetadata('m_cb9a7dde6c1c'),
    tMetadata('m_0d4b52ff023b'), tMetadata('m_54488a9b48ad'), tMetadata('m_ac88802c1689'), tMetadata('m_0cc63a71479c'),
  ],
  authors: [{ name: "CineGenius" }],
  creator: "CineGenius",
  openGraph: {
    type: "website",
    locale: ({de: "de_DE", en: "en_US", es: "es_ES", it: "it_IT", cs: "cs_CZ", hu: "hu_HU", nl: "nl_NL", "nl-BE": "nl_BE", sv: "sv_SE", fr: "fr_FR", pl: "pl_PL", "pt-PT": "pt_PT", "zh-Hans": "zh_CN", ja: "ja_JP", ko: "ko_KR", ru: "ru_RU", uk: "uk_UA", ar: "ar_SA", sw: "sw_KE", hi: "hi_IN", "pt-BR": "pt_BR", ta: "ta_IN", te: "te_IN", tr: "tr_TR"} as Record<string, string>)[locale] ?? "de_DE",
    siteName: "CineGenius",
    title: tMetadata('m_4cae16b2a04c'),
    description:
      tMetadata('m_275dcce7785e'),
  },
  twitter: {
    card: "summary_large_image",
    title: tMetadata('m_61b023da916f'),
    description: tMetadata('m_f835a883a82e'),
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png", sizes: "64x64" },
    ],
    shortcut: "/icon.svg",
    apple: "/apple-touch-icon.png",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};
}

const CLERK_LOCALIZATIONS: Record<string, typeof deDE> = {
  de: deDE,
  en: enUS,
  ar: arSA,
  sw: enUS, // Clerk has no official Swahili bundle; our sign-in/up forms use sw messages.
  hi: hiIN, "pt-BR": ptBR, ta: taIN, te: teIN, tr: trTR,
  es: esES,
  cs: csCZ,
  hu: huHU,
  it: itIT,
  nl: nlNL,
  "nl-BE": nlBE,
  sv: svSE, fr: frFR, pl: plPL, "pt-PT": ptPT, "zh-Hans": zhCN, ja: jaJP, ko: koKR, ru: ruRU, uk: ukUA,
};

const HTML_LANG: Record<string, string> = {
  de: "de", en: "en", es: "es", cs: "cs", hu: "hu", it: "it", nl: "nl", "nl-BE": "nl-BE", sv: "sv", fr: "fr", pl: "pl", "pt-PT": "pt-PT", "zh-Hans": "zh-Hans", ja: "ja", ko: "ko", ru: "ru", uk: "uk", ar: "ar", sw: "sw",
  hi: "hi", "pt-BR": "pt-BR", ta: "ta", te: "te", tr: "tr",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages, now, timeZone, { userId, sessionId }] = await Promise.all([getLocale(), getMessages(), getNow(), getTimeZone(), auth()]);
  const clerkLocalization = CLERK_LOCALIZATIONS[locale] ?? deDE;
  const htmlLang = HTML_LANG[locale] ?? "de";

  const browserCookies = await cookies();
  const needsSession = !!userId || !!sessionId || browserCookies.getAll().some(({ name, value }) =>
    /^__(?:session|clerk|client_uat)(?:_|$)/.test(name) && value !== "" && value !== "0");
  const application = (
    <AuthSessionBoundary initialSessionId={sessionId}>
      <FormDraftProvider>
        <GlobalEffects />
        <GlobalSearch />
        <ServerSmartProvider userId={unifiedSearchAccess(userId, process.env.ADMIN_USER_IDS, process.env.GENIE_BETA_USER_IDS, process.env.SMART_BETA_USER_IDS).canReadResults ? userId : null}>
          <AppChrome initialIsSignedIn={!!userId} initialAdminUserId={isConfiguredAdmin(userId, process.env.ADMIN_USER_IDS) ? userId : null} initialWorkspaceUserId={canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)?userId:null}>{children}</AppChrome>
        </ServerSmartProvider>
        <CookieBanner />
        <ProductAnalytics />
        <Genie
          webChatPaused={now.getTime() < Date.parse("2027-01-27T10:15:00Z")}
          guestPreview={!userId && process.env.CINEGENIUS_LOCAL_PREVIEW === "1" && !process.env.VERCEL}
        />
      </FormDraftProvider>
    </AuthSessionBoundary>
  );
  const connected = (
    <ClerkProvider
      dynamic
      telemetry={false}
      prefetchUI={false}
      localization={clerkLocalization}
      taskUrls={AUTH_TASK_URLS}
      signUpForceRedirectUrl="/profile-setup?welcome=1"
      signInFallbackRedirectUrl="/dashboard"
      afterMultiSessionSingleSignOutUrl="/"
    >
      <ConnectedSession>{application}</ConnectedSession>
    </ClerkProvider>
  );
  return (
    <html
      lang={htmlLang}
      dir={localeDirection(locale)}
      data-theme="dark"
      suppressHydrationWarning
      className={`${playfair.variable} ${dmSans.variable} ${jetbrains.variable} ${anton.variable} ${devanagari.variable} ${tamil.variable} ${telugu.variable}`}
      style={scriptFontStyles(locale)}
    >
      <body className="min-h-screen flex flex-col bg-bg-primary text-text-primary font-sans">
        <AppIntlProvider locale={locale} messages={clientMessages(messages)} now={now} timeZone={timeZone}>
        <ThemeProvider>
          <ToastProvider>
            <PublicSessionGate needsSession={needsSession} connected={connected}>{application}</PublicSessionGate>
          </ToastProvider>
        </ThemeProvider>
        </AppIntlProvider>
      </body>
    </html>
  );
}
