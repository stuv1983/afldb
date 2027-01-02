# Owner decisions, all in one place (2 January 2027)

**Nothing here is decided.** The [independent review of 2 January](REVIEW-PART6.md) has read this page; its recommendations are worked in, and they are recommendations only. Each statement counts only when the owner sends it. Details are behind the links. "Production" means that somebody must sign in there.

| Issue | Question | Recommended | Decide by | Migration | Production |
|---|---|---|---|---|---|
| 425 | May the public role read two more tables until the next release? | accept, with an end date and a look at the tables first | **15 January** | none for CAND-M; the withdrawal is one | only through the release |
| 332 | Accept the rule for linking new AFL API players | accept both parts | **31 January** | no | release, live before 17 March |
| 447 | Change safety rule O-2? | allow development, with the four added conditions | before 17 March | no | release |
| 454 | Make promotions accept registered people? (separate from 447) | yes, as a task of its own | **before the first promotion after such links exist** | no | no |
| 362 | Close off old exposure | four small checks, no history rewrite | now | no | two of the checks |
| 352 | Bounded pull, statement A | **wait**: r12 failed its review. C8 r13 and its review first | after that | no | no |
| 428 | Install the DEV maintenance policy | yes, after 430; pick 10 minutes | before a DEV rehearsal | no | no |
| 430 | Install the DEV proxy change | yes, 5 minutes | before the beta gate opens | no | DEV no; a second packet yes |
| 419 | Two yes/no answers for the first use on DEV | yes, yes | before the first promotion | no | later |
| 436 | A new step in the promotion runbook? | **always `ANALYZE` (C)**, changed after the review | before the first promotion | no | no |
| 405 | Switch DEV to another design for a test? | defer | none | no | no |

---

## 332. Linking new AFL API players in 2027

- **Problem.** Each new player needs to be tied to the right person in AFLDB. Singly that is about 183 steps a season, and the first unknown player stops the nightly import.
- **Why open.** The rule and the page are built and on DEV; the rule was never accepted.
- **Options.** A: both parts (the list with reasons, and a refused night that keeps its evidence). B: the list only. C: neither.
- **Recommended: A.** In a replay of 15 seasons 1,210 people were offered and none was wrong; 134 were held back for work by hand. Expected for 2027: 44 to 48 steps. Nothing is ticked or applied by itself.
- **Risks.** It can still offer a namesake; up to about one wrong offer in five seasons cannot be excluded. After the 05:00 run a wrong link can no longer be taken back on a page (447). **New, 2 January:** every link to a person *registered in AFLDB* makes the later replacement of the production database refuse until [step 4 of 447](447-RULE-AMENDMENT.md) is built (ISSUE-454). That does not affect daily running.
- **Depends on** the release after CAND-M. The review adds: schedule ISSUE-454 before the first promotion that such links would stop. The rule itself can be approved without it.
- **Approval authorises** the rule and the page for the 2027 season. No automatic linking, no release.
- **Before approval:** nothing left to build for the rule itself.
- **Statement:** last paragraph of [DECISION.md](../cycle-20261230b/332/DECISION.md).

## 362. Old addresses and default passwords in the public history

- **Problem.** The public history holds an address that is or was an administrator's sign-in, an old default-pattern password for the DEV database, and digests of sign-in tables. No usable session or token was found.
- **Why open.** Only the owner can check whether two of them still matter.
- **Options.** (a) the checks below; (b) also redact 11 files with addresses and 41 with digests; (c) also rewrite the history and ask GitHub to drop old copies.
- **Recommended: (a) now, (c) no.** Everything ever pushed must be taken as copied. A rewrite would change every pinned revision of the release and cannot recall copies. (b) has little value while the history stands.
- **Do now, about 20 minutes:** 1. on DEV the three read-only queries of [ADMIN-VERIFICATION](../cycle-20261224b/362/ADMIN-VERIFICATION.md) section 1. 2. In the admin account list: is a published address still an enabled sign-in? If so, invite an unpublished one and deactivate the old. 3. `npm run hooks:install`, and GitHub's setting that blocks pushes with a private address. 4. Two-step sign-in on the mailbox and on GitHub.
- **Already approved by you and due:** deleting the old proxy logs on production, in the first attended session on or after 7 January.
- **Risks.** Skipping 2 leaves targeted phishing possible; the password and the code still protect the account.
- **Depends on** nothing. **Production access:** check 2, and the logs.
- **Approval authorises** only what you name. **Before approval:** nothing left to build. The issue stays open until the results are written down.
- **Statement:** "ISSUE-362: I did checks 1 to 4 on [DATE], results [yes/no each]. D-362-4: no rewrite of the history and no request to GitHub now. D-362-5: closed by these checks. Tiers B4 and B5 are [approved / not approved] for redaction."

