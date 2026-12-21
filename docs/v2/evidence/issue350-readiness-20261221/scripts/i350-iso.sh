#!/usr/bin/env bash
# AFLDB-ISSUE-350 readiness rehearsal, 21 Dec 2026: ISOLATED COPIES ONLY (streamanator, disposable cluster 127.0.0.1:61721, databases
# afldb_v2_i350*_test restored from the verified off-host production copy of 21 Dec). Nothing here contacts production, the DEV app
# service or the shared DEV database. The tool under test runs from a CLEAN GIT CHECKOUT of the revision production serves
# (7d92042f, per the records; re-derived on 19/23 Feb) because the I350 tool refuses without `git rev-parse HEAD` and binds the plan to it.
#   bash i350-iso.sh <phase>...
#   phases: setup cluster template facts open repeat faults nightly reverse stop
set -uo pipefail; export LC_ALL=C
export PATH=/home/arm/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-i350-20261221; SRC=$W/src; ALT=$W/alt; S=$W/scripts; E=$W/ev; P=$W/ev-private; TMP=$W/tmp
R=7d92042fd11010eaa20966e2f49ae7a93e286568; ALT_R=3d3b89fbe0e76187e4f11e1792a8700e7d078ceb
OFF=/mnt/ssd/afldb-offhost-prod; DUMPN=afldb_prod-20261221-022501.dump; DUMP=$W/in/$DUMPN
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_PORT=61721 AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin
PGBIN=$AFLDB_V2_PG_BIN; RO=docs/v2/evidence/remediation-20261114/rollover
TPL=afldb_v2_i350_tpl_test
R8_IDS='[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]'
mkdir -p "$E" "$P" "$TMP"; chmod 700 "$P" "$TMP"
strip() { sed -e 's/\x1b\[[0-9;]*[A-Za-z]//g' -e 's#postgres\(ql\)\?://[^ "]*#<dsn>#g'; }
IR() { (cd "$SRC" && node --import tsx tools/v2/isolated-pg.ts "$@"); }
fresh() { IR list 2>&1 | grep -q "^$1	" && IR drop-db "$1" --acknowledge-destroy "$1" 2>&1 | strip | tail -1; IR create-db "$1" --template "$TPL" 2>&1 | strip | tail -1; }
# ro <db> <sql-file>: read-only psql as afldb_backup
ro() { IR run "$1" -- bash -c "PGOPTIONS='-c default_transaction_read_only=on' $PGBIN/psql -X -q -At -F'|' -v ON_ERROR_STOP=1 \"\$AFLDB_BACKUP_DATABASE_URL\" -f $2" 2>&1 | strip | grep -v '^isolated-pg:'; }
# own <db> <sql-file>: a FAULT INJECTION or reversal as afldb_owner, one transaction (disposable copies only)
own() { IR run "$1" -- bash -c "$PGBIN/psql -X -q -At -v ON_ERROR_STOP=1 --single-transaction \"\$AFLDB_OWNER_DATABASE_URL\" -f $2" 2>&1 | strip | grep -v '^isolated-pg:'; }
sqlf() { local f=$TMP/$1.sql; cat > "$f"; echo "$f"; }
# tool <db> <evdir> <name> <args...>: the I350 tool from $TOOLCO (default the pinned checkout). GSEL=wrongdb:<name> points the read DSN at
# another database; GW=backup makes the write DSN the afldb_backup role. Prints rc and the (DSN-stripped) output.
tool() {
  local db=$1 d=$2 n=$3; shift 3; mkdir -p "$d"
  IR run "$db" -- bash -c '
    d=$1; n=$2; shift 2
    export AFLDB_GAP029_DSN="$AFLDB_BACKUP_DATABASE_URL" AFLDB_GAP029_WRITE_DSN="$AFLDB_IMPORT_DATABASE_URL"
    case "${GSEL:-}" in wrongdb:*) AFLDB_GAP029_DSN="${AFLDB_BACKUP_DATABASE_URL%/*}/${GSEL#wrongdb:}";; esac
    [ "${GW:-}" = backup ] && AFLDB_GAP029_WRITE_DSN="$AFLDB_BACKUP_DATABASE_URL"
    cd "${TOOLCO:-'"$SRC"'}" && node --import tsx tools/v2/issue350-season-open-production.ts "$@" > "$d/$n.out" 2>&1; echo "rc=$?"' _ "$d" "$n" "$@" 2>&1 | strip | grep -v '^isolated-pg:' | sed "s/^/$n /"
  strip < "$d/$n.out" | sed "s/^/  $n| /" | head -12
}
check() { # check <db> <evdir> <name> [extra args]: the G0 instrument, read-only, as afldb_backup
  local db=$1 d=$2 n=$3; shift 3; mkdir -p "$d"
  IR run "$db" -- bash -c 'd=$1; n=$2; shift 2; cd '"$SRC"' && node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL --json "$@" > "$d/$n.json" 2> "$d/$n.err"; echo "rc=$?"' _ "$d" "$n" "$@" 2>&1 | strip | grep -v '^isolated-pg:' | sed "s/^/$n /"
  node -e 'try{const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log("  verdict",j.verdict,"exit",j.exitCode,"seasonRow",j.seasonRow,"clubsToChange",j.clubsToChange,"orgsToChange",j.orgsToChange,"identityResolvedForYear",j.identityResolvedForYear,"lists",j.listPrevious+"/"+j.listYear,"maxYear",j.maxYear,"ledger",j.identity.ledger,"batches",j.importBatches.n,"digest",j.surfaceDigest,"problems",JSON.stringify(j.problems))}catch(e){console.log("  (no json)")}' "$d/$n.json"
  strip < "$d/$n.err" | head -3 | sed "s/^/  $n.err| /"
}
pj() { [ -f "$1" ] || { echo "(no record $(basename "$1"): the tool wrote none)"; return 0; }; node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const k=process.argv.slice(2); for (const p of k) console.log(p+"="+JSON.stringify(p.split(".").reduce((o,x)=>o==null?o:o[x], j)))' "$@"; }
batches() { local f; f=$(sqlf nb <<< "SELECT count(*) FROM import_batches;"); ro "$1" "$f"; }

phase_setup() {
  [ -e "$SRC" ] && { echo "STOP $SRC exists"; return 1; }
  umask 077; mkdir -p "$W/in"
  git clone -q /home/arm/projects/afldb "$SRC" && git -C "$SRC" checkout -q --detach "$R" || return 1
  git clone -q /home/arm/projects/afldb "$ALT" && git -C "$ALT" checkout -q --detach "$ALT_R" || return 1
  echo "copying node_modules (lockfile $(sha256sum "$SRC/package-lock.json" | cut -c1-12) = DEV checkout $(sha256sum /home/arm/projects/afldb/package-lock.json | cut -c1-12))"
  cmp -s "$SRC/package-lock.json" /home/arm/projects/afldb/package-lock.json || { echo "STOP lockfile differs"; return 1; }
  mkdir -p "$W/deps" && cp -a /home/arm/projects/afldb/node_modules "$W/deps/node_modules" || return 1
  for c in "$SRC" "$ALT"; do ln -s "$W/deps/node_modules" "$c/node_modules"; echo node_modules >> "$c/.git/info/exclude"; done
  echo "src HEAD $(git -C "$SRC" rev-parse HEAD) clean=$(git -C "$SRC" status --porcelain | wc -l); alt HEAD $(git -C "$ALT" rev-parse HEAD) clean=$(git -C "$ALT" status --porcelain | wc -l)"
  [ -f "$OFF/.verified-$DUMPN" ] || { echo "STOP no .verified marker for $DUMPN"; return 1; }
  cp -a "$OFF/$DUMPN" "$OFF/$DUMPN.sha256" "$W/in/" && chmod 600 "$W/in/"*
  echo "dump $DUMPN sidecar $(cut -c1-64 "$W/in/$DUMPN.sha256") computed $(sha256sum "$DUMP" | cut -c1-64) bytes $(stat -c %s "$DUMP")"
  [ "$(cut -c1-64 "$W/in/$DUMPN.sha256")" = "$(sha256sum "$DUMP" | cut -c1-64)" ] || { echo "STOP dump sha mismatch"; return 1; }
  echo "--- pins at R (sha256, LF as committed)"
  (cd "$SRC" && sha256sum tools/v2/issue350-season-open-production.ts tools/v2/season-opening-check.ts src/lib/rollover/season-opening.ts \
     tools/v2/gap029-common.ts data/reference/seasons.json data/reference/clubs.json tools/v2/gap029-ops/prod-stage.sh \
     tools/v2/gap029-ops/profile.production.env tools/maintenance/revalidate-season.ts src/lib/acquisition/settle-afl-api.ts \
     data/reference/source-families.json data/reference/afl-api-identities.json)
  echo "R8 pins: season-opening-check 5ebd2ef8..., prod-stage.sh f8ff92fe..., profile 9bee98b5..., revalidate-season 79686485..."
}
phase_cluster() {
  ss -ltnH "sport = :61721" | grep -q . && { echo "STOP port held"; return 1; }
  IR init 2>&1 | strip | tail -1 || return 1
  IR start > "$E/pg-start.out" 2>&1 < /dev/null; sleep 3
  IR roles 2>&1 | strip | tail -1; IR status 2>&1 | strip | tail -2
}
phase_template() {
  IR create-db "$TPL" 2>&1 | strip | tail -1
  IR run "$TPL" -- node "$S/restore-dump.mjs" "$DUMP" "$(cut -c1-64 "$W/in/$DUMPN.sha256")" 2>&1 | strip | grep -v '^isolated-pg:'
}
phase_facts() { # A: baseline facts on the untouched template (read-only)
  local f; f=$(sqlf facts <<'SQL'
SELECT 'identity', current_database(), current_setting('server_version_num'), (SELECT count(*) FROM afldb_meta.schema_migrations), (SELECT max(name) FROM afldb_meta.schema_migrations);
SELECT 'seasons', count(*), min(year), max(year), string_agg(year || ':' || status, ',' ORDER BY year) FILTER (WHERE year >= 2024) FROM seasons;
SELECT 'clubs_current', count(*) FILTER (WHERE is_current_afl_club), count(*) FILTER (WHERE is_current_afl_club AND last_season = 2026), count(*) FILTER (WHERE last_season >= 2027), count(*) FROM clubs;
SELECT 'orgs', count(*), count(*) FILTER (WHERE last_season = 2026), count(*) FILTER (WHERE last_season >= 2027) FROM club_organizations;
SELECT 'identity_2027_resolved', count(*) FILTER (WHERE afldb_identity_for_season(o.id, 2027::smallint) IS NOT NULL), count(*) FROM club_organizations o;
SELECT 'lists', (SELECT count(*) FROM afldb_season_list_clubs(2026::smallint)), (SELECT count(*) FROM afldb_season_list_clubs(2027::smallint));
SELECT 'fixtures_2027', round_type, min(round_number), max(round_number), count(*) FROM fixtures WHERE season = 2027 GROUP BY round_type ORDER BY min(round_number);
SELECT 'fixtures_2027_dates', min(match_date), max(match_date), count(*) FROM fixtures WHERE season = 2027;
SELECT 'matches_2027', count(*) FROM matches WHERE season = 2027;
SELECT 'staging_afl_api_match_2027', count(*) FROM staging.afl_api_match WHERE season = 2027;
SELECT 'import_batches', count(*), max(id) FROM import_batches;
SELECT 'last_settle_batch', id, tool, status, started_at, left(notes, 120) FROM import_batches WHERE tool LIKE '%settle%' ORDER BY id DESC LIMIT 3;
SELECT 'draft_picks', count(*) FROM draft_picks;
SELECT 'sources_manual_admin_edit', count(*) FROM sources WHERE key = 'manual_admin_edit';
SQL
)
  ro "$TPL" "$f"
  echo "--- G0 instrument on the template (expect exit 10 NOT_OPEN)"; check "$TPL" "$E/a-baseline" check-template
  echo "--- historical digest (template)"; ro "$TPL" "$S/hist-digest.sql" | tee "$E/a-baseline/hist-template.txt"
}
phase_open() { # B, C: plan, apply, verify, state, G0, public effect, historical digest, on a fresh copy (rehearsal path, afldb_import writer)
  local db=afldb_v2_i350_open_test d=$E/c-open; fresh "$db"; mkdir -p "$d"
  ro "$db" "$S/hist-digest.sql" > "$d/hist-before.txt"
  IR run "$db" -- bash -c "cd $SRC && node $RO/q-run.mjs $RO/q-public-effects.sql AFLDB_BACKUP_DATABASE_URL Etc/UTC" > "$d/public-before.txt" 2>&1
  echo "batches before: $(batches "$db")"
  check "$db" "$d" check-before
  tool "$db" "$d" describe describe --out "$d/target.json"
  tool "$db" "$d" baseline baseline --target "$d/target.json" --rehearsal --out "$d/baseline.json"
  tool "$db" "$d" plan plan --target "$d/target.json" --rehearsal --out "$d/plan.json"
  pj "$d/plan.json" revision state year baselineDigest changes.insertSeason changes.clubIds changes.orgIds digest expiresAt createdAt
  node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const want=JSON.parse(process.argv[2]); const ok=p.changes.insertSeason===true && JSON.stringify(p.changes.clubIds)===JSON.stringify(want) && JSON.stringify(p.changes.orgIds)===JSON.stringify(want); console.log("PLAN vs R8 expected writes (1 season row; clubs and orgs = reverse-opening.sql ids):", ok ? "EQUAL" : "DIFFERENT")' "$d/plan.json" "$R8_IDS"
  tool "$db" "$d" apply apply --plan "$d/plan.json" --rehearsal --out "$d/apply.json"
  pj "$d/apply.json" outcome exitCode result.seasonInserted result.clubsUpdated result.orgsUpdated result.batchId result.afterDigest
  tool "$db" "$d" verify verify --plan "$d/plan.json" --apply-record "$d/apply.json" --out "$d/verify.json"
  tool "$db" "$d" state state --plan "$d/plan.json" --out "$d/state.json"
  check "$db" "$d" check-after
  echo "batches after: $(batches "$db")"
  local f; f=$(sqlf audit <<'SQL'
SELECT 'audit', id, tool, target_table, status, records_read, records_inserted, records_updated, records_rejected, notes FROM import_batches ORDER BY id DESC LIMIT 1;
SELECT 'season2027', to_jsonb(s) FROM seasons s WHERE year = 2027;
SQL
)
  ro "$db" "$f"
  ro "$db" "$S/hist-digest.sql" > "$d/hist-after.txt"
  if cmp -s "$d/hist-before.txt" "$d/hist-after.txt"; then echo "HISTORICAL DIGEST: identical before/after ($(wc -l < "$d/hist-after.txt") surfaces)"; else echo "HISTORICAL DIGEST DIFFERS"; diff "$d/hist-before.txt" "$d/hist-after.txt"; fi
  IR run "$db" -- bash -c "cd $SRC && node $RO/q-run.mjs $RO/q-public-effects.sql AFLDB_BACKUP_DATABASE_URL Etc/UTC" > "$d/public-after.txt" 2>&1
  echo "--- public/admin effect (q-public-effects.sql) diff"; diff "$d/public-before.txt" "$d/public-after.txt" | strip; true
}
phase_repeat() { # D: idempotency on the opened copy
  local db=afldb_v2_i350_open_test d=$E/d-repeat; mkdir -p "$d"
  ro "$db" "$S/hist-digest.sql" > "$d/hist-before.txt"; echo "batches before: $(batches "$db")"
  tool "$db" "$d" plan2 plan --target "$E/c-open/target.json" --rehearsal --out "$d/plan2.json"; pj "$d/plan2.json" state changes
  tool "$db" "$d" apply2 apply --plan "$d/plan2.json" --rehearsal --out "$d/apply2.json"; pj "$d/apply2.json" outcome exitCode
  echo "--- the ORIGINAL plan applied again (stale-by-state: its baseline digest is the pre-opening one)"
  tool "$db" "$d" apply-orig apply --plan "$E/c-open/plan.json" --rehearsal --out "$d/apply-orig.json"; pj "$d/apply-orig.json" outcome exitCode
  check "$db" "$d" check-repeat; echo "batches after: $(batches "$db")"
  ro "$db" "$S/hist-digest.sql" > "$d/hist-after.txt"; cmp -s "$d/hist-before.txt" "$d/hist-after.txt" && echo "HISTORICAL DIGEST unchanged by the repeats" || { echo "DIFFERS"; diff "$d/hist-before.txt" "$d/hist-after.txt"; }
}
# --- E: failure and refusal cases, each on its own fresh copy ---------------------------------------------------------------------------
fcase() { echo; echo "##### $1"; }
phase_faults() {
  local d=$E/e-faults db f; mkdir -p "$d"
  fcase "E1 unexpected existing 2027 row (status complete) -> REFUSED, nothing written"
  db=afldb_v2_i350_e1_test; fresh "$db"
  f=$(sqlf e1 <<< "INSERT INTO seasons (year, league, status) VALUES (2027, 'AFL', 'complete');"); own "$db" "$f"
  check "$db" "$d/e1" check; tool "$db" "$d/e1" describe describe --out "$d/e1/target.json"; tool "$db" "$d/e1" plan plan --target "$d/e1/target.json" --rehearsal --out "$d/e1/plan.json"
  echo "batches: $(batches "$db")"

  fcase "E2 incomplete opening: correct 2027 row present, clubs/orgs still 2026 -> NOT_OPEN, plan completes it"
  db=afldb_v2_i350_e2_test; fresh "$db"
  f=$(sqlf e2 <<< "INSERT INTO seasons (year, league, status, notes) VALUES (2027, 'AFL', 'in_progress', NULL);"); own "$db" "$f"
  check "$db" "$d/e2" check; tool "$db" "$d/e2" describe describe --out "$d/e2/target.json"; tool "$db" "$d/e2" plan plan --target "$d/e2/target.json" --rehearsal --out "$d/e2/plan.json"
  pj "$d/e2/plan.json" state changes.insertSeason changes.clubIds
  tool "$db" "$d/e2" apply apply --plan "$d/e2/plan.json" --rehearsal --out "$d/e2/apply.json"; pj "$d/e2/apply.json" outcome
  check "$db" "$d/e2" check-after

  fcase "E3 a current club holds last_season 2025 -> REFUSED"
  db=afldb_v2_i350_e3_test; fresh "$db"
  f=$(sqlf e3 <<< "UPDATE clubs SET last_season = 2025 WHERE id = 24 AND is_current_afl_club;"); own "$db" "$f"
  check "$db" "$d/e3" check; tool "$db" "$d/e3" describe describe --out "$d/e3/target.json"; tool "$db" "$d/e3" plan plan --target "$d/e3/target.json" --rehearsal --out "$d/e3/plan.json"

  fcase "E4 conflicting club identity: a historical club marked current, and a current slug changed -> REFUSED"
  db=afldb_v2_i350_e4_test; fresh "$db"
  f=$(sqlf e4 <<'SQL'
UPDATE clubs SET is_current_afl_club = true WHERE id = (SELECT min(id) FROM clubs WHERE NOT is_current_afl_club AND succession <> 'current');
UPDATE clubs SET slug = slug || '-x' WHERE id = 1;
SQL
); own "$db" "$f"
  check "$db" "$d/e4" check; tool "$db" "$d/e4" describe describe --out "$d/e4/target.json"; tool "$db" "$d/e4" plan plan --target "$d/e4/target.json" --rehearsal --out "$d/e4/plan.json"

  fcase "E5 revision mismatch: plan at R, apply from a clean checkout at another revision -> refused before any write"
  db=afldb_v2_i350_e5_test; fresh "$db"
  tool "$db" "$d/e5" describe describe --out "$d/e5/target.json"; tool "$db" "$d/e5" plan plan --target "$d/e5/target.json" --rehearsal --out "$d/e5/plan.json"
  TOOLCO=$ALT tool "$db" "$d/e5" apply-alt apply --plan "$d/e5/plan.json" --rehearsal --out "$d/e5/apply-alt.json"
  echo "batches: $(batches "$db")"; check "$db" "$d/e5" check-after

  fcase "E6 digest drift: a club row changes between plan and apply -> apply refuses (baseline drift), nothing written"
  db=afldb_v2_i350_e6_test; fresh "$db"
  tool "$db" "$d/e6" describe describe --out "$d/e6/target.json"; tool "$db" "$d/e6" plan plan --target "$d/e6/target.json" --rehearsal --out "$d/e6/plan.json"
  f=$(sqlf e6 <<< "UPDATE club_organizations SET name = name || ' ' WHERE id = (SELECT min(id) FROM club_organizations WHERE last_season < 2000);"); own "$db" "$f"
  tool "$db" "$d/e6" apply apply --plan "$d/e6/plan.json" --rehearsal --out "$d/e6/apply.json"; pj "$d/e6/apply.json" outcome exitCode
  tool "$db" "$d/e6" state state --plan "$d/e6/plan.json" --out "$d/e6/state.json"; echo "batches: $(batches "$db")"; check "$db" "$d/e6" check-after

  fcase "E7 source state changes between plan and apply: someone inserts the (correct) 2027 row -> apply refuses, re-plan completes it"
  db=afldb_v2_i350_e7_test; fresh "$db"
  tool "$db" "$d/e7" describe describe --out "$d/e7/target.json"; tool "$db" "$d/e7" plan plan --target "$d/e7/target.json" --rehearsal --out "$d/e7/plan.json"
  own "$db" "$TMP/e2.sql"
  tool "$db" "$d/e7" apply apply --plan "$d/e7/plan.json" --rehearsal --out "$d/e7/apply.json"; pj "$d/e7/apply.json" outcome exitCode
  echo "batches: $(batches "$db")"
  tool "$db" "$d/e7" replan plan --target "$d/e7/target.json" --rehearsal --out "$d/e7/replan.json"; pj "$d/e7/replan.json" changes.insertSeason
  tool "$db" "$d/e7" reapply apply --plan "$d/e7/replan.json" --rehearsal --out "$d/e7/reapply.json"; pj "$d/e7/reapply.json" outcome; check "$db" "$d/e7" check-after

  fcase "E8 interrupted apply: the apply process is killed while waiting on the table lock -> nothing written; state BASELINE; a new run then succeeds"
  db=afldb_v2_i350_e8_test; fresh "$db"
  tool "$db" "$d/e8" describe describe --out "$d/e8/target.json"; tool "$db" "$d/e8" plan plan --target "$d/e8/target.json" --rehearsal --out "$d/e8/plan.json"
  ( IR run "$db" -- bash -c "$PGBIN/psql -X -q \"\$AFLDB_OWNER_DATABASE_URL\" -c 'BEGIN; LOCK TABLE seasons IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(25); COMMIT;'" > "$d/e8-locker.out" 2>&1 & )
  sleep 3
  ( IR run "$db" -- bash -c "cd $SRC && export AFLDB_GAP029_DSN=\"\$AFLDB_BACKUP_DATABASE_URL\" AFLDB_GAP029_WRITE_DSN=\"\$AFLDB_IMPORT_DATABASE_URL\" && exec node --import tsx tools/v2/issue350-season-open-production.ts apply --plan $d/e8/plan.json --rehearsal --out $d/e8/apply.json" > "$d/e8-apply.out" 2>&1 & )
  sleep 6
  local pid; pid=$(pgrep -f "issue350-season-open-production.ts apply --plan $d/e8/plan.json" | head -1)
  echo "apply process waiting on the lock: pid=${pid:-none}; lock waiters: $(f2=$(sqlf w <<< "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock';"); ro "$db" "$f2")"
  [ -n "$pid" ] && kill -9 "$pid"; sleep 25
  echo "apply record written: $([ -f "$d/e8/apply.json" ] && echo yes || echo no)"; strip < "$d/e8-apply.out" | tail -3
  tool "$db" "$d/e8" state state --plan "$d/e8/plan.json" --out "$d/e8/state.json"; echo "batches: $(batches "$db")"; check "$db" "$d/e8" check-after
  tool "$db" "$d/e8" plan-b plan --target "$d/e8/target.json" --rehearsal --out "$d/e8/plan-b.json"
  tool "$db" "$d/e8" apply-b apply --plan "$d/e8/plan-b.json" --rehearsal --out "$d/e8/apply-b.json"; pj "$d/e8/apply-b.json" outcome; check "$db" "$d/e8" check-final

  fcase "E9 incorrect database target: plan whose read DSN names another database; writer as the backup role"
  db=afldb_v2_i350_e9_test; fresh "$db"
  tool "$db" "$d/e9" describe describe --out "$d/e9/target.json"
  GSEL=wrongdb:$TPL tool "$db" "$d/e9" plan-wrongdb plan --target "$d/e9/target.json" --rehearsal --out "$d/e9/plan-wrongdb.json"
  tool "$db" "$d/e9" plan plan --target "$d/e9/target.json" --rehearsal --out "$d/e9/plan.json"
  GSEL=wrongdb:$TPL tool "$db" "$d/e9" apply-wrongdb apply --plan "$d/e9/plan.json" --rehearsal --out "$d/e9/apply-wrongdb.json"
  GW=backup tool "$db" "$d/e9" apply-backupwriter apply --plan "$d/e9/plan.json" --rehearsal --out "$d/e9/apply-backupwriter.json"; pj "$d/e9/apply-backupwriter.json" outcome
  echo "G0 instrument with a wrong asserted identity (expect exit 2, no read):"; check "$db" "$d/e9" check-wrong-oid --expect-database "$db" --expect-oid 1 --expect-sysid 1
  echo "batches: $(batches "$db")"; check "$db" "$d/e9" check-after

  fcase "E10 post-write verification failure: a trigger changes another column during the UPDATE -> in-transaction proof fails, ROLLED_BACK"
  db=afldb_v2_i350_e10_test; fresh "$db"
  f=$(sqlf e10 <<'SQL'
CREATE FUNCTION i350_fault_fn() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.notes := coalesce(NEW.notes, '') || '*'; RETURN NEW; END $$;
CREATE TRIGGER i350_fault BEFORE UPDATE OF last_season ON clubs FOR EACH ROW EXECUTE FUNCTION i350_fault_fn();
SQL
); own "$db" "$f"
  tool "$db" "$d/e10" describe describe --out "$d/e10/target.json"; tool "$db" "$d/e10" plan plan --target "$d/e10/target.json" --rehearsal --out "$d/e10/plan.json"
  tool "$db" "$d/e10" apply apply --plan "$d/e10/plan.json" --rehearsal --out "$d/e10/apply.json"; pj "$d/e10/apply.json" outcome exitCode
  echo "batches: $(batches "$db")"; check "$db" "$d/e10" check-after
}
phase_faults2() { # re-runs of E2, E7 (a CONTRACT-EXACT 2027 row; the first run's row had notes NULL and was rightly refused) and E8 (kill the real apply)
  local d=$E/e-faults2 db f pid i n; mkdir -p "$d"
  f=$(sqlf exactrow <<< "INSERT INTO seasons (year, league, status, notes) VALUES (2027, 'AFL', 'in_progress', 'Season in progress at time of import.');")
  fcase "E2b incomplete opening: a contract-exact 2027 row present, clubs/orgs still 2026 -> NOT_OPEN, plan completes only the clubs/orgs"
  db=afldb_v2_i350_e2b_test; fresh "$db"; own "$db" "$f"
  check "$db" "$d/e2b" check; tool "$db" "$d/e2b" describe describe --out "$d/e2b/target.json"; tool "$db" "$d/e2b" plan plan --target "$d/e2b/target.json" --rehearsal --out "$d/e2b/plan.json"
  pj "$d/e2b/plan.json" state changes.insertSeason changes.clubIds
  tool "$db" "$d/e2b" apply apply --plan "$d/e2b/plan.json" --rehearsal --out "$d/e2b/apply.json"; pj "$d/e2b/apply.json" outcome
  check "$db" "$d/e2b" check-after; echo "batches: $(batches "$db")"

  fcase "E7b a contract-exact 2027 row is inserted between plan and apply -> apply refuses (drift); re-plan writes only the clubs/orgs"
  db=afldb_v2_i350_e7b_test; fresh "$db"
  tool "$db" "$d/e7b" describe describe --out "$d/e7b/target.json"; tool "$db" "$d/e7b" plan plan --target "$d/e7b/target.json" --rehearsal --out "$d/e7b/plan.json"
  own "$db" "$f"
  tool "$db" "$d/e7b" apply apply --plan "$d/e7b/plan.json" --rehearsal --out "$d/e7b/apply.json"; echo "batches: $(batches "$db")"
  tool "$db" "$d/e7b" replan plan --target "$d/e7b/target.json" --rehearsal --out "$d/e7b/replan.json"; pj "$d/e7b/replan.json" changes.insertSeason changes.clubIds
  tool "$db" "$d/e7b" reapply apply --plan "$d/e7b/replan.json" --rehearsal --out "$d/e7b/reapply.json"; pj "$d/e7b/reapply.json" outcome; check "$db" "$d/e7b" check-after

  fcase "E8b interrupted apply: the apply node process is SIGKILLed while it waits on the table lock -> nothing written; state BASELINE; a new run succeeds"
  db=afldb_v2_i350_e8b_test; fresh "$db"
  tool "$db" "$d/e8b" describe describe --out "$d/e8b/target.json"; tool "$db" "$d/e8b" plan plan --target "$d/e8b/target.json" --rehearsal --out "$d/e8b/plan.json"
  ( IR run "$db" -- bash -c "$PGBIN/psql -X -q \"\$AFLDB_OWNER_DATABASE_URL\" -c 'BEGIN; LOCK TABLE seasons IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(120); COMMIT;'" > "$d/e8b-locker.out" 2>&1 & )
  sleep 4
  ( IR run "$db" -- bash -c "cd $SRC && export AFLDB_GAP029_DSN=\"\$AFLDB_BACKUP_DATABASE_URL\" AFLDB_GAP029_WRITE_DSN=\"\$AFLDB_IMPORT_DATABASE_URL\" && exec node --import tsx tools/v2/issue350-season-open-production.ts apply --plan $d/e8b/plan.json --rehearsal --out $d/e8b/apply.json" > "$d/e8b-apply.out" 2>&1 & )
  local wq; wq=$(sqlf w <<< "SELECT count(*) FROM pg_locks WHERE NOT granted AND relation = 'clubs'::regclass OR (NOT granted AND relation = 'seasons'::regclass);")
  for i in $(seq 1 30); do pid=$(pgrep -f "^node --import tsx tools/v2/issue350-season-open-production.ts apply --plan $d/e8b/plan.json" | head -1); [ -n "$pid" ] && break; sleep 1; done
  sleep 10; n=$(ro "$db" "$wq")
  echo "apply node pid=${pid:-none} (found after ${i}s, +10 s); ungranted lock requests on seasons/clubs: $n"
  [ -n "$pid" ] && kill -9 "$pid"; echo "SIGKILL sent to the apply process"; sleep 2
  echo "apply node still alive: $(pgrep -f "^node --import tsx tools/v2/issue350-season-open-production.ts apply --plan $d/e8b/plan.json" | wc -l)"
  echo "waiting for the locker to finish (120 s hold)"; for i in $(seq 1 130); do pgrep -f "pg_sleep(120)" >/dev/null || break; sleep 1; done
  echo "apply record written: $([ -f "$d/e8b/apply.json" ] && echo yes || echo no)"
  tool "$db" "$d/e8b" state state --plan "$d/e8b/plan.json" --out "$d/e8b/state.json"; echo "batches: $(batches "$db")"; check "$db" "$d/e8b" check-after
  tool "$db" "$d/e8b" apply-again apply --plan "$d/e8b/plan.json" --rehearsal --out "$d/e8b/apply-again.json"; pj "$d/e8b/apply-again.json" outcome; check "$db" "$d/e8b" check-final
}
phase_nightly() { # F: nightly shapes. A on an unopened copy; N, H, H2 on an opened copy. SIMULATED inputs only.
  local d=$E/f-nightly; mkdir -p "$d"
  gen() { (cd "$SRC" && python3 "$S/repro/gen350.py" "$1" "$2"); }
  vt() { IR run "$1" -- node node_modules/vitest/vitest.mjs run "$2" 2>&1 | strip | grep -v '^isolated-pg:'; }
  local plain=afldb_v2_i350_plain_test opened=afldb_v2_i350_offs_test
  fresh "$plain"
  gen A "$SRC/tests/integration/rem350-a.test.ts" || return 1
  echo "##### F-A before the opening: nightly-shaped 2027 settle with one unit (expect HALT season_row_missing, nothing written)"
  vt "$plain" tests/integration/rem350-a.test.ts | tee "$d/a.out" | grep -E "\[rem350\]|Test Files|Tests " ; rm -f "$SRC/tests/integration/rem350-a.test.ts"
  fresh "$opened"; mkdir -p "$d/open"
  tool "$opened" "$d/open" describe describe --out "$d/open/target.json"; tool "$opened" "$d/open" plan plan --target "$d/open/target.json" --rehearsal --out "$d/open/plan.json"
  tool "$opened" "$d/open" apply apply --plan "$d/open/plan.json" --rehearsal --out "$d/open/apply.json"
  ro "$opened" "$S/hist-digest.sql" > "$d/hist-before-nightly.txt"
  gen N "$SRC/tests/integration/rem350-n.test.ts" || return 1
  echo "##### F-N after the opening, off-season (empty season feed, zero units): expect applied no-op batch"
  vt "$opened" tests/integration/rem350-n.test.ts | tee "$d/n.out" | grep -E "\[rem350\]|Test Files|Tests "; rm -f "$SRC/tests/integration/rem350-n.test.ts"
  # H on its OWN freshly opened copy: the harness fails closed on the rows an earlier mode (N) leaves behind (its actor auth user, synthetic player)
  local offs=$opened; opened=afldb_v2_i350_night_test; fresh "$opened"; mkdir -p "$d/open-h"
  tool "$opened" "$d/open-h" describe describe --out "$d/open-h/target.json"; tool "$opened" "$d/open-h" plan plan --target "$d/open-h/target.json" --rehearsal --out "$d/open-h/plan.json"
  tool "$opened" "$d/open-h" apply apply --plan "$d/open-h/plan.json" --rehearsal --out "$d/open-h/apply.json"
  ro "$opened" "$S/hist-digest.sql" > "$d/hist-before-nightly.txt"
  gen H "$SRC/tests/integration/rem350-h.test.ts" || return 1
  echo "##### F-H after the opening: SIMULATED 2027 Round 1 unit, real 2027 vocabulary; then H2 the same unit again"
  vt "$opened" tests/integration/rem350-h.test.ts | tee "$d/h.out" | grep -E "\[rem350\]|Test Files|Tests |Error|error" | cut -c1-2500; rm -f "$SRC/tests/integration/rem350-h.test.ts"
  echo "pinned checkout clean after the scratch tests: $(git -C "$SRC" status --porcelain | wc -l)"
  ro "$opened" "$S/hist-digest.sql" > "$d/hist-after-nightly.txt"
  echo "--- historical digest across the simulated nightlies (matches/club_seasons/player rows of 2027 are expected to differ; nothing before 2027):"
  diff "$d/hist-before-nightly.txt" "$d/hist-after-nightly.txt"; true
  local f; f=$(sqlf hist2027 <<'SQL'
SELECT 'matches_le_2026', count(*), md5(string_agg(m::text, '|' ORDER BY m.id)) FROM matches m WHERE season <= 2026;
SELECT 'club_seasons_le_2026', count(*), md5(string_agg(c::text, '|' ORDER BY c.season, c.club_id)) FROM club_seasons c WHERE season <= 2026;
SELECT 'pms_le_2026', count(*), md5(string_agg(p::text, '|' ORDER BY p.match_id, p.player_id)) FROM player_match_stats p JOIN matches m ON m.id = p.match_id WHERE m.season <= 2026;
SQL
)
  echo "--- pre-2027 rows only, template vs after the nightlies:"; ro "$TPL" "$f" > "$d/pre2027-template.txt"; ro "$opened" "$f" > "$d/pre2027-after.txt"
  cmp -s "$d/pre2027-template.txt" "$d/pre2027-after.txt" && { echo "pre-2027 matches, club_seasons and player_match_stats IDENTICAL"; cat "$d/pre2027-after.txt"; } || { echo "pre-2027 DIFFERS"; diff "$d/pre2027-template.txt" "$d/pre2027-after.txt"; }
  echo "--- G2 instrument c7-observe on the copy (simulated match; information only)"
  IR run "$opened" -- bash -c "cd $SRC && node --import tsx tools/v2/c7-observe.ts --season 2027 --since 2026-12-20T00:00:00Z --dsn-env AFLDB_BACKUP_DATABASE_URL --json; echo c7 rc=\$?" 2>&1 | strip | grep -v '^isolated-pg:' | tail -25 > "$d/c7.out"; tail -25 "$d/c7.out" | cut -c1-300
}
phase_reverse() { # recovery: the owner reversal on the opened copy without dependents, and its refusal on the copy holding a 2027 match
  local d=$E/g-reverse; mkdir -p "$d"
  node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const f=require("fs").readFileSync(process.argv[2],"utf8"); const m=f.match(/club_ids\s+constant integer\[\] := ARRAY\[([0-9,]+)\]/), o=f.match(/org_ids\s+constant integer\[\] := ARRAY\[([0-9,]+)\]/); console.log("reverse-opening.sql ids equal the plan changes:", m[1]===p.changes.clubIds.join(",") && o[1]===p.changes.orgIds.join(","))' "$E/c-open/plan.json" "$SRC/$RO/reverse-opening.sql"
  echo "##### reversal on the opened copy (no dependents)"
  own afldb_v2_i350_open_test "$SRC/$RO/reverse-opening.sql"; echo "rc=$?"
  check afldb_v2_i350_open_test "$d" check-after-reverse
  ro afldb_v2_i350_open_test "$S/hist-digest.sql" > "$d/hist-after-reverse.txt"
  cmp -s "$E/c-open/hist-before.txt" "$d/hist-after-reverse.txt" && echo "historical digest back to the pre-opening value" || diff "$E/c-open/hist-before.txt" "$d/hist-after-reverse.txt"
  echo "##### reversal on the copy that holds a (simulated) 2027 match (expect refusal, nothing changed)"
  own afldb_v2_i350_night_test "$SRC/$RO/reverse-opening.sql"; echo "rc=$?"
  check afldb_v2_i350_night_test "$d" check-night-after-refusal
}
phase_pages() { # public pages at R (next dev, app role, loopback :3950) against: closed (unopened), open (opened, no matches), night (opened + the simulated Round 1 match)
  # WEBR=<sha> serves another revision (the alt clone holds it) into g-pages-alt; default R
  local d=$E/g-pages${WEBR:+-alt} WEB=$W/web${WEBR:+-alt} db st p n f; mkdir -p "$d"
  if [ ! -e "$WEB" ]; then git clone -q "$([ -n "${WEBR:-}" ] && echo "$ALT" || echo "$SRC")" "$WEB" && git -C "$WEB" checkout -q --detach "${WEBR:-$R}" && cp -al "$W/deps/node_modules" "$WEB/node_modules" && echo node_modules >> "$WEB/.git/info/exclude" || return 1; fi
  if [ -z "${PAGES_ONLY:-}" ]; then fresh afldb_v2_i350_pgc_test; fresh afldb_v2_i350_pgo_test
  tool afldb_v2_i350_pgo_test "$d/open" describe describe --out "$d/open/target.json" >/dev/null
  tool afldb_v2_i350_pgo_test "$d/open" plan plan --target "$d/open/target.json" --rehearsal --out "$d/open/plan.json" >/dev/null
  tool afldb_v2_i350_pgo_test "$d/open" apply apply --plan "$d/open/plan.json" --rehearsal --out "$d/open/apply.json" | grep OUTCOME; fi
  f=$(sqlf topp <<< "SELECT p.slug||'-'||p.id FROM player_match_stats s JOIN matches m ON m.id=s.match_id JOIN players p ON p.id=s.player_id WHERE m.season=2026 GROUP BY p.slug, p.id ORDER BY count(*) DESC, p.id LIMIT 1;")
  local pslug; pslug=$(ro afldb_v2_i350_pgc_test "$f"); echo "player page: $pslug"
  local PAGES=${PAGES_ONLY:-"/ /seasons /seasons/2027 /seasons/2026 /seasons/2028 /brownlow /brownlow/2027 /brownlow/2026 /clubs /clubs/hawthorn /clubs/brisbane-lions /players/$pslug /matches /records /awards /coaches /venues /draft /aflw /search?q=hawthorn%202027 /search?q=most%20goals%202027 /search?q=most%20goals%202026 /advanced-search /sitemap.xml /hall-of-fame /grid-solver"}
  for st in closed:afldb_v2_i350_pgc_test open:afldb_v2_i350_pgo_test night:afldb_v2_i350_night_test; do
    n=${st%%:*}; db=${st#*:}; mkdir -p "$d/$n"
    pkill -f "next dev -p 3950" 2>/dev/null; sleep 1
    ( IR run "$db" -- bash -c "cd $WEB && export NODE_ENV=development NEXT_TELEMETRY_DISABLED=1 AFLDB_REVALIDATE_SECRET= AFLDB_SESSION_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d \"\n/+=\") && exec npx next dev -p 3950 -H 127.0.0.1" > "$P/next-$n.log" 2>&1 & )
    for i in $(seq 1 90); do curl -s -o /dev/null http://127.0.0.1:3950/robots.txt && break; sleep 2; done
    echo "--- $n ($db): server up after ~$((i*2)) s"
    for p in $PAGES; do
      f=$(echo "$p" | sed 's#[/?=%&]#_#g'); [ "$f" = _ ] && f=_home
      local code; code=$(curl -s -m 240 -o "$d/$n/$f.html" -w '%{http_code}' "http://127.0.0.1:3950$p")
      # visible text only (scripts/styles removed), for the diff
      node -e 'const h=require("fs").readFileSync(process.argv[1],"utf8").replace(/<script[\s\S]*?<\/script>/g," ").replace(/<style[\s\S]*?<\/style>/g," ").replace(/<[^>]+>/g,"\n").replace(/&amp;/g,"&").replace(/&#x27;|&#39;/g,"\x27").split("\n").map(s=>s.trim()).filter(Boolean).join("\n");require("fs").writeFileSync(process.argv[2],h)' "$d/$n/$f.html" "$d/$n/$f.txt"
      printf '%-28s %s bytes=%-8s 2027=%-4s err=%s\n' "$p" "$code" "$(wc -c < "$d/$n/$f.html")" "$(grep -o 2027 "$d/$n/$f.txt" | wc -l)" "$(grep -ciE 'application error|internal server error|unhandled runtime error' "$d/$n/$f.html")"
    done
    grep -iE "error|warn" "$P/next-$n.log" | grep -viE "telemetry|baseline-browser|webpack.cache|Fast Refresh" | sed -E 's#postgres(ql)?://[^ ]+#<dsn>#g' | sort | uniq -c | sort -rn | head -8 | sed 's/^/  server-log| /'
    pkill -f "next dev -p 3950"; sleep 2
  done
  echo "--- visible-text differences closed -> open (pages whose text changed)"
  for f in "$d"/closed/*.txt; do b=$(basename "$f"); cmp -s "$f" "$d/open/$b" || echo "  $b: $(diff "$f" "$d/open/$b" | grep -c '^[<>]') lines"; done
  echo "--- web checkout clean: $(git -C "$WEB" status --porcelain | wc -l) (next dev may touch tracked files; this is a throwaway clone)"
}
phase_stop() { IR stop 2>&1 | strip | tail -1; ss -ltnH "sport = :61721" | grep -q . && echo "still listening" || echo "stopped"; }
for ph in "$@"; do
  echo "=== $ph start $(date -u +%FT%TZ)"
  "phase_$ph" 2>&1 | tee -a "$E/run-$ph.log"
  rc=${PIPESTATUS[0]}
  echo "=== $ph rc=$rc $(date -u +%FT%TZ)"
  [ "$rc" = 0 ] || exit "$rc"
done
