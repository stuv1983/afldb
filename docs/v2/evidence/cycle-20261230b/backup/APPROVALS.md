# Backups with existing equipment (option 4): final approval paper (AFLDB-ISSUE-352, AFLDB-ISSUE-351)

**30 December 2026. STATUS: NOTHING HERE IS ACCEPTED, INSTALLED OR IN FORCE. D-R2, OD-1 and G0 stay open.** No risk acceptance is recorded by this paper.
It replaces sections 2, 9 and 10 of the [decision paper of 28 December](../../cycle-20261228/backup/OWNER-DECISION.md) as the text to sign. Section 1 of that paper (policy, class "owner-held copy", its nine conditions) is unchanged and is meant wherever this paper says **the policy** or **the class**.

## 1. What it is, in numbers

| Where (existing equipment only) | What | Kept | Limit on space |
|---|---|---|---|
| production | its own nightly dump, weekly restore | 14 | unchanged |
| streamanator, USB SSD | nightly pull, 03:10 | 30 | **hard: a filesystem of 24 GiB in one file.** The kernel ends every writer there. Inside: 300 MiB a file, 20 GiB together, 5,000 entries, 1,500 s, 1 GiB kept free |
| streamanator, USB SSD and array | encrypted archive, all read again and the newest restored daily | 30 daily, 12 weekly, 12 monthly, 5 yearly, each | checks before and during writing: 300 MiB a dump, 1 GiB a file (kernel), reserve on both disks. **Not hard** (section 3, no. 8) |
| owner's workstation | encrypted copies that it fetches itself; streamanator cannot change them | 90 daily, 52 weekly, 60 monthly | a limit with an alarm for unproved files; needs 100 GB free |

Measured on 30 December: 30 copies hold 0.9 GB, the largest dump is 30 MB. So 24 GiB is about 25 times today's need. Free on the USB SSD: 413 GiB; after the volume about 389 GiB.

**Quotas were examined and rejected.** All three data disks were made without them. ext4 needs them switched on while unmounted, the array would need a new mount, there is no free space for a new logical volume, and dividing a disk is excluded. The file needs none of that:
no existing filesystem, mount, partition or path changes, and the copies of today stay untouched below it as the way back. If the file is not mounted, the pull refuses and alarms; nothing falls back to the ordinary disk.
*Tested:* 52 checks in an emulated machine with real root, systemd and three starts: both directions of the limit, the disk filled by somebody else, 40,000 empty files, the weekly trim, a power cut during a transfer, a missing file, the way back. The 36 earlier checks of the transfer still pass, with 2 new ones (38 of 38).

| Figure | Value | Holds only if |
|---|---|---|
| Backup | once a day | production runs |
| Loss when only production fails | up to about 25 hours; 49 after one missed pull | – |
| Loss when streamanator is taken over **and** production is lost | about 5 days when the check is done when asked (every 3 days), about 9 at the alarm (7 days), one more for each day skipped | production's administration key was replaced and is gone from streamanator, and nothing was changed on production before |
| Verification | every copy read again and the newest restored daily on streamanator; opened with the real key and compared with production every 3 days on the workstation | the owner does the second |
| Restore of the database | up to 1 hour with somebody there; from the workstation add minutes | – |
| Restore of a lost production server | estimate one day; **never rehearsed end to end** | settings are recoverable (private guide, stage 4) |
| Workstation | on for half an hour after midday at least every 3 days | – |
| Alarms | streamanator by mail; the workstation by notification; the server mails when the workstation has not fetched for 4 days | one of the two computers runs and you read it the same day |

## 2. Risks today, before anything is installed

- Every copy outside production is on **one computer**, unencrypted, and one pull that goes wrong could fill the disk it shares.
- Whoever controls that computer can alter or delete all of them, unnoticed.
- No copy outside production is opened regularly by anybody.

## 3. What option 4 does to each risk

