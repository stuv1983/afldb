#!/usr/bin/env python3
"""AFLDB-ISSUE-352: failure harness of the backup archive tool (tools/maintenance/archive/afldb_archive.py).

    harness.py [--list | --json] [test ...]      Linux, not root. No database, no network, no physical disk.

tests/archive-tool.test.ts runs it in the DB-free suite. Every case says what it is:

    [real]       the kernel, the filesystem, a signal or gpg produced the condition
    [simulated]  the harness replaced an answer (which UUID a device has, an I/O error, the clock)

The workspace is an ordinary directory here, and the harness says that it is a filesystem in memory with every limit in place.
limits_harness.py has the real one, with dumps that try to use up everything.

The destination is a directory in /dev/shm: a real mount and a real other device than the OS disk, but memory. Its UUID and the
name of its physical disk are made up. Nothing here is evidence about a physical disk. pg_restore is a stub that checks a header
and a trailer; restores are tested by pg_harness.py, small and read-only filesystems by container_harness.py.
"""
import contextlib
import datetime as dt
import errno
import hashlib
import importlib.util
import io
import json
import os
import re
import resource
import secrets
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

os.environ['AFLDB_TEST_RUN'] = '1'  # tests/test-run.ts: no real alarm command, whatever a case passes
HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.environ.get('AFLDB_ARCHIVE_TOOL') or os.path.join(HERE, '../../tools/maintenance/archive/afldb_archive.py')
SHM = '/dev/shm'
UUID = '11111111-2222-3333-4444-555555555555'
UUID_B = '99999999-2222-3333-4444-555555555555'
NOW = int(dt.datetime(2027, 1, 20, 5, 0, tzinfo=dt.timezone.utc).timestamp())  # 16:00 in Melbourne
TODAY = '20270120'
STUB = """#!/usr/bin/python3 -IS
import sys
data = open(sys.argv[2], 'rb').read() if len(sys.argv) > 2 else sys.stdin.buffer.read()
if not (data.startswith(b'PGDMP') and data.endswith(b'END')):
    sys.exit('pg_restore: error: could not read from input file: end of file')
print('1; 0 16400 TABLE DATA public players owner')
"""


def load():
    spec = importlib.util.spec_from_file_location('afldb_archive', TOOL)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


tool = load()


class FakeProbe(tool.Probe):
    """Real mounts. The UUID of a device is given, and so is a physical disk for a device in memory; others can be replaced."""

    def __init__(self, spec):
        self.spec = spec

    def mounts(self):
        rows = super().mounts()
        rows += [{'dev': 0, 'root': '/', 'path': p, 'fstype': 'tmpfs'} for p in self.spec.get('work', [])]
        if 'root' in self.spec:
            for r in rows:
                if r['path'] == SHM:
                    r['root'] = self.spec['root']
        return rows

    def uuid_device(self, uuid):
        return self.spec['uuids'].get(uuid)

    def physical_disks(self, dev):
        if str(dev) in self.spec.get('disks', {}):
            return set(self.spec['disks'][str(dev)])
        return super().physical_disks(dev) or {f'memory-{dev}'}

    # Made up unless the workspace is real (limits_harness.py).
    def space(self, path):
        return super().space(path) if 'real' in self.spec else self.spec.get('space', (1 << 30, 0))

    def limits(self):
        return super().limits() if 'real' in self.spec else self.spec.get('limits', (1 << 30, 0, 100))

    def files(self, path):
        return super().files(path) if 'real' in self.spec else self.spec.get('files', (204800, 200000))

    def available(self):
        return super().available() if 'real' in self.spec else self.spec.get('available', 1 << 40)


