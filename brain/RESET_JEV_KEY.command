#!/bin/bash
set -e
ACCOUNT="${USER:-flybox}"
if [ "$(uname -s)" = "Darwin" ] && command -v security >/dev/null 2>&1; then
  security delete-generic-password -s "project-brain-typesafe-jev" -a "$ACCOUNT" >/dev/null 2>&1 || true
  security delete-generic-password -s "flybox-x-ai-gateway" -a "$ACCOUNT" >/dev/null 2>&1 || true
  echo "Jev keys удалены из macOS Keychain (direct + legacy)."
else
  echo "macOS Keychain недоступен. Удали TYPESAFE_API_KEY / AI_GATEWAY_API_KEY из .env вручную."
fi
read -r -p "Enter..." _
