# One plan for host maintenance, Caddy logging and the backup disk (ISSUE-428, ISSUE-430, ISSUE-352)

27 December 2026. **Nothing here is installed.** DEV host streamanator only; every step is attended by the owner. Security updates stay on. Times are Melbourne time.
Reviewed: [the 428 policy](../../../../dev-host-maintenance.md) and [packet](../../cycle-20261224b/428/INSTALL-PACKET.md), its re-check of 26 Dec, the [430 packet](../../cycle-20261226/430/CADDY-PACKET.md),
`deploy/host-policy/`, and stream backup-tool's timer files as they stood on 27 Dec (**not final; its runbook wins on times**).

## 0. Result

- **The three changes do not conflict.** They write different files, so each can be installed and rolled back alone.
- **No change to the 428 files is needed.** Their hashes and packet stay valid.
- Order: **428, then 430, then the disk.** The first two need no hardware and can be done now.

## 1. The day

| Time | Job | Length seen | Notes |
|---|---|---|---|
| 02:00 | household backups (2 jobs) | 38 min and 7 min | finish before 03:00; nothing guards that |
| 02:20-02:30 | production's own dump (on production) | seconds | |
| 03:00 | reboot, only if one is pending | back within about 1 min | after 428: one gated path instead of two ungated ones |
| **03:10** | **off-host pull from production** | about 9 s | missed if the host is not back by then; cron does not catch up |
| 03:16 | distribution upgrade, every 48 h, and 15 min after each boot | 22 s to 4 min | may restart `afldb` and PostgreSQL |
| **04:10** | **archive: copy to the disk, verify, retention** (new) | expected under a minute | catches up after a boot |
| 05:00-05:15 | DEV settle | 4 s out of season | |
| 06:00-07:00 | security updates | minutes | a PostgreSQL update stops the DEV database |
| 07:10 Wed | archive restore check (new) | expected about a minute | its own throwaway PostgreSQL |
| 07:10 Sat | archive full re-read (new) | expected minutes | |
| 08:15, 20:15 | archive status and alarm (new) | seconds | |
| 06:00 and 18:00, plus up to 12 h | package lists and downloads (`apt-daily`) | short | installs nothing; the next was due at 17:20 on 27 Dec |
| first Sunday of the month, plus up to 24 h | RAID check, continued daily | hours | heavy disk load on the household array; next due 3 Jan about 09:11 |
| every 5 min | Brownlow poll | seconds | |
| hourly | :17 settle and pull check, :27 maintenance check (428), :47 disk check | seconds | |

Best for attended work: **09:00 to 17:00**. Not entirely free: a package download can fall in it, and on the first Sunday of a month the RAID check; avoid that day for steps 4 to 6. The 428 installer refuses between 02:30 and 07:30. DEV deploys: also in that period; the deploy gate refuses a promote within 120 min of a visible reboot or upgrade.

## 2. When something goes wrong

| Event | What happens | Action |
|---|---|---|
| Reboot, host back before 03:10 | normal night | none |
| Reboot, host back after 03:10 | that pull is lost; the archive finds nothing new. The pull check alarms once the last good pull is over 26 h old, and the archive's 20:15 status also alarms (newest dump over 30 h old). **Two mails, one fault** | none: the next pull fetches both dumps |
| Host off for hours | archive jobs run once after boot; the pull waits for the next night | check the status mail |
| Power loss or reboot during a copy to the disk | an unfinished temporary file and no receipt, so it never counts as a backup; the next run cleans it up and copies again | none; if the filesystem reports errors, runbook |
| Reboot during a restore check | the throwaway database is lost, no receipt | next run, or start it by hand |
| **Disk unplugged or missing at boot** | with `nofail` the host boots; archive runs refuse; status alarms unless the absence was declared | reconnect, or declare the absence |
| **The existing `/mnt/backup` disk missing at boot** | it has no `nofail`: the host is expected to stop in emergency mode | never unplug it in a swap; consider `nofail` there too (owner, separate change) |
| PostgreSQL package update | the DEV cluster restarts. The pull and the copy do not use it. A restore check using the same programs at that moment could fail | rerun the check |
| Distribution upgrade restarts services | archive jobs are one-shot and are not expected to be restarted | none |
| DEV deploy during an archive job | separate files and no shared database | none |
| `afldb` restore into a shared DEV database | must not cross 03:00 | write a hold first |

