# AFLDB — Promoting a rebuilt database to a live database

**Scope.** Replacing production's canonical football data with a clean rebuilt database
(`afldb_test`, from `npm run db:test:rebuild`) while every table that only ever existed on
production — administrator identities, beta access, operator settings, uploads, human data
authority, audit and telemetry — survives intact, and nothing from the test database becomes
production state. The procedure exists because the 2026-09-02 cutover (`AFLDB-ISSUE-122` §S8)
restored the rebuilt dump *over* `afldb_prod` and promoted a test fixture super admin into
production; recovery worked only because a dump had been taken first. `AFLDB-ISSUE-125`.

**Two environments, and production is the default.** Everything below is the **production**
contract. `AFLDB-ISSUE-141` added an explicit `--environment prod|dev` so the *same* supported
path can also converge `afldb_dev` (`AFLDB-ISSUE-139`) instead of hand-written per-table
dump/restore, which is the improvisation this procedure exists to prevent. The environment is
always stated on the command line and is **never inferred from a database name**. Read §13
before promoting a DEV database: DEV is not production authority, the two environments do not
have the same operational standing, and only two gates differ.

**Two hosts, named on every command.**

| Label | Host | Database |
|---|---|---|
| `DEV:` | `streamanator` (`arm@10.0.40.100`) | `afldb_dev`, `afldb_test` |
| `PROD:` | `afldb-prod` | `afldb_prod` |

Print `hostname` before any command that can destroy or rename a database, and read it.

**Never in a tracked file or a transcript:** a DSN, a password, a password hash, a TOTP
secret, a beta access code. The checker prints none of these; do not paste them either.

---

## 0. The model in one paragraph

Production is never restored over. The rebuilt dump is restored into a **new candidate
database** on the production host, every production-owned table in that candidate is emptied
and then **reinstated from the mandatory pre-cutover production backup**, the candidate is
checked by a read-only tool that refuses on any test-fixture identity, and only then is the
old `afldb_prod` **renamed aside** and the candidate renamed to `afldb_prod`. Rollback is the
two renames in reverse. The old database is kept, online, until the promotion is closed.

Why this and not "import only the football tables into the live production database": see
§11. Short version: the rebuilt registry-driven schema, migration state, sequences and the
observation spine all belong together, `pg_restore` of a whole database is the path this
repository already proves nightly, and a candidate can be accepted or thrown away without
production having changed.

## 1. The contract — what happens to every table

The authority for "rebuilt data" is the database itself: every `public` table in
`afldb_meta.import_writable_tables` (migration 045) is canonical or derived football data and
**arrives with the rebuild**. Everything else in `public`, and the two acquisition schemas,
has an explicit treatment in `tools/db/promotion-inventory.ts`. The checker refuses a
database with a public table in neither set or in both, so a new operational table cannot be
promoted by accident.

| Table | Subsystem | Production-only | Treatment | Why |
|---|---|---|---|---|
| `auth_actors` | auth | yes | **reinstate** (first) | Permanent actor numbers, no personal data (migration 121, AFLDB-ISSUE-452). Every attribution points here, also those of deleted accounts. Migrate production to 121 before a promotion: a database without this table is refused at the freeze, before anything is changed. |
| `auth_users` | auth | yes | **reinstate** (second) | Identities, hashes, TOTP secrets, roles. The authentication boundary. |
| `admin_invites` | auth | yes | reinstate | Outstanding invites keep working. FK → `auth_users`. |
| `auth_sessions` | auth | yes | **reset** | Never crosses a database identity. Everyone logs in again. |
| `auth_audit_log` | auth | yes | reinstate **+ marker** | Full history, then a `database.promoted` row so the log records the cutover itself. |
| `beta_access_codes` | beta | yes | reinstate | Live credential material; revoke deliberately, never lose. |
| `beta_allowed_emails` | beta | yes | reinstate | Allowlist. Fixture-domain rows are refused. |
| `beta_join_requests` | beta | yes | reinstate | Reader-supplied, unrecoverable. |
| `beta_login_tokens` | beta | yes | reset | Short-lived single-use magic links. |
| `site_settings` | admin | yes | reinstate | Deliberate super-admin choices; the app silently falls back to defaults without them. |
| `site_media` | admin | yes | reinstate | Uploaded images. Not in the original issue list — found in the schema. |
| `data_edits` | data editor | yes | reinstate (**dev: historical-only**) | Append-only audit of human canonical edits. `table_name` + `row_id` is a row id in `players`/`matches`/`coaches`/`draft_picks`, not a FK → **lineage-bound** (§7.4c). Withheld as a recorded gap on a DEV promotion (§7.4d). |
| `data_overrides` | data editor | yes | reinstate **+ replay** | Human overrides reloads replay; the rebuild never saw them (§8). Replay covers `players`, `matches`, `draft_picks`, `coaches`, `match_coaches`; the `coaches`, `players` and `draft_picks` replays re-create whole admin-created rows, not just field patches (§8). |
| `data_issue_adjudications` | player discrepancies | yes | reinstate **+ replay** | Human acceptances and audited reopens of player discrepancies (AFLDB-ISSUE-419/421). `data_issues` itself is rebuilt (import-writable), so its rebuilt writers file every discrepancy open again; this ledger names its subject by stable identity plus the adjudicated evidence (no lineage column), and the replay re-applies each standing acceptance whose evidence is unchanged (§8). |
| `data_submissions` | uploads | yes | reinstate | `import_batch_id` may dangle → probed (§7.4). |
| `data_submission_rows` | uploads | yes | reinstate | After `data_submissions`. |
| `player_link_suggestions` | player links | yes | reinstate | Reader suggestions; `target_id` is deliberately not a FK. |
| `player_link_resolutions` | player links | yes | reinstate (**dev: historical-only**) | Append-only human decisions; `player_id` may dangle → probed (§7.4). Both `player_id` and `target_id` are ids of the replaced database → **lineage-bound** (§7.4c). Withheld as a recorded gap on a DEV promotion (§7.4d). |
| `player_link_match_candidates` | player links | no | **regenerate** | Rebuilt by `/admin/player-links` refresh; `player_id` is NOT NULL against rebuilt players. |
| `nl_search_log` | NL telemetry | yes | reinstate | Carries human review and reader feedback; clearable later via `nl_search_telemetry_clear()`, never reconstructible. |
| `nl_search_review` | NL telemetry | yes | reinstate | After `nl_search_log`. |
| `nl_search_feedback` | NL telemetry | yes | reinstate | After `nl_search_log`. |
| `app_health_events` | health telemetry | yes | reinstate | Conscious retention; FK is `ON DELETE SET NULL`. |
| `promotion_decisions` | observation spine | yes | **reset — recorded gap** | Decisions on `promotion_candidates`, which the rebuild replaces. Retained only in the pre-cutover dump and the kept database; named in the audit marker. |
| `canonical_applications` | settle ledger | no | rebuilt | Machine ledger of the rebuilt rows. Production's settle ledger is a recorded gap. |
| `external_grid_sources` | Grid Solver corpus | yes | reinstate (**staged**, first of three) | Seeded by migration 080 itself: the truncate removes the candidate's seed so the dump's row keeps its id. `ingest_source_id` → rebuilt `sources` is **NOT NULL and lineage-bound**, so the table is restored through `promotion_staging`, remapped there, then promoted under the FK (§7.4b, `AFLDB-ISSUE-151`). |
| `external_grids` | Grid Solver corpus | yes | reinstate | Captured Gridley boards with their raw payloads. **Immutable evidence, no rebuild stage** — a rebuilt candidate has this empty and the rescued legacy archive cannot be re-fetched. `import_batch_id` is NOT NULL into rebuilt `import_batches` → §7.4b. |
| `external_grid_axes` | Grid Solver corpus | yes | reinstate (last of three) | The six captured criteria per board revision. `ON DELETE CASCADE` from `external_grids`. |
| `player_match_period_stats` | quarter-by-quarter stats | no | rebuilt | Football schema (migration 062) with **no writer, no rebuild stage and no registry row** — see below. `compare = zero`. |
| `staging.*` | import / spine | no | rebuilt | Keyed to rebuilt `import_batches`. The current season is re-acquired (§9). |
| `staging_aflw.*` | AFLW | yes | reinstate (schema) | **Not produced by the rebuild**; a rebuilt database has it empty. |
| `afldb_meta.schema_migrations` | migrations | — | rebuilt, **parity-gated** | Must equal this checkout (§3, §6). |
| `afldb_meta.*_tables` registries | grants | — | rebuilt | The dump carries them; `privileges.sql` rebuilds grants from them. |
| everything in `import_writable_tables` | football | no | rebuilt | Canonical + derived (`player_clubs`, `player_club_season_stats`, `player_season_stats`, `player_career_stats`, `club_seasons`). |

**`external_identities` and the `afl_api` importer rows (`AFLDB-ISSUE-237`).** The table is
`import_writable_tables`, so it is `rebuilt` like every other football table above — the
candidate's `afl_api` rows are exactly whatever the rebuilt `afldb_test` held, coherent with the
candidate's own player ids by construction. There is **no** capture or replay of importer rows in
promotion (unlike the human ledger below): production's own importer never writes there, and
promoted rows already in production are protected by G3 (§6/§7 below), not by a capture. The
authoritative source is `external_identities` itself, never a bridge artefact. (Its LIVE copy is
nevertheless freeze-protected against writes between F0 and the swap: §4.0.)

Reinstatement order is foreign-key order and is generated, not typed: `auth_actors`, `auth_users`, then
every table that references it and `external_grid_sources`, then `data_submission_rows`,
`nl_search_review`, `nl_search_feedback`, `app_health_events` and `external_grids`, then
`external_grid_axes` last. A table declared **historical-only** for the environment being
promoted (§7.4d) is absent from that generated order altogether — it is still truncated, but
it gets no `pg_restore` line and is expected to read zero rows at acceptance.

The dependencies behind that order are explicit contract data (`restoreAfter` for `public`,
`tableDependencies` for a reinstated schema), not an incidental alphabetic tie-break. Before a
plan is written, `assertContractCoherent()` validates that every declared parent is present and
earlier than its child in every environment, and that every schema table dependency is satisfied.
The test suite pins those schema dependencies against migration 025's actual FKs.

