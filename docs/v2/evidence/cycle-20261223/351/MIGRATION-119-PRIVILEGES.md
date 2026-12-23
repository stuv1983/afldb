# Migration 119: what production `afldb_app` can read afterwards (owner review for OD-12)

Stream R, 23 Dec 2026. Source reading only, at CAND-M `3439bb3f` (the release candidate) and `main` `8aaf8be0`. Nothing was
applied anywhere, no database was contacted, and CAND-M and its tag are unchanged. Paths are repository paths. `file:line` is at
CAND-M unless marked `main`.

## 1. Summary for the owner

- **What 119 does.** It runs two calls, `afldb_meta.grant_app_read('player_link_resolutions')` and
  `afldb_meta.grant_app_read('data_overrides')` (`src/db/migrations/119_draftguru_gate_app_read.sql`:33-34; sha256
  `506dc73e…`, byte-identical at CAND-M and `main`). Each call registers the table in `afldb_meta.app_readable_tables` and runs
  `GRANT SELECT ON public.<table> TO afldb_app`. The registry goes from 55 to 57, as rehearsed on a restore of the 22 Dec
  production dump: `docs/v2/evidence/release-18a018d6-successor-20261201/evidence/m119/candm-m119-2-run.txt`:39 (before) and
  :259-261 (after).
- **It is a table-level SELECT.** Every column of both tables becomes readable, and so does any column added to either table
  later.
- **It grants nothing else.** No INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES or TRIGGER. No sequence. No default privilege. No
  role creation, membership or attribute change. No change to `afldb_import` or `afldb_auth` (§4).
- **No production code path at CAND-M needs either grant.** Every CAND-M application read of these tables runs as `afldb_import`
  or `afldb_auth` (§3). The only consumer that needs `afldb_app` to read them is the DraftGuru bridge gate, and that gate targets
  `afldb_test` and `afldb_dev` only (§3.2). **On production the grant is therefore unnecessary for CAND-M.** It is there because a
  migration applies to every database alike.
- **The new exposure on production is small but real** (§2):
  - curators' free text in `player_link_resolutions.note` (up to 2,000 characters), which no app-readable table holds today;
  - the integer ids of the admins who made each decision;
  - the payloads of retired (inactive) overrides, which may differ from what the site now publishes.

  Names and dates of birth inside `data_overrides.override_values` are copies of values that already sit in app-readable
  canonical tables.
- **Found on `main` (not in CAND-M):** ISSUE-419's new admin page reads `player_link_resolutions`, `note` included, **through the
  `afldb_app` pool** (`main` `src/db/queries/player-discrepancies.ts`:208-210, :383-392, called from
  `src/app/admin/player-links/discrepancies/page.tsx`:83-84). That makes the next release after CAND-M *depend* on 119's grant.
  Its header comment says the table is app-readable by "migrations 039, 056". That is inaccurate: 056 explicitly made it not
  app-readable, and only 119 does. This matters for any later narrowing or reversal (§5, §6).

## 2. Exactly what `afldb_app` can read after 119

Column sets are derived from the DDL in `056_player_link_review.sql`:54-66, the `067_player_link_match_candidates.sql`:106-115
additions, and `073_data_overrides.sql`:11-22 with the entity-type CHECK widenings in 095, 096, 097, 098, 101, 102 and 110 (no
column added). No later migration up to 119 adds a column to either table.

### 2.1 `player_link_resolutions` (append-only audit of an admin's link decision on one unlinked honours or draft row)

| Column | Type | Can hold personal or sensitive data? | Already app-readable elsewhere? |
|---|---|---|---|
| `id` | bigint identity | no | — |
| `target_table` | text (CHECK: seven honours/draft tables) | no | — |
| `target_id` | bigint | no (a row id in a public table) | yes (the target rows are public) |
| `action` | text (`linked` / `confirmed_unlinked`) | no; reveals that a curator decided someone is *not* an AFLDB player | the outcome is visible as the honours row's `link_status_value` |
| `player_id` | integer → `players(id)` | no (a public player id) | yes |
| `previous_status` | `link_status` enum | no | — |
| `admin_user_id` | integer → `auth_users(id)` | **admin identity, as an id only.** `afldb_app` cannot resolve it to a name or e-mail: it cannot read `auth_users` (`tests/integration/privileges.test.ts`:159) | no |
| `note` | text, ≤ 2,000 chars | **yes: free text typed by a curator.** It can hold anything typed, such as a reason, a source, or a named private person ("confirmed by family"). Nothing in the schema limits its content | **no.** This is the only genuinely new free-text exposure |
| `created_at` | timestamptz | the time of the admin action | no |
| `match_method` | text (`manual` / `suggested` / `bulk_suggested`) | no | — |
| `match_score` | smallint 0–100 | no | — |
| `algorithm_version` | text | no | — |

