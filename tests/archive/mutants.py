#!/usr/bin/env python3
"""AFLDB-ISSUE-352: does the harness notice when a protection is removed?

    mutants.py [--jobs N] [--part K/N]      Linux, not root. Exit 0 only when every mutant (of this part) is caught.

Each mutant is a copy of afldb_archive.py with one protection taken out; harness.py (pg_harness.py where named) must fail on it. A mutant that survives is a
protection nobody tests. The unchanged program must pass first. A run ends at its first failing test. Not part of `npm test`.
"""
import argparse
import concurrent.futures
import os
import re
import signal
import subprocess
import sys
import tempfile

from harness import end_left_behind

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(HERE, '../../tools/maintenance/archive/afldb_archive.py')
MUTANTS = [
    # A failed run reports success
    ('exit code of a failure', "code, lines = error.code, [f'FAILED", "code, lines = OK, [f'FAILED"),
    ('problems of a run ignored', "            raise ArchiveError(problems[0][0], f'{len(problems)}", "            log(f'{len(problems)}"),
    ('failure at one destination hidden', 'code = code or error.code', 'code = error.code if name == names[-1] else OK'),
    ('one failure ends the run', "            results.append((name, None, error))\n", "            results.append((name, None, error))\n            break\n"),
    ('a signal ends one destination only', '        except Stopped:\n            raise\n        except Exception as e:\n            error = as_archive_error(e)\n            if op', '        except Exception as e:\n            error = as_archive_error(e)\n            if op'),
    ('no time limit', '                if time.monotonic() >= deadline:\n                    raise ArchiveError(NO_ANSWER', '                if False:\n                    raise ArchiveError(NO_ANSWER'),
    ('a dropped signal is forgotten by the operation', '                stop_if_asked()\n                if time.monotonic() > deadline:', '                if time.monotonic() > deadline:'),
    ('a dropped signal is forgotten by the program', '            stop_if_asked()\n            if not select.select(', '            if not select.select('),
    ('hanging operation not recorded', 'if op and error.code == NO_ANSWER:', 'if False:'),
    ('a process left behind keeps the lock', '            if lock_fd is not None:\n                os.close(lock_fd)\n', ''),
    ('a hanging source silences the alarm', 'isolated(common, PROBE_SECONDS, PROBE_GRACE, lock_fd)', 'common()'),
    ('work goes on after the program was killed', '            kernel(libc.prctl, 1, int(signal.SIGKILL), 0, 0, 0)  # PR_SET_PDEATHSIG: the lock', '            pass  #'),
    ('a state that cannot be written hides the problems', "        found.append((error.code, f'status.json was not written: {error}'))", '        raise'),
    ('root accepted', 'if os.geteuid() == 0:', 'if False:'),
    ('time in the future is recent', 'elif not -3600 <= now() - epoch <= limit_hours * 3600:', 'elif not now() - epoch <= limit_hours * 3600:'),
    ('failure not recorded', "'result': 'failed', 'ended'", "'result': 'ok', 'ended'"),
    ('attempt recorded as ok at the start', "'result': 'running'}", "'result': 'ok'}"),
    ('interrupted run not reported', "elif attempt.get('result') == 'running' and not running:", 'elif False:'),
    ('failed run not reported', "if attempt.get('result') == 'failed':", 'if False:'),
    ('failed alarm not reported', '        return ALARM_FAILED\n', '        return OK\n'),
    # An absent or wrong disk is written to
    ('bind of a directory accepted', "if not mounted or mounted[-1]['root'] != '/':", 'if not mounted:'),
    ('unmounted directory accepted', "        if not mounted or mounted[-1]['root'] != '/':",
     "        mounted = mounted or [{'root': '/', 'dev': os.stat(cfg.mount_point).st_dev, 'fstype': cfg.fstype}]\n        if False:"),
    ('writable mount point accepted', 'if e.code == ABSENT and os.access(self.cfg.mount_point, os.W_OK):', 'if False:'),
    ('UUID not checked', 'if probe.uuid_device(cfg.uuid) != self.dev:', 'if False:'),
    ('filesystem type not checked', "if mount['fstype'] != cfg.fstype:", 'if False:'),
    ('marker not checked', 'if marker != expected:', 'if False:'),
    ('same physical disk accepted', 'if other == self.dev or ours & self._physical(other, path):', 'if other == self.dev:'),
    ('read-only not checked', 'if os.fstatvfs(fd).f_flag & os.ST_RDONLY:', 'if False:'),
    ('unknown physical disk accepted', '        if not disks:\n', '        if False:\n'),
    ('destinations on one disk accepted', "if m['path'] in cfg.others and m['root'] == '/':", 'if False:'),
    ('own cap ignored', 'if disk.used() + need > self.cfg.max_total_gib * GIB:', 'if False:'),
    ('large dump accepted', '            if size > self.cfg.max_dump_mib << 20:', '            if False:'),
    ('large dump stops the others', '                copy.remove(name)\n', '                copy.clear()\n'),
    ('growing source copied without end', 'if plain[1] > limit:', 'if False:'),
    ('disk not rechecked', '        if not same:\n', '        if False:\n'),
    ('disk not rechecked before the rename', '            disk.recheck()\n            if stored in', '            if stored in'),
    ('disk not rechecked at the end', '                detail = action(disk)\n                disk.recheck()\n', '                detail = action(disk)\n'),
    ('disk not rechecked before a deletion', '        disk.recheck()\n        self.remember(', '        self.remember('),
    ('managed directory of others accepted', 'if st.st_dev != self.dev or st.st_uid != os.geteuid() or st.st_mode & 0o077:', 'if st.st_dev != self.dev:'),
    ('managed directory of another account accepted', ' or st.st_uid != os.geteuid() or st.st_mode & 0o077:', ' or st.st_mode & 0o077:'),
    ('unknown member of an array accepted', '                if not below:\n                    return set()', '                if False:\n                    return set()'),
    ('space not checked', 'if disk.free() < need + self.cfg.reserve_gib * GIB:', 'if False:'),
    ('symbolic links followed', 'os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent', 'os.O_RDONLY | os.O_DIRECTORY, dir_fd=parent'),
    # An invalid backup becomes the latest verified one
    ('source checksum ignored', 'if source_sha != expected:', 'if False:'),
    ('dump not read', '            tables = table_data_entries(self.cfg, src, SOURCE_INVALID, self.space)', '            tables = 1'),
    ('no read-back', 'if (back_sha, back_bytes) != (stored_sha, stored_bytes):', 'if False:'),
    ('newest dump not re-read', 'while entries and max(entries) not in fresh and not self.intact(disk, entries[max(entries)]):', 'while False:'),
    ('verify finds nothing', 'if not self.intact(disk, entries[name]):', 'if False:'),
    ('size not compared', ".st_size != r['stored_bytes']:", '.st_size < 0:'),
    ('dump without receipt counts', "if stored_name(self.cfg, name) and f'{name}.json' not in receipts:", 'if False:'),
    ('future dump accepted', 'if epoch is None or epoch > now() + 3600:', 'if False:'),
    ('changed source accepted', "if sources[name] != entries[name]['source_sha256']:", 'if False:'),
    ('unverified source accepted', " or f'.verified-{name}' not in names", ''),
    ('stale source accepted', 'if self.source_age_hours(sources) > self.cfg.max_source_age_hours:', 'if False:'),
    ('empty archive verifies', "        if not entries:\n            raise ArchiveError(ARCHIVE_DAMAGED, 'the archive", "        if False:\n            raise ArchiveError(ARCHIVE_DAMAGED, 'the archive"),
    ('disappeared dumps not noticed', "        return [(ARCHIVE_DAMAGED, f'{stored}: it was archived", "        return [] and [(ARCHIVE_DAMAGED, f'{stored}: it was archived"),
    # The content of a dump acts
    ('programs that read a dump not confined', '            kernel(libc.syscall, LANDLOCK_RESTRICT, rules, 0)\n', ''),
    ('restore with all rights', "RESTORE_ROLE = 'LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS'", "RESTORE_ROLE = 'LOGIN SUPERUSER'", 'pg_harness.py'),
    ('restore not confined', "inside = {'preexec_fn': enter, 'cwd': work, 'space': space}", "inside = {'cwd': work, 'space': space}", 'pg_harness.py'),
    ('temporary PostgreSQL not confined', 'stdout=server_log, stderr=server_log, preexec_fn=enter, cwd=work)', 'stdout=server_log, stderr=server_log, cwd=work)', 'pg_harness.py'),
    # A dump uses up what others need (dumps that really do: limits_harness.py)
    ('workspace need not be in memory', "if not here or here[-1]['root'] != '/' or here[-1]['fstype'] != 'tmpfs':", 'if False:'),
    ('workspace on a disk accepted', " or here[-1]['fstype'] != 'tmpfs':", ':'),
    ('workspace without a size accepted', 'if not 0 < self.size <= cfg.max_work_mib << 20:', 'if self.size > cfg.max_work_mib << 20:'),
    ('workspace too large accepted', 'if not 0 < self.size <= cfg.max_work_mib << 20:', 'if not 0 < self.size:'),
    ('no memory limit accepted', 'if memory is None or memory > cfg.max_memory_mib << 20 or', 'if memory is not None and memory > cfg.max_memory_mib << 20 or'),
    ('high memory limit accepted', ' or memory > cfg.max_memory_mib << 20 or', ' or'),
    ('swap accepted', ' or swap != 0 or', ' or'),
    ('no process limit accepted', ' or processes is None \\\n                or', ' or processes is not None and'),
    ('limits of the groups above ignored', 'for group in self._groups():', 'for group in self._groups()[:1]:'),
    ('high process limit accepted', 'processes > cfg.max_processes:', 'False:'),
    ('files without a limit accepted', 'if not 0 < files <= cfg.max_work_files:', 'if files > cfg.max_work_files:'),
    ('too many files accepted', 'if not 0 < files <= cfg.max_work_files:', 'if not files:'),
    ('full workspace reported as a bad dump', "return 'the workspace was full' if full else None", 'return None'),
    ('workspace without free files reported as a bad dump', " or not self.probe.files(self.cfg.work_dir)[1]", ''),
    ('fairly full workspace excuses a bad dump', 'used > size * WORK_GONE', 'used > size * WORK_FULL'),
    ('short write reported as a bad dump', '|wrote only \\d+ of \\d+ bytes', ''),
    ('hint of PostgreSQL ignored', '|Check free disk space', ''),
    ('a limit is a success', 'LIMITED = 51 ', 'LIMITED = 0 '),
    ('time for the whole run, not each dump', '        self.space.begin()\n        try:\n', '        try:\n'),
    ('endless output', '                        if total > limit:', '                        if False:'),
    ('endless messages kept', 'err = err if len(err) <= STDERR_KEPT else', 'err = err if True else'),
    ('messages passed on as they are', "return re.sub(r'[^ -~]', '?', text)[:300]", 'return text'),
    ('no time limit for a dump', '        if time.monotonic() > self.deadline:', '        if False:'),
    ('full workspace not noticed', '        if self.peak > self.size * WORK_FULL:', '        if False:'),
    ('host without memory not noticed', '        if self.probe.available() < self.cfg.memory_reserve_mib << 19:', '        if False:'),
    ('restore started without room', '        if need > self.size * WORK_FULL -', '        if False and need > self.size * WORK_FULL -'),
    ('restore started without free memory', '        if self.probe.available() < self.memory +', '        if False and self.probe.available() < self.memory +'),
    ('lack of memory reported as a bad dump', '        if self.probe.out_of_memory() > self.ended:', '        if False:'),
    ('limit reported as a bad dump', 'raise ArchiveError(LIMITED if cause else code,', 'raise ArchiveError(code,'),
    ('refusals before the start counted', 'out_of_processes() > self.refused:', 'out_of_processes() > 0:'),
    ('refused processes not noticed', '        if self.probe.out_of_processes() > self.refused:', '        if False:'),
    ('lack of processes reported as a bad dump', 'LIMITED if short else code', 'code'),
    ('lack of processes reported as an internal error', '**dict.fromkeys(SHORTAGE, LIMITED), ', ''),
    ('lack of processes in a message overlooked', 'Resource temporarily unavailable|Cannot allocate memory', 'x{99}'),
    ('slow start reported as a bad dump', "ArchiveError(LIMITED, f'the temporary PostgreSQL did not start within", "ArchiveError(RESTORE_FAILED, f'the temporary PostgreSQL did not start within", 'pg_harness.py'),
    ('start failed without a reason: a bad dump', "limit = space.cause('') or not why", "limit = space.cause('')", 'pg_harness.py'),
    ('every failed start is a limit', "limit = space.cause('') or not why", 'limit = True', 'pg_harness.py'),
    ('server log not read', '        if not self.server_log:', '        if True:', 'pg_harness.py'),
    ('any line of the server log believed', "r'^\\S+ \\S+ \\S+ \\[\\d+\\] ((?:FATAL|PANIC): .*)'", "r'((?:FATAL|PANIC): .*)'", 'pg_harness.py'),
    ('part of a line of the server log believed', '                f.readline(LOG_READ)', '                pass'),
    ('crashed server starts again', "'restart_after_crash': 'off'", "'restart_after_crash': 'on'", 'pg_harness.py'),
    ('one excessive dump stops the others', 'if e.code not in (SOURCE_INVALID, LIMITED):', 'if e.code != SOURCE_INVALID:'),
    ('memory dumps written', '            resource.setrlimit(resource.RLIMIT_CORE, (core, core))\n', ''),
    ('children outlive an operation', '            end_descendants(os.getpid())\n            write_all(w,', '            write_all(w,'),
    ('children get out from under it', '            kernel(libc.prctl, 36, 1, 0, 0, 0)', '            pass'),
    ('children outlive an operation killed at a stop', '        end_orphans({*known, pid})\n        raise\n', '        raise\n', 'pg_harness.py'),
    ('ended orphans not reported', '    elif found:\n', '    elif False:\n', 'pg_harness.py'),
    ('orphans that do not end not reported', '    if left:\n', '    if False:\n'),
    ('children outlive a killed operation', '        found |= left\n        for pid in left:', '        found |= left\n        for pid in ():', 'pg_harness.py'),
    ('children outlive a stopped operation', '            end_descendants(pid, 5)\n', ''),
    ('PostgreSQL outlives the program', '            kernel(libc.prctl, 1, int(signal.SIGKILL), 0, 0, 0)  # PR_SET_PDEATHSIG: end with this program\n', '', 'pg_harness.py'),
    ('anything removed from the workspace', "if not re.fullmatch(r'restore-\\d{8}T\\d{6}Z-\\d+|gpg-\\w{8}', d) or", 'if'),
    # Archives that look right and are useless
    ('new file not decrypted', '                        key.prove(f.fileno(), source_sha, self.recipients)', '                        pass'),
    ('decrypted bytes not compared', '        if digest.hexdigest() != expected:', '        if False:'),
    ('recipient not checked', '        if len(named) != 2 or not recipients & set(named):', '        if False:'),
    ('one-time key not in memory', 'gpg_home(self.cfg.work_dir)', 'gpg_home(self.cfg.state_dir)'),
    ('empty table accepted', 'if n and not rows.get(t)]', 'if False]'),
    ('missing table accepted', 'if n and not rows.get(t)]', 'if n and rows.get(t) == 0]'),
    ('empty table accepted, real restore', 'if n and not rows.get(t)]', 'if False]', 'pg_harness.py'),
    ('loss in a single table accepted', 'if 0 < rows.get(t, 0) < n]', 'if False]'),
    ('small losses not shown when accepting', "differences = [*less, *(f'{text} (within the limit)' for text in slightly)]", 'differences = less'),
    ('differences accepted unseen', '            for text in differences:\n', '            for text in []:\n'),
    ('accepted differences not recorded', "bounded(differences) if accepted else []", '[]'),
    ('nothing to accept, yet a new measure', 'accepted = accept and bool(less)', 'accepted = accept'),
    ('record grows with the accepted differences', '        if left < 0:\n', '        if False:\n'),
    ('row counts not recorded', "'checks': values, 'rows': rows,", "'checks': values,"),
    ('accepted change forgotten for tables', 'most, had = {}, {}\n            for', 'most = {}\n            for'),
    ('newer proofs counted as earlier', '.items() if n < name):', '.items()):'),
    ('any row count believed', 'type(v) is int and 0 <= v < 1 << 60', 'True'),
    ('record grows with the names', 'if len(json.dumps(rows, indent=1)) > ROWS_KEPT:', 'if False:'),
    ('all lost tables in the message', '"; ".join(less[:12])', '"; ".join(less)'),
    ('smaller dump accepted', '        if less and not accept:\n', '        if False:\n'),
    ('many small steps accepted', 'seen[key] = max(value, seen.get(key, 0))', 'seen[key] = value'),
    ('accepted change forgotten', "if r.get('change_accepted'):", 'if False:'),
    ('change accepted without a name', "if args.op == 'restore-check' and args.accept_change and not args.name:", 'if False:'),
    ('an old dump makes the proof look new', 'newest = max(disk.proofs(entries)[0])', 'newest = name'),
    ('workspace warning', 'if isinstance(used, int) and used > 70:', 'if False:'),
    # Something is deleted that must stay
    ('deletion before anything is proven', '        if not restored:\n            return names\n', ''),
    ('restored dumps displaced', ' | retained(self.cfg, restored)', ''),
    ('decrypted dumps displaced', ' | retained(self.cfg, decrypted)', ''),
    ('proof of other bytes accepted', "if entries[r['name']]['source_sha256'] == r['source_sha256']:", "if r['name'] in entries:"),
    ('backdated dumps displace genuine ones', '        if displacing:\n', '        if False:\n'),
    ('retention after a problem', '        elif not problems:\n', '        else:\n'),
    ('hold ignored', '        if held:\n            problems', '        if False:\n            problems'),
    ('no limit on deletions', 'if len(delete) > self.cfg.max_delete_per_run', 'if len(delete) > 10**9 + self.cfg.max_delete_per_run'),
    ('no allowance after an interruption', ' + max(0, now() - seen) // 86400', ''),
    ('pointers not protected', "| {max(names)} | {disk.pointer(p).get('name') for p in (LATEST, RESTORED)}", ''),
    ('weeks and months not kept', '        keep.update(last[p] for p in sorted(last)[len(last) - min(count, len(last)):])\n',
     '        keep.update(last[p] for p in sorted(last)[len(last) - min(count, len(last)):])\n        break\n'),
    ('unexpected objects ignored', '        if extra:\n', '        if False:\n'),
    ('links deleted', "        if not stat.S_ISREG(st.st_mode) or st.st_uid != os.geteuid() or st.st_nlink != 1 or st.st_dev != self.dev:\n", '        if False:\n'),
    ('interrupted deletion not settled', "if name.endswith('.deleting'):  # an", 'if False:  # an'),
    ('temporary files left', '                if TEMP_RE.fullmatch(name):\n                    self.own_file', '                if TEMP_RE.fullmatch(name):\n                    continue\n                    self.own_file'),
    ('no lock', 'fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)', 'pass'),
    # Encryption and export
    ('plaintext export accepted', "if self.export_dir and self.encryption != 'gpg':", 'if False:'),
    ('export failure ignored', "problems.append((error.code, f'export: {error}'))", 'log(str(error))'),
    ('exported files replaced', "if name in entries and entries[name]['stored'] not in present:", 'if name in entries:'),
    ('export on the system disk accepted', "if dev == system or not ours or not theirs or ours & theirs:", 'if False:'),
    ('export on an unknown disk accepted', ' or not ours or not theirs or ours & theirs:', ' or ours & theirs:'),
    ('export cap ignored', 'if used + size > self.cfg.max_export_gib * GIB:', 'if False:'),
    ('foreign files in the export removed', "if stored != name and stored.endswith('.gpg') and stored_name(self.cfg, stored) and stored not in present:", 'if stored not in present:'),
    ('status scans while a run moves files', '                if not running:\n', '                if True:\n'),
    ('no warning about size', 'if len(sizes) == 2 and sizes[1] > 2 * sizes[0]:', 'if False:'),
    ('missing key means plaintext', "        raise ArchiveError(NO_KEY, 'the encryption key file is missing; nothing is written unencrypted')",
     "        cfg.encryption = 'none'\n        return"),
    ('fingerprint not checked', "if kinds.count('pub') != 1 or first != cfg.gpg_fingerprint:", 'if False:'),
    ('secret key accepted', "if 'sec' in kinds or 'ssb' in kinds:", 'if False:'),
    ('gpg failure ignored', 'if code != 0 or failure:', 'if False:'),
    ('any decryption result accepted', "if sha.lower() != entries[name]['source_sha256']:", 'if False:'),
]


