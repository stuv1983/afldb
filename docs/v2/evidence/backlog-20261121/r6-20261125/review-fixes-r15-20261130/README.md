# R6 r15: Astra's r14 findings on draft PR 5 (30 November 2026)

**Status: PROPOSED; verification below. Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
unmerged.** Astra's verdict at `0708ba28` was FINDINGS: OPEN 1 stays OPEN on two MED items. She closed the r13 restart and
script-selection findings and confirmed the stale-archive defect fixed. This round fixes the two MED items in the repository.
Astra's re-review at `8fe09e29` closed MED 1 and the original MED 2 defect, and raised one MED and two LOW in the harness
(identity after reservation; the removed count; the tar verdict); round 4 (`8e367156`) addresses them.
**OPEN 1 stays OPEN pending Astra's re-review.** Production release and production reboot remain **NO-GO**. D1, D2 and D4, Phase 4
approval, endpoint qualification and re-dating remain Stu's.

## Result

| Astra finding (r14) | r15 status | What changed |
|---|---|---|
| 1. MED: §0 can print `SUCC VERIFIED` after a failed check. The digest and entry-count tests compared only the text of `$(sha256sum … \| cut -c1-64)` and `$(ls -A … \| wc -l)`, so a producer that printed the expected text and exited nonzero took the success path | fixed; OPEN 1 pending re-review | Each compared value is captured by an assignment that is itself a link of the `if` chain, with no pipeline, so the chain checks the producer's own status before the value is compared: `SM=$(sha256sum < "$SU/x/$SD/SHA256SUMS") && [ "${SM:0:64}" = <pin> ]` and `SN=$(find "$SU/x/$SD" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN" = xxxxx ]`. `SM` and `SN` are unset on entry with `SUCC` and `SU`. The harness covers an expected value with a nonzero exit (v6, v7) and reproduces the r14 defect under the same conditions (c2, c3) |
| 2. MED: the harness could delete another run's verified staging directory (before/after `/tmp` snapshot, then remove every new match), and the fixed contrast tar had a check-then-create race | fixed in the r15 copy; r14 record corrected | The r15 harness removes only the directories that its own block runs reported on a `HARNESS-SU` line after each block copy. Each must match `/tmp/afldb-r1-succ.XXXXXX`, be a directory and not a link. It never lists `/tmp` to decide what to delete. Before any scenario, and before it writes anything, it reserves `/tmp/afldb-r1-succ.tar`: it refuses any existing path or link, creates with `set -C` (`O_CREAT\|O_EXCL` for an absent path) and claims the file only if it is then a regular, non-link, empty file. Round 3 added the first and last steps after a re-review LOW: noclobber opens an existing FIFO, device or link to one without `O_EXCL`, so `set -C` alone could claim and later remove such a path. Exclusive creation protects only that first open (round 4, Astra's MED at `8fe09e29`): the file is then closed, and each later write and removal resolves the name again. The harness therefore records the device and inode of the tar when it creates it, of each reported directory when its block run returns, and of the d1 stand-in when it is made, and re-checks type, non-link and identity immediately before each archive write and each removal (and after each write). A mismatch means no write and no removal. This **narrows the window and does not close it**: a process allowed to replace the entry (the same user, or root) that does so between that re-check and the action can still have its replacement written or removed. The harness guards against accidental reuse of a name, not a hostile same-user process. If the reservation fails it STOPs having written nothing (its STOP line goes to stdout only), and it removes the tar only if it reserved it. The evidence file `<RID>-run.txt` is created the same way, so a reused RID is refused rather than truncated. Cleanup also runs on an early exit (`trap … EXIT`). The r14 README now says its `residue 0` holds for that run only |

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
| d1 another shell's staging survives | after v1, a separate process makes a directory with the block's own `mktemp` template and a marker file; no block run reports it | present and intact after cleanup; the harness then removes it once, by its recorded path, which is recorded before the marker is written (round 3) |

By its own rule (every new `/tmp/afldb-r1-succ.??????` name since its start snapshot), the r14 harness's cleanup would also have
selected the d1 stand-in. That is read from the r14 code, not shown by a contrast run: running it would delete directories.

