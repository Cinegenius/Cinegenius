# EU usage analytics

CineGenius loads the PostHog SDK only after explicit analytics consent and on an allowlisted surface. The former notice-dismissal value is not consent. Refusal and acceptance have equivalent controls, and the footer/privacy page can reopen the choice. Storage failures fail closed. The legacy dismissal flag remains only for Genie's notice-clearance behavior.

The initial release recorded only public directory page views, followed by explicitly consented public news impressions/opens. The 24 November setup extension is **published on `13445c23`**, with production event arrival verified; see [scope and validation](posthog-setup-20261124.md). Public pageviews still exclude all authentication, setup, account, editing and administrative routes. Only the explicit events below may run on `/sign-up` and `/profile-setup`; no private URLs enter their payloads. All other private surfaces, sign-in and password reset remain excluded. In-flight SDK loading rechecks consent and the current route.

The proposed `cg_analytics_consent_v5` stores a timestamp and three independent browser choices. Public pages and news use `pages`. Registration, including first-party daily counts, and profile setup use `setup`. Directory metrics use `apps`. Earlier blanket acceptances require a fresh choice. Earlier refusals remain effective. The controls cover all 24 catalogs. No form input, account ID, email, password, verification code, raw error, draft, query or hash is sent. Random identifiers remain in tab memory, so reloads and separate tabs cannot be treated as one person or one continuous onboarding journey.

| Event | Meaning |
| --- | --- |
| `setup_step_viewed` | A registration or setup step is ready; deduplicated by flow, step and area within the consented document lifetime. Includes setup loading and welcome. |
| `setup_submitted` | Registration/verification submitted or Next/Finish clicked in the shared setup assistant; not a success. Autosaving keystrokes emits no event. |
| `setup_error` | A visible error episode. The registration update can attach the relevant field category to the error. One attempt may display several hints. |
| `setup_completed` | Registration reaches Clerk's committed-session navigation callback without pending tasks, or the setup completion endpoint returns a confirmed completion. Not inferred from opening review or saving part of the content. |

Fields are `flow` (registration/profile_setup), closed `step`, `area` (unselected/crew/talent/company/location/equipment/search/multiple), `measurement_version: 1` and `$ip: null`. The 21 December update limits `error_code` to validation_or_request, load_failed, rate_limited, required_fields, invalid_field or save_failed. Only `setup_error` can carry `error_field`, a fixed name permitted for that step. For instance, all additional company locations share the category `company-locations`. Indices and field values are discarded. Existing legacy search members remain observable without reopening that choice for new accounts. The send filter reconstructs this payload, dropping SDK-enriched values. No identifying calls or server SDK were added: client observations reflect server-confirmed results but delivery remains best effort and does not constitute a billing or authoritative account ledger.

Interpretation: filter by flow and compare unique anonymous identifiers reaching steps/completion in a defined window. Do not add unique step counts together, equate a missing completion to a proven error, or infer completion from a submit. Browser closure, revoked consent, blocked analytics and full reloads can break the observation chain. No unload-based abandonment event is fabricated. Profile setup completion is not synonymous with public visibility or moderation approval of its offers. Countries, cities, session replay, automatic exception/performance collection, and standalone legacy company/listing editors remain outside this change.

The SDK is pinned, lazily loaded and configured for the EU ingestion endpoint. Remote flags/configuration, externally loaded extensions, session replay, autocapture, heatmaps, error capture, surveys and person profiles are disabled. The send filter rebuilds the payload from allowlisted fields and preserves the public project token required for ingestion. IP storage as an analytics property is disabled; the connection still necessarily processes an IP address.

`NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` is the public, write-only token of the EU project, configured in Vercel production. It is not a personal or server administration credential and is not stored in the repository. No US project token is used. No PostHog events are sent from server routes. The existing Vercel Analytics/Speed Insights integrations are unchanged.

## First-party registration totals

The Accounts tab in Admin shows seven Berlin calendar days of opt-in email registration counts. This panel reads `registration_daily_counts` directly through an admin-only endpoint. It is independent of PostHog and the existing on-demand 24-hour Clerk report. Apply `20261226115653_registration_daily_counts.sql` before enabling the web changes. No historical data is imported.

On `/sign-up` the first credential submission starts an observation. The form reports each step once and only while the registration and profile setup choice is active. A field error can be followed by success. A code request is counted when sending is attempted. Delivery is unknown. Confirmation requires successful verification. Completion requires Clerk's committed session callback without pending tasks. Social signups, sign-in and password recovery are excluded.

Only the start date and a fixed step name are sent with the consent flag. The request omits credentials, body, query and referring path. The server adds one to a daily total. The table stores the date and five integers. Each write removes rows outside the last seven calendar days. No per-visitor rate-limit key is created for this endpoint. Normal infrastructure still handles network connections.

The deduplication set lives only in the mounted form. A reload or separate tab can break the sequence. Late steps are accepted until the end of the next Berlin day. Requests can be blocked, dropped or replayed, and no retries delay signup. Treat these counts as observations of forms. They cannot identify people, establish individual outcomes, prove abandonment or replace account records.

## Verification

Run `lib/product-analytics.test.mjs`, `lib/setup-analytics.test.mjs`, `lib/auth-form-behavior.test.mjs` and `lib/profile-setup-navigation.test.mjs` with the repository's TypeScript test loader. They cover pending/denied/legacy consent, unavailable storage, asynchronous withdrawal/reacceptance and route races, minimal payloads, EU configuration, duplicate prevention, confirmed completion, navigation and all seventeen localized consent controls. Browser verification separately exercises the actual consent, registration and analytics components with synthetic SDK/account transports.

Before calling a release verified, check actual event arrival in the EU project after an explicit browser opt-in, and check the visible refusal/settings controls. A successful build or catalog parity alone does not establish event delivery or full visual coverage.
