# AFLDB Current Issues Index

**4 December 2026, closeout** ([record](docs/v2/evidence/closeout-20261204/README.md)).
- **Open issues (9):** 332, 348, 350, 351, 352, 357, 362, 367 and 376. None closed today.
- **351:** PR #9 is merged as a historical NO-GO record, merge commit `37aeb72a`. Verdict: PASS from an independent Claude reviewer (Fable), not Astra. Tag object `1bc59481` peels to `37aeb72a`, moved under a lease on `bf763ae8`. Later on 4 Dec, PR #11 (`02f9b85d`), PR #10 (`449c6faf`) and PR #12 (`0ace82f6`) were merged, and the tag was moved under a lease after PR #10 (object `3160fd7d` → `449c6faf`) and after PR #12. **At closeout (dated fact):** tag object `96f19c3f` peeled to `0ace82f6`, then `main`. Whenever the tag trails `main`, the gate's authority check (GitHub `main` = peeled tag = checker HEAD) reports `failed=authority` until the next reviewed move. CAND `a21eeb05` is unchanged. Release and R6 **NO-GO**.
- **352:** weekly verification captured for 25 Nov and 2 Dec, with backups and linked pulls (`SCHEDULED-COPY-VERIFIED`). Only D-HO-7 at R7 remains (on or after 7 Jan).
- **351, the scheduling loop is removed ([PR #12](https://github.com/stuv1983/afldb/pull/12), tested `d2515d58`; MERGED as `0ace82f682795985b17542363b7c396896c4af7b` after Astra's FAIL at `eca6fd06`, FAIL at `19dea057` and PASS at `7918ef7b`; not installed).** The pre-review check found no blocking defect (record §7); the merge, verdicts and tag are in record §6.
  - **Tag, at closeout (dated fact):** annotated `afldb-gate-reviewed` was object `96f19c3f`, peeling to the merge `0ace82f6`, then `main`.
  - **Deferred:** QBS-7 (checker message) to the next re-pin; QBS-2 (row 0 pend text) to the next re-dating. The PASS approves no installation, endpoint, date or release.
  - **The loop:** candidate qualification (`candidate-g0`) went through the release gate's dated rule, so evidence could only be collected on a sitting date, and a sitting needs a qualified endpoint first. Finding HIGH QBS-1.
  - **The fix:** the G0 core accepts any real date that is today in Melbourne, and `candidate-g0` any real date in 2026–2030. The release `g0` rule still accepts only the dated sitting. Re-dating for a sitting then needs no bundle reinstall.
  - **DEV:** wrapper 89/89; negative control at `c3823de1` 12/89 fail as expected; zone check over 1,826 days; container run `qbs2` PASS.
  - **Trace:** `docs/v2/evidence/qualify-before-sitting-20261204/README.md`.
- **357, F-09 DONE: [PR #11](https://github.com/stuv1983/afldb/pull/11) merged** as `02f9b85d` (parents `37aeb72a` + reviewed head `b0019349`), not installed. `tools/maintenance/prune-not-found.sh` with `tests/prune-not-found.test.ts` passed 6/6 on DEV Linux. The independent review (Fable, not Astra) failed `9e544e14` on MED F-001, because sitemap route metas are pretty-printed (`"status": 404`) and were never matched. It passed after the fix at `b0019349`. A dry run on DEV's real serving tree now lists the sitemap 404. Still needed before the beta gate is turned off: an installed bound and a disk alert. 357 closes on the owner's acceptance.
- **USB backup: PUBLISHED and verified (owner, 12:47:54 AEDT, `PUBLISH_OK`).** `/mnt/backup/afldbBackup(4-12)/afldb_prod-20261204-121012.dump` on `/dev/sdg1` (UUID `4bc4fb8d…`), 30,024,641 B. Source and direct USB readback have the same SHA-256 `951e6e82…1b80`; the sidecar passed; `pg_restore --list` exited 0 for `afldb_prod`. The staged copy with that digest restored fully with 12/12 parity. This is manual recovery evidence only: not a scheduled receipt and not endpoint qualification. Preserve the dump, its sidecar and the staged copy.
- **Reconciliation (record §6):** none of the nine meets its closure criterion. Each waits on an operational event, an owner decision or an existing calendar condition. For 351, the owner nominates an independently administered AFLDB machine as the off-host endpoint, which stays unassigned until then.

Earlier, **2 December 2026 (evening), dated packet; the 2 Dec sitting is NO-GO** (branch `claude/successor-packet-dated-20261202`, draft PR; not reviewed, not approved, not installed).
- **Open issues (9):** 332, 348, 350, 351, 352, 357, 362, 367 and 376.
- **351:** the packet is dated for 2026-12-02 21:00–23:00 (cutoff 22:00, restart 22:05): SREV4 = REV `3ba4f3ea`, manifest `3549d933…`, `P_VERIFY` `1064e016…`, `P_BUNDLE` `4f80528e…`, rehearsed on DEV. The 2 Dec sitting is **NO-GO**: no qualified off-host endpoint and so no qualifying 2 Dec off-host receipt; Astra's review, the bundle reinstall, merge/tag and the approval also unmet ([record](docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-20261202.md)). Release and R6 stay **NO-GO**; production untouched.
- **Owner actions, in order:** nominate and qualify the off-host endpoint (with a genuine scheduled 03:10 transfer); choose a replacement date, which means re-dating (new bytes and pins, reruns, Astra's review, approval); reinstall the verify bundle; §6 approval; merge by merge commit, move the tag, check out `main`; sitting.

**Earlier — 2 December 2026, dated successor packet** (branch `claude/successor-packet-dated-20261202` from `main` = `d28d7160`, the merge of PR #7; in preparation; unapproved).
- **Open issues (9):** 332, 348, 350, 351, 352, 357, 362, 367 and 376.
- **351:** Astra gave OVERALL: PASS for the prepared, unapproved packet at `585a606d` and confirmed CAND `a21eeb05`. The dated revision reads PREP on the day (RUNBOOK §0a: `main` = peeled `afldb-gate-reviewed` = the clone's `origin/main` and `HEAD`; `SREV4` and CAND ancestors; the manifest at PREP = the §0 pin), so no commit carries the previous merge SHA. Release and R6 stay **NO-GO**; production untouched.
- **Owner inputs needed:** sitting date (window 10:30–12:30 proposed); off-host endpoint nomination and qualification with a genuine scheduled 03:10 transfer; the re-dated verify bundle's approved installation; Astra's review of the dated revision; the §6 approval; then merge by merge commit, move the tag, check out `main` in the clone.

**2 December 2026, D4 amended** (branch `claude/successor-packet-d4-20261201`; [draft PR #7](https://github.com/stuv1983/afldb/pull/7); unapproved).
- **Open issues (9):** 332, 348, 350, 351, 352, 357, 362, 367 and 376. **378 RESOLVED** (owner adopted `a21eeb05`; PR #8 merged, `main` = `1175f212`, tag moved under a lease; typecheck 0 errors on DEV).
- **351:** the successor packet is re-pinned to CAND `a21eeb05` (Astra r1, answering Astra's three MED findings on `afe99c12` and LOW R2-008/R2-012, then the row 0 whole-file approval round after the review of `576b0ba2`: SREV4 `1ccc333f`, manifest `834afaa9…`; earlier `b95e0940`, re-pin r2 `59a39c20`) with the six PR #7 findings, the review's MED findings and Astra's findings fixed and proved on DEV ([evidence](docs/v2/evidence/release-18a018d6-successor-20261201/evidence/README.md) runs 36–39 at `15d8c410`: rehearsal 437/0, Phase 4 20/20, §0 13/13, printed 50/50). Release and R6 stay **NO-GO**; production untouched. Every row STOPs before a production change while an input is pending (row 0 `r1-ready.sh`; `SITTING_DATE` and window literals).
- **Owner inputs needed:** sitting date and window; verify-bundle re-dating and reinstall; off-host endpoint qualification; approval statement; Astra review; after a merge-commit merge of PR #7, move `afldb-gate-reviewed`.

Earlier:

**1 December 2026, D4 successor packet** (branch `claude/successor-packet-d4-20261201` from `dbbfc524`; draft PR; unapproved).
- **Open issues (10):** 332, 348, 350, 351, 352, 357, 362, 367, 376 and **378 (new)**.
- **351:** the successor packet for CAND `18a018d6` is prepared and DEV-rehearsed (SUCC4 13/13, Phase 4 15/15, release 192/0); [evidence](docs/v2/evidence/release-18a018d6-successor-20261201/evidence/README.md). P3 STOPs on 378 and P4 on the PENDING window. Release and R6 stay **NO-GO**; production untouched; tag not moved.
- **378 (Medium, release/tests):** `18a018d6` fails `npm run typecheck` (five TS2345 in `tests/deploy-release.test.ts`; vitest 64/64). **2 Dec:** owner chose a fixed candidate. Proposed `a21eeb05` (test-only, `release.mjs` unchanged; [draft PR #8](https://github.com/stuv1983/afldb/pull/8)) passes on DEV: typecheck exit 0, vitest 64/64; contrast `18a018d6` still has 5 errors. **Next:** review, owner D4 amendment, merge-commit merge, packet re-pin.
- **Owner inputs needed:** 378 (adopt `a21eeb05` by amending D4, then merge PR #8); sitting date and window; verify-bundle re-dating and reinstall; off-host endpoint qualification; approval statement; Astra review; after a merge-commit merge, move `afldb-gate-reviewed`.

Earlier:

**27 November 2026, closeout** (branch `claude/closeout-20261127` from `cdeaf31f`; local, pending Astra's review of R6 r3).
- **Resolved today:** 368 (owner D1/D2), 374, 375 and 377 (owner confirmation).
- **Open issues (9):** 332, 348, 350, 351, 352, 357, 362, 367 and 376.
- **Production:** serves `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`.
- **Release 17822b29:** the Tue 24 Nov attended release was approved and run, and ended **DEFERRED before promotion**. G0 to P3b passed, and P4 refused at its 11:30 cutoff when the owner's "go" came at 12:50. The [sitting record](docs/v2/evidence/release-17822b29-20261124/SITTING-20261124.md) and approval are now in this branch (`SHA256SUMS-SITTING`). Re-releasing needs re-prepared scripts (the P4 cutoff is hard-coded to 2026-11-24), a new owner-approved window and that day's G0 exit 0.
- **R6 (Wed 25 Nov):** did not run and is NO-GO; see 351.
- **Draft PR 5, 1 Dec: OPEN 1 CLOSED.** Astra CLOSED OPEN 1 (release case 3) at `45e75c83` after verifying the retained DEV evidence against the delivered Git blobs. No Astra repository finding on PR 5 is open: OPEN 2 (F1) closed at `8755136d`, and the r14/r15 MED and LOW items closed through `378a9c65` and `45e75c83`. The r14 and r15 residuals and the three limits she accepted at `378a9c65` stay as stated. ISSUE-351 stays OPEN for its operational work (Phase 4, off-host qualification, re-dating, the attended reboot); R6 and the production release stay NO-GO. **Owner decisions, 1 Dec (later the same day):** D1 DONE: PR 5 was merged with a merge commit, so `main` is `18a018d6` (parents `17822b29` and `41ac1e59`), and the annotated tag `afldb-gate-reviewed` (object `fa12bcb8`) peels to it. D2 APPROVED: the four evidence-freshness limits (3 h, 1 h, 10 min, 5 min) are accepted unchanged, as policy values and not measurements. D4 APPROVED: `18a018d6` replaces `17822b29` as the release candidate. This authorises only preparing and reviewing a successor packet re-pinned to it. Next: that packet and a re-dated verify bundle (the gates accept 24–29 Nov only), then the live prerequisites listed in the ISSUE-351 section. Record: PR 5 §18.
- **Draft PR 5, r9 (28 Nov, PROPOSED; tested `0c8de418`):** Astra's three merge blockers fixed: independent (owner-qualified) off-host G0b evidence, enforced by the wrapper (none qualified, so G0 STOPs); release G0 and NG-PRE GO only on `GATE ACCEPT` over saved post-Phase-4 evidence; exact Phase 4 entry and back-out. Astra re-review pending; see 351 and 352.
- **Draft PR 5, r8 (28 Nov, PROPOSED; tested `12e46305`):** privileged work is routed through an independent admin path (console as root or `afldb-admin` with its own key); [OWNER-PROCEDURE](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md) with read-only checks; installer guard; the backup service pinned whole. All three harnesses PASS; independent review rounds 1-3 no CRIT/HIGH/MED; Astra pending. MED-2/MED-3 stay open on **F1** (owner Phases 0-4) and owner installation; streamanator's arm is root-equivalent (owner decision for G0B); see 351 and 352.
- **Draft PR 5, r7 (28 Nov, PROPOSED; review round 1 fixed at `7d693020`):** sealed backup production (MED-3) and an owner verifier independent of arm (MED-2) are implemented and rehearsed on real systemd; the independent review's F2-F5 are fixed and both harnesses PASS. MED-2/MED-3 stay open on **F1** (root on production is reached through arm's login: an owner decision on a separate root path) and owner installation; see 351 and 352.
- **Draft PR 5, r5 (27 Nov, PROPOSED):** Astra's two remaining blockers are fixed: the handoff parser, and backup attribution, which is fail-closed until the prospective `scheduled-backup.sh` is installed. Astra re-review pending; see 351 and 352.
- **Owner availability:** the owner is on leave 26 Nov 2026 to 6 Jan 2027, so dated work resumes on or after 7 Jan unless an alternate operator is named.
- The 23 November paragraph below is historical.

| Issue | Current action (27 November 2026, closeout; rows 348, 352, 357, 362, 367 and 376 updated 4 December 2026) |
|---|---|
| 332 | R2 is installed and its alarm email accepted (22 Nov). Keep pending: G0 (the 2027 season opened on production through 350, due by 2027-03-10; not the release gate of the same name), G0c (the first nightly after G0 with no `season_row_missing` HALT) and the later G1–G7 seasonal reviews. Neither may slip to Opening Round (2027-03-17). |
| 348 | Fixes are published in `17822b29` and verified. Remaining, each under its own approval: the refreshed and re-sealed January rehearsal; and the production write decision. Tue 12 Jan 2027 11:00 is reserved for the attended load (owner availability; it must finish before the R8 capture). |
| 350 | The R8 draft is approved, and the opening is proposed for Tue 23 Feb 2027 11:00 inside D-350-1's window (2027-02-15 to 03-03). Capture and plan run a few days before the opening (proposed 19 Feb), after the 17822b29 promotion and the 348 load, with R and the pins re-derived. Then execution approval, G0, and G0c on the next nightly. |
| 351 | **Current (4 Dec):** see "Current state — 4 December" in the ISSUE-351 section below. **Stu's immediate action: nominate an independently administered AFLDB endpoint.** Dated history follows. **R6 is NO-GO.** **2 Dec (evening), dated packet; the 2 Dec sitting is NO-GO:** dated for 2026-12-02 21:00–23:00 (cutoff 22:00, restart 22:05); SREV4 = REV `3ba4f3ea`, manifest `3549d933…`, `P_VERIFY` `1064e016…`, `P_BUNDLE` `4f80528e…`; rehearsed on DEV; not reviewed, not approved, not installed. NO-GO: no qualified off-host endpoint and so no qualifying 2 Dec off-host receipt; review, reinstall, merge/tag and approval also unmet ([record](docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-20261202.md)). Next (owner): endpoint nomination and qualification incl. a genuine 03:10 transfer; a replacement date and its re-dating; Astra review; reinstall; approval; merge, tag, sitting. **Earlier, 2 Dec (dated successor packet, in preparation on `claude/successor-packet-dated-20261202`; unapproved):** Astra gave OVERALL: PASS for the prepared, unapproved packet at `585a606d` (merged as `d28d7160`) and confirmed CAND `a21eeb05`; PREP is no longer a literal (RUNBOOK §0a reads and verifies `main` = peeled tag = clone HEAD on the day; rows 0, 3 and 5 require it). Next: the sitting date, the dated literals and re-dated G0 verify packet, DEV rehearsal, Astra's review of the dated revision, then the owner's approval. **2 Dec (D4 amended):** packet re-pinned to CAND `a21eeb05`, PREP `1175f212`, SREV4 `1ccc333f` (Astra r1 with the row 0 whole-file approval round; manifest `834afaa9…`; earlier `b95e0940`, re-pin r2 `59a39c20`); the six PR #7 findings and Astra's three MED findings on `afe99c12` fixed and DEV-proved; owner inputs and Astra re-review pending. **1 Dec:** Astra CLOSED OPEN 1 (release case 3) at `45e75c83`; no Astra repository finding on PR 5 is open; 351 stays open for its operational work; next D1, D2, D4 (Stu). See the 351 section. **r9 (28 Nov; Astra's three merge blockers; tested `0c8de418`; R6 NO-GO; nothing installed, production not contacted):** (1) the arm-attested G0b option is withdrawn and the wrapper enforces an owner-qualified off-host endpoint with scheduled-transfer evidence; no endpoint is qualified, so G0 STOPs even on a matching streamanator PASS; (2) Phase 3 VERSION PASS is a diagnostic and release G0 / NG-PRE are GO only on `GATE ACCEPT … GO` over saved post-Phase-4 evidence (owner checks PASS, both re-verifications, a later version check, the gate verdict, same boot, fresh); (3) Phase 4 entry admits only the `%sudo` membership or an explicitly disposed rule and backs out exactly. DEV: wrapper 33/33, verify harness 12/12, acceptance 49/49, Phase 4 fixtures 25/25, procedure harness PASS; independent review: no CRIT/HIGH, R9-F-1..F-5, F-11, F-12 fixed; Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/README.md)). Next: Stu qualifies an off-host endpoint (QUALIFY-OFFHOST.md), then OWNER-PROCEDURE Phases 0-4. **r8 (28 Nov; tested `12e46305`; MED-2 and MED-3 stay OPEN on F1 plus owner installation; nothing installed, production not contacted):** every privileged install, maintenance and rollback step is routed through the console as root or a separate `afldb-admin` account with its own key, with bundle bytes and digests only from the owner's workstation clone; [OWNER-PROCEDURE](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md) establishes and verifies that path before any change to arm's access, with read-only checks (arm's sudo, other root routes, PostgreSQL role privileges, protected paths); the installers refuse an arm-descended root session and `sealed_origin_install` pins the whole backup service. Backup (15), verifier (10; A-2 `backup-origin=attributed`, whole A-2 STOP exit 1 on the 25 Nov date gate) and procedure harnesses PASS; independent review rounds 1-3: no CRIT/HIGH/MED, Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/README.md)). New: streamanator's arm is root-equivalent (sudo/docker/lxd), so G0B is not independent until the owner decides. Next: owner Phases 0-4. **r7 review round 1 (28 Nov; tested `7d693020`; MED-2 and MED-3 stay OPEN, now on F1 plus owner installation):** the independent review of `2136f102` found F1 (HIGH, owner decision: root on production is reached through arm's login, so both guarantees hold only with a root path that does not pass through it, i.e. the console or a separate admin account; `sudoers` unchecked), F2-F3 (MED) and F4-F5 (LOW). F2-F5 and the INFO items are fixed (sanitised and neutralised relays, seal `/4` with a recomputed catch-up label, completion record, bounded root reader); backup harness 13/13 and verifier harness 7/7 PASS at `7d693020` (RID `t7d693020`), including production timer timing and the reviewer's forged-comment attack. Still open: F1, whether arm's PostgreSQL role is a superuser, owner installation. [Record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md). Earlier:  MED-3: a system account `afldb-backup` produces the nightly dump, and a root `ExecStartPost` seals and publishes it root:afldb-backup-read 0440. The gate rule `sealed_origin` reads root facts only and names catch-up dispatches. MED-2: G0 and A-2 GO evidence is now only the owner-path verdict (`afldb-verify-call.sh g0|a2`, account `afldb-verify` with a forced command and Stu's own key); verdicts printed by arm-run scripts are information only. Tested `5c2c2280`, pins at `bfa09946` (R6 manifest `426c07ff…`, release `SHA256SUMS` `52900a0e…`, gate comments only). Rehearsed on real systemd: backup 10/10 scenarios, verifier 6/6 (G0 PASS; A-2 STOP on the dated fixture and container, with backup attribution positive), driver proof PASS, release rehearsal 92/0, the new unit case 46/46. The root facts reader is flagged for the reviewer. Installation must precede the qualifying 02:20 backup ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md)). **r6 (28 Nov, PROPOSED; Astra re-review pending; nothing installed or run on production):** backup origin now rests on a root-owned attestation record written by an `ExecStartPost=+` writer while the timer's start job is live, binding the invocation and the dump's name and full sha256 (hashed as arm); the arm-writable `trigger:` line is no longer read and `scheduled-backup.sh` is back to the production bytes. Until the writer is installed both G0 and A-2 STOP with "scheduled origin unproven". Real-systemd callers (unchanged G0 and A-2, ten scenarios) all as expected; G0 still runs as arm, so its printed verdict is not independent of arm's login environment (owner decision, MED-2), and an arm process can substitute the dump in-run before the sidecar is written, so a PASS does not prove the bytes are tonight's dump (owner decision, MED-3) ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r6-20261128/README.md)). The 25 Nov window lapsed unused. The pinned parser (`92c1809b…`) passed the Tuesday handoff lines, but the release was deferred when P4 refused at its cutoff check, and whether that is "a confirmed deferral before P4" (APPROVAL:9) is unresolved: the owner treats it as ambiguous, so the handoff input is unsettled. **Needed:**<br>- a ruling, or the next release's handoff lines;<br>- re-dating `r6-pre-verify.sh:272`, with a new pin;<br>- Astra's PASS at that commit;<br>- a new approval;<br>- the day's own backup, pull and 03:30 verification (a Wednesday), with console and recovery checks.<br>R7 is on or after 7 Jan 2027.<br>**r5, 27 Nov (PROPOSED; draft PR 5; Astra re-review pending):** Astra's two blockers at `f92d6e29` are fixed at tested `5553ecaf`, with pins at `7705c18e` (R6 manifest `182efbb6…`, release `SHA256SUMS` `14f0f89f…`). (1) A rollback interrupted after the link switch can no longer certify `released`. (2) G0 and A-2 require the backup run's own timer trigger record and otherwise STOP with "scheduled origin unproven". That record comes only from the prospective `scheduled-backup.sh`, which is not installed, so **no G0 or A-2 can PASS until the owner installs it**. Verified on DEV and independently challenged ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r5-20261127/README.md)). |
| 352 | **4 Dec: weekly verification captured** for 25 Nov (journal "verify ok … restored and proven", 9/9 parity) and 2 Dec (`Result=success`, `ExecMainStatus=0`, 9/9 parity), with backups and linked 03:10 pulls (`SCHEDULED-COPY-VERIFIED`). **Next:** D-HO-7 at R7 (on or after 7 Jan). **The Tuesday 24 Nov scheduled copy is VERIFIED** (G0, verifier exit 0). **r9 (28 Nov; Astra's three merge blockers; tested `0c8de418`; R6 NO-GO; nothing installed, production not contacted):** (1) the arm-attested G0b option is withdrawn and the wrapper enforces an owner-qualified off-host endpoint with scheduled-transfer evidence; no endpoint is qualified, so G0 STOPs even on a matching streamanator PASS; (2) Phase 3 VERSION PASS is a diagnostic and release G0 / NG-PRE are GO only on `GATE ACCEPT … GO` over saved post-Phase-4 evidence (owner checks PASS, both re-verifications, a later version check, the gate verdict, same boot, fresh); (3) Phase 4 entry admits only the `%sudo` membership or an explicitly disposed rule and backs out exactly. DEV: wrapper 33/33, verify harness 12/12, acceptance 49/49, Phase 4 fixtures 25/25, procedure harness PASS; independent review: no CRIT/HIGH, R9-F-1..F-5, F-11, F-12 fixed; Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/README.md)). Next: Stu qualifies an off-host endpoint (QUALIFY-OFFHOST.md), then OWNER-PROCEDURE Phases 0-4. **r8 (28 Nov; tested `12e46305`; MED-2 and MED-3 stay OPEN on F1 plus owner installation; nothing installed, production not contacted):** every privileged install, maintenance and rollback step is routed through the console as root or a separate `afldb-admin` account with its own key, with bundle bytes and digests only from the owner's workstation clone; [OWNER-PROCEDURE](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md) establishes and verifies that path before any change to arm's access, with read-only checks (arm's sudo, other root routes, PostgreSQL role privileges, protected paths); the installers refuse an arm-descended root session and `sealed_origin_install` pins the whole backup service. Backup (15), verifier (10; A-2 `backup-origin=attributed`, whole A-2 STOP exit 1 on the 25 Nov date gate) and procedure harnesses PASS; independent review rounds 1-3: no CRIT/HIGH/MED, Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/README.md)). New: streamanator's arm is root-equivalent (sudo/docker/lxd), so G0B is not independent until the owner decides. Next: owner Phases 0-4. **r7 review round 1 (28 Nov; tested `7d693020`; MED-2 and MED-3 stay OPEN, now on F1 plus owner installation):** the independent review of `2136f102` found F1 (HIGH, owner decision: root on production is reached through arm's login, so both guarantees hold only with a root path that does not pass through it, i.e. the console or a separate admin account; `sudoers` unchecked), F2-F3 (MED) and F4-F5 (LOW). F2-F5 and the INFO items are fixed (sanitised and neutralised relays, seal `/4` with a recomputed catch-up label, completion record, bounded root reader); backup harness 13/13 and verifier harness 7/7 PASS at `7d693020` (RID `t7d693020`), including production timer timing and the reviewer's forged-comment attack. Still open: F1, whether arm's PostgreSQL role is a superuser, owner installation. [Record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md). Earlier:  MED-3: a system account `afldb-backup` produces the nightly dump, and a root `ExecStartPost` seals and publishes it root:afldb-backup-read 0440. The gate rule `sealed_origin` reads root facts only and names catch-up dispatches. MED-2: G0 and A-2 GO evidence is now only the owner-path verdict (`afldb-verify-call.sh g0|a2`, account `afldb-verify` with a forced command and Stu's own key); verdicts printed by arm-run scripts are information only. Tested `5c2c2280`, pins at `bfa09946` (R6 manifest `426c07ff…`, release `SHA256SUMS` `52900a0e…`, gate comments only). Rehearsed on real systemd: backup 10/10 scenarios, verifier 6/6 (G0 PASS; A-2 STOP on the dated fixture and container, with backup attribution positive), driver proof PASS, release rehearsal 92/0, the new unit case 46/46. The root facts reader is flagged for the reviewer. Installation must precede the qualifying 02:20 backup ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md)). **r6 (28 Nov, PROPOSED; Astra re-review pending; nothing installed or run on production):** backup origin now rests on a root-owned attestation record written by an `ExecStartPost=+` writer while the timer's start job is live, binding the invocation and the dump's name and full sha256 (hashed as arm); the arm-writable `trigger:` line is no longer read and `scheduled-backup.sh` is back to the production bytes. Until the writer is installed both G0 and A-2 STOP with "scheduled origin unproven". Real-systemd callers (unchanged G0 and A-2, ten scenarios) all as expected; G0 still runs as arm, so its printed verdict is not independent of arm's login environment (owner decision, MED-2), and an arm process can substitute the dump in-run before the sidecar is written, so a PASS does not prove the bytes are tonight's dump (owner decision, MED-3) ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r6-20261128/README.md)). Remaining: one captured scheduled weekly verification restore with its backup and pull (any Wednesday 03:30 run; 25 Nov counts if read), and D-HO-7 at R7.<br>**r5 (PROPOSED):** the 24 Nov G0 PASS used the earlier rule, which a manual start 3 s after a failed timer run would also satisfy. Proving a dump's timer origin now needs the trigger record from the prospective `scheduled-backup.sh` (`bab61796…`, not installed; production runs `234fca6a…`). Owner steps: install, probe `Job.ActivationDetails`, confirm one `trigger:` line after a 02:20 run ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r5-20261127/README.md), §5). |
| 357 | R4 deny installed and probes passed (22 Nov). **F-09 done 4 Dec:** the prune script is in `tools/maintenance/` with a Linux-tested test (PR #11 merged, `02f9b85d`; not installed). Owner operational acceptance remains open; retain the beta gate until a cache bound (an installed prune job or allow-lists) and a disk alert exist. |
| 362 | Trace masking is published and reviewed. It ships with the next application release, the successor release of CAND `a21eeb05` (inert on production). Remaining: the R5 earliest disposal review, on or after Thu 7 Jan 2027, and its separate disposal decision. |
| 367 | The correction is test-verified, but §5 production acceptance did not run, because the release was deferred. **Next:** the successor release of CAND `a21eeb05` (ISSUE-351) with that day's G0, once an off-host endpoint is qualified and a date is chosen; then promotion and §5. P1 found no unaccepted years, so the control uses the test evidence. |
| 376 | The correction is verified by Astra's two-worker run. **Next:** the same successor release, then §5. |

Earlier, **23 November 2026, release record (late).** Open issues: 332, 348, 350, 351, 352, 357, 362, 367, 368, 374, 375, 376 and 377. **Published:** `origin/main` = `17822b29e6de2b6248cd7ada4221800fd81e0003` (owner-approved fast-forward from `ae51cd8d`, 33 commits; `git ls-remote` 21:29 AEDT). **Not deployed:** production still serves `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`. **Independent review complete.** Astra's final verdict, on 69538980: application READY FOR ATTENDED APPLICATION RELEASE, technically; the push was HOLD on the ISSUE-368 race harness only, since addressed by `bd50bde8`/`635d4df2` (tests only; no written independent check of 17822b29 itself, whose application tree equals 69538980's); Wednesday NO-GO. The attended release is prepared but not approved or executed: [runbook](docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md), proposed Tue 24 Nov 10:30–12:30 AEDT, promotion by 11:30, restart by 11:35, gated on Tuesday's 03:10 copy (exit 0). Wednesday's reboot remains NO-GO pending its own evidence. Whatever Tuesday's outcome, it also needs Astra's PASS on the R6 r2 amendment (review fixes at `7af24a74`, local, not pushed).

Earlier, **23 November 2026 Astra follow-up.** The current open issues are 332, 348, 350, 351, 352, 357, 362, 367, 368, 374, 375, 376 and 377. The owner-approved helpers were installed on streamanator. Monday was copy verified, scheduled origin unproven. Tuesday’s dispatch is separate. Candidate push and application release hold. Wednesday’s reboot remains NO-GO. [Evidence](issues/reviews/AFLDB-ASTRA-FOLLOWUP-2026-11-23.md).

| Issue | Historical action (23 November 2026, release record; superseded by the 27 November table above) |
|---|---|
| 332 | R2 installed; first scheduled :17 run and alarm email accepted Sunday. Keep G0 (2027 opening) and G0c (first nightly without HALT) pending, plus the later G1-G7 seasonal reviews. Do not defer G0/G0c to Opening Round. |
| 348 | Fixes published in `17822b29` and verified by the independent re-review. August's validate-only case passed (5,057 persons, 6,810 picks). Remaining: an independently reviewed September digest before any direct September import; the January rehearsal and the production write decision (separate approvals). Not part of Tuesday's release. |
| 350 | R8 draft approved: capture Fri 19 Feb 2027; proposed opening Tue 23 Feb 2027 11:00 AEDT. Obtain execution approval for the refreshed plan/revision/write set/window, perform G0 and observe G0c on the first nightly (24 Feb if opened 23 Feb). |
| 351 | **R6 r3 amendment required for every Tuesday outcome** (tested `9a9a01c1`, manifest `2c7ee8e2…`; local branch `claude/r6-review-fixes-r3-20261124`; supersedes r2 `7af24a74`/`53b8cb10…`). A-2 keeps the read-only `release.mjs status` gate and also requires the live InvocationID to equal the owner-attested one from the Tuesday sitting record (`r6-tuesday-handoff.sh`). Staging and re-check enforce exact contents and the manifest pin. F-4 executes the hashed helper bytes behind the arm@afldb-prod guard. Rehearsed: 25 containers OK, suite 162/0, negatives STOP, driver proof PASS ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r3-20261124/README.md)). **Next: Astra re-review PASS on r3 before the reboot, else NO-GO.** Mapping unchanged: accepted `17822b29e6de-<BUILD_ID>`; rollback verified or deferred `7d92042fd110-XWruOm_9nLCSMY8nGPqYU`. Wednesday's restore must match the scheduled verification service journal record, dump, state and database comment. Functional revalidation requires worker identities 1 and 2. Remaining: Wednesday's own backup, attributable copy, verification restore and attended recovery checks; the reboot stays NO-GO until then. |
| 352 | Reviewed helpers installed on streamanator. The installed bytes equal the 17822b29 kits (re-checked 23 Nov). Monday is copy verified, scheduled origin unproven (verifier exit 10, re-run 23 Nov). The corrected backup state and password code is published in `17822b29`. It first runs on production after Tuesday's fast-forward: Wed 02:21 and 03:36. Remaining: Tuesday 03:10 scheduled copy exit 0 (release gate G0); Wednesday's backup, 03:10 copy and 03:36 verification restore; D-HO-7 for R7. |
| 357 | R4 deny installed and probes passed Sunday. Owner operational acceptance remains open; retain beta gate until a cache bound and disk alert exist, with F-09 prune validation. |
| 362 | Trace masking published in `17822b29` and reviewed. It ships with Tuesday's release but stays inert on production, where tracing is off (P1 records the count). Remaining: the R5 retention review on 7 Jan 2027 and its separate disposal decision. |
| 367 | Fix published in `17822b29`, not deployed. Independent review: the matched 17-case regression failed 6/17 on base and passed 17/17 on the candidate. After publication, both workers' first revisit answered 200/MISS, with "no measured basis for a one-hour stale-404 allowance". That answers the first-revisit question on the tested configuration. Remaining: production release acceptance (release runbook §5): 2026 pages unchanged; genuine 404; live unaccepted-year controls from P1, or the existing test evidence when there are none. |
| 368 | Fix and race-harness guards published in `17822b29` (owner-approved push). Independent review: the actual loader preserved the concurrent season. The push was HOLD only on the race harness, addressed by `bd50bde8` and `635d4df2`, with no written independent check of that successor. Remaining: the owner confirms `EXPECTED_SEASON_KEYS` as the authority, with its reviewed 2027 rollover edit, and decides on the deferred in-transaction subset check. The loader is not run by Tuesday's release. |
| 374 | Fix published in `17822b29`. The independent re-review verified it by direct entry-point runs. Remaining: no technical criterion; resolve on the owner's confirmation. `dev` and `prod` targets deliberately unchanged. |
| 375 | Fix published in `17822b29`. The independent re-review verified it. Remaining: no technical criterion; resolve on the owner's confirmation. |
| 376 | Fix published in `17822b29`, not deployed. Independent review: the authenticated `POST /admin/awards/revalidate` answered 200, and both workers' first requests were MISS with the medal moved from old player 79 to new player 80. Remaining: production release acceptance. No production award change is in the release, so the live check covers only the unchanged season-only fan-out. LOW: unseasoned corrections and other publication flows stay acting-worker-only. |
| 377 | Fix (test-only) published in `17822b29`. The independent re-review verified it. Remaining: no technical criterion; resolve on the owner's confirmation. LOW: other silent early returns remain elsewhere in the file. |

## Historical summaries and detailed issue records


**Current state, 22 November 2026 (sittings A1 and A2 RUN today, Sunday, attended; local branch `claude/backlog-20261122`; `origin/main` = `ae51cd8d`; commits local, unpublished).**
Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md). **A1 PASSED (one owner-waived probe exception): release `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` is serving production**
(restart 14:42:40, InvocationID `342040625f6d4012a35d598dfbf9afe6`; env counts 1/1 in the primary and both workers; season refresh 2/2 workers; 8/8 fresh-connection heads on both pages; no rollback). **AFLDB-ISSUE-371 and AFLDB-ISSUE-372 RESOLVED.**
**A2:** R1 installed; R2 key, first run and **cron r2 (first scheduled run 15:17:01 OK)**; R3 units, attended backup and restore verification, timers (**next backup Mon 23 Nov 02:21:25; first Wednesday verification Wed 25 Nov 03:36:35**), first off-host copy verified and restored,
**cron r3 installed (first pull Mon 23 Nov 03:10 AEDT)**; R4 combined Caddyfile live and probes PASS; R5 pre-fix logs retained with restricted access (re-verified). **New defect fixed locally:** `offhost-pull.sh` read the backup stamp as UTC (it is Melbourne time) and would have quarantined every nightly dump; 42/42 tests, installed `a3775aea…`.
Still open: the R6 reboot (separate approval, Wed 25 Nov 10:00); the scheduled-run criteria of 352; the 7 Jan 2027 retention review; the ISSUE-348 load and the 2027 opening (separate approvals). Seven open issues: 332, 348, 350, 351, 352, 357 and 362.

**Earlier state, 22 November 2026 (backlog run e, owner decisions round 4 of 22 Nov; local branch `claude/backlog-20261122`, unpublished: `origin/main` = `da4cc0c4`; the push is the main session's).**
Record: [DECISIONS-20261122e.md](docs/v2/evidence/backlog-20261121/DECISIONS-20261122e.md). **R6 APPROVED** for Wed 25 Nov 10:00-11:00 AEDT (fallback
14:00-15:00): [runbook](docs/v2/evidence/backlog-20261121/ATTENDED-PLAN-R6-20261125.md), NO-GO by default, GRUB option B, scripts in `r6-20261125/`;
[advisories re-verified](docs/v2/evidence/backlog-20261121/r6-20261125/ADVISORY-VERIFICATION.md) (run d correct). **R5 APPROVED** (retention; owner re-verify +
inventory in A2; 7 Jan 2027 = earliest disposal REVIEW). **348:** the owner's eight columns = groups (a)-(e); (f)-(k) to confirm; per-group
detection before/after COMMIT; `afldb_backup` read access **verified on production** (one read-only session, PASS); refresh procedure;
Tue 12 Jan 2027 11:00 **PROPOSED**. **R2:** hourly kept, one email/hour accepted; first scheduled run verified in A2. T-1 kept; R4 under
T-1 = 11:00-11:20 after P6 (ends about 10:45-10:48). Eight open issues: 332, 348, 350, 351, 352, 357, 362 and 372.

Round 5 (22 Nov): origin/main = `ae51cd8d913a7523dd89fb638279e7f910054b79` (verified; Tuesday PREP). **348:** groups (f)-(k) in the January rehearsal; Tue 12 Jan 2027 11:00 AEDT reserved for the attended load after a refreshed, re-sealed rehearsal; stays open until the load and post-load checks pass ([DECISIONS-20261122f.md](docs/v2/evidence/backlog-20261121/DECISIONS-20261122f.md)).

**Earlier state, 22 November 2026 (backlog run d, owner decisions round 3 of 22 Nov; local branch `claude/backlog-20261122`, unpublished: `origin/main` = `da4cc0c4`).**
Record: [DECISIONS-20261122d.md](docs/v2/evidence/backlog-20261121/DECISIONS-20261122d.md). **A1 timing T-1 APPROVED** (start 09:20 AEDT Tue 24 Nov; PREP = the
owner-confirmed `origin/main` tip, `da4cc0c4` today). **Cron jobs APPROVED** (r2 hourly after its manual run, r3 daily after the first
verified off-host copy; `a2-cron-install.sh`, dry test 54/54). **R5:** pre-fix Caddy logs retained with restricted access in A2;
[expiry options](docs/v2/evidence/backlog-20261121/R5-RETENTION-PROPOSAL.md). **R6:** one read-only production check: two CISA-KEV kernel
CVEs fixed in installed 149, not in running 137, no Livepatch: [reboot before the leave warranted](docs/v2/evidence/backlog-20261121/r6-kernel-check-20261122/README.md),
proposed Wed 25 Nov 10:00 AEDT (owner decides); owner on leave 26 Nov-6 Jan; R7 on or after 7 Jan 2027. **348:**
[digests, drift coverage, load window](docs/v2/evidence/backlog-20261121/issue348-acquisition/LOAD-WINDOW-PROPOSAL.md) (recommended from 7 Jan 2027).
**350:** R8 draft APPROVED; capture Fri 19 Feb 2027. **AFLDB-ISSUE-373 RESOLVED** as an accepted residual (118 findings listed).
Eight open issues: 332, 348, 350, 351, 352, 357, 362 and 372.

**Earlier state, 22 November 2026 (backlog run c, owner decisions round 2 of 22 Nov; local branch `claude/backlog-20261122`, unpublished; no production contact).**
`origin/main` = `731a5025` (the main session pushed the run a/b commits). Record: [DECISIONS-20261122c.md](docs/v2/evidence/backlog-20261121/DECISIONS-20261122c.md).
**A1 approved** Tue 24 Nov 2026 10:00-10:30 AEDT (release `7d92042f` for 371/372; the owner adds the revalidation env and restarts) and
**A2** 10:30-12:00 (R1; R2 key + first manual run only; R3; R4): [runbook](docs/v2/evidence/backlog-20261121/ATTENDED-PLAN-A1-A2-20261124.md) with scripts in
`docs/v2/evidence/backlog-20261121/a1a2-20261124/`, [fresh-session prompt](docs/v2/evidence/backlog-20261121/FRESH-SESSION-PROMPT-A1A2.md); `RC-371-372.md` corrected (build pins by
`git archive`; checkout ff to `7d92042f`, not `origin/main`). Both cron lines stay separate, unapproved steps. **348:** F-1 accepted; F-2
[decision-ready review](docs/v2/evidence/backlog-20261121/issue348-acquisition/F2-DECISION-REVIEW.md) (no identity-linkage change; plan unchanged); the load is a
separate approval. **R5** logs retained; **R6/R7** after the owner's return (date unknown; reboot-deferral consequence recorded).
**350:** [R8 draft plan](docs/v2/evidence/backlog-20261121/R8-OPENING-PLAN-2027-DRAFT.md) for Tue 23 Feb 2027 11:00. **373** investigated: all 118 findings are
already approved under G-b; owner chooses between recording the residual and an N7 gate change.
[Open items after each sitting](docs/v2/evidence/backlog-20261121/OPEN-ITEMS-AFTER-SITTINGS.md). Nine open issues: 332, 348, 350, 351, 352, 357, 362, 372 and 373.

**Earlier state, 22 November 2026 (backlog run b, owner decisions 3-7 of 22 Nov; local branch `claude/backlog-20261122`, unpublished; no production contact).**
Run record: [RUN-20261122b.md](docs/v2/evidence/backlog-20261121/RUN-20261122b.md). **AFLDB-ISSUE-363 resolved** (S + P-full: opt-in
tier P `1fd51dae`, G-a/G-b pass on two deterministic builds, tier S unchanged); its G-c re-homed as new **AFLDB-ISSUE-373** (Low).
**348:** F-348-1 executed locally (`7b52c46c`, `552e5e96`): reviewed acquisition pinned by digest, guarded dry run and load
rehearsals on R0 restores, [sealed plan](docs/v2/evidence/backlog-20261121/issue348-acquisition/SEALED-PLAN.md) awaiting approval.
**350/351:** opening Tue 23 Feb 2027 and weekly slot Tue 10:00-10:30 Melbourne recorded as proposed;
[consolidated attended draft](docs/v2/evidence/backlog-20261121/ATTENDED-DRAFT-20261122b.md). **332:** destination the owner's email (SMTP relay),
wrapper dry-tested; test-alarm delivery to the owner's email verified 2026-11-22 (owner confirmed receipt). Nine open issues: 332, 348, 350, 351, 352, 357, 362, 372 and 373.

**Earlier state, 22 November 2026 (backlog run, owner decisions of 22 Nov; local branch `claude/backlog-20261121`, unpublished).**
Run record: [RUN-20261122.md](docs/v2/evidence/backlog-20261121/RUN-20261122.md). **AFLDB-ISSUE-364 resolved** (owner Q8:
merge-time lint ratchet accepted as O-2; criteria verified). **AFLDB-ISSUE-372** option B implemented and qualified locally
(`b40c13ff`, `cf158d60`): the awards follow-up refreshes its season page on every worker; award-season pages are dynamic and need
nothing (F-001); release candidate with the 371 fix and the production env precondition:
[RC-371-372.md](docs/v2/evidence/backlog-20261121/RC-371-372.md). Owner decisions Q1-Q7 recorded in each issue; install kits
R1-R8 (nothing installed on production): [KITS-20261122.md](docs/v2/evidence/backlog-20261121/kits/KITS-20261122.md). Q9
(363 G-1, G-c) presented, not decided. 348: fresh acquisition and guard report prepared on the R0 restore; the CSV-parity
gate blocks a real load (owner question). Nine open issues: 332, 348, 350, 351, 352, 357, 362, 363 and 372.

**Current state, 21 November 2026 (backlog run, local branch `claude/backlog-20261121` from `40fb1c68`).** **AFLDB-ISSUE-371
resolved locally** (`36510bd9`, cherry-picked from `f05172a8`; not published, not deployed): Brownlow publication's
`revalidatePath(path, 'page')` expired a tag no page carries under Next 16; red/green on a DEV 2-worker production build with a
real admin publish ([evidence](docs/v2/evidence/issue371-20261121/README.md)). Its generic residual is new **AFLDB-ISSUE-372**
(Low). Production-operations decisions and approval requests for 332/348/350/351/352/357/362/364 and the retained-artefact
inventory: [OWNER-PACKET.md](docs/v2/evidence/backlog-20261121/OWNER-PACKET.md) (`35a690ea`). Ten open issues: 332, 348, 350,
351, 352, 357, 362, 363, 364 and **372**. Combined tip `2efb81dc` independently verified (typecheck, `lint:gate`, unit and
Brownlow/awards integration equal to the 7R3 baseline, build): [TIP-VERIFICATION.md](docs/v2/evidence/backlog-20261121/TIP-VERIFICATION.md).
Follow-up `7f73f8f9`/`3b79af70` fixed the two LOW 363 residues; `38e154f6` added the ISSUE-372 guard and inventory.

**Current state, 21 November 2026 (Release 7R3 executed; ISSUE-370 RESOLVED; ISSUE-371 opened).** Under approval R7R3
(Sat 21 Nov 17:00–20:30 AEDT) `origin/main` moved to PREP `4f5fc9c9` and production now serves
`c8d4202a4cb3-aATnIlFOIQjq2z5oDdoHC` (promoted 06:05:44Z, owner restart 06:17:12Z). 2026 was attached (one D4 commit, audit 205) and
published by the owner as revision 3 (audit 207) with D-370-1's 14 ineligible ids, after a revision 2 that saved none. A1c,
binding P10d, A3b and the owner's live observation all passed, so **AFLDB-ISSUE-370 is resolved**
([runbook](issues/closed/AFLDB-ISSUE-370.md) §12). New **AFLDB-ISSUE-371** (Low): the newly published `/brownlow/2026` briefly kept
its earlier 404 head. Ten open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364 and **371**. The owner disposes of the retained
backup, data directories and streamanator prod-data copies (sitting record, Outcome).

**Earlier state, 21 November 2026 (Release 7R2 held at P3; ISSUE-370 opened).** The owner held Release 7R2 at P3:
- P0–P2 PASS; P3/P3b built `a3c8c67cc98f-JFf9-hXYa6xoigu5Tw4Hg`;
- **not promoted, no restart**; production still serves `a2e6ea99`;
- its checkout sits at `a3c8c67c`.

The owner disputes the 2026 BV cell "Not yet awarded" and the absence of 2026 from `/brownlow`. **AFLDB-ISSUE-370** is open, with
the fix committed locally (not published) on `claude/brownlow-2026-publication-20261121`, tested commit `c8d4202a`; release packet 7R3 awaits the owner's D-370-1 decision and a fresh attended window. R7R2's acceptance criteria (P10 `after`
text, `/brownlow/2026` 404 control, owner "no 2026 votes" observation) certify the disputed state and must be re-derived. Ten
open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364 and **370**.

**Earlier state, 21 November 2026 (closeout pass).** **Published 2026-11-21:** `origin/main` fast-forwarded `b82a6b04` → `a3c8c67c` (owner-approved; executable tree equal to the qualified `467cd243`). **Not deployed.** Release 7 re-derived as packet 7R2 for candidate `a3c8c67c` ([RELEASE-PACKET-7R2.md](docs/v2/evidence/remediation-20261114/run7r2/RELEASE-PACKET-7R2.md); DEV qualification PASS on streamanator, including a rendered ISSUE-367 check); production release and acceptance await a new owner approval and window. Nine open issues: 332, 348, 350, 351, 352, 357, 362, 363 and 364. AFLDB-ISSUE-367, 368 and 369 are **resolved locally** on branch `claude/closeout-20261121` (executable tree `467cd243`, qualified red/green on streamanator, [QUALIFICATION.md](docs/v2/evidence/closeout-20261121/QUALIFICATION.md)); not published, not deployed. The ISSUE-352 retention-retry defect is fixed the same way; 352 stays open for owner decisions D-HO-2/3/5/7. Release 7 was not executed: its approval expired 2026-11-20T01:00Z with no production contact recorded. Every other open issue is blocked on an owner decision or operational input (see the table).

**Review state, 21 November 2026.** Twelve open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364, 367, 368 and 369. Live `origin/main` matched the remediation tip `b82a6b04`. The local `main` ref was 223 commits behind at the review. The new source findings and the ISSUE-352 retention retry defect block closeout. Primary ISSUE-366 remains resolved. The untracked Release 7 sitting record contains approval for an expired window and no execution result. [Closeout review](issues/reviews/AFLDB-FULL-REVIEW-2026-11-21.md) · [Worktree inventory](issues/reviews/AFLDB-CLOSEOUT-WORKTREES-2026-11-21.md).

| Issue | Severity | Next action |
|---|---|---|
| 352 · backup retention | Medium | Owner Q5 (22 Nov): D-HO-2 install, D-HO-3 daily pull to streamanator, D-HO-5 defer, D-HO-7 drop stale DBs after the first verified copy. R3 kit and F-07 disposition prepared; nothing installed. Run c: R3 approved for A2 (Tue 24 Nov 10:30); daily pull cron unapproved; D-HO-7/R7 after the owner returns. Next: A2 R3. |
| 372 · a cached 404 that becomes a page can keep the not-found head on an uninvalidated worker | Low | Owner option B (22 Nov) implemented locally `b40c13ff`+`cf158d60`, qualified red/green (`/seasons/<y>` on every worker; award-season pages are dynamic). Published (`731a5025`). Run c: release `7d92042f` approved as sitting A1, Tue 24 Nov 10:00 AEDT ([runbook](docs/v2/evidence/backlog-20261121/ATTENDED-PLAN-A1-A2-20261124.md)). Next: A1 and its acceptance. |

> Lightweight session index of open issues only.
>
> `issues.md` is the authoritative detailed ledger.
>
> Runbooks live under `issues/`, not at the repository root: `issues/open/<ISSUE-ID>.md` while
> the issue is open, `issues/closed/<ISSUE-ID>.md` once it is resolved, together with any
> `-HANDOFF.md` companions and evidence artefacts. Historical entries below name a runbook by
> filename only; resolved ones are in `issues/closed/`.

**Earlier state — 2026-11-19 (ISSUE-366 and D-365-W published, both awaiting release).** **9 open issues** (332, 348, 350, 351, 352, 357, 362, 363, 364). AFLDB-ISSUE-366 resolved and published at `b9c045fe`, not deployed: awaiting deployment. AFLDB-ISSUE-351 stays open for host policy. **D-365-W implemented and verified, awaiting release.** D-365-W was published to origin/main at b51f963c on top of ISSUE-366 (b9c045fe). Both await a separately approved production release. `pending` Brownlow cell "Results not loaded" / "Brownlow Medal results for this season have not been loaded yet."; production still shows the interim "Not yet awarded". Tracked under resolved ISSUE-365 (no new ID). Next: owner Approval R7 for the attended release of `0a308e2a` prepared in `docs/v2/evidence/remediation-20261114/run7/RELEASE-PACKET-7.md` (2026-11-19; DEV-qualified; no production contact yet).

**Earlier state — 2026-11-18 (Packet 6R follow-up review).** **10 open issues** (332, 348, 350, 351, 352, 357, 362, 363, 364, 366). AFLDB-ISSUE-366 tracks future repair and verification safeguards. AFLDB-ISSUE-351 covers attended activation. AFLDB-ISSUE-365 remains resolved. D-365-W remains the separately gated wording change. See the [implementation playbook](issues/closed/AFLDB-ISSUE-366.md).

**Earlier state — 2026-11-18 (packet 6R sitting executed, replacement window 13:00–15:30 AEDT):** **9 open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364.** **ISSUE-365 resolved.** Production serves `a2e6ea9995a4-aKAYwf0qC4go6JJWiHhv5` (revision `a2e6ea99`; rollback target `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`); B1a committed exactly (669 rows `pending`, re-read); P11 observation PASS. D-365-W open, separately gated. The other open issues' "publish and release" prerequisites are now met by this release, but their states were not re-evaluated here. Record: `docs/v2/evidence/remediation-20261114/run6r/sitting-a1-exec-20261118/README.md`.

**Earlier state — 2026-11-16 (sitting approved):** **10 open issues (unchanged).** Owner approved B1, B1a-0 **option A** and B1a for **Wednesday 18 November 2026, 10:00–12:30 AEDT** under packet 6R; preparation commits published (`origin/main` = `c34ae24d`, records only beyond `a2e6ea99`). Sitting procedure and blocks: `docs/v2/evidence/remediation-20261114/run6r/sitting/SITTING.md`. Nothing executed on production yet; production still serves `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`.

**Earlier state — 2026-11-16 (packet 6R, local):** **10 open issues (unchanged).** Bounded safety correction of the ISSUE-365 B1a operation: corrected runner, acceptance and reversal (`run6r/b1a/`, commit `15aa89cb`, unpushed), rehearsed on disposable copies only; backup verification now an explicit owner choice (option A fresh restore on streamanator, or option B destructive `afldb_restore_test` replacement). No production contact; `origin/main` still `a2e6ea99`; production still serves `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`. Replacement packet: `docs/v2/evidence/remediation-20261114/run6r/RELEASE-AND-REPAIR-PACKET-6R.md`.

**Earlier state — 2026-11-16 (published):** **10 open issues (unchanged).** Owner Approval A executed: `origin/main` fast-forwarded `de640826..a2e6ea99` (172 commits; executable revision `f6af6da9`). **Nothing deployed**: production still serves `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x` and ISSUE-365's 669 rows are unrepaired. Release-and-repair packet: `docs/v2/evidence/remediation-20261114/run6/RELEASE-AND-REPAIR-PACKET-6.md`.

**Earlier state — 2026-11-15 (finalisation run 5, local):** **10 open issues (unchanged).** B0 read-only production probe done (20:19 AEDT): production unchanged since run 2 (`c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`, ledger 118, no 2027 row) and **ISSUE-365 present** (669 2026 player-season rows `not_applicable`). T-2 corrected locally (test-only, executable revision `f6af6da9`). Candidate: local tag `remediation-final-20261115-r5`; packet `docs/v2/evidence/remediation-20261114/run5/APPROVAL-PACKET-5.md` (supersedes packet 4; corrects the B1 window to daytime). Not published, not deployed.

**Earlier state — 2026-11-15 (remediation run 4, local):** **10 open issues (unchanged): 332, 348, 350, 351, 352, 357, 362, 363, 364, 365.** Run 4 is on branch `claude/remediation-20261114`, **final executable revision `16027092`, local, not published, not deployed, nothing installed**; the final candidate and its durable local tag are named in `docs/v2/evidence/remediation-20261114/run4/APPROVAL-PACKET-4.md` (supersedes packet 3). It implemented the owner decisions D-365-1 (ISSUE-365 rule: a completed season without loaded Brownlow results stays `pending`; future recomputes only), 363-W/G/C/B and 363-3, fixed shared-mode T363-2/T363-3 and every shared-mode leak, the 40 rebuild-only failures and the evidence checker. Integration at Q″ on four cells: snapshot 18 failing ids (per-file and shared), rebuild 7 (both modes), every id class 1 or class 5 (Gridley). Qualification: `run4/QUALIFICATION-4.md`; residuals `run4/RESIDUALS-4.md`. RB-1 (the rebuild-input workspace) is retained and excluded from cleanup.

**Earlier state — 2026-11-15 (remediation run 3, local):** **10 open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364, and the new 365.** Run 3 is on branch `claude/remediation-20261114`, **final executable revision `692b1902`, local, not published, not deployed, nothing installed**. It fixed the ISSUE-363 test defects found by run 2 (state-b and `settle-afl-api` no longer delete or depend on a snapshot identity row; the run-1 war-years failure was `settle-afl-api-brownlow` contamination; issue276 fixture collision), ran the standard **isolated** accepted-baseline rebuild (PASS, 91 checks; the shared `afldb_test` was not rebuilt) and classified the 53 integration ids on it. **363 is partially resolved** (shared-mode T363-2/T363-3 and 27 stale witnesses + 5 limitations remain on owner decisions). **New ISSUE-365 (Medium):** the Brownlow coverage recompute marks a completed season with no loaded medal `not_applicable` and locks Brownlow admin for it. Qualification: `docs/v2/evidence/remediation-20261114/run3/QUALIFICATION-3.md`. Residuals: `run3/RESIDUALS-3.md`. Approvals: `run3/APPROVAL-PACKET-3.md` (supersedes packet 2).

**Earlier state — 2026-11-14 (remediation run 2, local):** **9 open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364** (unchanged). Run 2 is on branch `claude/remediation-20261114`, **final executable revision `f10e47ad`, local, not published, not deployed, nothing installed**. It closed the agent-review residuals: B-03 "round" with REVIEW-C MED-1 and REVIEW-D LOW-3, B-04, B-06, B-08, A-05 and B-05. It also added the ISSUE-357 Caddy path-shape deny, redaction of invite and magic-link tokens in any spelling and in redirect headers, the ISSUE-363 per-file disposable test databases, the ISSUE-364 lint ratchet in preflight/merge:ready, and the ISSUE-332 read-only pull check. It also wrote six operating procedures and corrected the evidence integrity records. Qualification: `docs/v2/evidence/remediation-20261114/run2/QUALIFICATION-2.md`. Residuals: `docs/v2/evidence/remediation-20261114/run2/RESIDUALS.md`. Approvals: `docs/v2/evidence/remediation-20261114/run2/APPROVAL-PACKET-2.md`.

**Earlier state — 2026-11-14 (remediation run 1, local):** **9 open issues: 332, 348, 350, 351, 352, 357, 362, 363, 364.** The remediation run implemented and qualified fixes for ISSUE-348 and 350–364 on branch `claude/remediation-20261114` (**local, not published, not deployed**; no production or DEV write). Resolved locally: 353, 354, 355, 356, 358, 359, 360, 361. The nine still open wait on owner decisions or production operations; **most urgent: ISSUE-350** (publish, release, then the approved I350 season opening before 2027-03-17). Approval packet: `docs/v2/evidence/remediation-20261114/APPROVAL-PACKET.md`.

**Earlier state — 2026-11-14 (full review):** **17 open issues: 332, 348, 350–364.** A review-only full review of `origin/main` `de640826` (production serves `c1c4b22e`; DEV `8b024098`) opened ISSUE-350 to ISSUE-364, raised ISSUE-348 to Medium and updated ISSUE-332. Nothing was implemented, deployed or written to production or DEV. **Most urgent: ISSUE-350 (High)**: production has no 2027 `seasons` row, so every nightly from Opening Round 2027-03-17 would fail; an owner decision on the write is needed before then. Report: `issues/reviews/AFLDB-FULL-REVIEW-2026-11-14.md` (remediation batches §5, owner decisions §6); evidence `docs/v2/evidence/full-review-20261114/`.

**Earlier state — 2026-11-13 (run 9, Step G):** **2 open issues: 332, 348.** **ISSUE-336 resolved.** D-336-2 Step G (read-only) complete: reconciliation against the owner CSVs **5,966 = 5,966** (0 unmatched either side, no per-category count difference; the only field differences are the 187 D-336-3 origins, kept by decision (A)); `draft_picks` 6,853 including ids 6819–6853; 8 manual rows and 8 active draft overrides; serving release `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x` status and health PASS; the beta-gated page check of `/draft/2008`, `/draft/2025` and `/draft/2009?view=pre-draft` (plus the 2008 and 2025 Pre-Draft views) at desktop 1280×800 and mobile 390×844: Pre-Draft 4, 4 and 36, every inserted name present, Pre-Draft selections unnumbered, no page or console errors, anonymous requests still 307 to `/beta`. **Automated runner verdict: FAIL 77/83** (raw `browser/result.json` preserved unmodified). All six failures are the "authenticated HTTP 200" URL check. **Documented assessment, not an automated pass:** the check's predicate `page.url().includes('/beta')` also matches the host `https://beta.afldb.com`, so it cannot pass on that host; each of the six pages returned HTTP 200, passed every content check on the same page, and its screenshot shows the draft page, while anonymous requests for the same paths returned 307 to `/beta`. All 10 screenshots inspected. No database write, restart, deployment, timer, configuration or cache change. Evidence `docs/v2/evidence/issue336-d3362-stepg-20261113/README.md`. Published by fast-forward of `origin/main` `800cded0..ea077434` on 2026-11-13 (owner-approved; remote re-read).

**Earlier state — 2026-11-12 (run 9, evening):** **3 open issues: 332, 336, 348.** D-336-2 E+F applied on production 2026-11-12 at 05:00:43Z (16:00 AEDT), inside the approved window: plan `afa26158…f608`, run `I336-20261112T025001Z`, backup `0d517f5a…34c6`, ops `a25306f9`. **COMMITTED_VERIFIED** (exit 0) and **ACCEPTED**: `draft_picks` 6,818 → 6,853 (+35, ids 6819–6853), `draft_persons` 5,057 → 5,088 (+31), 35 `data_edits` rows by actor 1 (seal `audited_correction`); pre-existing rows unchanged; no restart or other change. Evidence `docs/v2/evidence/issue336-d3362-apply-20261112/README.md`.

**Earlier state — 2026-11-12 (run 9, afternoon, plan):** **3 open issues: 332, 336, 348.** ISSUE-349 is resolved (published by fast-forward of `origin/main` `595dc394..ae47f94f`). A fresh D-336-2 Steps A–D at ops pin `a25306f9` reached **PLAN_COMPLETE** on production: plan digest `afa26158781c0538166302be05d440a79af9ab805f8143f218c5cf804e90f608`, backup sha256 `0d517f5a3db7ccb887615df2c3fa3f136918f5dd4941df939e7e1a8d843a34c6`. No database write. Next: the owner's OD-4 (E+F); approvals must expire before 2026-11-13T02:30:02Z. Evidence `docs/v2/evidence/issue336-d3362-plan-20261112/README.md`.

**Earlier state — 2026-11-12 (run 9, morning):** **4 open issues: 332, 336, 348, and the new 349.** D-336-2 Steps A–D ran and stopped at the plan: the I336 tool refused with a false "baseline drift" caused by a session time-zone dependency (349). No database write. Evidence `docs/v2/evidence/issue336-d3362-production-20261112/README.md`. The ISSUE-336 r2 application release is on production and accepted. ISSUE-346 and ISSUE-347 are resolved after publication (published by fast-forward of `origin/main` `12aa6e29..9e8a85b7` on 2026-11-12). Owner approved local implementation and qualification of 349: a25306f9 passed Linux unit 85/85, typecheck and the non-UTC red/green simulation; unpublished. The records commits 633e4390 and 595dc394 are published; remote main is 595dc394.

**Earlier state — 2026-11-11 (closure run 8, local records branch `claude/records-catchup-20261111`, unpublished while `main` is frozen at PKG `12aa6e29`):** **5 open issues: 332, 336, 346, 347, and the new 348.** Owner decisions of 2026-11-11 are recorded on the stacked local branch `claude/records-decisions-20261111`.
- **336:** **the r2 application release is on production and ACCEPTED (2026-11-12)**: `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`, carrying 337, 340 and 345; rollback target `0f251c2daa8d-3t0xWKI76Jgna2tB8a9oN`. The owner's D4-O missed the original deadline and is recorded as late evidence; every check re-passed in the owner's re-approved window. Record `docs/v2/evidence/issue336-337-340-345-release-execution-20261111/`. D-336-2 A+B and C+D are next, stopping at the read-only plan; E+F (OD-4) is pending. D-336-3 is decided (A): stored origins kept, carried as 348.
- **347:** fix `2207986f`, qualified, local.
- **346:** the route is implemented and qualified locally. R1–R5 accepted 2026-11-11; the operator restrictions are binding (runbook §2) and "never `db:migrate` by hand on DEV" is permanent. Publication approved under OD-6 after D1 PASS; resolve after publication.
- **348 (new, Low):** carry the D-336-3 classification to the Nov–Dec DraftGuru re-acquisition as its origin-review gate. Present 3 club replacements (ids 5961, 6784, 6626) for owner adjudication.
- **332:** dated gates only, the first from 2027-03-17.

Resume point: `issues/open/OPEN-ISSUES-CLOSURE-RUN-20261108.md` (Run 8). The counts below are historical.

**Publication state of the 2026-11-08/09 closure records (records-only commit from `origin/main` `8d122f62`, 2026-11-09).** These records were published without code. On `origin/main`:
- **Fixed in the tree:** 337 (`7fabc6e5`), 340 and 345 (`c1c4b22e`), 339 (`8d122f62`). The ISSUE-336 draft-page code is also there (`7fabc6e5`). The unpublished ISSUE-336/337 DEV-deploy docs commit `48ff91c7` is carried as a cherry-pick.
- **Published 2026-11-09 (closure run 6):** the B2–B5 fixes for 338 and 341–344 are now on `origin/main`: 341/342 `532dcd77`, 343 `3ec73bcf`, 338 `d3d38025`, 344 `ae28bd70` (`origin/main` `c5959bbf..ae28bd70`; merged revision = tested commit). Not deployed. `origin/main` is now past the ISSUE-336/337/340/345 release package commit PKG `c5959bbf`. As written, the approval document's D0 and D1 require `origin/main` = PKG and its §1 says to re-derive the package on a mismatch, so the release needs an owner decision on that check first. R′ `c1c4b22e`, H = R and the static delta check are unaffected; the package was not edited.
- *Superseded by the line above:* 338, 341, 342, 343 and 344 are recorded below as **resolved, scoped to the local working tree**. Their fixes (commit plan B2–B5 in `issues/open/OPEN-ISSUES-CLOSURE-RUN-20261108.md`) are **not on `origin/main`**, so the defects remain in this tree until a separate owner decision publishes those fixes.
- **Open issues:** 3 (332, 336, 346).

**ISSUE-339 resolved 2026-11-09 (published, not deployed).** The reviewed gate commits were replayed onto `origin/main` `c1c4b22e`. The unpublished ISSUE-336/337 docs commit `48ff91c7` was left out. They were published by fast-forward `c1c4b22e..8d122f62`, so the merged revision `8d122f62` is the tested commit.
- **Validation at the candidate:** Windows static harness PASS; Linux harness 63/63; W-339 61/0 carried forward (migration inputs and gate code unchanged); `merge:ready` and `preflight --mode merge` READY.
- **Owner decisions D1–D4:** custom `-DsnName` stays `-SkipMigrate`-only; standalone DEV migration approval is split to **ISSUE-346** (Low); `preflight --mode deploy` is unchanged; publication was authorised.
- R339-D live-host argv exposure is recorded as **unmeasured**.
- **ISSUE-336:** the §7.2 nightly was observed as predicted on 2026-11-08 and 2026-11-09.

Record: their `issues.md` entries; runbook `issues/closed/AFLDB-ISSUE-339.md`; pre-closure section `issues/closed/AFLDB-ISSUE-339-INDEX-SECTION-20261109.md`. **Open issues:** 3 (332, 336, 346).

**ISSUE-340 and ISSUE-345 resolved 2026-11-08 (published).** The owner accepted both. They were committed as `8ef4ae1b` (340, credential decisions under the account row lock) and `65984ab2` (345, restricted Grid Solver via `requireUploader()`), and published by fast-forward of `origin/main` `7fabc6e5..c1c4b22e`; the merged revision is the tested commit. Validation at `c1c4b22e`: `admin-lifecycle` 50/50 (isolated `_test` database at ledger 118), `auth` 211/211, typecheck clean; `merge:ready` and `preflight --mode merge` READY. Neither is deployed. Records: their `issues.md` entries; runbooks in `issues/closed/`; the pre-closure sections are in `issues/closed/AFLDB-ISSUE-340-345-INDEX-SECTION-20261108.md`. **Open issues:** 3 (332, 336, 339).

**ISSUE-343 resolved 2026-11-08; fix published 2026-11-09 in `3ec73bcf`** (until then scoped to the local working tree). The real A/B qualification across both fixture CLIs and the Brownlow wrapper found no failing case. Mismatched control and writer refuse with both databases byte-identical; the matching target writes to A only. Record: its `issues.md` entry and `issues/closed/AFLDB-ISSUE-343.md`. The pre-closure index section is in `issues/closed/AFLDB-ISSUE-343-INDEX-SECTION-20261108.md`. **Open issues:** 5 (332, 336, 339, 340, 345).

**ISSUE-338, ISSUE-341 and ISSUE-342 resolved 2026-11-08; fixes published 2026-11-09 in `d3d38025` (338) and `532dcd77` (341/342)** (until then uncommitted; open-issues closure run, verified on streamanator in a fresh workspace and an isolated loopback cluster).
- **338:** Python contract 229/0 and the focused Vitest case passed.
- **341:** the real two-database restore qualification passed 37/0 with distinct sentinels.
- **342:** the real fault injection (SIGKILL at the post-data barrier) passed 20/0 and left no proof marker.

Records: their `issues.md` entries; runbooks in `issues/closed/`; evidence in `docs/v2/evidence/open-issues-closure-20261108/`. The pre-closure index sections are in `issues/closed/AFLDB-ISSUE-338-341-342-INDEX-SECTION-20261108.md`. Resume checkpoint and owner decision packet: `issues/open/OPEN-ISSUES-CLOSURE-RUN-20261108.md`. **Open issues:** 6 (332, 336, 339, 340, 343, 345).

**ISSUE-344 resolved 2026-11-08; fix published 2026-11-09 in `ae28bd70`.** It is not on DEV or production.
- **Query layer:** `catalogue-lookups` passed 24/24, and `admin-draft` passed 47/0/5 on a seeded isolated database.
- **Redirects:** both were browser-verified on a loopback-only isolated instance. Each landed on page 2 of 2 with its filters kept, a total of 57 and 7 rows.

Record: its `issues.md` entry and runbook `issues/closed/AFLDB-ISSUE-344.md`; the pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-344-INDEX-SECTION-20261108.md`. **Open issues:** 9 (332, 336, 338–343, 345).

**Current state — 2026-11-08 (implementation session):** 10 open issues (332, 336, 338–345); 344 has since been resolved, see above. Fixes for 336 (§6), 338–345 are **implemented locally and uncommitted, awaiting user-executed verification**; none is closed. **Review state (earlier 2026-11-08):** six new source-established findings (340–345); existing 336, 338 and 339 updated. [Baseline, coverage, evidence gaps and implementation order](issues/closed/AFLDB-ISSUE-339.md#repository-review-handoff-2026-11-08). Earlier dated counts/status notes are historical.

**ISSUE-337 resolved 2026-11-07, DEV-scoped.** It was deployed to DEV with ISSUE-336's pinned procedure, and the authenticated browser check passed 76/76, finding Jake Long for ordinary-space, NBSP and lower-case queries. Production installation is pending with ISSUE-336's production release. Full record: its `issues.md` entry. **Open issues:** 3 as of 2026-11-07 (ISSUE-332, ISSUE-336, ISSUE-338).

**ISSUE-334 and ISSUE-335 resolved 2026-11-05** (both Low; fixed in `R` `0f251c2d` and released to production as `0f251c2daa8d-3t0xWKI76Jgna2tB8a9oN`, owner restart 15:11:58 AEDT; D3c PASS and D4 PASS; the two refusals are proven on isolated Linux and **not exercised on production**, their production presence rests on manifest-verified provenance plus, for ISSUE-335, a bundle literal; production orphaned `match_coaches` overrides from past deletions were not checked; record `docs/v2/evidence/issue334-335-release-execution-20261105/execution-record.md`; the pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-334-335-INDEX-SECTION-20261105.md`). **Open issues:** 2 as of 2026-11-05 (ISSUE-332; ISSUE-336, opened later that day). **ISSUE-316 resolved 2026-11-03** as "cutover delivered" under the owner's Option A (full record: the first entry under its heading in `issues.md`; runbook `issues/closed/AFLDB-ISSUE-316.md`; its pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-316-INDEX-SECTION-20261103.md`). Mobile G3 to G5 of the D-316-12 visual check are page-text evidence only and are not recorded as visually verified at mobile width (owner-accepted). **ISSUE-331 resolved 2026-11-04** (Path A: the owner retired the quarantined WSL distributions; accepted residuals K-U1 to K-U8 are listed in its `issues.md` entry; runbook `issues/closed/AFLDB-ISSUE-331.md`; its pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-331-INDEX-SECTION-20261104.md`). **ISSUE-321 resolved 2026-11-04** as accepted source limitations (owner decision O3; its five limitations and four reopening triggers are in its `issues.md` entry; no value was chosen, averaged or inferred, NULL stays NULL; no runbook exists; its pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-321-INDEX-SECTION-20261104.md`). **ISSUE-333 resolved 2026-11-04** (2026 coach assignments absent from production: O1 and O2 applied once each and verified; the corrected figures observed through the public routes on five pages under the owner's amended visibility criterion; worker-by-worker attribution is unmeasured and an accepted, disclosed limitation; record `docs/v2/issue333-o2-apply-record-2026-11-04.md` section 10 and its `issues.md` entry; its pre-closure index section is preserved verbatim in `issues/closed/AFLDB-ISSUE-333-INDEX-SECTION-20261104.md`). **Open issues:** 1 as of 2026-11-04 (ISSUE-332, the named successor carrying the dated 2027 operating obligations; the owner decided D-316-5, -8, -9, -10, the C7 criteria and the June 2027 opening of the Brownlow successor on 2026-11-04, while C9, the C7 acceptance and the Brownlow count window remain future). Older notes below that give a different count are historical.

**ISSUE-229 resolved 2026-11-02** (all written criteria met: B2 captured, dry-run reviewed, writer tested, first apply approved and applied on production by Block M-b, `/admin/fixtures` inspected; recurring ingestion and Brownlow are not its conditions and stay with ISSUE-316; see `docs/v2/issue229-gap008-closure-2026-11-02.md` and its `issues.md` entry; V2-GAP-008 closed with it). **Open issues at that note (superseded by the ISSUE-316 note above):** 3 (ISSUE-316, ISSUE-321 and ISSUE-331, **reopened 2026-11-01**: the quarantined rehearsal distro was booted as a Linux test host in breach of D-331-2; see `docs/v2/issue331-incident-assessment-2026-11-01.md` section 6; the earlier disappearance stays cause UNKNOWN). **ISSUE-331 resolved 2026-11-01** (local isolated-test environment incident; recovered, cause unestablished, uncertainty explicitly accepted; changed stores logically quarantined, unregistering/deleting deferred; see its note below). **ISSUE-330 resolved 2026-10-31** (see below). **ISSUE-329 resolved 2026-10-31**: the release route is installed on production and live-accepted; production serves `61a95f7397da-JYIBkYn8ynPgYMn1e5nK-` built through it. **On 2026-10-27, 13 issues were resolved under owner decision D-V2-SCOPE-20261027** (V2 only; see the resolved note below and `issues/closed/AFLDB-V2-CLOSURE-SCOPE-DECISION-20261027.md`). Earlier history follows: (ISSUE-328, registered 2026-10-27 as a port of the source repository's `6ffb893b` fix (admin settle panels named the text-sorted "latest" batch), full record in `issues.md`; ISSUE-325, registered 2026-10-24 for the ISSUE-316 J2 rebuild harness's esbuild sampler exemption (F-J06), was resolved on 2026-10-24 by staged harness revision I325-3, full record in `issues.md`; ISSUE-323 and ISSUE-324, registered 2026-10-23 during the ISSUE-316 pre-apply work and by its revision I disposable rebuild, were resolved on 2026-10-24 by the revision J2 disposable rebuild (owner ruling on F-J06; full record in `issues.md`); ISSUE-322, registered 2026-10-23 during the ISSUE-316 pre-apply work, was resolved on 2026-10-24, see below; ISSUE-321, registered 2026-10-23 for the successor source data-quality questions the owner deferred; ISSUE-319 and ISSUE-320, registered 2026-10-23 as ISSUE-316 successor gates, were resolved on 2026-10-23 (runbooks `issues/closed/AFLDB-ISSUE-319.md` §6 and `issues/closed/AFLDB-ISSUE-320.md` §8, the latter streamanator-scoped); ISSUE-316, registered 2026-10-18 on the uncommitted branch `opus/afl-api-cutover`; ISSUE-229, ISSUE-266–270, and the 7 review findings ISSUE-271–314 other than ISSUE-280, ISSUE-277, ISSUE-303, ISSUE-278, ISSUE-281, ISSUE-282, ISSUE-283, ISSUE-284, ISSUE-285, ISSUE-286, ISSUE-287, ISSUE-288, ISSUE-289, ISSUE-290, ISSUE-291, ISSUE-292, ISSUE-293, ISSUE-294, ISSUE-295, ISSUE-296, ISSUE-297, ISSUE-298, ISSUE-299, ISSUE-300, ISSUE-301, ISSUE-302, ISSUE-304, ISSUE-305, ISSUE-306, ISSUE-307, ISSUE-309, ISSUE-310, ISSUE-311, ISSUE-312, ISSUE-313 and ISSUE-314, registered on 2026-10-10; ISSUE-278, ISSUE-302, ISSUE-312, ISSUE-313, ISSUE-314 and ISSUE-315 were resolved on 2026-10-13, ISSUE-281 and ISSUE-288 on 2026-10-14 (both DEV-scoped; PROD installation and acceptance pending, runbooks `issues/closed/AFLDB-ISSUE-281.md` §18 and `issues/closed/AFLDB-ISSUE-288.md` §18), and ISSUE-265 on 2026-10-14, its closure documentation merged and pushed as `b8040018` and its ISSUE-265-specific PROD hold released, and ISSUE-297 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-297.md` §18), and ISSUE-290 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-290.md` §18), and ISSUE-291 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-291.md` §18), and ISSUE-287 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-287.md` §18), and ISSUE-286 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-286.md` §18), and ISSUE-300 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-300.md` §18), and ISSUE-306 on 2026-10-14 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-306.md` §18), and ISSUE-298 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-298.md` §18), and ISSUE-309 and ISSUE-311 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbooks `issues/closed/AFLDB-ISSUE-309.md` and `issues/closed/AFLDB-ISSUE-311.md` §18), and ISSUE-310 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-310.md` §18), and ISSUE-305 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-305.md` §18), and ISSUE-296 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-296.md` §18), and ISSUE-285 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-285.md` §19–§20), and ISSUE-282 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-282.md` §17–§18), and ISSUE-283 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-283.md` §17–§18), and ISSUE-284 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-284.md` §17–§18), and ISSUE-293 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-293.md` §17–§18), and ISSUE-294 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-294.md` §17–§18), and ISSUE-295 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-295.md` §17–§18), and ISSUE-301 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-301.md` §17–§18), and ISSUE-304 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-304.md` §17–§18), and ISSUE-307 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-307.md` §17–§18), and ISSUE-289 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-289.md` §17–§18), and ISSUE-277 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-277.md` §17–§18), and ISSUE-292 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-292.md` §17–§18), and ISSUE-299 on 2026-10-15 (merge-scoped; DEV-installed in `f07c2a74` on 2026-10-15, not DEV-accepted, not on PROD; runbook `issues/closed/AFLDB-ISSUE-299.md` §17–§18), and ISSUE-303 on 2026-10-15 (DEV-scoped: deployed to DEV on 2026-10-15 and browser-accepted; PROD installation and acceptance pending; runbook `issues/closed/AFLDB-ISSUE-303.md` §21–§22), and ISSUE-308 on 2026-10-15 (DEV-scoped: deployed to DEV and accepted under the owner's D-308-3 amendment; PROD installation and acceptance pending; runbook `issues/closed/AFLDB-ISSUE-308.md` §22), and ISSUE-280 on 2026-10-15 (DEV-scoped: deployed to DEV and accepted under the owner's D-280-1 and D-280-2 amendments; PROD installation and acceptance pending; runbook `issues/closed/AFLDB-ISSUE-280.md` §22); other issues' PROD prerequisites are unchanged)

