#!/usr/bin/env bash
# Follow-on 5 Dec 2026: sequence 348 -> 350 -> 332 DEV rehearsal (streamanator, isolated cluster only; no production contact;
# the DEV app service and its database are not touched). Source revision: origin/main f66286c3 (git archive, LF).
#   bash seq.sh <phase>...
#   phases: setup cluster template digestpre runner dry1 dry2 reh1 reh2 postdig i350plain i350post greena offseason c7 g0b stop
set -uo pipefail; export LC_ALL=C
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-followon-20261205-seq; C=$W/cand; E=$W/ev; P=$W/ev-private
OLD=/mnt/ssd/afldb-backlog-20261122b-348
OFF=/mnt/ssd/afldb-offhost-prod
export AFLDB_V2_PG_ROOT=$W-pg AFLDB_V2_PG_PORT=61655 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
PY=$OLD/venv/bin/python
S=$C/docs/v2/evidence/backlog-20261121/issue348-acquisition/sealed
RO=docs/v2/evidence/remediation-20261114/rollover
DUMPN=afldb_prod-20261205-022542.dump; DUMP=$W/in/$DUMPN
CHILD=$W/in/s2-child.json; CHILD_SHA=d6251609b12f48ad1c48a8bd33482820e606e123f9b12fa16a3769e6b7f15d6e
TAR_SHA=478d4f809204f329251e9f58d03f1ab8a7491cb51f710c90a5b27f51aea77afb
RECON=$S/reconciliation-annual-html-20261122.json; RECON_SHA=cf49f6a5671155c174d60497372fbf9c1fd15fce01bd9f0d3f3dab8619e0de4e
LABEL=annual-html-20261122
TPL=afldb_v2_seq5_tpl_test
mkdir -p "$E" "$P"; chmod 700 "$P"
strip() { sed -e 's/\x1b\[[0-9;]*[A-Za-z]//g' -e 's#postgres\(ql\)\?://[^ ]*#<dsn>#g'; }
IR() { (cd "$C" && node --import tsx tools/v2/isolated-pg.ts "$@"); }
fresh() { IR list 2>&1 | grep -q "^$1	" && IR drop-db "$1" --acknowledge-destroy "$1" 2>&1 | strip | tail -1; IR create-db "$1" --template "$TPL" 2>&1 | strip | tail -1; }
imp() { local db=$1; shift; IR run "$db" -- "$PY" tools/rebuild/draftguru/import_draftguru.py --label "$LABEL" --bridge "$CHILD" --no-seed "$@"; }
dig() { # dig <db> <outfile>: the sealed read-only surface digest SQL, as afldb_backup
  IR run "$1" -- bash -c "PGOPTIONS='-c default_transaction_read_only=on' $AFLDB_V2_PG_BIN/psql -X -q -At -F'|' -v ON_ERROR_STOP=1 \"\$AFLDB_BACKUP_DATABASE_URL\" -f $S/draftguru-surface-digest.sql" 2>&1 | strip | grep -v '^isolated-pg:' > "$2"
}

