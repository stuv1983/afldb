# R6 r12 independent review (draft PR 5)

Reviewed revision: `00171511dbd72286ed97f7e914a566fccce8217e` (r12 round 1, tested revision; base of the round `9709cd08`).
Reviewer: an independent agent (`afldb-reviewer`) that wrote none of this work. Date: 2026-11-29. The reviewer read the worktree
only: it ran no command, edited no file and spawned no agent. Production was not contacted. This review is **not** Astra's
re-review; both of Astra's items stay OPEN pending it.

The report is reproduced verbatim below. The dispositions of the round-2 revision (`fb424862`) are in the
[r12 README](README.md#independent-review-round-1-00171511-and-round-2-dispositions), not here.

---

INDEPENDENT REVIEW, AFLDB R6 r12. Reviewed: tested revision 00171511dbd72286ed97f7e914a566fccce8217e against base 9709cd08 (draft PR 5, branch claude/closeout-20261127), read from the worktree D:/dev/afldb-closeout-20261127. Read-only: I ran no command, edited no file and spawned no agent. I could not confirm that the worktree equals 00171511 (see (d)). Both of Astra's items stay OPEN pending Astra's re-review; this review is not that re-review.

(a) REVIEW R12 OK WITH CHANGES tested-rev=00171511

The one change is F-01 (MED). No CRIT or HIGH finding. All paths below are relative to the worktree; R6 = docs/v2/evidence/backlog-20261121/r6-20261125.

(b) FINDINGS

F-01 MED R6/review-fixes-r10-20261128/phase4/afldb-phase4.sh:211-222, 244, 715-716 — arm can now deny root's backout, invalidate and apply.
- Why: before r12 these needed only the access lock (root 0600). r12 also requires the use lease EXCLUSIVE, and the lease is root:arm 0640, so any arm process can hold it shared or exclusive (flock(2) needs no write permission).
- Scenario: after Phase 4, an arm process keeps two staggered `flock -s /run/afldb-access/use.lock sleep N` loops running. Root's console `backout` (or `invalidate` after a by-hand change) prints REFUSED with `kill <pids>`; the owner kills them, the loop retakes the lease, and the next attempt is refused again. A stale GO then stays un-voided for as long as arm chooses, and a hold can never finish RELEASING.
- Coverage: the lease-squatter scenario (p4-scen.sh:738-761) covers only a single squatter that stays dead.
- Suggested fix (plan, smallest): either (i) record this as an explicitly accepted residual for Astra, and have `lease_refused` and the RELEASING lines also print the durable root remedy (remove group access to the lease, then kill the holders; the next hold restores 0640 at line 716); or (ii) give `backout` and `invalidate` that remedy as an explicit step.
- Acceptance check: extend lease-squatter with a respawning arm squatter and assert that the printed remedy lets `invalidate` PASS.

F-02 LOW R6/review-fixes-r9-20261128/accept/afldb-gate-accept.sh:444-446 against 232-238 — part (j) does not read the same header that whdr judged.
- Why: WHR accepts any `mode=`/`transport=`, while whdr counts only headers of the expected mode.
- Scenario: a file with a pre-r12 `mode=version` header (no token) plus one extra line `== afldb-verify-call <ts> mode=x transport=y pinned-bundle=<hex> wrapper-packet=<RPK> key=` satisfies both. This needs an edited or concatenated transcript, which the design declares self-attested, hence LOW.
- Suggested fix: build WHR from the expected mode and `$TR`, as whdr does.

F-03 LOW R6/review-fixes-r10-20261128/phase4/p4-scen.sh:609-661 — two orderings are argued, not rehearsed: TERM, and kill -9, with promotion paused at `rename` (after the final check).
- Why it still holds on reading: the lease held by node makes lease_excl refuse (afldb-phase4.sh:216), and the later `use` refuses on the dead pid.
- Suggested fix: two short scenarios reusing prom_bg rename.

F-04 INFO p4-scen.sh:168-169, 179 — every paused promotion runs with `--no-live`, so serviceRelease and runHostGate (release.mjs:1497-1506), the slow work between the two hold checks on production, are not executed in the harness. They contain no lease handling, so nothing decisive is hidden.

F-05 INFO test-gate-accept-r12.sh:548-551 and authority-rehearsal.sh:161 — the W1c, w3, w4, w5 and x-case inputs are r11 transcripts with the header field stamped by sed, not output of a wrapper run at C5 or W. The real wrapper-to-checker chain is exercised only by r8p (r8p-run.sh:124-131, 193, 200) and the header format by r12q T64-T69. I checked by reading that the wrapper's header (afldb-verify-call.sh:367) matches WHR (afldb-gate-accept.sh:444).

F-06 INFO afldb-phase4.sh:655-657 — if put_rec fails at release, the record stays `active` and new lessees are admitted while the hold waits. Safety is unaffected (the hold waits for them, and changes need the lease); only the wait is unbounded. The WARNING says so.

F-07 INFO afldb-phase4.sh:725-726, 691-696 — a signal between writing the active record and `HSTATE=active` exits without a drain and leaves an `active` record with a dead pid. A lessee admitted in that window is still safe, because access changes need the lease EXCLUSIVE.

F-08 INFO successor/r1-p4-gate-promote.sh:71, 83-89 — P4 runs `deploy/release.mjs` from the production checkout at 17822b29, which predates `--access-hold`. So P4 STOPs before promote: fail-closed, owner decision D4. The case-3 fix therefore cannot promote this candidate. It also means the enforcing tool always comes from the candidate checkout; the host-gate proof line is what binds it.

F-09 INFO the r9/r10/r11 suites that drive the current wrapper or checker (r9q, r10q, r11q, test-gate-accept-r10/r11, the r11 authority-rehearsal, the r11 pc-run) cannot pass as written any more: the header gained a field, and production GO now needs `--wrapper-packet`. They are superseded by the r12 copies; the record should say so.

(c) QUESTIONS

1. Case-3 race closed for the link switch and the restart: MET for every supported path.
- Invariant: I found no window in which a lessee acts after the lock is free and an access change can interleave. The safety rests on one rule, not on the drain: apply, backout and invalidate take the lease EXCLUSIVE non-blocking immediately after the access lock and before any epoch write (afldb-phase4.sh:242-244), and every lessee holds it SHARED from before its first read until exit.
- release.mjs: the lease is taken before anything is read and closed only in `finally` after promoteUnderLinksLock returns (1479-1488). The final check is synchronous and sits directly before the two renames, with no await or spawn between (1509-1512).
- Helper semantics: `flock -s -n 3` locks the open file description node opened (1319-1322). In descriptor mode flock(1) does not unlock on exit, so the lock stays with node's fd. The vitest test observes this directly (tests/deploy-release.test.ts:1270-1272, 1309).
- Inode replacement: checked with fstat against stat (1326-1328), and in the preamble (r1-p4:62). Only root can replace the file.
- Record atomicity: temp file plus `mv` in the same directory (afldb-phase4.sh:650-652); readers take the first line of one inode.
- Pid reuse: pid and start time are compared together. Z and X states are refused in release.mjs:1341 and r1-p4:48. `use` also requires the hold lock to be held (afldb-phase4.sh:187-189), which a zombie cannot do.
- No writer preference: airtight for safety. The hold writes `releasing` before asking for EXCLUSIVE (655-663). A lessee that locked earlier is waited for; one that locks later reads `releasing` under its lock and refuses.
- kill -9 of the hold: the kernel frees the access lock, but changes still refuse on the lease, and the lessee's next check refuses on the dead pid.
- HUP, INT, TERM: all go through hold_end, which ignores further signals and PIPE (673).
- Restart: `use` takes the lease, checks under it, and the command inherits fd 6 (759-776).
- Residuals, by design: promote without `--access-hold` is ungated; the restart is protected only if the owner runs it through `use`; by-hand access changes are outside the model.

2. Harness runs the real promotion and reproduces EOF and TERM: MET.
- Real code: the scenarios run the tested `deploy/release.mjs` as arm (p4-run.sh:32; p4-scen.sh:147, 168).
- Pause point: r12-pause.cjs patches only fs and pauses before the second read of `/run/afldb-access/hold`, which is the read inside the final check (release.mjs:1356 via 1510), or before the first rename.
- Handshake: blocking FIFO reads; prom_bg requires `AT-POINT ... pid <node's own pid>` (p4-scen.sh:171-173).
- Not vacuous: each case asserts RELEASING naming the node pid; `invalidate` REFUSED with the "being released" text, which only the held access lock can produce; exit 1 with the stage-specific refusal; links and events.log byte-equal; then DRAINED before RELEASED.
- One weak assertion: `! has "$HOUT" "HOLD RELEASED"` at line 600 only covers output read so far. The invalidate refusal and the unchanged epoch carry that claim.
- Gaps: F-03 and F-04.

3. Part (j) sound for both gates: MET within its stated residual.
- Not gate-conditional: it runs for release-g0 and ng-pre (442-464).
- Duplicate tokens: fail closed (446; case x4).
- CRLF: every input passes through rd (453).
- Outside a work tree, or HEAD without the packet: failed=wrapper (449-450; cases i17, w2).
- Production without `--wrapper-packet`: fails (455-456; x9). A rehearsal without it compares against HEAD only, and a rehearsal never authorises.
- RPK source: the HEAD blob, and production GO also needs part (i) to prove HEAD is the reviewed record.
- Truncation: I counted the longest FAIL texts at 187-193 characters, under the 200 cut. The decision is carried by FAILED[], not the text, and the INFO line (454) is untruncated.
- Forged header: self-attested, as the record says. F-02 is the cheap tightening.

4. Wrapper self-check does not break callers: PARTLY (by reading only).
- What I could confirm: the check runs before any ssh and before the header (afldb-verify-call.sh:116-123), and SHA256SUMS lists every packet file (build-sums.sh:20).
- r7v: runs the worktree wrapper and `git archive` exports of `$R7/verify`, both whole packets (r7v-run.sh:69, 417, 527). Its r7 contrast blob (108) predates the check.
- r8p: now commits the whole packet into a stand-in clone and asserts the digest (r8p-run.sh:124-131).
- ws-v7 export and candidate calls: both use whole-packet exports.
- Line endings: `.gitattributes` line 8 (`* text=auto eol=lf`) keeps checkouts and archives LF on Windows.
- Why PARTLY: I cannot hash. Whether the committed SHA256SUMS matches the edited wrapper at 00171511 is unverified, and a mismatch would STOP every caller.

5. Regressions against r11 harness assertions: PARTLY.
- By reading, I found no r11 hold behaviour removed.
- Additions that r11-era consumers would notice: the record gains `state=`; hold-status prints a LEASES line and a RELEASING state with exit 1; hold_end can now wait; the GO line gains `wrapper-packet=`.
- The r11 scenario names remain in the run list (p4-run.sh:27-28).
- Superseded suites: F-09.
- Confirmation needs the official runs.

(d) NOT VERIFIED WITHOUT RUNNING CODE (commands proposed, not run)

- Worktree equals the tested revision: `git -C D:/dev/afldb-closeout-20261127 rev-parse HEAD` and `git -C D:/dev/afldb-closeout-20261127 status --porcelain`.
- Packet digests are consistent at 00171511: `bash <R6>/review-fixes-r7-20261128/verify/build-sums.sh --check`; `sha256sum -c SHA256SUMS` in `<R6>/review-fixes-r9-20261128/accept` and in `<R6>/review-fixes-r10-20261128/phase4`.
- The official runs at 00171511: p4-run.sh (all scenarios), test-gate-accept-r12.sh, authority-rehearsal.sh (r12), r12q-wrapper-test.sh, r7v-run.sh, r8p-run.sh, the r12 pc-run.sh, and `npx vitest run tests/deploy-release.test.ts` on Linux. The iteration counts in the brief predate 00171511.
- An old release.mjs fails closed in P4: run successor/r1-p4-gate-promote.sh in rehearsal against 17822b29's own release.mjs and expect the STOP at line 88-89 (or line 84).
- Git Bash behaviour of `sha256sum -c --strict --quiet` and of `git archive` line endings in the owner's clone: one `afldb-verify-call.sh version` from a fresh ws-v7 export.

```json
{
  "role": "reviewer",
  "summary": "R12 review at 00171511: OK WITH CHANGES; case-3 race closed for supported paths, part (j) sound within its self-attested residual; one MED (arm can deny root's access changes via the use lease).",
  "edits_made": [],
  "findings": [
    {"id": "F-01", "grade": "MED", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/afldb-phase4.sh:211", "summary": "arm-openable use lease lets a respawning arm squatter deny root's backout/invalidate/apply and stall hold release"},
    {"id": "F-02", "grade": "LOW", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/accept/afldb-gate-accept.sh:444", "summary": "part (j) header regex not bound to the mode/transport header whdr judged"},
    {"id": "F-03", "grade": "LOW", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/p4-scen.sh:640", "summary": "TERM and kill -9 at the rename pause point are not rehearsed"},
    {"id": "F-04", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/p4-scen.sh:168", "summary": "paused promotions use --no-live, so host gate and live-service check are not exercised"},
    {"id": "F-05", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/accept/test-gate-accept-r12.sh:548", "summary": "W1c-family inputs are sed-stamped, not wrapper-produced; only r8p runs the real chain"},
    {"id": "F-06", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/afldb-phase4.sh:655", "summary": "put_rec failure at release leaves state=active; safe but wait unbounded"},
    {"id": "F-07", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r10-20261128/phase4/afldb-phase4.sh:725", "summary": "signal between active record and HSTATE=active exits undrained; lease backstop keeps it safe"},
    {"id": "F-08", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r12-20261129/successor/r1-p4-gate-promote.sh:83", "summary": "candidate 17822b29's release.mjs predates --access-hold, so P4 STOPs by design (D4)"},
    {"id": "F-09", "grade": "INFO", "file": "docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r11-20261129/accept/test-gate-accept-r11.sh:1", "summary": "r9-r11 suites driving the current wrapper/checker are superseded by the r12 copies"}
  ],
  "escalated_to": "none",
  "self_check": "Read release.mjs, afldb-phase4.sh, p4-scen.sh, r12-pause.cjs, successor P3/P4, the wrapper, checker part (j) and the r12 suites from the worktree; ran nothing, wrote nothing; hashes and worktree==00171511 unverified."
}
```
