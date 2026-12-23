# OD-12: migration 119's grant to production `afldb_app`. Owner decision document

Stream R, cycle 23 Dec 2026 (b), evening. **For the owner to decide. OD-12 is NOT accepted, and nothing here records it as
made.** CAND-M `3439bb3f` is unchanged. No production contact. Citations are `file:line` at CAND-M `3439bb3f` unless marked
**`main`**, which means `79c755ae` (the 19 Dec–23 Dec line numbers in the earlier `../../cycle-20261223/351/` records were pinned
to `8aaf8be0`; the ISSUE-419 file has moved since, review RR2 I-4). DEV figures were read tonight, read-only, as `afldb_app`
(`DEV-CHARACTERISATION.md`).

## 1. The decision in one paragraph

CAND-M cannot be released without migration 119, and migration 119 gives the public site's database role `afldb_app`
table-level `SELECT` on `player_link_resolutions` (12 columns) and `data_overrides` (9 columns). **Nothing in CAND-M's
production application needs that access.** It exists for a DEV/test-only verification tool. What it newly exposes on
production is curators' free-text notes, retired override payloads and admin ids. On DEV that content is operator provenance
text, not personal data, but production's content has not been read. Any narrowing can only be a **later migration after the
release** (no new candidate). Declining 119 means a new release candidate and no release before 1 Jan 2027. **Recommended:
accept 119 for the CAND-M release (Option 1) and, separately, approve a tracked follow-up to narrow it before the next release
(Option 2).**

Latest time to decide: the OD-12 acceptance is a CHECKLIST A18 blocker, recorded before the approval/merge/tag-move step C11:
**Wed 30 15:00** for a Wed 30 sitting, **Thu 31 11:00** for Thu 31 (`../../cycle-20261223/351/RELEASE-PREP-REFRESH.md` §2 row 21).

## 2. Facts, each re-derived for this document

### 2.1 Why 119 exists (original justification)

- **Who asked, for what.** ISSUE-379 finding F-002 (6 Dec 2026): the DraftGuru DEV gate's read-only checks
  (`tools/rebuild/draftguru/bridge_import_gate.py plan|verify --target dev`) had fallen back to the owner login, because the
  documented `afldb_app` route could not read two of the ten tables the gate reads. The owner accepted the F-002 disclosure on
  8 Dec and had it tracked as **ISSUE-385** ("the setup is tracked here as a separate operations item"; `issues.md`, ISSUE-385
  entry, opening paragraph).
- **The fix.** 119 registers both tables through `afldb_meta.grant_app_read()` (header :1-31; statements :33-34). Commit
  `5a6ab855` (8 Dec 08:31 AEDT), merged by PR #29 as `0fed73d1`. Owner review, verbatim: **"Approve 119"**, recorded as approval
  of the migration *content*; its DEV deploy needed and got its own approval; **"Production gets 119 with the next release
  (separate decision)"** (ISSUE-385 entry, "Owner review" and "Next action" bullets). That separate production decision is OD-12.
- **Why every column.** The gate selects `note` and `admin_user_id` (`bridge_import_gate.py`:571-573, `RESOLUTIONS_SQL`) and
  digests both tables as whole rows, `md5(string_agg(row_to_json(t)…))` (:588, :597-598), to prove an import changed nothing
  there. A whole-row digest needs SELECT on every column. The `note` values it reads are stored in the run's in-memory target
  (:687-688, :708) and used nowhere else in the file (all references: :573, :597, :688, :708, :1156).
- **The gate never targets production.** Its `TARGETS` dict is closed: `test` and `dev` only (:167-180), "There is no PROD
  entry, deliberately" (:157). It also states it is read-only "at the session and cursor level … never by relying on a
  lower-privilege role" (:155-157), so the gate's safety does not depend on which role it uses.
- **Production got 119 by sequencing, not by need.** CAND-M was cut from `main` after 119 merged, and a migration applies to every
  database alike. CAND-M's ledger contract pins it: `tools/v2/gap029-ops/profile.production.env`:25-31 (`EXPECT_LEDGER_ROWS="119"`,
  `RELEASE_PENDING_MIGRATIONS="119_draftguru_gate_app_read.sql"`).

