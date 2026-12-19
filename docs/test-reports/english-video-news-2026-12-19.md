# Own English video news and homepage publishing entry — 19 December 2026

Status: published as runtime `dd9ddea7760ec15bbad93cfff1d7bdab6e9243a1`, deployment `dpl_CPVEPJDHvHhrzGMmRodYS8jVbed8`, READY on 19 December 2026 at 13:17:00.852 UTC. Both .co entries checked; .de is provider metadata only.

The homepage places **News veröffentlichen** immediately beside the red News wordmark. The existing `/organization-dashboard` entry handles sign-in, publisher setup, private drafts and moderation. Existing member permissions and moderation remain unchanged. The label is present in all 19 current catalogs; from 320 CSS px the button stays beside the heading, with wrapped text and a minimum 44 px target.

Three explicitly requested CineGenius English introduction films use native video controls only in their own approved news entries under the existing CineGenius Redaktion publisher. No autoplay or initial video preloading; direct file links remain available. This is a finite editorial binding, not a general member-video upload facility. Ordinary approved articles retain their existing gallery. No database migration, provider configuration, native installation, customer email or daily-agent activation.

| Entry | Final video SHA-256 | Duration |
| --- | --- | --- |
| `3af449b7-8c0c-5625-b5cf-82414704f96b` | `27d74b932ce16bf9784d8429aa6c97b40a02b5cbf0c2513d370bf2883af74b9e` | 27 s |
| `eaa21d8b-2cfb-5a07-9b1e-3f5e8ea2bc0a` | `1f56edca5f2769e6a4dec1d951050c5a141d1c88143992c788e0f331726ffca4` | 20 s |
| `cfa12df1-2533-5345-9943-1975e6d5285e` | `e60f252190957013164759cd7574ed4cb734ccdfa61299fec0130181aa6ed318` | 34 s |

The overview is the final credited V3 only. Earlier V1/V2 and intermediate V3 are excluded. Original MP4s are deliberately public static branded assets; hiding their article does not revoke an already published static URL. Cover uploads use the existing protected editorial upload, source binding and version-checked save/moderation routes. Uploaded JPEGs are normalized to WebP by the established upload guard, so verification compares the actual normalized original hash and provider hash, not the input JPEG hash. Private music source MP3s and handoff evidence are not shipped.

