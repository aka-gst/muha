# Jev + Lava + Project Brain v38 — Evaluation Arena / QA Observatory

## Цель

v38 не добавляет очередной декоративный экран. Релиз закрывает два пробела доказательности: контролируемое сравнение реальной Neon Lines policy и единый QA snapshot по Jev/Gateway/Lava/Brain/FlyBox.

## Neon Lines · Real Evaluation Arena

В нативном Neon Lines доступны три режима:

- `AUTO · ОБУЧЕНИЕ` — обычная работа, Q обновляется только по реальным игровым outcomes;
- `BASELINE · RULES · FROZEN` — фиксированная rule strategy, Q не обновляется;
- `LEARNED · FROZEN` — текущая learned/controller policy исполняется без Q updates.

Каждая завершённая браузерная партия хранит `evaluationMode`, `policyVersion`, `serverSession`, real score/lines/turns/invalid moves. SIM benchmark не попадает в Evaluation Arena.

Доказательство улучшения не выдаётся до выполнения всех условий:

1. минимум 50 real baseline episodes;
2. минимум 50 real learned episodes;
3. обе группы представлены минимум в двух server sessions (проверка после перезапуска);
4. learned выше baseline по mean и median score;
5. mean lines не ниже baseline;
6. invalid moves/game не хуже baseline.

Если условия не выполнены, статус остаётся `insufficient`, `needs-restart-replication` или `not-supported`.

## QA Observatory

`/api/qa/observatory` собирает один factual snapshot:

- Jev decision metrics;
- Local Agent Gateway + Model Broker;
- Lava driver + очередь lifecycle;
- Knowledge Vault integrity;
- QA Evidence Ledger;
- Skill Registry;
- Neon live evidence + Evaluation Arena;
- GitHub evidence verifier status.

Observatory не превращает `configured` в `verified`. Blockers делятся на critical/warning/info. Кнопка `СНИМОК QA` сохраняет SHA-256 snapshot в `qa-observatory.ndjson`.

## Trace integrity

В frozen evaluation контроллер журналирует `learn-skipped` с `reason=evaluation-frozen`. Для trace-integrity это является осознанной стадией learning gate, а не missing-stage ошибкой.

## Проверки

- native Neon legal-move solver;
- deterministic SIM benchmark;
- Evaluation Arena synthetic 50+50 / two-restart gate;
- controller frozen-evaluation smoke (outcomes/Q remain unchanged);
- QA Observatory blocker + snapshot smoke;
- full v38 live server smoke;
- v37 TypeSafe/Lava/GitHub contracts retained;
- Gateway capability discovery retained.

Реальные 50+50 browser episodes не подделываются в release-smoke. Они должны быть накоплены пользовательским приложением.
