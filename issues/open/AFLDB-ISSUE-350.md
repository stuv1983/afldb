# AFLDB-ISSUE-350: February 2027 readiness packet and opening runbook

**Prepared 21 Dec 2026 (branch `claude/issue-350`, base `origin/main` `e810acf8`). Not an execution approval.** It corrects and
extends the approved R8 draft
([R8-OPENING-PLAN-2027-DRAFT.md](../../docs/v2/evidence/backlog-20261121/R8-OPENING-PLAN-2027-DRAFT.md)) and procedure 01
([01-season-opening.md](../../docs/v2/evidence/remediation-20261114/run2/ops/procedures/01-season-opening.md)). Where this page and R8
disagree on timing, this page is right and the reason is in §2. Evidence for every "verified" statement:
[issue350-readiness-20261221/README.md](../../docs/v2/evidence/issue350-readiness-20261221/README.md).

Nothing in this preparation contacted production, opened 2027 on the shared DEV database, changed a schedule or service, or deployed
anything. Every database write below happened on disposable copies of the verified off-host production dump of 21 Dec 2026.

## 0. Verdict

**READY WITH CONDITIONS for the February capture.** The tooling, the contract, the wrapper ceremony and the nightly behaviour are
verified on production-copy rehearsals at the revision production serves per the records (`7d92042f`). Capture readiness is not
execution approval. Three conditions stand before **execution**:

1. **Owner decision O-350-T (new, §2):** acknowledge that the binding capture, restore, plan, approval and apply all run on
   **Tue 23 Feb 2027**, within about 23 h 40 min of one backup. The Fri 19 Feb run stays as confirmed, but it can only be a preview:
   no plan, approval or backup from 19 Feb can open the season on 23 Feb. Neither date moves.
2. **G0b (ISSUE-332, R8 §3 row 1):** signed before the 23 Feb apply, or the owner records in writing the R8 §3 row 1 decision to open
   with G0b only partly met. The prepared statement is still unsigned (owner packet 8 Dec §4; refreshed 10 Dec, O-10). ISSUE-332 needs
   G0b before Opening Round (17 Mar) either way.
3. **Execution approval (O-11):** the owner approves the actual 23 Feb plan digest through `approve`. It does not exist yet.

ISSUE-350 stays OPEN until the opening is applied and accepted on production, G0 reads OPEN (by 10 Mar 2027) and G0c passes on the
first nightly after the opening.

## 1. What is verified, what is known, what only February can supply

