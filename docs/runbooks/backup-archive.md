# Backup archive on streamanator: installation and operation (AFLDB-ISSUE-352)

**Status: prepared, nothing installed.** Uses only storage that streamanator already has. The owner attends every step. The current process
(the 03:10 off-host pull and its 30 copies) stays in force; no step here changes it. **No step formats, partitions, mounts or unmounts anything,
restarts another service or reboots.**

Design and facts: `docs/v2/evidence/cycle-20261227/backup-zero/` (inventory, capacity, failure analysis, decision paper).

## 1. What this is

Every night a second program copies the dumps that the pull has verified to two other physical devices, reads them back and keeps a longer
history. Each device is a *destination* with its own checks, receipts, result and time limit (2 hours; 1 minute for the status): when one
fails or stops answering, the other is still served and the alarm is still sent.

| | Data SSD | USB SSD: destination `usb` | RAID 5 array: destination `array` |
|---|---|---|---|
| Mount, filesystem | `/mnt/ssd`, ext4 | `/mnt/backup`, ext4 | `/mnt/media`, XFS |
| Role | the pull (unchanged), export | archive | archive |
| Directory | `/mnt/ssd/afldb-archive` (`export`; `work` stays empty) | `/mnt/backup/afldb-archive` | `/mnt/media/afldb-archive` |
| Free on 27 Dec 2026 | 421 GB | 260 GB, falling; 0 in early November | 6,731 GB |
| Always left free for others | 50 GiB | 50 GiB | 500 GiB |
| Most that the archive may store | 5 GiB of exports | 20 GiB | 20 GiB |
| Shared with | DEV, downloads | household backups | household media |

Kept: 30 days, 12 weeks, 12 months and 5 years, about 50 files: 1.6 GB now, about 9 GB in five years. The system disk gets only small
state files.

**What it does not do.** Root on streamanator can delete or alter everything here, and `arm` can become root. All of it stands in
one house. Only a copy on another computer that streamanator cannot reach helps against that (section 8). It satisfies no production
release gate.

**What a dump can use up.** The nightly dump is data from another machine, so its content is not trusted. Programs that read one can write only to
a filesystem in memory of 4 GiB that exists while the unit runs, in a group with at most 6 GiB of memory, no swap, 100 processes and two processors.
systemd and the kernel enforce this; the program asks the kernel and reads no dump without it (code 2). No restore writes to a disk,
so no restore can fill the disk that DEV and the pull share. This is about the restore check only. **Before the installation, close the open item
about the steps before this program** (ISSUE-352). A check that reaches a limit ends with code 51.

**What counts as proven.** Every day the newest dump is restored from its plain copy, and the rows of every table are
compared with earlier ones (code 52: a table that had rows is empty or missing, or one lost more than 2 %, or any row if it had fewer than 50).
A proven dump is only ever displaced by newer proven dumps; dumps that you decrypted count separately. Until the first success nothing is deleted.

**Encryption.** With `encryption = gpg` each dump is encrypted to your public key; the private key is never on the server. Each new file is
decrypted once, right after it was written, with a second key that exists for that one file, in memory only, and must give back the dump. That does not
test **your** private key: a wrong key installed with its own fingerprint, or damage to the part of the file that is for you, shows only in your test. Only you can, every three months (section 7). **If every copy of the private key is lost, the archive is worthless**; the 30 plain
copies of the pull are not affected. With `encryption = none` there is no key to lose and the restore check restores the archived bytes
themselves, but whoever takes a disk can read password hashes and audit history, and the export is not available.

## 2. Check first (READ-ONLY)

**Precondition:** from Phase 3 of the production change on, the pull reads another source directory. Install this archive before that owner
session or after it, not across it, and check afterwards that `source_dir` in the configuration is still where the pull writes.

Best between 09:00 and 17:00: the household jobs run at 02:00, the pull at 03:10. Not on the day before or of a production release.
If the ISSUE-428 maintenance change is installed, write a hold first (`docs/dev-host-maintenance.md` section 3): it does not
recognise this program as running work.