## 405. Other site designs, a first test on DEV

- **Problem.** Three designs exist beside Classic. Switching one on for the whole site, and back, was never done on DEV.
- **Why open.** Each switch needs its own authorisation and your sign-in.
- **Options.** A: one design, switch and restore. B: all three in turn. C: leave it.
- **Recommended: C for now**, as the review says too. Nothing waits for it. Do A when you actually want another design.
- **Risks.** DEV shows the other design for the length of the test; a build may fail on the busy disk. The release ids in the card are old and must be read again on the day.
- **Depends on** a passing host gate (reboots, updates) and a fresh DEV backup.
- **Approval authorises** one switch and its restoration on DEV. Production stays Classic. **Before approval:** nothing useful.
- **Statement:** "ISSUE-405 A1: one switch and restore of [footy-record / stats-desk / club-archive] on DEV by the [operator card](../cycle-20261224/open-issues/405-A1-DEV-OPERATOR-CARD.md), with me present, in the window [TIME]. No production activation."

## 419. Differences in player details, first use on DEV

- **Problem.** Sources disagree on some birth dates. The page to rule on them is built and has never been used on a real row.
- **Why open.** Two answers are missing.
- **Question 1:** may the stage run on DEV? It files 2 disagreements, fills 92 empty birth dates and rewrites about 13,255 evidence rows. No stored birth date changes. **Recommended: yes.**
- **Question 2:** may DEV's database be restored from the backup if a stop needs it? Everything written after the backup is lost then. **Recommended: yes, for this run only.** Without it, do not start.
- **Risks.** The restore takes the DEV site down for some minutes. Not while deployments, restarts or the 05:00 run are near.
- **Conditions (review):** a window of its own, with no import, deployment or restart; a backup whose restoration was checked; the expected row counts confirmed before the commit; every birth date that is stored now compared before and after.
- **Depends on** nothing. Needed before the first promotion, where such rulings must survive.
- **Approval authorises** one attended run, 30 minutes, of [FIRST-USE-DEV](../cycle-20261227/data/419/FIRST-USE-DEV.md). **Before approval:** nothing left.
- **Statement:** "ISSUE-419: 1. yes, the birth-date stage may run once on DEV. 2. yes, `afldb_dev` may be restored from this run's backup if a STOP needs it. Attended by me. Nothing on production."

## 425. Two tables readable by the public role (OD-12)

- **Problem.** The release candidate contains migration 119. It lets the role behind the public pages read two internal tables: who linked which player, with a note, and corrections made by hand. The pages do not need it.
- **Why open.** The candidate is frozen and under review; removing the grant means a new candidate.
- **Options.** A: accept for this release and take it back in the next. B: refuse, and build a new candidate.
- **Recommended: A, with conditions** (the last three from the review). B costs at least 3 to 5 working days and a review from the start.
  1. The withdrawal is mandatory in the next production release, by 17 March 2027.
  2. Before the release is approved, somebody looks at both tables on production, attended and read-only, for sensitive content in the free text.
  3. If that finds anything material, this decision is open again, and B is the answer to significant exposure.
  4. If 17 March is missed, the grant needs a new decision; it does not go on by itself.
- **Risks.** Readable to somebody who finds an SQL injection or has that role's password. The tables hold no account data, but free-text notes and retired corrections, and nobody has read production's.
- **Depends on** nothing. The withdrawal is written and rehearsed, and may not be on GitHub until row N of 351 closes ([order](MIGRATION-ORDER.md)).
- **Approval authorises** the grant with CAND-M, and obliges the next release to end it by 17 March. **Before approval:** nothing.
- **Statement:** last paragraph of [OD-12.md](../cycle-20261230b/351/OD-12.md), and, for the added conditions: "with the four conditions of ISSUE-425 in `docs/v2/evidence/cycle-20270102/OWNER-DECISIONS.md`".

## 436. Table statistics after a promotion

- **Problem.** Straight after a restore PostgreSQL has no statistics, and some queries are slow until it makes them: 10 to 48 seconds in the tests.
- **Options.** A: no step. B: one read-only look before the switch, and `ANALYZE` only if it lists a table. C: always `ANALYZE`, about 3 seconds.
- **Recommended: C** (this page had said A until the review). It costs about 3 seconds, is the same every time, and does not rely on production's automatic maintenance, whose setting was never read.
- **Risks.** Small. The 3 seconds come from a test copy: measure it once on a representative candidate. The checks before the switch stay.
- **Depends on** nothing. **Migration, production:** neither.
- **Approval authorises** a choice of wording in the runbook; then 436 can be resolved. **Before approval:** nothing.
- **Statement:** "ISSUE-436: option [A / B / C] of [PROMOTION-PROPOSAL](../cycle-20261226/436/PROMOTION-PROPOSAL.md)." With A or B add: "At the first promotion, read `SHOW autovacuum` before the switch."