> **Waiting and blockers:** [`blockers.md`](blockers.md) is a navigation register of everything outstanding (blocked
> work, actionable work awaiting execution, decisions, acceptance and deployment holds). It is not authoritative; the
> runbooks and `issues.md` are. Update it whenever a listed blocker or acceptance state changes.

### AFLDB-ISSUE-332 — AFL API 2027 season operations (successor of ISSUE-316)

- **Current operator action — 22 Nov Sunday review (OPEN):** R2 installed; first scheduled :17 run and alarm email accepted Sunday. Keep G0 (2027 opening) and G0c (first nightly without HALT) pending, plus the later G1-G7 seasonal reviews. Do not defer G0/G0c to Opening Round.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **2026-11-22 (A2): R2 INSTALLED** (key, first manual run, cron r2; first scheduled run 15:17:01 AEDT `rc=0 OK`). **Missing:** G0/G0c at the opening and the later dated reviews (the cron-environment test alarm email arrived, owner-confirmed, 14:58). Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md) §3.2.
- **Severity / area:** Medium; AFL API match and player ingestion operations for the 2027 season.
- **State:** Open, opened 2026-11-02; **owner decisions recorded 2026-11-04** (supersede the earlier "keep pending" position for these items only). **Decided:** D-316-5 (manual debutant registration and adjudication, whole-night refusal kept; resumption is on a scheduled run after identity resolution, not guaranteed to take one night; review after round 2), D-316-8 (NULL, `attendance_status='not_collected'`), D-316-9 (incomplete 2027 coach coverage accepted; optional audited back-fill; review after round 2; 2026 correction preserved), D-316-10 (existing ISR behaviour; no `AFLDB_REVALIDATE_SECRET` in nightly units; no maximum delay promised); C7 criteria 1 to 7 approved, criterion 8 replaced (settled round shown correctly on public season and match responses; delay and limits reported; no latency guarantee or worker attribution; unobserved or incorrect content fails); the June 2027 opening of the Brownlow successor (D-316-7, action only) approved. **Not decided / future:** C9 (D-316-6; undecided until its June gate; Option C recommendation only), the Brownlow substantive decision and count window, the C7 acceptance (owner's act after the first concluded round); D-316-11 not pursued. **No acceptance, probe, cookie or Brownlow activation is authorised.**
- **Key files:** `docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md` (the single operating record: decision register, C7 criteria, per-round routine, ISR measurement plan, ownership guards, Brownlow gates), `tools/v2/c7-observe.ts`, `src/lib/acquisition/afl-api-c7-observation.ts`.
- **Next action (dated; nothing is due before Opening Round 2027-03-17T00:00Z):** after round 2, the D-316-5 and D-316-9 reviews; after the first concluded round (March 2027), the owner's C7 acceptance with observed delay and measurement limits reported; June 2027, open the Brownlow successor and choose the C9 option (by 2027-06-30); before 2027-09-01, the Brownlow substantive decision (the count window is the owner's act); about October 2027, C9 delivered and reviewed before the rollover. The original recommendations are in `docs/v2/post-release-closeout-2026-11-04.md` section 4; the current state is in the operating record (section 9). **2026-11-08:** gate register G1–G7 recorded in the operating record's section 10, with owners and the evidence that closes each gate. Nothing more can be prepared before Opening Round. The issue stays open until all seven gates have occurred and their evidence is recorded.
- **Update 2026-11-14 (full review):** prerequisite ISSUE-350 (2027 `seasons` row) before Opening Round; a failed nightly is neither retried nor alerted (recommend `OnFailure=`).
- **Update 2026-11-14 (remediation, local, not published):** ISSUE-350 season opening and gate check prepared; settle failure notifier (`OnFailure` template + drop-in) PREPARED, NOT INSTALLED; gates G0/G0b proposed; owner D-332-1 (install the notifier, choose a transport).
- **Update 2026-11-14 (run 2):** production delivers **no** failure notification (no MTA or monitor; the sealed notifier cannot deliver). A read-only pull check is prepared and returned OK against production. Proposed amendment to D-332-1 (option A, pull from an owner host) and a G0b/G0c split; neither is adopted. **Next:** owner D-332-1.
- **2026-11-22 (owner Q1):** D-332-1 amended to option A and adopted (hourly read-only pull check from streamanator, notifier marker); G0/G0b/G0c adopted. Alarm destination blank (owner). R2 kit prepared (streamanator key and wrapper staged; production key NOT installed). **Next:** owner names the alarm destination; attended R2 install.
- **2026-11-22 (run b, decision 6):** destination still pending; wrapper gains `ssh -T` (sha `c6467ff4…`; staged copy untouched, re-stage before the first run); 8/8 dry tests against a `.invalid` host with stub/real ssh. **Delivery NOT verified.** Later the same day: destination = **the owner's email via an SMTP relay** (owner, 22 Nov: "send the test alarm to my email"), sender `/home/arm/afldb-ops/alarm-email.sh` used as `AFLDB_ALARM_CMD`, credentials in `/home/arm/afldb-ops/alarm-smtp.env` (0600, filled by the owner); both files belong to the main session and were not modified by this run. Test method: the settle-check wrapper pointed at an `.invalid` host (no production contact). Delivery is NOT verified until the owner confirms receipt. **Next:** owner confirms receipt of the test alarm; attended R2.
- **2026-11-22 (owner confirmed receipt): alarm delivery VERIFIED.** The staged wrapper was re-staged to the `ssh -T` version (sha256 `c6467ff4…`; the previous copy is kept as `state/afldb-settle-check.sh.pre-T`). One deliberate test alarm at 2026-11-21T18:19:05Z: the wrapper ran on streamanator with `AFLDB_PROD_SSH=arm@afldb-alarm-test.invalid` (no production contact), ssh rc 255, wrapper rc 1, and `alarm-email.sh` sent it through the Brevo SMTP relay to the owner's email. The owner then reported "received the test alarm email". Delivery through the chosen channel is proven (the G0b delivery criterion is met for the channel). Still to do in sitting A2 (R2): the forced-command `authorized_keys` line on production, the first real manual run (expect `AFLDB_SETTLE_STATUS OK`), and the hourly cron line on streamanator.
- **2026-11-22 (run c):** A2 R2 approved as key line + first manual run only; hourly cron a separate unapproved step; alarm command corrected to the executable path `/home/arm/afldb-ops/alarm-email.sh`. **Next:** A2 (Tue 24 Nov 10:30); cron question.
- **2026-11-22 (run d):** hourly settle-check cron **APPROVED**: A2 §4.2 steps 3-4 (`a2-cron-install.sh install r2` after the manual run; cron-environment alarm test). **Next:** A2; observe the first scheduled runs (`OPEN-ITEMS-AFTER-SITTINGS.md` §4).
- **2026-11-22 (run e, round 4):** hourly check kept; one email per hour while production is unreachable **accepted** (F-013 resolved); the first scheduled `:17` run after the install is verified in A2 (`a2-cron-observe.sh r2`, runbook §4.2 step 3). **Next:** A2 (Tue 24 Nov).


