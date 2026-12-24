# AFLDB-ISSUE-419: DEV first use, owner-run packet, rehearsed on a private copy (cycle 24 Dec 2026, stream O)

**Read first:** [`cycle-20261224b/data/419/README.md`](../../../cycle-20261224b/data/419/README.md) updates this packet (the serving release is read on the day,
the DEV restore procedure, the gate `verify` pins, and the §7 figures as observed).

**Status: prepared and rehearsed. Nothing was written to shared DEV.** The owner runs §3–§7 on DEV. Claude ran only
read-only things on shared DEV:
- the counts in §1, re-read at 21:43Z with this packet's own §3c commands;
- the DraftGuru gate `plan`, which opens a `default_transaction_read_only` session and asserts it.

Everything else ran on `afldb_v2_o419dev_test`, a private restore of the 23 Dec DEV backup:
- source: `/home/arm/backups/afldb-c23b-devdeploy-20261223T1552Z/afldb_dev-20261223T155409Z.dump`;
- SHA-256 checked, `pg_restore` exit 0 with no stderr, ledger 120, privileges rc 0;
- a stream-O cluster on `127.0.0.1:55975`, code at `main` `4930000b`.

DEV served `1dd26324` when this was rehearsed. `1dd26324..4930000b` changes records only: no file under `tools/`, `src/` or `data/reference/`
differs.

**What this packet supersedes for DEV** in the 22 Dec owner guide
([`OWNER-PRECHECKS.md`](../../../overnight-20261222/419/OWNER-PRECHECKS.md)):
1. **Block `[0]`.** The guide expects `119_draftguru_gate_app_read.sql` and says "anything else: stop". DEV is at **120**
   (`120_data_issue_adjudications.sql`, ISSUE-421, applied 23 Dec 07:40:29Z), so on DEV `120_…` is the expected value.
2. **§5, "The writers only write `data_issues`".** On DEV the first birth-date run also fills 92 birth dates and rewrites
   birth evidence (§2 finding 2). The DraftGuru run also rewrites 3 link rows and leaves `import_batches` rows (§2
   finding 3).

Proposed for a later records-only change (not made here; `tools/` untouched), in
`tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql`:
- the line 3 header: "Operator-run only; Claude never runs this against DEV or production" should become "Operator-run
  only; Claude runs it only read-only under an explicit owner authorisation (as on 24 Dec 2026, read-only on DEV)";
- the line 15 comment "latest migration 119" should become "latest migration 120 (`120_data_issue_adjudications.sql`)
  on `main` and DEV; 119 on a CAND-M database".

## 1. What DEV holds (read-only; 23 Dec 20:18Z and 20:39Z, re-read 21:43Z)

| Item | DEV `afldb_dev` | Source |
|---|---|---|
| Ledger | 120 migrations, latest `120_data_issue_adjudications.sql`; session `read_only=on` | [`../results/dev-readonly-20261224.txt`](../results/dev-readonly-20261224.txt) A |
| `unlinked_player_with_games`, `dob_conflict`, `dob_internal_conflict` rows | 0, 0, 0 (no row of any status) | same, C |
| `data_issue_adjudications` rows; unledgered human resolutions | 0; 0 | same, C; 21:43Z re-read |
| DraftGuru matching backlog (`draft_persons.is_matching_backlog`) | **0 people** | pre-check `[5]` `backlog_people 0` |
| Pre-check `[1]` F-005, `[3]` R-04, `[6]` D5 | 0; 0 / 0; 0 / 0 | same, D; 21:43Z re-read |
| DraftGuru `import_batches` | 9, latest id 182, completed | same, C; 21:43Z re-read |
| Gate `plan --target dev --link-only` | **`PLAN: REFUSED`** (rc 1), on one person, as on 7 Dec. See §2 | [`results/dev-gate-plan-20261223T2039Z.txt`](results/dev-gate-plan-20261223T2039Z.txt) |
| Writer target (`.env`, value never printed) | `AFLDB_IMPORT_DATABASE_URL` → `afldb_import@127.0.0.1:5432/afldb_dev`; `AFLDB_DEV_DATABASE_URL` → `afldb_app@localhost:5432/afldb_dev` | 21:43Z, user/host/port/database only |
| `afldb*` timers | `afldb-settle-afl-api-brownlow` every 5 minutes; `afldb-settle-afl-api` daily ~05:07 AEDT | `systemctl list-timers 'afldb*'`, 21:43Z |

