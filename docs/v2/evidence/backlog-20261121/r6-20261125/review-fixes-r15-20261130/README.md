# R6 r15: Astra's r14 findings on draft PR 5 (30 November 2026)

**Status: PROPOSED; verification below. Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
unmerged.** Astra's verdict at `0708ba28` was FINDINGS: OPEN 1 stays OPEN on two MED items. She closed the r13 restart and
script-selection findings and confirmed the stale-archive defect fixed. This round fixes the two MED items in the repository.
**OPEN 1 stays OPEN pending Astra's re-review.** Production release and production reboot remain **NO-GO**. D1, D2 and D4, Phase 4
approval, endpoint qualification and re-dating remain Stu's.

## Result

| Astra finding (r14) | r15 status | What changed |
|---|---|---|
| 1. MED: §0 can print `SUCC VERIFIED` after a failed check. The digest and entry-count tests compared only the text of `$(sha256sum … \| cut -c1-64)` and `$(ls -A … \| wc -l)`, so a producer that printed the expected text and exited nonzero took the success path | fixed; OPEN 1 pending re-review | Each compared value is captured by an assignment that is itself a link of the `if` chain, with no pipeline, so the chain checks the producer's own status before the value is compared: `SM=$(sha256sum < "$SU/x/$SD/SHA256SUMS") && [ "${SM:0:64}" = <pin> ]` and `SN=$(find "$SU/x/$SD" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN" = xxxxx ]`. `SM` and `SN` are unset on entry with `SUCC` and `SU`. The harness covers an expected value with a nonzero exit (v6, v7) and reproduces the r14 defect under the same conditions (c2, c3) |
| 2. MED: the harness could delete another run's verified staging directory (before/after `/tmp` snapshot, then remove every new match), and the fixed contrast tar had a check-then-create race | fixed in the r15 copy; r14 record corrected | The r15 harness removes only the directories that its own block runs reported on a `HARNESS-SU` line after each block copy. Each must match `/tmp/afldb-r1-succ.XXXXXX`, be a directory and not a link. It never lists `/tmp` to decide what to delete. It reserves `/tmp/afldb-r1-succ.tar` with an exclusive create (`set -C`, which opens with `O_EXCL`) before any scenario, STOPs having written nothing if that fails, and removes the tar only if it created it. Cleanup also runs on an early exit (`trap … EXIT`). The r14 README now says its `residue 0` holds for that run only |

**Pins.** None changes. `SREV` = OWNER-PROCEDURE `REV` stays `b83a71307e53f82ba92d1d113ea10cfb1c84df9d`, whose successor bytes are
r14's; the successor manifest stays `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383`; `P_ACCEPT`, `P_VERIFY`,
`P_PHASE4`, `P_BUNDLE`, `P_BACKUP` and `P_OWNERCHECKS` are unchanged. Only the RUNBOOK §0 block text changes, so there is no pin
commit this round: the harness reads the block from the tested revision itself.

## Files changed

* `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`: the r15 correction note and the §0 successor block with its prose (the
  r14 form is listed as superseded).
* `review-fixes-r15-20261130/`: this README, `succ/succ-block-test.sh` (new), `evidence/`.
* `review-fixes-r14-20261130/README.md` (record correction, finding 2) and `CHANGELOG.md`.

## The §0 block harness (`succ/succ-block-test.sh`, Git Bash, workstation)

Usage: `bash succ-block-test.sh <pin-rev> <r14-rev> <r13-rev> <RID>`. It reads the three blocks from the RUNBOOK committed at each
revision (the single `^SREV=` line up to the closing fence), and STOPs if the pin block equals the r14 block. Each scenario runs in
a fresh `bash --noprofile --norc` fed on stdin. A **shim** is a set of shell functions defined before the block: the printed block
text stays byte-for-byte as committed, and one command's behaviour changes.

