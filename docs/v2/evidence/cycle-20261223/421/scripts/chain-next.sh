# Stream P: run chain8 (mutation) then chain7 (UI banner) once chain6 has finished. Waits by pid file match.
cd /mnt/ssd/afldb-cycle-20261223/P
while pgrep -f "scripts/chain6.sh" > /dev/null; do sleep 30; done
bash scripts/chain8.sh > evidence-r3/chain8.out 2>&1
bash scripts/chain7.sh > evidence-r3/chain7.out 2>&1
