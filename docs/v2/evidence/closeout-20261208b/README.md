# Closeout continuation, 8 Dec 2026 (evening): ledger reconciled, ISSUE-387 live install handed off

Branch `claude/records-20261208`, continued from `012cf308`. Commits `0da4fe66`, `09e12366` and `012cf308` are unchanged
(this pass adds commits on top; nothing was amended). Release candidate: `24a21815706dbff29991bb2bdd32cab253f498db`, unchanged.

**Nothing was installed, pushed, merged, deployed or run against production.** On streamanator this pass read the monitor
kit's state, ran the read-only install gate once, and used one disposable directory (created and removed, §4). The real
`~/afldb-ops` was read and hashed only.

**The ISSUE-387 live install is PENDING.** It depends on the Wed 9 Dec 03:10 AEDT pull, which had not run when this pass ended
(8 Dec, about 17:15 AEDT). The operator's steps are in [I387-LIVE-INSTALL-HANDOFF.md](I387-LIVE-INSTALL-HANDOFF.md).

## 1. Owner instruction, 8 Dec 2026 (verbatim)

> Continue the AFLDB closeout from local branch claude/records-20261208 at 012cf308. Read the fix record and RE-REVIEW.md under
> docs/v2/evidence/review-fixes-20261208/. Preserve commits 0da4fe66, 09e12366 and 012cf308. Release candidate 24a21815 remains
> pinned.
>
> I approve ISSUE-387 option B using the revised installer at docs/v2/evidence/owner-packet-20261208/i387-install.sh from commit
> 0da4fe66, SHA-256 435e7245a73b5ca839eb8a032a015ef5edbbfa3df2c46b1584feb12e7357abff. This replaces the previous installer
> approval. I approve its built-in restoration of the verified old kit if the replacement check or deliberate test fails.
>
> For the attended live install on streamanator:
> - Verify the Wednesday 9 December 2026 03:10 AEDT pull completed with rc=0. Verify the gate SHA-256 is
>   50f27a21b215d36ad973ec0248c4e14d2140b52c7648b8a3635d2a1adc96d6fc and require VERDICT GO. Run outside minutes :15 through :19.
> - Match the installed old kit and proposed replacement against their full reviewed hashes, beginning c6467ff4 and 8e3afb35
>   respectively. Clear I387_REHEARSAL_DIR and I387_REHEARSAL_FROM from the installer environment. Verify the live target is
>   ~/afldb-ops and the first output line does not identify a rehearsal.
> - Use the reviewed installer once. If interrupted or if its result is uncertain, inspect the installed hash, backup and test
>   evidence before deciding what happened. Preserve the backup and avoid a blind retry. Leave the fault harness out of the live
>   procedure because R-03 targets the real ops directory.
> - Record the pull result, gate verdict, installer exit code, final installed hash and deliberate-test result. Check the issue's
>   remaining observation criteria before marking 387 resolved.
>
> Start work on the other open issues now while the pull is pending. Reconcile the current ledger with the local commits, then
> complete every independent fix, disposable check and release-preparation step already authorised. Keep A-01 and A-02 visible as
> follow-ups. Keep the 2027 opening and other dated checks on their agreed schedules.
>
> Hold pushes, PR publication, merges and production release execution for one consolidated approval. When all currently
> actionable work is done, report verified closures, the exact blocker or date for every remaining issue, and the commits ready to
> publish. If the session will end before the pull, leave an exact handoff for the operator and report the live install as
> pending.

This is the replacement approval that [review-fixes-20261208](../review-fixes-20261208/README.md) §6 asked for. The earlier
approval (owner packet §6) named the first installer form `112d65c2…` and is superseded for the install.

## 2. Ledger reconciled with the local commits

`IssuesIndex.md` and `issues.md` still described the state before the re-pin: CAND5 "proposed", a re-pin "work list", ISSUE-350
waiting for a date. What the commits and owner statements since then show, and what the trackers now say:

| Fact | Source | Was in the trackers? |
|---|---|---|
| D-R1 approved: CAND5 `24a21815` is the successor candidate | owner packet §1 (verbatim) | no: "proposed" in rows 351, 367, 376, 383, 384 |
| Re-pin done: migration-119 row 5a, rollback `--accept-schema-ahead`, TC_EVIDENCE, harness reruns; merged in PR #36 (`1b0b473d`) at `SREV4` `95cb6bb4` | `c692772a`, owner packet §7 | no: still a "work list" |
| Independent review of the CAND5 delta, the re-pinned packet and the installer: PASS, one MED (C-01) | `review-cand5-repin-20261208/REVIEW.md` (`012cf308`) | row 387 only |
| Review fixes: `SREV4` `0da4fe66`, manifest `64592b33…`, T `09e12366`; re-review PASS, C-01 and B-01 closed | `0da4fe66`, `09e12366`, `012cf308` | row 387 only; not row 351 |
| ISSUE-350: capture Fri 19 Feb 2027 kept, opening Tue 23 Feb 2027 11:00 AEDT confirmed | owner packet §5 (verbatim) | no: "next: owner confirms the opening date" |
| ISSUE-332 G0b: statement prepared for the owner's signature; not signed | owner packet §4 | partly ("owner's written record") |
| ISSUE-387: replacement approval of installer revision 2 | §1 above | no (new today) |
| PR #37 merged (`0cfb6a13` = `origin/main`); the three review-fix commits are local only | `git log`; `git fetch` 8 Dec 16:50 AEDT | no |

