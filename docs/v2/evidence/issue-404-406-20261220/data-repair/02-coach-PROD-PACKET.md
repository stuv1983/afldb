# AFLDB-ISSUE-404: coach repair production packet

## STATUS: NOT EXECUTED. Production is untouched. Nothing here may be run without the owner's separate, explicit approval.

**Verify step, revision 2 (24 Dec 2026, AFLDB-ISSUE-362 D-362-3).** `02-coach-verify.sql` prints md5 fingerprints, some of them over
`auth_users` rows, so it is no longer run against production. Use `r2/i408-verify.sh` (same checks, columns and rows; fingerprints stay
in a 0600 file on the host; the output is counts and EQUAL / DIFFER). The old file is kept byte-identical because earlier evidence pins
it. The apply and rollback files are unchanged. Read `r2/README.md` first; r2 needs its own review before use.

The headers of the pinned `01-hof-PROD-apply.sql` and `01-hof-PROD-rollback.sql` still name the old HOF verify file. That comment is
superseded: use `r2/i408-verify.sh` for every verify step. The coach files name none.

**Getting r2 onto the host.** The production candidate `3439bb3f` does not contain r2. Copy the whole `data-repair/` directory from the
`main` commit that merged it (name that commit in the sitting record), then run `cd r2 && sha256sum -c SHA256SUMS` on the host and expect 9 OK.
Run the apply files from that same copy.

Files (this folder): `02-coach-PROD-apply.sql`, `02-coach-PROD-rollback.sql`; the actor step is W-HOF's `00-actor-PROD-apply.sql`; the read-only check is
`r2/i408-verify.sh ... coach`.

## What is different from DEV
* **Target.** Fixed. Each file begins with the psql gate (`production_packet_approved` must be passed and true, otherwise `\quit`), then asserts inside the
  transaction that `current_database() = 'afldb_prod'` and that `expected_db` is `afldb_prod`. There is no override. The DEV files accept only `afldb_dev` or
  `afldb_i404_*_rehearsal` and refuse `afldb_prod` by name.
* **Ids are resolved, never assumed.** The DEV file asserts the DEV ids (315, 236, the four coach ids, the four player ids, the 11 match ids). The production
  file asserts none of them: it resolves by natural key and prints what it found. Match = `matches.match_key` (e.g. `1940|8|1940-06-15|North Melbourne|Geelong`);
  club = slug `north-melbourne`; coach = `coaches.afltables_coach_path`; player = the `afltables` `external_identities` row (`players/P/Paddy_OBrien.html`, ...).
  A missing or duplicated key STOPs.
* **Every before-value is asserted, not assumed.** Production already holds the 2026 assignments and its state could not be read by this run, so every guard turns an unknown into a STOP:
  * the actor is exactly the attribution-only account (disabled, no password, no TOTP, no counter, no temporary flag, no delegated power, no sessions, no open invite);
  * Jim Adamson: `name_key 'Adamson, Jim'`, born 1905-08-01, `source_games_coached = 11`, linked, linked player a Jim Adamson born 1905-08-01; Len Thomas has **exactly 7** North Melbourne 1940 rows;
  * each of the 11 matches: season 1940, `home_and_away`, not final, round, date, both scores (AFL Tables values), North Melbourne is one side;
  * each of the 11 sides: either entirely absent (no `match_coaches` row, no override, no audit row) or exactly the repaired state; **anything else STOPs** (for example a production row already assigning another coach, a different source, or a pre-existing override, active or inactive);
  * the four coaches and four players: `name_key`, `given_name`, `surname`, equal birth dates, `display_name` equal to the source spelling (or exactly the corrected one), no pre-existing override or audit row on the target keys;
  * a run is all-before or all-after for each family (D, G); a mix STOPs.
* **Nothing else may change**, proved in the same transaction by md5 fingerprints of every other row of `match_coaches`, `coaches`, `players`, `data_overrides`, `data_edits` and `auth_users`, and by exact count deltas (+11, +19, +19).
* Everything else is the same logic, generated from the same specification as the DEV files.

