#!/usr/bin/env python3
"""d4p4 inside this cycle's limits. WORKSTATION (Git Bash): python d4p4-derived.py <REV, 40 hex> <RID> caps|vm

Runs the committed d4p4 harness at <REV>. The scenario file (d4p4-scen.sh), the shipped scripts and the pass rules are the committed bytes; only the two
files that start things are derived, by the exact replacements below (difference: <RID>-derived.diff).
  caps  the same containers WITHOUT the added capability SYS_PTRACE. Expected to be partial: container root then cannot read other users' /proc/<pid>/fd.
  vm    each scenario in its own emulated machine (vm/), started by an ordinary container: no added capability, no device, no network. Root inside the
        machine is a real root of that machine only, as on production. Needs c1227-351-qemu:1 (vm/build-image.sh).
"""
import os, re, sys, tempfile
from derive import *
REV, RID, MODE = sys.argv[1:4]
assert re.fullmatch(r'[0-9a-f]{40}', REV) and re.fullmatch(r'[a-z0-9-]{1,24}', RID) and MODE in ('caps', 'vm')
H = 'docs/v2/evidence/release-18a018d6-successor-20261201/rehearsal/phase4/'
host0, drv0 = show(REV, H + 'd4p4-host.sh'), show(REV, H + 'd4p4-run.sh')
RUN0 = '--name "d4p4-$RID-$n" --label "$LBL" --network none --cap-add SYS_PTRACE --hostname afldb-prod --entrypoint /bin/bash "$IMG" \\\n    -c \'mkdir -m 700 /root/p4 && tar -C /root/p4 -xf - && chown -R root:root /root/p4 && exec /bin/bash /root/p4/d4p4-scen.sh "$0"\' "$n" 2>&1'
COMMON = '--name "c1227-351-$RID-$n" --label "$LBL" --label cycle=20261227 --network none --memory 3g --cpus 4 --pids-limit 1024'
reps = [('$WS == "$HOME"/d4p4-ws.*', f'$WS == {WS}/d4p4-ws.*', 1), ('ls -d "$HOME"/d4p4-ws.*', f'ls -d {WS}/d4p4-ws.*', 1),
        ('IMG=d4p4-$RID:1;', 'IMG=c1227-351-$RID:1;', 1)]
if MODE == 'caps': reps += [(RUN0, RUN0.replace('--name "d4p4-$RID-$n" --label "$LBL" --network none --cap-add SYS_PTRACE', COMMON), 1)]
else:
    reps += [(RUN0, COMMON + ' --user 1000:1000 -v "$WS/vm:/vm:ro" c1227-351-qemu:1 scen /vm/root.ext4 "$n" 2>&1', 1),
             ('echo "node in the image:', 'mkdir "$WS/vm"; C0=$(docker create --name "c1227-351-$RID-export" --label "$LBL" --label cycle=20261227 --network none "$IMG") && docker export "$C0" | docker run -i --rm --pull never --name "c1227-351-$RID-mkroot" --label "$LBL" --label cycle=20261227 --network none --memory 3g --cpus 4 --pids-limit 1024 -v "$WS/vm:/out" '
              'c1227-351-qemu:1 mkroot /out/root.ext4 5G || { echo "STOP root disk"; exit 1; }\ndocker rm "$C0" > /dev/null\necho "node in the image:', 1)]
host = sub(host0, reps)
drv = sub(drv0, [
    ('EV=$WT/$SUCC/evidence/phase4;', 'EV=${D4P4_EV:?};', 1),
    ('cmp -s "$0" "$KD/harness/d4p4-run.sh" ||', 'true ||', 1),
    ('for f in "$KD"/fix/* "$KD"/harness/*;', 'cp "${D4P4_HOST:?}" "$KD/fix/d4p4-host.sh" || exit 2   # the derived host script\nfor f in "$KD"/fix/* "$KD"/harness/*;', 1),
    ('echo "[SELF] the running d4p4-run.sh equals', f'echo "[SELF] DERIVED by d4p4-derived.py, mode {MODE} (see the diff file) from', 1),
    ('mktemp -d -p \\"\\$HOME\\" d4p4-ws.XXXXXX', f'mktemp -d -p {WS} d4p4-ws.XXXXXX', 1),
    ('ls -d \\$HOME/d4p4-ws.*', f'ls -d {WS}/d4p4-ws.*', 1),
    ('exec bash \\"\\$W/fix/d4p4-host.sh\\"', 'exec ' + ('nice -n 15 timeout 7200' if MODE == 'vm' else '/mnt/ssd/afldb-cycle-20261227/heavy.sh 351:d4p4 --') + ' bash \\"\\$W/fix/d4p4-host.sh\\"', 1),
])
diff(RID, REV, (('d4p4-host.sh', host0, host), ('d4p4-run.sh', drv0, drv)))
with tempfile.TemporaryDirectory() as d:
    write(f'{d}/host.sh', host); write(f'{d}/run.sh', drv)
    rc = bash(f'{d}/run.sh', [REV, RID], dict(os.environ, D4P4_WT=top(), D4P4_EV=HERE, D4P4_HOST=f'{d}/host.sh'.replace('\\', '/')))
    last = open(f'{HERE}/{RID}-summary.txt', encoding='utf-8').read().strip().splitlines()[-1]
    print(f'driver exit {rc}'); sys.exit(0 if last.startswith('D4 PHASE4 HARNESS RESULT PASS') else 1)
