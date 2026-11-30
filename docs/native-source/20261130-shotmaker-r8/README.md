# Native17 → Shotmaker SDKr8 source handoff

**Source-only checkpoint. Root's unsigned SDKr8 build PASSED with480 unchanged inputs (Exit0).** No release, signing, installation or physical acceptance is conferred by this package.

Base: preserved installed Native17 source, **465 files**. Target: immutable unsigned SDKr8 source, **480 files**, exactly matching Root's full SDKr8 input manifest. Delta: **54 modified +15 new,0 removed;411 unchanged**. All69 delta files are UTF-8 source/resources. `source-delta.patch` contains their exact changes; no unchanged binary/source tree, app product, logs, screenshots, device archives or photos are included.

`manifest.safe.json` lists base and target SHA256/byte count for every changed/new file. `base-native17-manifest.safe.json` and `target-sdk-r8-manifest.safe.json` bind the complete path/hash sets. Paths and symlink/case-collision checks cover both full trees. `verification.safe.json` records successful **in-memory reconstruction of every target hash from the real Native17 base**, with0 writes. This check runs no compiler, Git operation or network request.

The delta contains the actual combined candidate: independent Shotmaker documents/camera profiles/path/grouping/exports/protected local transfer history, related Floor duplication and entry wiring, additive native v2 original-transfer receipts, associated native UI/texts/resources, and the narrow camera-outline tint forwarding. Existing account/deletion fences and source preservation are retained. The manifest is authoritative for scope; server routes, SQL/flags and releases remain separate coordinated work. Team export requires the separately reviewed configuration and transfer server contracts; this source package does not activate them.

Validation checkpoints remain distinct:

- **UIr2 is bound to r6**, so its observed behavior does not certify this r8 source. Root's fresh UIr3 against r8 remains separate.
- **SDKr8** is the current target build and PASSED (Exit0) from21:36:22 to22:01:39UTC, with480 inputs unchanged. Its result SHA is `a3fb120e804064bcbfde3b06f642e1ceca421e13cf80876d13a8cfcaaa8d5537`; exact input manifest SHA is `18bed477761009f1d90f3cbe9aea7b7c648c5722d5c9cc28167343b8ad977df7`. Frozen target and current candidate were independently matched to all480 hashes. Prior r7/r6 and preparation-time pending checkpoints remain immutable history.
- The physical iPhone remains **Native17**. No new installation or physical camera/Teams/scan acceptance is claimed.

Read-only verification:

```sh
python3 verify-source-handoff.py --base /absolute/Native17/source --target /absolute/SDKr8/source --check-apply /absolute/Native17/source
```

For later authorized integration, first use an **isolated exact Native17 source copy**. `python3 verify-source-handoff.py --apply /absolute/isolated/source-copy` validates all465 base hashes and safe paths before writing only the69 delta files, then validates the complete480-file result. It explicitly refuses the two preserved frozen roots. It rejects a newer/diverged/mixed checkout: rebase conflicts must be resolved deliberately rather than replacing unrelated files. The apply mode is provided for review; it has not been run here. The read-only `--check-apply` already verified its reconstruction logic against every target byte/hash.

The patch does not bump the app version. Root owns final SDK/UI result binding, integration, signing and any separately authorized release or installation.

The SDK gate update changes only handoff metadata/readme. `source-delta.patch` remains SHA `bf41de8472209931062c0f99c3d8850b6ea8defb782d95a76c512a694c1de3cb`. Preparation-time pending README/manifest/receipt are preserved under `history-pending-sdk-r8/`; `sdk-r8-binding.safe.json` records the exact result/source linkage. UIr3 against r8 and any physical update remain separate and open.
