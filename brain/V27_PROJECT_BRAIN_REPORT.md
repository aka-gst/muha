# FlyBox X v27 — Project Brain Control Center

## Что добавлено

- Центральный Project Brain inbox прямо в UI.
- Jev routing: project / action / executor / priority / risk / human review / safe-to-auto-run.
- Persistent backlog NOW / NEXT / LATER / PARKED.
- Lava handoff queue с обязательным approval для внешних действий.
- Регистрация внешних проектов через `REGISTER_PROJECT.command` или `POST /api/projects/register`.
- START.command больше не спрашивает API key. На macOS ключ сохраняется один раз через `SET_JEV_KEY.command` в Keychain.
- Project Brain, FlyBox, Foto3D и Local Agent Gateway живут в одном реестре и отчёте.

## Lava

Публичная продуктовая документация Lava Desktop описывает API+DOM доступ и approval flow, но не даёт подтверждённого внешнего developer endpoint для запуска действий из FlyBox. Поэтому v27 не выдумывает несуществующий API: она создаёт локальную очередь handoff brief, который копируется в Lava Desktop.

## API

- `POST /api/brain/inbox`
- `GET /api/brain/tasks`
- `POST /api/brain/task-status`
- `GET /api/lava/queue`
- `POST /api/lava/ack`
- `POST /api/projects/register`
- существующие `/api/projects/event`, `/api/projects/route`, `/api/report/*` сохранены.
