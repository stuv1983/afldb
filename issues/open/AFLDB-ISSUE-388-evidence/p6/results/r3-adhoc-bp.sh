export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; K=/mnt/ssd/afldb-i388-p6-kit; S=20261216T2215Z; OS=20261216T0530Z; P=/mnt/ssd/afldb-i388-p6; C=$P-cand-$S; export AFLDB_P5_TELEMETRY_DIR=$C/p6/telemetry AFLDB_KIT_DIR=$K AFLDB_P5_PLANNED_LOADS=0 AFLDB_P5_PASS_ID=r3-bp
cd $K; L=$K/r9/r3
run() { node remed-probe.cjs $1/repo http://127.0.0.1:$2 $C/p6/out/bp-$3-$4 --design $3 --items ph-draft,ph-draft-filtered --widths 559,560,561 > $L/bp-$3-$4.log 2>&1; echo "bp-$3-$4 rc=$?"; }
run $P-ca-$S 3895 ca new; run $P-ca-$OS 3896 ca old
for d in fr sd; do bash serve.sh start $P-$d-$S 3897 > $L/serve-bp.log 2>&1 || { echo serve fail; exit 1; }; bash serve.sh start $P-$d-$OS 3898 > $L/serve-bp2.log 2>&1 || { echo serve2 fail; exit 1; }
run $P-$d-$S 3897 $d new; run $P-$d-$OS 3898 $d old
bash serve.sh stop $P-$d-$S 3897 > /dev/null 2>&1; echo "stop $?"; bash serve.sh stop $P-$d-$OS 3898 > /dev/null 2>&1; echo "stop $?"; done
grep -h "page:origin" $L/bp-*.log | sed -E 's/header:q [^|]*\|//; s/page:q [^|]*\|//'