**Does the 428 gate see archive work?** Partly. It recognises any running `pg_restore`, so the restoring part of a restore check defers a reboot and an upgrade. It does not recognise the archive program itself, which is installed outside `tools/`.
That is acceptable: copying takes seconds, runs away from 03:00, and an interrupted copy is safe. For long attended work with the disk (formatting, first copy, a surface test), **write a hold**.

## 3. Installation order

Do none of this on the day of, or the day before, a production release sitting. At every STOP, roll back that step only and do not go on.

| Step | What | Time | Needs | Rollback |
|---|---|---|---|---|
| 1 | **ISSUE-428:** packet sections 2 to 4: preflight, install, verify, test mail | 10 min | nothing | packet section 5: `rollback`. The host is then as today |
| 2 | **ISSUE-430:** Caddy packet steps 1 to 4 | 5 min | nothing | its step 5 |
| 3 | Write a hold (`docs/dev-host-maintenance.md` section 3), at most 24 h | 1 min | step 1 | delete the file |
| 4 | **Disk:** backup-tool's runbook: connect, identify by model, serial and size, test SMART, format, mount with `nofail`, account, configuration, public key | 1 to 2 h; a long SMART test takes longer and may run on | disk 1; the key pair made on the workstation (BA-5) | unmount; remove the `fstab` line, units, account and configuration. The pull and its copies are untouched |
| 5 | First run, verify, restore check, status, test mail; then enable the timers; then remove the hold | 30 min | step 4 | disable the timers |
| 6 | **One attended reboot** at a quiet time | 5 min | 1 to 5 | none possible |
| 7 | After it: 428 `verify` (its packet asks for this once); Caddy active and the DEV site answers; the disk is mounted; archive timers listed; status healthy | 10 min | step 6 | the step that failed |
| 8 | The copy streamanator cannot change (ARCHITECTURE BA-3): build F1, or E once its upload step is written and reviewed. F1's longer history is a separate job on M, not built yet | F1: half a day to set up, estimate; qualification for the gate comes on top (REQUIREMENTS) | the owner's choice | F1 and E are separate from the host; remove their key |
| 8a | Only with option D: swap about a week later. Declare the absence, unmount, unplug disk 1, **check disk 1 on another computer**, and only then connect disk 2 and run. Store disk 1 away | 1 h | disk 2, a live USB stick, the owner's hash list | if disk 1 fails its check, do not connect disk 2: treat the server as suspect |

- **If the disk arrives late**, do steps 1 and 2 now and one attended reboot when convenient.
- **Steps 1 and 2 may be swapped.** 428 comes first because it provides the hold that protects step 4.
- **After steps 1, 2 and 5 a DEV deploy needs no change.** Do not deploy while a step is in progress.
- **When production moves its backups to the sealed directory (ISSUE-351, Phase 3)**, the pull's source changes the same day (runbook C, P-C1). The archive reads only the local copies and needs no change, but watch its status the next morning.

## 4. What still depends on whom

| Item | Who |
|---|---|
| Steps 1 and 2: ready, unchanged since 26 Dec | owner, attended |
| Steps 4 to 8 | owner, after the purchase and after backup-tool's review |
| ISSUE-428 closes on its own evidence: verified installation, received mail, one gated 03:00 reboot. **The backup disk is not a condition** | coordinator |

If deferred: 03:00 reboots stay ungated, and any long job must finish before 03:00.
