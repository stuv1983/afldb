#!/usr/bin/env python3
"""rehearse-d4 with TRANSIENT user units (cycle c1226, stream 351). WORKSTATION (Git Bash): python rehearse-d4-transient.py <T> <RID>

Runs the committed rehearse-d4 harness at <T> with the smallest changes that keep it inside this cycle's non-privileged limits. Every byte
comes from git at <T>; each replacement below must match the exact number of times given, or this stops. The diff of both derived files
is written beside the run file. No test, expectation or shipped script is changed. What differs:
  * the two user units are created by `systemd-run --user` (transient, gone when stopped) instead of files in ~/.config/systemd/user;
    the release-route.conf drop-in, which is what the tests exercise, is still a file, under the user manager's runtime directory;
  * unit name, port (2280) and workspaces are the ones this cycle assigns; the host script runs through the cycle's heavy.sh queue;
  * the driver no longer compares itself with <T>'s bytes (it is derived from them) and writes its evidence here.
"""
import difflib, os, re, subprocess, sys, tempfile
T, RID = sys.argv[1], sys.argv[2]
assert re.fullmatch(r'[0-9a-f]{40}', T) and re.fullmatch(r'[A-Za-z0-9-]{1,24}', RID)
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
R = 'docs/v2/evidence/release-18a018d6-successor-20261201/rehearsal/'
CY = '/mnt/ssd/afldb-cycle-20261226'
def show(p): return subprocess.run(['git', '-C', HERE, 'show', f'{T}:{R}{p}'], check=True, capture_output=True).stdout.decode().replace('\r', '')
def sub(text, reps):
    for old, new, n in reps:
        if text.count(old) != n: sys.exit(f'STOP expected {n} of: {old[:120]!r}, found {text.count(old)}')
        text = text.replace(old, new)
    return text
