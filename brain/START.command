#!/bin/bash
set -uo pipefail
cd "$(dirname "$0")"
mkdir -p data logs logs/archive
STAMP=$(date +%Y%m%d-%H%M%S)
STARTUP_LOG="logs/startup.log"
if [ -s "$STARTUP_LOG" ]; then mv "$STARTUP_LOG" "logs/archive/startup-$STAMP.log" 2>/dev/null || true; fi
exec > >(tee -a "$STARTUP_LOG") 2>&1
echo "[$(date -Iseconds 2>/dev/null || date)] FlyBox v44 ONE FLYBRAIN · root=$PWD"
if ! command -v node >/dev/null 2>&1; then echo 'FATAL: нужен Node.js 20+'; exit 1; fi
node scripts/kill-old-servers.mjs || true
if ! node scripts/preflight.mjs; then echo 'FATAL: preflight failed'; exit 2; fi
echo 'Brain: ONE local FlyBrain; no MaleCNS, no solver policy, no external brain state.'
echo 'State: data/flybrain.json + browser IndexedDB flybox-v44-one-brain'
node scripts/server.mjs --open
