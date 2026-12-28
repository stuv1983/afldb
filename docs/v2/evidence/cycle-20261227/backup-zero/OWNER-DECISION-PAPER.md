# Decision paper: backups with existing equipment and the release gate (ISSUE-351)

**27 December 2026. FOR DECISION. NOTHING IN THIS PAPER IS ACCEPTED, SIGNED OR IN FORCE.** D-R2, OD-1 and G0 stay open until the owner decides in writing.
**Replaced on 28 December 2026** by [the current decision text](../../cycle-20261228/backup/OWNER-DECISION.md); kept as the record of the options.
Facts: [inventory](INVENTORY.md), [origin of the requirements](REQUIREMENTS-ORIGIN.md), [architecture](ARCHITECTURE.md), [failures](FAILURES.md).

## 1. The question

The release gate requires that day's production backup on a machine that streamanator's `arm` cannot control (Q1 to Q5, your decision of 5 December). You have decided to buy nothing. Without a second computer the gate cannot be met as written. So either it stays as it is and no release happens, or the rule is changed openly.

**Recommendation: option 4.** It costs nothing, protects the data better than anything today, and takes streamanator out of the evidence: your workstation holds the file and computes the checksum itself, so nothing streamanator says has to be believed. **What it does not remove: whoever operates the workstation, automated sessions included, could still fake the result.** Section 4 says what you would accept.

**One question first: do you own a spare PC or laptop that could run Ubuntu day and night?** If yes, option 1 becomes possible at no cost and needs no rule change.

## 2. The options

