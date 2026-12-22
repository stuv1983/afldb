# Stream T: ISSUE-422 discrimination and deliberate-load runs. Takes one heavy.sh slot for the whole experiment.
# old = the 8aaf8be0 acceptedBrownlowRowsSql (per-row form) with the new test file; new = branch head.
# CPU load: N busy loops, each self-limited by `timeout`, killed by recorded PID at the end.
set -uo pipefail
source /mnt/ssd/afldb-cycle-20261223/T/scripts/env.sh
F=src/db/queries/brownlow-readiness.ts; O=$E/load.txt; N=${STRESS_N:-20}
old() { git show 8aaf8be0:$F > $F; }
new() { git checkout -q -- $F; }
cc() { bash $T/scripts/cc.sh "$@" > /dev/null 2>&1; echo "$1 rc=$?" >> $O; }
echo "== load start $(date -u +%FT%TZ) head $(git rev-parse --short HEAD) nproc $(nproc) load $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
old; echo "old reader in place: $(git status --porcelain)" >> $O
cc d1 tests/integration/club-comparison.test.ts            # quiet, old reader: discrimination of the new gate
new; echo "restored: [$(git status --porcelain)]" >> $O
pids=()
for i in $(seq 1 $N); do timeout 300 sh -c 'while :; do :; done' & pids+=($!); done
echo "stress started: $N busy loops pids ${pids[*]} $(date -u +%FT%TZ)" >> $O
sleep 30; echo "load under stress: $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
old; cc s-old1 tests/integration/club-comparison.test.ts
new; cc s-new1 tests/integration/club-comparison.test.ts
old; cc s-old2 tests/integration/club-comparison.test.ts
new; cc s-new2 tests/integration/club-comparison.test.ts
cc s-new3 tests/integration/club-comparison.test.ts
echo "load at end of stress: $(cut -d' ' -f1-3 /proc/loadavg)" >> $O
kill "${pids[@]}" 2>/dev/null; wait "${pids[@]}" 2>/dev/null
echo "stress stopped $(date -u +%FT%TZ); remaining busy loops: $(for p in ${pids[@]}; do kill -0 $p 2>/dev/null && echo $p; done | wc -l)" >> $O
new; echo "final status: [$(git status --porcelain)] head $(git rev-parse --short HEAD)" >> $O
echo "== load done $(date -u +%FT%TZ)" >> $O