```bash
# READ-ONLY
SRC=/path/to/the/reviewed/checkout; cd "$SRC" && git log -1 --format=%H && git status --short     # the reviewed commit, no changes
findmnt -no TARGET,FSTYPE,UUID,OPTIONS /mnt/backup /mnt/media                                     # two lines, rw; note the UUIDs
lsblk -o NAME,TYPE,TRAN,SIZE,FSTYPE,MOUNTPOINTS                                                   # which disks lie under them
df -h / /mnt/ssd /mnt/backup /mnt/media                                                           # /mnt/backup: over 60 GB free
ls -d /mnt/backup/afldb-archive /mnt/media/afldb-archive /mnt/ssd/afldb-archive                   # none may exist
/usr/lib/postgresql/16/bin/pg_restore --version; python3 --version; gpg --version | head -1
sudo cat /usr/local/bin/backup.sh      # the household job must neither copy nor delete /mnt/backup/afldb-archive
sudo smartctl -H -A /dev/disk/by-id/THE_USB_SSD                                                   # with -d sat if it asks for it
```

**STOP** if a mount is missing or read-only, the two are not on the disks of the table above, or the household job would touch the new directory.

Record what must stay unchanged. The files stay on the server; they name household directories, so never commit them.

```bash
# READ-ONLY except for two files in your home directory
cat > ~/afldb-archive-snapshot.sh <<'EOF'
  systemctl list-units --type=service --state=running --no-legend --plain | awk '{print $1}' | sort
  docker ps --format '{{.Names}} {{.Image}}' | sort
  findmnt -rno TARGET,SOURCE,FSTYPE,OPTIONS | sort
  crontab -l; systemctl list-timers --all --no-legend --plain | awk '{print $NF}' | grep -v afldb-archive | sort
  sudo find /mnt/backup /mnt/media -mindepth 1 -maxdepth 1 ! -name afldb-archive -printf '%p %u %g %m\n' | sort
EOF
bash ~/afldb-archive-snapshot.sh > ~/afldb-archive-before.txt
```

## 3. Key pair (on your workstation; skip it with `encryption = none`)

In **Git Bash**: Windows PowerShell changes a file that is written with `>`.

```bash
gpg --quick-generate-key "AFLDB archive" future-default default never      # choose a strong passphrase
gpg --list-keys --with-colons "AFLDB archive" | awk -F: '/^fpr/ {print $10; exit}'   # the 40-digit fingerprint
gpg --armor --export "AFLDB archive" > archive-public-key.asc              # goes to the server
gpg --armor --export-secret-keys "AFLDB archive" > archive-SECRET-key.asc  # NEVER on the server
```

Store `archive-SECRET-key.asc` and its passphrase in two places that are neither streamanator nor only the workstation, then delete the file. The key has no expiry date on purpose:
an expired key would stop the backups.

## 4. Install (SYSTEM CHANGES)

```bash
# SYSTEM CHANGE: account and directories
sudo useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin afldb-archive
sudo install -d -o root -g root -m 0755 /etc/afldb-archive /usr/local/lib/afldb-archive
sudo install -d -o afldb-archive -g afldb-archive -m 0755 /var/lib/afldb-archive
sudo install -d -o root -g root -m 0755 /mnt/ssd/afldb-archive
sudo install -d -o afldb-archive -g afldb-archive -m 0700 /mnt/ssd/afldb-archive/work
sudo install -d -o afldb-archive -g afldb-archive -m 0755 /mnt/ssd/afldb-archive/export
for d in /mnt/backup /mnt/media; do
  mountpoint -q "$d" && sudo mkdir -m 0700 "$d/afldb-archive" && sudo chown afldb-archive:afldb-archive "$d/afldb-archive" && sudo chmod g-s "$d/afldb-archive"
done
stat -c '%U %a %n' /mnt/backup/afldb-archive /mnt/media/afldb-archive      # afldb-archive 700
```

