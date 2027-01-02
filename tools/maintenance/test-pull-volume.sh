#!/usr/bin/env bash
# test-pull-volume.sh OLD-PULL BASE-IMAGE: pull-volume.sh and offhost-pull.sh in an emulated machine (QEMU without KVM) inside an unprivileged container.
# It needs a real root, systemd, loop devices and restarts, which a container may not have. Nothing on the host is mounted or changed; all disks of the
# machine live in the container's memory (12 GiB limit). BASE-IMAGE is any Ubuntu 24.04 userland; only the image build uses the network.
# Starts with the same disks: 1 install, limits, power cut during a transfer; 2 after the cut, then the file is taken away; 3 without it, then rollback, killed before
# each of its outside calls; from 4 on one power cut before each of them in turn, until a rollback runs through, and then the same for activate, and for the retention of a pull. Nothing here unmounts or repairs what a cut left behind.
#
# What keeps the host safe (C8 r11): no part of this file asks a kernel for a restart. The power is cut from outside: the machine writes its own number to a serial line, and the
# container kills the one QEMU process that it started itself. The guest part first proves, by things that only that QEMU gives it, that it runs in this run's own machine, and
# the machine part that it is the first process of its container; otherwise they end before they do anything. Files are removed only by del and deltree, below.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd) && [ -n "$here" ] || exit 1

vm() { # true only in the machine of this very run: its random number stands in the disk, in the kernel's command line and in the emulated board; QEMU without KVM; only lo; only our disks
  local id; id=$(cat /t/vm-id 2> /dev/null) && [[ "$id" =~ ^[0-9a-f]{32}$ ]] && [ "$(cat /sys/class/dmi/id/product_name 2> /dev/null)" = "AFLDB-DISPOSABLE-$id" ] \
    && [[ " $(cat /proc/cmdline) " == *" afldb.testvm=$id "* ]] && [ "$(systemd-detect-virt --vm 2> /dev/null)" = qemu ] && [ "$(ls /sys/class/net)" = lo ] \
    && [ "$(ls /sys/block | grep -vE '^(loop|ram)[0-9]+$' | tr '\n' ' ')" = 'vda vdb ' ] && [ "$(findmnt -nro SOURCE /)" = /dev/vda ]; }
cutpower() { # asks the container to end this machine at once, without a shutdown; never returns
  vm || { echo "FAIL not in the test machine: nothing is cut"; exit 97; }
  echo "POWER-CUT $(cat /t/vm-id)" > /dev/ttyS2; sleep 60; echo "FAIL the power was not cut"; exit 97; }
[ "${1:-}" = --cut ] && cutpower