### 2.2 `data_overrides` (the durable, active-or-retired human override for a source-owned field group)

| Column | Type | Can hold personal or sensitive data? | Already app-readable elsewhere? |
|---|---|---|---|
| `id` | bigint identity | no | — |
| `entity_type` | text (14 values after 110: players, matches, draft_picks, coaches, match_coaches, season_list_members, fixtures, club_leadership, award_winners, hall_of_fame, honour_team_members, player_achievements, after_siren_kicks, player_match_stats) | no | — |
| `entity_key` | text (natural key: identity strings, slugs, `afltables_coach_path`, minted UUIDs) | no (public identifiers) | mostly yes |
| `field_group` | text | no | — |
| `override_values` | **jsonb: curator-entered values for that group.** For example, the coach `identity` group holds `display_name`, `given_name`, `surname`, `dob` and `notes` (`src/db/queries/admin-coaches.ts`:555-560, :612-618), and the club-leadership payload holds role, dates, reason and note (`admin-club-leadership.ts`:66-75) | **yes: names, dates of birth, free-text notes and reasons** | **largely yes, for active overrides.** The canonical tables they correct are app-readable: `players` (039 seed), `coaches` with its `notes` column (`087_coaches.sql`:61, :112), and `club_leadership` with `note` (`098_club_leadership.sql`:210 and its `grant_app_read`). **Not for retired rows** (`is_active = false`), whose payload is a correction that is no longer published |
| `is_active` | boolean | no; reveals that a correction was retired | no |
| `admin_user_id` | integer → `auth_users(id)` | admin identity, as an id only (as above) | no |
| `created_at`, `updated_at` | timestamptz | the times of admin actions | no |

**Not exposed.** `auth_users` and every other operational table stay unreadable by `afldb_app`. The `auth_users` columns that
matter are e-mail, password hash and TOTP secret (`023_auth_submissions.sql`:22-34), and the operational set is fixed in
`039_app_read_is_fail_closed.sql`:128-133. No sequence becomes usable: `privileges.sql`:184 revokes every public sequence from
`afldb_app`.

## 3. Which application paths need which grant, and why

### 3.1 Every read of the two tables in `src/` at CAND-M runs on a role other than `afldb_app`

The trace was mechanical: every **same-line** `FROM`/`JOIN` of either table outside migrations, its executor, and the pool that
executor comes from. The script is in `tools/readers.mjs` in this directory, and its output is `READERS-CANDM.tsv` and
`READERS-MAIN.tsv`.

That regex cannot see a table name passed through an identifier helper or split across lines. So every other non-comment
mention of either table in `src/` at CAND-M was also listed (`git grep`, 23 Dec, after review RR L-6). It adds only:
- `INSERT`/`UPDATE` statements, all inside import-role transactions (`afldb_app` holds no write privilege at all);
- `pg_constraint` catalogue reads keyed on `'public.data_overrides'::regclass` (`src/lib/acquisition/manual-authority.ts`:645,
  :709), which need no table privilege;
- one dynamic reference: the AFL API player-reference manifest entry for `player_link_resolutions`
  (`src/lib/acquisition/afl-api-adjudication.ts`:592). It is class `NOT_SOURCE_BEARING`, and `proveNonUse`
  (`src/db/queries/afl-api-player-links.ts`:973-974) queries only `LINK_DEPENDENT` entries, on the import connection. It is not
  an `afldb_app` read;
- four string literals that are not SQL (`src/app/admin/operations/consequences.ts`:223, :265, :274;
  `src/db/queries/player-links.ts`:538).

