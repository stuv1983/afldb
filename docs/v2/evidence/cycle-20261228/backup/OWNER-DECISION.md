# Owner decision: backups with existing equipment, option 4 (AFLDB-ISSUE-351, AFLDB-ISSUE-352)

**28 December 2026. STATUS: NOT ACCEPTED. Nothing here is accepted, signed or in force. D-R2, OD-1 and G0 stay open.** The owner has approved *preparing* the installation, and has accepted no
additional risk. This is the current text; it replaces the [paper of 27 December](../../cycle-20261227/backup-zero/OWNER-DECISION-PAPER.md), which stays as the record of options 1 to 3.

Facts and measurements: [README.md](README.md). How to install: `docs/runbooks/backup-installation.md`.

**What changed since 27 December**

| | 27 December | Now |
|---|---|---|
| decryption check away from streamanator | monthly, one file | **asked for every 3 days, alarm after 7; every new file is opened and compared with production** |
| largest loss after a takeover of streamanator **and** loss of production | about 5 weeks with a monthly test on the workstation; **up to about 100 days** with only the quarterly test of the server's runbook | **about 5 days when the check is done when asked, about 9 days when only at the alarm, plus one day for each day it is skipped**: about 16 after two weeks, about 32 after a month. **All these figures hold only once production's administration key is replaced and gone from streamanator, and only if production was not already changed before the replacement** (preparation c): while that key works there, production's data can be changed before the dump is made, the checksum matches a bad dump, and no check of any frequency finds it |
| useless files without an attacker | 5 weeks to 100 days | most are refused when written, or found the same day. **A wrong recovery key installed together with its own fingerprint is found only by opening a real dump with the real key:** at acceptance, then at each check |
| data missing from a table | not noticed when the table was small | the rows of **every** table are compared with the proven dumps before: a table that is empty or missing, or lost more than 2 % (any row, below 50 rows), is held with an alarm the same morning (code 52) until you accept the change. **2 % or less is not noticed** |
| a dump that takes too much space, memory or time in the server's check | no verdict of its own | stopped at a fixed limit and reported (51): neither good nor bad; a dump that does not restore is 50 |
| a check of a dump could fill the data SSD | yes, up to 2 hours | no: it writes to no disk |
| a workstation that stopped copying | nobody noticed | the server mails after 4 days |
| loss when a taken streamanator only stops the copies | "about 3 days", without the time until somebody acts | about 4 days: the alarm at 3, and one to act. The facts are the same |
| what a useless file costs | it could take the place of a proved one in the 90/52/60 rule, as soon as a later file was proved | nothing: proved files are counted by themselves; unproven ones have a size limit with an alarm |
| a check that leaves the newest file unproved | ended as a success | ends with an error of its own (66) |
| class "owner-held copy", preparations | d: a decryption test in the last 35 days | d: **in the last 7 days**. a, b and c have the wording of 27 December. The nine numbered conditions are unchanged, word for word |

## 1. Exact policy wording

> **Backup policy with existing equipment.** AFLDB is backed up by: production's own nightly dump, 14 kept, with a weekly restore there; streamanator's nightly pull, 30 kept; an encrypted archive on streamanator's
> USB SSD and on its array, 30 daily, 12 weekly, 12 monthly and 5 yearly, all read again and the newest restored every day; and a copy of the encrypted files on the owner's workstation, 90 daily, 52 weekly
> and 60 monthly, which the workstation fetches itself and streamanator cannot change. The workstation need not be on at night. The owner aims to open every new file with the recovery key and compare it
> with production's own checksums when asked, every three days; each day of delay adds a day of possible loss, and after seven days there is an alarm. The recovery key is never on streamanator; two emergency copies are kept in separate places; an alarm comes when one was not used
> for 100 days. A copy proved good is never deleted in favour of one that is not. Production's administration key is removed from streamanator and replaced before a dump is compared with production for the first time.
> Nothing is bought or subscribed to.

**Release gate class.** Preparation, done and recorded before the sitting; none of it is evidence for the gate:

- a. Production's Phases 0 to 4 are done.
- b. **In the same session as Phase 3, the 03:10 pull is switched to the new directory; the next morning a new dump has arrived.** Without this no nightly dump reaches streamanator or the workstation.
- c. Production's administration key is removed from streamanator and replaced. While it works there, someone on streamanator could change production's data before the dump is made; the checksum would then match a bad dump.
- d. The archives report healthy, the newest workstation copy is at most 3 days old, and a decryption check passed in the last 7 days.

