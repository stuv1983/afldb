#!/usr/bin/env bash
# AFLDB-ISSUE-409, option A: run the REVIEWED, UNCHANGED ISSUE-333 O1 ceremony (tools/v2/issue333-coach-assignments-production.py) against the shared
# DEV database afldb_dev. One phase per call; every refusal is the ceremony's own or a STOP here.
#
#   prep <core.tar>              private checkout at R, npm ci, venv, core.tar hash check                          writes $OPS only
#   capture                      ONE read-only pg_dump of the target as afldb_backup + provenance sidecar + counts  writes $BDIR only
#                                + facts.txt, the restore fingerprint (dev-restore.sh facts, equal before and after the dump)
#   verify                       restore that dump into a private guarded cluster; count equality; restore evidence; sealed I333 evidence
#   plan                         target identity (measured, compared with the pinned identity) and the read-only NON-rehearsal plan; refuses any
#                                new-rows digest other than NEWROWS below (so do approve and apply)
#   show <plan>                  print a plan file's digest, expiry and figures again
#   approve <plan> <ref> <exp>   owner: approval.json pinned to the plan digest (exclusive create, read back)
#   state <plan> [any|baseline|present]     read-only classification
#   apply <plan>                 THE WRITE: 436 match_coaches rows + 1 import_batches row, one transaction
#   rollback <plan> <digest> <ref> [--commit]   exact reversal of that write (i409-rollback.py); without --commit it always rolls back
#   stop-verify                  stop the private verification cluster
#
# Read-only phases: capture, plan, state. The only phases that can write the target are apply and rollback --commit.
# Profile (I409_PROFILE): dev (default) = afldb_dev on 127.0.0.1:5432 with the pinned identity below; standin = a private rehearsal cluster whose
# database is NAMED afldb_dev, on a port 5593x, whose system identifier must differ from DEV's.
# DSNs are read from the profile's env file into the child's environment only: never argv, never printed. DEV's backup DSN says `localhost` and its
# import DSN `127.0.0.1`; the ceremony requires one host for both, so `localhost` is rewritten to `127.0.0.1` (same server) in the child environment.
set -u -o pipefail
export LC_ALL=C; umask 077
step() { echo "== $* $(date -u +%FT%TZ)"; }
stop() { echo "STOP: $1"; exit "${2:-1}"; }
PHASE=${1:?phase}; shift
R=5ef8bff7963cba1c97b2c1dedf727fb336c2be3e
CORE_SHA=9a989fdcf7177cff24bbedcd0ee4559b772ebc452c05dab331e128859e4db080
NEWROWS=4e7ca699128b60afb6969f9f0d503ac118dd6a216a1d622755ba13a2cf12e808   # which coach goes to which side of which 2026 match
ROLLBACK_SHA=bcc58a9d8b450a724a818b320078c50ff7534582d9e53ffe495a43edaf54df6c
RESTORE_SHA=94f49224de022209bbdfadbb8af01f5d1e4d434c05c4e39f7c1a6e4724f53e83
DEV_SYSID=7673872117032104869; DEV_OID=202860
PROFILE=${I409_PROFILE:-dev}
OPS=${I409_OPS:-/mnt/ssd/afldb-409-dev}
HERE=$(cd "$(dirname "$0")" && pwd)
CAND=$OPS/co; EV=$OPS/evidence-$PROFILE; BDIR=${I409_BDIR:-$OPS/backup-$PROFILE}; IN=$OPS/in
VPORT=${I409_VERIFY_PORT:-55990}
PGBIN=/usr/lib/postgresql/16/bin; PY=$CAND/.venv/bin/python; TOOL=tools/v2/issue333-coach-assignments-production.py
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
unset NODE_OPTIONS NODE_PATH DATABASE_URL AFLDB_TEST_DATABASE_URL AFLDB_GAP029_DSN AFLDB_GAP029_WRITE_DSN
case "$PROFILE" in
  dev) ENVF=/home/arm/projects/afldb/.env; XPORT=5432; XSYS=$DEV_SYSID; XOID=$DEV_OID; XCLUSTER=16/main; XHOST=streamanator ;;
  standin) ENVF=${I409_STANDIN_ENV:?}; . "${I409_STANDIN_ID:?}"; XHOST=streamanator   # sets XPORT XSYS XOID XCLUSTER
    [[ "$XPORT" =~ ^5593[0-9]$ ]] && [ "$XSYS" != "$DEV_SYSID" ] || stop "stand-in profile must be a private cluster on 5593x, never DEV" 2 ;;
  *) stop "unknown profile" 2 ;;