| Class | Item | Source |
|---|---|---|
| Verified rehearsal | Plan on the 21 Dec production copy: NOT_OPEN, 1 seasons row, clubs and organisations `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]` = the R8 expected writes and the `reverse-opening.sql` ids (EQUAL) | evidence C |
| Verified rehearsal | Apply COMMITTED_VERIFIED; verify 0 problems; G0 exit 10 → 0; surface digest `de1f574b…` → `803bd836…` (the R8 "after" value); 26 historical surfaces byte-identical before and after | evidence C |
| Verified rehearsal | Idempotency: re-plan OPEN 0/0, NOTHING_WRITTEN; the consumed plan re-applied is REFUSED_BEFORE_MUTATION | evidence D |
| Verified rehearsal | 12 valid failure cases (wrong or incomplete existing state, identity conflicts, revision mismatch, drift, concurrent change, killed apply, wrong target, wrong writer, in-transaction proof failure): each refused or rolled back with nothing written, or completed exactly | evidence E |
| Verified simulation | First end-to-end run of stage I350 through the real workstation runner and `prod-stage.sh` in production mode: capture, restore-assembly, plan, approval, apply, accept, post-acceptance refusals, G0 | evidence S |
| Verified simulation | The wrapper refuses a 19 Feb plan approved for 23 Feb ("would outlive the plan", "would outlive the backup freshness limit") | evidence S, N3/N4 |
| Verified rehearsal | Nightly: before the opening a 2027 unit HALTs `season_row_missing` with nothing written; after it, an empty feed applies a no-op batch; a simulated Round 1 unit (real 2027 vocabulary) loads 1 match, 2 club-seasons, NULL attendance and Brownlow kept NULL; a repeat changes nothing; no pre-2027 row changes | evidence F |
| Verified rehearsal | Reversal restores the pre-opening digest, works after an empty nightly, and refuses once a 2027 match exists | evidence R |
| Verified rehearsal | Public pages at `7d92042f` and at `3d3b89fb` (DEV/main) render with no error in all three states; differences are only the expected ones (§9) | evidence G |
| Known fact (records) | D-350-1 window 15 Feb–3 Mar 2027; G0 by 10 Mar; D-350-R: R = serving revision at capture, pins re-derived, ISSUE-348 load a prerequisite, no wait for ISSUE-351 | issues.md ISSUE-350 |
| Known fact (records) | Owner, 8 Dec: "Keep Friday 19 February 2027 for capture. I confirm Tuesday 23 February 2027 at 11:00 AEDT as the planned opening. Production execution remains subject to the refreshed plan and its approval." | owner packet 8 Dec §5 |
| Known fact (records) | ISSUE-348 RESOLVED 7 Dec 2026 (production load, batch 119): the prerequisite is met, and the load did not touch the I350 surface (digest still `de1f574b…` on the 21 Dec copy) | issues.md ISSUE-348; evidence A |
| Known fact (records) | R8 precondition 3 (revalidation keys on every worker) met at sitting A1, 22 Nov (`revalidate-season` exit 0, 2/2 workers) | SITTING-A1-A2-20261122.md |
| Known fact (code) | 2027 has no Opening Round: rounds 1–24, then WF/QE/SF/PF/GF (`source-families.json` `afl_api_2027`, from the 1 Nov 2026 feed); the 2027 fixtures start 2027-03-17 | evidence A |
| February only | R (re-derived at capture), every pin at R, the production identity, ledger head, the backup sha256 and times, the restore evidence, the plan digest and expiry, the live baseline digest | `prep`/`preflight`/`capture`/`plan` |
| Owner decision | O-350-T (§2), G0b signature (ISSUE-332) | this page; owner packet |
| Separate approval | O-11 execution approval of the 23 Feb digest (typed in `approve`); nothing else is approved by this page | `approve` |

## 2. Correction to R8 §1: one backup, one plan, one day

R8 §1 says the 19 Feb capture and plan can carry to 23 Feb, and that if the apply gate refuses the plan "as drifted", `plan` runs again
on 23 Feb. Both parts are wrong, and the safeguards that make them wrong must not be weakened:

- **Every plan, approval and backup lives at most 24 h.** `MAX_AGE_MS` = 24 h (`tools/v2/gap029-common.ts:25`). The tool refuses a
  stale plan and a backup older than 24 h at plan and at apply (`tools/v2/issue350-season-open-production.ts:77-100`). The wrapper refuses
  an approval that outlives the plan or the backup's 24 h minus 20 min (`tools/v2/gap029-ops-lib.ts:345-347`), and an apply with 20 min
  or less of backup freshness left (`:370-371`). The plan summary prints both limits.
- **A re-plan needs a new capture.** `prod-stage.sh plan` refuses a run that already has a plan ("a re-plan needs a new capture (never
  overwritten)", `prod-stage.sh:212`), and the 19 Feb backup is stale by 23 Feb anyway.
- **Nightlies do not drift the plan.** The surface digest excludes `import_batches` (`season-opening.ts`, tested in
  `tests/season-rollover.test.ts`; the digest was `de1f574b…` on 14 Nov, 5 Dec and 21 Dec despite daily settles), so R8's reason for a
  re-plan does not arise. On the day, an apply refused for "baseline drift" means the seasons, clubs, organisation or list rows changed
  between plan and apply: a STOP, not a routine re-plan. (The 19 → 23 Feb comparison is different: see §8.)

Verified: simulation N3 (approval to 4 days later: both refusals), N4 (expiry past capture + 23 h 40 min: refused), and the unit test
"a plan, backup or approval from the Friday 19 Feb capture cannot execute the Tuesday 23 Feb opening".

