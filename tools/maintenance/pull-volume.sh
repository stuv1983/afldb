#!/usr/bin/env bash
#
# AFLDB-ISSUE-352: the hard storage limit of the nightly off-host pull: a filesystem of a fixed size in one file, mounted over the pull's directory.
#
#   sudo pull-volume.sh create   <dir> <image> <MiB>   build <image>, copy <dir> into it and compare. The running pull is not changed.
#   sudo pull-volume.sh activate <dir> <image>         mount it over <dir>, now and at every start (a systemd mount unit)
#        pull-volume.sh check    <dir> <image> <MiB>   read-only: mounted, the recorded filesystem, right size, fully allocated, right owner
#   sudo pull-volume.sh rollback <dir> <image>         unmount, copy what arrived since back into <dir>; the image is kept. Repeat it after any interruption;
#                                                      after a completed one it proves the result again and changes nothing. If copies are missing by then
#                                                      it ends with UNVERIFIED (exit 3): it cannot know whether a later pull removed them or they were lost
#
# Why a file and not a quota: the disks of the pull machine were made without quota support. ext4 needs it switched on while unmounted, XFS needs a
# new mount, and both would stop everything else on that disk. The file changes no existing filesystem, mount or partition.
# Both directions are bounded: the pull cannot take more than <MiB>, because the filesystem ends there; and nobody else can take the pull's space,
# because every block of the file is written before it is used. A discard (fstrim) of the mounted filesystem would give blocks back, so the unit
# mounts with nodiscard, stays out of /etc/fstab (which is what the weekly fstrim reads), and `check` compares the allocated blocks.
# The old content of <dir> stays untouched below the mount: that is the way back. No step deletes a copy.
#
# While a volume belongs to <dir>, the directory below is closed: root's, mode 700. So a pull that runs without the mount fails, whichever version of the
# script it is and whoever starts it, and writes nothing there. `create` records the owner and mode; `rollback` gives them back after every copy is proved.
#
# Names beside <dir>, never below the mount, so they mean the same before, during and after a transition:
#   <dir>.lock         every command that changes something holds it from start to end; the pull holds it too (offhost-pull.sh)
#   <dir>.volume       which image belongs to <dir>, and the identity of its filesystem. The pull refuses any other filesystem, and no filesystem at all
#   <dir>.transition   a rollback has begun and is not finished. While it exists the pull and `activate` refuse; only a completed rollback removes it
#   <dir>.volume.rolled-back.<UTC>   the same record after a completed rollback. Its last rename is the moment of completion
#   <dir>.mount        where a command mounts the image for its own copying. A killed command can leave it; the next command unmounts exactly that one
#
# Paths: root works by path here, so every directory above <dir> and above <image> must belong to root and be writable by nobody else. Where a disk
# belongs to an ordinary account, the operator can name that account in AFLDB_PULL_VOLUME_TRUST; the script then says so. Whoever controls that account
# can swap directories under this script while it runs.
#
set -euo pipefail
umask 077
export LC_ALL=C
stop() { echo "STOP: $*" >&2; exit 1; }
[[ $# -ge 3 ]] || { sed -n '3,9p' "$0" >&2; exit 2; }
what=$1 dir=$2 img=$3 mib=${4:-}
[[ "$dir" == /* && "$img" == /* && "$dir" != / && "$dir" != */ && "$img" != */ && "$dir$img" != *[[:space:]\\%]* ]] || stop "two absolute paths, without spaces or a slash at the end"
[[ -d "$dir" && ! -L "$dir" ]] || stop "$dir is not a directory"
[[ "$(realpath -m -- "$dir")" == "$dir" ]] || stop "$dir is not its own canonical path (a link, or . or .. in it)"
[[ "$(realpath -m -- "$(dirname -- "$img")")/$(basename -- "$img")" == "$img" ]] || stop "$img is not its own canonical path (a link, or . or .. in it)"
lock=$dir.lock record=$dir.volume transition=$dir.transition mnt=$dir.mount
[[ "$img" != "$dir" && "$img" != "$dir"/* && "$dir" != "$img"/* ]] || stop "the image must lie outside $dir"
for p in "$lock" "$record" "$transition" "$mnt" "$record.new" "$transition.new"; do [[ "$img" != "$p" ]] || stop "$img is a name this script uses itself"; done
RESERVE_MIB="${AFLDB_PULL_VOLUME_RESERVE_MIB:-51200}"   # free space that must remain on the disk below, after the file exists
[[ "$RESERVE_MIB" =~ ^[1-9][0-9]{0,7}$ ]] || stop "AFLDB_PULL_VOLUME_RESERVE_MIB is not a whole number"
unit=$(systemd-escape -p --suffix=mount "$dir"); file=/etc/systemd/system/$unit
OPTIONS=nodev,nosuid,noexec,noatime,nodiscard
tmp='' work='' bad_marks=()
size() { [[ "$mib" =~ ^[1-9][0-9]{0,6}$ ]] || stop "the size in MiB is missing"; }

# ---------------------------------------------------------------------------------------------------------------- who may change the paths
trusted() { # PATH: the directory PATH and everything above it
  local p=$1 u g m named=${AFLDB_PULL_VOLUME_TRUST:-} id=0
  if [[ -n "$named" ]]; then id=$(id -u -- "$named" 2> /dev/null) || stop "AFLDB_PULL_VOLUME_TRUST names no account: $named"; fi
  while :; do
    [[ -d "$p" && ! -L "$p" ]] || stop "$p is not a directory"
    read -r u g m < <(stat -c '%u %g %a' -- "$p") || stop "cannot read who owns $p"
    if [[ "$u" != 0 ]]; then
      [[ -n "$named" && "$u" == "$id" ]] || stop "$p belongs to $(id -un -- "$u" 2> /dev/null || echo "$u"), not to root: that account could change what root works on. Move the files, or name the account in AFLDB_PULL_VOLUME_TRUST"
      echo "NOTE $p belongs to $named; accepted because AFLDB_PULL_VOLUME_TRUST names that account"
    fi
    (( (0$m & 0002) == 0 )) || stop "$p is writable by everybody"
    (( (0$m & 0020) == 0 || g == 0 )) || stop "$p is writable by the group $(stat -c %G -- "$p")"
    [[ "$p" != / ]] || break
    p=$(dirname -- "$p")
  done
}
root() { [[ $EUID -eq 0 ]] || stop "run as root"; trusted "$(dirname -- "$dir")"; [[ "$(dirname -- "$img")" == "$(dirname -- "$dir")" ]] || trusted "$(dirname -- "$img")"; }
own_file() { [[ -f "$1" && ! -L "$1" && "$(stat -c '%u %h' -- "$1")" == '0 1' ]] || stop "$1 is not a plain file of root with one name"; }
new_file() { # complete or not there at all: written under PATH.new, synced, then renamed; nothing is replaced and no link is followed
  rm -f -- "$1.new"; (set -o noclobber; cat > "$1.new") 2> /dev/null || stop "$1.new cannot be made"; sync -- "$1.new"
  mv -nT -- "$1.new" "$1" || true; [[ ! -e "$1.new" ]] || { rm -f -- "$1.new"; stop "$1 exists already"; }; sync -- "$(dirname -- "$1")"
}

# ---------------------------------------------------------------------------------------------------------------- exclusion
claim() { # the lock that stays valid while the mount comes and goes
  if [[ ! -e "$lock" && ! -L "$lock" ]]; then (set -o noclobber; : > "$lock") 2> /dev/null || true; fi
  own_file "$lock"; chmod 644 -- "$lock"
  exec 9< "$lock"; flock -n 9 || stop "a pull or another pull-volume.sh is running; it holds $lock"
  [[ "$(stat -Lc %d:%i "/proc/$$/fd/9")" == "$(stat -c %d:%i -- "$lock")" ]] || stop "$lock was replaced"
}
idle() { exec 8<"$dir"; flock -n 8 || stop "a pull is running; it holds the lock of $dir"; }   # a pull that does not know $lock yet

# ---------------------------------------------------------------------------------------------------------------- identity
uuid_of() { blkid -p -s UUID -o value -- "$1" 2> /dev/null || true; }
rec() { sed -n "s/^$1=//p" -- "$record" 2> /dev/null | head -n 1; }
ours() { # the image on disk is the one recorded for this directory
  [[ -e "$img" && ! -L "$img" ]] || stop "$img is missing"
  own_file "$img"; own_file "$record"
  [[ "$(rec image)" == "$img" ]] || stop "the image recorded for $dir is '$(rec image)', not $img; nothing was changed"
  [[ "$(rec owner)" =~ ^[1-9][0-9]*:[0-9]+$ && "$(rec mode)" =~ ^[0-7]{3,4}$ ]] || stop "$record does not say whose $dir is; nothing was changed"
  [[ "$(rec uuid)" =~ ^[0-9a-f-]{36}$ && "$(uuid_of "$img")" == "$(rec uuid)" ]] || stop "$img does not hold the filesystem recorded for $dir; nothing was changed"
}
mounted() { mountpoint -q -- "$dir"; }
mounted_ours() { # what is mounted on the directory is that image, by the kernel's word: one mount, a loop device, the same file
  local src dev n; n=$(findmnt -rno TARGET --mountpoint "$dir" | wc -l); [[ "$n" == 1 ]] || stop "$n filesystems are mounted on $dir, not one; nothing was changed"
  src=$(findmnt -rno SOURCE --mountpoint "$dir"); [[ "$src" =~ ^/dev/loop[0-9]+$ ]] || stop "$dir has '$src' mounted, not this script's image; nothing was changed"
  dev=$(losetup -nO BACK-MAJ:MIN,BACK-INO -- "$src" 2> /dev/null | tr -s ' ' | sed 's/^ //;s/ $//') || dev=
  [[ -n "$dev" && "$dev" == "$(stat -c '%Hd:%Ld %i' -- "$img")" ]] || stop "the filesystem mounted on $dir comes from another file than $img; nothing was changed"
}
close_below() { ! mounted || stop "$dir is mounted"; chown 0:0 -- "$dir"; chmod 700 -- "$dir"; }     # no account but root reaches the directory below
open_below() { ! mounted || stop "$dir is mounted"; chmod "$(rec mode)" -- "$dir"; chown "$(rec owner)" -- "$dir"; }
clear_mnt() { # what a killed command left at $mnt, and nothing else: root's own directory, one mount, a loop device of this image (or of a file `create` was building)
  [[ -e "$mnt" || -L "$mnt" ]] || return 0
  local src n f
  [[ -d "$mnt" && ! -L "$mnt" ]] || stop "$mnt is not a directory; nothing was changed"
  n=$({ findmnt -rno TARGET --mountpoint "$mnt" || true; } | wc -l)   # findmnt fails when there is none
  if [[ "$n" != 0 ]]; then
    src=$(findmnt -rno SOURCE --mountpoint "$mnt"); [[ "$n" == 1 && "$src" =~ ^/dev/loop[0-9]+$ ]] || stop "$mnt has something else mounted ('$src'); nothing was changed"
    f=$(cat "/sys/block/${src##*/}/loop/backing_file" 2> /dev/null || true)
    if [[ "$f" == "$img" ]]; then [[ "$(losetup -nO BACK-INO -- "$src" | tr -d ' ')" == "$(stat -c %i -- "$img")" ]] || stop "$mnt has another file than $img mounted; nothing was changed"
    else [[ "$f" == "$img".new.????????/image || "$f" == "$img".new.????????"/image (deleted)" ]] || stop "$mnt has '$f' mounted, not a file of this script; nothing was changed"; fi
    umount -- "$mnt" || stop "$mnt is busy; nothing else was changed"
    echo "NOTE an earlier command had been cut off: $f was still mounted on $mnt and is unmounted"
  fi
  [[ "$(stat -c %u -- "$mnt")" == 0 ]] || stop "$mnt is not root's; nothing was changed"
  rmdir -- "$mnt" || stop "$mnt is not empty; nothing was changed"
}
make_mnt() { mkdir -m 700 -- "$mnt" || stop "$mnt cannot be made"; tmp=$mnt; }
copy() { find "$tmp" -mindepth 1 -maxdepth 1 -printf '%P\0' > "$work/list" && rsync -a -r --from0 --files-from="$work/list" --fsync --temp-dir="$stage" --ignore-existing "$@" "$tmp/" "$dir/"; }   # the entries, not "./": its owner would open $dir too early
unit_text() { printf '%s\n' '[Unit]' 'Description=AFLDB off-host pull: filesystem of a fixed size (AFLDB-ISSUE-352)' '' '[Mount]' "What=$img" "Where=$dir" 'Type=ext4' \
  "Options=loop,$OPTIONS" '' '[Install]' 'WantedBy=multi-user.target'; }
wants() { find /etc/systemd/system /run/systemd/system -mindepth 2 -name "$unit" 2> /dev/null; }   # every place that would start it
foreign_unit() { # a unit file, a drop-in or a link of that name that this script did not write
  local p; for p in /etc/systemd/system /run/systemd/system /usr/local/lib/systemd/system /usr/lib/systemd/system; do
    [[ ! -e "$p/$unit.d" && ! -L "$p/$unit.d" ]] || { echo "$p/$unit.d"; return 0; }
    [[ "$p/$unit" != "$file" ]] || continue
    [[ ! -e "$p/$unit" && ! -L "$p/$unit" ]] || { echo "$p/$unit"; return 0; }
  done; return 1
}
# The pull's own two notes change between create and rollback, so other content is no conflict of copies (C8 r12). Below there is afterwards every line of both: a hold, or an open batch, is never lost by a way back
notes=(--exclude=/.retention-hold '--exclude=/.retention-batch*')
merge_notes() {
  local x; for x in .retention-hold .retention-batch; do
    [[ -f "$tmp/$x" && ! -L "$tmp/$x" ]] || continue
    if cmp -s -- "$tmp/$x" "$dir/$x"; then continue; fi
    [[ -f "$dir/$x" && ! -L "$dir/$x" ]] && awk '!seen[$0]++' "$dir/$x" "$tmp/$x" > "$stage/$x" && chown --reference="$tmp/$x" -- "$stage/$x" && chmod --reference="$tmp/$x" -- "$stage/$x" && sync -- "$stage/$x" && mv -T -- "$stage/$x" "$dir/$x" || return 1
  done
}
same() { local d; d=$(rsync -rlpgoc --delete --itemize-changes --dry-run "$1/" "$2/") || stop "the comparison itself failed"; [[ -z "$d" ]]; }   # equal names, bytes, owners and modes
own_dump() { # TREE MARKER: that marker's own dump is there, and it is the one its own sidecar describes: one line, this name, these bytes
  local x=${2##*/.verified-} h n
  [[ -f "$1/$x" && ! -L "$1/$x" && -f "$1/$x.sha256" && ! -L "$1/$x.sha256" && "$(wc -l < "$1/$x.sha256")" == 1 ]] || return 1
  read -r h n < "$1/$x.sha256"; [[ "${n#\*}" == "$x" && "$h" =~ ^[0-9a-f]{64}$ && "$(sha256sum < "$1/$x" | cut -d' ' -f1)" == "$h" ]]
}
untrue() { # TREE: sets bad_marks to the markers in it that no dump of their own supports (review R10-01). Such a marker is never carried over: without it a pull verifies the dump itself
  local m; bad_marks=()
  for m in "$1"/.verified-*; do
    [[ -e "$m" || -L "$m" ]] || continue
    if own_dump "$1" "$m"; then continue; fi
    [[ "${m##*/}" =~ ^\.verified-[A-Za-z0-9_-]+\.dump$ ]] || stop "$img holds a marker with a name that no pull writes: ${m##*/}"
    bad_marks+=("--exclude=/${m##*/}"); echo "NOTE ${m##*/} in $img has no dump of its own, or not the bytes its checksum names: the marker is not trusted and not in $dir from there"
  done
}
finished() { # there is no record: is this what a completed rollback leaves (its last line may never have arrived)? Everything is proved again; no copy, owner, unit or record is changed
  local p a='' at d n x
  for p in "$record".rolled-back.*; do [[ ! "$p" =~ \.rolled-back\.[0-9]{8}T[0-9]{6}Z$ ]] || a=$p; done   # sorted by time: the last completed one
  [[ -n "$a" ]] || stop "$record is missing, and no completed rollback of $dir is recorded beside it; nothing was changed"
  record=$a; ours; at=${a##*.}   # the image is still that record's: same path, same filesystem
  [[ ! -e "$transition" && ! -L "$transition" ]] || stop "$transition is there without $dir.volume: this script does not leave that; nothing was changed"
  ! p=$(foreign_unit) || stop "$p exists and is not this script's; nothing was changed"
  [[ ! -e "$file" && ! -L "$file" && -z "$(wants)" ]] || stop "$unit is still there or still wanted: that is no completed rollback; nothing was changed"
  ! mounted || stop "$dir is a mount: that is no completed rollback; nothing was changed"
  [[ "$(stat -c '%u:%g %a' -- "$dir")" == "$(rec owner) $(rec mode)" ]] || stop "$dir is $(stat -c '%u:%g %a' -- "$dir"), not $(rec owner) $(rec mode) as recorded; nothing was changed"
  [[ ! -e "$dir/.rollback-stage" && ! -L "$dir/.rollback-stage" ]] || stop "$dir/.rollback-stage is still there: that is no completed rollback; nothing was changed"
  idle; clear_mnt
  d=$(dumpe2fs -h "$img" 2> /dev/null) && ! grep -q needs_recovery <<< "$d" || stop "$img was not unmounted cleanly, or cannot be read: that is no completed rollback; nothing was changed"
  trap tidy EXIT; make_mnt; mount -o loop,ro,noload "$img" "$tmp"
  untrue "$tmp"; d=$(rsync -rlc --itemize-changes --dry-run --exclude='/.pull-stage' --exclude='/.retention-batch*' "${bad_marks[@]}" "$tmp/" "$dir/") || stop "the comparison itself failed; nothing was changed; repeat rollback"
  umount "$tmp"; rmdir -- "$tmp"; tmp=
  d=$(grep -v '^\.' <<< "$d" || true); n=$(sed -n 's/^[>c][fdL]+* //p' <<< "$d")   # n: what is missing altogether
  x=$(grep -vE '^[>c][fdL](\++ |[^ ]* \.retention-hold$)' <<< "$d" || true)
  if [[ -n "$x" ]]; then   # C8 r13 (review R12-03): both lists, complete, and only then the refusal
    [[ -z "$n" ]] || printf 'NOT IN %s, of what %s holds:\n%s\n' "$dir" "$img" "$n" >&2
    printf 'DIFFERENT in %s and %s:\n%s\n' "$dir" "$img" "$x" >&2
    stop "a copy in $dir differs from the one in $img: $(grep -c '' <<< "$x") different, $([[ -z "$n" ]] && echo 0 || grep -c '' <<< "$n") missing, all named above; nothing was changed"
  fi
  if [[ -n "$n" ]]; then   # C8 r11 (review R10-02): the script of before the volume, which pulls here after a rollback, leaves no record of what it removed. So nothing here can tell retention from loss
    printf '%s\n' "$n" >&2   # every name (review R11-04)
    echo "UNVERIFIED: the rollback of $at is recorded as completed, but $(grep -c '' <<< "$n") file(s) that $img holds are not in $dir (above). Nothing here shows why: a later pull's retention may have removed them, or they were lost. Compare them with the log of the pull; $img still holds them; nothing was changed" >&2
    exit 3
  fi
  sync -- "$(dirname -- "$dir")"   # the last call of a completed rollback; it may have been the one that was cut
  echo "ROLLED BACK already, at $at; proved again now, and no copy, owner, unit or record was changed: $img and its record, no mount, no unit, $dir with its owner, mode and copies. The pull refuses until a volume is active again or its earlier script is restored"
}
tidy() { [[ -z "$tmp" ]] || { ! mountpoint -q -- "$tmp" || umount -- "$tmp" || true; rmdir -- "$tmp" 2> /dev/null || true; }; [[ -z "$work" ]] || { rm -f -- "$work/image" "$work/list"; rmdir -- "$work" 2> /dev/null || true; }; }

check() {
  local bad=0 t; say() { echo "$1 $2"; [[ $1 == ok ]] || bad=1; }
  t=$(findmnt -rno FSTYPE,OPTIONS --mountpoint "$dir" || true)
  [[ "$t" == ext4\ * ]] && say ok "mounted: $t" || say BAD "nothing is mounted on $dir"
  [[ "$t" == "ext4 rw"* ]] && say ok "writable" || say BAD "not mounted for writing: after an error the filesystem goes read-only"
  [[ -e "/etc/systemd/system/multi-user.target.wants/$unit" ]] && say ok "mounted at every start" || say BAD "$unit is not enabled: the next start comes up without it"
  [[ "$t" == *nodiscard* || "$t" != *discard* ]] && say ok "no discard" || say BAD "mounted with discard"
  t=$(findmnt -rno SOURCE --mountpoint "$dir" || true); t=$(cat "/sys/block/${t##*/}/loop/backing_file" 2> /dev/null || true)
  [[ "$t" == "$img" ]] && say ok "its file is $img" || say BAD "its file is '${t:-unknown}', not $img"
  t=$(stat -f -c %i -- "$dir")
  [[ -n "$(rec fsid)" && "$t" == "$(rec fsid)" && "$(rec image)" == "$img" ]] && say ok "it is the filesystem recorded in $record" || say BAD "the filesystem $t is not the one recorded in $record ('$(rec fsid)', $(rec image))"
  [[ ! -e "$transition" && ! -L "$transition" ]] && say ok "no unfinished rollback" || say BAD "a rollback has begun and is not finished: the pull refuses until it is repeated"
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
  root; size; claim; idle
  [[ ! -e "$img" && ! -L "$img" ]] || stop "$img exists"
  [[ ! -e "$record" && ! -L "$record" ]] || stop "$record exists: an image is recorded for $dir already ($(rec image))"
  [[ ! -e "$transition" && ! -L "$transition" ]] || stop "a rollback of $dir is not finished; repeat it"
  ! mounted || stop "$dir is a mount already"; clear_mnt
  owner=$(stat -c %u:%g -- "$dir") mode=$(stat -c %a -- "$dir"); [[ "$owner" != 0:* ]] || stop "$dir belongs to root, not to the account of the pull"
  free=$(( $(stat -f -c '%S*%a' -- "$(dirname "$img")") / 1048576 )); used=$(du -sm -- "$dir" | cut -f1)
  (( free >= mib + RESERVE_MIB )) || stop "$free MiB free; $mib for the file and $RESERVE_MIB for the others are needed"
  (( used * 2 <= mib )) || stop "$dir holds $used MiB, more than half of $mib"
  for m in "$dir"/.verified-*; do   # review R10-01: a volume never begins with a marker that nothing supports
    [[ -e "$m" || -L "$m" ]] || continue
    own_dump "$dir" "$m" || stop "${m##*/} in $dir has no dump of its own with the bytes its checksum names: run a pull (the present script sets a marker without a dump aside), or look into that copy; nothing was made"
  done
  # Built under a random name in a private directory, and given its own name at the end by a hard link, which refuses to replace anything.
  trap tidy EXIT; work=$(mktemp -d -- "$img.new.XXXXXXXX"); (set -o noclobber; : > "$work/image")
  nice -n 19 ionice -c 3 dd if=/dev/zero of="$work/image" bs=1M count="$mib" conv=fsync,notrunc status=none
  mkfs.ext4 -q -F -m 0 -N 20000 -E "nodiscard,lazy_itable_init=0,lazy_journal_init=0,root_owner=$(stat -c %u:%g -- "$dir")" "$work/image"
  make_mnt; mount -o "loop,$OPTIONS" "$work/image" "$tmp"; rmdir "$tmp/lost+found"
  rsync -a "$dir/" "$tmp/"; same "$dir" "$tmp" || stop "the copy differs from $dir"
  fsid=$(stat -f -c %i -- "$tmp"); umount "$tmp"; rmdir -- "$tmp"; tmp=; sync -- "$work/image"; uuid=$(uuid_of "$work/image")
  [[ "$uuid" =~ ^[0-9a-f-]{36}$ && "$fsid" =~ ^[0-9a-f]+$ && "$fsid" != 0 ]] || stop "the new filesystem has no readable identity"
  ln -T -- "$work/image" "$img" 2> /dev/null || stop "$img appeared meanwhile"; rm -f -- "$work/image"
  printf 'image=%s\nuuid=%s\nfsid=%s\nmib=%s\nowner=%s\nmode=%s\n' "$img" "$uuid" "$fsid" "$mib" "$owner" "$mode" | new_file "$record"; chmod 644 -- "$record"
  echo "CREATED $img ($mib MiB, filesystem $uuid); $dir is unchanged";;
activate)
  root; claim; idle; ours
  [[ ! -e "$transition" && ! -L "$transition" ]] || stop "a rollback of $dir is not finished; repeat it"
  [[ ! -e "$file" && ! -L "$file" ]] || stop "$file exists"; ! p=$(foreign_unit) || stop "$p exists and is not this script's"
  [[ -z "$(wants)" ]] || stop "$unit is enabled already: $(wants | head -n 1)"; ! mounted || stop "$dir is a mount already"; clear_mnt
  [[ "$(stat -c '%u %a' -- "$dir")" != '0 700' ]] || open_below   # closed by an activate that was cut off
  trap tidy EXIT; make_mnt
  mount -o loop,ro,noload "$img" "$tmp"; same "$dir" "$tmp" || stop "$dir changed since create: remove $img and $record and create it again"; umount "$tmp"; rmdir -- "$tmp"; tmp=
  close_below   # from here on a pull without the volume is refused by the directory itself
  unit_text | new_file "$file"; chmod 644 "$file"; systemctl daemon-reload
  # Enabled only once it is mounted: a unit that fails today must not cover newer copies at some later start.
  if ! systemctl start "$unit" || ! mounted; then systemctl stop "$unit" || true; rm -f "$file"; systemctl daemon-reload; open_below; stop "not mounted; the unit is removed again and $dir is as before"; fi
  (mounted_ours) || { systemctl stop "$unit" || true; rm -f "$file"; systemctl daemon-reload; open_below; stop "another file was mounted; it is unmounted and the unit is removed again"; }
  systemctl enable "$unit"
  echo "ACTIVATED $unit";;
check) size; check;;
rollback)
  # Every step may be the last one before a power cut: the same command, repeated, goes on from there. Until the last step <dir>.transition keeps the
  # new pull away. A pull script of before the volume does not know that file: the closed directory below keeps it out. While the volume is still mounted it can
  # only add copies there, and those are carried over.
  root; claim
  if [[ ! -e "$record" && ! -L "$record" ]]; then finished; exit 0; fi   # the last rename was made: complete, or not this script's state
  ours
  ! p=$(foreign_unit) || stop "$p exists and is not this script's; nothing was changed"
  if [[ -e "$file" || -L "$file" ]]; then own_file "$file"; [[ "$(cat -- "$file")" == "$(unit_text)" ]] || stop "$file is not the unit this script writes for $dir and $img; nothing was changed"
  elif mounted && [[ ! -e "$transition" ]]; then stop "$dir is mounted without this script's unit; nothing was changed"; fi
  if mounted; then mounted_ours; exec 8<"$dir"; flock -n 8 || stop "a pull is running; it holds the lock of $dir"; exec 8<&-; fi   # released: the lock would keep the filesystem busy
  clear_mnt
  if [[ ! -e "$transition" && ! -L "$transition" ]]; then printf 'rollback of %s begun %s\n' "$img" "$(date -u +%FT%TZ)" | new_file "$transition"; chmod 644 -- "$transition"; fi
  own_file "$transition"
  # First no start may mount it again, and that is proved; only then is the directory below uncovered.
  [[ ! -e "$file" ]] || { systemctl disable "$unit"; rm -f -- "$file"; }
  systemctl daemon-reload; sync -- /etc/systemd/system
  [[ ! -e "$file" && -z "$(wants)" ]] || stop "$unit would still be mounted at some start ($(wants | head -n 1)); $dir was not unmounted"
  ! mounted || umount -- "$dir" || stop "$dir is busy and still mounted; no later start mounts it; repeat rollback"
  ! mounted || stop "$dir is still mounted"
  close_below
  idle   # now the directory below, for a pull that does not know $lock
  trap tidy EXIT; work=$(mktemp -d); make_mnt; stage=$dir/.rollback-stage
  # Not read-only: after a power cut ext4 must first replay its journal.
  mount -o "loop,$OPTIONS" "$img" "$tmp"
  if [[ -e "$stage" || -L "$stage" ]]; then [[ -d "$stage" && ! -L "$stage" ]] || stop "$stage is not a directory"; find "$stage" -mindepth 1 -maxdepth 1 -type f -delete; rmdir -- "$stage"; fi
  untrue "$tmp"
  # Conflicts are looked for before anything is written: a marker must never appear beside a dump that it does not describe.
  d=$(rsync -rlc --existing --itemize-changes --dry-run "${bad_marks[@]}" "${notes[@]}" "$tmp/" "$dir/") || stop "the comparison itself failed; $img is not mounted and will not be; repeat rollback"
  d=$(grep -v '^\.' <<< "$d" || true)
  [[ -z "$d" ]] || { head -n 20 <<< "$d" >&2; stop "a copy in $dir differs from the one in $img; nothing was copied, both are kept, the pull stays blocked: compare them, then repeat rollback"; }
  mkdir -m 700 -- "$stage" || stop "nothing could be written to $dir (is the disk below full?); no marker was copied, $img is kept; repeat rollback"
  copy --exclude='/.verified-*' || stop "not every copy could be written (is the disk below full?); no marker was copied, $img is kept; repeat rollback"
  d=$(rsync -rlc --itemize-changes --dry-run --exclude='/.verified-*' "${notes[@]}" "$tmp/" "$dir/") || stop "the comparison itself failed; no marker was copied; repeat rollback"
  d=$(grep -v '^\.' <<< "$d" || true); [[ -z "$d" ]] || stop "the copies in $dir are not complete; no marker was copied; repeat rollback"
  merge_notes || stop "a note of the pull (.retention-hold, .retention-batch) could not be carried over; no marker was copied; repeat rollback"
  sync -f -- "$dir"
  copy "${bad_marks[@]}" --include='/.verified-*' --exclude='*'
  rmdir -- "$stage"
  d=$(rsync -rlc --itemize-changes --dry-run "${bad_marks[@]}" "${notes[@]}" "$tmp/" "$dir/") || stop "the comparison itself failed; repeat rollback"
  d=$(grep -v '^\.' <<< "$d" || true); [[ -z "$d" ]] || stop "$dir does not hold everything that $img holds; repeat rollback"
  sync -f -- "$dir"; umount "$tmp"; rmdir -- "$tmp"; tmp=
  open_below; sync -- "$dir"   # every copy is proved; from here on the directory is the pull's again
  # The record goes last: without it a repeated rollback could not tell which image is meant. After its rename the rollback is complete, whatever happens to the last line (`finished`).
  rm -f -- "$transition"; mv -T -- "$record" "$record.rolled-back.$(date -u +%Y%m%dT%H%M%SZ)"; sync -- "$(dirname -- "$dir")"
  echo "ROLLED BACK; $img is kept; the pull refuses until a volume is active again or its earlier script is restored";;
*) stop "unknown command $what";;
esac
