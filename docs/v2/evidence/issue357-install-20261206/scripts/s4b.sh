# ISSUE-357 INSTALL-KIT.md section 4, production (as arm): append exactly one forced-command key line.
set -u
A=~/.ssh/authorized_keys
LINE='command="/bin/sh /home/arm/afldb-ops-prod/afldb-disk-status.sh",restrict ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGO5DnsLOfaCtQPSKvaZhoOnNIcwLrwX22FNEFXI+THG afldb-disk-status'
echo "date_utc=$(date -u +%FT%TZ) host=$(hostname) user=$(id -un)"
[ -f "$A" ] || { echo "STOP: no authorized_keys"; exit 1; }
n0=$(grep -c 'afldb-disk-status' "$A"); echo "before: lines=$(wc -l < "$A") disk_status_lines=$n0 sha256=$(sha256sum < "$A" | cut -d' ' -f1)"
[ "$n0" = 0 ] || { echo "STOP: a disk-status line already exists"; exit 1; }
cp -p "$A" "$A.bak-i357-20261206" || { echo "STOP: backup failed"; exit 1; }
[ -z "$(tail -c 1 "$A")" ] || printf '\n' >> "$A"
printf '%s\n' "$LINE" >> "$A"
n1=$(grep -c 'afldb-disk-status' "$A"); echo "after: lines=$(wc -l < "$A") disk_status_lines=$n1 sha256=$(sha256sum < "$A" | cut -d' ' -f1)"
grep -n 'afldb-disk-status' "$A"
ls -la "$A" "$A.bak-i357-20261206"
diff "$A.bak-i357-20261206" "$A"
[ "$n1" = 1 ] && echo "S4B_OK" || echo "S4B_FAIL"
