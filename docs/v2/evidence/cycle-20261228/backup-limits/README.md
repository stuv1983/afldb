# Backup archive: resource limits and verification schedule (AFLDB-ISSUE-352)

28 December 2026, cycle c1228. Host: streamanator, as `arm`, no root. **Nothing is installed or scheduled; no risk is accepted; D-R2, OD-1 and G0 stay open.**
No production contact, no disk filled, no real notification: alarms in the tests go to a file. All dumps are synthetic.
Closes review finding LOW N1 of c1227 (the restore check could fill the data SSD for up to two hours). Operation: `docs/runbooks/backup-archive.md`.

## 1. The bound

The programs that read a dump (`pg_restore`, the temporary PostgreSQL, `psql`) can write to **one** place: a filesystem in memory with a fixed size, in a
control group with a memory and a process limit and no swap. The kernel refuses them every other file (Landlock, since c1227). So a restore writes nothing to the
data SSD, the system disk or an archive, whatever the dump holds and however long it runs. The workspace disappears with the unit, also after
`kill -9` or a restart.

The program does not assume this. Before it reads a dump, in `run` and in `restore-check`, it asks the kernel for the type and size of the
filesystem, the number of files it takes, and the memory, swap and process limit, and **refuses (code 2) if one is missing or higher than configured**
(`max_work_mib`, `max_work_files`, `max_memory_mib`, `max_processes`). A process limit always exists on this host, in the tens of thousands, so its value counts and not
its presence.

**This section covers the restore check and the reading of a dump in `run`, nothing before this program.** The steps before it belong to the existing backup process, which
this work may not change; they have an open item of their own, to be closed before the installation.

| Limit | Value | Bounds | Does not bound; how a dump could get round it |
|---|---|---|---|
| **Workspace in memory** (`TemporaryFileSystem=`, size and number of files) | 4 GiB, 204,800 files | the sum of data directory, write-ahead log, temporary files, large objects, indexes, unlogged tables, server log, statistics, the plain copy of the dump, the socket | nothing inside it can exceed it. Memory outside files: next line |
| **`MemoryMax=`, `MemorySwapMax=0`** | 6 GiB, no swap | memory of all processes **and** the workspace together | it does take up to 6 GiB from the host while it runs. The program first requires 10 GiB available and stops when less than 2 GiB are left |
| **Landlock** | - | every write outside the workspace | mode and times of a file by path (known since c1227); needs a hole in PostgreSQL first |
| `TasksMax=` | 100 | number of processes | - |
| `CPUQuota=`, `CPUWeight=`, `Nice=` | 2 of 24 processors | processor time per second | total time: next line |
| Time for one dump | 30 minutes | endless loops, slow expansion | not space: 30 minutes are enough to fill any disk, so time is never the only limit |
| Expansion | 4 GiB of SQL, 64 MiB of table of contents | a small dump that decompresses to almost anything; it is read as a stream and never stored | - |
| Messages | 64 KiB kept, 300 printable characters per line passed on | the journal, the state files and the mail | - |
| `LimitFSIZE=1G`, `max_dump_mib` | 1 GiB, 300 MiB | one file on any disk, also through a fault of this program | the number of files: `max_total_gib`, `reserve_gib` |
| `temp_file_limit`, `max_wal_size`, 10 connections | 1 GiB, 256 MB | an ordinary restore; a simple excess stops early | temporary **tables**, unlogged tables, large objects, a long transaction's log. **Not relied on** |
| The program's own watch | 90 % of the workspace, ten times a second | gives the cause before PostgreSQL runs out | anything faster than the interval. **Not relied on:** every attack on space also runs without it |
| `IOWeight=`, idle I/O class | - | a courtesy; works only with some I/O schedulers | not a limit |

**Considered and not used:** a loop image (its file is on the SSD, needs root to mount, and stays behind after a crash); a disk quota for a separate account (needs a
change to a live filesystem); a tablespace (does not hold the log or temporary files of other kinds); a file size limit alone (bounds one file, not
their number); watching free space alone (samples; loses to a fast writer).

**The end of an operation** kills everything below it with SIGKILL, also programs that ignore SIGTERM, leave their group or lose their parent. If the program itself is
killed, its PostgreSQL ends with it; systemd ends whatever is left in the unit. One process can outlive a `kill -9` **outside** a unit: a
database process in a pure computing loop, until its statement ends. In the unit systemd ends it.

**Stopping it.** Found here, older than this change: a stop signal (SIGTERM) could be lost. Python drops what a signal handler raises while it starts a
child process, so the program worked on until it was killed 75 s later; 1 of 150 stops at random moments. The signal is now remembered and asked for again
(`test_signal_while_python_forks`: fails without the correction).