| | **1. Keep every requirement** | **2. streamanator, one destination** | **3. streamanator, several disks** | **4. Strongest combination (recommended)** |
|---|---|---|---|---|
| Architecture | as today | today's pull, better managed, on the data SSD | pull + encrypted archive on the USB SSD and the array | option 3 + workstation copy + production's administration key removed from streamanator and replaced |
| Satisfied | production's own requirements; ISSUE-352's daily off-host copy | same, plus scheduled restore checks of the copies | same, plus loss of any one device | same, plus **a copy streamanator cannot change**, and a checksum computed away from streamanator. (The weekly restore on streamanator uses the plain dump. Only the decryption test proves the encrypted files) |
| Not satisfied | **the release gate: no endpoint exists** | Q1 to Q5, which would be set aside. Q6 and Q7 are not met today either, but **stay required** before a sitting | the same as option 2 | **Q1 to Q7 are still not met.** The aim "no destruction or forgery **by streamanator**" is met in another way. Forgery by whoever operates the workstation, automated sessions included, is not prevented |
| Risk to accept | none new; the present backup risk continues | whoever controls streamanator can forge the evidence and destroy the copies | the same as option 2 | the seven of section 4 |
| Gate change | none | streamanator accepted for named sittings, every result labelled "not independent" (stream 351's amendment) | the same as option 2: more disks do not help the gate | a new class, "owner-held copy" (section 3) |
| To build | nothing; or the spare computer | verifier class (a first draft exists) | archive tool (being adapted), verifier class (a first draft exists) | archive tool, workstation task, verifier class, in its own patch (being drafted by stream 351, not reviewed) |
| Independent review | Astra, as planned | Astra, as a change of the acceptance rule | same | same, plus the tool and the task |
| Upkeep | - | read alarms | read alarms, decryption test each quarter | the same, but a decryption test **each month**, and use the workstation at least every 3 days |
| Extra cost | AUD 0 | AUD 0 | AUD 0 | AUD 0 |
| Earliest release | **none without an endpoint** | see section 5 | see section 5 | see section 5 |

A narrower form of option 2 was assessed on 22 December under the name 3A, for one release only: `arm` leaves `sudo`, `docker`, `lxd` and `adm` first, one detached copy, nothing after 31 January 2027. It was not recommended then, and options 2 and 3 are not recommended now.

## 3. Proposed change to the release gate for option 4

**Proposal only.** This section is the one source of the text; stream 351 implements it. Any code stays on an unmerged branch until Astra has reviewed it and you have approved it. The envelope is the one stream 351 drafted for all options: a signed decision, one committed policy file per named sitting that expires by itself, and a label on every verdict line. The class has its own patch, so approving it does not also bring in code that accepts streamanator as an endpoint.

**Preparation, done and recorded before the sitting. None of it is evidence for the gate:**

- a. Production's Phases 0 to 4 are done.
- b. **In the same session as Phase 3, the 03:10 pull is switched to the new directory; the next morning a new dump has arrived.** Without this no nightly dump reaches streamanator or the workstation.
- c. Production's administration key is removed from streamanator and replaced. While it works there, someone on streamanator could change production's data before the dump is made; the checksum would then match a bad dump.
- d. The archives report healthy, the newest workstation copy is at most 3 days old, and a decryption test passed in the last 35 days.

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

**Conditions 5 to 8 rest on your record.**

- **No program enforces the age of the weekly restore today (condition 8).** Production's G0 answer shows the last restore only as information. It stops on a recorded failure, not on a restore that is old or never ran. Stream 351's draft refuses a date outside the 9 days, but cannot check that the restore ran.
- A possible later improvement: the gate reads the restore line that production already sends in the same answer and requires a success within 9 days. That is new gate code, not written or tested, and needs Astra's review. This paper does not count on it.
- **"Internal disk" cannot be fully enforced (condition 2).** An external Thunderbolt or eSATA enclosure can look like an internal disk, and a disk can report its connection wrongly.

**The plain copy of a release day.** The gate needs the dump itself, unencrypted. The owner fetches it from streamanator or decrypts the archived one; the checksum decides, not the source. It holds accounts, password hashes and e-mail addresses. So: one folder outside the archive, neither shared nor synchronised, readable by your account only; at most the files of day D and of row N. **Delete both on the day row N passes, at the latest on day D + 3; if the sitting is cancelled, the same day.** Record the deletion. The encrypted archive keeps its own copy. Deleting is not proof of erasure on an SSD; the encrypted disk covers the rest.

| | Existing gate | Option 2 or 3 | **Option 4** |
|---|---|---|---|
| Can streamanator's `arm` forge the result? | no | **yes** | **no, once production's Phases 0 to 4 are done** and pass that day, and the key of point c is gone |
| Can whoever operates the workstation, automated sessions included, forge it? | harder: a second machine keeps its own record | yes | **yes** |
| Can `arm` destroy the copy? | no | **yes** | **no**, by the rules of [ARCHITECTURE.md](ARCHITECTURE.md) section 4 |
| Can it prevent a release? | no | yes | yes, by not delivering: the gate then stops |
| Is the schedule at 03:10 proved? | yes | by streamanator's word | no, and not needed: the file is that day's dump |
| Separate administrator? | yes | no | **no: the workstation that judges also holds the copy** |

The last line is what is given up. The assessment of 23 December refused the workstation as an endpoint for that reason. The reason still holds; the paper asks whether you accept it for this purpose.

**What the added rules are worth.** Point 5 makes you the witness; it is a promise, not a barrier. A separate Windows account protects the archive from sessions and mistakes in your daily account; it does not protect the gate, and it does not stop anyone with administrator rights there.

## 4. The smallest risk you would have to accept (option 4)

1. **The workstation is a single point of trust, and it can make the gate say PASS.** That needs no attacker: automated sessions already run there under your account and could delete the plain copy, make the call or write a transcript. Your personal gate call is the only control.
2. **No separate administrator or second machine confirms the backup.** You and your workstation do. The date of production's last good weekly restore, and that the copy lies on an internal disk, also rest on your word.
3. **No third location.** A disaster at home at the same time as a loss of production loses everything. The optional detached copy, stored elsewhere, removes most of this.
4. **After a takeover of streamanator, if production is lost as well, everything since the last copy proved good is lost.** About 3 days if the intruder only stops the copies. **If useless files keep arriving, up to about 5 weeks with a decryption test each month,** about 100 days with one each quarter, and longer if tests are skipped. On a release day the dump that matches production's checksum is proved good.
5. **If every copy of the recovery key is lost, the encrypted copies are useless.** After such a takeover they may be the only ones left.
6. **Personal data lies in three more places,** encrypted, and on a release day unencrypted on the workstation for up to 3 days.
7. **Someone on streamanator can still read every new production dump** through the read-only pull key, even after the administration key is gone. This is so today.

Options 2 and 3 would add: whoever controls streamanator can both forge the evidence and destroy every copy outside production.

## 5. Earliest release

**No date can be promised.** Option 4 saves building an endpoint, its first night, its record and its second reader. It adds a verifier class, its tests, and Astra's review of a changed rule. **It is not ready faster than option 2 or 3** (it needs fewer steps on streamanator), **and not clearly faster than a spare computer.** Everything else stays:

- production's Phases 0 to 4, attended by you;
- OD-12, OD-7, OD-6 and the open script gaps (blocker row 11a);
- the dated revision, Astra's reviews, the approval, the sitting day.

If you decide in the first week of January, and every review passes the first time, **the second half of January 2027 is the earliest realistic time** (a planning estimate in line with stream 351's). One round of findings adds about a week. Without a decision there is no date.

The backup improvement does not wait for any of this. It can be installed as soon as the tool is reviewed.

## 6. Exact wording to choose from

Copy one. Nothing counts until you send it yourself.

**Option 1**
> "D-R2: I keep Q1 to Q7 unchanged. No release happens until an endpoint meets them. [If it applies: OD-1: the endpoint is my computer ____, which streamanator has never administered.]"

**Option 2 or 3** (stream 351's draft, shortened)
> "D-R2 and OD-1: I adopt backup policy option [2 / 3] of the decision paper of 27 December 2026. For production release sittings I name, I set aside my decision of 5 December that the off-host endpoint must meet Q1 to Q5, and I accept streamanator as the endpoint.
> I understand that streamanator is not independent: anyone who controls its `arm` account or root can forge the backup receipt and alter or delete every copy connected to it, and that account can also log in to production. If both are lost or compromised together, there may be no good copy. I accept that risk until [date, at most one year from today].
> One policy file per sitting covers that sitting and the next morning. All other checks stay, Q6 and Q7 included. The results must say 'not independent'. This approves no release, date or tag.
> [I have removed `arm` from `sudo`, `docker` and `lxd`. / `arm` stays equivalent to root on streamanator, and I accept that.] [Option 3: copies are held on at least two physical disks, and one was verified on the second disk before the sitting.]"

**Option 4 (recommended)**
> "D-R2: I adopt the self-hosted backup policy with existing equipment: production's own backups, streamanator's nightly pull, an encrypted archive on its USB SSD and its array, a copy on my workstation with a decryption test each month, and production's administration key removed from streamanator and replaced. I buy nothing.
> For release G0 and row N, **only for sittings I name**, I approve the class 'owner-held copy' as worded in section 3 of the decision paper of 27 December 2026 at commit [____], SHA-256 of the file [____], until 30 June 2027 or until an endpoint is qualified. This sets aside my decision of 5 December for that class only. streamanator stays refused as an endpoint.
> I have read section 4 and accept its seven risks: my workstation is a single point of trust and can make the gate say PASS, and automated sessions run on it; no separate administrator confirms the backup, and the restore date and the internal disk rest on my word; there is no third location; after a takeover of streamanator combined with a loss of production, everything since the last copy proved good is lost, which can be about 5 weeks or more; without the recovery key the encrypted copies are useless; personal data lies in more places, on release days unencrypted for up to 3 days; and someone on streamanator can still read new dumps.
> I will make each gate call personally, in my own window, and keep the transcript. Before it I will read on production when the last weekly restore succeeded, and enter that date.
> This approves preparing and reviewing the verifier change, including by Astra. It does not approve merging it, installing anything, or a release. **This acceptance has effect only after the reviewed change is merged with my separate approval.**"

The coordinator fills in the commit and checksum when the paper is sent.

**Backups only, gate later** (possible with any option, and useful at once)
> "I approve preparing the installation of the encrypted archive on streamanator's USB SSD and array and the workstation copy, by the reviewed runbook. D-R2, OD-1 and G0 stay open. I accept no risk by this."

To know before sending it: each of the three new places holds personal data, encrypted; and from the first run the recovery key must not be lost.

## 7. Also yours to decide

| # | Question | Recommendation |
|---|---|---|
| 1 | Is there a spare computer? | answer first |
| 2 | Where do the two copies of the private recovery key live? | two separate places chosen by you, not recorded here; neither on streamanator, not only on the workstation |
| 3 | May production's administration key be removed from streamanator **and replaced**, after checking what uses it? | yes: the best single improvement, and it costs nothing |
| 4 | The USB SSD is full in about 10 to 12 nights (estimate). May old DEV releases be removed? | yes, within the week: they are the main known cause ([INVENTORY.md](INVENTORY.md) section 2). You get a list of what to keep and the commands. No household backup needs to go first |
| 5 | Is there a safe copy of production's `.env`? | check; it is in no backup |
| 6 | Old single dumps on the workstation and on streamanator, unencrypted and under no retention rule: may they go? | look at the list first; some may belong to an open record |
| 7 | May the workstation copy run under its own Windows account that automated sessions do not use? | yes |
| 8 | A monthly detached copy on something you already own? | yes, if you can keep it up |

**Status: NOT ACCEPTED. Awaiting the owner.**