```bash
# SYSTEM CHANGE: program and configuration
sudo install -o root -g root -m 0755 "$SRC/tools/maintenance/archive/afldb_archive.py" "$SRC/tools/maintenance/archive/afldb-archive-watch.sh" /usr/local/lib/afldb-archive/
sudo install -o root -g root -m 0755 "$SRC/tools/maintenance/archive/afldb-archive" /usr/local/sbin/           # the command for you
sudo install -o root -g root -m 0644 "$SRC/tools/maintenance/archive/restore-checks.json" /etc/afldb-archive/
sudo install -o root -g root -m 0644 archive-public-key.asc /etc/afldb-archive/          # not with encryption = none
sudo install -o root -g root -m 0644 "$SRC/tools/maintenance/archive/archive.conf.example" /etc/afldb-archive/archive.conf
sudoedit /etc/afldb-archive/archive.conf      # the two UUIDs from section 2, the fingerprint; remove the # before the three export lines
```

```bash
# SYSTEM CHANGE: the alarm sender, with a credential file of its own
sudo install -o root -g root -m 0755 "$SRC/docs/v2/evidence/cycle-20261224/dr2/kit/alarm-email.sh" /usr/local/lib/afldb-archive/
sudo install -o afldb-archive -g afldb-archive -m 0600 /dev/null /usr/local/lib/afldb-archive/alarm-smtp.env
sudoedit /usr/local/lib/afldb-archive/alarm-smtp.env      # the six KEY=VALUE lines described at the top of alarm-email.sh
```

The units can write to no destination until this drop-in names the directories. It also hides everything else at the top of the three disks from
the program, which needs a capability to read the pull's private directory. What appears there later is not hidden: repeat this step then.
The pull's volume (`bounded-pull.md`) must be mounted before this step: the service sees the mounted copies, and the file that holds them is hidden like everything else.

```bash
# SYSTEM CHANGE: units (not enabled yet) and their drop-in
sudo install -o root -g root -m 0644 "$SRC"/deploy/afldb-archive* /etc/systemd/system/
{ echo '[Service]'
  echo 'ReadWritePaths=-/mnt/backup/afldb-archive -/mnt/media/afldb-archive -/mnt/ssd/afldb-archive'
  sudo find /mnt/ssd /mnt/backup /mnt/media -mindepth 1 -maxdepth 1 ! -type l ! -name afldb-archive ! -path /mnt/ssd/afldb-offhost-prod -printf 'InaccessiblePaths="-%p"\n' | sed 's/%/%%/g'
} > ~/destinations.conf; cat ~/destinations.conf
for u in 'afldb-archive@.service' afldb-archive-status.service; do
  sudo install -D -o root -g root -m 0644 ~/destinations.conf "/etc/systemd/system/$u.d/destinations.conf"
done
sudo systemctl daemon-reload
systemd-analyze verify /etc/systemd/system/afldb-archive@run.service /etc/systemd/system/afldb-archive-{status,watch}.service
```

`sudo afldb-archive ...` runs the program by hand with the account, the capability and all restrictions of the installed service. **Never start
`afldb_archive.py` itself:** only in a service does the kernel end everything when the program is killed (`kill -9`); otherwise a PostgreSQL process that is busy with a dump can go on without end.

```bash
sudo afldb-archive --destination usb init        # checks UUID and physical disks, then writes the directories and the marker
sudo afldb-archive --destination array init
```

## 5. First backup and tests

```bash
sudo afldb-archive run --dry-run                         # which dumps it would copy to each destination; writes nothing
sudo systemctl start afldb-archive-status.service        # 1. fails, and a mail must ARRIVE: nothing has run yet
sudo systemctl start afldb-archive@run.service           # 2. the first copies
sudo systemctl start afldb-archive@verify.service        # 3. re-reads every dump
sudo systemctl start afldb-archive@restore-check.service # 4. restores the newest dump of each destination and queries it
sudo systemctl start afldb-archive-watch.service         # 5. succeeds: the health check has run
journalctl -u 'afldb-archive*' --since today --no-pager
sudo du -sh /mnt/backup/afldb-archive /mnt/media/afldb-archive /mnt/ssd/afldb-archive
```