Open issues are unchanged at **11**: 332, 350, 351, 352, 357, 362, 367, 376, 383, 384, 387. **None met its closure criterion in
this pass, so none was closed.**

## 3. Checks made in this pass

**Pins the independent review did not re-derive** (REVIEW.md §2, "Not re-derived"), now re-derived from git objects with the
commands of PINS §2 and §2b:

| Pin | Re-derived | Result |
|---|---|---|
| `TREE_APP` at OLD `17822b29` and at TESTED `69538980` | `a8c3623f918ec01b913520329aa952d7e7d2b6409784ec6ed821c03af8c2ab7c` at both | match |
| `TREE_APP_DEV` at CAND5 `24a21815` and at DEV's `0fed73d1` | `9e24b7b2fb5689cbe37f19e4a4fc5dbe932b662ce01ade980509575f633c4a5a` at both | match (the review had it at CAND only) |
| Seven bound-tool sha256 values of PINS §2a, at `24a21815` | each equals PINS §2a and occurs once in `r1-p5-accept.sh` and once in `r1-rollback.sh` at `0da4fe66` | match |
| Ancestry TESTED ⊂ OLD ⊂ CAND5 | `git merge-base --is-ancestor` | holds |
| PREP | class L: read from the authority remote on the sitting day (RUNBOOK §0a) | **not derivable before the sitting; still unverified** |

**Candidate still valid.** `origin/main` is `0cfb6a13` (fetched 8 Dec 16:50 AEDT). `git diff --name-status 24a21815 origin/main`
and `24a21815 HEAD` over `src`, `tools`, `deploy`, `tests`, `package.json` and `package-lock.json` are both empty: no code,
migration or dependency has changed since the candidate (review note B-06).

**Installer inputs, from git objects:** installer `435e7245…57abff` at `0da4fe66` and at `HEAD`; gate `50f27a21…d6fc`; new script
`8e3afb35…4c56` at `c9edcd15`; old kit `c6467ff4…4896`; scripts manifest `64592b33…a199`. All equal the pinned values.

**streamanator pre-flight, read-only, 8 Dec 16:49 AEDT** ([i387/preflight.sh](i387/preflight.sh)):

- installed kit `c6467ff492afe0e1f28117baf5c4fa2a38edaf8e8f13bf3cacd72ef22b224896`, `arm:arm`, mode 700, one link;
- no `pre-387` copy and no staged `i387` file;
- `~/afldb-ops` and its `state` are on one device and writable; `/mnt/ssd/afldb/workspaces` is writable; `alarm-email.sh` is executable;
- the crontab holds the expected `17 * * * *` line as one exact, active line (this answers re-review R-04 for today);
- `arm`'s primary group is `arm`, the installed file's group; the time zone is AEDT (+11:00);
- `I387_REHEARSAL_DIR` and `I387_REHEARSAL_FROM` are unset in the SSH environment;
- newest good pull `END run=2026-12-06T16:10:02Z-14683 rc=0`; last settle line `2026-12-08T05:17:01Z rc=0`; `alarms.log` newest entry 2026-12-06T02:24:33Z.

These settle three of the points the re-review could not verify by reading (§6 there): the hard link is possible, the group
matches, and the zone offset is a whole hour. What the real `alarm-email.sh` writes when called is still unknown.

**Gate, before the pull** ([i387/gate-before-pull.out](i387/gate-before-pull.out), 16:52 AEDT): G1, G5, G6 PASS; G2, G3, G4 FAIL
(no 9 Dec run; newest good pull 37 h old); `VERDICT NO-GO`, exit 1. This is the expected answer today. The 8 Dec dump is not yet
in the off-host copy (ISSUE-352 observation, to be read again after the pull).

## 4. A-02 reproduced (follow-up; not fixed)

Review finding A-02 was read-verified only. It is now reproduced on the exact bytes to be installed (`8e3afb35…`), on
streamanator under `/bin/sh` = dash, in a disposable directory with a stub `ssh`, a stub alarm command and a fixed clock:
[i387/a02-repro.sh](i387/a02-repro.sh), [i387/a02-repro.out](i387/a02-repro.out). The directory
`/mnt/ssd/afldb/workspaces/i387-a02-repro-20261208` (104 KB) was removed afterwards; the installed kit hashed the same.

