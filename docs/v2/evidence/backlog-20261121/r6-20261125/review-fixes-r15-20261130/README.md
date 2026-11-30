# R6 r15: Astra's r14 findings on draft PR 5 (30 November 2026)

**Status: PROPOSED; verification below. Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
unmerged.** Astra's verdict at `0708ba28` was FINDINGS: OPEN 1 stays OPEN on two MED items. She closed the r13 restart and
script-selection findings and confirmed the stale-archive defect fixed. This round fixes the two MED items in the repository.
Astra's re-review at `8fe09e29` closed MED 1 and the original MED 2 defect, and raised one MED and two LOW in the harness
(identity after reservation; the removed count; the tar verdict); round 4 (`8e367156`) addresses them. Astra's re-review at
`148e79b8` closed both round 4 LOW items and raised one MED and two LOW: the first identity sample was read after the creating
step had finished, so it did not establish ownership; the wording overstated the guarantee; the evidence file was reopened by
name. Round 5 (`ee5a9daa`) addresses them.
**OPEN 1 stays OPEN pending Astra's re-review.** Production release and production reboot remain **NO-GO**. D1, D2 and D4, Phase 4
approval, endpoint qualification and re-dating remain Stu's.

## Result

| Astra finding (r14) | r15 status | What changed |
|---|---|---|
| 1. MED: §0 can print `SUCC VERIFIED` after a failed check. The digest and entry-count tests compared only the text of `$(sha256sum … \| cut -c1-64)` and `$(ls -A … \| wc -l)`, so a producer that printed the expected text and exited nonzero took the success path | fixed; OPEN 1 pending re-review | Each compared value is captured by an assignment that is itself a link of the `if` chain, with no pipeline, so the chain checks the producer's own status before the value is compared: `SM=$(sha256sum < "$SU/x/$SD/SHA256SUMS") && [ "${SM:0:64}" = <pin> ]` and `SN=$(find "$SU/x/$SD" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN" = xxxxx ]`. `SM` and `SN` are unset on entry with `SUCC` and `SU`. The harness covers an expected value with a nonzero exit (v6, v7) and reproduces the r14 defect under the same conditions (c2, c3) |
| 2. MED: the harness could delete another run's verified staging directory (before/after `/tmp` snapshot, then remove every new match), and the fixed contrast tar had a check-then-create race | fixed in the r15 copy; r14 record corrected | The r15 harness may remove only objects it can show this invocation created, each by an identity read at creation. It never lists `/tmp` to decide what to delete. **Staging directories (round 5):** every block run starts with a *recorder*, a `mktemp()` function that runs the real `mktemp` with the same arguments, returns its output and status unchanged, and reports `HARNESS-MK <path> <device:inode>` as soon as the real `mktemp` returns, before the block runs its next command. Only recorded directories are removed, and only while the path is still a `/tmp/afldb-r1-succ.XXXXXX` directory, not a link, with the recorded identity; each `HARNESS-SU` report must name a recorded path. Round 4 read the first identity only after the whole block run had returned (in v4, after both copies), so a directory replaced in that interval became the expected identity and was removed (Astra's MED at `148e79b8`; negative check n5c reproduces it with the round 4 harness, n5 shows round 5 leaving the replacement). **The fixed contrast tar `/tmp/afldb-r1-succ.tar` (round 5):** before any scenario and before anything else is written, the harness creates an empty file in its own private directory (`mktemp -d /tmp/afldb-r15h.XXXXXX`) and then the fixed name with `ln -T`: `link(2)` creates the name only if no object of any type has it, so an existing file, FIFO, device, link or directory there is never opened. It claims the fixed name only if its identity then equals the private file's and that file has exactly two links, so an object that replaced the fixed name before that first read is refused. Every archive write goes through the private name (`git archive --output=<private>`, which truncates the same file), never through the fixed name. *(Round 3 created the tar with noclobber after refusing any existing path, because noclobber opens an existing FIFO, device or link without `O_EXCL`; round 4 then read its identity after that create had closed the file.)* **d1 (round 5):** removed only by the path and identity its creating process printed as soon as `mktemp` returned, before the marker write. **On a mismatch:** a tar check before a write STOPs before writing and leaves the fixed name in place; a tar check after a write STOPs (the write went to the private name) and leaves the fixed name in place; a mismatch found only at cleanup leaves that tar name or directory in place, counts it, and makes the verdict FAIL (exit 1). **Not closed:** see Residuals. Each remaining window needs a process allowed to replace the entry (the same user, or root); the harness guards against accidental reuse of a name, not a hostile same-user process. **Evidence file (round 5, Astra's LOW):** `<RID>-run.txt` is created with noclobber on a descriptor the harness keeps open; every evidence line is written through that descriptor, never by reopening the path; a failed write FAILs the run; before the verdict the file at the path must hold exactly the lines written (n6 replaces it mid-run and the run FAILs). A reused RID is refused before any open. Cleanup also runs on an early exit (`trap … EXIT`). The r14 README now says its `residue 0` holds for that run only |

