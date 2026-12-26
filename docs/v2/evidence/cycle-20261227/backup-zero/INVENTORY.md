# Existing storage on streamanator (ISSUE-352)

Read on 27 December 2026, 08:23 to 08:35 AEDT, as `arm`, read-only, no sudo. Sizes in decimal units (1 GB = 10^9 bytes). No serial number is recorded here. Contents of the household storage were not looked at.

## 1. Topology by physical device

One machine, one power supply, one room. **Four storage units exist that are physically separate from each other** (the array counts as one), plus one unmounted USB disk of unknown use.

| # | Physical device | Connected through | Filesystem, mount | Total | Free now | Lowest free in 95 days | Used by |
|---|---|---|---|---|---|---|---|
| 1 | System SSD, 256 GB SATA (Samsung) | chipset SAS/SATA unit (C602 SCU) | LVM, ext4, `/` | 248 GB | 54 GB | **0.23 GB** (30 Oct) | operating system and services |
| 2 | **Data SSD, 1 TB SATA** (BIWIN M100) | chipset SATA controller | ext4, `/mnt/ssd` | 1,007 GB | 421 GB | 191 GB | **AFLDB: DEV workspaces and today's off-host copies**; download areas |
| 3 | **Array: four 8 TB disks** (Seagate IronWolf), software RAID 5 | three on the SCU, one on the SATA controller | XFS, `/mnt/media` | 24,002 GB | 6,731 GB | 4,359 GB | household media |
| 4 | **USB SSD, 1 TB** (SanDisk Portable) | separate USB 3.0 card, running at USB 2.0 speed | ext4, `/mnt/backup` | 983 GB | 260 GB | **0 GB** (25 Oct; 1 to 5 Nov) | household backups; one AFLDB dump of 4 Dec |
| 5 | USB enclosure with a 512 GB NVMe disk | same USB card | NTFS, **not mounted**, connected 27 Dec 07:24 | 512 GB | unknown | unknown | **unknown. Never to be formatted, and not used in this design** |

What is really separate:

| | Own disk | Own controller | Own power | Own machine |
|---|---|---|---|---|
| Data SSD against array | yes | no: both on the mainboard chipset, partly the same controller | no | no |
| Data SSD against USB SSD | yes | **yes** | no: powered from the server | no |
| Array against USB SSD | yes | **yes** | no | no |
| Anything on streamanator against production | yes | yes | yes | yes, and another place |
| Anything on streamanator against the owner's workstation | yes | yes | not known | **yes** |

- **The array is one failure domain.** It survives the loss of one of its four disks, not of two, and one deletion or one filesystem fault affects all of it. RAID is not a backup.
- State: 4 of 4 disks active, clean, 0 mismatches; monthly check, last started 6 Dec, next 3 Jan.
- Two directories or partitions on one device never count as two copies here.

## 2. Free space over time

- **`/mnt/backup` is the unreliable one.** It touched zero on 25 October and was completely full without a break from 1 to 5 November, then cleaned. Since then: 603 GB free on 6 Nov, 432 GB on 27 Nov, 359 GB on 23 Dec, **260 GB on 27 Dec**. Estimate: full in about 10 to 12 nights, even without a new DEV release, because each night a larger generation replaces an older, smaller one.
  **The main known cause is AFLDB's own: old DEV releases.** 21 are kept, about 18 GiB, and they are part of what is copied in full every night. From 23 to 27 December they explain 5.5 of the 7.4 GiB by which one night's copy grew. Every DEV deployment adds about 0.8 GiB to each of the 14 generations. **The first remedy is to remove old DEV releases** (an owner-approved step; retention is manual by `docs/deployment.md`), not to delete household backups. It frees the system SSD at once and the USB SSD over the next 14 nights. When this disk is full, the household backups fail too.
- **The system SSD was nearly full as well:** 0.23 GB free on 30 October, and under 40 GB from 28 October to 5 November. The archive tool keeps its small state there.
- `/mnt/media` moves slowly and is 72 % full. `/mnt/ssd` swings by up to 300 GB with DEV and test work.

## 3. Disk health

SMART values come from the monitoring already installed on the server, last sample 27 Dec 07:32.

