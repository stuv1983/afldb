#!/usr/bin/env bash
# orchestrator 9, R2 evidence: waits for the builds, then E1 (cand, base) with the fr chain beside it, then cand sweep with sd, then ca
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; export RUNSH=run-own.sh
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/r9/r3/done.txt; L=$K/r9/r3; R="bash $L/r3-r.sh"; S=20261216T2215Z; BS=20261216T2150Z; P=/mnt/ssd/afldb-i388-p6; C=$P-cand-$S; B=$P-base-$BS; O=$C/p6/out
until grep -q "BUILD-CHAIN-" $D; do sleep 15; done; grep -q BUILD-CHAIN-DONE $D || exit 1
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_KIT_DIR=$K; mkdir -p $O $AFLDB_P5_TELEMETRY_DIR; OLDC=$P-cand-20261216T0525Z
cp -p $OLDC/p6/out/classic-nr.json $O/classic-nr.json; sha256sum $OLDC/p6/out/classic-nr.json $O/classic-nr.json > $L/classic-nr-sha.txt
sv() { bash $K/serve.sh start $1 $2 > $L/serve-$2.log 2>&1; rc=$?; echo "serve $2 EXIT=$rc" >> $D; return $rc; }; st() { bash $K/serve.sh stop $1 $2 > $L/stop-$2.log 2>&1; echo "stop $2 EXIT=$?" >> $D; }
step() { n=$1; shift; AFLDB_P5_PASS_ID=r3-$n AFLDB_P5_PLANNED_LOADS=0 "$@" > $L/$n.log 2>&1; echo "$n rc=$? $(date -u +%T)" >> $D; }
design() { d=$1; p=$2; W=$P-$d-$S; sv $W $p || return 1; u=http://127.0.0.1:$p; mkdir -p $O/scope-$d $O/remed-$d
  ( cd $K; step scope-$d node header-scope.cjs $W/repo $u $O/scope-$d --design $d; step remed-$d node remed-probe.cjs $W/repo $u $O/remed-$d --design $d --frames )
  AFLDB_SWEEP_PLANNED_LOADS=588 $R sweep-$d 588 r3-sweep-$d sweep $d
  $R counted-$d 6 r3-p6-$d-counted pw-live-p6 $d; $R consent-$d 0 r3-p6-$d-consent pw-live-p6 $d --consent-unanswered; $R ph-$d 0 r3-ph-$d ph $d; $R e11-$d 150 r3-e11-$d pw-live $d; echo "DESIGN-DONE $d $(date -u +%T)" >> $D; st $W $p; }
$R before-count 0 - search-count; $R before-ledger 0 - ledger; date -u +%FT%TZ > $L/window-start.txt
sv $C 3891 || exit 1; sv $B 3892 || exit 1
design fr 3893 &
$R e1-html 2 r3-e1-html html p6e1; cp -r $O/html-compare $O/html-compare-p6e1; cp $O/html-compare.txt $O/html-compare-p6e1.txt
$R e1-html-all 0 r3-e1-html-all html all-nolog; cp -r $O/html-compare $O/html-compare-all; cp $O/html-compare.txt $O/html-compare-all.txt
$R e1-html-all2 0 r3-e1-html-all2 html all-nolog; cp -r $O/html-compare $O/html-compare-all2; cp $O/html-compare.txt $O/html-compare-all2.txt
step chunk-gate bash -c "cd $C/repo && node $K/html-compare.cjs --chunk-files $C/repo/.next/static/chunks/app $B/repo/.next/static/chunks/app $O/chunk-gate.json"
mkdir -p $C/p6/adhoc; cp $K/s4r1/notfound-chunks2.cjs $C/p6/adhoc/; step notfound-chunks node $C/p6/adhoc/notfound-chunks2.cjs $K $C/repo http://127.0.0.1:3891 $B/repo http://127.0.0.1:3892 $C/p6/telemetry $O/notfound-chunks.json
for i in 1 2; do $R css$i 0 r3-e1-css$i css-bytes; cp $O/css-bytes.json $O/css-bytes-run$i.json; cp $O/css-bytes.txt $O/css-bytes-run$i.txt; done
$R font 88 r3-e1-font classic-font-check
( cd $K; step styles node pair-probe.cjs styles $C/repo http://127.0.0.1:3891 http://127.0.0.1:3892 $O/styles-live.json )
st $B 3892; echo E1-DONE >> $D
design sd 3894 &
AFLDB_SWEEP_PLANNED_LOADS=588 $R sweep-cand 588 r3-sweep-cand sweep cand; st $C 3891
design ca 3895 &
wait; $R after-count 0 - search-count --since "$(cat $L/window-start.txt)"; $R after-ledger 0 - ledger; echo MAIN-DONE >> $D
