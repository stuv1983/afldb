# AFLDB-ISSUE-350 readiness evidence, 21 Dec 2026

Evidence for the February readiness packet [issues/open/AFLDB-ISSUE-350.md](../../../../issues/open/AFLDB-ISSUE-350.md). All runs
took place on streamanator (the DEV host) in the disposable workspace `/mnt/ssd/afldb-i350-20261221`, against disposable PostgreSQL 16
clusters on loopback. **No production contact.** The shared DEV database was not written, and no schedule, service or deployment
changed. The DEV app service was only read (the wrapper's own "app active" and "DEV services unchanged" checks). Evidence class:
REHEARSAL (isolated copies) and SIMULATION (the wrapper ceremony). Neither class is a production result.

## Inputs

| Input | Value |
|---|---|
| Source data | the verified off-host production dump `afldb_prod-20261221-022501.dump`, sha256 `508595f55c632ffda07e130ac36887518d17c822b49844c33db51b7c2411da45`, 30,048,770 bytes, `.verified` marker present (copied, never modified) |
| Tool revision R | `7d92042fd11010eaa20966e2f49ae7a93e286568`, the revision production serves per the records (R8 §2a, A1 22 Nov). Clean detached clone, `git status` empty before and after every tool run |
| Second revision | `3d3b89fbe0e76187e4f11e1792a8700e7d078ceb` (DEV's serving revision), for the revision-mismatch case and the page check |
| Repository base | `origin/main` `e810acf84b8303702fc479eada5e39320452b44f`; the I350 surface is byte-identical at R, `f66286c3` (5 Dec rehearsal) and `e810acf8` |
| Node / PG | Node 22.23.2; PostgreSQL 16.16 |

## Scripts (`scripts/`)

- `i350-iso.sh`: isolated-copy driver. Phases setup, cluster, template, facts (A), open (B/C), repeat (D), faults and faults2 (E),
  nightly (F), reverse (R), pages (G), stop. It runs the tool directly with `--rehearsal` (the rehearsal path admits only
  `afldb_v2_*_test` databases and skips the approval and backup bindings, which the simulation covers).
- `i350-sim.sh`: full ceremony against a simulated production host (separate cluster, own system identifier, port 55494, database
  `afldb_simprod`), through the real `gap029-stage.ts` runner and `prod-stage.sh` in production mode. ssh/scp are the I336 local
  stand-ins (`docs/v2/evidence/issue336-i336-simulation-20261111/scripts/lssh`, `lscp`), which accept only host `dev` on streamanator.
- `hist-digest.sql`: read-only md5 digest of 26 surfaces the opening must not change.
- `restore-dump.mjs`: dump restore helper (copy of the ISSUE-348 sealed `restore348.mjs`, which R lacks).
- `repro/`: settle harness bodies, from `remediation-20261114` `gen350.py`. `body_H.frag` is new: a **simulated** 2027 Round 1 unit
  (the shared 2026 grand-final sample with 2027 round fields) loaded through the real 2027 vocabulary and identities. Its second player
  (synthetic `CD_I500001`) is bridged to a synthetic player on the copy, as the harness bridges the first.

## Results (`logs/iso/`, `logs/sim/`)

**A. Baseline** (`run-facts.log`, `a-baseline/`): ledger 118, head `118_fixtures_unconfirmed_participants.sql`; seasons 130
(1897–2026); 18 current clubs, all `last_season` 2026; 21 organisations (18 at 2026); 2027 identity resolved 0/21; 2027 fixtures 218
(rounds 1–24 plus finals, 2027-03-17 to 2027-07-04), no Opening Round; 2027 matches 0; staging 2027 0; import_batches 126 (last three
are daily completed settles, season 2027, ~05:01 AEDT); G0 exit 10 NOT_OPEN, digest `de1f574b…`.

**C. Opening** (`run-open.log`, `c-open/`): plan NOT_OPEN, `insertSeason` true, ids `[1,3,4,5,6,9,10,11,12,13,15,16,17,18,20,21,23,24]`:
"PLAN vs R8 expected writes: EQUAL". Apply COMMITTED_VERIFIED; verify 0 problems, audit batch present; state PLANNED RESULT PRESENT;
G0 exit 0 OPEN, identityResolvedForYear 18, lists 18/18, digest `803bd836…`; audit row: read 19, inserted 1, updated 36, rejected 0.
The 26-surface historical digest is identical before and after. Public-effect queries: home totals 130→131, season bounds, admin
ceiling and db-health max 2026→2027, seasons in progress 0→1.

**D. Repeat** (`run-repeat.log`): re-plan OPEN 0/0 → NOTHING_WRITTEN; the original plan re-applied → REFUSED_BEFORE_MUTATION "baseline
drift"; batches and digests unchanged. (The `apply-orig.json` ENOENT line is noise: a refused apply writes no record.)

**E. Failure cases** (`run-faults.log`, `run-faults2.log`). 12 valid cases. Harness runs that failed are disclosed in the table: E8 and the first E8b attempt are superseded. `faults2` ran twice, so E2b and E7b each appear twice in the log with the same results, and only the second E8b attempt is valid:

| Case | Result |
|---|---|
| E1 existing 2027 row, status complete | G0 11 REFUSED; plan refused; nothing written |
| E2 2027 row with notes NULL (the admin match editor's shape), clubs at 2026 | refused (not the contract row). Recorded as found |
| E2b contract-exact 2027 row, clubs at 2026 | NOT_OPEN; plan `insertSeason` false, same 18 ids; COMMITTED_VERIFIED; G0 OPEN, digest `803bd836…` |
| E3 a current club at `last_season` 2025 | refused |
| E4 historical club marked current, plus a slug change | refused |
| E5 plan at R, apply from a clean checkout at `3d3b89fb` | refused "plan operation, revision or contract differs"; nothing written |
| E6 a club row changed between plan and apply | REFUSED_BEFORE_MUTATION "baseline drift"; state OTHER; nothing written |
| E7 notes-NULL row inserted between plan and apply | apply refused (drift); re-plan refused (non-contract row) |
| E7b contract-exact row inserted between plan and apply | apply refused (drift); re-plan writes only clubs/orgs; COMMITTED_VERIFIED |
| E8 (first attempt) | **harness defect**: the kill hit the `isolated-pg run` wrapper, not the apply, which then committed once the lock was released. Superseded by E8b |
| E8b, first attempt (`run-faults2.log:43-66`) | **harness defect**: the waiter query found no waiting backend ("apply node pid=none"), so nothing was killed and the apply committed after the lock was released. Superseded |
| E8b, second attempt: apply node process SIGKILLed while its lock request waited (1 ungranted lock observed) | no record written; state BASELINE; batches unchanged; G0 NOT_OPEN; a new apply then COMMITTED_VERIFIED |
| E9 read DSN naming another database; writer = backup role; G0 with a wrong asserted OID | "wrong target; no connection authorised"; "permission denied for table seasons" → REFUSED_BEFORE_MUTATION; G0 exit 2 with no read |
| E10 trigger changes `clubs.notes` during the UPDATE | ROLLED_BACK (exit 2), "post-write verification failed"; nothing committed |

**F. Nightly** (`run-nightly.log`, settle harness at R, scratch test files removed afterwards, pinned checkout clean):

- F-A unopened copy, one 2027 unit: HALT `season_row_missing`, applied false, nothing written, 0 batches retained.
- F-N opened copy, empty feed: applied true, completeness complete, batches 127→128. The season row is untouched (all measured columns
  still NULL; read afterwards).
- F-H opened copy, simulated Round 1 unit: the first attempt rolled back `require_complete_source` (unresolved synthetic second player:
  the completeness gate working). After the bridge: applied, 11 canonical rows, 1 match (round_type home_and_away, round 1, home club
  identity resolved for 2027), season row match_count 1, club_count 2, last_loaded_round 1; club_seasons 2 (ladder 1/2); 2 player rows;
  attendance NULL; brownlow_votes NULL in both rows; zeros only where the feed gave 0. H2 (same unit again): 0 inserted, 0 updated,
  0 recompute runs.
- Pre-2027 matches, club_seasons and player_match_stats identical to the template. Whole-table differences are only the 2027 rows,
  the synthetic players and identities, and the harness actor.
- `c7-observe` on the copy: NO_BATCH (exit 13). Information only: its cutover window does not cover the copy's batches.

**R. Reversal** (`run-reverse.log`): the script's ids equal the plan's. On the opened copy: reversed (18, 18, 1), G0 back to 10, digest
back to `de1f574b…`, historical digest equal to the pre-opening one. After an empty nightly (F-N copy): reversed, digest
`de1f574b…`. On the copy holding the simulated match: refused, nothing changed.

**G. Public pages** (`run-pages.log`, `g-pages-textdiff.txt`, `g-pages-alt-textdiff.txt`): `next dev` at R (and at `3d3b89fb`) on
loopback :3950 against closed / opened / opened-plus-Round-1 copies; 26 routes (10 at `3d3b89fb`). No 5xx and no error markers in any
state once the harness supplied a throwaway session secret. The first two runs failed on harness setup: a symlinked `node_modules`
(Turbopack refuses it) and a missing secret (the search route 500s without one). Their output is retained at the top of the log.
Expected differences only: `/seasons/2027` 404 → 200 (empty in-progress page) → round 1 page; `/seasons` +2027 "In progress";
`/seasons/2026` "Latest season" → "2027 →"; home 130→131 seasons, latest 2027; `/clubs` 18 ranges end 2027; club pages gain 2027 only
after a match. `/brownlow/2027` stays 404. Club, player, records, AFLW and search pages are otherwise unchanged; the home and AFLW
featured matches are random per render.

**S. Full ceremony simulation** (`logs/sim/*.log`, `logs/sim/ceremony/`): setup (simulated cluster restored from the same dump);
`prepare` (upload, capture: dump sha256 `e0395499…`, restore-assembly on the restore cluster with "DEV services unchanged", evidence
verified, plan `5d6676a4…`, same 18 ids, manifest); negatives N1 apply without approval (STOP exit 3), N2 wrong digest (refused), N3
approval 4 days out (refused: outlives the plan **and** the backup limit), N4 expiry past capture + 23 h 40 min (refused), N5 unknown
revision (exit 20), N6 stage/run mismatch (exit 2), N7 state BASELINE; approve (statement names D-350-1, the full digest and revision,
the backup and restore evidence, and the window); apply (detached) COMMITTED_VERIFIED; report; state; accept (verify 0 problems);
P1–P3 apply, capture and plan after acceptance all STOP exit 21 (no extra backup); G0 OPEN, digest `803bd836…`.

## Deviations and limits

- Simulated inputs only. No real 2027 result exists, and nothing here stands for a 2027 production nightly.
- The production host, its BACKUP_ROOT and real SSH were not exercised; the simulation is the same scripts on one host.
- `logs/iso` excludes page HTML and full page text (only the diffs and the empty 2027 page text are kept). `ev-private` (server logs)
  stayed on the host and was deleted with the workspace.
- The R8 timing statement is corrected in the packet §2; R8 itself is a retained historical record and is not edited.

## Independent review (21 Dec 2026)

One read-only reviewer (a fresh agent; no edits, no server contact) checked the packet, this evidence, the new test and the tracker
edits. It found no CRIT or HIGH issues. It verified the core claim in code: 24 h limits on plan, approval and backup; the wrapper's
capture + 23 h 40 min approval cap; one plan per run. It also confirmed that the same-day 23 Feb sequence, including a future
`--not-before`, is admissible by every gate. All findings were applied in the packet:

- **M1, retry rules:** a wrapper STOP before the apply lock can be re-run on the same run, and an OUTCOME_UNDETERMINED (killed apply,
  or a tool refusal with no OUTCOME line) blocks every new I350 run until an owner decision (`stage_run_gate`). Packet §3 and §10 now say
  so, and recommend launching at about 11:02, off 5-minute timer boundaries.
- **M2, G0b:** one rule. G0b is signed before the apply, or the owner records the R8 §3 row 1 decision in writing.
- **M3, no release before the apply:** the production profile pins ledger 118; the ISSUE-351 successor carries migration 119.
- **M4, reversal in case (b):** the script would delete a seasons row the opening did not insert; this is an owner decision first.
- **LOW:** this README now discloses the first E8b miss and the doubled E2b/E7b runs (12 valid cases); a wrapper test for the future
  `--not-before` path and the 23 h 40 min cap (`tests/gap029-ops.test.ts`); `GENUINE_PRODUCTION`; the approval timing kept out of the
  weekly slot; the two drift meanings separated; the line citation corrected.
