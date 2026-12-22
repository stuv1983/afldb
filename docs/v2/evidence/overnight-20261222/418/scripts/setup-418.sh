#!/usr/bin/env bash
# Stream C: Linux checkout of claude/on-418, Python venv, read-only staged ladder witness bytes.
set -euo pipefail
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
unset NODE_OPTIONS NODE_PATH
W=/mnt/ssd/afldb-overnight-20261222/C/418
SRC_BYTES=/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources/afltables/fitzroy_core/c2-2026-final-ladder-v1
mkdir -p "$W/logs"
cd "$W"
if [ ! -d src ]; then git clone --quiet --branch claude/on-418 https://github.com/stuv1983/afldb.git src; fi
cd src
git fetch --quiet origin claude/on-418 && git checkout --quiet claude/on-418 && git merge --ff-only --quiet origin/claude/on-418
git log --oneline -1
if [ ! -d node_modules ]; then npm ci --no-audit --no-fund > "$W/logs/npm-ci.log" 2>&1; echo "npm ci exit=$?"; fi
if [ ! -x .venv/bin/python ]; then
  python3.12 -m venv .venv
  .venv/bin/python -m pip install --quiet --isolated --require-hashes --no-deps --only-binary=:all: \
    -r tools/rebuild/python-runtime.requirements.txt
fi
.venv/bin/python -c 'import sys, psycopg; print(sys.version.split()[0], psycopg.__version__)'
D=data/sources/afltables/fitzroy_core
mkdir -p "$D"
if [ ! -d "$D/c2-2026-final-ladder-v1" ]; then cp -a "$SRC_BYTES" "$D/"; fi
ls "$D/c2-2026-final-ladder-v1" | wc -l
git status --porcelain | head
