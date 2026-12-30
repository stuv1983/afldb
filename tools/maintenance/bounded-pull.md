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

Those limits are checks between writes. The hard limit is the filesystem: the pull
writes into one of its own, 24576 MiB in one file (`pull-volume.sh`), and the
kernel ends every writer there, whatever the settings say. The disk below keeps
what `create` left to the others (51200 MiB). Inodes and metadata are inside the
same file. The script refuses a destination on a larger filesystem
(`AFLDB_OFFHOST_FS_MIB`), so a volume that is not mounted stops the pull with an
alarm and nothing reaches the ordinary disk. Inside the volume 1024 MiB stay
free, plus a 16 MiB early-stop margin while copying. Check the actual service
environment for overrides.

## The volume

The disks of the pull machine have no quota support, and adding it needs them
unmounted. The volume needs no change to an existing filesystem or partition: a
systemd mount unit puts the file over the pull's directory, so no path changes.
The earlier content stays untouched below the mount and is the way back.

```bash
D=<directory of the pull>; I=$D.img
# SYSTEM CHANGE, attended, as root, by day, in this order
sudo bash tools/maintenance/pull-volume.sh create   "$D" "$I" 24576   # writes the whole file; the running pull is not changed
sudo bash tools/maintenance/pull-volume.sh activate "$D" "$I"         # the same day: refuses when a pull ran since create
bash tools/maintenance/pull-volume.sh check "$D" "$I" 24576           # as the pull's account; must end with CHECKED
```

- **Order:** volume first, script second. The old script works in the volume; the
  new one refuses without it.
- **Every month, and after a repair of the disk:** `check`. It also finds a file whose
  free blocks were given back (a manual `fstrim` of the volume does that; the weekly
  one reads `/etc/fstab` only and was tested).
- **A stopped `create`** (power cut) can leave `$I.new`. It is never in use: remove it and
  run `create` again. A failed `activate` removes its unit again.
- **Way back:** restore the old script first, then
  `sudo bash tools/maintenance/pull-volume.sh rollback "$D" "$I"`. It takes the volume out of every
  later start, unmounts it, copies what arrived since into the directory below, compares, and
  puts each verification marker last. It keeps the file and deletes no copy. A dump below with the
  same name and other bytes stops it before anything is copied.
- **Interrupted way back:** `$D.transition` exists. The pull and `activate` refuse until the same
  `rollback` command has been repeated and ends with ROLLED BACK. Never remove that file by hand.
- **Three small files beside `$D`:** `.lock` (held by every command here and by the pull),
  `.volume` (the image and the identity of its filesystem; the pull refuses any other) and
  `.transition`. Leave them where they are.
- **Owners of the paths:** root works on these paths by name, so every directory above `$D` and `$I`
  must belong to root and be writable by nobody else. Where the disk belongs to an ordinary
  account, the script stops and names it. The owner then moves the files or accepts that account
  for this command with `sudo AFLDB_PULL_VOLUME_TRUST=<account> bash …`: whoever controls it can
  then change what root works on. That is a decision, not a default.
- **Remaining:** both the volume and the copy below it lie on one disk. This bounds
  storage; it is no second copy.

## Attended change window

1. Confirm the wrapper is idle and prevent scheduled overlap. Save the installed
   script, permissions, checksum and settings in protected storage. Record the
   last verified pair and marker. Leave the destination intact.
2. Install the volume above and require CHECKED. Run the fixture below and the restricted-source compatibility check with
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
   Verify its checksum and permissions, then roll the volume back only if it is
   the cause: while mounted it bounds the old script too, which does not notice a
   missing volume, so run `check` after every restart. Without it keep pulls paused
   if the unbounded transfer could exhaust storage. Never clear a retention hold
   or delete recovery material as part of rollback.

## Disposable regression

Run bash tools/maintenance/test-bounded-pull.sh OLD NEW IMAGE with an unbounded
version that writes receipts (398fad96d), the candidate and a local Linux image
providing bash: 47 checks.
Run bash tools/maintenance/test-pull-volume.sh OLD-PULL BASE-IMAGE for the volume:
82 checks in an emulated machine with systemd and three starts (install, both
limits, a disk filled by others, the weekly trim, a power cut during a transfer, a
missing file, a wrong image, a foreign mount, a rollback cut before each of its steps and
repeated). It takes about 60 minutes and changes nothing on the host. Only use the outer
entry point. The fixture mounts synthetic storage and substitutes a header
check for archive verification. Real restore and notification acceptance are
separate gates.