guest() { # runs in the machine as root, from a systemd unit
  vm && [ "$(id -u)" = 0 ] || { echo "REFUSED: not the disposable machine of this test; nothing was done" >&2; exit 97; }
  export PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root; D=/mnt/ssd/pull-prod; I=/mnt/ssd/pull-prod.img; V=/t/pull-volume.sh; N=$(cat /t/start 2> /dev/null || echo 1)
  echo $((N + 1)) > /t/start; export AFLDB_PULL_VOLUME_RESERVE_MIB=300
  readonly D I V; U_=$(systemd-escape -p --suffix=mount "$D"); readonly U_; chmod 666 /dev/ttyS2
  off() { vm || exit 97; sync; systemctl poweroff; }   # an orderly end of the emulated machine
  inside() { # PATH DIRECTORY...: an absolute path whose parent, by its real path without any link, is one of these directories
    local p=$1 d q; shift; [[ "$p" == /*[!/] ]] && [[ "${p##*/}" != . && "${p##*/}" != .. ]] || return 1; d=${p%/*}; [ "$(realpath -e -- "$d" 2> /dev/null)" = "$d" ] || return 1; for q in "$@"; do [ "$d" != "$q" ] || return 0; done; return 1; }
  del() { # PATH...: removes exactly these files, no directory, only in the folders of the fixture
    local p; for p in "$@"; do { inside "$p" /mnt /mnt/ssd "$D" /srv/src /t /etc/systemd/system && { [ ! -d "$p" ] || [ -L "$p" ]; }; } || { echo "FAIL del: refused '$p'"; exit 96; }; /usr/bin/rm -f -- "$p"; done; }
  deltree() { # one of exactly three directories that a case made
    case "$1" in /mnt/ssd/u|"$D/e"|"/etc/systemd/system/$U_.d") ;; *) echo "FAIL deltree: refused '$1'"; exit 96;; esac
    [ -d "$1" ] && [ ! -L "$1" ] && [ "$(realpath -e -- "$1")" = "$1" ] || { echo "FAIL deltree: '$1' is not that directory"; exit 96; }; /usr/bin/rm -r --one-file-system -- "$1"; }
  ok() { if [ "$2" = 0 ]; then echo "PASS $1"; else echo "FAIL $1"; sed 's/^/     /' /tmp/out; fi; }
  t() { local l=$1; shift; "$@" > /tmp/out 2>&1; ok "$l" $?; }
  no() { local l=$1 w=$2; shift 2; "$@" > /tmp/out 2>&1; local r=$?; { [ $r != 0 ] && grep -q "$w" /tmp/out; }; ok "$l (exit $r)" $?; }
  dump() { local d=/srv/src f; f=$d/afldb_prod-$1.dump; { printf PGDMP; head -c "$2" /dev/urandom; } > "$f"; (cd /srv/src && sha256sum "${f##*/}" > "$f.sha256"); chmod 644 /srv/src/*; }
  P="env PATH=/t/bin:$PATH AFLDB_OFFHOST_MAX_MIB=20 AFLDB_OFFHOST_TOTAL_MIB=150 AFLDB_OFFHOST_RESERVE_MIB=10 AFLDB_OFFHOST_FS_MIB=200"
  pull() { setpriv --reuid 1000 --regid 1000 --clear-groups $P bash "${S:-/t/new.sh}" /srv/src/ $D/ "$@"; }
  good() { (cd $D && ls afldb_prod-2026120[12]*.dump > /dev/null && sha256sum -c --quiet /t/first); }
  # /t/below is private: a shared bind would show the volume there too, not the directory below it (C8 r8 looked at the volume)
  low() { (cd /t/below/pull-prod && find . -type f ! -path './.rollback-stage/*' -printf '%P %s %T@\n' | sort); }   # the directory below, whatever is mounted over it
  oldpull() { S=/t/old.sh pull "$@"; }
  clean() { [ ! -e $D.mount ] && [ -z "$(losetup -a)" ] && ! findmnt -rno TARGET | grep -E '^/tmp/|pull-prod'; }   # no loop device and no mount is left anywhere
  held() { # after a cut: a transition is marked; neither pull puts anything below, with the restored old script too
    local a b; a=$(low); pull > /tmp/p 2>&1 && { echo "the new pull ran"; return 1; }
    local y=2028; [ $N = 3 ] || y=2029; [ "${W:-}" != activate ] || y=2030   # every part names its dumps differently: the same name with other bytes is a conflict, and stops a rollback
    dump $y$(printf %04d $((1000 + n)))-022500 60000; oldpull > /tmp/p 2>&1; r1=$?; b=$(low); mv /srv/src/afldb_prod-$y* /srv/gone/
    [ "$a" = "$b" ] || { echo "the old pull wrote below the volume"; return 1; }
    mountpoint -q $D || [ $r1 != 0 ] || { echo "the old pull ended well without the volume"; return 1; }; }
  again() { r=$(ls -d $D.volume.rolled-back.* | tail -1); mv $r $D.volume; $V activate $D $I; }
  own() { # DIRECTORY DUMP: that very dump is there, and its sidecar is one line with its name and its hash (C8 r11, review R9-07; the one check for every use since C8 r12, R11-05).
    # sha256sum -c would check whatever file the sidecar names
    local h n; [ -f "$1/$2" ] && [ ! -L "$1/$2" ] || { echo "marker without its dump: $2"; return 1; }
    [ "$(wc -l < "$1/$2.sha256")" = 1 ] && read -r h n < "$1/$2.sha256" && [ "${n#\*}" = "$2" ] || { echo "its checksum file names another dump: $2"; return 1; }
    [ "$(sha256sum < "$1/$2" | cut -d' ' -f1)" = "$h" ] || { echo "marker beside other bytes: $2"; return 1; }; }
  marks() { # every marker in the directory below the mount has its dump, with the right bytes; prints how many
    local d=${1:-/t/below/pull-prod} m c=0; for m in "$d"/.verified-*; do [ -e "$m" ] || continue; own "$d" "${m##*/.verified-}" || return 1; c=$((c + 1)); done; echo "$c marker(s), each with its dump"; }
  others() { ls /mnt/ssd | grep -vx pull-prod.mount; }   # that place is the script's own: a killed command may leave it, the next one removes it, and clean proves that it is gone
  back() { # the same command after a completed rollback: exit 0, the already-completed result, and nothing below changed
    local a b; a=$(low; stat -c '%u:%g %a' $D; others); $V rollback $D $I > /tmp/back 2>&1 || { cat /tmp/back; return 1; }; b=$(low; stat -c '%u:%g %a' $D; others)
    grep -q '^ROLLED BACK already' /tmp/back && [ "$a" = "$b" ] && clean || { cat /tmp/back; echo "not the completed result, or something changed"; return 1; }; }
  arrive() { f=afldb_prod-$((20270000 + 100 + $1 % 28 + 1))-0225$(printf %02d $1).dump; setpriv --reuid 1000 --regid 1000 --clear-groups bash -c "cd $D && { printf PGDMP; head -c 300000 /dev/urandom; } > $f && sha256sum $f > $f.sha256 && : > .verified-$f"; }
  whole() { ! mountpoint -q $D && [ ! -e /etc/systemd/system/$(systemd-escape -p --suffix=mount $D) ] && [ ! -e $D.transition ] && [ ! -e $D.volume ] && [ "$(stat -c '%u:%g %a' $D)" = '1000:1000 700' ] && [ -e $D/.verified-$1 ] && own $D "$1" && clean; }
  free() { echo $(( $(stat -f -c '%S*%a' /mnt/ssd) / 1024 )); }; blocks() { stat -c %b $I; }
  retention() { # R10-01: the power goes off before outside call n - 1 of a pull's retention, in the active volume. Nothing is synced for the script
    local n p k; n=$(($(cat /t/pn) + 1)); p="power cut $((n - 1)) in the retention"; P="$P AFLDB_OFFHOST_TEST_NOW=1830000000"
    if [ $n = 1 ]; then mv /srv/src /srv/gone/src-before; mkdir -m 755 /srv/src; for k in 1 2 3; do dump 2027040$k-022500 60000; done; r=$(ls -d $D.volume.rolled-back.* | tail -1); mv $r $D.volume; t "activated for the retention" $V activate $D $I; t "three dumps to keep" pull --keep 90
    else k=$(cat /t/victim2); echo "INFO $p: left of $k: $(cd $D && ls -A | grep -- "$k" | tr '\n' ' ')"; t "$p: before anything else, every marker in the volume has its own dump" marks $D; t "$p: every other copy is as it was" bash -c "cd $D && sha256sum -c --quiet /t/genuine"
      { printf PGDMP; head -c 5000 /dev/urandom; } > "/srv/src/$k"; echo "$(printf '0%.0s' {1..64})  $k" > "/srv/src/$k.sha256"; chmod 644 "/srv/src/$k" "/srv/src/$k.sha256"; pull --keep 90 > /tmp/out 2>&1
      ok "$p: a false replacement of that name is not taken as verified, and no removal is left open" "$([ ! -e "$D/.removing-$k" ] && marks $D > /dev/null; echo $?)"; del "/srv/src/$k" "/srv/src/$k.sha256"
      t "$p: the next pull ends in order" pull --keep 90; t "$p: every marker still has its own dump" marks $D; t "$p: and every other copy is as it was" bash -c "cd $D && sha256sum -c --quiet /t/genuine"; fi
    dump 202705$(printf %02d $n)-022500 60000; t "one more dump" pull --keep 90; k=$(ls -1t $D/.verified-*.dump | tail -1); k=${k##*/.verified-}; echo "$k" > /t/victim2; del "/srv/src/$k" "/srv/src/$k.sha256"; (cd $D && sha256sum afldb_prod-*.dump | grep -v -- "$k") > /t/genuine; echo $n > /t/pn; sync
    mkdir -m 777 /run/cutd; chmod 777 /run/cutd; echo 0 > /run/cutd/n; chmod 666 /run/cutd/n; echo ENDSTART; sleep 1
    t "a retention without a cut, after $((n - 1)) with one" setpriv --reuid 1000 --regid 1000 --clear-groups $P PATH=/t/cutr:/t/bin:$PATH CUT=$n bash /t/new.sh /srv/src/ $D/ --keep $(($(ls $D/.verified-*.dump | wc -l) - 1))
    ok "it removed the oldest dump whole" "$([ "$(cd $D && ls -A | grep -c -- "$k")" = 0 ]; echo $?)"; ok "every call of the retention had its power cut" "$([ $n -gt 5 ]; echo $?)"; t "every marker has its own dump" marks $D; t "and every other copy is as it was" bash -c "cd $D && sha256sum -c --quiet /t/genuine"; echo ENDALL; off; }
  echo "START $N $(uname -r) systemd $(systemctl --version | awk 'NR==1{print $2}')"
  case $N in
  1) mkdir -p /srv/src /srv/gone $D; chown 1000:1000 $D; chmod 700 $D; dump 20261201-022500 5000000; dump 20261202-022500 5000000
    S=/t/old.sh t "premise: the previous script fills the ordinary directory" pull; (cd $D && sha256sum afldb_prod-*.dump > /t/first)
    no "without the volume the new script refuses" 'no volume was made' pull; t "and the copies are as before" good
    AFLDB_PULL_VOLUME_RESERVE_MIB=700 no "create refuses when the others would keep too little" 'are needed' $V create $D $I 200
    (exec 8< $D; flock 8; touch /t/held; sleep 6) & while [ ! -e /t/held ]; do sleep 0.2; done; no "create refuses while a pull runs" 'a pull is running' $V create $D $I 200; wait
    install -d -o 1000 /mnt/ssd/u; no "create refuses an image below a directory of an ordinary account" 'not to root' $V create $D /mnt/ssd/u/x.img 200
    chmod 777 /mnt/ssd/u; chown 0 /mnt/ssd/u; no "and below one that everybody may write" 'writable by everybody' $V create $D /mnt/ssd/u/x.img 200; deltree /mnt/ssd/u
    ln -s /mnt/ssd /mnt/l; no "a path through a link" 'canonical path' $V create $D /mnt/l/x.img 200; no "a directory through a link" 'canonical path' $V create /mnt/l/pull-prod $I 200; del /mnt/l
    no "an image inside the directory" 'must lie outside' $V create $D $D/x.img 200; ln -s /t/victim $I; no "a link in the image's place" exists $V create $D $I 200; ok "and nothing was written through it" "$([ ! -e /t/victim ]; echo $?)"; del "$I"
    (exec 8< $D.lock; flock 8; touch /t/held3; sleep 6) & while [ ! -e /t/held3 ]; do sleep 0.2; done; no "a second pull-volume.sh is kept out" 'it holds' $V create $D $I 200; wait
    t "create" $V create $D $I 200; ok "no unfinished file is left" "$(ls /mnt/ssd | grep -c 'img.new')"; t "create changed nothing in the directory" good; no "a second create refuses" exists $V create $D $I 200
    touch $D/late; no "activate refuses when the directory changed since" 'changed since' $V activate $D $I; del "$D/late"
    U=/etc/systemd/system/$(systemd-escape -p --suffix=mount $D); no "a comparison that fails is not equality" 'comparison itself failed' env PATH=/t/bad:$PATH $V activate $D $I
    mkdir $U.d; printf '[Mount]\nOptions=loop,nosuchoption\n' > $U.d/x.conf; no "a unit setting of somebody else is refused" "is not this script's" $V activate $D $I; deltree "$U.d"
    no "a mount that fails leaves no unit behind" 'removed again' env PATH=/t/nostart:$PATH $V activate $D $I; ok "no unit" "$([ ! -e $U ]; echo $?)"; t "and the copies are as before" good; ok "and the directory is the pull's again" "$([ "$(stat -c '%u:%g %a' $D)" = '1000:1000 700' ]; echo $?)"; systemctl daemon-reload; systemctl reset-failed
    t "activate" $V activate $D $I; t "check, as an ordinary user" setpriv --reuid 1000 --regid 1000 --clear-groups $V check $D $I 200; t "the copies are in the volume" good
    dump 20261203-022500 6000000; t "a pull into the volume" pull; t "its new copy is verified" test -e $D/.verified-afldb_prod-20261203-022500.dump
    AFLDB_OFFHOST_X=1 P="$P AFLDB_OFFHOST_FS_MIB=100" no "a volume larger than allowed is refused" 'at most AFLDB_OFFHOST_FS_MIB=100' pull
    a=$(free); setpriv --reuid 1000 --regid 1000 --clear-groups dd if=/dev/zero of=$D/junk bs=1M count=900 > /tmp/out 2>&1; r=$?; sync; b=$(free); sz=$(($(stat -c %s $D/junk) / 1048576))
    echo "INFO a writer that ignores every setting got $sz MiB of 900; free space of the disk below: $a KiB before, $b KiB after"
    ok "the kernel ends that writer" "$([ $r != 0 ] && [ $sz -lt 200 ] && grep -q 'No space left' /tmp/out; echo $?)"; ok "the disk below lost nothing (under 1 MiB)" "$([ $((a - b)) -lt 1024 ]; echo $?)"
    t "the earlier copies are intact on the full volume" good; no "a pull on the full volume takes nothing" 'nothing was transferred' pull; del "$D/junk"
    setpriv --reuid 1000 --regid 1000 --clear-groups bash -c "mkdir $D/e && cd $D/e && seq 1 40000 | xargs touch" > /tmp/out 2>&1; c=$(ls $D/e | wc -l); ok "empty files end at the volume's own number ($c of 40000)" "$([ $c -lt 20100 ]; echo $?)"; deltree "$D/e"
    dd if=/dev/zero of=/mnt/ssd/others bs=1M > /dev/null 2>&1; sync; echo "INFO the disk below is full: $(free) KiB free"
    dump 20261204-022500 15000000; t "somebody else filled the disk below: the pull still has its space" pull; t "and its bytes are right" bash -c "cd $D && sha256sum -c afldb_prod-20261204-022500.dump.sha256"; del /mnt/ssd/others; sync
    a=$(blocks); fstrim --listed-in /etc/fstab:/proc/self/mountinfo --verbose > /tmp/out 2>&1; sed 's/^/INFO weekly fstrim: /' /tmp/out; ok "the weekly fstrim leaves the file allocated" "$([ "$(blocks)" = "$a" ]; echo $?)"
    dump 20261205-022500 18000000; (cd $D && sha256sum afldb_prod-*.dump > /t/all); sed -i 's/afldb_prod-2026120[12].*//;/^[0-9a-f]* *$/d' /t/all; sync
    P="$P BW=2m"; pull > /tmp/out 2>&1 & for w in $(seq 300); do ls -A $D/.pull-stage 2> /dev/null | grep -q . && break; sleep 0.2; done; ok "a transfer is under way" "$([ $w -lt 300 ]; echo $?)"; sleep 2; echo "INFO power cut with $(du -sk $D/.pull-stage | cut -f1) KiB of a dump in transfer"; echo ENDSTART; sleep 1; cutpower;;
  2) t "after the cut the volume is mounted by itself" mountpoint $D; t "check" $V check $D $I 200; t "the first copies are intact" good; t "so are the later ones" bash -c "cd $D && sha256sum -c /t/all"
    t "the next pull clears the remains and takes the dump" pull; t "verified" test -e $D/.verified-afldb_prod-20261205-022500.dump
    t "with a trimmed volume (control)" fstrim -v $D; no "check reports the lost allocation" 'are allocated' $V check $D $I 200
    mv $I $I.away; echo "INFO the file is taken away before the next start"; sync; echo ENDSTART; off;;
  3) t "the machine starts without the file" systemctl is-active multi-user.target; mountpoint -q $D; ok "nothing is mounted" "$([ $? != 0 ]; echo $?)"
    mkdir -p /t/below; mount --bind /mnt/ssd /t/below; mount --make-private /t/below; ok "the directory below is closed" "$([ "$(stat -c '%u:%g %a' $D)" = '0:0 700' ]; echo $?)"; a=$(low); no "the pull refuses" 'Permission denied' pull; no "so does the old script, which knows nothing of volumes" 'rsync failed' oldpull; ok "and nothing was written" "$([ "$(low)" = "$a" ]; echo $?)"; umount /t/below; t "the old copies below are intact" good; mv $I.away $I; systemctl reset-failed; t "started by hand it is back" bash -c "systemctl start '$(systemd-escape -p --suffix=mount $D)' && mountpoint $D"
    (exec 8< $D; flock 8; touch /t/held2; sleep 6) & while [ ! -e /t/held2 ]; do sleep 0.2; done; no "rollback refuses while a pull runs" 'a pull is running' $V rollback $D $I; wait
    U=$(systemd-escape -p --suffix=mount $D); up() { mountpoint -q $D && [ -e /etc/systemd/system/multi-user.target.wants/$U ] && [ ! -e $D.transition ]; }
    down() { [ ! -e /etc/systemd/system/$U ] && [ ! -e /etc/systemd/system/multi-user.target.wants/$U ] && ! mountpoint -q $D; }
    (exec 8< $D.lock; flock 8; touch /t/held4; sleep 6) & while [ ! -e /t/held4 ]; do sleep 0.2; done; no "rollback is kept out by another command" 'it holds' $V rollback $D $I; no "so is the pull" 'lock unavailable' pull; wait
    cp $I $I.other; no "A15: rollback with another image" 'nothing was changed' $V rollback $D $I.other; ok "is refused with the volume still mounted and enabled" "$(up; echo $?)"
    mv $I $I.real; mv $I.other $I; no "A15: the image's name on another file than the mounted one" 'comes from another file' $V rollback $D $I; ok "the same" "$(up; echo $?)"; mv $I.real $I
    sed -i.bak 's/^Options=.*/Options=loop/' /etc/systemd/system/$U; no "a unit that was changed" 'is not the unit this script writes' $V rollback $D $I; ok "the same" "$(up; echo $?)"; mv /etc/systemd/system/$U.bak /etc/systemd/system/$U; systemctl daemon-reload
    mount -t tmpfs -o size=50m none $D; no "A16: another small filesystem on the directory: the pull refuses" 'not the one recorded' pull; no "and so does rollback" 'not one' $V rollback $D $I; umount $D
    systemctl disable -q $U; no "check finds a volume that the next start would miss" 'is not enabled' $V check $D $I 200; systemctl enable -q $U
    sync; cp $I $I.cut; systemctl stop $U; mv $I.cut $I; dumpe2fs -h $I 2> /dev/null | grep -q needs_recovery; ok "the file is as after a power cut: its journal waits" $?
    no "a rollback whose comparison fails stops" 'comparison itself failed' env PATH=/t/bad:$PATH $V rollback $D $I; ok "and no later start covers the directory" "$(down; echo $?)"
    no "until it is finished the pull refuses" 'is not finished\|Permission denied' pull; no "and the restored old script" 'rsync failed' oldpull; no "and activate" 'is not finished' $V activate $D $I
    X=afldb_prod-20261205-022500.dump; echo other > $D/$X; chown 1000:1000 $D/$X
    no "A18: a dump below with other bytes stops the rollback" 'nothing was copied' $V rollback $D $I; ok "and no marker was put beside it" "$([ ! -e $D/.verified-$X ] && [ ! -e $D/.verified-afldb_prod-20261204-022500.dump ]; echo $?)"; no "the pull stays blocked" 'is not finished\|Permission denied' pull; ok "nothing stays mounted after a stop" "$(clean > /dev/null; echo $?)"; del "$D/$X"
    dd if=/dev/zero of=/mnt/ssd/others bs=1M > /dev/null 2>&1; no "the disk below is too full for the copies: the rollback stops" 'no marker was copied\|cannot be made' $V rollback $D $I; ok "with no marker and no half file" "$([ ! -e $D/.verified-$X ] && [ ! -e $D/$X ]; echo $?)"; no "and the pull stays blocked" 'is not finished\|Permission denied' pull; del /mnt/ssd/others; sync
    t "rollback" $V rollback $D $I; mountpoint -q $D; ok "unmounted" "$([ $? != 0 ]; echo $?)"; t "the first copies" good; t "the copies that arrived later came along" bash -c "cd $D && sha256sum -c /t/all && ls afldb_prod-20261205-022500.dump"
    # R9-06: the last line may never have arrived: the same command, repeated, proves the completed state; and it does not call another state complete
    mkdir -p /t/below; mount --bind /mnt/ssd /t/below; mount --make-private /t/below; R=$(ls -d $D.volume.rolled-back.* | tail -1); X=afldb_prod-20261205-022500.dump
    t "R9-06: repeated after its last rename: the completed result" back; t "and once more" back
    chmod 755 $D; no "another mode of the directory is not complete" 'as recorded' $V rollback $D $I; chmod 700 $D
    mv $D/$X /t/; no "a missing copy is not complete" 'UNVERIFIED: the rollback of .* is recorded as completed, but 1 file(s) that' $V rollback $D $I; mv /t/$X $D/; cp -p $D/$X /t/keep; printf x | dd of=$D/$X bs=1 seek=100 conv=notrunc 2> /dev/null; no "a copy with other bytes is not complete" 'differs from the one' $V rollback $D $I; mv /t/keep $D/$X
    : > $D.transition; no "a marked transition is not complete" 'does not leave that' $V rollback $D $I; del "$D.transition"
    mv $I $I.real; truncate -s 200M $I; mkfs.ext4 -q -F $I; no "another filesystem in the image's place is not complete" 'does not hold the filesystem' $V rollback $D $I; mv $I.real $I
    mv $R /t/; no "without the archived record nothing is called complete" 'no completed rollback' $V rollback $D $I; mv /t/${R##*/} $R; mount -t tmpfs none $D; no "a mounted directory is not complete" 'is a mount' $V rollback $D $I; umount $D
    no "a comparison that fails is not completion" 'comparison itself failed' env PATH=/t/bad:$PATH $V rollback $D $I; t "after all of these: the completed result again" back
    n=0 bad=0; while :; do n=$((n + 1)); [ $n -lt 20 ] || { bad=1; break; }; echo 0 > /t/cutn; env CUT=$n PATH=/t/cut:$PATH $V rollback $D $I > /tmp/cut 2>&1; r=$?; [ $r != 0 ] || break; [ $r = 137 ] || { bad=1; echo "INFO check cut $n ended with $r"; }; back || bad=1; done > /tmp/loop
    sed 's/^/     /' /tmp/loop; ok "the check itself killed before any of its $n outside calls: repeated, the same result" "$([ $bad = 0 ] && [ $n -gt 4 ]; echo $?)"
    t "R9-07: the marker check passes on whole copies" marks; : > $D/.verified-afldb_prod-20250101-022500.dump; no "and finds a marker without its dump (control)" 'marker without its dump' marks; Y=afldb_prod-20250101-022500.dump
    { printf PGDMP; head -c 5000 /dev/urandom; } > "$D/$Y"; cp "$D/$X.sha256" "$D/$Y.sha256"; t "premise: that sidecar is valid for sha256sum -c, but it names another dump" bash -c "cd $D && sha256sum -c $Y.sha256"; no "R9-07: and finds a marker whose sidecar names another existing dump (control)" 'names another dump' marks; no "R11-05: the check of one dump, which the loops use, finds it too (control)" 'names another dump' own $D "$Y"; cp "$D/$X" "$D/$Y.x"; h_=$(sha256sum < "$D/$X" | cut -d' ' -f1); echo "$h_  $Y" > "$D/$Y.sha256"; no "R11-05: ... and other bytes under the right name (control)" 'beside other bytes' own $D "$Y"; del "$D/$Y.x"; del "$D/$Y" "$D/$Y.sha256" "$D/.verified-$Y"; umount /t/below
    # A14: cut the rollback before each of its outside calls in turn (SIGKILL), from an active volume that holds a copy the directory below lacks
    mount --bind /mnt/ssd /t/below; mount --make-private /t/below; n=0 bad=0
    mkdir $D.mount; mount -t tmpfs none $D.mount; again > /tmp/out 2>&1; no "something else mounted at the script's own place is not touched" 'something else mounted' $V activate $D $I; ok "and stays" "$(mountpoint -q $D.mount; echo $?)"; umount $D.mount; rmdir $D.mount; t "activated again" $V activate $D $I
    mkdir /tmp/tmp.foreign; mount -t tmpfs none /tmp/tmp.foreign; t "rollback beside an unrelated temporary mount" $V rollback $D $I; ok "which it left alone" "$(mountpoint -q /tmp/tmp.foreign; echo $?)"; umount /tmp/tmp.foreign; rmdir /tmp/tmp.foreign
    while :; do n=$((n + 1)); [ $n -lt 80 ] || { bad=1; break; }
      again > /tmp/out 2>&1 || { bad=1; echo "INFO cut $n: activate: $(tail -1 /tmp/out)"; break; }
      arrive $n; echo 0 > /t/cutn; env CUT=$n PATH=/t/cut:$PATH $V rollback $D $I > /tmp/cut 2>&1; r=$?; [ $r != 0 ] || { echo "INFO the rollback makes $((n - 1)) outside calls; each was the last one once"; whole $f || bad=1; back || bad=1; break; }
      [ $r = 137 ] || { bad=1; echo "INFO cut $n ended with $r"; }
      if ! mountpoint -q $D; then down || { bad=1; echo "INFO cut $n: uncovered while a start could still cover it"; }; [ -e $D.transition ] || [ -e $D/.verified-$f ] || { bad=1; echo "INFO cut $n: uncovered, incomplete, not marked"; }; fi
      [ ! -e /t/below/pull-prod/.verified-$f ] || own /t/below/pull-prod "$f" || { bad=1; echo "INFO cut $n: before the repeat, a marker without its own dump"; }
      echo "INFO cut $n: $(mountpoint -q $D && echo mounted || echo not-mounted) below=$(stat -c %u:%a /t/below/pull-prod) marked=$([ -e $D.transition ] && echo yes || echo no) left=$(losetup -a | wc -l)-loop,$(findmnt -rno TARGET | grep -c '\.mount$')-mount"
      if [ -e $D.transition ] && [ "$(stat -c %u /t/below/pull-prod)" = 0 ]; then held || { bad=1; echo "INFO cut $n: not held"; }; fi
      [ -e $D.volume ] || echo "INFO cut $n: the last rename was made"   # the documented command is repeated all the same
      $V rollback $D $I > /tmp/out 2>&1 && grep -q '^ROLLED BACK' /tmp/out || { bad=1; echo "INFO cut $n: not resumed: $(tail -1 /tmp/out)"; break; }
      back || { bad=1; echo "INFO cut $n: not repeatable"; }; whole $f || { bad=1; echo "INFO cut $n: incomplete after the repeat"; }
    done > /tmp/loop; sed 's/^/     /' /tmp/loop; ok "A14: killed before any of its $n outside calls, the rollback leaves no later mount, no early marker, nothing below from either pull, and the same command alone finishes it, with no mount and no loop device left" "$([ $bad = 0 ] && [ $n -gt 18 ]; echo $?)"
    n=0 bad=0   # the same for activate: the way out is rollback
    while :; do n=$((n + 1)); [ $n -lt 40 ] || { bad=1; break; }; r=$(ls -d $D.volume.rolled-back.* | tail -1); mv $r $D.volume; echo 0 > /t/cutn; env CUT=$n PATH=/t/cut:$PATH $V activate $D $I > /tmp/cut 2>&1; r=$?
      [ $r = 0 ] || [ $r = 137 ] || { bad=1; echo "INFO activate cut $n ended with $r"; }; $V rollback $D $I > /tmp/out 2>&1 || { bad=1; echo "INFO activate cut $n: no way back: $(tail -1 /tmp/out)"; break; }
      whole $f || { bad=1; echo "INFO activate cut $n: incomplete"; }; [ $r != 0 ] || break
    done > /tmp/loop; sed 's/^/     /' /tmp/loop; ok "activate killed before any of its $n outside calls: rollback gives the directory back whole" "$([ $bad = 0 ] && [ $n -gt 8 ]; echo $?)"; umount /t/below; mkdir -p /srv/gone/d; mv /mnt/ssd/pull-prod/afldb_prod-202[78]* /mnt/ssd/pull-prod/.verified-afldb_prod-202[78]* /srv/gone/d/
    t "the file is kept" test -f $I; ok "no unit is left" "$(ls /etc/systemd/system | grep -c pull)"; dump 20261206-022500 100000; t "the previous script works again" oldpull; t "and takes the new dump" test -s $D/afldb_prod-20261206-022500.dump
    mkdir -p /t/below; mount --bind /mnt/ssd /t/below; mount --make-private /t/below; X=afldb_prod-20261201-022500.dump; no "a copy is gone, no later pull has verified one: not complete" 'UNVERIFIED: the rollback of .* is recorded as completed, but [1-9][0-9]* file(s) that' bash -c "mv $D/.verified-$X /t/; mv $D/$X $D/$X.sha256 /t/; find $D -name '.verified-*' -exec touch -d 2026-01-01 {} +; $V rollback $D $I"
    touch $D/.verified-afldb_prod-20261206-022500.dump; no "R10-02: a later pull verified a copy, and an unrelated whole copy is gone: not called complete" 'UNVERIFIED: the rollback of .* is recorded as completed' $V rollback $D $I; ok "R10-02: exit 3, the copy is named, and no word of completion" "$($V rollback $D $I > /tmp/out 2>&1; [ $? = 3 ] && ! grep -q '^ROLLED BACK' /tmp/out && grep -qx "$X" /tmp/out; echo $?)"
    mkdir -p /t/all2 && mount -o loop,ro,noload $I /t/all2; (cd /t/all2 && ls -A) | LC_ALL=C sort > /t/inimg; umount /t/all2; (cd $D && ls -A) | LC_ALL=C sort > /t/indir; LC_ALL=C comm -23 /t/inimg /t/indir > /t/miss; m_=$(wc -l < /t/miss)
    ok "premise: more than 40 names of the image are missing below ($m_)" "$([ "$m_" -gt 40 ]; echo $?)"
    ok "R11-04: exit 3, the right number, every one of the $m_ missing names on a line of its own, no word of completion" "$($V rollback $D $I > /tmp/out 2>&1; [ $? = 3 ] && grep -q "completed, but $m_ file(s) that" /tmp/out && [ "$(grep -xFf /t/miss /tmp/out | sort -u | wc -l)" = "$m_" ] && ! grep -q '^ROLLED BACK' /tmp/out; echo $?)"
    # C8 r13 (review R12-03): the same, and copies that are here differ: every name of both kinds is said before the refusal
    (cd $D && ls afldb_prod-*.dump) | LC_ALL=C comm -12 - /t/inimg > /t/both; df_=$(wc -l < /t/both); mkdir /srv/gone/mixed; ok "premise: $df_ dump(s) of the image are here too" "$([ "$df_" -ge 1 ]; echo $?)"
    while read -r f_; do cp -p $D/$f_ /srv/gone/mixed/; printf X >> $D/$f_; done < /t/both
    ok "R12-03: $m_ names are missing and $df_ copies differ: exit 1, every missing name on a line of its own and every differing one named, both numbers, no word of completion" "$($V rollback $D $I > /tmp/out 2>&1; [ $? = 1 ] && grep -q "$df_ different, $m_ missing" /tmp/out && [ "$(grep -xFf /t/miss /tmp/out | sort -u | wc -l)" = "$m_" ] && [ "$(grep -F '>f' /tmp/out | sed 's/^[^ ]* //' | sort -u | grep -cxFf /t/both)" = "$df_" ] && ! grep -qE '^(ROLLED BACK|UNVERIFIED)' /tmp/out; echo $?)"
    while read -r f_; do cp -p /srv/gone/mixed/$f_ $D/$f_; done < /t/both; (cd $D && ls -A) | LC_ALL=C sort | cmp - /t/indir; no "R12-03: the copies are back: again only missing ones, UNVERIFIED" "completed, but $m_ file(s) that" $V rollback $D $I
    dump 20261207-022500 100000; t "a true later pull with the earlier script, whose retention removes copies" oldpull --keep 3; no "R10-02: also then: it cannot be told, and it says so" 'Nothing here shows why' $V rollback $D $I; ok "R10-02: nothing was left mounted by that" "$(clean > /dev/null; echo $?)"
    mkdir -p /t/all2 && mount -o loop,ro,noload $I /t/all2; t "every copy of the image is put back" setpriv --reuid 1000 --regid 1000 --clear-groups rsync -a --ignore-existing /t/all2/ $D/; umount /t/all2; mv $D/$X $D/$X.sha256 /t/; del "/t/.verified-$X"
    ok "premise: the marker is there and its dump is not" "$([ -e $D/.verified-$X ] && [ ! -e $D/$X ]; echo $?)"; no "a marker without its dump is not complete" 'UNVERIFIED' $V rollback $D $I; mv /t/$X /t/$X.sha256 $D/; t "with every copy: the completed result" back; umount /t/below
    # R10-01: markers in the image that nothing supports are not carried over, and a volume does not begin with one
    # The copies of the loops came back with the image. They leave again: the power cuts below make dumps with the same names and other bytes, and the tool rightly refuses that
    mkdir /srv/gone/e; mv $D/afldb_prod-202[78]* $D/.verified-afldb_prod-202[78]* /srv/gone/e/; ok "premise: no dump of the loops is left, and the first copies are" "$([ "$(ls -A $D | grep -c 'prod-202[78]')" = 0 ] && good; echo $?)"
    del "$I"; mv $D.volume.rolled-back.* /srv/gone/d/; Y=afldb_prod-20270301-022500.dump Z=afldb_prod-20270302-022500.dump
    : > "$D/.verified-$Y"; no "R10-01: create refuses a directory with a marker that has no dump" 'no dump of its own' $V create $D $I 200; ok "R10-01: ... and made nothing" "$([ ! -e $I ] && [ ! -e $D.volume ]; echo $?)"; del "$D/.verified-$Y"
    printf '%s\n' 'retention hold set A' one.dump > $D/.retention-hold; chown 1000:1000 $D/.retention-hold   # C8 r12: the pull's own notes change between create and rollback; that is no conflict, and none of them is lost
    t "a volume for the marker cases" $V create $D $I 200; t "activated for them" $V activate $D $I; mkdir -p /t/below; mount --bind /mnt/ssd /t/below; mount --make-private /t/below
    : > "$D/.verified-$Y"; { printf PGDMP; head -c 5000 /dev/urandom; } > "$D/$Z"; cp "$D/$X.sha256" "$D/$Z.sha256"; : > "$D/.verified-$Z"; chown 1000:1000 "$D/$Z" "$D/$Z.sha256" "$D/.verified-$Z" "$D/.verified-$Y"
    echo two.dump >> $D/.retention-hold; echo three.dump > $D/.retention-batch; chown 1000:1000 $D/.retention-batch
    t "R10-01: a volume with a marker without its dump, and one whose sidecar names another dump: rollback" $V rollback $D $I; ok "R10-01: ... both are named and not trusted" "$([ "$(grep -c '^NOTE .verified-.* is not trusted' /tmp/out)" = 2 ]; echo $?)"
    ok "R10-01: ... no such marker below, the dump itself was kept" "$([ ! -e $D/.verified-$Y ] && [ ! -e $D/.verified-$Z ] && [ -e $D/$Z ]; echo $?)"; t "R10-01: ... every marker below has its own dump" marks; t "R10-01: ... and the repeat gives the completed result" back
    ok "R11-01: the hold and the open batch came along, every line, the pull's own" "$([ "$(tr '\n' ' ' < $D/.retention-hold)" = 'retention hold set A one.dump two.dump ' ] && [ "$(cat $D/.retention-batch)" = three.dump ] && [ "$(stat -c '%u:%g' $D/.retention-hold $D/.retention-batch | sort -u)" = 1000:1000 ]; echo $?)"
    echo later.dump >> $D/.retention-hold; del "$D/.retention-batch"; t "R11-01: a later pull went on with both: still the completed result" back; mv $D/.retention-hold /t/; no "R11-01: a hold that is gone is named" '^.retention-hold$' $V rollback $D $I; del /t/.retention-hold; umount /t/below
    del "$D/$Z" "$D/$Z.sha256" "$I"; mv $D.volume.rolled-back.* /srv/gone/d/; t "a new volume of the directory as it is now, for the power cuts" $V create $D $I 200; mv $D.volume $D.volume.rolled-back.0; sync; echo ENDSTART; off;;
  *) if [ "$(cat /t/pw 2> /dev/null)" = retention ]; then retention; return; fi
    n=$(($(cat /t/pn 2> /dev/null || echo 0) + 1)); W=$(cat /t/pw 2> /dev/null || echo rollback); mkdir -p /t/below; mount --bind /mnt/ssd /t/below; mount --make-private /t/below; U=$(systemd-escape -p --suffix=mount $D)   # the power went off before outside call n - 1 of W
    p="power cut $((n - 1)) in $W"
    if [ $n -gt 1 ]; then f=$(cat /t/f); echo "INFO $p: $(mountpoint -q $D && echo mounted || echo not-mounted) below=$(stat -c %u:%a /t/below/pull-prod) marked=$([ -e $D.transition ] && echo yes || echo no) unit=$([ -e /etc/systemd/system/$U ] && echo yes || echo no) record=$([ -e $D.volume ] && echo active || echo archived)"
      t "$p: before anything is repeated, every marker below has its dump" marks; echo "INFO $p: $(tail -1 /tmp/out)"   # first of all: the repeat would repair what this looks for
      [ $W = activate ] || ok "$p: a directory that is not covered will not be covered later" "$(mountpoint -q $D || [ ! -e /etc/systemd/system/multi-user.target.wants/$U ]; echo $?)"
      if [ -e $D.transition ] && [ "$(stat -c %u /t/below/pull-prod)" = 0 ]; then t "$p: after the start neither pull puts anything below" held; fi
      t "$p: the same command finishes it, or proves that it was complete" $V rollback $D $I; t "$p: and once more, as after a lost last line" back
      t "$p: complete, nothing left mounted" whole $f; fi
    if [ $W = rollback ]; then t "activated for power cut $n" again; arrive $n; echo $f > /t/f; else r=$(ls -d $D.volume.rolled-back.* | tail -1); mv $r $D.volume; fi
    echo $n > /t/pn; sync; echo 0 > /run/cutn; echo ENDSTART; sleep 1
    CUTF=/run/cutn POWER=1 CUT=$n PATH=/t/cut:$PATH $V $W $D $I > /tmp/out 2>&1; ok "a $W without a cut, after $((n - 1)) with one" $?
    if [ $W = rollback ]; then t "complete" whole $f; ok "every call had its power cut" "$([ $n -gt 18 ]; echo $?)"; echo activate > /t/pw; echo 0 > /t/pn; sync; off
    else ok "every call of activate had its power cut" "$([ $n -gt 8 ]; echo $?)"; t "and back once more" $V rollback $D $I; t "complete" whole $f; echo retention > /t/pw; echo 0 > /t/pn; sync; echo ENDSTART; off; fi;;
  esac
}
[ "${1:-}" = --guest ] && { guest; exit; }

