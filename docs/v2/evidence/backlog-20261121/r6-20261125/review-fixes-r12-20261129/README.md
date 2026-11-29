# R6 r12: Astra's OPEN 1 (release case 3) and OPEN 2 (F1) on draft PR 5 (29 November 2026)

**Status: PROPOSED. Nothing installed. Production was not contacted. No live permission, account, key, endpoint or tag was
changed. R6 stays NO-GO. PR 5 stays draft and unmerged.** Both items are fixed in the repository and are **OPEN pending Astra's
re-review**; neither is claimed closed here. D1 and D2 (r11 README) remain Stu's decisions; r11's D3 is superseded by D4 below.
Historical sitting artefacts and the r7–r11 evidence are unchanged; r12 adds files and amends the operator documents in place, each
amendment labelled r12.

> **r13 amendment (29 Nov 2026; [r13 record](../review-fixes-r13-20261129/README.md)).** Astra's review of r12 at `75f65a21` found
> two MED items on OPEN 1 (a held promotion also printed a bare restart; the runbook's P2–P5 redirections named the successor
> scripts by bare filename from the historical `scripts/` directory) and kept F-02 (LOW) open for both gates. r13 fixes all three;
> OPEN 1 and OPEN 2 stay **OPEN pending Astra's re-review**. The r12 pins `REV fb424862…` and `P_ACCEPT 16f517e6…` are superseded
> (every other r12 pin is unchanged), and the r12 checker suite, authority rehearsal and printed-commands harness are superseded by
> their r13 copies: the r12 suite's x1/x4/x5 expect the r12 wording of the (j) message, and six of its cases expect no `wrapper`.

## Result

| Astra item | r12 status | What changed |
|---|---|---|
| OPEN 1, release case 3 (the hold could be released between the status check and the promotion or the restart) | fixed in the repository; **OPEN pending Astra's re-review** | the access lock is held across the protected work: a use lease that every protected step holds from its first check to its exit, and that the hold waits for before it unlocks |
| OPEN 2, F1 (the checker did not bind the wrapper packet; W1c-style substitution passed; NG-PRE had no wrapper check) | fixed in the repository; **OPEN pending Astra's re-review** | the wrapper records its verified packet digest in every call; the checker's part (j) requires it, equal to the reviewed packet, in 4.6, the gate verdict and the confirm, for both gates |

**Revisions.** Tested revision (every executable and harness byte): `fb42486215d074dbe7d4a2774caf5134f14a5a87` (round 2, after the
independent review). Pin commit (text only on top of it; the reviewed pin table): `56bd107ae7a24f4573849bfc258506a2bc2d8c43`. Round 1 (tested
`00171511dbd72286ed97f7e914a566fccce8217e`) was never published; `git diff --name-only 00171511 fb424862` is the three
`$R10/phase4` files `afldb-phase4.sh`, `SHA256SUMS` and `p4-scen.sh` only, so its `P_PHASE4 8a534691…` is superseded and every
other pin is unchanged.

**Pin table** (full values in OWNER-PROCEDURE §0 and §A `ws-vars`/`adm-vars`):

| Pin | r12 value | r11 value (superseded) |
|---|---|---|
| `REV` | `fb42486215d074dbe7d4a2774caf5134f14a5a87` | `fc00ac5349d323a66865084410b57a10fa347eb8` |
| `P_VERIFY` (`$R7/verify/SHA256SUMS`) | `60650b37cd07427d0850003cf3db6577ef9a771f9ea3f2dcda2b8ece0ab8dd5f` | `5fad80b9…` |
| `P_PHASE4` (`$R10/phase4/SHA256SUMS`) | `d08e6ab0e5a3c0129ac9d73acbbbfe3a6b652f77445aaafba7d104f6cc272f80` | `7420e35d…` |
| `P_ACCEPT` (`$R9/accept/SHA256SUMS`) | `16f517e6c3fda4ff33dfc34c54a43c9143f56395f6ae0dbb6ad43d862eed0e51` | `12ab8b02…` |
| successor P-scripts (`$R12/successor/SHA256SUMS`) | `5ecc952e67efd13549457cf946457809826a84571cbaf548720c3e038c6a6679` | new in r12 |
| `P_BUNDLE`, `P_BACKUP`, `P_OWNERCHECKS` | unchanged: `059f2ad4…`, `e3a68821…`, `70d05b10…` | — |

