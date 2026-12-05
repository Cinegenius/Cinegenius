# Native30: additive server companion proposal v1

Publication update: the reviewed server product is now live as `c5511ab5`; see [actual release evidence and limits](app-native30-server-release-20261205.md). The preparation/no-publication statements below record their earlier checkpoint, not the current server runtime. Native installation remains separate.

**Preparation contract only. No fresh live companion has been produced.** This is an operator evidence file for a later expressly requested release/install, not a new application API, feature flag, signed-in credential, or device authorization. Product candidate: `c81310a28af33cbacab67e04b0d9acf881d9abfb`. The [native preparation readback](app-native30-preparation-review-20261205.md) is separate.

The actual Native29 baseline companion is SHA-256 `cc790ff7737b44bbb41f08466ba84304932cb9ffed43c55d912972ec4514ffaa`; installer `63c38517e27db5cd5ae746f7bc3c1a2266938c28554a373911b2963207714e18`; launcher `2be8427554ceaa4b2f54e9c4305a1c98275a9d64c5cd395e51a0b286c3aae7f2`. They are historical originals. Their eight required feature booleans and 900-second freshness check stay mandatory. None proves the new validator or discovery route.

## Proposed additive field

Add exactly one new top-level field, `teamDocumentContentSupport`, to a future **actual** companion. The existing top-level runtime/deployment/health/source evidence is retained and refreshed honestly. The new nested object has exactly these keys:

```ts
{
  version: 1,
  status: "DEPLOYED_SOURCE_BOUND",
  verifiedAtUTC: string,
  runtimeCommit: string,
  deploymentId: string,
  applicationOrigin: "https://www.cinegenius.co",
  candidateCommit: "c81310a28af33cbacab67e04b0d9acf881d9abfb",
  validatorSHA256: string,
  sourceFilesSHA256: Record<string, string>,
  formats: [
    {kind: "floorplan", formatVersion: 1, features: string[]},
    {kind: "shotmaker", formatVersion: 1, features: string[]}
  ],
  evidence: {
    releaseReceiptSHA256: string,
    buildInputManifestSHA256: string,
    deploymentReadbackSHA256: string,
    routeBindingReceiptSHA256: string,
    featureExtractionReceiptSHA256: string
  },
  discoveryProbe: {
    method: "GET",
    pathname: "/api/work/team-files/documents/features",
    authentication: "anonymous",
    status: 401,
    privateNoStore: true,
    sameOrigin: true,
    servedFormatsObserved: false
  },
  coverage: {
    deployedSourceBinding: true,
    authenticatedDiscovery: false,
    authenticatedTwoAccountTransfer: false,
    physicalDevice: false
  }
}
```

The [machine-readable expectations](contracts/native30-server-companion-v1.expected.json) pin the seven complete content/discovery source files and both exact sorted feature arrays. They are an expected-input contract, **not** a sample successful companion. No runtime, deployment, timestamp or evidence hash is fabricated. The validator is exactly `0c8d72c7f9a3c021026f1aa5b7cf85fffe197ace15d109da31ceb85a86ca25a4`. Counts alone are insufficient: require the full 14 floorplan and 21 Shotmaker tags, including body/environment and the three rig/material/support tags. Missing, duplicate, additional, reordered or substituted entries fail this pinned v1 agreement. A later reviewed source change requires a deliberately updated agreement; it must not silently pass on count or feature-subset equality.

## Evidence required before writing a real companion

The future publication follows the existing clean-main/origin-main/project-identity/guarded release checks. Its runtime commit can differ from the candidate because integration and current main are separate; it must contain the exact seven pinned source bytes, and integration changes to the actual document/working commit and download paths require focused review. The fresh release receipt and full build input manifest must bind those inputs to the deployment actually submitted and completed. A local source checkout by itself is insufficient.

The five evidence hashes refer to retained, readable original files verified by the server operator before emitting the companion:

