# Stream T: ISSUE-422 discrimination and deliberate-load runs. Takes one heavy.sh slot for the whole experiment.
# old = the 8aaf8be0 acceptedBrownlowRowsSql (per-row form) with the new test file; new = branch head.
# CPU load: N busy loops, each self-limited by `timeout`, killed by recorded PID at the end.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
F=src/db/queries/brownlow-readiness.ts; O=$E/load2.txt; N=${STRESS_N:-22}
old() { git show 8aaf8be0:$F > $F; }
new() { git checkout -q -- $F; }
cc() { bash $T/scripts/cc.sh "$@" > /dev/null 2>&1; echo "$1 rc=$?" >> $O; }
echo "== load2 start $(date -u +%FT%TZ) head $(git rev-parse --short HEAD) nproc $(nproc) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
pids=()
for i in $(seq 1 $N); do timeout 480 sh -c 'while :; do :; done' & pids+=($!); done
echo "stress started: $N busy loops pids ${pids[*]} $(date -u +%FT%TZ)" >> $O
sleep 45; echo "load under stress: $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
old; cc sold1 tests/integration/club-comparison.test.ts
new; cc snew1 tests/integration/club-comparison.test.ts
old; cc sold2 tests/integration/club-comparison.test.ts
new; cc snew2 tests/integration/club-comparison.test.ts
cc snew3 tests/integration/club-comparison.test.ts
cc ssib tests/integration/club-comparison-route.test.ts tests/integration/grid-solver.test.ts tests/integration/query-builder.test.ts
echo "load at end of stress: $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
kill "${pids[@]}" 2>/dev/null; wait "${pids[@]}" 2>/dev/null
echo "stress stopped $(date -u +%FT%TZ); remaining busy loops: $(for p in ${pids[@]}; do kill -0 $p 2>/dev/null && echo $p; done | wc -l)" >> $O
sleep 90; echo "load before quiet siblings: $(cut -d" " -f1-3 /proc/loadavg)" >> $O
cc qsib tests/integration/club-comparison-route.test.ts tests/integration/grid-solver.test.ts tests/integration/query-builder.test.ts
new; echo "final status: [$(git status --porcelain)] head $(git rev-parse --short HEAD)" >> $O
echo "== load2 done $(date -u +%FT%TZ)" >> $O
