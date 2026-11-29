# Homepage Crew: country-wide mixture · 29 November 2026

Status: implemented and locally checked; not published. Based on
`f711c368d52d05033c2c638e8a6c8acae7bdc894`. The later production release and
physical device acceptance require separate evidence.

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