## 2. Findings that change what the owner can expect on DEV

1. **The backlog kind cannot get a first acceptance on DEV.** DEV has no matching-backlog person.
   - The real DraftGuru link-only run on the copy opened 0, refreshed 0, resolved 0 and superseded 0 backlog issues.
   - The run after it found 0 candidates, so no backlog row was offered.
   - Owner decision O-419-DEV-1 (in RETURN): either accept that the backlog acceptance has been proven only on isolated
     seeded copies (stream E, 22 Dec; stream Q, 23 Dec (b)), or leave this part of the DEV first use open until a real
     backlog row exists.
   - Production has not been read.
2. **The birth-date stage on DEV writes far more than discrepancy rows.** The dry run and the real run on the copy gave
   the same figures:
   - 21 club artefacts verified, 16,731 rows, 13,364 distinct paths;
   - 13,352 resolved and 12 unresolved (listed, never matched by name);
   - **92 NULL birth dates filled**;
   - 13,253 agree; **2 disagree**: player 11043 (2002-09-19 stored, 2001-10-22 in the club list) and player 6330
     (1997-03-06 stored, 1996-03-06 in the club list);
   - 2 `dob_conflict` issues filed, `dob_disputed` recomputed for 2 players;
   - 1 `import_batches` row; 13,255 existing evidence rows rewritten and 92 inserted; 13,347 of 13,365 players then have a birth date.

   **What the write touches** (`tools/migration/enrich_birth_dates_afltables.py`:410–449):
   - For each of the 92 players, one statement sets `dob` **and** `dob_confidence`, `birth_year`, `birth_year_min`,
     `birth_year_max`, `birth_year_confidence` and `dob_evidence_id`. Any stored birth-year range on those players is
     replaced.
   - The evidence upsert also **rewrites** `occurrences`, `batch_id`, `external_id` and `notes` on existing
     `player_birth_evidence` rows: all 13,255 existing club-list rows, besides the 92 new ones.

   The writer works as designed: it fills only NULL birth dates and keeps a disagreement. It is still a DEV data change
   well beyond ISSUE-419, and the owner should approve it knowing that.
3. **The DraftGuru gate refuses on DEV, fail closed, on one known person.**
   - Checks 6.3, 6.8, 6.9 and 8.1 fail on DraftGuru `gary_stevens/1` (draft person 1685).
   - An admin decision made on DEV on 7 Dec (ISSUE-382) links that person to player 4745. The gate counts it as a live
     decision that outranks the bridge (WARN 3.4).
   - The gate's contract is exit 1 = refused (a check failed, fail closed). The ISSUE-385 resolution says a future DEV
     link-only plan "must account for" this decision. It does **not** say the writer may run on a refused plan.

   On the copy, the real writer updated exactly 1 `draft_persons`, 1 `draft_picks` and 1 `external_identities` row, and
   linked nobody new. This equals the gate's classification: 1 metadata change, 1 pick, 1 identity, `newly_linked` 0.
   - On DEV now (read-only): person 1685 and pick 482 are `resolved` to 4745 with no `match_method` and no note.
     Identity 15144 is `unmatched` with no player.
   - On the copy after the run: all three are `resolved` to 4745, with `match_method = draftguru_explicit_admin_decision`
     and the note "explicit human decision: linked".
   - The **dry run itself** leaves one `import_batches` row on DEV (status `failed`, `DryRunComplete`), and the real run
     leaves another.

   **O-419-DEV-2 is an owner choice between two equal options. This packet recommends neither.**

   | | **Skip** the DraftGuru writer on DEV | **Run** it despite the refusal |
   |---|---|---|
   | What it means | The gate's fail-closed verdict stands. Only the birth-date kind gets its DEV first use | The owner overrides a fail-closed gate on one known, explained person |
   | Benefit | No DEV change from this writer | The link-only writer and its backlog writer get their first real DEV run. Identity 15144 comes into line with the 7 Dec decision |
   | Cost | The DraftGuru writer stays unexercised on DEV. ISSUE-419 loses nothing, because the backlog kind is empty (finding 1) | 3 link rows rewritten (above), plus 2 `import_batches` rows (dry run and real run) |
   | Evidence | — | The rehearsal shows exactly the predicted 1/1/1. A gate `verify` after the run was **not tried** and has no rehearsed expected output |
