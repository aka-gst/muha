# Архитектура

```text
     Foto3D / FlyBox / GitHub* / другие проекты
                   │ фактические события
                   ▼
   Project Brain · Node HTTP 127.0.0.1:4280
     ├─ Jev typed router (Vercel, ключ в Keychain)
     │    └─ local deterministic fallback / safe priority rules
     ├─ Local Agent Gateway (FastAPI 127.0.0.1:8642)
     │    ├─ Bearer authentication + allowlisted local models
     │    ├─ Ollama 127.0.0.1:11434
     │    ├─ MLX-LM 127.0.0.1:8080
     │    └─ evaluation/QA suite, streaming API (upstream unchanged)
     ├─ Local task review (read-only, evidence)
     ├─ Lava queue (approval, manual handoff, manual result)
     └─ Task board, project state, logs
```

* GitHub/Codex direct execution from the local Brain is roadmap, not implemented. External apps/actions are not executed from LLM output without explicit human approval. Brain requests non-streaming completions to local Gateway; streaming is available on Gateway's own `/v1/chat/completions` and `/demo`.

Security: no embedded secrets, loopback-only services, origin check for browser bridge calls, model allowlists validated by Gateway, only fixed local URLs, timeout, capped prompt length, no direct arbitrary shell/file tools from LLM output.
