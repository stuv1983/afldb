# Backup archive disk: installation and operation (AFLDB-ISSUE-352)

**Status: prepared, nothing installed, no physical disk tested.** For streamanator only. Every step is attended by the owner.
The current process (the 03:10 off-host pull and its 30 copies) stays in force and is not changed by any step here.

## 1. What this is

A nightly copy of the already pulled and verified production dumps to a dedicated USB disk: encrypted, read back, and kept for
30 days, 12 weeks and 12 months. Recommended: **two disks, one always unplugged**, swapped monthly.

| It protects against | It does not protect against |
|---|---|
| loss of the server's SSD; deletion or damage of the pull directory; needing a backup older than 30 days | **root on this server.** Root can alter this tool, its records and every connected disk. `arm` can become root |
| a stolen or lost disk (only ciphertext is on it) | a wrong or malicious dump that production itself made and hashed |
| with two disks: anything that happens to the server while a disk is unplugged, up to its last swap | fire or theft, unless the unplugged disk is kept elsewhere |

It does not satisfy a production release gate (G0, Q1 to Q7, D-R2) and is no evidence for one.

Files: program `tools/maintenance/archive/afldb_archive.py`, template `archive.conf.example`, `restore-checks.json`, units
`deploy/afldb-archive*`. On the disk, below `/mnt/afldb-archive/afldb-archive/`: `dumps/`, `receipts/` (a dump without its receipt
is not a backup), `restores/`, `quarantine/`, `incoming/`, and the pointers `latest-verified.json` and `latest-restore-verified.json`.

**Encryption.** Each dump is encrypted with `gpg` to your public key before it reaches the disk. The server never holds the
private key, so unattended runs need no secret. The price: the server cannot test decryption. The weekly restore check
therefore restores the pull's copy after proving that it is the same dump that was encrypted, and **you** prove decryption
every three months (section 8). **If every copy of the private key is lost, the disks are worthless.**

**Filesystem: ext4.** The server's other data disks use it, `e2fsck` repairs it, and it handles a few 30 MB files a night with
ease. XFS is as safe, but its advantages (parallel, very large files) do not matter here. LUKS is not used: for unattended mounting
its key would have to be on the server.

## 2. Before you start

- [ ] The disk, and paper for its model, serial number and size.
- [ ] 1 to 2 hours between 09:00 and 17:00, not on or the day before a production release sitting.
- [ ] This checkout at the reviewed commit, on the server. Below, `$SRC` is its path.
- [ ] The ISSUE-428 maintenance change, if installed: **write a hold** (`docs/dev-host-maintenance.md` section 3). Its gate
      recognises a running `pg_restore` but not this tool, `mkfs` or a disk test. Remove the hold at the end.
- [ ] **Do not unplug, move or format the existing USB SSD that holds `/mnt/backup`.** It has other backups on it, and without it the
      server is expected to stop during its next boot. Do not touch the NTFS USB disk either.

**Key pair, on your workstation, not on the server** (Gpg4win or Git Bash):

```bash
gpg --quick-generate-key "AFLDB archive" future-default default never      # choose a strong passphrase
gpg --list-keys --with-colons "AFLDB archive" | awk -F: '/^fpr/ {print $10; exit}'   # the 40-digit fingerprint: write it down
gpg --armor --export "AFLDB archive" > archive-public-key.asc              # goes to the server
gpg --armor --export-secret-keys "AFLDB archive" > archive-SECRET-key.asc  # NEVER on the server
```

Store `archive-SECRET-key.asc` and its passphrase in two places that are not the workstation, then delete the file. The key has no expiry date on
purpose: an expired key would stop the backups.

## 3. Identify the disk (READ-ONLY)

Nothing in this section changes anything. Use one terminal for sections 3 and 4.

```bash
# READ-ONLY. 1. BEFORE connecting the new disk: what is here now. These disks can never be formatted by section 4.
lsblk -dno SERIAL | grep . | sort -u > ~/afldb-disks-before.txt; cat ~/afldb-disks-before.txt
lsblk -o NAME,TRAN,MODEL,SERIAL,SIZE,FSTYPE,LABEL,MOUNTPOINTS
grep -v '^#' /etc/fstab
```

Connect the disk to a USB 3.0 port, without a hub. Wait ten seconds.