machine() { # runs in the container
  # Only as the first process of the container that this script started: /w in memory, /in read-only, no network. On a host this ends here.
  [ $$ = 1 ] && [ -e /.dockerenv ] && [ "$(stat -f -c %T /w)" = tmpfs ] && [ "$(realpath -e /w)" = /w ] && [ -z "$(ls -A /w)" ] && [ ! -w /in ] && [ "$(ls /sys/class/net)" = lo ] || { echo "REFUSED: not inside the container of this test; nothing was done" >&2; exit 97; }
  local id q s; id=$(tr -d - < /proc/sys/kernel/random/uuid); [[ "$id" =~ ^[0-9a-f]{32}$ ]] || exit 97
  set -e; cd /w; mkdir r; tar -C r --numeric-owner -xpf -; install -d -m 755 r/t r/t/bin r/mnt/ssd; echo "$id" > r/t/vm-id; rm -f -- /w/r/.dockerenv; for d in proc sys dev run tmp; do mkdir -p r/$d; done; chmod 1777 r/tmp
  install -m 755 /in/*.sh r/t/; printf '#!/bin/bash\nhead -c 5 "${@: -1}" | grep -q PGDMP\n' > r/t/bin/pg_restore; printf '#!/bin/bash\nexec /usr/bin/rsync "$@" ${BW:+--bwlimit=$BW}\n' > r/t/bin/rsync; mkdir r/t/bad; printf '#!/bin/bash\ncase "$*" in *--dry-run*) exit 23;; esac\nexec /usr/bin/rsync "$@"\n' > r/t/bad/rsync; mkdir r/t/below r/t/cut r/t/nostart
  printf '#!/bin/bash\n[ "$1" != start ] || exit 1\nexec /usr/bin/systemctl "$@"\n' > r/t/nostart/systemctl
  for x in systemctl umount mount rsync rm mv rmdir sync mktemp mkdir chown chmod; do printf '#!/bin/bash\nc=${CUTF:-/t/cutn}; n=$(($(cat $c) + 1)); echo $n > $c; [ $n != "$CUT" ] || { [ -z "$POWER" ] || { /t/test-pull-volume.sh --cut; exit 97; }; case " $(tr "\\0" " " < /proc/$PPID/cmdline)" in *" /t/pull-volume.sh "*) kill -9 $PPID; exit 137;; esac; echo "FAIL stand-in: the caller is not the script under test"; exit 97; }\nPATH=${PATH#/t/cut:}; exec %s "$@"\n' $x > r/t/cut/$x; done
  # for the retention, as the pull's own account: counted from the first call that names a marker
  mkdir r/t/cutr; for x in mv sync rm; do printf '#!/bin/bash\ncase "$*" in *.verified-*|*.removing-*) : > /run/cutd/armed;; esac\n[ ! -e /run/cutd/armed ] || { n=$(($(cat /run/cutd/n) + 1)); echo $n > /run/cutd/n; [ $n != "$CUT" ] || { /t/test-pull-volume.sh --cut; exit 97; }; }\nexec /usr/bin/%s "$@"\n' $x > r/t/cutr/$x; done
  chmod 755 r/t/bin/* r/t/bad/* r/t/cut/* r/t/cutr/* r/t/nostart/*
  echo '/dev/vdb /mnt/ssd ext4 defaults 0 2' > r/etc/fstab
  printf '%s\n' '[Unit]' 'After=multi-user.target' '[Service]' 'Type=oneshot' 'ExecStart=/t/test-pull-volume.sh --guest' 'StandardOutput=file:/dev/ttyS1' 'StandardError=inherit' > r/etc/systemd/system/t.service
  printf '%s\n' '[Timer]' 'OnBootSec=1' '[Install]' 'WantedBy=timers.target' > r/etc/systemd/system/t.timer; mkdir -p r/etc/systemd/system/timers.target.wants; ln -s ../t.timer r/etc/systemd/system/timers.target.wants/
  mkfs.ext4 -q -m 0 -d r root.img 2G; [ -d /w/r ] && [ ! -L /w/r ] && rm -rf --one-file-system -- /w/r; truncate -s 900M disk.img; mkfs.ext4 -q -m 0 disk.img; set +e
  for s in $(seq "${LAST_START:-100}"); do : > power; : > out
    qemu-system-x86_64 -accel tcg,thread=multi -cpu max -m 1536 -smp 2 -nodefaults -no-user-config -display none -no-reboot -smbios "type=1,product=AFLDB-DISPOSABLE-$id" -kernel /k/vmlinuz \
      -append "root=/dev/vda rw console=ttyS0 loglevel=4 panic=-1 systemd.mask=serial-getty@ttyS0.service afldb.testvm=$id" -drive file=root.img,format=raw,if=virtio -drive file=disk.img,format=raw,if=virtio,discard=unmap \
      -serial file:console -serial file:out -serial file:power < /dev/null & q=$!; SECONDS=0
    # The power switch: SIGKILL to the one process started here, when the machine itself has asked with its number (or after 4 hours: start 3 alone took more than 100 minutes). What the guest had not written to its disk is lost, as in a power cut
    while kill -0 "$q" 2> /dev/null; do
      if grep -q "POWER-CUT $id" power || [ $SECONDS -gt 14400 ]; then [ "$(ps -o ppid=,comm= -p "$q" | tr -s ' ' | sed 's/^ //')" = '1 qemu-system-x86' ] || { echo "FAIL process $q is not the machine; nothing was killed"; exit 1; }; kill -9 "$q"; break; fi; sleep 0.02; done
    wait "$q" 2> /dev/null; tr -d '\r' < out; [ ! -s power ] || echo "INFO start $s: the power was cut from outside"
    grep -q ENDSTART out || { echo "FAIL start $s did not finish"; tail -40 console; exit 1; }; ! grep -q ENDALL out || break; done
}
[ "${1:-}" = --machine ] && { machine; exit; }

[ $# = 2 ] || { sed -n 2p "$0" >&2; exit 2; }
tag=afldb-pull-volume-test:$$ work=$(mktemp -d "${TMPDIR:-/tmp}/afldb-pull-volume.XXXXXXXX") && work=$(realpath -e -- "$work") || exit 1
tidy() { local x   # first the two containers of this run, by their full numbers: an interrupted run must not leave its machine behind
  for x in "$(cat "$work/cid" 2> /dev/null)" "${c:-}"; do [[ ! "$x" =~ ^[0-9a-f]{64}$ ]] || docker rm -f "$x" > /dev/null 2>&1; done
  docker rmi -f "$tag" "$tag-root" > /dev/null 2>&1   # the two images of this run, and the files that this run put into its own folder
  [[ "$work" == /*/afldb-pull-volume.???????? ]] && [ -d "$work" ] && [ ! -L "$work" ] && [ -O "$work" ] || return 0
  rm -f -- "$work/old.sh" "$work/new.sh" "$work/pull-volume.sh" "$work/test-pull-volume.sh" "$work/Dockerfile" "$work/result" "$work/cid"; rmdir -- "$work"; }