### AFLDB-ISSUE-348 — The next DraftGuru re-acquisition must carry forward the D-336-3 origin revisions and adjudicate three club replacements

- **Current operator action — 22 Nov Sunday review (OPEN):** Refresh and re-seal the January rehearsal including groups (f)-(k). Tue 12 Jan 2027 11:00 AEDT is reserved for an attended load after that rehearsal; the production write set still needs separate owner approval. No load executed.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **Severity / area:** **Medium (raised 2026-11-14, was Low)**; draft data / DraftGuru acquisition.
- **State:** Open. **2026-11-14 (local, qualified, not published):** fail-closed reload guard `tools/rebuild/draftguru/reload_guard.py` refuses a full import that would delete or rewrite the 35 audited picks / 31 persons (production discriminator confirmed read-only) unless a reviewed, sha256-pinned reconciliation is supplied; REPLACE_CLUB rows need owner rulings.
- **Key files:** `tools/rebuild/draftguru/reload_guard.py`, `import_draftguru.py`, `docs/v2/evidence/remediation-20261114/draftguru/README.md`.
- **Next action:** publish; at the Nov–Dec acquisition run `--guard-report`, review the reconciliation, adjudicate 5961/6784/6626; owner decides the 6,845 contract re-baseline.

- **2026-11-22 (owner Q2):** guard enforced; re-baseline to the fresh acquisition. Fresh acquisition 6,845 rows / 5,088 persons; 5961, 6784, 6626 byte-equal to the 2026-11-05 CSV (accepted); provisional guard report 0 deletions, 35 rewrites. The genuine dry-run refuses on the missing Stage A manifest and the CSV-parity gate (frozen 2026-08-26 oracle) blocks a real load: **owner question F-348-1**. Evidence `docs/v2/evidence/backlog-20261121/issue348-acquisition/README.md`.
- **2026-11-22 (run b, F-348-1):** reviewed acquisition pinned by digest (additive `reviewed_acquisitions`; 2026-08-26 verification and 6,810/5,057 kept for other labels), `--seal-reviewed` manifest `26ca190b…`, contract tests 35/35. Guarded dry run on R0 restore: effect `ff8ef1b8…`, reconciliation `cf49f6a5…` (rulings 5961/6784/6626 byte-checked against the owner CSV); three real-load rehearsals identical, link state unchanged. **Next:** publish `7b52c46c`+`552e5e96`; owner approves `issue348-acquisition/SEALED-PLAN.md` and a window. R-2 (rebuild label) open.
- **2026-11-22 (run c):** F-1 accepted (per-label pin kept; August rebuild 6,810/5,057 preserved). F-2 [decision-ready review](docs/v2/evidence/backlog-20261121/issue348-acquisition/F2-DECISION-REVIEW.md): no identity-linkage change; full write set; plan digests unchanged. **Next:** owner approves F-2 + digests and a separate load sitting (not A2).
- **2026-11-22 (run d):** F-1/F-2 accepted; [LOAD-WINDOW-PROPOSAL.md](docs/v2/evidence/backlog-20261121/issue348-acquisition/LOAD-WINDOW-PROPOSAL.md) (digests recomputed, coverage, read-only post-load check 146/146). **Next:** owner confirms "eight" vs (a)-(k) and the window (recommended from Thu 7 Jan 2027; probable re-rehearsal).
- **2026-11-22 (run e, round 4):** the owner's eight columns = groups (a)-(e); mapping, generators, detection before/after COMMIT per group (no pre-COMMIT detection for (b)-(e), (g), (j), most of (f), (k), `import_batches`, `player_link_resolutions`; post-load check required); effect digest corrected to "refuses before any write"; `afldb_backup` read access **PASS** on production (one read-only session 21:12Z); refresh procedure (§3a). Tue 12 Jan 2027 11:00 **PROPOSED**. No load, no re-seal. **Next:** owner confirms (f)-(k) and the window after the refresh packet.
### AFLDB-ISSUE-350 — Production has no 2027 `seasons` row and the AFL API settle never creates one