```bash
# READ-ONLY. 2. What is new. Exactly one line must appear.
lsblk -dno SERIAL,MODEL,SIZE,TRAN | grep -vFf ~/afldb-disks-before.txt
ls -l /dev/disk/by-id/ | grep usb-
```

Set `DISK` to the new disk's name in `/dev/disk/by-id/` (without `-part`). Never use `/dev/sdX`: those names can change.

```bash
DISK=/dev/disk/by-id/usb-REPLACE_ME
# READ-ONLY. 3. Model, serial number and exact size: compare them with the label and the box, and write them down.
lsblk -dno MODEL "$DISK"; lsblk -dno SERIAL "$DISK"; lsblk -bdno SIZE "$DISK"
# READ-ONLY. 4. What is on it. A new WD Elements has one NTFS partition with the maker's files.
lsblk -o NAME,SIZE,FSTYPE,LABEL,UUID,MOUNTPOINTS "$DISK"
sudo sgdisk --print "$DISK"; sudo wipefs --no-act "$DISK"
# READ-ONLY. 5. Health. If SMART is not available through this enclosure, note that and go on.
sudo smartctl -d sat -i -H -A "$DISK"
```

**STOP** if more than one disk is new, if the model, serial number or size differ from the box, if the size is implausible, or if there is any
partition you cannot explain. If the disk has been used before, look at its contents on another computer first.

Optional, several hours, does not change data: `sudo smartctl -d sat -t long "$DISK"`, later `sudo smartctl -d sat -l selftest "$DISK"`.

## 4. Partition and format (DESTRUCTIVE: erases the disk)

Paste this function first. It changes nothing. It refuses anything but a new, unmounted USB disk and asks you to type model,
serial number and size **from your paper**.

<!-- confirm_disk: tested by tests/archive-tool.test.ts -->
```bash
confirm_disk() {
  local model serial size typed
  case "$DISK" in *-part[0-9]*) echo "REFUSED: this is a partition"; return 1 ;; /dev/disk/by-id/usb-*) ;; *) echo "REFUSED: DISK is not a /dev/disk/by-id/usb- name"; return 1 ;; esac
  [ "$(lsblk -dno TYPE "$DISK")" = disk ] && [ "$(lsblk -dno TRAN "$DISK")" = usb ] || { echo "REFUSED: not a USB disk"; return 1; }
  model=$(lsblk -dno MODEL "$DISK" | xargs); serial=$(lsblk -dno SERIAL "$DISK" | xargs); size=$(lsblk -bdno SIZE "$DISK" | xargs)
  [ -n "$model" ] && [ -n "$serial" ] && [ -n "$size" ] || { echo "REFUSED: model, serial or size unknown"; return 1; }
  [ -s ~/afldb-disks-before.txt ] || { echo "REFUSED: ~/afldb-disks-before.txt is missing"; return 1; }
  if grep -qxF -- "$serial" ~/afldb-disks-before.txt; then echo "REFUSED: this disk was here before"; return 1; fi
  if lsblk -no MOUNTPOINTS "$DISK" | grep -q .; then echo "REFUSED: something on it is mounted"; return 1; fi
  printf 'ALL DATA ON THIS DISK WILL BE LOST: %s\nType model, serial number and size in bytes, separated by one space: ' "$DISK"
  read -r typed
  [ "$typed" = "$model $serial $size" ] || { echo "REFUSED: that is not this disk"; return 1; }
}
```

Each destructive command stands behind its own confirmation. Run them one at a time.

```bash
# DESTRUCTIVE 1. Remove the old partition table and signatures.
confirm_disk && sudo wipefs --all "$DISK"
# DESTRUCTIVE 2. One partition over the whole disk.
confirm_disk && sudo sgdisk --clear --new=1:0:0 --typecode=1:8300 --change-name=1:afldb-archive "$DISK" && sudo udevadm settle
# DESTRUCTIVE 3. ext4. The label is the same on both disks of a pair, because the mount goes by label.
confirm_disk && sudo mkfs.ext4 -L afldb-archive -m 1 -E lazy_itable_init=0,lazy_journal_init=0 "$DISK-part1"
```

