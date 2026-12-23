# Stream V: run the lanes. dbchain and nodb in parallel (heavy jobs gated by the cycle semaphore); main waits for both.
source /mnt/ssd/afldb-cycle-20261223/M/V/scripts/env.sh
( bash $V/scripts/dbchain.sh; echo "DBCHAIN-EXIT rc=$?" >> $E/dbchain.txt ) &
( bash $V/scripts/nodb.sh; echo "NODB-EXIT rc=$?" >> $E/nodb.txt ) &
bash $V/scripts/main.sh; echo "MAIN-EXIT rc=$?" >> $E/main.txt
wait
