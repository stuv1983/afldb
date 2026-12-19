#!/usr/bin/env bash
# deploy | ISSUE-388 P5 builds one disposable DEV-host workspace under a build lock
# Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
# ISSUE-388 P5: build ONE new disposable workspace on the DEV host (adapted 12 Dec 2026 from the P4 tool; every P2-P4 fix kept).
# Usage: bash build.sh <label> <stamp> <sha> [<bundle-path>]
#   label base -> the P5 base 0c75e90b (origin/main after P4), `npm run build` (design from the database: classic)
#   label base2 -> the same 0c75e90b rebuilt under a new stamp (E1-mid same-source control: its app/layout and app/error chunks are compared with base's)
#   label cand|pre -> the P5 candidate from the bundle, `npm run build` (classic), plus the R4-388-01 order checks
#                 (E1-early on stubs, and again as E1-mid at a later SHA: a second `cand` build with its own stamp, R9-388-05)
#   label fr|sd|ca -> P5 candidate, `AFLDB_SITE_DESIGN=<design> AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build`
#     (loopback-only env-unready proof build; refused by release.mjs build and sync-dev.ps1)
# The bundle carries the branch claude/issue-388-p5, fetched here as refs/heads/p5.
# Workspace /mnt/ssd/afldb-i388-p5-<label>-<UTC stamp>. ONE BUILD AT A TIME (plan 15.7): a lock directory /mnt/ssd/afldb-i388-p5-build.lock (holding this
# script's pid) is taken before anything is cloned and released on exit; a second build refuses. serve.sh reads the same lock and costs a running build at
# 20 connection slots. AFLDB_BUILD_WORKERS=4 is exported for EVERY build (base and candidate alike) and recorded in <workspace>/p5/build-record.json;
# html-compare.cjs and css-bytes.cjs refuse a base/cand pair whose recorded cap differs. Refuses an existing workspace. Reads the live checkout's .env
# (copy 0600), never writes to it.
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export AFLDB_BUILD_WORKERS=4
LABEL="${1:?label}"; STAMP="${2:?stamp}"; SHA="${3:?sha}"; BUNDLE="${4:-}"
case "$LABEL" in
  base|base2) DESIGN="" ;;   # base2 = the E1-mid same-source control (F-001 ruling): 0c75e90b again, no server, compared with base, then deleted
  cand|pre) DESIGN="" ;;
  fr) DESIGN=footy-record ;;
  sd) DESIGN=stats-desk ;;
  ca) DESIGN=club-archive ;;
  *) echo "REFUSE label $LABEL"; exit 4 ;;
esac
W="/mnt/ssd/afldb-i388-p5-$LABEL-$STAMP"
LOCK=/mnt/ssd/afldb-i388-p5-build.lock
if [ -e "$W" ]; then echo "REFUSE: $W exists"; exit 4; fi
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then echo "REFUSE: another build holds $LOCK (pid $(cat "$LOCK/pid")); one build at a time"; exit 4; fi
  echo "stale build lock (no live pid): taking it"; rm -rf "$LOCK"; mkdir "$LOCK"
fi
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT
mkdir -m 700 "$W" "$W/p5"
echo "=== $W start $(date -u +%FT%TZ) AFLDB_BUILD_WORKERS=$AFLDB_BUILD_WORKERS"
git clone --quiet --no-checkout git@github.com-afldb-deploy:stuv1983/afldb.git "$W/repo"
cd "$W/repo"
if [ -n "$BUNDLE" ]; then git fetch --quiet "$BUNDLE" "claude/issue-388-p5:refs/heads/p5"; fi
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
test "$(git rev-parse HEAD)" = "$SHA"
echo "HEAD $(git rev-parse HEAD)"
install -m 600 /home/arm/projects/afldb/.env .env  # afldb.service EnvironmentFile= after ISSUE-392 (checked 10 Dec)
echo "npm ci start $(date -u +%FT%TZ)"
npm ci --include=dev --no-audit --no-fund > "$W/p5/npm-ci.log" 2>&1
if [ "$LABEL" = cand ] || [ "$LABEL" = pre ]; then
  # R4-388-01 order on a never-built checkout: typecheck passes, a direct next build refuses, npm run build succeeds.
  test ! -e site-design.build.json
  set +e
  npm run typecheck > "$W/p5/typecheck-before-build.log" 2>&1; rc=$?
  echo "typecheck-before-build rc=$rc"
  npx next build --webpack > "$W/p5/direct-next-build.log" 2>&1; rc=$?
  set -e
  echo "direct next build (no record) rc=$rc (expected non-zero); refusal: $(grep -m1 -i 'site-design' "$W/p5/direct-next-build.log" | cut -c1-200)"
  test ! -e site-design.build.json
  rm -rf .next
fi
echo "build start $(date -u +%FT%TZ) design=${DESIGN:-db} AFLDB_BUILD_WORKERS=$AFLDB_BUILD_WORKERS"
if [ -n "$DESIGN" ]; then
  AFLDB_SITE_DESIGN="$DESIGN" AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build > "$W/p5/build-output.log" 2>&1
else
  npm run build > "$W/p5/build-output.log" 2>&1
fi
BUILD_ID="$(cat .next/standalone/.next/BUILD_ID)"
echo "build end $(date -u +%FT%TZ) BUILD_ID $BUILD_ID"
# The build record: html-compare.cjs / css-bytes.cjs read buildWorkers from it and refuse a base/cand pair whose caps differ.
LABEL_="$LABEL" STAMP_="$STAMP" SHA_="$SHA" BW_="$AFLDB_BUILD_WORKERS" BID_="$BUILD_ID" DES_="${DESIGN:-db}" OUT_="$W/p5/build-record.json" node -e '
  const e = process.env;
  require("fs").writeFileSync(e.OUT_, JSON.stringify({ label: e.LABEL_, stamp: e.STAMP_, sha: e.SHA_, buildWorkers: Number(e.BW_), buildId: e.BID_,
    design: e.DES_, node: process.version, at: new Date().toISOString() }, null, 2), { mode: 0o600 });'
echo "build-record: $(tr -d '\n ' < "$W/p5/build-record.json")"
if [ -f site-design.build.json ]; then echo "site-design.build.json: $(cat site-design.build.json)"; fi
awk '/^Route \(app\)/,/^$/' "$W/p5/build-output.log" > "$W/p5/route-table.txt"
echo "route-table lines: $(wc -l < "$W/p5/route-table.txt")"
du -sh "$W" | cut -f1 | sed 's/^/size: /'
echo "DONE $(date -u +%FT%TZ)"