4. **Re-runs and acceptances held on the copy.**
   - Each writer run again unchanged: DraftGuru 0 / 0 / 0 rows updated, 0 issues; birth dates fill 0, `filed 0 …
     unchanged 2`.
   - After two birth-date acceptances (synthetic Super Admin, copy only), both writers re-ran:
     - DraftGuru: 0 rows;
     - birth dates: `filed 0, updated 0, removed 0, unchanged 0`, so nothing was refiled;
     - ledger 2 `accepted`, unledgered 0, `players_dob_disputed` 0, `data_edits` `dob_conflict_accepted` 2, D5
       invariant 0 / 0.
   - After reopening one acceptance and running the birth-date stage again:
     - the reopened subject is open again as a new issue (`unchanged 1`), and the stage filed nothing twice;
     - ledger 2 `accepted` plus 1 `reopened` (3 rows), unledgered 0, `players_dob_disputed` 1.

   Every stage exited 0. Transcripts are listed in §9.

## 3. Preconditions and preparation (owner)

1. **Authorisation.** The owner gives written approval for:
   - the DEV writer runs in §5 (only if O-419-DEV-2 is "run") and §6;
   - a sign-in window for the owner's own Super Admin. Never enable admin 21 (ISSUE-405 A7).
2. **Rollback procedure.** **No restore procedure for `afldb_dev` is documented.**
   - The documented whole-database restore is [`docs/backup-restore.md`](../../../../../backup-restore.md) §6
     "Procedure A". It is written for production: `afldb_prod` names, `sudo`, candidate database first, then a rename
     swap, then grants reconciled with `npm run db:privileges`.
   - The only way back from a writer run is to restore `afldb_dev` from the §3b dump (§8).
   - So **before** the writer run, the owner either has a DEV adaptation of Procedure A written and approved (database
     `afldb_dev`, the §3b dump, the DEV service and timers), or explicitly accepts running with no ready rollback.
3. **Timing.**
   - Not 15:45Z–16:30Z, when the host may reboot itself (23 Dec (b) deploy record §2).
   - Read the timers on the day (§3c). On 24 Dec `afldb-settle-afl-api-brownlow` ran every 5 minutes, and
     `afldb-settle-afl-api` daily at about 05:07 AEDT.
   - Start each writer only when `systemctl is-active afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service`
     prints `inactive` twice, and not within 45 minutes of the daily settle.
4. **Checkout.** On streamanator, in `/home/arm/projects/afldb` (`dev-v2-main` at the serving release's commit, read on the
   day; no tracked changes; conditions in section 2 of the README above):
   - `.venv` has Python 3.12.3 and psycopg 3.3.4;
   - `data/sources/afltables/club_lists/club-lists-20260905` exists, with 43 files byte-identical to the rehearsal copy
     (checked 24 Dec);
   - `.env` defines `AFLDB_IMPORT_DATABASE_URL`, `AFLDB_DEV_DATABASE_URL` and `AFLDB_BACKUP_DATABASE_URL`.

### 3a. Put the scripts on the host (exact; nothing is written inside the DEV checkout)

The DEV checkout already holds the writers, the gate and the pre-check SQL. The three read-only helpers
from this directory and the ISSUE-336 backup kit are fetched by pinned revision from the public repository into
`/home/arm/afldb-419-firstuse`, then checked by SHA-256. `REV` is the commit the coordinator recorded for this packet:
the `main` merge of `claude/c24-open` (PR #125, merge `1c9dc445`, 24 Dec 2026; reviewed head `a2d35022`, whose three
helpers are byte-identical at the merge), as review RO round 2 recommended (INFO-A).