### 2.2 Is either grant required for CAND-M?

**For the application: no.** Every CAND-M read of either table in `src/` runs as `afldb_import` or `afldb_auth`
(`../../cycle-20261223/351/MIGRATION-119-PRIVILEGES.md` §3.1, with its wider listing corrected tonight by review RR2 LOW-3, and
`READERS-CANDM.tsv`). Tonight's additional sweep of `tools/` and `deploy/` at CAND-M (every non-Markdown file that names either
table, 44 files outside `tools/rebuild/draftguru/`) found eleven that name the app DSN `DATABASE_URL`. None is a CAND-M production runtime path:
- four are operator tools that set or check their own DSNs and are not part of the CAND-M release or the running application:
  `tools/v2/gap029-rookie-selections-production.ts`:367 and `issue336-predraft-insert-production.ts`:359 assign
  `DATABASE_URL = dsn` themselves; `apply-gap029-match-events-production.ts`:97 checks it names the same database as the import
  DSN; `tools/db/promotion-source-dependencies.ts`:1308-1309 is a pure library whose `data_overrides` query (:268-276) is run by
  `tools/db/promotion-check.ts`:3284, 3291, which defaults to the owner DSN (:338);
- the other seven are test or rehearsal tools (`*-rehearsal*`, `issue155-acceptance-*.ps1`).

**For the release mechanics: yes, by construction.** The packet (`SREV4` `bb6bcb24`; the `scripts/` tree `7eacd2bc` is the same
at **main**) requires, for its 119 state, `afldb_app` SELECT on both tables and `app_readable_tables` 57
(`docs/v2/evidence/release-18a018d6-successor-20261201/scripts/r1-m119-migrate.sh`:171, `appselect|true|true`), and row 8 refuses
to promote without it (`r1-p4-gate-promote.sh`:228). CAND-M's runner applies every pending migration; there is no
way to ship CAND-M's tree and skip 119.

### 2.3 Exactly what becomes readable

Table-level SELECT: every present column and any column added later. Confirmed on DEV tonight through the role itself
(`information_schema.columns` plus `has_column_privilege('afldb_app', …, 'SELECT')` true for each; ACLs
`afldb_app=r/afldb_owner` on both; DEV's migrations 001-119 are byte-identical to CAND-M's, `git diff 3439bb3f a46d8917 --
src/db/migrations` empty):

| Table | Columns (type) |
|---|---|
| `player_link_resolutions` | `id` bigint, `target_table` text, `target_id` bigint, `action` text, `player_id` integer, `previous_status` `link_status` (enum), `admin_user_id` integer, `note` text, `created_at` timestamptz, `match_method` text, `match_score` smallint, `algorithm_version` text |
| `data_overrides` | `id` bigint, `entity_type` text, `entity_key` text, `field_group` text, `override_values` jsonb, `is_active` boolean, `admin_user_id` integer, `created_at` timestamptz, `updated_at` timestamptz |

No write, sequence, default-privilege or role change (DEV: INSERT/UPDATE/DELETE false on both; `auth_users` SELECT false, so
admin ids stay unresolvable). The registry is data, so the grant survives every restore (`tools/maintenance/privileges.sql`
re-grants the registry).

### 2.4 Do the administrative notes contain sensitive information?

**On DEV (read tonight; aggregates only, `DEV-CHARACTERISATION.md`):**
- `player_link_resolutions`: 54 rows, 2 distinct admin ids. 53 notes are non-blank, all longer than 200 characters (max 313) and
  only 9 distinct texts. **52 begin with the same owner-decision provenance phrase** (masked shape `O~-a~ D~ r~`) and 1 with an
  issue reference (`A~-I~-404 …`). None contains an e-mail address, a URL, a phone-like number, a contact/address term or a
  death/health term. One `confirmed_unlinked` Hall of Fame note mentions a family relationship ("father", twice; content not read).
  Of 20 capitalised word pairs, 7 are player names, 2 club names, 6 football vocabulary and **5 (in 5 notes) are unexplained**
  (possible personal names, e.g. of non-players; not read).
