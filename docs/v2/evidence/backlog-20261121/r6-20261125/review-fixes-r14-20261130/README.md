# R6 r14: Astra's r13 findings on draft PR 5 (30 November 2026)

**Status: PREPARED, NOT YET TESTED OR PINNED. Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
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

## Files changed

* `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`: the r14 correction note, the §2 11:35 row, the §0 successor block (with
  `SREV=<R14-TESTED-REV>` and `<R14-SUCC-MANIFEST-SHA256>` placeholders for the pin commit; until they are filled the block is a
  shell syntax error and fails closed), and the r12 manifest pin marked superseded.
* `review-fixes-r12-20261129/successor/r1-p2-ff.sh`, `r1-p3-build.sh`, `r1-p4-gate-promote.sh`, `r1-p5-accept.sh`: the `# Run` comments only.
* `review-fixes-r12-20261129/successor/SHA256SUMS`: **PENDING**, to be regenerated from the four files.
* `review-fixes-r14-20261130/succ/succ-block-test.sh` (new) and this README.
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

**PENDING: none of this has run.** Command execution was not authorised in this session (CLAUDE.md §9).

| Run | Needed for | Status |
|---|---|---|
| Regenerate `successor/SHA256SUMS`; `sha256sum -c --strict`; `bash -n` on the four scripts; no CR bytes | finding 2, new pin | pending |
| Tested-revision commit; pin commit filling `SREV`, the manifest pin and `REV` (OWNER-PROCEDURE §0 and `ws-vars`) | all | pending |
| `succ/succ-block-test.sh <pin-rev> 8755136d <RID>` | finding 3 (Astra's three cases, plus same-shell, wrong pin and the contrast) | pending |
| Printed-commands harness `pc-run.sh --doc-rev <pin-rev>` (DEV) | `REV` change in `ws-vars` | pending |
| Phase 4 DEV harness (sends the four successor scripts; `lease-preamble` checks the lease block) | finding 2 (comment-only change) | pending; recommended, because the bytes it sends change |

## Residuals

* r13's residuals stand: the successor P4's STOP against 17822b29's own `release.mjs` is shown by reading the code, not by a
  rehearsal (D4). Part (j) is still self-attested. F-03 and the P3 tmux path are unchanged. The window was not re-dated, so no r7v or
  r8p re-run is possible.
* No independent pre-review of r14. Astra's re-review is the review.
