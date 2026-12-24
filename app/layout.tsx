import { localeDirection } from "@/lib/i18n/locales";
import { Anton, Playfair_Display, DM_Sans, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { cookies } from "next/headers";
import { ContentTranslationProvider } from "@/components/ContentTranslation";
import { auth } from "@clerk/nextjs/server";
import { arSA, deDE, enUS, esES, csCZ, huHU, itIT, nlNL, nlBE, svSE, frFR, plPL, ptPT, zhCN, jaJP, koKR, ruRU, ukUA } from "@clerk/localizations";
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
    locale: ({de: "de_DE", en: "en_US", es: "es_ES", it: "it_IT", cs: "cs_CZ", hu: "hu_HU", nl: "nl_NL", "nl-BE": "nl_BE", sv: "sv_SE", fr: "fr_FR", pl: "pl_PL", "pt-PT": "pt_PT", "zh-Hans": "zh_CN", ja: "ja_JP", ko: "ko_KR", ru: "ru_RU", uk: "uk_UA", ar: "ar_SA", sw: "sw_KE"} as Record<string, string>)[locale] ?? "de_DE",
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
      { url: "/icon", type: "image/png", sizes: "64x64" },
    ],
    shortcut: "/icon.svg",
    apple: "/icon",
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
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages, now, timeZone, { userId, sessionId }] = await Promise.all([getLocale(), getMessages(), getNow(), getTimeZone(), auth()]);
  const clerkLocalization = CLERK_LOCALIZATIONS[locale] ?? deDE;
  const originalContent = (await cookies()).get("cg_content_original")?.value === "1";
  const htmlLang = HTML_LANG[locale] ?? "de";

  return (
    <ClerkProvider
      dynamic
      localization={clerkLocalization}
      taskUrls={AUTH_TASK_URLS}
      signUpForceRedirectUrl="/profile-setup?welcome=1"
      signInFallbackRedirectUrl="/dashboard"
      afterMultiSessionSingleSignOutUrl="/"
    >
      <html
        lang={htmlLang}
        dir={localeDirection(locale)}
        data-theme="dark"
        suppressHydrationWarning
        className={`${playfair.variable} ${dmSans.variable} ${jetbrains.variable} ${anton.variable}`}
      >
        <head>
          {/* Clerk JS loads from these domains — early connection cuts auth init time */}
          <link rel="preconnect" href="https://clerk.cinegenius.co" />
          <link rel="preconnect" href="https://img.clerk.com" />
          <link rel="dns-prefetch" href="https://clerk.cinegenius.co" />
          <link rel="dns-prefetch" href="https://clerk.com" />
        </head>
        <body className="min-h-screen flex flex-col bg-bg-primary text-text-primary font-sans">
          <AppIntlProvider locale={locale} messages={clientMessages(messages)} now={now} timeZone={timeZone}>
          <ThemeProvider>
            <ToastProvider>
              <AuthSessionBoundary initialSessionId={sessionId}>
              <ContentTranslationProvider enabled={process.env.CONTENT_TRANSLATION_ENABLED === "true"} initialOriginal={originalContent} initialUserId={userId}>
              <FormDraftProvider>
                <GlobalEffects />
                <GlobalSearch />
                <ServerSmartProvider userId={unifiedSearchAccess(userId, process.env.ADMIN_USER_IDS, process.env.GENIE_BETA_USER_IDS, process.env.SMART_BETA_USER_IDS).canReadResults ? userId : null}>
                  <AppChrome initialIsSignedIn={!!userId} initialAdminUserId={isConfiguredAdmin(userId, process.env.ADMIN_USER_IDS) ? userId : null} initialWorkspaceUserId={canUseWorkspaceBrowser(userId,process.env.WORKSPACE_BROWSER_USER_IDS)?userId:null}>{children}</AppChrome>
                </ServerSmartProvider>
                <CookieBanner />
                <ProductAnalytics />
                <Genie guestPreview={!userId && process.env.CINEGENIUS_LOCAL_PREVIEW === "1" && !process.env.VERCEL} />
              </FormDraftProvider>
              </ContentTranslationProvider>
              </AuthSessionBoundary>
            </ToastProvider>
          </ThemeProvider>
          </AppIntlProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
