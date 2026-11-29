# Homepage Crew: country-wide mixture · 29 November 2026

Status: published on 29 November 2026 at 13:38 UTC (14:38 Europe/Berlin),
after Markus explicitly approved “Ja, jetzt live stellen”. Runtime commit
`d9d32afe686c206f8138ad43afba8fcd975be055`, based on
`f711c368d52d05033c2c638e8a6c8acae7bdc894`, is READY/production as
`dpl_Atk6x72LwrA3wPwNbcNbvtafDpNB`. Both `www.cinegenius.co` and
`cinegenius.co` were independently inspected and point to that deployment.
Native installation and physical device acceptance remain separate.

## Request and cause

Markus reports seeing the same older profiles and requests a varied selection
with preference for people in the visitor's country. The existing selector
sorted by city, then region, then country before applying its rotating score.
Ten available same-city profiles could therefore keep everyone else out of the
ten-card rail indefinitely, regardless of the time-based rotation.

A read-only sample of the current public, participating profile pool found a
17-profile city. The old selection took all ten cards from that city and retained
six at the following window. This demonstrates the narrow selection mechanism,
not a reconstruction of Markus's particular browser session.

## Behavior

- The country is preferred, with equal rotating chances across all its cities
  and regions. Other/unknown countries fill unused slots. Without a usable
  country, the entire eligible pool is mixed.
- No registration-date priority or fixed quota for new members. Old and new
  identities use the same score; no registration date is fetched or displayed.
- Existing 15-minute rotation on a new server request remains. An already open
  rail does not reshuffle or poll. No new cookies, tracking, AI or database state.
- The existing trusted coarse request country and profile-country fallback
  remain. Interface language does not imply a location; no GPS is requested.
- Fresh public-profile and field permissions, Ghost, members/friends-only
  audiences, person eligibility and `show_in_home_crew` remain enforced.
  A hidden country never influences rank; withdrawn cards are backfilled.
- The country-aware thin index now reads only identity and country, dropping
  city/region IDs. Card batches remain bounded to 32, the visible rail to ten,
  and queries share the existing eight-second deadline.

Only `lib/home-crew-selection.ts` and `lib/home-crew.ts` change runtime behavior.
Directory ranking, other homepage rails, markup, image access and translations
remain unchanged. Website and embedded homepage use the same selection;
native Smart/directory ordering is not changed by this patch.

## Verification

- 68 focused cases pass: country-wide fairness, 11 market cases, rotation,
  date independence, sparse-country backfill, full-pool paging, privacy,
  withdrawal, failures, provider profiles and real homepage server rendering.
- A negative control using the original selector reproduces different city vs
  country selections; the new selector returns the same selection for both.
- Six local candidate calls using the existing production read-only service
  succeeded for DE with/without a city, MX, MA, AT and global. Each returned ten
  unique cards without internal date/country fields. No account writes or
  provider calls. This is not a deployed-route or physical-device test.
- Shared design checks: 22 pass. All 17 catalogs / 11,792 keys pass. Targeted
  ESLint and full TypeScript verification pass.
- The older service fixture still assumed date-first order and did not implement
  the existing preference-table read. It was corrected to exercise the current
  contract; the four resulting baseline failures are not new runtime regressions.

Read-only evidence and final source/test status:
`/srv/cinegenius/handoffs/20261129-home-crew-country-mix/`.

## Production verification

The guarded release ran from clean `main == origin/main` at the runtime commit,
with the established project identity. Design22, all 17 localization catalogs,
and the hosted Next.js/TypeScript build passed. The deployment API independently
confirms the runtime commit. No database migration or account writes.

The actual public homepage passed Chromium checks at 1440×1000 and 393×852:
HTTP 200, title Crew, ten unique profile links with names, loaded visible images,
no horizontal page overflow, no registration/newest labels and no page errors.
Both screenshots were inspected. Anonymous settings requests remain 401 with
`private, no-store`. The immediate runtime-error query returned zero records
for 13:38:27–13:38:56 UTC; this is a short smoke-check window, not monitoring.

The live browsers used this server's location. Mexico and the other country
cases are covered by the selector/service tests and the six earlier local
read-only candidate calls, not by physical visits in those countries. WebKit
could not start because this server lacks its system libraries; the mobile
check used Chromium. No new iPhone/Safari or native build acceptance is claimed.