| Device | Health | Power-on hours | Worn or failing sectors | Note |
|---|---|---|---|---|
| System SSD | passed | 43,813 (5 years) | 0 | wear indicator 80 of 100 |
| Data SSD | passed | 11,273 | 0 | |
| Array disks | all passed | 10,849 (three), 6,502 (one) | 0 | one disk has 5,670 transfer errors on its cable link, unchanged for 95 days: an old event, not a current fault |
| **USB SSD** | **never monitored** | - | - | not covered by the monitoring |
| NVMe enclosure | not read | - | - | |

**Disk-health monitoring needs an owner fix (private note).** `smartd` is running, but its reports could not be read without sudo. AFLDB's own alarms use e-mail from its scripts and are not affected.

**Needs sudo.** Read-only commands for the owner; the filter removes serial numbers:

```bash
for d in /dev/sd[a-g]; do echo "== $d"; sudo smartctl -H -A -l error -l selftest "$d" | grep -viE 'serial|wwn'; done
sudo smartctl -d sat -H -A /dev/sdg | grep -viE 'serial|wwn'      # USB SSD, if the line above says "unknown bridge"
sudo vgs; sudo mdadm --detail /dev/md127 | grep -viE 'uuid|name'
sudo cat /usr/local/bin/backup.sh                                  # its rules, and that it ignores the new directory
sudo du -xsh /mnt/backup/nightly /mnt/backup/bootstrap             # what is filling the USB SSD
```

## 4. Snapshots, quotas, protected files

| Facility | Finding |
|---|---|
| Snapshots | **none available.** ext4 and XFS have none; there is no ZFS or btrfs filesystem. LVM exists only on the system SSD, and its one volume takes the whole space |
| Reflink copies | XFS on the array supports them. They share the same blocks on the same array: they protect against one mistake, not against a fault |
| Quotas | the array is mounted `noquota`; ext4 quota tools are not installed. Enabling either means a remount and a change to a household filesystem: **not proposed.** The archive tool limits itself instead |
| Append-only or undeletable flag (`chattr`) | works on ext4 and XFS, only root can set it, and root can clear it. It also blocks the tool's own retention. Not proposed |

## 5. Existing backup jobs

| Job | Covers | Goes to | Keeps | Checked | Restore tested | Alarm |
|---|---|---|---|---|---|---|
| Production dump, 02:20 | whole AFLDB database | production's own disk | 14 | archive list, checksum | **weekly on production** (last read result 2 Dec: 9 of 9) | yes |
| **Off-host pull, 03:10** | those dumps | data SSD | 30 newest files, about 26 days | checksum and archive list, every night | last on 23 Nov, by hand | yes, within about a day |
| Household nightly, 02:00 | **not** the AFLDB copies | USB SSD | 14 present, that of 22 Dec incomplete; rule not readable | not known | not known | not known |
| Household minimal, 02:00 | not the AFLDB copies | USB SSD | 10, deletes only its own directories | no | not known | not known |

Neither household job copies or deletes a new directory at `/mnt/backup/afldb-archive` as far as can be read: each works below its own directory. For the nightly job this must be confirmed with the `sudo cat` above before installation.

## 6. Where an AFLDB production backup exists today

| Copy | Physical device | Machine | Count |
|---|---|---|---|
| live database and its dumps | production's disk | production | 14 dumps |
| off-host copies | data SSD (2) | streamanator | 30 files |
| one dump of 4 December | USB SSD (4) | streamanator | 1, not renewed |
| array (3) | - | - | **none** |
| old single dumps, in no backup job | system SSD (1), data SSD (2) | streamanator | at least one of 28 Sept on (1); (2) not counted |
| old single dumps in work folders, first recorded on 22 Nov (OWNER-PACKET F-11) | internal disk | workstation | at least 27, dated 2 to 18 Nov |

So a second device on streamanator holds only one old dump, and **no current copy exists on a machine that neither production nor streamanator can reach.** The newest one counted there is of 18 November; the recovery material of ISSUE-350 was left out.

**The old single dumps are not encrypted as files and follow no retention rule.** They hold accounts like every dump. What may go is for the owner to decide; nothing was opened, moved or deleted.