- **Current operator action (OPEN; reworded 27 Nov 2026):** the R8 draft is approved, and the opening is proposed for Tue 23 Feb 2027 11:00 AEDT, inside D-350-1's window (2027-02-15 to 03-03; G0 by 2027-03-10). Capture and plan run a few days before the opening (proposed Fri 19 Feb), after the 17822b29 promotion and the ISSUE-348 load, with R and every pin re-derived; re-plan on the day if the digest drifts. Then execution approval, G0, and G0c on the next nightly.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **Severity / area:** **High**; AFL API ingestion, 2027 operations.
- **State:** Open. **2026-11-14 (local, qualified, not published):** audited I350 season-opening operation, read-only `season-opening-check.ts` and the settle `season_row_missing` HALT implemented and rehearsed on snapshot copies (digest `de1f574b…` equal to production; apply, verify, idempotent re-apply, reversal). Production still NOT_OPEN (read-only 2026-11-14).
- **Key files:** `src/lib/rollover/season-opening.ts`, `tools/v2/issue350-season-open-production.ts`, `tools/v2/season-opening-check.ts`, `src/lib/acquisition/settle-afl-api.ts`, `docs/v2/evidence/remediation-20261114/rollover/README.md`.
- **Next action:** publish and release (stage I350 must be in the production checkout); owner D-350-1 (recommended: open at least a week before 2027-03-17); the approved I350 ceremony on production; gate G0 in ISSUE-332.
- **Update 2026-11-14 (run 2):** procedure `docs/v2/evidence/remediation-20261114/run2/ops/procedures/01-season-opening.md`; A-06 verified.
- **2026-11-22 (owner Q3, D-350-1 (b)):** attended opening between 2027-02-15 and 2027-03-03, exact date blank (owner). R8 kit; procedure 01 gains the ISSUE-372 season-opening refresh step (no restart fallback).
- **2026-11-22 (run b, decision 5):** date PROPOSED Tuesday 23 February 2027, after the weekly slot (11:00 AEDT proposed); `ATTENDED-DRAFT-20261122b.md`.
- **2026-11-22 (run c):** [R8 draft plan](docs/v2/evidence/backlog-20261121/R8-OPENING-PLAN-2027-DRAFT.md) for Tue 23 Feb 2027 11:00 AEDT. **Next:** owner approval of the plan and a capture/plan date.
- **2026-11-22 (run d):** R8 draft **APPROVED**; capture and plan Fri 19 Feb 2027; revision `7d92042f` unless a later release. **Next:** 19 Feb capture.
- **2026-11-22 (run e):** no change (round 4 did not touch R8). **Next:** 19 Feb 2027 capture.


### AFLDB-ISSUE-351 — Unattended upgrades restart production app and PostgreSQL; promote/rollback activation window

- **Current state — 4 December, PR #12 merged (OPEN; release and R6 NO-GO; not installed).** Qualification before a sitting date is chosen: Astra FAIL at `eca6fd06`, FAIL at `19dea057`, PASS at `7918ef7b`; merge `0ace82f682795985b17542363b7c396896c4af7b`. At closeout, tag object `96f19c3f` peeled to it (dated fact). QBS-7 deferred to the next re-pin, QBS-2 to the next re-dating. The PASS approves no installation, endpoint, date or release; the USB copy is manual recovery evidence only. **Next (owner):** nominate an independently administered AFLDB machine as the off-host endpoint; then its qualification with a genuine scheduled 03:10 transfer and the one-time bundle install. [Record](docs/v2/evidence/closeout-20261204/README.md) §6.
- **Current state — 2 December (evening), dated packet; the 2 Dec sitting is NO-GO (OPEN; release and R6 NO-GO; draft PR; not reviewed, not approved, not installed).** Dated for 2026-12-02 21:00–23:00, cutoff 22:00, restart 22:05: SREV4 = REV `3ba4f3eac1373cfbc518ba3af644bb8da317d19f`, manifest `3549d933…`, `P_VERIFY` `1064e016…`, `P_BUNDLE` `4f80528e…` (OWNER-PROCEDURE re-pinned). NO-GO reasons: no qualified off-host endpoint (`QUALIFIED-ENDPOINT` absent) and so no qualifying 2 Dec off-host receipt; Astra's review, the reinstall, merge/tag and the §6 approval unmet. Record: [SITTING-20261202.md](docs/v2/evidence/release-18a018d6-successor-20261201/SITTING-20261202.md). **Next:** endpoint nomination and qualification incl. a genuine 03:10 transfer; an owner-chosen replacement date and its re-dating; Astra's review; reinstall; approval; merge, tag, sitting.
- **Current state — 1 December, D4 successor packet (OPEN; release and R6 NO-GO; draft PR, unapproved).** Packet for CAND `18a018d6` in `docs/v2/evidence/release-18a018d6-successor-20261201/`: scripts at T `f83c19cc` (manifest `fe9431c5…`), RUNBOOK at P `5fac7af4` (review revision P′ `8b42d0f7`, §0 unchanged); DEV: SUCC4 13/13, Phase 4 15/15, release rehearsal 192/0 (H2 `b5d73bcb`). P3 STOPs on ISSUE-378; P4 STOPs on the PENDING window. **Next:** owner inputs (378, window, verify re-dating, endpoint, approval), Astra review, merge-commit merge and tag move.
- **Current state — 1 December (OPEN; R6 NO-GO; PR 5 draft).** Astra CLOSED OPEN 1 (release case 3) at `45e75c83` after verifying the retained DEV evidence against the delivered Git blobs. No Astra repository finding on PR 5 is open: OPEN 2 (F1) closed at `8755136d`, and the r14/r15 MED and LOW items closed through `378a9c65` and `45e75c83`. The r14 and r15 residuals and the three limits she accepted at `378a9c65` stay as stated. ISSUE-351 stays OPEN for its operational work (Phase 4, off-host qualification, re-dating, the attended reboot); R6 and the production release stay NO-GO. **Owner decisions, 1 Dec (later the same day):** D1 DONE: PR 5 was merged with a merge commit, so `main` is `18a018d6` (parents `17822b29` and `41ac1e59`), and the annotated tag `afldb-gate-reviewed` (object `fa12bcb8`) peels to it. D2 APPROVED: the four evidence-freshness limits (3 h, 1 h, 10 min, 5 min) are accepted unchanged, as policy values and not measurements. D4 APPROVED: `18a018d6` replaces `17822b29` as the release candidate. This authorises only preparing and reviewing a successor packet re-pinned to it. Next: that packet and a re-dated verify bundle (the gates accept 24–29 Nov only), then the live prerequisites listed in the ISSUE-351 section. Record: PR 5 §18.
- **Current operator action — 28 November (OPEN; R6 NO-GO).** **r11 (29 Nov; Astra's cases 2 and 3; tested `fc00ac5349d323a66865084410b57a10fa347eb8`; R6 NO-GO; nothing installed, production not contacted):** GO is used only inside a Phase 4 access hold; the checker requires GitHub's reviewed `main` and the tag `afldb-gate-reviewed` (none yet: every acceptance STOPs until D1); operator commands are the OWNER-PROCEDURE §A blocks. Next: Astra's verdict; Stu's D1–D3 ([r11 record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r11-20261129/README.md)). **r10 (28 Nov; Astra's four acceptance cases; tested `6d0e75ad86bf4b9e2c49b85f453b5fff201c558d`; R6 NO-GO; nothing installed, production not contacted):** an access change or Phase 4 back-out now voids saved 4.4–4.6 and gate verdicts (access epoch; `failed=access`); Phase 4 selects grants by exact `--remove-grant` tokens, and each attempt has its own state directory, seal and printed apply/verify/back-out commands. Next: Astra's verdict on the delivered head; then the owner decisions below, unchanged. [review-fixes-r10-20261128/README.md](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/README.md). **r9 (28 Nov; Astra's three merge blockers; tested `0c8de418`; R6 NO-GO; nothing installed, production not contacted):** (1) the arm-attested G0b option is withdrawn and the wrapper enforces an owner-qualified off-host endpoint with scheduled-transfer evidence; no endpoint is qualified, so G0 STOPs even on a matching streamanator PASS; (2) Phase 3 VERSION PASS is a diagnostic and release G0 / NG-PRE are GO only on `GATE ACCEPT … GO` over saved post-Phase-4 evidence (owner checks PASS, both re-verifications, a later version check, the gate verdict, same boot, fresh); (3) Phase 4 entry admits only the `%sudo` membership or an explicitly disposed rule and backs out exactly. DEV: wrapper 33/33, verify harness 12/12, acceptance 49/49, Phase 4 fixtures 25/25, procedure harness PASS; independent review: no CRIT/HIGH, R9-F-1..F-5, F-11, F-12 fixed; Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/README.md)). Next: Stu qualifies an off-host endpoint (QUALIFY-OFFHOST.md), then OWNER-PROCEDURE Phases 0-4. **r8 (28 Nov; tested `12e46305`; MED-2 and MED-3 stay OPEN on F1 plus owner installation; nothing installed, production not contacted):** every privileged install, maintenance and rollback step is routed through the console as root or a separate `afldb-admin` account with its own key, with bundle bytes and digests only from the owner's workstation clone; [OWNER-PROCEDURE](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md) establishes and verifies that path before any change to arm's access, with read-only checks (arm's sudo, other root routes, PostgreSQL role privileges, protected paths); the installers refuse an arm-descended root session and `sealed_origin_install` pins the whole backup service. Backup (15), verifier (10; A-2 `backup-origin=attributed`, whole A-2 STOP exit 1 on the 25 Nov date gate) and procedure harnesses PASS; independent review rounds 1-3: no CRIT/HIGH/MED, Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/README.md)). New: streamanator's arm is root-equivalent (sudo/docker/lxd), so G0B is not independent until the owner decides. Next: owner Phases 0-4. **r7 review round 1 (28 Nov; tested `7d693020`; MED-2 and MED-3 stay OPEN, now on F1 plus owner installation):** the independent review of `2136f102` found F1 (HIGH, owner decision: root on production is reached through arm's login, so both guarantees hold only with a root path that does not pass through it, i.e. the console or a separate admin account; `sudoers` unchecked), F2-F3 (MED) and F4-F5 (LOW). F2-F5 and the INFO items are fixed (sanitised and neutralised relays, seal `/4` with a recomputed catch-up label, completion record, bounded root reader); backup harness 13/13 and verifier harness 7/7 PASS at `7d693020` (RID `t7d693020`), including production timer timing and the reviewer's forged-comment attack. Still open: F1, whether arm's PostgreSQL role is a superuser, owner installation. [Record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md). Earlier:  MED-3: a system account `afldb-backup` produces the nightly dump, and a root `ExecStartPost` seals and publishes it root:afldb-backup-read 0440. The gate rule `sealed_origin` reads root facts only and names catch-up dispatches. MED-2: G0 and A-2 GO evidence is now only the owner-path verdict (`afldb-verify-call.sh g0|a2`, account `afldb-verify` with a forced command and Stu's own key); verdicts printed by arm-run scripts are information only. Tested `5c2c2280`, pins at `bfa09946` (R6 manifest `426c07ff…`, release `SHA256SUMS` `52900a0e…`, gate comments only). Rehearsed on real systemd: backup 10/10 scenarios, verifier 6/6 (G0 PASS; A-2 STOP on the dated fixture and container, with backup attribution positive), driver proof PASS, release rehearsal 92/0, the new unit case 46/46. The root facts reader is flagged for the reviewer. Installation must precede the qualifying 02:20 backup ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md)). **r6 (28 Nov, PROPOSED; Astra re-review pending; nothing installed or run on production):** backup origin now rests on a root-owned attestation record written by an `ExecStartPost=+` writer while the timer's start job is live, binding the invocation and the dump's name and full sha256 (hashed as arm); the arm-writable `trigger:` line is no longer read and `scheduled-backup.sh` is back to the production bytes. Until the writer is installed both G0 and A-2 STOP with "scheduled origin unproven". Real-systemd callers (unchanged G0 and A-2, ten scenarios) all as expected; G0 still runs as arm, so its printed verdict is not independent of arm's login environment (owner decision, MED-2), and an arm process can substitute the dump in-run before the sidecar is written, so a PASS does not prove the bytes are tonight's dump (owner decision, MED-3) ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r6-20261128/README.md)). R6 did not run, and the 25 Nov window lapsed unused. **r4 fixes, 27 Nov (PROPOSED; Astra re-review pending; nothing approved, installed or run on production):** Astra's eight findings on draft PR 5 are fixed at tested revision `a203c927`, with the runbooks pinned at `b563a528` (R6 manifest `3c671c4b…`, release `scripts/SHA256SUMS` `744e52ca…`) and rehearsed on DEV: 302 cases OK, unit tests 62/62, release rehearsal 92/0 ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r4-20261127/README.md)). The amended P4 STOPs against a checkout without `release.mjs --not-after`, which includes `17822b29`. **Next: Astra re-review of draft PR 5 at the pushed head.** The Tuesday deferral is treated as ambiguous by the owner (27 Nov). **Needed before R6 can be GO:**
  - the handoff input: an owner ruling on APPROVAL-20261124.md:9, or the next release sitting's `R6-HANDOFF` lines;
  - a re-dating amendment of `r6-pre-verify.sh:272`, with a new pin;
  - Astra's PASS at that commit;
  - a new owner approval;
  - on the day: its own backup, pull and 03:30 verification restore (a Wednesday, by the same-day rule), plus console and recovery checks.
  Full list: the 27 Nov block in the `issues.md` entry. *Superseded 23 Nov wording:* R1 was installed Sunday. R6 is pinned to the tested helper commit. Wednesday’s restore must match the scheduled verification service journal record, dump, state and database comment. Functional revalidation requires worker identities 1 and 2. The reboot remains NO-GO pending Wednesday’s own evidence and attended recovery.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **2026-11-22 (A2): R1 INSTALLED** (`host-gate --strict`: "needrestart holds afldb and postgresql"). **Missing:** the attended reboot to `6.8.0-149` (Wed 25 Nov 10:00 AEDT, own session and approval) and the first weekly window. Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md) §3.1.
- **Severity / area:** Medium; production operations.
- **State:** Open. **2026-11-14 (local, qualified, not published):** `release.mjs` promote/rollback require `--attended`, `host-gate`, activation audit (`InvocationID`/`NRestarts`), rollback ledger check; needrestart hold and PostgreSQL apt blacklist PREPARED, NOT INSTALLED. Reboot pending on production (separate owner operation).
- **Key files:** `deploy/release.mjs`, `deploy/host-policy/`, `docs/deployment.md`, `docs/v2/evidence/remediation-20261114/hostops/README.md`.
- **Next action:** publish; owner D-HO-1 (install policy + weekly owned window), D-HO-4 (`--attended`), D-HO-6 (attended reboot).
- **Update 2026-11-14 (run 2):** `--attended` is a declaration only (documented). Procedures 02 (weekly owned window; the owner holds PostgreSQL updates) and 03 (reboot; GRUB is hidden, so the console fallback is unverified).
- **2026-11-22 (owner Q4):** D-HO-1 install (R1), D-HO-4 recorded, reboot per procedure 03 (F-02, F-06). Proposed weekly slot Tuesday 10:00–10:30 AEDT (alternate Thursday); reboot prerequisites with status in `kits/KITS-20261122.md` §R1/R6. Nothing installed.
- **2026-11-22 (run b, decision 5):** weekly slot PROPOSED Tuesday 10:00–10:30 Melbourne time (AEDT to 2027-04-04, then AEST); R6 remains its own sitting; consolidated draft `ATTENDED-DRAFT-20261122b.md`.


- **Packet 6R follow-up (2026-11-18).** Carry explicit owner confirmation for the same restart through S7 and S8. See item 5 of the [AFLDB-ISSUE-366 playbook](issues/closed/AFLDB-ISSUE-366.md). The recorded sitting passed both checks. **2026-11-19:** implemented locally under ISSUE-366 (`--confirm-restart-invocation`, bound to one InvocationID, reaches S7 and S8); host policy D-HO-1/4/6 unchanged.
- **2026-11-22 (run c):** R1 approved for A2 (Tue 24 Nov). R6/R7 after the owner's return (date unknown); deferral consequence in `DECISIONS-20261122c.md` §5.1. **Next:** A2 R1; return date or alternate operator for R6.
- **2026-11-22 (run d):** [R6 kernel check](docs/v2/evidence/backlog-20261121/r6-kernel-check-20261122/README.md): two CISA-KEV kernel CVEs fixed in installed 149, running 137, no Livepatch; **reboot before the leave warranted**, proposed Wed 25 Nov 10:00 AEDT (owner decides). R7 on/after Thu 7 Jan 2027. **Next:** A2 R1; the owner's R6 decision.
- **2026-11-22 (run e, round 4):** **R6 APPROVED** Wed 25 Nov 10:00-11:00 AEDT, fallback 14:00-15:00; [runbook](docs/v2/evidence/backlog-20261121/ATTENDED-PLAN-R6-20261125.md) NO-GO by default (named items), GRUB option B (saved default 137 + one-shot 149, restored after acceptance), Recovery Console login check, snapshot (disposal review 7 Jan 2027), timers, rollback, timing; advisories independently re-verified (agree with run d). Not rehearsed on a droplet. **Next:** A2 R1 (Tue); R6 (Wed).

### AFLDB-ISSUE-352 — No scheduled production backup, restore verification or off-host copy

