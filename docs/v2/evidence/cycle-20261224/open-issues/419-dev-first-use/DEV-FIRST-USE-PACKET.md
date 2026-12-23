# AFLDB-ISSUE-419: DEV first use, owner-run packet, rehearsed on a private copy (cycle 24 Dec 2026, stream O)

**Status: prepared and rehearsed. Nothing was written to shared DEV.** The owner runs §3–§6 on DEV. Claude ran only two
things on shared DEV, both read-only: the counts in §1, and the DraftGuru gate `plan`, which opens a
`default_transaction_read_only` session and asserts it. Everything else ran on `afldb_v2_o419dev_test`, a private restore
of the 23 Dec DEV backup (`/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z/afldb_dev-20261223T155409Z.dump`,
SHA-256 checked, `pg_restore` exit 0 with no stderr, ledger 120, privileges rc 0). That restore runs on a stream-O cluster
on `127.0.0.1:55975`, with code at `main` `4930000b`. DEV serves `1dd26324`, and `1dd26324..4930000b` changes records only:
no file under `tools/`, `src/` or `data/reference/` differs.

This packet supersedes two lines of the 22 Dec owner guide
([`OWNER-PRECHECKS.md`](../../../overnight-20261222/419/OWNER-PRECHECKS.md)) for DEV. That guide expects `[0]` to show
`119_draftguru_gate_app_read.sql` and says "anything else: stop". DEV is at **120** (`120_data_issue_adjudications.sql`,
ISSUE-421, applied 23 Dec 07:40:29Z), so on DEV 120 is the expected value. The script's own comment
(`tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql`:15) still says 119. Correcting that comment is proposed in
the ledger text; this cycle did not edit it.

## 1. What DEV holds today (read-only, 23 Dec 20:18Z and 20:39Z)

| Item | DEV `afldb_dev` | Source |
|---|---|---|
| Ledger | 120 migrations, latest `120_data_issue_adjudications.sql`; session `read_only=on` | [`../results/dev-readonly-20261224.txt`](../results/dev-readonly-20261224.txt) A |
| `unlinked_player_with_games`, `dob_conflict`, `dob_internal_conflict` rows | 0, 0, 0 (no row of any status) | same, C |
| `data_issue_adjudications` rows; unledgered human resolutions | 0; 0 | same, C |
| DraftGuru matching backlog (`draft_persons.is_matching_backlog`) | **0 people** | pre-check `[5]` `backlog_people 0` |
| Pre-check `[1]` F-005, `[3]` R-04, `[6]` D5 | 0; 0 / 0; 0 / 0 | same, D |
| DraftGuru `import_batches` | 9, latest id 182, completed | same, C |
| Gate `plan --target dev --link-only` | **`PLAN: REFUSED`** (rc 1), on one person, as on 7 Dec. See §2 | [`results/dev-gate-plan-20261223T2039Z.txt`](results/dev-gate-plan-20261223T2039Z.txt) |

## 2. Findings that change what the owner can expect on DEV

1. **The backlog kind cannot get a first acceptance on DEV.** DEV has no matching-backlog person. The real DraftGuru
   link-only run on the copy opened 0, refreshed 0, resolved 0 and superseded 0 backlog issues. The run after it found
   0 candidates, so no backlog row was offered. This needs an owner decision (O-419-DEV-1 in RETURN): either accept that
   the backlog acceptance has been proven on isolated seeded copies only (stream E, 22 Dec; stream Q, 23 Dec (b)), or
   leave this part of the DEV first use open until a real backlog row exists. Production has not been read.
2. **The birth-date stage on DEV writes more than discrepancy rows.** Dry run and real run on the copy gave the same
   figures:
   - 21 club artefacts verified, 16,731 rows, 13,364 distinct paths;
   - 13,352 resolved and 12 unresolved, listed and never matched by name;
   - **92 NULL birth dates filled**;
   - 13,253 agree; **2 disagree**: player 11043 (2002-09-19 stored, 2001-10-22 in the club list) and player 6330
     (1997-03-06 stored, 1996-03-06 in the club list);
   - 2 `dob_conflict` issues filed, `dob_disputed` recomputed for 2 players;
   - 1 `import_batches` row with 13,347 evidence rows, giving 13,347 of 13,365 players with a birth date.

   So the first real run on DEV changes `players.dob` for 92 players. That is the writer working as designed: it fills
   only NULLs and keeps a disagreement. It is still a DEV data change beyond ISSUE-419, and the owner should approve it
   knowing that.
