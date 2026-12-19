#!/usr/bin/env bash
# deploy | ISSUE-388 P4 builds one disposable DEV-host workspace
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P4: build ONE new disposable workspace on the DEV host (copied 11 Dec 2026 from the P3 tool; every P2/P3 fix kept).
# Usage: bash build.sh <label> <stamp> <sha> [<bundle-path>]
#   label base -> the P4 base 033347cb (origin/main after P3), `npm run build` (design from the database: classic)
#   label cand -> the P4 candidate from the bundle, `npm run build` (classic), plus the R4-388-01 order checks
#                 (E1-early on stubs, and again as E1-mid at a later SHA: a second `cand` build with its own stamp, R9-388-05)
#   label fr|sd|ca -> P4 candidate, `AFLDB_SITE_DESIGN=<design> AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build`
#     (loopback-only env-unready proof build; refused by release.mjs build and sync-dev.ps1)
# The bundle carries the branch claude/issue-388-p4, fetched here as refs/heads/p4.
# Workspace /mnt/ssd/afldb-i388-p4-<label>-<UTC stamp>. Run at most two builds at a time (P3 kit rule; the DEV host and afldb_dev
# are shared). Refuses an existing workspace. Reads the live checkout's .env (copy 0600), never writes to it.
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
W="/mnt/ssd/afldb-i388-p4-$LABEL-$STAMP"
if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi
mkdir -m 700 "$W" "$W/p4"
echo "=== $W start $(date -u +%FT%TZ)"
git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
cd "$W/repo"
if [ -n "$BUNDLE" ]; then git fetch --quiet "$BUNDLE" "claude/issue-388-p4:refs/heads/p4"; fi
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
echo "HEAD $(git rev-parse HEAD)"
install -m 600 /home/arm/projects/afldb/.env .env  # afldb.service EnvironmentFile= after ISSUE-392 (checked 10 Dec)
echo "npm ci start $(date -u +%FT%TZ)"
npm ci --include=dev --no-audit --no-fund > "$W/p4/npm-ci.log" 2>&1
if [ "$LABEL" = cand ] || [ "$LABEL" = pre ]; then
  # R4-388-01 order on a never-built checkout: typecheck passes, a direct next build refuses, npm run build succeeds.
  test ! -e site-design.build.json
  set +e
  npm run typecheck > "$W/p4/typecheck-before-build.log" 2>&1; rc=$?
  echo "typecheck-before-build rc=$rc"
  npx next build --webpack > "$W/p4/direct-next-build.log" 2>&1; rc=$?
  set -e
  echo "direct next build (no record) rc=$rc (expected non-zero); refusal: $(grep -m1 -i 'site-design' "$W/p4/direct-next-build.log" | cut -c1-200)"
  test ! -e site-design.build.json
  rm -rf .next
fi
echo "build start $(date -u +%FT%TZ) design=${DESIGN:-db}"
if [ -n "$DESIGN" ]; then
  AFLDB_SITE_DESIGN="$DESIGN" AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build > "$W/p4/build-output.log" 2>&1
else
  npm run build > "$W/p4/build-output.log" 2>&1
fi
echo "build end $(date -u +%FT%TZ) BUILD_ID $(cat .next/standalone/.next/BUILD_ID)"
if [ -f site-design.build.json ]; then echo "site-design.build.json: $(cat site-design.build.json)"; fi
awk '/^Route \(app\)/,/^$/' "$W/p4/build-output.log" > "$W/p4/route-table.txt"
echo "route-table lines: $(wc -l < "$W/p4/route-table.txt")"
du -sh "$W" | cut -f1 | sed 's/^/size: /'
echo "DONE $(date -u +%FT%TZ)"