- **Current operator action — 28 November (OPEN).** **r11 (29 Nov; tested `fc00ac5349d323a66865084410b57a10fa347eb8`; R6 NO-GO; nothing installed):** revocation now takes effect at acceptance; qualification runs from a fresh workstation (dedicated known_hosts, console-verified enrolment). **r10 (28 Nov; tested `6d0e75ad86bf4b9e2c49b85f453b5fff201c558d`; R6 NO-GO; nothing installed):** G0b counts only a dump the identified 03:10 invocation itself RECEIVED, with a RECEIPT after its END rc=0 (possession, a different dump or a failed run STOPs); candidate evidence for an unpinned endpoint (`candidate-g0`/`candidate-version`) removes the qualification loop, and `--pin-rev` binds acceptance to the committed pin. Next: Astra's verdict; Stu qualifies an endpoint (none today). [review-fixes-r10-20261128/README.md](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/README.md). **r9 (28 Nov; Astra's three merge blockers; tested `0c8de418`; R6 NO-GO; nothing installed, production not contacted):** (1) the arm-attested G0b option is withdrawn and the wrapper enforces an owner-qualified off-host endpoint with scheduled-transfer evidence; no endpoint is qualified, so G0 STOPs even on a matching streamanator PASS; (2) Phase 3 VERSION PASS is a diagnostic and release G0 / NG-PRE are GO only on `GATE ACCEPT … GO` over saved post-Phase-4 evidence (owner checks PASS, both re-verifications, a later version check, the gate verdict, same boot, fresh); (3) Phase 4 entry admits only the `%sudo` membership or an explicitly disposed rule and backs out exactly. DEV: wrapper 33/33, verify harness 12/12, acceptance 49/49, Phase 4 fixtures 25/25, procedure harness PASS; independent review: no CRIT/HIGH, R9-F-1..F-5, F-11, F-12 fixed; Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/README.md)). Next: Stu qualifies an off-host endpoint (QUALIFY-OFFHOST.md), then OWNER-PROCEDURE Phases 0-4. **r8 (28 Nov; tested `12e46305`; MED-2 and MED-3 stay OPEN on F1 plus owner installation; nothing installed, production not contacted):** every privileged install, maintenance and rollback step is routed through the console as root or a separate `afldb-admin` account with its own key, with bundle bytes and digests only from the owner's workstation clone; [OWNER-PROCEDURE](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/OWNER-PROCEDURE.md) establishes and verifies that path before any change to arm's access, with read-only checks (arm's sudo, other root routes, PostgreSQL role privileges, protected paths); the installers refuse an arm-descended root session and `sealed_origin_install` pins the whole backup service. Backup (15), verifier (10; A-2 `backup-origin=attributed`, whole A-2 STOP exit 1 on the 25 Nov date gate) and procedure harnesses PASS; independent review rounds 1-3: no CRIT/HIGH/MED, Astra pending ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r8-20261128/README.md)). New: streamanator's arm is root-equivalent (sudo/docker/lxd), so G0B is not independent until the owner decides. Next: owner Phases 0-4. **r7 review round 1 (28 Nov; tested `7d693020`; MED-2 and MED-3 stay OPEN, now on F1 plus owner installation):** the independent review of `2136f102` found F1 (HIGH, owner decision: root on production is reached through arm's login, so both guarantees hold only with a root path that does not pass through it, i.e. the console or a separate admin account; `sudoers` unchecked), F2-F3 (MED) and F4-F5 (LOW). F2-F5 and the INFO items are fixed (sanitised and neutralised relays, seal `/4` with a recomputed catch-up label, completion record, bounded root reader); backup harness 13/13 and verifier harness 7/7 PASS at `7d693020` (RID `t7d693020`), including production timer timing and the reviewer's forged-comment attack. Still open: F1, whether arm's PostgreSQL role is a superuser, owner installation. [Record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md). Earlier:  MED-3: a system account `afldb-backup` produces the nightly dump, and a root `ExecStartPost` seals and publishes it root:afldb-backup-read 0440. The gate rule `sealed_origin` reads root facts only and names catch-up dispatches. MED-2: G0 and A-2 GO evidence is now only the owner-path verdict (`afldb-verify-call.sh g0|a2`, account `afldb-verify` with a forced command and Stu's own key); verdicts printed by arm-run scripts are information only. Tested `5c2c2280`, pins at `bfa09946` (R6 manifest `426c07ff…`, release `SHA256SUMS` `52900a0e…`, gate comments only). Rehearsed on real systemd: backup 10/10 scenarios, verifier 6/6 (G0 PASS; A-2 STOP on the dated fixture and container, with backup attribution positive), driver proof PASS, release rehearsal 92/0, the new unit case 46/46. The root facts reader is flagged for the reviewer. Installation must precede the qualifying 02:20 backup ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r7-20261128/README.md)). **r6 (28 Nov, PROPOSED; Astra re-review pending; nothing installed or run on production):** backup origin now rests on a root-owned attestation record written by an `ExecStartPost=+` writer while the timer's start job is live, binding the invocation and the dump's name and full sha256 (hashed as arm); the arm-writable `trigger:` line is no longer read and `scheduled-backup.sh` is back to the production bytes. Until the writer is installed both G0 and A-2 STOP with "scheduled origin unproven". Real-systemd callers (unchanged G0 and A-2, ten scenarios) all as expected; G0 still runs as arm, so its printed verdict is not independent of arm's login environment (owner decision, MED-2), and an arm process can substitute the dump in-run before the sidecar is written, so a PASS does not prove the bytes are tonight's dump (owner decision, MED-3) ([record](docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r6-20261128/README.md)). **Met:** the Tuesday 24 Nov scheduled copy, `SCHEDULED-COPY-VERIFIED`, verifier exit 0 (release G0; sitting record in `docs/v2/evidence/release-17822b29-20261124/`). **Remaining:** one captured scheduled weekly verification restore with its backup and pull (any Wednesday 03:30 timer run; the 25 Nov run counts if read), and D-HO-7 at R7 (on or after 7 Jan 2027). *Superseded 23 Nov wording:* Reviewed helpers installed on streamanator at 11:20:29 AEDT. Monday’s attended restore passed at 11:35:34 AEDT and the private cluster was cleaned. Both post-install checks now pass. Monday remains copy verified, scheduled origin unproven. Tuesday’s 03:10 dispatch and Wednesday’s separate 03:10 copy and verification restore remain open. Local rollback reports exit 5 when it cannot verify prior state. Preserve D-HO-7 for R7.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **2026-11-22 (A2): R3 installed; first off-host copy verified and restored; cron r3 installed (first pull Mon 23 Nov 03:10 AEDT).** `offhost-pull.sh` stamp-timezone defect found and fixed locally (42/42 tests; installed `a3775aea…`). **Missing evidence:** the next nightly appearing off-host within 25 h (Mon 23 Nov 03:10, `a2-cron-observe.sh r3`), the first Wednesday verification (Wed 25 Nov 03:36:35), D-HO-7 at R7. Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md) §3.3, §5.
- **Severity / area:** Medium; backup and recovery.
- **State:** Open. **2026-11-14 (local, qualified, not published; not installed):** `scheduled-backup.sh` (backup/verify/status), backup units, `offhost-pull.sh`, V2 DR runbook (`docs/backup-restore.md`); proposed RPO 24 h, RTO 1 h (database, host intact).
- **Next action:** publish; owner D-HO-2 (install units), D-HO-3 (off-host destination; recommended pull), D-HO-5, D-HO-7.
- **Update 2026-11-14 (run 2):** procedure 05; A-04 verified. The serving checkout's bare `backup.sh` prunes dumps, so always use `--dir`.
- **2026-11-22 (run c):** R3 approved for A2 (units, attended runs, restore target pre-check, pull key, first pull, first-copy restore); daily pull cron unapproved; five databases retained. **Next:** A2 R3; cron question; 25 h and Wednesday evidence.
- **2026-11-22 (run d):** daily off-host pull cron **APPROVED** (A2 §4.3 step 13 after the first-copy restore PASS; first run Wed 25 Nov 03:10). **Next:** A2 R3; observe 25 Nov.
- **2026-11-22 (run e, round 4):** R3 cron approval applies after the first-copy restore PASS (unchanged); the first scheduled backup (02:20), verification (03:30) and off-host pull (03:10) of Wed 25 Nov are verified read-only as R6 steps A-1/A-2/A-4 before the reboot. **Next:** A2 R3; Wed 25 Nov evidence.


### AFLDB-ISSUE-357 — ISR persists a page per non-canonical id spelling and per 404 path

- **Current operator action — 22 Nov Sunday review (OPEN):** R4 deny installed and probes passed Sunday. Owner operational acceptance remains open; retain beta gate until a cache bound and disk alert exist, with F-09 prune validation.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **2026-11-22 (A2): R4 DONE; the deny is live** (probes PASS; Caddyfile `f00859d5…`). Open for the owner's acceptance and the pre-launch requirements. Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md) §3.4.
- **Severity / area:** Medium; public frontend. **State:** Open, narrowed 2026-11-14: strict canonical id/season parsing implemented locally (non-canonical spellings are 404s, 10–70× less disk per path); every distinct 404 or slug-redirect path still persists about 50 KB.
- **Next action:** publish; owner O-1 (Caddy deny of junk paths and accept the residual, recommended).
- **Update 2026-11-14 (run 2):** O-1 (A) implemented: the Caddy path-shape deny, 0 mismatches over 35,340 legitimate and 2,131 deny paths. **Residual MED:** unknown well-formed slugs persist about 76 KiB each, and only the beta gate protects against that. **Next:** publish; owner installs (combined Caddy install, packet B7); keep the gate on until a bound and a disk alert exist; operational acceptance is the owner's.
- **2026-11-22 (owner Q6):** beta gate stays on; R4 deny via the combined Caddy change; cache bound and disk alert recorded as pre-launch requirements; F-09 a follow-up.
- **2026-11-22 (run c):** R4 approved for A2, last (after the A1 observation). **Next:** A2 R4 probes.


### AFLDB-ISSUE-362 — Auth and log hygiene (Low; OPEN)

- **Current operator action — 22 Nov Sunday review (OPEN):** R4 filter live; R5 retained logs restricted and verified Sunday. Earliest disposal REVIEW Thu 7 Jan 2027; disposal needs separate owner approval. No disposal authorized by these fixes.

Historical investigation and dated instructions below are retained for provenance; the current action above takes precedence.

- **2026-11-22 (A2): R4 filter live and proven; R5 DONE** (retained, restricted, `sha256sum -c` VERIFIED, 11 files / 10 sums). Open until the review on or after Thu 7 Jan 2027. Record: [SITTING-A1-A2-20261122.md](docs/v2/evidence/backlog-20261121/SITTING-A1-A2-20261122.md) §3.4-§3.5.
- **362** Caddy log filter and epoch-held admin claims implemented locally; **next:** owner O-3 install the Caddyfile (A2 R4, Tue 24 Nov); O-1 superseded 22 Nov run c: pre-fix logs RETAINED (R5) pending a retention decision.
- **362 (run d, 2026-11-22):** R5 = retain with **restricted access** (A2 §4.5a after R4); [expiry options](docs/v2/evidence/backlog-20261121/R5-RETENTION-PROPOSAL.md) for the owner; R4 probes extended (magic link, Referer).
- **362 (run e, 2026-11-22, round 4):** R5 **APPROVED** as retention: §4.5a + owner re-verify + inventory in A2; the 4 Sep file recorded ALREADY ROTATED OUT; **Thu 7 Jan 2027 = earliest disposal REVIEW date** (disposal a separate approval); retained-paths template and review helper. **Next:** A2 R4/R5 (Tue); review on or after 7 Jan 2027.
- **363 RESOLVED 2026-11-22 (run b)** (S + P-full; history below; G-c re-homed as ISSUE-373, which was resolved 2026-11-22 run d as an accepted residual). Originally: TST-4..9 implemented locally; `settle-afltables` timing out under full parallel load.
- **364** `next dev` fixed, `node_modules` check (warn-only), lint ratchet `npm run lint:gate`; **next:** owner O-2 wire the lint gate.
- **Run 2 (2026-11-14):**
  - **362:** B-05 re-authentication; redaction in any spelling and in the `Location`/`Refresh` headers. **Next:** combined Caddy install (B7), then O-1 logs.
  - **363:** per-file disposable databases (opt-in, `MODE=all`), hardened after REVIEW-D. **Next:** publish; decision (3) needs a rebuilt `afldb_test`; follow-up for `settle-afl-api-state-b`.
  - **364:** the lint gate is wired into preflight/merge:ready as a **ratchet** (338 errors allowed; not clean lint). **Next:** publish; the owner accepts the merge-time ratchet as O-2.
- **Run 3 (2026-11-15):**
  - **363 (partially resolved locally):** T363-1 fixed (state-b owns its provider id), `settle-afl-api` stops deleting the snapshot row, `settle-afl-api-brownlow` restores its season's `stat_availability` (the run-1 war-years failure), issue276 fixtures fixed, 4 `database` witnesses re-pinned; isolated rebuild PASS; per-file run at `692b1902` 42 failed (all classified) / 3,457 passed, 6 gone, 0 new. **Next:** publish; owner decisions on 27 stale witnesses, the 2026 gates, the Coleman 46 pin and the birth-date pins; then shared-mode T363-2/T363-3.
- **Run 4 (2026-11-15):**
  - **363 (fixed locally except owner-decision items):** 363-W/G/C/B and 363-3 implemented; T363-2/T363-3 and the shared-mode leaks fixed (shared mode fails exactly the per-file ids); 40 rebuild-only failures fixed; issue276 finals coverage and the Brownlow suites' owned ids restored. **Next:** publish (packet 4 A); owner decision on Gridley / the rebuild's 0 `data_overrides` (3 rebuild ids, class 5).
- **Published 2026-11-16 (`origin/main` = `a2e6ea99`):**
  - **363:** **Next:** owner decision G-1; test-isolation follow-up for T-2's residue (`awards-reload-links` restores only `award_winners` rows and award spans; `award_nominations`, `hall_of_fame`, `honour_team_members`, `captaincies` content and `import_batches` growth still differ after a shared run).
- **2026-11-21 (backlog run, local, unpublished):**
  - **363:** T-2 residue **fixed** (`df25d0d0`): the file restores all five honours tables and its import batches; whole database equal to its base after a shared run on the accepted rebuild and the 4 Nov snapshot; per-file 109/109. G-1 measured (full tracked GAP-029 layer passes G-a/G-b, equal to the snapshot; G-c fails on every base). Both LOW shared-mode residues fixed red/green (`7f73f8f9` special-records `imported_at` truncation; `3b79af70` Brownlow fixture late seed after sweep), closure-verified. **Next:** owner G-1 + G-c disposition (`docs/v2/evidence/issue363-20261121/README.md` §5); publish.
- **2026-11-22 (backlog run):**
  - **362 (owner Q7):** O-3 install as the single combined Caddy change (R4). O-1 not decided: log paths, retention and the live-invite check (0 live invites at R0) presented in `kits/KITS-20261122.md` §R4/R5; nothing deleted.
  - **363 (Q9):** G-1 and G-c quoted and recommended (S + P-full; G-c as a new Low Gridley-corpus issue); **no decision recorded**.
  - **364 RESOLVED** (owner Q8): merge-time ratchet accepted as O-2; criteria verified (`c79d7d06` in `origin/main`; preflight/merge:ready wiring; `lint:gate` 338/43 at `b40c13ff`).
- **2026-11-22 (backlog run b):**
  - **363 RESOLVED** (owner decision 3, S + P-full): opt-in `tools/v2/rebuild-tier-p.ts` (`1fd51dae`); G-a and G-b pass on two builds, deterministic (content fingerprint `6f988a67…` equal), tier S template byte-identical before/after; G-c to ISSUE-373.
- Details: their `issues.md` entries.

**AFLDB-ISSUE-366 resolved locally 2026-11-19** (qualified on streamanator; local commit, not published or deployed). Successor B1a procedure in `tools/v2/b1a-successor/`: R1 decides only when the attempt and its transaction are terminal and exits with its verdict; P6 is bound to the P3c BEFORE capture and refuses drift before the UPDATE; the reversal requires the exact repaired image (content fingerprints) and `--approval-ref`; P10's three controls are in its verdict. `release.mjs status` and `post-install-check.sh` take `--confirm-restart-invocation <InvocationID>`, passed to S7 and S8. Unit 88/88, integration 14/14 on disposable PostgreSQL 16, typecheck clean. Synthetic only; the successor procedure needs its own owner approval before use. Removed from this index and the Open Issues table. Record: its `issues.md` entry; runbook `issues/closed/AFLDB-ISSUE-366.md`.

**AFLDB-ISSUE-365 resolved 2026-11-18** (packet 6R Amendment A1, owner-approved replacement window 13:00–15:30 AEDT after the morning sitting stopped at P1 with no production change; STAMP `20261118T021817Z`). B1 released D-365-1 (`a2e6ea9995a4-aKAYwf0qC4go6JJWiHhv5`); B1a, after a fresh dump (sha256 `7e85e8a2…758a`) restore-verified on DEV, returned `P6 RESULT COMMITTED EXACT`; its separate read-only acceptance read `pss2026|pending|669|0` with `ACCEPTANCE-DIFF EXACT`. P9 (S7+S8), S9 and P10 (64 samples) PASS (terminal transcript excerpts); P11 `OBSERVATION PASS (4 ticks)` to 14:38:20 AEDT (workstation log). Browser spot-check unconfirmed. No rollback, reversal or restore. **Still open: D-365-W** (public wording for a `pending` season; separately gated; interim wording accepted). Removed from this index and the Open Issues table. Record: its `issues.md` entry; `docs/v2/evidence/remediation-20261114/run6r/sitting-a1-exec-20261118/README.md`.

**Resolved locally 2026-11-14 (qualified, not published, not deployed):** ISSUE-353 (Match Sheet dependent refusals), 354 (active-only override merge), 355 (Grid Solver NULL guard), 356 (NL least/marquee/period words, `PARSER_VERSION` 68), 358 (pins, stage map, restore-order test), 359 (parameter hardening, drill-down cap), 360 (tied holders, head-to-head link, sitemap), 361 (players index CTE, compare gate). Removed from the open list; full records in `issues.md`.

**AFLDB-ISSUE-336 resolved 2026-11-13** (production data verified; records only, nothing further deployed). The draft pages separate the categories and number picks within their own draft (released to production in r2, `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x`, accepted 2026-11-12); D-336-2 inserted the 35 missing DraftGuru Pre-Draft rows (COMMITTED_VERIFIED and ACCEPTED 2026-11-12); Step G (2026-11-13, read-only): reconciliation against the owner CSVs **5,966 = 5,966** (0 unmatched either side, no per-category count difference; the only field differences are the 187 D-336-3 origins, kept by decision (A)); `draft_picks` 6,853 including ids 6819–6853; 8 manual rows and 8 active draft overrides; serving release `c1c4b22ee150-bTVyci1eHVcKvSKDVZl_x` status and health PASS; the beta-gated page check of `/draft/2008`, `/draft/2025` and `/draft/2009?view=pre-draft` (plus the 2008 and 2025 Pre-Draft views) at desktop 1280×800 and mobile 390×844: Pre-Draft 4, 4 and 36, every inserted name present, Pre-Draft selections unnumbered, no page or console errors, anonymous requests still 307 to `/beta`. **Automated runner verdict: FAIL 77/83** (raw `browser/result.json` preserved unmodified). All six failures are the "authenticated HTTP 200" URL check. **Documented assessment, not an automated pass:** the check's predicate `page.url().includes('/beta')` also matches the host `https://beta.afldb.com`, so it cannot pass on that host; each of the six pages returned HTTP 200, passed every content check on the same page, and its screenshot shows the draft page, while anonymous requests for the same paths returned 307 to `/beta`. All 10 screenshots inspected. D-336-3 was decided (A) and is carried by ISSUE-348. Removed from this index and the Open Issues table. Record: its `issues.md` entry; runbooks `issues/closed/AFLDB-ISSUE-336.md` and `issues/closed/AFLDB-ISSUE-336-DEV-DEPLOYMENT.md`; pre-closure index sections `issues/closed/AFLDB-ISSUE-336-INDEX-SECTION-20261111.md` and `issues/closed/AFLDB-ISSUE-336-INDEX-SECTION-20261113.md`; evidence `docs/v2/evidence/issue336-d3362-stepg-20261113/README.md`.

**AFLDB-ISSUE-349 resolved 2026-11-12** (published by fast-forward of `origin/main` `595dc394..ae47f94f`; ops tooling only, nothing deployed). Both I336 clients pin `TimeZone` to `Etc/UTC` (`a25306f9`); Linux `gap029-ops` 85/85, typecheck and a Melbourne-versus-UTC red/green simulation passed, then the production plan at that pin completed (digest `afa26158…f608`). Removed from this index and the Open Issues table. Record: its `issues.md` entry; evidence `docs/v2/evidence/issue349-utc-20261112/` and `docs/v2/evidence/issue336-d3362-plan-20261112/`.

**AFLDB-ISSUE-346 and AFLDB-ISSUE-347 resolved 2026-11-12** (published by fast-forward of `origin/main` `12aa6e29..9e8a85b7` on 2026-11-12, OD-6; tooling and records only, nothing deployed). 347: `restoreTag()` derives the GAP-029 runner's restore TAG from the stage length (`718d39c6`); `gap029-ops` 84/84 at the published tip. 346: the gated migration-only DEV route `sync-dev.ps1 -SkipBuild -SkipRestart` (`4b6f9410`, `5c1c8704`, `17f63993`); Linux harness 86/0 at the published tip; R1–R5 accepted 2026-11-11; the runbook §2 operator restrictions bind and "never `db:migrate` by hand on DEV" is permanent. `merge:ready` 347 and 346 and `preflight --mode merge` READY in a fresh streamanator clone. Removed from this index and the Open Issues table. Records: their `issues.md` entries; runbook `issues/closed/AFLDB-ISSUE-346.md`.

