# v40 Skill Truth

## Why this release exists
The previous UI could make a strong built-in policy look like learned skill. v40 separates what the agent can already do from what FlyBox learned and from how much evidence exists.

## Skill Truth
- `НАВЫК СЕЙЧАС` = evidence-weighted observed task performance. It is not percent learned.
- `БАЗА` = frozen base policy result when measured.
- `LEARNED Δ` = frozen learned result minus frozen base result.
- `EVIDENCE` = amount of comparable frozen evaluation data.
- `ЧИСТЫЙ НОЛЬ` disables Q, task priors and MaleCNS contribution in the generic learner. Neon Lines additionally chooses a random legal board move instead of calling the rule heuristic.
- `СТЕРЕТЬ Q` resets learned state and invalidates previous learned-evaluation evidence for that mode while preserving baseline/zero evidence.

## Facts carried from the user's 2026-10-01 diagnostic
- Tetris (`brain`) had 0 FlyBox decisions/outcomes: built-in autopilot, not FlyBox learning.
- Minecraft (`classicube`) had 0 decisions/outcomes after the adapter's real-yaw self-test failed. v40 treats that specific failure as degraded rather than killing the whole controller loop, so forward/strafe/jump/break can be tested. Turning is still not claimed fixed without the heavy legacy source and a real Mac run.
- Flight (`surf`) had 11 outcomes / 1 success and strongly negative reward. v40 only calls gate/checkpoint/finish a success; mere motion is not success.
- Racing (`hexgl`) had 27 outcomes / 7 successes with negative reward. v40 only calls actual checkpoint progress a success and penalizes collision/shield loss.
- Robot (`hexapod`) retains the existing environment and is shown as a measurable current skill, not proof of learned gain.

## Project Brain UI
Default home is NOW / NEXT / SKILLS. Gateway, Jev fabric, QA ledger and detailed counters remain behind the technical toggle.

## Build truth
Application-facing telemetry uses `40.0.0-skill-truth`. Historical storage/schema names remain unchanged where changing them would break migration, but they are not presented as the running app build.

## Release checks
`npm run test:release` includes native Neon solver/benchmark, clean-zero policy checks, Skill Truth separation, Minecraft degraded-loop smoke, Flight/Racing reward truth, frozen evaluation, Jev/Lava/GitHub contracts, Gateway capability discovery, QA Observatory and server lifecycle smoke.
