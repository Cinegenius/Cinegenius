# Offline project-collaboration release compiler

This tool **writes SQL files only**. It has no database connection, network client, deployment command or external restore-pin writer. Generated files are prepared candidates; their manifest explicitly says `executionAuthorized: false`. Human release authorization and independent review remain separate requirements.

The immutable migration is `20261210142248_workspace_project_collaboration_context.sql`, SHA-256 `62983a36b549484bff8bf8da4a05fe1b2d73a2725113135e442c4e09422e6d58`. `operator.mjs` also pins the three independently prepared contract/definition/addition artifacts in `/srv/cinegenius/handoffs/20261210-platform-unification/database/release-plan-guc-v2`. It rejects changed bytes, unverified bundles, stale reviews, unsupported catalogs and incomplete bindings. It does not generate or approve its own production review.

## Prepared workflow

After the separate human release decision, the authorized operator must obtain a fresh catalog and its raw SHA-256 through the existing project-bound read-only connection. Example placeholders below are **not executable release values**:

```sh
node scripts/project-collaboration-release/operator.mjs capture \
  --catalog CATALOG_JSON --catalog-sha256 REVIEWED_RAW_SHA256 \
  --environment production --project-ref wfxnoysluvnwarwuyfhn \
  --out NEW_PRIVATE_CAPTURE_SQL
```

This only writes a read-only, repeatable-read transaction containing one combined snapshot SELECT. Run that SQL separately through the authorized connection, retain the returned `baseline` object as exact JSON bytes, and have it independently reviewed. A missing privilege or fingerprint is a stop, not permission to weaken the checks. All saved production snapshots/reviews/SQL are private operator artifacts, never public test fixtures.

The exact review fields are `format: "cg-project-release-review-v1"`, `environment`, `projectRef`, `sourceCommit`, `baselineSHA256`, `baselineCatalogStableJSONSHA256`, `migrationSHA256`, `reviewedAt`, `expiresAt`, `reviewer`, and `checks`. The seven checks are `oldCatalog`, `identities`, `controls`, `dataScope`, `defaultACL`, `candidateDelta`, `migrationHistory`, all explicitly true following actual review. `baselineSHA256` binds the raw baseline bytes; supply the separate review's raw SHA-256 independently. Review and execution expire within one hour of the baseline and before the unchanged active-runtime expiry. A hash alone proves neither correctness nor approval.

```sh
node scripts/project-collaboration-release/operator.mjs generate \
  --baseline PRIVATE_BASELINE_JSON --review PRIVATE_REVIEW_JSON \
  --review-sha256 INDEPENDENT_REVIEW_RAW_SHA256 \
  --bundle /srv/cinegenius/handoffs/20261210-platform-unification/database/release-plan-guc-v2 \
  --repo REVIEWED_REPOSITORY --out-dir NEW_PRIVATE_OUTPUT_DIRECTORY
```

The new directory contains `rehearsal.sql`, `apply.sql`, and `manifest.safe.json`; existing paths are never overwritten. Directory mode is 0700 and files 0600. The two SQL files have byte-identical prefixes and differ only in their final `ROLLBACK`/`COMMIT`. Review both before executing either. After the authorized rehearsal, a fresh read must prove the entire prior state restored before the unchanged apply file is considered.

## Transaction contract

The transaction locks all included existing data/control tables, and an existing migration registry, **before** comparing its snapshot to the approved baseline. It uses repeatable read, an advisory lock, fixed search path, and bounded lock/statement/idle timeouts. It compares complete selected-schema definitions, ACLs, owners, policies, rules, constraints, indexes and triggers, plus global default ACLs, all roles and role memberships. Every old object identity must survive; duplicate or omitted identities fail. Exactly the reviewed 13 function-body changes, 11 new functions and four tables with their exact dependents are allowed. Anonymous/authenticated access remains denied. Customer/system rows are compared by per-table counts and sorted full-row hashes; contents are not printed.