**Consequence:** on Tue 23 Feb the owner runs the full sequence (capture → restore-assemble → plan → approve → apply → accept) inside
one backup's window. On 19 Feb the same sequence stops after `plan`: a dress rehearsal that proves R, the pins, the production identity,
the capture path and the expected writes four days early. **O-350-T asks the owner to acknowledge this.** It changes neither date
(capture 19 Feb as confirmed; opening 23 Feb 11:00 AEDT as confirmed) and no write. It moves the binding backup to the opening day.

## 3. Timeline (AEDT; avoid 02:10–02:40, Wed 03:20–03:45, 04:50–05:45 settle, 05:45–07:15 apt, the weekly 10:00–10:30 slot)

| When | What | Writes production? |
|---|---|---|
| Fri 19 Feb from 10:30 | Preview: `prep`, `preflight`, `capture` (one backup into BACKUP_ROOT), restore-assemble on streamanator, `plan`. Record R, pins, identity, baseline digest, changes. **No `approve`, no `apply`.** | Backup file only |
| Fri 19 Feb | Compare the preview with §7. Any difference in R's pins, changes or baseline digest is investigated before 23 Feb | No |
| Tue 23 Feb 07:30–09:30 | Binding: `preflight`, `capture` (new run), restore-assemble, `plan` | Backup file only |
| Tue 23 Feb ~09:30–10:00, or 10:30–10:50 | Owner reviews the plan summary against §7 and runs `approve` (it only writes files under the run directory; it does not touch the database) with `NOT_BEFORE` 2027-02-23T00:00:00Z (11:00 AEDT) and `EXPIRES` the same day, no later than the earlier of the plan expiry and the printed "approvals must expire before" | No |
| Tue 23 Feb from 11:00 (launch at about 11:02, off the 5-minute timer boundary; see §10) | `apply` (one detached run), `report` if the session drops, `accept`, G0, `revalidate-season --season 2027` | **Yes: the opening** |
| Wed 24 Feb ~05:00 | G0c: the first nightly after the opening applies, with no `season_row_missing` HALT | Settle as usual |
| By Wed 10 Mar | G0 recorded OPEN (ISSUE-332) | No |
| Before the apply | G0b signed, or the owner's written R8 §3 row 1 decision (§0) | No |
| Wed 17 Mar | first 2027 match | No |

If 23 Feb fails before the apply, nothing is written. What a retry needs depends on where it stopped (§10). A wrapper STOP before the
apply lock is taken can be re-run on the same run. A tool refusal or rollback needs a new capture, plan and approval, possibly the same
day. A later day inside D-350-1's window (to 3 Mar) is a new owner decision, not an amendment of D-350-1.

## 4. Preconditions (each a STOP)

1. O-350-T acknowledged (§2), and on 23 Feb the owner is present for `approve`.
2. R = the revision production serves when the capture starts (`release.mjs status`). If it is not `7d92042f`, re-derive every pin
   (§7); if the I350 surface files differ from §7, STOP for a new review. **No release may be promoted before the 23 Feb apply.** The
   ISSUE-351 successor carries migration 119 (`119_draftguru_gate_app_read.sql`, already on `main`), while
   `profile.production.env:20-21` (identical at R and `main`) expects ledger 118. After such a release, `preflight`
   (`prod-stage.sh:127-128`) and the capture check refuse. Opening on that route needs a re-pinned profile, re-derived pins and a new
   review: an owner decision.
   If one is, the 23 Feb pins are re-derived and compared again.
3. The production checkout's `package.json`/`package-lock.json` equal R's (`prep` refuses otherwise).
4. R8 §3 rows 1, 2, 4 and 5 re-checked on the day: G0b route (ISSUE-332), R3 backups verified, procedure 01 §3 rows 1–8 (settle HALT
   present at R, `.env` key names present, no settle due or running, no release in flight), admin season editor quiet.
5. Revalidation keys present on every worker (A1 22 Nov proved it; re-check the key names, not their values).
6. Live state NOT_OPEN with no 2027 seasons row, or exactly the contract row (§8 case b). Anything else: the plan refuses; STOP.

## 5. Commands

