# Jev + Lava + Project Brain v37 — real provider / execution / evidence

## Что изменено

### Jev provider
- Добавлен отдельный `jev-provider.mjs`.
- Основной direct-контракт использует TypeSafe System One `/v1/systemone` и канонические типы вопросов `choice`, `score`, `noul`.
- Legacy gateway сохранён только как явный fallback; преобразование `noul -> boolean` существует только на legacy-boundary.
- Добавлен `/api/jev/probe`; UI различает direct provider, gateway fallback и local fallback.
- Секрет не хранится в ZIP: direct TypeSafe key читается из macOS Keychain или environment.

### Gateway Model Broker
- В bundled Local Agent Gateway добавлен authenticated `GET /v1/capabilities`: модели/backends/default backend/features/constraints без token и upstream URL.
- Brain сначала читает этот capability registry и только при его отсутствии использует legacy env allowlist; отдельный smoke-тест проверяет, что stale env-модель отвергается после discovery.
- Если модель не выбрана вручную, Brain может выбрать профиль из Gateway по capability/backend.
- Выбор использует benchmark quality и runtime success/latency для точной пары model/backend.
- Явно выбранная модель продолжает работать без broker override.

### Lava Action Driver
- Добавлен optional `project-brain.lava-driver/1` bridge.
- Driver по умолчанию доступен только на loopback URL и требует отдельный token.
- Выполнение разрешено только после `approved`.
- `running`, `completed`, `failed`, `verified` нормализуются в Brain; `completed` без evidence не закрывает задачу.
- Если driver не настроен, остаётся прежний ручной lifecycle; UI показывает это явно.

### Codex / GitHub evidence
- Добавлен read-only GitHub verifier: commit, optional PR и GitHub check-runs.
- Verifier ничего не создаёт и не пишет в GitHub.
- Coding task автоматически получает `done/tool-verified` только при подтверждённом artifact и успешно завершённых найденных check-runs.
- В QA Observatory добавлена форма `repo + commit SHA + PR URL` для запуска проверки без Terminal.
- Evidence сохраняется отдельно и привязывается к `taskId`/`decisionId`.

## Проверки релиза

`npm run test:release` проверяет:
- синтаксис client/server/provider/driver/verifier;
- native Neon Lines solver и deterministic baseline benchmark;
- real-move/replay markers;
- direct TypeSafe provider contract и legacy boundary adapter;
- loopback-only Lava driver contract;
- read-only GitHub artifact/check verifier;
- v37 server lifecycle: decisionId → Lava verified/failed → Jev feedback → Knowledge Vault;
- UI-маркеры Model Broker, Lava driver и GitHub Evidence.

## Дополнительные фактические проверки Gateway

- `PYTHONPATH=src pytest --noconftest tests/test_gateway.py -q` → **20 passed**.
- `PYTHONPATH=src pytest --noconftest tests -q -m 'not e2e'` → **65 passed, 5 deselected**.
- `--noconftest` использован только потому, что системное окружение сборки не содержит `allure`; сами API/unit tests выполнены. Попытка `uv run` не засчитана как тест, поскольку offline-среда не смогла скачать отсутствующий `annotated-doc`.

## Что НЕ считается проверенным

- В релизное окружение не помещается и не был предоставлен реальный `TYPESAFE_API_KEY`, поэтому внешний TypeSafe API не помечается как live-tested; проверен контракт и обработка ответов.
- Реальный Lava Desktop/Action Driver endpoint и token не были предоставлены, поэтому driver проверен на локальном mock-контракте, а не на пользовательском Lava.
- GitHub verifier проверен контрактным mock-тестом и read-доступом к `aka-gst/local-agent-gateway`. Попытка создать отдельную ветку `project-brain-capabilities-v37` через подключённую GitHub integration фактически вернула **403 Resource not accessible by integration**, поэтому branch/commit/PR не заявляются как выполненные.
- Neon Lines по-прежнему не объявляется «обучившимся»: для этого нужны 50–100 реальных браузерных партий baseline vs learned policy.

## Неподвижный принцип

Jev выбирает. Executor исполняет. QA проверяет. Brain сохраняет только проверяемый результат. Наличие текста, копирования, commit URL или `completed` без evidence не является доказанным выполнением.