**Why the migration-080 tables are here.** They are deliberately **not** in
`afldb_meta.import_writable_tables` (`080_external_grids.sql`: `grant_import_write()` hands out
UPDATE, DELETE and TRUNCATE, and `privileges.sql` would restore them at every reconcile, which
would end the corpus's immutability). Until `AFLDB-ISSUE-141` they were in neither set, so the
classification gate refused every database carrying migration 080 — and, more seriously, a
generated plan named them in neither the truncate list nor the reinstate list. Because there is
no Gridley rebuild stage (`docs/deployment.md` §6a), the swap would have replaced an explicitly
immutable captured corpus with the candidate's empty tables, and no gate would have noticed.

**Why `player_match_period_stats` is here** (`AFLDB-ISSUE-142`). Migration 062 creates it and
registers it **nowhere**: it calls neither `afldb_meta.grant_import_write()` — as migrations 053,
074, 086, 087 and 089 all do for the tables the ETL reloads — nor `grant_app_read()`. It was
therefore the one public table in neither classification set, and the fail-closed gate refused
**every phase on every real database**, `--phase source` on a rebuilt `afldb_test` included. The
same shape as the migration-080 gap above, except that here the absence was an omission rather
than a decision.

It is decided as a **contract entry, not a registry row**, because `grant_import_write()`
registers *and grants* in one statement: registering it would hand `afldb_import` UPDATE, DELETE
and TRUNCATE — restored at every `privileges.sql` reconcile — for a writer that does not exist.
Nothing in the tree writes the table (the only references are reads:
`tools/current-season/repair-match-rekeys.ts` and the NL period-split queries in
`src/db/queries/nl/`), no rebuild stage produces it, and it held **0 rows** on `afldb_dev` and on
the rebuilt `afldb_test` when this was measured. `rebuilt` is therefore the honest treatment —
the candidate's copy stands, exactly as for a registry table — and `compare = zero` is the
tripwire: the day a writer exists, the `candidate`/`production` comparison fails and this entry
must be revisited, at which point registering it import-writable, with the grant it then
genuinely needs, is the right answer.

## 2. The checker

```bash
npm run db:promotion:check -- --checklist                 # the acceptance list, no database
npm run db:promotion:check -- --phase <phase> --database <name> [flags]
```

Read-only by construction (`SET default_transaction_read_only = on` on every session; no
psql, no spawn; a unit test asserts both from the source). It takes the **name** of the DSN
environment variable (`--dsn-env`, default `AFLDB_OWNER_DATABASE_URL`) and replaces the
database name in it, so the same `.env` reaches `afldb_test`, `afldb_prod` or a candidate
without a DSN ever appearing on a command line. Each phase is bound to one database shape
and refuses any other by name:

| Phase | Database (`--environment prod`, the default) | Database (`--environment dev`) | Gates |
|---|---|---|---|
| `source` | `afldb_test` | `afldb_test` | identity, classification, no leftover `promotion_staging` schema (every phase, `AFLDB-ISSUE-151`), migration parity, fixtures (info), optional `--expect-fingerprint` |
| `pre-cutover` | `afldb_prod` | `afldb_dev` | + fixtures must be absent, super admin present, every staged table holds rows unless its contract declares `stagedMayBeEmpty` (§7.2, `AFLDB-ISSUE-247`), `--snapshot <file>` of row counts |
| `restored` | `afldb_prod_candidate_<stamp>` | `afldb_dev_candidate_<stamp>` | + `--old-database` dangling-reference probe, + lineage identity of reinstated id-keyed rows (§7.4c, §7.4d), optional `--lineage-remap-out <file>` |
| `candidate` | `afldb_prod_candidate_<stamp>` | `afldb_dev_candidate_<stamp>` | full acceptance: fixtures absent, `--expect-super-admin`, `--compare <snapshot>`, privileges reconciled |
| `production` | `afldb_prod` | `afldb_dev` | same as `candidate`, on the live name |

`--old-database` is `afldb_prod` / `afldb_prod_pre_rebuild_<stamp>` under `prod` and
`afldb_dev` / `afldb_dev_pre_rebuild_<stamp>` under `dev`. `source` is `afldb_test` in both,
because `db:test:rebuild` refuses any other target by name. The matrix is fail-closed in **both
directions**: a `prod` name under `--environment dev` is refused, and a `dev` name under the
default is refused. `--environment` adds one accepted shape per phase; it never makes a phase
name-free, and it is never inferred from the name offered.

Exit 0 is PASS; anything else is REFUSED with the failing gates named. A refusal at any
phase stops the procedure at that phase.

**The test-fixture gate.** An email address whose domain is under a reserved top-level
domain (`.test`, `.example`, `.invalid`, `.localhost`) or is `example.com`/`.net`/`.org`
cannot belong to a real person — the repository's own fixtures use exactly these
(`email-intake-test-fixture@afldb.test`, `super@example.test`). The gate checks every table
that stores an access-granting address (`auth_users`, `admin_invites`,
`beta_allowed_emails`, `beta_login_tokens`, `beta_join_requests`) with one SQL predicate
generated from the same lists as the TypeScript predicate. In `pre-cutover`, `candidate` and
`production` a single such row is a refusal. It is not a list of historic fixture addresses,
so a new fixture is caught without editing anything.

**The first-kick-goal identity gate (`AFLDB-ISSUE-249`).** `player_achievements` is
import-writable, so the contract treats it as `rebuilt` and `--compare` never counts it. The gate
reads the family by identity instead: the expected set is the tracked
`data/records/first-kick-goal-ids.csv`'s active `fkg-NNN` ids, the observed set is the database's
`wikipedia_first_kick_goal` `source_record_id`s. A missing, unknown or duplicated id is a refusal
at `source`, `candidate` and `production`; at `restored` the candidate is also compared with the
`--old-database` target, so a target that holds records and a candidate that does not is a STOP
before anything is reinstated. At `pre-cutover` the target's own set is reported (INFO). The
rebuild loads the family in its `first-kick-goal` stage from the pinned
`data/records/first-kick-goal.source.json`; its gitignored extract must be present on the rebuild
host (at `data/records/first-kick-goal.csv` or via `AFLDB_FIRST_KICK_GOAL_CSV`) or PRECHECK
refuses before anything is destroyed.

**The completed-season `afl_api` ownership gate (`AFLDB-ISSUE-233` D-233-3).** The rebuild
recreates every completed season as AFL Tables rows, and §3a prepares only the in-progress season,
so no candidate can carry a completed-season match owned by source `afl_api`. A live target that
holds one would be silently re-owned by the swap. There is no ownership replay yet, so the checker
refuses. It runs the census the rebuild runs (`src/lib/rollover/afl-api-ownership-census.ts`: the
same queries, the same scope = the fitzRoy contract's season range minus every in-progress season)
against the **live target**, never the source or the candidate. It runs automatically, with no
flag, file or override, at:
- `dependencies`: before manifest A or B is written;
- `pre-cutover`: frozen under PROD;
- `restored`: on `--old-database`;
- `candidate`: on the live name, frozen or not, as the last read before the swap;
- `production` under a freeze record: on the kept database, so a write in the last-check-to-swap
  gap still refuses acceptance and §10's rollback restores the untouched database.

A refusal names every affected completed season with its exact count. Ownership in an in-progress
season is reported, never blocked. A target with no `matches` table, a damaged schema
(`matches` without `sources` or `matches.source_id`), or a different `current_database()` is also
a FAIL: absence is never evidence that nothing is owned. With zero affected rows the gate is one
PASS line and nothing else changes.

---

## 3. Preflight (DEV and PROD, nothing destructive)

This runbook starts after the implementation branch has passed
`npm run merge:ready -- --issue NNN` and the operator has merged it. On main,
`npm run preflight -- --mode merge` is the compact merge-only guard; neither command performs the
merge or fetches remote state.

Run the shared fail-fast preflight before the phase-specific checker. It inspects the
worktree/branch/base, dirty state, migration reservations across relevant refs/worktrees,
`.env`/tool availability, database identity/role/reachability and migration parity without
printing a DSN or changing state:

`--mode promotion` requires an explicit `--promotion-side` (AFLDB-ISSUE-243):

- **`source`** is the rebuilt `*_test` database (default `AFLDB_TEST_DATABASE_URL` /
  `afldb_test`). Identity, role and **migration parity** are all required.
- **`target`** is one credential for the database being replaced: exactly `afldb_dev` for
  `--environment dev`, or `afldb_prod` for `--environment prod`. `--dsn-env` is required. It proves
  identity, role and connectivity only. It does **not** read `afldb_meta.schema_migrations`, so the
  restricted `afldb_import` and `afldb_backup` credentials are checked without metadata grants. An
  `--expect-database` that names another database is refused before any connection.

```bash
# DEV source. On PROD, the source runs on DEV and the targets on afldb-prod with --environment prod.
npm run preflight -- --mode promotion --environment dev --promotion-side source \
    --dsn-env AFLDB_TEST_DATABASE_URL --expect-database afldb_test --expect-role afldb_owner
# One run per target credential the phase uses (owner, import, backup):
npm run preflight -- --mode promotion --environment dev --promotion-side target \
    --dsn-env AFLDB_OWNER_DATABASE_URL --expect-database afldb_dev --expect-role afldb_owner
npm run preflight -- --mode promotion --environment dev --promotion-side target \
    --dsn-env AFLDB_IMPORT_DATABASE_URL --expect-database afldb_dev --expect-role afldb_import
npm run preflight -- --mode promotion --environment dev --promotion-side target \
    --dsn-env AFLDB_BACKUP_DATABASE_URL --expect-database afldb_dev --expect-role afldb_backup
# Add --ssh-host <alias> when the operation crosses hosts.
```

Every `FAIL` is a stop. `WARN` is evidence to read, not an automatic waiver. The command does
not fetch, so an operator-required `git fetch` remains a separate explicit action.

Promotion's dirty-tree check makes one exception. It lists the **untracked** nightly settle
manifests (`docs/rebuild-manifests/afltables_fitzroy_core/settle-*.json`, the same pattern
`deploy/sync-dev-remote.sh` preserves) as a `WARN`, not a blocker. Every other dirty path still
FAILs, and that includes a tracked or staged manifest, any other untracked file, and any
JSON or CSV outside that pattern.

```bash
# DEV: streamanator — the revision PROD will run
cd ~/projects/afldb && hostname
git log -1 --oneline
```

`--phase source` (the rebuilt source must be exactly what the checkout expects) now runs in
**§3b**, after the current season has been prepared into it (§3a) — it requires the target's
dependency manifest and the preparation record, and there is no opt-out (`AFLDB-ISSUE-252`). It
passes only when `afldb_test`'s migration ledger equals this checkout (no pending, no unknown, no
drift). Fixture rows are reported as information there — they are expected on a test database
and are removed in §7 — but a **PROD** checkout that is not at the same migration set as the
source is a stop: promote the code first (`AFLDB-ISSUE-027` order: migration and `db:privileges`
before the code) or rebuild from the matching revision.

```bash
# PROD: afldb-prod — same checkout, same migrations, state as it stands today
cd ~/projects/afldb && hostname
git log -1 --oneline                                  # must match DEV's
npm run db:status                                     # AFLDB_OWNER_DATABASE_URL names afldb_prod here
sudo systemctl status afldb afldb-settle-afltables.timer --no-pager
```

Decide the stamp now and use it everywhere: `STAMP=$(date +%Y%m%d-%H%M%S)`.

**AFLDB-ISSUE-421: count the human resolutions this promotion would lose, BEFORE the freeze.** The
promotion keeps the rebuilt `data_issues`, so a resolved `unlinked_player_with_games` or
`dob_conflict` row carrying a human decision survives only through the `data_issue_adjudications`
ledger (migration 120). A resolved `dob_internal_conflict` row (the legacy register pass,
AFLDB-ISSUE-426) has no ledger type under migration 120 and is counted too: the canonical rebuild
never files that type, so the decision is simply gone after the promotion. Nor can the type come back
afterwards: `tools/migration/enrich_birth_dates.py` maps register rows to players only through
`players.legacy_player_id`, which only the legacy core reload (`import_legacy_afl.py`) sets; on a
canonically rebuilt database no player carries it, so the pass refuses (empty population) and files
nothing. Open `dob_internal_conflict` rows also disappear on the promotion (and the players'
`dob_disputed` flag with them); where the canonical club-list stage sees the same disagreement it
files an open `dob_conflict` instead, which the ledger does carry. A row with a human resolution but no ledger link
(`details.acceptance.adjudication_id`: operator SQL, a version-1 acceptance from before the ledger) is
**lost**: the writers file it open again. Count them now, read-only, while the site can still
record a fix (`--phase pre-cutover` refuses on the same rows under the freeze, when re-accepting is
no longer possible). This is the text of `UNLEDGERED_RESOLUTIONS_SQL` in
`src/lib/data-issue-adjudication.ts`:

```bash
# PROD: afldb-prod, from the application root, read-only (any read role; afldb_backup suffices).
# The subshell reads .env, splits the DSN without echoing it, and gives psql the password through
# PGPASSWORD (environment only) and a password-free DSN: the password never reaches psql's argv.
( set -a && . ./.env && set +a
  re='^(postgres(ql)?://)([^:/@]+):([^@]*)@(.*)$'; d=$AFLDB_BACKUP_DATABASE_URL
  [[ $d =~ $re ]] || { echo "bad DSN shape" >&2; exit 1; }
  printf -v PGPASSWORD '%b' "${BASH_REMATCH[4]//\%/\\x}"; export PGPASSWORD; unset d
  PGOPTIONS='-c default_transaction_read_only=on' \
    psql -X -v ON_ERROR_STOP=1 -d "${BASH_REMATCH[1]}${BASH_REMATCH[3]}@${BASH_REMATCH[5]}" <<'SQL'
BEGIN READ ONLY;
  SELECT d.issue_type, d.id, coalesce(d.issue_key, d.entity_type || ' ' || d.entity_id::text) AS subject,
         left(coalesce(d.resolution, ''), 60) AS resolution_start
    FROM data_issues d
   WHERE d.resolved_at IS NOT NULL
     AND d.issue_type IN ('unlinked_player_with_games', 'dob_conflict', 'dob_internal_conflict')
     AND NOT coalesce(d.details ? 'reopened', false)
     AND (d.details -> 'acceptance' ->> 'adjudication_id') IS NULL
     AND (d.issue_type IN ('dob_conflict', 'dob_internal_conflict')
          OR (d.resolution IS NOT NULL AND btrim(d.resolution) <> ''
              AND NOT starts_with(d.resolution, 'linked to player ')
              AND d.resolution NOT IN ('no longer reported as having played a senior game',
                                       'no longer carried by the DraftGuru source',
                                       'superseded by keyed tracking (AFLDB-ISSUE-416)')))
   ORDER BY d.issue_type, d.id;
ROLLBACK;
SQL
)
```

The password stays in the environment: `.env` is sourced inside a subshell, psql receives it as
`PGPASSWORD` and is given a DSN without it, and nothing is echoed. The host, port, user and database
name do appear in psql's argv, as in the other runbook checks. Zero rows: nothing to do.
Otherwise record the count, and for each `unlinked_player_with_games` or `dob_conflict` row either
re-accept it through `/admin/player-links/discrepancies` (which writes the ledger row the promotion
carries), or the owner records it as an accepted loss; a `dob_internal_conflict` row cannot be
re-accepted (the page shows that type read-only), so it is exported and given a disposition as below.
Then `--phase pre-cutover` is run with
`--acknowledge-unledgered-resolutions <that exact count>`. A `dob_conflict` row counts whatever its
resolution says, because the birth-date passes never resolve a row they file (they delete it), so
every resolved one is a human or operator decision.

**AFLDB-ISSUE-426: preserve every `dob_internal_conflict` row before the first promotion.** The count above
lists only unreopened resolutions; the promotion removes the open and the reopened rows of this type as well.
Before the freeze the operator runs `i426-preserve.sh` (`count`, `export`, `verify`, read-only as `afldb_backup`;
`sheet`, `check`; files on the PROD host only) as described in
`docs/v2/evidence/cycle-20261224b/data/426/PRESERVATION-PROCEDURE.md`. `verify` exits 3 while resolved decisions
exist, and that is its final state: the owner's dispositions go in a separate sheet, never in the export, and
`check` must exit 0 for the last export before the freeze. `check` does not notice a changed stored birth date, so the
operator also runs `cmp` on the `issues.jsonl` of the two exports, which must be two different directories; if they differ, there
is no freeze until the owner has looked at each changed record again. A decision of the first export that is missing from the
second is a stop: find the cause, and keep the first export and its sheet line. The last step before the freeze is `verify` of
the last export once more; exit 2 means something changed, so export again. Only when all of this holds is the acknowledgement
given. `--phase pre-cutover` then reports the
type's open, resolved and reopened counts as a WARN.

## 3a. Prepare the current season into the source (`AFLDB-ISSUE-252`)

**Why.** `db:test:rebuild` stops at the last completed season (`rebuild-test.ts`'s pending-season
invariant), but production holds production-owned rows that reference **current-season** matches:
F1 `brownlow_vote_entry_state.match_id`, F2 active `data_overrides` of `matches` /
`match_coaches`, F3 `data_edits` on `matches`. Reinstated into a candidate without those matches,
they dangle, and `--phase restored`'s lineage gate refuses the promotion (L5 `20260927-142540`).
Preparation settles the current season into `afldb_test` from **retained, hash-bound snapshots
only** — no network acquisition — in the ownership-preserving order production itself used:

1. the retained **AFL Tables** current-season snapshot first (first writer, `afltables`-owned);
2. the retained **full AFL API match/stat** snapshot second (corroborates; never re-owns: equal
   values are history only, a disagreement is `foreign_owned_collision` = STOP);
3. the dependency + ownership-parity gate (§3b).

Neither the AFL API fixtures-only settle nor the AFL API Brownlow settle is part of preparation
(D-252-9a/9b): no dependency family reads their output.

**Step 1 — the target's dependency manifest A, BEFORE the freeze (read-only).**

```bash
# PROD: afldb-prod
hostname
npm run db:promotion:check -- --phase dependencies --database afldb_prod \
    --dependencies-out ~/backups/afldb/promotion-$STAMP-dependencies-A.json
sha256sum ~/backups/afldb/promotion-$STAMP-dependencies-A.json    # record it; scp to DEV; re-hash there
```

The manifest lists every F1/F2/F3 row as `{family, target_row, match_keys[], owner_state,
owner_source_key}` — `match_key` strings and target row labels only (a target id is an audit
label, never a lookup key), no credentials. Its `dependency_set_sha256` is computed over the
dependency content only (not `captured_at`, not the database OID), so an unchanged set captured
again under the freeze hashes identically. Every family is also counted by a plain `count(*)`;
a reader that disagrees refuses and writes nothing. Under `--environment dev` F3 is withheld by
the contract (`data_edits` is historical-only there) and reported as such.

**Step 2 — the ingestion switch on `afldb_test` (operator, recorded; the tool never writes it).**
The unmodified AFL API settle refuses unless `acquisition.afl_api_current_season_enabled` reads
`true` on the database it writes. On `afldb_test` only, as the owner role:

```sql
-- afldb_test, afldb_owner. Record V0 (or "absent") in the promotion record FIRST.
SELECT value::text FROM site_settings WHERE key = 'acquisition.afl_api_current_season_enabled';
INSERT INTO site_settings (key, value) VALUES ('acquisition.afl_api_current_season_enabled', 'true'::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
-- ... preparation (step 3) ...
-- ALWAYS restore, even when preparation failed; then re-read and record the restored value:
UPDATE site_settings SET value = '<V0>'::jsonb, updated_at = now()
 WHERE key = 'acquisition.afl_api_current_season_enabled';          -- when V0 existed
DELETE FROM site_settings WHERE key = 'acquisition.afl_api_current_season_enabled';   -- when V0 was absent
```

It cannot leak into production: `site_settings` is truncated in the candidate and reinstated from
the target (§7).

**Step 3 — preparation.** Both retained snapshots are named by label **and** by the sha256 the
operator recorded when they were retained; the AFL Tables input is also bound by its
`observations.json` sha256, because the AFL Tables manifest does not list the bundle the settle
reads. A PROD-origin AFL Tables snapshot is copied to DEV under `/home/arm/projects/afldb` exactly
(its bundle carries that absolute `manifest_path`; any other checkout refuses).

The retained **current-season AFL API player bridge** is a third mandatory, hash-bound input
(D-252-13). A historical `db:test:rebuild` restores the captured historical AFL API identities but
not necessarily every provider identity the retained AFL API snapshot needs (a fresh rebuild lacked
`CD_I297354`). The bridge is the `afl_api_stat_vector_season` artefact built by
`emit:afl-api-player-bridge-test` **for exactly that snapshot** (its `snapshot_label` and
`snapshot_manifest_sha256` must be the retained ones), retained under `~/backups/afldb/` and named
by the sha256 recorded when it was retained. Preparation consumes it; it never regenerates one (the
emitter reads current-season canonical statistics a fresh rebuild does not hold). Its provider set
must be **exactly** the snapshot's provider census, every provider `linked` through its stable
identity (`candidate_player_identity`; a numeric `candidate_player_id` is only an ignored hint).

```bash
# DEV: streamanator — after db:test:rebuild; the switch enabled (step 2)
cd ~/projects/afldb && hostname
AT=<afltables label>; AT_M=<its manifest sha256>; AT_O=<its observations.json sha256>
API=<afl_api label>;  API_M=<its manifest.json sha256>
BRIDGE=<retained player bridge file>; BRIDGE_S=<its sha256>
P="--acknowledge afldb_test --afltables-label $AT --expect-afltables-manifest-sha256 $AT_M \
   --expect-afltables-bundle-sha256 $AT_O --afl-api-label $API --expect-afl-api-manifest-sha256 $API_M \
   --afl-api-player-bridge $BRIDGE --expect-afl-api-player-bridge-sha256 $BRIDGE_S"
export DATABASE_URL="$AFLDB_TEST_DATABASE_URL" AFLDB_IMPORT_DATABASE_URL="$AFLDB_TEST_IMPORT_DATABASE_URL"
npm run db:promotion:prepare-source -- $P --validate-only        # offline: both snapshots re-hashed
npm run db:promotion:prepare-source -- $P --dry-run              # PREVIEW ONLY, unproven (see below); writes nothing
npm run db:promotion:prepare-source -- $P --apply \
    --record-out ~/backups/afldb/promotion-$STAMP-preparation.json
sha256sum ~/backups/afldb/promotion-$STAMP-preparation.json      # record it
```

Each is a STOP on refusal: a snapshot or bridge that does not re-hash, a bridge built for another
snapshot or season or not covering exactly the snapshot's providers, a season that is not the one
in-progress season, either session not on `afldb_test` (proved by `current_database()`, never
from a DSN), the switch not `true`, any current-season match already owned by anything but
`afltables` (rebuild `afldb_test`; the order cannot be repaired), and for **each** settle a halt,
a rollback, a completeness other than `complete`, or any non-zero build failure, unresolved
identity, `foreign_owned_collision`, venue unmapped, manual-authority refusal or canonical-apply
failure. AFL API canonical-apply **refusals** are judged by their classified census (below), never
by a count.

`--record-out` must name a **new** file in an **existing** directory. `--apply` refuses an existing
path (a file, directory or link), or a parent directory that is missing or sits behind a file, before it verifies, connects or writes
anything (ISSUE-314), because the record is written last and a prepared source without its record
must be rebuilt. A directory the process cannot write to, or a path created after that check, is
still found only by the final exclusive write.

`--apply` runs in this order:

1. The **player bridge** (D-252-13): validated read-only, applied by the restricted loader
   (`import_afl_api_player_bridge.ts`), then read back — every required provider exactly one
   linked `afl_api` identity, no contradiction, collision, stop or finding, and no human
   `resolved` link beyond those the loader found already there. Nothing settles otherwise.
2. The AFL Tables apply.
3. A mandatory same-label AFL Tables **closure dry run**.
4. An AFL API **dry run** whose post-conditions, refusal census included, must pass.
5. The AFL API apply, judged the same way; its refusal census must be **identical** to the dry
   run's (same canonical digest). A difference is a STOP after the apply has committed: no record
   is written and `afldb_test` must be rebuilt.
6. The record (schema 3), which never overwrites an existing one.

**D-252-12: the AFL API refusal census.** The AFL API settle returns one evidence entry per
`canonicalApplyRefusals` increment — family, external record, target table, the applier's machine
reason, `match_key`, rendered fields and, for an ownership refusal, the owner the canonical applier
read inside its savepoint. The census must have exactly as many entries as the counter. Preparation
accepts a non-zero census **only** when every entry is `player_match_stats` / `player_match_stats` /
`foreign_source_owner` / owner `afltables`: the AFL API disagrees with a row AFL Tables owns. That
row keeps AFL Tables' values and `source_id` (E3 is unchanged and never re-owns), and the
disagreement stays a durable `data_issues` finding. Every other refusal — any match-family refusal,
`identity_change_requires_review`, `ownership_indeterminate`, another or missing owner, any
manual-authority, stale-target, rekey or `possible_existing_match` refusal, `nothing_to_write` —
is a STOP. The record carries the full census (entries, count, canonical sha256, and the dry-run
and apply digests); `--phase source` and the proof (schema 3) re-judge it from the entries.

**Q-252-10: the first AFL Tables apply.** On a fresh `afldb_test` every current-season match is
new. The AFL Tables settle counts each new match's period scores as `unresolvedIdentityMatch`
before it applies them later in the same run. That one counter may therefore be non-zero on the
first apply, but only provisionally and only up to the rows the apply inserted. Every other
counter must still be 0.

The closure dry run straight afterwards is the authoritative proof. It must show every counter at
0, `unresolvedIdentityMatch` included, with 0 rows inserted, 0 updated and 0 applications logged.
Otherwise preparation STOPs before the AFL API phase. The record keeps the two AFL Tables results
separate (`afltables_initial_apply`, `afltables_closure_dry_run`), and `--phase source` re-judges
both.

**Q-252-11: `--dry-run` is an unproven preview.** The sequence is `--validate-only` → `--dry-run`
(preview) → `--apply` (which includes the mandatory closure pass). The preview proves both
databases and runs the AFL Tables settle as a rolled-back dry run. That dry run plans exactly what
the first apply would, so on a freshly rebuilt `afldb_test` it carries the same transient
`unresolvedIdentityMatch`, and it is judged the same way:

- source completeness `complete`, the expected rolled-back dry run, no halt;
- `unresolvedIdentityMatch` ≤ `canonicalRowsInserted`;
- every other §21.2 counter 0.

A larger `unresolvedIdentityMatch`, any other non-zero counter, an incomplete source, a halt or an
unexpected rollback still STOPs the preview.

The `≤ canonicalRowsInserted` bound is a sanity check only. It does **not** show that every
unresolved identity was satisfied. A successful preview logs `PREVIEW ONLY — UNPROVEN: transient
same-run match dependencies are not yet proven resolved`. It writes **no preparation record and no
source proof**, cannot satisfy `--phase source`, and is **not** promotion-ready evidence.

The promotion-source proof is `--apply`'s internal closure dry run, never the standalone preview.
Against an already-prepared source, the preview reports 0 `unresolvedIdentityMatch`, 0 inserted
and 0 updated. A re-run of `--apply` with the same labels is idempotent (0 inserted, 0 updated).

## 3b. The source dependency gate (`AFLDB-ISSUE-252`, mandatory)

```bash
# DEV: streamanator
npm run db:promotion:check -- --phase source --database afldb_test \
    --dsn-env AFLDB_TEST_DATABASE_URL [--expect-fingerprint <sha256 from db:test:fingerprint>] \
    --target-dependencies promotion-$STAMP-dependencies-A.json --target-dependencies-sha256 <A's sha256> \
    --preparation-record ~/backups/afldb/promotion-$STAMP-preparation.json --preparation-record-sha256 <its sha256> \
    --source-dependency-proof-out ~/backups/afldb/promotion-$STAMP-source-proof.json
sha256sum ~/backups/afldb/promotion-$STAMP-source-proof.json     # record it; scp the proof to PROD
```

Before any connection the manifest is re-hashed against the recorded sha256 (transport), its
`dependency_set_sha256` is recomputed from its content (an edited-then-re-hashed file refuses),
its environment and target database are checked, and its family row counts revalidated; the
preparation record is re-hashed and must name `afldb_test`, the AFL Tables-then-AFL API order,
both inputs with their sha256s, and both applies committed and complete. Then, on `afldb_test`,
the source is read **by `match_key` only** and each family is its own gate — one passing family
never offsets another. Per family the report shows rows inspected, stable identities, resolved,
unresolved, ambiguous, owner mismatch and other refusals, naming every refused `match_key`. A
dependency passes only when its match resolves **exactly once by the identical `match_key`
string** and is owned on both sides by the **same `sources.key`** (a round, date or team
difference is `identity_absent_in_candidate`; an `afl_api`-owned source match for an
`afltables`-owned target match is `owner_mismatch`). The record's two import batches must exist
in this database. The record's AFL API refusal census and player-bridge prerequisite are re-judged
from the record itself (schema 3); a schema 2 record or proof is refused.

The proof is written **only** when every gate of the run passed, never over an existing file.
It binds: the preparation record's sha256, `prepared_at`, season and batches; the AFL Tables
label, manifest sha256 and `observations.json` sha256; the AFL API label and manifest sha256; the
manifest's `dependency_set_sha256`, file sha256 and capture time; the per-family counts; the
source database (and its OID); and `verdict: PASS`. A FAIL here is a STOP before any freeze.

## 4. Freeze production, then take the mandatory backup, proven

**Why the freeze (`AFLDB-ISSUE-250`).** §7 reinstates every production-owned table from the
dump taken here, and the swap is much later. Before this section existed every production writer
— the application (NL telemetry on every search, logins, the Admin Centre), the settle timers,
manual importers — stayed live until §8, so a write committed after the dump's snapshot was
absent from the candidate and **silently lost** at the swap. The freeze makes that impossible and
provable: from 4.0 until the swap, PostgreSQL itself refuses every connection except
`afldb_owner`, `afldb_backup` and superusers, and the checker proves, by a per-table content
digest (F0) and the database OID, that the dump, the live target right up to the swap, and the
database the swap renames aside all hold exactly the same production-owned state (plus the
freeze-protected live `external_identities`, below). The
application is down from 4.0 until §8 accepts the promotion; production serves only the gated
beta host, and the apex is a static page.

### 4.0 Stop every writer and freeze the target

```bash
# PROD: afldb-prod
hostname
FREEZE=~/backups/afldb/promotion-$STAMP-freeze
# Every installed unit: afldb, the three settle timers and their services, email intake.
systemctl list-units --all 'afldb*' --no-pager
sudo systemctl stop afldb-settle-afltables.timer afldb-settle-afltables.service afldb
# and, if installed: afldb-settle-afl-api.timer afldb-settle-afl-api.service
#                    afldb-settle-afl-api-brownlow.timer afldb-settle-afl-api-brownlow.service
#                    afldb-email-intake.timer afldb-email-intake.service
systemctl is-active afldb-settle-afltables.service     # must print inactive
npm run db:promotion:check -- --freeze-plan --database afldb_prod --freeze-dir "$FREEZE"
# read promotion-freeze.sql, promotion-terminate.sql and promotion-unfreeze.sql first
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -f - < "$FREEZE/promotion-freeze.sql"      # never with -1
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -f - < "$FREEZE/promotion-terminate.sql"
npm run db:promotion:check -- --phase frozen --database afldb_prod \
    --freeze-manifest "$FREEZE/promotion-freeze.json" --freeze-record-out "$FREEZE/promotion-freeze-record.json"
```

**Feed every generated SQL file to `postgres` on stdin** (`-f - < file`), here and in §8/§10. The
files are mode 600 in `~/backups/afldb` (mode 700) under a home directory the `postgres` user
cannot traverse, so `sudo -u postgres psql -f <path>` fails with `Permission denied` and runs
nothing (proven on DEV, `AFLDB-ISSUE-250` §17). The stdin form is opened by the operator's own
shell and sends the same bytes; every generated file starts with `\set ON_ERROR_STOP on`.

- `promotion-freeze.sql` is one transaction: guards (the database exists, is owned by
  `afldb_owner`, carries **no** database comment — a leftover freeze or a `db:test:rebuild` marker
  refuses — and holds today's default access, `PUBLIC` CONNECT and no other explicit grantee),
  then `REVOKE CONNECT, TEMPORARY … FROM PUBLIC`, `GRANT CONNECT … TO afldb_backup`, and a
  token-bound `COMMENT ON DATABASE` marker. From its `COMMIT`, `afldb_app`, `afldb_auth` and
  `afldb_import` cannot connect. It terminates nothing.
- `promotion-terminate.sql` (re-runnable; refuses unless this token's freeze is in place) ends
  every session that was already connected. An open transaction is rolled back.
- `--phase frozen` PASSes only when the marker and access are frozen, **no other non-superuser
  session** is connected (autovacuum is reported, a superuser session is a WARN), and no prepared
  transaction exists. It then reads F0, re-proves quiescence, and only then writes the freeze
  record (database OID + F0). A reported session: run `promotion-terminate.sql` again and re-run.
  Nothing here waits on a clock.

**While frozen, the only owner-DSN tools run against `afldb_prod` are this checker and
`restore-test.sh`.** A superuser or owner write to a production-owned table fails a later digest
gate; a write to a rebuilt football table is replaced by the candidate anyway.

**One rebuilt table is nevertheless in F0: `public.external_identities`** (`AFLDB-ISSUE-238`).
Its promotion treatment is unchanged: it is `rebuilt`, the candidate's copy stands, and nothing is
truncated, reinstated or carried forward. F0 additionally covers it because an AFL API identity
adjudication (the ORIGINAL CLI, the admin link) writes the ledger row and the identity row in one
transaction, and the promotion must detect either half of that state changing on its own while
frozen. The set is generated, not typed at the call site: `freezeDigestTables()` = every non-`rebuilt`
public contract table + `staging_aflw` + `FREEZE_PROTECTED_REBUILT_TABLES` (`tools/db/promotion-freeze.ts`).
Every other `rebuilt` table is still outside F0. The comparison is always against the frozen **live**
database (or the kept one after the swap, or the restored dump), never against the candidate. A
freeze record written before this rule holds 36 tables and is refused by a current checkout
("covers a different table set"); freeze again.

### 4.1 Backup, restore test, dump proof

```bash
# PROD: afldb-prod
hostname
bash tools/maintenance/backup.sh --keep 14            # ~/backups/afldb/afldb_prod-<stamp>.dump
PRE=$(ls -1t ~/backups/afldb/afldb_prod-*.dump | head -1); echo "$PRE"
sha256sum "$PRE" | tee ~/backups/afldb/promotion-$STAMP.sha256
pg_restore --list "$PRE" | grep -c '^[0-9]'           # objects, non-zero
bash tools/maintenance/restore-test.sh "$PRE"        # parity checks into afldb_restore_test; records "$PRE"'s sha256
npm run db:promotion:check -- --phase freeze-dump --database afldb_restore_test \
    --freeze-record "$FREEZE/promotion-freeze-record.json" --pre-cutover-dump "$PRE" \
    --freeze-dump-proof-out "$FREEZE/promotion-freeze-dump-proof.json"
```

`--phase freeze-dump` is what makes `PRE=$(ls -1t … | head -1)` safe: it PASSes only when
`restore-test.sh` recorded exactly `"$PRE"`'s sha256 on `afldb_restore_test` **and** the restored
copy's digest equals F0. An older nightly dump, a failed `backup.sh` that left yesterday's dump
newest, or a dump taken before the freeze is refused here, before anything is built from it —
**whenever its production-owned content differs from F0**. The proof is by content, not by time:
a dump taken before the freeze whose production-owned tables are byte-identical to F0 (no write
happened in between) is accepted, and is safe, because reinstating it loses nothing (observed on
DEV, `AFLDB-ISSUE-250` §17 P6.5).

`restore-test.sh` needs `afldb_restore_test` (created by `01_setup_service.sh`). If the host
lacks it, restore into a throwaway `afldb_restore_test` created with
`sudo -u postgres createdb -O afldb_owner afldb_restore_test` and run the script; never
"prove" the dump by restoring it anywhere else. Copy the dump and its `.sha256` off the host
before continuing (`docs/backup-restore.md` §4).

### 4.2 Frozen dependency re-check (`AFLDB-ISSUE-252`)

Manifest A (§3a) was captured before the freeze; a dependency created between then and the freeze
(an administrator's Brownlow entry, a match override, a match edit) is not in it. Re-capture the
FROZEN target as manifest B and check it against the proof §3b wrote:

```bash
# PROD: afldb-prod — frozen
sha256sum ~/backups/afldb/promotion-$STAMP-source-proof.json      # must equal the sha256 recorded on DEV
npm run db:promotion:check -- --phase dependencies --database afldb_prod \
    --freeze-record "$FREEZE/promotion-freeze-record.json" \
    --dependencies-out ~/backups/afldb/promotion-$STAMP-dependencies-B.json \
    --source-dependency-proof ~/backups/afldb/promotion-$STAMP-source-proof.json \
    --source-dependency-proof-sha256 <the proof's recorded sha256>
```

It first re-proves the target frozen, quiescent and identical to F0, captures B (stamped with the
freeze token), writes it, and PASSes only when B's `dependency_set_sha256` is **exactly** the one
the proof proved (and the family statuses agree). **A different hash means the proof is stale:
stop, stay frozen, carry B to DEV, rerun §3b with `--target-dependencies` B, carry the new proof
back and re-check.** Nothing proceeds on the old proof; a dependency in B that the prepared source
does not hold is then a hard STOP at §3b (prepare again from newer retained snapshots only if the
operator decides so, which restarts §3a). `--phase pre-cutover` (§5) repeats the same check from a
live re-derivation, so a stale proof cannot reach the snapshot, the candidate or the swap.

## 5. Production-owned state snapshot

```bash
# PROD: afldb-prod
npm run db:promotion:check -- --phase pre-cutover --database afldb_prod \
    --snapshot ~/backups/afldb/promotion-$STAMP.json \
    --freeze-record "$FREEZE/promotion-freeze-record.json" \
    --source-dependency-proof ~/backups/afldb/promotion-$STAMP-source-proof.json \
    --source-dependency-proof-sha256 <the proof's recorded sha256> \
    --expect-super-admin <the real production super admin's email>
```

**AFLDB-ISSUE-250.** `--freeze-record` is required under `--environment prod` here and in
`restored`, `candidate` and `production`; each of those re-proves the live target frozen,
quiescent and identical to F0, so the counts snapshot below is the frozen state.

**AFLDB-ISSUE-421.** Gate `unledgered human data_issues resolutions a promotion would lose` lists
every row §3's count finds and **refuses** while there is one, unless
`--acknowledge-unledgered-resolutions <n>` names exactly that many (the owner's recorded accepted
loss; then it is a `WARN` that still lists them). Record the gate's output in the promotion record.

**AFLDB-ISSUE-252.** `--source-dependency-proof` (with its recorded sha256) is required here under
`--environment prod` (optional under `dev`): the frozen dependency set is re-derived live and must
be exactly the one the prepared source proved (§4.2).

Refuses if production already holds a fixture identity or lacks an enabled, enrolled super
admin — either is an existing problem to fix before promotion, not something to carry
through it. The snapshot is row counts only (mode 600) and is what §7's acceptance compares
against. **AFLDB-ISSUE-237:** also runs the target's `afl_api` census — the D5 census, the
D15 bijection and the D7 identity check on production's own importer/human rows — refuses a
pending `db:test:rebuild` marker on the target, and prints the importer-state and ledger-state
digests. The snapshot records only **counts** (importer rows per method, human `resolved` rows,
net-linked ledger entries), for the record. No later gate reads a per-row census back from the
snapshot, so none is persisted: `--phase restored`'s G2/G3 (§6) read the live target directly,
and the DEV regeneration classification (§13) is generated from that same live read.

**AFLDB-ISSUE-238 (Slice 6; inert, and the report and snapshot byte-identical, when the target
holds no net `corrected` ledger entry).**

- **Corrected census.** Every net-`CORRECTED(A)` provider on the target is re-checked under
  CORRECTION SATISFACTION (§5.12 Q2) in a separate read-only transaction: a missing or wrong
  `resolved` P′ row, a broken extended bijection or any SAT-1…SAT-5 failure **FAILs the phase and
  blocks the promotion** (remediation: runbook §9.1). Recognised `post_correction_edit` and
  explained `correction_target_absent` states are reported, never failed. The snapshot's
  `aflApiTargetCensus` gains `netCorrectedLedgerEntries` only when it is above zero.
- **Freeze binding (S6-D2).** With a non-empty corrected set a valid `--freeze-record` is required
  under **DEV as well as PROD**, at `pre-cutover`, `restored`, `candidate` and `production`
  (`CORRECTED_PROMOTION_REQUIRES_FREEZE`). ISSUE-250's F0/candidate/post-swap kept-database proofs
  cover `afl_api_identity_adjudications` and replace ISSUE-238's proposed pre-swap guard and
  post-swap ledger gate; the ISSUE-238 semantic checks still run. This is the only case in which the
  DEV freeze (§13) is mandatory. The corrected set is read, per phase, from the live target, the old
  target, the reinstated candidate ledger (or the §6 file's `correctedReplays`), and the promoted
  database.
- **Retired: the temporary production gate (S6-D3).** `CORRECTED_PROMOTION_REHEARSAL_REQUIRED`
  refused `--environment prod` with a non-empty corrected set until the corrected-promotion
  rehearsal was accepted. It was removed on 2026-10-01 after the DEV promotion rehearsal and item 12
  passed (`issues/closed/AFLDB-ISSUE-238.md`). A corrected promotion under PROD is now bound by every
  permanent check: the freeze record above, CPC, the v4 artefact binding, CRV, SAT-1, D15 exactness,
  E3 and F0.

## 6. Source validation and candidate restore

```bash
# DEV: streamanator — dump the rebuilt source, hash it
pg_dump "$AFLDB_TEST_DATABASE_URL" --format=custom --compress=6 --no-owner \
        --file=/home/arm/afldb_test_rebuilt_$STAMP.dump
sha256sum /home/arm/afldb_test_rebuilt_$STAMP.dump
# transfer to PROD (scp), then on PROD: sha256sum must match before anything else
```

```bash
# PROD: afldb-prod — a NEW database, never afldb_prod
hostname
CAND=afldb_prod_candidate_$STAMP
sudo -u postgres createdb -O afldb_owner "$CAND"
sudo -u postgres psql -d "$CAND" -v ON_ERROR_STOP=1 -c \
  'CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent; ALTER SCHEMA public OWNER TO afldb_owner;'
# CANDIDATE_DSN: the owner DSN with the database name replaced. Build it in the shell from
# .env (e.g. with the same "replace the NAME, not a substring" rule restore-test.sh uses);
# do not echo it.
pg_restore --dbname="$CANDIDATE_DSN" --no-owner --no-privileges --jobs=4 \
           /home/arm/afldb_test_rebuilt_$STAMP.dump
```

The two "must be owner of extension" messages are the only tolerated errors
(`docs/backup-restore.md` §2). Then:

```bash
npm run db:promotion:check -- --phase restored --database "$CAND" --old-database afldb_prod \
    --lineage-remap-out ~/backups/afldb/promotion-lineage-$STAMP.sql \
    --afl-api-supersede-out ~/backups/afldb/promotion-afl-api-supersede-$STAMP.json \
    --freeze-record "$FREEZE/promotion-freeze-record.json"
```

This proves the candidate is the source (migration parity), reports the fixture rows the
restore brought in (expected, removed next), **proves the id lineage** of every reinstated
id-keyed column (§7.4c — on a same-lineage promotion this passes and the remap file is written
as an explicit no-op holding no `UPDATE`), and
**probes dangling references**: for each
production-owned row whose FK points into rebuilt data (`player_link_resolutions.player_id`,
`data_submissions.import_batch_id`, `external_grid_sources.ingest_source_id`), whether the
target still exists in the candidate. A
`WARN` here prints the exception SQL for §7.4, or names the table the plan **stages** (§7.4b);
a `FAIL` means the contract itself must be revisited before continuing. Always pass
`--lineage-remap-out`: the generated plan runs that file at a fixed step (§7.2, `AFLDB-ISSUE-151`),
and the file is what settles a staged table before its rows meet the FK.

**AFLDB-ISSUE-237 — the `afl_api` gates at this phase.** This phase runs **before** §7 reinstates
anything, so the two databases have fixed roles, and the checker reads each fact from the side that
owns it:

| Role | Database | Owns | Read for |
|---|---|---|---|
| candidate | `$CAND` (the restored rebuild) | importer state | G2's importer rows and the remap of every ledger identity; G3's candidate rows |
| target | `--old-database` (the live database) | durable human authority | G2's ledger (`afl_api_identity_adjudications`); G3's target rows |

- **Source-lineage check.** The candidate must carry **zero** ledger rows and **zero** `resolved`
  rows: it is the source's restore, and `--phase source` proved the source holds no human
  authority. Neither database may carry a pending rebuild marker.
- **G2 (human-vs-importer overlap).** For each **net** ledger entry of the **target** (latest row per
  provider), its stored stable identity (AFL Tables path or `manual_admin_edit` token, never a name,
  never the target's player id) is remapped against the candidate, and the candidate's importer row
  for the SAME provider is graded: **AGREE** when all six D9 conditions hold (same provider,
  byte-identical stable identity, `unique`/approved method, effective ledger state `LINKED`,
  remapped player agrees) — this is `E_promotion`, the exact set §8 step 1's replay is permitted to
  supersede. **DISAGREE**, **COLLISION**, **UNSUPPORTED**, **UNEVALUABLE** (a `manual_admin_edit`
  identity on either side, unevaluable before the players replay), **CONTINUITY_CONTRADICTION** and
  **UNRESOLVED** (the identity resolves to no candidate player, or to several — exactly what the D15
  replay would STOP on after the swap) are all **FAIL**, here, before the swap. **COLLISION** is
  decided by identity **and by player**, as the D15 replay decides it: another provider's importer
  row on the remapped candidate player collides even when its forward identity is a different
  string, which happens when the ledger stored the other path of a continuity pair. A revoked entry
  meeting an importer row is **INFO** only — a revoke is an undo, never a negative assertion.
- **G3 (cross-lineage importer comparison).** Every importer row of the live target against the
  candidate: same provider/identity/method is `PASS`; a different identity or a collision is
  `FAIL` in every environment, and a method change is `FAIL` in production (`WARN` on DEV, §13);
  **a provider absent from the candidate (hard loss) is
  `FAIL`, with no exception in production** (`AFLDB-ISSUE-238` owns correction of a
  disagreement); a candidate provider the target never held is `INFO`. An importer row on either
  side whose player has no single forward identity cannot be graded, and is `FAIL` (the live target
  is re-read here, after `--phase pre-cutover`'s invariant). DEV has one narrow exception (§13),
  which never covers such a row.
- **`--afl-api-supersede-out` (the `E_promotion` handoff).** Written **only when every gate of the
  run passes**, atomically (a temporary sibling published by `link()`, never over an existing
  file). A refused run writes no file and says so. The file (`afldb.afl_api_supersede_expected`
  **v4** since the `AFLDB-ISSUE-238` stage-aware pre-swap contract (v3 since Slice 6); v1, v2 and v3 files are refused as stale by name — generate and
  consume the file with the same build) names the environment, the candidate and the target, and
  binds the candidate's **pre-replay** importer state and the target's ledger state by row count and
  SHA-256 (stable fields only; never a player id), plus the sorted `expectedSupersedes`
  (`E_promotion`) and a `payloadSha256` over all of it. v3 adds the target's corrected-ledger subset
  count/digest (diagnostic), the sorted `correctedReplays` (`C_promotion`, below), and the
  **predicted post-replay** importer count/digest, resolved-row count (= |`C_promotion`|) and whole
  `afl_api` identity-state digest. v4 adds `pendingD15Providers`: the exact net-`linked` providers that
  stay without a `resolved` row until D15 runs after the swap (`{externalId, adjudicationId, playerIdentity,
  d15Action: insert|supersede}`; its `supersede` entries are `E_promotion`), derived from the graded state and bound
  by the payload hash (§7.4e, §7.5 and §8 step 1 enforce it). With no `corrected` ledger entry `correctedReplays` is empty and
  every predicted value equals the pre-replay one, so every gate outcome is ISSUE-237's. An empty set
  is bound exactly as strongly as a non-empty one. §7.5 and §8 step 1 both refuse a file that does
  not match the state in front of them.
- **CPC — corrected pre-classification (`AFLDB-ISSUE-238` §9.1; inert with no `corrected` entry).**
  For every provider whose target net ledger state is `CORRECTED(A)`, the checker resolves Pc
  (`A.previous_player_identity`) and P′c (`A.player_identity`) in the candidate (each exactly once;
  a `manual_admin_edit` token, an unresolvable or an ambiguous identity is UNEVALUABLE), reads the
  candidate's identity row, and PREDICTs the correction closure against the **candidate's own**
  evidence in a read-only transaction (no lock, no write). Class 1 (importer row at Pc → update in
  place), class 2 (importer row already at P′c → identity-only upgrade; the predicted MOVE/DELETE
  closure must be empty) and class 3 (no row → insert; no candidate row may still implicate `CD_I`
  at Pc) PASS; UNEVALUABLE, DISAGREE (row at a third player), COLLISION (another candidate importer
  provider at P′c, or another target `linked`/`corrected` provider whose identity remaps to P′c),
  any planner STOP, a non-empty class-2 closure, or `C_promotion ∩ E_promotion ≠ ∅` **FAIL** the
  phase and no file is written. G2 grades an entry in the exact CPC set `CORRECTED_CPC_REPLAY`
  (never AGREE) and any other `corrected` entry `CORRECTED_NOT_CPC_CLASSIFIED` (refusing).
- **`--lineage-remap-out` follows the same rule (`AFLDB-ISSUE-237` L4).** The lineage gate only
  *prepares* the remap; the file is written after every gate of the run, **only if none failed**,
  through the same atomic no-clobber writer, and its path is refused before any database is opened
  if it already exists. A refused run leaves no remap for §7's step 2c to consume, and prints every
  unresolved id of a refused column in full instead. Inside its transaction the file's first
  statement refuses any database but the candidate it was evidenced against. Record the `sha256`
  the checker prints.

**AFLDB-ISSUE-237 L4 — the post-swap `data_overrides` replay, predicted here (A4.2, A4.3).** §8
step 1 runs after the swap, and two of its branches could otherwise lose a decision there. Both are
gates of this phase, and run again at §7.5 over the overrides the plan actually reinstated. Both
read the target's **active** overrides and the candidate's stable identities (AFL Tables path,
`manual_admin_edit` token, `match_key`), never a name and never a player id:

- **`players` (A4.2).** For each creation record (`manual_admin_edit:<token>` / `identity`): the
  candidate already holds the token on a player holding exactly the record's path → *present*; the
  token is absent and exactly one candidate player holds the path **and carries no manual token** →
  *bind* (the `AFLDB-ISSUE-160` rule); nobody holds the path, or there is none → *create*. Everything
  else is **FAIL**: a different token already on the path's player (binding would give one person
  two manual identities, which `readManualPlayerToken` refuses to resolve and only one of which has
  a creation record); the same token on a different path; a path held by several players or by a
  non-accepted identity; two records converging on one player or naming one path; a manual row
  outside the `identity` field group. A source-keyed correction must resolve to exactly one
  candidate player (or to a path a *create* registers), or it would silently match nothing.
  **Every refusal the replay itself would raise after the swap is also FAIL here** (2026-09-25
  final review): a creation record with no usable name or with any value the replay cannot cast
  (`::date`, `::smallint` including range and scale, `::value_confidence`), checked by the same
  validator the `AFLDB-ISSUE-245` rebuild capture uses (`registrationPayloadProblems` /
  `playerOverrideValueProblems`, `tools/migration/rebuild_manual_registrations.ts`), so neither
  promotion module names a presentation field; a correction whose payload is not an object or
  carries such a value; two equal-authority overrides that disagree on one field of one player;
  and a merged row that would violate `players_dob_confidence_ck` or `players_birth_range_ck`. The
  last is predicted from the candidate's own `dob IS NOT NULL`, `dob_confidence`,
  `birth_year_min` and `birth_year_max`, read by the player ids stable identities already resolved
  (`PROMOTION_REPLAY_PLAYER_CHECKS_SQL`, never a name). **A candidate manual identity that no
  target record names is FAIL too.** The target's `data_overrides` replaces the candidate's, so it
  would survive the swap as a manual token with no creation record. `AFLDB-ISSUE-245`'s capture
  refuses that state, and a manual-only player in it can never have its AFL Tables path attached.
- **Manual registration token convergence (`AFLDB-ISSUE-242`).** A `manual_admin_edit` token is
  minted per database, so a candidate token is transport-local: never cross-database identity. The
  lineage key is the accepted, unique AFL Tables profile path; where the target owns a
  registration, its token and creation record are the authority. Before A4.2 is evaluated at this
  phase, every candidate token that no target creation record names is planned from the target's
  overrides, the candidate's identities and the **target's** identities for that player's path:
  - **rebind** — exactly one target creation record names the path, and its token is held by no
    candidate identity: the candidate token retires and the target token binds onto the same
    candidate player (one statement), so the replay finds it *present*;
  - **retire** — no target record names the path, and the target holds it as an accepted identity
    on exactly one player that carries no manual token (the target owns the person by path): the
    candidate token retires and the player stays source-owned. The candidate's creation record is
    never carried into the target;
  - **FAIL** — everything else: no accepted path (a manual-only candidate player; no name is ever
    read), several paths, a path held elsewhere or not accepted on either side, the target token
    already held elsewhere in the candidate, two tokens on one player, two target records on one
    path, or a target that neither records nor holds the path.

  A4.2 is then predicted over the candidate **as it will stand after the convergence**, so the
  benign same-path / different-token case and the source-owned candidate-only case PASS, and every
  other A4.2 refusal is unchanged. The convergence is written into the `--lineage-remap-out` file,
  inside its transaction (§7 step 2c, after `data_overrides` is reinstated). Each statement is
  guarded by the state this phase read, and the section ends in an assertion that each entry
  reached its planned state, that every manual identity has exactly one active creation record,
  and that no player carries two. Any disagreement rolls back the whole file. A re-run is a no-op.
  §7.5 plans nothing: it reads the converged candidate, and a token step 2c did not converge is
  the unchanged A4.2 FAIL.
- **`matches` / `match_coaches` (A4.3).** Every active override must name a `match_key` the
  candidate holds. There is **no** supported deferred lifecycle for one that does not: this replay
  runs before §9 re-acquires the current season, it matches by `match_key` only, and after the
  re-acquisition nothing re-applies the override (the settle's `ManualAuthorityProvider` answers
  `conflict` and proposes). So any active override keyed to a season the historical candidate
  does not hold is **FAIL**, and the promotion waits until no such override is active or the
  current-season lifecycle gains an identity-safe replay. *(`AFLDB-ISSUE-252`: with §3a the
  candidate holds the prepared current season, so a current-season override whose match §3b
  proved resolves here and PASSes. The rule itself is unchanged and stays the backstop; this
  paragraph is rewritten only after the F2 rehearsal cases pass on `code_test_db`.)*

## 7. Reinstate production-owned state into the candidate

Generate the plan (no database contact; refuses to overwrite):

```bash
# PROD: afldb-prod
npm run db:promotion:check -- --plan --database "$CAND" --old-database afldb_prod \
    --pre-cutover-dump "$PRE" --rebuilt-dump /home/arm/afldb_test_rebuilt_$STAMP.dump \
    --plan-dir ~/backups/afldb/promotion-$STAMP \
    --freeze-record "$FREEZE/promotion-freeze-record.json" \
    --freeze-dump-proof "$FREEZE/promotion-freeze-dump-proof.json"
```

**AFLDB-ISSUE-250.** Under `--environment prod` the plan requires the freeze record and the
dump proof, re-hashes `"$PRE"` and refuses if it is not the proven dump. The plan is then
**freeze-bound**: `promotion-reinstate.sh` starts with a `sha256sum --check` of `"$PRE"` (it must
print `OK`; on `FAILED` stop), `promotion-swap.sql` refuses to terminate or rename anything unless
`afldb_prod` still carries this freeze's marker with frozen access and no prepared transaction,
and `promotion-rollback.sql` refuses unless the renamed-aside database is the frozen one.

When this command is launched from Git Bash, set `MSYS_NO_PATHCONV=1` and
`MSYS2_ARG_CONV_EXCL='*'` first. The checker also refuses any dump path that arrives as a
Windows drive/`Program Files` path, so `/home/arm/example.dump` cannot silently become
`C:/Program Files/Git/home/arm/example.dump` in a Linux-host plan.

Eight files, mode 600: `promotion-truncate.sql`, `promotion-stage.sql`,
`promotion-promote-staged.sql`, `promotion-resync-identity.sql`, `promotion-audit-marker.sql`,
`promotion-reinstate.sh`, `promotion-swap.sql` and `promotion-rollback.sql`. **Read all eight.**
The `.sh` is a transcript to follow line by line, not a script to pipe into a shell; it also
names `LINEAGE_REMAP_SQL`, the `--lineage-remap-out` file §6 wrote, and one further file it
generates itself on the host (`promotion-stage-<table>.sql`, §7.2).

The generator validates the assembled truncate, stage, restore, promotion, sequence and audit
artefacts before it creates the plan directory. It refuses DELETE/CASCADE substitution, an
incomplete or misordered rebuilt-side FK lifecycle, a per-table/TOC-ordered schema restore, a
restore order that differs from the contract, any write/restore/sequence action for a
historical-only table, a plain `pg_restore` of a staged table into `public`, a staged lifecycle
that is not ordered stage → remap → promote → dependants, and any constraint bypass
(`session_replication_role`, `DISABLE TRIGGER`, `DROP CONSTRAINT`, `SET CONSTRAINTS`,
`DEFERRABLE`, `NOT VALID`, `--disable-triggers`) in the stage, promotion or transcript files.

### 7.1 Empty every non-rebuilt table

`promotion-truncate.sql` — one `TRUNCATE … RESTART IDENTITY` over every table in §1 except
`canonical_applications`, plus every `staging_aflw` table. This is what removes the test
fixtures. No cascade is needed: every table that references one of these is in the list — with
one exception the first live run found (`AFLDB-ISSUE-139` Phase 4E-2): the **rebuilt**
`promotion_candidates` holds `resolved_decision_id → promotion_decisions(id)` (migration 074), and
PostgreSQL refuses to truncate a referenced table unless every referrer is in the same statement,
a structural check made even when both tables are empty. A rebuilt referrer can neither join the
`TRUNCATE` nor be cascaded, and `promotion_decisions` cannot leave the statement either (it
references `auth_users`). So the file is one transaction that drops exactly that constraint, runs
the one `TRUNCATE`, and re-adds the constraint by its original name (`REBUILT_REFERRER_FKS` in
`promotion-inventory.ts`) — the `ADD CONSTRAINT` re-validates every rebuilt row, so a row that
still pointed at a decision refuses the whole file, the same fail-closed shape as §7.4.

`promotion_decisions` is a reset/recorded-gap table, so there is no target data restoration to
wait for: the FK is recreated immediately after the truncate inside that transaction. The
contract validator refuses this lifecycle if a future entry changes the target to `reinstate`,
because that would recreate the FK before its referenced data was restored.

### 7.2 Restore the rows, one table at a time, in FK order

One `pg_restore --data-only --single-transaction --exit-on-error --table=<t>` per reinstated
table from the **pre-cutover dump**, in the generated order, then the eight `staging_aflw` tables
one per line with `--schema=staging_aflw --table=<t>` in the contract's FK order (`seasons` first).
A single `--schema=staging_aflw` line was the original shape and failed on the first live run
(`AFLDB-ISSUE-139` Phase 4E-2): `pg_restore --data-only` restores in TOC (alphabetical) order, so
`fixtures` arrived before `seasons` and the single transaction rolled back.
A failure names the table and leaves earlier tables committed and that table empty.

**Staged tables (`AFLDB-ISSUE-151`).** A reinstated table whose **NOT NULL** reference into
rebuilt data is lineage-bound with a stable identity — first `external_grid_sources`,
`ingest_source_id` → `sources` through `sources.key`; since then also `brownlow_vote_entry_state`
(`AFLDB-ISSUE-155`) and `afl_api_identity_adjudications` (`AFLDB-ISSUE-235`) — is never restored
straight into `public`.
The first production promotion (stamp `20260907-234124`) proved why: the dumped row carried
`ingest_source_id = 57` (old `sources` 57 = `gridley`), the candidate's gridley row is `sources`
7 and its id 57 does not exist, so a plain restore meets the immediate FK before any `UPDATE`
can run, and the evidenced remap of §7.4c came too late. The transcript therefore splits step 2
around such tables:

1. **2 — direct restores.** Every reinstated table that is neither staged nor an FK descendant of
   a staged table, in contract order, as above.
2. **2b — stage.** `promotion-stage.sql` creates `promotion_staging` and one bare copy per staged
   table (`CREATE TABLE promotion_staging.<t> (LIKE public.<t>)` — columns only: no identity, no
   key, no FK), plus the **stage-completion evidence** (`AFLDB-ISSUE-247`, below): the table
   `promotion_staging.promotion_stage_completion`, the trigger function
   `promotion_staging.record_stage_completion()`, and one statement-level `AFTER INSERT` trigger
   on each staging copy. Then, per staged table, `pg_restore --data-only --table=<t> -f -` writes
   the dump's restore script through a `sed` that redirects its one `COPY public.<t> (` header to
   `promotion_staging.<t>`, into `promotion-stage-<t>.sql`; a `grep` proves the redirect
   applied; `psql --single-transaction -f` loads it. The rows land with their **own ids and the
   old reference integers**, and nothing checks them yet; the `COPY` fires that copy's trigger,
   which records the table and its row count in the same transaction. Read the small file
   before loading it, and never skip, split or hand-edit a load line.
3. **2c — remap.** `psql -f "$LINEAGE_REMAP_SQL"` — the §6 `--lineage-remap-out` file, once. At
   this moment every directly restored lineage-bound table is in `public` and every staged table
   is in `promotion_staging`, which is where its guarded `UPDATE … WHERE id = <row> AND <col> =
   <old>` lands. On a shared lineage the file holds no `UPDATE` and the step is a no-op; it is
   still run, so it is never silently skipped.
4. **2d — promote.** `promotion-promote-staged.sql`, one transaction: for each staged table it
   refuses — before any `INSERT` — a copy with no stage-completion evidence, a copy whose row
   count differs from what that evidence recorded, an empty copy the contract does not permit to
   be empty, or a row whose reference still points at an id the candidate does not have, then
   `INSERT INTO public.<t> OVERRIDING SYSTEM VALUE SELECT * FROM promotion_staging.<t> ORDER BY
   id` (ids preserved; the FK checks every row as it is inserted) and drops the staging table
   (its trigger goes with it). Last, it drops `promotion_stage_completion`,
   `record_stage_completion()` and the schema, without `CASCADE`: anything left behind refuses
   the file.
5. **2e — dependants.** Tables whose `restoreAfter` chain reaches a staged table
   (`external_grids`, `external_grid_axes`), plain restores as in step 2, now that the rows they
   reference exist in `public`.

No constraint is dropped, deferred, disabled or validated later, no `sources` row is inserted,
and the id of every staged row is the dumped id. The staging schema exists only between 2b and
2d; if it is still there, an earlier attempt did not finish — inspect it, never reuse it.

**Stage-completion evidence, and legitimately empty staged tables (`AFLDB-ISSUE-247`).** A
data-only restore of an empty table leaves no row behind, so emptiness alone can never tell
"restored zero rows" from "2b never ran". Until `AFLDB-ISSUE-247` the staged path therefore
presumed rows: 2d refused an empty `promotion_staging.<t>` and `--phase pre-cutover` refused an
empty staged table in the live database. That conflated two different states, and it refused a
real one: ISSUE-237 L4 A5 on `afldb_dev` (2026-09-25) was REFUSED by `Staged tables hold rows in
the replaced database` with `brownlow_vote_entry_state` 3, `external_grid_sources` 1 and
`afl_api_identity_adjudications` **0 — EMPTY**, while the AFL API census passed at the same moment
(669 importer rows, 0 human-resolved rows, 0 ledger rows, 0 net-linked ledger entries). An empty
human-adjudication ledger is a valid, evidenced state, and a row is never manufactured to satisfy
the gate.

The plan now proves the restore ran independently of the rows it brought. Each staging copy's
statement-level `AFTER INSERT` trigger (created by `promotion-stage.sql`) fires when the table's
`COPY` executes — **zero rows copied included** — and writes one row, `(staged_table,
restored_rows)`, into `promotion_staging.promotion_stage_completion`, inside the load's own
`--single-transaction`. So: a skipped load, a failed or rolled-back load, or a script with no
`COPY` for the table (an empty `pg_restore` stream) leaves **no** evidence row; the primary key
refuses a second load of the same table; the `CHECK` admits only the staged tables' names; and
the recorder takes the name from its trigger's own table (`TG_TABLE_NAME`), never from a literal.
Nothing else in the plan, the remap or the promotion may write that table or drop a trigger; the
plan validator refuses it (`stageCompletionProblems`, `lineageRemapProblems`).

2d then decides each staged table on its own evidence:

| Evidence row | Staged rows | Contract | 2d |
|---|---|---|---|
| absent | any | any | **REFUSE** — the restore did not run or did not commit |
| present, `restored_rows = n` | ≠ n | any | **REFUSE** — the copy changed outside the evidenced restore |
| present | 0 | requires rows (default) | **REFUSE** — the `AFLDB-ISSUE-151` message, word for word |
| present | 0 | `stagedMayBeEmpty` declared | **promote** zero rows, with a `NOTICE` naming the deciding issue |
| present | n > 0 | any | promote as before (remap still checked row by row) |

`stagedMayBeEmpty` is a contract declaration on the table (deciding issue + written reason),
never a table-name special case, and the contract refuses it on a table that is not staged.
Today only `afl_api_identity_adjudications` declares it (`AFLDB-ISSUE-247`: the ledger records only
human adjudications). `external_grid_sources` (seeded by migration 080) and
`brownlow_vote_entry_state` still **require rows**, at `--phase pre-cutover` and at 2d, exactly as
before. `--phase pre-cutover` reports a permitted empty table as `EMPTY, permitted by contract`
and still refuses a staged table that is **absent**. The candidate count comparison is unchanged:
all three staged tables compare `equal`, so a permitted empty table must also read 0 in the
candidate.

**Interrupted staged reinstatement.** If anything stops between 2b and 2d — a refused
`COPY`, a refused promotion, a lost session — `promotion_staging` remains, and everything
fails closed around it: the checker refuses at every phase (`No leftover promotion_staging
schema`), `promotion-stage.sql`'s `CREATE SCHEMA` refuses while it exists, and no generated
file drops it (the plan validator refuses `IF NOT EXISTS`, `IF EXISTS` and any `DROP SCHEMA`
outside 2d). Before any cleanup or retry:

1. Inspect it and write the findings into the promotion record: which step stopped and why
   (the psql error is the evidence), what `promotion_staging.<t>` holds (`SELECT count(*)`,
   then the rows), which loads committed (`SELECT * FROM
   promotion_staging.promotion_stage_completion` — one row per staged table whose `COPY`
   committed, `AFLDB-ISSUE-247`), whether the 2c `UPDATE` was applied (the reference column
   shows the candidate's id, not the replaced database's), and whether `public.<t>` already
   holds the rows (2d ran to its `INSERT` and failed on the FK — the transaction rolled back,
   so it should not; prove it).
2. Only after the inspection is recorded, drop the schema by hand — an operator statement,
   never a generated one; it now also holds `promotion_stage_completion` and
   `record_stage_completion()` — then regenerate the plan (the generator refuses to overwrite:
   move the old files aside) and start again at its step 1. Never load rows into a leftover
   copy, never write or reuse its completion evidence, never run 2c or 2d against one, and
   never pass a `--phase` check that names it.

### 7.3 Identity sequences, audit marker, privileges

`promotion-resync-identity.sql` advances every identity sequence of the reinstated tables
past the reinstated maximum (a data-only table restore does not carry `SEQUENCE SET`).
`promotion-audit-marker.sql` inserts the `database.promoted` row with the candidate, the
replaced database, both dump names and the reinstated/reset/regenerated/gap lists. Then
**`tools/maintenance/privileges.sql` on the candidate** — mandatory after any restore
(`docs/backup-restore.md` §6); the acceptance gate checks it was run.

### 7.4 The dangling-reference exception (only if §6 said `WARN`)

A reinstated table with a nullable FK into rebuilt data cannot be restored while a row
points at a vanished target. The checker prints the exact three statements for that table
and constraint: drop the FK, run that table's `pg_restore` line, `UPDATE … SET <col> = NULL`
for rows whose target is absent, re-add the FK with its original name. Record the affected
row count in the promotion record. No other table gets this treatment; `player_link_match_candidates`
is regenerated instead (§8) and `promotion_decisions` is a recorded gap (§1).

### 7.4b The captured grid corpus's NOT NULL references (`AFLDB-ISSUE-141`)

Two of the migration-080 references are **NOT NULL** into import-writable (rebuilt) tables, so
neither can take the §7.4 nullable path. The checker prints the contract's decision beside the
finding; both must be settled **before the rows meet their foreign keys**, and what was done
recorded in the promotion record.

* `external_grid_sources.ingest_source_id` → `sources`. `sources` is import-writable, so the
  candidate's id for key `gridley` need not equal the dumped one. The contract declares
  `sources.key` as the stable identity: `--phase restored --lineage-remap-out <file>` proves old
  id → key → candidate id and emits a guarded `UPDATE`. Because the column is NOT NULL against an
  immediate FK, that `UPDATE` cannot follow a plain restore — the restore itself would refuse
  the old integer (`AFLDB-ISSUE-151`). The plan therefore **stages** the table (§7.2): the
  `UPDATE` targets `promotion_staging.external_grid_sources` and runs at step 2c, and the rows
  are promoted into `public` under the FK at 2d with their ids preserved. Migration 080 seeds
  that source, so **never insert a `sources` row** and never assume either run's numeric id is
  stable.
* `external_grids.import_batch_id` → `import_batches`. The rebuilt candidate holds the
  *rebuild's* batches, not the batch that captured the corpus, so this reference dangles on any
  real promotion. Two supportable answers, and the choice is the operator's:
  1. reinstate the referenced `import_batches` row(s) from the pre-cutover dump **before** this
     table — the ids must not collide with the candidate's own and the identity sequence must
     be re-synced; or
  2. open **one** batch in the candidate for the reinstatement and set `import_batch_id` to it.
     This rewrites the corpus's ingest provenance, so it must be stated in the promotion record
     and in the `database.promoted` marker's recorded gaps.

  **Never drop the rows to make the FK pass.** The captured payload is the evidence, the
  rescued legacy archive cannot be re-fetched, and there is no rebuild stage that would
  recreate it.

### 7.4c Id-keyed human/admin rows across a lineage change (`AFLDB-ISSUE-142`)

§7.4 and §7.4b both ask whether a referenced id still **exists**. Existence is not identity.
When the candidate does not share the replaced database's id lineage, almost every id exists
and denotes a **different row** — so "0 missing" is precisely the answer a silent
misattribution produces.

This is not hypothetical. Measured read-only on `afldb_dev` on 2026-09-06: its 94
`player_link_resolutions` rows reference 36 distinct `player_id`s; 34 of them exist in the
rebuilt lineage and **all 34 name a different person** (151 Craig Bradley vs Alan McGowan; 318
Gary O'Donnell vs Alex Georgiou; 380 Doug Hawkins vs Alf Copsey). `data_edits.row_id` and
`player_link_resolutions.target_id` are in the same old id space. A production promotion has
never met this, because its candidate is a rebuild of the same lineage.

**The gate.** `--phase restored` now proves the lineage from evidence before anything is
reinstated:

1. it reads the **stable identity** of sampled ids on both databases — for a player, the AFL
   Tables profile url (`external_identities`, source `afltables`, `match_method`
   `afltables_profile_url`, status unique/resolved: the identity every `AFLDB-ISSUE-118` loader
   already resolves people through); for a match, `matches.match_key` (NOT NULL UNIQUE since
   migration 003); for a coach, `coaches.afltables_coach_path` (NOT NULL UNIQUE since
   migration 087 — the AFL Tables coach page path, or `manual:<token>` for an admin-created
   coach, `AFLDB-ISSUE-159`). **A display name is never used, in either direction** — two
   footballers share a name often enough that a name match would silently retarget a human
   decision, and `coaches.name_key` is a name, which is why it is not the coach identity;
2. identities equal on every comparable sample → one lineage → id-keyed reinstatement is sound
   and the gate PASSES, generating nothing. **Nothing comparable also counts as a change**, so
   a missing identity layer can never read as "safe";
3. otherwise every lineage-bound column declared in the contract is resolved per row, old id →
   identity → new id. An id is mapped **only** when exactly one identity is read for it in the
   replaced database and exactly one candidate row carries that same identity string. Every
   other shape — no identity, two identities, an identity absent from the candidate, an
   identity resolving to two rows — is unresolved, and **unresolved REFUSES**.

`--lineage-remap-out <file>` writes the result as SQL: one `UPDATE` per row, guarded by the
value it was proved against (so re-running it is a no-op), each preceded by the evidence
comment `old id -> identity -> new id`; `-- UNRESOLVED` lines naming the reason for everything
that could not be evidenced; `-- MERGE` lines where two old rows fold onto one candidate row
(an `AFLDB-ISSUE-136` identity merge); and a trailing verification query that must return zero
rows. Run it on the candidate at the transcript's **remap step 2c** (§7.2): after every direct
restore, before the staged tables are promoted, and **before** `--phase candidate`. A staged
column's `UPDATE` targets its `promotion_staging` copy (`AFLDB-ISSUE-151`); every other column's
targets `public`. It touches one column per statement and never inserts, deletes or truncates:
the ledgers stay append-only and every audit field is untouched.

**Where no remap is possible.** `player_link_resolutions.target_id` points into seven
import-writable honours tables whose ids the rebuild assigns, and the repository carries **no
external key for one of their rows**, so the contract declares its identity as `none` and the
gate refuses. Remapping `player_id` alone is *not* an answer: it produces a row that looks
resolved, names the right person and points at the wrong honours row. Two answers are
supportable, and the choice must be recorded in the promotion record and the
`database.promoted` marker:

1. reinstate it as a **historical audit ledger of the replaced database**, stating in the
   record that its links are not live; or
2. **do not reinstate it into the candidate at all** and keep it as a recorded gap — the
   `promotion_decisions` treatment, on the same reasoning: a decision cannot outlive the row it
   is about. The rows survive in the pre-cutover dump and in the kept pre-rebuild database
   either way.

**Never** drop the rows to make the gate pass, and never leave a lineage-bound column on its
old integer. One further case is normal rather than exceptional: a `data_edits` row about a
**current-season match** cannot resolve at candidate time, because the rebuild carries seasons
only to the accepted baseline and the season is re-acquired *after* the swap (§9). Where the
table is reinstated, apply that part of the remap after the post-promotion settle and say so
in the record; where it is withheld under §7.4d, that row is part of the same recorded gap and
there is nothing pending.

### 7.4d The historical-only / recorded-gap disposition (`AFLDB-ISSUE-143`)

§7.4c names two supportable answers and, until `AFLDB-ISSUE-143`, the checker and the plan
could execute **neither** — so a promotion that met a real lineage change could not pass
`--phase restored` at all, whichever answer the operator chose. Answer (2) is now executable,
and it is a **contract declaration, not a flag**.

`tools/db/promotion-inventory.ts` gives the table a `historicalOnly` entry naming the
environments it applies to, **every** lineage-bound column of that table, the deciding issue,
a one-line summary and the full reason. One declaration then drives four things at once, so
the gate, the plan and the comparison cannot disagree:

1. **the plan** omits the table's `pg_restore` line and prints an `INTENTIONALLY NOT
   REINSTATED` block naming the table, the withheld columns and the reason, before the restore
   lines it is missing from;
2. **the candidate is still truncated**, so it holds none of the rebuilt copy either, and
   `--phase candidate --compare` expects **0** rows rather than the snapshot's count;
3. **`--phase restored`** reports the column as `hist` instead of `FAIL`, prints the count, the
   per-id reasons and the decision, and generates **no** statement for it in
   `--lineage-remap-out`;
4. **the `database.promoted` marker** carries a `historical_only` array and one recorded-gap
   sentence per table, so the promoted database records what it was not given.

Everything the declaration does not name still refuses, exactly as before: another table,
another column of the *same* table, or the same table under an environment the declaration
does not list. There is no command-line override, no verdict-level relaxation and no way to
express this outside the tracked contract; `assertContractCoherent()` runs before the first
query and refuses a declaration that is partial (it must name every lineage-bound column of
its table), sits on a table that is not reinstated, names an unknown environment, has an empty
reason — or that the generated plan would still reinstate.

**What is *not* implemented, deliberately.** §7.4c answer (1) — reinstate the table as a
historical, not-live ledger — has **no** executable path and still refuses. It would mean
writing ids that denote different rows into the promoted database and trusting a note to say
so; the operator decisions this mechanism serves (`AFLDB-ISSUE-139` D1/D2) both chose answer
(2). If answer (1) is ever wanted it is a new decision, not a flag on this one.

**Nothing is deleted, ever.** The withheld rows are in the mandatory pre-cutover dump (§4) and
in the retained `<live>_pre_rebuild_<stamp>` database (§8), both of which are kept until the
promotion record is closed. Record in the promotion record which tables were withheld and why;
the acceptance checklist has a line for it.

**Declared today** (`--environment dev` only; production declares nothing and its behaviour is
byte-identical to before this issue):

| Table | Columns | Decision |
|---|---|---|
| `player_link_resolutions` | `player_id`, `target_id` | `AFLDB-ISSUE-139` D1. `target_id`'s seven honours tables carry no external key, so not one row can be evidenced; remapping `player_id` alone is explicitly not an answer (§7.4c). |
| `data_edits` | `row_id` | `AFLDB-ISSUE-139` D2. Every lineage-bound row is in the bootstrap id space: its `players` ids carry no external identity at all, and two of its matches were created and then deleted on `afldb_dev` itself. `AFLDB-ISSUE-160` D-3 adds a `draft_picks` target on the same column; the disposition is unchanged, because it withholds the column, not one kind. |

One consequence to state in the DEV promotion record: `player_link_match_candidates` is
regenerated from rebuilt players **plus reinstated resolutions** (§8), so with none reinstated
the admin link queue re-surfaces the previously-decided suggestions for a fresh decision
against the new lineage. That is the honest outcome of a lineage change, not a defect.

### 7.4e Corrected-identity REPLAY (`AFLDB-ISSUE-238` §8.3; only when §6 wrote `correctedReplays`)

Skip this step when the §6 file's `correctedReplays` is empty: §7.5 then requires zero `resolved`
rows exactly as before. Otherwise, after §7.3 privileges and every §7.4* step, and before §7.5, run
the candidate REPLAY as the candidate **owner**. It is an operator step, not part of the generated
plan; if it is skipped, §7.5's CRV refuses (the resolved set must equal `C_promotion`).

```bash
# Under PROD this needs the freeze record and every permanent check (the S6-D3 gate is retired, below).
CANDIDATE_DSN="$CANDIDATE_DSN" npx tsx tools/migration/correct_afl_api_identity.ts --replay-promotion \
    --supersede-in ~/backups/afldb/promotion-afl-api-supersede-$STAMP.json \
    --environment <dev|prod> --expect-database "$CAND" --expect-role afldb_owner [--dry-run]
```

- **DSN and role contract (§8.8).** It reads `CANDIDATE_DSN` and nothing else (never
  `AFLDB_IMPORT_DATABASE_URL`, never the repository `.env`); `current_database()` must equal
  `--expect-database` and the file's `candidateDatabase`; `current_user` must be `afldb_owner`; it
  refuses the environment's live database, the file's `targetDatabase`, any `pre_rebuild` name, and
  a file whose environment differs from `--environment`.
- **One transaction for the whole `C_promotion` set.** It takes the correction locks, reads the
  reinstated ledger (its net `CORRECTED` set must equal `C_promotion` and its count/digest the file's
  `targetLedger*`), re-classifies each provider and re-plans it under ADJUDICATION authority with
  row locks (BG1–BG3 on the reinstated state included). The class, `plannerVersion` and closure
  fingerprint must equal the file's prediction. It opens a replay batch R (`mode: 'replay'`,
  `context: 'promotion'`, `predictedClosureFingerprint`) **only** when the closure has a MOVE or
  DELETE, writes CD_I's identity in the D15 `resolved` shape, applies the shared ORIGINAL
  mutation/recompute mechanics, then runs CORRECTION SATISFACTION (Q2) for every provider.
- **Write allow-list.** `canonical_applications` INSERT; batch R INSERT/UPDATE; CD_I's
  `external_identities` row; the planned closure rows and CD_I's typed projections; the recompute.
  It **never** writes `afl_api_identity_adjudications`: the ledger count and digest are re-checked
  unchanged, and no second `corrected` row may exist.
- **Post-state.** The importer count/digest, resolved-row count and whole identity digest must equal
  the file's predicted post-replay values, or the transaction rolls back.
- **Idempotent.** A repeated run finds every provider already replayed (resolved at P′c and Q2
  satisfied), opens no batch and writes nothing. A partially replayed state refuses.

### 7.5 Accept the candidate

```bash
npm run db:promotion:check -- --phase candidate --database "$CAND" \
    --compare ~/backups/afldb/promotion-$STAMP.json \
    --afl-api-supersede-in ~/backups/afldb/promotion-afl-api-supersede-$STAMP.json \
    --freeze-record "$FREEZE/promotion-freeze-record.json" \
    --expect-super-admin <the real production super admin's email>
```

This is the **last gate before the swap** (`AFLDB-ISSUE-250`): with `--freeze-record` it also opens
the live `afldb_prod` and requires it still frozen, quiescent and identical to F0.

Every gate must PASS: no fixture identity in any email-bearing table; the named super admin
present, enabled, with password and TOTP; reinstated counts equal to the snapshot
(`auth_audit_log` ≥ snapshot, `auth_sessions`/`beta_login_tokens`/`promotion_decisions` = 0);
migration parity; grants reconciled. **Nothing has touched `afldb_prod` yet.** A refusal here
costs a `dropdb "$CAND"` and nothing else.

**AFLDB-ISSUE-237.** `--afl-api-supersede-in` is **required** here: it is the file §6 wrote. The
candidate now legitimately holds the target's reinstated human ledger, so the `afl_api` gate
verifies that state instead of refusing it:

- the reinstated ledger's row count and digest equal the file's `targetLedger*` — nothing dropped,
  added, downgraded or altered by the reinstatement;
- zero `resolved` rows (the D15 replay has not run), no D5 anomaly, every importer row resolving to
  exactly one stable identity, one row per player, and no rebuild marker;
- the candidate importer state still equals the file's `candidateImporter*`, and the file names
  this candidate, this environment and this environment's live database;
- G2, re-evaluated on the candidate over the reinstated ledger, refuses nothing and reproduces the
  file's `expectedSupersedes` exactly.

**AFLDB-ISSUE-238 CRV (corrected replay verification; identical to the above when
`correctedReplays` is empty).** With a non-empty `C_promotion`, "zero `resolved` rows" becomes
"`resolved` rows equal `C_promotion` exactly", and "importer state equals `candidateImporter*`"
becomes "importer state equals the **predicted post-replay** `predictedPostReplayImporter*`". In
addition: the whole `afl_api` identity digest equals `predictedPostReplayIdentitySha256`; the
reinstated net-`CORRECTED` providers, the `resolved` providers and `C_promotion` are the same set;
each is `resolved` at P′c under `afl_api_admin_adjudication`; each has at most one replay batch,
exactly one (completed, `mode: 'replay'`, `context: 'promotion'`, the predicted fingerprint,
`plannerVersion` and move/delete counts) when its predicted closure is non-empty and none otherwise;
and CORRECTION SATISFACTION (Q2) passes for every one.

**Stage-aware pre-swap identity contract (pending D15; `AFLDB-ISSUE-238` §9.4).** Q2's SAT-1 is the
whole-table invariant, so in the REPLAY (§7.4e) and in CRV it is evaluated under one shared contract:
`C_promotion` is fully satisfied, and **exactly** the providers the bound artefact's `pendingD15Providers`
declares may still lack a `resolved` row. Each declared provider must be bound to its net `linked` ledger row
and stable identity, must not be in `C_promotion`, must be listed once, must hold no `resolved` row yet, and
its `ledger_without_row` must be observed. Every `row_without_ledger`, every undeclared `ledger_without_row`
and every other SAT-1 problem still refuses. The candidate's declared set must also equal the set re-derived
from the reinstated ledger (`pending_d15_not_reproduced`). The resolved-set equality above is unchanged. The
exemption exists only in these two pre-swap stages.

### 7.6 Planner statistics (`AFLDB-ISSUE-436`) — OWNER CHOICE, NOT YET MADE

`pg_restore` loads no planner statistics; autovacuum collects them. Until the owner chooses, **option A applies and this section adds no step**.

| Option | Step before the swap |
|---|---|
| **A (recommended)** | None, but autovacuum must be on: the owner reads it once before the first promotion (command A below) |
| B | The read-only look below; run C only if it lists a table or prints `off` |
| C | Always: `ANALYZE` on the candidate |

Why A: on isolated restores autovacuum had finished 10 to 48 s after the restore, and an `ANALYZE` was not measurably better than that
([record](v2/evidence/cycle-20261226/436/README.md)). Production's hardware and its autovacuum settings were not measured. `VACUUM` is not an option here: it gave nothing
over `ANALYZE`, because the restore builds the indexes after the data.

```bash
# PROD: afldb-prod. A, read-only, run by the owner: must print "on"; if it prints "off", use C
sudo -u postgres psql -X -At -c 'SHOW autovacuum'
# B, read-only: "on", then no row = nothing to do
sudo -u postgres psql -X -d "$CAND" -v ON_ERROR_STOP=1 -At -c 'SHOW autovacuum' -c "
  SELECT t.schemaname || '.' || t.relname, t.n_live_tup FROM pg_stat_user_tables t
   WHERE t.n_live_tup > 50 AND NOT EXISTS (SELECT 1 FROM pg_statistic s WHERE s.starelid = t.relid)"
# C (seconds; changes statistics only). The import role cannot do this: it owns no table (AFLDB-ISSUE-440)
sudo -u postgres psql -X -d "$CAND" -v ON_ERROR_STOP=1 -c ANALYZE
```

## 8. Swap, post-promotion state, health, admin login

```bash
# PROD: afldb-prod
hostname
# The services have been stopped since §4.0; confirm nothing restarted them.
systemctl is-active afldb afldb-settle-afltables.service            # both must print inactive
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -f - < ~/backups/afldb/promotion-$STAMP/promotion-swap.sql
npm run db:promotion:check -- --phase production --database afldb_prod \
    --compare ~/backups/afldb/promotion-$STAMP.json \
    --freeze-record "$FREEZE/promotion-freeze-record.json" \
    --old-database afldb_prod_pre_rebuild_$STAMP \
    --expect-super-admin <the real production super admin's email>
sudo systemctl start afldb                                            # only after the PASS above
```

**AFLDB-ISSUE-250 — acceptance BEFORE the application starts.** `--phase production` now runs
before `systemctl start afldb`, and it needs no running application. With `--freeze-record` it
opens `afldb_prod_pre_rebuild_$STAMP` — the database the swap renamed aside, found by its OID —
and requires it to still be frozen and to hold **exactly F0**. That closes the last gap: any write
that reached the old target after the freeze, including one between `--phase candidate` and the
swap, changes the digest, and the promotion is **not accepted**. It also requires the live
`afldb_prod` to be the candidate (a different OID), with no freeze marker and open to the
application. On a refusal nothing has written to the promoted database yet: run §10's rollback
and release, and no write is lost. On a PASS, `systemctl start afldb` is the freeze release —
writes resume, on the new database. The renamed-aside database stays frozen until cleanup drops
it. The settle timers stay stopped until §9.

The kept database is named `afldb_prod_pre_rebuild_<stamp>` on purpose: `tools/db/rebuild-test.ts`
refuses to touch any `pre_rebuild` name, and the checker accepts it as `--old-database`. **Quote every
stamped name inside SQL**: the stamp's hyphen makes `afldb_prod_pre_rebuild_$STAMP` an invalid bare identifier, so an
unquoted `RENAME TO` refuses at parse time (met on the first DEV swap, `AFLDB-ISSUE-139` Phase 4E-3 — it failed safely
before any rename; the quoted form succeeded).

The plan now makes that rule executable rather than dependent on memory: `promotion-swap.sql`
and its exact `promotion-rollback.sql` reverse quote every database identifier through one
generator, with the hyphenated `afldb_*_pre_rebuild_20260906-112500` shape pinned by tests.

**Post-promotion state, in this order:**

1. **Replay human overrides.** The rebuild ran on `afldb_test`, which had no
   `data_overrides`; the reinstated rows are authority that has not yet been applied to the
   promoted canonical rows. Replay them with the importer's own function, as the import role.

   Replay **every** entity type the `data_overrides.entity_type` CHECK admits, in this
   order. The order is **binding**, not cosmetic, and for one reason in two places: a
   record that names its subject by IDENTITY cannot resolve until that identity exists.
   `players` before `draft_picks`, because a manual selection names its player by an AFL
   Tables path or a `manual_admin_edit` token; `coaches` before `match_coaches`, because
   an assignment resolves its coach by path; `players` before `season_list_members`, because
   a playing-list membership names its player by that same identity; `players` before
   `club_leadership`, because a leadership appointment names its player by it too. `matches` is
   independent and may go anywhere, and so is `fixtures`: a fixture names its clubs and its venue by
   **slug** — tracked reference data loaded long before any replay — and names no player, no
   match and no selection, so it depends on no other branch. `club_leadership` depends on
   `players` and on nothing else — in particular **not** on `season_list_members`, so the two
   have no ordering cycle. `player_match_stats` (AFLDB-ISSUE-257, a durable Match Sheet
   decision keyed `<match_key>|<player identity>`) goes **after both** `players` and `matches`:
   it resolves its player by identity and its match and club by key, and it replays before
   `rebuild_derived.py` (run later in this section), which recomputes from the rows it writes. The checker
   predicts that refusal before the swap as gate **A4.4** (`--phase restored` and
   `--phase candidate`). The replay refuses, naming every unresolvable key, before it writes
   anything:

   ```bash
   cd ~/projects/afldb && ./.venv/bin/python - <<'PY'
   import sys; sys.path.insert(0, 'tools/migration')
   from common import load_env, connect_pg, replay_admin_overrides
   load_env()
   with connect_pg() as pg:
       for table in ('players', 'matches', 'player_match_stats', 'draft_picks', 'season_list_members',
                     'club_leadership', 'coaches', 'match_coaches',
                     'after_siren_kicks', 'fixtures'):
           replay_admin_overrides(pg, table)
       pg.commit()
   PY
   ```

   **No administrator edits until this loop has committed** (AFLDB-ISSUE-442). The application is running again by now and
   the replay takes no row locks, so a correction saved while the loop runs can be replaced on its row by the older
   recorded value. Tell the administrators before the swap, and run the loop straight after the service starts. If
   somebody did save one, run the loop again: the correction itself is recorded in `data_overrides`, and the second run
   puts it back.

   `coaches` and `match_coaches` are `AFLDB-ISSUE-159` (migration 095); `players` and
   `draft_picks` gained the same shape in `AFLDB-ISSUE-160`; `season_list_members` is
   `AFLDB-ISSUE-161` (migration 096) and is the only branch that also acts on INACTIVE
   overrides — an inactive membership override is a **tombstone**, the decision that a
   player is deliberately not on a list, so the replay deletes any row it finds for that
   key before it re-creates the active ones. `fixtures` is `AFLDB-ISSUE-162` (migration
   097): every fixture override is ACTIVE and carries a whole row, because the lifecycle
   lives in the payload's `status` and a **cancelled** or **void** fixture must be
   re-created rather than suppressed — a fixture is never deleted precisely so its
   `data_edits` rows stay resolvable, and dropping the void rows here would break that. An
   unresolvable **club** slug stops the replay; an unresolvable **venue** slug degrades to
   the stored venue name and is reported, because venue is enrichment and a promotion must
   not be stopped by a venue rename. `club_leadership` is `AFLDB-ISSUE-163` (migration 098)
   and has the same whole-row, always-active shape: an **ended** or **void** appointment must
   be re-created rather than suppressed, for the same reason — an appointment is never deleted
   so its `data_edits` rows stay resolvable, and dropping the void rows here would break that.
   It deliberately does **not** re-check season-list membership: holding the list place is a
   precondition of *making* an appointment, not a property of a recorded one, so a list
   corrected after the fact must never erase valid leadership history. An unresolvable club
   slug, an identity that resolves to zero or to more than one player, an invalid role or
   status, an impossible interval or an active row carrying an end date all stop the replay.

   **The two special-record families need TWO adapters, and both must run**
   (`AFLDB-ISSUE-167`, migration 102, decision D-3). `after_siren_kicks` is in the Python loop
   above. `player_achievements` (the first-kick-goal records) is **not**, and cannot be: its
   importer is `tools/records/import-first-kick-goal.ts`, so its adapter is TypeScript.
   `data_overrides` is still the **sole** durable authority — two adapters over one authority
   is not two authorities, and `tests/special-records-replay-parity.test.ts` drives both from
   one language-neutral corpus so the semantics cannot drift. Run it as the import role, in the
   same window as the loop above:

   ```bash
   cd ~/projects/afldb && cat > replay-first-kick-goal.ts <<'TS'
   import postgres from 'postgres';

   import { replaySpecialRecordOverrides } from './tools/records/special-records-replay';

   const dsn = process.env.AFLDB_IMPORT_DATABASE_URL;
   if (!dsn) throw new Error('AFLDB_IMPORT_DATABASE_URL is not set.');
   const sql = postgres(dsn, { max: 1, onnotice: () => {} });
   sql.begin((tx) => replaySpecialRecordOverrides(tx, 'player_achievements'))
     .then(async (counts) => { console.log(counts); await sql.end(); })
     .catch(async (error) => { console.error(error); await sql.end(); process.exit(1); });
   TS
   npx tsx replay-first-kick-goal.ts && rm replay-first-kick-goal.ts
   ```

   Write it to a **file**: `npx tsx -e` evaluates as CommonJS, where the adapter's named
   exports arrive under `.default` and a copied one-liner silently reads `undefined`.

   **AFLDB-ISSUE-235/237 (OD-2, OD-3, D9, D15): replay the `afl_api` human identity ledger,
   the same window, the same TypeScript-adapter shape.** `afl_api_identity_adjudications` is
   reinstated in every environment (no `historicalOnly` entry) and is durable identity
   authority: the human `resolved` `external_identities` row a Super Admin wrote through
   `/admin/player-links/afl-api` does not survive a rebuild on its own (`external_identities`
   is import-writable and rebuilt), so this replay is what re-creates it. Depends on the
   `players` replay above having already run (`manual_admin_edit` identities must exist),
   and nothing else — it is independent of `matches`/`draft_picks`/`coaches`/the two
   special-record branches, so it may run anywhere after `players`, in this same window.
   **`expectedSupersedes` is `E_promotion`, §6's G2 AGREE list, read from the bound
   `--afl-api-supersede-out` file** — the replay never derives its own supersede set, and it never
   trusts the file blindly. `replayAflApiAdjudicationsFromSupersedeFile` refuses, before any write,
   a file that is malformed, foreign (another environment or target), of the unbound v1 format,
   tampered, or stale/candidate-mismatched (the promoted database's importer state or reinstated
   ledger no longer hashes to what G2 evaluated). **v3 (`AFLDB-ISSUE-238` Slice 6):** v1/v2 files
   are refused as stale; the promoted importer state is bound to the file's **predicted
   post-replay** importer count/digest and the whole `afl_api` identity state to
   `predictedPostReplayIdentitySha256` (both equal the pre-replay values when `correctedReplays` is
   empty, so the ISSUE-237 behaviour is unchanged); every `C_promotion` provider must return
   ALREADY_SATISFIED and the ALREADY_SATISFIED corrected set must equal `C_promotion` exactly
   (missing or extra refuses before any write); a corrected provider never causes a ledger or
   identity write; `C_promotion ∩ E_promotion = ∅`. **v4:** D15 must materialise **exactly** the file's
   `pendingD15Providers` (every planned insert/supersede declared with that action; every declared provider
   planned or already materialised identically; nothing else), checked before any write; the full
   whole-table invariant (E3) then applies with no exemption. The operator states the environment and the
   target; the connection must actually be on that target:

   ```bash
   cd ~/projects/afldb && cat > replay-afl-api-adjudications.ts <<'TS'
   import { readFileSync } from 'node:fs';
   import postgres from 'postgres';

   import { replayAflApiAdjudicationsFromSupersedeFile } from './tools/migration/replay_afl_api_adjudications';

   const dsn = process.env.AFLDB_IMPORT_DATABASE_URL;
   if (!dsn) throw new Error('AFLDB_IMPORT_DATABASE_URL is not set.');
   const [supersedeFile, environment, targetDatabase] = process.argv.slice(2);
   if (!supersedeFile || (environment !== 'prod' && environment !== 'dev') || !targetDatabase) {
     throw new Error('usage: replay-afl-api-adjudications.ts <supersede-out.json> <prod|dev> <target database>');
   }
   const fileText = readFileSync(supersedeFile, 'utf8');
   const sql = postgres(dsn, { max: 1, onnotice: () => {} });
   sql.begin((tx) => replayAflApiAdjudicationsFromSupersedeFile(tx, fileText, { environment, targetDatabase }))
     .then(async (counts) => { console.log(counts); await sql.end(); })
     .catch(async (error) => { console.error(error); await sql.end(); process.exit(1); });
   TS
   npx tsx replay-afl-api-adjudications.ts ~/backups/afldb/promotion-afl-api-supersede-$STAMP.json prod afldb_prod \
     && rm replay-afl-api-adjudications.ts
   ```

   Every net-`linked` ledger entry re-creates exactly one `resolved`/
   `afl_api_admin_adjudication` row; an identical row already present is an idempotent
   no-op; an agreeing importer row in `E_promotion` is **superseded in place** (D9/OD-2: the
   one `unique`/&lt;approved method&gt; → `resolved`/`afl_api_admin_adjudication` transition,
   `external_identities.id` kept). A conflicting importer or human row, an unresolvable or
   ambiguous identity, the target player already holding a different `afl_api` provider, or the
   **actual** superseded provider set disagreeing with `E_promotion` even by one provider, all
   **STOP the whole replay** — nothing is partially written. Verify with the combined invariant,
   which replaces the bijection-only check (D13):

   ```bash
   cd ~/projects/afldb && cat > verify-afl-api-adjudications.ts <<'TS'
   import postgres from 'postgres';

   import { assertAflApiIdentityInvariant } from './tools/migration/replay_afl_api_adjudications';

   const dsn = process.env.AFLDB_IMPORT_DATABASE_URL;
   if (!dsn) throw new Error('AFLDB_IMPORT_DATABASE_URL is not set.');
   const sql = postgres(dsn, { max: 1, onnotice: () => {} });
   sql.begin((tx) => assertAflApiIdentityInvariant(tx))
     .then(async () => { console.log('afl_api identity invariant: OK'); await sql.end(); })
     .catch(async (error) => { console.error(error); await sql.end(); process.exit(1); });
   TS
   npx tsx verify-afl-api-adjudications.ts && rm verify-afl-api-adjudications.ts
   ```

   **AFLDB-ISSUE-421: replay the discrepancy adjudications, the same window, AFTER the `players`
   replay.** `data_issues` is import-writable, so the candidate holds the rebuilt copy, whose
   writers filed every player discrepancy open again. `data_issue_adjudications` (migration 120)
   is reinstated in every environment (no `historicalOnly` entry, no lineage column: it names its
   subject by stable identity and carries the adjudicated evidence by value), and this replay puts
   each standing acceptance back. It runs after `players` because a replayed date of birth is part
   of the birth-date evidence. Dry run first, then apply, as the import role:

   ```bash
   cd ~/projects/afldb && node --import tsx tools/migration/replay_data_issue_adjudications.ts \
     --expect-database afldb_prod --json ~/backups/afldb/promotion-adjudication-replay-dry-$STAMP.json
   node --import tsx tools/migration/replay_data_issue_adjudications.ts --apply \
     --expect-database afldb_prod --json ~/backups/afldb/promotion-adjudication-replay-$STAMP.json
   npm run db:promotion:check -- --phase adjudications --database afldb_prod   # must PASS
   ```

   `--expect-database` refuses a connection that landed anywhere else, before anything is read. Each
   lock waits at most 5 s (`lock_timeout`): a busy import makes the run fail with nothing committed;
   run it again when the import is done. **`--phase adjudications` is the enforcement (review RP
   MED-2):** a read-only check that REFUSES while any standing acceptance is replayable but not
   applied, so a skipped replay cannot be signed off; `--phase production` (above) reports the same
   count as `INFO`, because it runs before this step. Until the replay has run, the discrepancies page
   shows a banner and labels each such acceptance "not yet replayed", never "changed evidence".
   The replay takes the same row locks and per-subject lock as an administrator's acceptance or reopen
   and re-reads the decision under them, so a reopen made while it runs is never undone (`superseded`).

   For each subject the LATEST decision decides. A `reopened` head applies nothing. An `accepted`
   head resolves the subject's open row **only** when it presents the accepted evidence for the
   same stable subject: the same `draftguru-person:<player_url>` key and reported games for a
   person still in the backlog; or, for a birth date, the one player the stored
   `afltables:`/`manual_admin_edit:` identity resolves to, every open assertion (pass key, source
   record, asserted date, date at detection) among the accepted ones, and the same stored date.
   The resolved row gets the original reason and administrator (`details.acceptance`, with the
   ledger id and a `replayed` marker); `dob_disputed` is recomputed for that player. Nothing
   else is written: no `data_issues` row is inserted or deleted, and no `data_edits` or
   `auth_audit_log` row is added (the decision was audited when it was made). Record the summary
   line. `evidence_changed` (the source moved on: the row stays open for a new decision, the
   earlier acceptance stays in the ledger as history), `no_open_issue`, `unresolved_identity` and
   `ambiguous_identity` subjects are listed by ledger id and left open, never guessed. The replay
   is idempotent: a second run reports `already_applied` and writes nothing. Skip it and every
   accepted discrepancy shows open again, and `players.dob_disputed` is set again for every
   accepted birth date (the AFLDB-ISSUE-421 defect), which `--phase adjudications` now refuses.

   Known limits, by decision (review RP LOW-4, LOW-6): **every `evidence_changed` after a promotion
   needs a person to look at it.** A birth-date acceptance binds the assertions and the stored date,
   including each assertion's date at detection; a player whose date carries a Data Editor override
   can present a different date at detection on the rebuilt copy and comes back `evidence_changed`
   (fail-safe: the row stays open and is listed). Coverage is a subset test, so an accepted assertion
   that is absent at replay time and reappears in a later import is filed open by the writer, and only
   another replay run puts the acceptance back. The ledger does not bind the `player_birth_evidence`
   rows the administrator was shown (the accept form's token does); new evidence that is not a
   `dob_conflict` assertion never re-opens an acceptance, which matches the writers' own rule.
   Audit rows (`data_edits` `data_issue_id`, `auth_audit_log` `issueId`) name a `data_issues` row of
   the database they were written in; after a promotion that id names an unrelated rebuilt row. The
   durable links are `adjudication_id` and, in `auth_audit_log`, `subjectKey` (review RP LOW-2).

   Neither special-record branch depends on another: an override payload for one of these rows
   carries the raw name fields only — every link (`player_id`, `club_id`, `match_id`) and every
   derived column is reconstructed by the importer and is deliberately not correctable
   (`AFLDB-ISSUE-167` §3.4), so a special record names nothing by identity and both branches may
   run anywhere in the order. Both must run **before** the `data_edits.row_id` remap, which
   resolves their audit rows through `first_kick_goal_key` and `after_siren_key`: a record an
   administrator CREATED does not exist in the candidate until its replay re-creates it. A
   **voided** row is re-created and re-voided, never dropped — the same rule as a cancelled
   fixture or an ended appointment, and for the same reason: the row is never deleted precisely
   so its `data_edits` rows stay resolvable. Skip either replay and the promoted site publishes
   suppressed records again — `/records/first-kick-goal`, `/records/after-the-siren`, the player
   pages, NL answers and the Grid Solver all read the canonical rows and filter on
   `status = 'active'` (`AFLDB-ISSUE-167` §7), so a lost void is a visible regression, not a
   silent one.

   For `matches`, and for a
   source-owned player or selection, an override patches fields of a row the rebuild
   already produced. For a manual one it carries an **entire row**: an administrator can
   create a footballer and their draft selection before any source has published either,
   so the rebuilt source database has never heard of them, and this replay is the only
   thing that puts them back.

   Between the swap and this step a manual coach, a manual player and their manual
   selections do not exist in the promoted database at all — every `/coaches/<slug>-<id>`
   and `/players/<slug>-<id>` URL for one 404s, and the ids change across the window.
   Every administered playing list is likewise absent for that window; no public surface
   reads lists yet (`AFLDB-ISSUE-161` §10), so it is visible only in `/admin/season-lists`,
   which shows a season with no members rather than an error. Club leadership IS publicly
   visible (`AFLDB-ISSUE-163` §19): for that window a club page shows no current leadership
   block and its Captains history stops at the last pre-2027 season. After the replay,
   revalidate `/clubs/<slug>` for every current identity, or accept the page's own ISR window
   and state the choice in the promotion record. Run
   this step promptly, and run it **before** the `data_edits.row_id` remap: its
   `'coaches'` rows resolve through `coaches.afltables_coach_path`, its `'draft_picks'`
   rows through the selection's `<source key>|<player_url>|<draft_year>|<draft_kind>`, and
   its `'players'` rows through an AFL Tables profile path *or* a `manual_admin_edit`
   token — none of which a candidate carries until this replay has run.

   One case is worth knowing about because it looks like a bug and is not. When a manual
   player has since debuted and an administrator attached their AFL Tables profile
   (`/admin/draft`, `AFLDB-ISSUE-160` §6.5), the candidate ALREADY holds that footballer,
   created by the source under that path. The `players` replay then **binds** the manual
   token onto that existing row rather than inserting a second one — which is why a
   promotion after the debut produces one player, not twins.

   The function refuses rather than skipping: an override whose match key, club slug,
   coach path or player profile path does not resolve raises and rolls the replay back,
   with the offending `entity_key`s named. That is a real stop — resolve it, do not
   re-run past it.

   If it changed player or match rows, recompute the derived tables:
   `./.venv/bin/python tools/migration/rebuild_derived.py`. If it changed coach rows or
   assignments, the derived club/coach records recompute from `match_coaches` the same way.
2. **Regenerate `player_link_match_candidates`** from `/admin/player-links` (refresh) once
   signed in — the table was reset because its `player_id` is NOT NULL against rebuilt players.
3. **Health:** `curl -fsS http://127.0.0.1:3100/api/health`, then a season page, a player
   page, an AFLW page and `/search` in a browser. AFLW proves `staging_aflw` came back.
4. **Real admin login:** the production super admin signs in with password and TOTP. Old
   sessions are gone by design, so this is a genuine new login, and it writes the first
   post-marker audit row. Check `/admin/settings` shows the reinstated choices, not defaults.

## 9. Current season

The rebuild carries the seasons it was built from, plus the current season §3a prepared from
retained snapshots (`AFLDB-ISSUE-252`): the candidate's current-season matches are
`afltables`-owned, corroborated by the AFL API snapshot, exactly as of those snapshots.
Production's own settle ledger and acquisition history were still replaced (§1). This step is
therefore a **refresh and corroboration**, not a repair: re-acquire with the standard supervised
ladder in `docs/deployment.md` §7b — `--dry-run --auto-apply` first, then `--apply` — and only
then `sudo systemctl start afldb-settle-afltables.timer`. The AFL Tables settle meets its own
`afltables`-owned rows and updates or confirms them; any AFL API settle meeting them corroborates
or refuses `foreign_owned_collision`, never re-owns. `AFLDB-ISSUE-137` applies:
after a rebuild that carries the ISSUE-136 identity fix, the settle resolves the renumbered
identities correctly, which is the point of promoting rather than repairing in place.

## 10. Rollback and cleanup

**Rollback** (any time until cleanup; seconds, no data movement):

```bash
# PROD: afldb-prod
hostname
sudo systemctl stop afldb-settle-afltables.timer afldb-settle-afltables.service afldb
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -f - < ~/backups/afldb/promotion-$STAMP/promotion-rollback.sql
sudo -u postgres psql -X -v ON_ERROR_STOP=1 -d postgres -f - < "$FREEZE/promotion-unfreeze.sql"   # AFLDB-ISSUE-250
sudo systemctl start afldb
```

The freeze-bound rollback refuses unless `afldb_prod_pre_rebuild_$STAMP` carries this freeze's
marker, and it brings the original back **still frozen**; only the token-guarded
`promotion-unfreeze.sql` (the exact inverse of the freeze) lets writes in again. After a
`--phase production` refusal nothing was written to the promoted database, so a rollback loses
nothing. Anything written to the promoted database after `systemctl start afldb` and before a
rollback (a new audit row, an admin edit) is left in the candidate, not merged back; say so in
the promotion record. If the cluster itself is lost, the pre-cutover dump plus
`docs/backup-restore.md` §6 is the path.

**AFLDB-ISSUE-257 (D-257-7).** A promotion rollback changes the database, not the application.
If the application is ALSO being rolled back to a release older than ISSUE-257, first run the
read-only guard against the database that older application will serve, after the rollback above:

```bash
npx tsx tools/db/issue257-rollback-guard.ts --target prod
```

It counts `data_overrides` rows with `entity_type = 'player_match_stats'` (active or not). Zero:
restore migration 102's narrow CHECK first, then the older application. One or more: refused;
that application is not a supported rollback target, so roll forward only. Never delete those
records to make it pass.

**Abandoning a promotion before the swap, or recovering after a crash (`AFLDB-ISSUE-250`).**
The freeze fails closed: an abandoned freeze keeps `afldb_prod` refusing the application, and
nothing releases it automatically. To see where things stand, from any terminal:

```bash
npm run db:promotion:check -- --freeze-status          # reads the postgres database, never a target
```

It lists `afldb_prod`, every candidate and every kept database with its marker token, whether its
access is frozen, and what that means (`LIVE DATABASE FROZEN`, `NO LIVE DATABASE` — a swap stopped
between its renames: rename the frozen database back to `afldb_prod` by hand — or `INCONSISTENT`).
To abandon: optionally `dropdb` the candidate, then run `promotion-unfreeze.sql` and start the
services. If the freeze directory is lost, `--unfreeze-recovery --database afldb_prod --freeze-token
<token --freeze-status printed> --freeze-dir <dir>` writes an equivalent token-bound release. A
release never touches a `pre_rebuild` database and refuses a marker with any other token.

**Cleanup** — not the same day. When the promotion record is closed:

```bash
sudo -u postgres dropdb afldb_prod_pre_rebuild_$STAMP     # only after the record is closed
rm ~/backups/afldb/promotion-$STAMP/promotion-*.sql ~/backups/afldb/promotion-$STAMP/promotion-reinstate.sh
```

Keep the pre-cutover dump under normal backup retention and keep the off-host copy.

A `promotion_staging` schema is never part of cleanup: it does not exist after a finished
promotion, and one that does exist is an interrupted attempt handled by §7.2 (inspect and record
first, then drop by hand), not something to tidy.

## 11. Why restore-then-reinstate, not football-data-only import

| Concern | Import football tables into live `afldb_prod` | Restore rebuilt dump into a candidate, reinstate production-owned state |
|---|---|---|
| FK dependencies | ~60 tables truncated and reloaded in place inside FK constraints; production-owned tables that point into them (`player_link_resolutions`, `data_submissions`, `promotion_decisions`) block the truncate or need `session_replication_role` (superuser, bypasses FKs) | The rebuilt schema and data arrive consistent; only the handful of production-owned FKs into rebuilt data are probed, and those are exactly the ones the checker names |
| Sequences | every reloaded identity sequence must be set by hand | carried by the dump; only the 18 reinstated tables need a re-sync, generated |
| Grants / ownership | grants survive but registries in `afldb_meta` must be reconciled with the rebuilt schema | `--no-privileges` restore + `privileges.sql`, the path proven by `restore-test.sh` nightly |
| Migration state | the ledger is not replaced; a schema difference between source and production is silent | the ledger is replaced and **parity-gated** against the checkout |
| Audit continuity | in-place; no natural cutover marker | reinstated in full plus an explicit marker; gaps recorded |
| Transaction size | one enormous multi-table transaction on the live database, or partial states | per-table single transactions on a database nobody is using |
| Rollback | a restore from backup | two `ALTER DATABASE … RENAME` |
| Test state leaking in | only if a football table is polluted | every non-rebuilt table is truncated before reinstatement; the fixture gate refuses leftovers |
| Production changes during the work | from the first truncate | none until the swap |

The in-place model is more complex and its failure modes land on the live database. The
candidate model is the existing backup/restore machinery plus a list, a probe and a rename.

## 12. Relationship to other records

- `AFLDB-ISSUE-126` — the production-only rows still held only in `afldb_prod_auth_recovery`
  from the 2026-09-02 incident. Unaffected by this procedure; resolve it on its own terms.
  Until it is resolved, its recovery database must not be dropped.
- `AFLDB-ISSUE-137` — the four split player identities on production. Path (a) of that
  issue is this procedure.
- `docs/backup-restore.md` — backup, proof and full disaster recovery.
- `docs/deployment.md` §6a (clean rebuild), §7b (settle), §11 (code rollback).
- `AFLDB-ISSUE-139` — converging `afldb_dev` through this procedure; the reason §13 exists.
- `AFLDB-ISSUE-141` — the migration-080 treatments and the `--environment` descriptor.

---

## 13. Promoting a DEV database (`--environment dev`)

**DEV is not production authority.** `afldb_dev` is the development database on
`streamanator`; nothing on it is a production record, no reader depends on it, and a bad
promotion there costs a rebuild rather than an incident. That is exactly why the relaxations
below exist *only* here, and why nothing in this section may be carried back to `prod`.

Everything else is identical, deliberately: the same contract, the same five phases, the same
truncate/reinstate plan, the same FK order, the same fail-closed classification. `dev` is one
more accepted **name shape** per phase, not a different procedure. §§0–12 apply as written,
with `afldb_dev` for `afldb_prod`, `afldb_dev_candidate_<stamp>` for the candidate,
`afldb_dev_pre_rebuild_<stamp>` for the database renamed aside, and `DEV: streamanator` on
every command line where §§3–10 say `PROD: afldb-prod`.

**The freeze (§4.0, `AFLDB-ISSUE-250`) is required only under `prod`.** On DEV it is available,
not automatic: pass `--environment dev` to `--freeze-plan`, `--phase frozen`, `--phase
freeze-dump` and `--freeze-status`, then `--freeze-record` (and `--freeze-dump-proof` on `--plan`,
`--old-database afldb_dev_pre_rebuild_<stamp>` on `--phase production`) exactly as §§4–8 show.
Without `--freeze-record`, every DEV phase, plan file, swap and rollback is byte-identical to the
pre-ISSUE-250 procedure. A DEV rehearsal of the freeze is the way to prove it before a
production run (`issues/open/AFLDB-ISSUE-250.md` §12). **One exception (`AFLDB-ISSUE-238` S6-D2):**
when the target holds a net `corrected` AFL API ledger entry, `--freeze-record` is mandatory on DEV
too (`CORRECTED_PROMOTION_REQUIRES_FREEZE`, §5), because the freeze is what protects the corrected
ledger across the promotion window. With no `corrected` entry the DEV freeze stays opt-in.

**What differs — and only these three things.** The first two are command-line flags; the
third is a tracked contract declaration with no flag at all.

| Gate | `--environment prod` | `--environment dev` |
|---|---|---|
| Test-fixture identities | Refusal in `pre-cutover`, `candidate`, `production`. No override exists. | **Still a refusal by default.** `--allow-fixture-identities` accepts them consciously: the scan still runs, the verdict becomes WARN instead of FAIL, and the ten-row sample cap is **lifted** so every offending address is printed. Never silent, never partial. |
| `--expect-super-admin` | Required in those phases: a database nobody can administer is not promoted. | Enforced exactly as on production **when the flag is given**. Omitted, the gate WARNs and says it is not enforced — optional, never silently dropped. |
| Lineage-unresolvable ledgers (§7.4d) | Nothing is declared, so an unresolved id refuses in every case — unchanged by `AFLDB-ISSUE-143`. | `player_link_resolutions` and `data_edits` are declared **historical-only** in the contract: not reinstated, still truncated, expected empty at `candidate`, and named in the audit marker. Any *other* table or column still refuses. |
| G3 importer hard loss (`AFLDB-ISSUE-237` D14, §6/§7) | **FAIL, no exception, ever.** A provider in the live target's importer set absent from the candidate is lost for good; production has no importer target to regenerate from. | **Still FAIL by default.** `--afl-api-dev-regeneration <file>` admits WARN, and ONLY for a provider explicitly listed, ONLY of the `afl_api_stat_vector_season` class (the one class DEV can honestly re-acquire), ONLY when the entry matches the live target row exactly and does not collide, and ONLY from a generated file bound to both compared importer states (below; never hand-authored). Every other loss, and every listed entry that does not match, is still FAIL. A method change is WARN (not FAIL) on every listed or unlisted row, agreeing or not, because DEV's own lineage can legitimately differ in evidence class. A used exception makes the DEV promotion **not accepted** until the `dev-regeneration-census` phase below passes. |

`--allow-fixture-identities` is refused outright under `--environment prod`, including the
implicit `prod` of no `--environment` at all, and including modes that never consult it. A
reserved-domain address can never be a production identity, and no flag changes that.

**What is still real on DEV, and must not be lost.** A DEV promotion has no production human
authority to protect, but it is not stateless:

* the **captured Gridley corpus** (migration 080) — immutable evidence with no rebuild stage
  and no re-fetch, and the reason `AFLDB-ISSUE-141` exists (§1, §7.4b);
* admin and beta access state, `site_settings`, uploads and `data_overrides` — real operator
  choices, reinstated by the same contract;
* `data_edits` and `player_link_resolutions` — equally real, but **not reinstated on DEV**
  (§7.4d): they are bound to the bootstrap id lineage the promotion replaces, so they are kept
  as historical evidence in the pre-cutover dump and the retained
  `afldb_dev_pre_rebuild_<stamp>` rather than written into the candidate. Withheld is not
  discarded, and it is a recorded decision, not an omission;
* the current season, which is **re-acquired** by a settle run (§9), not copied.

**Before every DEV promotion**, take the same mandatory backup (§4) and the same
pre-cutover snapshot (§5). The relaxations above concern identity gates, not evidence: a DEV
database is still restored into a *new* candidate and swapped by rename, never restored over.

**Historical DEV reconciliation (completed 2026-09-06).** These were conditions of the first
`afldb_dev` promotion, not assumptions for a future run:

* The old bootstrap database did not share the rebuilt candidate's player or match ids. The
  completed promotion exercised §7.4c/§7.4d: `player_link_resolutions` and `data_edits` were
  withheld under the tracked DEV-only historical disposition, and every other lineage-bound
  column still required evidence. Current `afldb_dev` is the promoted rebuilt lineage; a future
  promotion must let the `restored` gate measure lineage again rather than assume either outcome.
* The replaced database's ledger carried the obsolete branch-only name
  `079_access_code_delete.sql`, while main owned `079_nl_search_log_head_to_head_grain.sql` and
  the reconciled access-code migration was pending as `091_access_code_delete.sql`. The truthful
  pre-cutover parity refusal was recorded, and the candidate swap removed the orphan ledger row.
  `091_access_code_delete.sql` is now on main (provenance commit `0378180`); the stale
  `claude/issue-116` refs were removed. Do not reserve or renumber either migration from this
  historical note, and never weaken parity checks to accommodate an obsolete ledger name.

```bash
# DEV: streamanator — the same five phases, with the environment stated every time. Add
# --afl-api-dev-regeneration <file> to --phase restored ONLY when a G3 exception is intended
# (AFLDB-ISSUE-237 §6.3) — omit it and every importer hard loss is FAIL, exactly as on production.
# AFLDB-ISSUE-252: §3a/§3b apply to DEV too — manifest A from afldb_dev (F3 is withheld by the
# contract there), preparation, then the mandatory gate. The frozen re-check is opt-in on DEV.
npm run db:promotion:check -- --environment dev --phase dependencies --database afldb_dev \
    --dependencies-out ~/backups/afldb/promotion-dev-$STAMP-dependencies-A.json
npm run db:promotion:check -- --environment dev --phase source      --database afldb_test \
    --target-dependencies <A> --target-dependencies-sha256 <hex> \
    --preparation-record <record> --preparation-record-sha256 <hex> --source-dependency-proof-out <proof>
npm run db:promotion:check -- --environment dev --phase pre-cutover --database afldb_dev \
    --snapshot ~/backups/afldb/promotion-dev-$STAMP.json
npm run db:promotion:check -- --environment dev --plan --database "$CAND" \
    --old-database afldb_dev --pre-cutover-dump <file> --rebuilt-dump <file> --plan-dir <dir>
npm run db:promotion:check -- --environment dev --phase restored    --database "$CAND" \
    --old-database afldb_dev --lineage-remap-out ~/backups/afldb/promotion-dev-lineage-$STAMP.sql \
    --afl-api-supersede-out ~/backups/afldb/promotion-dev-afl-api-supersede-$STAMP.json \
    [--afl-api-dev-regeneration ~/backups/afldb/afl-api-dev-regeneration-$STAMP.json]
npm run db:promotion:check -- --environment dev --phase candidate   --database "$CAND" \
    --compare ~/backups/afldb/promotion-dev-$STAMP.json \
    --afl-api-supersede-in ~/backups/afldb/promotion-dev-afl-api-supersede-$STAMP.json
npm run db:promotion:check -- --environment dev --phase production  --database afldb_dev \
    --compare ~/backups/afldb/promotion-dev-$STAMP.json
# after section 8 step 1's replays, the discrepancy replay included (AFLDB-ISSUE-421):
npm run db:promotion:check -- --environment dev --phase adjudications --database afldb_dev
```

The generated plan names `DEV (streamanator)` as the host, carries `--environment dev` into its
own acceptance command, and writes `'environment', 'dev'` into the `database.promoted` audit
marker — so the audit trail records which environment was promoted, not merely that one was.

**AFLDB-ISSUE-237 §6.3 — generating the DEV regeneration classification.** It is never
hand-authored. When a DEV `--phase restored` run fails **only** on G3 hard losses of
`afl_api_stat_vector_season` rows, re-run it (new output names; nothing is ever overwritten) with
the generator, which writes the classification from G3's own grades:

```bash
npm run db:promotion:check -- --environment dev --phase restored --database "$CAND" --old-database afldb_dev \
    --afl-api-dev-regeneration-out ~/backups/afldb/afl-api-dev-regeneration-$STAMP.json \
    --afl-api-regeneration-season 2026 \
    --afl-api-regeneration-reason "<why these providers are regenerated>" \
    --afl-api-regeneration-plan "<the §9 re-acquisition that restores them>"
```

It still REFUSES (G3 has not passed), and it writes the file only when the run's failures are
exactly those hard losses and every entry passes the §6.3 validator. A hard loss of
`afl_api_stat_vector_bootstrap`, `afl_api_name_team_season_bootstrap` or
`afl_api_manual_adjudication`, a collision, a disagreement, or any other failed gate: no file. The
file (`afldb.afl_api_dev_regeneration_classification` v2) binds the target and candidate names and
both compared importer-state digests, and its `payloadSha256` covers every field, `reason` and
`reacquisitionPlan` included; the unbound v1 format is refused. It is a **proposal**: approval is a
third `--phase restored` run that consumes it with `--afl-api-dev-regeneration` (and writes the
`--afl-api-supersede-out` file, under a new name), which refuses the file if either compared state
has moved.

**AFLDB-ISSUE-237 §6.3 — the mandatory post-re-acquisition census.** If `restored` used the
`--afl-api-dev-regeneration` exception, the DEV promotion is **not accepted** until, after §9's
current-season re-acquisition (the DEV emitter, then `import --target dev` validate-only →
dry-run → apply), this passes with the SAME classification file:

```bash
npm run db:promotion:check -- --environment dev --phase dev-regeneration-census \
    --database afldb_dev --afl-api-dev-regeneration ~/backups/afldb/afl-api-dev-regeneration-$STAMP.json
```

The classification must name `afldb_dev` as its target database. Every listed provider must
again be present under the same `external_id`, the same stable
identity, `match_method='afl_api_stat_vector_season'` and `status='unique'`. A `FAIL` here means
the promotion is recorded as not accepted, with the gap listed; there is no automatic repair.