3. **The DraftGuru gate refuses on DEV, for the known reason.** Checks 6.3, 6.8, 6.9 and 8.1 fail on one person, DraftGuru
   `gary_stevens/1` (draft person 1685). An admin decision made on DEV on 7 Dec (ISSUE-382) links that person to player
   4745, and the gate counts it as a live decision that outranks the bridge (WARN 3.4). The ISSUE-385 resolution recorded
   this refusal as expected for any future `--target dev` link-only plan.

   The rehearsal shows what the real writer then does. It updates exactly 1 `draft_persons`, 1 `draft_picks` and
   1 `external_identities` row, and links nobody new:
   - on DEV now (read-only): person 1685 and pick 482 are `resolved` to 4745 with no `match_method` and no note, and
     identity 15144 is `unmatched` with no player;
   - on the copy after the run: all three are `resolved` to 4745, `match_method = draftguru_explicit_admin_decision`,
     note "explicit human decision: linked".

   The writer brings the identity row into line with the 7 Dec decision. The owner chooses whether to run the writer
   despite the gate refusal (O-419-DEV-2). Recommended: run it, because the backlog writer only runs inside it. The
   alternative is to skip the DraftGuru run on DEV, which gives up nothing for ISSUE-419 because the backlog kind is
   empty (finding 1).
4. **Re-runs and acceptances held on the copy.** Each writer run again unchanged:
   - DraftGuru: 0 / 0 / 0 rows updated, 0 issues;
   - birth dates: fill 0, `filed 0 … unchanged 2`.

   After two birth-date acceptances (synthetic Super Admin, copy only) both writers re-ran:
   - DraftGuru: 0 rows;
   - birth dates: `filed 0, updated 0, removed 0, unchanged 0`, so nothing refiled;
   - ledger 2 `accepted`, unledgered 0, `players_dob_disputed` 0, `data_edits` `dob_conflict_accepted` 2, D5 invariant 0 / 0.

   After reopening one acceptance and running the birth-date stage again:
   - the reopened subject is open again as a new issue, `unchanged 1`, and the stage filed nothing twice;
   - ledger 2 `accepted` plus 1 `reopened` (3 rows), unledgered 0, `players_dob_disputed` 1.

   Every stage exited 0. Transcripts are in §7.

## 3. Preconditions (owner)

1. **Authorisation.** Written owner approval for the DEV writer runs in §4 (DraftGuru, if O-419-DEV-2 is "run") and §5
   (birth dates), and a sign-in window for the owner's own Super Admin. Never enable admin 21 (ISSUE-405 A7).
2. **Timing.** Run outside the DEV writer timers (`afldb-settle-afl-api`, `afldb-settle-afltables`,
   `afldb-email-intake`), and not 15:45Z–16:30Z, when the host may reboot itself (23 Dec (b) deploy record §2).
3. **Backup.** Make a restore-verified DEV backup first, in the `dev-backup-verify.sh` layout under `/home/arm/backups/`
   (the pattern of the 23 Dec (b) deploy, `docs/v2/evidence/cycle-20261223b/dev-deploy/README.md` §1). Record its
   directory. That backup is the only rollback: see §6.
4. **Checkout.** On streamanator, in `/home/arm/projects/afldb` (`dev-v2-main` at `1dd26324`, no tracked changes), check:
   - `.venv` has Python 3.12.3 and psycopg 3.3.4;
   - `data/sources/afltables/club_lists/club-lists-20260905` exists, with 43 files byte-identical to the rehearsal copy
     (checked 24 Dec);
   - `.env` defines `AFLDB_IMPORT_DATABASE_URL` and `AFLDB_DEV_DATABASE_URL` (names checked; values never printed).

## 4. DraftGuru link-only on DEV (only if O-419-DEV-2 is "run")

Run from `/home/arm/projects/afldb` with `.env` loaded into the shell's environment, and never put a DSN on a command
line:

```bash
.venv/bin/python tools/rebuild/draftguru/import_draftguru.py --link-only --no-seed --label annual-html-20260826 \
  --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json --validate-only
#   PASS: "validate-only: every input check passed. No database was contacted."; child fda204ffac746285...; ledger
#   6 explicit decisions; bridge 3562 accepted, 1495 withheld, 5057 partitioned
.venv/bin/python tools/rebuild/draftguru/bridge_import_gate.py plan --target dev --link-only --label annual-html-20260826 \
  --lineage v3-r20261206 --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json
#   EXPECTED today: PLAN: REFUSED on exactly 6.3/6.8/6.9/8.1, metadata ['…/gary_stevens/1'], newly_linked 0,
#   import_batches_before 9. ANY other failure, another person, or newly_linked > 0: STOP.
.venv/bin/python tools/rebuild/draftguru/import_draftguru.py --link-only --no-seed --label annual-html-20260826 \
  --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json --dry-run
#   PASS: persons 5,057, picks 6,810; authority ledger 7, bridge 3,559, unmatched 1,492, seeded 0; rows updated 1/1/1;
#   backlog issues 0/0/0/0; "DRY RUN (--link-only) — every linkage write was rolled back"
.venv/bin/python tools/rebuild/draftguru/import_draftguru.py --link-only --no-seed --label annual-html-20260826 \
  --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json
#   PASS: the same figures as the dry run, exit 0. FAIL: any figure differs from the dry run.
```