| Scenario | Change | Expected |
|---|---|---|
| v1 valid revision | none | four `OK`, `SUCC VERIFIED`, rc 0, `SUCC` set |
| v2 missing revision | `SREV` = 40 zeros | `SUCC STOP`, rc 1, `SUCC` unset, no `OK` |
| v3 failed archive, earlier tar present | clone path does not exist; a valid tar at the r13 fixed path and an earlier verified extraction exist | `SUCC STOP`, rc 1, `SUCC` unset |
| v4 same shell | v1 then v3 | `SUCC STOP` last, rc 1, `SUCC` unset |
| v5 wrong manifest pin | expected digest = 64 zeros | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v6 digest prints the true value, exits 1 | shim: `sha256sum` without arguments runs the real one, then returns 1 (`-c` calls unchanged) | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v7 enumeration prints the true value, exits 1 | shim: `find` and `ls` run the real ones, then return 1 | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v8 extra entry | shim: `tar` succeeds, then a sixth file appears in the successor directory | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| c1 r13 contrast | the r13 block (RUNBOOK at `8755136d`) under v3's failure, its earlier tar from its own `SREV` | reproduces r13 MED 3: `SUCC VERIFIED`, rc 0 |
| c2 r14 contrast, digest | the r14 block (RUNBOOK at `ea881863`) under v6's shim | reproduces r14 MED 1: `SUCC VERIFIED`, rc 0 |
| c3 r14 contrast, enumeration | the r14 block under v7's shim | reproduces r14 MED 1: `SUCC VERIFIED`, rc 0 |
| d1 another shell's staging survives | after v1, a separate process makes a directory with the block's own `mktemp` template and a marker file; no block run reports it | present and intact after cleanup (the r14 harness's snapshot cleanup would have deleted it); the harness then removes it by its recorded path |

PASS needs all 12 as expected, every reported directory removed, none failing the ownership checks, and the reserved tar removed.

## Verification

**Revisions.** Tested revision (every harness byte and the RUNBOOK block): `4274d717578d7e0d58ff9dde7500698a42b54ea5` (round 2).
Round 1, `63cdcaac42b835f92786175ff60117cb64eedcf2`, had the same RUNBOOK block (sha256 `4f9f0f0e…`) and no d1 scenario; round 2
added d1 to the harness only. The evidence commit follows the tested revision. There is no pin commit (no pin changed).

Authorised by Stu on 30 Nov 2026 (local commit and harness run, push to the branch, PR 5 body). The harness verdict is what the
harness concluded; the caller exit is what the invoking command returned.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| `succ/succ-block-test.sh 4274d717 ea881863 8755136d r15sb-4274` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `4274d717` (block sha256 `4f9f0f0eec9f7046a9c0cc4f95de9901ff320d9f5f8ad545dc5c1cc5b5d5b8ed`, 4 lines) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`. v1 VERIFIED rc 0; v2, v3 STOP rc 1 with no `OK`; v4 VERIFIED then STOP, rc 1 unset; v5, v6, v7, v8 four `OK` then STOP rc 1 unset; **c1 (r13 block, failed archive), c2 (r14 block, digest exits 1 after the true text) and c3 (r14 block, enumeration exits 1 after the true text): `SUCC VERIFIED` rc 0, the defects reproduced**; 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; **d1 the mid-run stand-in `/tmp/afldb-r1-succ.bpVUu3` present and intact after cleanup**, then removed by its recorded path | 0 | `evidence/succ/r15sb-4274-*` |
| Round 1: the same command at `63cdcaac`, RID `r15sb-63cd` | `63cdcaac` (same block sha256) | `PASS scenarios=11 pass=11 fail=0` (no d1); 13 reported, 13 removed, 0 left | 0 | `evidence/succ/r15sb-63cd-*` |

**Not re-run, and why.** `git diff --name-only 0708ba28 4274d717` touches only `CHANGELOG.md`, the RUNBOOK, the r14 README and
`review-fixes-r15-20261130/`. The printed-commands harness reads OWNER-PROCEDURE's fenced blocks (unchanged; `REV` unchanged). The
Phase 4 harness sends the successor scripts and `deploy/release.mjs` (unchanged). The checker suite, authority rehearsal, vitest,
r7v, r8p and r12q inputs are unchanged, and the dated window has ended in any case (Melbourne 29 Nov).

## Residuals

* r14's residuals stand (D4 shown by reading the code, part (j) self-attested, F-03 and the P3 tmux path, no re-dating).
* An operator who still runs the superseded r13 block in another shell during the harness writes the fixed tar unconditionally; the
  r13 form is superseded and the current block never touches that path.
* No independent pre-review of r15. Astra's re-review is the review.
