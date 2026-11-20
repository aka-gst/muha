# Project Brain / Project Hub API v27

Local server: `http://127.0.0.1:4220` (actual port is written to `data/runtime-v24.json`).

## Throw any task into the brain

`POST /api/brain/inbox`

```json
{"text":"Foto3D export GLB fails after background removal"}
```

The stored task contains project, action, executor, priority, risk, humanReview, safeToAutoRun and bucket.

## Backlog

- `GET /api/brain/tasks`
- `POST /api/brain/task-status` with `{ "id": "...", "status": "done" }`

## Lava handoff queue

- `GET /api/lava/queue`
- `POST /api/lava/ack`

The queue is deliberately a handoff contract rather than a guessed Lava developer API. Every Lava item requires approval.

## Register another local project

Double-click `REGISTER_PROJECT.command`, or:

`POST /api/projects/register`

```json
{"id":"uno-game","name":"UNO Game","path":"/Users/me/dev/uno","description":"multiplayer card game"}
```

## Report project events

`POST /api/projects/event`

```json
{"project":"foto3d","type":"build","status":"active","summary":"photo→GLB works","metrics":{"seconds":12.3}}
```

## Raw routing only

`POST /api/projects/route`