```bash
# READ-ONLY. The new filesystem's UUID and the serial number as udev knows it: both go into the configuration.
sudo udevadm settle; lsblk -no UUID "$DISK-part1"; udevadm info --query=property --property=ID_SERIAL_SHORT --value "$DISK"
```

## 5. Install (changes the server; no disk is erased)

**Account, directories, program.** The mount point is root's and not writable, so nothing can fall onto the system disk while the disk is
away.

```bash
sudo useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin afldb-archive
sudo install -d -o root -g root -m 0555 /mnt/afldb-archive
sudo install -d -o root -g root -m 0755 /etc/afldb-archive /usr/local/lib/afldb-archive
sudo install -d -o afldb-archive -g afldb-archive -m 0755 /var/lib/afldb-archive /var/lib/afldb-archive/work
sudo install -o root -g root -m 0755 "$SRC/tools/maintenance/archive/afldb_archive.py" /usr/local/lib/afldb-archive/
sudo install -o root -g root -m 0644 "$SRC/tools/maintenance/archive/restore-checks.json" /etc/afldb-archive/
sudo install -o root -g root -m 0644 archive-public-key.asc /etc/afldb-archive/
sudo install -o root -g root -m 0644 "$SRC/tools/maintenance/archive/archive.conf.example" /etc/afldb-archive/archive.conf
sudoedit /etc/afldb-archive/archive.conf      # fingerprint, and UUID and serial of [disk:a]
```

**Mount.** Add exactly this line to `/etc/fstab` (`sudoedit /etc/fstab`; keep a copy first: `sudo cp -p /etc/fstab /etc/fstab.before-afldb-archive`).
**`nofail` is essential:** without it the server does not finish booting when the disk is unplugged.

```text
LABEL=afldb-archive /mnt/afldb-archive ext4 nofail,noatime,nodev,nosuid,noexec,errors=remount-ro,x-systemd.device-timeout=10s 0 2
```

```bash
sudo findmnt --verify                      # no error for /mnt/afldb-archive
sudo systemctl daemon-reload
sudo mount /mnt/afldb-archive && findmnt /mnt/afldb-archive
sudo install -d -o afldb-archive -g afldb-archive -m 0700 /mnt/afldb-archive/afldb-archive
```

**The `archive` command** for this and every later session. It gives the program the same account and the one capability it has as a
service (reading the pull directory, which is private to `arm`):

```bash
archive() {
  sudo systemd-run --quiet --pipe --wait --collect -p User=afldb-archive -p Group=afldb-archive -p PrivateTmp=yes \
    -p AmbientCapabilities=CAP_DAC_READ_SEARCH -p CapabilityBoundingSet=CAP_DAC_READ_SEARCH \
    /usr/bin/python3 -I /usr/local/lib/afldb-archive/afldb_archive.py --config /etc/afldb-archive/archive.conf "$@"
}
archive init-disk --disk a                 # checks the disk's identity, then writes its directories and marker
```

**Alarm.** The archive account gets its own copy of the sender and its own credential file.

```bash
sudo install -o root -g root -m 0755 "$SRC/docs/v2/evidence/cycle-20261224/dr2/kit/alarm-email.sh" /usr/local/lib/afldb-archive/
sudo install -o afldb-archive -g afldb-archive -m 0600 /dev/null /usr/local/lib/afldb-archive/alarm-smtp.env
sudoedit /usr/local/lib/afldb-archive/alarm-smtp.env      # the six KEY=VALUE lines described at the top of alarm-email.sh
```

**Units.** Installed, but the timers are not enabled yet.

```bash
sudo install -o root -g root -m 0644 "$SRC"/deploy/afldb-archive* /etc/systemd/system/
sudo systemctl daemon-reload
systemd-analyze verify /etc/systemd/system/afldb-archive@run.service /etc/systemd/system/afldb-archive-status.service
```

## 6. First backup and acceptance

```bash
archive run --dry-run                                   # which dumps it would copy; writes nothing
sudo systemctl start afldb-archive-status.service       # 1. a mail must ARRIVE: nothing has run yet
sudo systemctl start afldb-archive@run.service          # 2. the first copy
sudo systemctl start afldb-archive@verify.service       # 3. re-reads every dump
sudo systemctl start afldb-archive@restore-check.service # 4. restores the newest dump and queries it
journalctl -u 'afldb-archive*' --since today --no-pager
```

