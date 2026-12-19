# Inline playback in news lists — 19 December 2026

Published as runtime `c82ca692537bb050e59ca93931998c41713c4623`, deployment `dpl_FwCE7QvtM17QzWQfktubEGZNg1J1`, READY at 2026-12-19T13:43:13.872000+00:00. Both .co entries verified; .de is provider metadata only.

The three existing CineGenius films now have a visible play button and duration on their news preview, including compact and brief previews on the homepage and news directory. Clicking the image/play button starts the native player in the same article block. The copy remains a separate article link. No dialog, popup or route change occurs when playing. The expanded player uses the whole story column at every breakpoint, preserves portrait proportions and retains native controls and the existing source/music/photo credits. Leaving the list pauses its player. No MP4 request occurs before explicit play.

This retains the finite exact publisher/entry binding from the [preceding video release](english-video-news-2026-12-19.md), its public-video URLs and protected cover contract. It is not a general member-video upload feature. The existing approved homepage organization join additionally selects its stable organization id; no additional query or permissions are introduced. No editorial content, approval, original media, provider configuration, database schema or native implementation was changed.

## Checks

- 83 source cases passed: 35 new preview cases (three films × four layouts, three wrong/unknown/missing publisher cases, missing cover, 19 localized labels), 26 homepage and 22 news-directory regressions. Following exact message-key narrowing, the 35 preview cases and two client-message checks passed again; overlapping reruns are not additional unique cases.
- 76 actual component/CSS configurations passed at 320 px: four layouts in all 19 locales, including RTL, visible play indicator, localized accessible label, minimum 44 px target, no overflow and full-width expanded state. These use controlled article/image adapters and inspect expanded CSS state; real playback is tested separately.
- Six final local production-Next configurations passed on homepage/news at 320/de, 393/ar and 1280/en. All 18 actual play → text/article → Back flows passed, including decoded 1080×1920 frames, controls, unmuted inline playback, zero pre-click video requests, one browser page, unchanged URL on play, full story width and natural proportions. A separate 393/en configuration verifies all three article transitions while the video is still playing: the list player stops. No real member login or physical device is claimed.
- Local Clerk rejects localhost at `/v1/client` and `/v1/environment`: 12 exact 400 console responses in the six-configuration run, two in the extra navigation run, recorded separately. No other page/console/HTTP errors occurred in the final paced local runs. This is not a local authentication pass.
- 19 catalogs / 14,146 keys, no new source literals, targeted ESLint and 22 shared design cases passed. The React review retains one small stateful preview boundary, no new third-party player, no broad Ui catalog expansion and no client data fetch.
- Final complete local Next/TypeScript build: exit 0, 113.139 seconds, 4194 unchanged inputs. Normal guarded production command: exit 0, 154.846 seconds, all 4194 tracked inputs unchanged, clean main equal to origin/main, linked project verified. All 44 existing environment metadata entries unchanged; one production deployment. The existing homepage-recommendation fallback at build time remains in the log.
- Ten live HTTP cases passed on both .co entries: homepage and directory controls, all three article players, existing canonical redirect. Six final anonymous live Chromium configurations passed with 18 actual play/article/Back flows, no page/console/HTTP errors, no initial MP4 requests, and full-width uncropped player geometry. Mobile preview/player and desktop player screenshots inspected. Live cases were executed individually after the initial runner interruption.
- Short runtime-error observation returned 0 records. This window is not a long-term reliability guarantee.

## Counter-evidence and limits

The first build failed generated client-message selection. Exact root Ui keys corrected this without expanding the browser catalog. An initial source-test regex matched `<article>` as an anchor; only that assertion was corrected.

The first six browser configurations played all 18 films, but console assertions failed on localhost Clerk and rate responses. A separate diagnostic bound the two localhost 400s to Clerk. They are recorded explicitly, not hidden on production; the final paced run has no other errors.

Visual review also found a real mobile CSS cascade problem: the expanded player still inherited two columns. A causal full-width assertion failed on that build. The expanded rules now follow the responsive preview rules, and both the 76-layout matrix and final actual-browser checks pass. The earlier successful build is preserved separately and is not the final build claim.

The first live browser runner exited 143, cause not established. Partial screenshots/logs remain in `live-interrupted/`; they are not counted as a completed pass. All six cases were then completed individually without changing product code or deploying again.

Browser plugin unavailable; existing Playwright Chromium used. Physical iPhone/Safari, native playback and authenticated member submission remain separate. Geographic filtering is unchanged; discovery tests explicitly choose all countries/topics. The separate `/jobs` date hydration finding remains open. PostHog error-read access remains unavailable, no new tracking and the daily checking agent remains disabled.

Evidence: `/srv/cinegenius/handoffs/20261219-news-video-play/receipt.safe.json`. The preceding release receipt and its 91 bound files remain unchanged.
