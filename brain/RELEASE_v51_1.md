# v51.1 UI Boot Hotfix

Build: `51.1.0-ui-boot-hotfix`

## Fixed

- Fixed a startup TDZ crash: `consumeProofOutcome()` could read `proofRun` before its `let` initialization when `/api/modes` produced an early warning log.
- Boot-critical proof state is now initialized before any top-level `addLog()` can fire.
- Added `v51_1-proof-boot-order-smoke.mjs` so this exact regression cannot return silently.
- Cache-busting/app build markers updated to 51.1.0.

## Scope

No learning policy, FlyBrain weights, AGO/EIE/CapaTrail semantics, or game rules were changed. This is a startup-stability hotfix on top of v51 Human UI.
