# Backup architecture with existing equipment only (ISSUE-351, ISSUE-352)

27 December 2026. Replaces the purchase advice of [the first assessment](../backup/ARCHITECTURE.md). No purchase, no subscription. **Design only: nothing is installed, and no risk is accepted by this document.** Facts: [INVENTORY.md](INVENTORY.md).

## 0. Recommendation

**Option F, four layers, AUD 0:**

1. **Unchanged:** production keeps 14 dumps; streamanator pulls each night at 03:10 and keeps 30 on its data SSD. **One condition:** from the night production's Phase 3 is installed, the nightly dump is published in another directory. The pull must be switched to it in the same owner session and checked the next morning, or the off-host copies stop ([D-R2-OPTIONS](../../overnight-20261222/351/D-R2-OPTIONS.md), F6 and section 7.1).
2. **Two archive copies on two other devices of streamanator:** the USB SSD and the array. Encrypted, 30 daily, 12 weekly, 12 monthly, 5 yearly, own account, checked weekly, one restore test a week.
3. **A copy on the owner's Windows workstation**, which fetches the encrypted files itself and keeps them by its own rule, with a decryption test each month. **This is the only copy that streamanator cannot change, so it is the layer that matters most.**
4. **Two changes that cost nothing and reduce the largest risk:** remove **and replace** the key that administers production, so that streamanator holds only the read-only pull and status keys; and keep the recovery key away from streamanator.

What it does not give: a place other than the owner's home (apart from production itself), and protection if the workstation is taken over. It does not meet Q1 to Q7 as written; the release gate needs the owner's decision in [OWNER-DECISION-PAPER.md](OWNER-DECISION-PAPER.md).

**If the owner does have a spare computer, it is still the better third layer**, and the only one that can meet Q1 to Q7 without a rule change. No record says so either way.

## 1. The largest risk today

`arm` on streamanator can become root there, and it holds a key that logs in to production with an account that can reach production's own backups ([D-R2-OPTIONS](../../overnight-20261222/351/D-R2-OPTIONS.md), F1 and F2). Therefore:

