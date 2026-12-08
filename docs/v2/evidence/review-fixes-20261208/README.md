# Review fixes, 8 Dec 2026: ISSUE-387 installer (C-01) and `r1-m119-migrate.sh` (B-01)

Source: the independent review [REVIEW.md](../review-cand5-repin-20261208/REVIEW.md). That file is committed unchanged and stays the
record of what was assessed. **Its PASS covers the bytes it names (`95cb6bb4`, installer `112d65c2…`), not the bytes below.** Its
qualifications still stand: for most Part B scripts it read changed lines only; 23 Part A test files were checked structurally; and
`TREE_APP` (`a8c3623f…`), `TREE_APP_DEV` at `0fed73d1`, PREP and the seven bound-tool sha256 values of PINS §2a were **not
independently re-derived** (REVIEW.md §2 "Not re-derived"). Nothing here re-derives them either.

Owner authority for this pass: scoped edits, local commits and tests in a fresh disposable workspace on streamanator. Nothing was
installed, pushed, deployed or run against production or DEV services. The real `~/afldb-ops` was only hashed.

## 1. Revisions

| Item | Value |
|---|---|
| Release candidate (unchanged) | `24a21815706dbff29991bb2bdd32cab253f498db` |
| Operational packet scripts, as reviewed | `SREV4` `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e`, manifest `71bac8c4…6d74392` |
| Operational packet scripts, revised | `SREV4` **`0da4fe661c6d6700753ddcb97b0d1dac35ec1589`**, manifest **`64592b3393afb5a49d548457eb79c674f474104013ea5c56ce2a03134dc1a199`** |
| Tested revision T (RUNBOOK and PINS re-pinned) | `09e12366faeceb0fc887f8536e4382c2671dc9e0` |
| Changed packet member | `r1-m119-migrate.sh` only: `512c4080…` → `affbd55a7969f3fcb708cb2d41f71ea0a33658cc760f3ea438802d41462eab73` ([REVIEWFIX.diff](REVIEWFIX.diff)) |
| Installer, as reviewed and as approved | `i387-install.sh` sha256 `112d65c26b368826fa47c6a83c5412d557c0e1bdfbfe09afd4e00e3d169ba9fc` |
| Installer, revision 2 | sha256 **`435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff`** (LF bytes, as in git) |
| Unchanged pins | gate `50f27a21…adc96d6fc`; new script `8e3afb35…e8954c56` (`deploy/afldb-settle-check.sh` at `c9edcd15`); old kit `c6467ff4…2b224896` |

The release candidate's SHA and the packet's SHA are different things: `24a21815` is the application commit to be built;
`0da4fe66` is the commit holding the operator scripts that would run that release. Only the second moved.

Pins recalculated: `scripts/SHA256SUMS` (one line), RUNBOOK §0 (`SREV4`, the manifest digest twice), RUNBOOK history and §5,
PINS §5 and §3. Re-checked at `0da4fe66`: `P_ACCEPT` `9e57adfe…`, `P_PHASE4` `d08e6ab0…`, `P_BACKUP` `e3a68821…`, `P_OWNERCHECKS`
`70d05b10…` (the manifest files hash the same as at `95cb6bb4`). No class C pin of PINS §2b depends on the scripts, so none moved.

## 2. C-01: the installer (revision 2)

What changed in [`i387-install.sh`](../owner-packet-20261208/i387-install.sh):

- The installed file and the **completed** backup are both checked against the old hash before anything is replaced. The backup
  is copied to a temporary name, hashed, synced, linked to its final name without overwriting, and hashed again.
- The replacement is staged beside the installed file, hashed, and given the installed file's mode; its owner must equal the
  installed file's. It goes live by **one rename** in the same directory.
