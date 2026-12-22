# AFLDB-ISSUE-419: owner pre-checks and verification for the first approved writer run

Scope: the first run, on a database that has never run them, of the two ISSUE-416 round 2 writers:

- the DraftGuru backlog writer `tools/rebuild/draftguru/backlog_issues.sql` (run by `import_draftguru.py`), which owns
  `unlinked_player_with_games` rows keyed `draftguru-person:<player_url>`;
- the AFL Tables birth-date stage `tools/migration/enrich_birth_dates_afltables.py`, which owns `dob_conflict`
  assertions under the pass key `afltables_club_list`.

Everything below is **operator-run**. Stream E (Claude) ran none of it against shared DEV or production; the pre-check
script was run only against a private disposable copy (result in "Validation of the script" below).

> **Caution (independent review RE, MED-1, confirmed): do not accept discrepancies on production until the promotion
> carry-over of `data_issues` resolutions is decided.** Acceptances are resolved `data_issues` rows. A canonical
> rebuild and promotion replaces `data_issues` with the rebuilt copy, whose writers have filed every discrepancy open
> again: all acceptances would silently reopen (and `players.dob_disputed` would be set again). The coordinator is
> opening a separate tracked issue for this. Writer runs and review on DEV, and acceptances on DEV, are unaffected.

## 1. The pre-check script

File: `tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql` (branch `claude/on-419`).

```sh
PGOPTIONS='-c default_transaction_read_only=on' psql -X -v ON_ERROR_STOP=1 \
  -f tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql "<DSN from a 0600 file or a pg_service entry>"
```

- Read-only twice over: one `BEGIN TRANSACTION READ ONLY ... ROLLBACK` block, and `PGOPTIONS` makes the session
  read-only on the server. Every statement is a `SELECT`. Run it as the owner role (the session is read-only regardless): block [0] reads
  `afldb_meta.schema_migrations`, which is not in the app role's readable set.
- Do not put a password DSN in argv on a shared host; use `PGPASSFILE`/`pg_service.conf` or `PG*` variables.
- Save the full output in the run record before step 3 below.

### Interpretation, block by block

| Block | What it shows | Expected | Act on |
|---|---|---|---|
| [0] | database, role, `transaction_read_only`, latest migration | the intended database; `on`; `119_draftguru_gate_app_read.sql` (the CAND-M ledger; ISSUE-419 adds no migration) | anything else: stop, you are on the wrong database or an unexpected ledger |
| [1] | **F-005**: open `unlinked_player_with_games` rows with no `issue_key` (written by the retired `import_draft.py`) | legacy-descended DEV/production: some; canonical rebuild: 0 | the first backlog-writer run resolves every one as `superseded by keyed tracking (AFLDB-ISSUE-416)` and opens a keyed issue per person still in the backlog. Nothing is deleted |
| [2] | F-005 detail, oldest first, 50 rows | rows describing the old untracked backlog | if any row's description/details carries a human decision, copy it into the run record first: its open state is replaced by the writer's `superseded` resolution |
| [3] | **R-04**: resolved `dob_conflict` rows and players | small on DEV/production, 0 on a canonical rebuild | each is an adjudication under a pass key other than `afltables_club_list`; see [4] |
| [4] | R-04 detail by pass key (`club_list`, `legacy_club_list`, `legacy_register`, `afltables_club_list`, ...) | | rows **without** `afltables_club_list` whose disagreement still stands will be filed ONCE more under the new key on the first run. That is expected (the stage only honours adjudications of its own assertions); re-accept them in `/admin/player-links/discrepancies` with a reason that cites the earlier adjudication. Rows already carrying `afltables_club_list` are not refiled |
| [5] | prediction: `backlog_people`, `open_keyed`, `accepted_keyed`, `open_dob_conflict`, `open_dob_conflict_canonical_key`, `players_dob_disputed` | before the first run on DEV/production: `open_keyed` = 0, `accepted_keyed` = 0 | after the run, `open_keyed` should equal `backlog_people` (no acceptances exist yet) |
| [6] | D5 invariant: `dob_disputed` against open `dob_conflict`/`dob_internal_conflict` | 0 and 0 | non-zero is pre-existing drift: record it; the writers recompute the flag only for players they touch |

