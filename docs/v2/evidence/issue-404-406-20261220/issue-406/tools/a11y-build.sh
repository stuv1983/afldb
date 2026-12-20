#!/usr/bin/env bash
# ISSUE-406 W-A11Y: build one ref (base or cand) for the four designs into $W/out/<ref>-<design>. One build at a time.
# Usage: bash a11y-build.sh <W> <ref:base|cand> <design list e.g. "classic footy-record stats-desk club-archive">
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export AFLDB_BUILD_WORKERS=4
W="${1:?W}"; REF="${2:?ref}"; DESIGNS="${3:?designs}"
case "$W" in /mnt/ssd/afldb-i404-a11y-*) ;; *) echo "REFUSE $W"; exit 4;; esac
LOCK=/mnt/ssd/afldb-i404-a11y-build.lock
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then echo "REFUSE: build lock held"; exit 4; fi
  rm -rf "$LOCK"; mkdir "$LOCK"
fi
echo $$ > "$LOCK/pid"; trap 'rm -rf "$LOCK"' EXIT
cd "$W/$REF"
mkdir -p "$W/out" "$W/log"
for d in $DESIGNS; do
  out="$W/out/$REF-$d"
  if [ -e "$out" ]; then echo "skip $out exists"; continue; fi
  rm -rf .next site-design.build.json
  echo "build $REF $d start $(date -u +%FT%TZ)"
  if [ "$d" = classic ]; then
    npm run build > "$W/log/build-$REF-$d.log" 2>&1
  else
    AFLDB_SITE_DESIGN="$d" AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build > "$W/log/build-$REF-$d.log" 2>&1
  fi
  echo "build $REF $d end $(date -u +%FT%TZ) id $(cat .next/standalone/.next/BUILD_ID) $(cat site-design.build.json 2>/dev/null | tr -d '\n ')"
  mkdir -p "$out"
  cp -a .next/standalone "$out/standalone"
  cp site-design.build.json "$out/" 2>/dev/null || true
done
echo "ALL DONE $(date -u +%FT%TZ)"