Workstation route (the sequence simulated on 21 Dec, except that the simulated approval started immediately: the future `--not-before`
path is admissible in code (`gap029-ops-lib.ts:342-344`, enforced at apply `:366`) and now covered by a unit test, but was not
simulated). The runner prints copy-ready owner commands after `prepare`:

```
node --import tsx tools/v2/gap029-stage.ts pack    --rev <R> --out-dir <PACK>
node --import tsx tools/v2/gap029-stage.ts prepare --stage I350 --rev <R> --tar <TAR> --tar-sha256 <SHA> --private-root <RUNS> --restore-workspace <RW> --restore-host <streamanator alias>
#   19 Feb: STOP HERE (preview). 23 Feb: continue.
node --import tsx tools/v2/gap029-stage.ts approve --run-dir <RUN> --digest <PLAN DIGEST> --expires <ISO Z> [--not-before 2027-02-23T00:00:00Z]
node --import tsx tools/v2/gap029-stage.ts apply   --run-dir <RUN>
node --import tsx tools/v2/gap029-stage.ts report  --run-dir <RUN>     # only if the session dropped; never starts another apply
node --import tsx tools/v2/gap029-stage.ts accept  --run-dir <RUN>
```

Production-host route: R8 §4 / procedure 01 §5 verbatim (`prod-stage.sh prep|preflight|capture`, restore-assemble on streamanator with
`STAGE=I350`, `plan|approve|apply|accept`). Then, from the serving checkout, R8 §4's G0 and step 9:

```
( set -a; . /home/arm/projects/afldb/.env; set +a
  node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL \
    --expect-database afldb_prod --expect-oid <OID from preflight> --expect-sysid <SYSID from preflight> --json ); echo "exit=$?"
npx tsx tools/maintenance/revalidate-season.ts --season 2027; echo "exit=$?"     # 0 and "2/2 worker(s)"; never restart as a fallback
```

R8 records OID 66668 and system identifier 7674454702926115004. Use the values `preflight` prints on the day. If they differ from R8's,
STOP and find out why.

## 6. What the owner approves (O-11)

`approve` writes the statement itself. The wrapper refuses a statement without the full plan digest, `D-350-1` or the full revision.
The simulated statement read: "I approve D-350-1: apply, once, to afldb_prod (database OID …, system identifier …) the digest-pinned I350
plan <64 hex> …, at execution revision <40 hex>, after this stage's own fresh restore-verified backup <sha256> (restore evidence <sha256>;
evidence class …) … one seasons row with every measured column NULL, last_season set to 2027 on the clubs and organisations named in the
plan, and one audit import_batches row. … before any row depends on the new season, recovery is the owner-run reversal statement.
Nothing else. No retry and no automatic restore. Window: from … until …".

Before typing it, check: digest = the 23 Feb plan's; evidence class `GENUINE_PRODUCTION` (any other class, e.g. `SIMULATION`, is a STOP); writes = §7;
revision = R; window on 23 Feb from 11:00 AEDT; expiry before both printed limits.

## 7. Expected values (re-derive in February; the 21 Dec copy gives the reference)

