#!/usr/bin/env bash
# ISSUE-388 P1a: build two NEW disposable workspaces on the DEV host, sequentially.
#   cand = the P1a candidate (local commits shipped as a git bundle), base = merge-base ecebec07.
# Usage: bash build.sh <stamp> <candidate-sha> <bundle-path>
# Refuses an existing workspace. Reads the live checkout's .env (copy 0600), never writes to it.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
STAMP="$1"; CAND_SHA="$2"; BUNDLE="$3"
BASE_SHA=ecebec0721939bbed60d4c0ae2f32292e5c56eb8
C="/mnt/ssd/afldb-i388-p1a-cand-$STAMP"
B="/mnt/ssd/afldb-i388-p1a-base-$STAMP"
# CAND_ONLY=1: build only a new candidate workspace (the same-day base of an earlier stamp stays the comparison base).
if [ "${CAND_ONLY:-}" = 1 ]; then WS=("$C"); else WS=("$C" "$B"); fi
for W in "${WS[@]}"; do if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi; done
for W in "${WS[@]}"; do mkdir -m 700 "$W" "$W/p1a"; done
build_one() {
  local W="$1" SHA="$2"
  echo "=== $W start $(date -u +%FT%TZ)"
  git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
  cd "$W/repo"
  if [ "$SHA" != "$BASE_SHA" ]; then
    git fetch --quiet "$BUNDLE" "claude/issue-388-p1a:refs/heads/p1a"
  fi
  git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
  test "$(git rev-parse HEAD)" = "$SHA"
  echo "HEAD $(git rev-parse HEAD)"
  install -m 600 /home/arm/projects/afldb/.env .env
  echo "npm ci start $(date -u +%FT%TZ)"
  npm ci --include=dev --no-audit --no-fund > "$W/p1a/npm-ci.log" 2>&1
  if [ "$SHA" != "$BASE_SHA" ]; then
    # R4-388-01 acceptance, in this order on a checkout that has never been built (no site-design.build.json):
    # (1) npm run typecheck exits 0; (2) a direct next build refuses; (3) npm run build succeeds (below).
    test ! -e site-design.build.json
    echo "typecheck-before-build start $(date -u +%FT%TZ)"
    set +e
    npm run typecheck > "$W/p1a/typecheck-before-build.log" 2>&1; rc=$?
    echo "typecheck-before-build rc=$rc"
    npx next build --webpack > "$W/p1a/direct-next-build.log" 2>&1; rc=$?
    set -e
    echo "direct next build (no record) rc=$rc (expected non-zero); refusal line: $(grep -m1 -i 'site-design' "$W/p1a/direct-next-build.log" | cut -c1-200)"
    test ! -e site-design.build.json
    rm -rf .next
  fi
  echo "build start $(date -u +%FT%TZ)"
  npm run build > "$W/p1a/build-output.log" 2>&1
  echo "build end $(date -u +%FT%TZ) BUILD_ID $(cat .next/standalone/.next/BUILD_ID)"
  if [ -f site-design.build.json ]; then echo "site-design.build.json: $(cat site-design.build.json)"; fi
}
build_one "$C" "$CAND_SHA"
if [ "${CAND_ONLY:-}" != 1 ]; then build_one "$B" "$BASE_SHA"; fi
echo "ALL DONE $(date -u +%FT%TZ)"
