#!/bin/bash
set -e
SERVICE="project-brain-typesafe-jev"
ACCOUNT="${USER:-flybox}"
echo "Project Brain — сохранить официальный TypeSafe Jev API key"
echo "Ключ не печатается и на macOS хранится в Keychain."
read -r -s -p "TYPESAFE_API_KEY: " KEY
echo
if [ -z "${KEY:-}" ]; then echo "Пустой ключ — ничего не изменено."; read -r -p "Enter..." _; exit 0; fi
if [ "$(uname -s 2>/dev/null || true)" = "Darwin" ] && command -v security >/dev/null 2>&1; then
  security add-generic-password -U -s "$SERVICE" -a "$ACCOUNT" -w "$KEY" >/dev/null
  echo "Готово: официальный Jev key сохранён в macOS Keychain."
else
  python3 - "$KEY" <<'PYKEY'
from pathlib import Path
import sys
p=Path('.env')
rows=[]
if p.exists(): rows=[x for x in p.read_text(encoding='utf-8').splitlines() if not x.startswith('TYPESAFE_API_KEY=')]
rows.append('TYPESAFE_API_KEY='+sys.argv[1])
p.write_text('\n'.join(rows)+'\n',encoding='utf-8')
PYKEY
  chmod 600 .env 2>/dev/null || true
  echo "Готово: ключ сохранён локально в .env."
fi
unset KEY
read -r -p "Enter..." _