| Item | 21 Dec reference at `7d92042f` | February rule |
|---|---|---|
| Writes | INSERT 1 `seasons` row (2027, AFL, in_progress, notes "Season in progress at time of import.", measured columns NULL); `clubs.last_season` and `club_organizations.last_season` 2026 → 2027 for ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`; 1 audit `import_batches` row | must be EQUAL; any other id or count is a STOP |
| Baseline surface digest | `de1f574beadbd52ce6a1c02f37adc9754a126c859dfd335728c06447c5464a1c` | informational. A different value is not wrong in itself (an admin edit to clubs or lists changes it), but explain it before approving |
| After digest (G0 OPEN) | `803bd8362789dcca4308e53c2e9ff6b617eb9c2064ad904feaccb36e808808fb` | expected the same if the baseline is the same |
| G0 after | exit 0 OPEN, `identityResolvedForYear` 18, lists 18/18, maxYear 2027, problems [] | must match |
| Ledger | 118 rows, head `118_fixtures_unconfirmed_participants.sql` | the production profile pins 118 (§4 row 2: no release before the apply); any other value is a STOP |
| Pins at R (sha256) | `issue350-season-open-production.ts` `26e7c5e6…6aeea`; `season-opening-check.ts` `5ebd2ef8…52bc8`; `season-opening.ts` `a6fe9e42…65d0d`; `gap029-common.ts` `9a42b41b…2fe55`; `seasons.json` `1368e9b1…629b0`; `clubs.json` `9aaa8d46…74f32`; `prod-stage.sh` `f8ff92fe…7fcde8`; `profile.production.env` `9bee98b5…a8170`; `revalidate-season.ts` `79686485…6ca08`; `settle-afl-api.ts` `3f3fe8ee…c984`; `source-families.json` `cb1abece…b2a0`; `afl-api-identities.json` `131541c1…b31d` (full values: evidence `logs/iso/run-setup.log`) | re-hash at R; any I350-surface difference is a STOP |

Main (`e810acf8`) and DEV (`3d3b89fb`) hold the same I350 tool, library, contract, check, wrapper and settle bytes as `7d92042f`. Only
`revalidate-season.ts` (adds `--checkout-env`) and `season-revalidation.ts` differ, and the step 9 command is unchanged.

## 8. Drift and existing-state handling between 19 and 23 Feb

Compare the 23 Feb plan with the 19 Feb preview on `changes`, `state`, `baselineDigest`, `seasonsSha256`/`clubsSha256` and `revision`.
Do not compare the plan digest: it always differs, because it binds the run's own backup and times.

| What 23 Feb shows | Meaning | Action |
|---|---|---|
| Same changes and baseline digest | Nothing on the I350 surface moved (nightlies never move it) | proceed to approval |
| (a) Different baseline digest, same changes | A clubs, organisations or list row changed (e.g. an admin edit) | find the change; approve only if it is understood and the contract still holds |
| (b) `insertSeason` false, same 18 ids | someone created the exact contract 2027 row | the plan completes only the clubs and organisations (rehearsed E2b/E7b); find out who wrote the row before approving |
| Plan refused: 2027 row differs from the contract | e.g. a row written by the admin match editor (`match-admin.ts` inserts `(year, league, status)` with notes NULL) | STOP. Do not edit the row to fit; owner decision (rehearsed E1/E2) |
| Plan refused: identity problems | a club's `last_season` is not 2026/2027, a slug changed, a historical club marked current | STOP; owner decision (rehearsed E3/E4) |
| Different ids or counts with no refusal | contract or register changed at R | STOP; new review |

If the apply itself refuses with "baseline drift", something changed between plan and apply on the day (rehearsed E6/E7). Nothing was
written. A new plan needs a new capture and a new approval.

## 9. Public and nightly effect (verified on copies)

- **At the opening (no matches yet):** `/seasons/2027` goes from 404 to an empty "Season in progress" page ("— matches", "current only
  as at —", empty ladder, "No votes recorded"); `/seasons` lists 2027 "In progress"; `/seasons/2026` shows "2027 →" instead of "Latest
  season"; home shows 131 seasons, latest 2027; `/clubs` shows 18 ranges ending 2027. Club and player pages, Brownlow (`/brownlow/2027`
  stays 404), records, AFLW, search and other seasons are unchanged. The home page's featured matches change randomly on every render.
  Up to one ISR window per worker until step 9 runs.
- **After the first 2027 round:** the season page shows the round, ladder, leading goalkickers and "as at <date> (round 1)"; club pages
  gain a 2027 row; attendance not supplied shows "—" (NULL, not 0); `brownlow_votes` stays NULL; search answers 2027 questions.
- **Nightly:** before the opening, any 2027 unit HALTs with nothing written (the ISSUE-332 alarm fires). After it, empty feeds apply a
  no-op batch and leave the season row untouched. Units load as above, and re-runs are idempotent.

## 10. Outcomes and failure handling (procedure 01 §7; no retry, no improvisation)

Where it stopped decides what a retry needs.

| Outcome | State | Next |
|---|---|---|
| Wrapper STOP **before** the apply lock (`prod-stage.sh:241-255`): e.g. "the approval window has not opened" (run before 11:00), or a `no_conflicts` STOP 4 because a writer unit or a matching process was active | nothing written, no `apply.lock` | fix the cause and re-run `apply` on the **same** run (gates re-checked; the approval and backup must still be inside their limits). Likely sources at 11:00: any `WRITER_UNITS` timer firing on a 5-minute boundary, if one is installed on production (e.g. the Brownlow poll); the hourly ISSUE-332 check at :17 matches the `settle-` pattern during capture. Launching at about 11:02 avoids the boundary |
| COMMITTED_VERIFIED (exit 0) | opened and independently verified | `accept`, G0, step 9, then G0c the next morning |
| NOTHING_WRITTEN (exit 0) | already open as contracted | `accept`; find out who opened it |
| REFUSED_BEFORE_MUTATION (1) or ROLLED_BACK (2), recorded with an OUTCOME line | nothing written / committed | read the reason (e.g. drift; the in-transaction proof, rehearsed E10). These two outcomes do not block other runs (`stage_run_gate`, `prod-stage.sh:97-104`): a new attempt needs a new capture, plan and approval, which can be the same day |
| **OUTCOME_UNDETERMINED**: the tool printed no OUTCOME line (a tool refusal raised outside the apply transaction, e.g. revision or contract mismatch, wrong target), or was killed, or the state probe contradicts it (`gap029-ops-lib.ts:407-416`) | read `report` and `state`; a refusal outside the transaction wrote nothing, but the wrapper cannot prove it | `report`, then `state`. Never start a second apply. **`stage_run_gate` refuses preflight, capture and apply for every new I350 run until an owner decision** ("one apply per stage: report on it and get an owner decision"). Do not delete or edit the lock or outcome files to get past it |
| Apply process killed while it waited for its lock (tool level: rehearsed E8b) | nothing written, no record; `state` BASELINE | under the wrapper this is OUTCOME_UNDETERMINED (row above). The wrapper launches the apply detached, so a dropped SSH session does not kill it |
| G0 not 0 after COMMITTED_VERIFIED | contradiction | STOP; do not reverse in a hurry; record and escalate |

## 11. Recovery

`docs/v2/evidence/remediation-20261114/rollover/reverse-opening.sql`, as `afldb_owner`, one transaction, owner-run, and only while
nothing depends on 2027. It refuses if the 2027 row is not the untouched opened row, or if any 2027 match, club-season or staging match
exists. First compare its hardcoded id lists with the plan's `changes.clubIds`/`orgIds` (equal on the 21 Dec copy). Rehearsed: it
restores the pre-opening digest, still works after an empty nightly, and refuses once a 2027 match has loaded. After that point the
season is not reversible by script. A problem then is a new incident.

**Case (b) caveat:** if the 23 Feb plan had `insertSeason` false (the contract row existed before the opening, §8), the opening did not
insert the seasons row. The script still deletes it (`reverse-opening.sql:46-48`). Before any reversal in that case the owner decides
whether the row goes (and the DELETE is removed or kept by an explicit decision). The script is not edited here.

## 12. Monitoring after the opening

- G0c (Wed 24 Feb ~05:00): the settle unit `Result=success`, the hourly ISSUE-332 check OK, and a completed settle batch for season 2027
  with no `season_row_missing`.
- First match night (2027-03-17 → morning of 18 Mar): the first real 2027 load; `c7-observe.ts` and the ISSUE-332 hourly check.
- **ISSUE-384 A-01** (Opening Round matching fix, on `main` only) does not affect 2027, which has no Opening Round. The production
  release plan recommends it before 2027 round 2. That is release work (ISSUE-351 path), outside this packet.

## 13. Not covered and not claimed

- No real 2027 nightly has run anywhere. The Round 1 unit is a simulated 2026 grand-final payload with 2027 round fields, used only on
  a disposable copy.
- The production host route (`prod-stage.sh` on the real host, BACKUP_ROOT, the real SSH path) is unexercised. The simulation ran the
  same scripts with local ssh/scp stand-ins on streamanator.
- Production state since the 21 Dec off-host dump is not read. Every February value comes from February.
