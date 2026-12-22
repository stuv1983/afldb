# Stream T: caller-shaped comparison of the per-row (v0) and season-set (v1) accepted Brownlow reader on a disposable
# copy: planned cost, JIT, execution time (EXPLAIN ANALYZE, TIMING OFF; best of 3) and identical results.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
DB=afldb_v2_t422bench2_test; O=$E/bench2.txt
echo "== bench2 $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
IR create-db $DB --template afldb_v2_t422base_test >> $O 2>&1 || exit 1
export PGPASSWORD="$(cat $T/pg/secrets/superuser.pw)" PGHOST=127.0.0.1 PGPORT=55740 PGUSER=afldb_v2_super
P="$AFLDB_V2_PG_BIN/psql -d $DB -X -q -At -v ON_ERROR_STOP=1"
ACC="(NOT EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = SEASON AND av.coverage = 'not_applicable') AND (EXISTS (SELECT 1 FROM stat_availability av WHERE av.stat_key = 'brownlow_season_total' AND av.season = SEASON AND av.coverage = 'complete') OR EXISTS (SELECT 1 FROM brownlow_season_authority ba WHERE ba.season = SEASON AND ba.published_revision IS NOT NULL)))"
R0="(SELECT * FROM brownlow_season_votes WHERE ${ACC//SEASON/brownlow_season_votes.season})"
R1="(SELECT * FROM brownlow_season_votes WHERE brownlow_season_votes.season IN (SELECT accepted_season.year FROM seasons accepted_season WHERE ${ACC//SEASON/accepted_season.year}))"
PID=$($P -c "SELECT player_id FROM brownlow_season_votes GROUP BY player_id ORDER BY count(*) DESC, player_id LIMIT 1")
declare -A Q
Q[player-career]="SELECT season, votes FROM RDR brownlow_season_votes WHERE player_id = $PID ORDER BY season"
Q[grid-winners]="SELECT count(*) FROM players p WHERE p.id IN (SELECT player_id FROM RDR brownlow_season_votes WHERE is_winner)"
Q[season-totals]="SELECT b.season, sum(b.votes) FROM RDR b GROUP BY b.season ORDER BY b.season"
Q[career-leaders]="SELECT player_id, sum(votes) v FROM RDR b GROUP BY player_id ORDER BY v DESC, player_id LIMIT 20"
for k in player-career grid-winners season-totals career-leaders; do
  for v in 0 1; do
    r=R$v; q="${Q[$k]//RDR/${!r}}"
    plan=$($P -c "EXPLAIN (FORMAT JSON) $q" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const p=JSON.parse(s)[0];console.log('cost='+p.Plan['Total Cost'])})")
    best=999999; jit=no
    for i in 1 2 3; do
      out=$($P -c "EXPLAIN (ANALYZE, TIMING OFF) $q")
      t=$(echo "$out" | sed -n 's/^Execution Time: \([0-9.]*\) ms/\1/p'); echo "$out" | grep -q '^JIT:' && jit=yes
      best=$(node -e "console.log(Math.min($best,$t))")
    done
    hash=$($P -c "$q" | sha256sum | cut -c1-16)
    echo "$k v$v $plan jit=$jit best-of-3=${best}ms result-sha=$hash" >> $O
  done
done
unset PGPASSWORD
IR drop-db $DB --acknowledge-destroy $DB >> $O 2>&1
echo "== bench2 done $(date -u +%FT%TZ) load $(cut -d' ' -f1-3 /proc/loadavg) (player $PID)" >> $O
