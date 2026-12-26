# Archive disk tool: test evidence (AFLDB-ISSUE-352)

27 December 2026, cycle c1227. Host: streamanator (Ubuntu 24.04, Python 3.12, PostgreSQL 16, gpg 2.4.4), as `arm`, no root.
**No USB disk was used, nothing was installed, no device was mounted, and production was not contacted.** Commands:
`docs/testing.md` section 12. Results: [RESULTS.md](RESULTS.md).

`[real]`: the kernel, a filesystem, a signal, gpg or PostgreSQL produced the condition. `[simulated]`: the harness replaced an answer
(a device's UUID, an I/O error, the clock). In `harness.py` the "disk" is a directory in `/dev/shm`, so **every UUID there is simulated**. Physical
unplugging, a USB reset, a power cut and a drive that lies about its cache are **not tested**.

| Required condition (owner section 6) | Case | Kind |
|---|---|---|
| missing drive; unmounted destination | `test_absent_disk_with_a_plain_directory`, `..._writable_mount_point`, `test_mount_point_missing`; container `absent` | real |
| incorrect drive | `test_wrong_serial`, `test_wrong_disk_of_the_pair`, `test_same_physical_disk` | simulated |
| | `test_wrong_marker` | real |
| incorrect UUID | `test_unknown_uuid` | simulated |
| incorrect mount | `test_same_device_as_the_source`, `test_wrong_filesystem_type`, container `bind` | real |
| read-only filesystem | container `read-only`; `test_read_only` | real; simulated |
| insufficient space | container `full` (a full tmpfs), `test_reserve`, `test_write_fails_part_way` | real |
| corrupted, truncated, wrong checksum | `BadSource.*`, `Damage.*`; PostgreSQL harness: truncated dump with a matching checksum | real |
| missing completion receipt | `test_missing_receipt`, `test_killed_before_the_receipt` | real |
| interrupted transfer; host restart during a backup | `test_killed_during_the_copy` and the other SIGKILL cases; `test_stopped_by_systemd` | real signal; no real reboot |
| disk lost during a run | `test_disk_returns_errors` | simulated |
| | `test_disk_replaced_during_the_copy` | real |
| duplicate execution; concurrent backup | `test_duplicate_run_changes_nothing`, `test_concurrent_runs` | real |
| failed restore | PostgreSQL harness: 6 cases; and the two real-schema failures below | real |
| missing encryption key | `test_key_missing`, `test_wrong_key`, `test_secret_key_on_the_host`, `test_expired_key` | real |
| expired or stale backup | `test_ages`, `test_stale`, `test_old_backup_copied_late_is_still_old` | simulated clock |
| retention with incomplete backups | `test_last_known_good_survives`, `test_no_deletion_after_a_problem` | real |
| deletion outside the managed directory | `test_unexpected_objects_stop_everything`, `test_managed_directory_is_a_symlink` | real |
| preservation of the last known good backup | `test_last_known_good_survives`, `test_verify_finds_a_changed_dump` | real |
| database restore and functional validation | PostgreSQL harness `test_restore_and_query`; real schema below | real |

| Required proof | How |
|---|---|
| a failed operation cannot report success | every failing case also checks that no success is recorded; mutants "exit code of a failure", "problems of a run ignored", "failure not recorded" |
| a disconnected disk cannot fill the system disk | the absent cases compare the directory tree before and after; mutants "bind of a directory accepted", "unmounted directory accepted" |
| an invalid backup cannot become the latest verified one | every bad-source, damage and interruption case checks the pointer; mutants of the same protections |

## Restore of the real schema

A dump of `afldb_dev` (read-only role, migrations 120) was archived, re-read, restored and queried with the shipped checks. Account, session,
invitation and search-log data, and the tables that refer to them, were left out. The tool first **refused** two such dumps, each for a real reason:

1. a foreign key referred to a row that was left out (`pg_restore` failed, exit 50);
2. 106 tables were restored, but the dump listed data for only 75 (exit 50).

The third dump was taken from an isolated copy in which those tables are present but empty, so it is complete. Its result is in RESULTS.md. All copies were deleted. This is not a restore of a production dump.

## Runbook commands

`sgdisk`, `wipefs` and `mkfs.ext4` were run with the runbook's options on ordinary image files only. The runbook's `confirm_disk` function is
taken from the document and tested by `tests/archive-tool.test.ts` with a stub `lsblk`. The key commands were run in a
throwaway keyring, and a file encrypted by the tool decrypted to the same bytes. `systemd-analyze verify` had no message about the
units. Not run, because they need root: the services themselves, `mount`, `udisksctl power-off`, `smartctl` on a device.