```bash
REV=1c9dc4456631039feb6faa81b75c2a9e52e3a8ac
D=/home/arm/afldb-419-firstuse; install -d -m 700 "$D" "$D/kit"
R=https://raw.githubusercontent.com/stuv1983/afldb
for f in o419-dev-readonly-sql.sh o419-counts.sql o419-gary-stevens.sql; do
  curl -fsS -o "$D/$f" "$R/$REV/docs/v2/evidence/cycle-20261224/open-issues/419-dev-first-use/scripts/$f" || echo "FETCH FAIL $f"
done
for f in dev-backup-verify.sh counts.mjs dump-dev.cjs restore.mjs; do
  curl -fsS -o "$D/kit/$f" "$R/4930000bc3fbefa08e5b764f98a61568e9d6b64b/docs/v2/evidence/issue336-draft-categories-20261105/dev-preview2-20261106/scripts/$f" || echo "FETCH FAIL $f"
done
(cd "$D" && sha256sum -c <<'EOF'
fc1c9e7aec003082b7a2991cea123af27dcbd107b9bd8eb243565746b856b2f5  o419-dev-readonly-sql.sh
519cac2172f2fc4f2d1c40c3988ff0dce9df2260656a2019f565f4d839c83504  o419-counts.sql
aaca2c9c496b27f46892cfb22fdee046baf091d58c6a7f60876d3fd6cfd23c6c  o419-gary-stevens.sql
b76aee6e1542c3521e742d8e58b045afe323eaeb92b7c7e833f5c7a5fbed42c7  kit/dev-backup-verify.sh
1b7e29e2e798a78fe04c04dff16c7cb18f30d9deb8f61de8812884a158852c8f  kit/counts.mjs
c3804f61fb53b477c6ea09cd417b8a65eeabcc5285f16aeac63af518446ede3e  kit/dump-dev.cjs
b1b7fe41353670a6c6f199a4827d5d3c5586bf67b018b7e0377007b8d22ef66c  kit/restore.mjs
EOF
)
# PASS: seven "OK" lines and no FETCH FAIL. Anything else: STOP.
```

### 3b. Restore-verified DEV backup (exact; the ISSUE-336 procedure used for the 23 Dec (b) migration-120 backup)

```bash
D=/home/arm/afldb-419-firstuse
B=/home/arm/backups/afldb-419-firstuse-$(date -u +%Y%m%dT%H%MZ); echo "$B" | tee "$D/backup-dir.txt"
bash "$D/kit/dev-backup-verify.sh" dump "$B" 2>&1 | tee "$D/backup-dump.txt"
# PASS: a line "ledger 120 120_data_issue_adjudications.sql" and the last line BACKUP-DUMPED.

# Verification needs a private cluster and a pin checkout, both outside the DEV checkout (pick a free port, e.g. 55990):
W=/mnt/ssd/afldb-419-firstuse-verify; install -d -m 700 "$W" "$W/co"
git -C /home/arm/projects/afldb archive HEAD | tar -x -C "$W/co"      # the serving release's commit; reads the DEV checkout's objects only
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
(cd "$W/co" && npm ci --no-audit --no-fund)
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55990
(cd "$W/co" && node --import tsx tools/v2/isolated-pg.ts init && node --import tsx tools/v2/isolated-pg.ts start \
  && node --import tsx tools/v2/isolated-pg.ts roles)
bash "$D/kit/dev-backup-verify.sh" verify "$B" "$W/co" 2>&1 | tee "$D/backup-verify.txt"
# PASS: every count line starts "same" (none "DIFF"), "same ledger live=120/…", and the last line BACKUP-VERIFIED.
(cd "$W/co" && node --import tsx tools/v2/isolated-pg.ts stop)
```

Stream O did not re-run §3b. The kit is the one stream Q used for the 23 Dec (b) migration-120 backup
(`docs/v2/evidence/cycle-20261223b/mig120/scripts/reh.sh` `verify`, result `BACKUP-VERIFIED` in `mig120/reh.txt`). Its
`verify` also rehearses `migrate` and `privileges` on the copy; at ledger 120 it should report nothing to apply.

Keep `$B`. It is the only rollback (§3 item 2, §8). Never delete anything under `/home/arm/backups/`.

### 3c. Before-state, immediately before the first writer (exact, read-only)

