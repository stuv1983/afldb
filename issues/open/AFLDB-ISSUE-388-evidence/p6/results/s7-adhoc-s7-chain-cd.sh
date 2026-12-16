#!/usr/bin/env bash
# S7 chain C+D (host scratch, brief 118): R3 live-path proof per design at the readiness-tree builds.
# C: site-design-check (four-worker server ALONE, one build at a time, each build's own cold player slug from run.sh COLD / CAND_COLD).
# D: cand (:3891) + base (:3892) + one design server at a time: body, seo, /aflw repeat cache headers, and E10 (fr, ca; sd was run in chain B).
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s7/done.txt; R="bash $K/s7-r.sh"
BS=20261214T1959Z; CS=20261216T0525Z; DS=20261216T0530Z
B=/mnt/ssd/afldb-i388-p6-base-$BS; C=/mnt/ssd/afldb-i388-p6-cand-$CS; O=$C/p6/out
declare -A WSD=( [fr]=/mnt/ssd/afldb-i388-p6-fr-$DS [sd]=/mnt/ssd/afldb-i388-p6-sd-$DS [ca]=/mnt/ssd/afldb-i388-p6-ca-$DS )
declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_KIT_DIR=$K
stopall() { for p in "$C 3891" "$B 3892" "${WSD[fr]} 3893" "${WSD[sd]} 3894" "${WSD[ca]} 3895"; do bash $K/serve.sh stop $p >/dev/null 2>&1; done; }
# ---- C ----
for t in cand fr sd ca; do
  $R serve-four-$t 0 - serve-four $t; [ -f /dev/null ] || true
  if [ "$t" = cand ]; then P=3891; W=$C; else P=${PORT[$t]}; W=${WSD[$t]}; fi
  if ss -ltn 2>/dev/null | grep -q ":$P "; then
    $R sdcheck-$t 0 s7-sdcheck-$t sdcheck $t
  else echo "sdcheck-$t SKIPPED (no listener :$P)" >> $D; fi
  bash $K/serve.sh stop $W $P > $K/s7/stop-four-$t.log 2>&1; echo "stop-four-$t EXIT=$?" >> $D
done
echo CHAIN-C-DONE >> $D
# ---- D ----
bash $K/serve.sh start $C 3891 > $K/s7/serve-cand-d.log 2>&1; rc=$?; echo "serve-cand-d EXIT=$rc" >> $D; [ $rc = 0 ] || { stopall; echo CHAIN-D-STOP >> $D; exit 1; }
bash $K/serve.sh start $B 3892 > $K/s7/serve-base-d.log 2>&1; rc=$?; echo "serve-base-d EXIT=$rc" >> $D; [ $rc = 0 ] || { stopall; echo CHAIN-D-STOP >> $D; exit 1; }
AFLDB_P5_PASS_ID=s7-aflw-cache-cand node $K/s7-adhoc-aflw-cache.cjs $K $C/repo http://127.0.0.1:3891 cand $O/s7-aflw-cache-cand.json > $K/s7/aflw-cache-cand.log 2>&1; echo "aflw-cache-cand EXIT=$?" >> $D
for d in fr sd ca; do
  W=${WSD[$d]}; P=${PORT[$d]}
  bash $K/serve.sh start $W $P > $K/s7/serve-$d-d.log 2>&1; rc=$?; echo "serve-$d-d EXIT=$rc" >> $D
  [ $rc = 0 ] || { stopall; echo CHAIN-D-STOP >> $D; exit 1; }
  $R body-$d 110 - body $d
  $R seo-$d 110 - seo $d
  AFLDB_P5_PASS_ID=s7-aflw-cache-$d node $K/s7-adhoc-aflw-cache.cjs $K $W/repo http://127.0.0.1:$P $d $O/s7-aflw-cache-$d.json > $K/s7/aflw-cache-$d.log 2>&1; echo "aflw-cache-$d EXIT=$?" >> $D
  if [ "$d" != sd ]; then bash $K/s7-e10.sh $d > $K/s7/e10-$d.log 2>&1; echo "e10-$d EXIT=$?" >> $D; fi
  bash $K/serve.sh stop $W $P > $K/s7/stop-$d-d.log 2>&1; echo "stop-$d-d EXIT=$?" >> $D
done
bash $K/serve.sh stop $B 3892 > $K/s7/stop-base-d.log 2>&1; echo "stop-base-d EXIT=$?" >> $D
bash $K/serve.sh stop $C 3891 > $K/s7/stop-cand-d.log 2>&1; echo "stop-cand-d EXIT=$?" >> $D
$R after-count-cd 0 - search-count --since "$(cat $K/s7/window-start.txt)"
$R after-ledger-cd 0 - ledger
echo CHAIN-D-DONE >> $D
