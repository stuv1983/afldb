#!/bin/bash
# Stage 2: seed about 138,000 aged entries (plus survivors) in a disposable release `big`, and point `current` at it.
set -u
. "$(dirname "$0")/env.sh"
B=$FX/releases/big/.next/standalone/.next/server/app
rm -rf $FX/releases/big; mkdir -p $B
log "seeding $B"
python3 $W/seed.py $B
ln -s $FX/releases/big $FX/current.new && mv -T $FX/current.new $FX/current
log "current -> $(readlink $FX/current)"
log "files=$(find $B -type f | wc -l) du=$(du -sh $B | cut -f1) eligible_independent=$(eligible $B)"
df -h $B | tail -1