**AFLDB-ISSUE-280 resolved 2026-10-15, DEV-scoped** (code `c68e1214`; installed on DEV by the gated deployment of `0cb3d20c` at 22:07 AEDT; accepted 22:26-22:55 AEDT). DEV stayed at `0cb3d20c` (BUILD_ID `jfwHG_Ru35eHV1Q9_O6oy`); no redeployment. **D-280-1 amended (owner, 2026-10-15):** one magic-link issuance for `stuart.villanti@gmail.com` through DEV's existing journal fallback; no SMTP configuration and no external email. The address was first verified allowlisted and not revoked (`/admin/access`, read-only). Under the D-280-2 criterion (reviewed simulated prefetch, one human confirmation, refused replay): one link issued at 11:50:30 UTC (audit `beta.magic_link_issued`, `delivered=false`; exactly one journal line, redacted in every record); the owner obtained it privately (their own terminal read the journal line, the clipboard excluded from history) and pasted it into the hidden box of an isolated test-browser window; it was never in chat and never saved. Before confirmation, `prefetch-sim.py --expect confirm`: 3 GET 200 "Confirm sign-in", no `afldb_beta` cookie, no `Location`, HEAD 200, EXPECTATION MET (token sha256[:8] `8c6493a5`, 43 characters); audit before confirmation: issued present, **no** verified event (1,072 events; baseline 1,071). The owner pressed "Sign in to the beta" once at 11:51:19 UTC (I issued no click): httpOnly `afldb_beta` cookie, landed on `/`, exactly one `beta.magic_link_verified`. Replay in a brand-new cookie-less browser context (the link was read inside the browser process from the test page's history, never printed): GET 200 confirmation page, no `Set-Cookie`, no `Location`, robots `noindex, nofollow`, referrer `no-referrer`; the button pressed once; redirected to `/beta` with no cookie; the audit then still showed exactly one verified event (1,073 events = baseline + issued + verified; no `beta.magic_link_revoked_email`). Journal check since 22:27:31: PASS (523 lines; the three `ERROR` matches are HTTP-200 requests for the static chunk `error-*.js`; no syntax error, unhandled, ECONNREFUSED or digest line). Visual: V-280-1 (desktop 1280x800) and V-280-2 (mobile 390x844, no horizontal overflow) were captured at replay time, i.e. of the same link's confirmation page after its token was spent (a GET reads no table, so the page is identical), because the owner clicked before the unused page could be captured; V-280-3 is the signed-in landing. Screenshots are viewport-only; URL metadata is path `/beta/verify` with `token=<redacted>`. Credential hygiene: a leak scan of the evidence found no token or link. Effects: `beta_login_tokens` +1 row (hash only, now used), `auth_audit_log` +2; no allowlist, settings, `.env`, hook, schema or SMTP change; no email; PROD untouched. **Limits:** actual link-scanning gateway behaviour remains untested (D-280-2); the pre-fix defect was not reproduced on the previous build (the optional control was not authorised); the replay and the captures were driven by the browser tool, the confirmation click was the owner's. PROD installation and acceptance pending. Evidence (workstation, not in the repository): `D:\tmp\dev-deploy-280-308-20261015-r2\run-20261015-2227-280\` (`SHA256SUMS.txt`, 18 files; decisions verbatim in `OWNER-DECISIONS.md`; results in `accept\ACCEPTANCE-RESULTS.md`). Full record: `issues.md` (ISSUE-280 entry) and `issues/closed/AFLDB-ISSUE-280.md` §22.

**AFLDB-ISSUE-308 resolved 2026-10-15, DEV-scoped** (code `16f31a67` and `46cb380e`; installed on DEV by the gated deployment of `0cb3d20c` at 22:07 AEDT). ISSUE-308 DEV acceptance (2026-10-15, after the deployment of `0cb3d20c`): `award_winners` 118 (All-Australian 1987, "Matthew Campbell", Brisbane) was re-read first and still matched the reviewed evidence (unlinked, `unmatched`; player 9257 Matthew Campbell, Brisbane Bears 1987-1993, 79 games, born 30 Jan 1964); one Super Admin approval through the drawer (score 97 Very high, bulk-ready) returned "Suggested match approved." without hanging; the follow-up `POST /admin/player-links/revalidate` returned 200 `{"ok":true}` from worker 1 (pid 2084226, build `jfwHG_Ru35eHV1Q9_O6oy`); the public page `/awards/all-australian/1987` then served the link `/players/matthew-campbell-9257` on worker 1 in 24 of 24 fresh-connection requests (and, see limits, on every worker); the after-read shows id 118 `player_id` 9257 `resolved`, linked 3471 -> 3472, unlinked 241 -> 240, total and max_id unchanged, `fingerprint_excl_target` unchanged (`3e15c68aee8d6f0a264fcefc1010d2d7`), so no other row moved; `/admin/audit` shows exactly one new `player_link.suggestion_approved` (targetTable `award_winners`, targetId 118, playerId 9257). **D-308-3 (owner, 2026-10-15), recorded as an explicit amendment of R308 §14 item 2.** Original criterion, preserved as history: "on DEV: approve one suggestion and request the award page", which must show the linked player. Amended criterion: a successful revalidation and linked-player rendering **on the worker that answers the follow-up POST**; the other workers may retain their cached page until it expires. No cluster-wide invalidation is claimed: `revalidatePath` reaches one worker's ISR cache (per-worker caches, ISSUE-134), which is a limitation of the mechanism, not fixed here. Limits: the four workers all showing the link is **not** evidence of cluster-wide invalidation, because the deployment restart emptied every worker's cache after the pre-approval probe, so the per-worker limit was neither shown nor refuted; the `player_link_resolutions` row was not independently read (not claimed); the bulk-approve path was not exercised; screenshots are viewport captures (V-308-1..3) with exact URLs recorded; whether the ISSUE-087 hang reproduces on Next 16.3.1 stays unknown (this action never calls `revalidatePath`, and none was seen). D-308-2: restoration declined, so the approved link stays (with its resolution and audit history). PROD installation and acceptance pending. Full record: `issues.md` (ISSUE-308 entry) and `issues/closed/AFLDB-ISSUE-308.md` §22.

**AFLDB-ISSUE-277 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `8450134b`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). D-277-1 (owner): option (a), with the save-time replay-compatibility guard. A Data Editor save of `dob`, birth year, height, weight or notes for a player whose only durable identity is the `manual_admin_edit` token wrote no override, so the next replay re-created the old value while the audit row still named the change. `saveEdit` now plans, before the canonical write, a merge of the edited group into the player's active creation record, refuses the save whole when the merged record would fail the replay's own pre-check (no `display_name`, or a `dob` without a usable confidence), and otherwise writes the merge and its own `manual_identity_record` audit row in the same transaction. Players holding an AFL Tables identity are unchanged. Validation, on `afldb_test` only: 8 new PostgreSQL cases, including the real `replay_admin_overrides('players')` re-creating a deleted player with every edited value (rolled back) and a guard that agrees with that replay on four record shapes; the whole `data-editor` file 52 passed; the DB-free source contract 74 passed; 6 of 8 new cases fail on the unfixed source; 7 of 7 mutants killed; residue 0; `tsc` and `git diff --check` clean. A read-only census found 92 manual players on DEV and on PROD, none token-only. **Limits:** not deployed; no DEV or PROD write; a player with a token but no active record, or no identity at all, is still not durable (unchanged); the replay's `afltables_profile_path` arm is not mirrored. Detail: `issues.md` (ISSUE-277 entry) and `issues/closed/AFLDB-ISSUE-277.md` §17-§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-282 resolved 2026-10-15** (merge-scoped; implementation `9baba193`, records `5906e426`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). Each of the five replace transactions (award winner, Hall of Fame inductee, honour-team member, first-kick goal, after-the-siren kick) returned the revalidation paths of the voided row only, so the created row's award, season, player, club, match or team pages stayed stale until their ISR window expired (up to a day). Each now reads the created row inside the transaction and returns the de-duplicated union of both rows' paths. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): `admin-awards` 4 focused cases passed and `admin-special-records` 2, including new replace cases for honour-team members and after-the-siren kicks, which had none; the same cases fail 4 and 2 on the unfixed source; 16 of 16 mutants killed; fixture residue 0 on 14 selectors throughout. `tsc`, `eslint` and `git diff --check` exit 0. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; the action layer's use of the returned paths was not exercised; the whole integration files and the awards file's python replay tests were not run; ISSUE-283 is separate. Detail: `issues.md` (ISSUE-282 entry) and `issues/closed/AFLDB-ISSUE-282.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-283 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `f0a0c917`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The award create forms offered an "Administrative note (kept with the audit entry)" that the three award create actions never read, so every creation audit entry carried the row's public text as `data_edits.note`; in every replace the note reached only the voided or suppressed half. The create actions now pass `adminNote`, the award, Hall of Fame and honour-team inserts record it as the creation audit note (the row's text stays in `new_values`), and all five replace functions hand it to the created half; a plain special-record create, which has no admin-note field, is unchanged. A create (or special-record replace) with no note now writes an empty audit note instead of the record text. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): `admin-awards` 7 new cases and `admin-special-records` 4, with 5 new DB-free action cases; the same cases fail 7, 3 and 3 on the unfixed source; 18 of 18 mutants killed. One fixture-residue incident (3 + 1 rows and 1 audit row from the first special-records run) was removed by id with a guarded script and the suite's purge extended; the final census read 0. `tsc`, `eslint` and `git diff --check` exit 0. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; no real Server Action was driven with a session and a database together; the whole integration files and the awards file's python replay tests were not run; earlier audit rows are not repaired. Detail: `issues.md` (ISSUE-283 entry) and `issues/closed/AFLDB-ISSUE-283.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-284 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `f43d4d59`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The Brownlow season aggregate counted a match as "imported" only while it had no workflow row, so a source-complete 3/2/1 that an Admin then saved as a draft fell out of `final`, `voided` and `imported`: the season read "not complete" and the Publish panel listed a blocker and disabled "Publish season…", while the publish transaction, the per-round tables and `isMatchAccounted` counted the match as accounted. The aggregate now returns an `accounted` count with the gate's own rule (voided, or a complete 3/2/1 whatever the workflow row is); the season summary's `complete` and status, the season page and `incompleteMatchCount` use it, and `imported` stays a display count. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): one new case on its own seeded season (a drafted source-complete match stays accounted, the season reads complete, publish accepted) passed alone and with its neighbouring blocks (32 passed); 3 DB-free cases; the same cases fail on the unfixed source and 7 of 7 mutants are killed; fixture residue read 0 throughout. `tsc`, `eslint` and `git diff --check` exit 0. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; the season page and list were not rendered; the whole integration file was not run. Detail: `issues.md` (ISSUE-284 entry) and `issues/closed/AFLDB-ISSUE-284.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-285 resolved 2026-10-15** (merge-scoped; implementation `70af9ae3`, records `848f13f1`, integration case `39f996c8` with records `fbe9715c`, all fast-forwarded to `main` and pushed; documentation-only closure commit follows). After a `duplicate` refusal of an award-winner replacement the `/admin/awards` Replace panel had no control to give the confirmation the action requires; it now offers the create form's `confirmDuplicate` checkbox for the refused preview only, and the confirm button posts it only when ticked. DB-free: `tests/awards-replace-panel.test.ts` 20 cases, six mutants killed by behavioural assertions. Integration: a new `admin-awards` case run against `afldb_test` (database proved before any write; the new case passed and the whole file passed 33 of 33) shows the duplicate refusal rolls the void back whole and that, with `confirmDuplicate`, the void, replacement, natural-key cross-linked overrides and audit rows persist; two mutants of the duplicate check were killed and fixture residue read back as zero. The first closure (`5f440acf`) had been withdrawn because §14's second item was unmet; both items are now met. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; the panel wiring and query layer are proved by separate suites. Detail: `issues.md` (ISSUE-285 entry) and `issues/closed/AFLDB-ISSUE-285.md` §17–§20. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-289 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `39622149`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). D-289-1 (owner): option (a), narrowly. A fixture that was cancelled and whose game was then played could never be reinstated: the played lock refused every group, and `checkMoveTarget` would have refused `already_played` for the fixture's own match even past the lock. `isFixtureEditAllowed` now allows exactly `fixture_reinstated` on a `cancelled` fixture whose resolution is `played` or `played_home_away_differs`; `reinstateFixture` skips `already_played` only for that single own result. Every other group, an ambiguous resolution, a duplicate scheduled fixture and a club clash still refuse, and no `matches` row is written. The fixture page renders the lifecycle panel for such a fixture with Reinstate alone. Validation, on `afldb_test` only: DB-free 80 passed (9 new, 7 failing on the unfixed source), the whole `admin-fixtures` integration file 39 passed (3 new: create, cancel, play, reinstate, with the played match byte-identical afterwards, plus the duplicate and ambiguous refusals), 6 of 6 mutants killed, residue 0, `tsc`, ESLint and `git diff --check` clean. **Limits:** not deployed; no browser, DEV or PROD action; **`VISUAL: UNVERIFIED`** (structural render test only). Detail: `issues.md` (ISSUE-289 entry) and `issues/closed/AFLDB-ISSUE-289.md` §17-§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-292 resolved 2026-10-15** (merge-scoped; the fix `1d2ec9fb` was already on `main`; this closure is documentation only). The players branch of `getEntityNaturalKey` orders its identity query (`afltables_profile_url` rows first, then the smallest path), so a renumbered-profile player's edits are keyed under one path whatever the physical row order. The runbook's open question was run read-only on 15 October 2026 with a guarded script (owner role on `afldb_dev`; the read-only backup role on `afldb_prod`): **no player on either database has active overrides under more than one `afltables` key, and the replay's own equal-authority conflict query returns no rows on either** (DEV 95 active player overrides over 93 players, PROD 92 over 92; the four players holding two accepted profile paths carry none), so no repair is needed. **Limits:** the fix is not deployed (DEV at `17514052`, PROD at `cd3cf782` both predate it); the census is current state only. Detail: `issues.md` (ISSUE-292 entry) and `issues/closed/AFLDB-ISSUE-292.md` §17-§20. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-293 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `8e49a9da` with ISSUE-294, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The settle runs under-reported `dataIssuesResolved` in `import_batches.validation_result` and the CLI counters: the AFL Tables run assigned its end-of-run restored count over the healed apply-failure findings it had already summed, and the AFL API run discarded the counts of three `resolveRestoredDisagreements` calls (match-score restore, venue-identity restore, period-scores contradiction; the runbook named two at older line numbers). Both now add what they close; which findings are resolved is unchanged. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): a new AFL Tables heal case, a new AFL API score-disagreement restore case, the venue self-heal case and the three ISSUE-276 restore runs assert the count; the same cases fail on the unfixed source; 4 of 4 mutants killed. Fixture census unchanged (12 pre-existing S6 batches untouched). `tsc` and `git diff --check` exit 0; ESLint reports the same 20 problems as unchanged `main`, none new. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; earlier runs' counters are not repaired; the test files were run by filter, not whole. Detail: `issues.md` (ISSUE-293 entry) and `issues/closed/AFLDB-ISSUE-293.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-294 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `8e49a9da` with ISSUE-293, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The AFL Tables settle, the lineup store and the deprecated fallback importer closed their import batch with `completed_at = now()`, the transaction start, so a batch's completion equalled its start and run durations could not be read from the ledger; the AFL Tables settle also left `records_inserted` and `records_updated` at 0. All three now use `clock_timestamp()`, and the AFL Tables settle records `records_inserted = versionsAppended` and `records_updated = 0` (the table is append-only); the lineup store and the fallback importer already wrote their counts. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): the AFL Tables first-apply case asserts the counts and `completed_at > started_at`, the lineup-store batch case asserts the completion instant, and a DB-free source-contract case covers all three writers (the fallback importer by SQL text only); they fail on the unfixed source and 7 of 7 mutants are killed. Fixture census unchanged. `tsc` and `git diff --check` exit 0; ESLint reports the same 20 problems as unchanged `main`, none new. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; earlier batches keep `completed_at = started_at`; the legacy CSV promotion batch (ISSUE-307) is unchanged; the test files were run by filter, not whole. Detail: `issues.md` (ISSUE-294 entry) and `issues/closed/AFLDB-ISSUE-294.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-295 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `dba8b2d0`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The settle exception report listed open `canonical_apply_failed` findings by type and owner only, which both settles share, so the AFL API report showed AFL Tables' failures as its own and vice versa, and the AFL API's per-run findings could fill the 20-row cut and hide AFL Tables' own. The apply-failure section is now narrowed by `details.source_key`, which every writer stamps; the disagreement section is unchanged. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write): two cases insert open findings under a private key prefix and show that each report lists only its own source's failures and that 21 AFL API findings no longer hide the one AFL Tables finding; both fail on the unfixed source and 4 of 4 mutants are killed; the fixture census is unchanged. `tsc`, `eslint` and `git diff --check` exit 0. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; the report CLI and its rendered text were not run; the test file was run by filter, not whole. Detail: `issues.md` (ISSUE-295 entry) and `issues/closed/AFLDB-ISSUE-295.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-296 resolved 2026-10-15** (merge-scoped; implementation commits `03fb5bcd` and `074667eb`, records `10548157`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The deprecated fallback current-season importer (`writeMatches` in `src/lib/external-afl/current-season-import.ts`) wrote `import_batches.records_rejected` as the canonical plan's planning count while writing no `import_rejections` rows, contradicting the column contract (migration 001; ISSUE-244 F008). It now writes `0`; the planning count stays in `validation_result` and the function's return value. DB-free: one new source-contract case in `tests/current-season-import.test.ts`, 6 of 6 mutants killed, `tsc` and `eslint` exit 0; the file's one failure (ISSUE-122 S6 derived-helper wiring) is identical on unchanged `main`. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; the assertion is on the SQL text, not a live batch row; no PostgreSQL or integration run; earlier batch rows not repaired. **Open (operator decision, not a gate):** whether to retire the fallback path. Detail: `issues.md` (ISSUE-296 entry) and `issues/closed/AFLDB-ISSUE-296.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-299 resolved 2026-10-15** (merge-scoped; the fix `091e4635` was already on `main`; this closure is documentation only). The R lineup and roster acquirers now refuse an existing non-empty output directory before the contract is read and before any network call (an empty directory is still accepted), so a second run with the same scope can no longer rewrite the first run's artefact and manifest. The runbook's operator-run networked double run was performed on 15 October 2026 for both scripts into fresh scratch directories (lineups for season 2026 round 20, rosters for 2026): the first run of each fetched (468 lineup rows; 812 roster rows) and **the second run of each exited 1 with the guard's message, made no request, and left the first run's files byte-identical.** **Limits:** one lineup round and one roster season from one workstation; nothing is deployed. Detail: `issues.md` (ISSUE-299 entry) and `issues/closed/AFLDB-ISSUE-299.md` §17-§20. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-301 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `0d3d03b5`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). `requestAflApi` called `fetch` with no `AbortSignal` and read the response body outside its retried region, so an upstream that accepted the connection and then stalled hung the run until systemd killed it, and a body-stream failure escaped as a bare `TypeError` past the backoff and the 401/403 logic. Each attempt, body read included, now runs under a deadline (a signal handed to `fetch` plus a race, so a transport that ignores the signal cannot hang the run), and a timeout or a failed body read is retried like a network failure. **The timeout is an implementation default of 60 s per attempt**, taken under the runbook's "operator or implementation choice"; it is not a measured figure and not an owner decision, and `RetryOptions.timeoutMs` overrides it. DB-free: five fake-timer cases with stub transports fail on the unfixed source and pass fixed; 449 neighbouring cases pass; 7 of 7 mutants killed; `tsc` and `git diff --check` exit 0; ESLint reports the same problem set as unchanged `main`. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no network, DEV or PROD action; the behaviour against the real upstream is not exercised. Detail: `issues.md` (ISSUE-301 entry) and `issues/closed/AFLDB-ISSUE-301.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-304 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `074c01ae`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The email poller forwarded an attachment of any size, base64-encoded into one JSON POST, and the intake route ran `request.json()` on the whole body before it looked at the sender or the base64 length, so a 40 MB attachment from any mail-authenticated sender was held in an app worker's memory only to be answered 403 or 400. The poller now refuses an attachment over the 5 MiB upload ceiling (reported, filed to Errors, counted as rejected, never encoded or posted; an attachment of exactly 5 MiB is still forwarded), and the route answers a declared `Content-Length` over the base64 limit plus a 16 KiB envelope allowance with 400 before parsing, after the secret check. A body with no or an unreadable length is parsed as before. DB-free: a Python self-test over `main()` (at the limit, one byte over, small; live and `--dry-run`) with a parity check against the app's constant, and five route cases with a spied `json()`, fail on the unfixed source and pass fixed; 11 of 11 mutants killed (one first survived and drove an added case); `tsc`, `py_compile`, `eslint` and `git diff --check` clean. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no mail, network, DEV or PROD action; the poller is dormant on both hosts; a chunked body is not bounded before parsing; the intake integration file was not run. Detail: `issues.md` (ISSUE-304 entry) and `issues/closed/AFLDB-ISSUE-304.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-305 resolved 2026-10-15** (merge-scoped; implementation commits `d82e891e` and `5282322b`, records `1ba75b06`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). Legacy intake validation now refuses a `match_results` `match_date` or `player_bio` `dob` that is not a real calendar day (`2024-02-30`), and a `player_bio` `height_cm` or `weight_kg` that is not plain digits in range (`1.8e2`, `0x50`, `80.0`), instead of letting the `::date` / `::smallint` cast fail at promotion and roll the submission back to `failed`. DB-free: 39 new cases (25 fail on the old source), `tests/ingest-datasets.test.ts` 299 passed, `tsc` and `eslint` exit 0, 9 of 10 mutants killed (the tenth is equivalent). Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no PostgreSQL or integration run. **Open follow-up (operator decision, not a gate):** `rising_star` `votes` and stat-line cells are not validated (H-305-1 determined: no CHECK on `award_nominations.votes`). Detail: `issues.md` (ISSUE-305 entry) and `issues/closed/AFLDB-ISSUE-305.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-307 resolved 2026-10-15** (merge-scoped; implementation, tests and records as `0d7810d8`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The legacy CSV promotion stamped `records_read = records_inserted = rows.length` and left `records_updated` at 0, so every `ON CONFLICT DO UPDATE`, every `player_bio` update and every `match_attendance` update that touched no row was counted as an insert. The six dataset writers' `promoteRow` now return `inserted`, `updated` or `noop` (the four upserts through `RETURNING (xmax = 0) AS inserted`, the two updates through `RETURNING id`), and the batch records `records_inserted` and `records_updated` from those outcomes; a row that matched nothing is in `records_read` only. Integration, on `afldb_test` only (database proved for the owner, importer and auth roles before any write; the promotion runs under the real import role): a new match is `read 1 / inserted 1 / updated 0`, a re-promoted match beside a new one `2 / 1 / 1`, player stats `1 / 1 / 0` then `1 / 0 / 1`, and a biography file whose second player was deleted after validation `2 / 0 / 1`; six DB-free cases cover all six writers; all fail on the unfixed source (which reports `inserted 2` for the mixed file) and 10 of 10 mutants are killed. The 147 promotion batches the runs left were removed by a guarded script and the batch census is back at its starting 690. `tsc` and `git diff --check` exit 0; ESLint reports the same problem set as unchanged `main`. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no browser, DEV or PROD action; earlier batches are not repaired; the batch's `completed_at` still equals its start; the `xmax` semantics were exercised for `matches` and `player_match_stats`, not for the award tables or `match_attendance`; the match-results file's ISSUE-264 block does not run on `afldb_test` (pre-migration-110), identically on `main`. Detail: `issues.md` (ISSUE-307 entry) and `issues/closed/AFLDB-ISSUE-307.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-310 resolved 2026-10-15** (merge-scoped; implementation commits `3961d6fd` and `616e383b`, records `cc711d81`, fast-forwarded to `main` and pushed; documentation-only closure commit follows). The AFL API link path now takes the player's stable identity from the forward classifier (`classifyAflApiForwardIdentityRows`) and refuses a player with two non-pair AFL Tables paths, or two manual tokens, as T7; a continuity pair stores the rule's continuing path. The revoke ledger row keeps a deterministic fallback (`player_identity` is `NOT NULL`). DB-free: 6 new cases (3 fail on the old source), 4 of 4 mutants killed, file 162 passed with the pre-existing I14 failure. Readiness was accepted under a scoped cleanliness exception (18 paths), not a clean pass. **Limits:** not deployed; no PostgreSQL or integration run; the DEV/PROD collation is unknown and existing ledger rows are not audited. Detail: `issues.md` (ISSUE-310 entry) and `issues/closed/AFLDB-ISSUE-310.md` §17–§18. **DEV installation (15 Oct 2026):** this change is in `f07c2a74`, installed on DEV at 16:30 AEDT (BUILD_ID `Xr8x1v5iRTaLiR7h0ScFg`, re-read read-only the same day); installation is not acceptance, and no DEV check of it is claimed. Not on PROD. "Not deployed" above is the merge-time state.

**AFLDB-ISSUE-313 resolved 2026-10-13** (merge-scoped; implementation commit `d43207c1d349d32d71fc6e135229b5cd5812199c`, parent `5ffbc563`, fast-forwarded to `main` and pushed; documentation-only closure commit follows it). Every `psql` the TypeScript database tooling launches now gets a password-free `-d` value and the password in the child's `PGPASSWORD`; unmovable or ambiguous password forms are refused before psql starts (D-313-6, approved). DB-free: `tests/db-test-rebuild.test.ts` 589 passed (61 new); real-psql pack V1–V6 PASS on `streamanator` (psql 16.15). Readiness was accepted under a scoped cleanliness exception, not a clean pass. **Limits:** not end-to-end `privileges.ts` acceptance (D-313-1); V5 had 4 periodic samples; the credential launcher was outside the pack manifest; Windows, `root` visibility and PROD not verified; not deployed. Detail: `issues.md` (ISSUE-313 entry) and `issues/closed/AFLDB-ISSUE-313.md` §22.

**AFLDB-ISSUE-314 resolved 2026-10-13** (merge-scoped; implementation commit `c47709ad475c99c617d0b393af323607d107f2a8`, parent `24ca412b`, fast-forwarded to `main` and pushed; documentation-only closure commit follows it). `prepare-promotion-source --apply` now refuses an unusable `--record-out` before it verifies, connects or writes. DB-free: Windows 464 passed | 1 skipped; Linux (`streamanator`, Node v22.23.2) `-t ISSUE-314` 9 selected, 9 passed, 0 failed, 0 skipped. Readiness was accepted under a scoped cleanliness exception, not a clean pass. No real `--apply` or promotion was run; the `cannot be inspected` branch is untested; an unwritable directory, a full disk and a path created after the check are still found only by the final write. Detail: `issues.md` (ISSUE-314 entry) and `issues/closed/AFLDB-ISSUE-314.md` §17.9.

**AFLDB-ISSUE-312 and AFLDB-ISSUE-315 resolved 2026-10-13** (merge-scoped; commits `5d277ddd` and `9c279f5c`, merge `01976be7` onto local `main`, not pushed or deployed). ISSUE-312: a detached HEAD no longer breaks the migration safety scan (DB-free 37/37). ISSUE-315: the O1 statement extractor uses the TypeScript parser (DB-free 14/14; `afldb_test` `-t "obligation O1"` 3/3). Limits and the integration gate results are in `issues.md` (resolved note and the ISSUE-315 entry) and `issues/closed/AFLDB-ISSUE-312.md` §18.

**AFLDB-ISSUE-233 resolved 2026-10-08** (implementation merged 2026-10-01 as `f0abbb4c` and `cc1a5f2d`; operator
decision D-233-4) — AFL API season discovery (D-233-1), season-scoped AFL API Brownlow artefacts (D-233-2), and an
`afl_api` ownership census that refuses at rebuild, rollover and promotion (D-233-3). The promotion gate's first live read
PASSED on DEV (`afldb_dev`, HEAD `7adfb3e8`) and PROD (`afldb_prod`, HEAD `cd3cf782`): ownership gate PASS and dependencies
phase PASS, no `afl_api`-owned match in any season; graded offline (0 CRIT/HIGH/MED, 5 INFO). **Accepted limits:** no real
promotion ran; `pre-cutover`, `restored`, `candidate` and `production` are DB-free tested only (capture their results at
the next real promotion); the first genuine D-233-2 load is a 2026 rollover follow-up; the unfrozen manifests must not be
reused for a promotion. The PROD read ran at about 19:17 AEDT on 2026-10-08, inside ISSUE-265's N2 observation window. Full
record: `issues.md`, `issues/closed/AFLDB-ISSUE-233.md` §4.12–§4.13.

**AFLDB-ISSUE-259 and AFLDB-ISSUE-260 resolved 2026-10-08** (Sonnet 5; merged and pushed at `7adfb3e8`;
operator-run local validation and DEV deployment; DEV browser acceptance via Playwright MCP) — a club-scoped career
ranking with any non-`games` condition now declines with "This career statistic cannot currently be totalled for one
club." (259, D-259-1), and the "How was this calculated?" lines name career conditions in words, not `c.` markers
(260). DEV `http://10.0.40.100:8090`, operator-reported `BUILD_ID` `1iy-ZuCMeAIY9W77kTRMT` (seen in the served HTML):
the three ISSUE-259 questions each showed the message and no answer; "players with 300 games and no premierships"
returned 33 players with "Condition: premierships exactly 0." and "Condition: games at least 300." and no `c.` marker;
console 0 errors, 0 warnings. **Limitation recorded:** the operator's `-Issue107Gate` failed with exit 21
(`x-afldb-build` missing; `AFLDB_TRACE_REQUESTS` absent), so live header parity was NOT verified. Full record:
`issues.md`, `issues/closed/AFLDB-ISSUE-259.md` §18, `issues/closed/AFLDB-ISSUE-260.md` §18, evidence
`issues/closed/AFLDB-ISSUE-259-260-evidence/`.

**AFLDB-ISSUE-255 resolved 2026-10-01** (Sonnet 5, implementation committed `f6d189d0`, operator-run
DEV acceptance) — the AFL API settle no longer records an unused emergency as a game played. The
authentic feed lists a named emergency who never took the field as a stats row (Brayden Fiorini,
`CD_I993799`, roster `EMERG`, 0% time on ground, every statistic 0); a roster-`EMERG` + TOG 0 + all-zero
row is now an observation-only `non_participant`, counted in `nonParticipantPlayerRows`. A fresh
authentic ISSUE-232 D1b on DEV (snapshot `afl-api-2026-2026-10-01-104329`) showed 218 matches / 10,029
player rows, source COMPLETE, `corroboratedForeignOwned` 218, `nonParticipantPlayerRows` 1,
`canonicalRowsInserted` 0, `canonicalRowsUpdated` 0, derived recompute 0/0, and was then confirmed by
the first systemd run (batch 95). The 36 `afltables`-owned foreign-owner `player_match_stats`
refusals are classified and expected, not failures. No PROD work. Full record: `issues.md`,
`issues/closed/AFLDB-ISSUE-255.md` §7.

**AFLDB-ISSUE-232 resolved 2026-10-01** (Sonnet 5, operator-run DEV acceptance at `f6d189d0`) — AFL API
operational wiring on DEV. After ISSUE-255 was deployed, §7 D1b (rerun), D2, D3, D4 and E all passed:
the first observed systemd match run exited 0 and committed import batch 95 (218 matches / 10,029
player rows, inserts 0, updates 0, refusals 36, failures 0); all 218 2026 matches stay
`afltables`-owned with no `afl_api` ownership and no Fiorini phantom row; the match timer is enabled
(next run Fri 2026-10-02 05:10:02 AEST, no catch-up firing); and the Brownlow timer is permanently
enabled with the environment gate closed, firing as a clean no-op at 2026-10-01 21:05:00 AEST with
every snapshot inventory and settle-batch count still 0. The operator's manual `/admin/current-season`
final check also PASSED (Match and player statistics: Batch 95 completed; Brownlow votes: No batch
recorded yet; no error or alert state). Not done: PROD (nothing
installed or authorised); the Brownlow count window stays closed (first full-chain firing at the 2027
count or a separately authorised rehearsal). ISSUE-233 is unaffected and stays open. Full record:
`issues.md`, `issues/closed/AFLDB-ISSUE-232.md` §7.

**AFLDB-ISSUE-237 resolved 2026-09-28** (implementation and DEV/afldb_test validation by Sonnet 5,
operator-run PROD promotions) — AFL API importer-created `unique` identities are now carried through
`db:test:rebuild` and database promotion. `afldb_test` (L3), DEV (L4, stamp `20260926-085511`) and
PROD (L5) all accepted. L5 needed three real attempts: `20260926-213225` refused on 92 candidate-only
manual player registrations PROD never held (opened AFLDB-ISSUE-251); `20260927-142540`, after
ISSUE-251's registration lifecycle passed in full, refused on a 2026 Brownlow lineage-dependency gap
(opened AFLDB-ISSUE-252); `20260928-101642`, after the ISSUE-252 fix was completed and deployed
(`8fc60404`), ran the full freeze-bound procedure end to end and PASSED — swap, post-promotion
replay (92 registrations resolved, AFL API invariant OK), current-season AFL Tables settle, SC3
idempotence and the scheduled settle-timer path all clean. `docs/deployment.md` §6a documentation
(S5) was verified current. Cleanup of the retained rollback database and the two failed candidates is
deliberately deferred per `docs/production-promotion.md` §10 and is not a resolution blocker.
AFLDB-ISSUE-251 and AFLDB-ISSUE-252 were subsequently resolved on 2026-09-28; those later
closures do not alter this ISSUE-237 historical record. Full record: `issues.md`, `issues/closed/AFLDB-ISSUE-237.md` §16.

**AFLDB-ISSUE-251 resolved 2026-09-28** (implementation, DB-free/rehearsal validation and
operator-run PROD execution) — a separately guarded, fail-closed PROD adoption mode was
added to the pinned ISSUE-224 registration tool, minting PROD-local `manual_admin_edit` tokens for
the exact approved 92-player set under a real enabled+enrolled PROD `super_admin`, with no
`afldb_test` token/actor crossing into PROD and no AFL API identity written. After DB-free (144/144)
and live `code_test_db` rehearsal (first-adoption apply, second-apply refusal, atomic-rollback
proof, retry/conflict cases, positive-shape census) validation and a closed MEDIUM review finding,
an operator-authorised one-time apply against real `afldb-prod` committed exactly 92 registrations
with zero conflict and zero AFL API identities, independently confirmed by census. A subsequent
fresh ISSUE-237 L5 attempt (stamp `20260927-142540`) then proved the intended AFLDB-ISSUE-242
convergence in full (92/92 planned `rebind B → A`) and correctly stopped instead on the unrelated,
separately opened AFLDB-ISSUE-252 — proving ISSUE-251 never masked a different failure. A third
fresh L5 (stamp `20260928-101642`), run after the ISSUE-252 fix deployed, passed end to end. All 13
runbook acceptance criteria are met. The retained failed candidates, the frozen rollback database
and the adoption backup remain retained evidence, cleanup deferred per
`docs/production-promotion.md` §10. AFLDB-ISSUE-252 was subsequently resolved on 2026-09-28;
that later closure does not alter this ISSUE-251 historical record. Full record: `issues.md`,
`issues/closed/AFLDB-ISSUE-251.md` §25.

**AFLDB-ISSUE-252 resolved 2026-09-28** (implementation committed/merged/deployed; confirming fresh
PROD L5) — the promotion source lifecycle now guarantees required rebuilt dependencies before
candidate restoration: `db:promotion:prepare-source` settles the retained current-season AFL
Tables/AFL API sources into `afldb_test` (ownership-preserving, hash-bound, no network), and
`db:promotion:check` mandates a target dependency manifest and ownership-parity gate at `--phase
source`, with a frozen re-check at prod `--phase pre-cutover` — no opt-out. Automated fail-closed
tests (`tests/db-promotion-check.test.ts`, 375/375) reproduce the missing-current-season condition
directly. A real fresh `afldb_test` rebuild/preparation rehearsal (89/89 rebuild checks, D-252-12
36-row classified refusal census, D-252-13 669/669 player-bridge) and the `code_test_db` isolated
rehearsal (A–V, 104 checks) both PASSED. Implementation committed (`4bda2107`, `8fc60404`), merged
and deployed to the PROD checkout. A completely fresh ISSUE-237 L5 PROD attempt (stamp
`20260928-101642`, new freeze/dump/candidate, not the failed `20260927-142540` candidate) then
passed the restored lineage gate through to a clean guarded swap with no candidate-specific manual
repair. Cleanup of the retained failed candidates and the frozen rollback database remains deferred
per `docs/production-promotion.md` §10. Full record: `issues.md`,
`issues/closed/AFLDB-ISSUE-252.md` §28.

**AFLDB-ISSUE-221 resolved 2026-09-18** (implemented 2026-09-17 by Fable 5.1; committed, merged
and DEV-verified 2026-09-18 by Sonnet 5) — Grid Solver draft-criteria review: honest "No data"
squares for an axis matching nobody, `draft_type_is` reads `draft_kind`, trade/free-agency rows
excluded from the three "drafted" builders, Gridley `fatherson` remapped to
`father_son_selection`, bounded numeric parameters with a per-square "Invalid value", the form
keyed by the board token so Reset resets, two stale `is_final` test oracles corrected. Committed
`f1a8daca`, merged to `main` at `159518ec`, deployed to DEV (`sync-dev.ps1 -RemoteRef main`,
revision `159518e`; found and corrected the DEV host's Git checkout sitting on a stale `dev`
branch, fast-forwarded 62 commits including AFLDB-ISSUE-220 and the NL-search chain
AFLDB-ISSUE-204–219 that had not reached DEV via this path before). All four required DEV browser
checks plus a valid non-draft answer check passed in a real authenticated `super_admin` session
via Playwright MCP (the operator signed in directly; the audience gate was not bypassed). The
reported symptom's root cause (draft-pick linkage, 5 of 6,810) is unfixed by design and now
tracked as **AFLDB-ISSUE-222** (draft runbook, awaiting operator approval). See `issues.md` for
the full record.

**AFLDB-ISSUE-222 resolved 2026-09-19** (executed across 2026-09-18/19 by Sonnet 5/Opus 5/Fable
5.1, operator-run on `afldb_test`/`afldb_dev`; deployed at commit `19eb40c0`) — the DraftGuru
person-page bridge is complete on both `afldb_test` (3,470 linked persons, 5,115/6,810 picks,
75.11%, Gridley-proven: `incorrect known answer` 99 → 37, zero draft-criterion cells) and
`afldb_dev` (real fail-closed `--link-only` import, committed and twice independently verified,
`summary_sha256 6a89a1ba…`, identical figures). Build `uKIChkbyo_-A3PMi40aFi` (1,516 static pages,
102/102 migrations); DEV health `status=ok, database=ok, latencyMs=16`. Browser-verified: the
AFLDB-ISSUE-221 Grid Solver draft-axis regression is resolved on DEV, `/admin/draft` renders all
6,810 selections, and both linked and unlinked draft selections render correctly. An operational
environment-truncation incident during DEV diagnosis (an unsafe inline PowerShell/SSH command
truncated `.env` to 17 bytes) was recorded transparently, fully recovered from live process state
plus freshly rotated credentials, and followed by a fresh independently verified DEV backup
(parity 9/9). The 1,587 remaining unmatched persons (AFLDB-ISSUE-224) and manual link-approval/
pick-creation mutation checks (out of scope) are **not** claimed resolved by this closure.
AFLDB-ISSUE-223/224/225 remain open, untouched. Full record: `AFLDB-ISSUE-222.md` §11.19.22,
`issues.md`'s *Resolution (2026-09-19)*.

**Fable code review outside NL search — 2026-09-17 (Fable 5.1, review and planning only).**
Reviewed with native inspection: authentication/session/middleware/capabilities and every auth
Server Action (no defect); the admin `*-actions.ts` files the 2026-09-15 mutation audit's glob did
not match, content publish/upload, settle trigger, and the public writers (no defect); all seven
route handlers and every `sql.unsafe` sink traced to a module allowlist (no defect); the tracked
deploy units, cluster entry point, both Caddyfiles, settle chain, build wrapper, DB clients
(**AFLDB-ISSUE-220** opened). Not reviewed: `deploy/sync-dev.ps1` body, `tools/maintenance/*`,
migrations, the admin action modules already covered by the 2026-09-15 audit,
`tools/email_intake/`, page components beyond their query allowlists, `src/db/queries/admin-users.ts`.
Residual, no new ID: `/api/admin/email-intake` still admits `contributor` senders — deferred under
resolved AFLDB-ISSUE-186 Phase B. No project-wide PASS is claimed.

**Fable NL code review — FINAL: PASS (2026-09-17, Fable 5.1, operator-validated on streamanator).**
Lineage: Stage 1 found eight defects (F1–F8) → Stage 2 confirmed them as AFLDB-ISSUE-187..192,
hardening added 193..196, the corpus audit's 40 genuine fail-open rows became 197 (all resolved
2026-09-15/16) → the 168 stale `AMBIGUITY_NOT_DETECTED` expectations (112 team-streak + 56
coach-record, plus 5 Ablett = 173) were corrected under AFLDB-ISSUE-199, then V3/V4/V5 under
201/204/205 → 198..219 hardened further to parser v66. This acceptance pass re-verified every
187..197 fix in the current tree (not from issue status), confirmed the AFLDB-ISSUE-197 family
contract (complete candidates via `resolvePlayerFamily`, 2–12 ranks, >12 declines and is
reachable, direct resolution distinct), and reran the frozen V5 corpus parse+execute on v66:
11997/0/3. The three failures (`verified_finals_without_premiership`, rows 41–43) were adjudicated
`STALE/INVALID EXPECTATION` from current canonical data (Dane Rampe and Nick Dal Santo genuinely
tied at 24 finals, 0 premierships, nobody else at 24) and corrected V5 → V6 by the new fail-closed
script `tools/nl/fix-stale-finals-without-premiership-tie.ts` (3/3 targets, 0 non-targets).
**Final V6: 12000/12000 clean / 0 soft / 0 failed / 0 errors.** V6 is now the stable baseline. No
new issue opened; no production code changed. Volatility note: Rampe is active mid-2026-finals, so
another final would re-stale rows 41–43 honestly (see the script header / `issues.md` ISSUE-219).

