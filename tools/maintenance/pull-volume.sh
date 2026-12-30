#!/usr/bin/env bash
#
# AFLDB-ISSUE-352: the hard storage limit of the nightly off-host pull: a filesystem of a fixed size in one file, mounted over the pull's directory.
#
#   sudo pull-volume.sh create   <dir> <image> <MiB>   build <image>, copy <dir> into it and compare. The running pull is not changed.
#   sudo pull-volume.sh activate <dir> <image>         mount it over <dir>, now and at every start (a systemd mount unit)
#        pull-volume.sh check    <dir> <image> <MiB>   read-only: mounted, right size, fully allocated, right owner
#   sudo pull-volume.sh rollback <dir> <image>         unmount, copy what arrived since back into <dir>; the image is kept
#
# Why a file and not a quota: the disks of the pull machine were made without quota support. ext4 needs it switched on while unmounted, XFS needs a
# new mount, and both would stop everything else on that disk. The file changes no existing filesystem, mount or partition.
# Both directions are bounded: the pull cannot take more than <MiB>, because the filesystem ends there; and nobody else can take the pull's space,
# because every block of the file is written before it is used. A discard (fstrim) of the mounted filesystem would give blocks back, so the unit
# mounts with nodiscard, stays out of /etc/fstab (which is what the weekly fstrim reads), and `check` compares the allocated blocks.
# The old content of <dir> stays untouched below the mount: that is the way back. No step deletes a copy.
#
set -euo pipefail
umask 077
stop() { echo "STOP: $*" >&2; exit 1; }
[[ $# -ge 3 ]] || { sed -n '3,9p' "$0" >&2; exit 2; }
what=$1 dir=$2 img=$3 mib=${4:-}
[[ "$dir" == /* && "$img" == /* && "$dir" != / && "$dir" != */ && "$dir$img" != *[[:space:]\\%]* ]] || stop "two absolute paths, without spaces or a slash at the end"
[[ -d "$dir" && ! -L "$dir" ]] || stop "$dir is not a directory"
RESERVE_MIB="${AFLDB_PULL_VOLUME_RESERVE_MIB:-51200}"   # free space that must remain on the disk below, after the file exists
[[ "$RESERVE_MIB" =~ ^[1-9][0-9]{0,7}$ ]] || stop "AFLDB_PULL_VOLUME_RESERVE_MIB is not a whole number"
unit=$(systemd-escape -p --suffix=mount "$dir"); file=/etc/systemd/system/$unit
root() { [[ $EUID -eq 0 ]] || stop "run as root"; }
idle() { exec 8<"$dir"; flock -n 8 || stop "a pull is running; it holds the lock of $dir"; }
size() { [[ "$mib" =~ ^[1-9][0-9]{0,6}$ ]] || stop "the size in MiB is missing"; }
same() { local d; d=$(rsync -rlpgoc --delete --itemize-changes --dry-run "$1/" "$2/") || stop "the comparison itself failed"; [[ -z "$d" ]]; }   # equal names, bytes, owners and modes

check() {
  local bad=0 t; say() { echo "$1 $2"; [[ $1 == ok ]] || bad=1; }
  t=$(findmnt -rno FSTYPE,OPTIONS --mountpoint "$dir" || true)
  [[ "$t" == ext4\ * ]] && say ok "mounted: $t" || say BAD "nothing is mounted on $dir"
  [[ "$t" == "ext4 rw"* ]] && say ok "writable" || say BAD "not mounted for writing: after an error the filesystem goes read-only"
  [[ -e "/etc/systemd/system/multi-user.target.wants/$unit" ]] && say ok "mounted at every start" || say BAD "$unit is not enabled: the next start comes up without it"
  [[ "$t" == *nodiscard* || "$t" != *discard* ]] && say ok "no discard" || say BAD "mounted with discard"
  t=$(findmnt -rno SOURCE --mountpoint "$dir" || true); t=$(cat "/sys/block/${t##*/}/loop/backing_file" 2> /dev/null || true)
  [[ "$t" == "$img" ]] && say ok "its file is $img" || say BAD "its file is '${t:-unknown}', not $img"
  t=$(stat -c '%s %b %B' -- "$img" 2> /dev/null || echo 0 0 0); read -r s b B <<< "$t"
  (( s == mib * 1048576 )) && say ok "the file has $mib MiB" || say BAD "the file has $s bytes, not $mib MiB"
  (( s > 0 && b * B >= s )) && say ok "every block of the file is allocated" || say BAD "only $((b * B)) of $s bytes of the file are allocated: others could take the rest"
  t=$(( $(stat -f -c '%S*%b' -- "$dir") ))
  (( t <= mib * 1048576 )) && say ok "the filesystem holds $((t / 1048576)) MiB in total" || say BAD "the filesystem of $dir holds $((t / 1048576)) MiB"
  t=$(stat -c '%U %a' -- "$dir"); [[ "$t" == *" 700" && "$t" != root* ]] && say ok "owner and mode: $t" || say BAD "owner and mode: $t"
  [[ ! -e "$dir/lost+found" ]] && say ok "no lost+found" || say BAD "lost+found is there again (after a repair): look into it, then remove it, or the pull refuses"
  [[ $bad = 0 ]] && echo CHECKED
  return $bad
}

case $what in
create)
  root; size; idle
  [[ ! -e "$img" && ! -e "$img.new" ]] || stop "$img or $img.new exists"
  ! mountpoint -q "$dir" || stop "$dir is a mount already"
  free=$(( $(stat -f -c '%S*%a' -- "$(dirname "$img")") / 1048576 )); used=$(du -sm -- "$dir" | cut -f1)
  (( free >= mib + RESERVE_MIB )) || stop "$free MiB free; $mib for the file and $RESERVE_MIB for the others are needed"
  (( used * 2 <= mib )) || stop "$dir holds $used MiB, more than half of $mib"
  tmp=$(mktemp -d); trap 'mountpoint -q "$tmp" && umount "$tmp"; rmdir "$tmp"; [[ ! -e "$img.new" ]] || rm -f "$img.new"' EXIT
  nice -n 19 ionice -c 3 dd if=/dev/zero of="$img.new" bs=1M count="$mib" conv=fsync status=none
  mkfs.ext4 -q -F -m 0 -N 20000 -E "nodiscard,lazy_itable_init=0,lazy_journal_init=0,root_owner=$(stat -c %u:%g -- "$dir")" "$img.new"
  mount -o loop,nodev,nosuid,noexec,nodiscard "$img.new" "$tmp"; rmdir "$tmp/lost+found"
  rsync -a "$dir/" "$tmp/"; same "$dir" "$tmp" || stop "the copy differs from $dir"
  umount "$tmp"; mv "$img.new" "$img"; echo "CREATED $img ($mib MiB); $dir is unchanged";;
activate)
  root; idle
  [[ -f "$img" ]] || stop "$img is missing"; [[ ! -e "$file" ]] || stop "$file exists"; ! mountpoint -q "$dir" || stop "$dir is a mount already"
  tmp=$(mktemp -d); trap 'mountpoint -q "$tmp" && umount "$tmp"; rmdir "$tmp"' EXIT
  mount -o loop,ro,noload "$img" "$tmp"; same "$dir" "$tmp" || stop "$dir changed since create: remove $img and create it again"; umount "$tmp"
  printf '%s\n' '[Unit]' 'Description=AFLDB off-host pull: filesystem of a fixed size (AFLDB-ISSUE-352)' '' '[Mount]' "What=$img" "Where=$dir" 'Type=ext4' \
    'Options=loop,nodev,nosuid,noexec,noatime,nodiscard' '' '[Install]' 'WantedBy=multi-user.target' > "$file"
  chmod 644 "$file"; systemctl daemon-reload
  # Enabled only once it is mounted: a unit that fails today must not cover newer copies at some later start.
  systemctl start "$unit" && mountpoint -q "$dir" || { systemctl stop "$unit" || true; rm -f "$file"; systemctl daemon-reload; stop "not mounted; the unit is removed again and $dir is as before"; }
  systemctl enable "$unit"
  echo "ACTIVATED $unit";;
