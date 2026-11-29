# R6 r14: Astra's r13 findings on draft PR 5 (30 November 2026)

**Status: PROPOSED, tested and pinned (below). Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
unmerged.** Astra's verdict at `8755136d` was FINDINGS: OPEN 1 stays OPEN on three MED items. OPEN 2 is CLOSED (release-G0 and
NG-PRE). This round fixes the three MED items in the repository. **OPEN 1 stays OPEN pending Astra's re-review.** Production release
and production reboot remain **NO-GO**. D1, D2 and D4, Phase 4 approval, endpoint qualification and re-dating remain Stu's.

## Result

| Astra finding (r13) | r14 status | What changed |
|---|---|---|
| 1. MED: the 11:35 cutoff row (RUNBOOK §2) still directs a bare `sudo systemctl restart afldb`, which an owner could run after the hold has ended | fixed; OPEN 1 pending re-review | The row now names OWNER-PROCEDURE §A `adm-use-restart` with the active `HOLD_ID` (`afldb-phase4.sh use --hold-id "$HOLD_ID" -- /usr/bin/systemctl restart afldb`). It also says what `PHASE4 USE REFUSED` means (do not restart under this GO: §6 or a new hold). §4.2's bare restart is kept as the rollback form only. `release.mjs`, the host gate and the §4 P4 row were already correct and are unchanged |
| 2. MED: the successor P2–P5 `# Run` comments use the bare filename, which from `$ST/$R/scripts` selects the historical script (the historical P4 ignores `HOLD_ID` and promotes without `--access-hold`) | fixed; OPEN 1 pending re-review | Each `# Run` comment now prints the §4 row's command, `tr -d '\r' < "$SUCC/<script>" | …`, and states that the bare filename in `scripts/` is the historical script. P4's comment adds that the historical P4 reads only its first argument. These are comment lines above the lease block, so the lease block stays byte-identical across the four scripts. The successor manifest, its pin and `REV`/`SREV` change in the r14 pin commit |
| 3. MED: §0's successor staging can print `SUCC VERIFIED` after the archive fails (unchecked separate lines; a stale `/tmp/afldb-r1-succ.tar` from an earlier run is extracted), and `SUCC STOP` returns 0 | fixed; OPEN 1 pending re-review | §0 is one `if … then … else … fi` chain. It first unsets `SUCC` and `SU`, then runs `mktemp -d`, archives to `$SU/succ.tar`, extracts to `$SU/x`, and checks `sha256sum -c --strict`, the manifest pin and exactly five entries. Only then does it set `SUCC` and print `SUCC VERIFIED`. Otherwise it unsets `SUCC`, prints `SUCC STOP` and runs `false` (status 1, the shell stays open). The fixed `/tmp` tar path is gone |
| Record detail: r13 README said `accept-counterexample-release-g0` checks only owner-checks/reverify | corrected in the r13 README | It asserts exit 1, NO-GO and the presence of `owner-checks`, `reverify` and `version`. `wrapper` is observed but not asserted |
| CHANGELOG r13 omitted the literal `P_ACCEPT` | corrected | `9e57adfef973b4dc7eca8fa8e2c8f995e23b215f4fa0843eca4e01a9e28eebc5` |

**Revisions.** Tested revision (every executable and harness byte): `b83a71307e53f82ba92d1d113ea10cfb1c84df9d` (round 1, the only
round). Pin commit (text only on top of it: RUNBOOK `SREV` and the successor manifest pin, OWNER-PROCEDURE `REV`):
`ea8818638c38a583d5923962532828254b71efaf`. The evidence commit follows it.

**Pin table:**

| Pin | r14 value | r13 value |
|---|---|---|
| `REV` (OWNER-PROCEDURE §0, `ws-vars`) = RUNBOOK `SREV` | `b83a71307e53f82ba92d1d113ea10cfb1c84df9d` | `8196566cf2613525601c9080cec570d8293cc10e` (superseded) |
| successor manifest (`review-fixes-r12-20261129/successor/SHA256SUMS`) | `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383` | `5ecc952e…` (superseded) |
| `P_ACCEPT`, `P_VERIFY`, `P_PHASE4`, `P_BUNDLE`, `P_BACKUP`, `P_OWNERCHECKS` | unchanged: `9e57adfe…`, `60650b37…`, `d08e6ab0…`, `059f2ad4…`, `e3a68821…`, `70d05b10…` | the same |

Successor members: `r1-p2-ff.sh` `a54fbd95…`, `r1-p3-build.sh` `4afa90cc…`, `r1-p4-gate-promote.sh` `1f07eb8f…`, `r1-p5-accept.sh`
`1b713f53…`. `git diff -U0` of the four scripts against `8755136d` has only `#` comment lines; each has no CR byte and passes `bash -n`.

## Files changed

* `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`: the r14 correction note, the §2 11:35 row, the §0 successor block, and
  the r12 manifest pin marked superseded (pin commit: `SREV` and the manifest pin filled in).
* `review-fixes-r12-20261129/successor/r1-p2-ff.sh`, `r1-p3-build.sh`, `r1-p4-gate-promote.sh`, `r1-p5-accept.sh`: the `# Run`
  comments only; `SHA256SUMS` regenerated.
* `review-fixes-r8-20261128/OWNER-PROCEDURE.md` (pin commit): the r14 amendment note, `REV` in `ws-vars` and the pin table, the r13
  revision listed as superseded.