esac
[ "$(hostname)" = "$XHOST" ] && [ "$(id -un)" = arm ] || stop "unexpected host or user" 3
strip() { sed 's/\x1b\[[0-9;]*m//g' | grep -viE 'postgres(ql)?://|password='; }
dsn() { sed -n "s/^$1=//p" "$ENVF" | tail -1 | sed 's/^"\(.*\)"$/\1/; s/@localhost:/@127.0.0.1:/'; }
clean_co() { cd "$CAND" 2>/dev/null || stop "no checkout: run prep" 3
  [ "$(git rev-parse HEAD)" = "$R" ] && [ -z "$(git status --porcelain)" ] || stop "checkout is not clean at $R" 3; }
pgenv() { local re='^postgres(ql)?://([^:/@]+):([^@]*)@([^:/]+):([0-9]+)/([^?]+)' d; d=$(dsn "$1")
  [[ $d =~ $re ]] || stop "$1 missing or of an unexpected form (value not printed)" 2
  PGUSER=${BASH_REMATCH[2]}; PGHOST=${BASH_REMATCH[4]}; PGPORT=${BASH_REMATCH[5]}; PGDATABASE=${BASH_REMATCH[6]}
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[3]//\%/\\x}"
  [ "$PGUSER@$PGHOST:$PGPORT/$PGDATABASE" = "$2@127.0.0.1:$XPORT/afldb_dev" ] || stop "$1 is not $2@127.0.0.1:$XPORT/afldb_dev" 2
  export PGUSER PGHOST PGPORT PGDATABASE PGPASSWORD PGCONNECT_TIMEOUT=10; }
q() { PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=60000 -c lock_timeout=2000' "$PGBIN/psql" -X -q -At -F "$(printf '\t')" -v ON_ERROR_STOP=1 "$@"; }
ident() { q -c "SELECT current_database(), current_user, (SELECT oid FROM pg_database WHERE datname=current_database()), (SELECT system_identifier FROM pg_control_system()), current_setting('cluster_name'), current_setting('transaction_read_only'), current_setting('server_version')"; }
ledger() { q -c 'SELECT name, checksum FROM afldb_meta.schema_migrations ORDER BY name COLLATE "C"'; }
quiet() { [ "$PROFILE" = dev ] || return 0
  local u; for u in afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service afldb-settle-afltables.service; do
    case "$(systemctl is-active "$u" 2>/dev/null)" in active|activating|reloading) stop "writer $u is running; retry when it has finished" 4;; esac; done
  pgrep -f 'tools/db/migrate\.ts|pg_restore .*afldb_dev' >/dev/null && stop "a migration or restore is running" 4; return 0; }
