#!/usr/bin/env python3
"""AFLDB-ISSUE-352: the archive tier. Copies already-verified database dumps into a managed directory on one or more other
physical disks of this host, which they may share with other data.

    afldb_archive.py [--config FILE] [--destination NAME] COMMAND

    run [--dry-run]                      copy new verified dumps, verify them, apply retention
    verify                               re-hash every archived dump
    restore-check [--name DUMP]          restore one dump into a throwaway PostgreSQL, query it, compare it with earlier ones
                  [--accept-change]      attended, with --name: it is right that this dump holds less than earlier ones
    status [--alarm COMMAND]             is every destination healthy? (exit code, status.json, optional alarm)
    init                                 attended, once per destination: directories and marker (needs --destination)
    decrypt-record --name DUMP --sha256 HEX
                                         record the owner's offline decryption test (needs --destination)

Without --destination, a command works on every destination in turn, each in a process of its own with a time limit, checks,
receipts, retention, state and result. A failure at one, or a device that never answers, does not stop the others, and the exit code
is 0 only when all succeeded.

It is an ADDITION: it reads the off-host pull's directory (tools/maintenance/offhost-pull.sh) and changes nothing there.
Operation, installation and limits: docs/runbooks/backup-archive.md. NOT a defence against root on this host.

How a write can only land in the right place:
  * the mount point must be a mount of a filesystem's own root ("/" in mountinfo). A plain directory, or a directory of another
    filesystem mounted there, is treated as "not mounted";
  * its device must be the one /dev/disk/by-uuid names for the configured UUID;
  * the PHYSICAL disks under it, through partitions, LVM, RAID and LUKS, must be known and must include none that lies under /,
    the source, the state or any configured path, nor any under another destination;
  * the marker file in the managed directory must name the same destination and UUID;
  * the managed directory is opened ONCE. Every later access is relative to that descriptor with O_NOFOLLOW, so when the
    filesystem goes away writes fail; they cannot fall through to the directory underneath the mount point;
  * outside the managed directory nothing on the shared filesystem is created, changed, deleted or listed.
How the other users of a shared filesystem are protected: a free-space reserve, a cap on everything this tool stores there, and
a cap on a single dump. Over any of them it refuses and alarms; it never deletes more to make room.

How a success can only be reported for a proven copy: copy to incoming/, fsync, read back from the disk and compare
hashes, rename into dumps/, and only then write the receipt. No receipt = not a backup. Pointers move after that.

The content of a dump is not trusted. The restore check restores and queries it as a database role without special rights, and every
PostgreSQL program that touches it is confined by the kernel (Landlock) to its own workspace: it can neither read nor write an
archive, the export, the source or the state.

What a dump can use up is limited by the kernel, not by watching it: the only place those programs can write to is a filesystem in memory
of a fixed size, in a control group with a memory, swap and process limit. The units provide both (TemporaryFileSystem=, MemoryMax=,
TasksMax=). The program does not assume them: it asks the kernel, and without them it refuses to read a dump at all.

Python standard library only. Must not run as root. There is no environment variable or option that relaxes a check.
"""
import argparse
import configparser
import contextlib
import copy
import ctypes
import datetime as dt
import errno
import fcntl
import hashlib
import json
import mmap
import os
import re
import resource
import select
import selectors
import shutil
import signal
import socket
import stat
import struct
import subprocess
import sys
import tempfile
import threading
import time
from zoneinfo import ZoneInfo

# ------------------------------------------------------------------------------------------------ exit codes
OK = 0
INTERNAL = 1            # unexpected error, or a result that could not be recorded
CONFIG = 2              # usage or configuration
ALARM_FAILED = 4        # status --alarm: a problem, and the alarm command failed
ABSENT = 11             # the filesystem is not mounted
WRONG_DISK = 12         # something is mounted, but it is not the configured destination
READ_ONLY = 13          # the managed directory is read-only
NO_SPACE = 14           # the free-space reserve would be used
DISK_IO = 15            # I/O error, or the disk went away during the run
OVER_LIMIT = 16         # this tool's own size limit, or the limit for one dump
NO_ANSWER = 17          # not finished within the time limit: the device may be hanging
SOURCE_MISSING = 20
SOURCE_STALE = 21
SOURCE_INVALID = 22     # a source dump failed its checksum, archive or name check
ARCHIVE_DAMAGED = 30    # an archived dump is missing or differs from its receipt
UNEXPECTED = 31         # an object in the managed directory that this tool did not write
HOLD = 32               # retention is on hold
NO_KEY = 40             # encryption is configured and cannot be performed
RESTORE_FAILED = 50
LIMITED = 51            # stopped at a limit for space, memory, output or time: says nothing about whether the dump is good
SHRUNK = 52             # the dump restores, but holds less than earlier ones: too few rows, or a table is empty
RUN_FAILED = 60         # status: the last operation failed or was interrupted
STALE_ARCHIVE = 61
STALE_VERIFY = 62
STALE_RESTORE = 63
STALE_DECRYPT = 64
UNUSUAL = 66            # status: a warning. A dump doubled in size, or 80 % of max_total_gib is used
LOCKED = 75

MELBOURNE = ZoneInfo('Australia/Melbourne')  # dump names carry the source host's local time (backup.sh)
DUMP_RE = re.compile(r'([a-z][a-z0-9_]*)-(\d{8})-(\d{6})\.dump')
TEMP_RE = re.compile(r'\.tmp-\d{8}T\d{6}Z-\d+-[A-Za-z0-9_.-]+')
HEX64 = re.compile(r'[0-9a-f]{64}')
SUBDIRS = ('incoming', 'dumps', 'receipts', 'restores', 'quarantine')
MARKER = 'afldb-archive-destination.json'
LATEST = 'latest-verified.json'
RESTORED = 'latest-restore-verified.json'
CHUNK = 1 << 20
GIB = 1 << 30
# Time limits per destination, in seconds. Together with --wait they must fit into TimeoutStartSec= of the units.
OPERATION_SECONDS, OPERATION_GRACE = 2 * 3600, 75  # stopping the PostgreSQL of a restore check takes up to 60
PROBE_SECONDS, PROBE_GRACE = 60, 5                 # status
ROWS_KEPT = 512 << 10                              # the row counts of all tables in a record, which is read up to 1 MiB
DIFFERENCES_KEPT = 256 << 10                       # an accepted list of differences, in the same record
LOG_READ = 64 << 10                                # the end of the log of the temporary PostgreSQL
START_SECONDS = 60                                 # for the start of the temporary PostgreSQL, before any of the dump is in it
STDERR_KEPT, STDOUT_KEPT = 64 << 10, 64 << 20      # what is kept of the output of a child process
WORK_FULL = 0.9                                    # a restore is stopped when this much of the workspace is used
WORK_GONE = 0.99                                   # a failure with more than this in use is put down to the full workspace
MAX_BYTES_DROP = 20                                # percent; how much smaller than earlier ones the dump file may be
RESTORE_ROLE = 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS'


class ArchiveError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


class Busy(ArchiveError):
    """Another operation holds the lock."""


def now():
    return int(time.time())


def iso(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def log(message):
    print(f'{iso(now())} afldb-archive: {message}', flush=True)


# ------------------------------------------------------------------------------------------------ configuration
class Config:
    INTS = {  # key: (default, minimum)
        'export_reserve_gib': (10, 0), 'max_dump_mib': (300, 1), 'max_expanded_mib': (4096, 1),
        'max_work_mib': (4096, 64), 'max_memory_mib': (6144, 64), 'memory_reserve_mib': (4096, 0), 'max_restore_minutes': (30, 1),
        'max_processes': (100, 10), 'max_work_files': (204800, 1000), 'max_drop_percent': (2, 0),
        'export_keep': (30, 1), 'max_export_gib': (5, 1), 'keep_daily': (30, 1), 'keep_weekly': (12, 0),
        'keep_monthly': (12, 0),
        'keep_yearly': (5, 0), 'max_delete_per_run': (7, 1), 'max_source_age_hours': (30, 1),
        'max_archive_age_hours': (30, 1), 'max_verify_age_hours': (30, 1), 'max_restore_age_hours': (36, 1),
        'max_decrypt_age_days': (100, 1),
    }
    PATHS = ('source_dir', 'state_dir', 'work_dir', 'pg_bindir', 'restore_checks')
    STRINGS = ('database', 'encryption')
    PLACE = ('mount_point', 'managed_dir', 'fstype', 'uuid')
    LIMITS = ('reserve_gib', 'max_total_gib')  # no default: they depend on what else lives there
    OPTIONAL = ('gpg_key_file', 'gpg_fingerprint', 'forbid_devices_of', 'export_dir')

    def __init__(self, path):
        try:
            with open(path, encoding='utf-8') as f:
                st = os.fstat(f.fileno())
                if st.st_uid not in (0, os.geteuid()) or st.st_mode & 0o022:
                    raise ArchiveError(CONFIG, f'{path} must belong to root and not be writable by group or others')
                parser = configparser.ConfigParser(interpolation=None, default_section='\0none')
                parser.read_file(f)
        except (OSError, UnicodeDecodeError, configparser.Error) as e:
            raise ArchiveError(CONFIG, f'cannot read {path}: {e}') from None
        if not parser.has_section('archive'):
            raise ArchiveError(CONFIG, 'no [archive] section')
        raw = dict(parser['archive'])
        known = {*self.INTS, *self.PATHS, *self.STRINGS, *self.OPTIONAL}
        if set(raw) - known:
            raise ArchiveError(CONFIG, f'unknown settings: {sorted(set(raw) - known)}')
        missing = [k for k in (*self.PATHS, *self.STRINGS) if not raw.get(k)]
        if missing:
            raise ArchiveError(CONFIG, f'missing settings: {missing}')
        for key, (default, minimum) in self.INTS.items():
            setattr(self, key, self.whole(key, raw.get(key, str(default)), minimum))
        for key in (*self.PATHS, *self.STRINGS, *self.OPTIONAL):
            setattr(self, key, raw.get(key, ''))
        self.forbid = [p.strip() for p in self.forbid_devices_of.split(',') if p.strip()]
        for p in (*(getattr(self, k) for k in self.PATHS), *self.forbid,
                  *filter(None, (self.gpg_key_file, self.export_dir))):
            self.absolute(p)
        if not re.fullmatch(r'[a-z][a-z0-9_]*', self.database):
            raise ArchiveError(CONFIG, 'database must be a plain name')
        if self.encryption not in ('gpg', 'none'):
            raise ArchiveError(CONFIG, 'encryption must be gpg or none')
        self.gpg_fingerprint = self.gpg_fingerprint.replace(' ', '').upper()
        if self.encryption == 'gpg' and not (self.gpg_key_file and re.fullmatch(r'[0-9A-F]{40}', self.gpg_fingerprint)):
            raise ArchiveError(CONFIG, 'encryption = gpg needs gpg_key_file and the full 40-digit gpg_fingerprint')
        if self.export_dir and self.encryption != 'gpg':
            raise ArchiveError(CONFIG, 'export_dir needs encryption = gpg: nothing leaves this host unencrypted')
        self.destinations = {}
        for section in parser.sections():
            if section != 'archive':
                m = re.fullmatch(r'destination:([a-z][a-z0-9-]*)', section)
                if not m:
                    raise ArchiveError(CONFIG, f'unknown section [{section}]')
                self.destinations[m[1]] = self.destination(m[1], dict(parser[section]))
        if not self.destinations or len({d['uuid'] for d in self.destinations.values()}) != len(self.destinations):
            raise ArchiveError(CONFIG, 'at least one [destination:name] is needed, each with its own uuid')

    def destination(self, name, d):
        if set(d) != {*self.PLACE, *self.LIMITS}:
            raise ArchiveError(CONFIG, f'[destination:{name}] needs exactly: {", ".join((*self.PLACE, *self.LIMITS))}')
        self.absolute(d['mount_point'])
        if d['mount_point'] == '/' or not re.fullmatch(r'[a-z][a-z0-9-]*', d['managed_dir']):
            raise ArchiveError(CONFIG, f'[destination:{name}] mount_point must not be / and managed_dir must be one plain name')
        if not re.fullmatch(r'[0-9A-Fa-f-]{8,40}', d['uuid']) or not d['fstype']:
            raise ArchiveError(CONFIG, f'[destination:{name}] uuid or fstype is not usable')
        return {**d, **{k: self.whole(k, d[k], 1) for k in self.LIMITS}}

    def at(self, name):
        """This configuration for one destination, with a state directory of its own."""
        c = copy.copy(self)
        for key, value in self.destinations[name].items():
            setattr(c, key, value)
        c.name, c.managed, c.dest_state = name, f'{c.mount_point}/{c.managed_dir}', f'{self.state_dir}/dest-{name}'
        c.others = [d['mount_point'] for n, d in self.destinations.items() if n != name]
        return c

    @staticmethod
    def whole(key, value, minimum):
        if not re.fullmatch(r'\d{1,6}', value) or int(value) < minimum:
            raise ArchiveError(CONFIG, f'{key} must be a whole number of at least {minimum}')
        return int(value)

    @staticmethod
    def absolute(path):
        if not path.startswith('/') or os.path.normpath(path) != path:
            raise ArchiveError(CONFIG, f'not a plain absolute path: {path}')


# ------------------------------------------------------------------------------------------------ files
def write_all(fd, data):
    view = memoryview(data)
    while view:
        view = view[os.write(fd, view):]


def write_json(dirfd, name, record, tag, mode=0o600):
    write_atomic(dirfd, name, (json.dumps(record, indent=1, sort_keys=True) + '\n').encode(), tag, mode)


def write_atomic(dirfd, name, data, tag, mode):
    """Atomic: a reader sees the old record or the new one, and a failure raises."""
    tmp = f'.tmp-{tag}-{name}'
    with contextlib.suppress(FileNotFoundError):
        os.unlink(tmp, dir_fd=dirfd)
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, mode, dir_fd=dirfd)
    try:
        os.fchmod(fd, mode)  # the umask must not decide it
        write_all(fd, data)
        os.fsync(fd)
    finally:
        os.close(fd)
    os.rename(tmp, name, src_dir_fd=dirfd, dst_dir_fd=dirfd)
    os.fsync(dirfd)