```bash
D=/home/arm/afldb-419-firstuse
bash "$D/o419-dev-readonly-sql.sh" /home/arm/projects/afldb/tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql \
  -A -F ' | ' 2>&1 | tee "$D/before-precheck.txt"
bash "$D/o419-dev-readonly-sql.sh" "$D/o419-counts.sql" 2>&1 | tee "$D/before-counts.txt"
bash "$D/o419-dev-readonly-sql.sh" "$D/o419-gary-stevens.sql" 2>&1 | tee "$D/before-gary-stevens.txt"
systemctl list-timers 'afldb*' --no-pager | tee "$D/before-timers.txt"
```

The helper refuses unless the session is `afldb_dev` with `transaction_read_only = on`. PASS, as at 21:43Z on 24 Dec:
- pre-check `[0]` `afldb_dev | afldb_backup | on | 120_data_issue_adjudications.sql`;
- `[1]` 0; `[3]` `0 | 0`; `[5]` `0 | 0 | 0 | 0 | 0 | 0`; `[6]` `0 | 0`;
- counts: no `data_issues …` line at all (that means 0 rows of the three types), `ledger_rows_total=0`,
  `unledgered_resolutions=0`, `players_dob_disputed=0`, `data_edits_dob_conflict_accepted=0`, `draftguru_batches=9
  latest_id=182` (or higher, if DEV ran DraftGuru since), `draftguru_backlog_people=0`;
- Gary Stevens rows: `person | 1685 | 4745 | resolved | - | f |`, `pick | 482 | 4745 | resolved | - |`,
  `identity | 15144 |  | unmatched | -`.

Any other value is not automatically a failure, but it must be explained before the first writer. In particular, an
open `dob_conflict` row, a ledger row, or `unledgered_resolutions` above 0 means this packet's expected figures no
longer apply.

**How the writers are run below.** Each command runs in a fresh subshell. The subshell unsets the DSN names, then loads
`/home/arm/projects/afldb/.env`, so a value left over in the owner's shell from another session cannot be inherited.
The writers read `AFLDB_IMPORT_DATABASE_URL` alone, and `load_env` never overwrites a variable that is already set
(`tools/migration/common.py`:55). No DSN appears on a command line. Every command below is piped to `tee`, so `$?` is
`tee`'s status: to read a command's own exit code, run `echo "rc=${PIPESTATUS[0]}"` as the very next command (review RO
round 2 R2-LOW-1).

```bash
DEV=/home/arm/projects/afldb; D=/home/arm/afldb-419-firstuse
devrun() { ( unset AFLDB_IMPORT_DATABASE_URL AFLDB_DEV_DATABASE_URL AFLDB_BACKUP_DATABASE_URL DATABASE_URL
             set -a && . "$DEV/.env" && set +a; cd "$DEV" && PYTHONDONTWRITEBYTECODE=1 "$@" ); }
DGARGS="--link-only --no-seed --label annual-html-20260826 --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json"
```

## 4. Target check (PASS criterion for every dry run and real run below)

Every writer prints `target: <role>@<host>:<port>/<database>`. **PASS only if it reads exactly
`target: afldb_import@127.0.0.1:5432/afldb_dev`.** Anything else, on a dry run: **STOP before the real run.** Check
with `grep -F 'target: afldb_import@127.0.0.1:5432/afldb_dev' <saved output>` (exit 0 = PASS). The gate's check 2.2
covers `AFLDB_DEV_DATABASE_URL`, a different variable, so it proves nothing about the writers' target.

## 5. DraftGuru link-only on DEV (only if O-419-DEV-2 is "run")

