# v39 Cleanup & Truth

- Launcher stops stale FlyBox servers on 4280/4281 before starting this build.
- Build badge is read from `/api/health`; no hard-coded `35.0` label remains.
- FlyBox right rail is compact by default; internals move behind `ПОДРОБНЕЕ`.
- Neon Lines no longer presents Q/evidence heuristics as a percent learned. It shows TRAINING/FROZEN and real Evaluation Arena counts.
- Legacy experimental modes are explicitly marked as unproven rather than reported as learned from counters alone.
- Project Brain hides Gateway/QA/report internals by default behind `ПОКАЗАТЬ ТЕХНИЧЕСКОЕ`.
- Existing v38 Evidence/Jev/Lava/Gateway/Evaluation infrastructure remains intact.

Verified in release workspace: `npm run test:release` PASS; live `/api/health` build=39.0.0-cleanup-truth, errors=0.
Gateway pytest was not run in this clean build environment because `allure` is not installed; this is not reported as PASS.