**Pins.** None changes. `SREV` = OWNER-PROCEDURE `REV` stays `b83a71307e53f82ba92d1d113ea10cfb1c84df9d`, whose successor bytes are
r14's; the successor manifest stays `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383`; `P_ACCEPT`, `P_VERIFY`,
`P_PHASE4`, `P_BUNDLE`, `P_BACKUP` and `P_OWNERCHECKS` are unchanged. Only the RUNBOOK §0 block text changes, so there is no pin
commit this round: the harness reads the block from the tested revision itself.

## Files changed

* `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`: the r15 correction note and the §0 successor block with its prose (the
  r14 form is listed as superseded).
* `review-fixes-r15-20261130/`: this README, `succ/succ-block-test.sh` (new), `succ/succ-negative-checks.sh` (round 5, the
  negative-check driver), `evidence/`.
* `review-fixes-r14-20261130/README.md` (record correction, finding 2) and `CHANGELOG.md`.

## The §0 block harness (`succ/succ-block-test.sh`, Git Bash, workstation)

Usage: `bash succ-block-test.sh <pin-rev> <r14-rev> <r13-rev> <RID>`. It reads the three blocks from the RUNBOOK committed at each
revision (the single `^SREV=` line up to the closing fence), and STOPs if the pin block equals the r14 block. Each scenario runs in
a fresh `bash --noprofile --norc` fed on stdin. A **shim** is a set of shell functions defined before the block: the printed block
text stays byte-for-byte as committed, and one command's behaviour changes. Since round 5 every run also starts with the
*recorder*, a `mktemp()` function that returns the real `mktemp`'s output and status unchanged and reports the new directory's
path and identity at creation; it changes no block text and no command's result.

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
| d1 another shell's staging survives | after v1, a separate process makes a directory with the block's own `mktemp` template and a marker file; no block run reports it | present and intact after cleanup, with the identity it had at creation; the harness then removes it once, by the path and identity its creating process printed before the marker write (round 3: path; round 5: identity) |

By its own rule (every new `/tmp/afldb-r1-succ.??????` name since its start snapshot), the r14 harness's cleanup would also have
selected the d1 stand-in. That is read from the r14 code, not shown by a contrast run: running it would delete directories.

