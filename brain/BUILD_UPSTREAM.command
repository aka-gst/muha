#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
echo "=== FlyBox X v24 · build upstream projects ==="
if ! command -v npm >/dev/null 2>&1; then echo "npm/Node.js не найден"; exit 1; fi
SRC="third_party/vibez.surf"
if [ ! -d "$SRC" ]; then echo "vibez.surf sources missing"; exit 1; fi
cd "$SRC"
if [ ! -d node_modules ]; then npm install --no-audit --no-fund; fi
npm run build
cd ../..
cp games/surf/song.mp3 /tmp/flybox-song.mp3 2>/dev/null || true
find games/surf -mindepth 1 -maxdepth 1 ! -name song.mp3 -exec rm -rf {} +
cp -R third_party/vibez.surf/dist/. games/surf/
cp third_party/vibez.surf/public/flybox-song.mp3 games/surf/flybox-song.mp3
# Install FlyBox total telemetry before the built upstream bundle executes.
python3 - <<'PY2'
p='games/surf/index.html'
s=open(p,encoding='utf-8').read()
tag='<script src="/core/game-telemetry.js?v=24.3.0" data-mode="surf"></script>'
if tag not in s:
    if '<head>' in s: s=s.replace('<head>','<head>'+tag,1)
    else: s=tag+s
# strip deployment-only analytics and make copied upstream assets resolve inside /games/surf/
s=s.replace('<script src="/_vercel/insights/script.js"></script>','').replace("<script defer src='/_vercel/insights/script.js'></script>",'')
open(p,'w',encoding='utf-8').write(s)
# Safety patch generated bundle paths too (source already uses correct URLs).
from pathlib import Path
for q in Path('games/surf').rglob('*.js'):
    x=q.read_text(encoding='utf-8',errors='ignore')
    x=x.replace('/assets/models/spaceship.obj','/games/surf/assets/models/spaceship.obj')
    q.write_text(x,encoding='utf-8')
PY2
rm -f /tmp/flybox-song.mp3
echo "✓ vibez.surf upstream собран и подключён. Перезагрузи FlyBox."
