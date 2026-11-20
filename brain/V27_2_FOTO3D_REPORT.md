# FlyBox / Project Brain v27.2 — Foto3D link

- Карточка Foto3D умеет выбрать папку через Finder.
- Путь сохраняется в `data/projects.json`.
- Кнопка «ЗАПУСТИТЬ» стартует `START.command` проекта и открывает `http://127.0.0.1:4230/`.
- Foto3D v2 автоматически отправляет generation-start / generation-complete / generation-failed в `/api/projects/event`.
- Project Brain показывает последний статус/summary Foto3D.