trap tidy EXIT; trap 'exit 130' INT TERM HUP
cp -- "$1" "$work/old.sh" && cp -- "$here/offhost-pull.sh" "$work/new.sh" && cp -- "$here/pull-volume.sh" "$here/test-pull-volume.sh" "$work/" && [ -s "$work/old.sh" ] \
  && chmod 755 "$work" "$work/old.sh" "$work/new.sh" "$work/pull-volume.sh" "$work/test-pull-volume.sh" || { echo "the preparation failed; nothing was started" >&2; exit 1; }
printf '%s\n' 'ARG BASE' 'FROM $BASE AS root' 'ENV DEBIAN_FRONTEND=noninteractive' 'RUN apt-get update -q && apt-get install -yq --no-install-recommends systemd systemd-sysv udev rsync e2fsprogs util-linux' \
  'FROM root' 'RUN apt-get install -yq --no-install-recommends qemu-system-x86 procps && mkdir /k && cd /k && K=$(apt-cache depends linux-image-virtual | sed -n "s/.*Depends: \(linux-image-6[^ ]*\)/\1/p" | head -1) && apt-get download "$K" && dpkg-deb -x ./linux-image-*.deb x && mv x/boot/vmlinuz-* vmlinuz && chmod 644 vmlinuz && rm -r /k/x && rm /k/linux-image-*.deb' \
  > "$work/Dockerfile" || exit 1
