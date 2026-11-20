# v44.1 · ONE FLYBRAIN UI Boot Hotfix

Build: `44.1.0-one-flybrain-ui-hotfix`

This release fixes the v44 browser boot regression where the compact Skill Truth UI removed the `#outcomes` element while `ui.js` still dereferenced it unconditionally. The first metrics callback could therefore throw `TypeError: Cannot set properties of null (setting 'textContent')` and stop the entire FlyBox UI.

Changes:
- all optional Skill Truth metric writes in `updateMetrics()` use null-safe DOM setters;
- explicit runtime regression calls `updateMetrics()` with the optional metrics DOM absent and requires no exception;
- main UI/cache-busting assets moved from stale `?v=43.0.0` to `?v=44.1.0`;
- active telemetry/logger application build markers are aligned with v44.1;
- ONE FlyBrain learning, restart persistence, ZERO-vs-LEARNED evaluation, AGO/EIE/CapaTrail, Jev/Lava/Gateway contracts remain unchanged and are re-tested.
