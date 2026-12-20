#!/usr/bin/env bash
# W-ENV S1 read-only checks: usage s1-checks.sh <phase>
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-env-20261220T1650
K=$W/kit
LIVE=/home/arm/projects/afldb
R=$(readlink -f /home/arm/afldb-releases/current)
case "$1" in
  ready)
    echo "release id: $(basename "$R")"
    S=$R/.next/standalone/.next/server
    PAT='classic:!0,"footy-record":!0,"stats-desk":!0,"club-archive":!0'
    echo "server files with the all-true readiness object: $(grep -rlE "$PAT" "$S" 2>/dev/null | wc -l)"
    echo "server files with any false design entry: $(grep -rlE '"(footy-record|stats-desk|club-archive)":!1' "$S" 2>/dev/null | wc -l)"
    grep -rlE "$PAT" "$S" 2>/dev/null | head -3 | sed "s|.*/\.next/|  .next/|"
    echo "site-design.build.json in release: $(find "$R" -maxdepth 4 -name site-design.build.json | head -1)"
    echo "release.json siteDesign: $(grep -A3 '"siteDesign"' "$R/release.json" | tr -d '\n ')"
    echo "source readiness block at the release revision:"
    git -C "$LIVE" show 9393220a2dcbd49a2f1b696b9ae232066a032a16:src/lib/site-design-names.ts | sed -n '/export const SITE_DESIGN_READINESS/,/^};/p'
    ;;
  sdcheck)
    BID=$(tr -d '\r\n' < "$R/.next/standalone/.next/BUILD_ID")
    (cd "$LIVE" && node deploy/release.mjs site-design-check --url http://127.0.0.1:3100 --expect classic --season 1964 --club fitzroy \
      --player brian-parker-2301 --workers 4 --expect-build "$BID" --env-file .env) 2>&1 | sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password=|secret'
    echo "rc=${PIPESTATUS[0]}"
    ;;
  admin21) node "$K/admin21-census.cjs" "$LIVE" --expect after-deactivation; echo "rc=$?" ;;
  settings) node "$K/settings-read.cjs" "$LIVE"; echo "rc=$?" ;;
  telemetry) node "$K/search-log-count.cjs" "$LIVE"; echo "rc=$?" ;;
  backupverify)
    B=/home/arm/backups/afldb-shared-fixes-dev-20261219T1428Z
    cat $B/VERIFIED.txt | head -5; echo; cat $B/SHA256SUMS; echo; cat $B/SHA256SUMS-COPY | head -20
    (cd $B && sha256sum -c SHA256SUMS 2>&1 | head)
    ;;
esac
