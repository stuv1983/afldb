# AFLDB-ISSUE-404: Hall of Fame production packet

## STATUS: NOT EXECUTED. Production is untouched. Nothing here may be run without the owner's separate, explicit approval.

**Verify step, revision 2 (24 Dec 2026, AFLDB-ISSUE-362 D-362-3).** `01-hof-verify.sql` prints md5 fingerprints, some of them over
`auth_users` rows, so it is no longer run against production. Use `r2/i408-verify.sh` (same checks, columns and rows; fingerprints stay
in a 0600 file on the host; the output is counts and EQUAL / DIFFER). The old file is kept byte-identical because earlier evidence pins
it. The apply and rollback files are unchanged. Read `r2/README.md` first; r2 needs its own review before use.

**Do not follow the header of the pinned `01-hof-PROD-apply.sql` and `01-hof-PROD-rollback.sql` where it names `01-hof-verify.sql`.** That comment is older than
revision 2; the file is unedited because its hash is pinned. Use `r2/i408-verify.sh` for every verify step.

**Getting r2 onto the host.** The production candidate `3439bb3f` does not contain r2. Copy the whole `data-repair/` directory from the
`main` commit that merged it (name that commit in the sitting record), then run `cd r2 && sha256sum -c SHA256SUMS` on the host and expect 9 OK.
Run the apply files from that same copy.

Files (all in this folder): `00-actor-PROD-apply.sql`, `00-actor-PROD-rollback.sql`, `01-hof-PROD-apply.sql`, `01-hof-PROD-rollback.sql`,
and (read-only) `r2/i408-verify.sh ... hof`.

## What is different from DEV
* **Target.** Fixed: each file begins with a psql gate (`production_packet_approved` must be passed and true; otherwise `\quit`), then asserts
  inside the transaction that `current_database() = 'afldb_prod'` and that `expected_db` is `afldb_prod`. There is no override. The DEV files
  accept only `afldb_dev` or `afldb_i404_*_rehearsal` and refuse `afldb_prod` by name.
* **Keys.** Production `hall_of_fame.id` values are not assumed to equal DEV's. Every row is found by (`name`, `inducted_year`, source `wikipedia`);
  a missing or duplicated key STOPs.
* **Everything else is the same logic**, generated from the same specification: before-state guards on every value, exact-actor check, a check
  that no override already exists on any of the 6 override keys, a check that the player linked to Haydn Bunton Sr is the footballer born
  1911-07-05 and that no second Bunton exists in `players`, asserted counts, idempotent re-run, exact rollback.

## Preconditions the operator must satisfy first
1. **Actor address (F-A1, resolved 21 Dec 2026):** the actor is `system-data-corrections@afldb.com` (not `.invalid`, which the production promotion identity gate refuses); run `00-actor-PROD-apply.sql` first. **Hard precondition (S6-04):** the production release that contains the ISSUE-404 `data/awards/hall-of-fame.csv` change is deployed BEFORE this packet runs, so no Hall of Fame reload from an older CSV can revert rows 47/87/263/287 afterwards.
   (`tools/db/promotion-check.ts:961-1006`). Either choose a non-reserved address (pass `-v actor_email=...` to **all** the production files, or edit the
   single `\set actor_email` line) or accept that the actor must be removed (`00-actor-PROD-rollback.sql`) before the next promotion check.
2. Production read-only pre-check: take the r2 baseline (first command below) and compare its rows to the before-state in `README-HOF.md`. In particular
   production must have all 10 rows in the before-state; if production already reflects any change, the apply STOPs and nothing is written.
3. A restore-verified production backup taken immediately before; the rollback files are the logical undo, the backup is the physical one.
4. The DEV run has passed `01-hof-verify.sql` and the DEV public check (`README-HOF.md`, operator step 7).
5. Production's CSV (`data/awards/hall-of-fame.csv`) is already on the deployed release, or the reload would reapply rows for A, C and E from the old
   file; deploying the CSV change first (or accepting the next import to supply it) keeps the two routes consistent.

## Order and commands (operator; PG* environment, never a DSN with a password on argv)

    bash r2/i408-verify.sh baseline hof --db afldb_prod --state-dir <absolute 0700 directory>
    psql -X -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f 00-actor-PROD-apply.sql
    psql -X -v ON_ERROR_STOP=1 -v production_packet_approved=yes -f 01-hof-PROD-apply.sql
    bash r2/i408-verify.sh compare hof --db afldb_prod --state-dir <same directory> --expect applied

Expected on success: `ACTOR CREATED` (or `VERIFIED, UNCHANGED`), `APPLIED: 10 hall_of_fame rows updated (row count unchanged ...), 6 overrides, 10 audit rows,
1 link decision`, and the verify output matching the DEV effect table (active/void/legend/linked/unlinked counts are production's own: the **deltas** are
active -3, void +3, active linked -4, active unlinked +1, legend-flagged active unchanged).

The compare must end `VERDICT: PASS` and must run before the coach packet starts. PASS proves that the ten rows hold the values the repair
recorded, that its 6 overrides and link decision exist, and that nothing outside the targets changed. Still read the ten rows and the counts
printed above it against the DEV effect table.

Rollback: `01-hof-PROD-rollback.sql`, then `compare hof ... --expect unchanged`, then `00-actor-PROD-rollback.sql`.

## What was rehearsed
The four production files were run on a private-cluster stand-in database named `afldb_prod` (a restored copy of DEV in a private, network-isolated
cluster, **not production**): refusals without or with a false approval flag, refusal on any other database name, DEV files refusing the production name,
then actor create and repeat, apply and repeat (no-op), verify, rollback and actor removal. See `01-hof-REHEARSAL.md`.
Not rehearsed, because it cannot be without production: the production before-state itself. The guards exist precisely to turn that unknown into a STOP.


**F-A1 disposition (orchestrator, 21 Dec 2026).** Resolved without an owner round-trip (MED, orchestrator-owned): the actor email is `system-data-corrections@afldb.com` in every packet, the actor tool constant and its test (DEV and production alike, one reusable identity). Reason: `.invalid` is refused by the production promotion identity gate (`tools/db/promotion-check.ts:961-1006`), which would block every later production promotion; `afldb.com` is the project's own domain, no mailbox is intended for that local part (not verified against the domain's mail configuration), and per section 1 of `00-actor-AUTH-PATHS.md` mail delivery grants no access (the only enabling path is a deliberate super_admin invite, which the creation guard refuses while open). Rehearsal transcripts recorded before this change still show the earlier `.invalid` address; the SQL logic is unchanged apart from the address literal. Any precondition above asking for an F-A1 decision is satisfied by this note.
