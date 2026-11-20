# Release v35 · game-first + Jev evidence

## Исправлено

- Один пользовательский режим Neon Lines; legacy external Neon Lines скрыт.
- `neonResult` и debug HUD перенесены внутрь `frameWrap` как absolute overlay; stage снова имеет ровно 3 строки: status / game / footer.
- Debug свёрнут по умолчанию.
- Controller пишет explicit `game-adapter-act-return` и `game-adapter-evaluate-return`.
- Neon native adapter revision 35 сбрасывает несовместимый старый Q-state.
- Jev/fallback решения пишутся в Decision Ledger; route имеет confidence/abstain/constraints/evidence contract.
- Task fingerprint сохраняет значимые символы (`C++` не равен `C`).
- Lava lifecycle: proposed → approved → running/copied → completed → verified; только verified закрывает задачу.

## Проверено

- `npm run test:release` — PASS.
- Native Neon solver — PASS: 380 legal routes, known 50-point line, blocked path, five strategies.
- Benchmark determinism — PASS; SIM не пишет live-game evidence.
- HTTP health — build v35, server starts.
- Jev ledger — fallback decisions persisted and queryable.
- Dedupe — separate C and C++ tasks remain distinct.
- Lava smoke — proposed → approved → copied → completed → verified.
- Browser layout harness — 1512×771 viewport: stage 686 px, frame 606 px, grid rows `42px 606px 38px`; HUD/debug absolute.

## Не выдаётся за проверенное

- Headless Chromium navigation to localhost is blocked by this build environment (`ERR_BLOCKED_BY_ADMINISTRATOR`).
- Real Jev API is not tested without a configured user key/account.
- Real Lava Desktop API is not present in supplied sources.
- Full legacy FlyBox modes/MaleCNS are not bundled in the lean archive.