def read_json(dirfd, name):
    """The record, None when there is no such file, ValueError when it is not a JSON object."""
    try:
        fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW, dir_fd=dirfd)
    except FileNotFoundError:
        return None
    with os.fdopen(fd, 'rb') as f:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise ValueError(f'{name} is not a regular file')
        record = json.loads(f.read(1 << 20))
    if not isinstance(record, dict):
        raise ValueError(f'{name} is not a record')
    return record


def open_regular(dirfd, name, flags=0):
    fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK | flags, dir_fd=dirfd)
    if not stat.S_ISREG(os.fstat(fd).st_mode):
        os.close(fd)
        raise OSError(errno.EINVAL, 'not a regular file', name)
    return fd


def read_back(dirfd, name):
    """(sha256, bytes, method) of the bytes on the disk.

    O_DIRECT bypasses the page cache, so the kernel must ask the device. Where the filesystem has no O_DIRECT the cached pages
    are dropped by request, which the kernel may ignore. Neither proves the platter: a drive may answer from its own cache.
    """
    method = 'o_direct'
    try:
        fd = open_regular(dirfd, name, os.O_DIRECT)
    except OSError as e:
        if e.errno != errno.EINVAL:
            raise
        fd, method = open_regular(dirfd, name), 'fadvise'
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
    digest, total = hashlib.sha256(), 0
    buffer = mmap.mmap(-1, CHUNK)  # page-aligned, as O_DIRECT requires
    try:
        size = os.fstat(fd).st_size  # the end is found by size: O_DIRECT must not be asked to read at an unaligned offset
        while total < size and (n := os.readv(fd, [buffer])):
            stop_if_asked()
            digest.update(memoryview(buffer)[:n])
            total += n
    finally:
        os.close(fd)
    return digest.hexdigest(), total, method


