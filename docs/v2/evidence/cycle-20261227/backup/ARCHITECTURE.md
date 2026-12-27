# AFLDB backups on streamanator with an external disk: assessment, options, recommendation (ISSUE-351, ISSUE-352)

> **Superseded for purchases by [backup-zero](../backup-zero/ARCHITECTURE.md) (27 December 2026): the owner decided to buy nothing and to use existing equipment.** The assessment of requirements and facts below stays valid as a record.

27 December 2026, cycle c1227, stream backup-arch. **Documents only.** Nothing was installed, mounted, bought or changed; production was
not contacted. No owner decision is recorded here beyond the owner's own statement of direction (27 Dec, section 1): the existing home
server plus "a new dedicated external USB HDD", no further VPS "if a suitable self-hosted solution is achievable", and "This is NOT
acceptance of the previously identified account compromise risk."

Companions: [REQUIREMENTS.md](REQUIREMENTS.md) (every requirement, quoted), [DRIVE.md](DRIVE.md) (capacity and purchase),
[maintenance plan](../428/COORDINATED-PLAN.md). The tool itself is stream backup-tool's work (`tools/maintenance/archive/`).

## 0. Answer

1. **For recovery (ISSUE-352) one external disk is worth buying: 1 TB, about AUD 139.** It adds a year of history and a second physical copy, automatically. By itself it does
   **not** survive someone with root on streamanator.
2. **For that, add one copy that streamanator cannot change.** In this order:
   - **F1, a computer the owner already owns** (a spare PC or laptop with Ubuntu; not HomePi, which is excluded), pulling from production itself. AUD 0 for the machine. It comes first because it is also the only self-hosted option that can meet the release gate as written, after qualification. **Its qualified pull keeps only 30 files; the longer history it needs against an unnoticed compromise is a separate job that is not built** (section 2).
   - **E, an immutable bucket**, if there is no such computer: AUD 0.06 to 0.33 a month before GST. It is automatic, needs no swaps, and also survives fire and theft. It needs a provider account, and its upload step is not built yet.
   - **D, a second external disk with one always unplugged**, if the owner wants neither: another AUD 139 and a monthly swap. It is the cheapest option that needs no provider account and no additional computer. **It is only safe against an unnoticed compromise if each disk is checked on another computer at every swap** (section 2).
3. **For the release gate (ISSUE-351, G0) no disk on streamanator is enough, whatever the number of disks.** Q1 to Q4 as written exclude
   streamanator itself, and its pull account fails Q5. D-R2, OD-1 and G0 therefore stay open. F1 can meet the gate once qualified (point 4); otherwise the choices are the
   VPS already assessed (about AUD 8.48 a month with GST for the preferred plan) or a changed acceptance contract (section 5).
