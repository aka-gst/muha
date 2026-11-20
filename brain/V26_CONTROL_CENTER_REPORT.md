# FlyBox X v26 — Control Center

## Главное

- AI_GATEWAY_API_KEY на macOS хранится в Keychain (`flybox-x-ai-gateway`) и не зависит от распакованной папки.
- Добавлен локальный Project Hub: FlyBox, Foto3D, Local Agent Gateway, Project Brain.
- Добавлен `/api/projects/event` для приёма статусов из других проектов.
- Добавлен `/api/projects/route`: Jev выбирает проект, следующее действие, priority и необходимость human review; без Jev есть deterministic fallback.
- Добавлен понятный Markdown-отчёт `/api/report/download` и компактная сводка в UI.
- Полная диагностика сохранена отдельно от человеческого отчёта.

## Идея

FlyBox теперь не только игровая лаборатория, а один модуль общего AI Control Center. Jev принимает bounded decisions, Project Hub хранит состояние проектов, а внешние action layers (например Lava Desktop) могут выполнять действия в реальных приложениях.