**AFLDB-ISSUE-219 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) —
cross-family NL defect: a plural club/venue alias already ending in "s" takes a bare trailing
apostrophe for its possessive ("Bombers'", "Dogs'", "Lions'", the AFLDB-ISSUE-214 §10c residual's
"Suns'"/"Pies'"/"Bulldogs'"), which `canonicalise()`'s existing `'s\b` strip
(`src/search/nl/vocab.ts`) never matched (it requires a literal "s" after the apostrophe).
Club/venue matching itself already resolved these aliases correctly via word-boundary regexes;
only the final leftover-token comparison in `parseNlQuestion` (`src/search/nl/parser.ts`) ever
disagreed, because `meaningfulTokens`' whitespace split kept the apostrophe attached to the word
while the matched/consumed span did not. Confirmed a shared `canonicalise()` defect, not a
per-builder one, by tracing `tools/nl/generate-exploratory-corpus-v2.mjs`'s `possessive()` helper
(line 178) across five families: `team_match_result`, `team_checkpoint_collision`,
`q3_comeback_near_miss`, `club_season_rank` (the ISSUE-214 residual) and `team_streak`. Fixed with
one new generic trailing-apostrophe strip in `canonicalise()`, mirroring the existing `'s` rule
rather than special-casing any club — no apostrophe made globally ignorable (only a trailing one
immediately before whitespace/end-of-string; a mid-word apostrophe like `o'brien` is untouched).
`PARSER_VERSION` 65 → 66 (baseline corrected during reconciliation with `AFLDB-ISSUE-218`, which
already holds 64 → 65 on `dev`). `AFLDB-ISSUE-218` (below) **independently found and deliberately
deferred the identical defect** for its own `team_match_result/0` cluster (56 rows,
"Bombers'"/"Dogs'"/"Brisbane Lions'"), naming this exact cross-family issue as its recorded
follow-up candidate — confirming this issue's root-cause finding a second, independent way,
alongside AFLDB-ISSUE-214 §10c. Local: `tests/nl-parser.test.ts` **605/605**, broader gates
**402/402**, `typecheck` clean. **Host validation (streamanator):** no established mechanism
existed to transport uncommitted code to a host, so a temporary, isolated `git worktree`
(`/home/arm/nl-issue219-validation`, off `origin/dev` at `a98c3e42`) was created and a `git diff`
patch applied — a clean `git apply --check` itself served as the identity proof;
`/home/arm/projects/afldb` and the retained git stash were never touched, and the temp worktree
was removed after validation. Host suites reconfirmed 605/605 + 402/402 + clean typecheck.
Exploratory V2 (29,030 rows, the AFLDB-ISSUE-218-corrected corpus) moved **20512 → 20876 clean**
(+364 / -364 soft / 0 failed), reconciling exactly across five families (`club_season_rank` 210,
`team_streak` 75, `team_match_result` 56, `team_checkpoint_collision` 16,
`q3_comeback_near_miss` 7) — every one of the 364 improved rows confirmed to carry a
trailing-apostrophe alias, zero that don't. The frozen V1/"V5" corpus's three failing rows (a
stale `verified_finals_without_premiership` fact check, Nick Dal Santo → Dane Rampe tie count)
were proven via a decisive v65-vs-v66 control against the same current database to be pre-existing
data drift, **not** a regression — flagged as a stale-corpus-expectation candidate, not opened as
its own issue in this closeout. See `issues.md` and `AFLDB-ISSUE-219.md` §14 for the full record.

**AFLDB-ISSUE-218 resolved 2026-09-17** (Sonnet 5, operator-validated on
streamanator across two host-validation rounds) — `team_match_result/1` (522
rows, "at V, find the widest X win/loss to Y...") and `/2` (569 rows, "by how
much did X lose to Y in their most lopsided meeting...") shared one
wrapper-vocabulary-only mechanism (both already extracted clubs/direction
correctly); fixed with additive vocabulary only (`widest` in `AGG_WORDS`, a
leading scope-clause request-verb strip widened to `at` as well as `for`,
verb forms `lose`/`lost`/`beat` in `TEAM_METRIC_WORDS`, two narrowly-gated
wrapper consumers for "how much"/"lopsided meeting"), no grain-election or
club-role logic touched, `PARSER_VERSION` 64 → 65. Round-1 host validation
(commit `5bcc957`) found V5 green and `/1` fully cleared (522→0), but exposed
`/2` moving from an honest soft decline into a 569-row HARD FAILURE — worse
than the pre-fix state — so the issue was reopened rather than closed.
Re-investigation traced production SQL (`src/db/queries/nl/team-match.ts`'s
clubFor-relative `win_margin`/`loss_margin`) and the parser's pre-existing,
uniformly-applied `clubFor`=subject convention against every pre-issue
directional test, then found and confirmed (empirically, 0 mismatches across
every affected row) a genuine, isolated **exploratory V2 generator/oracle
defect**: `team_match_result`'s templates 0/1/3 all keep club `c` as the
sentence's grammatical subject, but template 2 alone renders `o` as subject
and `c` as object without a corresponding fix to its expected `club`/
`opponent`/`metric` triple. Parser v65 was confirmed correct and untouched;
only the generator's template-2 expectation construction was corrected
(commit `6ed227d`), `PARSER_VERSION` staying at 65 (corpus-only correction).
Round-2 host validation confirmed **0 failed**: frozen V5 stayed
12000/12000/0/0; exploratory V2 moved v64 baseline (19421 clean/8109
soft/0 failed) → v65-corrected (20512 clean/7018 soft/0 failed), net
**+1091 clean/-1091 soft/0 failed**, reconciling exactly to `522 + 569 =
1091`; a determinism/isolation diff confirmed 0 question-text/row-id changes
anywhere in the 29,030-row corpus, with all 569 changed rows confined to
`team_match_result/2`'s own expectation columns. `team_match_result/0` (56
rows, "Bombers'"/"Dogs'"/"Brisbane Lions'" possessive aliases) remains
unchanged at 56 honest declines throughout both rounds — a distinct,
already-known trailing-apostrophe plural possessive-alias defect (the same
mechanism AFLDB-ISSUE-214 already found and left unfixed for
`club_season_rank`), deliberately deferred as a future cross-family issue
candidate, not opened as its own tracked issue in this closeout.
Implementation commits `5bcc957` (parser) and `6ed227d` (exploratory oracle
correction) on `sonnet/issue-218-team-match-result-phrasing`, unmerged.
Local: `tests/nl-parser.test.ts` 595/595, broader gates (`nl-regression-corpus`
163/163, `nl-semantic-mapping` 174/174, `nl-stress-corpus` 65/65 = 402/402),
`typecheck` clean. See `issues.md` and `AFLDB-ISSUE-218.md` for the full
record.

**AFLDB-ISSUE-217 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) —
`player_game_single`'s three large exploratory clusters (`/0` 423 rows "biggest `<metric>` haul in one
match", `/4` 422 rows "peak single-game `<metric>`", `/3` 409 rows "which match saw `<player>` collect
the most `<metric>`", combined 1254 rows) share ONE root mechanism, not three, and it is NOT grain/mode
misrouting — a named player's per-game stat already defaults correctly to `grain='player_game',
mode='single'`. The defect was in `candidatePlayerSpan` (`src/search/nl/parser.ts`): it greedily takes
the first four remaining non-stopword alpha tokens with no notion of "stop at a non-name word", so
unconsumed wrapper vocabulary ("haul", "peak"/"single-game", "match"/"saw"/"collect" — none had any
vocabulary entry) got swept into the player-name candidate alongside the real name (e.g. "dustin martin
haul"), which then failed player resolution outright — the polluted span is exactly the reported
`unsupported_term`. The adjacent `player_game_scope_collision/3` (555 rows, "single-match `<metric>`
record for...") was inspected and confirmed to share the identical mechanism (bare "single-match" always
sat immediately before the player name) and was included. Fixed with one generic `IN_ONE_GAME` extension
(bare "single-game"/"single-match" adjective, not only "in ... game/match") plus three new gated
wrapper-word consumers (`WHICH_MATCH_SAW_RE`, `PLAYER_GAME_SINGLE_HAUL_RE`, `PLAYER_GAME_SINGLE_PEAK_RE`)
— no player, club, venue, or metric special-cased. `PARSER_VERSION` 63 → 64. Implementation commit
`879b0e1` ("Fix player game single match phrasing"),
`sonnet/issue-217-player-game-single-phrasing`, unmerged. Local: `tests/nl-parser.test.ts` 575/575 (554 +
21 new), broader gates (`nl-regression-corpus` 163/163, `nl-semantic-mapping` 174/174, `nl-stress-corpus`
65/65 = 402/402), `typecheck` clean. Host validation (streamanator, commit `879b0e1`): frozen V5 stayed
**12000/12000/0/0**; exploratory V2 moved **17612 → 19421 clean (+1809)**, **9918 → 8109 soft (-1809)**,
0 failed throughout. All four target clusters fully cleared: `player_game_single/0` 423 → 0, `/4` 422 →
0, `/3` 409 → 0, `player_game_scope_collision/3` 555 → 0. A direct 29,030-row plan-level comparison (v63
vs. v64) found exactly **1809 changed plans, 0 missing rows**, reconciling exactly to the four target
clusters, zero unrelated movement. A separate, pre-existing `WRONG_PLAYER` scorer-identity artifact (the
already-tracked Gary Ablett Jnr/Snr display-name mismatch from AFLDB-ISSUE-206/210) remains present
across several rows in the affected template families, confirmed independent of this fix and left
untouched. See `issues.md` and `AFLDB-ISSUE-217.md` for the full record.

**AFLDB-ISSUE-216 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) —
`player_season_leaderboard`'s two exploratory clusters (`/0` 576 rows "posted the highest season tally
of `<stat>` for `<club>` `<time>`", `/3` 559 rows "the best seasonal `<stat>` total `<time>`") do NOT
share one root mechanism: both left "posted"/"season"/"tally"/"seasonal" unconsumed as leftover wrapper
vocabulary (shared gap), but `/3` additionally carried an independent grain-election defect — its own
"total" collided with the generic `AGGREGATE_TOTAL_WORDS` scoped-running-total cue and silently
misrouted the unnamed-player question to `player_game`/`sum` instead of `player_season`. Fixed with
three new gated vocabulary entries (`PLAYER_SEASON_LEADERBOARD_TALLY_RE`,
`PLAYER_SEASON_LEADERBOARD_SEASONAL_RE`, `PLAYER_SEASON_LEADERBOARD_POSTED_RE`, all gated on an actual
player-stat `METRIC_WORDS` match) plus a narrow `playerSeasonLeaderboardCue` override on the
`aggregateTotal` grain-election guard — no club, player, or metric special-cased. `PARSER_VERSION` 62 →
63. Implementation commit `8de4a96` ("Fix player season leaderboard phrasing"),
`sonnet/issue-216-player-season-leaderboard-phrasing`, unmerged. Local: `tests/nl-parser.test.ts`
554/554 (541 + 13 new), broader gates (`nl-regression-corpus` 163/163, `nl-semantic-mapping` 174/174,
`nl-stress-corpus` 65/65 = 402/402), `typecheck` clean. Host validation (streamanator, commit `8de4a96`):
frozen V5 stayed **12000/12000/0/0**; exploratory V2 moved **16477 → 17612 clean (+1135)**, **11053 →
9918 soft (-1135)**, 0 failed throughout. Both target clusters fully cleared: `/0` 576 → 0, `/3` 559 → 0.
A direct 29,030-row plan-level comparison (v62 vs. v63) found exactly **1135 changed plans, 0 missing
rows**, all in the target family, zero unrelated movement. See `issues.md` and `AFLDB-ISSUE-216.md` for
the full record.

**AFLDB-ISSUE-215 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator, two
host-validation rounds) — `career_numeric_binding`'s two exploratory clusters (`/3` 700 rows "for CLUB,
find players with A plus B", `/2` 552 rows "who has the most career S among players with A and B") do
NOT share one root mechanism — `/3` is a pure wrapper-vocabulary gap ("find" behind a leading "for"
clause, "plus" as an unrecognised conjunction); `/2` shares that gap ("among") plus an independent,
genuine predicate-loss defect (a stat word's earliest occurrence was the only one ever tried, silently
dropping a same-column condition stated after the ranking mention). Both fixed; `PARSER_VERSION` 61 →
62. Round-1 host validation (commit `5eca839`): frozen V5 stayed 12000/12000/0/0; `/2` fully fixed
(552 → 0); `/3` split into 491 `coverage_unavailable` and 209 `unsupported_term: plus`. The 491 were
investigated and classified a **legitimate, currently-real coverage limitation, not a parser/guard
defect** — `conditionSql` (`src/db/queries/nl/player-career.ts`) has no per-club SQL path for any
career condition column except `games`, and `validatePlan`'s club-scoped-career-condition guard
(`src/search/nl/plan.ts`) correctly fails closed rather than silently answer with a whole-career total
— guard NOT weakened, no corpus/scorer file touched, recorded as a future SQL-compiler capability
candidate (see `AFLDB-ISSUE-215.md` §11, §15). The 209 were a second, residual "plus" ownership gap in
`extractCareerConditions` — a 20-character clause-boundary lookback too short for a long comparator
phrase like "no more than " (widened to 40, proven safe by a new three-clause regression control), and
the "no X" negative-condition loop never checking for a neighbouring "plus" — fixed the same session
under the same `PARSER_VERSION` 62 (a correction, not a new semantic feature). Round-2 host validation
(commit `6a341fd`) confirmed the fix: frozen V5 stayed 12000/12000/0/0 again; `career_numeric_binding/3`
final triage is 700 `coverage_unavailable` / 0 `unsupported_term` — **all 700 `/3` rows now produce
structurally valid plans**; a direct round-1-vs-round-2 plan comparison found exactly 209 changed
plans, 0 missing, zero unrelated movement. Implementation commits `5eca839` and `6a341fd` on
`sonnet/issue-215-career-numeric-binding-phrasing`, unmerged. Local: `tests/nl-parser.test.ts`
540/540, broader gates (`nl-regression-corpus` 163/163, `nl-semantic-mapping` 174/174,
`nl-stress-corpus` 65/65 = 402/402), `typecheck` clean. See `issues.md` and `AFLDB-ISSUE-215.md` for
the full record.

**AFLDB-ISSUE-214 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — `club_season_rank`'s "what season had the highest/lowest `<metric>`" and "`<club>`'s highest/lowest seasonal `<metric>`" phrasings declined with `unsupported_term: season`/`seasonal`: neither word was ever consumed by any extractor, so it survived as a leftover token even when the surrounding club-season construction was otherwise fully understood. Confirmed both failing clusters (`club_season_rank/1`, `club_season_rank/3`) are two English phrasings of one already-supported semantic construction, not two mechanisms. Fixed with two new gated vocabulary entries (`CLUB_SEASON_RANK_SEASON_CUE_RE`, `CLUB_SEASON_SEASONAL_ADJECTIVE_RE`) folded into the existing `clubSeasonCuePresent`/single-season-guard logic — no club name, corpus ID, or exact sample string special-cased. `PARSER_VERSION` 60 → 61. Implementation commit `731edd8` on `sonnet/issue-214-club-season-rank-phrasing`, unmerged. Local: `tests/nl-parser.test.ts` 519/519, broader gates (`nl-regression-corpus` 163/163, `nl-semantic-mapping` 174/174, `nl-stress-corpus` 65/65 = 402/402), `typecheck` clean. Operator-validated on streamanator: frozen V5 stayed **12000/12000/0/0**; exploratory V2 moved **14879 → 15925 clean (+1046)**, **12651 → 11605 soft (-1046)**, 0 failed throughout. The full `club_season_rank/3` cluster (642 rows) cleared; 404 of 614 `club_season_rank/1` rows cleared, 210 remaining on a separate, pre-existing possessive-club-alias defect (`Suns'`/`Pies'`/`Bulldogs'`) deliberately **not folded into this issue and not opened as its own tracked issue** — recorded as a follow-up candidate only. A direct 29,030-row plan-level comparison (v60 vs. v61) found exactly **1046 changed plans, 0 missing rows**, all in the target family, zero unrelated movement. See `issues.md` and `AFLDB-ISSUE-214.md` for the full record.

**AFLDB-ISSUE-213 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — a pre-existing
`extractClubs` defect (`src/search/nl/parser.ts`) exposed by, not caused by, ISSUE-212's corrected
exploratory V2 oracle. `phrasePosition`/`phraseEnd` re-found a matched club's position with a bare
first-match `\b<name>\b` search of the whole original question, so a shorter club's name embedded,
word-bounded, inside a longer club's own name ("Melbourne" inside "North Melbourne") silently rebound
onto the longer club's own span instead of the real, later standalone mention — the computed gap
between the two clubs came out empty, the `versus`/`vs`/`v` separator was never recognised, and
`scope.matchup` never formed for wording like "North Melbourne versus Melbourne" (confirmed row
`#20609919`), falling back to directional `clubFor`/`clubAgainst` instead. Fixed with a new
`firstUnclaimedOccurrence` helper that excludes spans an earlier club match in the same call has
already claimed, generic across any overlapping-name pair — no club special-cased. `PARSER_VERSION`
59 → 60. `Port Adelaide`/`Adelaide` and `Greater Western Sydney`/`Sydney` confirmed to reproduce the
identical mechanism, first by source trace and then empirically by the host plan diff (see below). One
pre-existing negative-control test needed a fixture-only swap (`sydney derby` → `western derby`) after
this issue's new `Sydney`/`Melbourne`/`North Melbourne` fixtures invalidated its "absent club"
assumption — not a parser regression, no production code touched for that correction. Implementation
commit `4f0be951` on `sonnet/issue-213-overlapping-club-matchup`, unmerged. Local: `tests/nl-parser.test.ts`
509/509, broader gates (`nl-regression-corpus` 163/163, `nl-semantic-mapping` 174/174, `nl-stress-corpus`
65/65 = 402/402), `typecheck` clean. Operator-validated on streamanator: frozen V5 stayed
**12000/12000/0/0**; exploratory V2 moved **1 → 0** hard failures (row `#20609919` confirmed clean); a
direct 29,030-row plan-level reconciliation (v59 vs. v60) found **exactly 1 changed plan**, the known
row, with **zero unrelated changes** elsewhere in the corpus. See `issues.md` and
`AFLDB-ISSUE-213.md` for the full record.

**AFLDB-ISSUE-212 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — follow-on item
(4) of `AFLDB-ISSUE-206.md`'s six proposals: corrected the exploratory NL corpus/scorer's three
confirmed V1 oracle defects (496-row symmetric "versus" matchup, 283-row achievement-summary
aggregation, 351-row Gary Ablett Jnr/Snr identity, all at parser v54) in a new versioned
`tools/nl/generate-exploratory-corpus-v2.mjs` + `tools/nl/corpus.ts` scorer contract. Not a
parser-feature issue: `PARSER_VERSION` unchanged at 59, no `src/search/nl/{parser,vocab,
semantic-intents}.ts` file touched. Operator-validated on streamanator: V2 (29,030 rows, seed
`2060542026`, SHA256 `bb75e4b5067942117c60f8eab6cfd01de4d8fc1e0c4fee07e10650fae97edb4a`, deterministic
replay confirmed, V5 exact/normalized overlap 0/0, 1,500 audit-required) scored against parser v59:
**27530 scored / 14878 clean / 12651 soft / 1 failed**; the frozen V1 12,000-row corpus stayed
**12000/12000/0/0** under the updated scorer, no regression. A same-corpus, same-parser (v59)
reconciliation of the pre- vs. post-ISSUE-212 oracle found **1308 old false hard failures removed**
(545 `team_match_result` matchup + 320 `achievement_summary` aggregation + 443 player-identity, split
225 Gary Ablett Snr / 218 Jnr) **and 1 newly exposed genuine hard failure** — net failed count change
-1307, not "1307 fixed". The v54→v59 counts (496→545, 283→320, 351→443) grew because
AFLDB-ISSUE-207..211 landed in between and let more previously-declined rows reach a scored plan for
the first time, exposing more instances of the same three pre-existing defects — none of those five
fixes touched matchup detection, achievement aggregation, or player-identity resolution themselves.
The one newly exposed hard failure (row #20609919, "... margin for North Melbourne versus Melbourne at
Adelaide Oval ...") is a genuine, distinct, pre-existing `extractClubs` defect (`phrasePosition`/
`phraseEnd` re-finding a club's position via a bare word-boundary search of the whole original text can
find a shorter club's name embedded inside a longer club's own name, here "Melbourne" inside "North
Melbourne", instead of the real second mention, silently preventing the unordered matchup from
forming) — confirmed identical parser plan in V1 and V2, not a corpus/scorer defect and not introduced
by this issue, deliberately left unfixed and **not opened as its own tracked issue in this closeout**.
Two structurally similar pairs (`Port Adelaide`/`Adelaide`, `Greater Western Sydney`/`Sydney`) are
**unreproduced hypotheses only** — the actual host run found exactly one failure total, so neither is
confirmed to have been drawn by this seed or to reproduce the mechanism. See `issues.md` and
`AFLDB-ISSUE-212.md` (§6a, §8) for the full record.

