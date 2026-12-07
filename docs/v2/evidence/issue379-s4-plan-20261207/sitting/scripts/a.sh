
say "S4-A gate, pins, fresh post-348 backup"
window 2240
writers
batches
pins
[ ! -e "$W" ] || halt "$W exists (sitting already started?)" 3
mkdir -m 0700 "$W" || halt "mkdir $W" 3
B=/home/arm/backups/afldb-i379-s4-pre-$(date -u +%Y%m%dT%H%M%SZ)
[ ! -e "$B" ] || halt "$B exists" 3
cd /home/arm/projects/afldb || halt "no checkout" 3
bash tools/maintenance/backup.sh --dir "$B" --keep 1000; brc=$?
echo "backup_rc=$brc"; [ "$brc" = 0 ] || halt "backup.sh failed rc $brc" 3
cd "$B" && for f in afldb_prod-*.dump; do sha256sum "$f" > "$f.sha256"; done
ls -la "$B"; cat "$B"/*.sha256
echo "$B" > "$W/backup-dir"
echo "BACKUP_DIR=$B"
say "S4-A done"