- `data_overrides`: 147 rows (22 entity-type/field-group/active groups), 2 distinct admin ids, 4 retired. The free-text keys
  (`notes` 97, `reason` 11, `status_reason` 10, `note` 4, `pick_note` 1) contain no e-mail, URL, phone-like number, family or
  death/health term; `source` (11) holds URLs (the 6 "phone-like" hits there are digit runs inside those URLs). All 96 active
  player overrides that carry a display name (92 `identity`, 4 `name`) and all 4 active coach `identity` overrides carry a
  display name that is published. **One retired coach `identity` override carries a display name, given name, surname, date of
  birth and notes, and its display name is not a published coach name**: the "retired payload" exposure, observed.

**On production: unknown.** Production's content was not readable this cycle and may differ: its notes are written by whoever
curates production, and DEV's are largely the operator's own provenance text. The schema bounds nothing but the length (`note` ≤
2,000 characters, `056_player_link_review.sql`:54-66).

### 2.5 Which application paths consume it

- **CAND-M:** none through `afldb_app` (§2.2). The only `afldb_app` consumer anywhere is the DEV/test gate.
- **`main`, ISSUE-419 discrepancy review (not in CAND-M):** `listBacklogDiscrepancies` (**main** `src/db/queries/player-discrepancies.ts`:313,
  reads `player_link_resolutions` at :415) and `listConfirmedUnlinkedIdentities` (:500, reads `action, created_at, admin_user_id,
  note` at :509) both default to the app pool `sql` (:5) and are called with it from
  `src/app/admin/player-links/discrepancies/page.tsx`:128-129, which renders "by admin N" and the note (:306-307) to an admin with
  `data.playerLinks` (:114). **The next release after CAND-M therefore depends on the `player_link_resolutions` grant.** The
  module header now states this correctly (**main** :90-95, "only through migration 119"). It reads no `data_overrides`.
- **`main`, migration 120:** registers `data_issue_adjudications` app-readable too (`120_data_issue_adjudications.sql`:131), for the
  same page's decision history. That is a separate acceptance for the next release (CYCLE-REPORT §10 ISSUE-421 row), not OD-12.

## 3. Options

Two facts constrain every option:
- **119's bytes cannot change.** The runner refuses an applied migration whose file changed (`tools/db/migrate.ts`:15, checksum
  check). 119 is applied on DEV (since 8 Dec), on every test and rehearsal database since, and is pinned by sha256 `506dc73e…` in
  the packet (`r1-m119-migrate.sh`:130) and CAND-M's profile names digest. A "narrower 119" is not available; narrowing means a
  **new migration ≥ 121** on `main`.
- **A new candidate would come from `main`,** which now also carries 120 and ISSUE-419/421 and everything since CAND-M. A
  branch from CAND-M with its own 120 would collide with `main`'s 120, which the runner refuses (`tools/db/migration-safety.ts`
  `findMigrationConflicts`). So "a new candidate" means re-pin, requalification, independent release review and Astra review of a
  much larger delta.

