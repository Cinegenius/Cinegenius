# Service access recovery · 4 December 2026

Status: published after Markus's direct “ja live”. Runtime `80157220`, deployment
`dpl_4BsAkMGGbw6kcScqcHgvfnNYL24r`, READY on all four .co/.de aliases; checked
4 December 2026 at 17:39 Europe/Berlin. The narrow migration is applied.

## Observed failure

The operator saw “Du hast keinen Zugriff auf diesen Servicebereich” when opening
the managed offers. Production logs on runtime `a3d5b9de` recorded four
`service_command` failures with SQLSTATE `42501` between 17:08 and 17:13 Berlin
time. Offer-list requests immediately following three of them returned HTTP 200.
The client latched its global denied state and did not recover on later successful
background reads.

A read-only hosted reproduction used an isolated random actor identifier, never
an actual member: `service_command` overview returned 200, then 403/`forbidden`
while another transaction held that identifier's account advisory lock, then 200
again after release. No membership, account, listing or contact was changed. This
demonstrates the faulty classification in the actual production function; the
original four log records do not identify the concurrent writer or its account.
An earlier CLI-only invocation used a restricted read role and failed at the
function EXECUTE grant; it is not counted as a concurrency proof. The successful
reproduction used the existing private service-role PostgREST connection for
the overview read and a separate read-only transaction for the synthetic lock.

## Correction

`20261204161646_service_access_busy.sql` splits busy admission from an account
block in exactly three existing function bodies: `service_access`,
`service_command`, and `service_offer_command`. Busy admission raises
`55P03/service_busy`. Existing account-erasure checks, country checks, revocation
behaviour, owners, search paths and grants remain unchanged. The migration stops
if any expected guard no longer occurs exactly once; no table data is modified.

The API retries only known reads receiving that exact busy response, at most
three attempts with 100/200 ms delays. Every attempt runs the complete database
authorization again. Writes, real denials, unrelated database errors and network
exceptions are never automatically replayed. Prolonged contention stays a
localized 503 error instead of a false 403.

Both service screens have an explicit retry from the denied view. It remounts the
account-bound workspace and performs fresh reads; late results from the previous
workspace cannot populate it. A separate overview error prevents a successful
parallel offers-list response from erasing a failed overview and its retry button.
Existing private form recovery is retained, and all copy uses existing locale keys.

## Verification

- 74 targeted Node/PGlite cases passed, including existing offer access, country,
  ownership, private provider, media and deletion cases; exact three-body delta
  and function grant/security preservation; busy reads; blocked/unassigned users;
  anonymous access; bounded retries; revocation during retry; and no write replay.
- The isolated PGlite test injects a failed lock-acquisition boundary because it
  has no independent concurrent sessions. It is not claimed as a full concurrent
  PostgreSQL test. The original hosted contention reproduction is separate.
- Eight browser configurations passed: actual React service components, Chromium
  and WebKit, 320/1280 CSS px, both `/services` and `/services/offers`. Mocked API
  responses verify persistent 503 visibility, successful retry, persistent true
  denial, retry after recovery, account-switch clearing and no horizontal overflow.
  The first browser harness used an over-exact label selector; a second invocation
  lacked the existing WebKit environment wrapper. Both harness failures are
  retained; the final run uses the repository's browser wrapper and passes all eight.
- Targeted ESLint passed. Shared design checks and 17 catalog checks passed.
- Full Next/TypeScript build passed (exit 0); the log is bound in the private preparation receipt.

## Production verification

The first hosted rollback deliberately failed on operating readiness: the three
reviewed service function bodies participate in the account fingerprint, and the
team fingerprint includes that account fingerprint. A diagnostic rollback proved
that only these fingerprints and their readiness result changed; all table data,
relation/column/policy metadata and other function definitions remained identical.
The successor was then pinned to those exact three guard replacements and two
new review records. All earlier reviews, runtime settings, expiry, deletion policy,
purge/restore fingerprints, grants, owners and search paths remain unchanged.

The complete asserted rollback and atomic application match exactly. All existing
data and rights in 166 tables are preserved; only those two review records were
added. Independent readback matches all three full function definitions and their
metadata. Active cleanup remains ready; final account closure remains disabled.
An intermediate rollback harness needed explicit JSON operator parentheses; that
failed transaction and the initial readiness failure remain preserved in evidence.

The new isolated hosted contention probe confirms 200 before, `55P03/service_busy`
during the held synthetic actor lock, and 200 after release. Raw PostgREST reports
that SQLSTATE as HTTP 500; the application maps exhausted busy reads to localized
503, covered by the prepared API tests. The first timed probe arrived before the
lock was observed and is retained; the successful successor polls across its
actual lifetime. No real account was locked and no worker deletion was exercised.

The guarded clean-main release completed normally, including the hosted strict
Next/TypeScript build. All 2,577 tracked release inputs and 42 environment metadata
entries were unchanged. Fresh checks passed: 13 PostgREST cases, 14 anonymous live
HTTP cases and 16 live browser configurations in Chromium/WebKit at 393/1280px.
These verify service sign-in return paths, anonymous API denial, existing public
service labels/images and the still-private draft. The 23 managed offers remain
the exact previously transferred Support set. Security advisors have no new
findings. The first WebKit attempt lacked the test host's GIO TLS module; its
failure and eight successful Chromium cases are retained, and the eight WebKit
cases passed after supplying the established `GIO_EXTRA_MODULES` path.

Evidence: `/srv/cinegenius/handoffs/20261204-service-access-fix/production/receipt.safe.json`.
No real signed-in employee browser flow or physical device was used. No offer
transfer was repeated, staff rights added, customer message sent or native code
changed. The authenticated write flow remains a separate acceptance boundary.