### Validation of the script (private copy only)

Run on Linux `streamanator`, private cluster 127.0.0.1:55680, database `afldb_v2_e419ui_test` (a copy of the
Stream E seeded + bridged base, after four synthetic backlog people were seeded and the real backlog writer had run):
`psql exit 0`; [0] `transaction_read_only = on`, latest `119_draftguru_gate_app_read.sql`; [1] 0; [3] 0/0;
[5] `4 | 4 | 0 | 2 | 2 | 2`; [6] `0 | 0`. Evidence:
`/mnt/ssd/afldb-overnight-20261222/E/evidence/prechecks-ui-copy.txt`. The non-zero F-005/R-04 paths were not
exercised (a canonical rebuild has no legacy rows); their predicates are the writers' own (`issue_key IS NULL`;
`disputed_by` keys).

## 2. Before an approved run

1. Owner approval for the target (DEV first, production only after DEV is accepted), in the run record.
2. Run the pre-check script (section 1) and save its output.
3. Take the target's normal pre-change backup (DEV: the DEV backup routine; production: the release backup
   procedure), and record its identity.
4. Confirm the release carrying the writers and the `/admin/player-links/discrepancies` page is the one deployed
   (ISSUE-419 code is on branch `claude/on-419`, not in CAND-M `3439bb3f`; the writers themselves are ISSUE-416's).

## 3. The run (operator)

Use the documented entry points only (no ad hoc SQL):

- DraftGuru import with the backlog writer: `tools/rebuild/draftguru/import_draftguru.py` as in the ISSUE-416
  round 2 runbook (`docs/v2/evidence/issue416-gates-r2-20261222/README.md`). Record its `backlog issues: opened /
  refreshed / resolved / superseded` lines.
- Birth-date stage: `tools/migration/enrich_birth_dates_afltables.py` with the target's club-list snapshot label.
  Record the `dob_conflict (afltables_club_list): filed / updated / removed / unchanged` line. The stage has
  `--dry-run` (reconcile and report, write nothing): run it first and compare its counts with pre-check [3]/[4].

## 4. Verification after the run

1. Re-run the pre-check script. Expected:
   - [1] = 0 (every unkeyed row superseded);
   - [5] `open_keyed` = `backlog_people`, `accepted_keyed` = 0;
   - [5] `open_dob_conflict_canonical_key` = the stage's `filed` count plus previously open canonical rows;
   - [6] = 0 / 0.
2. Writer counts against the pre-check: `superseded` = [1]; `opened` = `backlog_people` minus any person who
   already had an open keyed issue; the birth-date `filed` count includes the R-04 refiles from [4].
3. Admin review in `/admin/player-links/discrepancies` (super admin; on production, review only: see the caution at
   the top): the backlog list shows every backlog person as
   `open` with the reported games and a proposed resolution; confirmed-unlinked identities are listed; open
   birth-date disagreements show source, snapshot, asserted vs stored date and the evidence rows.
4. **Idempotence:** run both writers a second time unchanged. Expected: backlog `opened 0, refreshed 0, resolved 0,
   superseded 0`; birth-date `filed 0` and every other count unchanged; pre-check [5] identical.
5. (DEV, or production only once MED-1 is decided.) After the first acceptances are recorded through the page, a third unchanged run must still file nothing for
   them (the writers' acceptance rules; proven on private data, see RETURN.md).
6. Release gates: `tests/integration/release-gates.test.ts` against a disposable restore of the target, if the
   owner wants gate evidence for the target (never against the live database).

## 5. Rollback

The writers only write `data_issues` (and recompute `players.dob_disputed` from it); acceptances only resolve
`data_issues` rows (plus `dob_disputed` and a `data_edits` audit row for birth dates). A bad run is reverted from the
step 2 backup; individual rows are never deleted by hand.
