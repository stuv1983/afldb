source /mnt/ssd/afldb-c1222-final-20261222T0318Z/env.sh
unset AFLDB_V2_PG_ROOT AFLDB_V2_PG_PORT AFLDB_V2_PG_BIN AFLDB_PYTHON AFLDB_REBUILD_CAPTURE_ROOT
t0=$(date +%s)
tools/dev/run-issue265-phase-b.sh --workspace /mnt/ssd/afldb-c1222-final-phaseb-20261222T0318Z --port 55541 --checkout $W/src --remove > $W/evidence/logs/phaseb.log 2>&1
echo "phaseb rc=$? $(( $(date +%s)-t0 ))s $(date -u +%FT%TZ)" >> $W/evidence/phaseb.txt
