#!/usr/bin/env bash
# AFLDB-ISSUE-350 readiness, 21 Dec 2026 — SIMULATION ONLY (streamanator). The FIRST end-to-end run of stage I350 through the REAL
# GAP-029 workstation runner (gap029-stage.ts), the production-host wrapper (prod-stage.sh, PRODUCTION mode, no --rehearsal), the
# capture and the restore/assembly (restore-assemble-host.sh, STAGE=I350), at the revision production serves per the records
# (R = 7d92042f), against a SIMULATED production host: a separate guarded isolated cluster (own system identifier, loopback 55494)
# holding afldb_simprod restored from the verified off-host production copy of 21 Dec. Evidence class SIMULATION throughout.
# Adapted from docs/v2/evidence/issue336-i336-simulation-20261111/scripts/i336-sim.sh (I336 -> I350; facts; extra approval-window
# negatives). No production, DEV database, DEV service or shared database is contacted. ssh/scp are the I336 local stand-ins.
# Usage: bash i350-sim.sh <phase>   phases: setup prepare neg-pre approve apply post g0 facts teardown
set -u -o pipefail
R=7d92042fd11010eaa20966e2f49ae7a93e286568
W=/mnt/ssd/afldb-i350-20261221
SIM=$W/sim; PACK=$W/pack; SRC=$W/src; TOOLS=$W/simtools; LOG=$TOOLS/logs
DUMP=$W/in/afldb_prod-20261221-022501.dump
DUMP_SHA=508595f55c632ffda07e130ac36887518d17c822b49844c33db51b7c2411da45
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" LC_ALL=C
mkdir -p "$LOG"
PHASE=${1:?phase}
exec > >(tee -a "$LOG/$PHASE.log") 2>&1
say() { echo "$(date -u +%FT%TZ) $*"; }
NICE="nice -n 10 ionice -c2 -n7"
PG=/usr/lib/postgresql/16/bin
simenv() {
  export GAP029_PROFILE="$SIM/profile.sim.env" GAP029_RESTORE_PROFILE="$SIM/profile.sim.env" GAP029_REMOTE_ENV="GAP029_PROFILE=$SIM/profile.sim.env"
  export GAP029_SSH="$TOOLS/lssh" GAP029_SCP="$TOOLS/lscp" GAP029_SSH_GAP_MS=0
}
RUNNER() { (cd "$SRC" && simenv && $NICE node --import tsx tools/v2/gap029-stage.ts "$@"); }
WRAP() { (simenv && cd "$SIM" && $NICE bash "$SIM/ops/${R:0:8}/cand/tools/v2/gap029-ops/prod-stage.sh" "$@"); }
rundir() { ls -d "$SIM"/ws-runs/I350-* 2>/dev/null | head -1; }
assert_sim() {
  local su; su=$(cat "$SIM/pg-sim/secrets/superuser.pw")
  local got; got=$(PGPASSWORD="$su" "$PG/psql" -X -At -h 127.0.0.1 -p 55494 -U afldb_v2_super -d postgres -c "SELECT current_setting('listen_addresses')||'|'||current_setting('port')||'|'||current_setting('data_directory')")
  unset su
  echo "sim cluster: $got"
  [[ "$got" == "127.0.0.1|55494|$SIM/pg-sim/"* ]] || { echo "STOP simulated cluster identity unexpected"; exit 9; }
}
facts() {  # read-only facts from the simulated production database (afldb_backup role, read-only session)
  local pw; pw=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).afldb_backup)' "$SIM/pg-sim/secrets/roles.json")
  PGPASSWORD="$pw" PGOPTIONS='-c default_transaction_read_only=on' "$PG/psql" -X -At -h 127.0.0.1 -p 55494 -U afldb_backup -d afldb_simprod -c "
    SELECT 'seasons n='||count(*)||' max='||max(year) FROM seasons;
    SELECT 'season2027 '||coalesce((SELECT year||'/'||league||'/'||status||'/'||coalesce(notes,'-') FROM seasons WHERE year=2027),'absent');
    SELECT 'clubs last_season2027='||count(*) FILTER (WHERE last_season=2027)||' current='||count(*) FILTER (WHERE is_current_afl_club) FROM clubs;
    SELECT 'orgs last_season2027='||count(*) FILTER (WHERE last_season=2027) FROM club_organizations;
    SELECT 'identity2027 resolved='||count(*) FILTER (WHERE afldb_identity_for_season(id, 2027::smallint) IS NOT NULL) FROM club_organizations;
    SELECT 'import_batches n='||count(*)||' i350='||count(*) FILTER (WHERE tool='issue350-season-open-production.ts') FROM import_batches;
    SELECT 'ledger='||count(*)||' last='||max(name COLLATE \"C\") FROM afldb_meta.schema_migrations;
    SELECT 'identity db='||current_database()||' oid='||d.oid||' sysid='||c.system_identifier FROM pg_database d CROSS JOIN pg_control_system() c WHERE d.datname=current_database();"
  unset pw
}
digest() { node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).digest)' "$1/plan.json"; }

