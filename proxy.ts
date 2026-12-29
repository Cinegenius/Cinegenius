import {adminPasswordApi, adminPasswordPage, adminPasswordCookie, ADMIN_PASSWORD_HEADERS} from '@/lib/admin-password-policy';
import {adminPasswordTokenExpiry} from '@/lib/admin-password-token';
import {restoreMaintenanceResponse} from '@/lib/app-restore-maintenance';
import { editorialCredentialValid, editorialRouteAllowed } from "@/lib/editorial-agent-policy";
import { createTranslator } from "next-intl";
import { loadMessages } from "@/lib/i18n/messages";
import { resolveLocale } from "@/lib/i18n/locales";
import { trustedMutationOrigin } from "@/lib/request-origin";
import { mediaOptimizerBlockStatus } from "@/lib/media-optimizer-guard";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextRequest, NextResponse, type NextFetchEvent } from "next/server";
import { isProtectedCreatePath, isPublicProfilePath } from "@/lib/public-access";

async function localizedProxyError(request: NextRequest, key: string, init: ResponseInit): Promise<NextResponse> {
  const locale = resolveLocale(request.cookies.get("cg_locale")?.value, request.headers.get("accept-language") ?? "", request.headers.get('x-vercel-ip-country') ?? '');
  const messages = await loadMessages(locale);
  const system = messages.System as Record<string, string>;
  const copy = createTranslator({locale, messages: {System: system}, namespace: "System"});
  const headers = new Headers(init.headers);
  // Authentication, origin and quota failures belong to the current request,
  // including failures returned before a private route handler can set headers.
  headers.set('Cache-Control', 'private, no-store, max-age=0');
  headers.set('CDN-Cache-Control', 'no-store');
  headers.set('Vercel-CDN-Cache-Control', 'no-store');
  return NextResponse.json({error: copy(key)}, {...init, headers});
}