Music: Locations uses **Close Up — Michael Ramir C.**, [Mixkit corporate music](https://mixkit.co/free-stock-music/corporate-music/). Marketplace and Discover use **Cat Walk — Arulo**, [Mixkit technology music](https://mixkit.co/free-stock-music/tag/technology/). The handoff includes the dated [Mixkit music license](https://mixkit.co/license/#musicFree) and hashes binding each film to its source recording. These tracks are integrated into films; no standalone redistribution.

Discover's archival portrait is **Harald Krichel / WikiPortraits**, [Wim Wenders at the 2026 Berlin International Film Festival-60630.jpg](https://commons.wikimedia.org/wiki/File:Wim_Wenders_at_the_2026_Berlin_International_Film_Festival-60630.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). WebP conversion, resizing, blurred/darkened duplicate background and graphic/text layout are disclosed. Photo-derived material retains that license. Visible film/cover credits plus clickable article credits and credited discovery-cover metadata are retained. Profile logos are directory examples, not endorsements or partners.

## Local checks and limits

- Seven actual article/player render cases include the three exact own entries, wrong publisher, unknown entry, missing approved reader result and prototype-key rejection.
- Six Chromium configurations at 320/393/1280 px with original H264/AAC files verify no initial MP4 request, actual native play-control click, decoded 1080×1920 frames, duration, seeking, inline controls and no horizontal overflow/page errors. The Locations track is AAC 96 kHz; other tracks are 48 kHz. No transcoding performed here.
- 39 homepage component configurations: 19 languages at 320/1280 px, plus controlled failed discovery. Actual HomeOrganizations/NewsMasthead/CSS, focus, minimum target, geometric adjacency, navigation target and overflow checks. Discovery data and authentication are controlled; not a real member submission test.
- 27 adjacent news-directory/readership/gallery tests passed. Homepage regressions additionally run with the repository's alias loader. The old photo test expected `fill` although the baseline source uses explicit natural dimensions; baseline failure is retained and only that fixture is updated. The new link also retains the shared `min-h-11` class.
- Localization: 19 catalogs / 14,144 keys, no new untranslated source literals. Targeted ESLint passed. Shared design checks passed, including 22 existing layout cases.
- First video click probes hit the wrong native-control coordinates and timed out; subsequent actual play-button tests passed. The preview initially lacked an explicit UTF-8 header, corrected only in the harness. First cover readback compared omitted optional gallery keys with the API's empty-string defaults; corrected the expected normalized document without rewriting the stored row or duplicating entries.
- Two preliminary builds were intentionally stopped before completion: first for the shared-class/fixture review correction, then for a genuine static-video proxy gap found in route review. A causal proxy case first reproduced the guest sign-in requirement. The exact three MP4 paths are now public; publisher tools, unknown MP4s and suffix/path lookalikes remain protected. Final full build and proxy regression results are recorded separately.

Evidence: `/srv/cinegenius/handoffs/20261219-english-video-news/`. Browser plugin unavailable; existing Playwright used. Real customer login, physical Safari/iPhone, native app playback and a general member video-upload flow are not claimed. The separately recorded `/jobs` date hydration finding remains open and is outside this patch.

## Publication and final readback

Final complete local Next/TypeScript build exited 0 after 233.790 seconds; all 4,191 inputs unchanged. All 47 proxy and 26 homepage regression cases passed after the recorded corrections. Clean `main == origin/main` and linked project identity verified. The normal guarded production command completed with exit 0 after 146.612 seconds, including the full hosted Next/TypeScript build. All 4,191 release inputs and 44 existing environment metadata entries remained unchanged. One production deployment only. Existing homepage recommendation fallback during static generation retained in the build log.

Three protected covers and private drafts were prepared through the existing editorial API. Anonymous cover requests returned 404 before publication. After READY and anonymous access to the three exact MP4 paths, each draft was submitted and published through the version-checked editorial moderation API. Fresh approved/editorial readback and exact normalized cover bytes confirmed; no duplicate or unrelated row changes.

- [Your space. Their next scene.](https://www.cinegenius.co/news/cinegenius-redaktion/3af449b7-8c0c-5625-b5cf-82414704f96b)
- [Find what your next production needs.](https://www.cinegenius.co/news/cinegenius-redaktion/eaa21d8b-2cfb-5a07-9b1e-3f5e8ea2bc0a)
- [Discover. Learn. Share.](https://www.cinegenius.co/news/cinegenius-redaktion/cfa12df1-2533-5345-9943-1975e6d5285e)

29 live HTTP cases passed: both .co entries, homepage button, protected sign-in return, all three approved article pages, normalized public posters, byte-range responses, full original MP4 hashes, and discoverability of all three articles in the unfiltered news directory. Current geographic filters retain their existing behavior; no global homepage pinning introduced.

Eight final anonymous Chromium configurations passed with no page or console errors: four homepage cases at 393/1280 px on both .co entries, including actual publishing-button click and browser Back; three videos at 393 px plus Discover at 1280 px, actual native play click, decoded 1080×1920 frames, duration/seeking, no preload requests, no horizontal overflow and clickable source/license credits. Homepage and Discover mobile screenshots visually inspected. This does not constitute an actual signed-in member submission or physical Safari/iPhone test.

Early live harness failures are retained separately: the apex host already redirects to canonical www; the original assertion incorrectly required the requested host. A transient hidden streaming copy also caused an overly broad strict locator to fail. The final harness awaits page load and the actual consent choice, addresses the single visible control and checks the canonical destination. Only the harness changed; no second deployment. The short server-error window returned zero records, which is not a long-term reliability guarantee. PostHog error-read access remains unavailable; no new collection or daily-agent activation.

Final bound receipt: `/srv/cinegenius/handoffs/20261219-english-video-news/receipt.safe.json`.
