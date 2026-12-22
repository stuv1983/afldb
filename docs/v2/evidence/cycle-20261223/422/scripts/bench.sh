# Stream T: server-side comparison of the current accepted-rows predicate (v0) and the season-set form (v1) on a
# disposable copy of the seeded base. Superuser credential from the 0600 secret file via the environment, never argv.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
DB=afldb_v2_t422bench_test; Q=$T/scripts/sql; O=$E/bench.txt
echo "== bench $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
IR create-db $DB --template afldb_v2_t422base_test >> $O 2>&1 || exit 1
export PGPASSWORD="$(cat $T/pg/secrets/superuser.pw)" PGHOST=127.0.0.1 PGPORT=55740 PGUSER=afldb_v2_super
P="$AFLDB_V2_PG_BIN/psql -d $DB -X -q -v ON_ERROR_STOP=1"
SV0='SELECT * FROM brownlow_season_votes WHERE (NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = $$brownlow_season_total$$ AND av.season = brownlow_season_votes.season AND av.coverage = $$not_applicable$$) AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = $$brownlow_season_total$$ AND av.season = brownlow_season_votes.season AND av.coverage = $$complete$$) OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season = brownlow_season_votes.season AND ba.published_revision IS NOT NULL)))'
SV1='SELECT * FROM brownlow_season_votes WHERE brownlow_season_votes.season IN (SELECT s.year FROM seasons s WHERE (NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = $$brownlow_season_total$$ AND av.season = s.year AND av.coverage = $$not_applicable$$) AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = $$brownlow_season_total$$ AND av.season = s.year AND av.coverage = $$complete$$) OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season = s.year AND ba.published_revision IS NOT NULL))))'
echo "-- accepted-row sets: v0 count, v1 count, v0 EXCEPT v1, v1 EXCEPT v0, raw rows" >> $O
$P -At -c "SELECT (SELECT count(*) FROM ($SV0) a), (SELECT count(*) FROM ($SV1) b), (SELECT count(*) FROM (($SV0) EXCEPT ($SV1)) c), (SELECT count(*) FROM (($SV1) EXCEPT ($SV0)) d), (SELECT count(*) FROM brownlow_season_votes)" >> $O 2>&1
$P -At -c "SHOW jit; SHOW jit_above_cost;" >> $O 2>&1
for v in v0 v1; do
  echo "-- $v EXPLAIN (ANALYZE, BUFFERS, TIMING OFF) summary" >> $O
  { echo 'EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)'; cat $Q/$v.sql; echo ';'; } > $Q/$v-explain.sql
  $P -f $Q/$v-explain.sql > $E/logs/bench-$v-plan.txt 2>&1
  grep -E "^ *Aggregate|JIT:|Functions:|Timing:|Planning Time|Execution Time|Seq Scan on brownlow_season_votes|Anti Join|Semi Join|Hash Join|SubPlan" $E/logs/bench-$v-plan.txt >> $O
  { echo '\timing on'; for i in 1 2 3 4 5 6 7; do cat $Q/$v.sql; echo ';'; done; } > $Q/$v-timed.sql
  echo "-- $v result and 7 client timings" >> $O
  $P -At -f $Q/$v-timed.sql 2>&1 | grep -E "^Time:|\|" | sort | uniq -c >> $O
done
unset PGPASSWORD
IR drop-db $DB --acknowledge-destroy $DB >> $O 2>&1
echo "== bench done $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