## Preconditions the operator must satisfy first
1. **Actor address (F-A1, resolved 21 Dec 2026):** the actor is `system-data-corrections@afldb.com` (not `.invalid`, which the production promotion identity gate refuses); run `00-actor-PROD-apply.sql` first. **Hard precondition (S6-04):** the production release that contains the ISSUE-404 `data/awards/hall-of-fame.csv` change is deployed BEFORE this packet runs, so no Hall of Fame reload from an older CSV can revert rows 47/87/263/287 afterwards.
2. `00-actor-PROD-apply.sql` has been applied (it is the only creator of the actor; this packet never creates one and STOPs if it is absent).
3. Production read-only pre-check: take the r2 baseline (second command below). Expect the 11 sides to show no coach; "coaches without a match row" to include Adamson (Carr and Fraser are NOT in it on production: the 21 Dec read-only check found their 2026 assignments there, 23 and 16, `env/H-CARR-FRASER.md`; the DEV-only expectation of three was corrected here on 21 Dec 2026); the four people at their source spellings. If production already reflects any change, the apply STOPs.
4. A restore-verified production backup taken immediately before; the rollback is the logical undo, the backup the physical one.
5. The DEV run passed `02-coach-verify.sql` and the DEV public check (`README-COACH.md`, operator step 5).
6. Release order: the presentation change (`games` NULL for a coach with no match, the summary sentence) is code and ships with the release; the data packet does not depend on it. After the data packet, Adamson has 11 games; Carr (23) and Fraser (16) are unchanged on production (this packet never touches them; on DEV they still show "not recorded" until the ISSUE-333 O1 catch-up, ISSUE-409).

## Order and commands (operator; PG* environment, never a DSN with a password on argv; run as `afldb_owner`)

    psql -X -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f 00-actor-PROD-apply.sql
    bash r2/i408-verify.sh baseline coach --db afldb_prod --state-dir <absolute 0700 directory>   # after the HOF packet is finished
    psql -X -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f 02-coach-PROD-apply.sql
    bash r2/i408-verify.sh compare coach --db afldb_prod --state-dir <same directory> --expect applied   # must end VERDICT: PASS

Expected on success: `D APPLIED: 11 match_coaches + 11 data_overrides + 11 data_edits rows (actor auth_users.id N, coach C, club 16)`, `G APPLIED: 4 coaches + 4 players ...`,
`COACH REPAIR VERIFIED IN TRANSACTION` with `match_coaches X -> X+11`, `data_overrides Y -> Y+19`, `data_edits Z -> Z+19` (X, Y, Z are production's own). The club id printed should be 16 and the Adamson coach id 315 if production matches DEV; if either differs that is information, not an error, because the file works on keys.

If it prints `STOP: ...`, nothing was written. Report the full line (it names the failed guard and, for state mismatches, the per-row classification). Do not edit the packet to get past a guard.

Rollback: `02-coach-PROD-rollback.sql` (same gate), then `compare coach ... --expect unchanged`, then `00-actor-PROD-rollback.sql` only if nothing else references the actor.

## What was rehearsed
The two production files were run on a stand-in database named `afldb_prod` in the private cluster (a restored copy of DEV, **not production**): refusal without the approval flag, refusal with a false flag, refusal on a database with any other name, the DEV file refusing the production name, apply, apply again (`ALREADY APPLIED, 0 writes`), the verify with `expected_db=afldb_prod`, rollback, rollback again (`NOTHING TO ROLL BACK`), and the fingerprints after the rollback identical to the source copy (`PROD-STUB-EXACTLY-RESTORED`). See `02-coach-REHEARSAL.md` section 6 and the transcript.
Not rehearsed, because it cannot be without production: production's own before-state (its 2026 assignments, its override table, its coach rows). The guards exist to turn that unknown into a STOP.


**F-A1 disposition (orchestrator, 21 Dec 2026).** Resolved without an owner round-trip (MED, orchestrator-owned): the actor email is `system-data-corrections@afldb.com` in every packet, the actor tool constant and its test (DEV and production alike, one reusable identity). Reason: `.invalid` is refused by the production promotion identity gate (`tools/db/promotion-check.ts:961-1006`), which would block every later production promotion; `afldb.com` is the project's own domain, no mailbox is intended for that local part (not verified against the domain's mail configuration), and per section 1 of `00-actor-AUTH-PATHS.md` mail delivery grants no access (the only enabling path is a deliberate super_admin invite, which the creation guard refuses while open). Rehearsal transcripts recorded before this change still show the earlier `.invalid` address; the SQL logic is unchanged apart from the address literal. Any precondition above asking for an F-A1 decision is satisfied by this note.