Step 2 ending `ok` shows that the limits of section 1 are in force: without them the program stops with code 2. The result of step 4 has
`workspace_peak_percent`; about 25 is expected, and over 70 needs higher limits before you go on (section 6, code 66).

**Sandbox test.** Nothing in the program notices a sandbox that is too weak, so look at it once, and again after a change to the units. This runs two harmless
commands with the settings of the service instead of the program:

```bash
# READ-ONLY
sed "s|^  /usr/bin/python3 .*|  /usr/bin/bash -c \"\$CHECK\"|" /usr/local/sbin/afldb-archive | sudo env CHECK='grep : /proc/net/dev; stat -c "%a %n" \
  /etc/shadow /etc/gshadow /etc/ssh /etc/sudoers.d /var/lib/postgresql /var/lib/docker /run/postgresql /run/docker.sock /run/dbus /run/user \
  /mnt/ssd/* /mnt/backup/* /mnt/media/*' bash
```

The only network line must be `lo:`. Every path must have mode `0`, which is how systemd hides it, or not exist; only the `afldb-archive` directories and
`/mnt/ssd/afldb-offhost-prod` may have another, and symbolic links show `777`. Anything else: do not enable the timers.

**Wrong-device test.** A copy of the configuration with the two UUIDs exchanged must refuse at both destinations (exit 12) and change nothing:

```bash
sudo find /mnt/backup/afldb-archive /mnt/media/afldb-archive -printf '%p %s %T@\n' | sort > ~/before.txt
sudo install -m 0644 /etc/afldb-archive/archive.conf /etc/afldb-archive/test.conf && sudoedit /etc/afldb-archive/test.conf
sudo afldb-archive --config /etc/afldb-archive/test.conf run; echo "exit $?"
sudo find /mnt/backup/afldb-archive /mnt/media/afldb-archive -printf '%p %s %T@\n' | sort | diff ~/before.txt - && echo UNCHANGED
sudo rm /etc/afldb-archive/test.conf
sudo systemctl start afldb-archive@run.service           # a good run clears the recorded failure
```

Then the **full restore rehearsal** (section 7), and the schedule:

```bash
# SYSTEM CHANGE
sudo systemctl enable --now afldb-archive-run.timer afldb-archive-verify.timer afldb-archive-restore-check.timer afldb-archive-status.timer afldb-archive-watch.timer
systemctl list-timers 'afldb-archive*'
```

| When (Melbourne) | What |
|---|---|
| 04:10 daily | copy, read back, retention, export |
| 07:10 daily | re-read every archived dump |
| 07:40 daily | restore and query the newest dump of each destination |
| 08:15 and 20:15, and after every failure | status; a mail when anything is wrong |
| 12:00 daily | a separate small script: a mail when no status was written for 14 hours |

A missed time is made up after a restart. The result is also in `/var/lib/afldb-archive/status.json`.

**Nothing else is affected** (now, and again the next morning after the household jobs):

```bash
# READ-ONLY
bash ~/afldb-archive-snapshot.sh | diff ~/afldb-archive-before.txt - && echo UNCHANGED    # explain every line that differs
```

**Do not rely on the archive until every line is true:**

- [ ] Program and runbook were independently reviewed; the installed files equal the reviewed commit (`sha256sum`).
- [ ] The test alarm arrived.
- [ ] Run, verify and restore check ended `ok` at both destinations, and the numbers of the restore check are plausible.
- [ ] The sandbox test showed only `lo:`, and mode `0` for every path that must be hidden.
- [ ] The wrong-device test refused and changed nothing.
- [ ] You decrypted a dump from **each** destination with a **stored copy** of the private key and restored one of them (section 7).
- [ ] The other services, mounts, timers and directories are unchanged, and the household backup of the next night succeeded.
- [ ] After the next ordinary restart of the server, the timers are listed and the status is OK.
- [ ] Seven nights in a row are OK without help.
- [ ] It is written down which copy streamanator cannot change, or that there is none yet.

The off-host pull continues unchanged in any case. Remove the ISSUE-428 hold, if you set one.

## 6. When an alarm arrives