1. **Release receipt:** actual production runtime/deployment, guarded successful release, complete source/build-input binding and explicit publication status. Never reuse the unpublished candidate completion as a production receipt.
2. **Build input manifest:** actual released source inputs, including the seven pins and document/working pipeline imports, with pre/post build consistency. Local and hosted build evidence remain correctly labelled.
3. **Deployment readback:** fresh provider runtime/deployment/alias state and actual HTTPS reachability of the app's `.co` origin. Provider `READY` alone does not prove public reachability, especially for `.de`.
4. **Route binding receipt:** the reviewed source and completed build include discovery plus the original document commit/download and working-source validation paths; same deployment, same source manifest. Bind the real anonymous GET observation and headers, and fresh read-only evidence of the already existing Team/document/working gates and rights. No new gate or schema is required. Do not present locally compiled artifact hashes as remotely downloaded server-function bytes.
5. **Feature extraction receipt:** the actual released, pinned validator's `teamDocumentFeatureFormats()` gives the exact two arrays in this contract. Record input pins, extraction method and output. This is deployed-source evidence, not a claimed authenticated HTTP 200 response.

The anonymous 401 checks the existing proxy account boundary, not execution of the feature handler or successful private discovery. `sameOrigin` compares the exact request and response URL origins; no CORP response header was observed at that proxy boundary. Inner feature flags are independently read as non-secret configuration, not inferred from the anonymous 401. Version 1 therefore explicitly sets `servedFormatsObserved`, `authenticatedDiscovery`, `authenticatedTwoAccountTransfer` and `physicalDevice` to false. A later genuine authorized read or two-account transfer can have a separate acceptance record; do not relabel this preparation or loosen its schema. No synthetic account, stolen/copied session, production fixture upload or customer data is needed for the companion.

## Local verification and ordering

The future Mac pure verifier receives the full companion and separately reviewed expected runtime/deployment pins; it does not trust a runtime merely because parent and child repeat the same string. Require full lowercase 40-hex Git IDs, nonempty deployment ID equal to the reviewed pin, and lowercase 64-hex hashes. Parent `status` remains `ACTUAL_COMPANION_RUNTIME_VERIFIED`. Require all eight baseline booleans as actual booleans, not truthy values. Strictly validate the new field's keys, format-row keys, fixed strings, integers excluding booleans, evidence keys and exact source/feature pins.

Both parent and nested timestamps must be timezone-aware, no later than the verifier's current time, and at most 900 seconds old. Nested verification cannot be later than parent completion. All five evidence hashes must be pinned by the later server handoff; a merely well-formed self-declared hash is insufficient. Parent/child runtime and deployment must match the separately reviewed expected values. The installer repeats file-hash and freshness verification immediately before installation, as its existing core already does. Missing/expired/contradictory data stops the install and preserves its existing local preparation and user data.

There is **no circular hash dependency**. The server companion contains only server facts and its evidence references; it never includes a future Home/Saved receipt or its hash. After actual release evidence and a fresh direct Native30 user confirmation, the local human-ready record binds the companion, archive, separate archive review, preparation/readiness and final helper hashes plus stable direct human message IDs, time and scope. Any later readiness record must likewise avoid mutual whole-file hashes. A companion or peer message is not installation authorization.

Until those actual originals exist, installer/launcher templates retain their preparation-only stop, unset future pins and unagreed capability gate. The seven-folder preservation/comparison and ordinary-launch behavior remain native-owner work. The old launcher follows a successfully completed, bound installation receipt; no new unrequested post-install cloud workflow is introduced.

Offline rejection cases for the native owner's pure verifier: old companion without the field; wrong source hash; wrong or merely equal-count tags; duplicate/extra keys; parent/child/runtime-pin mismatch; unknown/future version; stale/future/naive times; `1` instead of booleans; missing evidence pins; changed origin; misleading authenticated/physical success; and a valid synthetic companion explicitly labelled only as a unit fixture. No such fixture may replace a real release or Home receipt.