Hosted rehearsal exposed three provider-owned, select-only references: `storage.buckets_vectors`, `storage.migrations`, and `storage.vector_indexes`. Only these fixed names use `ACCESS SHARE`, with their `supabase_storage_admin` ownership, ACLs, relation kind and RLS settings checked against the captured privilege evidence (`f480be5b64edb4a83c04797f59b7f2b7b12572d889fed6da6f443c44a1c9c62e`). All other 186 relations retain `SHARE ROW EXCLUSIVE`; every relation remains in the same global acquisition order and in all metadata, identity and data comparisons. Unknown select-only relations do not receive a fallback. No grants, roles or ownership are changed. The three weaker locks do not freeze provider-originated concurrent DML globally. Repeatable-read comparisons still detect any change made by this migration transaction to their captured rows. The failed original probe's separate readback matched all prior metadata, identities, controls and all 178 table digests exactly.

Only after semantic, identity, data, runtime and permission assertions pass are Account/Team review fingerprints and the single purge fingerprint updated in the same transaction. Old reviews remain; policy, runtime settings, closure state, deadlines and Shot pins stay unchanged. The final snapshot rechecks all invariants. A failure even after pin or registry writes rolls back the entire transaction. A receipt row emitted before COMMIT is not itself proof of successful commit: retain the actual process result and fresh post-transaction read.

Migration history is explicitly bound. If `supabase_migrations.schema_migrations` is absent in the reviewed baseline, it must stay absent; no registry is invented. If present, only the supported ordinary three-column schema (`version text`, `statements text[]`, `name text`), version primary key and optional NOT NULL constraints are accepted, with no custom triggers/rules. All old row hashes remain, and the transaction registers exactly version `20261210142248`, name `workspace_project_collaboration_context`, and a one-element `statements` array containing the exact original migration bytes. Unknown schemas or an already registered target stop generation. No bulk migration push or unrelated history repair is provided.

## PostgreSQL catalog versions

The original sealed additions were produced by PostgreSQL 18.6. The hosted baseline is PostgreSQL 17.6, which represents column `NOT NULL` requirements in `pg_attribute` without the additional `pg_constraint` rows introduced in PostgreSQL 18. The compiler now accepts only explicitly recognized 17.x/18.x version strings, still binds the entire exact version context at execution, and fails closed for unknown versions. It preserves the original sealed artifacts and migration bytes.

For PostgreSQL 17 only, exactly the 16 new redundant `NOT NULL` constraint records are excluded from the expected additions and the constraint identity delta is 20 rather than 36. Each omitted record must match exactly one of the 16 required new columns by schema/table/name; every column's `notNull: true` remains in the complete catalog comparison. All other additions, old metadata, identity rules, function hashes, locks, data digests, ACLs and runtime checks remain unchanged. No actual after-migration value is used to construct expectations.

An isolated, integrity-verified PGlite 0.4.6 runtime reports actual PostgreSQL 17.5. Running the immutable migration there produced all 14 catalog groups: four tables, 18 columns, 11 new functions, 13 changed function bodies, 10 indexes, five noninternal triggers and 20 constraints. The only representation difference from the original additions is those 16 constraint rows; complete rollback restored the original catalog. This is a local major-version compatibility check, not a claim of exact hosted 17.6 or provider equivalence. Shared dependencies remain unchanged. Regression suites also exercise both versions, missing required-column rules, removed CHECK constraints and the actual rejection of the old PG18-only expectation on PG17.

## Hash meanings

The independent review still binds the complete raw catalog, including every `pg_get_functiondef` string. Only the catalog expectations embedded in the execution SQL replace each function's `definition` field with `definitionSHA256`: SHA-256 of the exact UTF-8 function text. PostgreSQL applies `encode(sha256(convert_to(definition,'UTF8')),'hex')` to the freshly read raw catalog before comparison. Function identity, owner, ACL, security mode, configuration and all other catalog groups remain fully represented. Both implementations reject already compact function rows; expectation hashes are never hashed again. This is not a hash of JavaScript JSON or PostgreSQL jsonb serialization. The final catalog receipt remains a hash of the full raw PostgreSQL catalog as described below.

The full expected after-catalog is reconstructed inside the transaction from the bound baseline constants, the 13 sealed function-body digests and the exact sealed additions with reviewed creation ACLs. It never uses an actual after-migration value as an expectation. This removes the second large catalog literal while retaining the same complete JSON comparison. A local PostgreSQL regression compares every reconstructed group and field with the literal produced by the frozen `cf1db5d7` predecessor.