- Rollback checks the backup before using it and the restored file afterwards.
- Every failed check exits non-zero, and every exit prints `INSTALLED NOW:` with the hash read from the installed file then.
- Exit codes: 0 installed; 2, 3, 4, 5, 6, 10 nothing changed; 7 rolled back to the verified old kit; 9 rollback failed or impossible.
- Also: C-02 (minute checked before the backup and again before the rename; a stop before the rename removes this run's own
  copy), C-03 (crontab line required before; crontab hash compared after; a wrong deliberate-test exit rolls back), C-04 (the test
  rig is built and checked before the install), C-05 (`GATE_SHA` is a literal), C-06 (the gate must also exit 0).
- New hardening: a live run clears `FROM`, `AFTER` and `AFLDB_OPS_DIR` before calling the gate, so an inherited variable cannot
  point the gate elsewhere.

**Behaviour change the owner should know:** if the deliberate test does not exit 1 with a gap finding, revision 2 rolls back to
the old kit automatically (exit 7). The first form printed the exit and left the new script in place.

**Test: the actual installer on disposable files.** [`i387/install-test-host.sh`](i387/install-test-host.sh) runs the installer's
own bytes against fixture directories on streamanator. Faults come from `cp`, `mv`, `date` and `crontab` shims on `PATH`; the
installer is not modified. Run from git at `0da4fe66`: [`i387/rf-i387-dry2-run.txt`](i387/rf-i387-dry2-run.txt),
**119 passed, 0 failed**, ssh exit 0, workspace removed. Each `RECORD` line carries the exit code and the before and after
sha256, owner, mode and inode.

| Scenario | Exit | Result |
|---|---|---|
| S1 success | 0 | new script installed, owner and mode kept, new inode; backup is the exact old bytes; a concurrent reader saw only the old and the new hash |
| S2 backup copy fails | 6 | installed file: same bytes, owner, mode and inode; no copy left |
| S3 backup silently truncated | 6 | the same |
| S4a wrong uploaded file | 2 | untouched |
| S4b staged copy truncated | 5 | untouched |
| S5 corrupted right after the rename | 7 | rolled back to the exact old bytes; backup kept |
| S6 deliberate test's alarm fails | 7 | rolled back to the exact old bytes |
| S7 rollback rename fails | 9 | `ROLLBACK FAILED`; reports the unknown bytes with their real hash |
| S8 backup damaged before rollback | 9 | `ROLLBACK NOT ATTEMPTED`; the damaged backup is not copied anywhere |
| S9, S13 gate NO-GO | 10 | untouched |
| S10, S10b, S10c minute :15–:19 | 10, 4, 4 | untouched; the re-run then installs (not blocked by G1) |
| S11 crontab line differs | 3 | untouched |
| S12 rig cannot be made | 5 | untouched; no real `ssh` |

The real `~/afldb-ops` kit, logs, crontab and pre-387 count hashed the same before and after.

**Limits.** The live branch (literal `/home/arm/afldb-ops`, the gate with cleared variables) was read, not run: running it means
running the install. The real `alarm-email.sh` was not called. Durability across power loss was not tested.

## 3. B-01 and B-02: `r1-m119-migrate.sh`

- **B-01:** `verify` now runs `r1_sitting_date` first. The header and RUNBOOK row 5a say so.
- **B-02:** `apply` accepts a backup directory only directly under `/home/arm/backups`, whose one file is a regular
  `afldb_prod-*.dump` that `pg_restore --list` names.

**Test:** [`rehearsal/m119/m119-host.sh`](../release-18a018d6-successor-20261201/rehearsal/m119/m119-host.sh) at `0da4fe66`, on an
isolated PostgreSQL 16 cluster restored from the 7 Dec production dump:
[`rf-m119-dry1-run.txt`](../release-18a018d6-successor-20261201/evidence/m119/rf-m119-dry1-run.txt), **42 passed, 0 failed**
(29 before), secret scan 0.