| Reader (CAND-M `file:line` of the query) | Pool / role | Evidence of the pool |
|---|---|---|
| `src/db/queries/admin-awards.ts`:781 `readHonourOverrides`; :840 `refuseClaimedKey` | `afldb_import` | `withImportConnection` (`AFLDB_IMPORT_DATABASE_URL`, :311-314); comment :765 "ON THE IMPORT CONNECTION, not the application pool" |
| `admin-club-leadership.ts`:1514 | `afldb_import` | `withImportConnection` :339; header :77 |
| `admin-coaches.ts`:73, :116, :125, :151, :598, :862, :910 | `afldb_import` | `withImportConnection` / `importSql.begin` (e.g. :563-564); `matchDeletionCoachOverrideRefusal` is called inside `match-admin.ts`'s import transaction (:417-423, :495) |
| `admin-draft.ts`:772, :2062, :2071 | `afldb_import` | `withImportConnection` (e.g. :696-698); header :70 "`data_overrides` carries no" app grant |
| `admin-fixtures.ts`:2426; `admin-season-lists.ts`:1469, :1478 | `afldb_import` | `importSql` executors (:2423; :1466, :1477) |
| `admin-special-records.ts`:699, :728 | `afldb_import` | helpers taking the caller's import transaction (callers :925, :1512, :1548, …) |
| `coleman-award-winners.ts`:192, :199 | `afldb_import` | `loadProjectionState(executor)`; the only caller is the operations centre, whose `withExecutor` is "an import-role executor" (`src/lib/admin/operations-centre.ts`:199-200, :730-738) |
| `data-edits.ts`:270 `saveEdit`; `player-identity.ts`:212, :383 (called from `saveEdit` :233, :253) | `afldb_import` | `saveEdit` opens `postgres(AFLDB_IMPORT_DATABASE_URL)` and `importSql.begin` (:206-212) |
| `match-sheet.ts`:232, :420 | `afldb_import` | `importSql.begin` (:134-142); `loadMatchAuthority(importSql…)` (:618-628) |
| `player-links.ts`:244 `listConfirmedUnlinked` | `afldb_auth` | `authSql` (:5, :242); afldb_auth holds SELECT, INSERT (056 grant block; `privileges.sql`) |
| `player-links.ts`:395, :421 `classifyLogicalDecision` | `afldb_import` | called with the `tx` of `importSql.begin` (:630-635, :661-670, :767-772) |
| `src/lib/acquisition/manual-authority.ts`:556, :716; `match-rekey.ts`:306–372; `src/lib/ingest/datasets.ts`:475, :861 | `afldb_import` (settle and ingest) | callers pass the settle or pipeline connection: `tools/current-season/settle-afltables.ts`:184 and `settle-afl-api.ts`:191 read `AFLDB_IMPORT_DATABASE_URL`; `src/lib/ingest/pipeline.ts`:164, :484 |

No view references either table (every `CREATE VIEW` in the migrations was checked). No function grants `afldb_app` indirect
access. **So no CAND-M production path needs 119.** Production `afldb_app` cannot read either table today (rehearsal :39
"afldb_app SELECT false on both"), and nothing in CAND-M changes that need.

### 3.2 The one consumer that needs `afldb_app`: the DraftGuru bridge gate (DEV and test only)

`tools/rebuild/draftguru/bridge_import_gate.py` connects as `afldb_app` through `AFLDB_DEV_DATABASE_URL` (DEV) or
`AFLDB_TEST_DATABASE_URL` (test). Its closed `TARGETS` list is `test` and `dev` (:167-180), so there is no production target. It
reads:
- `OVERRIDES_SQL`: `id, entity_key, field_group, override_values, is_active` of `draft_picks` overrides (:569-570);
- `RESOLUTIONS_SQL`: `id, target_id, action, player_id, previous_status, admin_user_id, note, created_at` of `draft_picks`
  resolutions (:571-573);
- **whole-row digests** `md5(string_agg(row_to_json(t)…))` of both tables for the "must not change" baseline (:588, :597-598).

`tests/integration/privileges.test.ts`:267-281 pins exactly that need. That is the reason 119 exists (header :1-21; ISSUE-385,
split from ISSUE-379 F-002: the 6 Dec DEV gate fell back to the owner login, which must not be repeated).