one_plan() { PLAN=$(readlink -f -- "${1:?plan.json}") && [ -f "$PLAN" ] || stop "plan file missing" 3; }
DR=$HERE/../../dev-restore/scripts/dev-restore.sh
pinned() { [ "$(sha256sum "$1" 2>/dev/null | cut -d' ' -f1)" = "$2" ] || stop "$(basename "$1") is not the pinned file" 3; }
rows_ok() { "$PY" - "$1" "$NEWROWS" <<'PYEOF' || stop "the plan's new-rows digest is not the approved $NEWROWS: do not approve or apply it" 6
import json, sys
p = json.load(open(sys.argv[1])); sys.exit(0 if p["newRows"]["digest"] == sys.argv[2] and p["newRows"]["count"] == 436 and p["newRows"]["matches"] == 218 else 1)
PYEOF
}
show() { "$PY" - "$1" <<'PYEOF'
import json, sys
p = json.load(open(sys.argv[1])); n = p["newRows"]; b = p["baseline"]["operation"]
print("PLAN-FILE", sys.argv[1]); print("PLAN-DIGEST", p["digest"]); print("EXPIRES", p["expiresAt"], "REVISION", p["revision"], "REHEARSAL", p["rehearsal"])
print("NEW-ROWS", n["count"], "MATCHES", n["matches"], "NEW-ROWS-DIGEST", n["digest"])
print("STORED match_coaches", b["matchCoaches"]["rows"], "coaches", b["coaches"]["rows"], "matches2026", b["matches2026"]["rows"], "coachOverrides", b["coachOverrides"]["rows"])
print("READ-SESSION", json.dumps(p["readSession"], sort_keys=True)); print("PER-COACH", json.dumps(n["perCoach"], sort_keys=True))
PYEOF
}
serving() { [ "$PROFILE" = dev ] && echo "serving release: $(basename "$(readlink -f /home/arm/afldb-releases/current)")"; return 0; }
IR() { (cd "$CAND" && AFLDB_V2_PG_ROOT=$OPS/verify-pg-$PROFILE AFLDB_V2_PG_BIN=$PGBIN AFLDB_V2_PG_PORT=$VPORT node --import tsx tools/v2/isolated-pg.ts "$@") 2>&1 | strip; return "${PIPESTATUS[0]}"; }
KIT=docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts/counts.mjs

case "$PHASE" in
prep)
  CORE=${1:?core.tar}; [ ! -e "$CAND" ] || stop "$CAND exists" 3
  install -d -m 700 "$OPS" "$IN" || stop mkdir
  cp "$CORE" "$IN/core.tar" && [ "$(sha256sum "$IN/core.tar" | cut -d' ' -f1)" = "$CORE_SHA" ] || stop "core.tar sha256 mismatch" 3
  git clone -q --no-checkout https://github.com/stuv1983/afldb.git "$CAND" && git -C "$CAND" checkout -q --detach "$R" || stop clone 3
  cd "$CAND" && npm ci --no-audit --no-fund --loglevel=error > "$OPS/npm-ci.txt" 2>&1 || stop "npm ci" 3
  python3.12 -m venv .venv && .venv/bin/python -m pip install -q --isolated --require-hashes --no-deps --only-binary=:all: -r tools/rebuild/python-runtime.requirements.txt || stop venv 3
  clean_co; echo "checkout $(git rev-parse HEAD) clean; node $(node -v); $("$PY" -c 'import sys,psycopg;print("python",sys.version.split()[0],"psycopg",psycopg.__version__)')"; echo PREP-OK ;;
