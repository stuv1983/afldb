#!/usr/bin/env python3
"""m119 (row 5a on a real PostgreSQL) WITHOUT production data. WORKSTATION (Git Bash): python m119-synthetic.py <REV, 40 hex> <RID>

The committed harness (rehearsal/m119) restores a production dump. This cycle may not use one, so the database is built from CAND-M's own migrations 001 to
118 in the same isolated cluster. Everything else is the committed bytes; the exact replacements are below and the difference is written to <RID>-derived.diff.
What this cannot show: the behaviour on production's data and size (last shown on 24 December, C8 r4, for a byte-identical r1-m119-migrate.sh).
"""
import difflib, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/'); REV, RID = sys.argv[1:3]
assert re.fullmatch('[0-9a-f]{40}', REV) and re.fullmatch('[a-z0-9-]{1,24}', RID)
H = 'docs/v2/evidence/release-18a018d6-successor-20261201/rehearsal/m119/'
show = lambda p: subprocess.run(['git', '-C', HERE, 'show', f'{REV}:{p}'], check=True, capture_output=True).stdout.decode().replace('\r', '')
top = subprocess.run(['git', '-C', HERE, 'rev-parse', '--show-toplevel'], check=True, capture_output=True, text=True).stdout.strip()
def sub(t, reps):
    for a, b, n in reps:
        if t.count(a) != n: sys.exit(f'STOP expected {n} of {a[:120]!r}, found {t.count(a)}')
        t = t.replace(a, b)
    return t
h0, r0 = show(H + 'm119-host.sh'), show(H + 'm119-run.sh')
def cut(t, a, b): i = t.index(a); return t[i:t.index(b, i)]
NEWWS = '/mnt/ssd/afldb-wg-20261231g/m119'
h = sub(h0, [
    ('/mnt/ssd/afldb-cycle-20261224b/351/repin-c8-m119-', NEWWS + '/c8r10-m119-', h0.count('/mnt/ssd/afldb-cycle-20261224b/351/repin-c8-m119-')),
    (cut(h0, 'DDIR=/mnt/ssd/afldb-offhost-prod;', 'DB=afldb_v2_m119_test'), '', 1),
    (cut(h0, '[ -f "$MARK" ] ||', 'LKH=$(sha256sum'), '', 1),
    (cut(h0, 'echo "PRE dump $DUMP0', '# --- the private clone'), 'echo "PRE synthetic database: no production dump is read; node_modules $NM lock $LKH"\n', 1),
    (cut(h0, 'mkdir -m 700 "$WS/dump" && cp', 'echo "CREATED $WS/pg (the isolated'), '', 1),
    (cut(h0, 'ipg run "$DB" -- node tools/v2/gap029-ops/restore.mjs', 'ipg run "$DB" -- bash -c \'umask 077;'),
     '''mv "$PGT/src/db/migrations/119_draftguru_gate_app_read.sql" "$WS/119.held" || exit 2
ipg run "$DB" -- bash -c 'AFLDB_TEST_DATABASE_URL=$AFLDB_OWNER_DATABASE_URL node --import tsx tools/db/migrate.ts --target test' > "$WS/migrate.txt" 2>&1; RCM=$?
mv "$WS/119.held" "$PGT/src/db/migrations/119_draftguru_gate_app_read.sql"; tail -n 3 "$WS/migrate.txt" | sed 's/^/  migrate /'
[ "$RCM" = 0 ] || { echo "STOP migrations 001-118"; ipg stop > /dev/null 2>&1; exit 2; }
echo "SYNTHETIC $DB built from CAND-M migrations 001 to 118 in the isolated cluster"
''', 1),
    ('the restored 22 Dec production state', 'the synthetic state', h0.count('the restored 22 Dec production state')),
    ('; the production dump original $DUMP0 was only read)', ')', 1),
])
r = sub(r0, [
    ('WSN=repin-c8-m119-', 'WSN=c8r10-m119-', 1), ('WSD=/mnt/ssd/afldb-cycle-20261224b/351; HVY=/mnt/ssd/afldb-cycle-20261224b/heavy.sh', f'WSD={NEWWS}; HVY=/mnt/ssd/afldb-cycle-20261228/q.sh', 1),
    ('exec $HVY 351:m119 --', 'exec $HVY heavy 351:m119 --', 1), ('WT=$(cd "$(dirname "$0")" && git rev-parse --show-toplevel)', f'WT={top}', 1),
    ('EV=$WT/$P/evidence/m119; mkdir -p "$EV"', f'EV={HERE}', 1),
    ('git -C "$WT" show "$T:$P/rehearsal/m119/m119-host.sh" | tr -d \'\\r\' >', 'cat "${M119_HOST:?}" >', 1),
    ('cmp -s <(tr -d \'\\r\' < "$0")', 'true || cmp -s <(tr -d \'\\r\' < "$0")', 1),
])
with open(f'{HERE}/{RID}-derived.diff', 'w', encoding='utf-8', newline='\n') as f:
    for n, a, b in (('m119-host.sh', h0, h), ('m119-run.sh', r0, r)): f.writelines(difflib.unified_diff(a.splitlines(True), b.splitlines(True), f'{REV[:12]}/{n}', f'derived/{n}', n=0))
with tempfile.TemporaryDirectory() as d:
    for n, t in (('h.sh', h), ('r.sh', r)): open(f'{d}/{n}', 'w', encoding='utf-8', newline='\n').write(t)
    sys.exit(subprocess.run([os.environ.get('BASH_EXE', 'bash'), f'{d}/r.sh'.replace('\\', '/'), REV, RID], env=dict(os.environ, M119_HOST=f'{d}/h.sh'.replace('\\', '/'))).returncode)
