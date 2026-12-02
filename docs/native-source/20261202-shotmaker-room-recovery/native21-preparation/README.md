# Native21 · Shotmaker room choice and compact local Dispo

Prepared from installed Native20. This is an installable development test candidate, not a TestFlight/App Store upload. Native20 and its archive are preserved.

The new Shotmaker liveness gate uses the existing current UIKit Workspace host/window/scene capability instead of the inappropriate background SwiftUI scene default in a UIKit-owned presentation. Account, scope, generation, floor/source, deletion-fence and archive revision checks remain unchanged. Five consumers are updated in three Swift files; no new root observer or scene state cache. Explicit work has busy feedback; background autosave does not globally disable typing or dragging.

The fourth Swift change simplifies local Dispo review: choose own entry, inspect source-derived times/places, then confirm. Optional editing stays available under the existing editing action; original evidence remains available. Device timezone is never silently inferred: a clearly labelled explicit tap sets it and records a manual change. Missing values still require correction. The parser, provenance models, validators, store and Today confirmation boundary are unchanged.

481 frozen source inputs; four functional plus two build-number deltas against Native20, 475 unchanged. Full optimized signed iPhone SDK archive and separate read-only signature/profile/leaf-certificate/source/package check passed. The latter is Root's adaptation of the existing independent verifier, not a fresh second-agent execution.

Actual-component UIKit Shotmaker testing observed room choice, first shot, A placement, continued description entry across the autosave interval, B in the same shot and separate placement. Close/reopen and drag remain unobserved because the test-window control failed with cgWindowNotFound. A clean sample of the own test process showed its normal event loop; that is not a persistence or UI success proof. Compact Dispo GUI acceptance and physical-device acceptance remain separate open checks until supplementary evidence explicitly records them.

Installer and ordinary-launch helpers are prepared but blocked by preparation-only.safe.json and the absence of fresh build21 human-ready. Any later authorized update uses a fresh seven-folder backup and strict before-first-agent-launch byte comparison, with no reset or uninstall. The earlier Native20 Home confirmation is not reused. No device queries or installation have been performed for Native21.

No Web/DB/flag/provider/TestFlight/Store operation. Existing build caches reused; no source, archive, tests or release data removed.