| # | Risk | With option 4 | Needs your explicit acceptance in |
|---|---|---|---|
| – | the pull fills the disk, or somebody else takes its space | **removed** by the volume (statement A) | – |
| – | one disk or one computer fails | **removed** for the archive and the workstation copy | – |
| – | a useless dump goes unnoticed | **reduced:** restored daily, every table compared; 2 % or less of a table is not noticed | – |
| 1 | the workstation is a single point of trust; it can make the release gate say PASS | **retained** | E |
| 2 | no second administrator confirms anything | **retained** | E |
| 3 | no third location: production and the house lost together lose everything | **retained** | B (known), E |
| 4 | takeover of streamanator and loss of production | **reduced:** from "everything" to the days in section 1 | B (known), E |
| 5 | every recovery key or passphrase lost: encrypted copies are worthless | **new** | B, E |
| 6 | personal data in three more places, on a release day unencrypted on the workstation for up to 3 days | **new** | B, C, E |
| 7 | someone on streamanator can read every new dump through the read-only pull | **retained** | B (known), E |
| 8 | the archive's space is limited by checks, not by the kernel; a fault in it could fill the USB SSD (the pull keeps its own space even then) or the array | **new, small.** Trusted program, one run at a time, 1 GiB a file | B |
| 9 | the recovery key is used often, on one computer | **new** | C, E |
| 10 | the check opens files from streamanator with administrator rights | **new** | C, E |
| 11 | both computers off, or you away: warnings come late | **retained** | B, E |
| 12 | the pull's volume and the copy below it are on one disk | **retained;** the volume bounds space, it is no second copy | A |

(Numbers 1 to 7 are those of 28 December; its 8, 9 and 10 are 9, 10 and 11 here; 8 and 12 are new.)

## 4. Recovery key: what proves it, and what to do when something is lost

**There is one recovery key pair for the archive, and three private copies of it:** two emergency copies in two places, and one working copy on the workstation, readable by administrators only. Production's settings have another pair of keys (private guide, stage 4). **No private key ever lies on streamanator or beside a backup.**

**Proof means all of these, not a statement that a key exists:**

1. Each emergency copy, read **from the place where it is kept** and with the passphrase as written down, opens a test message in an empty keyring (installation runbook, step 3).
2. The fingerprint in the archive's configuration is the one on paper.
3. **Each emergency copy opens one whole real dump,** one from each destination, and the bytes equal the checksum that production itself gives (step 7). Only this finds a wrong key that was installed together with its own fingerprint.
4. A dump opened that way is restored once.
5. No private key is listed in the ordinary keyring of the workstation, and none on streamanator.

| When | Do |
|---|---|
| **Create** | on the workstation, offline if possible, once: runbook step 3. Passphrase on paper in a second place, not beside a copy of the key |
| **Keep** | two emergency copies in two separate places, away from both computers; one working copy for the checks. Where: only in your private notes |
| **Check** | every 3 months both emergency copies; an alarm comes after 100 days without use |
| **Replace** (planned, or a copy may have been seen) | make a new pair, prove it as above, put the new public key and fingerprint into the archive, make a first archive, prove that. **Keep the old private key until the last archive made for it has aged out (up to 5 years)**, or accept that those archives become unreadable. If a copy was seen by others, everything encrypted for it counts as read |
| **Workstation lost** | the backups are complete without it. Rebuild it, make a new working copy from emergency copy 1, install by runbook steps 10 to 13, new fetch key (withdraw the old one on the server first). The passphrase protects the lost working copy; still plan a replacement of the key |
| **streamanator lost** | it holds no private key. Restore from the workstation copy with any copy of the key |
| **One copy of the key lost** | the same day, make a new emergency copy from another one, prove it (1), store it. If it may be in somebody's hands: replace |
| **All copies or the passphrase lost** | nothing encrypted can be opened. While production runs: new pair, new archive at once |

*Tested:* creation, opening by each key alone, wrong passphrase, stranger's key, damaged file: with synthetic keys. *Not done:* no real key exists.

## 5. Order, and what each step waits for

