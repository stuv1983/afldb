#!/usr/bin/env bash
# deploy | builds one disposable DEV workspace for shared fixes run
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# Shared-fixes run (19 Dec 2026), adapted from issues/closed/AFLDB-ISSUE-388-evidence/p6/tools/build.sh.
# Usage: bash build.sh <label> <stamp> <sha>
#   label base -> origin/main 40a24823 (Classic from the database selection: `npm run build`), kept for S5 comparison.
#   other labels (cand ...) are built from the same script: the sha is cloned from origin.
# Workspace /mnt/ssd/afldb-shared-fixes-<label>-<UTC stamp>. ONE BUILD AT A TIME: a lock directory /mnt/ssd/afldb-shared-fixes-build.lock (holding
# this script's pid) is taken first and released on exit; a second build refuses. Heavy steps (npm ci, build) also run under
# `flock /mnt/ssd/afldb-claude-heavy.lock`. AFLDB_BUILD_WORKERS=4 is exported for EVERY build and recorded in <workspace>/sf/build-record.json.
# The live checkout's .env is copied 0600 (never printed).
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export AFLDB_BUILD_WORKERS=4
LABEL="${1:?label}"; STAMP="${2:?stamp}"; SHA="${3:?sha}"
# S5a (H2): fr|sd|ca are loopback design builds. SITE_DESIGN_READINESS is all true on 40a24823 and on the candidate, so AFLDB_SITE_DESIGN=<design>
# resolves with source `env` and needs NO AFLDB_SITE_DESIGN_ALLOW_UNREADY (tools/build/resolve-site-design.ts: the switch only matters for an unready design).
# cand additionally records `npm run typecheck` (rc) BEFORE the build, then removes .next so the build is clean. The stored selection is never touched.
case "$LABEL" in
  base|cand) DESIGN="" ;;
  fr) DESIGN=footy-record ;;
  sd) DESIGN=stats-desk ;;
  ca) DESIGN=club-archive ;;
  *) echo "REFUSE label $LABEL"; exit 4 ;;
esac
W="/mnt/ssd/afldb-shared-fixes-$LABEL-$STAMP"
LOCK=/mnt/ssd/afldb-shared-fixes-build.lock
if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then echo "REFUSE: another build holds $LOCK (pid $(cat "$LOCK/pid"))"; exit 4; fi
  echo "stale build lock (no live pid): taking it"; rm -rf "$LOCK"; mkdir "$LOCK"
fi
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT
mkdir -m 700 "$W" "$W/sf"
echo "=== $W start $(date -u +%FT%TZ) AFLDB_BUILD_WORKERS=$AFLDB_BUILD_WORKERS"
git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
cd "$W/repo"
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
echo "HEAD $(git rev-parse HEAD)"
install -m 600 /home/arm/projects/afldb/.env .env
echo "npm ci start $(date -u +%FT%TZ)"
flock /mnt/ssd/afldb-claude-heavy.lock npm ci --include=dev --no-audit --no-fund > "$W/sf/npm-ci.txt" 2>&1
echo "npm ci end $(date -u +%FT%TZ)"
TC_RC=na
if [ "$LABEL" = cand ]; then
  set +e
  flock /mnt/ssd/afldb-claude-heavy.lock npm run typecheck > "$W/sf/typecheck.txt" 2>&1; TC_RC=$?
  set -e
  echo "typecheck rc=$TC_RC"
  rm -rf .next
fi
T0=$(date +%s)
echo "build start $(date -u +%FT%TZ) design=${DESIGN:-db} AFLDB_BUILD_WORKERS=$AFLDB_BUILD_WORKERS"
if [ -n "$DESIGN" ]; then
  AFLDB_SITE_DESIGN="$DESIGN" flock /mnt/ssd/afldb-claude-heavy.lock npm run build > "$W/sf/build-output.txt" 2>&1
else
  flock /mnt/ssd/afldb-claude-heavy.lock npm run build > "$W/sf/build-output.txt" 2>&1
fi
T1=$(date +%s)
BUILD_ID="$(cat .next/standalone/.next/BUILD_ID)"
echo "build end $(date -u +%FT%TZ) BUILD_ID $BUILD_ID duration $((T1 - T0))s"
LABEL_="$LABEL" STAMP_="$STAMP" SHA_="$SHA" BW_="$AFLDB_BUILD_WORKERS" BID_="$BUILD_ID" DUR_="$((T1 - T0))" DES_="${DESIGN:-db}" TC_="$TC_RC" OUT_="$W/sf/build-record.json" node -e '
  const e = process.env;
  require("fs").writeFileSync(e.OUT_, JSON.stringify({ label: e.LABEL_, stamp: e.STAMP_, sha: e.SHA_, buildWorkers: Number(e.BW_), buildId: e.BID_,
    design: e.DES_, typecheckRc: e.TC_ === "na" ? null : Number(e.TC_), buildSeconds: Number(e.DUR_), node: process.version, at: new Date().toISOString() }, null, 2), { mode: 0o600 });'
echo "build-record: $(tr -d '\n ' < "$W/sf/build-record.json")"
if [ -f site-design.build.json ]; then echo "site-design.build.json: $(cat site-design.build.json)"; fi
awk '/^Route \(app\)/,/^$/' "$W/sf/build-output.txt" > "$W/sf/route-table.txt"
echo "route-table lines: $(wc -l < "$W/sf/route-table.txt")"
du -sh "$W" | cut -f1 | sed 's/^/size: /'
echo "DONE $(date -u +%FT%TZ)"