def dump_bytes(seed, size=5000):
    return b'PGDMP' + hashlib.sha256(seed.encode()).digest() * (size // 32) + b'END'


def tree(path):
    """Every object below a path with its content, to prove that nothing changed."""
    out = {}
    for d, dirs, files in os.walk(path):
        for n in dirs + files:
            p = os.path.join(d, n)
            st = os.lstat(p)
            content = open(p, 'rb').read() if stat.S_ISREG(st.st_mode) else os.readlink(p) if stat.S_ISLNK(st.st_mode) else None
            out[os.path.relpath(p, path)] = (stat.S_IFMT(st.st_mode), content)
    return out


def left_behind(folder, seconds=5):
    """Processes that work in this folder or name it in their command, whatever their parent is; those that end by themselves have some time."""
    deadline = time.monotonic() + seconds
    while True:
        found = {}
        for pid in filter(str.isdigit, os.listdir('/proc')):
            with contextlib.suppress(OSError):  # it ended, or belongs to another account
                with open(f'/proc/{pid}/cmdline', 'rb') as f:
                    text = f.read().replace(b'\0', b' ').decode('utf-8', 'replace')
                if int(pid) != os.getpid() and f'{folder}/' in f'{os.readlink(f"/proc/{pid}/cwd")}/ {text}/':
                    found[int(pid)] = text
        if not found or time.monotonic() > deadline:
            return found
        time.sleep(0.05)


def end_left_behind(folder):
    """The same, and they are ended: nothing of a test stays on the host."""
    found = left_behind(folder)
    for pid in found:
        with contextlib.suppress(ProcessLookupError):
            os.kill(pid, signal.SIGKILL)
    return found


class Case(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='afldb-archive-test-')
        self.managed = f'afldb-archive-test-{secrets.token_hex(6)}'
        self.root = f'{SHM}/{self.managed}'
        os.mkdir(self.root, 0o700)
        self.addCleanup(self.clean)
        for d in ('source', 'state', 'work', 'bin'):
            os.mkdir(f'{self.tmp}/{d}', 0o700)
        with open(f'{self.tmp}/bin/pg_restore', 'w', encoding='ascii') as f:
            f.write(STUB)
        os.chmod(f'{self.tmp}/bin/pg_restore', 0o755)
        with open(f'{self.tmp}/checks.json', 'w', encoding='ascii') as f:
            f.write('[{"name": "players", "sql": "SELECT count(*) FROM players", "min": 1}]')
        self.settings = {
            'database': 'afldb_prod', 'source_dir': f'{self.tmp}/source', 'state_dir': f'{self.tmp}/state', 'work_dir': f'{self.tmp}/work', 'pg_bindir': f'{self.tmp}/bin',
            'restore_checks': f'{self.tmp}/checks.json', 'encryption': 'none', 'export_reserve_gib': 0, 'keep_yearly': 0,
            'max_source_age_hours': 40, 'max_archive_age_hours': 40,  # yesterday's dump is still fresh
        }
        self.a = {'mount_point': SHM, 'managed_dir': self.managed, 'fstype': 'tmpfs', 'uuid': UUID, 'reserve_gib': 1, 'max_total_gib': 1}
        self.destinations = {'a': self.a}
        self.spec = {'uuids': {UUID: os.stat(SHM).st_dev}, 'work': [f'{self.tmp}/work']}
        self.clock = NOW
        patcher = mock.patch.object(tool, 'now', lambda: self.clock)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.assertNotEqual(os.stat(SHM).st_dev, os.stat(self.tmp).st_dev, 'the harness needs /dev/shm to be another device')
        os.mkdir(f'{SHM}/{self.managed}-neighbour')  # somebody else's files on the same filesystem
        with open(f'{SHM}/{self.managed}-neighbour/theirs.dump', 'wb') as f:
            f.write(b'not ours')
        self.go(0, '--destination', 'a', 'init')

    def clean(self):
        left = end_left_behind(self.tmp)
        neighbour = f'{SHM}/{self.managed}-neighbour'
        theirs = tree(neighbour)
        shutil.rmtree(neighbour)
        for p in (self.tmp, self.root, self.root + '-moved', self.root + '-movedx'):
            for d, _, _ in os.walk(p):
                os.chmod(d, 0o700)
            shutil.rmtree(p, ignore_errors=True)
        self.assertEqual(theirs, {'theirs.dump': (stat.S_IFREG, b'not ours')}, 'files of a neighbour were touched')
        self.assertEqual(left, {}, 'processes were left behind')

    # -- helpers
    def config(self):
        path = f'{self.tmp}/archive.conf'
        with open(path, 'w', encoding='ascii') as f:
            f.write('[archive]\n' + ''.join(f'{k} = {v}\n' for k, v in self.settings.items()))
            for name, d in self.destinations.items():
                f.write(f'[destination:{name}]\n' + ''.join(f'{k} = {v}\n' for k, v in d.items()))
        os.chmod(path, 0o644)
        return path

    def go(self, expected, *args):
        with open(f'{self.tmp}/output', 'w+', encoding='utf-8') as out:  # a file: the tool works in processes of its own
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
                code = tool.main(['--config', self.config(), '--wait', '0', *args], FakeProbe(self.spec))
            out.seek(0)
            self.output = out.read()
        self.assertEqual(code, expected, self.output)
        return self.output

    def launch(self, *args, hook=''):
        """The tool in a process of its own, with a hook that stops at a chosen point."""
        spec = {**self.spec, 'hook': hook, 'flag': f'{self.tmp}/flag', 'now': self.clock}
        with contextlib.suppress(FileNotFoundError):
            os.unlink(spec['flag'])
        p = subprocess.Popen([sys.executable, os.path.abspath(__file__), '--launch', json.dumps(spec), '--config', self.config(),
                              '--wait', '0', *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        self.addCleanup(lambda: (p.poll() is None and p.kill(), p.wait(), p.stdout.close()))
        if hook:
            deadline = time.monotonic() + 30
            while not os.path.exists(spec['flag']):
                self.assertIsNone(p.poll(), 'the launched run ended before its hook')
                self.assertLess(time.monotonic(), deadline)
                time.sleep(0.02)
        return p

    def source(self, stamp, data=None, sidecar=None, verified=True):
        name = f'afldb_prod-{stamp}.dump'
        data = dump_bytes(stamp) if data is None else data
        base = f'{self.tmp}/source/{name}'
        with open(base, 'wb') as f:
            f.write(data)
        with open(f'{base}.sha256', 'w', encoding='ascii') as f:
            f.write(sidecar or f'{hashlib.sha256(data).hexdigest()}  {name}\n')
        if verified:
            open(f'{self.tmp}/source/.verified-{name}', 'w', encoding='ascii').close()
        return name

    def drop_source(self, name):
        for n in (name, f'{name}.sha256', f'.verified-{name}'):
            os.unlink(f'{self.tmp}/source/{n}')

    def names(self, sub):
        return sorted(os.listdir(f'{self.root}/{sub}'))

    def pointer(self, name='latest-verified'):
        try:
            with open(f'{self.root}/{name}.json', encoding='ascii') as f:
                return json.load(f)['name']
        except FileNotFoundError:
            return None

    def state(self, name, where='dest-a/'):
        with open(f'{self.tmp}/state/{where}{name}.json', encoding='ascii') as f:
            return json.load(f)

    def assert_no_success(self, op='run'):
        self.assertFalse(os.path.exists(f'{self.tmp}/state/dest-a/ok-{op}.json'), 'a failed operation recorded a success')
        self.assertNotEqual(self.state(f'attempt-{op}')['result'], 'ok')

    def corrupt(self, path):
        with open(path, 'r+b') as f:
            f.seek(100)
            byte = f.read(1)
            f.seek(100)
            f.write(bytes([byte[0] ^ 1]))

    def prove(self, *names, kind='restore', checks=None, **extra):
        """What a successful restore check, or a decryption test by the owner, leaves on the destination. Real ones: pg_harness.py."""
        for name in names:
            stored = name if os.path.exists(f'{self.root}/receipts/{name}.json') else f'{name}.gpg'
            with open(f'{self.root}/receipts/{stored}.json', encoding='ascii') as f:
                receipt = json.load(f)
            with open(f'{self.root}/restores/{kind}-{name}.json', 'w', encoding='ascii') as f:
                json.dump({'format': f'afldb-archive-{kind}/1', 'name': name, 'source_sha256': receipt['source_sha256'],
                           'source_bytes': receipt['source_bytes'], 'checks': checks or {}, **extra}, f)

    def days(self, count, end=dt.date(2027, 1, 20)):
        return [f'{end - dt.timedelta(days=i):%Y%m%d}-022500' for i in range(count)]


class Normal(Case):
    def test_exit_codes(self):
        """[real] the numbers that the runbook, the units and the workstation know; only OK is 0"""
        expected = {'OK': 0, 'INTERNAL': 1, 'CONFIG': 2, 'ALARM_FAILED': 4, 'ABSENT': 11, 'WRONG_DISK': 12, 'READ_ONLY': 13, 'NO_SPACE': 14, 'DISK_IO': 15,
                    'OVER_LIMIT': 16, 'NO_ANSWER': 17, 'SOURCE_MISSING': 20, 'SOURCE_STALE': 21, 'SOURCE_INVALID': 22, 'ARCHIVE_DAMAGED': 30, 'UNEXPECTED': 31,
                    'HOLD': 32, 'NO_KEY': 40, 'RESTORE_FAILED': 50, 'LIMITED': 51, 'SHRUNK': 52, 'RUN_FAILED': 60, 'STALE_ARCHIVE': 61, 'STALE_VERIFY': 62,
                    'STALE_RESTORE': 63, 'STALE_DECRYPT': 64, 'UNUSUAL': 66, 'LOCKED': 75}
        self.assertEqual({n: getattr(tool, n) for n in expected}, expected)

    def test_run_copies_verifies_and_records(self):
        """[real] a dump is copied, its receipt matches the bytes, the pointer names it, the source is unchanged"""
        name = self.source(f'{TODAY}-022500')
        before = tree(f'{self.tmp}/source')
        self.go(0, 'run')
        with open(f'{self.root}/receipts/{name}.json', encoding='ascii') as f:
            receipt = json.load(f)
        with open(f'{self.root}/dumps/{name}', 'rb') as f:
            self.assertEqual(hashlib.sha256(f.read()).hexdigest(), receipt['stored_sha256'])
        self.assertEqual(self.pointer(), name)
        self.assertEqual(tree(f'{self.tmp}/source'), before)
        self.assertEqual(self.names('incoming'), [])
        self.assertEqual(self.state('ok-run')['newest'], name)

    def test_duplicate_run_changes_nothing(self):
        """[real] a second run copies nothing and rewrites no dump"""
        name = self.source(f'{TODAY}-022500')
        self.go(0, 'run')
        first = os.stat(f'{self.root}/dumps/{name}')
        self.go(0, 'run')
        again = os.stat(f'{self.root}/dumps/{name}')
        self.assertEqual((first.st_ino, first.st_mtime_ns), (again.st_ino, again.st_mtime_ns))
        self.assertEqual(self.state('ok-run')['copied'], [])

    def test_unverified_source_is_ignored(self):
        """[real] a dump the pull has not verified is not archived"""
        self.source(f'{TODAY}-022500', verified=False)
        self.go(tool.SOURCE_MISSING, 'run')
        self.assertEqual(self.names('dumps'), [])
        self.assert_no_success()

    def test_dry_run_writes_nothing(self):
        """[real] a dry run changes neither the disk nor the state"""
        name = self.source(f'{TODAY}-022500')
        disk = tree(self.root)
        self.assertIn(name, self.go(0, 'run', '--dry-run'))
        self.assertEqual(tree(self.root), disk)
        self.assertEqual(tree(f'{self.tmp}/state'), {'lock': (stat.S_IFREG, b''), 'dest-a': (stat.S_IFDIR, None)})

    def test_init_refuses_a_used_directory(self):
        """[real] init changes nothing when the managed directory is not empty"""
        before = tree(self.root)
        self.go(tool.UNEXPECTED, '--destination', 'a', 'init')
        self.assertEqual(tree(self.root), before)

    def test_root_is_refused(self):
        """[simulated] the program does not run as root"""
        with mock.patch.object(tool.os, 'geteuid', lambda: 0):
            self.assertIn('must not run as root', self.go(tool.CONFIG, 'run'))

    def test_dump_is_read_in_confinement(self):
        """[real] a program that reads a dump reaches neither the archive nor the source or the state, whatever it tries"""
        old = self.source('20270119-022500')
        self.go(0, 'run')
        attempts = [f'os.listdir({self.root!r})', f'open({self.root + "/dumps/" + old!r}, "rb")', f'os.unlink({self.root + "/dumps/" + old!r})',
                    f'os.truncate({self.root + "/dumps/" + old!r}, 0)', f'open({self.root + "/dumps/new"!r}, "w")',
                    f'os.rename({self.root + "/dumps/" + old!r}, {self.root + "/x"!r})', f'open({self.tmp + "/state/dest-a/HOLD"!r}, "w")',
                    f'os.listdir({self.tmp + "/source"!r})', f'open({self.tmp + "/work/x"!r}, "w")', 'os.listdir("/home")']
        lines = ''.join(f'try:\n    {a}\n    print("1; 0 1 TABLE DATA got through")\nexcept PermissionError: pass\n' for a in attempts)
        with open(f'{self.tmp}/bin/pg_restore', 'a', encoding='ascii') as f:
            f.write('import os, resource\n' + lines + 'if resource.getrlimit(resource.RLIMIT_CORE)[1] not in (0, 1): print("1; 0 1 TABLE DATA core")\n')
        before = tree(self.root)
        new = self.source(f'{TODAY}-022500')
        self.go(0, 'run')
        after = tree(self.root)
        self.assertEqual({k: after[k] for k in before if k != 'latest-verified.json'}, {k: v for k, v in before.items() if k != 'latest-verified.json'})
        with open(f'{self.root}/receipts/{new}.json', encoding='ascii') as f:
            self.assertEqual(json.load(f)['tables'], 1, 'an attempt got through')


class Limits(Case):
    """What stands between a dump and the resources of the host. The real exhaustion cases: limits_harness.py."""

    def setUp(self):
        super().setUp()
        self.name = self.source(f'{TODAY}-022500')

    def test_no_limits_no_reading(self):
        """[real] this host's own answers: an ordinary directory, a memory filesystem that is too large, no memory limit: refused"""
        fake = self.spec.pop('work')
        for op in ('run', 'restore-check'):
            self.assertIn('is not a filesystem in memory of its own', self.go(tool.CONFIG, op))
            self.assert_no_success(op)
        self.settings['work_dir'] = SHM
        with mock.patch.object(FakeProbe, 'space', tool.Probe.space):
            self.settings['max_work_mib'] = 64
            self.assertIn('it needs a limit of at most max_work_mib', self.go(tool.CONFIG, 'run'))
        self.settings.update(work_dir=f'{self.tmp}/work', max_work_mib=4096)
        self.spec['work'] = fake
        with mock.patch.object(tool.Probe, '_groups', staticmethod(lambda: [])), mock.patch.object(FakeProbe, 'limits', tool.Probe.limits):
            self.assertIn('it has None, None, None', self.go(tool.CONFIG, 'run'))
        self.assertEqual(self.names('dumps') + self.names('incoming'), [])
        self.go(0, 'run')

    def test_each_limit_is_required(self):
        """[simulated] one limit at a time is missing or too high, a bind mount, a disk: refused"""
        for spec in ({'limits': (None, 0, 100)}, {'limits': (7 << 30, 0, 100)}, {'limits': (1 << 30, None, 100)}, {'limits': (1 << 30, 1 << 20, 100)},
                     {'limits': (1 << 30, 0, None)}, {'space': (0, 0)}, {'space': (5 << 30, 0)}, {'limits': (1 << 30, 0, 101)}, {'files': (0, 0)}, {'files': (204801, 9)}):
            with self.subTest(spec), mock.patch.dict(self.spec, spec):
                self.go(tool.CONFIG, 'run')
        real = tool.Probe.mounts
        for change in ({'root': '/x'}, {'fstype': 'ext4'}):
            fake = {'dev': 0, 'root': '/', 'path': f'{self.tmp}/work', 'fstype': 'tmpfs', **change}
            with self.subTest(change), mock.patch.dict(self.spec, {'work': []}), mock.patch.object(tool.Probe, 'mounts', lambda p, fake=fake: [*real(p), fake]):
                self.go(tool.CONFIG, 'run')
        self.assertEqual(self.names('dumps'), [])

    def test_control_group_limits(self):
        """[real files] the smallest limit of a control group and those above it counts"""
        for path, files in (('a/b', {'memory.max': 'max', 'memory.swap.max': '0', 'pids.max': '50', 'memory.events': 'low 0\noom_kill 3\n', 'pids.events': 'max 4\n'}),
                            ('a', {'memory.max': '1000', 'pids.max': '70'}), ('', {})):
            os.makedirs(f'{self.tmp}/group/{path}', exist_ok=True)
            for file, text in files.items():
                with open(f'{self.tmp}/group/{path}/{file}', 'w', encoding='ascii') as f:
                    f.write(text + '\n')
        groups = [f'{self.tmp}/group/{p}' for p in ('a/b', 'a', '')]
        with mock.patch.object(tool.Probe, '_groups', staticmethod(lambda: groups)):
            self.assertEqual((tool.Probe().limits(), tool.Probe().out_of_memory(), tool.Probe().out_of_processes()), ((1000, 0, 50), 3, 4))

    def stub(self, body):
        with open(f'{self.tmp}/bin/pg_restore', 'w', encoding='ascii') as f:
            f.write('#!/usr/bin/python3 -IS\nimport os, sys, time\n' + body)

    def test_dump_expands_without_end(self):
        """[real] a small dump that becomes an endless amount of SQL, or of table of contents: stopped at the limit; a good newer one is copied"""
        self.settings['max_expanded_mib'] = 8
        block = 'b = b"x" * 65536\nwhile True: os.write(1, b)\n'
        for body, said in ((block, 'reading the whole dump: more than 8388608 bytes'),
                           ('if "--list" in sys.argv:\n    ' + block.replace('\n', '\n    '), 'pg_restore --list: more than')):
            self.stub(body)
            self.assertIn(said, self.go(tool.LIMITED, 'run'))
            self.assertEqual(self.names('dumps') + self.names('incoming'), [])
            self.assert_no_success()
        self.stub('if len(sys.stdin.buffer.read()) > 6000:\n    ' + block.replace('\n', '\n    ') + '\nprint("1; 0 1 TABLE DATA x")\n')
        self.source('20270119-022500', dump_bytes('x', 9000))
        self.go(tool.LIMITED, 'run')
        self.assertEqual(self.names('dumps'), [self.name])

    def test_dump_that_never_ends(self):
        """[real] reading takes for ever: stopped by the time limit for one dump"""
        self.stub('time.sleep(600)\n')
        real = tool.Workspace.begin

        def short(space):
            real(space)
            space.deadline -= 30 * 60 - 1
        with mock.patch.object(tool.Workspace, 'begin', short):
            self.assertIn('not finished within 30 minutes', self.go(tool.LIMITED, 'run'))
        self.assertEqual(self.names('dumps') + self.names('incoming'), [])

    def test_messages_are_bounded(self):
        """[real] a program that floods its error output with control characters: a short, printable message, and the archive's own code"""
        self.stub('for _ in range(400): os.write(2, b"\\x1b[2Jerror " + b"y" * 65536)\nsys.exit(1)\n')
        real = tool.plain

        def plain(text):
            self.assertLess(len(text), 70000, 'all of it was kept')
            return real(text)
        with mock.patch.object(tool, 'plain', plain):
            self.go(tool.SOURCE_INVALID, 'run')
        error = self.state('attempt-run')['error']
        self.assertLess(len(error), 1500)
        self.assertRegex(error, r'^[ -~]+$')

    def test_running_out(self):
        """[simulated] the workspace fills up, or the host has no memory left: stopped, and the result says which"""
        self.stub('time.sleep(600)\n')
        for spec, said in (({'space': (1 << 30, 1 << 30)}, 'bytes of the workspace were used'), ({'available': 1 << 30}, 'running out of memory')):
            with mock.patch.dict(self.spec, spec):
                self.assertIn(said, self.go(tool.LIMITED, 'run'))
        self.assertEqual(self.names('dumps') + self.names('incoming'), [])

    def test_no_restore_without_room(self):
        """[simulated] too little free memory on the host, or a dump too large for the workspace: nothing is started"""
        self.go(0, 'run')
        for spec, said in (({'available': 4 << 30}, 'too little free memory'), ({'space': (100 << 20, 0)}, 'the restore needs about')):
            with mock.patch.dict(self.spec, spec), mock.patch.object(tool, 'restore_and_query', side_effect=AssertionError('started')):
                self.assertIn(said, self.go(tool.LIMITED, 'restore-check'))
            self.assert_no_success('restore-check')
            self.assertIn(f'exit {tool.LIMITED}', self.go(tool.RUN_FAILED, 'status'))

    def test_failure_at_a_limit_is_not_a_bad_dump(self):
        """[simulated] the kernel ended a program or refused a process, or the program says that a limit stopped it: LIMITED; without that evidence: a bad dump"""
        for body, ended, code in (('os.kill(os.getpid(), 9)', 1, tool.LIMITED), ('os.kill(os.getpid(), 9)', 0, tool.SOURCE_INVALID),
                                  ('sys.exit("error: No space left on device")', 0, tool.LIMITED), ('sys.exit("error: bad block")', 0, tool.SOURCE_INVALID)):
            self.stub(body + '\n')
            for counter in ('out_of_memory', 'out_of_processes'):
                answers = iter([4])  # there were some before this program started
                with self.subTest(body, counter=counter), mock.patch.object(tool.Probe, counter, lambda _, a=answers, e=ended: next(a, 4 + e)):
                    self.go(code, 'run')

    def test_no_process_to_be_had(self):
        """[simulated] no room for one more process, or no memory for it: LIMITED wherever it happens; a program that is missing is not that"""
        def refuse(number, when):
            real = subprocess.Popen

            def popen(argv, *args, **kwargs):
                if when in argv[0]:
                    raise OSError(number, os.strerror(number))
                return real(argv, *args, **kwargs)
            return mock.patch.object(tool.subprocess, 'Popen', popen)
        for number, code in ((errno.EAGAIN, tool.LIMITED), (errno.ENOMEM, tool.LIMITED), (errno.ENOENT, tool.SOURCE_INVALID)):
            with self.subTest(number), refuse(number, 'pg_restore'):
                self.assertIn(os.strerror(number), self.go(code, 'run'))
        for text in ('could not fork new process for connection: Resource temporarily unavailable', 'sh: Cannot allocate memory'):
            self.stub(f'sys.exit("error: {text}")\n')
            self.go(tool.LIMITED, 'run')
        for number, code in ((errno.EAGAIN, tool.LIMITED), (errno.ENOMEM, tool.LIMITED), (errno.EPERM, tool.INTERNAL)):
            self.assertEqual(tool.as_archive_error(OSError(number, 'x')).code, code)

    def test_end_of_the_server_log(self):
        """[real files] only whole lines at the end of the log count: not the rest of a long one, which the dump may have written"""
        line = '2027-01-20 00:00:00.000 UTC [7] PANIC:  number %d'
        log = mock.Mock(server_log=f'{self.tmp}/server.log')
        for text, found in ((line % 1 + '\n\t' + line % 2 + '\n' + line % 3 + '\n', [1, 3]),
                            ('x' * 5000 + (line % 1 + '\n' + line % 2 + '\n').ljust(tool.LOG_READ - 1, 'y') + '\n', [2])):
            with open(log.server_log, 'w', encoding='ascii') as f:
                f.write(text)
            self.assertEqual(tool.Workspace.server_ended(log), [f'PANIC:  number {n}' for n in found])

    def test_full_workspace_without_the_watch(self):
        """[simulated] the watch missed it and the message does not name the reason: a FULL workspace is the reason, one in use up to 95 % is not"""
        gib, lost = 1 << 30, 'sys.exit("error: server closed the connection unexpectedly")'
        for body, spec, code in (
                (lost, {'space': (gib, gib - 4096)}, tool.LIMITED), (lost, {'files': (9000, 0)}, tool.LIMITED),
                (lost, {'space': (gib, gib * 95 // 100)}, tool.SOURCE_INVALID), (lost, {'files': (9000, 1)}, tool.SOURCE_INVALID),
                ('sys.exit("error: could not extend file: wrote only 4096 of 8192 bytes at block 7")', {}, tool.LIMITED),
                ('sys.exit("error: could not extend file\\nHINT:  Check free disk space.")', {}, tool.LIMITED),
                ('sys.exit("error: bad block")', {'space': (gib, gib * 89 // 100)}, tool.SOURCE_INVALID)):
            self.stub(body + '\n')
            with self.subTest(body=body, **spec), mock.patch.dict(self.spec, spec), mock.patch.object(tool.Workspace, 'check', lambda _: None):
                self.go(code, 'run')

    def test_time_is_for_each_dump(self):
        """[simulated clock] the first dump used all of its time: the next one has its own"""
        self.source('20270119-022500')
        real = tool.Archive.store

        def store(archive, *args):
            result = real(archive, *args)
            archive.space.deadline = 0
            return result
        with mock.patch.object(tool.Archive, 'store', store):
            self.go(0, 'run')
        self.assertEqual(len(self.names('dumps')), 2)

    def test_nothing_outlives_the_operation(self):
        """[real] programs that ignore SIGTERM, leave their group and lose their parent are gone when the operation ends, by itself or by force"""
        runaway = f"""import signal
if os.fork() == 0:
    os.setsid()
    signal.signal(signal.SIGTERM, signal.SIG_IGN)
    if os.fork() == 0:
        os.write(1, b'')
        for fd in (0, 1, 2): os.close(fd)
        for _ in range(6000): time.sleep(0.01)  # a minute: longer than the test, but it ends by itself when a mutant lets it live
    os._exit(0)
time.sleep(0.2)
"""
        def left():
            # the stub is the only program with this path in its command line
            found = subprocess.run(['pgrep', '-f', f'{self.tmp}/bin/pg_restore'], capture_output=True, text=True, check=False).stdout.split()
            return [p for p in found if os.path.exists(f'/proc/{p}')]
        # What the program ends after an operation that was killed would hide a gap here (pg_harness.py: test_operation_killed_while_a_dump_computes).
        orphans = mock.patch.object(tool, 'end_orphans', lambda _: None)
        orphans.start()
        self.addCleanup(orphans.stop)
        self.stub(runaway + 'print("1; 0 1 TABLE DATA x")\n')
        self.go(0, 'run')
        self.assertEqual(left(), [])
        self.source(f'{TODAY}-030000')
        self.stub(runaway + 'open("/dev/null"); time.sleep(600)\n')
        # The operation does not react to SIGTERM either, so it cannot clean up itself: it and all below it must be ended from outside.
        self.addCleanup(signal.signal, signal.SIGTERM, signal.signal(signal.SIGTERM, lambda *_: None))
        with mock.patch.multiple(tool, OPERATION_SECONDS=3, OPERATION_GRACE=0.2), \
                mock.patch.object(tool, 'as_archive_error', side_effect=lambda e, real=tool.as_archive_error: real(e)), \
                mock.patch.object(tool.signal, 'signal', lambda *_: None):
            self.go(tool.NO_ANSWER, 'run')
        self.assertEqual(left(), [])

    def test_left_behind_is_said(self):
        """[simulated] a process of a killed operation that does not end: the program says so and goes on"""
        with mock.patch.object(tool, 'descendants', lambda _: [1 << 30]), contextlib.redirect_stdout(io.StringIO()) as out:  # no such process
            tool.end_orphans({1 << 29}, 0.1)
        self.assertIn('1 process(es) of the operation do not end', out.getvalue())

    def test_leftovers(self):
        """[real] only a directory of this account with exactly the tool's own kind of name is removed from the workspace"""
        work = f'{self.tmp}/work'
        os.mkdir(f'{self.tmp}/elsewhere')
        with open(f'{self.tmp}/elsewhere/theirs', 'w', encoding='ascii') as f:
            f.write('x')
        for d in ('restore-20270119T050000Z-123', 'gpg-abcd_123', 'restore-x', 'gpg-abcd_1234', 'other'):
            os.mkdir(f'{work}/{d}')
        os.symlink(f'{self.tmp}/elsewhere', f'{work}/restore-20270119T050000Z-124')
        os.symlink(f'{self.tmp}/elsewhere', f'{work}/restore-20270119T050000Z-123/link')
        self.go(0, 'run')
        self.assertEqual(sorted(os.listdir(work)), ['gpg-abcd_1234', 'other', 'restore-20270119T050000Z-124', 'restore-x'])
        self.assertEqual(os.listdir(f'{self.tmp}/elsewhere'), ['theirs'])


class Shrunk(Case):
    """A source that lost data, or withholds it, still makes dumps that restore."""

    def check(self, code, stamp, *args, rows=None, **values):
        name = self.source(stamp, dump_bytes(stamp, values.pop('size', 5000)))
        self.go(0, 'run')
        with mock.patch.object(tool, 'restore_and_query', lambda *_: ({'tables': 100, 'players': 1000, **values}, rows or {})):
            self.go(code, 'restore-check', *args)
        return name

    def test_held_back(self):
        """[simulated restore] far fewer rows, tables or bytes than before: not proven, reported, and the history stays pinned"""
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0, max_source_age_hours=999)
        good = self.check(0, '20270110-022500')
        for day, less in ((11, {'players': 979}), (12, {'tables': 97}), (13, {'size': 3900})):
            name = self.check(tool.SHRUNK, f'202701{day}-022500', **less)
            self.assertIn(f'{name} holds less than earlier dumps (', self.output)
        self.assertEqual(self.pointer('latest-restore-verified'), good)
        self.assertIn(f'exit {tool.SHRUNK}', self.go(tool.RUN_FAILED, 'status'))
        self.assertIn(good, self.names('dumps'))
        better = self.check(0, '20270114-022500', players=981)
        self.go(0, 'run')
        self.assertEqual((self.names('dumps'), self.pointer('latest-restore-verified')), ([better], better))

    def test_every_table(self):
        """[simulated restore] each table counts by itself: one that is empty or missing, whatever its size, and any lost row of a small one"""
        self.settings['max_source_age_hours'] = 999
        before = {'public.big': 1000000, 'public.accounts': 1, 'public.overrides': 40, 'public.notes': 200, 'public.unused': 0}
        good = self.check(0, '20270110-022500', rows=before)
        steps = [({'public.accounts': 0}, 'table public.accounts is empty, before 1 rows'), ({'public.overrides': 39}, 'table public.overrides: 39 rows, before 40'),
                 ({'public.notes': 195}, 'table public.notes: 195 rows, before 200'), ({'public.big': 0}, 'table public.big is empty')]
        for day, (change, said) in enumerate(steps, 11):
            self.check(tool.SHRUNK, f'202701{day}-022500', rows={**before, **change})
            self.assertIn(said, self.output)
        less = dict(before)
        del less['public.accounts']
        self.check(tool.SHRUNK, '20270115-022500', rows=less)
        self.assertIn('table public.accounts is missing', self.output)
        self.settings['max_drop_percent'] = 99  # no percentage lets an empty table pass
        self.check(tool.SHRUNK, '20270115-032500', rows={**before, 'public.notes': 0})
        self.settings['max_drop_percent'] = 2
        self.assertEqual(self.pointer('latest-restore-verified'), good)
        self.assertEqual(len(self.names('restores')), 1)
        self.check(0, '20270116-022500', rows={**before, 'public.notes': 196, 'public.big': 1000001, 'public.new': 5})

    def test_empty_table_accepted(self):
        """[simulated restore] only the attended command for this dump lets a table be empty; from then on that is the measure"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500', rows={'public.a': 5, 'public.b': 7})
        name = self.check(tool.SHRUNK, '20270111-022500', rows={'public.a': 0, 'public.b': 7})
        self.check(tool.SHRUNK, '20270111-022500', '--name', name, rows={'public.a': 0, 'public.b': 7})
        self.check(0, '20270111-022500', '--name', name, '--accept-change', rows={'public.a': 0, 'public.b': 7})
        self.check(0, '20270112-022500', rows={'public.a': 0, 'public.b': 7})
        self.check(tool.SHRUNK, '20270113-022500', rows={'public.a': 0, 'public.b': 0})

    def accepted(self):
        with open(f'{self.root}/restores/{self.names("restores")[-1]}', encoding='ascii') as f:
            record = json.load(f)
        return record['change_accepted'], record['differences_accepted']

    def test_differences_are_shown_and_recorded(self):
        """[simulated restore] every difference is printed, before and while accepting, and the record keeps the list, also of what alone would pass"""
        self.settings['max_source_age_hours'] = 999
        before = {**{f'public.t{i:02}': 5 for i in range(20)}, 'public.big': 1000}
        self.check(0, '20270110-022500', rows=before)
        self.assertEqual(self.accepted(), (False, []))
        after = {**dict.fromkeys(before, 0), 'public.big': 990}
        expected = [*(f'table public.t{i:02} is empty, before 5 rows' for i in range(20)), 'players: 900, before 1000',
                    'table public.big: 990 rows, before 1000 (within the limit)']
        name = self.check(tool.SHRUNK, '20270111-022500', rows=after, players=900)
        for text in expected:
            self.assertIn(f'afldb-archive:   {text}\n', self.output)
        self.check(0, '20270111-022500', '--name', name, '--accept-change', rows=after, players=900)
        for text in ('22 difference(s), accepted by this command', *expected):
            self.assertIn(text, self.output)
        self.assertEqual(self.accepted(), (True, expected))

    def test_nothing_to_accept(self):
        """[simulated restore] the command for accepting, on a dump that would pass: an ordinary proof, and the measure stays"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500', rows={'public.a': 1000})
        name = self.source('20270111-022500')
        self.check(0, '20270111-022500', '--name', name, '--accept-change', rows={'public.a': 985})
        self.assertEqual(self.accepted(), (False, []))
        self.check(tool.SHRUNK, '20270112-022500', rows={'public.a': 975})

    def test_long_list_accepted(self):
        """[simulated restore] thousands of differences: all in the log, and the record stays short enough to be read again"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500', rows={f'public."t{i:05}{"x" * 80}"': 1 for i in range(4000)})
        name = self.source('20270111-022500', dump_bytes('20270111-022500', 5000))
        self.check(0, '20270111-022500', '--name', name, '--accept-change', rows={'public.x': 1})
        self.assertEqual(self.output.count(' is missing, before 1 rows'), 4000)
        accepted, kept = self.accepted()
        self.assertTrue(accepted)
        self.assertRegex(kept[-1], f'^and {4001 - len(kept)} more: see the log')
        self.assertLess(os.path.getsize(f'{self.root}/restores/{self.names("restores")[-1]}'), 1 << 20)
        self.check(0, '20270112-022500', rows={'public.x': 1})

    def test_many_tables_lost(self):
        """[simulated restore] a dump that names thousands of tables, or odd names: the message stays short and printable"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500', rows={f'public."t\n{i:04}"': 1 for i in range(3000)})
        self.check(tool.SHRUNK, '20270111-022500', rows={'public.x': 1})
        error = self.state('attempt-restore-check')['error']
        self.assertIn('; and 2988 more', error)
        self.assertIn('table public."t?0000" is missing', error)
        self.assertLess(len(error), 2000)
        self.assertRegex(error, r'^[ -~]+$')

    def test_row_counts_are_not_trusted(self):
        """[real] what a dump can put in the place of the row counts: refused, or small enough for a record"""
        self.assertEqual(tool.table_rows('{"public.a": 3}'), {'public.a': 3})
        for text in ('', '[]', '{"a": -1}', '{"a": "1"}', '{"a": null}', '{"a": true}', '{"a": 1.5}', '{"a": 1' + '0' * 30 + '}', '[' * 100000,
                     json.dumps({f'{i:060}': 1 for i in range(9000)})):
            with self.subTest(text[:20]), self.assertRaises(tool.ArchiveError) as caught:
                tool.table_rows(text)
            self.assertEqual(caught.exception.code, tool.RESTORE_FAILED)

    def test_older_dump_is_measured_by_older_ones(self):
        """[simulated restore] a dump from before the data grew is not compared with those that came after it"""
        self.settings['max_source_age_hours'] = 999
        old = self.source('20270110-022500')
        self.check(0, '20270112-022500', players=5000, rows={'public.a': 500, 'public.later': 1})
        self.check(0, '20270112-022500', '--name', old, players=1000, rows={'public.a': 100})

    def test_small_steps(self):
        """[simulated restore] two percent less every day passes once, not again and again"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500')
        self.check(0, '20270111-022500', players=985)
        self.check(tool.SHRUNK, '20270112-022500', players=970)

    def test_accepted(self):
        """[simulated restore] the owner accepts one smaller dump by name; it is the measure from then on"""
        self.settings['max_source_age_hours'] = 999
        self.check(0, '20270110-022500')
        name = self.check(tool.SHRUNK, '20270111-022500', players=500)
        self.go(tool.CONFIG, 'restore-check', '--accept-change')
        self.check(0, '20270111-022500', '--name', name, '--accept-change', players=500)
        self.check(0, '20270112-022500', players=500)
        self.check(tool.SHRUNK, '20270113-022500', players=480)

    def test_older_dump_by_hand(self):
        """[simulated restore] checking an older dump does not make the newest proof look recent, or the pointer go back"""
        self.settings['max_source_age_hours'] = 999
        old = self.check(0, '20270110-022500')
        new = self.check(0, '20270112-022500')
        self.check(0, '20270112-022500', '--name', old)
        self.assertEqual(self.pointer('latest-restore-verified'), new)
        self.assertEqual(self.state('ok-restore-check')['newest_epoch'], tool.stamp_epoch(new))


class WrongPlace(Case):
    def setUp(self):
        super().setUp()
        self.name = self.source(f'{TODAY}-022500')
        self.before = tree(self.root)

    def refused(self, code, *args):
        for op in args or ('run', 'verify', 'restore-check'):
            self.go(code, op)
            self.assert_no_success(op)
        self.assertEqual(tree(self.root), self.before, 'the refused disk was changed')

    def test_absent_disk_with_a_plain_directory(self):
        """[real] the mount point is an ordinary directory of the OS disk, even one that looks like the archive"""
        point = f'{self.tmp}/mnt'
        shutil.copytree(self.root, f'{point}/{self.managed}')
        self.a['mount_point'] = point
        os.chmod(point, 0o555)
        decoy = tree(point)
        self.refused(tool.ABSENT)
        self.assertEqual(tree(point), decoy, 'something was written below an unmounted mount point')

    def test_absent_disk_with_a_writable_mount_point(self):
        """[real] an unmounted mount point that this account can write to is reported as a fault of its own"""
        os.mkdir(f'{self.tmp}/mnt')
        self.a['mount_point'] = f'{self.tmp}/mnt'
        self.refused(tool.WRONG_DISK)
        self.assertEqual(os.listdir(f'{self.tmp}/mnt'), [])

    def test_mount_point_missing(self):
        """[real] the mount point does not exist, and is not created"""
        self.a['mount_point'] = f'{self.tmp}/none'
        self.refused(tool.ABSENT)
        self.assertFalse(os.path.exists(f'{self.tmp}/none'))

    def test_bind_of_a_directory_counts_as_absent(self):
        """[simulated] what systemd's ReadWritePaths= makes of an unmounted mount point"""
        self.spec['root'] = '/mnt/afldb-archive'
        with mock.patch.object(tool.os, 'access', lambda *_: False):  # root-owned, as the runbook leaves it
            self.refused(tool.ABSENT)

    def test_unknown_uuid(self):
        """[simulated] another filesystem is mounted"""
        self.spec['uuids'] = {UUID: 12345}
        self.refused(tool.WRONG_DISK)
        self.spec['uuids'] = {}
        self.refused(tool.WRONG_DISK)

    def test_wrong_marker(self):
        """[real] right UUID, but the marker is missing, damaged or names another disk"""
        path = f'{self.root}/{tool.MARKER}'
        with open(path, 'rb') as f:
            good = f.read()
        for content in (None, b'', b'[]', good.replace(b'"a"', b'"b"'), good.replace(b'1111', b'2222', 1)):
            os.unlink(path)
            if content is not None:
                with open(path, 'wb') as f:
                    f.write(content)
            self.before = tree(self.root)
            self.refused(tool.WRONG_DISK, 'run')
            if content is None:
                open(path, 'wb').close()

    def test_wrong_filesystem_type(self):
        """[real] the filesystem type differs"""
        self.a['fstype'] = 'ext4'
        self.refused(tool.WRONG_DISK)

    def test_same_device_as_the_source(self):
        """[real] the archive would be on the filesystem it protects"""
        moved = self.root + '-moved'
        shutil.copytree(f'{self.tmp}/source', moved)
        self.settings['source_dir'] = moved
        self.refused(tool.WRONG_DISK)

    def test_same_physical_disk(self):
        """[simulated] another mount, device and UUID, but the same physical disk as the system, the source or the workspace"""
        shm, other = str(os.stat(SHM).st_dev), str(os.stat(self.tmp).st_dev)
        for ours, theirs in ((['sdx'], ['sdx']), (['sda', 'sdb', 'sdc'], ['sdc'])):  # a partition; one member of a RAID
            self.spec['disks'] = {shm: ours, other: theirs}
            self.refused(tool.WRONG_DISK)
            self.assertIn('same physical disk', self.output)
        self.spec['disks'] = {shm: ['sda', 'sdb', 'sdc'], other: ['sdd']}
        self.go(0, 'run')

    def test_physical_disk_unknown(self):
        """[simulated] the kernel does not say which disk is underneath (network, pooled or memory filesystem): refused"""
        self.spec['disks'] = {str(os.stat(SHM).st_dev): []}
        self.refused(tool.WRONG_DISK)

    def test_member_of_an_array_unknown(self):
        """[simulated] one member of an array cannot be resolved: the disks under the array count as not known"""
        fake = f'{self.tmp}/sys'
        for path, text in (('dev/9:0/slaves/s1/x', ''), ('dev/9:0/slaves/s2/x', ''), ('class/s1/dev', '8:1'), ('class/s2/dev', '8:2'), ('dev/8:1/x', '')):
            os.makedirs(os.path.dirname(f'{fake}/{path}'), exist_ok=True)
            with open(f'{fake}/{path}', 'w', encoding='ascii') as f:
                f.write(text)

        def lead(path):
            return path.replace('/sys/dev/block', f'{fake}/dev').replace('/sys/class/block', f'{fake}/class')
        with mock.patch.object(tool.os.path, 'realpath', lead), \
                mock.patch.object(tool, 'open', lambda path, **k: open(lead(path), **k), create=True):
            self.assertEqual(tool.Probe().physical_disks(os.makedev(9, 0)), set())
            os.makedirs(f'{fake}/dev/8:2')
            self.assertEqual(tool.Probe().physical_disks(os.makedev(9, 0)), {'8:1', '8:2'})

    def test_managed_directory_of_others(self):
        """[real] a managed directory that others may enter, [simulated] or that belongs to another account"""
        for path in (self.root, f'{self.root}/dumps'):
            os.chmod(path, 0o750)
            self.refused(tool.WRONG_DISK, 'run')
            os.chmod(path, 0o700)
        real, dumps = os.fstat, os.stat(f'{self.root}/dumps').st_ino

        def foreign(fd):
            st = real(fd)
            return os.stat_result([*st[:4], st.st_uid + 1, *st[5:]], {'st_dev': st.st_dev}) if st.st_ino == dumps else st
        with mock.patch.object(tool.os, 'fstat', foreign):
            self.refused(tool.WRONG_DISK, 'run')
        self.go(0, 'run')

    def test_forbidden_path(self):
        """[real] a configured path is on the archive device; a forbidden path that is missing is a refusal too"""
        self.settings['forbid_devices_of'] = self.root
        self.refused(tool.WRONG_DISK)
        self.settings['forbid_devices_of'] = '/none/such'
        self.refused(tool.CONFIG)

    def test_managed_directory_is_a_symlink(self):
        """[real] the managed directory, or one inside it, leads elsewhere"""
        outside = f'{self.tmp}/outside'
        os.mkdir(outside, 0o700)
        os.rmdir(f'{self.root}/incoming')
        os.symlink(outside, f'{self.root}/incoming')
        self.before = tree(self.root)
        self.refused(tool.WRONG_DISK, 'run')
        os.unlink(f'{self.root}/incoming')
        os.mkdir(f'{self.root}/incoming', 0o700)
        os.rename(self.root, self.root + '-moved')
        os.symlink(self.root + '-moved', self.root)
        self.go(tool.WRONG_DISK, 'run')
        os.unlink(self.root)
        os.rename(self.root + '-moved', self.root)
        self.assertEqual(os.listdir(outside), [])

    def test_managed_directory_renamed(self):
        """[real] somebody renames or removes the managed directory: refused, and never created again"""
        os.rename(self.root, self.root + '-moved')
        for op in ('run', 'verify', 'restore-check'):
            self.go(tool.WRONG_DISK, op)
        self.assertFalse(os.path.exists(self.root))
        self.go(tool.WRONG_DISK, 'status')
        os.rename(self.root + '-moved', self.root)

    def test_read_only(self):
        """[simulated] the disk is mounted read-only (real: container_harness.py)"""
        flags = os.statvfs(SHM)
        with mock.patch.object(tool.os, 'fstatvfs', lambda fd: mock.Mock(f_flag=flags.f_flag | os.ST_RDONLY)):
            self.refused(tool.READ_ONLY)

    def test_only_the_managed_directory_is_writable(self):
        """[simulated] what ProtectSystem=strict with ReadWritePaths= makes of the mount: that is enough"""
        real, top = os.fstatvfs, os.stat(SHM).st_ino

        def sandbox(fd):
            v = real(fd)
            inside = os.fstat(fd).st_ino != top
            return mock.Mock(f_flag=v.f_flag if inside else v.f_flag | os.ST_RDONLY, f_bavail=v.f_bavail, f_frsize=v.f_frsize)
        with mock.patch.object(tool.os, 'fstatvfs', sandbox):
            self.go(0, 'run')


class Space(Case):
    def test_reserve(self):
        """[real] free space of the filesystem against a reserve it cannot meet"""
        self.source(f'{TODAY}-022500')
        self.a['reserve_gib'] = 900000
        self.go(tool.NO_SPACE, 'run')
        self.assertEqual(self.names('dumps') + self.names('incoming'), [])
        self.assert_no_success()

    def test_reserve_never_deletes_history(self):
        """[real] too little space although old dumps are due for deletion: refused, and every old dump stays"""
        old = [self.source(s) for s in ('20270117-022500', '20270118-022500', '20270119-022500')]
        self.go(0, 'run')
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        self.source(f'{TODAY}-022500')
        self.a['reserve_gib'] = 900000
        self.go(tool.NO_SPACE, 'run')
        self.assertEqual(self.names('dumps'), old)
        self.a['reserve_gib'] = 1
        self.go(0, 'run')
        self.prove(self.names('dumps')[-1])
        self.go(0, 'run')
        self.assertEqual(len(self.names('dumps')), 1)

    def test_warnings(self):
        """[real] status warns when a dump is more than twice the one before it, and at 80 % of the cap"""
        self.source('20270119-022500')
        self.source(f'{TODAY}-022500', dump_bytes('x', 11000))
        self.go(0, 'run')
        self.assertIn(f'PROBLEM {tool.UNUSUAL} a: the newest dump has', self.go(tool.STALE_VERIFY, 'status'))
        self.assertNotIn('over 80 %', self.output)
        with open(f'{self.root}/quarantine/x', 'wb') as f:
            f.truncate(9 << 27)  # more than the cap of 1 GiB would be an error of its own
            f.truncate(7 << 27)
        self.assertIn('over 80 %', self.go(tool.STALE_VERIFY, 'status'))

    def test_write_fails_part_way(self):
        """[real] the kernel refuses a write in the middle of a copy (file size limit; full disk: container_harness.py)"""
        self.source(f'{TODAY}-022500', dump_bytes('x', 3 << 20))
        old = resource.getrlimit(resource.RLIMIT_FSIZE)
        handler = signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
        resource.setrlimit(resource.RLIMIT_FSIZE, (1 << 20, old[1]))
        try:
            self.go(tool.NO_SPACE, 'run')
        finally:
            resource.setrlimit(resource.RLIMIT_FSIZE, old)
            signal.signal(signal.SIGXFSZ, handler)
        self.assertEqual(self.names('dumps') + self.names('incoming') + self.names('receipts'), [])
        self.assertIsNone(self.pointer())
        self.assert_no_success()


    def test_own_limit(self):
        """[real] what the tool stores, quarantine included, may not exceed its cap: nothing written, nothing deleted, alarm"""
        old = self.source('20270119-022500')
        self.go(0, 'run')
        with open(f'{self.root}/quarantine/{old}.x', 'wb') as f:
            f.truncate((1 << 30) - 8000)  # sparse: the size counts
        self.source(f'{TODAY}-022500')
        before = self.names('dumps')
        self.go(tool.OVER_LIMIT, 'run')
        self.assertEqual(self.names('dumps'), before)
        self.assertEqual(self.pointer(), old)
        with open(f'{self.root}/quarantine/{old}.x', 'ab') as f:
            f.truncate(1 << 30)
        self.go(tool.OVER_LIMIT, 'status')

    def test_dump_grew_too_much(self):
        """[real] a dump over the limit for one dump is not copied and alarms; a good newer dump still is"""
        old = self.source('20270119-022500')
        self.go(0, 'run')
        self.settings['max_dump_mib'] = 1
        big = self.source(f'{TODAY}-022500', dump_bytes('x', 2 << 20))
        self.assertIn(f'{big} has', self.go(tool.OVER_LIMIT, 'run'))
        self.assertEqual((self.names('dumps'), self.names('incoming'), self.pointer()), ([old], [], old))
        self.go(tool.RUN_FAILED, 'status')
        self.clock += 86400
        new = self.source('20270121-022500')
        self.go(tool.OVER_LIMIT, 'run')
        self.assertEqual((self.names('dumps'), self.pointer()), ([old, new], new))

    def test_source_grows_during_the_copy(self):
        """[simulated] a source that never ends cannot write more than its size at the start"""
        self.source(f'{TODAY}-022500')
        real, here, log = tool.os.read, os.getpid(), f'{self.tmp}/written'

        def endless(fd, n):
            data = real(fd, n)
            if data or os.getpid() == here:
                return data
            with open(log, 'a+', encoding='ascii') as f:
                f.write('x')
                return b'x' * 1000 if f.tell() < 99 else b''
        with mock.patch.object(tool.os, 'read', endless):
            self.go(tool.NO_SPACE, 'run')
        self.assertEqual(os.path.getsize(log), 1)
        self.assertEqual(self.names('dumps') + self.names('incoming'), [])


class BadSource(Case):
    def setUp(self):
        super().setUp()
        self.good = self.source('20270119-022500')
        self.go(0, 'run')
        os.unlink(f'{self.tmp}/state/dest-a/ok-run.json')

    def rejected(self, code=None):
        self.go(code or tool.SOURCE_INVALID, 'run')
        self.assertEqual(self.pointer(), self.good, 'an invalid backup became the latest verified one')
        self.assertEqual(self.names('dumps'), [self.good])
        self.assertEqual(self.names('incoming'), [])
        self.assert_no_success()

    def test_corrupted(self):
        """[real] one bit of the source differs from its checksum"""
        name = self.source(f'{TODAY}-022500')
        self.corrupt(f'{self.tmp}/source/{name}')
        self.rejected()

    def test_truncated(self):
        """[real] the source is shorter than when it was hashed"""
        name = self.source(f'{TODAY}-022500')
        os.truncate(f'{self.tmp}/source/{name}', 2000)
        self.rejected()

    def test_truncated_with_matching_checksum(self):
        """[real] the dump was already incomplete when it was hashed (stub pg_restore; real: pg_harness.py)"""
        self.source(f'{TODAY}-022500', dump_bytes('x')[:3000])
        self.rejected()

    def test_bad_sidecar(self):
        """[real] wrong checksum, another file's name, garbage, none"""
        name = f'afldb_prod-{TODAY}-022500.dump'
        for sidecar in ('0' * 64 + f'  {name}\n', hashlib.sha256(dump_bytes(f'{TODAY}-022500')).hexdigest() + '  other.dump\n', 'x\n'):
            self.source(f'{TODAY}-022500', sidecar=sidecar)
            self.rejected()
        os.unlink(f'{self.tmp}/source/{name}.sha256')
        self.rejected()

    def test_symlink(self):
        """[real] the source dump is a symbolic link"""
        name = self.source(f'{TODAY}-022500')
        os.rename(f'{self.tmp}/source/{name}', f'{self.tmp}/elsewhere')
        os.symlink(f'{self.tmp}/elsewhere', f'{self.tmp}/source/{name}')
        self.rejected()

    def test_future_and_impossible_times(self):
        """[real] names that would win every retention contest: the future, and an hour that daylight saving skips"""
        for stamp in ('20270121-022500', '20261004-023000', '20270231-010000'):
            name = self.source(stamp)
            self.rejected()
            self.drop_source(name)

    def test_changed_after_archiving(self):
        """[real] a dump of the same name now has other bytes: the archived one stays"""
        before = tree(f'{self.root}/dumps')
        self.source('20270119-022500', dump_bytes('changed'))
        self.rejected()
        self.assertEqual(tree(f'{self.root}/dumps'), before)

    def test_backdated_dumps_do_not_displace(self):
        """[real] later dumps of days already archived are ignored; a day that is missing is filled in; a newer dump is taken"""
        self.source(f'{TODAY}-022500')
        self.go(0, 'run')
        before = self.names('dumps')
        for stamp in ('20270119-235959', '20270118-022500', f'{TODAY}-120000'):
            self.source(stamp)
        self.assertIn('20270119-235959', self.go(0, 'run'))
        self.assertEqual(before, [self.good, f'afldb_prod-{TODAY}-022500.dump'])
        self.prove(f'afldb_prod-{TODAY}-120000.dump')
        self.go(0, 'run')
        # today's earlier dump is no longer the last of its day, which is retention as designed
        self.assertEqual(self.names('dumps'), ['afldb_prod-20270118-022500.dump', self.good, f'afldb_prod-{TODAY}-120000.dump'])

    def test_stale(self):
        """[simulated] the clock moves on and the source brings nothing new"""
        self.clock += 86400
        self.rejected(tool.SOURCE_STALE)

    def test_missing_directory(self):
        """[real] the source directory is gone"""
        shutil.rmtree(f'{self.tmp}/source')
        self.go(tool.CONFIG, 'run')
        self.assert_no_success()


class Interrupted(Case):
    def setUp(self):
        super().setUp()
        self.old = self.source('20270119-022500')
        self.go(0, 'run')
        self.name = self.source(f'{TODAY}-022500')

    def recovered(self):
        self.go(0, 'run')
        self.assertEqual(self.names('dumps'), [self.old, self.name])
        self.assertEqual(self.names('incoming'), [])
        self.assertEqual(self.pointer(), self.name)
        self.go(0, 'verify')

    def kill(self, hook, number=signal.SIGKILL):
        p = self.launch('run', hook=hook)
        p.send_signal(number)
        p.communicate(timeout=30)  # until the process that did the work has ended too
        self.assertNotEqual(p.returncode, 0)
        self.assertEqual(self.pointer(), self.old)

    def test_killed_during_the_copy(self):
        """[real] SIGKILL with half a file written, as at a power cut or host restart; the next run recovers"""
        self.kill('copy')
        self.assertEqual(len(self.names('incoming')), 1)
        self.assertIn('was interrupted', self.go(tool.RUN_FAILED, 'status'))
        self.recovered()

    def test_killed_before_the_receipt(self):
        """[real] SIGKILL after the rename: a dump without a receipt is no backup and is set aside"""
        self.kill('receipt')
        self.assertIn(self.name, self.names('dumps'))
        self.assertNotIn(f'{self.name}.json', self.names('receipts'))
        self.recovered()
        self.assertEqual(len(self.names('quarantine')), 1)

    def test_killed_during_a_deletion(self):
        """[real] SIGKILL between the two halves of a retention deletion, on either side"""
        self.go(0, 'run')
        self.prove(self.name)
        for hook in ('delete-before', 'delete-after'):
            with self.subTest(hook):
                self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
                p = self.launch('run', hook=hook)
                p.kill()
                p.communicate(timeout=30)
                self.assertTrue([n for n in self.names('receipts') if n.endswith('.deleting')])
                self.settings.update(keep_daily=30)
                self.go(0, 'run')
                self.assertEqual([n for n in self.names('receipts') if n.endswith('.deleting')], [])
                self.assertEqual(self.names('dumps'), [self.old, self.name])
                self.go(0, 'verify')

    def test_stopped_by_systemd(self):
        """[real] SIGTERM: recorded as failed, temporary file removed"""
        self.kill('copy', signal.SIGTERM)
        self.assertEqual(self.names('incoming'), [])
        self.assertEqual(self.state('attempt-run')['result'], 'failed')
        self.recovered()

    def test_concurrent_runs(self):
        """[real] a second operation while one holds the lock has its own exit code and touches nothing"""
        p = self.launch('run', hook='copy')
        before = tree(self.root)
        for op in ('run', 'verify', 'restore-check'):
            self.go(tool.LOCKED, op)
        self.assertEqual(tree(self.root), before)
        self.assertEqual(self.state('attempt-run')['result'], 'running')
        with mock.patch.object(tool.Archive, 'contents', side_effect=AssertionError('status looked at files that a run is moving')):
            self.assertNotIn('interrupted', self.go(tool.STALE_VERIFY, 'status'))
        p.kill()
        p.communicate(timeout=30)
        self.recovered()

    def test_disk_replaced_during_the_copy(self):
        """[real] the path under the mount point leads elsewhere mid-run; nothing is written to the new place"""
        real, calls = tool.write_all, []

        def swap(fd, data):
            real(fd, data)
            if data[:5] == b'PGDMP' and not calls:
                calls.append(1)
                os.rename(self.root, self.root + '-moved')
                shutil.copytree(self.root + '-moved', self.root)
                shutil.copytree(self.root, f'{self.tmp}/substitute')

        with mock.patch.object(tool, 'write_all', swap):
            self.go(tool.DISK_IO, 'run')
        self.assertEqual(tree(self.root), tree(f'{self.tmp}/substitute'), 'the run wrote through the path instead of the open directory')
        self.assertEqual(self.pointer(), self.old)
        self.assertEqual(self.state('attempt-run')['result'], 'failed')
        self.assertEqual(os.listdir(f'{self.root}-moved/dumps'), [self.old], 'the dump was moved into place on a disk that had gone')

    def replaced(self, function):
        """After the first call of an Archive method another directory is under the path; what was there is at -moved."""
        real = getattr(tool.Archive, function)

        def swap(*args):
            result = real(*args)
            if not os.path.exists(self.root + '-moved'):
                os.rename(self.root, self.root + '-moved')
                shutil.copytree(self.root + '-moved', self.root)
            return result
        return mock.patch.object(tool.Archive, function, swap)

    def test_disk_replaced_before_a_deletion(self):
        """[real] the path leads elsewhere just before retention deletes: nothing is deleted"""
        self.go(0, 'run')
        self.prove(self.name)
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        with self.replaced('protected'):
            self.go(tool.DISK_IO, 'run')
        self.assertEqual(sorted(os.listdir(f'{self.root}-moved/dumps')), [self.old, self.name])

    def test_disk_replaced_during_a_verify(self):
        """[real] the path leads elsewhere while the dumps are read: not a success"""
        with self.replaced('intact'):
            self.go(tool.DISK_IO, 'verify')
        self.assert_no_success('verify')

    def test_disk_returns_errors(self):
        """[simulated] the device disappears: every write returns EIO"""
        def fail(fd, data):
            if data[:5] == b'PGDMP':
                raise OSError(errno.EIO, 'Input/output error')
            real(fd, data)
        real = tool.write_all
        with mock.patch.object(tool, 'write_all', fail):
            self.go(tool.DISK_IO, 'run')
        self.assertEqual(self.pointer(), self.old)
        self.recovered()

    def test_disk_stores_other_bytes(self):
        """[simulated] a write that reports success but stores something else is caught by reading back"""
        def lie(fd, data):
            real(fd, b'PGDMX' + bytes(data[5:]) if data[:5] == b'PGDMP' else data)
        real = tool.write_all
        with mock.patch.object(tool, 'write_all', lie):
            self.go(tool.DISK_IO, 'run')
        self.assertNotIn(self.name, self.names('dumps'))
        self.assertEqual(self.pointer(), self.old)

    def test_result_cannot_be_recorded(self):
        """[simulated] the state write fails: the run is not a success"""
        real = tool.Archive.put

        def fail(archive, name, record):
            if name == 'ok-run':
                raise OSError(errno.ENOSPC, 'No space left on device')
            real(archive, name, record)
        os.unlink(f'{self.tmp}/state/dest-a/ok-run.json')
        with mock.patch.object(tool.Archive, 'put', fail):
            self.go(tool.NO_SPACE, 'run')
        self.assert_no_success()

    def test_system_disk_full(self):
        """[simulated] no state file can be written: no copy and no half-written receipt, and the alarm still has the whole list"""
        command, sink = f'{self.tmp}/alarm', f'{self.tmp}/sink'
        with open(command, 'w', encoding='ascii') as f:
            f.write(f'#!/bin/sh\ncat > {sink}\n')
        os.chmod(command, 0o755)
        real, before = tool.write_json, tree(self.root)

        def full(dirfd, name, record, tag, mode=0o600):
            if tag == 'state':
                raise OSError(errno.ENOSPC, 'No space left on device')
            real(dirfd, name, record, tag, mode)
        with mock.patch.object(tool, 'write_json', full):
            self.go(tool.NO_SPACE, 'run')
            self.assertEqual(tree(self.root), before)
            self.go(tool.STALE_VERIFY, 'status', '--alarm', command)
        with open(sink, encoding='ascii') as f:
            text = f.read()
        self.assertIn('a: no successful verify is recorded', text)
        self.assertIn('status.json was not written', text)
        self.recovered()


class Damage(Case):
    def setUp(self):
        super().setUp()
        self.old, self.new = self.source('20270119-022500'), self.source(f'{TODAY}-022500')
        self.go(0, 'run')

    def test_verify_finds_a_changed_dump(self):
        """[real] a flipped bit on the disk: quarantined, and the pointer returns to the last good dump"""
        self.corrupt(f'{self.root}/dumps/{self.new}')
        self.go(tool.ARCHIVE_DAMAGED, 'verify')
        self.assertEqual(self.pointer(), self.old)
        self.assertEqual(self.names('dumps'), [self.old])
        self.assertEqual(len(self.names('quarantine')), 2)
        self.assert_no_success('verify')
        self.go(0, 'run')
        self.assertEqual(self.pointer(), self.new)
        self.go(0, 'verify')

    def test_run_finds_a_changed_newest_dump(self):
        """[real] the nightly run re-reads the newest dump as well"""
        self.corrupt(f'{self.root}/dumps/{self.new}')
        self.go(tool.ARCHIVE_DAMAGED, 'run')
        self.assertEqual(self.pointer(), self.old)

    def test_truncated_or_missing_dump(self):
        """[real] shorter than its receipt, or gone"""
        with open(f'{self.root}/dumps/{self.old}', 'rb') as f:
            content = f.read()
        os.truncate(f'{self.root}/dumps/{self.old}', 100)  # not the newest: the nightly run notices its size without reading it
        self.assertIn(self.old, self.go(tool.ARCHIVE_DAMAGED, 'run'))
        with open(f'{self.root}/dumps/{self.old}', 'wb') as f:
            f.write(content)
        os.truncate(f'{self.root}/dumps/{self.new}', 100)
        self.go(tool.ARCHIVE_DAMAGED, 'run')
        self.assertEqual(self.pointer(), self.old)
        os.unlink(f'{self.root}/dumps/{self.old}')
        self.go(tool.ARCHIVE_DAMAGED, 'verify')
        self.assertIsNone(self.pointer())
        self.go(0, 'run')

    def test_missing_receipt(self):
        """[real] a dump without its receipt does not count: reported, set aside and copied again"""
        os.unlink(f'{self.root}/receipts/{self.new}.json')
        self.assertIn('has disappeared', self.go(tool.ARCHIVE_DAMAGED, 'run'))
        self.go(0, 'run')
        self.assertEqual(len(self.names('quarantine')), 1)
        self.assertEqual(self.names('receipts'), [f'{self.old}.json', f'{self.new}.json'])

    def test_dump_and_receipt_disappear(self):
        """[real] a dump is gone together with its receipt: nothing on the disk shows it, the record on this host does"""
        for op in ('verify', 'run'):
            os.unlink(f'{self.root}/dumps/{self.old}')
            os.unlink(f'{self.root}/receipts/{self.old}.json')
            self.assertIn(f'{self.old}: it was archived and has disappeared', self.go(tool.ARCHIVE_DAMAGED, 'status'))
            self.assertIn(f'{self.old}: it was archived and has disappeared', self.go(tool.ARCHIVE_DAMAGED, op))
            self.go(0, 'run')  # copied again; without a source it would stay away
            self.assertEqual(self.names('dumps'), [self.old, self.new])

    def test_damaged_receipt(self):
        """[real] a receipt that cannot be read, or that belongs to another dump"""
        path = f'{self.root}/receipts/{self.new}.json'
        for content in ('{', '{}', open(f'{self.root}/receipts/{self.old}.json', encoding='ascii').read()):
            with open(path, 'w', encoding='ascii') as f:
                f.write(content)
            self.go(tool.ARCHIVE_DAMAGED, 'run')
            self.assertEqual(self.pointer(), self.old)

    def test_all_damaged(self):
        """[real] no intact dump left: no pointer, no success"""
        for name in (self.old, self.new):
            self.corrupt(f'{self.root}/dumps/{name}')
        self.go(tool.ARCHIVE_DAMAGED, 'verify')
        self.assertIsNone(self.pointer())
        self.go(tool.ARCHIVE_DAMAGED, 'verify')


class Retention(Case):
    def archive_days(self, stamps):
        self.settings['max_delete_per_run'] = 999
        for s in stamps:
            self.source(s)

    def test_daily_weekly_monthly(self):
        """[real] 2000 daily dumps: exactly 30 days, 12 weeks, 12 months and 5 years, a dump that is several of these counted once"""
        stamps = self.days(2000)
        keep = tool.retained(mock.Mock(keep_daily=30, keep_weekly=12, keep_monthly=12, keep_yearly=5), {f'afldb_prod-{s}.dump' for s in stamps})
        dates = {dt.datetime.strptime(n[11:19], '%Y%m%d').date() for n in keep}
        newest = dt.date(2027, 1, 20)
        daily = {newest - dt.timedelta(days=i) for i in range(30)}
        weekly = {newest} | {dt.date(2027, 1, 17) - dt.timedelta(weeks=i) for i in range(11)}
        monthly = {newest, dt.date(2026, 12, 31)} | {dt.date(2026, m, 1) - dt.timedelta(days=1) for m in range(3, 13)}
        yearly = {newest} | {dt.date(y, 12, 31) for y in range(2023, 2027)}
        self.assertEqual(dates, daily | weekly | monthly | yearly)
        self.assertEqual(len(dates), 50)

    def test_deletes_only_what_is_due(self):
        """[real] files are deleted together with their receipts; quarantine, restores and the source are untouched"""
        self.settings.update(keep_daily=3, keep_weekly=0, keep_monthly=0)
        for s in self.days(3, dt.date(2027, 1, 19)):
            self.source(s)
        self.go(0, 'run')
        for sub in ('quarantine', 'restores'):
            with open(f'{self.root}/{sub}/keep-me', 'w', encoding='ascii') as f:
                f.write('x')
        new = self.source(f'{TODAY}-022500')
        source = tree(f'{self.tmp}/source')
        self.go(0, 'run')
        self.assertEqual(len(self.names('dumps')), 4, 'something was deleted before any dump was restored')
        self.prove(*self.names('dumps'))
        before = self.names('restores')
        self.go(0, 'run')
        self.assertEqual(self.names('dumps'), [f'afldb_prod-202701{d}-022500.dump' for d in (18, 19)] + [new])
        self.assertEqual(self.names('receipts'), [n + '.json' for n in self.names('dumps')])
        self.assertEqual((self.names('quarantine'), self.names('restores')), (['keep-me'], before))
        self.assertEqual(tree(f'{self.tmp}/source'), source)

    def test_last_known_good_survives(self):
        """[real] the restore-verified dump is kept although no rule keeps it; damaged and incomplete dumps do not count"""
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        old = self.source('20270118-022500')
        self.clock -= 2 * 86400
        self.go(0, 'run')
        with open(f'{self.root}/latest-restore-verified.json', 'w', encoding='ascii') as f:
            json.dump({'name': old}, f)
        self.clock += 2 * 86400
        self.source('20270119-022500')
        new = self.source(f'{TODAY}-022500')
        self.go(0, 'run')
        self.prove(new)
        self.go(0, 'run')
        self.assertEqual(self.names('dumps'), [old, new])

    def test_unproven_dumps_displace_nothing_proven(self):
        """[simulated clock, real files] forty newer dumps that were never restored: every proven dump is still there; proven ones do replace them"""
        self.settings.update(keep_daily=3, keep_weekly=0, keep_monthly=0)
        restored, decrypted = self.source('20270118-022500'), self.source('20270119-022500')
        self.go(0, 'run')
        self.prove(restored)
        self.prove(decrypted, kind='decrypt')
        for day in range(40):
            self.clock += 86400
            self.source(f'{dt.date(2027, 1, 20) + dt.timedelta(days=day):%Y%m%d}-022500')
            self.go(0, 'run')
        self.assertEqual(self.names('dumps')[:2], [restored, decrypted])
        self.assertEqual(len(self.names('dumps')), 5)
        self.prove(*self.names('dumps')[-3:], source_sha256='0' * 64)  # proofs of other bytes, and half a record
        with open(f'{self.root}/restores/x.json', 'w', encoding='ascii') as f:
            f.write('{')
        self.go(0, 'run')
        self.assertIn(restored, self.names('dumps'))
        self.prove(*self.names('dumps')[-3:])
        self.go(0, 'run')
        self.assertEqual(self.names('dumps')[0], decrypted, 'only decrypted dumps displace a decrypted one')
        self.assertEqual(len(self.names('dumps')), 4)

    def test_no_deletion_after_a_problem(self):
        """[real] a new dump is bad: retention does not run, although old dumps are due"""
        old, good = self.source('20270118-022500'), self.source('20270119-022500')
        self.go(0, 'run')
        self.prove(good)
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        self.source(f'{TODAY}-022500', sidecar='0' * 64 + f'  afldb_prod-{TODAY}-022500.dump\n')
        self.go(tool.SOURCE_INVALID, 'run')
        self.assertIn(old, self.names('dumps'))
        self.assertNotIn(f'afldb_prod-{TODAY}-022500.dump', self.names('dumps'))
        self.drop_source(f'afldb_prod-{TODAY}-022500.dump')
        self.go(0, 'run')
        self.assertEqual(self.names('dumps'), [good])

    def test_flood_sets_a_hold(self):
        """[real] more deletions than allowed: nothing is deleted until an operator removes the hold"""
        for s in self.days(6):
            self.source(s)
        self.go(0, 'run')
        self.prove(self.names('dumps')[-1])
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0, max_delete_per_run=3)
        self.go(tool.HOLD, 'run')
        self.go(tool.HOLD, 'run')
        self.assertEqual(len(self.names('dumps')), 6)
        self.go(tool.HOLD, 'status')
        os.unlink(f'{self.tmp}/state/dest-a/HOLD')
        self.settings['max_delete_per_run'] = 5
        self.go(0, 'run')
        self.assertEqual(len(self.names('dumps')), 1)

    def test_returning_disk_may_catch_up(self):
        """[simulated] a disk that was away for ten days may delete ten more"""
        for s in self.days(6):
            self.source(s)
        self.go(0, 'run')
        self.prove(self.names('dumps')[-1])
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0, max_delete_per_run=1, max_source_age_hours=999)
        self.clock += 10 * 86400
        self.go(0, 'run')
        self.assertEqual(len(self.names('dumps')), 1)

    def test_hold_at_the_source(self):
        """[real] the pull's own flood hold stops this retention as well, but not the copy"""
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        self.source('20270119-022500')
        self.clock -= 86400
        self.go(0, 'run')
        self.clock += 86400
        new = self.source(f'{TODAY}-022500')
        open(f'{self.tmp}/source/.retention-hold', 'w', encoding='ascii').close()
        self.go(tool.HOLD, 'run')
        self.prove(new)
        self.go(tool.HOLD, 'run')
        self.assertEqual(len(self.names('dumps')), 2)
        self.assertEqual(self.pointer(), new)

    def test_burst_displaces_one_place_per_day(self):
        """[simulated clock, real files] the pull keeps 30 files; a bad source sends three dumps a night for ten nights"""
        self.settings.update(keep_daily=30, keep_weekly=12, keep_monthly=12, max_delete_per_run=99)
        start = self.clock
        for s in self.days(100):  # not further back: on the first Sunday of October 02:25 does not exist
            self.source(s)
        self.go(0, 'run')
        self.prove(*self.names('dumps'))
        self.go(0, 'run')
        good = set(self.names('dumps'))
        self.settings['max_delete_per_run'] = 7
        pulled = sorted(f'afldb_prod-{s}.dump' for s in self.days(30))
        for s in self.days(100)[30:]:
            self.drop_source(f'afldb_prod-{s}.dump')
        for night in range(1, 11):
            self.clock = start + night * 86400
            held = set(self.names('dumps'))
            day, old = (dt.date(2027, 1, 20) + dt.timedelta(days=d) for d in (night, -night))
            for stamp in (f'{old:%Y%m%d}-235959', f'{day:%Y%m%d}-022500', f'{day:%Y%m%d}-120000'):
                pulled.append(self.source(stamp, dump_bytes('bad' + stamp)))
            for name in pulled[:3]:
                self.drop_source(name)
            pulled = pulled[3:]
            self.go(0, 'run')
            self.assertLessEqual(held, set(self.names('dumps')), 'a dump that nobody has restored displaced a proven one')
            self.prove(*(set(self.names('dumps')) - held))  # worse: they do restore
            self.go(0, 'run')
        self.assertFalse(good & set(pulled), 'premise: the pull has lost every good dump')
        left = set(self.names('dumps'))
        self.assertGreaterEqual(len(good & left), len(good) - 10)
        self.assertLessEqual(len(left - good), 10)

    def test_unexpected_objects_stop_everything(self):
        """[real] a file this tool did not write, a link out of the directory, a hard link: refused, nothing deleted"""
        outside = f'{self.root}-moved'
        os.mkdir(outside)
        victim = f'{outside}/victim'
        with open(victim, 'w', encoding='ascii') as f:
            f.write('do not touch')
        self.settings.update(keep_daily=1, keep_weekly=0, keep_monthly=0)
        due = self.source('20270119-022500')
        self.clock -= 86400
        self.go(0, 'run')
        self.clock += 86400
        self.source(f'{TODAY}-022500')
        dump, saved = f'{self.root}/dumps/{due}', f'{outside}/saved'

        def attempt(make, undo):
            make()
            self.go(tool.UNEXPECTED, 'run')
            self.assertTrue(os.path.lexists(dump) or os.path.lexists(saved))
            with open(victim, encoding='ascii') as f:
                self.assertEqual(f.read(), 'do not touch')
            undo()

        for path in (f'{self.root}/notes.txt', f'{self.root}/dumps/holiday.jpg', f'{self.root}/receipts/x', f'{self.root}/incoming/x'):
            attempt(lambda p=path: open(p, 'w', encoding='ascii').close(), lambda p=path: os.unlink(p))
        attempt(lambda: (os.rename(dump, saved), os.symlink(victim, dump)), lambda: (os.unlink(dump), os.rename(saved, dump)))
        attempt(lambda: os.link(dump, saved), lambda: os.unlink(saved))
        left = [f'{self.root}/.tmp-20270101T000000Z-1-latest-verified.json', f'{self.root}/restores/.tmp-20270101T000000Z-1-20270101T000000Z-1.json']
        for path in left:  # of an interrupted run
            open(path, 'w', encoding='ascii').close()
        self.go(0, 'run', '--dry-run')
        temp = f'{self.root}/incoming/.tmp-20270101T000000Z-1-x.dump'
        attempt(lambda: os.symlink(victim, temp), lambda: os.unlink(temp))
        self.go(0, 'run')
        self.prove(f'afldb_prod-{TODAY}-022500.dump')
        self.go(0, 'run')
        self.assertNotIn(due, self.names('dumps'))
        self.assertFalse([path for path in left if os.path.exists(path)])


@unittest.skipUnless(shutil.which('gpg'), 'gpg is not installed')
class Encryption(Case):
    @classmethod
    def setUpClass(cls):
        cls.keys = tempfile.mkdtemp(prefix='afldb-gpg-')
        cls.env = {'PATH': '/usr/bin:/bin', 'GNUPGHOME': cls.keys}
        cls.fpr = cls.make_key('archive-test', 'never')

    @classmethod
    def tearDownClass(cls):
        subprocess.run(['gpgconf', '--homedir', cls.keys, '--kill', 'all'], check=False, capture_output=True)
        shutil.rmtree(cls.keys, ignore_errors=True)

    @classmethod
    def gpg(cls, *args):
        return subprocess.run(['gpg', '--batch', '--quiet', '--pinentry-mode', 'loopback', '--passphrase', '', *args], env=cls.env,
                              check=True, capture_output=True).stdout

    @classmethod
    def make_key(cls, name, expires):
        cls.gpg('--quick-generate-key', name, 'rsa2048', 'encrypt,sign', expires)
        rows = cls.gpg('--with-colons', '--list-keys', name).decode().splitlines()
        fpr = next(r.split(':')[9] for r in rows if r.startswith('fpr'))
        with open(f'{cls.keys}/{name}.asc', 'wb') as f:
            f.write(cls.gpg('--armor', '--export', fpr))
        return fpr

    def setUp(self):
        super().setUp()
        self.settings.update(encryption='gpg', gpg_key_file=f'{self.keys}/archive-test.asc', gpg_fingerprint=self.fpr)
        self.name = self.source(f'{TODAY}-022500', dump_bytes('x', 3 << 20))

    def test_one_time_key_is_in_memory(self):
        """[real] the one-time private key is made below the workspace and nowhere else"""
        real, homes = tool.OneTimeKey.__init__, f'{self.tmp}/homes'

        def init(key, home):  # in a process of its own: noted in a file
            real(key, home)
            with open(homes, 'a', encoding='ascii') as f:
                f.write(f'{os.path.dirname(home)} {len(os.listdir(home + "/private-keys-v1.d"))}\n')
        with mock.patch.object(tool.OneTimeKey, '__init__', init):
            self.go(0, 'run')
        with open(homes, encoding='ascii') as f:
            self.assertEqual(f.read(), f'{self.tmp}/work 2\n')

    def refused(self):
        self.go(tool.NO_KEY, 'run')
        self.assertEqual(self.names('dumps') + self.names('incoming') + self.names('receipts'), [])
        self.assert_no_success()

    def test_round_trip(self):
        """[real] only ciphertext reaches the disk; the private key gives back the exact dump; the test is recorded"""
        self.go(0, 'run')
        self.assertEqual(self.names('dumps'), [f'{self.name}.gpg'])
        with open(f'{self.root}/dumps/{self.name}.gpg', 'rb') as f:
            self.assertNotIn(b'PGDMP', f.read())
        plain = self.gpg('--decrypt', f'{self.root}/dumps/{self.name}.gpg')
        with open(f'{self.tmp}/source/{self.name}', 'rb') as f:
            self.assertEqual(plain, f.read())
        self.assertEqual(os.listdir(f'{self.tmp}/work'), [], 'the one-time key was left behind')
        listing = subprocess.run(['gpg', '--batch', '--list-packets', f'{self.root}/dumps/{self.name}.gpg'], env=self.env, capture_output=True, check=False)
        self.assertEqual(listing.stdout.count(b':pubkey enc packet:'), 2)
        self.go(0, 'verify')
        self.assertIn(f'PROBLEM {tool.STALE_RESTORE}', self.go(tool.STALE_DECRYPT, 'status'))
        self.go(tool.RESTORE_FAILED, '--destination', 'a', 'decrypt-record', '--name', self.name, '--sha256', '0' * 64)
        self.go(0, '--destination', 'a', 'decrypt-record', '--name', self.name, '--sha256', hashlib.sha256(plain).hexdigest())
        self.assertNotIn(f'PROBLEM {tool.STALE_DECRYPT}', self.go(tool.STALE_RESTORE, 'status'))
        with open(f'{self.root}/restores/{self.names("restores")[0]}', encoding='ascii') as f:
            record = json.load(f)
        self.assertEqual((record['format'], record['name']), ('afldb-archive-decrypt/1', self.name))

    def test_encrypted_file_is_useless(self):
        """[simulated] gpg reports success but the file holds other data, or is for another key only: noticed at once, without the private key"""
        other = self.make_key('other-test', 'never')
        real = tool.transfer
        with open(f'{self.tmp}/other-data', 'wb') as f:
            f.write(b'PGDMP' + b'0' * 999)

        def other_data(cfg, src, out, limit, key):
            result = real(cfg, src, out, limit, key)
            os.ftruncate(out, 0)
            os.lseek(out, 0, os.SEEK_SET)
            with open(f'{self.tmp}/other-data', 'rb') as f:
                return (*result[:2], *real(cfg, f.fileno(), out, limit, key)[2:])

        def other_key(cfg, src, out, limit, key):
            wrong = tool.copy.copy(cfg)
            wrong.gpg_key_file = f'{self.keys}/other-test.asc'
            return real(wrong, src, out, limit, key)
        for transfer, message in ((other_data, 'does not decrypt to the dump'), (other_key, 'not encrypted to the configured key')):
            with mock.patch.object(tool, 'transfer', transfer):
                self.refused()
            self.assertIn(message, self.output)
        self.assertNotEqual(other, self.fpr)

    def test_export(self):
        """[real] ciphertext with checksums that another program can check; a file never changes, and goes by the export's own rule"""
        out = f'{self.root}-moved'  # not on the system disk
        os.mkdir(out)
        with open(f'{out}/notes.txt', 'wb') as f:
            f.write(b'not ours')
        self.settings.update(export_dir=out, export_keep=2, keep_daily=1, keep_weekly=0, keep_monthly=0)
        self.go(0, 'run')
        stored = [f'{self.name}.gpg']
        self.assertEqual(sorted(os.listdir(out)), sorted(['MANIFEST.sha256', 'notes.txt', stored[0], f'{stored[0]}.sha256']))
        first = os.stat(f'{out}/{stored[0]}')
        self.go(0, 'run')
        again = os.stat(f'{out}/{stored[0]}')
        self.assertEqual((again.st_ino, again.st_mtime_ns), (first.st_ino, first.st_mtime_ns), 'a finished export was written again')
        for day in ('20270121', '20270122'):
            self.clock += 86400
            stored.append(self.source(f'{day}-022500') + '.gpg')
            for left in (f'.tmp-20270120T050000Z-1-{stored[-1]}', '.tmp-20270120T050000Z-1-MANIFEST.sha256', f'{stored[-1]}.sha256'):  # an interrupted export
                open(f'{out}/{left}', 'wb').close()
            self.go(0, 'run')
            self.prove(stored[-1].removesuffix('.gpg'))
            self.go(0, 'run')
            self.assertEqual(self.names('dumps'), [stored[-1]])
            check = subprocess.run(['sha256sum', '--strict', '-c', 'MANIFEST.sha256'], cwd=out, capture_output=True, text=True, check=False)
            self.assertEqual((check.returncode, check.stdout.count(': OK')), (0, 2))
        self.assertEqual(sorted(os.listdir(out)), sorted(['MANIFEST.sha256', 'notes.txt', *stored[1:], *(f'{n}.sha256' for n in stored[1:])]))
        with open(f'{out}/{stored[2]}.sha256', encoding='ascii') as f:
            self.assertRegex(f.read(), rf'^[0-9a-f]{{64}}  {re.escape(stored[2])}\n$')

    def test_export_refusals(self):
        """[real] a missing directory, the system disk, a full export and plaintext: the backup is made, the run is a failure"""
        os.mkdir(f'{self.root}-moved')
        real = tool.Archive.export_one
        system, tmp = os.stat('/').st_dev, os.stat(self.tmp).st_dev
        if tmp != system:  # TMPDIR is on another disk: say that it is a partition of the system disk
            self.spec['disks'] = {str(system): ['sda'], str(tmp): ['sda']}
        for directory, code in ((f'{self.root}-movedx', tool.INTERNAL), (self.tmp, tool.WRONG_DISK), (f'{self.root}-moved', tool.OVER_LIMIT)):
            self.settings['export_dir'] = directory
            with mock.patch.object(tool.Archive, 'export_one', lambda a, d, o, r, p: real(a, d, o, {**r, 'stored_bytes': 6 << 30}, p)):
                self.go(code, 'run')
            self.assertIn('export:', self.output)
            self.assertEqual(self.names('dumps'), [f'{self.name}.gpg'])
            self.assert_no_success()
        other = f'{second_mount()}/{self.managed}'  # another device than the destination, whose own disk is known
        os.mkdir(other)
        self.addCleanup(shutil.rmtree, other)
        self.settings['export_dir'], self.spec['disks'] = other, {str(os.stat(other).st_dev): []}
        self.assertIn('export: export_dir must be on a known disk', self.go(tool.WRONG_DISK, 'run'))
        self.settings['encryption'] = 'none'
        self.go(tool.CONFIG, 'run')

    def test_key_missing(self):
        """[real] no key file: refused, not written unencrypted"""
        self.settings['gpg_key_file'] = '/none/such.asc'
        self.refused()

    def test_wrong_key(self):
        """[real] another key than the configured one, and a file that is no key"""
        self.settings['gpg_fingerprint'] = 'A' * 40
        self.refused()
        self.settings.update(gpg_fingerprint=self.fpr, gpg_key_file=f'{self.tmp}/checks.json')
        self.refused()

    def test_secret_key_on_the_host(self):
        """[real] the key file holds the private key: refused"""
        path = f'{self.tmp}/secret.asc'
        with open(path, 'wb') as f:
            f.write(self.gpg('--armor', '--export-secret-keys', self.fpr))
        self.settings['gpg_key_file'] = path
        self.refused()
        self.assertIn('SECRET', self.output)

    def test_expired_key(self):
        """[real] gpg refuses to encrypt to an expired key"""
        fpr = self.make_key('expired-test', 'seconds=1')
        time.sleep(2)
        self.settings.update(gpg_fingerprint=fpr, gpg_key_file=f'{self.keys}/expired-test.asc')
        self.refused()
        self.assertIn('encryption failed', self.output)  # and not only the proof afterwards


class Status(Case):
    def setUp(self):
        super().setUp()
        self.name = self.source(f'{TODAY}-022500')

    def healthy(self):
        self.go(0, 'run')
        self.go(0, 'verify')
        with open(f'{self.tmp}/state/dest-a/ok-restore-check.json', 'w', encoding='ascii') as f:  # restores: pg_harness.py
            json.dump({'ended': self.clock, 'newest_epoch': tool.stamp_epoch(self.name)}, f)
        self.go(0, 'status')

    def absent(self):
        os.makedirs(f'{self.tmp}/mnt', exist_ok=True)
        os.chmod(f'{self.tmp}/mnt', 0o555)
        self.a['mount_point'] = f'{self.tmp}/mnt'

    def test_never_run(self):
        """[real] a new installation is not healthy until each operation has succeeded"""
        out = self.go(tool.STALE_ARCHIVE, 'status')
        for code in (tool.STALE_ARCHIVE, tool.STALE_VERIFY, tool.STALE_RESTORE):
            self.assertIn(f'PROBLEM {code}', out)

    def test_ages(self):
        """[simulated] each limit is reached as the clock moves on"""
        self.healthy()
        self.clock += 30 * 3600
        out = self.go(tool.SOURCE_STALE, 'status')
        self.assertIn(f'PROBLEM {tool.STALE_ARCHIVE}', out)
        self.assertIn(f'PROBLEM {tool.STALE_RESTORE}', out)  # by the age of the dump, not of the check
        self.assertNotIn(f'PROBLEM {tool.STALE_VERIFY}', out)
        self.clock += 10 * 86400
        out = self.go(tool.SOURCE_STALE, 'status')
        self.assertIn(f'PROBLEM {tool.STALE_VERIFY}', out)
        self.assertIn(f'PROBLEM {tool.STALE_RESTORE}', out)
        self.assertEqual(self.state('status', '')['exit'], tool.SOURCE_STALE)

    def test_time_in_the_future(self):
        """[real] a success recorded in the future, for example by a clock that was wrong, does not count as recent"""
        self.healthy()
        with open(f'{self.tmp}/state/dest-a/ok-verify.json', 'w', encoding='ascii') as f:
            json.dump({'ended': self.clock + 7200}, f)
        self.assertIn('last successful verify', self.go(tool.STALE_VERIFY, 'status'))

    def test_old_backup_copied_late_is_still_old(self):
        """[simulated] a successful run that found nothing new does not make the newest backup look recent"""
        self.settings['max_source_age_hours'] = 999
        self.healthy()
        self.clock += 2 * 86400
        self.go(0, 'run')
        self.go(tool.STALE_ARCHIVE, 'status')

    def test_failure_stays_until_success(self):
        """[real] a failed operation is a problem until the same operation succeeds"""
        self.healthy()
        self.a['reserve_gib'] = 900000
        self.go(tool.NO_SPACE, 'run')
        self.a['reserve_gib'] = 1
        self.go(tool.RUN_FAILED, 'status')
        self.go(0, 'verify')
        self.go(tool.RUN_FAILED, 'status')
        self.go(0, 'run')
        self.go(0, 'status')

    def test_workspace_nearly_used(self):
        """[real] a restore that needed most of its workspace is a warning before it becomes a failure"""
        self.healthy()
        with open(f'{self.tmp}/state/dest-a/ok-restore-check.json', 'w', encoding='ascii') as f:
            json.dump({'ended': self.clock, 'newest_epoch': tool.stamp_epoch(self.name), 'workspace_peak_percent': 71}, f)
        self.assertIn('71 % of its workspace', self.go(tool.UNUSUAL, 'status'))

    def test_silence(self):
        """[real] the watch alarms when the health check left no result, an old one or one from the future; a failed alarm has its own code"""
        watch = os.path.join(HERE, '../../tools/maintenance/archive/afldb-archive-watch.sh')
        sink, command, result = (f'{self.tmp}/{n}' for n in ('sink', 'alarm', 'state/status.json'))
        with open(command, 'w', encoding='ascii') as f:
            f.write(f'#!/bin/sh\n{{ echo "$AFLDB_ALARM_SUBJECT"; cat; }} > {sink}\n')
        os.chmod(command, 0o755)

        def look(alarm=command):
            with contextlib.suppress(FileNotFoundError):
                os.unlink(sink)
            code = subprocess.run(['/bin/sh', watch, result, '14', alarm], capture_output=True, check=False).returncode
            return code, os.path.exists(sink)
        self.assertEqual(look(), (61, True))
        with open(sink, encoding='ascii') as f:
            self.assertIn('has left no result', f.read())
        self.go(tool.STALE_ARCHIVE, 'status')
        self.assertEqual(look(), (0, False))
        for hours, expected in ((-13, (0, False)), (-14.1, (61, True)), (2, (61, True))):
            os.utime(result, (time.time() + hours * 3600,) * 2)
            self.assertEqual(look(), expected, hours)
        self.assertEqual(look('/bin/false'), (4, False))
        for marked, alarm, expected in ((None, '/bin/true', 61), ('1', '/bin/true', 4), ('1', f'{self.tmp}/../../bin/true', 4), ('1', command, 61)):
            with mock.patch.dict(os.environ):  # AFLDB_TEST_RUN: no real alarm command is started
                os.environ.pop('AFLDB_TEST_RUN', None)
                if marked:
                    os.environ['AFLDB_TEST_RUN'] = marked
                self.assertEqual(look(alarm)[0], expected, (marked, alarm))

    def test_unmounted(self):
        """[real] an unmounted destination is an alarm"""
        self.healthy()
        self.absent()
        self.go(tool.ABSENT, 'status')

    def test_alarm(self):
        """[real] the alarm command gets subject and text; a failing or missing command has its own exit code"""
        sink = f'{self.tmp}/sink'
        command = f'{self.tmp}/alarm'
        with open(command, 'w', encoding='ascii') as f:
            f.write(f'#!/bin/sh\n{{ echo "$AFLDB_ALARM_SUBJECT"; cat; }} > {sink}\n')
        os.chmod(command, 0o755)
        self.go(tool.STALE_ARCHIVE, 'status', '--alarm', command)
        with open(sink, encoding='ascii') as f:
            text = f.read()
        self.assertTrue(text.startswith('AFLDB backup archive: problem 61 on '))
        self.assertIn('no successful run is recorded', text)
        failing = f'{self.tmp}/failing'
        with open(failing, 'w', encoding='ascii') as f:
            f.write('#!/bin/sh\nexit 7\n')
        os.chmod(failing, 0o755)
        self.go(tool.ALARM_FAILED, 'status', '--alarm', failing)
        self.go(tool.ALARM_FAILED, 'status', '--alarm', f'{self.tmp}/none')
        os.unlink(sink)
        self.healthy()
        self.go(0, 'status', '--alarm', command)
        self.assertFalse(os.path.exists(sink), 'a healthy archive raised an alarm')
        self.settings['encryption'] = 'maybe'
        self.go(tool.CONFIG, 'status', '--alarm', command)
        self.assertTrue(os.path.exists(sink), 'a broken configuration raised no alarm')

    def test_alarm_in_test_run(self):
        """[simulated] with AFLDB_TEST_RUN a command outside the temporary folders is not started, and that is a failed alarm; without it, it is started"""
        for marked in (True, False):
            said = io.StringIO()
            with mock.patch.dict(os.environ), mock.patch.object(tool.subprocess, 'run') as run, contextlib.redirect_stdout(said):
                run.return_value.returncode = 0
                if not marked:
                    del os.environ['AFLDB_TEST_RUN']
                for program in ('/usr/local/lib/afldb-archive/alarm-email.sh', f'{self.tmp}/../../usr/local/lib/alarm', 'alarm-email.sh'):
                    self.assertEqual(tool.send_alarm(program, tool.STALE_ARCHIVE, ['x']), tool.ALARM_FAILED if marked else tool.STALE_ARCHIVE)
                self.assertEqual(run.call_count, 0 if marked else 3)
            self.assertEqual(said.getvalue().count('the alarm was NOT delivered'), 3 if marked else 0)


def second_mount():
    """Another filesystem in memory that this account can write to, for example /run/lock."""
    for m in tool.Probe().mounts():
        if m['fstype'] == 'tmpfs' and m['root'] == '/' and m['path'] != SHM and os.access(m['path'], os.W_OK | os.X_OK):
            return m['path']
    raise AssertionError('the harness needs a second writable tmpfs, for example /run/lock')


class Several(Case):
    """Two destinations in one configuration, on two real mounts."""

    def setUp(self):
        super().setUp()
        self.name = self.source(f'{TODAY}-022500')
        mount = second_mount()
        self.root_b = f'{mount}/{self.managed}'
        os.mkdir(self.root_b, 0o700)
        self.addCleanup(shutil.rmtree, self.root_b)
        self.b = {**self.a, 'mount_point': mount, 'uuid': UUID_B}
        self.destinations['b'] = self.b
        self.spec['uuids'][UUID_B] = os.stat(mount).st_dev
        self.b['reserve_gib'] = 1
        self.real_free = tool.Destination.free
        patcher = mock.patch.object(tool.Destination, 'free', lambda d: 1 << 40)  # /run/lock has 5 MiB; Space tests the reserve
        patcher.start()
        self.addCleanup(patcher.stop)
        self.go(0, '--destination', 'b', 'init')

    def dumps(self):
        return [sorted(os.listdir(f'{root}/dumps')) for root in (self.root, self.root_b)]

    def test_both(self):
        """[real] one run serves both, each with its own receipts, marker and state"""
        self.go(0, 'run')
        self.assertEqual(self.dumps(), [[self.name]] * 2)
        self.go(0, 'verify')
        self.assertEqual(self.state('ok-run', 'dest-b/')['destination'], 'b')
        before = tree(self.root)
        new = self.source(f'{TODAY}-120000')
        self.go(0, '--destination', 'b', 'run')
        self.assertIn(new, self.dumps()[1])
        self.assertEqual(tree(self.root), before)
        self.go(tool.CONFIG, '--destination', 'c', 'run')
        self.go(tool.CONFIG, 'init')

    def test_one_fails(self):
        """[real] either one fails: the other still gets its backup, the exit code is the failure, and status names the one"""
        for bad, good, root in (('a', 'b', self.root_b), ('b', 'a', self.root)):
            marker = f'{self.root if bad == "a" else self.root_b}/{tool.MARKER}'
            shutil.move(marker, f'{self.tmp}/marker')
            self.clock += 60
            new = self.source('20270120-1' + ('2' if bad == 'a' else '3') + '0000')
            out = self.go(tool.WRONG_DISK, 'run')
            self.assertIn(f'FAILED run {bad} exit={tool.WRONG_DISK}', out)
            self.assertIn(f'run {good} ok', out)
            self.assertIn(new, os.listdir(f'{root}/dumps'))
            self.assertEqual(self.state('attempt-run', f'dest-{bad}/')['result'], 'failed')
            out = self.go(tool.WRONG_DISK, 'status')
            self.assertIn(f'PROBLEM {tool.WRONG_DISK} {bad}: ', out)
            self.assertNotIn(f'PROBLEM {tool.WRONG_DISK} {good}: ', out)
            shutil.move(f'{self.tmp}/marker', marker)
        self.go(0, 'run')

    def test_damage_at_one(self):
        """[real] a damaged copy is found at its destination only; the other copy is untouched"""
        self.go(0, 'run')
        self.corrupt(f'{self.root_b}/dumps/{self.name}')
        before = tree(self.root)
        self.assertIn('FAILED verify b', self.go(tool.ARCHIVE_DAMAGED, 'verify'))
        self.assertEqual(self.dumps(), [[self.name], []])
        self.assertEqual({k: v for k, v in tree(self.root).items() if k != 'latest-verified.json'},
                         {k: v for k, v in before.items() if k != 'latest-verified.json'})

    def hang(self, cls, function, when):
        """The function never returns and the process ignores SIGTERM, like one that waits for a dead device."""
        real = getattr(cls, function)

        def stuck(this, *args, **kwargs):
            if when(this, *args):
                with open(f'{self.tmp}/stuck', 'a', encoding='ascii') as f:
                    f.write(f'{os.getpid()}\n')
                signal.signal(signal.SIGTERM, signal.SIG_IGN)
                time.sleep(120)
            return real(this, *args, **kwargs)
        return mock.patch.object(cls, function, stuck)

    def limits(self):
        return mock.patch.multiple(tool, OPERATION_SECONDS=8, OPERATION_GRACE=0.2, PROBE_SECONDS=2, PROBE_GRACE=0.2)

    def test_one_hangs(self):
        """[simulated] a destination that never answers: the other gets its backup, both operations end, and the alarm is sent"""
        command, sink = f'{self.tmp}/alarm', f'{self.tmp}/sink'
        with open(command, 'w', encoding='ascii') as f:
            f.write(f'#!/bin/sh\ncat > {sink}\n')
        os.chmod(command, 0o755)
        with self.limits(), self.hang(tool.Destination, '__init__', lambda _, cfg, *a: cfg.name == 'a'):
            out = self.go(tool.NO_ANSWER, 'run')
            self.assertIn('run b ok', out)
            self.assertEqual(self.dumps(), [[], [self.name]])
            self.assertEqual((self.state('attempt-run')['result'], self.state('attempt-run')['exit']), ('failed', tool.NO_ANSWER))
            self.go(tool.NO_ANSWER, 'status', '--alarm', command)
            with open(sink, encoding='ascii') as f:
                text = f.read()
            self.assertIn(f'PROBLEM {tool.NO_ANSWER} a: not finished', text)
            self.assertIn('b: no successful verify is recorded', text)
            os.unlink(sink)
            with self.hang(tool.Archive, 'sources', lambda *_: True):  # the disk of the source as well
                self.assertIn(f'PROBLEM {tool.NO_ANSWER} source: ', self.go(tool.NO_ANSWER, 'status', '--alarm', command))
            self.assertTrue(os.path.exists(sink))
        self.go(0, 'run')

    def test_hanging_process_cannot_be_killed(self):
        """[simulated] what is left of a hanging operation does not block the next one"""
        with self.limits(), self.hang(tool.Destination, '__init__', lambda _, cfg, *a: cfg.name == 'a'), \
                mock.patch.object(tool.os, 'killpg', lambda *_: None):
            self.assertIn('left behind', self.go(tool.NO_ANSWER, 'run'))
            with open(f'{self.tmp}/stuck', encoding='ascii') as f:
                pid = int(f.readline())
            self.addCleanup(lambda: (os.kill(pid, signal.SIGKILL), os.waitpid(pid, 0)))
            os.kill(pid, 0)  # premise: it is still there
            self.go(0, '--destination', 'b', 'run')

    def test_same_physical_disk(self):
        """[simulated] two mounts on one physical disk are not two copies: both are refused"""
        self.spec['disks'] = {str(os.stat(self.b['mount_point']).st_dev): ['sdy'], str(os.stat(SHM).st_dev): ['sdy']}
        self.go(tool.WRONG_DISK, 'run')
        self.assertEqual(self.dumps(), [[], []])
        self.b['mount_point'] = SHM
        self.b['managed_dir'] = self.managed + '-moved'
        self.spec['disks'] = {}
        self.go(tool.WRONG_DISK, 'run')
        self.assertEqual(self.dumps()[0], [])

    def test_swapped(self):
        """[real] the two destinations are exchanged in the configuration: each marker refuses the other name"""
        self.destinations = {'a': self.b, 'b': self.a}
        self.go(tool.WRONG_DISK, 'run')
        self.assertEqual(self.dumps(), [[], []])

    def test_stop_ends_everything(self):
        """[real] SIGTERM during the first destination: the second is not started"""
        p = self.launch('run', hook='copy')
        p.send_signal(signal.SIGTERM)
        out, _ = p.communicate(timeout=30)
        self.assertEqual(p.returncode, tool.INTERNAL, out)
        self.assertEqual(self.dumps(), [[], []])
        self.assertFalse(os.path.exists(f'{self.tmp}/state/dest-b/attempt-run.json'))
        self.go(0, 'run')


    def test_signal_while_python_forks(self):
        """[real] SIGTERM at the one moment when Python drops what a handler raises: the program ends all the same, and soon"""
        with open(f'{self.tmp}/bin/pg_restore', 'w', encoding='ascii') as f:
            f.write('#!/usr/bin/python3 -IS\nimport time\ntime.sleep(45)\n')
        for hook in ('signal-lost-program', 'signal-lost-operation'):
            with self.subTest(hook):
                with contextlib.suppress(FileNotFoundError):
                    os.unlink(f'{self.tmp}/flag')
                started = time.monotonic()
                p = self.launch('run', hook=hook)
                out, _ = p.communicate(timeout=100)
                self.assertIn('Exception ignored', out, 'premise: it was dropped')
                self.assertEqual(p.returncode, tool.INTERNAL, out)
                self.assertIn('stopped by signal 15', out)
                self.assertLess(time.monotonic() - started, 25)


class Configuration(Case):
    def test_refusals(self):
        """[real] unknown, missing, relative and nonsensical settings"""
        good = dict(self.settings)
        for change in ({'kep_daily': 3}, {'keep_daily': 0}, {'keep_daily': '3x'}, {'source_dir': 'relative'}, {'source_dir': '/a/../b'},
                       {'database': 'x*'}, {'mount_point': '/mnt'}, {'encryption': 'rot13'},
                       {'encryption': 'gpg'}):
            self.settings = {**good, **change}
            self.go(tool.CONFIG, 'run')
        self.settings = good
        for change in ({'mount_point': '/'}, {'mount_point': '/a/../b'}, {'managed_dir': '../x'}, {'managed_dir': ''}, {'uuid': 'x'},
                       {'reserve_gib': 0}, {'max_total_gib': 0}, {'max_total_gib': ''}, {'serial': 'x'}):
            self.destinations = {'a': {**self.a, **change}}
            self.go(tool.CONFIG, 'run')
        for bad in ({}, {'a': self.a, 'b': self.a}, {'../b': self.a}, {'a': {k: v for k, v in self.a.items() if k != 'reserve_gib'}}):
            self.destinations = bad
            self.go(tool.CONFIG, 'run')

    def test_writable_configuration(self):
        """[real] a configuration that others can change is refused"""
        path = self.config()
        os.chmod(path, 0o666)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(tool.main(['--config', path, 'run'], FakeProbe(self.spec)), tool.CONFIG)

    def test_template(self):
        """[real] the shipped template and restore checks load once the placeholders are filled in"""
        shipped = os.path.join(HERE, '../../tools/maintenance/archive')
        with open(f'{shipped}/archive.conf.example', encoding='ascii') as f:
            text = f.read()
        path = f'{self.tmp}/template.conf'
        for replace in (False, True):
            if replace:
                text = re.sub('<[^>]+>', lambda m: UUID_B if 'another' in m[0] else UUID if 'UUID' in m[0] else 'A' * 40, text)
            with open(path, 'w', encoding='ascii') as f:
                f.write(text)
            os.chmod(path, 0o644)
            if replace:
                self.assertEqual(tool.Config(path).keep_daily, 30)
            else:
                self.assertRaises(tool.ArchiveError, tool.Config, path)
        self.assertGreaterEqual(len(tool.load_checks(f'{shipped}/restore-checks.json')), 5)

    def test_real_probe(self):
        """[real] the kernel's own answers for the root filesystem agree with each other"""
        probe = tool.Probe()
        mounted = [m for m in probe.mounts() if m['path'] == '/'][-1]
        self.assertEqual(mounted['dev'], os.stat('/').st_dev)
        self.assertIsNone(probe.uuid_device('00000000-dead-beef-0000-000000000000'))
        self.assertIsInstance(probe.physical_disks(mounted['dev']), set)


def launch(spec, argv):
    """--launch: run the tool with the given probe; at the hook, set the flag and wait to be killed."""
    spec = json.loads(spec)
    tool.now = lambda: spec['now']

    def stop():
        open(spec['flag'], 'w', encoding='ascii').close()
        time.sleep(60)

    def after(module, name, when, before=False):
        real = getattr(module, name)

        def wrapper(*args, **kwargs):
            if before and when(*args):
                stop()
            result = real(*args, **kwargs)
            if not before and when(*args):
                stop()
            return result
        setattr(module, name, wrapper)

    hook = spec['hook']
    if hook == 'copy':
        after(tool, 'write_all', lambda fd, data: data[:5] == b'PGDMP')
    elif hook == 'receipt':
        after(tool, 'write_json', lambda fd, name, *_: name.endswith('.dump.json'), before=True)
    elif hook == 'delete-before':
        after(tool.os, 'rename', lambda src, dst: dst.endswith('.deleting'))
    elif hook == 'delete-after':
        after(tool.os, 'unlink', lambda path: str(path).endswith('.deleting'), before=True)
    elif hook.startswith('signal-lost-'):
        program = os.getpid()

        def lose():
            if (os.getpid() == program) == (hook == 'signal-lost-program') and not os.path.exists(spec['flag']):
                open(spec['flag'], 'w', encoding='ascii').close()
                os.kill(os.getpid(), signal.SIGTERM)
        os.register_at_fork(after_in_parent=lose)
    return tool.main(argv, FakeProbe(spec))


class Recorder(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.outcomes = {}

    def stopTest(self, test):
        super().stopTest(test)
        name = '.'.join(test.id().split('.')[-2:])
        lists = (('failed', [*self.failures, *self.errors]), ('skipped', self.skipped))
        self.outcomes[name] = next(((state, text) for state, rows in lists for t, text in rows
                                    if name in t.id()), ('passed', ''))


def main():
    args = sys.argv[1:]
    if args[:1] == ['--launch']:
        return launch(args[1], args[2:])
    if sys.platform != 'linux' or os.geteuid() == 0:
        sys.exit('the harness needs Linux and must not run as root')
    mode = args.pop(0) if args[:1] in (['--list'], ['--json']) else ''
    module = sys.modules[__name__]
    suite = unittest.defaultTestLoader.loadTestsFromNames(args, module) if args else unittest.defaultTestLoader.loadTestsFromModule(module)
    if mode == '--list':
        def walk(s):
            for t in s:
                if isinstance(t, unittest.TestSuite):
                    yield from walk(t)
                else:
                    yield {'name': '.'.join(t.id().split('.')[-2:]), 'title': t.shortDescription()}
        print(json.dumps(list(walk(suite))))
        return 0
    result = unittest.TextTestRunner(stream=sys.stderr, verbosity=2, resultclass=Recorder,
                                     failfast='AFLDB_ARCHIVE_TOOL' in os.environ).run(suite)  # a mutant: one failing test is enough
    if mode == '--json':
        print(json.dumps(result.outcomes))
    return 0 if result.wasSuccessful() else 1


if __name__ == '__main__':
    sys.exit(main())
