# Apps & Tools — 4/5 December 2026

Markus authorized both implementation and production publication: “du kannst es bauen”, then “bau es und stell es live”. This is the free initial app/software presentation catalog, not an affiliate-payment system. The approved homepage study has three desktop cards and a substantially smaller mobile horizontal rail. Existing cinematic backgrounds and five mobile navigation items remain.

## Product contract

- Public `/apps` and `/apps/[id]`; Mehr → Apps & Tools and homepage immediately after Jobs. Only approved current entries, country availability before pagination, twelve film-work categories, six platforms, country/language/pricing filters, search and newest/name sorting.
- `/apps/manage` accepts signed-in accounts without requiring a Crew profile. Free listing, optional logo and up to six screenshots, publisher/country, availability, languages, descriptions, pricing model and HTTPS destinations. Private recovery, visible persistent errors, account-bound requests and exact revision checks. Draft, submit, correction, approval, rejection and hide are distinct.
- `/services/apps` for main admins or explicitly assigned country `apps` rights. Read-only and decision rights remain separate. Pending apps appear in main admin attention; country workspaces link to their permitted review. No existing staff rights are expanded.
- Save edits returns a presentation to draft/review and removes its public availability. Store identity uniqueness covers pending/approved entries. Apple IDs and Android package IDs ignore storefront/tracking aliases. Web/desktop destinations retain meaningful URL parameters, removing known tracking parameters only. Approval is not a malware audit or a product endorsement.
- Optional media uses the existing private protected-media ledger and permission-aware images. Reviewer media has a separate private endpoint; all variants are excluded from shared image optimization. Current parent state and current attached media are checked on every request.
- Consent v4 adds aggregate App-page views and platform clicks, not downloads or purchases. Existing refusals stay refused; previously accepted consent needs renewal. No account/IP in aggregate rows, no forwarding these events to PostHog. Rate limiting uses a daily HMAC bucket. Counts retain thirty calendar days; the daily cleanup removes older rows. Store links open independently of measurement success. Website and desktop links are direct HTTPS external destinations, not tracked redirectors.
- No customer emails, payment integration, paid AI, catalog seed, native source change or device installation.

## Database and deletion

One migration: `20261204231021_apps_tools_catalog.sql`. Three private RLS tables, six new public RPC identities, a private renamed predecessor, two narrow existing reader/access changes and the account fingerprint inventory extension. Anonymous/authenticated direct access is denied; trusted server supplies the actor and admin status. The actor's existing erasure lock/block and current country rights apply to edits/reviews.

The full hosted rollback checks all 115 existing public tables for unchanged content, ACLs, column rights and policies, all unrelated functions/triggers, old FKs and runtime settings. The two new cascading FKs explain the purge fingerprint delta; the remainder is compared independently. Exact six new function bodies, preserved predecessor, narrow inserted reader branch and right allowlist, search paths and privileges are independently compared to source. Account/team pins and the explained purge pin move together, preserving active cleanup and disabled final closure. No request/policy/restore settings are changed to force readiness.

Deleted presentations leave a durable private asset retry record until Storage deletion and exact provider absence are confirmed. The daily authenticated `/api/cron/apps-cleanup` handles at most twenty orphan assets per run and then removes their ledger rows. IDs with orphan assets cannot be recreated during cleanup. The account worker retains ownership of its existing manifests and exact leases. No test account or real user content is deleted in production. A versioned outside-database restore operator preserves the existing identity/key and predecessor archives; syntax/source validation is not a hosted restore proof.

## Verification and remaining limits

Evidence directory: `/srv/cinegenius/handoffs/20261205-apps-tools` (private production responses remain outside Git).

- 117 related domain/API/consent/attention/draft/country/media tests, 81 navigation cases. Three additional cleanup cases cover missing authorization/preview/HEAD, unproven absence retaining retry state, and lost deletion acknowledgement with exact provider confirmation; the final API rerun is twelve cases and overlaps the earlier nine.
- Hosted behavioral contract: 39 assertions plus two direct database-role denials, all rolled back. Includes country rights, review/read distinction, stale revisions, identity conflicts, media authorization, edit unpublication, statistics and orphan retry semantics.
- 38 actual-component browser configurations: Chromium/WebKit at 320/393/1280 in German and 393 in the other sixteen locales. Original components, global CSS, rail CSS modules and built website fonts; synthetic API/auth routing is explicitly a local fixture. Error retention/retry, rights checkbox, review, consent and actual Back/filter restoration exercised. All 17 catalogs checked; no new literal exceptions. Design check 22 cases. New-file ESLint and full TypeScript check pass. All 39 changed TypeScript files retain exactly the admin page’s two existing errors and twelve warnings, independently checked on unchanged main; no new errors.
- Initial browser run lacked CSS-module loading and is not visual acceptance. The corrected run exposed an overly tall compact card; its subsequent layout is constrained and retested. Initial full build succeeded but two source/test inputs changed during that run; final immutable input-bound build is recorded separately.
- APP review found two concrete gaps in initial8524222a: same-account session replacement did not remount private management, and the separate native More-menu list lacked Apps. The follow-up keys private state by account/session and adds Apps to the existing native menu while preserving the five tabs and seven-action profile contract. 105 follow-up navigation/profile-contract cases pass; the 38 component configurations were rerun with changing sessions and fresh private reads. Independent before/after evidence is recorded separately.
- A local build console ended143 after complete Next output without writing its success receipt; that run is not counted as a successful process. Another run was deliberately stopped for the two APP findings. Final immutable build binding must match the follow-up source.
- Production migration, hosted build, aliases, live anonymous browser/HTTP results and exact final source are added below only after actual completion.
- Real signed-in provider submission/upload, two actual country-review accounts, physical iPhone/Android, VoiceOver and store installation/purchase confirmation remain separate. Browser fixture checks do not claim those results. Native 1.0(26) remains installed unchanged.

## Publication

Preparation only at this source commit. Publication is already authorized and in progress; no claim of live activation until the production receipt is completed.
