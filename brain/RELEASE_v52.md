# v52 Stability + Human Acceptance

Build: `52.0.0-stability-human-acceptance`

## What changed

- Center default view is reduced to the user-facing chain: **goal → executor → status → evidence**.
- The four Center cards are driven by the current real task fields; they do not fabricate completion.
- FlyBox default side panel is reduced to: **goal → what the Fly does now → real game result → learning proof**.
- Last result is rendered from the learner's actual history (`summary`, `reward`, `performance`) rather than decorative progress.
- Training-speed counters/controls and agent internals stay available under **ПОКАЗАТЬ ТЕХНИКУ**.
- Approvals / QA / capability controls are hidden from the ordinary default view and remain available in technical mode.
- Exactly one persistent **ДИАГНОСТИКА** action remains visible.
- Existing v51.1 boot-order regression and all earlier evidence/learning/core-platform gates remain mandatory.

## No architecture change

ONE FlyBrain remains the only default decision brain for the Fly. No solver, MaleCNS, autoplay or reference policy was added. AGO/EIE/CapaTrail/Jev/Lava/Gateway contracts are unchanged.

## Acceptance gate

`v52-human-acceptance-smoke.mjs` blocks releases that lose the four-state Center, four-state FlyBox, technical-mode hiding, single diagnostics action, or v52 build markers.
