#!/usr/bin/env python3
"""AFLDB-ISSUE-352: backup archive cases that need a mount an ordinary account cannot make.

    container_harness.py IMAGE      IMAGE: any local image with python3 3.11 or later; it is never pulled or changed

Runs four disposable containers (--rm, no network, no capabilities, uid 12345, this checkout read-only) whose /mnt/archive is
arranged by Docker, so the kernel's own answers are tested. Only the UUID of the device is made up. Not part of `npm test`.
"""
import os
import subprocess
import sys
import tempfile
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
POINT = '/mnt/archive'
CASES = {
    'full': ['--tmpfs', f'{POINT}:size=2m,mode=1777'],
    'read-only': [],
    'bind': ['-v', '{bind}:' + POINT],
    'absent': [],
}


def inside(case):
    import harness
    from harness import TODAY, tool

    class Mounted(harness.Case):
        def setUp(self):
            super().setUp()  # its archive in /dev/shm is replaced by the container's mount
            self.a['mount_point'] = POINT
            self.spec['uuids'] = {harness.UUID: os.stat(POINT).st_dev if os.path.exists(POINT) else 0}
            self.name = self.source(f'{TODAY}-022500', harness.dump_bytes('x', 3 << 20))

        def test_full(self):
            """[real] ENOSPC from a 2 MiB filesystem: first refused by the space check, then, without that check, part way"""
            os.mkdir(f'{POINT}/{self.managed}', 0o700)
            self.a['reserve_gib'] = 1
            with mock.patch.object(tool.Destination, 'free', lambda _: 1 << 50):
                self.go(0, '--destination', 'a', 'init')
            self.go(tool.NO_SPACE, 'run')
            self.assertIn('needed besides the reserve', self.output)
            with mock.patch.object(tool.Destination, 'free', lambda _: 1 << 50):
                self.go(tool.NO_SPACE, 'run')
            self.assertIn('No space left on device', self.output)
            for sub in ('dumps', 'receipts', 'incoming'):
                self.assertEqual(os.listdir(f'{POINT}/{self.managed}/{sub}'), [])
            self.assert_no_success()

        def test_read_only(self):
            """[real] a filesystem that Docker has mounted read-only: /sys, with a directory of its own as the managed one"""
            self.a.update(mount_point='/sys', managed_dir='kernel', fstype='sysfs')
            self.spec['uuids'] = {harness.UUID: os.stat('/sys').st_dev}
            self.go(tool.READ_ONLY, 'run')
            self.assert_no_success()

        def test_bind(self):
            """[real] a bind mount of a writable directory of the OS disk: refused, nothing written"""
            self.assertTrue(os.access(POINT, os.W_OK))
            before = harness.tree(POINT)
            self.go(tool.WRONG_DISK, 'run')
            self.assertIn('no filesystem is mounted', self.output)
            with mock.patch.object(tool.os, 'access', lambda *_: False):
                self.go(tool.ABSENT, 'run')
            self.assertEqual(harness.tree(POINT), before)
            self.assert_no_success()

        def test_absent(self):
            """[real] no mount and no directory"""
            self.go(tool.ABSENT, 'run')
            self.assertFalse(os.path.exists(POINT))
            self.assert_no_success()

    result = harness.unittest.TextTestRunner(verbosity=2).run(Mounted('test_' + case.replace('-', '_')))
    return 0 if result.wasSuccessful() else 1


def main():
    if sys.argv[1:2] == ['--inside']:
        return inside(sys.argv[2])
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    failed = 0
    repo = os.path.realpath(f'{HERE}/../..')
    with tempfile.TemporaryDirectory(prefix='afldb-bind-') as bind:
        os.chmod(bind, 0o777)
        for case, mounts in CASES.items():
            code = subprocess.run([
                'docker', 'run', '--rm', '--pull=never', '--no-healthcheck', '--name', f'c1228-bk-archive-{case}-{os.getpid()}', '--label', 'cycle=20261228',
                '--network', 'none', '--user', '12345:12345', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
                '-v', f'{repo}/tests/archive:/repo/tests/archive:ro',
                '-v', f'{repo}/tools/maintenance/archive:/repo/tools/maintenance/archive:ro',
                *(m.format(bind=bind) for m in mounts), '-e', 'PYTHONDONTWRITEBYTECODE=1', '--entrypoint', 'python3', sys.argv[1],
                '/repo/tests/archive/container_harness.py', '--inside', case], check=False).returncode
            print(f'{"PASS" if code == 0 else "FAIL"} {case} (exit {code})', flush=True)
            failed += code != 0
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
