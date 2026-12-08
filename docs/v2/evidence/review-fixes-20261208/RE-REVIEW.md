# Focused re-review: review fixes of 8 Dec 2026 (C-01, B-01 and the LOW findings)

## 1. Header

- Reviewer: Claude Fable 5.2 (`claude-fable-5-2`), a fresh subagent with no part in writing the fixes. No further agent was spawned.
- Date: 8 Dec 2026 (AEDT). No clock time was captured.
- Read-only. The only file written is this one. Nothing was committed. No test, script, npm, SSH, `wsl`, `lxc` or SQL command was run.
- Revisions: `SREV4` `0da4fe661c6d6700753ddcb97b0d1dac35ec1589`; tested revision T `09e12366faeceb0fc887f8536e4382c2671dc9e0` (the
  working tree's `HEAD`). Bases: `95617b27` (branch parent) and `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e` (the earlier reviewed scripts).
- Commands: `git rev-parse`, `git status --short`, `git diff` (`--stat`, `--name-status`, per path), `git show <rev>:<path>`,
  `git grep`, `git ls-tree`, `git log`, `sha256sum` on git blobs, `bash -n` on git blobs; native Read and Grep. The commands were
  run on the launching agent's brief; I did not see the owner's authorisation myself.
- The earlier record `docs/v2/evidence/review-cand5-repin-20261208/REVIEW.md` was read in full and not changed. Its PASS was not relied on.

**Coverage limits, stated first.**

- Read in full: `i387-install.sh` (revision 2, blob sha256 `435e7245…abff`), its first form at `95617b27` (`112d65c2…`),
  `install-gate.sh`, `install-test-host.sh`, `install-test-run.sh`, `r1-m119-migrate.sh` at `0da4fe66` (`affbd55a…`),
  `rehearsal/m119/m119-host.sh`, `REVIEWFIX.diff`, `deploy/afldb-settle-check.sh` at `c9edcd15`.
- Read as a diff only (`95617b27..09e12366`): `RUNBOOK.md`, `PINS.md`, `rehearsal/rehearse-d4.sh`. In `RUNBOOK.md` I also read lines
  8-12, 170-178, the tail of row 5a, and every line that names `95cb6bb4`, `71bac8c4`, `0da4fe66`, `64592b33` or the raw-head baseline.
  The rest of both documents was not re-read.
- Not read in full: the two run outputs `rf-i387-dry2-run.txt` and `rf-m119-dry1-run.txt`. I read their header lines and every
  PASS, FAIL, RECORD and RESULT line by pattern. They are the producer's claims and were not used as proof of anything I could read in code.
- Not read: `rehearsal/m119/m119-run.sh`, `docs/v2/evidence/review-fixes-20261208/README.md` (untracked, not part of T), the four
  untracked `rf-*` outputs under `evidence/phase4`, `printed`, `rehearsal` and `succ4` (one line of `rf-reh-1-run.txt` was matched by pattern).
- `/home/arm/afldb-ops/alarm-email.sh`, the real crontab and the host's file systems are not in the repository.

## 2. Findings

No CRIT, HIGH or MED finding.

| ID | Grade | Location | Defect | Concrete failure scenario | Fix plan |
|---|---|---|---|---|---|
| R-01 | LOW | `i387-install.sh:28`, `:56-62`, header `:19-22` | The installer has no signal trap. `finish` is the only reporter, and it runs only on a coded exit. The header says every exit after the pins prints `INSTALLED NOW:` and that a failure in steps 0-3 needs no hand cleanup. Neither holds for a killed run. | The SSH session drops (SIGHUP) after `ln` at `:128` and before `:136`. The old kit is still installed and complete, but `state/afldb-settle-check.sh.pre-387` and the staged `.afldb-settle-check.sh.i387-new.<pid>` stay behind and nothing is reported. Every later run stops at gate G1 until the copy is removed by hand. If the kill lands after `:136`, the new script is installed and untested, with no `INSTALLED NOW` line. The installed file is never partial in either case (one rename). | Trap HUP, INT and TERM: before the rename call `unchanged`, after it call `rollback` or at least `finish` with a distinct code. Otherwise correct the header and tell the operator to run it under `nohup` or `setsid`. |
| R-02 | LOW | `i387-install.sh:35-40`, `:85`, `:156` | The rehearsal seam is switched by an environment variable alone and guards the live directory by a string comparison (`"$O" != "$LIVE_O"`). Only the banner at `:85` says REHEARSAL; the `RESULT` line and exit 0 are identical to a live install. | (a) A shell that still exports `I387_REHEARSAL_DIR` and `I387_REHEARSAL_FROM` runs the "live" command: it installs into the disposable directory and ends `RESULT INSTALLED and tested`, exit 0. Anything that reads only the last lines or the exit status takes it for the live install. (b) `I387_REHEARSAL_DIR=/home/arm/afldb-ops/` (trailing slash, or any alias) passes the string test; with a marker file present it would run a real install with the operator's `FROM`. That needs the marker to exist in the live directory, which nothing creates. | Refuse with `[ "$O" -ef "$LIVE_O" ]` as well as the string test. In rehearsal mode prefix `RESULT` and `INSTALLED NOW` with `REHEARSAL`. |
| R-03 | LOW | `install-test-host.sh:137` (S14) | The negative test points the installer at the real `/home/arm/afldb-ops` and relies on the very check under test to stop it. The assertion is the exit status 2 only. | With the present bytes the run stops at `:38` before anything is read. If the seam check ever regressed, S14 would run the installer against the live directory behind a gate whose `FROM` is two hours ago; on a day with a fresh good pull that is a real, unapproved install. | Test the refusal on a fixture (for example assert the STOP text with an alias of a fixture path), or make the harness's own PATH shims refuse any write under `$RO` before S14. |
| R-04 | INFO | `i387-install.sh:105` | The crontab precondition is a substring match (`grep -F`, no `-x`, no anchor). A commented-out line `# 17 * * * * AFLDB_ALARM_CMD=…` passes. | The first form used the same match, so this is not a regression, and gate G5 (a settle line under 90 minutes old) shows that cron is running the job. | Anchor the match to an active line (`grep -E '^17 \* …'` or `grep -Fx` against the full known line). |
| R-05 | INFO | `i387-install.sh:83`; `install-gate.sh:47` | The installer reads the local minute (`date +%M`); the gate reads the UTC minute. They agree only while the zone offset is a whole number of hours and no `TZ` with a 30 or 45 minute offset is inherited. | Not reachable with Australia/Melbourne or UTC. | Use `date -u +%M` in the installer as well. |
| R-06 | INFO | `i387-install.sh:73-74`, header `:24-25` | If the rename at `:136` fails outright and the backup is found damaged, the run ends `ROLLBACK NOT ATTEMPTED`, exit 9, while the old kit is in fact still installed. The header says 9 means "the installed file is NOT a verified old kit". | The `INSTALLED NOW` line is still truthful (it re-hashes the file), so the operator is not misled if that line is read, as the header instructs. | In `rollback`, test the installed file first: if it already verifies as the old kit, finish 7 without using the backup. |
| R-07 | INFO | `i387-install.sh:110`, `:120-121` | Two cosmetic points. A partly failed `mkdir -p` leaves a partial rig directory that `unchanged` does not remove (`MADE_T` is still 0). A failed `sync "$STG"` is reported as "the staged replacement does not verify". | Fail-closed in both cases; the leftover is a timestamped empty directory. | Set `MADE_T=1` before `mkdir`, guarded by the `[ ! -e "$T" ]` test; give `sync` its own message. |
| R-08 | INFO | `install-test-host.sh` (whole) | Gaps and weak assertions of the installer harness, listed in section 4 (question C). None hides a defect that I could find by reading. | See section 4. | Optional extra cases: `ln` failure, a failed rename (`mrc` not 0), a crontab that changes during the run, a pre-existing pre-387 copy with a gate stub that says GO. |
| R-09 | INFO | `RUNBOOK.md:49`, `PINS.md:161` at T; `RUNBOOK.md:41-42` | Both documents at T link to `../review-fixes-20261208/README.md`, which is not in T (it is an untracked file in the working tree). `RUNBOOK.md:41-42` still says "`SREV4` `95cb6bb4…` and the manifest `71bac8c4…` (§0)"; section 0 no longer holds those values (line 48 says they are superseded). | A reader of T alone finds a dead link; a reader of line 42 alone is sent to section 0 for values that are not there. | Commit the README with the record; drop "(§0)" from line 42 or mark the sentence as history. |
| R-10 | INFO | `m119-host.sh:4`, `:147` | Section 5 runs the shipped bytes with `hostname` answering `afldb-prod`, so `ENVF` is the DEV checkout's real `.env`. The header's claim that DEV's `.env` is not contacted holds only because the gate under test stops first. | With a regressed gate, `m119_dsn` would read DEV's `.env` and print its user, host, port and database name (not the password) into the evidence file before refusing the identity. | Accept as the cost of testing shipped bytes, and say in the header that the claim depends on the gate holding. |
| R-11 | INFO | `r1-m119-migrate.sh:250-252`, `:302`; `RUNBOOK.md` row 5a | After the fix, `verify` works only on the sitting date. The STOP texts at `:250-252` still say "run verify". | A failed apply examined the next day gets `STOP today is …` from `verify`. The header (`:26-28`) and row 5a state this, so the code and the documents agree; it is a consequence for the owner to know, not a defect. | None required. |

## 3. Status lines

**C-01: CLOSED.**

- Before the replacement: the installed file must be a regular non-link file with the old hash (`:99-100`); the backup is copied to a
  temporary name, must hash to `OLD_SHA` (`:125-126`), is synced (`:127`), is linked to its final name without overwriting (`:128`,
  `ln` without `-f`), and the completed backup is verified again for hash, owner and mode (`:130`). Each failure calls `unchanged 6`.
- The replacement is staged in the destination directory (`:46`, `:119`), verified for hash, owner and mode and synced (`:120`),
  all three files are re-hashed immediately before the rename (`:135`), and one `mv -T` in the same directory replaces the file
  (`:136`). The result is verified for hash, owner and mode (`:137`).
- Rollback verifies the backup before use (`:73-74`), stages and verifies the copy (`:75`), renames it (`:76`) and verifies the
  restored file after (`:78`). It reports 7 only on that verification and 9 otherwise (`:79-81`).
- Every failed check ends in `finish` with a non-zero code. `unchanged` and `rollback` cannot fall through: each path ends in
  `finish`, which exits. `finish` re-hashes the installed file for the `INSTALLED NOW` line, so that line cannot be stale.
- `unchanged` removes the backup only when `MADE_B=1`, which is set only after this run's own `ln` succeeded, and only while the
  installed file still verifies as the old kit (`:65-67`). A pre-existing copy is never removed. `finish` removes only `$STG`,
  `$BT` and `$RB`; `$BT` is a second link to the backup's inode, so removing it leaves `$B` intact.
- No unbound variable is reachable under `set -u`: `STG`, `BT`, `RB`, `MADE_B`, `MADE_T`, `own`, `mode` and `T` are set before the
  first `finish` call (`:46-49`, first call at `:91`); `cron_before` at `:95` precedes `:143`.
- Live mode clears `AFLDB_OPS_DIR`, `FROM` and `AFTER` for the gate (`:43`), which are the only variables the gate reads.
- The automatic rollback after a failed deliberate test restores, by one rename, the bytes that were installed before; the test
  itself writes only to the temporary state. I found no path where it does harm.
- Residual points are R-01, R-02 and R-06 (all LOW or INFO). None reopens the original defect: on every path the installed file is
  a complete old kit, a complete new script, or is reported with exit 9 and its real hash.

**B-01: CLOSED.** `main()` `:302` calls `r1_sitting_date "$SITTING_DATE" || exit 1` as the first command of the `verify` branch,
before `m119_state` (`:303`), which is the first `.env` read and the only connection. Before it `main()` runs only `hostname`, `id`
and `date` (`:283-284`). The header (`:11-12`, `:26-28`), `RUNBOOK.md:10`, `:46` and row 5a agree with the code. Harness section 5
proves it behaviourally: shipped bytes undated give the STOP and no client call (`m119-host.sh:147-149`); the mutant without the
gate line reaches the client once (`:152-154`), so the shim does detect a call; another-day and today's-date fixtures behave as
stated (`:155-160`). I found no flaw in how section 5 runs `main()`: `R1_LIB_ONLY` is unset in the subshell, the exported
`hostname` function is inherited by the child `bash -s`, the shim directory stays ahead of the PostgreSQL directory after
`main()` prepends only the node directory, each `sed` pattern matches exactly one line (`:129`, `:280`, `:274` of the script), and
the `4 5 6 6` line-count check would catch a pattern that failed to match. `rehearse-d4.sh` `m119_vgate` checks the branch text
and the count of three gate lines; its run output is untracked and not part of T.

- C-02: addressed. The minute is checked before any write (`:98`) and again before the rename (`:134`); a STOP after the backup removes this run's own copy, so a re-run is not blocked (harness S10b, S10c).
- C-03: addressed. A missing crontab line STOPs (`:105`); a crontab change during the run rolls back (`:143`); a deliberate-test exit other than 1, or no gap finding, rolls back (`:151-152`). R-04 notes the substring match.
- C-04: addressed. The rig directory, stub, seed line and pull-log copy are each checked, and the stub must be first on `PATH` before any `ssh` can run (`:110-117`).
- C-05: addressed. `GATE_SHA` is a literal (`:33`) and equals the gate file's hash.
- C-06: addressed. The gate must exit 0 and print the exact line `VERDICT GO` (`:90-91`).
- B-02: addressed, and I found no new false STOP. `m119_backup` prints `$BK/afldb-r1-m119-pre-<UTC>`, so `${bd%/*}` equals `M_BK` (`:208`, `:224`, `:280`). `SHA256SUMS` is written by `sha256sum <name>` in text mode, so `awk '{print $2}'` yields the bare name (`:219`, `:226`). The `pg_restore --list` test (`:228`) is the same construction as the one already in `m119_backup` (`:218`), sits inside an `&&`/`||` list so `set -e` and the ERR trap do not fire, and has no pipeline for `pipefail` to affect. Harness section 3a refuses three forged directories and then accepts the genuine one through the same printed-path flow.
- B-03: addressed. Row 4 names `r1-rawhead-baseline-24a21815-<SITTING_DATE>.json`, matching `RUNBOOK.md:247-248`.
- B-04: addressed. Both runner-refusal cases now require a non-zero exit other than the helper's 9 and the runner's own error text (`m119-host.sh:91`, `:97`).
- B-07: addressed. `PINS.md:22` marks sections 1, 2 and 2a as history.

No regression against the first form was found. The first form's crontab substring match is carried over unchanged (R-04).

## 4. Question C: what the installer harness shows and does not show

It does exercise the real bytes: `install-test-run.sh:15` ships the installer from git at T; the host printed `435e7245…abff`,
which is the blob hash I computed at `0da4fe66` and `09e12366`. The shipped `install-test-host.sh` hash `8ac9e43c…` equals the blob.

Assertions that would fail on the defect they name: S1 (install, hash, owner and mode, backup bytes), S2 and S3 (failed and
truncated backup: exit 6, identical bytes, same owner, mode and inode, no copy left), S4a and S4b (bad replacement refused), S5
and S6 (rollback to the exact old bytes, exit 7), S7 and S8 (unsuccessful or impossible rollback: exit 9, the real hash reported,
never "ROLLED BACK"), S10b, S10c, S11, S12.

Weak or limited:

- S1 "replaced by rename": a new inode shows a new file, not a single rename. The absence of a missing or partial window rests on
  121 samples by a concurrent reader, which is probabilistic.
- S14 asserts only exit 2, which a usage or pin failure also gives (and see R-03).
- `untouched` does not check that the rig directory under `<fixture>.tmp` was removed.
- S9 and S13 stop at the gate, so the installer's own preconditions at `:99-104` and `:106` are never reached by any case.

Not exercised by any case: the live-mode branch (`:42-43`, `env -u`, `/mnt/ssd/afldb/workspaces`), the real crontab and the real
`alarm-email.sh`; an `ln` failure (`:128`); a rename that fails outright; the re-check at `:135`; a crontab change during the run
(`:143`); an owner or mode mismatch; `sync` failures; a killed run (R-01).

## 5. Question F: pins re-derived from git objects

| Item | Result |
|---|---|
| (i) `scripts/SHA256SUMS` at `0da4fe66` | sha256 `64592b3393afb5a49d548457eb79c674f474104013ea5c56ce2a03134dc1a199`; all 14 member hashes recomputed and equal; the directory holds 15 entries. Same blob at `09e12366`. |
| (ii) `scripts/` `95cb6bb4..0da4fe66` | exactly `SHA256SUMS` and `r1-m119-migrate.sh` (`512c4080…` to `affbd55a…`). `0da4fe66..09e12366` changes nothing under `scripts/`, `rehearsal/` or the owner packet. |
| (iii) RUNBOOK section 0 at `09e12366` | `SREV4=0da4fe661c6d6700753ddcb97b0d1dac35ec1589` (`:87`) and the digest at `:90` and `:94`; also `:48`, `:300` and `PINS.md:161`. Consistent wherever stated as current. `95cb6bb4` and `71bac8c4` appear only as superseded or history (R-09 on `:41-42`). |
| (iv) CAND | `24a21815706dbff29991bb2bdd32cab253f498db` in m119, P1, P2, P3, P3b, P4 and ready as `CAND`, and in P5 and rollback as `R1_TOOLS_REV`. Unchanged. |
| (v) identical blocks | the 119-state block hashes to `fe434331…` in `r1-m119-migrate.sh` and `r1-p4-gate-promote.sh`; the r12 lease block to `44216fe9…` in P2, P3, P4, P5 and m119. Both equal the values the first review recorded. |
| (vi) installer pins | `NEW_SHA` `8e3afb35…54c56` = `deploy/afldb-settle-check.sh` at `c9edcd15`; `OLD_SHA` `c6467ff4…4896` = the backlog kit; `GATE_SHA` `50f27a21…d6fc` = `install-gate.sh`. All three match. |

`bash -n` passes for the installer, both installer harness scripts, `r1-m119-migrate.sh`, `m119-host.sh` and `rehearse-d4.sh` (git blobs at T).

## 6. What could not be verified by reading

- Live mode of the installer on `/home/arm/afldb-ops`: that its file system allows the hard link at `:128`, that `arm`'s primary
  group equals the installed file's group (otherwise the run stops at `:120-121`, changing nothing), and what the real
  `alarm-email.sh` does or writes when the deliberate test calls it with the stub `ssh` first on `PATH`.
- The real crontab text and the host's time zone.
- That the single `rename(2)` is what `mv -T` performs on the host (GNU coreutils 9.4 per the run output; it is, for a same-directory move, but I did not observe it).
- `r1-m119-migrate.sh` `main()` in `backup` and `apply` modes on production: no harness runs them (first review, B-05, still open).
  That `pg_restore` is on `PATH` in `apply` exactly as in `backup` follows from the code, not from an observation of production.
- Every claim in the two run outputs beyond what the code shows.

## 7. Verdict

For the changed bytes at `0da4fe66` and `09e12366`: no CRIT, HIGH or MED finding; three LOW (R-01, R-02, R-03) and eight INFO.
C-01 is closed and B-01 is closed. The installer is new bytes (`435e7245…`), so the 8 Dec owner approval of the first form
(`112d65c2…`) does not name them; that is an owner matter and outside this review.

RE-REVIEW VERDICT (changed bytes): PASS
