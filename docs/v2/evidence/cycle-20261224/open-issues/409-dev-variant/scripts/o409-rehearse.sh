#!/usr/bin/env bash
# Stream O (cycle 24 Dec 2026): ISSUE-409 evidence for the owner's choice. Runs the REVIEWED ISSUE-333 O1 ceremony
# (tools/v2/issue333-coach-assignments-production.py, --rehearsal, unchanged) on a SECOND private restore of the 23 Dec
# DEV backup (afldb_v2_o409dev_test, 127.0.0.1:55975), through the committed 4 Nov scenario driver (scn.sh i333_happy).
# It shows what DEV would hold after the 436 additions, on DEV's own data, without any DEV write and without a DEV mode.
set -u -o pipefail
umask 077
O=/mnt/ssd/afldb-cycle-20261224/O
WS=$O/w
DB=afldb_v2_o409dev_test
DUMP=$WS/in/afldb_dev-20261223T155409Z.dump
PY=$WS/co/.venv/bin/python
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
unset NODE_OPTIONS NODE_PATH AFLDB_TEST_DATABASE_URL
export AFLDB_V2_PG_ROOT=$WS/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55975
EV=$WS/ev409
die() { echo "O409-FAIL: $*" >&2; exit 1; }
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
IR() { (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
RUNIN() { local d=$1; shift; (cd "$WS/co" && node --import tsx tools/v2/isolated-pg.ts run "$d" -- "$@") 2>&1 | strip | grep -v '^isolated-pg:'; return "${PIPESTATUS[0]}"; }

case "${1:-}" in
restore)
  install -d -m 700 "$EV" || die mkdir
  SHA=$(cut -d' ' -f1 "$WS/in/dump.sha256")
  cp "$WS/co/docs/v2/evidence/issue350-readiness-20261221/scripts/restore-dump.mjs" "$WS/co/.o409-restore.mjs"
  for d in "$DB"; do
    IR create-db "$d" || die "create-db $d"
    RUNIN "$d" node .o409-restore.mjs "$DUMP" "$SHA" | tee -a "$EV/00-restore.txt"; [ "${PIPESTATUS[0]}" = 0 ] || die "restore $d"
    RUNIN "$d" node --import tsx tools/db/privileges.ts --target test > /dev/null || die "privileges $d"
  done
  rm -f "$WS/co/.o409-restore.mjs"
  echo "O409 RESTORED $DB $(date -Is)" ;;
git)
  # The ceremony refuses a checkout that is not a clean git work tree at a revision. Give the tar-extracted checkout its
  # git metadata from the transported bundle of 4930000b; the working tree is left as extracted (index reset only).
  [ -d "$WS/co/.git" ] && { echo "git already present"; git -C "$WS/co" rev-parse HEAD; exit 0; }
  T=$(mktemp -d "$O/gitXXXX") || die mktemp
  git clone -q --no-checkout "$O/in/c24-open-4930000b.bundle" "$T/g" || die clone
  mv "$T/g/.git" "$WS/co/.git" && rm -rf "$T" || die "move .git"
  git -C "$WS/co" reset -q 4930000b || die reset
  echo "HEAD $(git -C "$WS/co" rev-parse HEAD)"; echo "tracked diff: $(git -C "$WS/co" diff --stat | tail -1)"
  git -C "$WS/co" status --porcelain | head -20 ;;
happy)
  install -d -m 700 "$O/w409" "$EV/scn" || die mkdir
  [ -e "$O/w409/in" ] || ln -s "$O/in409" "$O/w409/in"
  ( cd "$O/in409" && sha256sum core.tar ) | tee "$EV/10-core-tar.txt"
  RUNIN "$DB" env EVROOT="$EV/scn" W="$O/w409" AFLDB_PYTHON="$PY" bash "$O/in409/scn.sh" i333_happy 2>&1 | tee "$EV/20-i333-happy-on-dev-copy.txt" ;;
*) echo "usage: o409-rehearse.sh restore|git|happy"; exit 2 ;;
esac
