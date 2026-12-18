# Homepage News editorial layout — 18 December 2026

Markus selected the muted slate proposal with red NEWS typography, actual article visuals, separated neutral rubrics, a compact technology strip and compact organizations, then explicitly requested implementation and production publication.

## Final implementation

Only the homepage News block changes. Existing title/summary content translation, account-bound country/topic preferences (including technical occupation defaults), full-news destinations, current organization and article approvals, event expiration and protected-media handling remain. Native news pages/interfaces and databases are unchanged.

The bounded discovery helper now optionally selects actual covers before limiting. The homepage requests six latest entries and six illustrated entries in parallel (at most twelve content rows). Regional covers are found from the existing request-local metadata index in batches of at most 200 IDs; each content query rechecks both approvals, topic and current-event rules. UI deduplicates IDs, prioritizes illustrated entries and different actual topics, then supplies text-only fallback. Up to three main stories and three briefs (two on narrow screens) are visible; full filtered news stays one click away.

The mock used shortened headlines and example rubric assignments. Production keeps original headlines and actual taxonomy; it does not reclassify a published story or invent a worldwide audience. Repeated adjacent topics share the additional-stories heading. Real workshops/training use their existing entry-type destination. Image credits are expandable with source/license links, required attribution, existing changes and a localized preview-crop notice. Protected images request thumbnails without the public optimizer. Original media remains untouched. The condensed wordmark font is served locally (7.2 KB, SIL OFL); no runtime Google font call, paid API or added tracking.

## Verification

Evidence: `/srv/cinegenius/handoffs/20261218-home-news-editorial/`.

- 91 targeted tests pass: actual component rendering in 19 locales; query approvals, filters, current-event selection and bounded batches; layout deduplication/fallback; regional/topic cookies and existing gallery/observation/privacy contracts. Former rail geometry assertions changed only where the approved design replaces that rail.
- ESLint, 22 shared design tests and 19-catalog consistency checks pass (14,126 keys).
- Actual React components and scoped CSS exercised in Chrome with controlled local data: 22 locale/viewport configurations, including 320/390/820/1440px and Arabic RTL. No horizontal overflow or failed sample images. Follow-up manual UI tests cover real country/topic selectors, filtered destination, empty recovery, source-credit expansion and link/back behavior. Source observations/data calls are stubbed only in this local harness; this is not authenticated/database/native-device acceptance.
- Combined source/render comparison recorded in `design-qa.md`; findings addressed: mobile organization list, repeated rubrics, photo cropping/credits and 44px link targets. Initial local fixture charset/data-shape errors were harness errors and corrected, not production fixes.
- First full build session ended with code143 after TypeScript passed, before a verified final result. The next build was deliberately stopped after the last touch-target change. Their logs remain; neither is claimed as the immutable final build. The final complete Next/TypeScript build passes with exit 0 in 168.790 seconds; all 3,808 product inputs are unchanged before/after (`build-verified.result.json`). This local build has no production environment secrets; existing Supabase-dependent prerender warnings are recorded and are not evidence of live backend acceptance. Final focused 44px touch-target/expanded-credit/scroll checks also pass after the last CSS edit.
- PostHog read-only baseline on project346367 succeeded: existing combined `/` and `/news` pageviews for December11–18 (last day partial) were 105,44,44,60,91,104,68,38. No attribution to this change, conversion claim or new data capture. Daily checking agent stays disabled.

## Release status

Prepared; production status and exact immutable build receipt will be appended after verification. User approval covers this homepage change. No customer data write, migration, new admin rights, email, native installation, tariff or provider-setting change is included. Browser proof is Chrome; real Safari/iPhone/Android and logged-in preference scope remain separate limits.