docker build -q --build-arg "BASE=$2" --target root -t "$tag-root" - < "$work/Dockerfile" > /dev/null && docker build -q --build-arg "BASE=$2" -t "$tag" - < "$work/Dockerfile" > /dev/null || exit 1
c=$(docker create --entrypoint /bin/true "$tag-root"); [[ "$c" =~ ^[0-9a-f]{64}$ ]] || exit 1; docker export "$c" | docker run --rm -i --cidfile "$work/cid" --network none --security-opt no-new-privileges --cap-drop ALL --cap-add CHOWN --cap-add DAC_OVERRIDE --cap-add FOWNER --cap-add FSETID --cap-add SETFCAP -e "LAST_START=${LAST_START:-100}" --memory 12g --memory-swap 12g --cpus 4 --pids-limit 300 \
  --tmpfs /w:size=9g,mode=700 --mount "type=bind,src=$work,dst=/in,readonly" --entrypoint /bin/bash "$tag" /in/test-pull-volume.sh --machine | tee "$work/result"
p=$(grep -c '^PASS ' "$work/result"); f=$(grep -c '^FAIL ' "$work/result"); s=$(grep -c '^ENDSTART' "$work/result")
echo "passed $p, failed $f, starts $s"; [ "$f" = 0 ] && [ "$s" -ge 60 ] && [ "$p" -ge 480 ] && grep -q '^ENDALL' "$work/result"