```bash
devrun .venv/bin/python tools/rebuild/draftguru/import_draftguru.py $DGARGS --validate-only 2>&1 | tee "$D/dg-1-validate.txt"
#   PASS: "validate-only: every input check passed. No database was contacted."; child fda204ffac746285...;
#   ledger 6 explicit decisions; bridge 3562 accepted, 1495 withheld, 5057 partitioned. (No target line: no database.)
devrun .venv/bin/python tools/rebuild/draftguru/bridge_import_gate.py plan --target dev --link-only \
  --label annual-html-20260826 --lineage v3-r20261206 \
  --bridge data/reference/draftguru-person-bridge-20260918-v3-r20261206.afldb_dev.json 2>&1 | tee "$D/dg-2-gate-plan.txt"
#   EXPECTED: PLAN: REFUSED (exit 1) on exactly 6.3/6.8/6.9/8.1; metadata ['…/gary_stevens/1']; newly_linked 0;
#   import_batches_before 9 (or the before-state figure). ANY other failure, another person, or newly_linked > 0: STOP.
devrun .venv/bin/python tools/rebuild/draftguru/import_draftguru.py $DGARGS --dry-run 2>&1 | tee "$D/dg-3-dry-run.txt"
#   PASS: §4 target line; persons 5,057, picks 6,810; authority ledger 7, bridge 3,559, unmatched 1,492, seeded 0;
#   rows updated 1/1/1; backlog issues 0/0/0/0; "DRY RUN (--link-only) — every linkage write was rolled back".
#   NOTE: the dry run leaves ONE import_batches row on DEV (status failed, DryRunComplete).
devrun .venv/bin/python tools/rebuild/draftguru/import_draftguru.py $DGARGS 2>&1 | tee "$D/dg-4-real.txt"
#   PASS: §4 target line; the same figures as the dry run; exit 0. FAIL: any figure differs from the dry run.
```

**After-check** (read-only):

```bash
bash "$D/o419-dev-readonly-sql.sh" "$D/o419-gary-stevens.sql" 2>&1 | tee "$D/after-dg-gary-stevens.txt"
bash "$D/o419-dev-readonly-sql.sh" "$D/o419-counts.sql" 2>&1 | tee "$D/after-dg-counts.txt"
```

PASS:
- person 1685, pick 482 and identity 15144 all read `4745 | resolved | draftguru_explicit_admin_decision`; the person
  and pick note length is 31;
- `draftguru_batches` = the before-state figure + 2 (9 → 11 on the copy);
- `draftguru_backlog_people=0`.

A gate `verify` after the run was not tried here.

## 6. Birth-date stage on DEV

```bash
devrun .venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 --validate-only \
  2>&1 | tee "$D/bd-1-validate.txt"
#   NOT REHEARSED (contacts no database). Expected from the code (:278, :289–294) and the rehearsed dry run:
#   "club-lists-20260905: 21 club artefacts verified, 16,731 rows" and "done (validate only) in …s"; exit 0.
devrun .venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 --dry-run \
  2>&1 | tee "$D/bd-2-dry-run.txt"
#   PASS: §4 target line; "DRY RUN - nothing will be written"; rehearsed figures: 21 artefacts, 16,731 rows;
#   resolved 13,352, unresolved 12 (the 12 paths in results/21-w2-birthdate.txt); fill 92, agree 13,253, disagree 2
#   (players 11043 and 6330 as in §2), page-conflict 0; "dob_conflict (afltables_club_list): 2 player(s)".
#   A different figure is not automatically a failure (DEV may have changed since 23 Dec 15:54Z), but every difference
#   must be explained before the real run.
devrun .venv/bin/python tools/migration/enrich_birth_dates_afltables.py --label club-lists-20260905 \
  2>&1 | tee "$D/bd-3-real.txt"
#   PASS: §4 target line; the dry-run figures; "filed 2, updated 0, removed 0, unchanged 0"; exit 0.
#   This is the run that fills 92 birth dates and rewrites birth evidence (§2 finding 2).
```

**After-check** (read-only):

```bash
bash "$D/o419-dev-readonly-sql.sh" /home/arm/projects/afldb/tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql \
  -A -F ' | ' 2>&1 | tee "$D/after-bd-precheck.txt"
bash "$D/o419-dev-readonly-sql.sh" "$D/o419-counts.sql" 2>&1 | tee "$D/after-bd-counts.txt"
```

PASS:
- pre-check `[0]` `afldb_dev | afldb_backup | on | 120_data_issue_adjudications.sql`;
- `[1]` 0; `[3]` `0 | 0`; `[5]` `0 | 0 | 0 | 2 | 2 | 2`; `[6]` `0 | 0`;
- counts `data_issues dob_conflict open=2 resolved_accepted=0 resolved_other=0`, `ledger_rows_total=0`,
  `unledgered_resolutions=0`, `players_dob_disputed=2`.

Then run the stage a **second time** (the same `bd-3` command, saved as `bd-4-again.txt`). PASS: `fill 0`,
`filed 0, updated 0, removed 0, unchanged 2`.

