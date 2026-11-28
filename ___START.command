#!/bin/bash
# Жми дважды — «Ты против мухи» (последняя версия из этой папки) откроется в браузере. Закрой это окно, чтобы выйти.
# Поднимает местный стенд, как на сайте: страница Мухи (4420), Тетколор (4421), облако игр с таблицей (8099).
# Неон Линии берутся из соседнего репо neon-lines (рабочее дерево поединка), Тетколор — из tetcolor-columns.
cd "$(dirname "$0")"
URL="http://127.0.0.1:4420/muha/"
zanyat(){ lsof -nP -tiTCP:"$1" -sTCP:LISTEN 2>/dev/null | head -1; }

# Уже запущено из этой же папки — просто открыть
if [ -n "$(zanyat 4420)" ] && curl -fsS --max-time 3 "$URL" 2>/dev/null | cmp -s - Game/web/index.html; then
  open "$URL"; echo "Муха уже запущена — открыл в браузере. Это окно можно закрыть."; exit 0
fi
for P in 4420 4421 8099; do
  if [ -n "$(zanyat $P)" ]; then
    echo "Порт $P занят другой программой: $(ps -o command= -p "$(zanyat $P)" | cut -c1-80)"
    echo "Закрой её и запусти ___START снова."; read -r -p "Нажми Enter, чтобы закрыть окно " _; exit 1
  fi
done

sh Game/tools/stend.sh > /tmp/muha-stend.log 2>&1 &
STEND=$!
gasit(){ for P in 4420 4421 8099; do PID=$(zanyat $P); [ -n "$PID" ] && kill "$PID" 2>/dev/null; done; kill "$STEND" 2>/dev/null; }
trap gasit EXIT
for _ in $(seq 1 60); do curl -fsS --max-time 2 "$URL" >/dev/null 2>&1 && break; sleep 0.5; done
if ! curl -fsS --max-time 2 "$URL" >/dev/null 2>&1; then
  echo "Стенд не поднялся — что случилось: /tmp/muha-stend.log"; tail -5 /tmp/muha-stend.log
  read -r -p "Нажми Enter, чтобы закрыть окно " _; exit 1
fi
open "$URL"
echo "Муха открыта: $URL"
echo "Закрой это окно, чтобы остановить."
wait "$STEND"
