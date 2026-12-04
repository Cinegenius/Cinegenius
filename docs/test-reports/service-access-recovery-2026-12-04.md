# Service access recovery · 4 December 2026

Status: prepared correction; not deployed and migration not applied persistently.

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

Evidence: `/srv/cinegenius/handoffs/20261204-service-access-fix/`.
No real signed-in browser account or physical device was used. The production
migration, guarded release and fresh live checks are still required before this
correction can be called live. No offer transfer is repeated and no staff rights
are added.
