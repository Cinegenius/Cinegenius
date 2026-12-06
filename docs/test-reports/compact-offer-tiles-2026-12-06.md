# Compact marketplace and location tiles · 6 December 2026

Markus approved the second six-column collage, then explicitly requested “stell auch live ohne zu fragen”. Scope: marketplace and location directory grids and their category previews. The shared CineGenius photo background, filters, catalogue ordering, navigation and public media permissions stay intact. This approval does not authorize unrelated releases or native installation.

## Result

At 1200 CSS px and above, six equal-width tiles fit per row; at 1000–1199px there are four. Each desktop photo frame is 146px high and its information area 114px. Images remain complete and centred. A small decorative canvas draws a blurred fill from the already loaded image, without another media request, alternate public URL, exported pixels or persistent cache. Original uploads and focal points remain unchanged; list views retain their original crop. Transient errors retry once; permanent errors and denied source replacements remove the canvas and show the existing localized fallback.

Only marketplace and location previews opt into six rows per category. Mobile previews retain two, tablets three, narrower desktops four. “All” opens the complete category with existing filters and paging. Empty categories stay absent. The marketplace endpoint increases the per-category row limit with the same bounded concurrency; the apps catalogue retains its default three. No new timer, automatic resorting, SQL, flags or employee rights.

Desktop tiles reserve equal space for any existing ratings within the current result set. All five rating buttons and favourites retain their 44px controls and existing eligibility checks. Long titles have up to three lines and retain the complete accessible text/title. Other listing surfaces continue to use the existing image component without the optional decorative canvas.

## Evidence

Product commit: `0afa030d76e5b2939e8703b974156a4c07f7c855`, with breakpoint-only successor `98b06040`, based on current `fbafb6ac`. Evidence directory: `/srv/cinegenius/handoffs/20261206-compact-offer-tiles/`.

- 26 targeted cases: category selection/order, six-offer/three-app limits, bounded reads/failure, image retry/fallback/source replacement and protected optimizer policy.
- 22 design checks and all 17 language catalogues pass. Scoped lint: zero errors; three existing hook warnings in unchanged surrounding code.
- Full ordinary Next/TypeScript production build passed locally. 2,943 source inputs match the saved manifest; the final build records and compares its manifest before and after compilation. The first build’s separate manifest was captured during compilation. No skipped type checks.
- Actual-component browser evidence in `browser/results.json`: Chromium/WebKit, desktop and mobile, all 17 locales, category/filter/detail/back/list/map/paging/retry paths. Browser adapters replace Next navigation/image wrappers, maps and account/network responses.
- Ten additional Chromium/WebKit configurations use real photo files, synthetic signed-in ratings/favourites, and successful/transient/permanent/denied image responses. They verify full-image rendering, equal desktop dimensions, source replacement and exactly one successful image request for the ambient fill.
- Independent APP review: eight further component configurations at 320/393/1024/1280px, exact fifth-rating/favourite submissions, list switch, account loss and denied image replacement. Source/commit bindings are in `app-review-r1/`; four additional desktop boundary configurations in `app-review-r2/` confirm the scrollbar correction. No concrete blocker. Native appearance/motion/shared shell inputs were compared, not physically executed.

A WebKit boundary check showed its custom scrollbar reduces the media-query width by 5px; desktop breakpoints were adjusted to1000/1200px so1024/1280px windows reliably show four/six columns. Initial test-harness failures are retained: subpixel widths needed a <0.05px tolerance; a quote error in an external fixture builder and a premature state assertion were corrected. These are not counted as product successes or reproduced production defects. No product changes were made to conceal them.

## PostHog and limits

Existing EU project346367 page-view diagnostics were read before changes. Counts are events, not unique visitors: on 6 December (partial UTC day), marketplace10 and locations11; the query covered 29November–6December. This does not measure image cropping, layout success or failures. Consent stays required; no new events, alerts, scheduled agent or private form capture. `production/posthog-before.safe.json` retains the result; an after-publication read is separate and cannot establish a causal improvement over a few minutes.

No real ratings/favourites were submitted and no customer emails sent. Local signed-in scenarios are synthetic. Real account, physical iPhone/Android, map-provider and translation-provider acceptance remain separate. Live publication/HTTP/browser evidence is recorded separately under `production/`; prepared code or provider READY metadata alone is not a public reachability claim.

## Publication completed

Released after the explicit direct instruction: runtime `ea5bbf88baeb9b8f2d28f45e623cba2559d8ef6c`, deployment `dpl_G8mFot6VyMrUHuCtvHfBXmjKe17g`. Normal guarded hosted build passed with exit0 in135.869seconds, all2,943 build inputs and42 environment metadata entries unchanged. No bypassed type check or alternate publication path.

18 read-only live HTTP checks and12 anonymous Chromium/WebKit configurations at320/393/1280px passed on the actual public .co site: expected columns/equal desktop tiles, decoded whole images and painted ambient canvases, category/filter preservation, detail/back and stable return ordering. The final12 configurations have zero page errors. Local final component suite:42 configurations across17 locales plus10 image/synthetic-account cases. Independent APP8 functional plus4 boundary configurations remain separately recorded.

Initial live harness issues are retained under `production/`: an invalid expectation of a hydrated category in geography-waiting SSR HTML; waiting for all background network traffic to stop; missing local WebKit GIO TLS modules; and reuse of a page across late history/auth navigations. Checks were corrected to verify the deployed document, explicit component/image/font/auth readiness and independent page contexts. Existing TLS modules were selected for the test process only. No product change, TLS bypass or new dependency. Final fresh WebKit runs pass without the earlier cancelled-prefetch messages.

PostHog was read again after publication; the observed partial-day counts remain10 marketplace/11 location pageviews. No causal improvement, error-free analytics funnel or unique-visitor claim follows from this short window. No new capture or monitoring automation.

Actual receipt: `/srv/cinegenius/handoffs/20261206-compact-offer-tiles/production/receipt.safe.json`. .de aliases remain provider metadata only. Physical-device and real signed-in mutation acceptance are not claimed.
