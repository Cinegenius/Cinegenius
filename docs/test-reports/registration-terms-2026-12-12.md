# Explicit registration terms · 12 December 2026

## Authorized behavior

Markus requested explicit agreement at registration and authorized implementation/publication: “ok lass es machen und live stellen”. The existing CineGenius registration form now always presents an initially unchecked, required terms checkbox. The privacy information remains a separate linked notice, not a blanket mandatory privacy or marketing consent. Normal sign-in and existing accounts do not gain a new agreement gate. Existing password/email verification, session finalization and profile setup remain.

The terms and privacy links open separately without losing the form. Checkbox selection is required both by the rendered controls and by the submitted handler. A failed receipt request preserves input and cannot start account creation or code delivery. The synchronous submission lock covers the receipt request as well as Clerk. Returning to the registration form after resetting the attempt clears acceptance.

## Evidence and data boundary

An exact anonymous POST at `/api/registration/terms` checks the existing origin policy, actual bounded JSON size, explicit boolean acceptance, current version, supported locale and email syntax. It signs a stateless receipt containing server time, language, terms version and immutable source revision. The email is bound by a purpose-separated HMAC, not copied into the receipt. No account, mail, database entry, IP/user-agent log or analytics event is created by that endpoint. Existing proxy origin and rate protections remain; adjacent paths and unsupported methods remain protected.

The signed receipt travels in Clerk unsafe metadata; this transport alone is never treated as authoritative consent. Only after a signature-verified `user.created` webhook, matching verified primary email, valid creation-time window, signature and document version does the server write the first acceptance into private user metadata. Other metadata is preserved. A persistence failure returns 503 for provider retry before sending the existing welcome message. Existing user deletion and email webhook paths remain. No extra welcome/reminder email was added.

Version `2026-12-12.1` identifies the terms and translated copy in immutable source revision `2dec04d66c6c30f91df2406099997900d3bb3d9b`; the wording itself was not changed. Future terms changes require a version/source update and consideration of pending signup receipts and webhook retries. No legal review or universal compliance guarantee is asserted.

This enforces the current CineGenius website form and its embedded use. Clerk's instance-wide legal-consent setting, independently built native flows and alternative provider account-creation APIs were not changed. No consent was fabricated for existing accounts. No migration, provider switch, paid capacity change or new environment key is required; the existing webhook secret is used with a separate cryptographic purpose.

## Verification and limits

The final evidence lives outside the repository at `/srv/cinegenius/handoffs/20261212-registration-terms/`. It includes actual AuthForm React handlers, real receipt/route/webhook code with controlled provider I/O, actual proxy matching, all 17 existing catalogs, and Chromium component interaction at 320/1280 CSS px. Browser plugin unavailable; existing Playwright used. The shared CSS, checkbox keyboard interaction, disabled submission, separate links, failure/retry, code-entry transition, reset and horizontal overflow were checked. No real customer registration or email was used for testing; authenticated provider completion, native devices and Safari are separate limits.

Initial failures are retained: an old proxy harness missed the newer admin-password imports; the reset assertion needed to await its asynchronous action; the isolated browser document initially lacked UTF-8 and passed Next's `prefetch` prop to a plain anchor. These were test-only corrections. A browser rerun briefly encountered the CSS folder being rebuilt and was replaced by a stable copy of the final compiled CSS. An interrupted combined test run and the first full build returned 143; the first build had completed TypeScript, but that is not treated as a successful complete build. Cause is not established. Final bounded reruns are recorded separately.

PostHog was consulted again and still rejects error reads without `error_tracking:read`; project-skill access also lacks `llm_skill:read`. No tracking settings or daily checking agent were enabled. Public live UI/HTTP checks and the short Vercel error window are separate evidence, not a claim of perpetual error absence.

## Prepared release result

625 final automated cases across four non-overlapping test groups passed: 263 AuthForm, 24 proxy access, 31 receipt/route/webhook and 307 related registration/mail/deletion/localization cases. The 22 shared design checks and focused ESLint also passed. All 34 actual Chromium component configurations passed with no page/console errors. The final full Next.js/TypeScript build exited 0 in 141.397 seconds; all 3716 captured non-documentation inputs stayed identical. All 17 catalogs passed (13,781 keys). Local prerender warnings about missing local Supabase credentials are retained; the guarded hosted build uses the existing production environment.

The production release and live checks are recorded below after completion. The user has already authorized publication; no further approval is required.


## Published and verified

Published runtime `20fbf9cccbb046b5e6fa7dc4f279219c3e81630a`, deployment `dpl_F9kKjsu5DJnuaxEwtLQRowb6tJez`, completed 12 December 2026 at 21:04:12 UTC / 22:04:12 MEZ. The existing guarded production command completed with exit 0 in 193.111 seconds, including the full hosted Next.js/TypeScript build. All 4034 tracked release inputs and all 44 environment metadata entries stayed unchanged. Both .co entries and the .de aliases point to that READY deployment; .de was checked through provider metadata only.

18 live HTTP cases passed, including the real registration/privacy/terms pages, protected dashboard redirect, rejected origins/input and an anonymous, stateless synthetic consent receipt with correct server time/version and no plain email. Four actual anonymous Chromium configurations (320/1280 px through both .co entry addresses) passed: initially unchecked required checkbox, keyboard selection/unselection, separate legal links, actual terms popup, normal sign-in and browser Back, no horizontal overflow, no page/console errors or attempted application-API writes. No account or email was created by these tests. The primary-domain redirect, footer newsletter's second submit button and hidden menu's sign-in link required narrower test selectors; initial failures are retained and no second product deploy was needed.

Vercel returned zero error records from 21:04:12 through 21:06:52 UTC, with no excluded intervals. This is a short release observation only. The hosted build's homepage recommendation-unavailable warning is retained separately; no permanent absence of unrelated errors is claimed. PostHog remains blocked by the missing error-read scope, and the daily agent remains off.

Final receipt: `/srv/cinegenius/handoffs/20261212-registration-terms/receipt.safe.json`. Real provider account creation, the subsequent live private-metadata write, email delivery and physical device usage remain explicit test boundaries; those code paths were checked with signature-verified synthetic webhook/provider fixtures.
