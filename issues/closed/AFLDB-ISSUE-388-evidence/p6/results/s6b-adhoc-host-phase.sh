#!/usr/bin/env bash
# usage: h.sh <label> <phase> [args]  -> runs kit phase on host, saves to ev/ph-<label>.txt
W=/mnt/ssd/afldb-i388-p6-dev-20261216T1009Z
L="$1"; shift
ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100 "bash /mnt/ssd/afldb-i388-p6-dev-20261216T1009Z/kit/dev-deploy-host.sh /mnt/ssd/afldb-i388-p6-dev-20261216T1009Z $*" 2>&1 | sed 's/\r$//' | tee /c/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/ev/ph-$L.txt
echo "RC=${PIPESTATUS[0]}" | tee -a /c/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/ev/ph-$L.txt
