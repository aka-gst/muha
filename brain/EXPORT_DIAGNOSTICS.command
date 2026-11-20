#!/bin/bash
set -u
cd "$(dirname "$0")"
mkdir -p logs/exports
STAMP=$(date +%Y%m%d-%H%M%S)
TMP="logs/exports/.flybox-diag-$STAMP"
OUT="logs/exports/flybox-diagnostics-$STAMP.zip"
mkdir -p "$TMP"
{
  echo "generated=$(date -Iseconds 2>/dev/null || date)"
  echo "pwd=$PWD"
  echo "uname=$(uname -a 2>/dev/null || true)"
  echo "node=$(node -v 2>/dev/null || echo missing)"
  echo "npm=$(npm -v 2>/dev/null || echo missing)"
  echo "shell=$SHELL"
} > "$TMP/system.txt"
cp package.json "$TMP/" 2>/dev/null || true
cp logs/startup.log "$TMP/" 2>/dev/null || true
cp logs/preflight.json "$TMP/" 2>/dev/null || true
cp logs/flybox-v24.3-session.ndjson "$TMP/" 2>/dev/null || true
cp data/flybrain.json "$TMP/" 2>/dev/null || true
cp data/runtime-v24.json "$TMP/" 2>/dev/null || true
node scripts/trace-report.mjs > "$TMP/trace-report.json" 2> "$TMP/trace-report.err" || true
node scripts/preflight.mjs > "$TMP/preflight.txt" 2>&1 || true
if [ -f data/runtime-v24.json ] && command -v curl >/dev/null 2>&1; then
  PORT=$(node -e "try{console.log(require('./data/runtime-v24.json').port||'')}catch(e){}" 2>/dev/null || true)
  if [ -n "$PORT" ]; then
    curl -fsS --max-time 4 "http://127.0.0.1:$PORT/api/diagnostics" > "$TMP/server-diagnostics.json" 2> "$TMP/server-diagnostics.err" || true
    curl -fsS --max-time 4 "http://127.0.0.1:$PORT/api/health" > "$TMP/server-health.json" 2> "$TMP/server-health.err" || true
  fi
fi
if command -v zip >/dev/null 2>&1; then
  (cd "$TMP" && zip -qr "$OLDPWD/$OUT" .)
  rm -rf "$TMP"
  echo "Diagnostics: $PWD/$OUT"
  command -v open >/dev/null 2>&1 && open "$(dirname "$OUT")" >/dev/null 2>&1 || true
else
  OUT="logs/exports/flybox-diagnostics-$STAMP.tar.gz"
  tar -czf "$OUT" -C "$TMP" . && rm -rf "$TMP"
  echo "Diagnostics: $PWD/$OUT"
fi