def harness(path, script='harness.py'):
    """(exit code, failed tests). A mutant without a time limit hangs: that is caught too."""
    with tempfile.TemporaryDirectory(prefix='am-', ignore_cleanup_errors=True) as tmp:  # short: a socket path has a limit
        p = subprocess.Popen([sys.executable, f'{HERE}/{script}'], env={**os.environ, 'AFLDB_ARCHIVE_TOOL': path, 'TMPDIR': tmp}, text=True,
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, start_new_session=True)
        try:
            output = p.communicate(timeout=600)[0]
        except subprocess.TimeoutExpired:
            os.killpg(p.pid, signal.SIGKILL)
            p.communicate()
            return 1, ['(hangs)']
        finally:
            end_left_behind(tmp)
    return p.returncode, re.findall(r'^(?:FAIL|ERROR): (\w+)', output, re.M)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--jobs', type=int, default=4)
    parser.add_argument('--part', default='1/1')
    args = parser.parse_args()
    part, parts = map(int, args.part.split('/'))
    if not 1 <= part <= parts:
        parser.error('--part K/N needs 1 <= K <= N')
    mutants = MUTANTS[part - 1::parts]
    with open(TOOL, encoding='utf-8') as f:
        source = f.read()
    if harness(os.path.abspath(TOOL)) != (0, []):
        sys.exit('the unchanged program does not pass its harness')
    survived = 0
    with tempfile.TemporaryDirectory(prefix='afldb-mutants-') as tmp, concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        def run(item):
            number, (_, old, new, *script) = item
            if source.count(old) != 1:
                return None, [f'the text to change occurs {source.count(old)} times']
            path = f'{tmp}/m{number}.py'
            with open(path, 'w', encoding='utf-8') as f:
                f.write(source.replace(old, new))
            return harness(path, *script)
        for (name, *_), (code, tests) in zip(mutants, pool.map(run, enumerate(mutants))):
            caught = code == 1 and tests
            survived += not caught
            print(f'{"caught  " if caught else "SURVIVED"} {name}: {", ".join(sorted(set(tests)))}', flush=True)
    print(f'{len(mutants) - survived} of {len(mutants)} mutants caught')
    return 1 if survived else 0


if __name__ == '__main__':
    sys.exit(main())