| Case (section 5 runs `main()` as `bash -s -- verify < script`) | Result |
|---|---|
| Shipped bytes, undated | exit 1, `STOP sitting date PENDING`, **0 psql calls** |
| Control: the same copy without the gate line | reaches the client, 1 psql call (the detector works) |
| Fixture dated another day | `STOP today is …`, 0 psql calls |
| Valid path: fixture dated today, real `psql`, 119 state | `PASS sitting date`, `PASS the 119 state`, `M119 RESULT VERIFIED`, exit 0 |
| B-02: a copy of the real backup outside the root; a hand-made directory; a non-dump `.dump` | three STOPs before the status read; still the 118 state |
| B-04: the runner's refusals | now matched on the runner's own `ERROR:` text |

The fixture copies differ from the shipped script in the identity line, the path line and the `SITTING_DATE` literal only; the
harness counts the differing lines.

**B-05 stays open (recorded separately, as asked).** `main()` in `backup` and `apply` mode still has no database-backed run: both
need the root-owned access-hold lease, which streamanator's `arm` cannot make. Their order is covered by text checks in
`rehearse-d4.sh` and the lease block by the phase 4 container harness. `verify` mode's `main()` now has a database-backed run.

## 4. Packet harnesses at T `09e12366`

All four read the packet from git at T; evidence under `release-18a018d6-successor-20261201/evidence/`.

| Harness | Run file | Result (re-pin result at `d78cd80f`) |
|---|---|---|
| §0 staging block | `succ4/rf-succ4-1-run.txt` | 13 of 13 (13/13) |
| Printed rows | `printed/rf-printed-1-run.txt` | 72 passed, 0 failed (72/0) |
| D4 rehearsal | `rehearsal/rf-reh-1-run.txt` | 474 passed, 0 failed, 0 skipped (473/0; +1 is the new `m119_vgate` text check) |
| Phase 4 containers | `phase4/rf-p4-1-run.txt` | 22 of 22 scenarios; residue 0 (22/22) |
| m119 real database | `m119/rf-m119-dry1-run.txt` (at `0da4fe66`; scripts identical at T) | 42 passed, 0 failed (29/0) |

Each run's secret scan found 0 matches. This session's m119 workspace (2.0 GB) was removed after the run; `/mnt/ssd` is 49% used.

## 5. Every LOW and INFO finding

| ID | Status | Evidence or remaining limit |
|---|---|---|
| A-01 | **Open, not fixed** | Application code at the pinned candidate. A fix is new application bytes after `24a21815`, which the owner pinned. Read-verified only, not reproduced. Belongs with ISSUE-384 |
| A-02 | **Open, not fixed** | The script being installed (`8e3afb35…`). A fix is a new script hash, new tests and a new install approval; it would also void tomorrow's approved install. Read-verified only. Belongs with ISSUE-387 |
| A-03 | Not fixed (INFO) | Host fact; streamanator ran these harnesses on bash 5.2 |
| A-04, A-06 | Not fixed (INFO) | Wording in application files at the candidate; a change adds application bytes the release does not carry |
| A-05 | No action (INFO) | A platform fact. The suites were not rerun in this pass |
| B-01 | **Fixed**, tested | §3 |
| B-02 | **Fixed**, tested | §3 |
| B-03 | **Fixed** | RUNBOOK row 4 now names `…-24a21815-…`, as `r1-rawhead.sh` writes |
| B-04 | **Fixed**, tested | §3 |
| B-05 | **Open** (INFO) | §3 |
| B-06 | No change (INFO) | Live dependency: a migration merged to `main` before the sitting blocks row 5a. `git diff --name-status 24a21815 09e12366 -- src/db/migrations` is empty |
| B-07 | **Fixed** (wording) | PINS §1 now says the `a21eeb05` roles are history |
| B-08 | No change (INFO) | R6 is outside this release |
| C-01 | **Fixed**, tested | §2 |
| C-02 to C-06 | **Fixed**, tested | §2 (S10 to S12; C-05 and C-06 by reading and S9) |

## 6. Does the 8 Dec install approval cover revision 2?

The approval (owner-packet README §6, verbatim): "I approve the documented install after the Wednesday 9 December 03:10 AEDT pull
completes, provided the recorded gate prints GO and the target and script match the reviewed packet."