## 7. First acceptance on the page, then the writers again, then the reopen

1. The owner signs in as their own Super Admin and opens `/admin/player-links/discrepancies`, birth-date view. Accept
   **one** of the two rows with a real reason of 10 to 1,000 characters. Accepting a birth-date row needs
   `data.dataEditor`. Then run the §6 after-check commands, saved as `after-acc-*.txt`. PASS:
   - the row shows as Accepted;
   - `data_issues dob_conflict open=1 resolved_accepted=1`; `ledger dob_conflict accepted=1`;
   - `unledgered_resolutions=0`; `players_dob_disputed=1`; `data_edits_dob_conflict_accepted=1`;
   - `[6]` `0 | 0`.
2. Run §6's real command again (`bd-5-after-accept.txt`). PASS: `filed 0, updated 0, removed 0, unchanged 1`. The
   accepted row is not refiled, and the counts are unchanged from step 1.
3. Optional, and exercised on the copy: **reopen** the accepted row on the page with a reason, then run §6 again
   (`bd-6-after-reopen.txt`) and the counts. PASS:
   - a new open issue for the same subject: `open=2`;
   - `ledger dob_conflict reopened=1` added; `players_dob_disputed=2`; `unledgered_resolutions=0`;
   - the stage reports `unchanged 2` and files nothing new.

   (Steps 1–3 accept one row and reopen it. The copy accepted two rows and reopened one, so these exact figures follow
   from the copy's figures by arithmetic; they were not observed directly.)
4. Backlog kind: not possible on DEV (§2 finding 1). Record "not exercised: DEV has no backlog person".

## 8. Rollback

No targeted undo exists, and none was rehearsed, for:
- the 92 birth-date fills and their year and evidence columns;
- the rewritten evidence rows;
- the 2 issues;
- the batch rows;
- the 3 DraftGuru link rows.

An acceptance is undone by the page's audited reopen, never by SQL.

The only full reversal is restoring `afldb_dev` from the §3b dump (`$B`). That uses the DEV adaptation of
`docs/backup-restore.md` §6 Procedure A required by §3 item 2, run and approved separately by the owner. **If any PASS
line in §3c–§7 fails: stop. Accept nothing further. Keep every `$D/*.txt`, and decide the restore separately.**

## 9. Evidence and scripts (this directory)

- `results/`: the rehearsal transcripts:
  - `10-b0.txt` (before any writer; identical to DEV);
  - `20-w1-draftguru.txt`, `21-w2-birthdate.txt`, `30-b1.txt`, `40-w3-idempotence.txt`;
  - `50-acc.txt`, `60-w4-after-accept.txt`, `70-reopen.txt`;
  - `dev-gate-plan-20261223T2039Z.txt` (read-only on DEV);
  - `gary-stevens-rows.txt` (DEV read-only, and the copy).
- `scripts/`:
  - `o419-setup.sh`: builds the private restore;
  - `o419-steps.sh`: the stages b0 … reo. The birth-date `--validate-only` was not among them;
  - `o419-psql-owner.sh`: psql on the copy only; refuses any target that is not a private `afldb_v2_*_test`;
  - `o419-counts.sql`: the read-only counts, used on the copy and in §3c–§7;
  - `o419-accept.mts`: copy-only synthetic administrator and query-layer acceptances; refuses a non-isolated target;
  - `o419-dev-gate-plan.sh`: stream O's read-only gate run on DEV (from its own checkout; the owner uses §5's command
    instead);
  - `o419-dev-readonly-sql.sh <file.sql> [psql options]`: the read-only DEV helper used in §3c–§7. It uses the backup
    role and `default_transaction_read_only=on`, and refuses unless the session is `afldb_dev on`. It resolves the file
    path before it changes directory, and the password only ever travels through `PGPASSWORD`;
  - `o419-gary-stevens.sql`: the three Gary Stevens link rows.

  Stream O ran `o419-dev-readonly-sql.sh` with all three SQL files read-only on DEV at 21:43Z on 24 Dec. Each returned
  rc 0 with the §3c figures.

The synthetic administrator exists only in the private copy. No real administrator was created, enabled or used.