* `review-fixes-r10-20261128/phase4/p4-run.sh`: evidence directory r14 (not in `P_PHASE4`'s manifest).
* `review-fixes-r14-20261130/`: this README, `succ/succ-block-test.sh` (new), `printed/` (r14 copy of the r13 printed-commands
  harness: `pc-run.sh` adds the r13 tested revision and pin commit to the static scan's superseded list and uses an r14 lock;
  `pc-host.sh` and `pc-blocks.pl` are byte-identical to r13's), `evidence/`.
* `review-fixes-r13-20261129/README.md` (record correction) and `CHANGELOG.md`.

## The §0 block harness (`succ/succ-block-test.sh`, Git Bash, workstation)

The harness reads the block from the RUNBOOK **committed at the pin revision**: the single `^SREV=` line up to the closing fence. It
refuses if a `<R14-…>` placeholder is left. It runs each scenario in a fresh `bash --noprofile --norc` fed on stdin, then a probe line
reports `$?` and whether `SUCC` is set:

| Scenario | Mutation | Expected |
|---|---|---|
| v1 valid revision | none | four `OK`, `SUCC VERIFIED`, rc 0, `SUCC` set |
| v2 missing revision | `SREV` = 40 zeros | `SUCC STOP`, rc 1, `SUCC` unset, no `OK` |
| v3 failed archive, earlier tar present | clone path does not exist; a valid tar at the r13 fixed path and an earlier verified extraction exist | `SUCC STOP`, rc 1, `SUCC` unset |
| v4 same shell | v1 then v3 | `SUCC STOP` last, rc 1, `SUCC` unset |
| v5 wrong manifest pin | expected digest = 64 zeros | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| c1 r13 contrast | the r13 block (RUNBOOK at `8755136d`) under v3's failure, its earlier tar from its own `SREV` | reproduces the defect: `SUCC VERIFIED`, rc 0 |

It STOPs if `/tmp/afldb-r1-succ.tar` exists before the run, and never overwrites or deletes that file. It removes only the
`/tmp/afldb-r1-succ.*` directories it created.

## Verification

Authorised by Stu on 30 Nov 2026 (same scope as r13). The harness verdict is what the harness concluded; the caller exit is what
the invoking command returned.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| §0 block harness `succ/succ-block-test.sh ea881863 8755136d r14sb-ea88` (Git Bash, workstation, clone `/d/dev/afldb`) | pin `ea881863` (block from the committed RUNBOOK; archives `SREV` = `b83a7130`) | `SUCC BLOCK TESTS RESULT PASS scenarios=6 pass=6 fail=0`: v1 VERIFIED rc 0 with four `OK`; v2 missing revision STOP rc 1 unset; v3 failed archive (`fatal: cannot change to 'D:/dev/afldb-no-such-clone-r14'`) with an earlier tar and an earlier verified extraction present: STOP rc 1 unset; v4 same shell VERIFIED then STOP, rc 1 unset; v5 wrong pin: four `OK`, STOP rc 1 unset; **c1 the r13 block under v3's failure: `SUCC VERIFIED` rc 0, the defect reproduced**; residue 0 | 0 | `evidence/succ/r14sb-ea88-*` |
| Printed-commands harness `printed/pc-run.sh --doc-rev ea881863` (DEV, fresh HOME and clone) | pin `ea881863` (`REV` in `ws-vars` = `b83a7130`) | `PRINTED COMMANDS RESULT PASS`: c1–c4b, c5a, c5c PASS; c5b and c7 INFO, as in r13; c6 static scan 20 blocks, 0 hits; 7 superseded mentions, all prose history; residue 1/1; secret scan 0 | 0 | `evidence/printed/r14pcea88-*` |
| Phase 4 DEV harness `p4-run.sh tea881863` (real `deploy/release.mjs`; sends the four successor scripts, new hashes in `[TRANSPORT]`) | `ea881863` (`[TREE] … clean`; harness and sent bytes = the tested revision's) | `R12 PHASE4 HARNESS RESULT PASS (49 of 49 scenarios; residue 0 containers, 0 images, 0 workspaces)`; 826 `[CHECK] ok`, 0 FAIL (as r13); `lease-preamble`: the lease block is byte-identical in P2–P5 (sha256 `d954320b…`, 40 lines); secret scan 0 | 0 | `evidence/phase4/tea881863-*` |

**Not re-run, and why.** The checker suite, the authority rehearsal and vitest have byte-identical inputs: `git diff --name-only
8755136d b83a7130` touches neither `accept/`, `deploy/release.mjs` nor `tests/`. r7v, r8p and r12q also have byte-identical inputs,
and the dated window has ended in any case (Melbourne 29 Nov).

## Residuals

* r13's residuals stand: the successor P4's STOP against 17822b29's own `release.mjs` is shown by reading the code, not by a
  rehearsal (D4). Part (j) is still self-attested. F-03 and the P3 tmux path are unchanged. The window was not re-dated, so no r7v or
  r8p re-run is possible.
* No independent pre-review of r14. Astra's re-review is the review.
* *(r15 record correction, Astra r14 MED 2.)* This harness's cleanup removes every `/tmp/afldb-r1-succ.*` directory that appeared
  during the run, so it could delete another shell's staging directory, and its fixed-tar check is check-then-create. The
  `residue 0` above holds for that run only. r15's copy removes only what its own runs reported and reserves the tar exclusively
  ([r15 README](../review-fixes-r15-20261130/README.md)).
