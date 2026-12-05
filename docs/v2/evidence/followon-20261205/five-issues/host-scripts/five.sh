#!/usr/bin/env bash
# followon 5 Dec 2026, five-issues (ISSUE-367 / ISSUE-376 focused tests at origin/main f66286c3) on the DEV host.
# DISPOSABLE: run-owned workspace /mnt/ssd/afldb-followon-20261205-five, its own isolated cluster (tools/v2/isolated-pg.ts) on
# 127.0.0.1:61605, no sudo, no contact with the DEV app service, the DEV database or production.
#   bash five.sh <phase>...   phases: setup cluster db t376 t367 neg376 neg367 teardown
set -uo pipefail; export LC_ALL=C; umask 077
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-followon-20261205-five; C=$W/cand; EV=$W/ev; mkdir -p "$EV"
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=61605 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
export AFLDB_PYTHON=/home/arm/projects/afldb/.venv/bin/python
RB_DUMP=/mnt/ssd/afldb-rem3-base/rebuilt/afldb_v2_rb_rem3-6d5388ea.dump
RB_SHA=d8397aab92e3ce0cf2a640bb5daeac6594fb0e2c723dc410d82d8e718f165c63
RB_RESTORE=/mnt/ssd/afldb-rem3-base/rebuilt/restore-dump.mjs
DB=afldb_v2_fo5_main_test
strip() { sed -e 's/\x1b\[[0-9;]*[A-Za-z]//g' -e 's#postgres\(ql\)\?://[^ ]*#<dsn>#g'; }
IR() { (cd "$C" && node --import tsx tools/v2/isolated-pg.ts "$@"); }
VT() { local label=$1; shift; (cd "$C" && timeout 1800 "$@" > "$EV/$label.log" 2>&1); local rc=$?
  echo "$label rc=$rc: $(strip < "$EV/$label.log" | grep -a -E '^ *(Test Files|Tests) ' | tr -s ' ' | tr '\n' ' ')"; return 0; }
phase_setup() {
  [ -f "$C/package.json" ] || { echo "no checkout"; return 1; }
  cd "$C" || return 1
  echo "archive commit: $(cat "$W/REV")"
  [ -e .env ] && { echo ".env present"; return 1; }
  npm ci --no-audit --no-fund > "$EV/npm-ci.log" 2>&1; echo "npm ci rc=$?"
}
phase_cluster() {
  ss -ltnH "sport = :61605" | grep . > /dev/null && { echo "STOP port 61605 held"; return 1; }
  IR init || return 1
  IR start > "$EV/pg-start.out" 2>&1 < /dev/null; sleep 3
  IR roles > /dev/null || return 1
  IR status 2>&1 | strip | tail -2
}
phase_db() {
  [ "$(sha256sum "$RB_DUMP" | cut -d' ' -f1)" = "$RB_SHA" ] || { echo "rb sha mismatch"; return 1; }
  IR create-db "$DB" 2>&1 | strip | tail -1
  IR run "$DB" -- node "$RB_RESTORE" "$RB_DUMP" "$RB_SHA" 2>&1 | strip | tail -3
  IR run "$DB" -- node --import tsx tools/db/migrate.ts --target test > "$EV/migrate.log" 2>&1; echo "migrate rc=$?"
  strip < "$EV/migrate.log" | tail -3
  IR run "$DB" -- node --import tsx tools/db/privileges.ts --target test > "$EV/privileges.log" 2>&1; echo "privileges rc=$?"
  IR verify "$DB" 2>&1 | strip | tail -3
}
T376=(tests/settle-season-revalidation.test.ts tests/v2-coleman-projection.test.ts)
T367=tests/integration/brownlow-pending-projection.test.ts
phase_t376() { VT t376-main node node_modules/vitest/vitest.mjs run --no-cache "${T376[@]}"; }
phase_t367() { VT t367-main node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node node_modules/vitest/vitest.mjs run --no-cache "$T367"; }
# Negative controls: the fix commit's parent versions of the source files only (the tests stay at main), from $W/neg/<n>/.
neg() { local n=$1; shift; local f; for f in "$@"; do cp -a "$C/$f" "$W/neg/$n.main.$(echo "$f" | tr / _)"; cp "$W/neg/$n/$f" "$C/$f"; done; }
unneg() { local n=$1; shift; local f; for f in "$@"; do cp -a "$W/neg/$n.main.$(echo "$f" | tr / _)" "$C/$f"; done; }
N376=(src/app/api/internal/revalidate-season/route.ts src/lib/acquisition/season-revalidation.ts src/lib/admin/award-season-fanout.ts)
N367=(src/app/brownlow/[year]/page.tsx src/app/sitemap.ts)
phase_neg376() { neg 376 "${N376[@]}"; VT t376-neg node node_modules/vitest/vitest.mjs run --no-cache "${T376[@]}"; unneg 376 "${N376[@]}"; }
phase_neg367() { neg 367 "${N367[@]}"; VT t367-neg node --import tsx tools/v2/isolated-pg.ts run "$DB" -- node node_modules/vitest/vitest.mjs run --no-cache "$T367"; unneg 367 "${N367[@]}"; }
phase_teardown() {
  IR drop-db "$DB" --acknowledge-destroy "$DB" 2>&1 | strip | tail -1
  IR stop 2>&1 | strip | tail -1
  ss -ltnH "sport = :61605" | grep . > /dev/null && echo "port still held" || echo "port 61605 free"
}
for ph in "$@"; do
  echo "=== $ph $(date -u +%T)"
  "phase_$ph" 2>&1 | strip | tee -a "$EV/five-$ph.log"
  rc=${PIPESTATUS[0]}
  echo "=== $ph rc=$rc $(date -u +%T)"
  [ "$rc" = 0 ] || exit "$rc"
done
