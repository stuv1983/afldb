#!/usr/bin/env bash
# ISSUE-388 P1b: rebuild an EXISTING P1b workspace in place at a later commit of the same branch (the server on its
# port must already be stopped). Earlier outputs are kept with the old commit as suffix. A build that fails with the
# next/font kit-URL error (ISSUE-391) is retried, at most 3 attempts; any other failure stops.
# Usage: bash rebuild.sh <workspace> <sha> <bundle-path>
set -euo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
W="$1"; SHA="$2"; BUNDLE="$3"
case "$W" in /mnt/ssd/afldb-i388-p1b-*) ;; *) echo "REFUSE $W"; exit 4 ;; esac
case "$(basename "$W")" in
  afldb-i388-p1b-cand-*) DESIGN="" ;;
  afldb-i388-p1b-fr-*) DESIGN=footy-record ;;
  afldb-i388-p1b-sd-*) DESIGN=stats-desk ;;
  afldb-i388-p1b-ca-*) DESIGN=club-archive ;;
  *) echo "REFUSE label"; exit 4 ;;
esac
cd "$W/repo"
OLD="$(git rev-parse --short=8 HEAD)"
git fetch --quiet "$BUNDLE" "claude/issue-388-p1b:refs/heads/p1b-$SHA"
git -c advice.detachedHead=false checkout --quiet --detach "$SHA"
test "$(git rev-parse HEAD)" = "$(git rev-parse "$SHA^{commit}")"
for f in build-output.log route-table.txt; do [ -f "$W/p1b/$f" ] && mv "$W/p1b/$f" "$W/p1b/${f%.*}-$OLD.${f##*.}"; done
echo "=== $W $OLD -> $(git rev-parse --short=8 HEAD) design=${DESIGN:-db} start $(date -u +%FT%TZ)"
n=0
while :; do
  n=$((n + 1)); set +e
  if [ -n "$DESIGN" ]; then AFLDB_SITE_DESIGN="$DESIGN" AFLDB_SITE_DESIGN_ALLOW_UNREADY=1 npm run build > "$W/p1b/build-output.log" 2>&1
  else npm run build > "$W/p1b/build-output.log" 2>&1; fi
  rc=$?; set -e
  [ "$rc" = 0 ] && break
  if grep -q "reading '1'" "$W/p1b/build-output.log" && [ "$n" -lt 3 ]; then
    mv "$W/p1b/build-output.log" "$W/p1b/build-output-$SHA-attempt$n-font-kit-url.log"; echo "attempt $n: ISSUE-391 font kit URL; retrying"; continue
  fi
  echo "BUILD FAILED rc=$rc attempt $n"; exit 1
done
echo "build end $(date -u +%FT%TZ) attempts $n BUILD_ID $(cat .next/BUILD_ID) record $(cat site-design.build.json | tr -d '\n ')"
awk '/^Route \(app\)/,/^$/' "$W/p1b/build-output.log" > "$W/p1b/route-table.txt"
echo "route-table lines: $(wc -l < "$W/p1b/route-table.txt")"
du -sh "$W" | cut -f1 | sed 's/^/size: /'