## 447. A wrong link that the nightly run has used (454 is a question of its own, below)

- **Problem, options, risks, plan and statement:** [447-RULE-AMENDMENT.md](447-RULE-AMENDMENT.md). Recommended: option A.
- **Migration:** no. **Production:** only the release and each real correction.
- **Before approval:** nothing may be built: O-2 is an approved rule.

## 454. Promotions and people registered in AFLDB

- **Problem.** The promotion check refuses every AFL API link to a person registered in AFLDB. This is a defect of its own. It does not depend on 447, and 447 does not repair it.
- **Options.** Build it, or leave it and accept that the first promotion after such links stops.
- **Recommended: build it, also if 447 is declined** (the review says the same). Ordinary links and *corrected* entries are graded on two different paths; both must be shown to work. Where continuity of a registered person cannot be proved, the check keeps refusing.
- **Migration:** no. **Production:** no access to build or test it.
- **Approval authorises** design, code and tests on disposable databases; no merge, no promotion. The gate belongs to ISSUE-237.
- **Statement:** "ISSUE-454: I approve designing, building and testing the promotion check for people registered in AFLDB, for linked and for corrected entries, on disposable databases. No merge and no promotion."

---

# Installations

## 352. Backups: statement A, the bounded pull

- **Problem.** The nightly copy on streamanator could fill the disk it shares.
- **What is installed.** One file of 24 GiB as a filesystem of its own, and the new pull script. About 30 minutes, by day, with root.
- **Do not sign yet.** Part 6 of the review found one more serious fault in the pull and a small one in the volume tool (R12-01, R12-03). Their correction, C8 r13, needs a review of its own. Statement A must name the **merged** revision after that. Installing the version on `main` today would install the faulty one.
- **Validation.** `pull-volume.sh check` ends with CHECKED; then one pull with a receipt, a matching checksum, an isolated restore, and the alarm status of the next day.
- **Rollback.** Old script first, then `pull-volume.sh rollback`; the old directory lies untouched below the mount. No copy is deleted.
- **Meanwhile** the script of 22 November keeps running every night: the copy of 2 January, 02:21, is there (checked read-only). That shows this one copy. It does not show that the installed transfer has any of the new protections: it has none of them.
- **Your open question, needed before statement A:** if the installation fails or is taken back, may that earlier script run again with its schedule? It is unbounded and has the known faults. Choices: stay suspended; attended pulls only; or its schedule as well, with the risk accepted in writing. Recommended: **attended pulls only**, so that copies continue and nobody forgets why.
- **Statements A to F:** [APPROVALS.md](../cycle-20261230b/backup/APPROVALS.md). B to F follow A in that order.

## 428. DEV host: updates and restarts that wait for running work

- **Problem.** DEV installs updates and restarts at 03:00 by itself and has stopped running work.
- **What is installed.** Ten new files on DEV, by you with `sudo`, about 10 minutes outside 02:30 to 07:30, no deployment running. No service restarts.
- **Accept first, in so many words.** Security updates wait at most 70 hours and a restart at most 72; then they happen regardless, also during a restore or a long rehearsal. Every later plan for such work on DEV has to count with that.
- **Validation.** `preflight: GO`, ten `installed` lines, `verify: PASS`, a test mail that arrives. After the first real restart `verify` once more.
- **Rollback.** `dev-streamanator-install.sh rollback`, at any time; the host is then as before.
- **Packet:** [INSTALL-PACKET.md](../cycle-20261224b/428/INSTALL-PACKET.md). **Statement:** "ISSUE-428: I install the packet on streamanator on [DATE, TIME] at revision [REV], and roll back at a STOP after `install` has started. I accept that updates wait at most 70 hours and a restart at most 72, and then interrupt whatever runs."

## 430. Proxy: one-time links must not reach the logs

- **Problem.** The proxy's log records addresses with one-time tokens in them.
- **What is installed.** 42 lines added, 3 removed in DEV's proxy file, and one reload. About 5 minutes, no downtime.
- **Validation.** Checksums of old, new and patch; `caddy validate`; then the eight commands of step 4. Rehearsed: 86 of 86 link checks, 30 of 30 blocks.
- **Rollback.** Step 5 puts the old file back and reloads.
- **Condition.** The live file must still be the one of 28 December (`bff32c85…`); it was on 2 January. The packet checks that itself and stops otherwise.
- **Statement:** last paragraph of [APPROVAL.md](../cycle-20261230b/430/APPROVAL.md). Production has a packet and an approval of its own, needed before the beta gate opens.

---

**Suggested order of answers:** 430, then 428 (15 minutes together, this week); 362's four checks; 425 by 15 January; 332, 454 and 447 by 31 January; 352's question about the earlier script before statement A; 419; 436; 405 whenever you like.
