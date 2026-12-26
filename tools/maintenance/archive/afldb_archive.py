#!/usr/bin/env python3
"""AFLDB-ISSUE-352: the archive tier. Copies already-verified database dumps to a dedicated external disk.

    afldb_archive.py [--config FILE] run [--dry-run]     copy new verified dumps, verify them, apply retention
    afldb_archive.py [--config FILE] verify              re-hash every archived dump
    afldb_archive.py [--config FILE] restore-check [--name DUMP]
                                                         restore one dump into a throwaway PostgreSQL and query it
    afldb_archive.py [--config FILE] status [--alarm COMMAND]
                                                         is the archive healthy? (exit code, status.json, alarm)
    afldb_archive.py [--config FILE] init-disk --disk N  attended, once per disk: directories and marker
    afldb_archive.py [--config FILE] absence --until ISO [--next DISK] [--reason TEXT] | --clear
                                                         declare that the disk will be unplugged, until a time,
                                                         and in a rotation which disk comes next
    afldb_archive.py [--config FILE] decrypt-record --name DUMP --sha256 HEX
                                                         record the owner's offline decryption test

It is an ADDITION: it reads the off-host pull's directory (tools/maintenance/offhost-pull.sh) and changes nothing there.
Operation, installation and limits: docs/runbooks/backup-archive-disk.md. NOT a defence against root on this host.

How a write can only land on the right disk:
  * the mount point must be a mount of a filesystem's own root ("/" in mountinfo). A directory of another filesystem,
    including the bind mounts systemd makes for ReadWritePaths=, is treated as "disk absent";
  * its device must be the one /dev/disk/by-uuid names for a configured UUID, must not share a physical disk with /,
    the source, the state, the work or any configured path, and (optionally) must have the configured serial;
  * the marker file in the managed directory must name the same disk and UUID;
  * the managed directory is opened ONCE. Every later access is relative to that descriptor with O_NOFOLLOW, so when the disk
    goes away writes fail; they cannot fall through to the directory underneath the mount point.

role = history is the one exception, for a separate computer that pulls for itself: the long history is kept on the SAME disk as
the pull directory. It drops only the checks that need a disk of its own (mount, UUID, serial, filesystem type, other device).
It must be configured explicitly and cannot be combined with any setting of the external disk.

How a success can only be reported for a proven copy: copy to incoming/, fsync, read back from the disk and compare
hashes, rename into dumps/, and only then write the receipt. No receipt = not a backup. Pointers move after that.

Python standard library only. Must not run as root. There is no environment variable or option that relaxes a check.
"""
import argparse
import configparser
import contextlib
import datetime as dt
import errno
import fcntl
import hashlib
import json
import mmap
import os
import re
import shutil
import signal
import socket
import stat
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
ABSENT_DECLARED = 10    # the disk is not mounted, inside a declared absence
ABSENT = 11             # the disk is not mounted
WRONG_DISK = 12         # something is mounted, but it is not the configured disk
READ_ONLY = 13          # the disk is mounted read-only
NO_SPACE = 14
DISK_IO = 15            # I/O error, or the disk went away during the run
BOTH_CONNECTED = 16     # status: two disks of a rotation are connected, so none is out of reach
WRONG_TURN = 17         # status: a rotation disk is connected, but the other one is due
SOURCE_MISSING = 20
SOURCE_STALE = 21
SOURCE_INVALID = 22     # a source dump failed its checksum, archive or name check
ARCHIVE_DAMAGED = 30    # an archived dump is missing or differs from its receipt
UNEXPECTED = 31         # an object in the managed directory that this tool did not write
HOLD = 32               # retention is on hold
NO_KEY = 40             # encryption is configured and cannot be performed
RESTORE_FAILED = 50
RUN_FAILED = 60         # status: the last operation failed or was interrupted
STALE_ARCHIVE = 61
STALE_VERIFY = 62
STALE_RESTORE = 63
STALE_DECRYPT = 64
STALE_DISK = 65         # status: one disk of a rotation has not been seen for too long
LOCKED = 75

MELBOURNE = ZoneInfo('Australia/Melbourne')  # dump names carry the source host's local time (backup.sh)
DUMP_RE = re.compile(r'([a-z][a-z0-9_]*)-(\d{8})-(\d{6})\.dump')
TEMP_RE = re.compile(r'\.tmp-\d{8}T\d{6}Z-\d+-[a-z0-9_.-]+')
HEX64 = re.compile(r'[0-9a-f]{64}')
SUBDIRS = ('incoming', 'dumps', 'receipts', 'restores', 'quarantine')
MARKER = 'afldb-archive-disk.json'
LATEST = 'latest-verified.json'
RESTORED = 'latest-restore-verified.json'
CHUNK = 1 << 20
GIB = 1 << 30