Checked at `fb424862`: `build-sums.sh --check` PASS (exit 0); `sha256sum -c --strict` OK in `$R9/accept`, `$R10/phase4` and
`$R12/successor` (exit 0 each).

## Verification

The harness verdict is what the harness concluded; the caller exit is what the invoking command returned. Runs on DEV used disposable
containers on streamanator as arm; the residue line is the harness's own second-connection check.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| Phase 4 DEV harness (all scenarios, real `deploy/release.mjs`) | `fb424862` (`[TREE] harness files at HEAD: clean`) | `R12 PHASE4 HARNESS RESULT PASS (49 of 49 scenarios; residue 0 containers, 0 images, 0 workspaces)`; 823 checks ok, 0 FAIL; secret scan 0 | 0 | `evidence/phase4/tfb424862-run.txt`, `-summary.txt` |
| Phase 4 DEV harness, round 1 | `00171511` | `FAIL (pass=47 fail=2 of 49)`: `hold-runs-action`, `hold-term-during-action` (the r11 check "RELEASED comes only after the action ended" expected RELEASED right after `ACTION-DONE`; r12 prints DRAINED first). Fixed in round 2 | 0 | `evidence/phase4/t00171511-run.txt`, `-summary.txt` |
| Checker suite `accept/test-gate-accept-r12.sh` (clean local clone) | `00171511`; the checker, wrapper and suite are byte-identical at `fb424862` (`git diff --name-only 00171511 fb424862` = three `$R10/phase4` files) | `GATE ACCEPT TESTS RESULT PASS cases=126 pass=126 fail=0 checker-sha256=6375d0fc…` | 0 | `accept/evidence/`, `evidence/local-t00171511/suite-transcript.txt` |
| Authority rehearsal `accept/authority-rehearsal.sh` (disposable local remote) | `00171511` (byte-identical, as above) | `AUTHORITY REHEARSAL RESULT PASS runs=21 as-expected=21 checker-sha256=6375d0fc…` | 0 | `accept/evidence/authority-rehearsal-*.txt`, `evidence/local-t00171511/authority-rehearsal-caller.txt` |
| Wrapper tests `offhost/tests/r12q-wrapper-test.sh` | `00171511` (byte-identical, as above) | `R12Q LOCAL RESULT PASS (71 tests)` | 0 | `evidence/verify/`, `evidence/local-t00171511/r12q-caller.txt` |
| r7 verify harness `r7v-run.sh --verify-rev` (DEV) | `fb424862` (every sent file equals its blob; untracked 0) | `R7 VERIFY HARNESS RESULT PASS` (15 of 15 scenarios, a–o); residue 0 | 0 | `evidence/r7v/` |
| r8 procedure harness `r8p-run.sh --verify-rev` (DEV; real wrapper-to-checker chain, `--wrapper-packet`) | `fb424862` | `R8 PROCEDURE HARNESS RESULT PASS` (50 of 50); every acceptance prints `INFO wrapper: reviewed packet at HEAD 60650b37…`, 0 `failed=wrapper`; residue 0 | 0 | `evidence/r8p/` (logs copied as `.txt`) |
| Focused vitest `tests/deploy-release.test.ts` (DEV, Node v22.23.2, workspace from `git archive`) | `fb424862` | `Test Files 1 passed (1)`, `Tests 64 passed (64)` | vitest 0, caller 0 | `evidence/vitest/tfb424862-deploy-release.txt` |
| Printed-commands harness `printed/pc-run.sh` (DEV, fresh HOME and clone) | `56bd107ae7a24f4573849bfc258506a2bc2d8c43` (the pin commit; `REV` in `ws-vars` = `fb424862`) | `PRINTED COMMANDS RESULT PASS`: c1 correct export PASS; c2 altered tar, c3 altered export, c4a/c4b packet, c5a/c5c superseded r11 pins each STOP at the expected block (PASS); c5b wholly stale copy and c7 CRLF key INFO, as in r11; c6 static scan 20 blocks, 0 hits; residue 1/1; secret scan 0 | 0 | `evidence/printed/` |

