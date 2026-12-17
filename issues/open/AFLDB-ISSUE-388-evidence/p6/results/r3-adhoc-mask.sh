export PATH="$HOME/.nvm/versions/node/v22.23.2/bin:$PATH"; K=/mnt/ssd/afldb-i388-p6-kit; P=/mnt/ssd/afldb-i388-p6-cand-; N=${P}20261216T2215Z; cd $K; mkdir -p $N/p6/out/mask
m() { nice -n 10 node masked-compare.cjs $N/repo $P$2/p6/out/$3 $N/p6/out/$4 $N/p6/out/scope-$1/header-scope-$1.json $N/p6/out/mask/$5.json > r9/r3/mask-$5.log 2>&1; echo "mask-$5 rc=$? $(date -u +%T)" >> r9/r3/done.txt; }
[ -f $N/p6/out/scope-fr/header-scope-fr.json ] || exit 1
m fr 20261216T0525Z pw-live-p6-fr pw-live-p6-fr counted-fr; m sd 20261215T1830Z pw-live-p6-sd pw-live-p6-sd counted-sd; m ca 20261215T1000Z pw-live-p6-ca pw-live-p6-ca counted-ca
m fr 20261216T0525Z ph-fr ph-fr ph-fr; m sd 20261215T1830Z ph-sd ph-sd ph-sd; m ca 20261215T1000Z ph-ca ph-ca ph-ca
for d in fr sd ca; do m $d 20261216T0525Z sweep-$d/images sweep-$d/images sweep-$d; done; m fr 20261216T0525Z sweep-cand/images sweep-cand/images sweep-cand
m fr 20261216T0525Z pw-live-fr pw-live-fr p5-fr; m sd 20261215T1830Z pw-live-sd pw-live-sd p5-sd; m ca 20261215T1000Z pw-live-ca pw-live-ca p5-ca
m fr 20261216T0525Z pw-live-p6-fr-unanswered pw-live-p6-fr-unanswered consent-fr; m sd 20261215T1830Z pw-live-p6-sd-unanswered pw-live-p6-sd-unanswered consent-sd; m ca 20261215T1000Z pw-live-p6-ca-unanswered pw-live-p6-ca-unanswered consent-ca; echo MASK-DONE >> r9/r3/done.txt
