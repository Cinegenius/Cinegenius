# Design QA · Newspaper News

final result: passed after live header correction

Source visual truth: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/news-zeitung-20261218/cinegenius-news-zeitung-collage.png` and its desktop/handy source captures.

Implementation: actual shared NewsStory, NewsMasthead, NewsOrganizations, HomeOrganizations and NewsDirectoryContent rendered with real catalogs and controlled public-image fixtures in Chromium at `http://127.0.0.1:4403/` and `/news`. Complete Next page wiring covered separately by component tests and production build. Shell header is intentionally simplified in this isolated harness; final live check covers actual global navigation.

## Evidence and comparison history

Desktop source 1440×1426, initial implementation 1440×2071; CSS viewport1440×1100, density1. `comparison-desktop-first.png` combines both at identical 0.5 scale. P2: two full sidebar cards forced too much empty space under lead. Corrected third card to compact image/text. Post-fix `comparison-desktop-second.png` combines the same source and the revised1440px implementation. Longer real headline and full country/type/search controls are intentional, not invented mock taxonomy or edited production headlines.

Mobile source390×1819 and implementation390px full capture, CSS viewport390×1500, density1. `mobile-first.png` exposed P2: wordmark dot wrapping alone. Corrected grid proportions and mobile type size; headline previews bounded to four lines. `comparison-handy-second.png` puts source and post-fix implementation together at1:1. Fully contained portrait, landscape and wide images, slimmer side headlines and visible two-column logos inspected. Whole image readable at this scale, including masthead, image boundaries, footer logos and control labels; these are the focused regions within the combined input.

Final actual captures: `browser/directory-de-1440.png`, `browser/directory-de-390.png`, `browser/home-de-1440.png`, `browser/home-de-390.png`, plus320px/tablet/Arabic/Russian. Viewed home separately after shared fixes; Arab RTL checked.44 configurations across19locales have no overflow and no broken/cropped image elements. The harness deliberately varies organization identities and missing-logo state; live organization links use their existing joined records.

## Required surfaces

- Typography: existing Playfair display face reused; red italic masthead, serif headlines, readable sans body. Mobile wordmark reduced to preserve long labels and date/action. No font/provider added. Long side headline clamp is intentional; article text remains intact.
- Layout: Slate paper, fine/double dividers, large lead and compact sidebar, stacked mobile lead, two side teasers, logo grid. Main directory preserves all24 current-page results and paging; homepage remains bounded to six. Search/type/paging intentionally add height compared with the conceptual collage.
- Colors: slate#293646, restrained red#ff7276, off-white#f4f1eb; tinted briefs and logo tiles retain selected direction.
- Images: actual existing public news assets, CSScontain on every preview/logo. No generated photo, fabricated poster, stretched/cropped source or image replacement. Rights and expandable source/credit details retained.
- Copy: real article titles/summaries, original publisher and city, real translated taxonomy/date/type/end status. Concept copy is not silently published. Existing19catalogs reused. Real country/topic controls replace mock tab labels.

## Function and limits

Country/topic selection, reset, empty search, narrowed search, filter dialog/Escape/focus, source detail, article/organization links and actual browser Back exercised. No console page error after final fresh navigation. Local target pages use fixtures; public live route check remains a separate release requirement. No authenticated, WebKit or physical device claim.

No outstanding P0/P1/P2 issue. Optional P3: newsroom-specific manual headline editing could further compact particularly long titles, but would change editorial content and is outside this visual release.

## Live header follow-up

P2 found after the first deployment: the full site's fixed mobile navigation overlapped the News masthead (heading y86, header bottom96 at390px). The original isolated shell did not model shared header clearance, and the eight initial live assertions did not cover top-of-page overlap. Product correction restores PageHeader's remaining4rem in the website paper margin only. The revised harness uses actual shared CSS, site-main and fixed-header height.10 configurations at320/390/820/1024/1440px, guest/member CSS states passed;4 mobile old-margin negative controls reproduce overlap. `header-followup/local-390.png` and `local-1440.png` visually checked. Full local follow-up build Exit0/126.074s,3814 unchanged inputs. Genuine live header verification remains required before closure.


Final live verification: runtime5d4948f0 / dpl_4tBt31DJ91NkpWz1JqzXPYFCh413.12 public Chromium configurations on both CO hosts passed, including six actual full-page header-clearance assertions at320/390/820/1024/1440px and Arabic390px.390px header bottom96, masthead top128, heading top150. Actual desktop,390px and320px screenshots viewed after publication; complete previews and no header overlap. `header-followup/production/organization-logos-mobile.png` shows six uncropped logos, legible names, two columns and resettable empty-news state.9 actual article/paging/publisher/filter/Back/page-error checks passed. The first article assertion ran during streaming; readiness fixed only in the test, initial failure retained. No remaining P0/P1/P2 in the reviewed scope. Native/authenticated/physical Safari/device validation remains outside this website-only release.
