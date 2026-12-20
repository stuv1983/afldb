#!/usr/bin/env bash
# W-VAL step 1 (task item 1): combined rehearsal. Usage: bash s2-rehearse.sh <phase>
# phases: pre | actor | apply | verify | reapply | importers | after-import | rollback | post | all-but-importers
set -uo pipefail
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
W=/mnt/ssd/afldb-i404-val-20261220T1855
PGB=/usr/lib/postgresql/16/bin
DB="${DBN:-afldb_i404_val_rehearsal}"
PW="$(cat "$W/pgpass.txt")"
R="$W/repo/docs/v2/evidence/issue-404-406-20261220/data-repair"
O="$W/res/rehearsal${DBN:+-$DBN}"; mkdir -p "$O"
export PGHOST=127.0.0.1 PGPORT=55441 PGUSER=afldb_owner PGPASSWORD="$PW" PGDATABASE="$DB"
PSQL=("$PGB/psql" -X -v ON_ERROR_STOP=1 -v "expected_db=$DB")
fp() { # $1 = label
  local sqlf="$O/fp.sql"; : > "$sqlf"; local first=1
  for t in hall_of_fame coaches match_coaches players data_overrides data_edits player_link_resolutions auth_users auth_sessions admin_invites; do
    [ $first = 1 ] || echo "UNION ALL" >> "$sqlf"; first=0
    echo "SELECT '$t', count(*), md5(coalesce(string_agg(to_jsonb(t)::text, '|' ORDER BY to_jsonb(t)::text),'')) FROM $t t" >> "$sqlf"
    echo "UNION ALL SELECT '${t}_norm', count(*), md5(coalesce(string_agg((to_jsonb(t) - 'import_batch_id' - 'updated_at')::text, '|' ORDER BY (to_jsonb(t) - 'import_batch_id' - 'updated_at')::text),'')) FROM $t t" >> "$sqlf"
  done
  echo ";" >> "$sqlf"
  "$PGB/psql" -X -At -F '|' -d "$DB" -f "$sqlf" > "$O/fp-$1.txt"
  echo "== fingerprints $1"; cat "$O/fp-$1.txt"
}
facts() { # $1 = label : headline counts, no secrets
  "$PGB/psql" -X -d "$DB" > "$O/facts-$1.txt" <<'EOF'
\pset pager off
SELECT count(*) total, count(*) FILTER (WHERE status='active') active, count(*) FILTER (WHERE status='void') void,
  count(*) FILTER (WHERE status='active' AND is_legend) active_legends, count(*) FILTER (WHERE status='active' AND player_id IS NOT NULL) active_linked,
  count(*) FILTER (WHERE status='active' AND player_id IS NULL) active_unlinked FROM hall_of_fame;
SELECT (SELECT count(*) FROM match_coaches) match_coaches, (SELECT count(*) FROM data_overrides) data_overrides, (SELECT count(*) FROM data_edits) data_edits,
  (SELECT count(*) FROM player_link_resolutions) plr, (SELECT count(*) FROM auth_users) auth_users;
SELECT c.id, c.display_name, count(mc.match_id) games, min(extract(year from m.match_date))::int first_yr, max(extract(year from m.match_date))::int last_yr
  FROM coaches c LEFT JOIN match_coaches mc ON mc.coach_id=c.id LEFT JOIN matches m ON m.id=mc.match_id
  WHERE c.id IN (315) OR c.display_name ILIKE 'Len Thomas' GROUP BY 1,2 ORDER BY 1;
SELECT id, display_name FROM coaches WHERE id IN (350,270,368,363) ORDER BY id;
SELECT id, display_name FROM players WHERE id IN (10180,10597,4738,7673) ORDER BY id;
SELECT id, email, role, disabled_at IS NOT NULL disabled, password_hash IS NULL no_pw, totp_secret IS NULL no_totp FROM auth_users WHERE email ILIKE 'system-data-corrections@%';
SELECT count(*) coaches_without_match_row FROM coaches c WHERE NOT EXISTS (SELECT 1 FROM match_coaches mc WHERE mc.coach_id=c.id);
SELECT id, player_id, name, inducted_year, status, is_legend, legend_year FROM hall_of_fame WHERE id IN (42,47,48,64,313,317,327) ORDER BY id;
EOF
  cat "$O/facts-$1.txt"
}
run() { # $1 label, then psql args
  local lab="$1"; shift; echo "################ $lab"
  "${PSQL[@]}" "$@" > "$O/$lab.txt" 2>&1; local rc=$?; echo "rc=$rc"; grep -E "NOTICE|STOP|ERROR|APPLIED|VERIFIED|CREATED|ROLLED|ABSENT|REMOVED|ALREADY|NOTHING" "$O/$lab.txt" | sed 's/^psql:[^ ]* //' | cut -c1-330; return $rc
}
phase="${1:?phase}"
case "$phase" in
  pre)
    "$PGB/psql" -X -d "$DB" -Atc "select current_database(), current_user, version()" | cut -c1-100
    fp pre; facts pre
    run verify-hof-pre -f "$R/01-hof-verify.sql"; run verify-coach-pre -f "$R/02-coach-verify.sql" ;;
  actor)
    run actor-apply-1 -f "$R/00-actor-apply.sql"
    echo "--- npm tool (read the same row, expect verified unchanged)"
    ( cd "$W/repo"; AFLDB_OWNER_DATABASE_URL="postgresql://afldb_owner:$PW@127.0.0.1:55441/$DB" npm run --silent db:issue404:ensure-corrections-actor -- --target "$DB" > "$O/actor-tool.txt" 2>&1; echo "tool rc=$?"; sed "s/$PW/REDACTED/g" "$O/actor-tool.txt" | head -20 )
    run actor-apply-2 -f "$R/00-actor-apply.sql" ;;
  apply)
    run hof-apply-1 -f "$R/01-hof-apply.sql"; run coach-apply-1 -f "$R/02-coach-apply.sql" ;;
  verify)
    run verify-hof-post -f "$R/01-hof-verify.sql"; run verify-coach-post -f "$R/02-coach-verify.sql"; fp applied; facts applied ;;
  reapply)
    run actor-apply-3 -f "$R/00-actor-apply.sql"; run hof-apply-2 -f "$R/01-hof-apply.sql"; run coach-apply-2 -f "$R/02-coach-apply.sql"
    fp reapplied; cmp "$O/fp-applied.txt" "$O/fp-reapplied.txt" && echo "FINGERPRINTS IDENTICAL after repeated applies (zero writes)" ;;
  importers)
    cd "$W/repo"; mkdir -p data/sources/afltables/fitzroy_core
    [ -e data/sources/afltables/fitzroy_core/full-history-20260902 ] || ln -s /home/arm/projects/afldb/data/sources/afltables/fitzroy_core/full-history-20260902 data/sources/afltables/fitzroy_core/full-history-20260902
    export AFLDB_SKIP_DOTENV=1 AFLDB_IMPORT_DATABASE_URL="postgresql://afldb_import:$PW@127.0.0.1:55441/$DB"
    PY=/home/arm/projects/afldb/.venv/bin/python
    echo "### import_awards hall_of_fame"; $PY tools/migration/import_awards.py --groups hall_of_fame > "$O/import-awards.txt" 2>&1; echo "rc=$?"; sed "s/$PW/REDACTED/g" "$O/import-awards.txt" | tail -12 | cut -c1-250
    echo "### import_match_coaches"; $PY tools/migration/import_match_coaches.py --label coaches-20260905 --fitzroy-label full-history-20260902 > "$O/import-match-coaches.txt" 2>&1; echo "rc=$?"; sed "s/$PW/REDACTED/g" "$O/import-match-coaches.txt" | tail -12 | cut -c1-250 ;;
  after-import)
    run verify-hof-afterimport -f "$R/01-hof-verify.sql"; run verify-coach-afterimport -f "$R/02-coach-verify.sql"; fp afterimport; facts afterimport
    run hof-apply-3 -f "$R/01-hof-apply.sql"; run coach-apply-3 -f "$R/02-coach-apply.sql" ;;
  rollback)
    run coach-rollback-1 -f "$R/02-coach-rollback.sql"; run hof-rollback-1 -f "$R/01-hof-rollback.sql"; run actor-rollback-1 -f "$R/00-actor-rollback.sql"
    run coach-rollback-2 -f "$R/02-coach-rollback.sql"; run hof-rollback-2 -f "$R/01-hof-rollback.sql"; run actor-rollback-2 -f "$R/00-actor-rollback.sql"
    fp post; facts post ;;
  cycle2) # second full cycle on the SAME db: repeats of each rollback happen BEFORE the actor is removed
    run c2-actor -f "$R/00-actor-apply.sql"; run c2-hof-apply -f "$R/01-hof-apply.sql"; run c2-coach-apply -f "$R/02-coach-apply.sql"; fp c2-applied
    run c2-coach-rollback-1 -f "$R/02-coach-rollback.sql"; run c2-hof-rollback-1 -f "$R/01-hof-rollback.sql"
    run c2-coach-rollback-2 -f "$R/02-coach-rollback.sql"; run c2-hof-rollback-2 -f "$R/01-hof-rollback.sql"
    run c2-actor-rollback-1 -f "$R/00-actor-rollback.sql"; run c2-actor-rollback-2 -f "$R/00-actor-rollback.sql"
    fp c2-post; echo "--- c2-post vs post (first cycle) / pre"; diff <(sort "$O/fp-c2-post.txt") <(sort "$O/fp-post.txt") && echo "c2-post == post"; diff <(sort "$O/fp-c2-post.txt") <(sort "$O/fp-pre.txt") ;;
  clone)
    export PGDATABASE=postgres; "$PGB/psql" -X -d postgres -qc "CREATE DATABASE afldb_i404_valimp_rehearsal TEMPLATE $DB OWNER afldb_owner" && echo cloned ;;
  *) echo unknown; exit 2;;
esac