`baselineCatalogStableJSONSHA256` is the **before-migration** catalog hash using the exported JS `semanticSHA`: omit `exportedAt`, normalize null groups to empty arrays, recursively sort object keys, sort each top-level group's rows by stable JSON, then SHA-256 UTF-8 JSON bytes.

`finalCatalogPostgresJSONBSHA256` is the **after-migration and pin/registry binding** catalog hash using PostgreSQL `pg_temp.cg_norm(value->'catalog')::text`, then SHA-256 UTF-8 bytes. PostgreSQL jsonb text has its own key order/spacing. These fields intentionally differ in both phase and serialization; **never compare them for equality**. The transaction's authoritative before/after checks use full normalized JSON equality, not cross-serializer hash equality. Raw baseline, review, migration and SQL hashes separately bind exact artifact bytes.

## Local verification and limits

The two `operator*.test.mjs` suites use PGlite, actual reconstructed migration bodies and clearly synthetic runtime approvals/data. Set `CG_OPERATOR_BUNDLE` to the immutable bundle and optionally `CG_OPERATOR_EVIDENCE_DIR` to a new private evidence directory, then run:

```sh
node --test --test-concurrency=1 \
  scripts/project-collaboration-release/operator.test.mjs \
  scripts/project-collaboration-release/operator-registry.test.mjs
```

Cases exercise complete rollback and apply, exact CLI output, absent/present registry, stale or forged inputs, ACL/owner/function configuration/role/default-ACL/rule drift, drop/recreate OID drift, customer rows, runtime/deletion rules and failure after pins/history writes. They are local database proofs, not hosted, browser, signed-in or iPhone checks.

The bound 24-case run passed with unchanged inputs (Exit 0, 72.605 seconds). Independent review then found that permissive `Date.parse` accepted RFC date comments containing the SQL dollar delimiter. The narrow correction requires timezone-aware ISO for all four input timestamps. Two subsequent pure JS cases passed (Exit 0, 4.600 seconds): reject that format through the actual generator and regenerate both already proven SQL pairs byte-for-byte. Set `CG_OPERATOR_VERIFIED_OUTPUT` to that prior run's evidence directory and run `node --test scripts/project-collaboration-release/operator-timestamps.test.mjs` to repeat this binding check. The prior SQL run and the final code follow-up are deliberately reported separately; no hosted exploit or hosted execution is claimed.

The later production transport attempt rejected the 4,371,613-byte JSON request with HTTP 413. The compact successor passed all 30 local PostgreSQL operator cases (Exit 0, 76.443 seconds), then both timestamp/pair-binding cases (Exit 0, 3.305 seconds). The six additions cover every function's digest and untouched metadata, Unicode/escape/CRLF byte parity, rejection of double hashing, the frozen predecessor's complete expectation model, and non-target body drift before/after migration. A separate local PostgreSQL evaluation of the actual captured catalog confirmed all 364 original function digests and every field of the 375-function, 14-group expected catalog against the original frozen SQL literal. It did not execute any migration. The resulting request is 1,687,151 bytes (SQL 1,519,535 bytes); a subsequent strictly read-only literal-size probe returned HTTP 201 for a larger 1,687,447-byte request, without executing the embedded SQL. Full raw captures and the rejected attempt remain private operator evidence, not repository fixtures. The model regression requires the original frozen predecessor under the preserved sibling `release-plan/operator/frozen-cf1db5d7/sources` directory.

The included schemas are explicit in `snapshot.mjs`; this is not a cluster-wide backup or a claim about other services. Hosted private fingerprints/current OIDs, actual payload acceptance, locks/hash-scan cost and complete hosted metadata parity remain unverified until the separately authorized fresh rehearsal. Unexpected drift or timeout stops execution. Restore-operator file replacement remains a separate, fail-closed step after verified database commit; no backup/provider completion or restore permission is enabled here. See `docs/workspace-project-release-plan-20261210.md` for release and recovery boundaries.

The provider-lock successor passed 34 actual local PostgreSQL cases (Exit 0, 79.749 seconds), including a select-only actor that reproduces the original strong-lock denial and succeeds with the three read locks. Unknown provider tables retain a strong lock and fail for that actor; wrong owner/ACL/RLS stops compilation. An own-transaction provider-row mutation still fails the unchanged full data guard and rolls back. Both timestamp/pair-binding cases passed (Exit 0, 2.838 seconds). On the same actual R4 baseline/review, both SQL files are byte-identical to the prior operator after removing only their initial LOCK lines: all 189 relations appear once in the original order, three read locks and 186 strong locks. The new HTTP JSON is 1,687,379 bytes, below the already accepted read-only probe size. No successful hosted rehearsal, COMMIT or external Restore-pin replacement is claimed for this successor.