class ArchiveError(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def now():
    return int(time.time())


def iso(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def log(message):
    print(f'{iso(now())} afldb-archive: {message}', flush=True)


# ------------------------------------------------------------------------------------------------ configuration
class Config:
    INTS = {  # key: (default, minimum)
        'reserve_gib': (50, 0), 'work_reserve_gib': (10, 0), 'keep_daily': (30, 1), 'keep_weekly': (12, 0),
        'keep_monthly': (12, 0), 'max_delete_per_run': (7, 1), 'max_source_age_hours': (30, 1),
        'max_archive_age_hours': (30, 1), 'max_verify_age_hours': (216, 1), 'max_restore_age_hours': (216, 1),
        'max_decrypt_age_days': (100, 1), 'max_disk_gap_days': (45, 1), 'max_absence_days': (14, 1),
    }
    PATHS = ('source_dir', 'state_dir', 'work_dir', 'pg_bindir', 'restore_checks')
    STRINGS = ('database', 'encryption')
    ROLES = {'disk': ('mount_point', 'managed_dir', 'fstype'), 'history': ('history_dir',)}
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
        self.role = raw.pop('role', 'disk')
        if self.role not in self.ROLES:
            raise ArchiveError(CONFIG, 'role must be disk (the default) or history')
        place = self.ROLES[self.role]  # a setting of the other role is unknown here, and refused
        known = {*self.INTS, *self.PATHS, *self.STRINGS, *self.OPTIONAL, *place}
        if set(raw) - known:
            raise ArchiveError(CONFIG, f'unknown settings: {sorted(set(raw) - known)}')
        missing = [k for k in (*self.PATHS, *self.STRINGS, *place) if not raw.get(k)]
        if missing:
            raise ArchiveError(CONFIG, f'missing settings: {missing}')
        for key, (default, minimum) in self.INTS.items():
            value = raw.get(key, str(default))
            if not re.fullmatch(r'\d{1,6}', value) or int(value) < minimum:
                raise ArchiveError(CONFIG, f'{key} must be a whole number of at least {minimum}')
            setattr(self, key, int(value))
        for key in (*self.PATHS, *self.STRINGS, *self.OPTIONAL, *place):
            setattr(self, key, raw.get(key, ''))
        self.forbid = [p.strip() for p in self.forbid_devices_of.split(',') if p.strip()]
        for p in (*(getattr(self, k) for k in self.PATHS), raw[place[0]], *self.forbid,
                  *filter(None, (self.gpg_key_file, self.export_dir))):
            if not p.startswith('/') or os.path.normpath(p) != p:
                raise ArchiveError(CONFIG, f'not a plain absolute path: {p}')
        if self.role == 'history':
            self.managed = self.history_dir
        elif self.mount_point == '/' or not re.fullmatch(r'[a-z][a-z0-9-]*', self.managed_dir):
            raise ArchiveError(CONFIG, 'mount_point must not be / and managed_dir must be one plain name')
        else:
            self.managed = f'{self.mount_point}/{self.managed_dir}'
        if not re.fullmatch(r'[a-z][a-z0-9_]*', self.database):
            raise ArchiveError(CONFIG, 'database must be a plain name')
        if self.encryption not in ('gpg', 'none'):
            raise ArchiveError(CONFIG, 'encryption must be gpg or none')
        self.gpg_fingerprint = self.gpg_fingerprint.replace(' ', '').upper()
        if self.encryption == 'gpg' and not (self.gpg_key_file and re.fullmatch(r'[0-9A-F]{40}', self.gpg_fingerprint)):
            raise ArchiveError(CONFIG, 'encryption = gpg needs gpg_key_file and the full 40-digit gpg_fingerprint')
        if self.export_dir and self.encryption != 'gpg':
            raise ArchiveError(CONFIG, 'export_dir needs encryption = gpg: nothing leaves this host unencrypted')
        self.disks = {}
        for section in parser.sections():
            if section == 'archive':
                continue
            m = re.fullmatch(r'disk:([a-z0-9-]+)', section)
            disk = dict(parser[section])
            if not m or set(disk) - {'uuid', 'serial'} or not re.fullmatch(r'[0-9A-Fa-f-]{8,40}', disk.get('uuid', '')):
                raise ArchiveError(CONFIG, f'bad section [{section}]: expected [disk:name] with uuid and optionally serial')
            self.disks[m[1]] = disk
        if self.role == 'history':
            if self.disks:
                raise ArchiveError(CONFIG, 'role = history takes no [disk:...] section')
            self.disks = {'history': {'uuid': 'none'}}
        if not self.disks or len({d['uuid'] for d in self.disks.values()}) != len(self.disks):
            raise ArchiveError(CONFIG, 'at least one [disk:name] is needed, each with its own uuid')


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
            digest.update(memoryview(buffer)[:n])
            total += n
    finally:
        os.close(fd)
    return digest.hexdigest(), total, method


def clean_env(**extra):
    """No PG*, GNUPGHOME or other inherited routing for child processes."""
    return {'PATH': '/usr/bin:/bin', 'LC_ALL': 'C.UTF-8', 'TZ': 'UTC', **extra}


def command(argv, what, code, timeout=3600, **kwargs):
    try:
        p = subprocess.run(argv, env=clean_env(), stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout, **kwargs)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise ArchiveError(code, f'{what}: {e}') from None
    if p.returncode != 0:
        tail = p.stderr.decode('utf-8', 'replace').strip().splitlines()[-3:]
        raise ArchiveError(code, f'{what} failed (exit {p.returncode}): {" | ".join(tail)}')
    return p.stdout.decode('utf-8', 'replace')


def table_data_entries(cfg, fd, code):
    """How many tables the dump says it holds data for.

    The table of contents is at the START of a dump, so listing it does not notice a missing end. Writing the whole dump out as
    SQL to nowhere reads and decompresses every block.
    """
    os.lseek(fd, 0, os.SEEK_SET)
    command([f'{cfg.pg_bindir}/pg_restore', '--file=/dev/null'], 'reading the whole dump', code, stdin=fd)
    os.lseek(fd, 0, os.SEEK_SET)
    listing = command([f'{cfg.pg_bindir}/pg_restore', '--list'], 'pg_restore --list', code, stdin=fd)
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
        """{kernel name: serial or ''} of the whole disks under a device (through partitions, LVM, RAID and LUKS)."""
        node = os.path.realpath(f'/sys/dev/block/{os.major(dev)}:{os.minor(dev)}')
        if not os.path.isdir(node):
            return {}
        slaves = os.listdir(f'{node}/slaves') if os.path.isdir(f'{node}/slaves') else []
        if slaves:
            found = {}
            for s in slaves:
                with open(f'/sys/class/block/{s}/dev', encoding='ascii') as f:
                    major, minor = f.read().strip().split(':')
                found.update(self.physical_disks(os.makedev(int(major), int(minor))))
            return found
        if os.path.exists(f'{node}/partition'):
            node = os.path.dirname(node)
        with open(f'{node}/dev', encoding='ascii') as f:
            number = f.read().strip()
        serial = ''
        with contextlib.suppress(FileNotFoundError), open(f'/run/udev/data/b{number}', encoding='utf-8', errors='replace') as f:
            for line in f:
                if line.startswith('E:ID_SERIAL_SHORT='):
                    serial = line.rstrip('\n').partition('=')[2]
        return {os.path.basename(node): serial}


class Disk:
    """The managed directory on the identified disk, held open by descriptor."""

    def __init__(self, cfg, probe, initialising=None):
        self.cfg, self.probe = cfg, probe
        self.fds = {}
        if cfg.role == 'history':
            try:
                self._open_history(initialising)
            except BaseException:
                self.close()
                raise
            return
        mounted = [m for m in probe.mounts() if m['path'] == cfg.mount_point]
        if not mounted or mounted[-1]['root'] != '/':
            raise ArchiveError(ABSENT, f'no disk is mounted at {cfg.mount_point}')
        mount = mounted[-1]  # the topmost mount is the one a path reaches
        try:
            self._open(mount, initialising)
        except BaseException:
            self.close()
            raise

    def _open_history(self, initialising):
        """A directory on the disk of the pull. What identifies it is its marker, so a missing mount still cannot be written to."""
        cfg = self.cfg
        self.name, self.uuid = 'history', 'none'
        real = os.path.realpath(cfg.history_dir)
        for path in (cfg.source_dir, cfg.work_dir):
            other = os.path.realpath(path)
            if os.path.commonpath([real, other]) in (real, other):
                raise ArchiveError(CONFIG, f'history_dir and {path} must not contain each other')
        try:
            parent = self.fds['mount'] = os.open(os.path.dirname(cfg.history_dir), os.O_RDONLY | os.O_DIRECTORY)
            self.dev = os.stat(cfg.history_dir, follow_symlinks=False).st_dev
        except OSError as e:
            raise ArchiveError(ABSENT, f'history_dir: {e.strerror}') from None
        if os.fstatvfs(parent).f_flag & os.ST_RDONLY:
            raise ArchiveError(READ_ONLY, 'the disk of history_dir is mounted read-only')
        self._open_managed(parent, os.path.basename(cfg.history_dir), initialising)

    def _open(self, mount, initialising):
        cfg, probe = self.cfg, self.probe
        mount_fd = self.fds['mount'] = os.open(cfg.mount_point, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        self.dev = os.fstat(mount_fd).st_dev
        if self.dev != mount['dev']:
            raise ArchiveError(WRONG_DISK, f'{cfg.mount_point} is not on the device that is mounted there')
        ours = probe.physical_disks(self.dev)
        for path in ('/', cfg.source_dir, cfg.state_dir, cfg.work_dir, *cfg.forbid):
            try:
                other = os.stat(path).st_dev
            except OSError as e:
                raise ArchiveError(CONFIG, f'cannot check the device of {path}: {e.strerror}') from None
            if other == self.dev or set(ours) & set(probe.physical_disks(other)):
                raise ArchiveError(WRONG_DISK, f'{cfg.mount_point} is on the same disk as {path}')
        names = [n for n, d in cfg.disks.items() if probe.uuid_device(d['uuid']) == self.dev]
        if len(names) != 1:
            raise ArchiveError(WRONG_DISK, f'the filesystem at {cfg.mount_point} has no configured UUID')
        self.name = names[0]
        self.uuid, serial = cfg.disks[self.name]['uuid'], cfg.disks[self.name].get('serial')
        if serial and list(ours.values()) != [serial]:
            raise ArchiveError(WRONG_DISK, f'the disk with the UUID of "{self.name}" does not have its serial number')
        if mount['fstype'] != cfg.fstype:
            raise ArchiveError(WRONG_DISK, f'filesystem type is {mount["fstype"]}, expected {cfg.fstype}')
        if os.fstatvfs(mount_fd).f_flag & os.ST_RDONLY:
            raise ArchiveError(READ_ONLY, f'{cfg.mount_point} is mounted read-only')
        self._open_managed(mount_fd, cfg.managed_dir, initialising)

    def _open_managed(self, parent, directory, initialising):
        self.root = self._subdir(parent, directory, 'root')
        expected = {'format': 'afldb-archive-disk/1', 'disk': self.name, 'uuid': self.uuid}
        if initialising is not None:
            if initialising != self.name:
                raise ArchiveError(WRONG_DISK, f'this is disk "{self.name}", not "{initialising}"')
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
            raise ArchiveError(WRONG_DISK, f'the marker file does not identify disk "{self.name}"')
        extra = {n for n in os.listdir(self.root) if not TEMP_RE.fullmatch(n)} - {MARKER, LATEST, RESTORED, *SUBDIRS}
        if extra:
            raise ArchiveError(UNEXPECTED, f'{len(extra)} unexpected object(s) in the managed directory')
        for d in SUBDIRS:
            self._subdir(self.root, d, d)

    def _subdir(self, parent, name, key):
        try:
            fd = self.fds[key] = os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
        except OSError as e:
            raise ArchiveError(WRONG_DISK, f'managed directory {name}: {e.strerror}') from None
        st = os.fstat(fd)
        if st.st_dev != self.dev or st.st_uid != os.geteuid() or st.st_mode & 0o077:
            raise ArchiveError(WRONG_DISK, f'managed directory {name} must be on this disk, owned by this account, mode 0700')
        return fd

    def __getitem__(self, key):
        return self.fds[key]

    def close(self):
        for fd in self.fds.values():
            with contextlib.suppress(OSError):
                os.close(fd)
        self.fds = {}

    def recheck(self):
        """The path still leads to the directory held open: the disk was not unplugged or replaced meanwhile."""
        try:
            here, path = os.fstat(self.root), os.stat(self.cfg.managed, follow_symlinks=False)
            same = (here.st_dev, here.st_ino) == (path.st_dev, path.st_ino)
            if self.cfg.role == 'disk':
                same = same and self.probe.uuid_device(self.uuid) == self.dev
        except OSError:
            same = False
        if not same:
            raise ArchiveError(DISK_IO, 'the disk was removed or replaced during the run')

    def free(self):
        v = os.fstatvfs(self.root)
        return v.f_bavail * v.f_frsize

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
    """The names to keep: the last dump of each of the newest N days, ISO weeks and months that HAVE a dump.

    Counting periods that have a dump, not calendar time, means a gap in backups never makes retention delete more.
    """
    keep = set()
    dates = {n: dt.datetime.strptime(DUMP_RE.fullmatch(n)[2], '%Y%m%d').date() for n in names}
    for count, period in ((cfg.keep_daily, lambda d: d), (cfg.keep_weekly, lambda d: d.isocalendar()[:2]),
                          (cfg.keep_monthly, lambda d: (d.year, d.month))):
        last = {}
        for name in sorted(names):
            last[period(dates[name])] = name
        keep.update(last[p] for p in sorted(last)[len(last) - min(count, len(last)):])
    return keep


# ------------------------------------------------------------------------------------------------ encryption
@contextlib.contextmanager
def gpg_home():
    path = tempfile.mkdtemp(prefix='afldb-archive-gpg-')
    try:
        yield path
    finally:
        shutil.rmtree(path, ignore_errors=True)


def check_key(cfg):
    """Refuse unless the key file holds exactly the configured PUBLIC key."""
    if cfg.encryption == 'none':
        return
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


def transfer(cfg, src, out):
    """Copy src to out, encrypting when configured. Returns (source sha256, source bytes, stored sha256, stored bytes)."""
    plain, stored = [hashlib.sha256(), 0], [hashlib.sha256(), 0]

    def source_chunks():
        while chunk := os.read(src, CHUNK):
            plain[0].update(chunk)
            plain[1] += len(chunk)
            yield chunk

    def store(chunk):
        write_all(out, chunk)
        stored[0].update(chunk)
        stored[1] += len(chunk)

    if cfg.encryption == 'none':
        for chunk in source_chunks():
            store(chunk)
    else:
        with gpg_home() as home, tempfile.TemporaryFile() as err:
            argv = ['gpg', '--batch', '--no-tty', '--homedir', home, '--trust-model', 'always', '--compress-algo', 'none',
                    '--recipient-file', cfg.gpg_key_file, '--output', '-', '--encrypt']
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
    def __init__(self, cfg, probe=None, wait=2):
        self.cfg, self.probe, self.tag, self.wait = cfg, probe or Probe(), run_id(), wait
        try:
            self.state = os.open(cfg.state_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        except OSError as e:
            raise ArchiveError(CONFIG, f'state_dir: {e.strerror}') from None

    # -- local state ---------------------------------------------------------------------------------------
    def put(self, name, record):
        write_json(self.state, f'{name}.json', record, 'state', 0o644)

    def get(self, name):
        try:
            return read_json(self.state, f'{name}.json')
        except (OSError, ValueError):
            return None

    @contextlib.contextmanager
    def lock(self, wait=None):
        fd = os.open('lock', os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600, dir_fd=self.state)
        try:
            deadline = time.monotonic() + (self.wait if wait is None else wait)  # status takes the lock for an instant; that must not cost a night's run
            while True:
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    if time.monotonic() >= deadline:
                        raise ArchiveError(LOCKED, 'another archive operation is running; nothing done') from None
                    time.sleep(0.1)
            yield
        finally:
            os.close(fd)

    def absence(self):
        """The declared absence in force, or None."""
        a = self.get('absence')
        try:
            limit = a['declared'] + self.cfg.max_absence_days * 86400
            return a if a['declared'] - 3600 <= now() < min(a['until'], limit) else None
        except (KeyError, TypeError):
            return None

    def open_disk(self, **kwargs):
        try:
            return Disk(self.cfg, self.probe, **kwargs)
        except ArchiveError as e:
            if e.code != ABSENT or self.cfg.role == 'history':
                raise
            if os.access(self.cfg.mount_point, os.W_OK):
                raise ArchiveError(WRONG_DISK, f'no disk is mounted at {self.cfg.mount_point} and this account can write to the '
                                   'directory underneath: make it root-owned and mode 0555') from None
            if self.absence():
                raise ArchiveError(ABSENT_DECLARED, f'{e} (declared absence)') from None
            raise

    def recorded(self, op, action):
        """Run one operation under the lock. Its result is recorded as failed until it is known to have succeeded."""
        with self.lock():
            attempt = {'op': op, 'run': self.tag, 'started': now(), 'result': 'running'}
            self.put(f'attempt-{op}', attempt)
            try:
                with contextlib.closing(self.open_disk()) as disk:
                    detail = action(disk)
                    disk.recheck()
                    disks = self.get('disks') or {}
                    disks[disk.name] = {'seen': now(), 'op': op}
                    self.put('disks', disks)
                self.put(f'ok-{op}', {**attempt, 'result': 'ok', 'ended': now(), **detail})
                self.put(f'attempt-{op}', {**attempt, 'result': 'ok', 'ended': now(), **detail})
            except BaseException as e:
                error = as_archive_error(e)
                result = 'absent-declared' if error.code == ABSENT_DECLARED else 'failed'
                self.put(f'attempt-{op}', {**attempt, 'result': result, 'ended': now(), 'exit': error.code, 'error': str(error)})
                raise
        log(f'{op} ok: {json.dumps(detail, sort_keys=True)}')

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
            with self.lock(), contextlib.closing(self.open_disk()) as disk:
                self.plan_only(disk)
        else:
            self.recorded('run', self.do_run)

    def plan(self, disk):
        sources, source_problems, source_hold = self.sources()
        entries, damaged = disk.entries()
        problems = [(SOURCE_INVALID, p) for p in source_problems]
        problems += [(ARCHIVE_DAMAGED, f'{s}: {why}') for s, why in damaged]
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
        held = source_hold or os.path.lexists(f'{self.cfg.state_dir}/HOLD')
        return sources, entries, problems, copy, held

    def plan_only(self, disk):
        _, entries, problems, copy, held = self.plan(disk)
        delete = sorted(entries.keys() - self.protected(disk, entries.keys() | set(copy)))
        log(f'DRY RUN on disk "{disk.name}": {len(entries)} archived; would copy {copy}; would delete {delete}; '
            f'hold={held}; problems={[p for _, p in problems]}')
        if problems:
            raise ArchiveError(*problems[0])

    def do_run(self, disk):
        check_key(self.cfg)
        disk.tidy(self.tag)
        sources, entries, problems, copy, held = self.plan(disk)
        if not sources:
            raise ArchiveError(SOURCE_MISSING, 'the source directory holds no verified dump')
        self.need_space(disk, copy)
        fresh = set()
        for name in copy:
            try:
                entries[name] = self.store(disk, name, sources[name])
                fresh.add(name)
            except ArchiveError as e:
                if e.code != SOURCE_INVALID:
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
        if problems:
            for _, text in problems:
                log(f'PROBLEM {text}')
            raise ArchiveError(problems[0][0], f'{len(problems)} problem(s), first: {problems[0][1]}')
        newest = max(entries)
        return {'disk': disk.name, 'copied': sorted(fresh), 'deleted': deleted, 'archived': len(entries), 'newest': newest,
                'newest_epoch': stamp_epoch(newest), 'free_bytes': disk.free()}

    def need_space(self, disk, names):
        need = self.cfg.reserve_gib * GIB
        for name in names:
            with contextlib.suppress(OSError):
                need += os.stat(f'{self.cfg.source_dir}/{name}', follow_symlinks=False).st_size * 102 // 100 + 65536
        if disk.free() < need:
            raise ArchiveError(NO_SPACE, f'{disk.free()} bytes free on the disk, {need} needed including the reserve')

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
        try:
            out = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600, dir_fd=disk['incoming'])
            try:
                try:
                    source_sha, source_bytes, stored_sha, stored_bytes = transfer(self.cfg, src, out)
                    os.fsync(out)
                finally:
                    os.close(out)
                if source_sha != expected:
                    raise ArchiveError(SOURCE_INVALID, f'{name}: the source does not match its checksum')
                tables = table_data_entries(self.cfg, src, SOURCE_INVALID)
                back_sha, back_bytes, method = read_back(disk['incoming'], temp)
                if (back_sha, back_bytes) != (stored_sha, stored_bytes):
                    raise ArchiveError(DISK_IO, f'{name}: the disk returned other bytes than were written')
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
            'readback': method, 'disk': disk.name, 'run': self.tag, 'completed': iso(now()),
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

    def protected(self, disk, names):
        """What retention must not delete: its own keep set and every dump a pointer names."""
        return retained(self.cfg, names) | {max(names)} | {disk.pointer(p).get('name') for p in (LATEST, RESTORED)}

    def retain(self, disk, entries):
        delete = sorted(entries.keys() - self.protected(disk, entries.keys()))
        # A disk that was away has that many more days to catch up on. The allowance grows with this host's clock, never with
        # the number of dumps the source offers.
        seen = ((self.get('disks') or {}).get(disk.name) or {}).get('seen', now())
        if len(delete) > self.cfg.max_delete_per_run + max(0, now() - seen) // 86400:
            os.close(os.open('HOLD', os.O_WRONLY | os.O_CREAT, 0o644, dir_fd=self.state))
            raise ArchiveError(HOLD, f'retention wants to delete {len(delete)} dumps, more than max_delete_per_run; hold set, '
                               'nothing deleted')
        disk.recheck()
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
        """Optional: ciphertext for another machine or an upload tool to take. Files are only ever added.

        NAME.dump.gpg appears only when complete; NAME.dump.gpg.sha256 exists before it. MANIFEST.sha256 lists every file, for
        `sha256sum -c`. What the taker keeps, and for how long, is the taker's own rule.
        """
        out = os.open(self.cfg.export_dir, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            present = set(os.listdir(out))
            for name in sorted(present):
                if TEMP_RE.fullmatch(name):
                    os.unlink(name, dir_fd=out)
            for name in sorted(entries):
                stored, sha = entries[name]['stored'], entries[name]['stored_sha256']
                if stored in present or stored == name:
                    continue
                v = os.fstatvfs(out)
                if v.f_bavail * v.f_frsize < entries[name]['stored_bytes'] + self.cfg.work_reserve_gib * GIB:
                    raise ArchiveError(NO_SPACE, 'too little space; remove files that every taker has')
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
                if read_back(out, temp)[0] != sha:
                    raise ArchiveError(DISK_IO, f'{stored}: the copy differs')
                write_atomic(out, f'{stored}.sha256', f'{sha}  {stored}\n'.encode(), self.tag, 0o644)
                os.rename(temp, stored, src_dir_fd=out, dst_dir_fd=out)
                present.add(stored)
                log(f'exported {stored}')
            lines = []
            for stored in sorted(n for n in present if n.endswith('.gpg') and stored_name(self.cfg, n)):
                with os.fdopen(open_regular(out, f'{stored}.sha256'), 'rb') as f:
                    lines.append(f.read(1000))
            write_atomic(out, 'MANIFEST.sha256', b''.join(lines), self.tag, 0o644)
        finally:
            os.close(out)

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
        for stored, why in bad.items():
            disk.quarantine(stored, self.tag, why)
        self.point(disk, entries)
        if bad:
            raise ArchiveError(ARCHIVE_DAMAGED, f'{len(bad)} damaged dump(s) quarantined; {len(entries)} intact')
        if not entries:
            raise ArchiveError(ARCHIVE_DAMAGED, 'the archive holds no backup')
        return {'disk': disk.name, 'verified': len(entries), 'newest': max(entries)}

    # -- restore-check -------------------------------------------------------------------------------------
    def restore_check(self, name=None):
        self.recorded('restore-check', lambda disk: self.do_restore_check(disk, name))

    def do_restore_check(self, disk, name):
        cfg = self.cfg
        checks = load_checks(cfg.restore_checks)
        entries, _ = disk.entries()
        name = name or disk.pointer(LATEST).get('name')
        if name not in entries:
            raise ArchiveError(RESTORE_FAILED, 'there is no verified dump of that name to restore')
        receipt = entries[name]
        if not self.intact(disk, receipt):
            raise ArchiveError(ARCHIVE_DAMAGED, f'{name}: the archived bytes differ from the receipt')
        encrypted = receipt['stored'] != name
        self.clear_work()
        v = os.statvfs(cfg.work_dir)
        need = receipt['source_bytes'] * 30 + cfg.work_reserve_gib * GIB  # measured expansion is about 17 times
        if v.f_bavail * v.f_frsize < need:
            raise ArchiveError(NO_SPACE, f'restore workspace: {need} bytes needed in {cfg.work_dir}')
        work = f'{cfg.work_dir}/restore-{self.tag}'
        os.mkdir(work, 0o700)
        started = time.monotonic()
        try:
            # With encryption there is no key here to decrypt with: the source copy, proven identical to what was encrypted, is
            # restored instead, and the receipt says so. The owner's offline decryption test covers the rest.
            src_dir = os.open(cfg.source_dir, os.O_RDONLY | os.O_DIRECTORY) if encrypted else disk['dumps']
            try:
                src = open_regular(src_dir, name)
            except OSError as e:
                raise ArchiveError(RESTORE_FAILED, f'{name}: {e.strerror}') from None
            finally:
                if encrypted:
                    os.close(src_dir)
            digest = hashlib.sha256()
            with os.fdopen(src, 'rb') as f, open(f'{work}/dump', 'xb') as copy:
                while chunk := f.read(CHUNK):
                    digest.update(chunk)
                    copy.write(chunk)
            if digest.hexdigest() != receipt['source_sha256']:
                raise ArchiveError(RESTORE_FAILED, f'{name}: the bytes to restore are not the archived dump')
            values = restore_and_query(cfg, work, checks)
        finally:
            shutil.rmtree(work)
        record = {'format': 'afldb-archive-restore/1', 'name': name, 'source_sha256': receipt['source_sha256'],
                  'restored_from': 'source copy with the archived checksum' if encrypted else 'archive disk',
                  'decryption_tested': False if encrypted else 'not encrypted', 'checks': values,
                  'seconds': round(time.monotonic() - started, 1), 'run': self.tag, 'completed': iso(now())}
        write_json(disk['restores'], f'{self.tag}.json', record, self.tag)
        write_json(disk.root, RESTORED, {'name': name, 'receipt': f'{self.tag}.json', 'verified': iso(now())}, self.tag)
        return {'disk': disk.name, 'name': name, 'checks': values, 'restored_from': record['restored_from']}

    def clear_work(self):
        """Remove what a killed restore check left behind, unless its PostgreSQL still runs."""
        for d in os.listdir(self.cfg.work_dir):
            if not re.fullmatch(r'restore-\d{8}T\d{6}Z-\d+', d):
                continue
            path = f'{self.cfg.work_dir}/{d}'
            with contextlib.suppress(FileNotFoundError, ValueError, ProcessLookupError):
                with open(f'{path}/data/postmaster.pid', encoding='ascii') as f:
                    pid = int(f.readline())
                if os.path.realpath(f'/proc/{pid}/cwd') == os.path.realpath(f'{path}/data'):
                    raise ArchiveError(RESTORE_FAILED, f'the PostgreSQL of an earlier restore check still runs (pid {pid})')
            shutil.rmtree(path)
            log(f'removed the workspace of an interrupted restore check: {d}')

    # -- status --------------------------------------------------------------------------------------------
    def problems(self):
        cfg, found = self.cfg, []
        away = self.absence()
        try:
            with contextlib.closing(self.open_disk()) as disk:
                on_disk = disk.pointer(LATEST).get('name')
                away = None
                if not on_disk:
                    found.append((STALE_ARCHIVE, f'disk "{disk.name}" has no verified backup'))
                else:  # its own newest backup: after a swap, the last run says nothing about the disk now connected
                    self.age(found, STALE_ARCHIVE, f'verified backup on disk "{disk.name}"',
                             stamp_epoch(on_disk) if stored_name(cfg, on_disk) else None, cfg.max_archive_age_hours)
                due = (self.get('due') or {}).get('disk')
                if due in cfg.disks and due != disk.name:
                    found.append((WRONG_TURN, f'disk "{disk.name}" is connected, but disk "{due}" is due'))
        except ArchiveError as e:
            if e.code != ABSENT_DECLARED:
                found.append((e.code, str(e)))
                away = None
        except OSError as e:
            found.append((DISK_IO, f'disk: {e.strerror}'))
        connected = [n for n, d in cfg.disks.items() if self.probe.uuid_device(d['uuid']) is not None]
        if len(connected) > 1:
            found.append((BOTH_CONNECTED, f'disks {connected} are connected at the same time: unplug all but one'))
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
        except ArchiveError as e:
            held = False
            found.append((e.code, str(e)))
        if held or os.path.lexists(f'{cfg.state_dir}/HOLD'):
            found.append((HOLD, 'retention is on hold: an operator must decide'))
        try:
            with self.lock(wait=0):
                running = False
        except ArchiveError:
            running = True
        for op, limit, code, since in (('run', cfg.max_archive_age_hours, STALE_ARCHIVE, 'newest_epoch'),
                                       ('verify', cfg.max_verify_age_hours, STALE_VERIFY, 'ended'),
                                       ('restore-check', cfg.max_restore_age_hours, STALE_RESTORE, 'ended')):
            attempt = self.get(f'attempt-{op}') or {}
            if attempt.get('result') == 'failed':
                found.append((RUN_FAILED, f'the last {op} failed (exit {attempt.get("exit")}): {attempt.get("error")}'))
            elif attempt.get('result') == 'running' and not running:
                found.append((RUN_FAILED, f'the last {op} was interrupted (started {iso(attempt.get("started", 0))})'))
            if not away:
                self.age(found, code, f'successful {op}', (self.get(f'ok-{op}') or {}).get(since), limit)
        if cfg.encryption == 'gpg':
            self.age(found, STALE_DECRYPT, 'offline decryption test', (self.get('ok-decrypt') or {}).get('ended'),
                     cfg.max_decrypt_age_days * 24)
        if len(cfg.disks) > 1:
            seen = self.get('disks') or {}
            for name in cfg.disks:
                self.age(found, STALE_DISK, f'use of disk "{name}"', (seen.get(name) or {}).get('seen'), cfg.max_disk_gap_days * 24)
        return found, away

    @staticmethod
    def age(found, code, what, epoch, limit_hours):
        if not isinstance(epoch, int):
            found.append((code, f'no {what} is recorded'))
        elif not -3600 <= now() - epoch <= limit_hours * 3600:
            found.append((code, f'last {what}: {iso(epoch)}, limit {limit_hours} h'))

    def status(self):
        found, away = self.problems()
        found.sort(key=lambda p: p[0] >= STALE_ARCHIVE)  # causes before their consequences; the exit code is the first
        code = found[0][0] if found else (ABSENT_DECLARED if away else OK)
        lines = [f'PROBLEM {c} {text}' for c, text in found] or ['OK' if not away else 'OK, the disk is away as declared']
        self.put('status', {'time': iso(now()), 'epoch': now(), 'exit': code, 'problems': [f'{c} {t}' for c, t in found],
                            'absence_until': iso(away['until']) if away else None})
        return code, lines

    # -- attended commands ---------------------------------------------------------------------------------
    def init_disk(self, name):
        if name not in self.cfg.disks:
            raise ArchiveError(CONFIG, f'no [disk:{name}] in the configuration')
        with self.lock(), contextlib.closing(self.open_disk(initialising=name)) as disk:
            log(f'disk "{disk.name}" is ready; {disk.free() // GIB} GiB free')

    def declare_absence(self, until, reason, due=None):
        if self.cfg.role == 'history':
            raise ArchiveError(CONFIG, 'role = history has no disk that could be away')
        if due and due not in self.cfg.disks:
            raise ArchiveError(CONFIG, f'no [disk:{due}] in the configuration')
        try:
            when = dt.datetime.fromisoformat(until)
        except ValueError:
            raise ArchiveError(CONFIG, '--until must be an ISO date and time, for example 2027-01-10T18:00') from None
        epoch = int((when if when.tzinfo else when.replace(tzinfo=MELBOURNE)).timestamp())
        if not now() < epoch <= now() + self.cfg.max_absence_days * 86400:
            raise ArchiveError(CONFIG, f'--until must be in the next {self.cfg.max_absence_days} days')
        self.put('absence', {'declared': now(), 'until': epoch, 'reason': reason})
        if due:
            self.put('due', {'disk': due, 'declared': now()})
        log(f'absence declared until {iso(epoch)}: {reason}' + (f'; next disk "{due}"' if due else ''))

    def clear_absence(self):
        with contextlib.suppress(FileNotFoundError):
            os.unlink('absence.json', dir_fd=self.state)
        log('no absence is declared')

    def record_decrypt(self, name, sha):
        with self.lock(), contextlib.closing(self.open_disk()) as disk:
            entries, _ = disk.entries()
        if name not in entries or entries[name]['stored'] == name:
            raise ArchiveError(CONFIG, 'no encrypted dump of that name is archived')
        if sha.lower() != entries[name]['source_sha256']:
            raise ArchiveError(RESTORE_FAILED, f'{name}: the decrypted file is NOT the dump that was archived')
        self.put('ok-decrypt', {'name': name, 'sha256': sha.lower(), 'ended': now()})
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


def restore_and_query(cfg, work, checks):
    """Restore work/dump into a new cluster that only this account can reach, query it, and stop it."""
    bindir, data = cfg.pg_bindir, f'{work}/data'
    with open(f'{work}/dump', 'rb') as f:
        tables = table_data_entries(cfg, f.fileno(), RESTORE_FAILED)
    # A socket path has a limit of about 100 bytes, so the socket gets a short directory of its own.
    sock = tempfile.mkdtemp(prefix='afldb-rc-')
    server = None
    try:
        command([f'{bindir}/initdb', '-D', data, '-U', 'archive_check', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8'],
                'initdb', RESTORE_FAILED, 300)
        with open(f'{work}/server.log', 'xb') as server_log:
            server = subprocess.Popen([f'{bindir}/postgres', '-D', data, '-k', sock, '-c', 'listen_addresses=',
                                       '-c', 'fsync=off'], env=clean_env(), stdout=server_log, stderr=server_log)
        for _ in range(120):
            ready = subprocess.run([f'{bindir}/pg_isready', '-q', '-h', sock], env=clean_env(), check=False).returncode == 0
            if ready or server.poll() is not None:
                break
            time.sleep(0.5)
        if not ready:
            raise ArchiveError(RESTORE_FAILED, 'the temporary PostgreSQL did not start')
        to = ['-h', sock, '-U', 'archive_check']
        command([f'{bindir}/createdb', *to, '-T', 'template0', 'restored'], 'createdb', RESTORE_FAILED, 60)
        # The dump's roles do not exist here, hence no owners or grants. Any other error fails the check.
        command([f'{bindir}/pg_restore', *to, '-d', 'restored', '--exit-on-error', '--no-owner', '--no-acl', f'{work}/dump'],
                'pg_restore', RESTORE_FAILED)

        def query(sql):
            text = command([f'{bindir}/psql', *to, '-d', 'restored', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', sql],
                           'query on the restored database', RESTORE_FAILED, 600).strip()
            if not re.fullmatch(r'\d+', text):
                raise ArchiveError(RESTORE_FAILED, f'a check returned "{text[:40]}", not a whole number')
            return int(text)

        restored = query("""SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')""")
        if restored != tables or not tables:
            raise ArchiveError(RESTORE_FAILED, f'{restored} tables were restored, the dump lists {tables}')
        values = {'tables': restored}
        for c in checks:
            values[c['name']] = query(c['sql'])
            if values[c['name']] < c['min']:
                raise ArchiveError(RESTORE_FAILED, f'check "{c["name"]}": {values[c["name"]]}, expected at least {c["min"]}')
        return values
    finally:
        if server and server.poll() is None:
            server.send_signal(signal.SIGINT)  # fast shutdown
            try:
                server.wait(60)
            except subprocess.TimeoutExpired:
                server.send_signal(signal.SIGQUIT)
                server.wait(60)
        shutil.rmtree(sock, ignore_errors=True)


def send_alarm(program, code, lines):
    """The existing alarm route's contract: the message on stdin, the subject in AFLDB_ALARM_SUBJECT, non-zero = not sent."""
    host = re.sub(r'[^A-Za-z0-9._-]', '', socket.gethostname())
    text = '\n'.join([f'AFLDB archive disk on {host} at {iso(now())}', *lines,
                      'See docs/runbooks/backup-archive-disk.md, "When an alarm arrives".', ''])
    try:
        sent = subprocess.run([program], input=text.encode(), timeout=120, check=False,
                              env=clean_env(AFLDB_ALARM_SUBJECT=f'AFLDB archive disk: problem {code} on {host}')).returncode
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
        code = {errno.ENOSPC: NO_SPACE, errno.EDQUOT: NO_SPACE, errno.EFBIG: NO_SPACE, errno.EROFS: READ_ONLY, errno.EIO: DISK_IO,
                errno.ENODEV: DISK_IO, errno.ENXIO: DISK_IO, errno.ESTALE: DISK_IO}.get(e.errno, INTERNAL)
        return ArchiveError(code, f'{type(e).__name__}: {e}')
    return ArchiveError(INTERNAL, f'{type(e).__name__}: {e}')


def on_signal(number, _frame):
    raise ArchiveError(INTERNAL, f'stopped by signal {number}')


def main(argv=None, probe=None):
    parser = argparse.ArgumentParser(prog='afldb_archive.py', description='AFLDB archive disk (ISSUE-352)')
    parser.add_argument('--config', default='/etc/afldb-archive/archive.conf')
    parser.add_argument('--wait', type=int, default=2, help='seconds to wait for another operation to finish')
    sub = parser.add_subparsers(dest='op', required=True)
    sub.add_parser('run').add_argument('--dry-run', action='store_true')
    sub.add_parser('verify')
    sub.add_parser('restore-check').add_argument('--name')
    sub.add_parser('status').add_argument('--alarm', metavar='COMMAND')
    sub.add_parser('init-disk').add_argument('--disk', required=True)
    absence = sub.add_parser('absence')
    which = absence.add_mutually_exclusive_group(required=True)
    which.add_argument('--until')
    which.add_argument('--clear', action='store_true')
    absence.add_argument('--next', metavar='DISK')
    absence.add_argument('--reason', default='not stated')
    decrypt = sub.add_parser('decrypt-record')
    decrypt.add_argument('--name', required=True)
    decrypt.add_argument('--sha256', required=True)
    args = parser.parse_args(argv)
    os.umask(0o077)
    code = OK
    for number in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(number, on_signal)
    try:
        if os.geteuid() == 0:
            raise ArchiveError(CONFIG, 'must not run as root: run it as the archive account')
        archive = Archive(Config(args.config), probe, args.wait)
        if args.op == 'status':
            code, lines = archive.status()
            for line in lines:
                log(line)
        elif args.op == 'run':
            archive.run(args.dry_run)
        elif args.op == 'verify':
            archive.verify()
        elif args.op == 'restore-check':
            archive.restore_check(args.name)
        elif args.op == 'init-disk':
            archive.init_disk(args.disk)
        elif args.op == 'absence':
            archive.clear_absence() if args.clear else archive.declare_absence(args.until, args.reason, args.next)
        else:
            archive.record_decrypt(args.name, args.sha256)
    except Exception as e:  # the last line of defence: whatever happened, the exit code is not 0
        error = as_archive_error(e)
        code, lines = error.code, [f'FAILED {args.op} exit={error.code}: {error}']
        log(lines[0])
    # Outside the try: a broken configuration or a full state disk must still raise the alarm.
    if args.op == 'status' and args.alarm and code not in (OK, ABSENT_DECLARED):
        code = send_alarm(args.alarm, code, lines)
    return code


if __name__ == '__main__':
    sys.exit(main())
