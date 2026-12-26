#!/bin/bash
# Runs INSIDE an unprivileged container (see Dockerfile). Never production.
#   mkroot <out.ext4> <size>        stdin: `docker export` tar of the image under test -> an ext4 disk with the same owners and modes (container root, default capabilities)
#   scen <root.ext4> <name>         stdin: tar of the scenario files; boots a fresh machine (disk changes discarded), runs one d4p4 scenario, prints its output
#   machine <root.ext4> <seed.tar>  boots a long-lived machine (systemd as PID 1); its ports 22 and 2222 are reachable only inside this container
set -uo pipefail; export LC_ALL=C
Q=(qemu-system-x86_64 -accel tcg,thread=multi -cpu max -m "${VM_MEM:-2048}" -smp "${VM_SMP:-2}" -nodefaults -no-user-config -display none -no-reboot -kernel /k/vmlinuz)
case $1 in
mkroot) mkdir /r && tar -C /r --numeric-owner -xpf - || exit 1
  install -d -m 0755 /r/c1227 && install -m 0755 /c1227/guest-scen /c1227/guest-sd /r/c1227/ && rm -f /r/.dockerenv
  for d in proc sys dev run tmp; do [ -d "/r/$d" ] || mkdir "/r/$d"; done; chmod 1777 /r/tmp
  mkfs.ext4 -q -F -m 0 -d /r "$2" "$3" && chown 1000:1000 "$2" && echo "root disk $(stat -c %s "$2") bytes; kernel $(cat /k/name)";;
scen) cat > /tmp/fix.tar || exit 1; : > /tmp/scen.out
  timeout "${VM_LIMIT:-1500}" "${Q[@]}" -append "root=/dev/vda rw init=/c1227/guest-scen console=ttyS0 loglevel=4 panic=-1 c1227.scen=$3" \
    -drive "file=$2,format=raw,if=virtio,snapshot=on" -drive file=/tmp/fix.tar,format=raw,if=virtio,readonly=on -serial file:/tmp/console -serial file:/tmp/scen.out < /dev/null; q=$?
  rc=$(sed -n 's/^C1227 SCEN-EXIT \([0-9]*\)$/\1/p' /tmp/scen.out | tail -1); grep -v '^C1227 SCEN-EXIT ' /tmp/scen.out
  [ "$q" = 0 ] && [ -n "$rc" ] || { echo "STOP the machine ended without a scenario result (qemu exit $q)"; tail -20 /tmp/console; exit 125; }
  exit "$rc";;
machine) exec "${Q[@]}" -append "root=/dev/vda rw init=/c1227/guest-sd console=ttyS0 loglevel=4 ip=192.0.2.15::192.0.2.2:255.255.255.0::eth0:off net.ifnames=0 systemd.mask=serial-getty@ttyS0.service" -drive "file=$2,format=raw,if=virtio,snapshot=on" \
    -drive "file=$3,format=raw,if=virtio,readonly=on" -netdev user,id=n0,net=192.0.2.0/24,restrict=on,hostfwd=tcp:127.0.0.1:22-:22,hostfwd=tcp:127.0.0.1:2222-:2222 -device virtio-net-pci,netdev=n0 -serial stdio < /dev/null;;
*) echo "STOP usage"; exit 2;; esac