The PostgreSQL-version successor passed 38/38 real PostgreSQL 17.5 cases (Exit 0, 89.738 seconds), including actual failure of the frozen PG18-only predecessor and successful complete rollback, then the corrected rehearsal/apply. PostgreSQL 18.6 passed 37 cases with the one PG17-only counterexample explicitly skipped (Exit 0, 96.123 seconds). Two initial PG18 setup failures exposed the PGlite version-label suffix; those logs remain preserved. The final parser was checked against the full actual 17.5, hosted 17.6 and 18.6 version strings. After the parser correction, both proven PG17 SQL pairs regenerated byte-for-byte, with both timestamp cases passing (Exit 0, 2.818 seconds).

On the same captured R4 baseline and independent review, comparison with the frozen `78704bdb` operator proves that only the 16 candidate constraint representations and the two 36-to-20 count checks differ in executable SQL. Every other SQL byte, all 16 required-column attributes, all three provider read locks and all 186 strong locks remain unchanged. The resulting JSON request is 1,683,926 bytes, below the previously accepted 1,687,447-byte read-only transport probe. These stale R4-generated comparison artifacts are not authorized for execution. Fresh production capture/review and hosted rehearsal remain required.


## Explicit context restoration successor

The R5 hosted rehearsal on PostgreSQL 17.6 stopped with 42501: permission denied to set parameter "cg.workspace_project". The hosted postgres role is not a superuser and has no SET privilege on that custom parameter. A separate complete readback proved the original catalog, identities, controls, all 178 data-table digests, history, fingerprints and readiness exactly restored. No successful rehearsal or COMMIT is claimed for R5.

The new CLI-created migration 20261210142248_workspace_project_collaboration_context.sql replaces only the unpublished original migration; the original bytes remain in Git and frozen evidence. Exactly six new gateways drop function-level custom GUC configuration. They capture the previous context, clear it on entry, route all 18 original return paths through an explicit restore epilogue, and restore then rethrow on exceptions. Missing/empty context is normalized to semantic empty. All 13 legacy target body strings, other five new functions, authorization/session/role checks, grants and security modes remain identical.

Merely removing the function SET clause was insufficient: the isolated counterexample still exposed the inner value after return within the same SELECT; the next statement showed the prior value. That probe does not establish a transaction-wide or pooled-connection leak. No parameter privilege or role change is added.

Actual local PG17 and PG18 non-superuser DDL probes reproduce denial of the original CREATE FUNCTION even after initializing the placeholder; the successor succeeds and complete rollback restores the catalog. The synthetic actor inherits existing ownership authority but has neither superuser status nor parameter SET privilege. Its new-object owner name differs from hosted postgres; separate canonical postgres-owner models bind the complete expected metadata on both versions. Only six new function definitions/configs differ from the prior sealed contract. All 14 catalog groups and all 13 legacy body strings were compared.

Nine real PG17 context tests cover 48 old/new paired configurations across all six gateways, successful/error/nested calls, empty/nonempty prior context, and repeated calls in an explicit transaction. Results and SQLSTATEs match, and the prior context is restored. Synthetic delegates exercise exceptional/nested context changes; 33 separate actual project/file/source/migration cases cover the real authorization and storage paths. These are database tests, not browser, signed-in, native or hosted acceptance. Evidence is under database/production/guc-boundary/; the v2 bundle is separately pinned and originals are preserved.


The final context successor passed 38/38 operator cases on actual PostgreSQL 17.5 (82.295 seconds) and 37 cases on PostgreSQL 18.6 with one explicit PG17-only skip (90.997 seconds), with no failures. The separate timestamp/pair checks regenerated both already tested SQL pairs exactly on each version; targeted ESLint and whitespace checks passed. Full local rollback/apply proofs still include metadata, identities, every table digest, policy, runtime, registry and atomic internal pins. No new broad browser or Next build was run for this SQL-only correction; WEB retains the unchanged application build and will use the normal complete hosted build on publication.