**Result.** Code 51 (`LIMITED`) is a failure with an alarm, never a pass, and says that it is no verdict on the dump. A dump can print a message like "No space left on device" itself
and so get 51 instead of 50; it fails either way. The program also measures the workspace when something fails, because PostgreSQL does not always name the reason: only a
**full** one (99 % of the space, or no file left) gives 51. With 4 GiB the missing 1 % is more than one segment of the write-ahead log, which PostgreSQL gives back when it cannot finish it. A bad dump in a workspace that is merely well used stays 50.

## 2. Tests

| Required by the owner | Case | Kind |
|---|---|---|
| workspace, data directory, log, temporary files | `limits_harness.py`: 12 attacks (tables of three kinds, indexes, large objects, write-ahead log, sort files, server log, messages, memory, many tables, processor) | real limits of the kernel, in a container |
| the size alone is enough | `test_limit_without_the_watch`, six `test_unwatched_*`: stopped, and with code 51 | real |
| a bad dump is not excused | `test_bad_dump_in_a_fairly_full_workspace` (85 %): code 50; `Limits.test_full_workspace_without_the_watch` | real; simulated |
| archive expansion | `test_expansion`: under 8 MB that become 1 GB; `Limits.test_dump_expands_without_end` | real |
| malformed dumps | `test_malformed`: 60 | real |
| memory and processor limits | the attacks `memory`, `processor`; the unit's settings below | real |
| interrupted restore | `test_killed_while_it_fills`, `test_killed_during_a_restore`, `Limits.test_leftovers` | real SIGKILL, no real restart |
| two checks at once | `test_two_at_once` | real |
| runaway processes | `test_runaway_program`; `Limits.test_nothing_outlives_the_operation`; `test_signal_while_python_forks` | simulated hole in PostgreSQL; real; real |
| failure notification | `test_two_at_once`, `Status.test_alarm`, `test_silence` | real, to a file |
| unrelated files and archives untouched | after every attack the archive is compared byte by byte, the use of the other filesystems is measured, and the older dump restores | real |
| missing or higher limits are refused | `Limits.test_no_limits_no_reading`, `test_limits_above_the_configured_ones`; `test_each_limit_is_required` | real; real; simulated |

**The unit's own settings** (`MemoryMax=`, `MemorySwapMax=`, `TasksMax=`, `OOMPolicy=`, `LimitFSIZE=`, `LimitCORE=`, `CPUQuota=` and others) were given to `systemd-run --user` on the host:
the program read them as 6 GiB, 0 and 100, and when a child exceeded the memory limit the kernel ended the child and the program lived on.
**Not tested:** `TemporaryFileSystem=`, the hidden paths and the rest of the sandbox as systemd sets them (needs root; Ubuntu refuses it to a user manager). If the workspace is missing or has no size, the program refuses with
code 2 at the first attended run, before a dump is read. For the hidden paths and the private network it has no such check: the runbook has an attended one (section 5).

Results: [RESULTS.md](RESULTS.md).

## 3. Verification schedule

| Check | c1227 | Now | Needs the private key |
|---|---|---|---|
| re-read every archived file | weekly | **daily** 07:10 | no |
| restore the newest dump from its plain copy, query it | weekly | **daily** 07:40 | no |
| is the **encrypted** file usable? | only the owner's test | **when it is written:** decrypted once from the destination and compared with the dump | no: a one-time second key |
| does it hold what earlier dumps held? | minimum values | **the rows of every table are counted** and compared with the most that any proven dump had since the last accepted change. It does not count (code 52) when a table that had rows is empty or missing, whatever its size; when any single table lost more than 2 % (any row at all below 50 rows); when a restore check or the number of tables is down by more than 2 %; or when the file is 20 % smaller | no |
| proven dumps stay | the latest one | **displaced only by newer proven ones;** dumps the owner decrypted count separately; no deletion before the first proof | no |
| the health check itself is silent | nobody | a separate small script, daily 12:00 | no |
| the server or its mail is dead | the workstation | the workstation (its own task and stream) | no |
| the owner's key opens the files | quarterly / monthly | unchanged here: only away from this server | **yes** |

**The chain that a daily check proves:** receipt: plain SHA-256 and encrypted SHA-256, taken from the same stream; the encrypted file gave back the plain
SHA-256; the plain SHA-256 restored; the encrypted SHA-256 is read again every day. **Not proved:** that the owner has the key for the recipient named in the
file, that values inside the data are right, that a table up to 2 % smaller lost nothing that matters, or anything once somebody controls streamanator, who can also write the receipts.