### 3.3 On `main` after CAND-M: a production path that will need the `player_link_resolutions` grant

`main` adds ISSUE-419's administrative discrepancy review. `listBacklogDiscrepancies` (:208-210, default executor `sql` =
`afldb_app`; reads `player_link_resolutions` at :305) and `listConfirmedUnlinkedIdentities` (:383-392, default `sql`; reads
`action, created_at, admin_user_id, note` and returns `note` and `decidedBy` to the page, :395-412) are both called with the
default executor from `src/app/admin/player-links/discrepancies/page.tsx`:83-84. **After a future release containing ISSUE-419,
revoking 119 (or narrowing it to exclude `note`) would make that admin page fail with "permission denied".** It needs no
`data_overrides` read through `afldb_app`. The reader set on `main` is otherwise identical to CAND-M's (`READERS-MAIN.tsv`).

## 4. Confirmations (what 119 does not do)

- **No write or other privilege.** `grant_app_read` (`039_app_read_is_fail_closed.sql`:97-116) does three things only:
  - checks that the table exists;
  - inserts one registry row (`ON CONFLICT DO NOTHING`);
  - if the role exists, runs `GRANT SELECT ON public.%I TO afldb_app`.

  It is `LANGUAGE plpgsql`, not `SECURITY DEFINER`. It is defined only in 039: no later migration redefines it (searched).
  There is no INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES or TRIGGER. `tests/integration/privileges.test.ts`:104-127 asserts
  `afldb_app` holds none of these on any table or view (column-level INSERT/UPDATE included), and :129 asserts no sequence
  advance.
- **No default privileges.** 119 has no `ALTER DEFAULT PRIVILEGES`. The reconciler re-asserts the revoking default
  (`privileges.sql`:177-178), and `privileges.test.ts`:226 asserts that no default privilege grants `afldb_app` a future table.
- **No role changes.** There is no `CREATE ROLE`, `ALTER ROLE`, `GRANT <role>` or membership change. `privileges.test.ts`:75 and
  :92 assert an unprivileged login role that is a member of no writing role.
- **`afldb_import` and `afldb_auth` unchanged.**
  - In the reconciler, the app-readable registry affects `afldb_import` only for **views** (`privileges.sql`:228-246). Both
    tables are base tables, and their import grants are the explicit, narrow ones at :323-333 (`data_overrides`: SELECT plus
    column-scoped INSERT/UPDATE) and :335-345 (`player_link_resolutions`: SELECT, INSERT).
  - `afldb_auth`'s grants come from 056 and the reconciler's auth section. 119 does not touch them.
- **Restore behaviour.** The registry is data, so a dump carries it. After a `pg_restore --no-privileges`,
  `tools/maintenance/privileges.sql`:131-199 re-grants exactly the registry. The grant therefore persists through every restore
  (119 header :29-31), and revoking it needs a registry change too (§6).
- **Validation status (not re-run here).** The 119 state was rehearsed on a restore of the 22 Dec production dump
  (`candm-m119-2-run.txt`:259-263: "app_readable_tables 57 with player_link_resolutions and data_overrides, afldb_app has SELECT
  on both", `M119 RESULT PASS`; 57 passed, 0 failed, :508). `privileges.test.ts` is one of the 104 integration files in Stream V's
  clean CAND-M run (3,828 / 0 / 87, `docs/v2/evidence/overnight-20261222/V/VALIDATION.md`:49). The committed summary has no
  per-file breakdown, so this file does not claim that test's result individually.

## 5. Is anything unnecessarily exposed? (recommendations only; CAND-M is not changed)

**Yes, on production, for CAND-M: both grants are unnecessary**, because nothing reads either table as `afldb_app` there
(§3.1). Ranked by sensitivity:

1. `player_link_resolutions.note`: arbitrary curator free text, new to `afldb_app`. **Highest residual sensitivity.**
2. `data_overrides.override_values` of **retired** overrides, and both tables' `admin_user_id` / timestamps (the admin
   activity pattern, as ids).
3. Active override payloads: low. They duplicate published canonical values.

