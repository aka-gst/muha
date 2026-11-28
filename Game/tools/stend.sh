#!/bin/sh
# Местный стенд поединка на одном адресе, как на aka-gst.ru:
#   4420 — /muha/ (папка web этого репо), /lines/ (рабочее дерево neon-lines), /tetcolor/ → 4421, /oblako/ → 8099;
#   4421 — Тетколор (vinext start из рабочего дерева tetcolor-columns);
#   8099 — облако игр (PocketBase-проба: свежая база, суперпользователь до запуска, заглушка open — вкладок не откроет).
# Пути по умолчанию — рабочие деревья с веткой поединка; переопределяются LINES_DIR / TET_DIR / OBLAKO_DIR.
# Запуск: sh tools/stend.sh   (держит процессы, пока не убить)
set -eu
G=$HOME/dev/_games
O=${OBLAKO_DIR:-$HOME/dev/_services/igry-oblako/.claude/worktrees/muha/Game}
LINES_DIR=${LINES_DIR:-$G/neon-lines/.claude/worktrees/zerno/Game}
TET_DIR=${TET_DIR:-$G/tetcolor-columns/.claude/worktrees/stend-v3}
D=${STEND_DB:-$HOME/dev/trash/pb-stend-lider}
PB=$O/trash/pb-0.40.6-darwin_arm64/pocketbase
MUHA=$(cd "$(dirname "$0")/.." && pwd)
rm -rf "$D"; mkdir -p "$D/zaglushka"; cp -R "$O/pb_migrations" "$O/pb_hooks" "$D/"
printf '#!/bin/sh\necho "$*" >> %s/zaglushka/vyzovy.log\n' "$D" > "$D/zaglushka/open"; chmod 755 "$D/zaglushka/open"
SEKRETY="$D/sekrety" PB="$PB" PB_DIR="$D/pb_data" sh "$O/server/zavesti-uchetki.sh" --do-zapuska >/dev/null
env PATH="$D/zaglushka:$PATH" "$PB" serve --http 127.0.0.1:8099 --dir "$D/pb_data" --migrationsDir "$D/pb_migrations" --hooksDir "$D/pb_hooks" > "$D/serve.log" 2>&1 &
for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS http://127.0.0.1:8099/api/health >/dev/null 2>&1 && break; sleep 1; done
SEKRETY="$D/sekrety" URL=http://127.0.0.1:8099 PB="$PB" PB_DIR="$D/pb_data" sh "$O/server/zavesti-uchetki.sh" >/dev/null
(cd "$TET_DIR" && exec node_modules/.bin/vinext start -p 4421 -H 127.0.0.1) &
(cd "$MUHA" && OBLAKO_URL=http://127.0.0.1:8099 LINES_DIR="$LINES_DIR" TETCOLOR_URL=http://127.0.0.1:4421 PORT=4420 exec node tools/stend-poedinka.mjs) &
wait