phase_setup() {
  echo "revision: $(cd "$C" && sha256sum ../in/cand-f66286c3.tar | cut -c1-64) cand-f66286c3.tar (git archive of f66286c3f1f061a2c5230ad9fe9a9c68614f562f)"
  [ -e "$C/.env" ] && { echo "STOP .env in checkout"; return 1; }
  [ -f "$OFF/.verified-$DUMPN" ] || { echo "STOP no .verified marker for $DUMPN"; return 1; }
  cp -a "$OFF/$DUMPN" "$OFF/$DUMPN.sha256" "$W/in/" && chmod 600 "$W/in/"*.dump*
  echo "sidecar: $(cut -c1-64 "$W/in/$DUMPN.sha256")"; echo "computed: $(sha256sum "$DUMP" | cut -c1-64)"
  [ "$(cut -c1-64 "$W/in/$DUMPN.sha256")" = "$(sha256sum "$DUMP" | cut -c1-64)" ] || { echo "STOP dump sha mismatch"; return 1; }
  cp -a "$OLD/in/s2-child.json" "$CHILD"; [ "$(sha256sum "$CHILD" | cut -c1-64)" = "$CHILD_SHA" ] && echo "child OK" || { echo "STOP child"; return 1; }
  cp -a "$OLD/seal/i348-transfer.tar" "$W/in/"; [ "$(sha256sum "$W/in/i348-transfer.tar" | cut -c1-64)" = "$TAR_SHA" ] && echo "tar OK" || { echo "STOP tar"; return 1; }
  mkdir -p "$W/stage" && tar -xf "$W/in/i348-transfer.tar" -C "$W/stage" && (cd "$W/stage" && sha256sum --quiet -c "$S/i348-transfer.SHA256SUMS") && echo "transfer 92 sums OK ($(find "$W/stage" -type f | wc -l) files)" || { echo "STOP sums"; return 1; }
  [ -d "$C/data/sources/draftguru/$LABEL" ] && { echo "STOP pages already in cand"; return 1; }
  mkdir -p "$C/data/sources/draftguru" && cp -a "$W/stage/data/sources/draftguru/$LABEL" "$C/data/sources/draftguru/"
  (cd "$C" && sed 's#  \./#  #' "$S/i348-transfer.SHA256SUMS" | grep "  data/" | sha256sum --quiet -c -) && echo "pages in cand OK" || { echo "STOP pages"; return 1; }
  [ "$(sha256sum "$RECON" | cut -c1-64)" = "$RECON_SHA" ] && cmp -s "$RECON" "$W/stage/in/reconciliation-$LABEL.json" && echo "reconciliation OK (= transfer copy)" || { echo "STOP recon"; return 1; }
  PYTHONDONTWRITEBYTECODE=1 "$PY" -c 'import psycopg,sys;print("python", sys.version.split()[0], "psycopg", psycopg.__version__)'
  (cd "$C" && PYTHONDONTWRITEBYTECODE=1 "$PY" tools/rebuild/draftguru/import_draftguru.py --label "$LABEL" --validate-only) 2>&1 | strip | tail -8
  echo "validate-only rc=${PIPESTATUS[0]}"
}
phase_cluster() {
  ss -ltnH "sport = :61655" | grep -q . && { echo "STOP port held"; return 1; }
  IR init 2>&1 | strip | tail -1 || return 1
  IR start > "$E/pg-start.out" 2>&1 < /dev/null; sleep 3
  IR roles 2>&1 | strip | tail -1
  IR status 2>&1 | strip | tail -2
}
phase_template() {
  IR create-db "$TPL" 2>&1 | strip | tail -1
  IR run "$TPL" -- node "$S/scripts/restore348.mjs" "$DUMP" "$(cut -c1-64 "$W/in/$DUMPN.sha256")" 2>&1 | strip | grep -v '^isolated-pg:'
  IR run "$TPL" -- node --import tsx tools/db/migrate.ts --target test 2>&1 | strip | tail -3
  IR run "$TPL" -- bash -c "$AFLDB_V2_PG_BIN/psql -X -q -At \"\$AFLDB_TEST_DATABASE_URL\" -c \"SELECT 'ledger=' || count(*) FROM afldb_meta.schema_migrations\" -c \"SELECT 'max_season=' || max(year) FROM seasons\" -c \"SELECT 'draft_picks_total=' || count(*) FROM draft_picks\" -c \"SELECT 'import_batches=' || count(*) FROM import_batches\"" 2>&1 | strip | grep -v '^isolated-pg:'
}
phase_digestpre() {
  dig "$TPL" "$E/digest-pre-20261205.txt"; cat "$E/digest-pre-20261205.txt"
  if diff -u "$S/expected-pre.txt" "$E/digest-pre-20261205.txt" > "$E/digest-pre.diff"; then echo "DIGEST pre (5 Dec dump) MATCHES sealed expected-pre"; else echo "DIGEST pre (5 Dec dump) DIFFERS from sealed expected-pre"; cat "$E/digest-pre.diff"; fi
}
phase_runner() {
  local RN=$W/runner ROOT=$W/runner/root; mkdir -p "$ROOT/in"; cp -a "$W/in/i348-transfer.tar" "$ROOT/in/"; ln -sfn "$C" "$ROOT/cand"
  umask 077
  IR run "$TPL" -- bash -c 'printf "AFLDB_BACKUP_DATABASE_URL=\"%s\"\nAFLDB_IMPORT_DATABASE_URL=\"%s\"\n" "$AFLDB_BACKUP_DATABASE_URL" "$AFLDB_IMPORT_DATABASE_URL" > '"$RN"'/fake.env' 2>&1 | grep -v "^isolated-pg:"
  export I348_ROOT=$ROOT I348_ENV_FILE=$RN/fake.env I348_EXPECT_DB=$TPL I348_EXPECT_HOST=$(hostname) I348_PYTHON=$PY
  echo "### sealed runner (unmodified, sha $(sha256sum "$S/i348-load.sh" | cut -c1-64)) verify against cand f66286c3"
  bash "$S/i348-load.sh" verify 2>&1 | strip | tail -3; echo "rc=${PIPESTATUS[0]}"
  echo "### sealed runner digest pre against the 5 Dec restore (read-only)"
  bash "$S/i348-load.sh" digest pre 2>&1 | strip | tail -2; echo "rc=${PIPESTATUS[0]}"
  shred -u "$RN/fake.env" 2>/dev/null || rm -f "$RN/fake.env"
}
phase_dry1() {
  fresh afldb_v2_seq5_dry1_test; rm -f "$E/guard-1.json"
  imp afldb_v2_seq5_dry1_test --dry-run --guard-report "$E/guard-1.json" > "$E/dry1.log" 2>&1; echo "dry1 rc=$?"
  strip < "$E/dry1.log" | grep -E "snapshot|persons|picks|bridge|reload guard|REFUSED|digest|parsed" | cut -c1-400
}
phase_dry2() {
  fresh afldb_v2_seq5_dry2_test; rm -f "$E/guard-2.json"
  imp afldb_v2_seq5_dry2_test --dry-run --guard-report "$E/guard-2.json" --reconciliation "$RECON" --reconciliation-sha256 "$RECON_SHA" > "$E/dry2.log" 2>&1; echo "dry2 rc=$?"
  strip < "$E/dry2.log" | grep -E "reload guard|REFUSED|digest|dry run|DRY|refus" | cut -c1-300
}
reh() {
  local n=$1; fresh "afldb_v2_seq5_reh${n}_test"; rm -f "$E/guard-reh$n.json"
  imp "afldb_v2_seq5_reh${n}_test" --guard-report "$E/guard-reh$n.json" --reconciliation "$RECON" --reconciliation-sha256 "$RECON_SHA" > "$E/reh$n.log" 2>&1; echo "reh$n rc=$?"
  strip < "$E/reh$n.log" | tail -25 | cut -c1-300
}
phase_reh1() { reh 1; }
phase_reh2() { reh 2; }
phase_postdig() {
  for n in 1 2; do dig "afldb_v2_seq5_reh${n}_test" "$E/digest-post-reh$n.txt"; done
  cat "$E/digest-post-reh1.txt"
  diff -u "$S/expected-post.txt" "$E/digest-post-reh1.txt" > "$E/digest-post.diff" && echo "reh1 post MATCHES sealed expected-post" || { echo "reh1 post DIFFERS from sealed expected-post"; cat "$E/digest-post.diff"; }
  cmp -s "$E/digest-post-reh1.txt" "$E/digest-post-reh2.txt" && echo "reh1 == reh2 (determinism)" || { echo "reh1 != reh2"; diff "$E/digest-post-reh1.txt" "$E/digest-post-reh2.txt"; }
}
open350() { # open350 <db> <evdir> <full|planonly>
  local db=$1 d=$2 mode=$3; mkdir -p "$d"
  IR run "$db" -- bash -c '
    set -u; E="$1"; MODE="$2"; T="node --import tsx tools/v2/issue350-season-open-production.ts"
    CHECK="node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL --json"
    export AFLDB_GAP029_DSN="$AFLDB_BACKUP_DATABASE_URL" AFLDB_GAP029_WRITE_DSN="$AFLDB_IMPORT_DATABASE_URL"
    run() { local n="$1"; shift; "$@" > "$E/$n.out" 2> "$E/$n.err"; local rc=$?; echo "== $n rc=$rc"; sed -E "s#postgres(ql)?://[^ ]+#<dsn>#g" "$E/$n.out" "$E/$n.err" | head -25; }
    node '"$RO"'/q-run.mjs '"$RO"'/q-public-effects.sql AFLDB_BACKUP_DATABASE_URL Etc/UTC > "$E/public-before.txt" 2>&1
    run check-before $CHECK
    run describe $T describe --out "$E/target.json"
    run baseline $T baseline --target "$E/target.json" --out "$E/baseline.json"
    run plan $T plan --target "$E/target.json" --rehearsal --out "$E/plan.json"
    [ "$MODE" = full ] || exit 0
    run apply $T apply --plan "$E/plan.json" --rehearsal --out "$E/apply.json"
    run verify $T verify --plan "$E/plan.json" --apply-record "$E/apply.json" --out "$E/verify.json"
    run state-after $T state --plan "$E/plan.json" --out "$E/state-after.json"
    run check-after $CHECK
    node '"$RO"'/q-run.mjs '"$RO"'/q-public-effects.sql AFLDB_BACKUP_DATABASE_URL Etc/UTC > "$E/public-after.txt" 2>&1
    echo "== public diff"; diff "$E/public-before.txt" "$E/public-after.txt"
    run plan2 $T plan --target "$E/target.json" --rehearsal --out "$E/plan2.json"
    run apply2 $T apply --plan "$E/plan2.json" --rehearsal --out "$E/apply2.json"
    run check-after2 $CHECK
  ' _ "$d" "$mode" 2>&1 | strip | grep -v '^isolated-pg:'
}
pcenv() { IR run "$1" -- bash -c 'printf "AFLDB_BACKUP_DATABASE_URL=\"%s\"\n" "$AFLDB_BACKUP_DATABASE_URL" > '"$2" 2>&1 | grep -v "^isolated-pg:"; }
phase_postcheck() { # the required read-only post-load check (outside the seal): pre = the 5 Dec template, post = reh2 (untouched after its load)
  local PC=$C/docs/v2/evidence/backlog-20261121/issue348-acquisition/i348-postload-check.sh; umask 077
  echo "postload-check sha256 $(sha256sum "$PC" | cut -c1-64)"
  rm -rf "$P/pc-pre" "$P/pc-post"
  pcenv "$TPL" "$W/pc-pre.env"; pcenv afldb_v2_seq5_reh2_test "$W/pc-post.env"
  I348_ENV_FILE=$W/pc-pre.env I348_EXPECT_DB=$TPL I348_EXPECT_HOST=$(hostname) bash "$PC" snap pre "$P/pc-pre" 2>&1 | strip | tail -3
  I348_ENV_FILE=$W/pc-post.env I348_EXPECT_DB=afldb_v2_seq5_reh2_test I348_EXPECT_HOST=$(hostname) bash "$PC" snap post "$P/pc-post" 2>&1 | strip | tail -3
  rm -f "$W/pc-pre.env" "$W/pc-post.env"
  bash "$PC" compare "$P/pc-pre" "$P/pc-post" 2>&1 | strip | tail -40; echo "compare rc=${PIPESTATUS[0]}"
}
# First attempt (evidence dirs i350-plain, i350-post348) ran from the git-less archive: the I350 tool refuses without `git rev-parse HEAD`.
# Re-run from gcand, a git checkout detached at f66286c3 (content identical to cand apart from __pycache__).
phase_i350plain() { local C=$W/gcand; fresh afldb_v2_seq5_plain_test; open350 afldb_v2_seq5_plain_test "$E/i350-plain-git" planonly; }
phase_i350post() { local C=$W/gcand; open350 afldb_v2_seq5_reh1_test "$E/i350-post348-git" full; }
gen() { (cd "$C" && python3 "$RO/repro/gen350.py" "$1" "$2"); }
vt() { IR run "$1" -- node node_modules/vitest/vitest.mjs run "$2" 2>&1 | strip | grep -v '^isolated-pg:'; }
phase_greena() { # G0c failure mode before the opening: nightly-shaped settle for 2027 on the plain (unopened) 5 Dec copy
  local C=$W/gcand
  gen A "$C/tests/integration/rem350-a.test.ts" || return 1
  vt afldb_v2_seq5_plain_test tests/integration/rem350-a.test.ts | tee "$E/greena.out" | tail -30
  rm -f "$C/tests/integration/rem350-a.test.ts"
}
phase_offseason() { # G0c shape after the opening: the off-season nightly (zero units) on the post-348, opened copy
  local C=$W/gcand
  gen N "$C/tests/integration/rem350-n.test.ts" || return 1
  vt afldb_v2_seq5_reh1_test tests/integration/rem350-n.test.ts | tee "$E/offseason.out" | tail -30
  rm -f "$C/tests/integration/rem350-n.test.ts"
}
phase_c7() {
  local C=$W/gcand
  IR run afldb_v2_seq5_reh1_test -- bash -c 'node --import tsx tools/v2/c7-observe.ts --season 2027 --since 2026-12-04T00:00:00Z --dsn-env AFLDB_BACKUP_DATABASE_URL --json; echo "c7 rc=$?"' 2>&1 | strip | grep -v '^isolated-pg:' | tail -40
}
phase_g0b() { # liveness reading of the owner-installed hourly check: LOCAL files on streamanator only; the check itself is not run
  crontab -l 2>/dev/null | grep -n "settle-check" || echo "no settle-check line in arm crontab"
  L=/home/arm/afldb-ops/state/settle-check.log
  [ -f "$L" ] && { echo "lines=$(wc -l < "$L")"; tail -6 "$L"; echo "non-zero since 2026-11-22:"; awk '$2!="rc=0"' "$L" | tail -5; } || echo "no $L"
  A=/home/arm/afldb-ops/state/alarms.log; [ -f "$A" ] && { echo "alarms.log lines=$(wc -l < "$A")"; grep -c "^AFLDB settle check failed" "$A"; } || echo "no alarms.log"
}
phase_stop() { IR stop 2>&1 | strip | tail -1; ss -ltnH "sport = :61655" | grep -q . && echo "still listening" || echo "stopped"; }
for ph in "$@"; do
  echo "=== $ph start $(date -u +%FT%TZ)"
  "phase_$ph" 2>&1 | tee -a "$E/run-$ph.log"
  rc=${PIPESTATUS[0]}
  echo "=== $ph rc=$rc $(date -u +%FT%TZ)"
  [ "$rc" = 0 ] || exit "$rc"
done