How exposed, in practice:
- `afldb_app` is the public site's role. A reader would need SQL injection in a public page or the site's credentials.
- The public site renders neither table.
- `afldb_app` still cannot reach `auth_users`, so admin ids stay unresolved.

**Narrower alternatives (for a future migration after this release, owner and review decision; none is a change to CAND-M):**

| Alternative | Effect | Compatibility |
|---|---|---|
| **A. A dedicated gate role** (for example `afldb_gate`, LOGIN, SELECT on the gate's ten tables, created **only on DEV and test** by a host script, not by a ledger migration), then `revoke_app_read` for both tables | production `afldb_app` back to 55; the gate keeps working on DEV and test | `bridge_import_gate.py` reads its DSN variable, so only the DEV/test DSN changes. **Breaks ISSUE-419's page on `main`** unless that page moves to the auth or import pool, which already hold SELECT (§3.3). Recommended shape |
| B. Column-level grant excluding `note` (and, for `data_overrides`, a view of active rows only) | removes the free-text exposure | **breaks the gate** (`RESOLUTIONS_SQL` selects `note`; the baseline digest uses `row_to_json(t)` of whole rows, :588) and **breaks ISSUE-419's page** (selects `note`). Not recommended without changing both |
| C. Run ISSUE-419's reads on `afldb_auth`, then revoke `player_link_resolutions` from `afldb_app` on production by a production-only step | removes 1 and 2 for that table | a production-only grant state diverges from the ledger and the reconciler would restore it: **not recommended** |
| D. Keep 119 as is (accept) | exposure as in §2 | nothing breaks; the gate and ISSUE-419 work everywhere |

For this release, D is the only option that keeps CAND-M. Declining 119 means a new candidate without it, a re-pin and no release
before 1 Jan (overnight OD-12).

## 6. OD-12 acceptance statement (text for the owner to sign; not recorded as made)

> **OD-12 (migration 119 privilege acceptance), [date], Stu.** I accept that the CAND-M release applies migration
> `119_draftguru_gate_app_read.sql` (sha256 `506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a`) to production.
> It gives the public application role `afldb_app` table-level **SELECT** on `player_link_resolutions` and `data_overrides`, and
> registers both in `afldb_meta.app_readable_tables` (55 → 57). That is all of their present columns and any column later added
> to them. It grants no INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, sequence or default privilege. It changes no role
> and no other role's grants.
>
> **Scope.** Production database `afldb_prod`, from row 5a of the CAND-M sitting onward. It persists through restores, because
> the registry is data and `privileges.sql` re-grants it.
>
> **Residual risk accepted.** No CAND-M production code path needs these grants; they exist for the DEV/test DraftGuru bridge
> gate. Anyone able to run SQL as `afldb_app` could read:
> - curators' free-text `note` in `player_link_resolutions`;
> - the payloads of active and retired overrides in `data_overrides` (names, dates of birth, notes and reasons that curators
>   entered, mostly already public);
> - the integer ids of the admins who made each decision, which `afldb_app` cannot resolve to a name or e-mail.
>
> I accept this because the exposure is read-only, the public site renders neither table, and declining it would need a new
> candidate and no release before 1 Jan 2027.
>
> **Reversal.** After this release, a reviewed migration can call `afldb_meta.revoke_app_read` for either table (migration
> 045:157-169), with the DraftGuru gate moved to a DEV/test-only role first. **Any later release that contains ISSUE-419's
> discrepancy page (on `main` since this candidate) depends on the `player_link_resolutions` grant, so that page must move to the
> auth or import pool before the grant is revoked.** Revocation is not an emergency rollback step. The release's application
> rollback leaves 119 applied (additive), as rehearsed.
>
> **Where recorded.** In the sitting record (or as a dated decision line in issues.md), not in `APPROVAL-<date>.md`, which holds
> only the RUNBOOK §6 statement.

Short form, if the owner prefers it (overnight OD-12 text, extended with scope and reversal): "I accept migration 119's grant of
table-level SELECT on player_link_resolutions and data_overrides to production afldb_app, read-only and persistent through
restores, knowing no CAND-M production path needs it, `note` is curator free text, and a later release with ISSUE-419 will
depend on it."
