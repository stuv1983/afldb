#!/usr/bin/env bash
# DEV host, as arm: does the emulated machine boot, both ways? Development check, not evidence of any scenario. Usage: bash shakeout.sh <local image with systemd and sshd>
set -uo pipefail; IMG=${1:?}; W=$(mktemp -d /mnt/ssd/afldb-cycle-20261227/351/vm-shake.XXXXXX); N=c1227-351-shake; L=c1227.shake=1
trap 'docker ps -aq --filter "label=$L" | xargs -r docker rm -f > /dev/null; rm -rf "$W"; echo "SHAKE RESIDUE $(docker ps -aq --filter "label=$L" | wc -l) $([ -e "$W" ] && echo present || echo removed)"' EXIT
mkdir -p "$W/d" "$W/m" "$W/seed/fix" "$W/s"; ssh-keygen -q -t ed25519 -N '' -f "$W/m/ctl"; cp "$W/m/ctl.pub" "$W/seed/ctl.pub"
C=$(docker create --name $N-export --label "$L" --label cycle=20261227 --network none "$IMG" /bin/true); time (docker export "$C" | docker run -i --rm --pull never --name $N-mk --label "$L" --label cycle=20261227 --network none --memory 3g --cpus 4 --pids-limit 1024 -v "$W/d:/out" c1227-351-qemu:1 mkroot /out/root.ext4 6G) || exit 1; docker rm "$C" > /dev/null
printf 'id; grep Cap /proc/self/status; ls -l /dev/fd; cat /etc/hosts; hostname; uname -r; ls /root/p4; exec 3<>/dev/tcp/127.0.0.1/1; echo "lo: $?"; exit 7\n' > "$W/s/d4p4-scen.sh"
time (tar -C "$W/s" -cf - . | docker run -i --rm --pull never --name $N-sc --label "$L" --label cycle=20261227 --pids-limit 1024 --network none --memory 3g --cpus 4 --user 1000:1000 -v "$W/d:/vm:ro" c1227-351-qemu:1 scen /vm/root.ext4 shake); echo "scen exit (want 7) $?"
printf 'SD_HOST=shake\nR7V_DAY=x\nFAKE_STDOFF=3:00:00\n' > "$W/seed/env"; tar -C "$W/seed" -cf "$W/m/seed.tar" .
docker run -d --pull never --name $N-m --label "$L" --label cycle=20261227 --pids-limit 1024 --network none --memory 4g --cpus 6 --user 1000:1000 -e VM_MEM=3072 -e VM_SMP=4 -v "$W/m:/m:ro" -v "$W/d:/vm:ro" c1227-351-qemu:1 machine /vm/root.ext4 /m/seed.tar > /dev/null
g() { docker exec -i $N-m ssh -q -F none -p 2222 -i /m/ctl -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=10 root@127.0.0.1 "$@" < /dev/null; }
for i in $(seq 1 40); do g true 2> /dev/null && break; sleep 3; done; echo "machine up after $((i * 3)) s"
g 'hostname; date; systemctl is-system-running; systemctl --failed --no-legend; systemd-detect-virt; cat /proc/self/loginuid; cat /proc/net/fib_trie | grep -m1 192.0.2.15; systemctl start ssh; ss -ltn | head; id arm; ls -la /in /c1227' ; docker exec $N-m sh -c 'echo | timeout 5 nc 127.0.0.1 22 | head -1'; docker logs --tail 15 $N-m