It names no installer hash. It does name "the documented install" (closeout §9: `cp -p` the old kit aside, copy the new script
over it, deliberate test, manual rollback) and "the reviewed packet". Revision 2 keeps the gate, the target, both pinned hashes and
the same steps, but it replaces by rename, makes the backup differently, and rolls back by itself after a failed deliberate test.
Those are new bytes and a changed mechanism, and the only review that passed an installer passed `112d65c2…`. **I do not treat the
approval as covering revision 2.** Replacement approval, for the owner to give or refuse:

> I approve installing ISSUE-387 option B with the revised installer `docs/v2/evidence/owner-packet-20261208/i387-install.sh`,
> sha256 `435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff` (commit `0da4fe66`), in place of the first form
> `112d65c2…`, after the Wednesday 9 December 03:10 AEDT pull completes, provided the recorded gate
> (`50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc`) prints GO, the installed file is the old kit `c6467ff4…`
> and the script installed is `8e3afb35…`. I accept that the installer restores the old kit by itself if its replacement check or
> its deliberate test fails.

The timing gates are unchanged: the 9 Dec 03:10 AEDT pull must end `rc=0` and the gate must print `VERDICT GO`. The production
release stays behind its own, separate approval; nothing here moves it.

## 7. Independent re-review

[RE-REVIEW.md](RE-REVIEW.md): a separate reviewer with no part in the fixes, read-only, on `0da4fe66` and `09e12366`.
**Verdict for the changed bytes: PASS. C-01: CLOSED. B-01: CLOSED.** No CRIT, HIGH or MED. It re-derived the manifest
(`64592b33…`, 14 members), confirmed only `r1-m119-migrate.sh` and `SHA256SUMS` differ from `95cb6bb4`, that CAND is unchanged in
every script, that the 119-state and lease blocks are still identical, and that the installer's three pins are the real hashes.
Its limits: it read the two run outputs by pattern, RUNBOOK and PINS as diff plus targeted lines, and could not show live-mode
behaviour by reading.

Its findings are **open; none was fixed**, because any installer edit is new bytes that this re-review would not cover:

| ID | Grade | Finding |
|---|---|---|
| R-01 | LOW | No signal trap. A killed run after the backup is linked leaves the copy and staged file with no report, and gate G1 then blocks a re-run until hand cleanup; a kill after the rename leaves the new script installed and untested with no `INSTALLED NOW` line. The installed file is never partial. The header's "every exit" wording overstates |
| R-02 | LOW | The rehearsal seam is switched by an environment variable. An inherited `I387_REHEARSAL_DIR` would send a "live" run to disposable files and end `INSTALLED`, exit 0, with only the banner saying REHEARSAL. **For the live run: start it with `env -u I387_REHEARSAL_DIR -u I387_REHEARSAL_FROM bash …` and require the first line not to say REHEARSAL** |
| R-03 | LOW | Harness case S14 aims the installer at the real `~/afldb-ops` and relies on the check under test to refuse. Do not rerun the harness after the 9 Dec pull without removing that case |
| R-04 | INFO | The crontab check is a substring match (a commented-out line passes); same as the first form |
| R-05 | INFO | Installer reads the local minute, the gate the UTC minute; equal for whole-hour offsets (AEDT is) |
| R-06 | INFO | Exit 9 "not attempted" can occur with the old kit still installed; the `INSTALLED NOW` line is still true |
| R-07 | INFO | A partly failed `mkdir -p` can leave a partial rig; a failed `sync` is reported as "does not verify" |
| R-08 | INFO | Harness gaps: live branch, `ln` failure, outright rename failure, the pre-rename re-check, a crontab change mid-run, and the installer's own step-1 preconditions behind the gate are not exercised; atomicity rests on 121 reader samples |
| R-09 | INFO | RUNBOOK and PINS at T link to this README, which entered git one commit later |
| R-10 | INFO | m119 section 5 runs the shipped bytes with the path of DEV's `.env`; it is not read only because the gate under test stops first |
| R-11 | INFO | `verify` now works only on the sitting day, while two STOP texts still say "run verify" |