4. **Whether a spare computer exists is not in any record. It is the first question for the owner**, because F1 can settle both problems. The computer alone settles neither. For the gate it still needs the owner's steps on production
   (Phases 3 and 4, M's own pull key), a second reader, one good 03:10 night, the reviewed pin, and to be on every night ([REQUIREMENTS.md](REQUIREMENTS.md)).
5. Buying the disk does not start or shorten the release.

## 1. streamanator today (read-only, as `arm`, 27 Dec 2026 07:32-07:40 AEDT)

| Topic | Finding |
|---|---|
| Host | HP Z420 workstation, Ubuntu 24.04.5, kernel 6.8.0-163; last boot 26 Dec 03:01 (unattended reboot); no reboot pending; no UPS service or USB UPS seen |
| System disk | 256 GB SATA SSD, LVM, ext4 `/`: 232 G, 77 % used, 51 G free |
| DEV and backup disk | 1 TB SATA SSD, ext4 `/mnt/ssd`: 938 G, 446 G free at 07:32 (it varies with test work). **DEV workspaces and the off-host copies share this one disk** |
| Household array | four 8 TB disks, RAID 5, XFS `/mnt/media`: healthy (4 of 4), 6.2 T free. Metadata only |
| USB SSD 1 | 1 TB SanDisk portable SSD, ext4, permanently mounted at `/mnt/backup`: 627 G used, 243 G free. Household backups, plus one AFLDB dump of 4 Dec |
| USB SSD 2 | 512 GB NVMe in a USB enclosure, NTFS, not mounted, (re)connected 27 Dec 07:24. Contents not looked at |
| USB controllers | one USB 3.0 controller (TI TUSB73x0, 5 Gb/s) with 4 ports, 2 in use; two USB 2.0 chipset controllers. Which sockets on the case are free cannot be seen from software |
| USB speed | the SanDisk SSD is on the USB 3.0 controller but runs at 480 Mb/s (USB 2.0). Likely its cable or socket, not proven |
| Mounts | `/etc/fstab`, by UUID. `/mnt/backup` has no `nofail`: see finding 3 |
| Tools installed | `gpg` 2.4.4, `cryptsetup`, `smartctl` 7.4 (smartd active), `mkfs.ext4`, `mkfs.xfs`, `rsync`, `rclone`, PostgreSQL 16.16. Not installed: `age`, `restic`, `borg` |

### Backup jobs

| Job | When | Covers AFLDB? | Retention | Last result |
|---|---|---|---|---|
| Off-host pull (cron of `arm`) | 03:10 daily | **yes: production's dumps** to `/mnt/ssd/afldb-offhost-prod` (0700) | 30 newest verified | 33 runs ended rc=0, none failed; last 27 Dec, 9 s |
| `backup-nightly` (household, root) | 02:00, took 38 min | no: does not cover the off-host copies | 14 runs present | success |
| `backup_min` (household, root) | 02:00-02:05, took 7 min | no | last 10 | success |
| DEV database | none scheduled | manual dumps only, last 26 Sep | - | - |

- **Sizes:** 30 production dumps, 918 MB; newest 30,049,308 B. Growth is in [DRIVE.md](DRIVE.md).
- **Verification:** each pulled dump is checked against its SHA-256 sidecar and by `pg_restore --list`; each copy is re-hashed after every run.
- **Restore testing:** production restores its own dump weekly (`afldb-backup-verify`; result last recorded 2 Dec, and the extra dump each such run makes is present for 9, 16 and 23 Dec). **No scheduled job restores the copies on
  streamanator**; the last such restore was attended, on 23 Nov.
- **Alerts:** hourly checks (settle and missed pull at :17, disk at :47) mail through `arm`'s alarm script. There is no second route.
- **Identities:** all AFLDB jobs run as `arm`. Only `root`, `arm` and `postgres` have login shells. There is no backup account.
- **Credentials, by category:** SSH keys and the alarm-mail credential, held by `arm` (already listed in `../../overnight-20261222/351/D-R2-OPTIONS.md`, F2).
- **Dependencies:** the pull does not use the DEV application or its database, only `pg_restore` from the installed package.
- **Production and DEV:** production cannot write to or delete these copies (streamanator pulls, through a read-only forced command). In the
  other direction there is no separation: `arm` holds a key that logs in to production.
- **Not readable without sudo:** the household `backup-nightly` script (so whether it checks its mount is unknown), SMART values, free LVM extents, other users' crontabs.

### Findings

1. **`arm` is root on this host in effect** (groups sudo, docker, lxd), and every AFLDB job and automated session uses it. So one stolen `arm` login
   reaches production and every copy held on streamanator.
2. The off-host copies are on one SSD, shared with heavy DEV work, and no other job copies them.
3. **`/mnt/backup` is mounted without `nofail`.** If that USB disk is missing at boot, systemd fails `local-fs.target` and the host is expected to stop in emergency mode
   (documented systemd behaviour; not tried here). The host reboots itself at 03:00. **During any disk swap, do not unplug the SanDisk.** The new disk must
   use `nofail`. Changing the existing entry is an owner host change, not made here.
4. The existing SanDisk could hold the whole archive today (under 10 GB needed, 243 GB free), but it is shared with root-run household jobs and always connected. It is acceptable as
   an interim place, not as the dedicated disk.

## 2. What each option protects against

"Root" below means someone with root, or `arm`, on streamanator. Separate Unix users, permissions, encryption and separate mounts are **not** counted
as protection against that. The tool's own account limits mistakes and a compromise of an ordinary process only.

| Protection | Today | A: one disk, always connected | B: mounted only for the job | C: one disk, unplugged between runs | D: two disks, one always unplugged | E: A + immutable bucket | F1: A + a second owned machine |
|---|---|---|---|---|---|---|---|
| Different physical storage | no (one SSD off production) | yes | yes | yes | yes | yes | yes |
| Different physical location from production | yes | yes | yes | yes | yes | yes | yes |
| Different location from streamanator | no | no | no | only if stored elsewhere | only if the spare is stored elsewhere | yes | no, if in the same house |
| Different operating-system account | no (`arm`) | yes (`afldb-archive`) | yes | yes | yes | yes | yes |
| Different administrative authority | no | no | no | partly: a person must plug it in | partly: same | yes: provider account held by the owner | yes, if set up by Q3 and Q4 |
| Accidental deletion | partly (30 files, about 26 days) | yes, for one mistake by one account | yes, same | yes | yes | yes | yes |
| Ransomware on streamanator | no | no | no: root can mount it | partly: safe while unplugged; exposed at every run | yes, **until the next swap** | **yes**, for objects already locked, until the lock ends | **yes**, for M's copies; bad new dumps can push them out in as few as 10 nights until the history job exists |
| Compromised production account | yes: it cannot delete copies. It could send bad new dumps, which can push out all 30 files in as few as 10 nights | yes, with a year of history | yes | yes | yes | yes | yes |
| Compromised DEV account (`arm`) | no | no | no | partly, as ransomware | yes, **until the next swap** | **yes**, same | **yes**, same |
| streamanator root compromise | no | no | no | partly, as ransomware | yes, **until the next swap** | **yes**, same | **yes**, same |
| Failure of one disk | partly: production still has 14 days | yes | yes | yes | yes | yes | yes |
| Failure of the server | no: production's own copies only | yes: the disk can be read elsewhere | yes | yes | yes | yes | yes |
| Theft, fire, electrical damage at home | no | no | no | only if stored elsewhere | only if the spare is stored elsewhere | yes | no, if in the same house |

**Limits of D.** The unplugged disk is as old as the last swap. If root on streamanator was taken and nobody noticed, the next swap hands the intruder the only good disk. A check run on
streamanator is no defence: the intruder can make it say PASS. So D protects only if the compromise is noticed before the next swap, or if the check runs elsewhere:

- **Check on another computer.** Unplug the disk in use and check **that disk** on the workstation **before** the stored one is connected. If it fails, the stored disk is never exposed. If it passes, the unplugged disk has just been proved good. Checking only the returning disk is not enough: it says
  nothing about the server it is about to be connected to. The two disks must never be connected together.
- **What it needs.** Windows does not read ext4, so the workstation must be started from an Ubuntu live USB stick (have the BitLocker recovery key at hand; do not open the internal disks) and the disk mounted read-only. The hashes must come from a list the owner keeps off the server,
  because receipts on the disk can be rewritten with the files. Files added since the last swap are not on that list: decrypt them on the workstation and compare the newest with production's own checksum. About half an hour a month.
- **Result.** By this reasoning it closes the gap for the data already proved good; damaged new files are found within one swap. It is **not tested**, it relies on a monthly habit, and it brings a disk from a possibly hostile server to the most trusted computer.

**Limits of E and F1.** In both, a compromised streamanator cannot alter copies already taken, but both can receive bad new ones. E: locked objects cannot be changed, but a compromised server can upload bad new ones, so the lock (35 days for daily, 400 days for monthly copies) must outlast the time to notice, and a regular decryption test is needed. F1: M fetches from
production itself, so streamanator is not in its path. But `arm` can log in to production, so bad new dumps could reach M too. The pull accepts up to 3 new dumps a run and keeps 30 files, so an intruder on production can push out every good copy on M in **as few as 10 nights**.

- **The qualified pull must stay as it is.** QUALIFY-OFFHOST prescribes the reviewed wrapper, which fixes 30 files, and a retention hold makes every run end with an error.
- **A longer history is therefore a separate job on M,** under another account, which copies already-pulled files into a 30/12/12 history. It is not part of the qualified pull and is **not built or qualified at this revision**.
  The archive tool as written refuses a disk that also holds its source, so with it M needs a second disk (internal or external).
- **Until that job exists, F1 covers an unnoticed compromise for as few as 10 nights.** It also needs a regular restore test.

Home damage alone does not lose data while production exists; the table shows copies lost.

**The workstation matters too.** It holds keys to streamanator and to production, so its compromise reaches both. Only an unplugged disk (C, D) or an immutable bucket (E) survives that as well; F1 does not, because M is administered from the workstation.

## 3. The options compared

Prices: [DRIVE.md](DRIVE.md), read 27 Dec 2026. Every option keeps today's 03:10 pull unchanged.

| | A | B | C | D | E (A + bucket) | F1 (A + second machine) |
|---|---|---|---|---|---|---|
| Upfront cost | AUD 139 | AUD 139 | AUD 139 | AUD 278 | AUD 139 | AUD 139 (the machine: 0); one more disk if M has no second one for the history |
| Ongoing cost | none | none | none | none | AUD 0.06 to 0.33 a month before GST: about AUD 159 in all over five years at most | electricity |
| Automation | full | full | copy only while connected | full on the connected disk | full | full |
| Manual work | none | none | plug and unplug every run | one swap a month, with the check on another computer | none after setup | build once, keep patched |
| Freshness | daily | daily | as often as it is plugged in | daily connected; spare about a month old if swapped on time (the alarm comes at 45 days) | daily | daily |
| Recovery time (restore step seconds to minutes; host loss dominated by rebuilding) | same | same | + fetching the disk | same; + fetching the spare | + download and decryption, minutes | same |
| Recovery point | 24 h | 24 h | since last connection | 24 h; after a server compromise about a month, up to 45 days before an alarm | 24 h, also after a compromise | 24 h, also after a compromise |
| Administrative independence | none | none | weak | a person holds the spare | strong | strong |
| Credential isolation | none against root | none against root | physical | physical | bucket key can only add | separate keys, never on streamanator |
| Failure modes | everything on one host | mount fault; false sense of safety | forgotten disk = no backup | forgotten swap (tool alarms on an unseen disk) | lost decryption key; provider account closed | machine off at 03:10 |
| Complexity | low | medium | low, but relies on habit | low to medium | medium: account, key, lock settings | medium: a second Linux host |
| Protection from deletion | mistakes only | mistakes only | good while unplugged | good until the next swap | **strongest** | **good** |
| G0 and Q1-Q7 as written | **fails** Q1, Q2, Q4, Q5 (so Q6, Q7) | fails, same | fails, same | fails, same | fails, same; the bucket is no machine | **can pass all seven** |
| Smallest extra for the gate | F1, a contract change, or a VPS | same | same | same | contract change CC-1 (section 5) | none for the gate beyond the qualification itself; the longer history is a separate job, not built |

- **B adds nothing over A against an attacker**, because root can mount the disk. Its value (a disk that is not mounted cannot be written by mistake) is mostly provided by the tool's own checks. Not recommended.
- **One disk (C) forces a choice** between daily copies and being unplugged. D removes that choice for another AUD 139.
- **E and F1 beat D** on survival of an unnoticed compromise (F1 only once the separate history job of section 2 exists) and on monthly work. E costs less; F1 costs less unless M needs a disk bought for its history, and then about the same as D. D's only advantages are that it needs neither a provider account nor an additional computer, and that the backup tool already supports it.
- **For this protection alone E is the stronger of the two.** F1 is first only because it can also meet the gate.
- **Neither is finished.** For E the archive tool has no upload step; it would need a small reviewed addition and an add-only key. For F1 the history job is missing, and the endpoint runbooks and scripts written for a VPS (`../../cycle-20261224/dr2/`) are the starting point; they have not been tried on a home machine.

### Option F: equipment the owner already owns

| | Idea | Verdict |
|---|---|---|
| **F1** | A spare PC or laptop as the endpoint M: Ubuntu 24.04, its own keys, its own pull from production at 03:10, following QUALIFY-OFFHOST unchanged | **The only self-hosted way to meet Q1-Q7 as written.** Q4 needs M's own firewall to admit the workstation only. Shares the house with streamanator, which Q1-Q7 allow. Cannot be judged until the owner names a machine |
| F2 | A Linux virtual machine on the owner's Windows workstation as M (a hypervisor is present there) | By the wording it might pass. **Not recommended:** the workstation is where every gate call is made and where automated sessions with streamanator's key run, so the independence Q3 and Q4 exist for would be thin (the 23 Dec assessment rejected the workstation for that reason). It must also be on at 03:10. Not built or tried |
| F3 | The workstation (BitLocker reported on for both internal drives) also fetches the encrypted copies from streamanator and never deletes | Useful and free: survives loss of streamanator. Not a gate endpoint, and does not survive a compromise of the workstation. Optional later addition |
| F4 | Production pushes to append-only storage | Needs a production change and a credential there. Not authorised, and nothing it gives is missing from E. Not pursued |
| F5 | The SanDisk or the 512 GB NVMe enclosure as one of the two disks | Capacity is ample. Only if the owner can empty and dedicate one; it would save AUD 139 |

## 4. Option E: what an immutable bucket costs

Archive size 1.44 GB now, 8.64 GB in the five-year plan. AUD at the RBA rate of 23 Dec 2026 recorded by the cycle of 24 Dec (1 USD = AUD 1.5415), before GST.

| Service | Price | Cost at 1.44 / 8.64 GB | Can the account holder delete early? | Australia |
|---|---|---|---|---|
| **AWS S3, Object Lock, compliance mode** | US$0.025 per GB-month, Sydney (third-party listing, read 23 Dec; confirm in AWS's calculator) | AUD 0.06 / 0.33 a month | No: "can't be overwritten or deleted by any user, including the root user", except by deleting the AWS account ([AWS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)) | Sydney, Melbourne |
| Backblaze B2, Object Lock, compliance mode | US$6.95 per TB-month, first 10 GB free ([pricing](https://www.backblaze.com/cloud-storage/pricing)) | nil / nil | No: the lock "cannot be removed by any user"; closing the account removes the data ([docs](https://www.backblaze.com/docs/cloud-storage-object-lock)) | none (23 Dec assessment) |
| Wasabi, compliance mode | US$7.99 per TB-month, 1 TB minimum (read 23 Dec) | AUD 12.32 / 12.32 a month | No user can ([docs](https://docs.wasabi.com/docs/object-locking)) | Sydney; lock support there not confirmed |
| Cloudflare R2, bucket locks | US$0.0185 per GB-month for new customers from 1 Jan 2027 (US$0.015 before), 10 GB free ([pricing](https://developers.cloudflare.com/r2/pricing/)) | nil / nil | **Yes:** anyone who may edit the bucket's configuration can remove the rule; no compliance mode is described ([docs](https://developers.cloudflare.com/r2/buckets/bucket-locks/)) | not checked |

**If E is chosen:** S3 in Sydney or Melbourne, dumps encrypted before upload, and a writer key that can only add objects. The dumps contain e-mail addresses and password hashes, so an
offshore bucket is also a privacy decision. It needs a new provider account, which only the owner can open.

The owner prefers no further monthly hosting charge. This one is cents, but it is a charge and a third party, so it is the owner's choice (BA-3).

## 5. If the gate is to be met without a second machine: exact contract changes

Neither is recommended over F1, neither is implemented, and neither may be read as accepted. Each needs the owner's written decision, reviewed changes to the pinned verifier, and Astra's review. Stream 351
prepares any verifier code.

**CC-1, provider-immutable receipt (needs option E).** Proposed text:

> For release G0 only, the off-host receipt may come from an object store instead of a machine M, when all of the following hold for sitting day D. (a) The bucket enforces Object Lock in compliance mode for at least 35
> days. Its account was created on the owner's workstation, uses MFA, and none of its credentials except one add-only key was ever on streamanator or production. (b) The provider's own record, read from the workstation with
> a read-only key, shows the object version created between D 03:10 and D 04:30 Melbourne time and locked until at least D + 35 days. (c) The workstation downloads that version, decrypts it if needed, and its sha256 equals production's G0a sha256
> for D. The verdict prints `endpoint=object-lock`, never `qualification=pinned`. Q1-Q7 are unchanged for every machine endpoint, and R6 gates may not use this class.

- **Keeps:** the bytes are compared with production's own hash. By this design's reasoning (not reviewed), a compromised streamanator can only withhold the copy or send wrong bytes, and both stop the gate; it cannot delete a locked copy.
- **Loses:** Q1-Q7's evidence as a whole: no root-owned schedule record, no pull receipt, no root re-hash on an independent machine. Trust moves to the provider and to the workstation, which then both fetches and judges.

**CC-2, streamanator accepted for one release.** This is option 3A of `../../overnight-20261222/351/D-R2-OPTIONS.md` section 5.3, unchanged, with its decision text in section 8.
- **Not free:** it first requires removing `arm` from sudo, docker, lxd and adm, and a detached offline copy of the sitting day's dump. It covers exactly two gate uses and expires by 31 January 2027.
- **Loses:** independence itself. The release operator's own account produces the receipt, and one compromise can forge the receipt and destroy the copies. The owner has said on 27 Dec that this risk is not accepted. A new external disk does not change the
  assessment.

## 6. Encryption

- **Recommendation: encrypt each file to a public key with the already installed `gpg`, before it reaches the disk.** The server then holds only the public key. Nightly runs need no secret, and a lost, stolen or resold disk reveals nothing. `age` would be simpler but is not installed.
- **The private key** is made on the owner's workstation, never copied to streamanator, and kept in two places that do not share a fate (for example a password manager and a printed or USB copy stored away from the house). **If every copy is lost, the encrypted archive is
  unreadable**; the 30 plain copies on `/mnt/ssd` and production's own 14 are not affected.
- **Consequence:** the server can prove that the file on disk is intact, but not that it decrypts. So the weekly restore check runs on the plain dump before encryption, and an attended decryption test (quarterly is enough) closes the gap.
- **LUKS is not recommended as the main protection.** For unattended use its key would have to be on the server, which defeats the purpose for a stolen server. It may be added, but is not needed.
- Encryption protects confidentiality only. It does not stop root from deleting or overwriting files. The plain copies on `/mnt/ssd` stay readable to root, as today.

## 7. Design agreed with stream backup-tool

| Item | Decision |
|---|---|
| Relation to today's jobs | an additional archive tier; the pull, its scripts (hash-pinned) and its schedule do not change |
| Account | `afldb-archive`, no login, reads the source through one read-only capability, writes only below its own directory on the disk and its state directory. Group or ACL access cannot last: the nightly pull resets the source directory to 0700 |
| Finding the right disk | filesystem UUID, a marker file, a real mount, not the root or DEV disk |
| Retention | 30 daily, 12 weekly, 12 monthly by Melbourne calendar: 44 to 48 files, because one file can fill several places |
| Disk missing | normal only inside a declared period; otherwise an alarm |
| Rotation | each disk is known by name; an alarm when one has not been seen for 45 days |
| Limit | root on streamanator defeats all of this for a connected disk |

## 8. Owner decisions

| # | Question | Options | Recommendation | If deferred |
|---|---|---|---|---|
| BA-1 | Do you own a spare PC or laptop (not HomePi) that could run Ubuntu permanently for AFLDB? | yes, which; or no | answer first: it can settle the release endpoint, after qualification (section 0, point 4), and the safe copy, once the separate history job is built | OD-1 stays open and no release date can be set |
| BA-2 | If not: how is G0 to be met? | VPS (about AUD 8.48 a month with GST); CC-1; CC-2 with its preconditions | the VPS meets the gate as written; CC-1 is the cheaper alternative but changes the contract | same |
| BA-3 | Which copy is to survive a compromise of streamanator? | F1; E (cents a month, provider account); D (second disk, monthly swap and check); none | **F1 if BA-1 is yes, with its history job (not built); otherwise E (upload step not built). D only if you want neither.** Buy one disk now in every case | today's protection continues: no copy survives it |
| BA-4 | Only with D: where is the unplugged disk kept, and will you check each disk on another computer? | in the house or elsewhere; yes or no | elsewhere; yes | fire and theft stay uncovered; an unnoticed compromise can reach both disks |
| BA-5 | Encrypt, and who keeps the private key? | `gpg` to your public key; or no encryption | encrypt, two key copies | no disk or upload should leave the house unencrypted; a disk that stays in the house could start without |

None of these marks D-R2, OD-1 or G0 as satisfied.