> **G0, class "owner-held copy".** Without a qualified endpoint, the off-host half of G0 may be satisfied for sitting day D, a sitting the owner has named, when all of the following hold:
>
> 1. Production's half of G0 passes unchanged on day D, including the sealed origin of the dump. The owner checks made after production's Phase 4 pass as well; the gate checker enforces them from their own transcript, they are not part of production's G0 answer.
> 2. The owner's workstation holds a copy of that dump on its own disk. The verifier asks the operating system about the volume and accepts only a fixed, encrypted disk with an internal type of connection. It refuses a network share, mapped or substituted letter, USB disk, mounted image, junction, symbolic link or cloud placeholder. That the disk is really inside the computer rests on the owner's record.
> 3. **The verifier computes the SHA-256 from the bytes of that file**, and it equals the SHA-256 in production's authenticated G0 answer for day D, in the same call. The verifier takes a path only, never a checksum. No statement, log, time or checksum from streamanator is used. Equality alone shows that it is day D's dump. The verifier may also refuse a file whose own time is before the dump was made or in the future. That can only stop the gate; a file time never helps it to pass.
> 4. The file is not opened or parsed before its checksum matches. Production's backup run has listed the file; the checksum shows it is the same file.
> 5. **The owner makes the gate call personally, in the owner's own window, and keeps the transcript.** An automated session may prepare the call. It does not make it and does not judge it.
> 6. The owner has recorded that nothing on streamanator reaches the workstation: no shared folder, no login, no backup made by it.
> 7. The file stays until row N has passed. Row N needs a new file and a new check for its own day.
> 8. **Production's scheduled weekly restore succeeded within the 9 days before day D.** The owner reads this on production and enters the date. For row N the date is still counted from day D.
> 9. Every verdict line, including STOP and NO-GO, says `endpoint=owner-held-copy independent-storage=yes independent-administration=no`. The result never says that the copy or an endpoint is qualified or pinned.
>
> streamanator stays refused as an endpoint. Q1 to Q7 stay unchanged for every machine offered as an endpoint. The class serves release G0 and row N only, not the R6 gates. It ends on **30 June 2027**, or when an endpoint is qualified, whichever is first.

Conditions 5 to 8 rest on the owner's record; no program enforces the age of the weekly restore. The plain copy of a release day lies in one folder outside the archive, readable by the owner's account only, neither shared nor synchronised, and
is deleted on the day row N passes, at the latest on day D + 3, or on the day the sitting is cancelled. The deletion is recorded.

**Open items that must be closed before installation** (preconditions in the runbook, step 0):

- bound the transfer step: the owner's decision (section 10, no. 7). Merged is not enough: the nightly pull runs from a copy of its own on streamanator, so the change must also be **installed there** (runbook, "Before step 0");
- the five low findings of the second review of the archive tool: **corrected, program at commit `2ddeb9a7`.** A third review found all five closed and asked for small corrections in the tests and in one
  sentence of the evidence; they are made, the first in that commit, and are looked at once more. Before the installation all of it must be merged, and `issues.md`, AFLDB-ISSUE-352, must say so. The findings were:
  1. some shortages of the machine itself (processes, a very slow start) were reported as a bad backup instead of code 51; never as a pass;
  2. one row deleted on purpose in a table of under 50 rows gives code 52 until you accept it, and the runbook did not name this case (it still gives 52; now it is named);
  3. the command that accepts a change did not print or store the whole list of what it accepts;
  4. the server's runbook did not say that a sandbox that is too weak would not be noticed, and had no attended check for it;
  5. a test program that is killed by force left its database and its folder in memory behind (tests only; the folder still stays, as `docs/testing.md` says).

The limits of the server's check and the comparison of every table were reviewed in two rounds and merged on 29 December 2026; the corrections of the five findings were reviewed in a third round. **Nothing of it has run as root under systemd yet;** the attended first run does that (runbook, step 6).

## 2. Remaining risks

Numbers 1 to 7 are those of 27 December; 4 is much smaller on its condition, 5 is a little smaller, 8 to 10 are new.

1. **The workstation is a single point of trust, and it can make the gate say PASS.** Automated sessions already run there under the owner's account. The personal gate call is the only control.
2. **No separate administrator or second machine confirms the backup.** The date of production's last good weekly restore, and that the copy lies on an internal disk, also rest on the owner's word.
3. **No third location.** A disaster at home at the same time as a loss of production loses everything.
4. **After a takeover of streamanator, if production is lost as well, everything since the last copy proved good is lost:** about 4 days if the intruder only stops the copies; **about 5 days** if useless or altered files keep
   arriving and the check is done when asked; **about 9 days** if it is done only at the alarm; **one more day for every day it is skipped after that** (two weeks without a check: about 16; a month: about 32). No program can force the check.
   **Condition: production's administration key is replaced and gone from streamanator, and production was not already changed before the replacement.** Until then the figures do not hold, and everything entered since the takeover, however long ago, can be lost or false.
   A new key does not undo an earlier change. The owner looks once, at the replacement, at production's accounts, keys and timers (runbook, "Before step 7"); that can find a change, it cannot prove that there was none.
