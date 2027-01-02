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
While a volume belongs to the directory, the directory below is closed (root's,
mode 700). A pull that starts without the mount is refused by the directory itself,
whatever version of the script it is.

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
- **A stopped `create`** (power cut, kill) can leave `$I.new.*`. It is never in use. Run any `pull-volume.sh`
  command that changes something first: it unmounts what the stopped one left at `$D.mount`. Then remove `$I.new.*` and run
  `create` again. A failed `activate` removes its unit and opens the directory again. An `activate` that was cut off: run `rollback`.
  If `$I` is there without `$D.volume`, `create` was cut off at its last step: remove `$I` too.
- **Way back:** stop the schedule of the pull (its cron line or timer) and see that none is running. Then
  `sudo bash tools/maintenance/pull-volume.sh rollback "$D" "$I"`. It takes the volume out of every
  later start, unmounts it, copies what arrived since into the directory below, compares,
  puts each verification marker last, and only then gives the directory back to the pull's account.
  It keeps the file and deletes no copy. A dump below with the same name and other bytes stops it
  before anything is copied. **After ROLLED BACK** the schedule stays stopped until the owner has decided which script runs next: "The earlier script" below.
- **Interrupted way back** (kill, lost connection, power cut, full disk): repeat the same command, as
  often as needed, until it ends with ROLLED BACK. **Also when only its last line was lost:** after a completed way back
  the same command proves the result again (the image, its archived record, no mount, no unit, the directory's owner and mode, every copy)
  and prints `ROLLED BACK already, at <time>`. It changes nothing then, and can be run any number of times. If one of these does not
  hold it says which, and calls nothing complete. **`UNVERIFIED`, exit 3:** a copy that the volume held is not below any more. A later pull may have
  removed it by its retention, or it was lost: nothing on the disk tells which. Every missing name is printed, each on a line of its own, before that line (since C8 r12 without a limit of 40).
  If copies that are there also differ, all missing and all differing names are printed, with both numbers, and the command refuses, exit 1 (since C8 r13). Compare them with the pull's log
  (`retention: removed …`) and decide; the image still holds them. Do not remove it before that. It finds and unmounts what it had mounted itself at
  `$D.mount`, and stops at anything else there. Nobody unmounts or removes anything by hand, in `/tmp`
  or elsewhere. Until every copy is proved:
  - `$D.transition` keeps the new script and `activate` out. **The old script does not know that file.**
  - The closed directory keeps every script out of the copies below, also after a restart. If the volume
    is still mounted, an old script can add copies to it; the repeated command carries them over.
    After the last comparison the directory is opened, a moment before `$D.transition` goes: a pull then finds complete copies.
  - A pull that is refused ends with an error, so its alarm is expected during this time.
- **Markers that prove nothing** (`.verified-X` without `X`, or beside other bytes) are never carried between volume and directory: `create` stops at one,
  the way back leaves it out and says so. The next pull verifies such a dump anew.
- **The pull's own notes** (`.retention-hold`, `.retention-batch`) may differ between volume and directory. The way back keeps every line of both, before any marker: a hold below
  that was ended in the volume is then there again, and the operator ends it again.
- **Names beside `$D`:** `.lock` (held by every command here and by the new pull),
  `.volume` (the image, the identity of its filesystem, the owner and mode of the directory; the new pull refuses any other
  filesystem), `.volume.rolled-back.<UTC>` (the same record after a completed way back), `.transition` and, for moments, `.mount`. Leave them where they are.
- **Owners of the paths:** root works on these paths by name, so every directory above `$D` and `$I`
  must belong to root and be writable by nobody else. Where the disk belongs to an ordinary
  account, the script stops and names it. The owner then moves the files or accepts that account
  for this command with `sudo AFLDB_PULL_VOLUME_TRUST=<account> bash …`: whoever controls it can
  then change what root works on. That is a decision, not a default.
- **Remaining:** both the volume and the copy below it lie on one disk. This bounds
  storage; it is no second copy.

## Retention and its markers

A verification marker must never outlive its dump: a later file of that name would count as verified. So the pull renames
`.verified-X` to `.removing-X`, writes that to the disk, and only then deletes the dump, its sidecar and the note. The next pull finishes a
removal that was cut off, before it transfers anything. Under a retention hold it deletes nothing and leaves the note.
A marker without its dump, left by an earlier version, goes to `quarantine/orphan-…` with an alarm (exit 1, once). Dot files of the
source are never taken: until this version a source could send `.verified-X` itself, and its dump then counted as verified.
**Every version from `e905915a9` to `d9849d293` has both faults, also the one last recorded as installed (SHA-256 `a3775aea…`).**

### An excessive batch, and a run that failed

More than `AFLDB_OFFHOST_MAX_NEW` (3) new dumps are an excessive batch. The pull then writes `.retention-hold` and deletes nothing until an operator has decided. Three rules since C8 r12 (review R11-01):
- New dumps are counted **from the last pull that ended in order**, not per run. Before each new marker its name goes to `.retention-batch`, on the disk. A run that fails, or is cut off anywhere, leaves that note, and the next one counts on.
- The hold is written, on the disk, **before the first marker above the limit**. If it cannot be written, that marker is not made, and the run ends with an alarm. So an orphaned marker, a pending sidecar, a failed verification or a
  power cut in the same run take nothing away from the protection.
- While a hold is there, every further verified dump is added to its list. Only the operator ends it: decide about each listed dump, put the unwanted ones in quarantine (dump, sidecar, marker), then remove the hold.

**What earlier runs verified must be known completely (since C8 r13, review R12-01).** The pull reads the names of its markers and notes in one checked step and compares them with what the shell itself sees: before it finishes an old removal,
before it counts, and again before it deletes. If that reading fails or is incomplete, or `.retention-batch` is not exactly what a pull writes (whole lines, each the name of a dump), the run ends with an alarm, exit 1. Before the
transfer: nothing is transferred or deleted. Before the retention: nothing is deleted, and the note stays for the next run. "Cannot be read" never counts as "none". `AFLDB_OFFHOST_MAX_NEW` and `--keep` are checked like the other limits, exit 2.
If the note is damaged every pull stops until the operator has acted: look which dumps are newer than the last run that ended in order, decide about each as under a hold, then remove the note.
One case stays outside: if every marker is gone while dumps are there, the next pull cannot tell it from a first one, verifies every dump anew and sets no hold. A first pull deletes more than `--keep` allows only among what it has just verified.

Two consequences. After four or more days on which no pull ended in order, a hold is to be expected, also when every dump is genuine. And if the very first pull into an empty directory is cut off, the next one sets a hold, because the copies that
are there by then count as earlier ones: look at the list, then remove the hold.

## The earlier script: a decision that is open (owner)

The script last recorded as installed (`a3775aea…`) and the one in `398fad96d` have the faults of C8 r11, r12 and r13: markers that outlive their dump, markers taken from the source, and an excessive batch that a failed or cut run hides, or a failed reading of the directory.
Step 5 and the way back below speak of restoring it. **Whether it may run again at all is the owner's decision, and nobody has made it.** Until it is written down, the schedule stays **suspended** after a failed installation or a way back. The choices:

| Choice | What it means |
|---|---|
| A. Suspend | no pull until a corrected script is accepted. Each day without a pull is a day without a second copy; backups on the source continue |
| B. Restore it, attended only | a person starts each pull with `--keep 9999`, so that retention deletes nothing, looks at the free space first, and reads the log afterwards. No schedule |
| C. Restore it with its schedule | the faults above run unattended. The owner accepts them in writing, with an end date |

**Whatever is chosen, the schedule must stay suspended** while one of these holds: a `.retention-hold` is there, or a `.retention-batch` (the earlier script does not know that note and would prune past it); a `.removing-*` note or a marker
without its dump is there; the way back has not ended with ROLLED BACK, or ends `UNVERIFIED`; no volume bounds the transfer and it could exhaust the storage; the failure is not explained yet.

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
5. On failure suspend scheduling, retain logs and quarantine evidence, and check
   for surviving transfers. If the volume is not the cause, keep it mounted: it bounds the
   earlier script too, and without the mount the closed directory refuses it. If the volume is the cause,
   follow "Way back" to ROLLED BACK first. **Do not restore the saved script or start the schedule without
   the owner's written choice under "The earlier script";** a restore is an atomic rename with checksum and permissions.
   Without the volume keep pulls paused if the unbounded transfer could exhaust storage. Never clear a retention hold
   or delete recovery material as part of rollback.

## Disposable regression

Run bash tools/maintenance/test-bounded-pull.sh OLD NEW IMAGE with an unbounded
version that writes receipts (398fad96d), the candidate and a local Linux image
providing bash: 92 checks. It refuses to run its inner part anywhere but in its own container.
Run bash tools/maintenance/test-pull-volume.sh OLD-PULL BASE-IMAGE for the volume: an
emulated machine with systemd. Three starts cover install, both limits, a disk filled by
others, the weekly trim, a power cut during a transfer, a missing file, a wrong image, a foreign
mount, and a rollback and an `activate` killed before each of their outside calls. Then one start for each of those calls,
with the power cut there, and one before each step of the pull's retention. The power is cut from outside: the machine asks over a serial line, and the
container kills its own emulator. Inside, everything that formats, mounts, deletes or cuts first proves that it is this one machine. After every cut the new and the restored old script are both run. The
harness unmounts nothing for the script. It takes about three hours and changes nothing on the host. Only use the outer
entry point. The fixture mounts synthetic storage and substitutes a header
check for archive verification. Real restore and notification acceptance are
separate gates.