function genieAuthFailure(status: 401 | 503): NextResponse {
  const error = status === 401 ? "unauthorized" : "unavailable";
  return NextResponse.json({ error }, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "Vercel-CDN-Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

// ── Admin ID lookup (mirrors lib/auth/index.ts — duplicated intentionally
//    because middleware cannot import server-only modules) ────────────────────
function getAdminIds(): Set<string> {
  return new Set(
    (process.env.ADMIN_USER_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  );
}

// ── IP-based rate limiting — first line of defence ───────────────────────────
// NOTE: in-memory map resets on cold start and is not shared across
// Vercel function instances. This is intentional — it provides a best-effort
// per-instance limit. Per-user limits are enforced in each route handler via
// lib/rateLimit.ts (Supabase-backed, durable).
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const RATE_LIMITS: Record<string, { limit: number; windowMs: number }> = {
  "/api/job-desk": { limit: 60, windowMs: 60_000 },
  "/api/registration/metrics": { limit: 90, windowMs: 10_000 },
  "/api/basemap/": { limit: 600, windowMs: 60_000 },
  "/api/home/map": { limit: 20, windowMs: 60_000 },
  "/api/home/vimeo": { limit: 20, windowMs: 60_000 },
  "/api/profile/vimeo": { limit: 20, windowMs: 60_000 },
  "/api/genie": { limit: 20, windowMs: 60_000 },
  "/api/content-translations": { limit: 120, windowMs: 60_000 },
  "/api/media": { limit: 120, windowMs: 60_000 },
  "/api/community-image": { limit: 120, windowMs: 60_000 },
  "/api/upload/avatar":  { limit: 5,  windowMs: 60_000 },
  "/api/upload":         { limit: 20, windowMs: 60_000 },
  "/api/applications":   { limit: 10, windowMs: 60_000 },
  "/api/conversations":  { limit: 60, windowMs: 60_000 },
  "/api/messages":       { limit: 60, windowMs: 60_000 },
  "/api/profile":        { limit: 30, windowMs: 60_000 },
  "/api/listings":       { limit: 30, windowMs: 60_000 },
  "/api/reviews":        { limit: 10, windowMs: 60_000 },
  "/api/reports":        { limit: 10, windowMs: 60_000 },
  "/api/blocks":         { limit: 20, windowMs: 60_000 },
  "/api/search":         { limit: 30, windowMs: 60_000 },
  "/api/inbox":          { limit: 60, windowMs: 60_000 },
  "/api/notifications":  { limit: 60, windowMs: 60_000 },
  "/api/unread-count":   { limit: 60, windowMs: 60_000 },
  "/api/favorites":      { limit: 30, windowMs: 60_000 },
};

async function ipRateLimit(req: NextRequest): Promise<NextResponse | null> {
  const requestedPath = req.nextUrl.pathname;
  // Native and Web writes share the existing conversation IP budget.
  const path = requestedPath === '/api/native/v1/conversations' || requestedPath.startsWith('/api/native/v1/conversations/')
    ? requestedPath.replace('/api/native/v1/conversations', '/api/conversations') : requestedPath;
  const rule = Object.entries(RATE_LIMITS).find(([prefix]) => path.startsWith(prefix))?.[1];
  if (!rule) return null;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  // Use matched prefix as key so sub-paths like /api/upload/avatar all count
  // against the same bucket — prevents bypass via different sub-routes
  const prefix = Object.keys(RATE_LIMITS).find((p) => path.startsWith(p))!;
  // Registration counters use a shared burst budget, without a per-visitor key.
  const key = prefix === "/api/registration/metrics" ? prefix : `${ip}:${prefix}`;
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + rule.windowMs });
    return null;
  }

  entry.count++;
  if (entry.count > rule.limit) {
    if (prefix === "/api/genie") {
      return NextResponse.json({ error: "rate_limited" }, {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((entry.resetAt - now) / 1000)),
          "Cache-Control": "private, no-store, max-age=0",
          "CDN-Cache-Control": "no-store",
          "Vercel-CDN-Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    return localizedProxyError(
      req, "m_35bd89251439",
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil((entry.resetAt - now) / 1000)),
          "X-RateLimit-Limit": String(rule.limit),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  return null;
}

// ── CSRF: Origin/Referer check for mutating API requests ─────────────────────

async function csrfCheck(request: NextRequest): Promise<NextResponse | null> {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) return null;
  if (!request.nextUrl.pathname.startsWith("/api/")) return null;
  if (request.nextUrl.pathname.startsWith("/api/webhooks/")) return null;

  if (!trustedMutationOrigin({
    requestUrl: request.url,
    origin: request.headers.get("origin"),
    referer: request.headers.get("referer"),
    development: process.env.NODE_ENV !== "production",
    deploymentHost: process.env.VERCEL_URL,
  })) {
    return localizedProxyError(request, "m_cd2f7b0a21cd", {status: 403});
  }
  return null;
}

// ── Route matchers ────────────────────────────────────────────────────────────

// Admin routes — require both a valid session AND admin role.
// Covers both the /admin UI and all /api/admin/* endpoints.
const isAdminRoute = createRouteMatcher(["/admin(.*)", "/api/admin(.*)"]);

// Public page routes — no session required.
const isPublicRoute = createRouteMatcher([
  "/app/network",
  "/apps",
  /^\/apps\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  "/",
  "/manifest.webmanifest",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/companies(.*)",
  "/news",
  "/spotlight",
  /^\/spotlight\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:\/profil)?$/,
  // These three owned branded films are explicitly public static assets.
  // Other uploads and all publisher management paths retain their own guards.
  /^\/editorial-videos\/(?:locations-27d74b93|marketplace-1f56edca|discover-e60f2521)\.mp4$/,
  "/tools",
  "/organizations",
  "/schools",
  /^\/schools\/(?!manage$)[a-z0-9]+(?:-[a-z0-9]+)*$/,
  /^\/news\/[^/]+\/[^/]+$/,
  /^\/organizations\/[^/]+$/,
  "/projects(.*)",
  "/locations(.*)",
  "/jobs(.*)",
  "/creators(.*)",
  "/props(.*)",
  "/vehicles(.*)",
  "/tiere(.*)",
  "/crew(.*)",
  "/search(.*)",
  "/photo(.*)",
  "/bts(.*)",
  "/social-media(.*)",
  "/impressum(.*)",
  "/datenschutz(.*)",
  "/agb(.*)",
  "/about(.*)",
  "/pricing(.*)",
  "/help(.*)",
  "/trust",
  "/melden",
  "/ki-transparenz",
  "/bildrechte",
  "/marketplace(.*)",
  "/newsletter/confirm",
  "/newsletter/unsubscribe",
  "/reminders/unsubscribe",
]);

