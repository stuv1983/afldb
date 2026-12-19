#!/usr/bin/env bash
# ISSUE-388 P1.0: build two disposable workspaces of ecebec07, sequentially.
# Usage: build.sh <stamp>   (workspaces <ws>/p10 must already exist, <ws>/repo must not)
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
SHA=ecebec0721939bbed60d4c0ae2f32292e5c56eb8
STAMP="$1"
A="/mnt/ssd/afldb-i388-p10-a-$STAMP"
B="/mnt/ssd/afldb-i388-p10-b-$STAMP"
for W in "$A" "$B"; do test -d "$W/p10"; test ! -e "$W/repo"; done
for W in "$A" "$B"; do
  echo "=== $W start $(date -u +%FT%TZ)"
  git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
  cd "$W/repo"
  git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
  test "$(git rev-parse HEAD)" = "$SHA"
  echo "HEAD $(git rev-parse HEAD)"
  install -m 600 /home/arm/projects/afldb/.env .env
  echo "npm ci start $(date -u +%FT%TZ)"
  npm ci --include=dev --no-audit --no-fund > "$W/p10/npm-ci.log" 2>&1
  echo "build start $(date -u +%FT%TZ)"
  npm run build > "$W/p10/build-output.log" 2>&1
  echo "build end $(date -u +%FT%TZ) BUILD_ID $(cat .next/standalone/.next/BUILD_ID)"
done
echo "ALL DONE $(date -u +%FT%TZ)"
