# Stream J: re-run the migration 122 qualification under fresh names once the first q122 run has finished.
J=/mnt/ssd/afldb-cycle-20261224/J; S=$J/scripts
for i in $(seq 1 240); do [ "$(grep -c '== q122 r1 done' $J/evidence/q122.txt)" -ge 1 ] && break; sleep 15; done
bash $S/j3.sh q122 r2
echo "chainQ done $(date -u +%FT%TZ)" >> $J/evidence/chain.txt