def clean_env(**extra):
    """No PG*, GNUPGHOME or other inherited routing for child processes."""
    return {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C.UTF-8', 'TZ': 'UTC', **extra}


SHORTAGE = (errno.EAGAIN, errno.ENOMEM)


def plain(text):
    """Text that a dump may have had a hand in, fit for a log line, a record or a mail."""
    return re.sub(r'[^ -~]', '?', text)[:300]


def command(argv, what, code, timeout=3600, space=None, limit=STDOUT_KEPT, sink=None, stdin=subprocess.DEVNULL, data=None, **kwargs):
    """Standard output of a child process, or with sink nothing: each block goes to sink() instead.

    Whatever the child does, this process keeps a bounded amount of its output, and space.check() is asked several times a second.
    """
    deadline, total, out, err = time.monotonic() + timeout, 0, [], b''
    try:
        p = subprocess.Popen(argv, env=clean_env(), stdin=subprocess.PIPE if data else stdin, stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, **kwargs)
    except (OSError, subprocess.SubprocessError) as e:
        short = getattr(e, 'errno', None) in SHORTAGE  # of processes or memory: says nothing about the dump
        raise ArchiveError(LIMITED if short else code, f'{what}: {e}') from None
    try:
        with selectors.DefaultSelector() as ready:
            if data:  # a few lines, less than a pipe holds
                with contextlib.suppress(BrokenPipeError), p.stdin:
                    p.stdin.write(data)
            for stream in (p.stdout, p.stderr):
                ready.register(stream, selectors.EVENT_READ)
            while ready.get_map() or p.poll() is None:
                stop_if_asked()
                if time.monotonic() > deadline:
                    raise ArchiveError(LIMITED, f'{what}: not finished within {timeout} s')
                if space:
                    space.check()
                if not ready.get_map():
                    time.sleep(0.02)
                for key, _ in ready.select(0.1):
                    block = os.read(key.fd, CHUNK)
                    if not block:
                        ready.unregister(key.fileobj)
                    elif key.fileobj is p.stderr:  # the start, and the end
                        err += block
                        err = err if len(err) <= STDERR_KEPT else err[:STDERR_KEPT // 2] + err[-STDERR_KEPT // 2:]
                    else:
                        total += len(block)
                        if total > limit:
                            raise ArchiveError(LIMITED, f'{what}: more than {limit} bytes of output')
                        (sink or out.append)(block)
    finally:
        if p.poll() is None:
            p.kill()
        p.wait()
        p.stdout.close()
        p.stderr.close()
    if p.returncode != 0:
        text = err.decode('utf-8', 'replace')
        lines = text.strip().splitlines()
        lines = [line for line in lines if 'error' in line.lower()][:3] or lines[-3:]
        said = f'{what} failed (exit {p.returncode}): {" | ".join(map(plain, lines))}'
        cause = space and space.cause(text)
        raise ArchiveError(LIMITED if cause else code, f'{said} [{cause}]' if cause else said)
    return b''.join(out).decode('utf-8', 'replace')


libc = ctypes.CDLL(None, use_errno=True)
libc.syscall.restype = ctypes.c_long
# Landlock (linux/landlock.h): system call numbers, and access rights as of its version 3, the first that covers truncation
LANDLOCK_CREATE, LANDLOCK_ADD, LANDLOCK_RESTRICT = 444, 445, 446
EXECUTE, WRITE_FILE, READ_FILE, READ_DIR, TRUNCATE, ALL_RIGHTS = 1, 2, 4, 8, 1 << 14, (1 << 15) - 1
READABLE = ('/usr', '/etc/ld.so.cache', '/etc/passwd', '/etc/group', '/etc/nsswitch.conf', '/etc/localtime', '/etc/ssl/openssl.cnf',
            '/dev/urandom')


def kernel(function, *args):
    result = function(*(ctypes.c_long(a) if isinstance(a, int) else a for a in args))
    if result < 0:
        raise OSError(ctypes.get_errno(), os.strerror(ctypes.get_errno()))
    return result


@contextlib.contextmanager
def confined(cfg, *writable):
    """A preexec_fn for the programs that handle the content of a dump, and for all that they start.

    The kernel then refuses them every file except the system's programs and libraries (read) and the given directories (write),
    whatever the account could otherwise do. They also lose this program's capability. Not covered by Landlock: changing the mode
    or times of a file by its path; the archive would refuse such a directory and alarm.
    """
    rules = -1
    try:
        try:
            if kernel(libc.syscall, LANDLOCK_CREATE, None, 0, 1) < 3:
                raise OSError(errno.ENOSYS, 'its Landlock is too old')
            rules = kernel(libc.syscall, LANDLOCK_CREATE, struct.pack('=Q', ALL_RIGHTS), 8, 0)
            for path, rights in (*((p, EXECUTE | READ_FILE | READ_DIR) for p in (*READABLE, cfg.pg_bindir)),
                                 ('/dev/null', READ_FILE | WRITE_FILE | TRUNCATE), *((p, ALL_RIGHTS) for p in writable)):
                with contextlib.suppress(FileNotFoundError):
                    fd = os.open(path, os.O_PATH)
                    try:
                        if not stat.S_ISDIR(os.fstat(fd).st_mode):
                            rights &= EXECUTE | READ_FILE | WRITE_FILE | TRUNCATE
                        kernel(libc.syscall, LANDLOCK_ADD, rules, 1, struct.pack('=Qi', rights, fd), 0)
                    finally:
                        os.close(fd)
        except OSError as e:
            raise ArchiveError(CONFIG, f'this kernel cannot confine the programs that read a dump: {e}') from None

        def enter():
            core = 0 if resource.getrlimit(resource.RLIMIT_CORE)[1] == 0 else 1  # 1 also stops a dump to the crash reporter
            resource.setrlimit(resource.RLIMIT_CORE, (core, core))
            kernel(libc.prctl, 1, int(signal.SIGKILL), 0, 0, 0)  # PR_SET_PDEATHSIG: end with this program
            kernel(libc.prctl, 38, 1, 0, 0, 0)  # PR_SET_NO_NEW_PRIVS
            kernel(libc.prctl, 47, 4, 0, 0, 0)  # PR_CAP_AMBIENT, PR_CAP_AMBIENT_CLEAR_ALL
            kernel(libc.syscall, LANDLOCK_RESTRICT, rules, 0)
        yield enter
    finally:
        if rules >= 0:
            os.close(rules)


def table_data_entries(cfg, fd, code, space):
    """How many tables the dump says it holds data for.

    The table of contents is at the START of a dump, so listing it does not notice a missing end. Turning the whole dump into SQL,
    which goes nowhere, reads and decompresses every block. It is counted: a small file can expand to almost anything.
    """
    with confined(cfg) as enter:
        os.lseek(fd, 0, os.SEEK_SET)
        command([f'{cfg.pg_bindir}/pg_restore', '--file=-'], 'reading the whole dump', code, space=space, limit=cfg.max_expanded_mib << 20,
                sink=len, stdin=fd, preexec_fn=enter)
        os.lseek(fd, 0, os.SEEK_SET)
        listing = command([f'{cfg.pg_bindir}/pg_restore', '--list'], 'pg_restore --list', code, space=space, stdin=fd, preexec_fn=enter)
    return sum(1 for line in listing.splitlines() if re.match(r'\d+; \d+ \d+ TABLE DATA ', line))


# ------------------------------------------------------------------------------------------------ disk identity
class Probe:
    """What the kernel and udev say. The test harness replaces this class; the program has no other seam."""

    def mounts(self):
        rows = []
        with open('/proc/self/mountinfo', encoding='utf-8', errors='surrogateescape') as f:
            for line in f:
                left, _, right = line.partition(' - ')
                a, b = left.split(), right.split()
                path = re.sub(r'\\([0-7]{3})', lambda m: chr(int(m[1], 8)), a[4])
                major, minor = a[2].split(':')
                rows.append({'dev': os.makedev(int(major), int(minor)), 'root': a[3], 'path': path, 'fstype': b[0]})
        return rows

    def uuid_device(self, uuid):
        try:
            return os.stat(f'/dev/disk/by-uuid/{uuid}').st_rdev
        except FileNotFoundError:
            return None

    def physical_disks(self, dev):
        """Kernel names of the whole disks under a device (through partitions, LVM, RAID and LUKS). Empty = not known."""
        node = os.path.realpath(f'/sys/dev/block/{os.major(dev)}:{os.minor(dev)}')
        if not os.path.isdir(node):
            return set()
        slaves = os.listdir(f'{node}/slaves') if os.path.isdir(f'{node}/slaves') else []
        if slaves:
            found = set()
            for s in slaves:
                with open(f'/sys/class/block/{s}/dev', encoding='ascii') as f:
                    major, minor = f.read().strip().split(':')
                below = self.physical_disks(os.makedev(int(major), int(minor)))
                if not below:
                    return set()  # one member that is not known makes the whole answer unusable
                found |= below
            return found
        if os.path.exists(f'{node}/partition'):
            node = os.path.dirname(node)
        return {os.path.basename(node)}

    def space(self, path):
        """(size, used) in bytes of the filesystem at path. Size 0 = a filesystem in memory without a limit."""
        v = os.statvfs(path)
        return v.f_blocks * v.f_frsize, (v.f_blocks - v.f_bfree) * v.f_frsize

    def files(self, path):
        """(limit, free) of the number of files on the filesystem at path. Limit 0 = none."""
        v = os.statvfs(path)
        return v.f_files, v.f_ffree

    def limits(self):
        """The smallest memory, swap and process limit of this control group and those above it. None = no limit."""
        found = {'memory.max': None, 'memory.swap.max': None, 'pids.max': None}
        for group in self._groups():
            for name in found:
                with contextlib.suppress(FileNotFoundError), open(f'{group}/{name}', encoding='ascii') as f:
                    value = f.read().strip()
                    if value != 'max':
                        found[name] = int(value) if found[name] is None else min(found[name], int(value))
        return tuple(found.values())

    def out_of_memory(self):
        """How many processes of this control group the kernel has ended because its memory limit was reached."""
        return self._event('memory.events', 'oom_kill ')

    def out_of_processes(self):
        """How often the kernel has refused this control group a new process because its limit was reached."""
        return self._event('pids.events', 'max ')

    def _event(self, file, key):
        for group in self._groups()[:1]:
            with contextlib.suppress(FileNotFoundError), open(f'{group}/{file}', encoding='ascii') as f:
                return sum(int(line.split()[1]) for line in f if line.startswith(key))
        return 0

    def available(self):
        with open('/proc/meminfo', encoding='ascii') as f:
            return next(int(line.split()[1]) << 10 for line in f if line.startswith('MemAvailable:'))

    @staticmethod
    def _groups():
        with open('/proc/self/cgroup', encoding='utf-8') as f:
            path = next((line.strip()[3:] for line in f if line.startswith('0::/')), None)
        if path is None:
            return []
        parts = [p for p in path.split('/') if p]
        return ['/'.join(['/sys/fs/cgroup', *parts[:n]]) for n in range(len(parts), -1, -1)]


class Workspace:
    """The only place that the programs which read a dump can write to, and what they can use up.

    The bound is the kernel's: a full filesystem gives ENOSPC, a full control group ends a process of that group, and neither
    reaches another filesystem. check() comes second. It stops earlier, says why, and keeps the time limit.
    """

    def __init__(self, cfg, probe):
        self.cfg, self.probe, self.peak = cfg, probe, 0
        here = [m for m in probe.mounts() if m['path'] == cfg.work_dir]
        if not here or here[-1]['root'] != '/' or here[-1]['fstype'] != 'tmpfs':
            raise ArchiveError(CONFIG, f'{cfg.work_dir} is not a filesystem in memory of its own: no dump is read without that limit')
        self.size = probe.space(cfg.work_dir)[0]
        if not 0 < self.size <= cfg.max_work_mib << 20:
            raise ArchiveError(CONFIG, f'the filesystem at {cfg.work_dir} has {self.size} bytes; it needs a limit of at most max_work_mib')
        files = probe.files(cfg.work_dir)[0]
        if not 0 < files <= cfg.max_work_files:
            raise ArchiveError(CONFIG, f'the filesystem at {cfg.work_dir} takes {files} files; it needs a limit of at most max_work_files')
        memory, swap, processes = probe.limits()
        if memory is None or memory > cfg.max_memory_mib << 20 or swap != 0 or processes is None \
                or processes > cfg.max_processes:
            raise ArchiveError(CONFIG, 'this process needs a control group with a memory limit of at most max_memory_mib, no swap and at '
                               f'most max_processes processes; it has {memory}, {swap}, {processes}')
        self.memory, self.ended, self.refused, self.server_log = memory, probe.out_of_memory(), probe.out_of_processes(), None
        self.begin()

    def begin(self):
        self.deadline = time.monotonic() + self.cfg.max_restore_minutes * 60

    def room(self, need):
        if need > self.size * WORK_FULL - self.probe.space(self.cfg.work_dir)[1]:
            raise ArchiveError(LIMITED, f'the restore needs about {need} bytes, the workspace has {self.size}: raise its limits')
        if self.probe.available() < self.memory + (self.cfg.memory_reserve_mib << 20):
            raise ArchiveError(LIMITED, 'this host has too little free memory for a restore now; nothing was started')

    def check(self):
        self.peak = max(self.peak, self.probe.space(self.cfg.work_dir)[1])
        if self.peak > self.size * WORK_FULL:
            raise ArchiveError(LIMITED, f'{self.peak} of {self.size} bytes of the workspace were used')
        if self.probe.available() < self.cfg.memory_reserve_mib << 19:  # half: the restore itself has taken its share
            raise ArchiveError(LIMITED, 'this host is running out of memory')
        if time.monotonic() > self.deadline:
            raise ArchiveError(LIMITED, f'not finished within {self.cfg.max_restore_minutes} minutes')

    def cause(self, text):
        """Why a failure was the limit and not the dump, or None. The dump can put these words there itself; it fails either way.

        check() can miss the moment, and PostgreSQL does not always name the reason, so the workspace is measured here as well. Only a
        full one counts: a bad dump stays a bad dump when much of the space happens to be used.
        """
        if self.probe.out_of_memory() > self.ended:
            return 'the memory limit was reached'
        if self.probe.out_of_processes() > self.refused:  # initdb, for one, then says that it found no PostgreSQL
            return 'the process limit was reached'
        said = re.search(r'No space left on device|wrote only \d+ of \d+ bytes|Check free disk space|exceeds temp_file_limit|out of (shared )?memory|'
                         'Resource temporarily unavailable|Cannot allocate memory', '\n'.join([text, *self.server_ended()]))
        if said:
            return f'a limit was reached: {said[0]}'
        size, used = self.probe.space(self.cfg.work_dir)
        full = used > size * WORK_GONE or not self.probe.files(self.cfg.work_dir)[1]
        return 'the workspace was full' if full else None

    def server_ended(self):
        """Why processes of the temporary PostgreSQL ended, in its own words: its client only learns that the connection was lost.

        A dump can have a message of its own logged, but not as such a line: PostgreSQL indents every further line of a message.
        """
        if not self.server_log:
            return []
        with open(self.server_log, 'rb') as f:
            f.seek(max(0, os.fstat(f.fileno()).st_size - LOG_READ))
            if f.tell():
                f.readline(LOG_READ)  # the rest of a line, which may be from the dump
            return re.findall(r'^\S+ \S+ \S+ \[\d+\] ((?:FATAL|PANIC): .*)', f.read(LOG_READ).decode('utf-8', 'replace'), re.M)


class Destination:
    """The managed directory on the identified filesystem, held open by descriptor."""

    def __init__(self, cfg, probe, initialising=False):
        self.cfg, self.probe, self.name = cfg, probe, cfg.name
        self.fds = {}
        mounted = [m for m in probe.mounts() if m['path'] == cfg.mount_point]
        if not mounted or mounted[-1]['root'] != '/':
            raise ArchiveError(ABSENT, f'no filesystem is mounted at {cfg.mount_point}')
        mount = mounted[-1]  # the topmost mount is the one a path reaches
        try:
            self._open(mount, initialising)
        except BaseException:
            self.close()
            raise

    def _open(self, mount, initialising):
        cfg, probe = self.cfg, self.probe
        mount_fd = self.fds['mount'] = os.open(cfg.mount_point, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        self.dev = os.fstat(mount_fd).st_dev
        if self.dev != mount['dev']:
            raise ArchiveError(WRONG_DISK, f'{cfg.mount_point} is not on the device that is mounted there')
        ours = self._physical(self.dev, cfg.mount_point)
        for path in ('/', cfg.source_dir, cfg.state_dir, *cfg.forbid):
            try:
                other = os.stat(path).st_dev
            except OSError as e:
                raise ArchiveError(CONFIG, f'cannot check the device of {path}: {e.strerror}') from None
            self._separate(ours, other, path)
        for m in probe.mounts():  # another destination counts only while it is mounted
            if m['path'] in cfg.others and m['root'] == '/':
                self._separate(ours, m['dev'], m['path'])
        if probe.uuid_device(cfg.uuid) != self.dev:
            raise ArchiveError(WRONG_DISK, f'the filesystem at {cfg.mount_point} does not have the configured UUID')
        if mount['fstype'] != cfg.fstype:
            raise ArchiveError(WRONG_DISK, f'filesystem type is {mount["fstype"]}, expected {cfg.fstype}')
        self.root = self._subdir(mount_fd, cfg.managed_dir, 'root')
        expected = {'format': 'afldb-archive-destination/1', 'destination': self.name, 'uuid': cfg.uuid}
        if initialising:
            if os.listdir(self.root):
                raise ArchiveError(UNEXPECTED, 'the managed directory is not empty; nothing was changed')
            for d in SUBDIRS:
                os.mkdir(d, 0o700, dir_fd=self.root)
            write_json(self.root, MARKER, expected, run_id(), 0o400)
        try:
            marker = read_json(self.root, MARKER)
        except (OSError, ValueError):
            marker = None
        if marker != expected:
            raise ArchiveError(WRONG_DISK, f'the marker file does not identify destination "{self.name}"')
        extra = {n for n in os.listdir(self.root) if not TEMP_RE.fullmatch(n)} - {MARKER, LATEST, RESTORED, *SUBDIRS}
        if extra:
            raise ArchiveError(UNEXPECTED, f'{len(extra)} unexpected object(s) in the managed directory')
        for d in SUBDIRS:
            self._subdir(self.root, d, d)

    def _physical(self, dev, path):
        disks = self.probe.physical_disks(dev)
        if not disks:
            raise ArchiveError(WRONG_DISK, f'the physical disk under {path} cannot be determined')
        return disks

    def _separate(self, ours, other, path):
        if other == self.dev or ours & self._physical(other, path):
            raise ArchiveError(WRONG_DISK, f'{self.cfg.mount_point} is on the same physical disk as {path}')

    def _subdir(self, parent, name, key):
        try:
            fd = self.fds[key] = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
        except OSError as e:
            raise ArchiveError(WRONG_DISK, f'managed directory {name}: {e.strerror}') from None
        # This directory, not the mount: systemd's ProtectSystem=strict makes everything around the managed directory read-only.
        if os.fstatvfs(fd).f_flag & os.ST_RDONLY:
            raise ArchiveError(READ_ONLY, f'managed directory {name} is read-only')
        st = os.fstat(fd)
        if st.st_dev != self.dev or st.st_uid != os.geteuid() or st.st_mode & 0o077:
            raise ArchiveError(WRONG_DISK, f'managed directory {name} must be on this filesystem, owned by this account, mode 0700')
        return fd

    def __getitem__(self, key):
        return self.fds[key]

    def close(self):
        for fd in self.fds.values():
            with contextlib.suppress(OSError):
                os.close(fd)
        self.fds = {}

    def recheck(self):
        """The path still leads to the directory held open: nothing was unmounted or replaced meanwhile."""
        try:
            here, path = os.fstat(self.root), os.stat(self.cfg.managed, follow_symlinks=False)
            same = (here.st_dev, here.st_ino) == (path.st_dev, path.st_ino)
            same = same and self.probe.uuid_device(self.cfg.uuid) == self.dev
        except OSError:
            same = False
        if not same:
            raise ArchiveError(DISK_IO, 'the destination was removed or replaced during the run')

    def free(self):
        v = os.fstatvfs(self.root)
        return v.f_bavail * v.f_frsize

    def used(self):
        """Bytes of everything this tool holds here, quarantine included."""
        return sum(os.stat(n, dir_fd=self[key], follow_symlinks=False).st_size for key in SUBDIRS for n in os.listdir(self[key]))

    def own_file(self, key, name):
        """lstat of a file this tool may move or delete, or an error: regular, ours, one link, on this disk."""
        st = os.stat(name, dir_fd=self[key], follow_symlinks=False)
        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.geteuid() or st.st_nlink != 1 or st.st_dev != self.dev:
            raise ArchiveError(UNEXPECTED, f'{key}/{name} is not a plain file of this tool; nothing was removed')
        return st

    def tidy(self, tag):
        """Recover from an interrupted run. The caller holds the lock, so no other run owns a temporary file."""
        for key in ('root', 'incoming', 'receipts', 'restores'):
            for name in os.listdir(self[key]):
                if TEMP_RE.fullmatch(name):
                    self.own_file(key, name)
                    os.unlink(name, dir_fd=self[key])
                    log(f'removed the temporary file of an interrupted run: {key}/{name}')
                elif key == 'incoming':
                    raise ArchiveError(UNEXPECTED, 'unexpected object in incoming/')
        for name in os.listdir(self['receipts']):
            if name.endswith('.deleting'):  # an interrupted deletion: finish it, or put the receipt back
                self.own_file('receipts', name)
                stored = name.removesuffix('.json.deleting')
                if stored in os.listdir(self['dumps']):
                    os.rename(name, f'{stored}.json', src_dir_fd=self['receipts'], dst_dir_fd=self['receipts'])
                else:
                    os.unlink(name, dir_fd=self['receipts'])
        receipts = set(os.listdir(self['receipts']))
        for name in os.listdir(self['dumps']):
            if stored_name(self.cfg, name) and f'{name}.json' not in receipts:
                self.quarantine(name, tag, 'it has no completion receipt')

    def quarantine(self, stored, tag, why):
        """Set aside, never delete. The name gets the run id, so nothing is overwritten."""
        for key, name in (('receipts', f'{stored}.json'), ('dumps', stored)):
            if name in os.listdir(self[key]):
                self.own_file(key, name)
                os.rename(name, f'{name}.{tag}', src_dir_fd=self[key], dst_dir_fd=self['quarantine'])
        log(f'quarantined {stored}: {why}')

    def entries(self):
        """(valid entries by dump name, problems). An entry is a receipt AND a dump of the size the receipt states."""
        good, problems = {}, []
        for name in os.listdir(self['receipts']):
            if name.endswith('.deleting') or TEMP_RE.fullmatch(name):
                continue  # left by an interrupted run; the next run or verify settles it
            stored = name.removesuffix('.json')
            source = stored_name(self.cfg, stored)
            if not name.endswith('.json') or not source:
                raise ArchiveError(UNEXPECTED, 'unexpected object in receipts/')
            try:
                r = read_json(self['receipts'], name)
                if (r['format'], r['name'], r['stored']) != ('afldb-archive-receipt/1', source, stored) \
                        or not all(HEX64.fullmatch(r[k]) for k in ('source_sha256', 'stored_sha256')):
                    raise ValueError('it does not describe this dump')
                if self.own_file('dumps', stored).st_size != r['stored_bytes']:
                    raise ValueError('the dump does not have the recorded size')
                if source in good:
                    raise ValueError('the same dump is archived twice')
                good[source] = r
            except (KeyError, TypeError, ValueError, FileNotFoundError) as e:
                problems.append((stored, str(e)))
        for name in os.listdir(self['dumps']):
            if not stored_name(self.cfg, name):
                raise ArchiveError(UNEXPECTED, 'unexpected object in dumps/')
        return good, problems

    def proofs(self, entries):
        """({name: record} of dumps that were restored, the same of dumps that the owner decrypted), each for the bytes archived now."""
        found = {'afldb-archive-restore/1': {}, 'afldb-archive-decrypt/1': {}}
        for file in sorted(os.listdir(self['restores'])):
            if not file.endswith('.json') or TEMP_RE.fullmatch(file):
                continue
            with contextlib.suppress(OSError, ValueError, KeyError, TypeError):  # a record that cannot be read proves nothing
                r = read_json(self['restores'], file)
                if entries[r['name']]['source_sha256'] == r['source_sha256']:
                    found[r['format']][r['name']] = r
        return tuple(found.values())

    def pointer(self, name):
        try:
            return read_json(self.root, name) or {}
        except ValueError:
            return {}


def stored_name(cfg, name):
    """The dump name for 'x.dump' or 'x.dump.gpg' of the configured database, else None."""
    m = DUMP_RE.fullmatch(name.removesuffix('.gpg'))
    return m[0] if m and m[1] == cfg.database else None


def stamp_epoch(name):
    """Epoch of the local time in a dump name, or None when that time does not exist. A repeated hour reads as the first."""
    m = DUMP_RE.fullmatch(name)
    try:
        local = dt.datetime.strptime(m[2] + m[3], '%Y%m%d%H%M%S').replace(tzinfo=MELBOURNE)
    except ValueError:
        return None
    epoch = int(local.timestamp())
    back = dt.datetime.fromtimestamp(epoch, MELBOURNE)
    return epoch if back.replace(tzinfo=None) == local.replace(tzinfo=None) else None


def retained(cfg, names):
    """The names to keep: the last dump of each of the newest N days, ISO weeks, months and years that HAVE a dump.

    Counting periods that have a dump, not calendar time, means a gap in backups never makes retention delete more.
    """
    keep = set()
    dates = {n: dt.datetime.strptime(DUMP_RE.fullmatch(n)[2], '%Y%m%d').date() for n in names}
    for count, period in ((cfg.keep_daily, lambda d: d), (cfg.keep_weekly, lambda d: d.isocalendar()[:2]),
                          (cfg.keep_monthly, lambda d: (d.year, d.month)), (cfg.keep_yearly, lambda d: d.year)):
        last = {}
        for name in sorted(names):
            last[period(dates[name])] = name
        keep.update(last[p] for p in sorted(last)[len(last) - min(count, len(last)):])
    return keep


# ------------------------------------------------------------------------------------------------ encryption
@contextlib.contextmanager
def gpg_home(where=None):
    path = tempfile.mkdtemp(prefix='gpg-', dir=where)
    try:
        yield path
    finally:
        shutil.rmtree(path, ignore_errors=True)


class OneTimeKey:
    """A key pair that exists for one dump, in memory only: the second recipient of its encryption.

    With it the encrypted file can be decrypted here once, from the destination, and compared with the dump. The owner's private key is
    not needed and not present. Afterwards the pair is gone, and the file can be opened with the owner's key alone. While it
    exists it gives access to nothing that this account cannot read anyway: the dump itself.
    """

    def __init__(self, home):
        self.home, self.file = home, f'{home}/one-time.asc'
        self.gpg = ['gpg', '--batch', '--no-tty', '--homedir', home]
        command([*self.gpg, '--pinentry-mode', 'loopback', '--passphrase', '', '--quick-generate-key', 'one-time check', 'future-default',
                 'default', 'never'], 'making the one-time key', NO_KEY, 300)
        command([*self.gpg, '--armor', '--output', self.file, '--export', 'one-time check'], 'making the one-time key', NO_KEY, 60)

    def prove(self, fd, expected, recipients):
        """Refuse unless the encrypted file gives back exactly the dump and names the owner's key as its other recipient."""
        digest = hashlib.sha256()
        with open(f'{self.home}/status', 'w+', encoding='utf-8') as status:
            command([*self.gpg, '--status-fd', str(status.fileno()), '--output', '-', '--decrypt'], 'decrypting the new archive file',
                    NO_KEY, limit=1 << 40, sink=digest.update, stdin=fd, pass_fds=(status.fileno(),))
            status.seek(0)
            named = re.findall(r'^\[GNUPG:\] ENC_TO ([0-9A-F]{16}) ', status.read(), re.M)
        if digest.hexdigest() != expected:
            raise ArchiveError(NO_KEY, 'the new archive file does not decrypt to the dump')
        if len(named) != 2 or not recipients & set(named):
            raise ArchiveError(NO_KEY, 'the new archive file is not encrypted to the configured key')


def check_key(cfg):
    """The ids of its encryption keys. Refuses unless the key file holds exactly the configured PUBLIC key."""
    if cfg.encryption == 'none':
        return set()
    if not os.path.isfile(cfg.gpg_key_file):
        raise ArchiveError(NO_KEY, 'the encryption key file is missing; nothing is written unencrypted')
    with gpg_home() as home:
        listing = command(['gpg', '--batch', '--no-tty', '--homedir', home, '--with-colons', '--show-keys', cfg.gpg_key_file],
                          'reading the encryption key', NO_KEY, 60)
    rows = [line.split(':') for line in listing.splitlines()]
    kinds = [r[0] for r in rows]
    if 'sec' in kinds or 'ssb' in kinds:
        raise ArchiveError(NO_KEY, 'the key file holds a SECRET key: remove it from this host')
    first = next((r[9] for r in rows if r[0] == 'fpr'), '')
    if kinds.count('pub') != 1 or first != cfg.gpg_fingerprint:
        raise ArchiveError(NO_KEY, 'the key file does not hold exactly the configured key')
    return {r[4] for r in rows if r[0] in ('pub', 'sub') and 'e' in r[11]}


def transfer(cfg, src, out, limit, key):
    """Copy src to out, encrypting when configured. Returns (source sha256, source bytes, stored sha256, stored bytes)."""
    plain, stored = [hashlib.sha256(), 0], [hashlib.sha256(), 0]

    def source_chunks():
        while chunk := os.read(src, CHUNK):
            plain[0].update(chunk)
            plain[1] += len(chunk)
            if plain[1] > limit:
                raise OSError(errno.EFBIG, 'the source grew while it was copied')
            yield chunk

    def store(chunk):
        stop_if_asked()
        write_all(out, chunk)
        stored[0].update(chunk)
        stored[1] += len(chunk)

    if cfg.encryption == 'none':
        for chunk in source_chunks():
            store(chunk)
    else:
        with tempfile.TemporaryFile() as err:
            argv = [*key.gpg, '--trust-model', 'always', '--compress-algo', 'none', '--recipient-file', cfg.gpg_key_file,
                    '--recipient-file', key.file, '--output', '-', '--encrypt']
            with subprocess.Popen(argv, env=clean_env(), stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err) as p:
                failure = []

                def feed():
                    try:
                        for chunk in source_chunks():
                            p.stdin.write(chunk)
                    except OSError as e:
                        failure.append(e)
                    finally:
                        with contextlib.suppress(OSError):
                            p.stdin.close()

                feeder = threading.Thread(target=feed)
                feeder.start()
                try:
                    while chunk := p.stdout.read1(CHUNK):
                        store(chunk)
                except BaseException:
                    p.kill()
                    raise
                finally:
                    feeder.join()
                code = p.wait()
            err.seek(0)
            if code != 0 or failure:
                detail = err.read(2000).decode('utf-8', 'replace').strip().replace('\n', ' | ')
                raise ArchiveError(NO_KEY, f'encryption failed (exit {code}): {detail or failure}')
    return plain[0].hexdigest(), plain[1], stored[0].hexdigest(), stored[1]


# ------------------------------------------------------------------------------------------------ the program
def run_id():
    return f'{dt.datetime.fromtimestamp(now(), dt.timezone.utc):%Y%m%dT%H%M%SZ}-{os.getpid()}'


class Archive:
    def __init__(self, cfg, probe=None):
        self.cfg, self.probe, self.tag = cfg, probe or Probe(), run_id()
        self.fds = []
        self.base = self.opened(cfg.state_dir)

    def opened(self, path):
        try:
            self.fds.append(os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW))
        except OSError as e:
            raise ArchiveError(CONFIG, f'{path}: {e.strerror}') from None
        return self.fds[-1]

    @property
    def state(self):
        if not hasattr(self, '_state'):
            self._state = self.opened(self.cfg.dest_state)
        return self._state

    def close(self):
        for fd in self.fds:
            os.close(fd)

    # -- local state ---------------------------------------------------------------------------------------
    def put(self, name, record):
        write_json(self.state, f'{name}.json', record, 'state', 0o644)

    def get(self, name):
        try:
            return read_json(self.state, f'{name}.json')
        except (OSError, ValueError):
            return None

    def open_disk(self, **kwargs):
        try:
            return Destination(self.cfg, self.probe, **kwargs)
        except ArchiveError as e:
            if e.code == ABSENT and os.access(self.cfg.mount_point, os.W_OK):
                raise ArchiveError(WRONG_DISK, f'no filesystem is mounted at {self.cfg.mount_point} and this account can write to '
                                   'the directory underneath') from None
            raise

    def recorded(self, op, action):
        """Run one operation. Its result is recorded as failed until it is known to have succeeded."""
        attempt = {'op': op, 'run': self.tag, 'started': now(), 'result': 'running'}
        self.put(f'attempt-{op}', attempt)
        try:
            with contextlib.closing(self.open_disk()) as disk:
                detail = action(disk)
                disk.recheck()
            self.put(f'ok-{op}', {**attempt, 'result': 'ok', 'ended': now(), **detail})
            self.put(f'attempt-{op}', {**attempt, 'result': 'ok', 'ended': now(), **detail})
        except BaseException as e:
            self.failed(op, as_archive_error(e), attempt)
            raise
        log(f'{op} {self.cfg.name} ok: {json.dumps(detail, sort_keys=True)}')

    def failed(self, op, error, attempt=None):
        self.put(f'attempt-{op}', {**(attempt or self.get(f'attempt-{op}') or {'op': op}), 'result': 'failed', 'ended': now(),
                                   'exit': error.code, 'error': str(error)})

    def remember(self, entries):
        """What is archived, recorded on this host: a dump that disappears together with its receipt is then missed."""
        self.put('inventory', {'stored': sorted(r['stored'] for r in entries.values())})

    def missing(self, entries, damaged):
        known = (self.get('inventory') or {}).get('stored', [])
        return [(ARCHIVE_DAMAGED, f'{stored}: it was archived and has disappeared, or its receipt has')
                for stored in sorted(set(known) - {r['stored'] for r in entries.values()} - {s for s, _ in damaged})]

    # -- source --------------------------------------------------------------------------------------------
    def sources(self):
        """({dump name: sha256 its sidecar states}, problems) for dumps the pull has verified. Never writes there."""
        good, problems = {}, []
        try:
            fd = os.open(self.cfg.source_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        except OSError as e:
            raise ArchiveError(SOURCE_MISSING, f'source directory: {e.strerror}') from None
        try:
            names = set(os.listdir(fd))
            for name in sorted(names):
                m = DUMP_RE.fullmatch(name)
                if not m or m[1] != self.cfg.database or f'.verified-{name}' not in names:
                    continue
                epoch = stamp_epoch(name)
                if epoch is None or epoch > now() + 3600:
                    problems.append(f'{name}: its time does not exist or is in the future')
                    continue
                try:
                    with os.fdopen(open_regular(fd, f'{name}.sha256'), 'rb') as f:
                        side = re.fullmatch(rb'([0-9a-f]{64}) [ *](\S+)\n', f.read(1000))
                    if not side or side[2].decode() != name:
                        raise ValueError
                    good[name] = side[1].decode()
                except (OSError, ValueError):
                    problems.append(f'{name}: no usable checksum sidecar')
            held = '.retention-hold' in names
        finally:
            os.close(fd)
        return good, problems, held

    def source_age_hours(self, names):
        return (now() - max(stamp_epoch(n) for n in names)) / 3600

    # -- run -----------------------------------------------------------------------------------------------
    def run(self, dry_run=False):
        if dry_run:
            with contextlib.closing(self.open_disk()) as disk:
                self.plan_only(disk)
        else:
            self.recorded('run', self.do_run)

    def plan(self, disk):
        sources, source_problems, source_hold = self.sources()
        entries, damaged = disk.entries()
        problems = [(SOURCE_INVALID, p) for p in source_problems]
        problems += [(ARCHIVE_DAMAGED, f'{s}: {why}') for s, why in damaged] + self.missing(entries, damaged)
        for name in sources.keys() & entries.keys():
            if sources[name] != entries[name]['source_sha256']:
                problems.append((SOURCE_INVALID, f'{name}: the source checksum changed after it was archived'))
        damaged_names = {stored_name(self.cfg, s) for s, _ in damaged}
        keep = retained(self.cfg, sources.keys() | entries.keys())
        copy = sorted(n for n in sources if n in keep and n not in entries and n not in damaged_names)
        # A dump older than the newest archived one is taken only if it pushes nothing out. Otherwise whoever controls the source
        # could empty the history with one burst of back-dated dumps. With this rule, and none accepted from the future, bad
        # dumps can displace at most one daily place per calendar day, however many arrive.
        have, displacing = set(entries), []
        for name in [n for n in copy if entries and n < max(entries)]:
            if retained(self.cfg, have) <= retained(self.cfg, have | {name}):
                have.add(name)
            else:
                displacing.append(name)
        if displacing:
            log(f'not copied, they would displace archived dumps: {displacing}')
            copy = [n for n in copy if n not in displacing]
        held = source_hold or os.path.lexists(f'{self.cfg.dest_state}/HOLD')
        return sources, entries, problems, copy, held

    def plan_only(self, disk):
        _, entries, problems, copy, held = self.plan(disk)
        delete = sorted(entries.keys() - self.protected(disk, entries, copy))
        log(f'DRY RUN {disk.name}: {len(entries)} archived; would copy {copy}; would delete {delete}; '
            f'hold={held}; problems={[p for _, p in problems]}')
        if problems:
            raise ArchiveError(*problems[0])

    def do_run(self, disk):
        self.recipients = check_key(self.cfg)
        self.space = Workspace(self.cfg, self.probe)
        self.clear_work()
        disk.tidy(self.tag)
        sources, entries, problems, copy, held = self.plan(disk)
        if not sources:
            raise ArchiveError(SOURCE_MISSING, 'the source directory holds no verified dump')
        for name in list(copy):
            size = self.source_size(name)
            if size > self.cfg.max_dump_mib << 20:  # skipped: the others, a good newer one included, are still copied
                problems.append((OVER_LIMIT, f'{name} has {size} bytes, more than max_dump_mib: find out why it grew'))
                copy.remove(name)
        self.need_space(disk, copy)
        fresh = set()
        for name in copy:
            try:
                entries[name] = self.store(disk, name, sources[name])
                fresh.add(name)
            except ArchiveError as e:
                if e.code not in (SOURCE_INVALID, LIMITED):  # these concern this dump; the others are still copied
                    raise
                problems.append((e.code, str(e)))
        if self.source_age_hours(sources) > self.cfg.max_source_age_hours:
            problems.append((SOURCE_STALE, f'the newest source dump is {self.source_age_hours(sources):.0f} h old'))
        while entries and max(entries) not in fresh and not self.intact(disk, entries[max(entries)]):
            newest = max(entries)
            problems.append((ARCHIVE_DAMAGED, f'{newest}: the archived bytes differ from the receipt'))
            disk.quarantine(entries.pop(newest)['stored'], self.tag, 'its bytes differ from the receipt')
        self.point(disk, entries)
        deleted = []
        if held:
            problems.append((HOLD, 'retention is on hold (state HOLD file, or .retention-hold at the source); nothing deleted'))
        elif not problems:
            deleted = self.retain(disk, entries)
        if self.cfg.export_dir:
            try:
                self.export(disk, entries)
            except (ArchiveError, OSError) as e:
                error = as_archive_error(e)
                problems.append((error.code, f'export: {error}'))
        self.remember(entries)
        if problems:
            for _, text in problems:
                log(f'PROBLEM {text}')
            raise ArchiveError(problems[0][0], f'{len(problems)} problem(s), first: {problems[0][1]}')
        newest = max(entries)
        return {'destination': disk.name, 'copied': sorted(fresh), 'deleted': deleted, 'archived': len(entries), 'newest': newest,
                'newest_epoch': stamp_epoch(newest), 'free_bytes': disk.free()}

    def source_size(self, name):
        try:
            return os.stat(f'{self.cfg.source_dir}/{name}', follow_symlinks=False).st_size
        except OSError:
            return 0  # a file that vanished is reported when it is copied

    def need_space(self, disk, names):
        need = sum(self.source_size(name) * 102 // 100 + 65536 for name in names)
        if disk.used() + need > self.cfg.max_total_gib * GIB:
            raise ArchiveError(OVER_LIMIT, f'{disk.used()} bytes stored and {need} more would exceed max_total_gib')
        if disk.free() < need + self.cfg.reserve_gib * GIB:
            raise ArchiveError(NO_SPACE, f'{disk.free()} bytes free, {need} needed besides the reserve of {self.cfg.reserve_gib} GiB')

    def store(self, disk, name, expected):
        """One dump, from the source to a receipt. Until the receipt exists, the dump does not count."""
        self.need_space(disk, [name])
        stored = f'{name}.gpg' if self.cfg.encryption == 'gpg' else name
        temp = f'.tmp-{self.tag}-{stored}'
        src_dir = os.open(self.cfg.source_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            try:
                src = open_regular(src_dir, name)
            except OSError as e:
                raise ArchiveError(SOURCE_INVALID, f'{name}: {e.strerror}') from None
        finally:
            os.close(src_dir)
        self.space.begin()
        try:
            with contextlib.ExitStack() as stack:
                key = OneTimeKey(stack.enter_context(gpg_home(self.cfg.work_dir))) if stored != name else None
                out = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=disk['incoming'])
                try:
                    source_sha, source_bytes, stored_sha, stored_bytes = transfer(
                        self.cfg, src, out, min(os.fstat(src).st_size, self.cfg.max_dump_mib << 20), key)
                    os.fsync(out)
                finally:
                    os.close(out)
                back_sha, back_bytes, method = read_back(disk['incoming'], temp)
                if (back_sha, back_bytes) != (stored_sha, stored_bytes):
                    raise ArchiveError(DISK_IO, f'{name}: the disk returned other bytes than were written')
                if key:
                    with os.fdopen(open_regular(disk['incoming'], temp), 'rb') as f:
                        key.prove(f.fileno(), source_sha, self.recipients)
            if source_sha != expected:
                raise ArchiveError(SOURCE_INVALID, f'{name}: the source does not match its checksum')
            tables = table_data_entries(self.cfg, src, SOURCE_INVALID, self.space)
            disk.recheck()
            if stored in os.listdir(disk['dumps']):
                raise ArchiveError(UNEXPECTED, f'dumps/{stored} already exists')
            os.rename(temp, stored, src_dir_fd=disk['incoming'], dst_dir_fd=disk['dumps'])
        except BaseException:
            with contextlib.suppress(OSError):
                os.unlink(temp, dir_fd=disk['incoming'])
            raise
        finally:
            os.close(src)
        os.fsync(disk['dumps'])
        os.fsync(disk['incoming'])
        receipt = {
            'format': 'afldb-archive-receipt/1', 'name': name, 'stored': stored, 'source_sha256': source_sha,
            'source_bytes': source_bytes, 'stored_sha256': stored_sha, 'stored_bytes': stored_bytes,
            'encryption': f'gpg:{self.cfg.gpg_fingerprint}' if stored != name else 'none', 'tables': tables,
            'decrypted_here': 'once, with a one-time key; not with the owner\'s key' if stored != name else 'not encrypted',
            'readback': method, 'destination': disk.name, 'run': self.tag, 'completed': iso(now()),
        }
        write_json(disk['receipts'], f'{stored}.json', receipt, self.tag)
        log(f'archived {stored} {stored_bytes} bytes sha256={stored_sha} readback={method}')
        return receipt

    def intact(self, disk, receipt):
        sha, size, _ = read_back(disk['dumps'], receipt['stored'])
        return (sha, size) == (receipt['stored_sha256'], receipt['stored_bytes'])

    def point(self, disk, entries):
        """Name the newest entry, whose bytes on the disk the caller has just proven. No pointer may name anything else."""
        for pointer in (LATEST, RESTORED):
            if disk.pointer(pointer).get('name') not in entries and pointer in os.listdir(disk.root):
                os.unlink(pointer, dir_fd=disk.root)
        if entries:
            receipt = entries[max(entries)]
            write_json(disk.root, LATEST, {'name': receipt['name'], 'stored': receipt['stored'], 'verified': iso(now()),
                                           'stored_sha256': receipt['stored_sha256']}, self.tag)

    def protected(self, disk, entries, copy=()):
        """What retention must not delete: its keep set, the same set for the proven dumps alone, and every dump a pointer names.

        So a proven dump is only ever displaced by newer proven ones, however many others arrive. Dumps that were restored and dumps that
        the owner decrypted count separately. Until a first dump has been restored, nothing is deleted.
        """
        names = entries.keys() | set(copy)
        restored, decrypted = disk.proofs(entries)
        if not restored:
            return names
        return (retained(self.cfg, names) | retained(self.cfg, restored) | retained(self.cfg, decrypted)
                | {max(names)} | {disk.pointer(p).get('name') for p in (LATEST, RESTORED)})

    def retain(self, disk, entries):
        delete = sorted(entries.keys() - self.protected(disk, entries))
        # After days without a successful run there is that much more to catch up on. The allowance grows with this host's clock,
        # never with the number of dumps the source offers.
        seen = (self.get('ok-run') or {}).get('ended', now())
        if len(delete) > self.cfg.max_delete_per_run + max(0, now() - seen) // 86400:
            os.close(os.open('HOLD', os.O_WRONLY | os.O_CREAT, 0o644, dir_fd=self.state))
            raise ArchiveError(HOLD, f'retention wants to delete {len(delete)} dumps, more than max_delete_per_run; hold set, '
                               'nothing deleted')
        disk.recheck()
        self.remember({n: r for n, r in entries.items() if n not in delete})
        for name in delete:
            stored = entries[name]['stored']
            disk.own_file('dumps', stored)
            disk.own_file('receipts', f'{stored}.json')
            os.rename(f'{stored}.json', f'{stored}.json.deleting', src_dir_fd=disk['receipts'], dst_dir_fd=disk['receipts'])
            os.fsync(disk['receipts'])
            os.unlink(stored, dir_fd=disk['dumps'])
            os.fsync(disk['dumps'])
            os.unlink(f'{stored}.json.deleting', dir_fd=disk['receipts'])
            del entries[name]
            log(f'retention: deleted {stored}')
        return delete

    def export(self, disk, entries):
        """Optional: the newest dumps as ciphertext, for another machine to take. The format is a contract: runbook, section 8.

        A file never changes. It appears complete, with its .sha256 already there, and goes when export_keep newer ones exist.
        Nothing but the tool's own names is ever removed.
        """
        out = os.open(self.cfg.export_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            dev, system = os.fstat(out).st_dev, os.stat('/').st_dev
            ours, theirs = self.probe.physical_disks(dev), self.probe.physical_disks(system)
            if dev == system or not ours or not theirs or ours & theirs:
                raise ArchiveError(WRONG_DISK, 'export_dir must be on a known disk that is not the system disk')
            for name in os.listdir(out):
                if TEMP_RE.fullmatch(name):
                    os.unlink(name, dir_fd=out)
            present = {n: stored_name(self.cfg, n) for n in os.listdir(out) if n.endswith('.gpg') and stored_name(self.cfg, n)}
            newest = sorted({*present.values(), *(n for n, r in entries.items() if r['stored'] != n)})[-self.cfg.export_keep:]
            for stored in sorted(present):
                if present[stored] not in newest:
                    os.unlink(stored, dir_fd=out)
                    del present[stored]
            for name in os.listdir(out):
                stored = name.removesuffix('.sha256')
                if stored != name and stored.endswith('.gpg') and stored_name(self.cfg, stored) and stored not in present:
                    os.unlink(name, dir_fd=out)  # its dump is gone, or was never completed
            for name in newest:
                if name in entries and entries[name]['stored'] not in present:
                    self.export_one(disk, out, entries[name], present)
                    present[entries[name]['stored']] = name
            lines = []
            for stored in sorted(present):
                with os.fdopen(open_regular(out, f'{stored}.sha256'), 'rb') as f:
                    lines.append(f.read(1000))
            write_atomic(out, 'MANIFEST.sha256', b''.join(lines), self.tag, 0o644)
        finally:
            os.close(out)

    def export_one(self, disk, out, receipt, present):
        stored, size = receipt['stored'], receipt['stored_bytes']
        used = sum(os.stat(n, dir_fd=out, follow_symlinks=False).st_size for n in present)
        if used + size > self.cfg.max_export_gib * GIB:
            raise ArchiveError(OVER_LIMIT, 'max_export_gib would be exceeded')
        v = os.fstatvfs(out)
        if v.f_bavail * v.f_frsize < size + self.cfg.export_reserve_gib * GIB:
            raise ArchiveError(NO_SPACE, 'too little space at export_dir')
        temp = f'.tmp-{self.tag}-{stored}'
        src = open_regular(disk['dumps'], stored)
        try:
            fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=out)
            try:
                while chunk := os.read(src, CHUNK):
                    write_all(fd, chunk)
                os.fchmod(fd, 0o644)
                os.fsync(fd)
            finally:
                os.close(fd)
        finally:
            os.close(src)
        if read_back(out, temp)[0] != receipt['stored_sha256']:
            raise ArchiveError(DISK_IO, f'{stored}: the exported copy differs')
        write_atomic(out, f'{stored}.sha256', f'{receipt["stored_sha256"]}  {stored}\n'.encode(), self.tag, 0o644)
        os.rename(temp, stored, src_dir_fd=out, dst_dir_fd=out)
        log(f'exported {stored}')

    # -- verify --------------------------------------------------------------------------------------------
    def verify(self):
        self.recorded('verify', self.do_verify)

    def do_verify(self, disk):
        disk.tidy(self.tag)
        entries, damaged = disk.entries()
        bad = dict(damaged)
        for name in sorted(entries):
            if not self.intact(disk, entries[name]):
                bad[entries[name]['stored']] = 'its bytes differ from the receipt'
                del entries[name]
        missing = self.missing(entries, bad.items())
        for stored, why in bad.items():
            disk.quarantine(stored, self.tag, why)
        self.point(disk, entries)
        self.remember(entries)
        for _, text in missing:
            log(f'PROBLEM {text}')
        if bad or missing:
            raise ArchiveError(ARCHIVE_DAMAGED, f'{len(bad)} damaged dump(s) quarantined, {len(missing)} disappeared; '
                               f'{len(entries)} intact')
        if not entries:
            raise ArchiveError(ARCHIVE_DAMAGED, 'the archive holds no backup')
        return {'destination': disk.name, 'verified': len(entries), 'newest': max(entries)}

    # -- restore-check -------------------------------------------------------------------------------------
    def restore_check(self, name=None, accept=False):
        self.recorded('restore-check', lambda disk: self.do_restore_check(disk, name, accept))

    def do_restore_check(self, disk, name, accept):
        cfg = self.cfg
        checks = load_checks(cfg.restore_checks)
        space = Workspace(cfg, self.probe)
        self.clear_work()
        entries, _ = disk.entries()
        name = name or disk.pointer(LATEST).get('name')
        if name not in entries:
            raise ArchiveError(RESTORE_FAILED, 'there is no verified dump of that name to restore')
        receipt = entries[name]
        if not self.intact(disk, receipt):
            raise ArchiveError(ARCHIVE_DAMAGED, f'{name}: the archived bytes differ from the receipt')
        encrypted = receipt['stored'] != name
        space.room(receipt['source_bytes'] * 20 + (100 << 20))  # measured: about 17 times, so that status warns first; a new cluster: 60 MiB
        work = f'{cfg.work_dir}/restore-{self.tag}'
        os.mkdir(work, 0o700)
        started = time.monotonic()
        try:
            # With encryption there is no key here to decrypt with: the source copy, proven identical to what was encrypted, is
            # restored instead, and the receipt says so. The encrypted file gave back these bytes when it was made (OneTimeKey).
            src_dir = os.open(cfg.source_dir, os.O_RDONLY | os.O_DIRECTORY) if encrypted else disk['dumps']
            try:
                src = open_regular(src_dir, name)
            except OSError as e:
                raise ArchiveError(RESTORE_FAILED, f'{name}: {e.strerror}') from None
            finally:
                if encrypted:
                    os.close(src_dir)
            digest, left = hashlib.sha256(), receipt['source_bytes'] + 1  # one more than it may have
            with os.fdopen(src, 'rb') as f, open(f'{work}/dump', 'xb') as copy:
                while left and (chunk := f.read(min(CHUNK, left))):
                    digest.update(chunk)
                    copy.write(chunk)
                    left -= len(chunk)
            if digest.hexdigest() != receipt['source_sha256']:
                raise ArchiveError(RESTORE_FAILED, f'{name}: the bytes to restore are not the archived dump')
            values, rows = restore_and_query(cfg, work, checks, space)
        finally:
            shutil.rmtree(work)
        less, slightly = self.shrunk(disk, entries, name, values, rows)
        accepted = accept and bool(less)  # with nothing to accept, the measure stays what it was
        if less:  # in full, and with what alone would have passed: accepting starts anew for all of it
            differences = [*less, *(f'{text} (within the limit)' for text in slightly)]
            log(f'{name} holds less than earlier dumps, {len(differences)} difference(s){", accepted by this command" if accept else ""}:')
            for text in differences:
                log(f'  {text}')
        if less and not accept:
            more = f'; and {len(less) - 12} more' if len(less) > 12 else ''
            raise ArchiveError(SHRUNK, f'{name} holds less than earlier dumps ({"; ".join(less[:12])}{more}). It does not count as proven and '
                               'displaces nothing that is')
        record = {'format': 'afldb-archive-restore/1', 'name': name, 'source_sha256': receipt['source_sha256'],
                  'source_bytes': receipt['source_bytes'], 'stored_sha256': receipt['stored_sha256'], 'change_accepted': accepted,
                  'differences_accepted': bounded(differences) if accepted else [],
                  'restored_from': 'source copy with the archived checksum' if encrypted else 'archive',
                  'decryption_tested': False if encrypted else 'not encrypted', 'checks': values, 'rows': rows,
                  'workspace_peak_percent': 100 * space.peak // space.size,
                  'seconds': round(time.monotonic() - started, 1), 'run': self.tag, 'completed': iso(now())}
        write_json(disk['restores'], f'{self.tag}.json', record, self.tag)
        newest = max(disk.proofs(entries)[0])  # an older dump, checked by hand, does not make the newest proof look recent
        write_json(disk.root, RESTORED, {'name': newest, 'verified': iso(now())}, self.tag)
        return {'destination': disk.name, 'name': name, 'checks': values, 'restored_from': record['restored_from'],
                'workspace_peak_percent': record['workspace_peak_percent'], 'newest': newest, 'newest_epoch': stamp_epoch(newest)}

    def shrunk(self, disk, entries, name, values, rows):
        """What this dump holds less of than the proven dumps before it, and what it holds only slightly less of.

        A source that lost or withholds data still makes valid dumps.

        Compared with the most that any of them had, so that many small steps do not pass either. An accepted change starts anew.
        Each table is compared by itself: the loss of a small one does not show in any total. One that had rows and is empty or
        missing always counts, and so does any lost row while max_drop_percent of the table is less than one row.
        """
        most, had = {}, {}
        for _, r in sorted((n, r) for n, r in disk.proofs(entries)[0].items() if n < name):
            if r.get('change_accepted'):
                most, had = {}, {}
            for seen, record in ((most, {**r['checks'], 'bytes': r['source_bytes']}), (had, r.get('rows', {}))):
                for key, value in record.items():
                    seen[key] = max(value, seen.get(key, 0))

        def less(value, before, percent):
            return value * 100 < before * (100 - percent)
        gone = [f'table {plain(t)} is {"empty" if t in rows else "missing"}, before {n} rows' for t, n in sorted(had.items()) if n and not rows.get(t)]
        down = [(f'table {plain(t)}: {rows[t]} rows, before {n}', less(rows[t], n, self.cfg.max_drop_percent)) for t, n in sorted(had.items())
                if 0 < rows.get(t, 0) < n]
        down += [(f'{key}: {value}, before {most[key]}', less(value, most[key], MAX_BYTES_DROP if key == 'bytes' else self.cfg.max_drop_percent))
                 for key, value in {**values, 'bytes': entries[name]['source_bytes']}.items() if value < most.get(key, 0)]
        return gone + [text for text, much in down if much], [text for text, much in down if not much]

    def clear_work(self):
        """Remove what a killed operation left behind, unless its PostgreSQL still runs. In the units the kernel has done it already."""
        for d in os.listdir(self.cfg.work_dir):
            path = f'{self.cfg.work_dir}/{d}'
            st = os.lstat(path)
            if not re.fullmatch(r'restore-\d{8}T\d{6}Z-\d+|gpg-\w{8}', d) or not stat.S_ISDIR(st.st_mode) or st.st_uid != os.geteuid():
                continue
            with contextlib.suppress(FileNotFoundError, ValueError, ProcessLookupError):
                with open(f'{path}/data/postmaster.pid', encoding='ascii') as f:
                    pid = abs(int(f.readline()))  # negative in single-user mode
                if os.path.realpath(f'/proc/{pid}/cwd') == os.path.realpath(f'{path}/data'):
                    raise ArchiveError(RESTORE_FAILED, f'the PostgreSQL of an earlier restore check still runs (pid {pid})')
            shutil.rmtree(path)
            log(f'removed the workspace of an interrupted operation: {d}')

    # -- status --------------------------------------------------------------------------------------------
    def common_problems(self):
        """What concerns every destination: the key and the source."""
        cfg, found = self.cfg, []
        try:
            check_key(cfg)
        except ArchiveError as e:
            found.append((e.code, str(e)))
        try:
            sources, bad, held = self.sources()
            found += [(SOURCE_INVALID, p) for p in bad]
            if not sources:
                found.append((SOURCE_MISSING, 'the source directory holds no verified dump'))
            elif self.source_age_hours(sources) > cfg.max_source_age_hours:
                found.append((SOURCE_STALE, f'the newest source dump is {self.source_age_hours(sources):.0f} h old'))
            if held:
                found.append((HOLD, 'the pull has set .retention-hold: an operator must decide'))
        except ArchiveError as e:
            found.append((e.code, str(e)))
        if cfg.encryption == 'gpg':
            try:
                tested = (read_json(self.base, 'ok-decrypt.json') or {}).get('ended')
            except ValueError:
                tested = None
            self.age(found, STALE_DECRYPT, 'offline decryption test', tested, cfg.max_decrypt_age_days * 24)
        return found

    def contents(self, disk, found):
        """Space, limits, damaged entries and unusual growth."""
        cfg = self.cfg
        self.need_space(disk, [])
        if disk.used() > 0.8 * cfg.max_total_gib * GIB:
            found.append((UNUSUAL, f'{disk.used()} bytes stored, over 80 % of max_total_gib'))
        entries, damaged = disk.entries()
        found += [(ARCHIVE_DAMAGED, f'{stored}: {why}') for stored, why in damaged] + self.missing(entries, damaged)
        sizes = [entries[n]['source_bytes'] for n in sorted(entries)[-2:]]
        if len(sizes) == 2 and sizes[1] > 2 * sizes[0]:
            found.append((UNUSUAL, f'the newest dump has {sizes[1]} bytes, the one before it {sizes[0]}'))

    def problems(self, running):
        """What concerns this destination. While an operation is running it moves files, so they are not looked at."""
        cfg, found = self.cfg, []
        try:
            with contextlib.closing(self.open_disk()) as disk:
                on_disk = disk.pointer(LATEST).get('name')
                self.age(found, STALE_ARCHIVE, 'verified backup there',
                         stamp_epoch(on_disk) if on_disk and stored_name(cfg, on_disk) else None, cfg.max_archive_age_hours)
                if not running:
                    self.contents(disk, found)
        except ArchiveError as e:
            found.append((e.code, str(e)))
        except OSError as e:
            found.append((DISK_IO, e.strerror))
        if os.path.lexists(f'{cfg.dest_state}/HOLD'):
            found.append((HOLD, 'retention is on hold: an operator must decide'))
        for op, limit, code, since in (('run', cfg.max_archive_age_hours, STALE_ARCHIVE, 'newest_epoch'),
                                       ('verify', cfg.max_verify_age_hours, STALE_VERIFY, 'ended'),
                                       ('restore-check', cfg.max_restore_age_hours, STALE_RESTORE, 'newest_epoch')):
            attempt = self.get(f'attempt-{op}') or {}
            if attempt.get('result') == 'failed':
                found.append((RUN_FAILED, f'the last {op} failed (exit {attempt.get("exit")}): {attempt.get("error")}'))
            elif attempt.get('result') == 'running' and not running:
                found.append((RUN_FAILED, f'the last {op} was interrupted (started {iso(attempt.get("started", 0))})'))
            what = 'restored dump' if op == 'restore-check' else f'successful {op}'
            self.age(found, code, what, (self.get(f'ok-{op}') or {}).get(since), limit)
        used = (self.get('ok-restore-check') or {}).get('workspace_peak_percent')
        if isinstance(used, int) and used > 70:
            found.append((UNUSUAL, f'the last restore used {used} % of its workspace: raise its limits (runbook, section 6)'))
        return found

    @staticmethod
    def age(found, code, what, epoch, limit_hours):
        if not isinstance(epoch, int):
            found.append((code, f'no {what} is recorded'))
        elif not -3600 <= now() - epoch <= limit_hours * 3600:
            found.append((code, f'last {what}: {iso(epoch)}, limit {limit_hours} h'))

    # -- attended commands ---------------------------------------------------------------------------------
    def init(self):
        with contextlib.suppress(FileExistsError):
            os.mkdir(self.cfg.dest_state, 0o755)
        with contextlib.closing(self.open_disk(initialising=True)) as disk:
            log(f'destination "{disk.name}" is ready; {disk.free() // GIB} GiB free')

    def record_decrypt(self, name, sha):
        with contextlib.closing(self.open_disk()) as disk:
            entries, _ = disk.entries()
            if name not in entries or entries[name]['stored'] == name:
                raise ArchiveError(CONFIG, 'no encrypted dump of that name is archived there')
            if sha.lower() != entries[name]['source_sha256']:
                raise ArchiveError(RESTORE_FAILED, f'{name}: the decrypted file is NOT the dump that was archived')
            write_json(disk['restores'], f'decrypt-{self.tag}.json', {'format': 'afldb-archive-decrypt/1', 'name': name,
                       'source_sha256': sha.lower(), 'completed': iso(now())}, self.tag)  # retention keeps it: protected()
        write_json(self.base, 'ok-decrypt.json', {'name': name, 'sha256': sha.lower(), 'ended': now()}, 'state', 0o644)
        log(f'decryption test recorded for {name}')


def load_checks(path):
    """[{"name", "sql", "min"}]: each query returns one whole number, which must be at least min."""
    try:
        with open(path, encoding='utf-8') as f:
            checks = json.load(f)
        if not checks or not all(set(c) == {'name', 'sql', 'min'} and isinstance(c['min'], int) and c['min'] > 0 for c in checks):
            raise ValueError('each check needs name, sql and a min of at least 1')
    except (OSError, ValueError, TypeError) as e:
        raise ArchiveError(CONFIG, f'restore_checks: {e}') from None
    return checks


# One JSON object: every table except those of extensions, by its quoted name, with its number of rows
COUNT_ROWS = """SELECT coalesce(json_object_agg(format('%I.%I', n.nspname, c.relname), (xpath('/row/n/text()',
    query_to_xml(format('SELECT count(*) AS n FROM ONLY %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint), '{}')
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')"""


def table_rows(text):
    """The answer to COUNT_ROWS. The dump chose the names and may have interfered with the answer."""
    try:
        rows = json.loads(text)
        if not isinstance(rows, dict) or not all(type(v) is int and 0 <= v < 1 << 60 for v in rows.values()):
            raise ValueError
    except (ValueError, RecursionError):
        raise ArchiveError(RESTORE_FAILED, 'the rows of the tables could not be counted') from None
    if len(json.dumps(rows, indent=1)) > ROWS_KEPT:
        raise ArchiveError(RESTORE_FAILED, f'the names of {len(rows)} tables are too long for a record')
    return rows


def bounded(lines):
    """As many as fit in a record beside the rows of all tables (read_json() reads 1 MiB). All of them are in the log."""
    left = DIFFERENCES_KEPT
    for i, line in enumerate(lines):
        left -= len(json.dumps(line)) + 8
        if left < 0:
            return [*lines[:i], f'and {len(lines) - i} more: see the log of this run']
    return lines


def restore_and_query(cfg, work, checks, space):
    """Restore work/dump into a new cluster that only this account can reach, query it, and stop it.

    What the dump contains runs in there: as a role without special rights, in confined processes. The owner of the cluster is used
    only before the dump comes in, in single-user mode; afterwards nobody can connect as it.
    """
    bindir, data, sock = cfg.pg_bindir, f'{work}/data', f'{work}/s'
    if len(sock) > 90:
        raise ArchiveError(CONFIG, 'work_dir is too long a path for a PostgreSQL socket')
    space.begin()
    with open(f'{work}/dump', 'rb') as f:
        tables = table_data_entries(cfg, f.fileno(), RESTORE_FAILED, space)
    os.mkdir(sock, 0o700)
    server = None
    with confined(cfg, work) as enter:
        inside = {'preexec_fn': enter, 'cwd': work, 'space': space}
        try:
            # Thrown away afterwards, hence no sync. Shared memory in files: /dev/shm is out of reach. The limits come from the
            # command line, where the role of the dump cannot change them. They only keep an honest restore small and stop a simple
            # excess early: what cannot be got round is the size of the workspace and the memory limit.
            command([f'{bindir}/initdb', '-D', data, '-U', 'cluster_owner', '-A', 'reject', '-E', 'UTF8', '--locale=C.UTF-8', '--no-sync',
                     '-c', 'dynamic_shared_memory_type=mmap', '-c', 'fsync=off'], 'initdb', RESTORE_FAILED, 600, **inside)
            command([f'{bindir}/postgres', '--single', '-D', data, '-c', 'exit_on_error=on', 'postgres'], 'preparing the temporary PostgreSQL',
                    RESTORE_FAILED, 300, data=f'CREATE ROLE archive_check {RESTORE_ROLE}\n'
                    'CREATE DATABASE restored OWNER archive_check TEMPLATE template0\n'.encode(), **inside)
            with open(f'{data}/pg_hba.conf', 'w', encoding='ascii') as f:
                f.write('local restored archive_check trust\n')
            limits = {'listen_addresses': '', 'max_connections': 10, 'autovacuum': 'off', 'wal_level': 'minimal', 'max_wal_senders': 0,
                      'max_wal_size': '256MB', 'min_wal_size': '32MB', 'temp_file_limit': f'{space.size >> 12}kB',  # a quarter
                      'restart_after_crash': 'off'}  # a restart gives space back before cause() has measured it
            space.server_log = f'{work}/server.log'
            with open(space.server_log, 'xb') as server_log:
                options = [x for k, v in limits.items() for x in ('-c', f'{k}={v}')]
                server = subprocess.Popen([f'{bindir}/postgres', '-D', data, '-k', sock, *options], env=clean_env(),
                                          stdin=subprocess.DEVNULL, stdout=server_log, stderr=server_log, preexec_fn=enter, cwd=work)
            deadline = time.monotonic() + START_SECONDS
            while subprocess.run([f'{bindir}/pg_isready', '-q', '-h', sock], env=clean_env(), check=False).returncode:
                stop_if_asked()
                if server.poll() is not None:  # nothing of the dump is in there yet, so without a reason of its own it was the host
                    why = plain(' | '.join(space.server_ended()[-1:]))
                    limit = space.cause('') or not why
                    raise ArchiveError(LIMITED if limit else RESTORE_FAILED, f'the temporary PostgreSQL did not start: {why or "no reason given"}')
                if time.monotonic() > deadline:
                    raise ArchiveError(LIMITED, f'the temporary PostgreSQL did not start within {START_SECONDS} s')
                time.sleep(0.5)
            to = ['-h', sock, '-U', 'archive_check']
            # The dump's roles do not exist here, hence no owners or grants. Any other error fails the check, also when the dump needs
            # rights that this role does not have. pg_trgm and unaccent are trusted extensions: the owner of a database may create them.
            command([f'{bindir}/pg_restore', *to, '-d', 'restored', '--exit-on-error', '--no-owner', '--no-acl', f'{work}/dump'],
                    'pg_restore', RESTORE_FAILED, **inside)

            def ask(sql):
                return command([f'{bindir}/psql', *to, '-d', 'restored', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                               'query on the restored database', RESTORE_FAILED, 600, **inside).strip()

            def query(sql):
                text = ask(sql)
                if not re.fullmatch(r'\d{1,18}', text):
                    raise ArchiveError(RESTORE_FAILED, f'a check returned "{plain(text[:40])}", not a whole number')
                return int(text)

            rows = table_rows(ask(COUNT_ROWS))
            restored = len(rows)
            if restored != tables or not tables:
                raise ArchiveError(RESTORE_FAILED, f'{restored} tables were restored, the dump lists {tables}')
            values = {'tables': restored}
            for c in checks:
                values[c['name']] = query(c['sql'])
                if values[c['name']] < c['min']:
                    raise ArchiveError(RESTORE_FAILED, f'check "{c["name"]}": {values[c["name"]]}, expected at least {c["min"]}')
            return values, rows
        finally:
            space.server_log = None
            if server and server.poll() is None:
                server.send_signal(signal.SIGQUIT)  # at once: nothing in there is wanted any more
                with contextlib.suppress(subprocess.TimeoutExpired):
                    server.wait(10)
            end_descendants(os.getpid())  # what does not obey, or has left its process group


def send_alarm(program, code, lines):
    """The existing alarm route's contract: the message on stdin, the subject in AFLDB_ALARM_SUBJECT, non-zero = not sent."""
    host = re.sub(r'[^A-Za-z0-9._-]', '', socket.gethostname())
    text = '\n'.join([f'AFLDB backup archive on {host} at {iso(now())}', *lines,
                      'See docs/runbooks/backup-archive.md, "When an alarm arrives".', ''])
    try:
        # AFLDB-ISSUE-445: a test run reaches only a stand-in in a temporary folder. The refusal is a failed alarm, never a quiet one.
        if os.environ.get('AFLDB_TEST_RUN') and not os.path.realpath(program).startswith(f'{os.path.realpath(tempfile.gettempdir())}/'):
            raise OSError('refused: AFLDB_TEST_RUN is set, and a test run sends no real alarm')
        sent = subprocess.run([program], input=text.encode(), timeout=120, check=False,
                              env=clean_env(AFLDB_ALARM_SUBJECT=f'AFLDB backup archive: problem {code} on {host}')).returncode
    except (OSError, subprocess.TimeoutExpired) as e:
        sent = e
    if sent != 0:
        log(f'the alarm command failed ({sent}): the alarm was NOT delivered')
        return ALARM_FAILED
    return code


def as_archive_error(e):
    if isinstance(e, ArchiveError):
        return e
    if isinstance(e, OSError):
        code = {**dict.fromkeys(SHORTAGE, LIMITED), errno.ENOSPC: NO_SPACE, errno.EDQUOT: NO_SPACE, errno.EFBIG: NO_SPACE, errno.EROFS: READ_ONLY, errno.EIO: DISK_IO,
                errno.ENODEV: DISK_IO, errno.ENXIO: DISK_IO, errno.ESTALE: DISK_IO}.get(e.errno, INTERNAL)
        return ArchiveError(code, f'{type(e).__name__}: {e}')
    return ArchiveError(INTERNAL, f'{type(e).__name__}: {e}')


class Stopped(ArchiveError):
    """A signal: ends the whole command, not only the destination in progress."""


stopping = []  # the signals received


def on_signal(number, _frame):
    stopping.append(number)
    stop_if_asked()


def stop_if_asked():
    """Asked again wherever this program waits or works for long: Python drops an exception that a handler raises while it forks."""
    if stopping:
        raise Stopped(INTERNAL, f'stopped by signal {stopping[0]}')


@contextlib.contextmanager
def lock(cfg, wait):
    """One lock for all operations: the destinations share the workspace and the export directory. Yields its descriptor."""
    try:
        fd = os.open(f'{cfg.state_dir}/lock', os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    except (FileNotFoundError, NotADirectoryError, PermissionError) as e:
        raise ArchiveError(CONFIG, f'{cfg.state_dir}: {e.strerror}') from None
    try:
        deadline = time.monotonic() + wait
        while True:
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if time.monotonic() >= deadline:
                    raise Busy(LOCKED, 'another archive operation is running; nothing done') from None
                time.sleep(0.1)
        yield fd
    finally:
        os.close(fd)


def reaped(pid, seconds):
    deadline = time.monotonic() + seconds
    while os.waitpid(pid, os.WNOHANG) == (0, 0):
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.02)
    return True


def descendants(root):
    """Process ids of everything below a process. A process whose parent ended is below the operation that started it (isolated())."""
    parents = {}
    for pid in filter(str.isdigit, os.listdir('/proc')):
        with contextlib.suppress(OSError), open(f'/proc/{pid}/stat', encoding='utf-8', errors='replace') as f:
            state, parent = f.read().rpartition(')')[2].split()[:2]
            if state != 'Z':
                parents[int(pid)] = int(parent)
    found, look = [], [root]
    while look:
        below = [pid for pid, parent in parents.items() if parent == look[-1]]
        look.pop()
        found += below
        look += below
    return found


def end_descendants(root, seconds=10):
    """End everything below a process with SIGKILL, until nothing new appears. In the units, systemd does the same once more."""
    deadline = time.monotonic() + seconds
    while pids := descendants(root):
        for pid in pids:
            with contextlib.suppress(ProcessLookupError, PermissionError):
                os.kill(pid, signal.SIGKILL)
        if time.monotonic() > deadline:
            log(f'{len(pids)} process(es) do not end; they are left behind')
            return
        time.sleep(0.02)


def end_orphans(known, seconds=5):
    """End what an operation left behind. When it is killed itself (lack of memory), it ends nothing: a PostgreSQL process that computes
    and never waits does not notice that its server is gone. Such processes come to this program, which is their next subreaper."""
    deadline, found = time.monotonic() + seconds, set()
    while (left := set(descendants(os.getpid())) - known) and time.monotonic() < deadline:
        found |= left
        for pid in left:
            with contextlib.suppress(ProcessLookupError, PermissionError):
                os.kill(pid, signal.SIGKILL)
        time.sleep(0.02)
    if left:
        log(f'{len(left)} process(es) of the operation do not end; they are left behind')
    elif found:
        log(f'ended {len(found)} process(es) that the operation left behind')
    kernel(libc.prctl, 36, 0, 0, 0, 0)  # set in isolated(), for the duration of one operation


def isolated(action, seconds, grace, lock_fd=None):
    """The value of action(), which runs in a process of its own with a time limit.

    A process that waits for a hanging device cannot even be killed. It is then left behind, which is harmless: it does not hold the
    lock, and with SIGKILL pending it never runs again.
    """
    kernel(libc.prctl, 36, 1, 0, 0, 0)  # PR_SET_CHILD_SUBREAPER, for end_orphans()
    parent, known, (r, w) = os.getpid(), set(descendants(os.getpid())), os.pipe()
    pid = os.fork()
    if pid == 0:
        try:
            os.setsid()
            kernel(libc.prctl, 1, int(signal.SIGKILL), 0, 0, 0)  # PR_SET_PDEATHSIG: the lock is the parent's, so end with it
            kernel(libc.prctl, 36, 1, 0, 0, 0)  # PR_SET_CHILD_SUBREAPER: nothing that it starts can get out from under it
            if os.getppid() != parent:
                os._exit(1)
            os.close(r)
            if lock_fd is not None:
                os.close(lock_fd)
            try:
                answer = {'value': action()}
            except BaseException as e:
                error = as_archive_error(e)
                answer = {'error': str(error), 'code': error.code, 'stopped': isinstance(e, Stopped)}
            end_descendants(os.getpid())
            write_all(w, json.dumps(answer).encode())
        finally:
            os._exit(1)  # the answer says how it went, not this
    os.close(w)
    data, deadline = b'', time.monotonic() + seconds
    try:
        while True:
            stop_if_asked()
            if not select.select([r], [], [], max(0, min(1, deadline - time.monotonic())))[0]:
                if time.monotonic() >= deadline:
                    raise ArchiveError(NO_ANSWER, f'not finished within {seconds} s: the device may not be answering')
                continue
            chunk = os.read(r, CHUNK)
            if not chunk:
                break
            data += chunk
    except BaseException:
        with contextlib.suppress(ProcessLookupError):
            os.kill(pid, signal.SIGTERM)
        if not reaped(pid, grace):
            end_descendants(pid, 5)
            with contextlib.suppress(ProcessLookupError):
                os.killpg(pid, signal.SIGKILL)
            if not reaped(pid, 2):
                log(f'process {pid} does not end; it is left behind')
        end_orphans({*known, pid})
        raise
    finally:
        os.close(r)
    reaped(pid, 5)
    end_orphans({*known, pid})
    if not data:
        raise ArchiveError(INTERNAL, 'the process of this operation ended without a result')
    answer = json.loads(data)
    if 'error' in answer:
        raise (Stopped if answer['stopped'] else ArchiveError)(answer['code'], answer['error'])
    return answer['value']


def at_each(cfg, probe, names, action, seconds, grace, lock_fd, op=None):
    """[(destination, value, error)]: the action at every destination, whatever happens at the others."""
    results = []
    for name in names:
        def work(name=name):
            with contextlib.closing(Archive(cfg.at(name), probe)) as archive:
                return action(archive)
        try:
            results.append((name, isolated(work, seconds, grace, lock_fd), None))
        except Stopped:
            raise
        except Exception as e:
            error = as_archive_error(e)
            if op and error.code == NO_ANSWER:  # its own process could not record how it ended
                with contextlib.suppress(ArchiveError, OSError), contextlib.closing(Archive(cfg.at(name), probe)) as archive:
                    archive.failed(op, error)
            results.append((name, None, error))
    return results


def status(cfg, probe, names):
    """(exit code, lines): causes, then their consequences, then warnings; the exit code is the first.

    This process reads only its own configuration and state, so that no device can keep it from sending the alarm.
    """
    with contextlib.ExitStack() as stack:
        try:
            lock_fd = stack.enter_context(lock(cfg, 0))
        except Busy:
            lock_fd = None

        def common():
            with contextlib.closing(Archive(cfg, probe)) as archive:
                return archive.common_problems()
        try:
            found = [tuple(p) for p in isolated(common, PROBE_SECONDS, PROBE_GRACE, lock_fd)]
        except Stopped:
            raise
        except Exception as e:
            error = as_archive_error(e)
            found = [(error.code, f'source: {error}')]
        for name, problems, error in at_each(cfg, probe, names, lambda a: a.problems(running=lock_fd is None), PROBE_SECONDS, PROBE_GRACE,
                                             lock_fd):
            found += [(c, f'{name}: {text}') for c, text in (problems if error is None else [(error.code, str(error))])]
    found.sort(key=lambda p: (p[0] >= STALE_ARCHIVE) + (p[0] == UNUSUAL))
    try:
        with contextlib.closing(Archive(cfg, probe)) as archive:
            write_json(archive.base, 'status.json', {
                'time': iso(now()), 'epoch': now(), 'exit': found[0][0] if found else OK, 'destinations': names,
                'problems': [f'{c} {t}' for c, t in found]}, 'state', 0o644)
    except (ArchiveError, OSError) as e:
        error = as_archive_error(e)
        found.append((error.code, f'status.json was not written: {error}'))
    return found[0][0] if found else OK, [f'PROBLEM {c} {text}' for c, text in found] or ['OK']


def main(argv=None, probe=None):
    parser = argparse.ArgumentParser(prog='afldb_archive.py', description='AFLDB backup archive (ISSUE-352)')
    parser.add_argument('--config', default='/etc/afldb-archive/archive.conf')
    parser.add_argument('--destination', metavar='NAME', help='only this one; default: every configured destination')
    parser.add_argument('--wait', type=int, default=2, help='seconds to wait for another operation to finish')
    sub = parser.add_subparsers(dest='op', required=True)
    sub.add_parser('run').add_argument('--dry-run', action='store_true')
    sub.add_parser('verify')
    restore = sub.add_parser('restore-check')
    restore.add_argument('--name')
    restore.add_argument('--accept-change', action='store_true')
    sub.add_parser('status').add_argument('--alarm', metavar='COMMAND')
    sub.add_parser('init')
    decrypt = sub.add_parser('decrypt-record')
    decrypt.add_argument('--name', required=True)
    decrypt.add_argument('--sha256', required=True)
    args = parser.parse_args(argv)
    os.umask(0o077)
    code, lines = OK, []
    stopping.clear()
    for number in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(number, on_signal)
    try:
        if os.geteuid() == 0:
            raise ArchiveError(CONFIG, 'must not run as root: run it as the archive account')
        cfg = Config(args.config)
        if args.destination and args.destination not in cfg.destinations:
            raise ArchiveError(CONFIG, f'no [destination:{args.destination}] in the configuration')
        if args.op in ('init', 'decrypt-record') and not args.destination:
            raise ArchiveError(CONFIG, f'{args.op} needs --destination')
        if args.op == 'restore-check' and args.accept_change and not args.name:
            raise ArchiveError(CONFIG, '--accept-change needs --name')
        names = [args.destination] if args.destination else list(cfg.destinations)
        if args.op == 'status':
            code, lines = status(cfg, probe, names)
            for line in lines:
                log(line)
        else:
            action = {'run': lambda a: a.run(args.dry_run), 'verify': Archive.verify, 'init': Archive.init,
                      'restore-check': lambda a: a.restore_check(args.name, args.accept_change),
                      'decrypt-record': lambda a: a.record_decrypt(args.name, args.sha256)}[args.op]
            op = args.op if args.op in ('run', 'verify', 'restore-check') and not getattr(args, 'dry_run', False) else None
            with lock(cfg, args.wait) as lock_fd:
                for name, _, error in at_each(cfg, probe, names, action, OPERATION_SECONDS, OPERATION_GRACE, lock_fd, op):
                    if error:
                        code = code or error.code
                        log(f'FAILED {args.op} {name} exit={error.code}: {error}')
    except Exception as e:  # the last line of defence: whatever happened, the exit code is not 0
        error = as_archive_error(e)
        code, lines = error.code, [f'FAILED {args.op} exit={error.code}: {error}']
        log(lines[0])
    # Outside the try: a broken configuration or a full state disk must still raise the alarm.
    if args.op == 'status' and args.alarm and code != OK:
        code = send_alarm(args.alarm, code, lines)
    return code


if __name__ == '__main__':
    sys.exit(main())
