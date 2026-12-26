# Where each backup requirement came from (ISSUE-351, ISSUE-352)

27 December 2026. Traced through the repository's history. Commits carry the owner's name as author because agents commit with it; "agent" below means the text was written by an agent session, as the commit trailer or the record says. **Nothing here changes or weakens a requirement.**

## 1. The short history

| Date | What happened | Source |
|---|---|---|
| 14 Nov | An agent writes the backup design: a copy that "must live elsewhere and must not be deletable by the host it protects". **It recommends streamanator.** | `b607d09f`, `docs/backup-restore.md` section 4 |
| 22 Nov | **The owner chooses streamanator** as the daily off-host destination (D-HO-3 option A) | `../../backlog-20261121/RUN-20261122.md`, Q5 |
| 24 Nov | **The release gate G0 passes with streamanator as the off-host half**; "The release may proceed past P1" | `../../release-17822b29-20261124/SITTING-20261124.md`, G0 |
| 28 Nov | A review round records that streamanator's `arm` is root-equivalent, so whoever controls it can forge the gate's answer. Astra's merge blocker 1: independent evidence is mandatory. **An agent answers it with Q1 to Q7** and the refusal of streamanator | `b2ef6bed`, `../../backlog-20261121/r6-20261125/review-fixes-r9-20261128/` |
| 5 Dec | **The owner adopts Q1 to Q5**: "Nominate a specific host once you can attest to Q1–Q5"; the record notes they were given "as recommendations and then confirmed in the owner's words" | `../../open-issues-pass-20261205/README.md` |
| 8 Dec | The open choice of a machine gets the name D-R2 | `97648ad1` |
| 22 Dec | An agent recommends a new, separate machine, for speed a VPS. The choice gets the name OD-1 | `../../overnight-20261222/351/` |
| 27 Dec | The owner: no VPS, then no purchase at all; the compromise risk is not accepted | owner instructions of that day |

**So the independence rule was not part of the original backup design.** It came from a review finding about forged evidence, was written by an agent, and became binding by the owner's decision of 5 December. The purchase of a server was only ever a recommendation.

## 2. Every requirement, by class

Classes: **O** explicit owner decision. **A** introduced by an agent. **I** response to an incident or a review finding. **T** technical dependency. **B** recommended practice. **S** assumption later treated as a mandatory gate.

| Requirement | Class | Origin | Can a documented owner decision change it? |
|---|---|---|---|
| Nightly production dump, checksum | A, T | 14 Nov; units approved 22 Nov (D-HO-2) | not proposed: everything depends on it |
| Weekly restore on production | A, B | same | not proposed |
| Copy outside production, not deletable by production | A, B, then O | 14 Nov; D-HO-3 | not proposed: this is the core of the backup |
| 14 local and 30 off-host copies | A, B | 14 Nov | yes; this design only adds to it |
| RPO 24 h, database RTO 1 h | A | 14 Nov, "proposed"; no owner approval found | yes; still suitable |
| **G0**: a release needs that day's verified off-host copy | A, S, then O by use | first in the release runbook of 23 Nov; used on 24 Nov | the principle is sound. Its form can change |
| G0's production half: sealed origin, root's record, Phases 0 to 4 | I, A | reviews of 27 to 29 Nov; the owner asked on 28 Nov for proof that the timer made the dump and for an answer that `arm` cannot forge | yes, but **not proposed.** It has nothing to do with equipment |
| **Q1** not on streamanator | I, A, then **O** (5 Dec), S | Astra's blocker 1, 28 Nov | **yes** |
| **Q2** storage streamanator does not mount | same | same | **yes** |
| **Q3** credentials `arm` never held | same | same | **yes** |
| **Q4** no administrative route from streamanator | same | same | **yes** |
| **Q5** pull account not root-equivalent | same | same | **yes** |
| Q6 verifier installed by the machine's own administrator | I, A, T | same | only together with Q1 to Q5 |
| Q7 one scheduled night with receipts | I, A, T | same | only with a different kind of evidence |
| The verifier refuses streamanator | I, A | same; Astra reviewed it | yes, but **should stay** in every option |
| Second reader of the qualification record | A, B | QUALIFY-OFFHOST section 4 | yes; it belongs to a qualified machine |
| Separate provider account, MFA | A, B | 22 Dec, marked "not in Q1–Q5" | recommendation only |
| Purchase of a VPS or a computer | A, B | 22 and 24 Dec | **never a requirement** |
| **D-R2, OD-1** | O (open) | names for the owner's choice of endpoint or class | they are the decision itself |
| ISSUE-352 off-host copy | O | D-HO-3 | met since 24 Nov |
| D-HO-7: five old databases | O | 5 Dec | separate; not affected |

## 3. What Q1 to Q5 protect, and what they do not

They answer one question: **can the account that runs the release, or anyone who has taken it, make the gate say PASS without a real, safe copy?** On streamanator the answer is yes, and that is still true today. **With the owner-held copy of the decision paper the answer is no for streamanator, and still yes for the workstation.** So that class meets the aim "no forgery and no destruction by streamanator", not the whole question.

They are not a recovery requirement. A machine can meet all of them and still keep only 30 files. A server without them can hold excellent backups.

| Risk they address | Another way to address it with existing equipment |
|---|---|
| a forged "copy received" | the owner's workstation fetches the file and computes the checksum itself, then compares it with production's. streamanator then makes no statement that has to be believed |
| destruction of the copy by whoever controls streamanator | the same file stays on the workstation, where streamanator has no access |
| **forgery by whoever operates the workstation**: automated sessions, which already run there under the owner's account, or someone who has taken it | **none with existing equipment.** They hold the file, compute the checksum and print the verdict. The owner making the gate call personally lowers the risk; it is a promise, not a barrier. Q1 to Q7 do not stop a taken workstation from printing PASS either, but they leave a record on a second machine that can contradict it |

## 4. Are they proportionate?

**For the purpose of recovery: more than AFLDB needs.** One owner, one 30 MB dump a night, no payment data, most of the statistics can be loaded again. What cannot be replaced is small ([DATA.md](DATA.md)). A second administered server, with its own patching, keys, second reader and qualification, costs more attention than the risk justifies, and a neglected server is itself a risk.

**For the purpose of trustworthy release evidence: the aim is right, the form is one of several.** The finding of 28 November is real and must keep an answer. The answer does not have to be a separate machine.

**What is not negotiable for a sound policy:** a copy outside production; a copy streamanator cannot change; a checksum computed where streamanator has no say; regular restores; alarms.
