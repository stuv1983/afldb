#!/usr/bin/env bash
# ISSUE-388 P2: build ONE new disposable workspace on the DEV host.
# Usage: bash build.sh <label> <stamp> <sha> [<bundle-path>]
#   label base -> merge-base 0fcf7e91, `npm run build` (design from the database: classic)
#   label cand -> P1b candidate from the bundle, `npm run build` (classic), plus the R4-388-01 order checks
#   label fr|sd|ca -> P1b candidate, `AFLDB_SITE_DESIGN=<design> AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build`
#     (plan 5.6: loopback-only env-unready proof build; refused by release.mjs build and sync-dev.ps1)
# Refuses an existing workspace. Reads the live checkout's .env (copy 0600), never writes to it.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
LABEL="$1"; STAMP="$2"; SHA="$3"; BUNDLE="${4:-}"
case "$LABEL" in
  base) DESIGN="" ;;
  cand|pre) DESIGN="" ;;
  fr) DESIGN=footy-record ;;
  sd) DESIGN=stats-desk ;;
  ca) DESIGN=club-archive ;;
  *) echo "REFUSE label $LABEL"; exit 4 ;;
esac
W="/mnt/ssd/afldb-i388-p2-$LABEL-$STAMP"
if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi
mkdir -m 700 "$W" "$W/p2"
echo "=== $W start $(date -u +%FT%TZ)"
git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
cd "$W/repo"
if [ -n "$BUNDLE" ]; then git fetch --quiet "$BUNDLE" "claude/issue-388-p2:refs/heads/p2"; fi
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
echo "HEAD $(git rev-parse HEAD)"
install -m 600 /home/arm/projects/afldb/.env .env  # afldb.service EnvironmentFile= after ISSUE-392 (checked 10 Dec)
echo "npm ci start $(date -u +%FT%TZ)"
npm ci --include=dev --no-audit --no-fund > "$W/p2/npm-ci.log" 2>&1
if [ "$LABEL" = cand ] || [ "$LABEL" = pre ]; then
  # R4-388-01 order on a never-built checkout: typecheck passes, a direct next build refuses, npm run build succeeds.
  test ! -e site-design.build.json
  set +e
  npm run typecheck > "$W/p2/typecheck-before-build.log" 2>&1; rc=$?
  echo "typecheck-before-build rc=$rc"
  npx next build --webpack > "$W/p2/direct-next-build.log" 2>&1; rc=$?
  set -e
  echo "direct next build (no record) rc=$rc (expected non-zero); refusal: $(grep -m1 -i 'site-design' "$W/p2/direct-next-build.log" | cut -c1-200)"
  test ! -e site-design.build.json
  rm -rf .next
fi
echo "build start $(date -u +%FT%TZ) design=${DESIGN:-db}"
if [ -n "$DESIGN" ]; then
  AFLDB_SITE_DESIGN="$DESIGN" AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build > "$W/p2/build-output.log" 2>&1
else
  npm run build > "$W/p2/build-output.log" 2>&1
fi
echo "build end $(date -u +%FT%TZ) BUILD_ID $(cat .next/standalone/.next/BUILD_ID)"
if [ -f site-design.build.json ]; then echo "site-design.build.json: $(cat site-design.build.json)"; fi
awk '/^Route \(app\)/,/^$/' "$W/p2/build-output.log" > "$W/p2/route-table.txt"
echo "route-table lines: $(wc -l < "$W/p2/route-table.txt")"
du -sh "$W" | cut -f1 | sed 's/^/size: /'
echo "DONE $(date -u +%FT%TZ)"