case "$PHASE" in
setup)
  [ "$(sha256sum "$DUMP" | cut -d' ' -f1)" = "$DUMP_SHA" ] || { echo "STOP dump sha"; exit 3; }
  [ "$(git -C "$SRC" rev-parse HEAD)" = "$R" ] && [ -z "$(git -C "$SRC" status --porcelain)" ] || { echo "STOP source checkout is not a clean R"; exit 3; }
  for p in 55494 55493; do ss -ltn | awk '{print $4}' | grep -qE ":$p\$" && { echo "STOP port $p in use"; exit 3; }; done
  mkdir -p "$TOOLS" && cp -p "$SRC/docs/v2/evidence/issue336-i336-simulation-20261111/scripts/lssh" "$SRC/docs/v2/evidence/issue336-i336-simulation-20261111/scripts/lscp" "$TOOLS/" && chmod 700 "$TOOLS/lssh" "$TOOLS/lscp"
  say "pack R from the clean R checkout (runner pack: shallow fetch into a fresh repository)"
  (cd "$SRC" && node --import tsx tools/v2/gap029-stage.ts pack --rev "$R" --out-dir "$PACK") || exit 4
  TAR=$PACK/pack-${R:0:8}/cand.tar.gz
  say "sim-setup (from R's own tools)"
  SIM=$SIM DUMP=$DUMP DUMP_SHA=$DUMP_SHA SRC_CAND=$SRC TAR=$TAR R=$R $NICE bash "$SRC/tools/v2/gap029-ops/sim/sim-setup.sh" || exit 5
  assert_sim; facts
  echo "TAR $TAR $(sha256sum "$TAR" | cut -d' ' -f1)"
  ;;
prepare)
  assert_sim
  TAR=$PACK/pack-${R:0:8}/cand.tar.gz; H=$(sha256sum "$TAR" | cut -d' ' -f1)
  RUNNER prepare --stage I350 --rev "$R" --tar "$TAR" --tar-sha256 "$H" --private-root "$SIM/ws-runs" --restore-workspace "$SIM/rw" --restore-host dev
  echo "prepare exit=$?"
  D=$(rundir); [ -n "$D" ] && node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); console.log("plan:", JSON.stringify({revision:p.revision, rehearsal:p.rehearsal, state:p.state, year:p.year, changes:p.changes, baselineDigest:p.baselineDigest, createdAt:p.createdAt, expiresAt:p.expiresAt, backupCapturedAt:p.backup&&p.backup.capturedAt, backupRestoredAt:p.backup&&p.backup.restoredAt, digest:p.digest}))' "$D/plan.json"
  facts
  ;;