// A single profile slug is public. The profile editor at /profile and any
// nested management routes must require a session.
// Webhook routes — completely bypass Clerk auth; each handler must verify
// the provider signature (Stripe, Clerk, etc.) independently.
const isWebhookRoute = createRouteMatcher(["/api/webhooks/(.*)"]);

// API routes where GET is public — mutations (POST/PATCH/PUT/DELETE) require auth.
// This prevents a missed requireAuth() in a handler from opening write access.
const isPublicApiGet = createRouteMatcher([
  "/api/home/map",
  "/api/home/vimeo",
  "/api/profile/vimeo",
  "/api/basemap/(.*)",
  "/api/browse-preference",
  "/api/places",
  "/api/places/options",
  "/api/places/discovery",
  "/api/community-image",
  "/api/media/(.*)",
  "/api/locations/(.*)/photos(.*)",
  "/api/listings(.*)",
  "/api/listing-ratings",
  "/api/reviews(.*)",
  "/api/search(.*)",
  "/api/external-profiles(.*)",
  "/api/projects(.*)",
  "/api/company-catalog",
  "/api/companies",
  "/api/companies/(.*)",
  "/api/community-posts(.*)",
  "/api/creators(.*)",
]);

const handleProxy=clerkMiddleware(async (auth, request) => {
  // Dedicated machine requests never acquire a Clerk/member/admin session.
  // Only exact editorial routes and a valid server credential bypass cookie CSRF.
  if (request.nextUrl.pathname.startsWith("/api/editorial/")) {
    const headers = { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" };
    if (!editorialRouteAllowed(request.nextUrl.pathname, request.method)) return NextResponse.json({ error: "not_found" }, { status: 404, headers });
    if (!editorialCredentialValid(request.headers.get("authorization"), process.env.CINEGENIUS_EDITORIAL_ENABLED, process.env.CINEGENIUS_EDITORIAL_TOKEN_SHA256)) return NextResponse.json({ error: "editorial_unauthorized" }, { status: 401, headers });
    return NextResponse.next({ headers });
  }

  // Auth-dependent images must never enter Next's shared optimizer cache.
  if (request.nextUrl.pathname === "/_next/image") {
    const blocked = await mediaOptimizerBlockStatus(request.nextUrl.searchParams.get("url") ?? "", request.url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", process.env.SUPABASE_SERVICE_ROLE_KEY);
    if (blocked) return new NextResponse(null, { status: blocked, headers: { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" } });
    return NextResponse.next();
  }
  // Webhooks must never be redirected — bypass everything immediately
  if (request.nextUrl.pathname.startsWith("/api/webhooks/")) {
    return NextResponse.next();
  }

  const isGeniePost = request.method === "POST" && ["/api/genie", "/api/genie/transcribe"].includes(request.nextUrl.pathname);
  if (isGeniePost) {
    // Guests may see Genie, but cannot consume even its early IP allowance.
    // The handler rechecks the verified session before durable quota/provider work.
    try {
      const { userId } = await auth();
      if (!userId) return genieAuthFailure(401);
    } catch {
      return genieAuthFailure(503);
    }
  }

  // 1. IP-based rate limiting — other routes retain their early flood protection
  const rateLimitRes = await ipRateLimit(request);
  if (rateLimitRes) return rateLimitRes;

  // 1b. CSRF check — reject mutating API requests from unknown origins
  const csrfRes = await csrfCheck(request);
  if (csrfRes) {
    if (["/api/genie", "/api/genie/transcribe"].includes(request.nextUrl.pathname)) {
      csrfRes.headers.set("Cache-Control", "private, no-store, max-age=0");
      csrfRes.headers.set("CDN-Cache-Control", "no-store");
      csrfRes.headers.set("Vercel-CDN-Cache-Control", "no-store");
    }
    return csrfRes;
  }

  // This malformed public link has no page. Do not redirect crawlers to sign-in.
  if (request.nextUrl.pathname === "/&" && (request.method === "GET" || request.method === "HEAD")) {
    return new NextResponse(null, { status: 404 });
  }

  const isApi = request.nextUrl.pathname.startsWith("/api/");
  const isPublicNewsletterAction = request.method === "POST" && [
    "/api/newsletter/subscribe", "/api/newsletter/confirm", "/api/newsletter/unsubscribe", "/api/setup-reminders/unsubscribe",
  ].includes(request.nextUrl.pathname);
  const isMarketplaceRead = request.method === "POST" && request.nextUrl.pathname === "/api/listings/search";
  const isSmartSearchRead = request.method === "POST" && ["/api/search", "/api/search/unified", "/api/search/interpret"].includes(request.nextUrl.pathname);
  const isPublicReportPost = request.method === "POST" && request.nextUrl.pathname === "/api/public-reports";
  const isProjectBrowseRead = request.method === "POST" && request.nextUrl.pathname === "/api/projects/browse";
  const isPublicTranslationRead = request.method === "POST" && request.nextUrl.pathname === "/api/content-translations";

  // 2. Admin route guard — enforces both session + admin role
  //    This runs BEFORE the generic auth.protect() so non-admin authenticated
  //    users are blocked here, not after reaching the layout or route handler.
  if (isAdminRoute(request)) {
    const { userId } = await auth();

    if (!userId) {
      // Not authenticated
      return isApi
        ? localizedProxyError(request, "m_352f63d9d1d9", {status: 401})
        : NextResponse.redirect(new URL(`/sign-in?redirect_url=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`, request.url));
    }

    if (!getAdminIds().has(userId)) {
      // Authenticated but not an admin
      return isApi
        ? localizedProxyError(request, "m_cd2f7b0a21cd", {status: 403})
        : NextResponse.redirect(new URL("/", request.url));
    }

    // Verified admin — fall through to security headers
  } else if (isWebhookRoute(request)) {
    // 3a. Webhook routes — skip Clerk auth entirely; signature verified per-handler
  } else if (request.method === "GET" && ["/api/cron/school-websites", "/api/cron/apps-cleanup", "/api/cron/listing-freshness", "/api/cron/setup-reminders", "/api/cron/shots-cleanup", "/api/cron/account-erasure", "/api/cron/work-team-files", "/api/cron/work-team-file-purges"].includes(request.nextUrl.pathname)) {
    // This exact scheduler route checks CRON_SECRET itself before any work.
    // Other cron paths and methods retain the normal session protection.
  } else if (["GET", "POST", "HEAD"].includes(request.method) && request.nextUrl.pathname === "/api/cron/profile-art") {
    // Exact fixed-input artwork worker; the handler verifies a scoped machine secret.
  } else if (request.method === "POST" && request.nextUrl.pathname === "/api/job-desk") {
    // The job collector signs each fixed-input request. Origin and IP limits still apply.
  } else if (isGeniePost) {
    // This exact endpoint already required authentication before its IP limit.
    // Origin protection above and the handler's own session/quota checks still
    // apply. No other method/path skips the normal auth.protect() rules.
  } else if (request.method === "POST" && request.nextUrl.pathname === "/api/registration/terms") {
    // Exact stateless consent receipt before sign-up; origin and bounded input are checked again in the handler.
  } else if (request.method === "POST" && request.nextUrl.pathname === "/api/registration/metrics") {
    // Anonymous increments only. The separate admin read stays protected.
  } else if (isPublicNewsletterAction) {
    // Newsletter opt-in and signed confirmation/unsubscribe links also serve
    // visitors without a member account. Origin checks above still apply;
    // handlers validate consent/tokens and retain their durable rate limits.
  } else if (isProjectBrowseRead) {
    // Exact public catalogue read; handler validates bounded input, fresh session
    // scope and signed continuation. No project mutation bypasses authentication.
  } else if (request.method === "POST" && request.nextUrl.pathname === "/api/apps/metrics") {
    // Consent-gated aggregate counters only; strict handler validation and quotas.
  } else if (isPublicReportPost) {
    // Public reports do not require a member account. Origin protection above
    // and the handler's validation/durable limits still apply to this exact POST.
  } else if (isPublicTranslationRead) {
    // Public display only: the handler re-reads canonical public sources, never
    // client text. Exact POST, origin/flood checks and generation budgets remain.
  } else if (isMarketplaceRead) {
    // Public, bounded catalogue filter only. POST /api/listings still requires a session.
  } else if (isSmartSearchRead) {
    // Exact public search POSTs: handlers re-read optional authentication,
    // validate bounded input and retain search rate limits. Other search
    // mutations and private Genie endpoints retain authentication below.
  } else if (request.method==="GET" && request.nextUrl.pathname==="/api/focus/blog"
    && (request.nextUrl.searchParams.get("scope") ?? "thread")==="thread") {
    // The reader rechecks the viewer, presentation, reply visibility and blocks.
    // Personal queues, moderation and all mutations retain the private API guard.
  } else if (isApi && !isPublicApiGet(request)) {
    // Private fetch endpoints must not follow Clerk's hosted sign-in redirect
    // after logout/session expiry. Keep the existing authenticated-session
    // protection, and return a non-cacheable JSON failure for signed-out calls.
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ code: "account" }, { status: 401, headers: { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store", "Vercel-CDN-Cache-Control": "no-store" } });
    await auth.protect();
  } else if (isPublicApiGet(request)) {
    // 3b. Public-GET API — only protect mutations so a missed handler check
    //     doesn't silently open write access to unauthenticated callers.
    if (!["GET", "HEAD"].includes(request.method)) await auth.protect();
  } else if (isProtectedCreatePath(request.nextUrl.pathname) || (!isPublicRoute(request) && !isPublicProfilePath(request.nextUrl.pathname))) {
    // 3c. Session-only protection for all other non-public routes
    if (request.method === "GET" && !isApi) {
      // Keep unauthenticated browser navigation on the app's own host. The
      // Clerk instance can otherwise send users to accounts.cinegenius.co,
      // which is not a Vercel deployment domain and currently returns 404.
      const signInUrl = new URL("/sign-in", request.url);
      signInUrl.searchParams.set(
        "redirect_url",
        `${request.nextUrl.pathname}${request.nextUrl.search}`
      );
      await auth.protect({ unauthenticatedUrl: signInUrl.toString() });
    } else {
      await auth.protect();
    }
  }

  // Password unlock is checked before any admin/service document or API handler.
  // Current role/country/area permissions remain mandatory in each handler.
  if (adminPasswordPage(request.nextUrl.pathname) || adminPasswordApi(request.nextUrl.pathname)) {
    const identity = await auth();
    const expires = adminPasswordTokenExpiry(request.cookies.get(adminPasswordCookie())?.value, identity, process.env.CLERK_SECRET_KEY);
    if (!expires) {
      if (isApi) return NextResponse.json({code: 'admin_password_required'}, {status: 403, headers: ADMIN_PASSWORD_HEADERS});
      const target = new URL('/access/admin', request.url);
      const destination = new URL(request.url); destination.searchParams.delete('_rsc');
      target.searchParams.set('returnTo', destination.pathname + destination.search);
      return NextResponse.redirect(target, {headers: ADMIN_PASSWORD_HEADERS});
    }
  }

  // 4. Security headers on every response
  // Nonce enables strict-dynamic: modern browsers treat unsafe-inline as ignored
  // when strict-dynamic is present, giving nonce-level protection while keeping
  // unsafe-inline as a fallback for legacy browsers and Clerk's UI scripts.
  const nonce = generateNonce();
  // App Router navigations keep the initial document policy, e.g. Crew → profile.
  // Only allow the two player paths, never provider scripts or general pages.
  const reelFrames = isApi ? "" : " https://www.youtube-nocookie.com/embed/ https://player.vimeo.com/video/";
  const contentSecurityPolicy = [
    "default-src 'self'",
    // Local clip validation decodes a File via a temporary object URL before upload.
    ...(isApi ? [] : ["media-src 'self' blob:"]),
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://*.clerk.com https://*.clerk.accounts.dev https://*.cinegenius.co https://js.stripe.com https://challenges.cloudflare.com https://*.protect.clerk.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://www.google.com https://images.unsplash.com https://plus.unsplash.com https://upload.wikimedia.org https://img.clerk.com https://*.cinegenius.co https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://*.basemaps.cartocdn.com https://server.arcgisonline.com",
    "font-src 'self' data:",
    `connect-src 'self'${process.env.NODE_ENV !== "production" ? " ws://localhost:* wss://localhost:* http://localhost:*" : ""} https://eu.i.posthog.com https://*.supabase.co https://*.clerk.com https://api.clerk.com https://*.clerk.accounts.dev https://*.cinegenius.co wss://*.supabase.co https://*.protect.clerk.com:*`,
    `frame-src https://js.stripe.com https://hooks.stripe.com https://*.clerk.com https://*.clerk.accounts.dev https://*.cinegenius.co https://challenges.cloudflare.com https://*.protect.clerk.com${reelFrames}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("X-Nonce", nonce);
  // Next and Clerk must render against the exact policy sent to this document.
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);
  // Override any client-supplied value; the dashboard uses this only as a safe return path.
  const returnUrl = new URL(request.url);
  returnUrl.searchParams.delete("_rsc");
  const newsletterPage = returnUrl.pathname === "/newsletter/confirm" || returnUrl.pathname === "/newsletter/unsubscribe";
  if (newsletterPage) returnUrl.search = "";
  requestHeaders.set("X-CineGenius-Return-Path", `${returnUrl.pathname}${returnUrl.search}`);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  if (newsletterPage || request.nextUrl.pathname.startsWith("/admin/review/") || request.nextUrl.pathname.startsWith("/api/admin/reviews/")) {
    res.headers.set("Cache-Control", "private, no-store, max-age=0");
    res.headers.set("CDN-Cache-Control", "no-store");
    res.headers.set("Vercel-CDN-Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  if (adminPasswordPage(request.nextUrl.pathname) || adminPasswordApi(request.nextUrl.pathname) || request.nextUrl.pathname.startsWith('/access/admin')) {
    for (const [key, value] of Object.entries(ADMIN_PASSWORD_HEADERS)) res.headers.set(key, value);
  }
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", newsletterPage ? "no-referrer" : "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  res.headers.set("Content-Security-Policy", contentSecurityPolicy);
  return res;
});

export default async function proxy(request:NextRequest,event:NextFetchEvent){
  const maintenance=await restoreMaintenanceResponse(request);if(maintenance)return maintenance;
  // This route was excluded from Clerk proxying before maintenance support.
  // Preserve its original independently signed webhook handlers when open.
  if(request.nextUrl.pathname.startsWith('/api/webhooks/'))return NextResponse.next();
  return handleProxy(request,event);
}

export const config = {
  matcher: [
    "/api/webhooks/:path*",
    "/api/media/:path*",
    "/_next/image",
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
