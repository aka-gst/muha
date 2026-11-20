#!/usr/bin/env bash
# Прогнать сторонний инструмент через capatrail, прежде чем его ставить/подключать.
# Использование: scripts/gate-new-tool.sh <git-url-или-локальный-путь> [--policy файл.json]
#
# Печатает манифест и вердикт check. Код возврата — как у `capatrail check`:
# 0 — прошёл политику по умолчанию, 2 — нашлись запрещённые/слишком опасные
# возможности, 1 — ошибка запуска. Ничего не ставит и не запускает само —
# только смотрит на код.
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Использование: $0 <git-url-или-путь> [--policy файл.json]" >&2
  exit 1
fi

TARGET="$1"; shift
POLICY_ARGS=("$@")

CLEANUP_DIR=""
cleanup() { if [ -n "$CLEANUP_DIR" ]; then rm -rf "$CLEANUP_DIR"; fi; }
trap cleanup EXIT

if [[ "$TARGET" =~ ^(https?://|git@) ]]; then
  CLEANUP_DIR="$(mktemp -d)"
  echo "Клонирую (--depth 1, только смотрю, не запускаю): $TARGET" >&2
  git clone --depth 1 -q "$TARGET" "$CLEANUP_DIR/repo"
  SCAN_PATH="$CLEANUP_DIR/repo"
else
  SCAN_PATH="$TARGET"
fi

echo "=== манифест возможностей ($SCAN_PATH) ===" >&2
capatrail scan "$SCAN_PATH" --format json --output /tmp/gate-manifest.json "${POLICY_ARGS[@]+"${POLICY_ARGS[@]}"}" || true
python3 -c "
import json
m = json.load(open('/tmp/gate-manifest.json'))
caps = m.get('capabilities', {})
if not caps:
    print('  возможностей не найдено')
for name, meta in sorted(caps.items()):
    print(f\"  {name}: {meta['max_severity']} ({meta['count']} совпадени{'е' if meta['count']==1 else 'й'})\")
"

echo >&2
echo "=== вердикт (политика по умолчанию: deny — секреты, чтение чувствительных файлов, persistence, небезопасная десериализация) ===" >&2
set +e
capatrail check "$SCAN_PATH" "${POLICY_ARGS[@]+"${POLICY_ARGS[@]}"}"
CODE=$?
set -e

if [ $CODE -eq 0 ]; then
  echo "ПРОШЁЛ — можно ставить/подключать." >&2
else
  echo "НЕ ПРОШЁЛ (код $CODE) — прежде чем ставить, посмотри манифест выше и реши руками, это ложное срабатывание или реальный риск." >&2
fi

exit $CODE