**Superseded suites (review F-09).** The r9–r11 suites that drive the current wrapper or checker (r9q, r10q, r11q,
`test-gate-accept-r10.sh`, `test-gate-accept-r11.sh`, the r11 `authority-rehearsal.sh` and the r11 `pc-run.sh`) cannot pass as
written any more: the wrapper header gained `wrapper-packet=` and production GO now needs `--wrapper-packet`. They are kept as the
record of their rounds and are superseded by the r12 copies under this directory.

## OPEN 1. Release case 3: the lock is held across the protected work

* **The use lease.** `afldb-phase4.sh hold` creates `/run/afldb-access/use.lock` (root:arm 0640, once per boot). Every protected
  step takes it SHARED before its first read of the hold record and keeps it until it exits, and checks the hold under it
  (hold-id, `state=active`, pid and start time alive, boot, epoch). Ending a hold (release, end of input, HUP/INT/TERM, the end of
  `hold -- COMMAND`) writes `state=releasing`, prints `RELEASING` naming every lessee with its uid and the root kill line, waits for
  the lease EXCLUSIVE, prints `DRAINED`, then unlocks and prints `RELEASED`. A lessee that locks after `releasing` reads it and refuses.
* **Access changes.** `apply`, `backout` and `invalidate` take the lease EXCLUSIVE non-blocking right after the access lock and before
  any write, so they refuse while any lessee runs, even after a kill -9 of the hold (the kernel frees the access lock, not the lease).
* **Promotion.** `deploy/release.mjs promote --access-hold <hold-id>` takes the lease before it reads anything, re-checks the hold
  "after validation, immediately before the link switch" (synchronously, with no await between the check and the two renames), and
  closes the lease only after the switch; `host-gate --access-hold` prints `ACCESS HOLD ENFORCED`. Rollback is never gated.
  `tests/deploy-release.test.ts` covers the argument handling and observes the lease on node's own descriptor.
* **Restart.** New `use --hold-id ID -- COMMAND`: the owner's `systemctl restart afldb` runs under the lease (OWNER-PROCEDURE §A
  `adm-use-restart`). The successor P2–P5 scripts under `successor/` take `HOLD_ID` and a byte-identical lease preamble.
* **Astra's cases on DEV.** `promote-hold-eof` and `promote-hold-term` run the real `deploy/release.mjs` (as arm, `--no-live`) paused
  by `phase4/r12-pause.cjs` at its final hold check; the owner ends the hold by end of input or SIGTERM. The hold prints RELEASING
  naming node's pid, `invalidate` is REFUSED ("being released"), the promotion is refused at its final check (exit 1, links and
  `events.log` byte-equal), then DRAINED, then RELEASED. `promote-hold-kill9`, `promote-after-check-eof`, `promote-checks`,
  `use-restart-eof`, `hold-killed-during-use`, `hold-drain-signals`, `lease-squatter`, `lease-preamble` and `use-bad-args` cover the
  rest; the r11 hold scenarios stay in the run.
* **Round 2.** The r11 checks in `hold-runs-action` and `hold-term-during-action` expected RELEASED on the line after `ACTION-DONE`;
  r12 prints DRAINED in between, by design, so the two checks now require DRAINED then RELEASED (r12 label). The lessee scan skips a
  pid that ended during the scan (it printed `/proc/<pid>/comm: No such file` and a blank name in round 1).

## OPEN 2. F1: the wrapper packet is bound at acceptance

* **Wrapper.** `afldb-verify-call.sh` runs `sha256sum -c` on its own packet before any ssh and before the header, and prints
  `pinned-bundle=<64 hex> wrapper-packet=<P_VERIFY> key=` in every header.
* **Checker part (j)**, for `release-g0` and `ng-pre`: the reviewed packet is the sha256 of `HEAD:$R7/verify/SHA256SUMS` of the
  checker's own clone; production requires `--wrapper-packet` equal to it (the pin table's `P_VERIFY`). 4.6, the gate verdict and
  the confirm must each carry exactly one such header token with that digest; otherwise `failed=wrapper` (pre-r12 wrappers record
  none). An INFO line carries the full values, since ACCEPT lines are cut to 200 characters.