- **Today one compromise of streamanator can destroy the live database, production's 14 dumps and all 30 off-host copies.** More disks on streamanator do not change that.
- **With the workstation copy**, the data up to the last copy proved good survives. That is about 3 days of loss if the intruder only stops the copies, but **up to about 5 weeks if useless files keep arriving** and the decryption test is monthly ([FAILURES.md](FAILURES.md) section 1b).
- **With the administration key removed from streamanator and replaced**, an intruder there can still read production's dumps through the read-only pull key, but not change production. Then production itself is a surviving copy, and losing everything needs two separate events.
- The pull key is read-only (a forced command on production's side). It gives away the contents of the dumps, which streamanator holds anyway. It cannot delete.

No account, permission, encryption or flag on streamanator protects a connected copy from root there. None is claimed to.

## 2. The options

| | A: same device, improved | B: A + a plain copy on another device | C: archive on a separate device, own account, own checks | D: snapshots or protected files | E: a copy on the owner's workstation | **F: pull + C twice + E + key change** |
|---|---|---|---|---|---|---|
| Physical arrangement | pull and archive both on the data SSD | data SSD, and USB SSD or array | data SSD (pull); USB SSD or array (archive) | no snapshot facility exists; `chattr` flags only | internal disk of another computer | data SSD, USB SSD, array, workstation |
| Capacity (needs in 5 years: under 10 GB on each streamanator device, under 40 GB on the workstation) | ample | ample | ample; the USB SSD is sometimes full | ample | ample | ample |
| Recovery point | 24 h | 24 h | 24 h | 24 h | the last time the workstation was on; alarm after 3 days | 24 h; after a streamanator compromise back to the last copy proved good (monthly test) |
| Recovery time, database only | minutes to 1 h | same | same, plus decryption from the archive | same | plus decryption and copying, minutes | minutes to 1 h |
| Administrative separation | none | none | against ordinary accounts only | none | **yes, from streamanator**; same person | yes, from streamanator |
| Backup independence | none | another disk | another disk, for USB also another controller | none | another disk, computer and power supply | two machines at home, four devices, plus production |
| Credential isolation | none | none | the archive account has no login and no key | none | the workstation fetches; streamanator holds nothing that reaches it | same, plus no production administration key on streamanator |
| Accidental deletion | by `arm`: no | partly | yes, except by root | yes, except by root | yes | yes |
| Compromised accounts | no | no | an ordinary service account: yes. `arm` or root: **no** | no | `arm` and root on streamanator: **yes.** Workstation: no | same as E |
| Complexity | low | low | medium | medium, and it blocks retention | medium: a scheduled task, a key pair | medium |
| Maintenance | - | - | read an alarm; decryption test each quarter | - | keep the computer in use; decryption test each month | both |
| Automation | full | full | full | - | full while the computer is on | full while the computer is on |
| Typical failure | one SSD fails: everything here is gone | silent damage is copied | USB SSD full; device missing | forgotten flag | computer off for weeks | any one layer; the others continue |
| Left for the owner | read alarms | read alarms | read alarms, keep the key | - | keep the key in two places; do not reinstall Windows without moving the copy | the same, plus the key change once |
| Q1 to Q7 as written | no | no | no | no | no (fails Q7 and the host rules) | **no** |
| Verdict | not enough | better than today | good second layer | not available | **needed** | **recommended** |

## 3. The two devices for the archive

| | USB SSD | Array |
|---|---|---|
| Separate from the data SSD | disk and controller | disks; shares the mainboard controller |
| Survives failure of one disk | no | yes |
| After loss of the server | plug into any Linux computer | needs three of the four disks and a Linux computer |
| Free space | unreliable: 0 in early November | always ample |
| Who else can write there | the top directory belongs to root; no other service was seen writing there | several household services can write to the top of the array, and could delete a directory there |
| Health monitoring | none today | yes, when the monitoring works |

**They fail in different ways, so use both.** A dump is 30 MB; the second copy costs nothing. If the owner wants only one, take the USB SSD: it is on another controller, better shielded and portable; then its free space must be watched.

**Sharing rules**

- One directory each, `/mnt/backup/afldb-archive` and `/mnt/media/afldb-archive`, owned by `afldb-archive`, mode 0700, created by root. The tool never writes, reads or deletes outside it.
- **The device is identified, not assumed:** filesystem UUID, a real mount, a marker file, and a physical disk different from the source and the system disk. If any of these fails, nothing is written.
- On the array `arm` owns the top directory and could rename ours. The tool then refuses and alarms.
- Free-space floors and a size limit: [CAPACITY.md](CAPACITY.md) section 4. No quota, no remount, no change to `/etc/fstab`.
- **Household jobs:** they run at 02:00 and are finished by about 02:40; the archive runs at 04:10. They work in their own directories. That the nightly job ignores ours must be confirmed by reading its script with sudo before installation.
- One program and one configuration with a section for each device, each with its own receipts and limits. A failure of one device must not stop the other, and still alarms.

## 4. The workstation copy

Assessed honestly: it is not attached to streamanator, it is equipment the owner has, it is already part of every release, and nothing else available gives a copy out of streamanator's reach.

**For it**

- No route from streamanator to it is known; the owner confirms this before installation. Free space is ample.
- It pulls. New names only, never overwrites, never deletes because the server did.

**Against it**

- **The workstation is a trusted computer for the whole project. Its compromise is not covered by any connected copy.** Automated sessions already work on it.
- It is a daily computer: reinstalled, replaced, switched off. A copy older than 3 days must alarm.
- The copy job needs neither `gpg` nor PostgreSQL, so **it cannot tell a good encrypted file from a useless one.** Only the test below can.
- Where it stands relative to streamanator is not recorded.

**Rules, and what each one really adds**

| Rule | Adds | Does not add |
|---|---|---|
| Fetches by itself, with a key that can only read the export directory | streamanator cannot start, change or delete anything here | anything against a server that sends bad files |
| **One file per date; none dated before the newest accepted or in the future** (an attended first fetch or gap fill may take older ones) | a flood of files, or old dates, cannot replace the history | today's file may still be bad |
| At most three new files per day of absence; a changed file under a known name is an alarm, never replaced | limits and shows unusual behaviour | - |
| **Decryption test each month**, alarm after 35 days | the only proof that a file can be used | proof for the files that were not tested |
| **Nothing newer than the last passed test is deleted, and those files push nothing out. In each week and month a tested file is kept in preference to an untested one** | bad files cannot remove good ones | new data while bad files arrive |
| **Its own Windows account**, not an administrator, not used by automated sessions; the daily account may read the files but not change them or record a test | a session, a mistake or ransomware in the daily account cannot delete the history | anything against somebody with administrator rights there; nothing for the release gate |
| 90 daily, 52 weekly and 60 monthly files, by its own rule | five years of history | - |
| Warns by itself when the newest file is older than 3 days | **the only alarm that works when streamanator is completely dead** | an alarm while bad files keep arriving |

**The monthly test, by the owner:** decrypt the newest file (and now and then an older one) with a stored copy of the key, not on streamanator. **Compare its SHA-256 with the one production itself gives for that dump**, while production still keeps it (14 days): an altered dump, encrypted correctly, would pass a mere decryption. Restore it into a throwaway database, look at it, record the test, delete the plain file.
On a release day the dump whose checksum equals production's is proved good in the same way.

The program is being written and tested by stream backup-ws. Nothing is installed.

**Recovery key.** The archive is encrypted to a public key. The private key must not be on streamanator **and must not be only on the workstation**: two separate places chosen by the owner, not recorded here. **If both are lost, every encrypted copy is useless, the workstation's included.** While production or the 30 plain copies exist, nothing is lost by that. After a takeover of streamanator that also reaches production they are gone, and then the lost key means no backup at all. So the monthly test uses a stored copy, not one lying ready.

## 5. HomePi

Excluded by the owner in earlier decisions ("outside this project"), not accessed, and nothing about its disks, accounts or uses is recorded. From documents alone it can be neither a backup host nor assessed as one.
If the owner lifts the exclusion, one modest role fits without giving it any data or key: **noticing silence.** streamanator would report to it once a day, and it would warn when no report comes. The workstation can do the same, so it is optional and not part of this design.

## 6. An optional extra, also free

**One detached copy.** Once a month the owner copies the encrypted archive (about 2 GB) to any removable disk or stick they already own and keeps it unplugged, best in another building. No formatting: ordinary files on whatever filesystem it has. It is the only existing way to survive the workstation being taken over, and a fire together with a loss of production. It is manual, so it is not counted anywhere in this design.

## 7. Controls asked about

| Control | Use here |
|---|---|
| Dedicated service account | yes, `afldb-archive`, no login |
| Restricted SSH identities, pull only | exists for production; the same for the workstation |
| Protection against useless files | on the workstation only: one file per date, none dated back or ahead, monthly decryption test, nothing deleted that is newer than the last passed one |
| Separate creation and deletion | the pull, the archive and the workstation each delete only their own files; none can delete another's |
| Restricted permissions | yes, against ordinary accounts |
| Append-only flags, snapshots, quotas | not used or not available ([INVENTORY.md](INVENTORY.md) section 4) |
| Versioned generations, atomic completion, locking | yes, in the tool |
| Independent verification | weekly re-read; the workstation computes its own checksums |
| Mount identity | yes |
| Restricted retention | by count, only its own valid files, the newest verified copy is never deleted, a limit per run, a hold file |
| Encryption at rest, separate recovery key | yes |
| Overwrite and deletion protection | yes against mistakes; against root on streamanator only the workstation copy |

## 8. Installation, outline

The exact commands are in stream backup-tool's runbook. Order, attended, about 2 hours, no reboot, no formatting, no mount change:

1. **Read only:** the sudo commands of [INVENTORY.md](INVENTORY.md) section 3; confirm the USB SSD has over 50 GB free and the nightly script ignores the new directory.
2. Key pair on the workstation; two copies of the private key stored; the public key to the server.
3. Account, two directories, one configuration, units. First run, re-read, restore check, test alarm, on each device.
4. Wrong-device test: a configuration with the wrong UUID must refuse and write nothing.
5. The owner confirms that nothing on streamanator reaches the workstation. The separate Windows account, the task, the first fetch; the first decryption test with a stored key copy, restored in a throwaway database not on streamanator.
6. Enable the timers. Check that the household jobs and services are unchanged the next morning.
7. Separately, after listing what uses it: remove production's administration key from streamanator and replace it. Deleting one copy is not enough.
8. When production's Phase 3 is installed: switch the pull's source in the same session; check the next morning that a new dump arrived.

**Acceptance:** seven nights without help on all layers, one restore from each device and one from the workstation, one alarm received for each kind of failure.
**Rollback:** disable the timers, remove account, units and the two directories. The 03:10 pull is never touched.
**After a dead data SSD:** restore from the USB SSD or the array. **After a dead server:** production is running; plug the USB SSD into any Linux computer, or use the workstation's copy. Set up the pull on the replacement by `docs/backup-restore.md`.