| Case | Result |
|---|---|
| 1a empty pull log | alarm delivered, exit 1, marker `none` |
| 1b a good pull follows | exit 0; **the marker is still `none`** |
| 1c, 1d the log is emptied again and pulls fail | **exit 0, no alarm** (the defect: a second "no successful pull" state is silent) |
| 2a stale pull, no `AFLDB_ALARM_CMD` | exit 3, logged only; **the marker is written** |
| 2b the next hour | **exit 0** |
| 2c the alarm command restored, same stale pull | **exit 0, nothing delivered** (the defect) |
| 3a–3d control: stale, quiet next hour, good pull, that pull 27 h old | alarms once, quiet, exit 0, alarms again: the ordinary re-arm works |

Reach on the live host: scenario 1 needs the pull log emptied twice with failing pulls in between; scenario 2 needs the crontab
line to lose `AFLDB_ALARM_CMD`, and it holds it today (§3). Neither is today's state, so A-02 does not block the install. A fix
means a new script hash, new tests, a review and a new install approval.

## 5. A-01, A-02 and the other open findings

| ID | Grade | Where it is tracked | State |
|---|---|---|---|
| A-01 | LOW | ISSUE-384 (index row and ledger entry, added in this pass) | open. `findMatchForRound` falls back to the exact round while round 2 is partly loaded (2024 onward). Read-verified, not reproduced: that needs a database fixture with a partly loaded round 2. A fix is new application bytes after the pinned candidate |
| A-02 | LOW | ISSUE-387 (index row and ledger entry) | open; reproduced (§4) |
| B-05 | INFO | ISSUE-351 row | open: `r1-m119-migrate.sh` `main()` in `backup` and `apply` mode has no database-backed run (needs the root-owned access-hold lease) |
| R-01 | LOW | ISSUE-387 | open; the handoff runs the installer under `nohup` with a log file |
| R-02 | LOW | ISSUE-387 | open; the handoff clears both variables and checks the first line |
| R-03 | LOW | ISSUE-387 | open; the harness is not part of the live procedure and was not run in this pass |
| R-09 | INFO | ISSUE-351 row | RUNBOOK line 42 still says "(§0)" for superseded values. Not edited: a RUNBOOK change moves the tested revision T and needs the four harness reruns. Folded into the dating revision, which reruns them anyway |

No finding was fixed in this pass. Each open one changes bytes that are pinned (the candidate, the script being installed, the
approved installer, or the tested RUNBOOK), so a fix would undo an approval or a test record that the owner asked to keep.

## 6. Every open issue: blocker or date

| Issue | What is left | Blocker or date |
|---|---|---|
| 387 | the live install, the deliberate test, the owner's receipt of the alarm email, the next :17 run | **Wed 9 Dec 2026, after the 03:10 AEDT pull ends `rc=0` and the gate prints GO** (handoff). Approval given (§1) |
| 352 | read whether the 9 Dec pull backfilled the 8 Dec dump (gate INFO line); D-HO-7 at R7 | 9 Dec (observation); **attended sitting on or after Thu 7 Jan 2027** |
| 357 | Phase A 14-day assessment (`i357/assess-phase-a.sh`), then the owner's Phase B decision | **no earlier than Sun 20 Dec 2026, 13:37 AEDT** |
| 362 | R5 disposal of the retained pre-fix Caddy logs (Option 1 approved) | **first attended owner sitting on or after Thu 7 Jan 2027** |
| 351 | the off-host endpoint; then the dated packet, the sitting and R6 | **owner: D-R2 nomination** (form in owner packet §2), then qualification including a genuine scheduled 03:10 receipt; **D-R3 date** follows it |
| 367 | production acceptance in P5, S9 and the browser row | the successor release (waits on 351) |
| 376 | production acceptance in the same rows | the successor release (waits on 351) |
| 383 | production re-key step and `club_bf` reload, own approval | after the successor release. Open precondition: whether production's `.env` holds an owner DSN for the step (a production read; not authorised in this pass) |
| 384 | production first-kick-goal reload, own approval; A-01 follow-up | after the successor release. Open precondition: the extract `first-kick-goal.csv` (`8f234f3b…`) placed on production |
| 350 | read-only capture and re-derived plan; execution approval; the opening | **capture Fri 19 Feb 2027; opening Tue 23 Feb 2027 11:00 AEDT** (owner-confirmed) |
| 332 | G0b: the owner's signature on the prepared statement (owner packet §4); G0; G0c; G1–G7 | G0b: **owner signature, before Opening Round**; G0 **by 10 Mar 2027**; G0c the first nightly after the opening; G1–G7 in the 2027 season |

Release preparation that needs no endpoint and no date is complete: the re-pin, its review, the review fixes and the re-review.
What remains for the release needs D-R2 or a date: the dated literals, the re-dated G0 verify bundle and its reinstall, the
harness reruns at the dated revision, the independent review of that revision, the merge and tag move, and the owner's approval
(RUNBOOK §6). Production Phases 0–2 of OWNER-PROCEDURE do not need the nomination, but they are owner actions on production.

## 7. Workspaces on streamanator

Created and removed in this pass: `i387-a02-repro-20261208`. Unchanged: `cand5-check-20261208` (kept; `m119-host.sh:25` links
its `node_modules`, and the dated packet's rehearsal needs it). The handoff's stage directory `i387-live-20261209` does not exist
yet; the operator creates it.
