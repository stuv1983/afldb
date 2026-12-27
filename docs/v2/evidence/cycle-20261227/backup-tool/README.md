# Backup archive tool: test evidence (AFLDB-ISSUE-352)

27 December 2026, cycle c1227. Host: streamanator (Ubuntu 24.04, Python 3.12, PostgreSQL 16, gpg 2.4.4), as `arm`, no root.
**Nothing was installed; nothing was written to `/mnt/backup` or `/mnt/media`; no device was mounted, unmounted or formatted; production was
not contacted.** Commands: `docs/testing.md` section 12. Results: [RESULTS.md](RESULTS.md).

`[real]`: the kernel, a filesystem, a signal, gpg or PostgreSQL produced the condition. `[simulated]`: the harness replaced an answer (a
device's UUID or physical disk, an I/O error, the clock). In `harness.py` the destinations are directories on `/dev/shm` and a second tmpfs, so **every
destination UUID there is made up**. A failing or disappearing device, a power cut and a drive that lies about its cache are **not tested**.

| Owner direction 2, section 9 | Case | Kind |
|---|---|---|
| missing destination; unmounted directory | `test_absent_disk_with_a_plain_directory`, `..._writable_mount_point`, `test_mount_point_missing`; container `absent` | real |
| | `test_managed_directory_renamed`: refused, not created again | real |
| incorrect storage device | `test_unknown_uuid`, `test_physical_disk_unknown` | simulated |
| | `test_wrong_marker`; `test_swapped` | real |
| | wrong physical device behind another mount: `test_same_physical_disk` (partition, RAID member), `Several.test_same_physical_disk` | simulated |
| | the same on this host's own disks: [device-checks.txt](device-checks.txt) | **real devices**, refused before any write |
| incorrect mount | `test_same_device_as_the_source`, `test_wrong_filesystem_type`, container `bind` | real |
| read-only filesystem | container `read-only`; `test_read_only` | real; simulated |
| insufficient space | container `full`; `test_reserve`, `test_reserve_never_deletes_history`, `test_write_fails_part_way` | real |
| unexpected growth | `test_own_limit`, `test_dump_grew_too_much`, `test_warnings`; `test_source_grows_during_the_copy` | real; simulated |
| corrupted, truncated, incorrect checksum | `BadSource.*`, `Damage.*`; PostgreSQL harness: truncated dump with a matching checksum | real |
| missing receipt | `test_missing_receipt`, `test_killed_before_the_receipt` | real |
| interrupted transfer; restart during a backup | `test_killed_during_the_copy` and the other SIGKILL cases; `test_stopped_by_systemd`, `test_stop_ends_everything` | real signal, no real restart |
| concurrent backup; duplicate execution | `test_concurrent_runs`, `test_duplicate_run_changes_nothing` | real |
| failed restore | PostgreSQL harness: 6 cases; two real-schema failures below | real |
| stale backup | `test_ages`, `test_stale`, `test_old_backup_copied_late_is_still_old` | simulated clock |
| retention with incomplete backups | `test_last_known_good_survives`, `test_no_deletion_after_a_problem` | real |
| deletion outside the managed directory | `test_unexpected_objects_stop_everything`, `test_managed_directory_is_a_symlink`; every case checks a neighbour's directory | real |
| preservation of the last verified point | `test_last_known_good_survives`, `test_verify_finds_a_changed_dump` | real |
| recovery from a previous generation | PostgreSQL harness `test_previous_generation` | real |
| full restore and functional validation | PostgreSQL harness `test_restore_and_query`; real schema below | real |
| several destinations: one fails, the other is served, the exit code says so | `Several.*` | real |
| missing or wrong key | `Encryption.*` | real |
| a destination, or the source, that never answers | `Several.test_one_hangs`, `test_hanging_process_cannot_be_killed` | simulated |
| full system disk (no state file can be written) | `test_system_disk_full`: refused, no receipt, the alarm has the whole list | simulated |
| a dump and its receipt disappear | `test_dump_and_receipt_disappear` | real |
| code inside a dump | `test_dump_is_read_in_confinement`; PostgreSQL harness: four cases, and `test_confined_even_with_all_rights` | real; the last simulated |

| Required proof | How |
|---|---|
| a failed operation cannot report success | failing cases check that no success is recorded; mutants "exit code of a failure", "failure not recorded", "failure at one destination hidden" |
| a missing destination cannot fill another filesystem | the absent cases compare the directory tree before and after; mutants "bind of a directory accepted", "unmounted directory accepted" |
| an invalid backup cannot become the latest verified one | bad-source, damage and interruption cases check the pointer; mutants of the same protections |

## Restore of the real schema

A dump of `afldb_dev` (read-only role, 120 migrations) was archived, re-read, restored and queried with the shipped checks. Account, session, invitation and
search-log data, and the tables that refer to them, were left out. The tool **refused** the first two dumps, each for a real reason:

1. a foreign key referred to a row that was left out (`pg_restore` failed, exit 50);
2. 106 tables were restored, but the dump listed data for only 75 (exit 50).

The dump then used came from an isolated copy in which those tables are present but empty, so it is complete. All copies were deleted.
This is not a restore of a production dump.

## Runbook commands

The key commands were run in a throwaway keyring, and a file encrypted by the tool decrypted to the same bytes. `systemd-analyze verify` had no
message about the units. The runbook has no command that formats, partitions, mounts or unmounts; `tests/archive-tool.test.ts` checks that.
The settings that `afldb-archive` passes on were accepted by `systemd-run` in the user manager, except five that need root to apply; the
confinement works under the unit's system call filter there. Not run, because they need root: the installation, the units with their sandbox
and drop-in, and the `afldb-archive` command.
