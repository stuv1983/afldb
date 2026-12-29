# Off-host pull acceptance and rollback (ISSUE-352)

Repository preparation only. Installation requires separate attended authorisation.
Keep both existing release gates and the owner decision open.

## Sizing and acceptance

Record the largest recent dump, growth over the retained period, smallest observed
free space and slowest measured transfer in the private worksheet. Refuse installation
if those measurements are missing or stale. The proposed 300 MiB file cap gives
30 retained files 9000 MiB. The 20480 MiB target budget allows a second such set
plus 2480 MiB for sidecars, rejected files and working space. Count all entries
(default 5000). At 8 MiB/s one maximum file needs at least 37.5 seconds. Allow
1500 seconds for transfer inside the daily wrapper's 1800 seconds. Measure the
full seed separately. A timeout fails the run.

The 51200 MiB free-space alarm includes a further 16 MiB early-stop margin while
copying. Sampling cannot guarantee a floor during stalls or concurrent writes.
Before installation prove an existing filesystem or quota boundary protects the
required reserve, including inode and metadata capacity. Stop if unavailable.
Check the actual service environment for overrides and the mount identity.

## Attended change window

1. Confirm the wrapper is idle and prevent scheduled overlap. Save the installed
   script, permissions, checksum and settings in protected storage. Record the
   last verified pair and marker. Leave the destination intact.
2. Run the fixture below and the restricted-source compatibility check with
   synthetic data. Confirm flock, timeout, setpriv, rsync, timezone data and
   pg_restore under the service account. Test alarm routing with a local sink.
3. Stage the reviewed script beside the installed file with matching owner and
   mode. Check bash syntax and compare its SHA-256 with the reviewed artifact.
   Rename atomically during the approved window. Resume the existing schedule.
4. Require a fresh receipt, matching checksum, archive listing, isolated restore,
   unchanged earlier verified copies and independently observed next-day alarm
   status. A missing receipt requires investigation even if a file exists.
5. On failure suspend scheduling, retain logs and quarantine evidence, check
   for surviving transfers and restore the saved script by atomic rename.
   Verify its checksum and permissions. Keep pulls paused if the original
   unbounded transfer could exhaust storage. Never clear a retention hold
   or delete recovery material as part of rollback.

## Disposable regression

Run bash tools/maintenance/test-bounded-pull.sh OLD NEW IMAGE with the previous
script, candidate and a local Linux image providing bash. Only use the outer
entry point. The fixture mounts synthetic storage and substitutes a header
check for archive verification. Real restore and notification acceptance are
separate gates.