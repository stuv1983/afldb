# Earliest valid sequence 348 -> 350 -> 332, and the DEV rehearsals of 5 Dec 2026

Written 5 Dec 2026 (Sat, AEDT) by the follow-on orchestrator session. Records only: no issue state changes. `issues.md`,
`IssuesIndex.md`, `blockers.md` and `CHANGELOG.md` are not edited. Nothing contacted production, the DEV app service or the DEV
database. Every database write went to the disposable isolated cluster `127.0.0.1:61655` in `/mnt/ssd/afldb-followon-20261205-seq-pg`.

Citations are to `origin/main` = `f66286c3f1f061a2c5230ad9fe9a9c68614f562f` unless a log under `logs/` is named. Exception (6 Dec 2026 review of PR #18): `issues.md` line numbers are re-derived by content at the head of PR #18 after the 6 Dec fixes (the merged PR #15 records and this PR's tracker updates shifted them); each names the same text as at `f66286c3` (`:54966` has since gained a 6 Dec current-action prefix; the cited 22 Nov wording follows it on the same line). Second exception: the **PASS5** line numbers are for the README as it stands at the head of PR #15 and of this PR (PR #15 added its "Owner decisions" section above them); they do not resolve at `f66286c3`.
Abbreviations: **LWP** = `docs/v2/evidence/backlog-20261121/issue348-acquisition/LOAD-WINDOW-PROPOSAL.md`;
**SP** = `.../issue348-acquisition/SEALED-PLAN.md`; **R8** = `docs/v2/evidence/backlog-20261121/R8-OPENING-PLAN-2027-DRAFT.md`;
**OPS** = `docs/v2/afl-api-2027-season-operations-successor-2026-11-02.md`; **ROLL** = `docs/v2/evidence/remediation-20261114/rollover/README.md`;
**PASS5** = `docs/v2/evidence/open-issues-pass-20261205/README.md` (cited from the workstation worktree `D:/dev/afldb-pass-records-20261205`, the PR #15 branch).

Reason classes: (i) reserved owner window only; (ii) fresh upstream data; (iii) a real fixture or round must exist or be played;
(iv) a first clean nightly; (v) production approval; (vi) other (named).

## 1. Sequence table

| Step | Current date | Reason class | Evidence | Earliest feasible date | What is needed to move it |
|---|---|---|---|---|---|
| 348 acquisition (calendar "Nov–Dec DraftGuru re-acquisition") | done 22 Nov 2026 | (ii), satisfied | `issues.md:54972`, `:55010` | done | Nothing. The load uses the sealed 22 Nov pages; a new acquisition would be a new Stage A and review (LWP:271-272). |
| 348 refresh and re-seal ("January rehearsal", groups (a)-(k)) | before the 12 Jan load | (vi) seal validity: `digest pre` must equal the 22 Nov state, and the runner pins tool blobs | `issues.md:54963`, `:55028`; LWP:218-222, 239-261 | **Data side done today**: the 5 Dec 02:25 backup still MATCHES `expected-pre` (§2). Runner re-seal can be done in about a day | Re-pin two `TOOLS` lines in `sealed/i348-load.sh:29-32` (F-1), re-issue SP §1 and the LWP §4 approval text with the new runner sha256, independent review. A same-day `digest pre` on the newest dump before the load. |
| 348 production load | Tue 12 Jan 2027 11:00 AEDT, reserved | (i) owner window; (vi) owner availability ("the owner is away 26 Nov-6 Jan", R8:37; "the eve of six weeks' leave", LWP:227); (v) separate production write approval | `issues.md:54966`, `:55028`; LWP:224-237 | **The first attended daytime window after the re-seal is reviewed and approved.** No data, upstream or release dependency (SP §3 needs only published tool blobs, which `f66286c3` has). If the owner is present: Tue 8 Dec 2026 11:00 AEDT at the earliest | Owner statement of presence; review of the re-sealed runner; owner's typed approval (wording in §4); fresh verified backup that morning; admin draft editor quiet. **Load before entering the 2026 national draft in the admin editor**, or the seal breaks (LWP:218-222). |
| 350 R8 capture and read-only plan | Fri 19 Feb 2027 from 10:30 AEDT | (i) a scheduling choice, "a few days before" the opening; (vi) owner sequencing: after the 348 load (D-350-R(b)); (vi) the plan digest drifts with every nightly batch | `issues.md:55050`; OWNER-PACKET.md:125; R8:15-20; PASS5:37, :41 | Technically the day after the 348 load. **Useful only together with the opening**: a plan taken weeks early is re-planned on the day (R8:18-20). The capture is read-only and is **not dated by D-350-1**, which sets the opening window only; the owner packet allows capture and planning a few days before the opening (OWNER-PACKET.md:125), so it may fall before 15 Feb | No release wait remains (D-350-R(b)). Moving the capture earlier than the planned 19 Feb is the owner's change of plan, not an amendment of D-350-1; an amendment is needed only to **open** before 15 Feb (§4). |
| 350 R8 opening (I350 apply, G0) | Tue 23 Feb 2027 11:00 AEDT, proposed; window 15 Feb - 3 Mar | (i) owner window D-350-1; (vi) product: an early opening publishes an empty `/seasons/2027`, a provisional 2027 comparison option and the 2027 admin ceiling (ROLL:72-74); (v) execution approval | `issues.md:55049`, `:55074`; R8:12-13, 54-57 | Within D-350-1: Mon 15 Feb 2027. If D-350-1 is amended: the day after the 348 load ("opening it now is also safe", ROLL:73-74) | Owner's amendment of D-350-1, then the R8 execution approval (R8:106-108). R8 precondition 3 (revalidation env in production `.env`, R8:64-65) is **not verified** here (no production contact). |
| 332 G0 (2027 open in production) | by 2027-03-10 | (v); deadline slack before Opening Round | OPS:135 | The R8 opening date | Same as the opening. |
| 332 G0b (failed nightly reaches the owner) | before Opening Round | (vi) owner record only | OPS:136; `issues.md:53893`; PASS5:88-118 | **Now** | Owner's written record closing G0b; a liveness reading is in §3. |
| 332 G0c (first nightly after G0 has no HALT) | the first nightly after G0 | (iv) | OPS:137; R8:95-96 | 05:00 the morning after the opening | Nothing; it follows G0 automatically. |
| 332 G1 debutant routine | from 2027-03-17, every round | (iii) | OPS:121 | 2027-03-17 | Cannot move. |
| 332 G2 C7 acceptance | first concluded round, March 2027 | (iii) plus owner act | OPS:122 | after the first concluded round | Cannot move. |
| 332 G3 D-316-5/-9 reviews | after round 2 settles | (iii) | OPS:123 | after round 2 | Cannot move. |
| 332 G4 open the Brownlow successor | June 2027 | (i) owner-chosen month | OPS:124 | any time (opening an issue) | Owner: open it earlier if wanted. |
| 332 G5 C9 option | by 2027-06-30 | (vi) decision deadline | OPS:125 | any time before | Owner decision. |
| 332 G6 Brownlow decision / count window | before 2027-09-01 | (vi) decision deadline; the window itself (iii) | OPS:126 | decision any time; window follows the 2027 count | Owner decision. |
| 332 G7 C9 delivered, rollover census | about October 2027 | (iii) the 2027 season must complete | OPS:127 | after the 2027 season | Cannot move. |

## 2. ISSUE-348 rehearsal (5 Dec 2026, streamanator, revision `f66286c3`)

Workspace `/mnt/ssd/afldb-followon-20261205-seq` (0700); checkout = `git archive` of `f66286c3` (tar sha256 `8e454ad1…68ce`), plus a
git checkout `gcand` detached at `f66286c3` (content equal except `__pycache__`). Input: a verified off-host copy
`afldb_prod-20261205-022542.dump` (sha256 `50f22abb8fb465b40066c13f22b37c8d165fe73929af11181ed4a375b85fdb50`, sidecar equal,
`.verified-` marker present), restored with exit 0 and 0 stderr lines (the driver selects this fixed filename, so the
evidence does not show that no newer verified copy existed; corrected 6 Dec 2026 as in PR #16, earlier wording "the newest"); ledger 118, nothing to migrate; `seasons` max 2026;
6,853 draft picks; 106 `import_batches`. Driver `logs/seq.sh` (sha256 `d79c185a…fb0d`). Logs: `logs/run-*.log`.

| Run | Outcome | Log |
|---|---|---|
| Setup: transfer tar `478d4f80…`, 92 sums, pages into the checkout, reconciliation `cf49f6a5…`, bridge child `d6251609…` | all equal to SP §1 | `run-setup.log` |
| `import_draftguru.py --validate-only` at `f66286c3` (includes `verify_parsed_rows_pin`, `import_draftguru.py:1443`; pin `7f73f2cc…`) | rc 0 | `run-setup.log` |
| Sealed `draftguru-surface-digest.sql` on the 5 Dec restore vs `sealed/expected-pre.txt` | **MATCHES** (non-DraftGuru picks still 8; the `players`, `data_edits` and `data_overrides` digests equal their 22 Nov values; two matching snapshots do not establish what happened in between) | `run-digestpre.log`, `digest-pre-20261205.txt` |
| **Sealed runner `i348-load.sh verify`, unmodified (sha `61f44acb…`), against the `f66286c3` checkout** | **STOP rc 3: "candidate tool files are not the reviewed blobs"** (2 of 5 fail) | `run-runner.log` |
| Sealed runner `digest pre` on the restore | `DIGEST pre MATCHES`, rc 0 | `run-runner.log` |
| Guarded dry run, no reconciliation | REFUSED; effect digest `ff8ef1b8…6452` (= sealed); 0 deletions; 35+35 audited rewrites; 191 origins | `dry1.log` |
| Guarded dry run with the sealed reconciliation | passes; rolled back | `dry2.log` |
| Real load on two fresh copies (reh1, reh2) | rc 0 both; guard reports sha256 `91d1da0e…` = sealed guard report | `reh1.log`, `reh2.log` |
| `digest post` | reh1 **MATCHES** `sealed/expected-post.txt`; reh1 = reh2 | `run-postdig.log` |
| `i348-postload-check.sh` (pre = 5 Dec restore, post = reh2) | `POSTLOAD RESULT PASS` (groups, three rulings byte-exact, residuals 0, links unchanged, `import_batches` +1) | `run-postcheck.log` |

**F-1 (MED).** `sealed/i348-load.sh:29-32` pins `import_draftguru.py` `fd7b0abb…` and `draftguru-contract.json` `cc5e0858…`;
at `f66286c3` they are `fa56694e…` and `9cb11d67…` (changed by `1d3b3f19` and `2bec8060`). The other three pins are equal. The sealed plan
**cannot run as sealed** against a published revision that carries the changed blobs, which is what was tested: rc 3 is established
at `f66286c3` only (SP §3 precondition 2 requires a published checkout). It is **not** true of every published revision: at the
published commit `731a5025` all five `TOOLS` files hash to the original runner's pins (Astra's review of 5 Dec, independently
hashed), so the tool-pin check does not fail there. The reason to re-seal is therefore not that no published checkout can run
the sealed plan; it is that loading from `f66286c3` or later adopts the additional parsed-row refusal added by `1d3b3f19`
(a changed sidecar stops the load before any write). Whether to adopt that protection or load from the older revision is the
owner's choice. An earlier version of this paragraph said "any published revision"; that is withdrawn. The
behaviour at `f66286c3` reproduces the sealed effect, after-state and post-load check exactly, so the re-seal is limited to the two
`TOOLS` lines, the runner sha256 and the approval text (LWP:290-297). The ledger's "refresh and re-seal" (`issues.md:54963`) covers
this, but the cause is first shown here.

## 3. ISSUE-350 and ISSUE-332 rehearsals (same cluster, git checkout `gcand` at `f66286c3`)

The I350 tool and the G0 check are byte-equal at the serving `7d92042f` and at `f66286c3` (`git diff --stat`: no change); the
check's sha256 `5ebd2ef8…` equals the R8 pin (R8:45).

| Run | Outcome | Log |
|---|---|---|
| First attempt from the archive (no `.git`) | `baseline`/`plan` refuse: `git rev-parse HEAD` (`issue350-season-open-production.ts:137-138`). R8's `prep` already requires a git checkout of R (R8:38). Re-run from `gcand` | `i350-plain/`, `i350-post348/` |
| G0 check on the plain 5 Dec copy | exit 10 `NOT_OPEN`; surface digest `de1f574b…` = the 14 Nov production digest (R8:50) | `i350-plain-git/` |
| `plan --rehearsal` on the plain copy | "NOT_OPEN: season row to insert, 18 clubs and 18 organisations" | `i350-plain-git/plan.out` |
| **On reh1, after the 348 load:** G0 check | exit 10; surface digest still `de1f574b…` (the load does not touch the I350 surface); `import_batches` 107 | `i350-post348-git/` |
| plan, apply, verify, state (rehearsal, `afldb_import`) | plan = the R8 expected writes (R8:49); `COMMITTED_VERIFIED`; 0 problems; "PLANNED RESULT PRESENT" | `i350-post348-git/` |
| G0 check after | exit 0 `OPEN`, `identityResolvedForYear` 18, digest `803bd836…` (= R8:50 after-digest) | `check-after.out` |
| Public effect | seasons 130 -> 131, bounds and admin ceiling 2026 -> 2027, 2027 row `in_progress` | `public-*.txt` |
| Second plan + apply | `NOTHING_WRITTEN`, exit 0 | `apply2.out` |
| G0c failure mode, before the opening (plain copy, nightly-shaped 2027 settle) | `halt.reason season_row_missing`, nothing written, 0 batches retained | `greena.out` |
| G0c shape, after the opening (reh1, off-season nightly) | applied, no halt, completeness `complete`, one committed no-op batch (108 -> 109) | `offseason.out` |
| `c7-observe.ts --season 2027` on reh1 | exit 10 `NO_CONCLUDED_MATCHES` (the expected pre-season verdict) | `run-c7.log` |
| G0b liveness (local files on streamanator only; the check was not run) | crontab line `17 * * * *` present; `settle-check.log`: 313 lines in `settle-check.log` (which starts before the 22 Nov install), the last six all `rc=0 … OK` (2026-12-04T21:17Z to 2026-12-05T02:17Z), and one non-zero line, the 2026-11-21T18:19Z `afldb-alarm-test.invalid` test (rc 255). **Continuity was not checked:** the driver took a line count, the last six lines and a non-zero filter (`logs/seq.sh:156`); it never compared successive timestamps or counted distinct scheduled hours, so a missed hour or a duplicate run would leave this evidence unchanged. An earlier version of this record said "311 scheduled runs, no gap over an hour, no non-zero result"; that is withdrawn as unsupported by the committed log | `run-g0b.log` |

So the sequence 348 load -> I350 opening -> first nightly composes on one copy of today's production state with every expected
outcome. What the rehearsal does not show: a real concluded-match nightly (G0c on production), and anything production-side
(the revalidation env, the serving revision, the weekly slot). The 22 Nov cron-environment alarm test (SITTING-A1-A2:90) has no
line in `settle-check.log`; this was not investigated (INFO).

## 4. Owner wording needed to bring a step forward (suggested, not given)

- **348 re-seal:** "I approve re-sealing the ISSUE-348 runner `i348-load.sh` to the tool blobs published at `f66286c3`
  (`import_draftguru.py` `fa56694e…`, `draftguru-contract.json` `9cb11d67…`), every other sealed digest unchanged, for review before any load."
- **348 load:** the LWP §4 approval text (LWP:291-297) with the re-sealed runner sha256, filled with a date, plus: "I withdraw the
  Tue 12 Jan 2027 reservation; I will be present for the window on ______ and for follow-up after it."
- **350 earlier opening:** "I amend D-350-1: open 2027 on production in an attended window on ______ (before 15 Feb 2027), accepting
  that the empty 2027 season page, the provisional 2027 comparison option and the 2027 admin ceiling are public until Opening Round.
  Capture and plan run on ______, after the ISSUE-348 load, with R = the serving revision and every pin re-derived (D-350-R(b))." Then the
  R8 execution approval (R8:106-108) with that date.
- **332 G0b:** "I record ISSUE-332 G0b closed on the 22 Nov evidence and the 5 Dec liveness reading."

## 5. Workspaces left on streamanator (owner disposal)

`/mnt/ssd/afldb-followon-20261205-seq` (1.8 GB, 0700; holds a production backup copy in `in/` and row snapshots in `ev-private/`)
and `/mnt/ssd/afldb-followon-20261205-seq-pg` (3.4 GB, cluster stopped). Nothing else was written outside them.