**AFLDB-ISSUE-211 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — follow-on item
(5) of `AFLDB-ISSUE-206.md`'s six proposals, the largest single unimplemented soft-decline vocabulary
family it found: `extractSeasons` (`src/search/nl/parser.ts`, `src/search/nl/vocab.ts` new `AFTER_RE`)
had no form for `after YEAR` as an exclusive lower season bound (`scope.seasonMin = YEAR + 1`,
deliberately distinct from inclusive `since YEAR`). Fix extends the existing single season extractor
with one new anchored regex and one new `else` branch alongside the existing `since` check — no second
parser, no vocabulary/stage reordering, `after the siren`/`AFTER_THE_ACHIEVEMENT` unaffected because
neither ever puts a literal year immediately after the word. `PARSER_VERSION` 58 → 59. Implementation
commit `c113e6a`, unmerged on `sonnet/issue-211-after-year-season-bound`. Operator-validated on
streamanator: frozen V5 stable-corpus rerun stayed **12000/12000/0/0**, and a direct structured-plan diff
of the retained ISSUE-206 29,030-row exploratory corpus (pre-fix v58 vs post-fix v59) found exactly
**1406 changed plans**, all genuine `after <4-digit year>` wording, 0 unrelated — reconciled in full:
**1262 `soft_fail→clean`** (the genuine usability gain), **136 `soft_fail→soft_fail`** (95
`career_boundary` / 23 `head_to_head` / 18 `unsupported_composition`, correctly declined under the
existing compiler/coverage contract once the temporal clause parses), **8 `audit→audit`**
(`malformed_input` rows, intentionally still manual-audit by corpus design), and **0 `soft_fail→fail`**.
118 changed rows compose `after the siren` with a separate genuine `after YEAR` clause; both meanings
coexist correctly in every one. See `issues.md` and `AFLDB-ISSUE-211.md` for the full record.

**AFLDB-ISSUE-210 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — follow-on item
(6) of `AFLDB-ISSUE-206.md`'s six proposals: a leading imperative/request-wrapper verb ("find", bare
"show", "list", "give me" — "show me"/"tell me" already worked) survived `canonicalise()`
(`src/search/nl/vocab.ts`) as an unmatched leftover token and tripped the generic decline gate even when
the rest of the question was otherwise fully supported — the dominant soft-decline mechanism ISSUE-206
found (~10,000+ of 15,275 soft-decline exploratory rows). Fix: one new anchored
`LEADING_REQUEST_PREFIX_RE`, consumed at most once at the very start of the string; `find` carries a
negative lookahead protecting the pre-existing "find the (big) sticks" goals idiom, the one real
vocabulary collision found. `PARSER_VERSION` 57→58. Implementation commit `8324d2a`, unmerged on
`sonnet/issue-210-imperative-nl-phrasing`. Operator-validated on streamanator: frozen V5 stable-corpus
rerun stayed **12000/12000/0/0**, and a direct structured-plan diff of the retained ISSUE-206 29,030-row
exploratory corpus (pre-fix v57 vs post-fix v58) found exactly **1408 changed plans**
(`663 find / 378 list / 367 show / 0 other`, zero unrelated wording family), reconciled in full: **1288
`soft_fail→clean`** (the genuine usability gain), **48 `soft_fail→fail`** (all `show`-prefixed
`player_game_single` rows, all the pre-existing Gary Ablett Jnr/Snr canonical-display-name scorer
artifact from `AFLDB-ISSUE-206.md`, exposed by new reachability rather than caused by this fix), and
**72 audit-required `decline→success`** ("List sons of X with Y" `relationship_conditions` rows, now
valid typed `player_career` plans but still intentionally manual-audit by corpus design). See
`issues.md` and `AFLDB-ISSUE-210.md` for the full record.

**AFLDB-ISSUE-209 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — follow-on item
(3) of `AFLDB-ISSUE-206.md`'s six proposals: `extractHeadToHeadCue`'s `compare_wins` family
(`src/search/nl/semantic-intents.ts`) recognized only past-tense "won more", so present-tense "has/have
more wins ... head to head" fell through to the generic `head to head` → `record` cue and answered with
a full record instead of naming the leader. Fix added a dedicated "has/have (more|the most) wins head to
head" pattern plus a trailing-"head to head" extension to the existing "won more" pattern, both checked
before the generic record families; `PARSER_VERSION` 56→57. Operator-validated on streamanator (commit
`f2e067f`): frozen V5 stable-corpus rerun stayed **12000/12000/0/0**, and a direct structured-plan diff
of the retained ISSUE-206 29,030-row exploratory corpus (pre-fix v56 vs post-fix v57) found exactly
**199 changed plans**, all `headToHead.kind: record→compare_wins` in the same wording family — 173
matching ISSUE-206's direct estimate, plus 26 that also carried a mechanically-linked `between YEAR and
YEAR` season/havingClause correction (the same atomic "wins" consumption fix incidentally resolved a
misread grouped-threshold on those 26 rows) — zero collateral movement elsewhere, so **the validated
affected surface is 199 rows, not 173**. Implementation commit `f2e067f`, unmerged on
`sonnet/issue-209-head-to-head-more-wins`. Two adjacent wordings ("has more wins between A/B", "has more
wins against the other") investigated and deliberately not fixed — claimed earlier by
`extractClubSeasonMetric`'s "most wins" club_season ranking cue, a different mechanism. See `issues.md`
and `AFLDB-ISSUE-209.md` for the full record.

**AFLDB-ISSUE-208 resolved 2026-09-17** (Sonnet 5, operator-validated on streamanator) — follow-on item
(2) of `AFLDB-ISSUE-206.md`'s six proposals: `extractClubs`'s club-role lookback (`src/search/nl/parser.ts`)
tested "does an against-like token exist anywhere in a fixed 20-character window", not "what is the
nearest preposition governing this club" — losing the subject club on 134 after-siren rows ("to win FOR
Club" mis-read the earlier, unrelated "to" as governing) and 117 leading-opponent/checkpoint rows
("Against Opponent, ... Subject's ..." let the opponent's own stripped-out "against" leak into the
subject's shrunken window). One shared mechanism, fixed by a `nearestGoverningPreposition` helper
anchored to the immediately-preceding token, checked against the pre-mutation text — no vocabulary
added, no stage reordered, `scope.matchup` unchanged; `PARSER_VERSION` 55→56. Operator-validated on
streamanator (commit `70b72df`): frozen V5 stable-corpus rerun stayed **12000/12000/0/0**, and a direct
structured-plan diff of the retained ISSUE-206 29,030-row exploratory corpus (pre-fix v55 vs post-fix
v56) found exactly **251 changed plans** (134 `after_siren` + 117 `team_checkpoint_collision`), zero
collateral movement elsewhere, clearing all 251 confirmed parser-defect hard failures (aggregate hard
failures 1381→1130, clean +251, soft unchanged). Implementation commit `70b72df`, unmerged on
`sonnet/issue-208-club-role-ownership`. One structurally similar, undisturbed finding in
`assignCrossDomainClubs` (its own fixed-window `AGAINST_PREPOSITION.test` for the played/coached
opponent refusal) documented but not fixed and not yet opened as its own issue. See `issues.md` and
`AFLDB-ISSUE-208.md` for the full record.

**AFLDB-ISSUE-207 resolved 2026-09-16** (Sonnet 5, operator-validated on streamanator) — follow-on item
(1) of `AFLDB-ISSUE-206.md`'s six proposals, the highest-severity finding (281 silently-wrong-answer
corpus rows). Root cause: `extractHavingClause`'s operator search used an unbounded `±20`-character
window that could reach past a grouped wins/losses/draws/games threshold's own count into an adjacent
margin clause's operator word, and separately let `COMPARE_OP_WORDS`' fixed vocabulary order outrank the
clause's own, correctly-positioned operator word. Both effects silently swapped the two clauses'
comparators while still passing `validatePlan`. Fix bounded the operator search to
`window.slice(0, countEnd)` — no vocabulary added, no stage reordered, no default changed;
`PARSER_VERSION` 54→55. Operator-validated on streamanator: frozen V5 stable-corpus rerun stayed
**12000/12000/0/0**, and a direct structured-plan diff of the retained ISSUE-206 29,030-row exploratory
corpus (pre-fix v54 vs post-fix v55) found exactly **281 changed plans**, all
`havingClause.op: gt->gte` paired with `matchFilter.op: gte->gt` (the intended pairing), zero collateral
movement elsewhere in the corpus. Implementation commit `4ecdd77a`, unmerged on
`sonnet/issue-207-numeric-operator-ownership`. One pre-existing, out-of-scope gap documented but not
fixed: `extractMatchFilter` has no form for trailing "by 50 or more/fewer points". See `issues.md` and
`AFLDB-ISSUE-207.md` for the full record.

**AFLDB-ISSUE-206 resolved 2026-09-16** (Sonnet 5) — final triage of the 29,030-row independent V1
exploratory corpus, re-verified against current branch source rather than taken on the first-pass
(Codex) scorer labels. All 1,381 hard failures reconcile exactly to five root causes: 496
(`team_match_result` symmetric "versus", confirmed corpus-oracle defect — parser already emits a correct
`matchup` scope, template wrongly asserts directional clubs), 283 (`achievement_summary` aggregation,
confirmed corpus/scorer defect — the grain's executor never reads `plan.agg`), 351 (Gary Ablett Jnr/Snr,
confirmed scorer defect — player ID resolves correctly, only display-name string comparison is wrong),
and **251 genuine parser defects** (`after_siren`/`team_checkpoint_collision` clubFor loss, one shared
root mechanism: `AGAINST_PREPOSITION`'s 20-character lookback window in `extractClubs` is not anchored to
the nearest preposition). Two further clusters are silent wrong answers scored `clean`, outside the
1,381: 281 rows (numeric operator ownership crossing between `extractHavingClause`/`extractMatchFilter`,
confirmed parser defect, highest severity) and 173 rows (head-to-head "has more wins" phrasing gap).
Soft declines (15,275) trace mainly to one mechanism (imperative/structural phrasing vocabulary gap,
~10,000+ rows) plus `after YEAR` (unimplemented, ~1,200+ rows) and a deliberate `career_boundary`
compiler restriction (907 rows, fails closed by design). Six follow-on proposals recorded in priority
order in `AFLDB-ISSUE-206.md`, no ISSUE-207+ IDs assigned yet. No parser behaviour, `PARSER_VERSION`, V5
row or production data changed. See `issues.md` and `AFLDB-ISSUE-206.md` for the full record.

**AFLDB-ISSUE-205 resolved 2026-09-16** (Sonnet 5, operator-validated) — AFLDB-ISSUE-200's
`TAXONOMY_DRIFT` disposition for the remaining 70 `WRONG_FAILURE_REASON` rows was incomplete: two
unrelated families, not one benign label mismatch. **Family A (42 rows,** "biggest three quarter time
comeback" **):** genuine parser-ordering defect — `extractScoreCheckpoint` consumed "three quarter time"
before `extractTeamMetric` could match the already-implemented `q3_deficit_overcome` team_match metric.
Fix required two rounds (a `'3QT'`-entry guard, then a `'QT'`-entry follow-up after the operator's first
run found the first guard incomplete — a second, independent fall-through matching the same nested
substring); `PARSER_VERSION` 53→54. **Family B (28 rows,** "comeback from quarter time" **):** genuine
Q1/quarter-time feature gap (no `q1_deficit_overcome` metric exists, and none was added — deliberate
scope decision); stays declined, `expected_failure_reason` corrected `unsupported_topic`→
`unsupported_term`. Two correction-tool validation defects found and fixed along the way (both
test/tooling-only, no parser/runtime defect): an over-broad candidacy design gated on old-state
(`decline`+`unsupported_topic`) before question-text identity, wrongly flagging an unrelated live
fantasy-score row; and a DB-free test fixture that leaked a filler-row default
(`expected_grain='player_game'`) into synthetic decline rows. Operator-validated end-to-end: 446/446
parser tests, 35/35 integration tests (incl. new `q3_deficit_overcome` SQL coverage), clean
`tsc --noEmit`, 15/15 correction-tool tests, real V4→V5 correction (70/70 targets, 0 non-targets
touched, independently re-verified), parser-v54 rerun against V5 = **12000 scored / 12000 clean / 0 soft
/ 0 failed**. V5 is now the stable regression-corpus baseline, superseding V4. Stage 2 remains closed,
not reopened. See `issues.md` and `AFLDB-ISSUE-205.md` §11 for the full record.

**AFLDB-ISSUE-204 resolved 2026-09-16** (Sonnet 5, operator-validated) — guarded V3→V4 corpus
correction for the 180-row `coverage_unavailable|fgf` stale pre-1965/1987 finals-stat coverage
expectations (disposals/marks/tackles, finals/Grand Finals, seasons 1897-1926). Three fail-closed
correction-tool defects were found and fixed across three operator runs before the fourth completed
end-to-end: (1) an over-broad category+template-only selector matched 996 rows, not 180, retargeted to
the row's full structural signature; (2) a singular-only `/\bfinal\b/i` question-text check rejected
real plural "finals" wording, widened to `/\bfinals?\b/i`; (3) a season-shape gate wrongly required
`expected_season_from === expected_season_to` for every row, fixed by branching on
`expected_match_type` (Grand Final rows carry a blank `expected_season_to`). All three were
correction-tool-only; no parser/runtime defect was found. Final run: 180/180 targets corrected, 0
non-targets touched, parser-v53 rerun against V4 = 12000 scored / 11930 clean / 70 soft / 0 failed
(down from 250 soft), the 180 `UNEXPECTED_DECLINE` rows removed with zero new soft rows and zero
semantic changes among the rest; `PARSER_VERSION` unchanged at 53. See `issues.md` and
`AFLDB-ISSUE-204.md` §11 for the full record. AFLDB-ISSUE-187..204 all now resolved. **Stage 2 (the
AFLDB-ISSUE-200 corpus audit and its four follow-ons) is now closed**; the remaining 70
`WRONG_FAILURE_REASON` taxonomy-drift rows are a separate, not-yet-opened cleanup/audit task (see
Stage 2 next task below).

AFLDB-ISSUE-202 (GWS club identity leaks into unsupported-term detection) resolved 2026-09-16
(Sonnet 5, operator-validated) -- see `issues.md` for the full record, including the additional 72
grain-equivalent GWS player-season rows normalized as a byproduct of the same fix.

AFLDB-ISSUE-203 (numeric word "zero" not bound as equality in `player_career` conditions) resolved
2026-09-16 (Sonnet 5, operator-validated) -- root cause was two cooperating gaps in
`extractCareerConditions` (missing `zero` vocabulary entry, and a comparator default wrong for a
bound zero); `PARSER_VERSION` 52→53; 15 zero-word soft findings cleared, 0 new soft rows, 0
semantic changes among the 250 remaining soft rows -- see `issues.md` for the full record.

AFLDB-ISSUE-187..192 were opened 2026-09-15 from the Fable NL Search Stage 1 review (Fable 5.1,
medium effort), re-verified by Stage 2 on main `8a0c4cb`. Subsystem: natural-language search
(`src/search/nl/`, `src/db/queries/nl/`). AFLDB-ISSUE-190 resolved 2026-09-15 (Sonnet 5);
AFLDB-ISSUE-188 resolved 2026-09-15 (Sonnet 5); AFLDB-ISSUE-187 resolved 2026-09-15 (Sonnet 5);
AFLDB-ISSUE-189 resolved 2026-09-15 (Sonnet 5, from the approved runbook, operator-validated);
AFLDB-ISSUE-191 resolved 2026-09-15 (Sonnet 5, operator-validated); see `issues.md`.
AFLDB-ISSUE-193 (opened 2026-09-15 during ISSUE-189 planning) resolved 2026-09-15 (Sonnet 5,
operator-validated); see `issues.md`.
AFLDB-ISSUE-192 resolved 2026-09-15 (Sonnet 5, operator-validated: 31/31 integration tests,
5/5 ISSUE-192 regression tests, clean `tsc --noEmit`); see `issues.md`.
AFLDB-ISSUE-187..193 all remain resolved; the Stage 2 closeout audit (2026-09-16, Sonnet 5 High)
found three neighbouring, unrelated defects while verifying the resolved fixes and opened
AFLDB-ISSUE-194..196. AFLDB-ISSUE-196 resolved 2026-09-16 (Sonnet 5 High, from the approved
runbook — one runbook correction to the `across` regression contract mid-implementation, see
`issues.md` — operator-validated: 389/389 `nl-parser.test.ts`, 167/167 `nl-semantic-mapping.test.ts`,
clean `tsc --noEmit`). AFLDB-ISSUE-195 resolved 2026-09-16 (Sonnet 5 High, from the approved runbook
`AFLDB-ISSUE-195.md`, Option B — subject-gated "won the/a premiership" vocabulary plus a narrow
club-season ownership guard, no runbook correction needed — operator-validated: 398/398
`nl-parser.test.ts`, 167/167 `nl-semantic-mapping.test.ts`, clean `tsc --noEmit`); see `issues.md`.
AFLDB-ISSUE-194 resolved 2026-09-16 (Sonnet 5 Medium, `sonnet/issue-194-team-match-symmetric-matchup`,
unmerged — operator-validated: 34/34 `tests/integration/nl-answers-team-club.test.ts`, clean
`tsc --noEmit`); see `issues.md`. AFLDB-ISSUE-187..196 all now resolved. The Stage 2 corpus triage
of the 208 `AMBIGUITY_NOT_DETECTED` rows (2026-09-16) classified 40 as `GENUINE_FAIL_OPEN`, 168 as
`STALE_CORPUS_EXPECTATION`, and opened AFLDB-ISSUE-197 for the 40 (one root cause).
**AFLDB-ISSUE-197 resolved 2026-09-16** (Sonnet 5, from the approved runbook `AFLDB-ISSUE-197.md` —
Option C, a dedicated `resolvePlayerFamily` resolver mirroring the parser's whole-word-prefix
predicate in SQL; `PARSER_VERSION` 48 → 49; operator-validated: 25/25
`tests/integration/nl-semantic-mapping.test.ts`, 951/951 across the full focused NL suite set,
clean `tsc --noEmit` — see `issues.md` for the full Implementation/Validation/Resolution record,
including one mid-session fixture correction and one integration-path control-flow investigation
that concluded fixture defect, not production defect). AFLDB-ISSUE-187..197 all now resolved.

Stage 2 status: **blocked again, narrowly.** ISSUE-197 resolving its one genuine fail-open root
cause cleared six of the seven generic-surname families (Johnson, Brown, Smith, Williams, Wilson,
Anderson). The v49 regression rerun (2026-09-16) found the seventh, Jones (rows 11626-11630,
5 rows), still hard-failing for a distinct-but-related reason: the parser's own defence-in-depth
`candidateNameWords` re-check does not tokenise hyphenated surnames (`Darcy Byrne-Jones`,
`David Rhys-Jones`) the same way SQL's `afldb_normalise_name` does, undercounting the real 13-member
Jones family to 11 and ranking a wrong answer instead of declining. **AFLDB-ISSUE-198 opened
2026-09-16, resolved 2026-09-16** (Sonnet 5, from the approved runbook `AFLDB-ISSUE-198.md` — one
implementation-time deviation from its §5 Option C code sketch, found empirically: `candidatePlayerSpan`
widens its acceptance test via the new shared `splitNameWords` helper but keeps the original
punctuation-bearing token, rather than exploding it, to stay aligned with the confidence/leftover-token
accounting elsewhere in the parser — see `issues.md`'s Implementation section). `PARSER_VERSION` 49 →
50. Operator-validated 2026-09-16: `tests/integration/nl-semantic-mapping.test.ts` 29/29 (DB-backed,
`afldb_test`), combined focused suite 964/964 across 6 files (`nl-parser.test.ts` 413/413,
`nl-semantic-mapping.test.ts` 167/167, `nl-regression-corpus.test.ts` 163/163,
`nl-audit-acceptance.test.ts` 10/10, `nl-plan.test.ts` 182/182, plus the integration file above),
clean `tsc --noEmit`. AFLDB-ISSUE-187..198 all now resolved.

The unchanged V1 12k-row corpus re-run on parser v50 (post-merge Stage 2 step) has now been run: hard
failures 178 -> 173, confirmed to be exactly the five Jones rows (11626-11630) clearing with zero
collateral movement. **AFLDB-ISSUE-199 resolved 2026-09-16** (Sonnet 5, from the approved runbook
`AFLDB-ISSUE-199.md`, revised mid-implementation after two real-DEV validation failures — see
`issues.md`'s Implementation/Final-patch-revision sections — a self-verifying correction script,
`tools/nl/fix-issue-199-stale-expectations.ts`, corrected exactly the 173 stale-decline rows; operator-
validated: correction-tool summary 173/173 targets modified, 0 non-target rows touched, plus a parser-v50
`nl:stress` re-run showing `AMBIGUITY_NOT_DETECTED`/hard-fail 173 -> 0 with the three soft classes
unchanged at 72/921/70; DB-free unit suite 28/28; `PARSER_VERSION` unchanged at 50). AFLDB-ISSUE-187..199
all now resolved. Stage 2 is **not** closed by this: the three soft classes remain open and unaudited
(item 4 below), and the rest of the Stage 2 closeout sequence remains outstanding.

**AFLDB-ISSUE-200 opened 2026-09-16, resolved 2026-09-16** (all Sonnet 5) for item 4's soft-class
audit. Runbook `AFLDB-ISSUE-200.md` written (planning); `tools/nl/audit-issue-200-extract.ts` and
`tools/nl/audit-issue-200-cluster.ts` (plus a shared constants module) written with DB-free unit
tests (implementation); the operator ran both scripts against the real
`/home/arm/nl-stress-v50-cleaned/` artifacts and found exactly six auto-clusters covering all 1,063
rows, and evidence-backed dispositions for all six were recorded in a checked-in mapping
(`tools/nl/issue-200-dispositions.csv`); **operator-validated resolution:** the final
`audit-issue-200-cluster.ts --apply-dispositions` run against the real
`/home/arm/issue-200-soft-audit.csv` reconciled exactly -- 1063 rows in, 1063 classified, 0
unmapped, 0 stale, `PLANNER_VALIDATOR_BUG` 598 / `STALE_CORPUS_EXPECTATION` 180 / `PARSER_BUG` 143 /
`GRAIN_EQUIVALENT_LEGITIMATE` 72 / `TAXONOMY_DRIFT` 70; local `tsc --noEmit` clean,
37/37 DB-free tests passed. No parser/planner/scorer code changed; neither external corpus file
modified. The three candidate defect follow-ons and the one guarded corpus-correction task (named in
`issues.md`) are recorded but not opened as tracked issues in this closeout.

**AFLDB-ISSUE-201 opened 2026-09-16, resolved 2026-09-16** (all Sonnet 5) for the first of those
follow-ons: the `PLANNER_VALIDATOR_BUG` `coverage_unavailable|boundary` cluster (598 rows).
`validatePlan` now exempts a `raw.boundary` plan from the career season-range rejection;
`player-career.ts` compiles the range against `c.debut_season`/`c.final_season`; `PARSER_VERSION`
50 → 51. Operator-validated: 774/774 focused unit tests, 33/33
`tests/integration/nl-answers.test.ts`, clean `tsc --noEmit`; stable-corpus rerun cleared 596 of the
598 rows, and the remaining 2 (id 9907, id 10294 — both "... Grand Final before 1897", `seasonMax`
genuinely one season before `NL_LIMITS.minSeason`) were confirmed stale corpus expectations, not
implementation defects, and corrected by a new guarded, self-verifying script,
`tools/nl/fix-issue-201-stale-boundary-expectations.ts` (17/17 unit tests passed). Final stable-corpus
result: 12,000 scored / 11,535 clean / 465 soft / 0 failed, with an independent diff confirming zero
collateral movement anywhere else in the corpus. See `issues.md` and `AFLDB-ISSUE-201.md` for the full
record. AFLDB-ISSUE-187..201 all now resolved.

Full entries, evidence, root causes and acceptance criteria are in `issues.md`.

## Stage 2 next task

1. **Done** (2026-09-16) — V1 regression corpus re-run against parser v49 (parse-only): hard
   failures 208 -> 178.
2. **Done** (2026-09-16) — fresh run's semantic rows compared against the retained v48 baseline:
   1271 -> 1241 non-clean rows, 30 rows became clean, 0 new non-clean rows, 0
   changed-but-still-non-clean rows. This comparison is what surfaced the Jones rows (§ above,
   AFLDB-ISSUE-198) as still-hard rather than clean.
3. **Done, resolved 2026-09-16** — the V1 12k corpus was re-run on parser v50: hard failures 178 ->
   173 (only the five Jones rows, 11626-11630, moved; confirmed clean via full semantic diff, zero
   collateral movement). The remaining 173 hard failures (5 Ablett + 112 team-streak + 56 coach-record)
   were all stale expected-decline rows predating shipped features. **AFLDB-ISSUE-199 resolved
   2026-09-16** — corrected via a checked-in, self-verifying script
   (`tools/nl/fix-issue-199-stale-expectations.ts`), operator-run against the real canonical CSV
   (`~/nl-stress-corpus.csv` on the dev host, which has no in-repo generator); `AMBIGUITY_NOT_DETECTED`
   173 -> 0, the three soft classes unchanged. See `issues.md` for full evidence.
4. **Done, resolved 2026-09-16 — AFLDB-ISSUE-200.** All 1,063 soft rows (`GRAIN_EQUIVALENT` 72,
   `UNEXPECTED_DECLINE` 921, `WRONG_FAILURE_REASON` 70) are classified into exactly six real
   clusters, operator-confirmed via the tool's own final `--apply-dispositions` run:
   `PLANNER_VALIDATOR_BUG` 598, `STALE_CORPUS_EXPECTATION` 180, `PARSER_BUG` 143,
   `GRAIN_EQUIVALENT_LEGITIMATE` 72, `TAXONOMY_DRIFT` 70 — no
   `intentional_conservative_decline`/`scorer_harness_artifact`/`duplicate_manifestation` clusters
   turned up in the real data. See `issues.md` for full evidence. Runbook: `AFLDB-ISSUE-200.md`.
5. **(a) done, resolved 2026-09-16 — AFLDB-ISSUE-201.** **(b) done, resolved 2026-09-16 —
   AFLDB-ISSUE-202**: a `PARSER_BUG` fix for "GWS"/"GWS Giants" leaking into unsupported-term
   detection on `team_match` margin questions (128 manifestations). Root cause was a missing
   combined alias (see `issues.md`/`AFLDB-ISSUE-202.md`); fix applied was the one-line
   `CLUB_NICKNAMES` addition, operator-validated against the retained V3 corpus (465 → 265 soft).
   The same fix also normalized all 72 `GRAIN_EQUIVALENT_LEGITIMATE` rows (GWS Giants player-season
   leading-goalkicker questions) to exact expected semantics as a byproduct, so that class is now 0.
   Stage 2 was **not yet** closed after (c): **(c) opened 2026-09-16 as AFLDB-ISSUE-203, resolved
   2026-09-16** (`PARSER_BUG` fix for the word "zero" not binding as numeric-zero in career conditions,
   15 manifestations, operator-validated, `PARSER_VERSION` 52→53); **(d) opened 2026-09-16 as
   AFLDB-ISSUE-204, resolved 2026-09-16** (guarded corpus correction for the 180
   `coverage_unavailable|fgf` disposals/marks/tackles finals/Grand Final rows that asserted a stale
   `expected_status=success` — two coverage floors, not one: disposals/marks before 1965, tackles
   before 1987 — retargeted after the first operator run failed closed on an over-broad 996-row
   selector, then two further fail-closed correction-tool bugs found and fixed; operator-validated:
   180/180 targets corrected, 0 non-targets touched, parser-v53 rerun 250→70 soft with the 180
   `UNEXPECTED_DECLINE` rows removed and zero new soft rows, `PARSER_VERSION` unchanged at 53).
   **Stage 2 is now closed** — (a)-(d) all resolved. The fresh exploratory Codex corpus sweep is now in
   scope, per the original Stage 2 boundary, as a separate not-yet-opened task.
6. **Opened 2026-09-16 as AFLDB-ISSUE-205, resolved 2026-09-16.** The 70 `TAXONOMY_DRIFT` rows were
   **not** accepted diagnostic drift after all — the audit found a real parser-ordering defect silencing
   an already-implemented team_match metric (42 rows, fixed, `PARSER_VERSION` 53→54) plus a genuine
   Q1-comeback feature gap (28 rows, stays declined with a corrected failure-reason label). Corrects, but
   does not reopen, Stage 2 itself. V5 corpus: 12000/12000 clean, 0 soft, 0 failed. See
   `AFLDB-ISSUE-205.md`.

Completed issue runbooks and supporting evidence are archived under `issues/closed/`.
