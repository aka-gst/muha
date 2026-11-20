# Project Brain v29 — Project Pages

## Добавлено
- отдельный экран проекта внутри Project Brain;
- `/api/projects/:id/detail`;
- `/api/projects/:id/next-action`;
- задачи проекта, лента событий, runtime-state и артефакты;
- Jev/local project-level next action;
- Foto3D history API и сохранение job snapshots между перезапусками.

## Foto3D
Project Brain читает `Foto3D /api/history`, показывает последние генерации и прямые ссылки на GLB/STL/OBJ/preview/report.

## Безопасность
Jev не запускает внешние действия сам: next-action — рекомендация уровня проекта. Реальные действия продолжают идти через существующие executor/approval правила.