capture)
  clean_co; quiet; pinned "$DR" "$RESTORE_SHA"; serving; [ ! -e "$BDIR" ] || stop "$BDIR exists; choose a new I409_BDIR" 3
  pgenv AFLDB_BACKUP_DATABASE_URL afldb_backup
  step "identity and ledger (read-only session)"; I=$(ident) || stop identity 5; echo "$I"
  IFS=$'\t' read -r D U OID SYS CL RO VER <<< "$I"
  [ "$D/$U/$OID/$SYS/$CL/$RO" = "afldb_dev/afldb_backup/$XOID/$XSYS/$XCLUSTER/on" ] || stop "identity differs from the pinned target" 5
  L1=$(ledger) || stop ledger 5; N=$(wc -l <<< "$L1"); LAST=$(tail -1 <<< "$L1" | cut -f1)
  [ "$N $LAST" = "120 120_data_issue_adjudications.sql" ] || stop "ledger is $N $LAST, this packet was reviewed at 120" 5
  install -d -m 700 "$BDIR" || stop mkdir 6
  DR_ENV=$ENVF bash "$DR" facts afldb_dev "$BDIR/facts.txt" || stop "restore fingerprint" 7
  STAMP=$(date -u +%Y%m%dT%H%M%SZ); NAME=afldb_dev-$STAMP; T0=$(date -u +%FT%T.%6NZ)
  step "pg_dump (single read-only snapshot)"
  PGOPTIONS='-c default_transaction_read_only=on' PGAPPNAME=afldb-i409-backup timeout --kill-after=30 900 "$PGBIN/pg_dump" --format=custom --compress=6 --no-owner \
    --lock-wait-timeout=5s --file="$BDIR/$NAME.dump" 2> "$BDIR/pg-dump.stderr" || stop "pg_dump failed; see $BDIR/pg-dump.stderr" 7
  T1=$(date -u +%FT%T.%6NZ); [ -s "$BDIR/pg-dump.stderr" ] && stop "pg_dump wrote to stderr" 7
  DR_ENV=$ENVF bash "$DR" facts afldb_dev "$BDIR/facts-after.txt" || stop "restore fingerprint" 7
  cmp -s "$BDIR/facts.txt" "$BDIR/facts-after.txt" || { diff "$BDIR/facts.txt" "$BDIR/facts-after.txt"; stop "DEV was written to during the capture (lines above): use a new I409_BDIR and capture again" 8; }
  L2=$(ledger) || stop ledger 5; [ "$L1" = "$L2" ] || stop "ledger changed during the capture" 8
  printf '%s\n' "$L1" > "$BDIR/ledger.tsv"
  ( unset PGPASSWORD; export AFLDB_BACKUP_DATABASE_URL; AFLDB_BACKUP_DATABASE_URL=$(dsn AFLDB_BACKUP_DATABASE_URL); node "$KIT" AFLDB_BACKUP_DATABASE_URL live ) > "$BDIR/live-counts.json" || stop counts 5
  unset PGPASSWORD
  SHA=$(sha256sum "$BDIR/$NAME.dump" | cut -d' ' -f1); TOC=$("$PGBIN/pg_restore" --list "$BDIR/$NAME.dump" | grep -cv '^;')
  B=$BDIR NAME=$NAME T0=$T0 T1=$T1 D=$D U=$U OID=$OID SYS=$SYS CL=$CL VER=$VER XHOST=$XHOST SHA=$SHA TOC=$TOC node -e '
    const fs=require("node:fs"),e=process.env; const ledger=fs.readFileSync(e.B+"/ledger.tsv","utf8").trimEnd().split("\n").map(l=>{const [name,checksum]=l.split("\t");return{name,checksum};});
    fs.writeFileSync(`${e.B}/${e.NAME}.provenance.json`,JSON.stringify({format:"afldb.v2.capture-provenance.2",decision:"ISSUE409-DEV",source_identity:{host:e.XHOST,database:e.D,role:e.U,cluster:e.CL,version:e.VER,database_oid:e.OID,system_identifier:e.SYS},
      captured_start_utc:e.T0,captured_end_utc:e.T1,observed_ledger:ledger,ledger_unchanged_across_capture:true,archive:e.NAME+".dump",archive_sha256:e.SHA,archive_toc_entries:Number(e.TOC),
      restore_status:"Unverified at capture; see verify."},null,2)+"\n",{flag:"wx",mode:0o600});' || stop sidecar 9
  ( cd "$BDIR" && sha256sum "$NAME.dump" "$NAME.provenance.json" live-counts.json ledger.tsv facts.txt > SHA256SUMS )
  echo "dump $BDIR/$NAME.dump sha256 $SHA toc $TOC"; echo CAPTURE-OK ;;