Read `journalctl -u 'afldb-archive*' -n 100` and `sudo afldb-archive status`. The message names the destination. The number is the exit code of the first problem.

| Code | Meaning | Do |
|---|---|---|
| 1, 2 | unexpected error; configuration | read the message |
| 4 | the alarm could not be sent (seen only in the journal) | check the relay credential file |
| 11 | the filesystem is not mounted | find out why; do not create anything below the empty mount point |
| 12 | not the configured filesystem, not a separate physical disk, or the directory or its marker was renamed or changed | compare with section 2. Never edit the marker or create the directory again to make it fit |
| 13, 15 | read-only, or I/O errors | `dmesg`; the device may be failing. Section 9 |
| 14 | the free space kept for others would be used | clean up **other** data; nothing was deleted. The other destination still has its copy |
| 16 | the 20 GiB limit, the limit for one dump (300 MiB) or for the export | find out why it grew, then raise the limit by hand if that is right |
| 17 | a destination or the source did not answer in time | `dmesg` and `ps -eo pid,stat,args \| grep ' D'`: the device may be hanging. A process that cannot be ended goes with the next restart; it blocks nothing here |
| 20, 21 | no dump, or no recent dump at the source | the off-host pull or production's backup has failed: that is the real problem |
| 22 | a source dump failed its checksum or cannot be read | treat it as an incident: compare with production's checksum |
| 30 | an archived dump was damaged and is in `quarantine/`, or it has disappeared (reported once per run or verify) | the next run copies it again if the source still has it. Damaged: suspect the device. Disappeared: somebody deleted it; find out who |
| 31 | something in the managed directory was not written by this program | look at it and move it away by hand. Nothing was deleted |
| 32 | deletion is on hold | find out why so many dumps are due (or read the pull's `.retention-hold`), then `sudo rm /var/lib/afldb-archive/dest-NAME/HOLD` |
| 40 | the public key is missing or is not the configured one | nothing was written; restore the key file from your copy |
| 50 | the restore check failed | **the newest backup may not be restorable.** Highest priority |
| 51 | a check was stopped at a limit for space, memory, processes, output or time | **not a verdict on the dump, and not a success.** The message names the limit. If the same dump does it again, or it grew, treat it as code 50. If the host was short of memory or processes, or the temporary PostgreSQL did not start in time, start the check again later |
| 52 | the newest dump restores but holds less than earlier ones: a table is empty or missing, or one lost too many rows. The message names up to 12; the journal of the restore check has the whole list | **treat it as data loss at the source until you know better.** Compare every named table with production. The earlier proven dumps are kept. A deliberate change gives this code too: a table dropped, renamed or cleared (clearing the search log is a button), and in a table of fewer than 50 rows **one deleted row**, such as a retired access code or a file in a small media table. Note such a deletion when you make it, then you can compare. If **everything** named is right: `sudo afldb-archive restore-check --name NAME.dump --accept-change` |
| 60 to 64 | the last operation failed or was interrupted; something is too old | the message names it; start that operation by hand |
| 66 | a warning: a dump more than doubled, 80 % of the limit is used, or a restore used 70 % of its workspace | the dump was kept. Look before the limit is reached. For the workspace raise `size=` and `MemoryMax=` in the unit, and `max_work_mib` and `max_memory_mib` (for files and processes: `nr_inodes=`, `TasksMax=`, `max_work_files`, `max_processes`) |
| 75 | another operation is running | wait |

To stop all deletion at a destination: `sudo touch /var/lib/afldb-archive/dest-NAME/HOLD`. Copies continue; status alarms until you
remove it. `quarantine/` is never emptied by the program and counts towards the limit.

A mail "the health check is silent" means that the status has not run: `systemctl list-timers 'afldb-archive*'`, then start it by hand.

These checks run on the server itself and use one mail route. If the server is off or the mail does not work, nothing comes at all. Only the workstation notices
that, by the age of its newest copy.

## 7. Decryption test and restore (at acceptance, then every three months)

```bash
D=/mnt/backup/afldb-archive; sudo cat $D/latest-verified.json                   # "stored" is the file name. Next time use /mnt/media
sudo install -o "$USER" -m 0600 $D/dumps/NAME.dump.gpg ~/
```

On the workstation, in Git Bash, copy it with `scp`. Import the private key from a **stored copy** into an empty keyring, so that the key in your
ordinary keyring cannot hide a bad copy:

```bash
export GNUPGHOME=$(mktemp -d)
gpg --import /path/to/the/STORED/copy/archive-SECRET-key.asc
gpg --output NAME.dump --decrypt NAME.dump.gpg
sha256sum NAME.dump
gpgconf --kill all; rm -r "$GNUPGHOME"; unset GNUPGHOME
```

**Compare the checksum with production's own**, in the `NAME.dump.sha256` beside the dump on production, which keeps it for 14 days. The receipt
is only this server's word: an altered dump, correctly encrypted, agrees with its receipt. Choose a dump that production still has.

Record it on the server. The program compares the checksum with the receipt and refuses a wrong one. From then on only newer dumps that you have also
decrypted can displace this one at that destination:

```bash
sudo afldb-archive --destination usb decrypt-record --name NAME.dump --sha256 THE_CHECKSUM
rm ~/NAME.dump.gpg
```

For the full rehearsal, restore the decrypted file into a **new** database as in `docs/backup-restore.md` section 6, procedure A steps 3
to 5, on a machine that is neither production nor streamanator. The file holds password hashes and audit history: delete it afterwards.

**An older generation:** every `dumps/NAME` with a `receipts/NAME.json` is a complete backup. Test one with
`sudo afldb-archive --destination usb restore-check --name NAME.dump`. A file without a receipt is not a backup.

**The restore check runs with reduced rights:** the temporary database role has no special rights, and the PostgreSQL programs can reach only
their workspace. A future migration that needs an extension PostgreSQL does not mark as trusted, or another superuser right, therefore makes
the check fail (code 50) with "permission denied". Do not loosen the check; have the program changed and reviewed.

**What the daily check proves:** the plain dump restores, and the encrypted file was made from exactly these bytes and gave them back once; every later
re-read finds the same encrypted bytes. **What it does not:** that your private key opens the file, that the data are right, or anything at all once
somebody controls this server.

## 8. The export: files for another computer

With `export_dir` every run also places the newest 30 dumps in `/mnt/ssd/afldb-archive/export`, encrypted only. **This is the interface for the workstation copy
(stream backup-ws); its names and formats must not change without changing that job.**

| File | Content |
|---|---|
| `afldb_prod-YYYYMMDD-HHMMSS.dump.gpg` | one dump (`pg_dump -Fc`), encrypted with OpenPGP to the archive key. The time is production's Melbourne time |
| `afldb_prod-YYYYMMDD-HHMMSS.dump.gpg.sha256` | one line in `sha256sum` format: 64 lower-case hex digits, two spaces, the file name, line feed. It is the checksum **of the encrypted file** |
| `MANIFEST.sha256` | the same lines for every dump present, sorted by name; replaced at once as a whole |
| `.tmp-*` | incomplete; ignore |

- A dump appears under its name only when complete, and its `.sha256` is there before it.
- A dump never changes. A different content under a known name is an alarm for the taker.
- One date can have two files, for example a second dump on the day of a release: the time belongs to the name.
- If the export directory is ever emptied or built again, the same dump is copied from the archive and stays identical, unless that
  destination encrypted it separately: `usb` and `array` hold different ciphertext of the same dump. The taker then sees other content under a
  known name and alarms, which is right; the owner decides.
- When more than `export_keep` (30) dumps are there, the oldest go, dump first, then its `.sha256`. Read the manifest first, and treat a file
  that has gone meanwhile as gone, not as an error.
- `max_export_gib` limits the directory. An export that fails makes the run a failure, but the archive copies are made.
- The directory is readable by every local account and holds only ciphertext. The taker needs read access and nothing else.

Rules for the taker, because this server may one day be the attacker: it fetches, this server never pushes and holds no credential for it; it takes new names
only and never deletes because a file is gone here; **its own history must reach further back than 30 files**, because thirty bad new
dumps push every good one out of any "newest 30"; and it alarms when nothing new has come for some days. The checksums come from this
server: they prove a complete transfer, not an honest server.

## 9. Recovery

**A destination device fails.** The other destination, the pull and production are unaffected. Remove its `[destination:...]` section so that the alarm ends, and note that one copy
is missing. When a replacement filesystem exists (section 2 checks), add a section with a **new name**, make the directory as in section 4, and
run `init` and `run`: it copies what the pull still has. To bring back the older history, copy nothing by hand into the new directory;
it stays readable at the other destination.

**The data SSD fails.** The pull's copies and the workspace are gone; both archives remain. To restore: section 7 with the newest dump of
either destination. After the SSD is replaced, set up the pull again (`docs/backup-restore.md` section 4), then `/mnt/ssd/afldb-archive`.

**The server is lost.** Production still runs, with its own 14 dumps.

1. Connect the USB SSD to any Linux computer, or start the array there (three of its four disks are enough). Attach either read-only.
2. A dump needs only `gpg`, the private key and `pg_restore` 16. This program is not needed. Check it first: the `stored_sha256` in `receipts/NAME.json` must equal `sha256sum dumps/NAME`.
3. On a replacement server, set up the pull first. Then install this archive as new, with new directories and `init`. Existing archive
   directories stay as they are, read-only by agreement, until the new history is long enough.

## 10. Roll back

The pull and its copies are not affected. **First remove the watch over the workstation** (`afldb-archive-taker`): its units came along in section 4 with the others, and the block below does not remove them.
The commands are the ROLLBACK block of `backup-installation.md`, section 5.

```bash
# SYSTEM CHANGE. First wait until nothing runs: this must print nothing
systemctl list-units 'afldb-archive*.service' --state=activating,active,deactivating --no-legend
sudo systemctl disable --now afldb-archive-run.timer afldb-archive-verify.timer afldb-archive-restore-check.timer afldb-archive-status.timer afldb-archive-watch.timer
sudo rm /etc/systemd/system/afldb-archive@.service /etc/systemd/system/afldb-archive-status.service \
  /etc/systemd/system/afldb-archive-run.timer /etc/systemd/system/afldb-archive-verify.timer \
  /etc/systemd/system/afldb-archive-restore-check.timer /etc/systemd/system/afldb-archive-status.timer \
  /etc/systemd/system/afldb-archive-watch.service /etc/systemd/system/afldb-archive-watch.timer
sudo rm -r '/etc/systemd/system/afldb-archive@.service.d' /etc/systemd/system/afldb-archive-status.service.d
sudo rm /usr/local/sbin/afldb-archive /usr/local/lib/afldb-archive/alarm-smtp.env      # the mail credential does not stay behind
sudo systemctl daemon-reload
bash ~/afldb-archive-snapshot.sh | diff ~/afldb-archive-before.txt - && echo UNCHANGED
```

The archived backups remain. Delete them only as a separate decision, by their exact paths:

```bash
# DELETES BACKUPS. Not part of an ordinary rollback.
sudo rm -r /mnt/backup/afldb-archive; sudo rm -r /mnt/media/afldb-archive
sudo rm -r /mnt/ssd/afldb-archive /var/lib/afldb-archive /etc/afldb-archive /usr/local/lib/afldb-archive; sudo userdel afldb-archive
```

## 11. What has not been tested

Tested with synthetic and small databases, mostly on filesystems in memory (`docs/testing.md` section 12). **Not tested, because it needs root or a
change to live storage:** the installed units with their sandbox, drop-in and workspace in memory (the same kinds of limit were tested in a container), the `afldb-archive` command, writing to these two devices, a device
that really fails, hangs or disappears, a real restart during a copy, and an alarm mail from this account. Section 5 covers the installed parts.
If the sandbox is too strict, the services fail and alarm; they do not write elsewhere. If it is too weak (a path that is not hidden, a network that is not
private), **nothing fails and nothing alarms**: only the sandbox test in section 5 shows it.