PASS needs all 12 as expected; every reported directory removed by a successful `rm` on the identity-checked directory (removed =
reported, none missing, left or failing the ownership or identity checks); the reserved tar removed by a successful `rm` on the
identity-checked file; and the d1 stand-in intact after cleanup, then removed the same way with its recorded path cleared. Before
round 4, a reported directory already absent at cleanup counted as reported only, the removed count ignored `rm`'s status, and the
tar verdict was a later existence test that a second invocation reserving the freed name could falsify (Astra's two LOW at
`8fe09e29`); round 4 takes each verdict from `rm`'s own status.

## Verification

**Revisions.** Tested revision (every harness byte and the RUNBOOK block): `8e3671562557ca83886b19e9da50bbcbbfe6b21a` (round 4,
harness sha256 `a6ff4900d78552f5cb41365b5c44407c6faf5651283b220e19bde370265828dd`; evidence commit `596dd3b6`). Round 4 changed
the harness only, after Astra's re-review at `8fe09e29` (one MED: identity after reservation; two LOW: the removed count and the
tar verdict). The record wording (this README, the RUNBOOK r15 note, `CHANGELOG.md`) follows in the record commit. Astra also
noted that the range `4274d717..3d18b610` is not harness-only: it includes `cdef97c8` (CHANGELOG, README and four evidence files);
`cdef97c8..3d18b610` is the harness-only range. Round 3 was `3d18b61050e169c7565abe1f90b2e4dfb5762ff4` (harness sha256
`d6775800bcdb2e4af9267d9446e37e4c4821f175795672e5c017c48ebf9afc37`). Round 3 changed the harness only, after a
re-review at `cdef97c8` (one LOW, the reservation; INFO: the "written nothing" claim, a repeated stand-in removal, a stand-in leak
if its marker write failed). Round 2, `4274d717578d7e0d58ff9dde7500698a42b54ea5`, added d1. Round 1,
`63cdcaac42b835f92786175ff60117cb64eedcf2`, had no d1. All three rounds have the same RUNBOOK block (sha256 `4f9f0f0e…`). Each
evidence commit follows its tested revision (round 3: `b91d68c7`). There is no pin commit (no pin changed).