**The one-time key and the separation of keys.** Each file has two recipients: the owner's key, and a key pair made for this file in the memory workspace and deleted after the check.
A permanent check key on the server was rejected: whoever took the server or a disk with it could read years of history. The one-time key
gives access to one dump, for seconds, to an account that is reading the same dump in plain text. No secret is stored, and the owner's key alone opens the files as before.

**A full rehearsal from the encrypted file** needs the private key, so it cannot run on this server. It belongs to the workstation or an attended test;
how often is in the owner's decision document. `decrypt-record` then protects the tested dump.

## 4. Largest loss of data, by scenario

For data that cannot be loaded again. Assumes the schedule above is installed and alarms are read the same day. "Test interval" is the time between
two decryption tests away from streamanator, plus the time until a missed one alarms.

| Scenario | c1227 design | Now | What limits it |
|---|---|---|---|
| production lost, everything else healthy | about 25 h; 49 h after one missed pull | same | the nightly dump |
| the nightly dump is complete but does not restore | up to 8 days unnoticed | noticed the same morning; loss **about 2 days** if production fails before the next good dump | daily restore |
| encryption makes useless files (fault in gpg, damaged while written, a key file that does not match the configured fingerprint) | until the owner's test: 5 weeks to 100 days | **refused when written;** loss as in the first line, the plain copies remain | one-time key |
| a wrong key installed **together with its own fingerprint**, or only the part of the file that is meant for the owner's key is damaged | until the owner's test | **same: shows only in the owner's test.** The one-time key proves the data and that the file names the configured key, not that the owner can open it. The last 30 plain copies of the pull remain while streamanator lives | a test with the owner's key |
| an archived file decays | up to 8 days unnoticed; the other destination has it | up to 1 day unnoticed; the other destination has it | daily re-read |
| the source loses data or sends much smaller dumps | passed if above the minimum; pushed out good daily dumps in 30 days | a table emptied or missing, or more than 2 % of one gone: held the same morning, and the proven dumps before it stay until somebody accepts the change. **2 % or less of a table: not noticed;** as in the next line | comparison, retention |
| the source changes values and keeps the counts | back to the last good dump | **same: not detected here.** Noticed within 30 days: 1 day; within 12 weeks: 1 week; within a year: 1 month | history |
| the checks stop, the server runs | unnoticed | noticed at 12:00 the next day | the watch |
| the server or its mail is dead | noticed by the workstation after 3 days | same | the workstation |
| the owner's key is lost or does not fit, and all plain copies are gone | everything | **same** | only a test with a stored copy of the key |
| **streamanator is taken over, sends useless files, and production is lost too** | up to about 5 weeks (monthly test), 100 days (quarterly) | **Only once production's administration key is replaced and gone from streamanator, and only if production was not already changed before that; until then no figure holds.** Then: **the test interval, unchanged by this work: up to about 100 days with the test every three months that the runbook asks for now** (its alarm comes at 100 days); about 5 weeks with a monthly one. More frequent checks away from streamanator are a proposal in the owner's decision document (`../backup/OWNER-DECISION.md`): about 5 days when done as asked | only a test away from streamanator, compared with production's own checksums |
| a dump tries to exhaust the server **during the restore check** | the data SSD could fill for up to 2 hours; DEV and the pull with it | the restore writes to no disk; the check fails, up to 6 GiB of memory for up to 30 minutes per destination | section 1 |

**What this change does to the longest interval.** For most faults without an attacker (a damaged file, a fault in gpg, a dump that does not restore, lost tables) it falls
to about a day. It does **not** for the faults that only the owner's key can show, and not for somebody who controls streamanator: nothing that runs there can help. Both
depend on how often a file is decrypted elsewhere: up to about 100 days with the present runbook.

## 5. Open

- The workspace needs to grow with the database: status warns when a restore used 70 % of it (code 66). The planned size in five years, about 6 GB, does not fit into 4 GiB.
- Deliberate changes also hold: emptying, renaming or dropping a table that had rows, removing more than 2 % of one, or any row of one with fewer than 50. Each needs one attended
  command (`--accept-change` with the name of the dump), which accepts everything in that dump. The whole list is in the journal of the check that gave 52: read it first. The command prints it
  again, with the smaller losses that alone would pass, and the proof keeps it (`differences_accepted`). Until then no newer dump counts as proven.
- The open item for the steps before this program (section 1): an owner decision, before the installation.
- How often a file is decrypted away from streamanator: the owner's decision document.