neg-pre)
  assert_sim; D=$(rundir); RUN=$(basename "$D"); DIG=$(digest "$D"); echo "run=$RUN digest=$DIG"
  say "N1 apply with no approval (expect refusal before mutation)"; RUNNER apply --run-dir "$D"; echo "N1 exit=$?"
  say "N2 approval with a wrong digest (expect refusal)"; RUNNER approve --run-dir "$D" --digest "$(printf '%064d' 0)" --expires "$(date -u -d '+90 min' +%FT%TZ)"; echo "N2 exit=$?"
  say "N3 approval of THIS plan for an execution 4 days later (the 19 Feb -> 23 Feb case; expect refusal: outlives the plan and the backup)"; RUNNER approve --run-dir "$D" --digest "$DIG" --expires "$(date -u -d '+4 days' +%FT%TZ)"; echo "N3 exit=$?"
  say "N4 approval expiring after the backup freshness limit (capturedAt + 24 h - 20 min) but inside the plan's 24 h (expect refusal)"
  CAP=$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).backup.capturedAt)' "$D/plan.json")
  RUNNER approve --run-dir "$D" --digest "$DIG" --expires "$(date -u -d "$CAP + 1430 min" +%FT%TZ)"; echo "N4 exit=$?"
  say "N5 wrong revision (no pinned checkout for it)"; WRAP preflight 09acd432a00000000000000000000000000000ab I350; echo "N5 exit=$?"
  say "N6 stage/run mismatch (an I350 run named under I336)"; WRAP plan "$R" I336 "$RUN"; echo "N6 exit=$?"
  say "N7 state after the refusals (expect BASELINE)"; RUNNER state --run-dir "$D"; echo "N7 exit=$?"
  ls "$D"; facts
  ;;
approve)
  assert_sim; D=$(rundir); DIG=$(digest "$D")
  RUNNER approve --run-dir "$D" --digest "$DIG" --expires "$(date -u -d '+90 min' +%FT%TZ)"; echo "approve exit=$?"
  ;;
apply)
  assert_sim; D=$(rundir); facts
  RUNNER apply --run-dir "$D"; echo "apply exit=$?"
  RUNNER report --run-dir "$D"; echo "report exit=$?"
  RUNNER state --run-dir "$D"; echo "state exit=$?"
  RUNNER accept --run-dir "$D"; echo "accept exit=$?"
  facts
  ;;
post)
  assert_sim; D=$(rundir); RUN=$(basename "$D")
  say "P1 second apply of the accepted stage (expect refusal)"; RUNNER apply --run-dir "$D"; echo "P1 exit=$?"
  say "P2 capture after acceptance (expect refusal; no backup taken)"; before=$(ls "$SIM"/backups | wc -l); WRAP capture "$R" I350; echo "P2 exit=$? backups before=$before after=$(ls "$SIM"/backups | wc -l)"
  say "P3 plan after acceptance (expect refusal)"; WRAP plan "$R" I350 "$RUN"; echo "P3 exit=$?"
  say "P4 state after (expect the planned result present)"; RUNNER state --run-dir "$D"; echo "P4 exit=$?"
  facts
  ;;
g0)  # the G0 instrument exactly as the runbook gives it, from the simulated production checkout, against the simulated database
  assert_sim
  read -r OID SYSID < <(facts | sed -n 's/^identity db=afldb_simprod oid=\([0-9]*\) sysid=\([0-9]*\)$/\1 \2/p')
  echo "asserting afldb_simprod oid=$OID sysid=$SYSID"
  ( cd "$SIM/ops/${R:0:8}/cand" && set -a && . "$SIM/prodco/.env" && set +a && node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL \
      --expect-database afldb_simprod --expect-oid "$OID" --expect-sysid "$SYSID" --json ) | sed -E 's#postgres(ql)?://[^ "]+#<dsn>#g'; echo "G0 exit=${PIPESTATUS[0]}"
  ;;
facts) facts ;;
teardown)
  SIM=$SIM bash "$SRC/tools/v2/gap029-ops/sim/sim-teardown.sh"
  ss -ltn | awk '{print $4}' | grep -E ':5549[34]$' && echo "WARN still listening" || echo "ports 55493/55494 closed"
  ;;
*) echo "unknown phase"; exit 2 ;;
esac