Authorised by Stu on 30 Nov 2026 (local commit and harness run, push to the branch, PR 5 body; rounds 3 and 4 likewise). The harness
verdict is what the harness concluded; the caller exit is what the invoking command returned.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| Round 4: `succ/succ-block-test.sh 8e367156 ea881863 8755136d r15sb-8e36` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `8e367156` (same block sha256 `4f9f0f0e…`, 4 lines; harness `a6ff4900…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 3 (c1, c2 and c3 reproduce their defects); tar identity recorded at creation and unchanged through both archive writes; 13 reported directories, 13 removed by a successful `rm` on the identity-checked directory, 0 missing, 0 left, 0 failing the checks; tar removed by a successful `rm` on the identity-checked file; d1 stand-in `/tmp/afldb-r1-succ.75iKBK` present with unchanged identity after cleanup, then removed (`rm` succeeded), recorded path cleared | 0 | `evidence/succ/r15sb-8e36-run.txt`, `-caller.txt` |
| Round 4 negative checks (`evidence/succ/r15sb-8e36-negative.txt`) | `8e367156` | **n1** reused RID `r15sb-8e36`: STOP, evidence sha256 `3675da7b…` unchanged, no tar left. **n2** regular file already at the tar path: STOP, content untouched, no evidence file. **n3** FIFO already there: STOP at once, FIFO untouched, no evidence file. **n4 (new, the MED)**: a separate watcher replaced the tar with a new file of the same name after v3's archive write; the harness detected the identity change before c1's write and STOPped: the replacement was neither written nor removed (content `intruder` intact), and no staging directory was left (`evidence/succ/r15sb-n4-run.txt`). n4 shows the re-check catching a replacement made before it; it cannot show the residual window between a re-check and the action | 2 each (expected) | `evidence/succ/r15sb-8e36-negative.txt`, `r15sb-n4-run.txt` |
| Round 3: `succ/succ-block-test.sh 3d18b610 ea881863 8755136d r15sb-3d18` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `3d18b610` (same block sha256, 4 lines; harness `d6775800…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 2 (c1, c2 and c3 reproduce their defects); 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; d1 stand-in `/tmp/afldb-r1-succ.YXHuSn` present after cleanup, then removed by its recorded path, recorded path cleared | 0 | `evidence/succ/r15sb-3d18-run.txt`, `-caller.txt` |
| Round 3 negative checks, the same command (`evidence/succ/r15sb-3d18-negative.txt`) | `3d18b610` | **n1** reused RID `r15sb-3d18`: STOP, the evidence file's sha256 `48adfb9b…` unchanged, no tar left. **n2** a regular file already at `/tmp/afldb-r1-succ.tar`: STOP, its content untouched, no evidence file. **n3** a FIFO already there: STOP at once (no hang), FIFO untouched, no evidence file | 2 each (expected) | `evidence/succ/r15sb-3d18-negative.txt` |
| Round 2: `succ/succ-block-test.sh 4274d717 ea881863 8755136d r15sb-4274` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `4274d717` (block sha256 `4f9f0f0eec9f7046a9c0cc4f95de9901ff320d9f5f8ad545dc5c1cc5b5d5b8ed`, 4 lines) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`. v1 VERIFIED rc 0; v2, v3 STOP rc 1 with no `OK`; v4 VERIFIED then STOP, rc 1 unset; v5, v6, v7, v8 four `OK` then STOP rc 1 unset; **c1 (r13 block, failed archive), c2 (r14 block, digest exits 1 after the true text) and c3 (r14 block, enumeration exits 1 after the true text): `SUCC VERIFIED` rc 0, the defects reproduced**; 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; **d1 the mid-run stand-in `/tmp/afldb-r1-succ.bpVUu3` present and intact after cleanup**, then removed by its recorded path | 0 | `evidence/succ/r15sb-4274-*` |
| Round 1: the same command at `63cdcaac`, RID `r15sb-63cd` | `63cdcaac` (same block sha256) | `PASS scenarios=11 pass=11 fail=0` (no d1); 13 reported, 13 removed, 0 left | 0 | `evidence/succ/r15sb-63cd-*` |

**Not re-run, and why.** Round 4 changes only the harness and record wording (`git diff --name-only 8fe09e29 8e367156` is the
harness alone). `git diff --name-only 0708ba28 3d18b610` touches only `CHANGELOG.md`, the RUNBOOK, the r14 README and
`review-fixes-r15-20261130/`. The printed-commands harness reads OWNER-PROCEDURE's fenced blocks (unchanged; `REV` unchanged). The
Phase 4 harness sends the successor scripts and `deploy/release.mjs` (unchanged). The checker suite, authority rehearsal, vitest,
r7v, r8p and r12q inputs are unchanged, and the dated window has ended in any case (Melbourne 29 Nov).

## Residuals

* r14's residuals stand (D4 shown by reading the code, part (j) self-attested, F-03 and the P3 tmux path, no re-dating).
* An operator who still runs the superseded r13 block in another shell during the harness writes the fixed tar unconditionally; the
  r13 form is superseded and the current block never touches that path.
* An interactive re-review at `cdef97c8` (not Astra's) found OPEN 1's two MED items closed, one LOW and three INFO in the
  harness; round 3 fixes those. Astra's re-review at `8fe09e29` closed MED 1, the original MED 2 sweep defect and the round 3
  FIFO LOW, and raised one MED and two LOW in the harness; round 4 addresses those and awaits her re-review.
* A non-regular object created at the tar path in the instant between the harness's existence check and its create is opened, not
  claimed: the harness STOPs and leaves it (a FIFO made in that instant would block the open).
* Round 4 (Astra's MED at `8fe09e29`): after each identity re-check the harness writes or removes by name. A process allowed to
  replace the entry (the same user, or root) that does so in that instant can still have its replacement written or removed. Bash
  cannot remove a file through an open descriptor, so the window is narrowed, not closed.