check) size; check;;
rollback)
  root; idle; exec 8<&-   # the lock would keep the filesystem busy
  ! mountpoint -q "$dir" || systemctl stop "$unit"
  ! mountpoint -q "$dir" || stop "$dir is still mounted"
  # From here copies may arrive in the directory below: a later start must not cover them, also when a step below stops. The unit file goes last.
  [[ ! -e "$file" ]] || systemctl disable "$unit"
  tmp=$(mktemp -d); trap 'mountpoint -q "$tmp" && umount "$tmp"; rmdir "$tmp"' EXIT
  # Not read-only: after a power cut ext4 must first replay its journal.
  mount -o loop,nodev,nosuid,noexec,noatime,nodiscard "$img" "$tmp"; rsync -a --ignore-existing "$tmp/" "$dir/"
  d=$(rsync -rc --itemize-changes --dry-run "$tmp/" "$dir/") || stop "the comparison itself failed; $img is not mounted and will not be; repeat rollback"
  [[ -z "$d" ]] || stop "a copy in $dir differs from the one in $img; both are kept, compare them"
  umount "$tmp"; [[ ! -e "$file" ]] || { rm -f "$file"; systemctl daemon-reload; }
  echo "ROLLED BACK; $img is kept";;
*) stop "unknown command $what";;
esac
