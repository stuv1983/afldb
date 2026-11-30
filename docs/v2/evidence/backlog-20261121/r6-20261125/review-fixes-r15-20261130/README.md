# R6 r15: Astra's r14 findings on draft PR 5 (30 November 2026)

**Status: PROPOSED; verification below. Nothing installed. Production was not contacted. R6 stays NO-GO. PR 5 stays draft and
unmerged.** Astra's verdict at `0708ba28` was FINDINGS: OPEN 1 stays OPEN on two MED items. She closed the r13 restart and
script-selection findings and confirmed the stale-archive defect fixed. This round fixes the two MED items in the repository.
Astra's re-review at `8fe09e29` closed MED 1 and the original MED 2 defect, and raised one MED and two LOW in the harness
(identity after reservation; the removed count; the tar verdict); round 4 (`8e367156`) addresses them. Astra's re-review at
`148e79b8` closed both round 4 LOW items and raised one MED and two LOW: the first identity sample was read after the creating
step had finished, so it did not establish ownership; the wording overstated the guarantee; the evidence file was reopened by
name. Round 5 (`ee5a9daa`) addresses them. Astra's re-review at `59647fda` raised two MED and several wording points. (1) The
private tar file's first identity was still sampled by name after a subshell had created it and exited, so the sample could not
show it was the created file. (2) The new negative driver could overwrite or delete saved n6 evidence when a tag was reused.
Round 6 (`6e3fd281`) addresses both, and this record corrects the wording. Astra's re-review at `a0141fcc` closed MED 1 for
both harness files and MED 2 for saved-tag reuse, confirmed the saved PASS and negative outcomes, and raised one MED in the
negative driver: it wrote to a file it had opened with noclobber before checking that the open had created a regular file
(n2, n4, n6; the n5 marker was written by name), its FIFO and directory identities are samples by name after creation, and its
recursive cleanup checked only the top-level directory. So the claim that every planted object was created exclusively and
removed only by that identity was too broad. She also raised one LOW on timing wording. Round 7 (`1327e108`, driver only)
addresses the MED, and this record corrects the wording and narrows the claims.
**Astra's re-review at `378a9c65`: CLOSED.** The round 7 driver MED no longer blocks merge (section "Astra's verdict at
`378a9c65`" below). PR 5 stays draft and unmerged. Production release and production reboot remain **NO-GO**. D1, D2 and D4,
Phase 4 approval, endpoint qualification and re-dating remain Stu's.

## Astra's verdict at `378a9c65` (30 November 2026)

The reviewed revision is `378a9c65` (record), with the driver tested at `1327e108` and the evidence in `b2dde635`. This section
records her verdict; the tested scripts and the evidence are unchanged by it.

* **Verdict: CLOSED; the round 7 driver MED no longer blocks merge.** The deciding line is `succ/succ-negative-checks.sh:62`:
  `open_kept` keeps the open descriptor only when `stat -` on that descriptor reports a regular empty file with one link, and
  takes the device and inode from it. Line 63 closes a refused descriptor without writing or unlinking anything. Every
  driver-created regular file passes this check before its first write: n2's fixed-tar file, n4's fixed-tar replacement and n6's
  evidence replacement (`new_file` returns the checked descriptor and each write goes through it; n6's moved name is a hard link
  to the harness evidence); the n5 and n5c replacement markers (the watcher opens the marker with `new_file`, writes through
  `NF_FD` and records the descriptor identity); and the watcher logs `w4.log`, `n5.log`, `n5c.log` and `w6.log` (`log_open`
  uses `new_file`, each watcher inherits the checked descriptor for stdout, and the parent closes its copy after launch). The
  original write-before-validation defect is closed by this check.
* **How she checked.** She compared the three commits: `1327e108` changes only the driver, `b2dde635` adds the eight evidence
  files, `378a9c65` changes only the records. The tested and delivered driver and harness have identical Git blob IDs. She hashed
  their contents herself and matched the logged SHA-256 values for the driver (`99eb4b15…`), the harness (`eea19707…`) and the
  round 4 comparator (`a6ff4900…`). All eight evidence blobs are unchanged at `378a9c65`. **She read the results from the
  retained logs and did not rerun the harness or the driver.**
* **Results as she read them.** Positive caller: exit 0, 12/12; she checked the README's timing statement (the final binding
  sample precedes the stdout PASS line, exit 0 and the exit trap) against the harness order. Negative driver: exit 0. The driver
  prints each scenario's status without aggregating them into its own exit code, so she checked the individual scenario exits:
  n1–n4 each exited 2 (n4 detected the replacement at the post-write check); n5, n5c and n6 each exited 1; the n5 replacement
  survived, the round 4 comparator removed its n5c replacement, and n6's moved file kept 133 lines ending in
  `FAIL evidence-bound=no`. Reused tag: exit 2 at the existing n4 evidence name, before d0 or any planting; she recomputed all
  seven saved-file SHA-256 values and matched all seven before/after rows, including device, inode and `links=1`. The fixed-tar
  sentinel kept its SHA-256, device, inode, regular-file type and 15-byte size.