**After the run**, read-only (the queries are in §7 `scripts/`):
- person 1685, pick 482 and identity 15144 are `resolved` to 4745 with `draftguru_explicit_admin_decision`;
- the DraftGuru `import_batches` count went up by the runs made (each dry run keeps a `failed` / `DryRunComplete` row,
  as on the copy: 9 → 11 after one dry run and one real run);
- pre-check `[5]` `backlog_people` is 0.

## 5. Birth-date stage on DEV

```bash
.venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 --validate-only
.venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 --dry-run
#   PASS (rehearsed figures): 21 club artefacts, 16,731 rows; resolved 13,352, unresolved 12 (the 12 paths of §7 21-w2);
#   fill 92, agree 13,253, disagree 2 (players 11043 and 6330 as in §2), page-conflict 0; dob_conflict 2 player(s).
#   A different figure is not automatically a failure (DEV may have changed since 23 Dec 15:54Z), but every difference
#   must be explained before the real run.
.venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905
#   PASS: the dry-run figures, "filed 2, updated 0, removed 0, unchanged 0", exit 0.
```

**After the run**, run the pre-check script read-only. Expected:
- `[0]` `afldb_dev`, `on`, `120_data_issue_adjudications.sql`;
- `[1]` 0; `[3]` 0 / 0; `[5]` `0 | 0 | 0 | 2 | 2 | 2`; `[6]` 0 / 0;
- the counts give `dob_conflict open=2`, ledger 0, unledgered 0.

Then run the stage a **second time**. PASS: `fill 0`, `filed 0, updated 0, removed 0, unchanged 2`.

## 6. First acceptance on the page, then the writers again, then the reopen

1. The owner signs in as their own Super Admin and opens `/admin/player-links/discrepancies`, birth-date view. Accept
   **one** of the two rows with a real reason of 10 to 1,000 characters. Accepting a birth-date row needs `data.dataEditor`.
   - PASS: the row moves to Accepted;
   - the counts show `resolved_accepted=1`, ledger `dob_conflict accepted=1`, unledgered 0, `players_dob_disputed` 1,
     `data_edits` `dob_conflict_accepted` 1;
   - `[6]` 0 / 0.
2. Run §5's real command again. PASS: `filed 0, updated 0, removed 0, unchanged 1`. The accepted row is not refiled, and
   the counts are unchanged from step 1.
3. Optional, and exercised on the copy: **reopen** the accepted row on the page with a reason, then run §5 again.
   - PASS: a new open issue for the same subject;
   - ledger `reopened=1` added; `players_dob_disputed` 2; unledgered 0;
   - the stage reports `unchanged 2` (both open) and files nothing new.
4. Backlog kind: not possible on DEV (§2 finding 1). Record "not exercised: DEV has no backlog person".

**Rollback.** No targeted undo exists, and none was rehearsed:
- for the 92 birth-date fills, the 2 issues, the batch rows or the 3 DraftGuru link rows;
- the page keeps its own history: an acceptance is undone by the audited reopen, never by SQL.

Restoring DEV to the §3 backup reverses everything, and it is an owner-run, separately approved operation. If any
**PASS** line above fails, stop. Accept nothing further. Keep the output, and decide the restore separately.

## 7. Evidence and scripts (this directory)

- `results/`: the rehearsal transcripts:
  - `10-b0.txt`, before any writer, identical to DEV;
  - `20-w1-draftguru.txt`, `21-w2-birthdate.txt`, `30-b1.txt`;
  - `40-w3-idempotence.txt`, `50-acc.txt`, `60-w4-after-accept.txt`, `70-reopen.txt`;
  - `dev-gate-plan-20261223T2039Z.txt`, read-only on DEV;
  - `gary-stevens-rows.txt`, DEV read-only and the copy.
- `scripts/`:
  - `o419-setup.sh`: builds the private restore;
  - `o419-steps.sh`: the stages b0 … reo;
  - `o419-psql-owner.sh`: psql on the copy only, refusing any target that is not a private `afldb_v2_*_test`;
  - `o419-counts.sql`: the read-only counts used above;
  - `o419-accept.mts`: copy-only synthetic administrator and query-layer acceptances, refusing a non-isolated target;
  - `o419-dev-gate-plan.sh`: the read-only gate on DEV;
  - `o419-dev-readonly-sql.sh <file.sql>` with `o419-gary-stevens.sql`: the read-only §4 after-check on DEV (backup role,
    `default_transaction_read_only=on`, password only through `PGPASSWORD`).

The synthetic administrator exists only in the private copy. No real administrator was created, enabled or used.
