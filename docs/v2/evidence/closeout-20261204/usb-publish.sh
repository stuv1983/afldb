# usb-publish.sh DEST EXPECT_UUID
# Copies the verified staged dump to DEST under a .partial name, flushes, reads it back
# from disk with O_DIRECT, compares SHA-256 with the source sidecar, validates with
# pg_restore --list, writes the checksum file, then publishes the final names.
set -euo pipefail
DEST="$1"; EXPECT_UUID="$2"
S=/mnt/ssd/afldb-usb-staging-20261204T011012Z
N=afldb_prod-20261204-121012.dump
SRC_SHA=$(cut -d' ' -f1 "$S/$N.sha256")
[[ "$SRC_SHA" =~ ^[0-9a-f]{64}$ ]] || { echo "STOP: bad source sidecar"; exit 3; }
MP=$(findmnt -no TARGET --target "$DEST")
DEV=$(findmnt -no SOURCE --target "$DEST"); FST=$(findmnt -no FSTYPE --target "$DEST")
UUID=$(lsblk -no UUID "$DEV")
echo "dest=$DEST mount=$MP dev=$DEV fstype=$FST uuid=$UUID"
[ "$UUID" = "$EXPECT_UUID" ] || { echo "STOP: uuid mismatch"; exit 3; }
[ -d "$DEST" ] && [ -w "$DEST" ] || { echo "STOP: $DEST missing or not writable"; exit 3; }
[ ! -e "$DEST/$N" ] && [ ! -e "$DEST/$N.partial" ] && [ ! -e "$DEST/$N.sha256" ] || { echo "STOP: target name exists"; exit 3; }
echo "free_before=$(df -B1 --output=avail "$DEST" | tail -1)"
# Source re-check before copying.
(cd "$S" && sha256sum -c "$N.sha256")
umask 077
cp --no-clobber "$S/$N" "$DEST/$N.partial"
chmod 600 "$DEST/$N.partial"
sync -f "$DEST/$N.partial"; sync
# Read back from the device, bypassing the page cache.
RB_SHA=$(dd if="$DEST/$N.partial" iflag=direct bs=4M status=none | sha256sum | cut -d' ' -f1)
SZ_SRC=$(stat -c %s "$S/$N"); SZ_DST=$(stat -c %s "$DEST/$N.partial")
echo "source_sha256=$SRC_SHA"
echo "readback_sha256=$RB_SHA (O_DIRECT)"
echo "size_source=$SZ_SRC size_dest=$SZ_DST"
[ "$RB_SHA" = "$SRC_SHA" ] && [ "$SZ_SRC" = "$SZ_DST" ] || { echo "FAIL: readback mismatch; .partial kept for inspection"; exit 4; }
pg_restore --list "$DEST/$N.partial" > /dev/null
echo "pg_restore_list_rc=0 toc=$(pg_restore --list "$DEST/$N.partial" | grep -c '^[0-9]') $(pg_restore --list "$DEST/$N.partial" | grep -E '^;\s+dbname:' | tr -s ' ')"
printf '%s  %s\n' "$SRC_SHA" "$N" > "$DEST/$N.sha256.partial"
chmod 600 "$DEST/$N.sha256.partial"
sync -f "$DEST/$N.sha256.partial"
mv --no-clobber "$DEST/$N.partial" "$DEST/$N"
mv --no-clobber "$DEST/$N.sha256.partial" "$DEST/$N.sha256"
sync -f "$DEST/$N"; sync
(cd "$DEST" && sha256sum -c "$N.sha256")
ls -la --time-style=full-iso "$DEST"
echo "published=$(TZ=Australia/Melbourne date '+%F %T %Z')"
echo "free_after=$(df -B1 --output=avail "$DEST" | tail -1)"
echo PUBLISH_OK