5. **If every copy of the recovery key or its passphrase is lost, the encrypted copies are useless.** An unread copy is now noticed within 100 days.
6. **Personal data lies in three more places,** encrypted, and on a release day unencrypted on the workstation for up to 3 days.
7. **Someone on streamanator can still read every new production dump** through the read-only pull key. The new design does not change that.
8. **The recovery key is used often, on a trusted computer.** If that computer is compromised, the encryption no longer protects the copies. This is not covered by any connected copy. The price of the shorter time
   in number 4.
9. **The check opens files that came from streamanator with administrator rights.** A fault in GnuPG could be used by a file made for it. Known, not removed.
10. **When both computers are off or the owner is away, warnings come late,** and some faults of the warnings themselves are found only by the monthly and quarterly looks of the runbook, section 7.

## 3. Existing requirements satisfied

Nightly dump with checksum; weekly restore on production; daily copy outside production that production cannot delete (ISSUE-352); 14 local and 30 off-host copies; the proposed recovery point of 24 hours in every
case without a takeover of streamanator; loss of any one disk or either computer; no equipment, no subscription. The aim behind Q1 to Q5, *no destruction or forgery by streamanator*, is met in another way.

## 4. Requirements proposed for amendment

Only one: **for sittings the owner names, G0's off-host half may be satisfied by the class above instead of an endpoint that meets Q1 to Q5** (the owner's decision of 5 December). Q1 to Q7 themselves stay as they are and are **not** met by option 4. Not
proposed for change: production's half of G0, the refusal of streamanator, the R6 gates.

## 5. Recovery limitations

- Data entered after the last nightly dump is lost with production: up to about 25 hours, 49 after one missed pull.
- A database restore is planned at up to one hour by somebody who is there. From the workstation copy add the decryption (minutes) and copying the file to the new host. **A lost production host: never rehearsed from end to end;** estimate one day.
- A dump holds no secrets, roles or system configuration of the host; these must exist elsewhere (`docs/backup-restore.md` section 6).
- A wrong change of values inside the data that production itself dumped, or a loss of 2 % or less of a table, is not found by any check here. Older generations are the only help: one a day for 90 days, one a week for a year, one a month for five years.
- Files that arrive while the workstation is off are safe on streamanator only.

## 6. Personal responsibilities of the owner

| When | What | If skipped |
|---|---|---|
| best before everything, at the latest before step 7 | replace production's administration key, take it from streamanator, check it, and look at production's accounts, keys and timers (runbook, "Before step 7") | **no figure for a takeover holds** |
| before the installation, only after a yes to no. 7 of section 10 | replace the running copy of the pull on streamanator, attended, and write the date into `issues.md` (runbook, "Before step 0") | the installation waits |
| installation | be present at the steps marked OWNER (runbook, steps 0 to 14); keep the recovery key safe from step 6 on | - |
| every 3 days, as the aim | the decryption check, a few minutes, with checksums read on production personally, directly from the workstation | alarm after 7 days; risk 4 grows by a day each day |
| at least every 3 days | the workstation switched on for half an hour after midday | alarm, and a mail after 4 days |
| when an alarm comes | read it the same day | every number in this document assumes it |
| monthly | look that the notification task and the server's watch over the workstation run | they can stop unnoticed |
| every 3 months | a restore of your own, both emergency copies of the key, a test mail | alarm for the key copies after 100 days; nothing for the rest |
| release day | the gate call in person, the restore date, deletion of the plain copy | no release |

## 7. Release implications

- **Installing the backups releases nothing** and closes neither D-R2, OD-1 nor G0.
- A release by this class needs in addition: this decision, the verifier class reviewed and merged with a separate approval, production's Phases 0 to 4, the seven accepted nights of the runbook, and the other open release rows. No date can be promised.
- streamanator can prevent a release by not delivering. The gate then stops; it cannot be made to pass by streamanator.

## 8. Required Astra review

1. The changed acceptance rule: the class text above, its nine conditions, and its end date.
2. The verifier class that implements it, in its own patch, before any merge.
3. Whether condition 8 should be enforced by code: production already sends its restore line in the same answer (new gate code, not written).
4. Offered for review, because condition d rests on them: the archive tool, the workstation program with its decryption check, and the installation runbook.

Not sent to Astra by this cycle. Nothing here counts as reviewed by Astra.

