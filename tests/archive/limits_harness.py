#!/usr/bin/env python3
"""AFLDB-ISSUE-352: dumps that try to use up everything, restored under limits that the kernel enforces.

    limits_harness.py IMAGE [test ...]      IMAGE: any local Linux image with a merged /usr; it is never pulled or changed

Runs one disposable container (--rm, no network, no capabilities, this account, read-only root, this host's /usr and this checkout
read-only; no health check, because the image's own adds six processes for a moment). All that can be written there is in memory and small, so that no case can reach a disk even if every protection of the
program failed: 400 MiB for the workspace, 2 GiB of memory in all, two processors, 300 processes. The units ask systemd for the
same kinds of limit; that systemd sets them is NOT tested here. The dumps are synthetic. Not part of `npm test`.
"""
import os
import random
import shutil
import subprocess
import sys
import threading
import time
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
WORK, WORK_MIB, FILES, MEMORY = '/work', 400, 20000, 2 << 30
# In small steps: one large statement would only meet temp_file_limit, because generate_series spools to a temporary file.
FILL = "LOOP INSERT INTO fill SELECT repeat(md5(g::text), 28) FROM generate_series(1, 20000) g; END LOOP;"
ATTACKS = {  # name: (what the code in the dump does, a part of the message, seconds for the restore)
    'table': ('CREATE TABLE public.fill (t text); ' + FILL.replace('fill', 'public.fill'), 'of the workspace were used', 60),
    'unlogged_table': ('CREATE UNLOGGED TABLE public.fill (t text); ' + FILL.replace('fill', 'public.fill'), 'of the workspace were used', 60),
    'temporary_table': ('CREATE TEMPORARY TABLE fill (t text); ' + FILL, 'of the workspace were used', 60),
    'indexes': ('CREATE TABLE public.fill AS SELECT g FROM generate_series(1, 500000) g; LOOP CREATE INDEX ON public.fill (g); END LOOP;', 'of the workspace were used', 60),
    'large_objects': ("LOOP PERFORM lo_from_bytea(0, (SELECT string_agg(sha256(random()::text::bytea), '') FROM generate_series(1, 30000))); "
                      'END LOOP;', 'of the workspace were used', 60),
    'write_ahead_log': ("LOOP PERFORM pg_logical_emit_message(true, 'x', repeat('x', 50000000)); END LOOP;", 'not finished within', 15),
    'sort_files': ('PERFORM count(*) FROM (SELECT md5(g::text) m FROM generate_series(1, 100000000) g ORDER BY m) x;', 'temp_file_limit', 60),
    'server_log': ("LOOP RAISE LOG '%', repeat('x', 1000000); END LOOP;", 'of the workspace were used', 60),
    'messages': ("LOOP RAISE NOTICE '%', repeat('x', 1000000); END LOOP;", 'not finished within', 15),
    'memory': ('PERFORM array_agg(repeat(md5(g::text), 1000)) FROM generate_series(1, 200000) g;', 'memory limit was reached', 60),
    'many_tables': ("FOR i IN 1..10000000 LOOP EXECUTE format('CREATE TABLE public.fill%s (a int PRIMARY KEY, b text)', i); END LOOP;", 'out of shared memory', 60),
    'processor': ('LOOP END LOOP;', 'not finished within', 10),
}


