# Jev + Lava + Project Brain v44

Primary change: FlyBox now has one local learning engine (`flybrain-dqn-local/1`) and starts from a clean brain namespace. Old MaleCNS/Q/solver brain state is not imported.

Core Platform from v43 remains: AGO task graphs/events, CapaTrail capability policy, EIE evidence/verdict memory, Jev routing, Lava lifecycle and Gateway broker.

Validation in the build environment:
- ONE FlyBrain learn/reset/persistence smoke: PASS
- real HTTP server restart persistence: PASS
- Neon legal-rules-only test: PASS
- owned Tetris/Flight action tests: PASS
- ZERO vs LEARNED evaluation test: PASS
- AGO upstream: 116 passed
- EIE upstream: 44 passed
- CapaTrail upstream: 62 passed
- Workbench tests: 6/6 passed
- Jev/Lava/GitHub contracts: PASS
- Gateway capability discovery: PASS
- Gateway Python AST: PASS

Gateway pytest is not claimed in this environment because `allure` is not installed.

Real visual gameplay on the user's Mac remains the final evidence for individual legacy environments such as ClassiCube/Doom/Rhythm.