## 9. Exact acceptance wording

Nothing counts until the owner sends it personally. **A does not need B. B needs A:** the class rests on the workstation copy, so B has no effect until the installation is accepted by the runbook.

The commit and the SHA-256 for the blanks, in the checkout: the version you read, not the file on the disk, whose line ends Windows may have changed:

```bash
git log -1 --format=%H -- docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md
git show <that commit>:docs/v2/evidence/cycle-20261228/backup/OWNER-DECISION.md | sha256sum
```

**A. Installation only** (useful at once)

> "I approve installing the encrypted archive on streamanator's USB SSD and array, the workstation copy and the watch over it, by the runbook `docs/runbooks/backup-installation.md` at commit [____], with me present at the steps marked OWNER. I have read section 2 of the owner decision of
> 28 December 2026 and accept its risks 5, 6, 8 and 9 for the backups. Risks 3, 4, 7 and 10 remain, and I know them. The times of loss in risk 4 hold only once I have replaced production's administration key and removed it from streamanator, which I will do before step 7 of the runbook, and only if production was not already changed before the replacement; I will look at its accounts, keys and timers then. I aim to check when asked; each day of delay
> adds a day of possible loss. I keep the recovery key and its two emergency copies away from streamanator. D-R2, OD-1 and G0 stay open. This approves no change of the release gate and no release."

**B. Policy and release gate** (option 4)

> "D-R2: I adopt the backup policy worded in section 1 of the owner decision of 28 December 2026 at commit [____], SHA-256 of the file [____]. I buy nothing.
> For release G0 and row N, **only for sittings I name**, I approve the class 'owner-held copy' as worded there, until 30 June 2027 or until an endpoint is qualified. This sets aside my decision of 5 December for that class only. streamanator stays refused as an endpoint.
> I have read section 2 and accept its ten risks: my workstation is a single point of trust and can make the gate say PASS, and automated sessions run on it; no separate administrator confirms the backup, and the restore date and the internal disk rest on my word; there is no third location; after a takeover of streamanator
> combined with a loss of production, everything since the last copy proved good is lost, which is about 5 days when I check as asked, about 9 when I wait for the alarm, and one more for each further day, and these figures hold only once production's administration key is replaced and gone from streamanator and only if production was not already changed before the replacement; without the recovery key the encrypted copies are useless; personal data lies in more places, on release days unencrypted for up to 3 days;
> someone on streamanator can still read new dumps; the recovery key is used often on my workstation; the check opens files from streamanator with administrator rights; and warnings come late while both computers are off or I am away.
> I aim to check when asked; each day of delay adds a day of possible loss.
> I will make each gate call personally, in my own window, and keep the transcript. Before it I will read on production when the last weekly restore succeeded, and enter that date.
> This approves preparing and reviewing the verifier change, including by Astra. It does not approve merging it, installing anything, or a release. **This acceptance has effect only after the reviewed change is merged with my separate approval.**"

## 10. Also the owner's to decide

| # | Question | Recommendation | Cost of waiting |
|---|---|---|---|
| 1 | Wording A, and a day for it? | yes, two attended sittings: server, then workstation | until then every copy outside production is in the care of one computer |
| 2 | Check every 3 days, alarm after 7? (two numbers in the configuration) | yes. Daily is allowed and changes 5 days into about 3 | none before the installation |
| 3 | A wall for the fetch account (`ChrootDirectory`), a change to the server's login service? | only if the check of what it can read finds something that cannot be closed | none |
| 4 | A dump in which any table that had rows is empty or missing, or lost more than 2 % of them (any row, below 50 rows), or with 20 % fewer bytes, needs one attended command before it counts. Also after a change you made on purpose; the command accepts everything in that dump; it prints the list and keeps it. Right? | yes | none |
| 5 | Later: let **production** sign each dump's checksum and encrypt it itself? The workstation could then check every file alone and daily, without the recovery key, and streamanator could only withhold files: risk 4 becomes about 4 days without any routine, and risks 7 and 8 nearly vanish | prepare after Phases 0 to 4; it changes production's backup and is not part of this decision | risk 4 depends on the owner's routine |
| 6 | Replace production's administration key and take it from streamanator, after checking what uses it? (asked on 27 December already) | yes, before anything else here; it costs nothing | no figure for a takeover holds |
| 7 | Bound the transfer step? The change is prepared; it touches the existing backup process. **"Yes" also approves replacing the running copy on streamanator,** with you present, after the change is reviewed and merged; the old copy is kept (runbook, "Before step 0"). Wording A does not contain this approval | yes, before the installation | the installation waits |

**Status: NOT ACCEPTED. Awaiting the owner.**