def inside(names):
    sys.path.insert(0, HERE)
    import harness
    import pg_harness
    from harness import TODAY, tool

    def number(file):
        with open(f'/sys/fs/cgroup/{file}', encoding='ascii') as f:
            return int(f.read())

    def processes():
        return {p for p in os.listdir('/proc') if p.isdigit() and os.path.exists(f'/proc/{p}/exe')}

    class Limits(pg_harness.Restore):
        """The ordinary restore cases as well, now with a real workspace."""

        def setUp(self):
            super().setUp()
            self.settings.update(work_dir=WORK, max_work_mib=WORK_MIB, max_memory_mib=MEMORY >> 20, memory_reserve_mib=512,
                                 max_processes=300, max_work_files=FILES)
            self.spec.update(real=True, work=[])
            self.addCleanup(lambda: [shutil.rmtree(f'{WORK}/{d}', ignore_errors=True) for d in os.listdir(WORK)])  # no knock-on failures
            self.assertEqual(os.listdir(WORK), [])
            self.before = processes()

        def test_workspace_too_small(self):
            """[real] a dump that needs more than the workspace has is not started"""
            self.source(f'{TODAY}-022500', pg_harness.DUMP + b'')
            self.go(0, 'run')
            real = tool.Workspace.room
            with mock.patch.object(tool.Workspace, 'room', lambda s, need: real(s, need + (WORK_MIB << 20))):
                self.failed(tool.LIMITED)

        def time_limit(self, seconds):
            real = tool.Workspace.begin

            def begin(space):
                real(space)
                space.deadline = time.monotonic() + seconds
            return mock.patch.object(tool.Workspace, 'begin', begin)

        def elsewhere(self):
            """MiB used outside the workspace: the destination, and the source, state and temporary files."""
            # The harness's own database is there too. It writes what it still has in memory now, and not at a moment of its own during an attack.
            subprocess.run([f'{pg_harness.BIN}/psql', '-X', '-q', '-h', pg_harness.SOCK, '-U', 'harness', '-d', 'postgres', '-c', 'CHECKPOINT'], env=pg_harness.ENV, check=True)
            return [tool.Probe().space(p)[1] >> 20 for p in ('/dev/shm', '/tmp')]

        def gone(self, seconds=5):
            deadline = time.monotonic() + seconds
            while processes() - self.before and time.monotonic() < deadline:
                time.sleep(0.05)
            self.assertEqual(processes() - self.before, set(), 'a process outlived the restore check')

        def attacked(self, name, watchdog=True, said=None):
            attack, message, seconds = ATTACKS[name]
            good = self.hostile(attack)
            others, peak, stop = self.elsewhere(), [0], threading.Event()

            def watch():
                while not stop.wait(0.02):
                    peak[0] = max(peak[0], tool.Probe().space(WORK)[1])
            thread = threading.Thread(target=watch)
            thread.start()
            started = time.monotonic()
            try:
                with self.time_limit(seconds), mock.patch.object(tool.Workspace, 'check', tool.Workspace.check if watchdog else lambda _: None):
                    self.failed(tool.LIMITED)
            finally:
                stop.set()
                thread.join()
            error = self.state('attempt-restore-check')['error']
            print(f'  {name}: {time.monotonic() - started:.0f} s, workspace peak {peak[0] >> 20} MiB: {error[:110]}', file=sys.stderr)
            self.assertIn(said or message, error)
            self.gone()
            self.assertLessEqual(peak[0], WORK_MIB << 20)
            for was, now in zip(others, self.elsewhere()):
                self.assertLessEqual(now, was + 2, 'something grew outside the workspace')
            self.untouched(good)

        def test_limit_without_the_watch(self):
            """[real] the program's own watching is taken out: the size of the workspace alone stops the restore"""
            self.attacked('table', watchdog=False, said='No space left on device')

        def test_limits_above_the_configured_ones(self):
            """[real] the container allows one process or one file more than configured: no dump is read"""
            self.source(f'{TODAY}-022500', pg_harness.DUMP)
            for key, value in (('max_processes', 299), ('max_work_files', FILES - 1)):
                with self.subTest(key), mock.patch.dict(self.settings, {key: value}):
                    self.assertIn(key, self.go(tool.CONFIG, 'run'))
            self.assertEqual(self.names('dumps'), [])

        def test_bad_dump_in_a_fairly_full_workspace(self):
            """[real] 85 % of the workspace is in use and the dump is bad: a bad dump (50), not a limit"""
            real = tool.command

            def command(argv, what, *args, **kwargs):
                if what == 'pg_restore':
                    size, used = tool.Probe().space(WORK)
                    with open(f'{WORK}/other', 'wb') as f:
                        os.posix_fallocate(f.fileno(), 0, size * 85 // 100 - used)
                return real(argv, what, *args, **kwargs)
            self.hostile("RAISE EXCEPTION 'this dump is bad';")
            self.addCleanup(os.unlink, f'{WORK}/other')
            with mock.patch.object(tool, 'command', command):
                self.go(tool.RESTORE_FAILED, 'restore-check')
            self.assertIn('this dump is bad', self.state('attempt-restore-check')['error'])
            self.assertGreater(os.path.getsize(f'{WORK}/other'), 200 << 20)  # premise

        def test_too_few_processes(self):
            """[real] other programs have used up the process limit, except for a few: a limit or a success, never a bad dump"""
            name = self.source(f'{TODAY}-022500', pg_harness.DUMP)
            hold = 'import sys, threading\nfor _ in range(int(sys.argv[1])): threading.Thread(target=sys.stdin.read, daemon=True).start()\nprint("ready", flush=True)\nsys.stdin.read()'
            codes = {'run': {}, 'restore-check': {}}
            for room in (*range(1, 16), 40):
                for operation, seen in codes.items():
                    before = None  # ended processes of the case before still count until they are collected
                    while before != (before := number('pids.current')):
                        time.sleep(0.5)
                    more = number('pids.max') - before - room - 1
                    with subprocess.Popen(['/usr/bin/python3', '-c', hold, str(more)], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as other:
                        self.assertEqual(other.stdout.readline(), b'ready\n')
                        self.assertEqual(number('pids.max') - number('pids.current'), room)  # premise
                        with open(f'{self.tmp}/output', 'w', encoding='utf-8') as out, harness.contextlib.redirect_stdout(out), \
                                harness.contextlib.redirect_stderr(out), mock.patch.object(tool, 'START_SECONDS', 10):
                            seen[room] = tool.main(['--config', self.config(), operation], harness.FakeProbe(self.spec))
                    if seen[room] not in (0, tool.LIMITED):
                        print(open(f'{self.tmp}/output', encoding='utf-8').read(), file=sys.stderr)
                    if operation == 'run' and name not in self.names('dumps'):  # for the restore
                        self.go(0, 'run')
                    self.gone()
            print(f'  exit codes by room: {codes}', file=sys.stderr)
            self.assertLessEqual({c for seen in codes.values() for c in seen.values()}, {0, tool.LIMITED})
            self.assertEqual({seen[40] for seen in codes.values()}, {0})
            for seen in codes.values():
                self.assertIn(tool.LIMITED, seen.values())

        def test_expansion(self):
            """[real] a dump of a few megabytes that is a gigabyte of SQL: not archived, nothing else harmed"""
            good = self.source('20270119-022500', pg_harness.DUMP)
            bomb = pg_harness.make_dump('bomb', pg_harness.SCHEMA.replace('CREATE ROLE afldb_app_test;', '') + """
                CREATE TABLE bomb (t text); INSERT INTO bomb SELECT repeat('x', 100000000) FROM generate_series(1, 10);""")
            self.assertLess(len(bomb), 8 << 20)
            self.source(f'{TODAY}-022500', bomb)
            self.settings['max_expanded_mib'] = 500
            self.assertIn('bytes of output', self.go(tool.LIMITED, 'run'))
            self.assertEqual((self.names('dumps'), self.names('incoming'), self.pointer()), ([good], [], good))
            self.gone()

        def test_malformed(self):
            """[real] sixty dumps with altered bytes: refused as bad, or stopped at a limit, or harmless; never an internal error"""
            pick, codes = random.Random(352), {}
            for i in range(60):
                data = bytearray(pg_harness.DUMP)
                for _ in range(3):
                    data[pick.randrange(5, 3000)] = pick.randrange(256)
                name = self.source(f'{TODAY}-{i // 60:02}{i % 60:02}00', bytes(data))
                with self.time_limit(20), open(f'{self.tmp}/output', 'w', encoding='utf-8') as out, \
                        harness.contextlib.redirect_stdout(out), harness.contextlib.redirect_stderr(out):
                    code = tool.main(['--config', self.config(), 'run'], harness.FakeProbe(self.spec))
                codes[code] = codes.get(code, 0) + 1
                self.drop_source(name)
                self.assertEqual(os.listdir(WORK) + self.names('incoming'), [])
            print(f'  exit codes: {codes}', file=sys.stderr)
            self.assertLessEqual(set(codes), {0, tool.SOURCE_INVALID, tool.LIMITED})
            self.assertGreater(codes.get(tool.SOURCE_INVALID, 0), 10)
            self.gone()

        def test_runaway_program(self):
            """[simulated] as if PostgreSQL had a hole: a program that ignores SIGTERM, leaves its group and fills what it can reach"""
            script = 'trap "" TERM HUP; (setsid sh -c \'trap "" TERM HUP; while :; do head -c 1000000 /dev/urandom >> fill; done\' >/dev/null 2>&1 &) ; true'
            good = self.hostile(f"IF $1 = 1 THEN EXECUTE format('COPY (SELECT 1) TO PROGRAM %L', $p${script}$p$); PERFORM pg_sleep(60); END IF;")
            others = self.elsewhere()
            self.checks = [c for c in self.checks if c['name'] != 'no_special_rights']
            self.write_checks()
            with mock.patch.object(tool, 'RESTORE_ROLE', 'LOGIN SUPERUSER'):
                self.failed(tool.LIMITED)
            self.assertIn('of the workspace were used', self.state('attempt-restore-check')['error'])  # premise: it ran
            self.gone()
            self.assertLessEqual(self.elsewhere()[1], others[1] + 2)
            self.untouched(good)

        def test_killed_while_it_fills(self):
            """[real] SIGKILL of the program while the dump fills the workspace: it stays within it, all ends, the next check cleans up"""
            good = self.hostile(ATTACKS['table'][0])
            p = self.launch('restore-check')
            deadline = time.monotonic() + 60
            while tool.Probe().space(WORK)[1] < 150 << 20:
                self.assertLess(time.monotonic(), deadline)
                time.sleep(0.02)
            p.kill()
            p.communicate(timeout=30)
            self.gone(60)
            self.assertNotEqual(os.listdir(WORK), [])
            self.assertIn('was interrupted', self.go(tool.RUN_FAILED, 'status'))
            self.untouched(good)
            self.assertEqual(os.listdir(WORK), [])

        def test_two_at_once(self):
            """[real] a second check while one restores: refused, and it takes nothing; the alarm of the first goes to the given command only"""
            self.hostile(ATTACKS['processor'][0])
            command, sink = f'{self.tmp}/alarm', f'{self.tmp}/sink'
            with open(command, 'w', encoding='ascii') as f:
                f.write(f'#!/bin/sh\ncat > {sink}\n')
            os.chmod(command, 0o755)
            p = self.launch('restore-check')
            while not os.listdir(WORK):
                time.sleep(0.02)
            self.go(tool.LOCKED, 'restore-check')
            self.assertEqual(len(os.listdir(WORK)), 1)
            p.terminate()
            out, _ = p.communicate(timeout=60)
            self.assertNotEqual(p.returncode, 0, out)
            self.gone()
            self.assertEqual(os.listdir(WORK), [])
            self.go(tool.RUN_FAILED, 'status', '--alarm', command)
            with open(sink, encoding='ascii') as f:
                self.assertIn('the last restore-check failed', f.read())

        @classmethod
        def tearDownClass(cls):
            print(f'memory: peak {number("memory.peak") >> 20} of {number("memory.max") >> 20} MiB', file=sys.stderr)

    for name, (_, message, _) in ATTACKS.items():
        def case(self, name=name):
            self.attacked(name)
        case.__doc__ = f'[real] code in the dump uses up what it can: {name.replace("_", " ")}'
        setattr(Limits, f'test_attack_{name}', case)
        if message == 'of the workspace were used':  # whatever PostgreSQL says then: a limit, never a bad dump
            def unwatched(self, name=name):
                self.attacked(name, watchdog=False, said='[')
            unwatched.__doc__ = f'[real] the same without the watch: {name.replace("_", " ")}'
            setattr(Limits, f'test_unwatched_{name}', unwatched)
    pg_harness.setUpModule()
    try:
        loader = unittest.defaultTestLoader
        suite = unittest.TestSuite([Limits(n) for n in names] if names else loader.loadTestsFromTestCase(Limits))
        return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1
    finally:
        pg_harness.tearDownModule()


def main():
    if sys.argv[1:2] == ['--inside']:
        child = os.fork()
        if not child:
            return inside(sys.argv[2:])
        while True:  # the first process of the container collects ended orphans, as an init does
            pid, status = os.wait()
            if pid == child:
                return os.waitstatus_to_exitcode(status)
    if len(sys.argv) < 2 or os.geteuid() == 0:
        sys.exit(__doc__)
    repo = os.path.realpath(f'{HERE}/../..')
    read_only = [x for p in ('/usr', '/etc/ld.so.cache', '/etc/passwd', '/etc/group') for x in ('-v', f'{p}:{p}:ro')]
    return subprocess.run([
        'docker', 'run', '--rm', '--pull=never', '--no-healthcheck', '--name', f'c1228-bk-limits-{os.getpid()}', '--label', 'cycle=20261228', '--read-only',
        '--network', 'none', '--user', f'{os.getuid()}:{os.getgid()}', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
        '--memory', str(MEMORY), '--memory-swap', str(MEMORY), '--cpus', '2', '--pids-limit', '300', '--shm-size', '1200m',  # the reserve is at least 1 GiB
        '--tmpfs', f'{WORK}:size={WORK_MIB}m,nr_inodes={FILES},mode=1777', '--tmpfs', '/tmp:size=600m,mode=1777,exec', *read_only,
        '-v', f'{repo}/tests/archive:/repo/tests/archive:ro', '-v', f'{repo}/tools/maintenance/archive:/repo/tools/maintenance/archive:ro',
        '-e', 'PYTHONDONTWRITEBYTECODE=1', '-e', 'PATH=/usr/bin:/bin', '--entrypoint', '/usr/bin/python3', sys.argv[1],
        '/repo/tests/archive/limits_harness.py', '--inside', *sys.argv[2:]], check=False).returncode


if __name__ == '__main__':
    sys.exit(main())
