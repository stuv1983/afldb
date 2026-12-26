#!/usr/bin/env python3
"""qbs-run (the G0 gate end to end) inside this cycle's limits. WORKSTATION (Git Bash): python qbs-derived.py <REV, 40 hex> <RID, a-z0-9>

The committed harness starts two systemd containers with CAP_SYS_ADMIN, CAP_DAC_READ_SEARCH, CAP_SYS_PTRACE and AppArmor off, which this cycle does not
allow. Here each of the two hosts is an emulated machine (vm/) with the SAME disk image, started by an ordinary container: no added capability, no device,
no network. r7v-container.sh, the verify packet, the wrapper and every scenario check are the committed bytes. Only these are derived (difference:
<RID>-derived.diff):
  * how the two hosts start; `docker exec` and `docker cp` on them go through a control sshd of the harness (guest port 2222, its own key and config);
  * the fixture times: the two timers fire about 8 minutes after a start, not 2, because an emulated machine is slow;
  * workspace, names, labels, limits, and the driver's comparison of itself with <REV>'s bytes.
Start it with a time limit: timeout 5400 python qbs-derived.py <REV> <RID>. The emulators run at nice 15 and end themselves after 90 minutes.
Needs c1227-351-qemu:1 (vm/build-image.sh) and the local r7v-sysd image named below, which is only read.
"""
import os, re, sys, tempfile
from derive import *
REV, RID = sys.argv[1:3]
assert re.fullmatch(r'[0-9a-f]{40}', REV) and re.fullmatch(r'[a-z0-9]{2,16}', RID)
E = 'docs/v2/evidence/'; HP = E + 'release-18a018d6-successor-20261201/rehearsal/g0date/r7v-host-g0date.sh'; DP = E + 'qualify-before-sitting-20261204/qbs-run.sh'
host0, drv0 = show(REV, HP), show(REV, DP)
RUN0 = host0[host0.index('run_ctr() {'):host0.index('case $CMD in\nup)')]
RUN1 = r'''GK=$WS/ctl; P=c1227-351-qbs-$RID
gx() { local c=$1 q; shift; q=$(printf '%q ' "$@"); command docker exec -i "$c" ssh -q -F none -p 2222 -i /m/ctl -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
  -o ConnectTimeout=60 root@127.0.0.1 "set -a; . /c1227/seed/env; set +a; exec $q"; }
docker() { # the harness's own `docker exec` and `docker cp` calls on the two hosts, carried into the emulated machine; everything else is the real docker
  case $1 in
    exec) shift; [ "$1" = -u ] && shift 2; gx "$@" < /dev/null;;
    cp) local s=$2 d=$3; case "$s $d" in
        "$A:"*|"$B:"*) case $s in */.) gx "${s%%:*}" tar -C "${s#*:}" -cf - . < /dev/null | tar -C "$d" --no-same-owner -xf -;; *) gx "${s%%:*}" cat "${s#*:}" < /dev/null > "$d";; esac;;
        *) tar -C "$s" -cf - . | gx "${d%%:*}" sh -c "mkdir -p '${d#*:}' && tar -C '${d#*:}' --no-same-owner -xf -";; esac;;
    *) command docker "$@";; esac; }
run_ctr() { # name hostname extra-env...: one emulated machine per host, in an ordinary container
  local n=$1 h=$2 i; shift 2; mkdir -p "$WS/m-$n/seed" && cp "$GK" "$WS/m-$n/ctl" && chmod 600 "$WS/m-$n/ctl" && cp "$GK.pub" "$WS/m-$n/seed/ctl.pub"
  { echo "SD_HOST=$h"; echo "R7V_DAY=$DAY"; while [ $# -gt 0 ]; do [ "$1" = -e ] && { echo "$2"; shift; }; shift; done; } > "$WS/m-$n/seed/env"
  tar -C "$WS/m-$n/seed" -cf "$WS/m-$n/seed.tar" . -C "$WS" fix || return 1
  command docker run -d --pull never --name "$n" --label "$LBL" --label cycle=20261227 --network none --memory 4g --cpus 6 --pids-limit 1024 --user 1000:1000 -e VM_MEM=3072 -e VM_SMP=4 \
    -v "$WS/m-$n:/m:ro" -v "$WS/disk:/vm:ro" c1227-351-qemu:1 machine /vm/root.ext4 /m/seed.tar > /dev/null || return 1
  for i in $(seq 1 90); do gx "$n" true < /dev/null 2> /dev/null && { echo "[HARNESS] $n: emulated machine up after about $((i * 3)) s: $(gx "$n" uname -r < /dev/null), $(gx "$n" systemd-detect-virt < /dev/null)"; return 0; }; sleep 3; done
  command docker logs --tail 30 "$n"; return 1
}
'''
host = sub(host0, [
    ('A=r7v-$RID-prod; B=r7v-$RID-offhost', 'A=c1227-351-qbs-$RID-prod; B=c1227-351-qbs-$RID-offhost', 1), (RUN0, RUN1, 1),
    ('  cat > "$WS/entry.sh" <<\'EOF\'', '''  ssh-keygen -q -t ed25519 -N '' -C c1227-ctl -f "$GK" && mkdir -p "$WS/disk" && C0=$(command docker create --name "$P-export" --label "$LBL" --label cycle=20261227 --network none "$IMG" /bin/true) || exit 1
  command docker export "$C0" | command docker run -i --rm --pull never --name "$P-mkroot" --label "$LBL" --label cycle=20261227 --network none --memory 3g --cpus 4 --pids-limit 1024 -v "$WS/disk:/out" c1227-351-qemu:1 mkroot /out/root.ext4 6G || { echo "STOP root disk"; exit 1; }
  command docker rm "$C0" > /dev/null
  cat > "$WS/entry.sh" <<'EOF\'''', 1),
    ('TA=$(( $(date +%s) + 90 ))', 'TA=$(( $(date +%s) + 480 ))', 1), ('TD=$(( $(date +%s) + 120 ))', 'TD=$(( $(date +%s) + 480 ))', 1),
    ('for i in $(seq 1 80); do', 'for i in $(seq 1 200); do', 1),
])
drv = sub(drv0, [
    ('cmp -s <(git -C "$TOP" show "$COMMIT:$REL" 2> /dev/null) "$SELF" ||', 'true ||', 1),
    ('SELFD=$(cd "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || exit 2;', 'SELFD=${QBS_SELFD:?};', 1),
    ('REL=$(git -C "$SELFD" rev-parse --show-prefix)$(basename -- "$SELF")', f'REL={DP}', 1),
    ("mktemp -d -p /mnt/ssd qbs-r7v-'", f"mktemp -d -p {WS} qbs-r7v-'", 1),
    ('git -C "$TOP" show "$COMMIT:$HG" > "$KD/stage2/$R7/verify-harness/r7v-host.sh"', 'cp "${QBS_HOST:?}" "$KD/stage2/$R7/verify-harness/r7v-host.sh"', 1),
])
diff(RID, REV, (('r7v-host-g0date.sh', host0, host), ('qbs-run.sh', drv0, drv)))
with tempfile.TemporaryDirectory() as d:
    write(f'{d}/host.sh', host); write(f'{d}/run.sh', drv); logs = f'{HERE}/{RID}-logs'; os.makedirs(logs, exist_ok=True)
    env = dict(os.environ, QBS_SELFD=HERE, QBS_HOST=f'{d}/host.sh'.replace('\\', '/'), G0DATE_LOGS=logs, R7V_IMAGE='r7v-sysd-t67c80882:1')
    sys.exit(bash(f'{d}/run.sh', [REV, RID], env))