Then the **full restore rehearsal** in section 8 (with your private key), and the **absence test**:

```bash
sudo umount /mnt/afldb-archive
sudo systemctl start afldb-archive@run.service          # must FAIL with exit=11, and a mail must arrive
sudo find /mnt/afldb-archive -mindepth 1                # must print nothing: nothing was written to the system disk
sudo mount /mnt/afldb-archive && sudo systemctl start afldb-archive@run.service
```

Enable the schedule (04:10 nightly copy; Saturday 07:10 re-read; Wednesday 07:10 restore check; 08:15 and 20:15 status):

```bash
sudo systemctl enable --now afldb-archive-run.timer afldb-archive-verify.timer afldb-archive-restore-check.timer afldb-archive-status.timer
systemctl list-timers 'afldb-archive*'
```

**Do not rely on the disk until every line is true:**

- [ ] The tool and this runbook were independently reviewed, and the installed files equal the reviewed commit (`sha256sum`).
- [ ] The test alarm arrived.
- [ ] The first run, verify and restore check ended with `ok`; the numbers in the restore check are plausible.
- [ ] You decrypted a dump from the disk with a **stored copy** of the private key, restored it, and recorded the test (section 8).
- [ ] The absence test failed as described, wrote nothing below the mount point and sent a mail.
- [ ] After one attended reboot the disk is mounted, the timers are listed and the status is OK. After one reboot **without** the
      disk (declare the absence first) the server came up normally.
- [ ] Seven nights in a row are OK without help.
- [ ] With two disks: one swap in each direction is done, and the unplugged disk is stored elsewhere.

Until then, and afterwards too, the off-host pull continues unchanged. Remove the ISSUE-428 hold.

## 7. Swap the disks (monthly), remove one safely

The first time, prepare disk b with sections 3 to 5: unplug disk a first (steps 1 and 2 below), but **make the
`~/afldb-disks-before.txt` list while disk a is still connected**; add `[disk:b]` to the configuration; mount it, make its
`afldb-archive` directory, and use `init-disk --disk b`. Do not add a second line to `/etc/fstab`: both disks have the same label.

```bash
archive absence --until 2027-02-01T20:00 --next b --reason "monthly swap"    # Melbourne time, at most 14 days ahead
sudo umount /mnt/afldb-archive                         # 1. "target is busy": an operation is running; wait, never force
sudo udisksctl power-off -b "$(readlink -f /dev/disk/by-id/usb-THE_DISK_TO_REMOVE)"   # 2. then unplug it. NOT the /mnt/backup SSD
# connect the other disk, wait ten seconds
sudo mount /mnt/afldb-archive
sudo systemctl start afldb-archive@run.service && sudo systemctl start afldb-archive@verify.service
archive absence --clear
archive status
```

- **Never connect both disks at once** except by accident: a compromised or failing server could then reach both. Status alarms (16).
- If the wrong one of the two comes back, it still gets its backups, and status alarms until the other one is used (17).
- A disk not used for 45 days alarms (65).
- With one disk only, use the same steps without `--next`. **Outside a declared absence a missing disk is an alarm.**

## 8. Decryption test and restore from the disk (every three months, and at acceptance)

On the server, make one encrypted dump readable for the transfer:

```bash
sudo cat /mnt/afldb-archive/afldb-archive/latest-verified.json                 # "stored" is the file name
sudo install -o "$USER" -m 0600 /mnt/afldb-archive/afldb-archive/dumps/NAME.dump.gpg ~/
```

On the workstation, copy it with `scp`, then, with the private key imported from a **stored copy**:

```bash
gpg --output NAME.dump --decrypt NAME.dump.gpg
sha256sum NAME.dump
```

On the server, record it. The program compares the checksum with the receipt and refuses a wrong one:

```bash
archive decrypt-record --name NAME.dump --sha256 THE_CHECKSUM
rm ~/NAME.dump.gpg
```

For the full rehearsal, restore the decrypted file into a **new** database as in `docs/backup-restore.md` section 6, procedure A
steps 3 to 5, on a machine that is not production. The file holds password hashes and audit history: delete it afterwards.

If the server is gone, any Linux computer can mount the disk (`sudo mount -o ro`). The dumps need only `gpg`, the private key and
`pg_restore` 16; this tool is not needed.

