#!/usr/bin/env bash
# test-pull-volume.sh OLD-PULL BASE-IMAGE: pull-volume.sh and offhost-pull.sh in an emulated machine (QEMU without KVM) inside an unprivileged container.
# It needs a real root, systemd, loop devices and restarts, which a container may not have. Nothing on the host is mounted or changed; all disks of the
# machine live in the container's memory (12 GiB limit). BASE-IMAGE is any Ubuntu 24.04 userland; only the image build uses the network.
# Three starts with the same disks: 1 install, limits, power cut during a transfer; 2 after the cut, then the file is taken away; 3 without it, then rollback.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)

guest() { # runs in the machine as root, from a systemd unit
  export PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root; D=/mnt/ssd/pull-prod; I=/mnt/ssd/pull-prod.img; V=/t/pull-volume.sh; N=$(cat /t/start 2> /dev/null || echo 1)
  echo $((N + 1)) > /t/start; export AFLDB_PULL_VOLUME_RESERVE_MIB=300
  ok() { if [ "$2" = 0 ]; then echo "PASS $1"; else echo "FAIL $1"; sed 's/^/     /' /tmp/out; fi; }
  t() { local l=$1; shift; "$@" > /tmp/out 2>&1; ok "$l" $?; }
  no() { local l=$1 w=$2; shift 2; "$@" > /tmp/out 2>&1; local r=$?; { [ $r != 0 ] && grep -q "$w" /tmp/out; }; ok "$l (exit $r)" $?; }
  dump() { local d=/srv/src f; f=$d/afldb_prod-$1.dump; { printf PGDMP; head -c "$2" /dev/urandom; } > "$f"; (cd /srv/src && sha256sum "${f##*/}" > "$f.sha256"); chmod 644 /srv/src/*; }
  P="env PATH=/t/bin:$PATH AFLDB_OFFHOST_MAX_MIB=20 AFLDB_OFFHOST_TOTAL_MIB=150 AFLDB_OFFHOST_RESERVE_MIB=10 AFLDB_OFFHOST_FS_MIB=200"
  pull() { setpriv --reuid 1000 --regid 1000 --clear-groups $P bash "${S:-/t/new.sh}" /srv/src/ $D/ "$@"; }
  good() { (cd $D && ls afldb_prod-2026120[12]*.dump > /dev/null && sha256sum -c --quiet /t/first); }
  free() { echo $(( $(stat -f -c '%S*%a' /mnt/ssd) / 1024 )); }; blocks() { stat -c %b $I; }
  echo "START $N $(uname -r) systemd $(systemctl --version | awk 'NR==1{print $2}')"
  case $N in
  1) mkdir -p /srv/src $D; chown 1000:1000 $D; chmod 700 $D; dump 20261201-022500 5000000; dump 20261202-022500 5000000
    S=/t/old.sh t "premise: the previous script fills the ordinary directory" pull; (cd $D && sha256sum afldb_prod-*.dump > /t/first)
    no "without the volume the new script refuses" 'no volume was made' pull; t "and the copies are as before" good
    AFLDB_PULL_VOLUME_RESERVE_MIB=700 no "create refuses when the others would keep too little" 'are needed' $V create $D $I 200
    (exec 8< $D; flock 8; touch /t/held; sleep 6) & while [ ! -e /t/held ]; do sleep 0.2; done; no "create refuses while a pull runs" 'a pull is running' $V create $D $I 200; wait
    install -d -o 1000 /mnt/ssd/u; no "create refuses an image below a directory of an ordinary account" 'not to root' $V create $D /mnt/ssd/u/x.img 200
    chmod 777 /mnt/ssd/u; chown 0 /mnt/ssd/u; no "and below one that everybody may write" 'writable by everybody' $V create $D /mnt/ssd/u/x.img 200; rm -r /mnt/ssd/u
    ln -s /mnt/ssd /mnt/l; no "a path through a link" 'canonical path' $V create $D /mnt/l/x.img 200; no "a directory through a link" 'canonical path' $V create /mnt/l/pull-prod $I 200; rm /mnt/l
    no "an image inside the directory" 'must lie outside' $V create $D $D/x.img 200; ln -s /t/victim $I; no "a link in the image's place" exists $V create $D $I 200; ok "and nothing was written through it" "$([ ! -e /t/victim ]; echo $?)"; rm $I
    (exec 8< $D.lock; flock 8; touch /t/held3; sleep 6) & while [ ! -e /t/held3 ]; do sleep 0.2; done; no "a second pull-volume.sh is kept out" 'it holds' $V create $D $I 200; wait
    t "create" $V create $D $I 200; ok "no unfinished file is left" "$(ls /mnt/ssd | grep -c 'img.new')"; t "create changed nothing in the directory" good; no "a second create refuses" exists $V create $D $I 200
    touch $D/late; no "activate refuses when the directory changed since" 'changed since' $V activate $D $I; rm $D/late
    U=/etc/systemd/system/$(systemd-escape -p --suffix=mount $D); no "a comparison that fails is not equality" 'comparison itself failed' env PATH=/t/bad:$PATH $V activate $D $I
    mkdir $U.d; printf '[Mount]\nOptions=loop,nosuchoption\n' > $U.d/x.conf; no "a unit setting of somebody else is refused" "is not this script's" $V activate $D $I; rm -r $U.d
    no "a mount that fails leaves no unit behind" 'removed again' env PATH=/t/nostart:$PATH $V activate $D $I; ok "no unit" "$([ ! -e $U ]; echo $?)"; t "and the copies are as before" good; systemctl daemon-reload; systemctl reset-failed
    t "activate" $V activate $D $I; t "check, as an ordinary user" setpriv --reuid 1000 --regid 1000 --clear-groups $V check $D $I 200; t "the copies are in the volume" good
    dump 20261203-022500 6000000; t "a pull into the volume" pull; t "its new copy is verified" test -e $D/.verified-afldb_prod-20261203-022500.dump
    AFLDB_OFFHOST_X=1 P="$P AFLDB_OFFHOST_FS_MIB=100" no "a volume larger than allowed is refused" 'at most AFLDB_OFFHOST_FS_MIB=100' pull
    a=$(free); setpriv --reuid 1000 --regid 1000 --clear-groups dd if=/dev/zero of=$D/junk bs=1M count=900 > /tmp/out 2>&1; r=$?; sync; b=$(free); sz=$(($(stat -c %s $D/junk) / 1048576))
    echo "INFO a writer that ignores every setting got $sz MiB of 900; free space of the disk below: $a KiB before, $b KiB after"
    ok "the kernel ends that writer" "$([ $r != 0 ] && [ $sz -lt 200 ] && grep -q 'No space left' /tmp/out; echo $?)"; ok "the disk below lost nothing (under 1 MiB)" "$([ $((a - b)) -lt 1024 ]; echo $?)"
    t "the earlier copies are intact on the full volume" good; no "a pull on the full volume takes nothing" 'nothing was transferred' pull; rm $D/junk
    setpriv --reuid 1000 --regid 1000 --clear-groups bash -c "mkdir $D/e && cd $D/e && seq 1 40000 | xargs touch" > /tmp/out 2>&1; c=$(ls $D/e | wc -l); ok "empty files end at the volume's own number ($c of 40000)" "$([ $c -lt 20100 ]; echo $?)"; rm -rf $D/e
    dd if=/dev/zero of=/mnt/ssd/others bs=1M > /dev/null 2>&1; sync; echo "INFO the disk below is full: $(free) KiB free"
    dump 20261204-022500 15000000; t "somebody else filled the disk below: the pull still has its space" pull; t "and its bytes are right" bash -c "cd $D && sha256sum -c afldb_prod-20261204-022500.dump.sha256"; rm /mnt/ssd/others; sync
    a=$(blocks); fstrim --listed-in /etc/fstab:/proc/self/mountinfo --verbose > /tmp/out 2>&1; sed 's/^/INFO weekly fstrim: /' /tmp/out; ok "the weekly fstrim leaves the file allocated" "$([ "$(blocks)" = "$a" ]; echo $?)"
    dump 20261205-022500 18000000; (cd $D && sha256sum afldb_prod-*.dump > /t/all); sed -i 's/afldb_prod-2026120[12].*//;/^[0-9a-f]* *$/d' /t/all; sync
    P="$P BW=2m"; pull > /tmp/out 2>&1 & for w in $(seq 300); do ls -A $D/.pull-stage 2> /dev/null | grep -q . && break; sleep 0.2; done; ok "a transfer is under way" "$([ $w -lt 300 ]; echo $?)"; sleep 2; echo "INFO power cut with $(du -sk $D/.pull-stage | cut -f1) KiB of a dump in transfer"; echo ENDSTART; sleep 1; echo b > /proc/sysrq-trigger; sleep 60;;
  2) t "after the cut the volume is mounted by itself" mountpoint $D; t "check" $V check $D $I 200; t "the first copies are intact" good; t "so are the later ones" bash -c "cd $D && sha256sum -c /t/all"
    t "the next pull clears the remains and takes the dump" pull; t "verified" test -e $D/.verified-afldb_prod-20261205-022500.dump
    t "with a trimmed volume (control)" fstrim -v $D; no "check reports the lost allocation" 'are allocated' $V check $D $I 200
    mv $I $I.away; echo "INFO the file is taken away before the next start"; sync; echo ENDSTART; systemctl poweroff;;
  3) t "the machine starts without the file" systemctl is-active multi-user.target; mountpoint -q $D; ok "nothing is mounted" "$([ $? != 0 ]; echo $?)"
    no "the pull refuses" 'is it mounted' pull; t "the old copies below are intact" good; mv $I.away $I; systemctl reset-failed; t "started by hand it is back" bash -c "systemctl start '$(systemd-escape -p --suffix=mount $D)' && mountpoint $D"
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
    no "until it is finished the pull refuses" 'is not finished' pull; no "and activate" 'is not finished' $V activate $D $I
    X=afldb_prod-20261205-022500.dump; setpriv --reuid 1000 --regid 1000 --clear-groups bash -c "echo other > $D/$X"
    no "A18: a dump below with other bytes stops the rollback" 'nothing was copied' $V rollback $D $I; ok "and no marker was put beside it" "$([ ! -e $D/.verified-$X ] && [ ! -e $D/.verified-afldb_prod-20261204-022500.dump ]; echo $?)"; no "the pull stays blocked" 'is not finished' pull; rm $D/$X
    dd if=/dev/zero of=/mnt/ssd/others bs=1M > /dev/null 2>&1; no "the disk below is too full for the copies: the rollback stops" 'no marker was copied' $V rollback $D $I; ok "with no marker and no half file" "$([ ! -e $D/.verified-$X ] && [ ! -e $D/$X ]; echo $?)"; no "and the pull stays blocked" 'is not finished' pull; rm /mnt/ssd/others; sync
    t "rollback" $V rollback $D $I; mountpoint -q $D; ok "unmounted" "$([ $? != 0 ]; echo $?)"; t "the first copies" good; t "the copies that arrived later came along" bash -c "cd $D && sha256sum -c /t/all && ls afldb_prod-20261205-022500.dump"
    # A14: cut the rollback before each of its outside calls in turn (SIGKILL), from an active volume that holds a copy the directory below lacks
    mount --bind /mnt/ssd /t/below; n=0 bad=0
    while :; do n=$((n + 1)); [ $n -lt 60 ] || { bad=1; break; }
      r=$(ls -d $D.volume.rolled-back.* | tail -1); mv $r $D.volume; $V activate $D $I > /tmp/out 2>&1 || { bad=1; echo "INFO cut $n: activate"; break; }
      f=afldb_prod-$((20270000 + 100 + n % 28 + 1))-0225$(printf %02d $n).dump; setpriv --reuid 1000 --regid 1000 --clear-groups bash -c "cd $D && { printf PGDMP; head -c 300000 /dev/urandom; } > $f && sha256sum $f > $f.sha256 && : > .verified-$f"
      echo 0 > /t/cutn; env CUT=$n PATH=/t/cut:$PATH $V rollback $D $I > /tmp/cut 2>&1; r=$?; [ $r != 0 ] || { echo "INFO the rollback makes $((n - 1)) outside calls; each was the last one once"; break; }
      [ $r = 137 ] || { bad=1; echo "INFO cut $n ended with $r"; }
      if ! mountpoint -q $D; then down || { bad=1; echo "INFO cut $n: uncovered while a start could still cover it"; }; [ -e $D.transition ] || [ -e $D/.verified-$f ] || { bad=1; echo "INFO cut $n: uncovered, incomplete, not marked"; }; fi
      if [ -e /t/below/pull-prod/.verified-$f ] && ! (cd /t/below/pull-prod && sha256sum -c --quiet $f.sha256); then bad=1; echo "INFO cut $n: a marker without its dump"; fi
      mountpoint -q $D || { pull > /tmp/p 2>&1 && { bad=1; echo "INFO cut $n: the pull ran"; }; }
      for m in $(findmnt -rno TARGET | grep '^/tmp/tmp\.' || true); do umount $m; done
      [ ! -e $D.volume ] || $V rollback $D $I > /tmp/out 2>&1 || { bad=1; echo "INFO cut $n: not resumed: $(tail -1 /tmp/out)"; break; }
      { down && [ ! -e $D.transition ] && [ -e $D/.verified-$f ] && (cd $D && sha256sum -c --quiet $f.sha256); } || { bad=1; echo "INFO cut $n: incomplete after the repeat"; }
    done > /tmp/loop; sed 's/^/     /' /tmp/loop; ok "A14: cut before any of its $n steps, the rollback leaves no later mount, no early marker, no running pull, and is finished by repeating it" "$([ $bad = 0 ] && [ $n -gt 12 ]; echo $?)"; umount /t/below; rm -f $D/*202701*  $D/.verified-*202701*
    t "the file is kept" test -f $I; ok "no unit is left" "$(ls /etc/systemd/system | grep -c pull)"; S=/t/old.sh t "the previous script works again" pull; echo ENDSTART; systemctl poweroff;;
  esac
}
[ "${1:-}" = --guest ] && { guest; exit; }

machine() { # runs in the container
  set -e; cd /w; mkdir r; tar -C r --numeric-owner -xpf -; install -d -m 755 r/t r/t/bin r/mnt/ssd; rm -f r/.dockerenv; for d in proc sys dev run tmp; do mkdir -p r/$d; done; chmod 1777 r/tmp
  install -m 755 /in/*.sh r/t/; printf '#!/bin/bash\nhead -c 5 "${@: -1}" | grep -q PGDMP\n' > r/t/bin/pg_restore; printf '#!/bin/bash\nexec /usr/bin/rsync "$@" ${BW:+--bwlimit=$BW}\n' > r/t/bin/rsync; mkdir r/t/bad; printf '#!/bin/bash\ncase "$*" in *--dry-run*) exit 23;; esac\nexec /usr/bin/rsync "$@"\n' > r/t/bad/rsync; mkdir r/t/below r/t/cut r/t/nostart
  printf '#!/bin/bash\n[ "$1" != start ] || exit 1\nexec /usr/bin/systemctl "$@"\n' > r/t/nostart/systemctl
  for x in systemctl umount mount rsync rm mv rmdir sync mktemp; do printf '#!/bin/bash\nn=$(($(cat /t/cutn) + 1)); echo $n > /t/cutn; [ $n != "$CUT" ] || { kill -9 $PPID; exit 137; }\nPATH=${PATH#/t/cut:}; exec %s "$@"\n' $x > r/t/cut/$x; done
  chmod 755 r/t/bin/* r/t/bad/* r/t/cut/* r/t/nostart/*
  echo '/dev/vdb /mnt/ssd ext4 defaults 0 2' > r/etc/fstab
  printf '%s\n' '[Unit]' 'After=multi-user.target' '[Service]' 'Type=oneshot' 'ExecStart=/t/test-pull-volume.sh --guest' 'StandardOutput=file:/dev/ttyS1' 'StandardError=inherit' > r/etc/systemd/system/t.service
  printf '%s\n' '[Timer]' 'OnBootSec=1' '[Install]' 'WantedBy=timers.target' > r/etc/systemd/system/t.timer; mkdir -p r/etc/systemd/system/timers.target.wants; ln -s ../t.timer r/etc/systemd/system/timers.target.wants/
  mkfs.ext4 -q -m 0 -d r root.img 2G; rm -rf r; truncate -s 900M disk.img; mkfs.ext4 -q -m 0 disk.img; set +e
  for s in 1 2 3; do timeout 4500 qemu-system-x86_64 -accel tcg,thread=multi -cpu max -m 1536 -smp 2 -nodefaults -no-user-config -display none -no-reboot -kernel /k/vmlinuz \
      -append "root=/dev/vda rw console=ttyS0 loglevel=4 panic=-1 systemd.mask=serial-getty@ttyS0.service" -drive file=root.img,format=raw,if=virtio -drive file=disk.img,format=raw,if=virtio,discard=unmap \
      -serial file:console -serial file:out < /dev/null; tr -d '\r' < out; grep -q ENDSTART out || { echo "FAIL start $s did not finish"; tail -40 console; exit 1; }; done
}
[ "${1:-}" = --machine ] && { machine; exit; }

[ $# = 2 ] || { sed -n 2p "$0" >&2; exit 2; }
tag=afldb-pull-volume-test:$$ work=$(mktemp -d); trap 'docker rmi -f "$tag" "$tag-root" > /dev/null 2>&1; rm -rf "$work"' EXIT
cp "$1" "$work/old.sh"; cp "$here/offhost-pull.sh" "$work/new.sh"; cp "$here/pull-volume.sh" "$here/test-pull-volume.sh" "$work/"; chmod 755 "$work" "$work"/*
printf '%s\n' 'ARG BASE' 'FROM $BASE AS root' 'ENV DEBIAN_FRONTEND=noninteractive' 'RUN apt-get update -q && apt-get install -yq --no-install-recommends systemd systemd-sysv udev rsync e2fsprogs util-linux' \
  'FROM root' 'RUN apt-get install -yq --no-install-recommends qemu-system-x86 && mkdir /k && cd /k && K=$(apt-cache depends linux-image-virtual | sed -n "s/.*Depends: \(linux-image-6[^ ]*\)/\1/p" | head -1) && apt-get download "$K" && dpkg-deb -x ./linux-image-*.deb x && mv x/boot/vmlinuz-* vmlinuz && chmod 644 vmlinuz && rm -rf x *.deb' \
  | tee "$work/Dockerfile" > /dev/null
docker build -q --build-arg "BASE=$2" --target root -t "$tag-root" - < "$work/Dockerfile" > /dev/null && docker build -q --build-arg "BASE=$2" -t "$tag" - < "$work/Dockerfile" > /dev/null || exit 1
c=$(docker create --entrypoint /bin/true "$tag-root"); docker export "$c" | docker run --rm -i --network none --security-opt no-new-privileges --memory 12g --memory-swap 12g --cpus 4 --pids-limit 300 \
  --tmpfs /w:size=9g,mode=700 -v "$work:/in:ro" --entrypoint /bin/bash "$tag" /in/test-pull-volume.sh --machine | tee "$work/result"
docker rm "$c" > /dev/null; p=$(grep -c '^PASS ' "$work/result"); f=$(grep -c '^FAIL ' "$work/result"); s=$(grep -c '^ENDSTART' "$work/result")
echo "passed $p, failed $f, starts $s of 3"; [ "$f" = 0 ] && [ "$s" = 3 ] && [ "$p" -ge 82 ]