| # | Option | Production exposure | Breaks | New candidate? | 30/31 Dec |
|---|---|---|---|---|---|
| **1** | **Accept 119 as is for CAND-M** | §2.3/§2.4 from row 5a onward, until a later migration narrows it | nothing | no | unaffected |
| **2** | **1, plus a tracked follow-up before the next release:** (a) a DEV/test-only gate login (e.g. `afldb_gate`, created by a host script on DEV and test only, SELECT on the gate's ten tables), the gate's `AFLDB_DEV_DATABASE_URL`/`AFLDB_TEST_DATABASE_URL` pointed at it; (b) ISSUE-419's two readers moved off the app pool (the module already writes through a short-lived `afldb_import` connection, **main** :1095-1112; `afldb_auth` alone is not enough, it cannot read `draft_persons`/`data_issues`: its grants are a fixed
operational set, **main** `tools/maintenance/privileges.sql`:526-702); (c) migration 12x calling `afldb_meta.revoke_app_read()` for both tables (`045`:157-169) | as 1, ending when the next release applies 12x | nothing, if (a) and (b) land with or before (c); the gate stays read-only by its own session/cursor rules | no (later release) | unaffected |
| 3 | 1, plus a later column-level narrowing (SELECT on all columns except `note`; an active-only view of `data_overrides`) | as 1, then without `note` and retired payloads | the gate's `RESOLUTIONS_SQL` and whole-row digests; ISSUE-419's note display; and the registry/reconciler model, which grants whole tables (`039`:97-116, `privileges.sql`), so it needs reconciler changes too | no | unaffected; more work than 2 for less |
| 4 | Move the gate's read to `afldb_import` | as 2 once revoked | contradicts the gate's design ("never the importer's own elevated write-role DSN", `bridge_import_gate.py`:152) | no | unaffected; not recommended |
| 5 | Decline 119 for production | none | CAND-M: the release cannot proceed (§2.2) | **yes**: from `main` with 119, 120 and a narrowing 12x | **no release before 1 Jan 2027**; ISSUE-410's 11:00 1 Jan deadline is missed (OD-11 display change instead) |
| 6 | Release CAND-M, then revoke on production outside the ledger | none after the revoke | diverges production from every rehearsed state; the next release's checks and `privileges.sql` restore assume the registry | no | not recommended |

## 4. Trade-off and recommendation

- **What accepting costs.** If an attacker could run SQL as `afldb_app` (SQL injection in a public page, or the site's database
  credentials), they could also read curators' notes, retired correction payloads and which admin id did what. They could not
  read admin names or e-mail, change anything, or reach operational tables. The public site renders neither table. On DEV the
  notes hold no contact details. One retired override holds an unpublished identity with a date of birth. Production is
  unverified.
- **What declining costs.** A new candidate, a new release review and requalification, and no release before 1 Jan 2027
  (ISSUE-410 then needs OD-11).
- **The exposure does not need to be permanent.** Option 2 removes it in the next release without touching CAND-M. It also makes
  ISSUE-419 independent of the public role, which is the cleaner design anyway.

**Recommendation (Stream R; not a decision): Option 1 for CAND-M, with Option 2 approved as a tracked follow-up** (a new issue ID,
coordinator to allocate) **to land before the next release that ships ISSUE-419/migration 120.** Before signing, the owner may
want one read-only production check after the release (aggregates only, as `DEV-CHARACTERISATION.md`) to confirm production's
notes match DEV's character. That is a separate production read, not authorised this cycle.

## 5. Text for the owner to sign (not recorded as made)

Choose one. The §6 statement in `../../cycle-20261223/351/MIGRATION-119-PRIVILEGES.md` remains valid; this adds the follow-up
choice and tonight's facts.

> **OD-12 (migration 119 privilege acceptance), [date], Stu. Option [1 | 1 + 2].** I accept that the CAND-M release applies
> migration `119_draftguru_gate_app_read.sql` (sha256 `506dc73e61362ec575c3deff3c77d8c23438295a89bdec8d52fa9cb5820c939a`) to
> production `afldb_prod`. It gives `afldb_app` table-level SELECT on `player_link_resolutions` and `data_overrides` (all columns,
> including later ones), registers both as app-readable (55 → 57), persists through restores, and grants nothing else. No CAND-M
> production code path needs it; it exists for the DEV/test DraftGuru gate. I accept that SQL running as `afldb_app` could read
> curators' notes, active and retired override payloads, and admin ids (not names or e-mail), knowing that production's content
> has not been inspected. [**Option 2:** I approve a tracked follow-up, to land before the next production release containing
> ISSUE-419 or migration 120: a DEV/test-only gate login, ISSUE-419's reads moved off the application pool, then a reviewed
> migration revoking both grants.] Revocation is not an emergency rollback step; the release's rollback leaves 119 applied.

> **OD-12 declined, [date], Stu.** I do not accept migration 119 on production. CAND-M is withdrawn; a new candidate is to be
> prepared from `main` with a narrowing migration, and the release moves past 1 Jan 2027 (ISSUE-410 handled under OD-11).
