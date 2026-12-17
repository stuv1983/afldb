#!/usr/bin/env bash
# usage: c.sh <label> -> census (read-only) saved to ev/census-<label>.txt
W=/mnt/ssd/afldb-i388-p6-dev-20261216T1009Z
ssh -o BatchMode=yes -i ~/.ssh/afldb_dev arm@10.0.40.100 "export PATH=\$HOME/.nvm/versions/node/v22.23.2/bin:\$PATH; AFLDB_KIT_DIR=/mnt/ssd/afldb-i388-p6-dev-20261216T1009Z/kit node /mnt/ssd/afldb-i388-p6-dev-20261216T1009Z/kit/s6x-census.cjs /mnt/ssd/afldb-i388-p6-dev-20261216T1009Z/co" 2>&1 | tee /c/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/ev/census-$1.txt