PASS needs all 12 as expected; every recorded directory removed by an `rm` that returned 0 after a matching identity sample
(removed = recorded, none missing, left or failing the type or identity checks, and every `HARNESS-SU` report naming a recorded
path); the fixed tar name removed the same way; the private directory removed; the d1 stand-in intact after cleanup, then removed
the same way with its recorded path cleared; no evidence write error; and the evidence file at its path holding exactly the lines
written. `rm` returning 0 shows the command succeeded after a matching sample, not that it removed that object: `rm -f` also
succeeds if the name has gone in between (Astra's precision at `148e79b8`). Before round 4, a reported directory already absent at
cleanup counted as reported only, the removed count ignored `rm`'s status, and the tar verdict was a later existence test that a
second invocation reserving the freed name could falsify (Astra's two LOW at `8fe09e29`); round 4 takes each verdict from `rm`'s
own status. Correction to the round 4 request: c1 reads the fixed tar for extraction; its failed `git -C` does not rewrite it.

## Verification

**Revisions.** Tested revision (every harness and driver byte and the RUNBOOK block): `ee5a9daaf9f29b94b51b655d7ee63226e9e3009c`
(round 5, harness sha256 `e30dcfd50e44df7253c116da36f08af719e049850f4d7eb041f788ea719f1fdc`, driver
`379c394d39d18ab78001e50eb646c4caa20f14d3bd56817ada18e14a1be5a86c`; evidence commit `e3f21472`). `148e79b8..ee5a9daa` changes
only `succ/succ-block-test.sh` and adds `succ/succ-negative-checks.sh`; the RUNBOOK block is unchanged (sha256 `4f9f0f0e…`).
The record wording follows in the record commit. Round 4 was `8e3671562557ca83886b19e9da50bbcbbfe6b21a` (harness sha256
`a6ff4900d78552f5cb41365b5c44407c6faf5651283b220e19bde370265828dd`; evidence commit `596dd3b6`). Round 4 changed
the harness only, after Astra's re-review at `8fe09e29` (one MED: identity after reservation; two LOW: the removed count and the
tar verdict). The record wording (this README, the RUNBOOK r15 note, `CHANGELOG.md`) follows in the record commit. Astra also
noted that the range `4274d717..3d18b610` is not harness-only: it includes `cdef97c8` (CHANGELOG, README and four evidence files);
`cdef97c8..3d18b610` is the harness-only range. Round 3 was `3d18b61050e169c7565abe1f90b2e4dfb5762ff4` (harness sha256
`d6775800bcdb2e4af9267d9446e37e4c4821f175795672e5c017c48ebf9afc37`). Round 3 changed the harness only, after a
re-review at `cdef97c8` (one LOW, the reservation; INFO: the "written nothing" claim, a repeated stand-in removal, a stand-in leak
if its marker write failed). Round 2, `4274d717578d7e0d58ff9dde7500698a42b54ea5`, added d1. Round 1,
`63cdcaac42b835f92786175ff60117cb64eedcf2`, had no d1. All three rounds have the same RUNBOOK block (sha256 `4f9f0f0e…`). Each
evidence commit follows its tested revision (round 3: `b91d68c7`). There is no pin commit (no pin changed).

Authorised by Stu on 30 Nov 2026 (local commit and harness run, push to the branch, PR 5 body; rounds 3, 4 and 5 likewise). The
harness verdict is what the harness concluded; the caller exit is what the invoking command returned.

**Platform (round 5, recorded because Astra noted round 4 did not identify it).** Git Bash 5.3.15 on the MSYS2 runtime
`3.6.10-5a1665c8` (`uname -r`), `git version 2.56.0.windows.4` (in the transcript's `[TOOLS]` line), GNU find 4.11.0. Mounts:
`/tmp` is `C:/Users/stuar/AppData/Local/Temp` (`ntfs (binary,noacl,posix=0,usertemp)`), the clone and worktree are on `D:`
(`ntfs (binary,noacl,posix=0,user,noumount,auto)`); `MSYS` and `CYGWIN` are unset. The transcript shows `ln -T` producing a
second link with the private file's identity and a link count of 2, and that identity unchanged through both archive writes.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| Round 5: `succ/succ-block-test.sh ee5a9daa ea881863 8755136d r15sb-ee5a` (Git Bash, workstation, clone `/d/dev/afldb`) | `ee5a9daa` (same block sha256 `4f9f0f0e…`, 4 lines; harness `e30dcfd5…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 4 (c1, c2 and c3 reproduce their defects). Each block run's transcript shows `HARNESS-MK` immediately after creation, before the block's next output (in v4, once per copy). 13 directories recorded, 13 removed by an `rm` that returned 0 after a matching identity sample, 0 missing, 0 left, 0 failing the checks, 0 reports without a record. The fixed tar name was linked to the private file (links 2) and stayed that file through both writes; it and the private directory were removed. d1 `/tmp/afldb-r1-succ.iVA8ga` was present after cleanup with its creation identity, then removed. No evidence write error; the evidence file holds exactly the lines written | 0 | `evidence/succ/r15sb-ee5a-run.txt`, `-caller.txt` |
| Round 5 negative checks: `succ/succ-negative-checks.sh ee5a9daa ea881863 8755136d r15sb-ee5a r15sb-ee5a <round 4 copy>` (`evidence/succ/r15sb-ee5a-negative.txt`) | `ee5a9daa` | **n1** reused RID: STOP, evidence sha256 `c52c1624…` unchanged, no tar or private directory left. **n2** regular file at the tar path: STOP, content untouched, no evidence file. **n3** FIFO there: STOP at once, FIFO untouched. **n4** a watcher replaced the tar after its first write: STOP at the post-write check; the replacement (`intruder`) left in place; nothing else left. **n5 (the MED)** a watcher moved v1's staging directory aside once its `x` subdirectory existed and made a replacement with an `intruder` marker: the run FAILs (exit 1; v1 fails; 1 directory failing the identity check, 12 removed); the replacement is still present with its marker. **n5c, contrast:** the round 4 harness (`a6ff4900…`, a temporary copy of the `8e367156` file placed beside the driver and removed afterwards) under the same watcher reports `PASS 12/12`, exit 0, and **removed the replacement**: Astra's MED reproduced. **n6 (the evidence LOW)** a watcher moved the evidence file aside after v1's line and wrote a new file at its name: the run FAILs (`evidence-bound=no`, exit 1); the new file still holds only `intruder`; every later line, including the FAIL verdict, went to the moved file (`r15sb-ee5a-n6-run-moved.txt`, 133 lines). Each check removed only the objects it planted or moved | n1–n4: 2; n5, n6: 1; n5c: 0 (all as expected) | `evidence/succ/r15sb-ee5a-negative.txt`, `r15sb-ee5a-n4-run.txt`, `-n5-run.txt`, `-n5c-run.txt`, `-n6-run-moved.txt` |
| Round 4: `succ/succ-block-test.sh 8e367156 ea881863 8755136d r15sb-8e36` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `8e367156` (same block sha256 `4f9f0f0e…`, 4 lines; harness `a6ff4900…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 3 (c1, c2 and c3 reproduce their defects); tar identity recorded at creation and unchanged through both archive writes; 13 reported directories, 13 removed by a successful `rm` on the identity-checked directory, 0 missing, 0 left, 0 failing the checks; tar removed by a successful `rm` on the identity-checked file; d1 stand-in `/tmp/afldb-r1-succ.75iKBK` present with unchanged identity after cleanup, then removed (`rm` succeeded), recorded path cleared | 0 | `evidence/succ/r15sb-8e36-run.txt`, `-caller.txt` |
| Round 4 negative checks (`evidence/succ/r15sb-8e36-negative.txt`) | `8e367156` | **n1** reused RID `r15sb-8e36`: STOP, evidence sha256 `3675da7b…` unchanged, no tar left. **n2** regular file already at the tar path: STOP, content untouched, no evidence file. **n3** FIFO already there: STOP at once, FIFO untouched, no evidence file. **n4 (new, the MED)**: a separate watcher replaced the tar with a new file of the same name after v3's archive write; the harness detected the identity change before c1's write and STOPped: the replacement was neither written nor removed (content `intruder` intact), and no staging directory was left (`evidence/succ/r15sb-n4-run.txt`). n4 shows the re-check catching a replacement made before it; it cannot show the residual window between a re-check and the action | 2 each (expected) | `evidence/succ/r15sb-8e36-negative.txt`, `r15sb-n4-run.txt` |
| Round 3: `succ/succ-block-test.sh 3d18b610 ea881863 8755136d r15sb-3d18` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `3d18b610` (same block sha256, 4 lines; harness `d6775800…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 2 (c1, c2 and c3 reproduce their defects); 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; d1 stand-in `/tmp/afldb-r1-succ.YXHuSn` present after cleanup, then removed by its recorded path, recorded path cleared | 0 | `evidence/succ/r15sb-3d18-run.txt`, `-caller.txt` |
| Round 3 negative checks, the same command (`evidence/succ/r15sb-3d18-negative.txt`) | `3d18b610` | **n1** reused RID `r15sb-3d18`: STOP, the evidence file's sha256 `48adfb9b…` unchanged, no tar left. **n2** a regular file already at `/tmp/afldb-r1-succ.tar`: STOP, its content untouched, no evidence file. **n3** a FIFO already there: STOP at once (no hang), FIFO untouched, no evidence file | 2 each (expected) | `evidence/succ/r15sb-3d18-negative.txt` |
| Round 2: `succ/succ-block-test.sh 4274d717 ea881863 8755136d r15sb-4274` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `4274d717` (block sha256 `4f9f0f0eec9f7046a9c0cc4f95de9901ff320d9f5f8ad545dc5c1cc5b5d5b8ed`, 4 lines) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`. v1 VERIFIED rc 0; v2, v3 STOP rc 1 with no `OK`; v4 VERIFIED then STOP, rc 1 unset; v5, v6, v7, v8 four `OK` then STOP rc 1 unset; **c1 (r13 block, failed archive), c2 (r14 block, digest exits 1 after the true text) and c3 (r14 block, enumeration exits 1 after the true text): `SUCC VERIFIED` rc 0, the defects reproduced**; 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; **d1 the mid-run stand-in `/tmp/afldb-r1-succ.bpVUu3` present and intact after cleanup**, then removed by its recorded path | 0 | `evidence/succ/r15sb-4274-*` |
| Round 1: the same command at `63cdcaac`, RID `r15sb-63cd` | `63cdcaac` (same block sha256) | `PASS scenarios=11 pass=11 fail=0` (no d1); 13 reported, 13 removed, 0 left | 0 | `evidence/succ/r15sb-63cd-*` |

**Not re-run, and why.** Round 5 changes only the harness, adds the negative-check driver and changes record wording; round 4
changed only the harness and record wording (`git diff --name-only 8fe09e29 8e367156` is the harness alone). `git diff --name-only 0708ba28 3d18b610` touches only `CHANGELOG.md`, the RUNBOOK, the r14 README and
`review-fixes-r15-20261130/`. The printed-commands harness reads OWNER-PROCEDURE's fenced blocks (unchanged; `REV` unchanged). The
Phase 4 harness sends the successor scripts and `deploy/release.mjs` (unchanged). The checker suite, authority rehearsal, vitest,
r7v, r8p and r12q inputs are unchanged, and the dated window has ended in any case (Melbourne 29 Nov).

## Residuals

* r14's residuals stand (D4 shown by reading the code, part (j) self-attested, F-03 and the P3 tmux path, no re-dating).
* An operator who still runs the superseded r13 block in another shell during the harness writes the fixed tar unconditionally; the
  r13 form is superseded and the current block never touches that path.
* An interactive re-review at `cdef97c8` (not Astra's) found OPEN 1's two MED items closed, one LOW and three INFO in the
  harness; round 3 fixes those. Astra's re-review at `8fe09e29` closed MED 1, the original MED 2 sweep defect and the round 3
  FIFO LOW, and raised one MED and two LOW in the harness; round 4 addressed those.
* Astra's re-review at `148e79b8` closed both round 4 LOW items and raised one MED and two LOW; round 5 addresses those and awaits
  her re-review.
* Windows that round 5 narrows and does not close. Bash cannot act on a file or directory through a handle, so every check and
  every action resolves a name. Each window needs a process allowed to replace the entry (the same user, or root):
  (a) a staging directory's identity is read by name just after the real `mktemp` has created it under a fresh random name. On
  Git Bash that read starts a `stat` process, so the interval is a process start, not an instant. A process that finds the new
  name and replaces the directory within it is recorded as the block's directory and can later be removed. n5's watcher acts
  after the block's `mkdir x`, well after the read, so it does not test this interval.
  (b) After any matching re-check, a replacement made before the `rm` (or the private-name write) that follows can still be
  removed (or written).
  (c) `rm` returning 0 after a matching sample does not show that `rm` removed that object: `rm -f` also succeeds if the name has
  gone.
  (d) The private directory and file are protected by their location. `mktemp -d` asks for mode 0700, but Git Bash mounts `/tmp`
  `noacl`, so the mode bits are not Windows ACLs. On the workstation `/tmp` is the user's own `AppData\Local\Temp`, whose Windows
  ACL protects it from other users and not from the same user.
* The tar is now never opened by its fixed name: `ln -T` fails on an existing object of any type, a FIFO included. The evidence
  file is still created with noclobber after an existence check. A non-regular object created at that path in the instant between
  the check and the create is opened, not claimed: the harness STOPs and leaves it in place. A FIFO made in that instant would
  block the open.
