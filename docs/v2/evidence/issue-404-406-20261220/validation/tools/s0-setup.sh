#!/usr/bin/env bash
# W-VAL step 0: workspace + clone + npm ci (heavy lock)
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W=/mnt/ssd/afldb-i404-val-20261220T1855
SHA=fbddd075
if [ -e "$W" ]; then echo "REFUSE exists"; exit 4; fi
mkdir -m 700 "$W" "$W/log" "$W/out" "$W/res"
cd "$W"
git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git repo
cd repo
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
FULL="$(git rev-parse HEAD)"
echo "HEAD $FULL"
git branch -r --contains "$FULL" | head -3
git rev-parse --verify --quiet e042beca >/dev/null && echo "base e042beca present: $(git rev-parse e042beca)"
echo "npm ci start $(date -u +%FT%TZ)"
flock /mnt/ssd/afldb-claude-heavy.lock npm ci --include=dev --no-audit --no-fund > "$W/log/npm-ci.txt" 2>&1
echo "npm ci end $(date -u +%FT%TZ) rc=$?"
tail -3 "$W/log/npm-ci.txt"
echo SETUP-DONE
