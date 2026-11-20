#!/bin/bash
# Один запуск: двойной клик. Нужен Node.js 20+. Ключи, Python и Ollama не нужны.
cd "$(dirname "$0")" || exit 1
ROOT="$(pwd)"
if ! command -v node >/dev/null 2>&1; then
  echo
  echo "Не нашёл Node.js. Поставь его (бесплатно): https://nodejs.org/ — версию LTS, потом запусти этот файл снова."
  read -n 1 -s -r -p "Нажми любую клавишу, чтобы закрыть…"; echo
  exit 2
fi
if [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  echo
  echo "Node.js старый ($(node -v)), нужен 20 или новее: https://nodejs.org/"
  read -n 1 -s -r -p "Нажми любую клавишу, чтобы закрыть…"; echo
  exit 2
fi
xattr -dr com.apple.quarantine "$ROOT" 2>/dev/null || true
mkdir -p "$ROOT/brain/data" "$ROOT/brain/logs"
export FLYBOX_USER_DATA="$ROOT/brain/data/user"
echo "Муха запускается. Браузер откроется сам. Остановить — закрой это окно."
cd "$ROOT/brain" || exit 1
node scripts/server.mjs --open
echo
read -n 1 -s -r -p "Сервер остановился. Нажми любую клавишу…"; echo
