# Registration terms · 12 December 2026

The existing registration page gains one required, initially unchecked terms checkbox, with the privacy-information link below it. Existing sign-in, email verification, profile setup, colors, spacing and authentication fields remain. The operator explicitly authorized this additional registration requirement and publication. No mandatory marketing or blanket privacy consent.

Actual AuthForm/React browser checks use the shared compiled CSS and all 17 existing catalogs at 320/1280 CSS px. Scope: keyboard selection, disabled submit, receipt failure/retry, preserved input, email-code step and reset. No screenshots or IDs are sent to analytics. Evidence is kept outside the repository at `/srv/cinegenius/handoffs/20261212-registration-terms/`; final outcomes and live limits are in the release report. Browser plugin absent; existing Playwright used. Real provider account creation, email delivery and physical/native device operation remain separate from controlled browser tests.

---

# Homepage discovery links · 12 December 2026

- Source visual truth: `/home/cinegenius/.codex/visualizations/2026/11/13/01a1d43f-7699-7452-b2f3-3691699f6613/home-discovery-20261212/v3-direktleiste/cinegenius-startseite-direktleiste.png` (approved V3).
- Actual browser evidence: `/srv/cinegenius/handoffs/20261212-home-discovery-links/checks/section-393.png`, `section-1200.png`; reference/render pairs `compare-393.png`, `compare-1200.png` in the same directory.
- Chromium viewports: 320 and 1024 CSS px in all 17 locales; German additionally 393, 768, 1200, 1440 and 1920 px; height 900, device scale 1.
- Reference density: 2×; downsampled to 393/1200 CSS px before comparison. Rendered component screenshots omit surrounding page gutters; comparison distinguishes the retained shared 16/32px gutters from the mock's 18/28px framing. Same resting state, same ten items and ordering. Full viewport screenshots and focused component captures checked together.

## Fidelity

- Typography: existing DM Sans body, Playfair Display heading. 14px mobile / 15px larger labels; 24/30px heading. Whole labels wrap rather than truncate, including the school title. At 320px long names can wrap; all ten links grow equally.
- Layout: two columns below 1024px, five above, equal rows, 56px minimum height, 10/12px gaps. Same compact pill form as reference. Shared website margins and existing section placement intentionally retained rather than reproducing presentation-board padding.
- Colors: original background and 72% overlay unchanged in product. Existing readable surface and border tokens; map category colors reused, school/organization purple after the requested legend alignment; unmapped apps neutral. Focus, hover and active states have visible contrast.
- Assets: unchanged repository photograph, original variable fonts and actual Lucide icons. No invented images or replacement assets.
- Copy: ten existing translated public destinations; Crew & Talente uses the established homepage label. No hard-coded product text or catalog changes.

## Interaction and scope

39 actual component/browser configurations passed: correct destination order and links, no overflow, minimum touch areas, equal heights, keyboard focus/Tab, school-link navigation and browser Back. No console or page errors. Browser plugin absent; existing Playwright Chromium used. The local harness renders the real server component, Next Link, original CSS/fonts, but uses simple destination pages. Full live route integration is checked after publication; no physical-device/native or authenticated acceptance is claimed.

## Findings / history

No actionable P0/P1/P2 visual issues. Before browser review, the hover token was corrected to the existing token. Existing homepage tests expected removed description text and six links; updated to the approved content and all 17 languages. The shared-menu design guard correctly identified a second direct model consumer; public destination lookup now lives in the existing navigation module, preserving the single site-wide menu. Original failing logs retained.

final result: passed

User steering after initial publication: match the map legend, including schools. The earlier selected mock remains the layout reference; the actual map legend supersedes its school/app accent colors. Follow-up local browser verification passed at 393/1200 CSS px: all nine mapped shortcut colors equal the shared map palette; schools equal organizations, apps use the existing neutral token. Both screenshots visually reviewed; layout, equal heights, focus and real link/back behavior preserved. Final production comparison passed in four actual anonymous Chromium configurations on both .co entry points at 393/1280px: nine colors directly equal the rendered legend; school navigation and Back passed. Production desktop screenshot reviewed. First mobile element capture overlapped fixed controls; an additional normal-scroll 393×900 capture with Genie dismissed via its own control shows all ten links unobstructed. No product changes for the capture. Final result remains passed.
