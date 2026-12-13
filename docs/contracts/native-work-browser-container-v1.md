# Native browser workspace container v1 — agreed implementation contract

Presentation/session handshake only. Server ACL, pilot access, memberships, native local tools and existing team container remain independent.

ENTRY: exact configured HTTPS origin, path /work, query values from the closed existing workspace router only. Create a separate WKWebView with the existing authorized main webview websiteDataStore. Do not set old workspace capability or __cgNativeWorkTeamContainer. Native Work keeps Meins/Teams/Tools and adds a Cloud-project/moodboard entry.

GLOBAL: window.__cgNativeWorkBrowserContainer, Object.freeze, main frame atDocumentStart. Keys exactly: version:1, accountId:string, nonce:lowercaseUUID, documentEpoch:lowercaseUUID, leaseId:lowercaseUUID, sequence:positiveSafeInteger, requestId:lowercaseUUID. Initial sequence=1; fresh document = new nonce/documentEpoch, initial requestId and lease. Value itself grants no rights. Script handler: cinegeniusWorkBrowserContainer.

COMMON ENVELOPE: version, accountId, nonce, documentEpoch, leaseId, sequence, requestId. Native UUIDs lowercase canonical; version/sequence reject Boolean/coercion. Every standard WEB response adds exactly action. The explicit openExternal request adds exactly action and path (9 fields); all five standard responses retain 8 fields. Native accepts only its own WKWebView, main frame, current same origin /work document, exact immutable account/nonce/epoch, CURRENT lease+sequence and the actual pending requestId for that action. Unknown/missing fields or stale response ignored. No arbitrary URLs, files, accounts or JS commands in this protocol.

WEB -> NATIVE actions: ready, resumeFailed, cover, leaveGranted, leaveStayed. All only the seven envelope keys + action. Initial ready echoes initial requestId. Resume ready/resumeFailed echoes requested resume requestId. Leave responses echo leave requestId. cover can use current readiness requestId; native handles it only under the current full binding, immediately covers and revokes its lease. It confers no navigation permission.

NATIVE -> WEB custom events (detail common envelope):
* cinegenius:work-browser-cover. Native synchronously hides view, cancels downloads/pending decisions, increments sequence and rotates lease+requestId first. Then dispatches this new envelope if the document is still attached. WEB accepts strictly increasing sequence with same nonce/epoch/account and covers/invalidate pending work. No reply required.
* cinegenius:work-browser-resume-request. Only after fresh native context authorization + matching current session/sourceURL. Again strictly newer sequence/new lease/requestId. WEB accepts monotonically newer sequence under same nonce/epoch/account, retains document/drafts and covers while revalidating. All asynchronous checks carry this captured binding and discard stale completions. No document reload for ordinary foregrounding.
* cinegenius:work-browser-leave-request. Current ready lease/sequence, newly generated requestId. WEB must match binding exactly and use useFormNavigation().leave(action,{withinSurface:true,onStay}). Completion emits leaveGranted; onStay or already-busy false emits leaveStayed. A pending Save must actually finish before grant. Native changes no route/host, deletes no data and dismisses nothing before its exact matching grant. One decision at a time; bounded timeout surfaces retry/stay and never grants.

READY means the currently authenticated Clerk account/session equals accountId AND the existing workspace browser access check AND actual fresh complete current index reload (on home) or selected project/files/library plus registered Sources/Members/other authorization readers/receipts have completed for the current selection. Initial and resume use same real flow. No ready after api.access alone. Normal index resume already has downstream uncover logic; test it instead of direct unguarded uncover.

cover/resumeFailed never erase drafts or reload automatically. The native view stays covered; Retry gets fresh native auth + a fresh sequence/lease and asks the same retained document to revalidate. Native timeout cannot extend on repeated notifications. After a late ready/leave from a previous document/account/generation/lease the view remains covered and no navigation occurs.

PRESENTATION: AppChrome recognizes only validated global + actual native handler on exact /work, marker data-native-work-browser-container=v1, hides duplicate site chrome (not workspace tools/content). New reader does NOT receive old native workspace capability. Ordinary browser /work and team container unchanged. WEB may subscribe to capability-present event cinegenius:work-browser-container-ready (native dispatch atDocumentEnd); capability is installed atDocumentStart.

DOWNLOADS: existing inline AV stays in WKWebView under WEB authorization and blob lifecycle. Native TeamFile/CGWORK contracts untouched. Normal WEB HTML/SVG/CSV exports use WKDownload, including blob NSURLResponse (not necessarily HTTP). Scope to attached ready reader and exact origin blob/user initiated pending download; private bounded local file, no redirects, no credential URL/external streams. Separate narrow implementation and tests. No new privateMediaOpen capability or claim of native team AV support.

VERSION/PUBLISH: WEB enables only when this new optional presentation binding exists; preserve all ordinary browser behavior. WEB and Native exact constants/tests must agree before releasing app. No DB/flags/user changes.

## Explicit browser departures (v1, before first release)

WEB -> Native `openExternal`: exactly version/accountId/nonce/documentEpoch/leaseId/sequence/requestId/action/path. RequestId is a fresh lowercase UUID from the explicit user click, not the ready requestId. Current ready document/lease/sequence required. Native captures one allowed destination and starts its existing leave-request with a fresh requestId. WEB has not started a guard yet. Only the matching leaveGranted for that current native pending action permits opening the fixed configured CineGenius origin + path through UIApplication. A cover, newer lease, changed document/account or timeout invalidates the pending destination. No route mutation or dismissal of the retained Work reader occurs.

Allowed path grammar (exact spelling/order; lower-case UUID):
- `/profile/{segment}`: canonical encodeURIComponent of 1–200 Unicode letters/numbers/underscore/hyphen only. Encoded slash, dot, percent, space and control characters rejected.
- `/(locations|props|vehicles)/{uuid}` with optional exact `?preview=true`.
- `/dashboard`, `/dashboard?tab=listings`, `/dashboard?tab=listings&editListing={uuid}`.
- `/inserat` with optional exact `?group=drehorte` or `?group=marktplatz`.
- `/work/teams` with optional `?team={uuid}`, optionally followed by `&view=files` or `&view=members`.
- `/datenschutz` only, for the actually present cookie/privacy link.
No other query keys, duplicate keys, fragments, credentials, absolute URL, API/auth/admin paths, blobs, schemes or redirect parameters. Total path <=2048 characters. Executable parity examples: `native-work-browser-path-vectors.json`.

WEB captures same-origin outgoing anchors at window capture phase before both Next routing and document-level draft protection. Downloads and within-/work navigation retain their existing paths. Source/editor links display an external icon and translated browser label. The native leave handler announces the existing top-layer navigation event once, then uses FormDraftProvider once; it restores the original dialog after Stay or completion because the native reader remains mounted.

User-entered foreign HTTPS moodboard links retain ordinary target=_blank anchors with noopener/noreferrer. They do NOT enter the path-only bridge. Native accepts only its own actual main-frame .linkActivated navigation with current source/security origin and clean HTTPS without userinfo, cancels the WK navigation/new-window, then uses the same single leave/guard sequence before UIApplication.open. No iframe, custom scheme or download is promoted into that flow. Native URL observation remains a fail-closed scope-loss fallback.
