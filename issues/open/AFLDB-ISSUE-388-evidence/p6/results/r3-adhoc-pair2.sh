#!/usr/bin/env bash
# orchestrator 9, R2: carry-forward proof per design, new build (3fb37000) against the readiness-tree build (53a7bc7d) of the same design; then R3 per design (site-design-check, body, seo, /aflw cache, E10)
export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; export RUNSH=run-own.sh
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/r9/r3/done.txt; L=$K/r9/r3; R="bash $L/r3-r.sh"; S=20261216T2215Z; BS=20261216T2150Z; P=/mnt/ssd/afldb-i388-p6; C=$P-cand-$S; B=$P-base-$BS; O=$C/p6/out; OS=20261216T0530Z
until grep -q "MAIN-DONE" $D; do sleep 15; done
export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_KIT_DIR=$K; declare -A PORT=( [fr]=3893 [sd]=3894 [ca]=3895 )
sv() { bash $K/serve.sh start $1 $2 $3 > $L/serve-$2.log 2>&1; rc=$?; echo "serve $2 EXIT=$rc" >> $D; return $rc; }; st() { bash $K/serve.sh stop $1 $2 > $L/stop-$2.log 2>&1; echo "stop $2 EXIT=$?" >> $D; }
step() { local sn=$1; shift; AFLDB_P5_PASS_ID=r3-$sn AFLDB_P5_PLANNED_LOADS=0 "$@" > $L/$sn.log 2>&1; echo "$sn rc=$? $(date -u +%T)" >> $D; }
cd $K
for d in fr sd ca; do N=$P-$d-$S; OLD=$P-$d-$OS; p=${PORT[$d]}; n=http://127.0.0.1:$p; o=http://127.0.0.1:3896; sv $N $p || exit 1; sv $OLD 3896 || exit 1; mkdir -p $O/pair-$d $O/remed-base-$d $O/scope-base-$d
  N_="$N" OLD_="$OLD" n_="$n" o_="$o" O_="$O/pair-$d/html" T_="$AFLDB_P5_TELEMETRY_DIR" node -e 'const e=process.env,t="issues/open/AFLDB-ISSUE-388-evidence/baseline/tools";process.stdout.write(JSON.stringify({builds:{cand:{repo:`${e.N_}/repo`,base:e.n_},base:{repo:`${e.OLD_}/repo`,base:e.o_}},normaliser:`${e.N_}/repo/${t}/normalise-html.cjs`,redactor:`${e.N_}/repo/${t}/redact-emails.cjs`,out:e.O_,runTag:"afldb-issue388-p6",group:"all-nolog",telemetryDir:e.T_,passId:"r3-pair-html",planned:0}))' > $O/pair-$d/cfg.json
  [ $d = fr ] || step pair-html-$d node html-compare.cjs $O/pair-$d/cfg.json
  step pair-header-$d node pair-probe.cjs header $N/repo $n $o $O/pair-$d/header.json
  step remed-base-$d node remed-probe.cjs $OLD/repo $o $O/remed-base-$d --design $d --frames
  step scope-base-$d node header-scope.cjs $OLD/repo $o $O/scope-base-$d --design $d --part strips --no-frames
  step row-links-$d node row-links.cjs $N/repo $n $O/row-links-$d.json
  st $N $p; st $OLD 3896; done
echo PAIR-DONE >> $D
for t in cand fr sd ca; do if [ $t = cand ]; then W=$C; p=3891; else W=$P-$t-$S; p=${PORT[$t]}; fi; $R four-$t 0 - serve-four $t; $R sdcheck-$t 0 r3-sdcheck-$t sdcheck $t; st $W $p; done
sed -e "s/20261216T0525Z/$S/; s/20261216T0530Z/$S/; s/s7-e10/r3-e10/g" s7-e10.sh > r9/r3/r3-e10.sh; grep -q "$S" r9/r3/r3-e10.sh || exit 1
sv $C 3891; sv $B 3892
step aflw-cache-cand node s7-adhoc-aflw-cache.cjs $K $C/repo http://127.0.0.1:3891 cand $O/aflw-cache-cand.json
for d in fr sd ca; do p=${PORT[$d]}; W=$P-$d-$S; sv $W $p; $R body-$d 110 - body $d; $R seo-$d 110 - seo $d; step aflw-cache-$d node s7-adhoc-aflw-cache.cjs $K $W/repo http://127.0.0.1:$p $d $O/aflw-cache-$d.json; bash r9/r3/r3-e10.sh $d > $L/e10-$d.log 2>&1; echo "e10-$d EXIT=$?" >> $D; st $W $p; done
st $B 3892; st $C 3891; $R after-count2 0 - search-count --since "$(cat $L/window-start.txt)"; $R after-ledger2 0 - ledger; echo ALL-DONE >> $D
