# Portable inner feature order — R4 correction

This corrects exactly the inner-Floor ordering paragraph in `portable-photometry-r3/wire-contract-r3.md`. The R3 tooling, executed originals, manifest and contract file remain unchanged as historical evidence. The prior statement that a server must not require constructor inner order was incorrect for portable files. **Do not loosen the existing server order rule.**

`SavedFloorPlan.validate` alone compares a duplicate-free content-derived feature set; a raw local typed SavedFloor can therefore retain another declared order. This is not the full portable acceptance path.

`TeamWorkDocumentCodec.decode` reconstructs `portableFloor(floor)` with the native SavedFloor constructor and compares the canonical JSON objects with `sameObject`. Array order is significant. Therefore a portable cgplan **and every snapshot in every cgshot base, including unused bases, must use the exact native constructor inner requiredFeatures order**. The outer feature array and the library feature array remain lexically sorted as separately required. Standalone rig's single optional feature remains exact.

Native constructor order (include only applicable keys):

1. floorplan-sketch-openings-v1
2. floorplan-light-environment-v1
3. lighting-photometry-v1
4. floor-catalog-v2
5. cable-color-v1
6. outdoor-geometry-v1
7. film-equipment-v1
8. camera-sensor-v1
9. film-production-planning-v1
10. film-stunt-planning-v1
11. shot-lists-v1
12. rooms-v1
13. unscaled-room-group-v1
14. solar-world-anchor-v1

All other current R3 photometry configuration, wildcard sourceWatts, independent inputWatts, exact profile hash and derived capability requirements remain unchanged. Expected discovery16/23 remains conditional on no other capability changes.

Four deliberately reordered candidates are prepared from the actual executed R3 native fixtures: one typed-local SavedFloor control expected accepted, plus portable cgplan, unused-base cgshot and combined-base cgshot expected rejected. Only the decoded inner feature-array order changes; key ordering/whitespace may differ because these are mutations, **not claims of newly native-exported valid originals**. `candidates.safe.json` binds each actual source original, mutation and expectation.

`Probe.swift` imports the actual current Core reader. It has not been compiled or run by this agent. Root can compile it against the same actual R6 module/object, run it from the existing staged-resource execution directory (or stage the same exact bundle), and hash-bind the resulting observations. No product change, compiler, device, network or R3 artifact rewrite was performed here.
