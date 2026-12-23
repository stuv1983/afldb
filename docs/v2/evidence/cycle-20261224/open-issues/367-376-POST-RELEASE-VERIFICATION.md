# AFLDB-ISSUE-367 and AFLDB-ISSUE-376: production verification after the CAND-M release (cycle 24 Dec 2026, stream O)

**Status: prepared, not run.** Production was not contacted. Both fixes are ancestors of CAND-M `3439bb3f` (367: `2ebfb2da`,
`295c55c4`; 376: `805c55fd`, `2bec8060`; each is an ancestor of both `3439bb3f` and `main` `4930000b`, re-checked on 24 Dec 2026 with
`git merge-base --is-ancestor`). Nothing else is required of either issue before the release. This card says
exactly which rows of the CAND-M sitting carry their acceptance, what each must print, and what closes each issue. It does
**not** add a step to the sitting, and it does not change the runbook.

Source of every command: `docs/v2/evidence/release-18a018d6-successor-20261201/RUNBOOK.md` §4 (rows 3, 4, 10, 11 and 14),
the CAND-M acceptance mapping in `docs/v2/evidence/overnight-20261222/351/RELEASE-PACK.md` §9 and `CHECKLIST.md` rows
D5/D6 (lines 72–73). The scripts are the staged ones (`$SUCC4`); `sha256sum -c SHA256SUMS` in
`release-18a018d6-successor-20261201/scripts/` was OK for all 14 scripts at `4930000b` (24 Dec 2026), and RUNBOOK row 0
(`r1-ready.sh`) re-verifies them on the day.

Who runs it: the owner (or the operator the owner names for the sitting), during the sitting, in the runbook's own order.
When: the CAND-M sitting day (ISSUE-351), rows 3–14, and the next morning (row N). No separate production session.

## 1. ISSUE-367 (Brownlow unaccepted votes; checklist D5)

| Row | Command (from the RUNBOOK, unchanged) | Expected | Pass / fail for 367 |
|---|---|---|---|
| 3 (P1) | `tr -d '\r' < "$SUCC4/r1-p1-precheck.sh" \| $S bash -s -- "$PREP"` | `P1 RESULT PASS` and one `UNACCEPTED_YEARS <none\|y1,y2…>` line | Record the value. It is the `<UNACCEPTED_YEARS>` argument of rows 4, 11 and 14. On 24 Nov it was `none`; with the 2026 Brownlow published (ISSUE-370) and 2027 holding no votes, `none` is the expected value, but the row decides, not this card |
| 4 (baseline) | `tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- baseline <UNACCEPTED_YEARS>` | `RAWHEAD RESULT baseline PASS`, `RAWHEAD BASELINE WRITTEN /home/arm/r1-rawhead-baseline-3439bb3f-<SITTING_DATE>.json` | The old build's answer for each unaccepted year is recorded (the 367 defect is expected to be visible on `7d92042f`; that is not a failure of the baseline) |
| 11 (check) | `tr -d '\r' < "$SUCC4/r1-rawhead.sh" \| $S bash -s -- check <UNACCEPTED_YEARS>` | `RAWHEAD RESULT check PASS` | **PASS for 367:** for each year in the list, `/brownlow/<year>` answers 404 with the not-found title and names no winner on every sample (`r1-rawhead.sh`:99–101, "ISSUE-367 live control"); `/brownlow/2026` and `/seasons/2026` keep the baseline's title and robots. **FAIL:** any `ISSUE-367 live control` line. It is not a rollback trigger by itself (RELEASE-PACK §6); it is recorded and goes to the owner |
| 14 (browser) | `"/c/Program Files/nodejs/node.exe" "$SUCC4/r1-browser.cjs" https://beta.afldb.com "$SIT/browser" <UNACCEPTED_YEARS>` | `BROWSER CONFIG … unaccepted=<value> …`, then `VERDICT PASS n/n` | **PASS for 367:** each unaccepted year renders HTTP 404 with the not-found title at 1280×800 and 390×844 (`r1-browser.cjs`:19) |

With `UNACCEPTED_YEARS none` the live controls have nothing to probe; the 367 acceptance then rests on the existing test
evidence, as the runbook already provides (historical RUNBOOK §5.1, `release-17822b29-20261124/RUNBOOK.md`:512–519):
`brownlow-pending-projection` 17/17 on the fix and 6/17 on the unfixed code, re-run 17/17 on DEV on 5 Dec at `f66286c3`,
plus `awards-reload-links`, `brownlow-pending-projection` and `brownlow-season-attachment` 132/0/0 at `8aaf8be0` on 23 Dec.
Rows 11 and 14 must still pass for their other checks.

**What closes ISSUE-367:** rows 10 (`P5 RESULT ACCEPT PASS (1-5)`), 11 and 14 PASS on the CAND-M production release, row N
completed, and the owner records D5 (the `UNACCEPTED_YEARS` value used, the three PASS lines and, with `none`, that the
test evidence above stands in for the live control). The closing session then resolves 367 in `issues.md` and moves
`issues/open/AFLDB-ISSUE-367.md` to `issues/closed/`.

## 2. ISSUE-376 (award fan-out omits cached player profiles; checklist D6)

The release carries no award or Brownlow data change, so production has nothing that exercises the new profile fan-out on
the day. What the sitting can prove is that the season-only fan-out it extends still reaches both workers:

| Row | Command | Expected | Pass / fail for 376 |
|---|---|---|---|
| 10 (P5) | `tr -d '\r' < "$SUCC4/r1-p5-accept.sh" \| $S bash -s -- <NEW_ID> <INV> <HOLD_ID>` | `PASS 4 functional revalidation 2/2, workers 1 and 2` inside `P5 RESULT ACCEPT PASS (1-5)` | **PASS:** check 4 runs CAND's own `tools/maintenance/revalidate-season.ts --season 2026` (pinned `20ee3b45…`, `r1-p5-accept.sh`:173) and prints exactly one `REVALIDATED season 2026: 2/2 worker(s) reached (a,b)`. **FAIL:** fewer than 2/2. Check 4 alone is not a rollback trigger (RELEASE-PACK §6); check 5 is |
| 13 (S9) | `bash "$SUCC4/r1-s9-public-smoke.sh" https://beta.afldb.com "$SIT/s9-promote" <NEW_BUILD> XWruOm_9nLCSMY8nGPqYU` | `S9 RESULT PASS` | Confirms the new build serves the player and award pages |

The profile fan-out itself is accepted on Astra's two-worker observation of 23 Nov (the authenticated
`POST /admin/awards/revalidate` answered 200; both workers' first requests were MISS with the medal moved from player 79 to
80) and on the 5 Dec DEV run (156/156; negative control 12 ISSUE-376 failures). **No production award correction is
made to test it**: that would be a production data write outside the release's approval.

**What closes ISSUE-376:** row 10 check 4 PASS and S9 PASS on the CAND-M release, row N completed, and the owner records D6
(stating that the live check covered the unchanged season-only fan-out and that the profile fan-out rests on the recorded
two-worker and DEV evidence). The LOW residual (unseasoned corrections and other publication flows stay acting-worker-only)
is carried into the resolution text unchanged. Then `issues/open/AFLDB-ISSUE-376.md` moves to `issues/closed/`.

## 3. If the sitting does not reach these rows

A deferral or refusal before row 10 leaves both issues open with nothing to record (RUNBOOK §4a); a refusal after promote
follows row R, and the acceptance is re-run at the next successful sitting. If a release from a later `main` replaces
CAND-M, both fixes are still in it (`main` descends from CAND-M's fix commits), and the same rows of that release's runbook
apply.