| Step | Waits for |
|---|---|
| replace production's administration key (private guide, stages 1 and 2) | you. **Before B's step 7; best before everything** |
| A, the bounded pull | statement A; about 30 minutes, by day |
| B, the server's archive | A installed, statement B; one session of about 3 hours |
| C, the workstation | B up to runbook step 8, statement C; one session of about 2 hours, a day later |
| D, seven nights | B and C complete, statement D |
| **independent review by Astra** | the class text, its verifier change, the archive and workstation programs. Before F takes effect |
| E, policy | D accepted |
| F, release verifier | E, the reviewed change, Astra |

## 6. The six statements

Each stands alone. **None contains another.** Nothing counts until you send it yourself. For [REV] take the full commit of `main` that you have read; for [SHA] run `git show [REV]:docs/v2/evidence/cycle-20261230b/backup/APPROVALS.md | sha256sum`.

**A. Bounded transfer**

> "A: I approve replacing the running copy of the nightly pull on streamanator and putting its directory into a filesystem of 24 GiB in one file on the USB SSD, by `tools/maintenance/bounded-pull.md` and 'Before step 0' of `docs/runbooks/backup-installation.md` at [REV], with me present, by day, once. The old script and the old directory are kept. I know that the volume is no second copy. This approves no archive, no workstation task, no policy and no release."

**B. Encrypted archive on the server**

> "B: I approve installing the encrypted archive on streamanator's USB SSD and array by steps 0 to 8 of `docs/runbooks/backup-installation.md` at [REV], with me present at the steps marked OWNER, after A is installed. For these backups I accept risks 5, 6, 8 and 11 of section 3 of the approval paper, SHA-256 [SHA]; I know that risks 3, 4 and 7 remain. Replacing production's administration key, named in step 7, is my own separate step; it must be done before step 7 and is not approved here. On my workstation this covers only the checks and making the recovery key (steps 2 and 3). This approves no scheduled task there, no policy and no release."

**C. Workstation copy**

> "C: I approve installing the fetch account, the encrypted copy, the decryption check and their two scheduled tasks on my workstation, and the server's watch over it, by steps 9 to 14 of `docs/runbooks/backup-installation.md` at [REV], with me present. For these backups I accept risks 6, 9 and 10 of section 3 of the approval paper, SHA-256 [SHA]. I aim to do the check every three days; each day of delay adds a day of possible loss. This approves no policy and no release."

**D. Seven nights**

> "D: I approve starting the seven-night qualification by section 6 of `docs/runbooks/backup-installation.md` at [REV] on [DATE], judged by its seven lines a night. A failed night sets the count back to zero. Its end is my written note with date and commit. It adopts no policy and passes no release gate."

**E. Backup policy** (closes D-R2 and OD-1 when sent; not before D is accepted)

> "E: D-R2 and OD-1: I adopt the backup policy worded in section 1 of `docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md` at [REV]. I buy nothing. The seven nights were accepted on [DATE]. I have read section 3 of the approval paper, SHA-256 [SHA], and accept its risks 1 to 12, among them: my workstation is a single point of trust; there is no third location; after a takeover of streamanator combined with a loss of production everything since the last proved copy is lost; and without the recovery key the encrypted copies are useless. This changes no release gate."

**F. Release verifier** (concerns G0; not before E). Two statements, because accepting the rule is not merging its code.

> "F1: For release G0 and row N, only for sittings I name, I approve the class 'owner-held copy' with its preparations a to d and its nine conditions, as worded in section 1 of `docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md` at [REV], until 30 June 2027 or until an endpoint is qualified. This sets aside my decision of 5 December for that class only; streamanator stays refused. I know that my workstation can make the gate say PASS. I make each gate call myself and keep the transcript. This approves no merge, no sitting and no release."

> "F2: After F1, I approve merging the verifier change at commit [REVIEWED COMMIT], which Astra reviewed on [DATE] with the result [RESULT]. This approves no sitting and no release."

## 7. The seven nights in short

A night counts when all seven lines of the runbook's section 6 are true for **that night's** dump: pulled, in both destinations, read again, restored, fetched by the workstation, nothing alarmed. A failure sets the count to zero. A night with the workstation off is not counted; after three of those in a row, stop and find out why.
In the seven days the decryption check must have passed with the real key. Expect 8 to 10 days.