verify)
  clean_co; (cd "$BDIR" && sha256sum -c --quiet SHA256SUMS) || stop "backup checksums" 3
  install -d -m 700 "$EV"; [ ! -e "$EV/backup-I333.json" ] || stop "evidence exists in $EV" 3
  DUMP=$(ls "$BDIR"/afldb_dev-*.dump); PROV=${DUMP%.dump}.provenance.json; SHA=$(sha256sum "$DUMP" | cut -d' ' -f1); TOC=$("$PGBIN/pg_restore" --list "$DUMP" | grep -cv '^;')
  ss -H -ltn "sport = :$VPORT" | grep -q . && [ ! -e "$OPS/verify-pg-$PROFILE" ] && stop "port $VPORT is in use" 3
  VDB=afldb_v2_i409vfy_$(basename "$DUMP" .dump | tr -dc 0-9)_test
  IR init && IR start && IR roles && IR create-db "$VDB" || stop "private cluster" 5
  step restore; IR run "$VDB" -- node docs/v2/evidence/issue350-readiness-20261221/scripts/restore-dump.mjs "$DUMP" "$SHA" | tee "$EV/restore.txt"; [ "${PIPESTATUS[0]}" = 0 ] || stop restore 5
  grep -q 'pg_restore exit=0 .*stderrLines=0' "$EV/restore.txt" || stop "restore not clean" 5
  RAT=$(date -u +%FT%T.%3NZ)
  IR run "$VDB" -- node "$KIT" AFLDB_TEST_DATABASE_URL restored | grep -v '^isolated-pg:' > "$EV/restored-counts.json" || stop counts 5
  node -e 'const fs=require("fs");const [a,b]=process.argv.slice(1).map(f=>JSON.parse(fs.readFileSync(f)));let bad=a.ledger.n!==b.ledger.n||a.ledger.last!==b.ledger.last;for(const t in a.counts)if(a.counts[t]!==b.counts[t]){bad=true;console.log("DIFF",t,a.counts[t],b.counts[t]);}console.log(bad?"COUNTS DIFFER":`counts equal on ${Object.keys(a.counts).length} tables; ledger ${b.ledger.n}`);process.exit(bad?1:0)' "$BDIR/live-counts.json" "$EV/restored-counts.json" || stop "restored counts differ from the live read" 5
  printf '{"host":"127.0.0.1","port":%s,"database":"afldb_dev","user":"afldb_backup","systemIdentifier":"%s","databaseOid":"%s","clusterName":"%s","databaseComment":null}\n' "$XPORT" "$XSYS" "$XOID" "$XCLUSTER" > "$EV/target.json"
  A=tools/v2/gap029-assemble-restore-evidence.ts
  step "restore evidence and sealed I333 evidence"
  IR run "$VDB" -- node --import tsx "$A" restore-evidence --provenance "$PROV" --dump "$DUMP" --dump-sha256 "$SHA" --restored-at "$RAT" --toc-entries "$TOC" --production-target "$EV/target.json" --out "$EV/restore-evidence.json" || stop "restore evidence" 6
  AFLDB_PYTHON=$PY IR run "$VDB" -- node --import tsx "$A" assemble --stage I333 --production-target "$EV/target.json" --dump "$DUMP" --dump-sha256 "$SHA" --restore-evidence "$EV/restore-evidence.json" --work-dir "$EV/work" --core-tar "$IN/core.tar" --out "$EV/backup-I333.json" || stop assemble 7
  clean_co; echo VERIFY-OK ;;
plan)
  clean_co; quiet; pgenv AFLDB_BACKUP_DATABASE_URL afldb_backup
  step "target identity (read-only session)"; I=$(ident) || stop identity 5; echo "$I"; unset PGPASSWORD
  [ "$(cut -f1-6 <<< "$I" | tr '\t' '/')" = "afldb_dev/afldb_backup/$XOID/$XSYS/$XCLUSTER/on" ] || stop "identity differs from the pinned target" 5
  S=$(date -u +%Y%m%dT%H%M%SZ); OUT=$EV/plan-$S.json; DUMP=$(ls "$BDIR"/afldb_dev-*.dump)
  export AFLDB_GAP029_DSN; AFLDB_GAP029_DSN=$(dsn AFLDB_BACKUP_DATABASE_URL)
  step "ceremony plan (read-only, NON-rehearsal)"
  "$PY" "$TOOL" plan --target "$EV/target.json" --core-tar "$IN/core.tar" --staging-dir "$EV/staging-$S" --backup "$EV/backup-I333.json" --backup-file "$DUMP" --restore-evidence "$EV/restore-evidence.json" --out "$OUT" || stop "plan refused" 6
  unset AFLDB_GAP029_DSN
  show "$OUT"
  rows_ok "$OUT"; clean_co; echo PLAN-OK ;;
show) one_plan "${1:-}"; clean_co; show "$PLAN" ;;
approve)
  one_plan "${1:-}"; clean_co; rows_ok "$PLAN"
  "$PY" - "$PLAN" "$R" "${2:?reference}" "${3:?expires YYYY-MM-DDTHH:MM:SSZ}" "$EV/approval.json" <<'PYEOF' || stop "no approval was created" 3
