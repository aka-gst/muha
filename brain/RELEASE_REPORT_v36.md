# Release v36 · Jev feedback loop + Model Broker + Knowledge Vault

## Что углублено

- Decision Fabric: каждая project-route запись получает `decisionId`; задача хранит его, latency и shadow agreement с deterministic baseline.
- Decision metrics: abstain rate, baseline agreement, mean latency, resolved outcomes и downstream verified success по provider.
- Строгая семантика verification: `unverified` никогда не считается verified; manual close не становится доказанным успехом.
- Knowledge Vault: hash-chained память только verified-success и подтверждённых failures, с task/decision/executor/evidence provenance.
- Lava Action Envelope v2: schema version, SHA-256 action fingerprint, confirmation, timeout, expected result/evidence и transition history.
- Model Broker: читает exact-match committed Gateway benchmarks и добавляет runtime response/failure latency; не переносит качество между моделями/бекендами.
- Skill Registry: описывает capabilities/permissions/evidence/health текущих executor'ов и подаётся Jev как часть route context.

## Что проверено

- Native Neon Lines solver + deterministic SIM benchmark — PASS.
- JS syntax server/UI/bridge/model-broker/knowledge-vault/skill-registry — PASS.
- Изолированный live server smoke — PASS:
  - fallback route создаёт decisionId;
  - Lava envelope v2 получает 64-hex fingerprint;
  - completed не закрывает задачу;
  - verified закрывает задачу и создаёт Knowledge Vault fact;
  - failed создаёт failure feedback;
  - Jev metrics видят verified success и failure;
  - manual unverified close НЕ попадает в Knowledge Vault;
  - committed qwen3:8b benchmark profile читается Model Broker;
  - Skill Registry доступен по API.
- Gateway Python AST compile — выполняется отдельно при release packaging.

## Не выдаётся за проверенное

- Реальный Jev provider не вызывается без пользовательского ключа/верифицированного аккаунта.
- Реальный Lava Desktop API отсутствует в присланных исходниках; v36 проверяет action contract/lifecycle, а не внешнее выполнение.
- Runtime success Model Broker означает успешный ответ Gateway, а не корректность ответа модели.
- Neon Lines всё ещё требует пользовательского визуального запуска на Mac для проверки реального UI поведения.