* **Limits she accepted (no fix requested; the claims stay as narrow as stated):**
  1. d0 establishes refusal of the `/dev/null` character device only.
  2. **The reused-tag sentinel's link count is unverified:** neither sentinel row records it. The README's narrower sentinel
     claim (content and identity, not link count) stands.
  3. Recursive removal stays a separate residual. `rm_moved` checks only the top-level identity sampled after the move, so a
     descendant added before `rm -rf` can be removed too. Both asides were inside this run's private directory. The n5
     post-move identity `1421795873:3377699721073299` matches the current harness's `HARNESS-MK` record; the round 4 harness
     has no equivalent creation record for `n5c-aside`. Round 7's Residuals already limit this claim.
* **Removal and ownership.** Cleanup compares the current name's device and inode before `rm -f` or empty-only `rmdir`. The
  expected identity comes from the descriptor for regular files, and from a by-name sample after creation for the n3 FIFO, the
  replacement directories and the driver's private directory. Watcher records are read back by name. The deliberate n4 and n6
  unlinks that induce the test conditions are separate from cleanup of the planted replacements.
* **Scope.** The verdict covers the round 7 driver MED at `378a9c65` only. It does not change any pin, install anything, merge
  PR 5, or authorise the release or the reboot.

## Result

| Astra finding (r14) | r15 status | What changed |
|---|---|---|
| 1. MED: §0 can print `SUCC VERIFIED` after a failed check. The digest and entry-count tests compared only the text of `$(sha256sum … \| cut -c1-64)` and `$(ls -A … \| wc -l)`, so a producer that printed the expected text and exited nonzero took the success path | fixed; closed by Astra at `8fe09e29` | Each compared value is captured by an assignment that is itself a link of the `if` chain, with no pipeline, so the chain checks the producer's own status before the value is compared: `SM=$(sha256sum < "$SU/x/$SD/SHA256SUMS") && [ "${SM:0:64}" = <pin> ]` and `SN=$(find "$SU/x/$SD" -mindepth 1 -maxdepth 1 -printf x) && [ "$SN" = xxxxx ]`. `SM` and `SN` are unset on entry with `SUCC` and `SU`. The harness covers an expected value with a nonzero exit (v6, v7) and reproduces the r14 defect under the same conditions (c2, c3) |
| 2. MED: the harness could delete another run's verified staging directory (before/after `/tmp` snapshot, then remove every new match), and the fixed contrast tar had a check-then-create race | fixed in the r15 copy; r14 record corrected | The r15 harness removes only objects it can tie to this invocation. It never lists `/tmp` to decide what to delete. A file's identity comes from the descriptor that created it. A directory's identity is a sample by name taken as soon as `mktemp` returns, because bash cannot create a directory through a descriptor (Residuals (a)). **Staging directories (round 5):** every block run starts with a *recorder*, a `mktemp()` function that runs the real `mktemp` with the same arguments, returns its output and status unchanged, and reports `HARNESS-MK <path> <device:inode>` as soon as the real `mktemp` returns, before the block runs its next command. That identity is a sample by name after creation. Only recorded directories are removed, and only while the path is still a `/tmp/afldb-r1-succ.XXXXXX` directory, not a link, with the recorded identity; each `HARNESS-SU` report must name a recorded path. Round 4 read the first identity only after the whole block run had returned (in v4, after both copies), so a directory replaced in that interval became the expected identity and was removed (Astra's MED at `148e79b8`; negative check n5c reproduces it with the round 4 harness, n5 shows round 5 leaving the replacement). **The fixed contrast tar `/tmp/afldb-r1-succ.tar` (round 6, Astra's MED 1 at `59647fda`):** before any scenario and before anything else is written, the harness creates an empty file in its own private directory (`mktemp -d /tmp/afldb-r15h.XXXXXX`) *in its own shell*, with noclobber, and keeps the creating descriptor open. Bash's noclobber open uses `O_CREAT|O_EXCL` for a path it finds absent and refuses one it finds as a regular file. It opens without `O_EXCL` only a path it finds as a non-regular object, and then the descriptor refers to that object. So when `fstat` on the descriptor (`stat -` on standard input) reports a regular empty file with one link, this shell created it. The file's identity is taken from that descriptor, not from the name. The harness then makes the fixed name with `ln -T`: `link(2)` creates the name only if no object of any type has it, so an existing file, FIFO, device, link or directory there is never opened. `ln` links whatever the private *name* then resolves to, so the fixed name is claimed only if its identity, sampled by name, equals the descriptor's and the descriptor reports exactly two links. The one archive write goes through the creating descriptor (`git archive … >&FD`), not through any name. At cleanup each name is removed only after a matching sample, and the verdict needs the descriptor's link count to fall to 1 after the fixed name and to 0 after the private name: the file this shell created has lost both names (the run shows `links left … 0`). *(Round 5 created the file in a subshell that had exited before the first identity sample, so that sample could not show it was the created file. Rounds 3 and 4 created the tar itself with noclobber; round 4 read its identity after the create had closed the file.)* The tar is now written once, from the r13 block's own `SREV` (the only block that writes that path), before v3; v3 does not read it, and c1 reads the same file. Rounds 1–5 wrote it twice, first from the pin block's `SREV` for v3, then from the r13 block's for c1. **d1 (round 5):** removed only by the path and identity its creating process printed as soon as `mktemp` returned, before the marker write; that identity is also a sample by name after creation. **On a mismatch:** a tar check before the write STOPs before writing and leaves the fixed name in place. A tar check after the write, or before c1 reads the tar, STOPs (the write went to the created file through its descriptor) and leaves the fixed name in place. A mismatch found only at cleanup leaves that tar name or directory in place, counts it, and makes the verdict FAIL (exit 1). **Not closed:** see Residuals. Each remaining window needs a process allowed to replace the entry (the same user, or root); the harness guards against accidental reuse of a name, not a hostile same-user process. **Evidence file (round 5, Astra's LOW; round 6, her points at `59647fda`):** `<RID>-run.txt` is created the same way as the tar's private file, on a kept noclobber descriptor whose `fstat` must report a new regular empty file, and its identity is taken from that descriptor. Every evidence line is written through the descriptor, never by reopening the path. The file is *bound* when no write failed, the name still has the descriptor's identity (sampled before and after the comparison), the descriptor reports one link, and `cmp` finds the bytes at the name equal to the lines written. `cmp` compares exact bytes, NUL included. Round 5 compared command-substitution text, which drops NUL bytes. A byte-identical replacement is refused by identity. The binding is checked before the verdict line and again after it. The verdict line goes to the evidence file first. Stdout shows `RESULT PASS` only once the second check succeeds, immediately before exit 0. If that check fails, stdout shows `RESULT FAIL` and the exit is 1, but the evidence file may already hold the PASS line: **a saved PASS line stands only with caller exit 0**, so the caller exit is part of the evidence (`-caller.txt`). n6 replaces the file mid-run and the run FAILs. A reused RID is refused before the evidence path is opened. By then the harness has already created its private directory and private file and linked the fixed tar name, and those are removed on exit (Astra's LOW at `a0141fcc`: "before any open" was too broad). Cleanup also runs on an early exit (`trap … EXIT`). The r14 README now says its `residue 0` holds for that run only |

**Pins.** None changes. `SREV` = OWNER-PROCEDURE `REV` stays `b83a71307e53f82ba92d1d113ea10cfb1c84df9d`, whose successor bytes are
r14's; the successor manifest stays `55944fa3b2b460059767543500b48edac586da8c033045137c0a6fc3af5ee383`; `P_ACCEPT`, `P_VERIFY`,
`P_PHASE4`, `P_BUNDLE`, `P_BACKUP` and `P_OWNERCHECKS` are unchanged. Only the RUNBOOK §0 block text changes, so there is no pin
commit this round: the harness reads the block from the tested revision itself.

## Files changed

* `docs/v2/evidence/release-17822b29-20261124/RUNBOOK.md`: the r15 correction note and the §0 successor block with its prose (the
  r14 form is listed as superseded).
* `review-fixes-r15-20261130/`: this README, `succ/succ-block-test.sh` (new; changed again in round 6),
  `succ/succ-negative-checks.sh` (round 5, the negative-check driver; changed in rounds 6 and 7), `evidence/`.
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
| v3 failed archive, earlier tar present | clone path does not exist; a valid tar at the r13 fixed path (round 6: from the r13 block's `SREV`) and an earlier verified extraction exist | `SUCC STOP`, rc 1, `SUCC` unset |
| v4 same shell | v1 then v3 | `SUCC STOP` last, rc 1, `SUCC` unset |
| v5 wrong manifest pin | expected digest = 64 zeros | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v6 digest prints the true value, exits 1 | shim: `sha256sum` without arguments runs the real one, then returns 1 (`-c` calls unchanged) | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v7 enumeration prints the true value, exits 1 | shim: `find` and `ls` run the real ones, then return 1 | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| v8 extra entry | shim: `tar` succeeds, then a sixth file appears in the successor directory | four `OK`, `SUCC STOP`, rc 1, `SUCC` unset |
| c1 r13 contrast | the r13 block (RUNBOOK at `8755136d`) under v3's failure, its earlier tar from its own `SREV` | reproduces r13 MED 3: `SUCC VERIFIED`, rc 0 |
| c2 r14 contrast, digest | the r14 block (RUNBOOK at `ea881863`) under v6's shim | reproduces r14 MED 1: `SUCC VERIFIED`, rc 0 |
| c3 r14 contrast, enumeration | the r14 block under v7's shim | reproduces r14 MED 1: `SUCC VERIFIED`, rc 0 |
| d1 another shell's staging survives | after v1, a separate process makes a directory with the block's own `mktemp` template and a marker file; no block run reports it | present and intact after cleanup, with the identity it had at creation; the harness then runs `rm` on it once, by the path and identity its creating process printed before the marker write, after a matching sample; `rm` returned 0 (round 3: path; round 5: identity). That shows `rm` succeeded, not that it removed that object (Residuals (c)) |

By its own rule (every new `/tmp/afldb-r1-succ.??????` name since its start snapshot), the r14 harness's cleanup would also have
selected the d1 stand-in. That is read from the r14 code, not shown by a contrast run: running it would delete directories.

PASS needs all 12 as expected; every recorded directory removed by an `rm` that returned 0 after a matching identity sample
(removed = recorded and more than zero, none missing, left or failing the type or identity checks, and every `HARNESS-SU` report
naming a recorded path; the predicate does not require exactly 13, the count the runs recorded); both tar names removed after a
matching sample with the created file's link count falling to 1 and then 0 on its descriptor; the private directory removed; the
d1 stand-in intact after cleanup, then `rm` returning 0 on it after a matching sample, with its recorded path cleared; and the
evidence file bound before and after the verdict line, with exit 0. For a directory, `rm` returning 0 shows the command succeeded
after a matching sample, not that it removed that object: `rm -f` also succeeds if the name has gone in between (Astra's
precision at `148e79b8`). For the tar, the falling link count shows that the created file lost both names. Before round 4, a reported directory already absent at
cleanup counted as reported only, the removed count ignored `rm`'s status, and the tar verdict was a later existence test that a
second invocation reserving the freed name could falsify (Astra's two LOW at `8fe09e29`); round 4 takes each verdict from `rm`'s
own status. Correction to the round 4 request: c1 reads the fixed tar for extraction; its failed `git -C` does not rewrite it.

## Verification

**Revisions.** Tested revision (every harness and driver byte and the RUNBOOK block): `1327e10837f303ce8c7c027d8af427375e28646d`
(round 7, driver sha256 `99eb4b15c7c90f451f3bdac680eab7b16935d398307e36f433f9f5c9b5f1b766`; harness unchanged, sha256
`eea19707…`; evidence commit `b2dde635`). `a0141fcc..1327e108` changes only `succ/succ-negative-checks.sh`, and the RUNBOOK block is
unchanged (sha256 `4f9f0f0e…`). The record wording follows in the record commit. Round 6 was `6e3fd281ea21d1b221296efb47def5fc9d43869b`
(harness sha256 `eea19707dca311ed94315ca746f520f530e6b809b772b29b568728b8abcce691`, driver
`5b338c2e47bf114ba9bdaab1e3b036f31d2ca19c406b5dd13f3433bc93d6a032`; evidence commit `4d2ae9c4`). `59647fda..6e3fd281` changes
only `succ/succ-block-test.sh` and `succ/succ-negative-checks.sh`; the RUNBOOK block is unchanged (sha256 `4f9f0f0e…`). The
record wording follows in the record commit. The tested harness's comment on `track()` (line 127) still says "identity read at
creation". It means the recorder's sample by name just after `mktemp` returns (Residuals (a)), and it is left unedited so that
the tested bytes stay as run. Round 5 was `ee5a9daaf9f29b94b51b655d7ee63226e9e3009c` (harness sha256 `e30dcfd50e44df7253c116da36f08af719e049850f4d7eb041f788ea719f1fdc`, driver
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

Authorised by Stu on 30 Nov 2026 (local commit and harness run, push to the branch, PR 5 body; rounds 3, 4, 5, 6 and 7 likewise). The
harness verdict is what the harness concluded; the caller exit is what the invoking command returned.

**Platform (round 5, recorded because Astra noted round 4 did not identify it).** Git Bash 5.3.15 on the MSYS2 runtime
`3.6.10-5a1665c8` (`uname -r`), `git version 2.56.0.windows.4` (in the transcript's `[TOOLS]` line), GNU find 4.11.0. Mounts:
`/tmp` is `C:/Users/stuar/AppData/Local/Temp` (`ntfs (binary,noacl,posix=0,usertemp)`), the clone and worktree are on `D:`
(`ntfs (binary,noacl,posix=0,user,noumount,auto)`); `MSYS` and `CYGWIN` are unset. The transcript shows `ln -T` producing a
second link with the private file's identity and a link count of 2, and that identity unchanged through both archive writes.
Round 6, same platform: before writing the harness, a scratch probe in a fresh `/tmp` private directory (not saved) showed GNU
`stat` 8.32 `stat -` on a kept write descriptor giving the same device and inode as `stat` by name. It reported link counts of 1,
then 2 after `ln -T`, then 1 and 0 as each name was removed. `git archive` wrote through the descriptor. The round 6 run shows the
same behaviour.

| Run | Revision | Harness verdict | Caller exit | Evidence |
|---|---|---|---|---|
| Round 7: `succ/succ-block-test.sh 1327e108 ea881863 8755136d r15sb-1327` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`) | `1327e108` (block sha256 `4f9f0f0e…`, 4 lines; harness `eea19707…`, unchanged) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 6 (c1, c2 and c3 reproduce their defects). `[RESERVE]`: private file on descriptor 11, `fstat` a regular empty file, fixed name by `ln -T` with the same identity and 2 links. Tar 61,440 bytes. 13 directories recorded, 13 removed after matching samples, 0 missing, left, failing or without a record. Both tar names removed, 0 links left. Private directory removed. d1 `/tmp/afldb-r1-succ.QtR2Hc` intact, then removed after a matching sample. Evidence bound before the verdict line; stdout PASS | 0 | `evidence/succ/r15sb-1327-run.txt`, `-caller.txt` |
| Round 7 negative checks: `succ/succ-negative-checks.sh 1327e108 ea881863 8755136d r15sb-1327 r15sb-1327 <round 4 copy>` (driver `99eb4b15…`; the caller's lines in the saved log place the round 4 copy, sha256 `a6ff4900…`, and remove it, and record `/dev/null` as `character special file 1:3` before and after) | `1327e108` | **d0** `open_kept /dev/null`: refused, `fstat` saw `character special file, links 1`, nothing written. It ran after the preflight and before the driver's private directory existed or any check ran, so nothing had been planted or removed by then. **n1** reused RID: STOP, evidence sha256 `3a56ad7b…` unchanged, no tar or private directory left. **n2** the driver's file (identity from its descriptor) at the tar path: STOP, `operator-tar` untouched, no evidence file. **n3** FIFO there (identity sampled by name after `mkfifo`): STOP at once, FIFO untouched. **n4** the watcher saw a non-empty tar at poll 88, removed the fixed name and created `intruder` there (identity from its descriptor). The harness detected the replacement by its post-write check and STOPped, leaving the replacement in place. The replacement may have been made after `git archive` returned, so n4 shows detection by that check, not a replacement during the write. **n5** the watcher moved v1's staging directory `/tmp/afldb-r1-succ.RsuIkf` into the driver's private directory and made a replacement with a marker: FAIL, exit 1 (v1 fails; 1 directory failing the identity check, 12 removed); replacement intact. The driver then removed its marker (`rm -f` after a matching sample), the replacement (`rmdir`), and the moved directory `/tmp/afldb-r16n.kadHCJ/n5-aside` (`rm -rf`). That moved directory's identity, sampled after the move, equals the harness recorder's creation identity for `RsuIkf` (`…3377699721073299`). **n5c, contrast:** the round 4 harness removed the replacement (`GONE`, removed 13, bad 0), reproducing the round 4 MED. As in round 6 the watcher acted mid-block, so v1 failed and the run exited 1. Its moved directory `…/n5c-aside` was also inside this run's private directory; the round 4 harness has no recorder, so there is no creation identity to compare. **n6** `ln -T` added `r15sb-1327-n6-run-moved.txt`, the watcher removed the harness's name and created `intruder` there: FAIL (`evidence-bound=no`), exit 1, the moved name holds 133 lines with the FAIL verdict last, and its identity equals the harness's `[EVIDENCE]` descriptor identity. Every removal reported `yes`: 4 planted files, the n3 FIFO, 1 marker, 1 replacement directory, 2 moved staging directories, 4 watcher logs, and the private directory by `rmdir`. The caller then found no matching `/tmp` entries | n1–n4: 2; n5, n5c, n6: 1; driver: 0 | `evidence/succ/r15sb-1327-negative.txt`, `-n4-run.txt`, `-n5-run.txt`, `-n5c-run.txt`, `-n6-run-moved.txt` |
| Round 7 reused driver tag: the same driver command again with tag `r15sb-1327`, with a caller sentinel (`retag-sentinel`) planted at `/tmp/afldb-r1-succ.tar` | `1327e108` | The driver STOPped at its preflight (`r15sb-1327-n4-run.txt exists`). No evidence file of the tag was opened, moved or removed, and nothing was planted; by then the driver had only read itself and the harness to hash them. d0 did not run. The seven saved `r15sb-1327-*` files have the same sha256, device:inode and link count (1) before and after. This transcript is excluded from both lists, unlike round 6, where the "before" list hashed it while it was being written. The sentinel kept its identity and sha256, the `/tmp` entries were the sentinel alone before and after, and the caller then removed its sentinel | driver 2 | `evidence/succ/r15sb-1327-retag.txt` |
| Round 6: `succ/succ-block-test.sh 6e3fd281 ea881863 8755136d r15sb-6e3f` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`) | `6e3fd281` (same block sha256 `4f9f0f0e…`, 4 lines; harness `eea19707…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 5 (c1, c2 and c3 reproduce their defects). `[RESERVE]`: the private file created on descriptor 11, `fstat` a regular empty file, identity from the descriptor; the fixed name made by `ln -T` with the same identity by name, and 2 links on the descriptor. The tar was written once through the descriptor from the r13 block's `SREV` (61440 bytes), and before c1 both names were still that file with 2 links. 13 directories recorded, 13 removed by an `rm` that returned 0 after a matching sample, 0 missing, left, failing or without a record. Both tar names removed after matching samples, with **0 links left on the created file**. Private directory removed. d1 `/tmp/afldb-r1-succ.RmJFdu` intact after cleanup, then `rm` returned 0 on it after a matching sample. Evidence bound before the verdict line (identity from descriptor 12, `cmp` equal), and again after it, since stdout shows PASS | 0 | `evidence/succ/r15sb-6e3f-run.txt`, `-caller.txt` |
| Round 6 negative checks: `succ/succ-negative-checks.sh 6e3fd281 ea881863 8755136d r15sb-6e3f r15sb-6e3f <round 4 copy>` (`evidence/succ/r15sb-6e3f-negative.txt`; the caller's lines placing the round 4 copy, sha256 `a6ff4900…`, and removing it afterwards are now in the saved log) | `6e3fd281` | *(Corrected after Astra at `a0141fcc`. This row first said every planted object was created exclusively and removed only if it still had the identity recorded at its creation. That was too broad. The round 6 driver wrote to n2's file and the n4 and n6 replacements before checking their type, and wrote the n5 marker by name. Its FIFO and directory identities were samples by name after creation, and its `rm -rf` checked only the top-level directory. Round 7 fixes the first two.)* All six removals reported `yes`, and the driver's private directory was removed. **n1** reused RID: STOP, evidence sha256 `4550ab04…` unchanged, no tar or private directory left. **n2** regular file at the tar path: STOP, `operator-tar` untouched, no evidence file. **n3** FIFO there: STOP at once, FIFO untouched. **n4** a watcher saw a non-empty tar, removed the fixed name and created `intruder` there. The harness detected the replacement by its post-write check and STOPped; the write had gone to the created file through its descriptor, and the replacement was left in place. *(Corrected: this row said the watcher acted "during the write". It may have acted after `git archive` returned.)* **n5** the watcher moved v1's staging directory into the driver's private directory once `x` existed and made an `intruder` replacement: FAIL, exit 1 (v1 fails; 1 directory failing the identity check, 12 removed); replacement intact. **n5c, contrast:** the round 4 harness under the same watcher removed the replacement (`GONE`, removed 13, bad 0), so Astra's round 4 MED is reproduced again. This time the watcher acted while the v1 block was still running, so v1 also failed and the round 4 run exited 1. In round 5 the watcher acted later, and the round 4 run passed with exit 0. **n6** the watcher added `r15sb-6e3f-n6-run-moved.txt` with `ln -T`, removed the harness's name and created `intruder` there: FAIL (`evidence-bound=no`), exit 1. The replacement holds only `intruder`, and the moved name holds the run's 133 lines with the FAIL verdict last | n1–n4: 2; n5, n5c, n6: 1; driver: 0 | `evidence/succ/r15sb-6e3f-negative.txt`, `-n4-run.txt`, `-n5-run.txt`, `-n5c-run.txt`, `-n6-run-moved.txt` |
| Round 6 reused driver tag (Astra's MED 2): the same driver command again with tag `r15sb-6e3f` | `6e3fd281` | STOP at the preflight (`r15sb-6e3f-n4-run.txt exists: use a new tag`), before any evidence file of the tag was opened, moved or removed and before anything was planted. *(Corrected: this row said "before anything is opened". The driver had already read itself and the harness to hash them.)* The sha256 of every saved `r15sb-6e3f-*` file is identical before and after. The "before" list also hashes the record file itself while it was being written, and the "after" list omits it. Nothing was left in `/tmp` | driver 2 | `evidence/succ/r15sb-6e3f-retag.txt` |
| Round 5: `succ/succ-block-test.sh ee5a9daa ea881863 8755136d r15sb-ee5a` (Git Bash, workstation, clone `/d/dev/afldb`) | `ee5a9daa` (same block sha256 `4f9f0f0e…`, 4 lines; harness `e30dcfd5…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 4 (c1, c2 and c3 reproduce their defects). Each block run's transcript shows `HARNESS-MK` immediately after creation, before the block's next output (in v4, once per copy). 13 directories recorded, 13 removed by an `rm` that returned 0 after a matching identity sample, 0 missing, 0 left, 0 failing the checks, 0 reports without a record. The fixed tar name was linked to the private file (links 2) and stayed that file through both writes; it and the private directory were removed. (The private file's identity was a by-name sample taken after the subshell that created it had exited, so it did not show the sampled file was the created one: Astra's MED 1 at `59647fda`, fixed in round 6.) d1 `/tmp/afldb-r1-succ.iVA8ga` was present after cleanup with its creation identity, then removed. No evidence write error; the evidence file holds exactly the lines written | 0 | `evidence/succ/r15sb-ee5a-run.txt`, `-caller.txt` |
| Round 5 negative checks: `succ/succ-negative-checks.sh ee5a9daa ea881863 8755136d r15sb-ee5a r15sb-ee5a <round 4 copy>` (`evidence/succ/r15sb-ee5a-negative.txt`) | `ee5a9daa` | **n1** reused RID: STOP, evidence sha256 `c52c1624…` unchanged, no tar or private directory left. **n2** regular file at the tar path: STOP, content untouched, no evidence file. **n3** FIFO there: STOP at once, FIFO untouched. **n4** a watcher replaced the tar once it was non-empty: STOP by the post-write check (corrected: "after its first write"); the replacement (`intruder`) left in place; nothing else left. **n5 (the MED)** a watcher moved v1's staging directory aside once its `x` subdirectory existed and made a replacement with an `intruder` marker: the run FAILs (exit 1; v1 fails; 1 directory failing the identity check, 12 removed); the replacement is still present with its marker. **n5c, contrast:** the round 4 harness (`a6ff4900…`, a temporary copy of the `8e367156` file that the caller placed beside the driver and reports removing afterwards; the saved round 5 transcript does not show that step, and round 6 records it in the saved log) under the same watcher reports `PASS 12/12`, exit 0, and **removed the replacement**: Astra's MED reproduced. **n6 (the evidence LOW)** a watcher moved the evidence file aside after v1's line and wrote a new file at its name: the run FAILs (`evidence-bound=no`, exit 1); the new file still holds only `intruder`; every later line, including the FAIL verdict, went to the moved file (`r15sb-ee5a-n6-run-moved.txt`, 133 lines). Each check removed only the objects it planted or moved | n1–n4: 2; n5, n6: 1; n5c: 0 (all as expected) | `evidence/succ/r15sb-ee5a-negative.txt`, `r15sb-ee5a-n4-run.txt`, `-n5-run.txt`, `-n5c-run.txt`, `-n6-run-moved.txt` |
| Round 4: `succ/succ-block-test.sh 8e367156 ea881863 8755136d r15sb-8e36` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `8e367156` (same block sha256 `4f9f0f0e…`, 4 lines; harness `a6ff4900…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 3 (c1, c2 and c3 reproduce their defects); tar identity recorded at creation and unchanged through both archive writes; 13 reported directories, 13 with `rm` returning 0 after a matching identity sample (wording corrected in round 6: that shows `rm` succeeded, not that it removed that object), 0 missing, 0 left, 0 failing the checks; tar `rm` returned 0 after a matching sample; d1 stand-in `/tmp/afldb-r1-succ.75iKBK` present with unchanged identity after cleanup, then removed (`rm` succeeded), recorded path cleared | 0 | `evidence/succ/r15sb-8e36-run.txt`, `-caller.txt` |
| Round 4 negative checks (`evidence/succ/r15sb-8e36-negative.txt`) | `8e367156` | **n1** reused RID `r15sb-8e36`: STOP, evidence sha256 `3675da7b…` unchanged, no tar left. **n2** regular file already at the tar path: STOP, content untouched, no evidence file. **n3** FIFO already there: STOP at once, FIFO untouched, no evidence file. **n4 (new, the MED)**: a separate watcher replaced the tar with a new file of the same name after v3's archive write; the harness detected the identity change before c1's write and STOPped: the replacement was neither written nor removed (content `intruder` intact), and no staging directory was left (`evidence/succ/r15sb-n4-run.txt`). n4 shows the re-check catching a replacement made before it; it cannot show the residual window between a re-check and the action | 2 each (expected) | `evidence/succ/r15sb-8e36-negative.txt`, `r15sb-n4-run.txt` |
| Round 3: `succ/succ-block-test.sh 3d18b610 ea881863 8755136d r15sb-3d18` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `3d18b610` (same block sha256, 4 lines; harness `d6775800…`) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`, every scenario as in round 2 (c1, c2 and c3 reproduce their defects); 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; d1 stand-in `/tmp/afldb-r1-succ.YXHuSn` present after cleanup, then removed by its recorded path, recorded path cleared | 0 | `evidence/succ/r15sb-3d18-run.txt`, `-caller.txt` |
| Round 3 negative checks, the same command (`evidence/succ/r15sb-3d18-negative.txt`) | `3d18b610` | **n1** reused RID `r15sb-3d18`: STOP, the evidence file's sha256 `48adfb9b…` unchanged, no tar left. **n2** a regular file already at `/tmp/afldb-r1-succ.tar`: STOP, its content untouched, no evidence file. **n3** a FIFO already there: STOP at once (no hang), FIFO untouched, no evidence file | 2 each (expected) | `evidence/succ/r15sb-3d18-negative.txt` |
| Round 2: `succ/succ-block-test.sh 4274d717 ea881863 8755136d r15sb-4274` (Git Bash 5.3.15, workstation, clone `/d/dev/afldb`, GNU find 4.11.0) | `4274d717` (block sha256 `4f9f0f0eec9f7046a9c0cc4f95de9901ff320d9f5f8ad545dc5c1cc5b5d5b8ed`, 4 lines) | `SUCC BLOCK TESTS RESULT PASS scenarios=12 pass=12 fail=0`. v1 VERIFIED rc 0; v2, v3 STOP rc 1 with no `OK`; v4 VERIFIED then STOP, rc 1 unset; v5, v6, v7, v8 four `OK` then STOP rc 1 unset; **c1 (r13 block, failed archive), c2 (r14 block, digest exits 1 after the true text) and c3 (r14 block, enumeration exits 1 after the true text): `SUCC VERIFIED` rc 0, the defects reproduced**; 13 reported directories, 13 removed, 0 left, 0 failing ownership checks, reserved tar removed; **d1 the mid-run stand-in `/tmp/afldb-r1-succ.bpVUu3` present and intact after cleanup**, then removed by its recorded path | 0 | `evidence/succ/r15sb-4274-*` |
| Round 1: the same command at `63cdcaac`, RID `r15sb-63cd` | `63cdcaac` (same block sha256) | `PASS scenarios=11 pass=11 fail=0` (no d1); 13 reported, 13 removed, 0 left | 0 | `evidence/succ/r15sb-63cd-*` |

**Not re-run, and why.** Round 7 changes only the negative-check driver and record wording. Round 6 changes only the harness, the negative-check driver and record wording. Round 5 changes only the harness, adds the negative-check driver and changes record wording; round 4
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
* Astra's re-review at `148e79b8` closed both round 4 LOW items and raised one MED and two LOW; round 5 addressed those.
* Astra's re-review at `59647fda` confirmed the round 5 saved PASS and negative outcomes and raised two MED (the private tar file's
  first identity; the driver's tag reuse) and wording points; round 6 addressed those.
* Astra's re-review at `a0141fcc` closed MED 1 (both harness files) and MED 2 (saved-tag reuse), and raised one MED in the
  negative driver and one LOW on timing wording. Round 7 addresses those; Astra closed the MED at `378a9c65` after checking the delivered code and hashes and reading the
  retained results, without rerunning them (see "Astra's verdict at `378a9c65`"). In round 7 the driver plants
  every regular file through `new_file`. That is a noclobber open on a kept descriptor, kept only if `fstat` reports a regular
  empty file with one link, before anything is written; otherwise the descriptor is closed with nothing written and nothing
  removed. Bash opens an existing non-regular object without `O_EXCL` and refuses an existing regular file, so that result
  shows the open created the file (Astra's reading of `redir.c` at `a0141fcc`). The planted files are n2's file, n4's and n6's
  replacements, n5's marker and the watcher logs. d0 shows the check refusing `/dev/null`, which a noclobber open does open. It
  cannot show a non-regular object planted at a driver name in the interval between the existence check and the open. Such an
  object would be refused the same way, except a FIFO, which would block the open, with nothing written. Files are removed only
  by `rm -f` and the driver's own directories only by `rmdir`.
* Windows in the **negative driver** (round 7 states them; Residuals (a) gives the general limit). n3's FIFO (`mkfifo`) and n5's
  replacement directories (`mkdir`) are created exclusively, but their identity is a sample by name after creation. The same
  holds for the driver's private directory (`mktemp -d`) and for each staging directory a watcher moves into it (sampled after
  `mv -T`). The one recursive removal left is `rm -rf` of those moved staging directories, `n5-aside` and `n5c-aside`, inside
  the driver's private directory. Their contents were created by the harness's block, not the driver, and only the top-level
  identity is checked, so a same-user process that changes their contents meanwhile has those contents removed too. In
  round 7 each target was inside that run's private directory, and the n5 one had the harness recorder's creation identity.
  Watcher logs are read back by name, so a same-user process that rewrites a log can change which identity the driver
  removes. Every removal still requires a matching sample.
* Windows that round 6 narrows and does not close. Bash can write a file through a kept descriptor and `fstat` it, but it cannot
  create or remove a directory through a handle, and `rm` and `ln` resolve names. Each window needs a process allowed to replace
  the entry (the same user, or root):
  (a) **Every directory's** first identity is a sample by name taken just after `mktemp` has created it under a fresh random
  name. That covers each staging directory (the recorder), the d1 stand-in (its creating process) and the harness's private
  directory `/tmp/afldb-r15h.XXXXXX`. It also covers the negative driver's private directory `/tmp/afldb-r16n.XXXXXX`, its n3
  FIFO (`mkfifo`), its n5 and n5c replacement directories (`mkdir`), and the staging directories its n5 watchers move aside
  (sampled after `mv -T`). On Git Bash the sample starts a `stat` process, so the interval is a process start, not an instant.
  A process that finds the new name and replaces the object within it is recorded as the created object and can later be
  removed. How it is removed differs. The harness removes a staging directory and d1 with `rm -rf`, and its private directory
  only with `rmdir`, so only when empty. The driver removes its FIFO with `rm -f`, its replacement directories and its private
  directory with `rmdir`, and the moved staging directories with `rm -rf` after a top-level check only (see the negative-driver
  residual above). n5's
  watcher acts after the block's `mkdir x`, well after the sample, so it does not test this interval. *Files* are not in this
  window: the tar's private file and the evidence file take their identity from the descriptor that created them.
  (b) After any matching re-check, a replacement made before the `rm` or `ln` that follows can still be removed or linked. In
  particular, `ln -T` links whatever the private *name* resolves to. A same-user process that replaces that name between the
  create and the `ln` gets its file linked; the claim check then finds the fixed name's identity differs from the descriptor's,
  so the run STOPs and leaves the fixed name in place. The same sampling limit applies between the pre-c1 check and the r13
  block opening the fixed name for extraction: a replacement made in that interval is what c1 reads.
  (c) For a directory, `rm` returning 0 after a matching sample does not show that `rm` removed that object: `rm -f` also succeeds
  if the name has gone. For the tar this is closed: the created file's link count, read from its descriptor, must fall to 0.
  (d) The private directory and the private file's name are protected only by their location. `mktemp -d` asks for mode 0700,
  but Git Bash mounts `/tmp` `noacl`, so the mode bits are not Windows ACLs. On the workstation `/tmp` is the user's own
  `AppData\Local\Temp`, whose Windows ACL keeps out other users, not the same user. The same user can replace the private entry
  (Astra at `59647fda`); (a) and (b) say what follows.
* The harness never opens the tar by its fixed name: `ln -T` fails on an existing object of any type, a FIFO included, and the
  write goes through the creating descriptor. The c1 contrast's r13 block *does* read the fixed name, for extraction, as the
  scenario requires (see the c1 note above). The evidence file and the private file are created with noclobber after an
  existence check. A non-regular object created at either path in the instant between the check and the create would be opened
  without `O_EXCL`; `fstat` then reports it as not a new regular file, so the harness STOPs and leaves it in place. A FIFO made
  in that instant would block the open before that check runs.
* A saved PASS line stands only with caller exit 0. The verdict line goes to the evidence file before the second binding check,
  so a failure there (a write error, or a replacement after the first check) leaves a PASS line in the file with exit 1, and
  stdout then shows `RESULT FAIL`. The second check's last identity sample is the harness's last look at the file. It comes
  before the stdout `RESULT PASS` line, before `exit 0` and before the `EXIT` trap's cleanup, so the binding is established at
  those samples, not at exit (corrected after Astra at `a0141fcc`: this said "after the harness has exited"). A replacement made
  after that last sample is outside what the harness can see. The caller records the exit, and the evidence commit records the
  bytes.