import json, os, sys
from datetime import datetime, timezone
f, r, ref, exp, out = sys.argv[1:]; p = json.load(open(f)); now = datetime.now(timezone.utc)
e = datetime.strptime(exp, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
if not ref.strip() or not now < e <= datetime.fromisoformat(p["expiresAt"].replace("Z", "+00:00")) or p["revision"] != r or p["rehearsal"]:
    sys.exit("approval refused: empty reference, expiry past or beyond the plan's, another revision, or a rehearsal plan")
a = {"planDigest": p["digest"], "operation": p["operation"], "target": p["target"], "revision": r, "reference": ref, "coreTarSha256": p["coreTar"]["sha256"],
     "approvedAt": now.isoformat(timespec="milliseconds").replace("+00:00", "Z"), "expiresAt": exp}
with os.fdopen(os.open(out, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as h:
    h.write(json.dumps(a, indent=1, sort_keys=True) + "\n")
assert json.load(open(out)) == a
print("APPROVAL-OK plan", a["planDigest"], "expires", exp)
PYEOF
  ;;
state)
  one_plan "${1:-}"; clean_co; WANT=${2:-any}
  export AFLDB_GAP029_DSN; AFLDB_GAP029_DSN=$(dsn AFLDB_BACKUP_DATABASE_URL)
  O=$("$PY" "$TOOL" state --plan "$PLAN" --out "$EV/state-$(date -u +%Y%m%dT%H%M%SZ).json"); RC=$?; printf '%s\n' "$O"; echo "state exit $RC"; [ "$RC" = 0 ] || exit "$RC"
  case "$WANT" in any) ;; baseline) grep -q '^STATE BASELINE' <<< "$O" || stop "verdict is not BASELINE" 7 ;; present) grep -q '^STATE PLANNED RESULT PRESENT' <<< "$O" || stop "verdict is not PLANNED RESULT PRESENT" 7 ;; *) stop "bad expectation" 2 ;; esac
  echo "VERDICT-OK $WANT" ;;
apply)
  one_plan "${1:-}"; clean_co; quiet; [ -f "$EV/approval.json" ] || stop "no approval" 3; rows_ok "$PLAN"; serving
  H=$(date +%H%M); [[ "$H" < 0230 || "$H" > 0544 ]] || stop "host time $H is inside 02:30-05:44 (possible 03:00 reboot, nightly settle)" 4
  export AFLDB_GAP029_DSN AFLDB_GAP029_WRITE_DSN; AFLDB_GAP029_DSN=$(dsn AFLDB_BACKUP_DATABASE_URL); AFLDB_GAP029_WRITE_DSN=$(dsn AFLDB_IMPORT_DATABASE_URL)
  step APPLY
  "$PY" "$TOOL" apply --plan "$PLAN" --approval "$EV/approval.json" --backup-file "$(ls "$BDIR"/afldb_dev-*.dump)" --restore-evidence "$EV/restore-evidence.json" --out "$EV/apply-$(date -u +%Y%m%dT%H%M%SZ).json"; RC=$?
  echo "apply exit $RC (0 COMMITTED_VERIFIED, 1 REFUSED_BEFORE_MUTATION, 2 ROLLED_BACK, 3-5 see the tool header). Always run state next; never re-run apply first."; exit $RC ;;
rollback)
  one_plan "${1:-}"; clean_co; quiet; pinned "$HERE/i409-rollback.py" "$ROLLBACK_SHA"; shift
  export AFLDB_GAP029_WRITE_DSN; AFLDB_GAP029_WRITE_DSN=$(dsn AFLDB_IMPORT_DATABASE_URL)
  step ROLLBACK; "$PY" "$HERE/i409-rollback.py" "$CAND" "$PLAN" "$@"; RC=$?; echo "rollback exit $RC"; exit $RC ;;
stop-verify) IR stop ;;
*) stop "unknown phase" 2 ;;
esac
step "DONE $PHASE"