* **Operator documents.** `ws-accept --wrapper-packet "$P_VERIFY"`; header checks in `ws-4.6`, `ws-gate-g0` (G0 and confirm) and
  `ws-gate-ngpre`.
* **Tests.** Suite cases w1 (authority,pin,wrapper), w1c (authority,wrapper), w2–w5, i17, s1, x1–x11; authority rehearsal W1
  (failed=pin,wrapper), W1c (failed=wrapper), W1p, W2, W2p, W2b; r12q T64–T69 (header format); r8p runs the real wrapper-to-checker
  chain from a stand-in owner clone with `--wrapper-packet`.

## Independent review (round 1 00171511) and round 2 dispositions

Full text: [INDEPENDENT-REVIEW-R12.md](INDEPENDENT-REVIEW-R12.md). Verdict: OK WITH CHANGES; no CRIT or HIGH; case 3 MET for every
supported path; Astra's EOF and TERM reproduced with the real promotion: MET; part (j) MET within its self-attested residual.

| Finding | Disposition (round 2, tested `fb424862`) |
|---|---|
| F-01 MED: arm's group can open the lease, so a respawning arm holder can deny root's `apply`/`backout`/`invalidate` and stall a release | fixed by the reviewer's option (i): every kill line (the access-change refusal and `RELEASING`) now also prints the durable remedy, `chmod 0600` the lease as root first, then kill; the next hold restores root:arm 0640. `lease-squatter` adds two staggered respawning arm loops: refused with the remedy printed, then after the remedy `invalidate` PASS and the next hold restores 0640. Also recorded as a residual in OWNER-PROCEDURE ("what the lease does not cover") |
| F-02 LOW: part (j)'s header regex is not bound to the mode/transport header that whdr judged | not changed (LOW): needs an edited or concatenated transcript, which the design declares self-attested |
| F-03 LOW: TERM and kill -9 with the promotion paused after its final check are argued, not rehearsed | not changed (LOW); `promote-after-check-eof` rehearses EOF at that point |
| F-04 INFO: paused promotions use `--no-live` (host gate and live-service check not executed) | recorded |
| F-05 INFO: W1c-family inputs are sed-stamped r11 transcripts; only r8p runs the real chain | recorded |
| F-06, F-07 INFO: `put_rec` failure at release; a signal between the active record and `HSTATE=active` | recorded; the lease backstop keeps both safe |
| F-08 INFO: 17822b29's `release.mjs` predates `--access-hold`, so successor P4 STOPs (D4) | as designed; D4 below |
| F-09 INFO: the r9–r11 suites are superseded | recorded under Verification |

The reviewer's (d) items: the worktree and packet digests were checked at `fb424862` (above); the official runs are in the
Verification table.

## Residuals (not closed by r12)

* Only the steps that take the lease are protected: commands typed by hand outside P2–P5, `promote --access-hold` and `use`; a
  promote without `--access-hold`; by-hand access changes.
* P3's build runs under the lease in its own tmux session; that path is not exercised by the harness.
* The successor P4 STOP against 17822b29's own `release.mjs` is by reading (`successor/r1-p4-gate-promote.sh`, the `ACCESS HOLD
  ENFORCED` check), not rehearsed.
* The release-17822b29 rehearsal (REL) was not re-run in r12.
* F-02, F-03 (LOW) above. The gates accept Melbourne 24–29 Nov only; the window was not re-dated (r11 F3, unchanged).

## Decisions only Stu can make

* **D1, D2.** Unchanged from the r11 README (merge with a merge commit and the review tag; the four time limits).
* **D4 (new; replaces r11's D3).** The candidate 17822b29's `release.mjs` predates `--access-hold`, so the successor P4 STOPs at the
  `ACCESS HOLD ENFORCED` check by design. Option A (implemented): release a candidate that contains the r12 `release.mjs`, after D1.
  Option B (not implemented, not recommended): a script-level lease only, leaving the link switch unchecked.
* Unchanged: Phase 4 approval, qualifying an independent off-host endpoint, re-dating the window before any real use. R6 remains NO-GO.