## 9. When an alarm arrives

Read `journalctl -u 'afldb-archive*' -n 100` and `archive status`. The number in the mail is the exit code.

| Code | Meaning | Do |
|---|---|---|
| 1, 2 | unexpected error; configuration | read the message; 2 also follows a changed setting |
| 4 | the alarm could not be sent (seen only in the journal) | check the relay credential file |
| 10 | away as declared (not an alarm) | nothing |
| 11 | no disk mounted | connect and mount it, or declare the absence |
| 12 | not the configured disk, or its marker or ownership is wrong | identify the disk (section 3). Never edit the marker to make it fit |
| 13, 15 | read-only, or I/O errors | `dmesg`; section 10. A disk that reports errors is replaced, not repaired and trusted |
| 14 | too little space on the disk or in the workspace | find out why: the archive should need a few GB |
| 16, 17 | both disks connected; the other disk is due | unplug one; swap |
| 20, 21 | no dump, or no recent dump at the source | the off-host pull or production's backup has failed: that is the real problem |
| 22 | a source dump failed its checksum or cannot be read | treat as an incident: compare with production's checksum |
| 30 | an archived dump was damaged; it is in `quarantine/` | the next run copies it again if the source still has it; run `verify`; suspect the disk |
| 31 | something in the managed directory was not written by this tool | look at it and move it away by hand. Nothing was deleted |
| 32 | deletion is on hold | find out why so many dumps are due (or read the pull's `.retention-hold`), then `sudo rm /var/lib/afldb-archive/HOLD` |
| 40 | the public key is missing or is not the configured one | nothing was written; restore the key file from your copy |
| 50 | the restore check failed | **the newest backup may not be restorable.** Highest priority |
| 60 to 65 | last operation failed or was interrupted; something is too old | the message names it; start that operation by hand |
| 75 | another operation is running | wait |

To stop all deletion at any time: `sudo touch /var/lib/afldb-archive/HOLD`. Copies continue; status alarms until you remove it.
`quarantine/` is never emptied by the program.

The status check runs on this server. If the server is off, no mail comes at all: the existing weekly heartbeat's absence is the
only sign of that.

## 10. Replace or roll back

**A disk fails:** declare an absence, unmount and unplug it, and connect the other one. Prepare the new disk with sections 3 and 4 and give it a **new
name** (`[disk:c]`) in place of the old section. The next run copies every dump the source still has; older ones exist only on the
other disk. Destroy the old disk or keep it: it holds only ciphertext.

**A filesystem was damaged:** `sudo umount /mnt/afldb-archive`, then `sudo e2fsck -n "$DISK-part1"` (read-only). Repairing changes the disk: do it
only while another good copy exists, then run `verify`.

**Undo the installation.** The pull and its copies are not affected, and the disk keeps its contents.

```bash
sudo systemctl disable --now afldb-archive-run.timer afldb-archive-verify.timer afldb-archive-restore-check.timer afldb-archive-status.timer
sudo umount /mnt/afldb-archive                          # then remove the afldb-archive line: sudoedit /etc/fstab
sudo rm /etc/systemd/system/afldb-archive@.service /etc/systemd/system/afldb-archive-status.service \
  /etc/systemd/system/afldb-archive-run.timer /etc/systemd/system/afldb-archive-verify.timer \
  /etc/systemd/system/afldb-archive-restore-check.timer /etc/systemd/system/afldb-archive-status.timer
sudo systemctl daemon-reload
sudo rmdir /mnt/afldb-archive
# Keep /var/lib/afldb-archive (history) and /etc/afldb-archive, or remove them, the program directory and the account:
# sudo rm -r /var/lib/afldb-archive /etc/afldb-archive /usr/local/lib/afldb-archive; sudo userdel afldb-archive
```

## 11. What has not been tested

The tool was tested with synthetic and small databases on real but temporary filesystems (`docs/testing.md` section 12). **Not tested, because it
needs root or the disk:** the units' sandbox and capability, the `archive` function, the mount and `nofail`, `udisksctl`, unplugging
a real disk during a copy, SMART through the enclosure, and a boot with and without the disk. Section 6 covers all of them; if the
sandbox is too strict, the services fail and alarm, they do not write elsewhere.
