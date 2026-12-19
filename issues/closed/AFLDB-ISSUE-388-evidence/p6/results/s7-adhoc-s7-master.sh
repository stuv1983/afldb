#!/usr/bin/env bash
# S7 master (host scratch, brief 118): waits for chain A, then runs chain B, then chain C+D; stops at the first STOP marker
K=/mnt/ssd/afldb-i388-p6-kit; D=$K/s7/done.txt
until grep -q "CHAIN-A-DONE\|CHAIN-A-STOP" $D; do sleep 20; done
grep -q CHAIN-A-STOP $D && { echo MASTER-HALT-A >> $D; exit 1; }
bash $K/s7-chain-b.sh > $K/s7/chain-b.out 2>&1
grep -q "CHAIN-B-STOP" $D && { echo MASTER-HALT-B >> $D; exit 1; }
bash $K/s7-chain-cd.sh > $K/s7/chain-cd.out 2>&1
echo MASTER-DONE >> $D