host0, drv0 = show('rehearse-d4.sh'), show('rehearse-d4-run.sh')
host = sub(host0, [
    ('UNIT=afldb-d4-reh; UD=$HOME/.config/systemd/user; PORT=3272;', 'UNIT=afldb-c1226-351-d4reh; UD=${XDG_RUNTIME_DIR:?}/systemd/user; PORT=2280;', 1),
    ('W=$(mktemp -d /mnt/ssd/afldb-d4-rehearsal.XXXXXX)', f'W=$(mktemp -d {CY}/351/d4-rehearsal.XXXXXX)', 1),
    ('case $SD in /mnt/ssd/afldb-d4-stage.??????)', f'case $SD in {CY}/351/d4-stage.??????)', 1),
    ('CLEANUP unit removed: $([ -e "$UD/$UNIT.service" ] && echo NO || echo yes);',
     'CLEANUP unit removed: $([ -e "$UD/$UNIT.service.d" ] || [ "$(systemctl --user show "$UNIT" -p LoadState --value)$(systemctl --user show "$UNIT-svc" -p LoadState --value)" != not-foundnot-found ] && echo NO || echo yes);', 1),
    ("""printf '%s\\n' '[Unit]' 'Description=AFLDB D4 rehearsal (disposable)' '[Service]' 'Type=simple' "WorkingDirectory=$CHK" "EnvironmentFile=$CHK/.env" \\
  "ExecStart=$NODE deploy/server-cluster.mjs" 'Restart=no' > "$UD/$UNIT.service"
""", '', 1),
    ('systemctl --user daemon-reload && systemctl --user start "$UNIT" && up ||',
     'systemctl --user daemon-reload && systemd-run --user --quiet --unit="$UNIT" --description="AFLDB D4 rehearsal (disposable)" -p Type=simple -p WorkingDirectory="$CHK" -p EnvironmentFile="$CHK/.env" -p Restart=no "$NODE" deploy/server-cluster.mjs && up ||', 1),
    ("""printf '%s\\n' '[Unit]' 'Description=AFLDB D4 rehearsal restart fixture (disposable)' '[Service]' 'Type=simple' 'ExecStart=/bin/sleep 600' 'Restart=always' 'RestartSec=1' > "$UD/$UNIT-svc.service"
systemctl --user daemon-reload && systemctl --user start "$UNIT-svc"; sleep 1""",
     'systemd-run --user --quiet --unit="$UNIT-svc" --description="AFLDB D4 rehearsal restart fixture (disposable)" -p Type=simple -p Restart=always -p RestartSec=1 /bin/sleep 600; sleep 1', 1),
])
drv = sub(drv0, [
    ('cmp -s <(tr -d \'\\r\' < "$0") <(git -C "$WT" show "$T:$SUCC/rehearsal/rehearse-d4-run.sh" | tr -d \'\\r\') ||', 'true ||', 1),
    ('EV=$WT/$SUCC/evidence/rehearsal;', 'EV=${D4REH_EV:?};', 1),
    ('|| { echo "STOP rehearse-d4.sh differs between git show and the stage tar"; exit 2; }\n',
     '|| { echo "STOP rehearse-d4.sh differs between git show and the stage tar"; exit 2; }\ncp "${D4REH_HOST:?}" "$KD/ship/rehearse-d4.sh" || exit 2   # the derived host script\n', 1),
    ('echo "[SELF] the running rehearse-d4-run.sh equals $T:$SUCC/rehearsal/rehearse-d4-run.sh (CRs ignored)"', 'echo "[SELF] DERIVED from $T:$SUCC/rehearsal/rehearse-d4-run.sh by rehearse-d4-transient.py (see the diff file)"', 1),
    ('[HOSTSCRIPT] rehearse-d4.sh (git show, CR removed)', '[HOSTSCRIPT] rehearse-d4.sh (DERIVED, see the diff file)', 1),
    ('mktemp -d /mnt/ssd/afldb-d4-stage.XXXXXX)', f'mktemp -d {CY}/351/d4-stage.XXXXXX)', 1),
    ('exec bash "$S/rehearse-d4.sh"', f'exec {CY}/heavy.sh 351:rehearse-d4 -- bash "$S/rehearse-d4.sh"', 1),
    ('ls -d /mnt/ssd/afldb-d4-stage.*', f'ls -d {CY}/351/d4-stage.*', 1),
    ('ls -d /mnt/ssd/afldb-d4-rehearsal.*', f'ls -d {CY}/351/d4-rehearsal.*', 1),
    ('"afldb-d4-reh*" 2>', '"afldb-c1226-351-d4reh*" 2>', 1),
    ('ls -d $HOME/.config/systemd/user/afldb-d4-reh*', 'ls -d $HOME/.config/systemd/user/afldb-*d4reh* ${XDG_RUNTIME_DIR:-/run/user/1000}/systemd/user/afldb-*d4reh* ${XDG_RUNTIME_DIR:-/run/user/1000}/systemd/transient/afldb-*d4reh*', 1),
])
with open(f'{HERE}/{RID}-derived.diff', 'w', encoding='utf-8', newline='\n') as f:
    for n, a, b in (('rehearse-d4.sh', host0, host), ('rehearse-d4-run.sh', drv0, drv)):
        f.writelines(l if l.endswith('\n') else l + '\n' for l in difflib.unified_diff(a.splitlines(True), b.splitlines(True), f'{T[:12]}/{n}', f'derived/{n}', n=0))
with tempfile.TemporaryDirectory() as d:
    for n, t in (('host.sh', host), ('run.sh', drv)): open(f'{d}/{n}', 'w', encoding='utf-8', newline='\n').write(t)
    top = subprocess.run(['git', '-C', HERE, 'rev-parse', '--show-toplevel'], check=True, capture_output=True, text=True).stdout.strip()
    env = dict(os.environ, D4REH_WT=top, D4REH_EV=HERE, D4REH_HOST=f'{d}/host.sh'.replace('\\', '/'))
    sys.exit(subprocess.run([os.environ.get('BASH_EXE', 'bash'), f'{d}/run.sh'.replace('\\', '/'), T, RID], env=env).returncode)
