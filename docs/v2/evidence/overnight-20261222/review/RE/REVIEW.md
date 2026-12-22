# Stream RE: independent security and data-integrity review of AFLDB-ISSUE-419

Subject: branch `claude/on-419`, head `4321cbf124eaab6920a031d221f9c119aefc470f`, worktree `D:\dev\afldb-on-419`,
diff against `4c39faa9` (10 files, +1819, no deletions, no migration).

Method: static read of the whole diff, the two writers, the grant migrations, the promotion inventory header, the
tests and three screenshots. I ran no tests, builds or database commands, and contacted neither DEV nor production.

## Verdict: MERGE

No CRIT or HIGH. One MED, which is pre-existing and needs a ledger entry and an owner caution, not a code change on
this branch. Four LOW, of which LOW-1 and LOW-4 are cheap and worth doing soon. Counts: CRIT 0, HIGH 0, MED 1, LOW 4,
INFO 7.

## Findings

### MED-1 (pre-existing; author's Q3 CONFIRMED): acceptances do not survive a rebuild and promotion

- Where: `tools/db/promotion-inventory.ts:14-19` (contract), no `data_issues` entry anywhere in that file;
  `src/db/migrations/045_import_write_is_fail_closed.sql:99` (registry seed).
- The contract splits tables into the import-writable registry (the rebuilt database's content stands) and the explicit
  production-owned list. `data_issues` is written by the importers as `afldb_import`, so it sits on the rebuilt side,
  and the inventory has no reinstate or replay rule for it. I inferred its registry membership from the catalogue-derived
  seed and from the writers working as `afldb_import`; I did not see the name typed out.
- Failure scenario: an administrator accepts 30 discrepancies on production. A later promotion replaces `data_issues`
  with the rebuilt copy. The rebuilt writers have filed every discrepancy open again, so all 30 return as open, and
  `players.dob_disputed` is true again for the birth-date ones. Nothing reports the loss.
- New exposure from this branch: `data_edits` and `auth_audit_log` are reinstated, so their `data_issue_id` values then
  point at nothing, or at an unrelated row in the new id space (`player-discrepancies.ts:625-626`, `actions.ts:55,89`).
- Origin: the mechanism predates this branch. ISSUE-090 D1 and ISSUE-416 OD-G6 rule 4 both rely on resolved
  `data_issues` rows persisting. ISSUE-419 is the first admin path that creates them routinely.
- Fix (separate issue, not this branch): give `data_issues` human resolutions a promotion treatment. Either capture
  and replay acceptances by stable key (`issue_key` for the backlog; player external identity plus assertion
  fingerprint for birth dates), or record explicitly that they are re-entered after promotion.
- Until then: record it in the ledger, and tell the owner before the first production acceptance that a promotion
  discards them.

### LOW-1: the birth-date evidence token does not cover the stored date

- Where: `src/db/queries/player-discrepancies.ts:467` (read), `:589` and `:596` (check).
- The token is `md5(details::text)` only. The decision is "keep the stored date", but `players.dob` is not in it.
- Failure scenario: administrator A loads the page (stored 1997-03-06). Administrator B changes the date in the Data
  Editor, which does not touch the issue row. A submits; the token still matches, and the acceptance records
  `stored_dob` as a date A never saw.
- Damage is bounded: the canonical stage refiles when the stored date differs from `existing_at_detection`, unless
  the new date equals the asserted one, in which case the record is merely misleading.
- Fix: compute the token as `md5(coalesce(d.details::text,'') || '|' || coalesce(p.dob::text,''))` in the read, and
  compare it after the `players ... FOR UPDATE` at `:598-599` in the mutation.

### LOW-2: a backlog acceptance has no audit row in its own transaction

- Where: `src/app/admin/player-links/discrepancies/actions.ts:53-61` (and `:87-95`).
- The `auth_audit_log` row is written after commit on another pool and its failure is only a warning. A backlog
  acceptance writes no `data_edits` row, so its only transactional record is `details.acceptance` on the issue row.
- The birth-date path is sound: its `data_edits` row is in the same transaction (`player-discrepancies.ts:621-631`).
- This matches the existing player-links pattern and the author raised it as Q4. It is acceptable now; closing it
  needs a migration to admit `data_issues` in `data_edits_table_name_check`.

### LOW-3: the acceptance connection has no lock or statement timeout

- Where: `src/db/queries/player-discrepancies.ts:638`.
- Failure scenario: the birth-date stage holds `FOR UPDATE` on every open `dob_conflict` row, or the DraftGuru import
  holds person rows. An acceptance submitted then waits for the importer to commit, with the form pending.
- Same pattern as `confirmUnlinked` in `player-links.ts`. Fix: `SET LOCAL lock_timeout = '5s'` at the start of the
  transaction and map the error to the stale-evidence message.

### LOW-4: the accept form is offered for a birth-date row with no recorded assertion

- Where: `src/app/admin/player-links/discrepancies/page.tsx:361-365`; the row shows "no assertion recorded" at `:314`.
- A legacy-shape row, or one whose `disputed_by` is empty, can be accepted although nothing was shown to adjudicate.
- Fix: render the form only when `row.assertions.length > 0`, and refuse in `acceptBirthDateDiscrepancyLocked` when
  `details.disputed_by` holds no assertion.

### INFO

1. `player-discrepancies.ts:69` names `tests/player-discrepancies.test.ts`; the contract test is in
   `tests/player-link-mutations.test.ts`.
2. `player-discrepancies.ts:643` returns the raw database error text to the (super admin) user, as
   `player-links.ts:651` already does.
3. A backlog writer statement that started before an acceptance committed can insert a fresh open row for the same
   person straight after. It is benign (accept again) and the window is small, because the importer normally blocks
   on the person row first.
4. The birth-date list is capped at 100 rows with no paging (`:449`); later rows appear as earlier ones are accepted.
5. The pre-check SQL sets no `statement_timeout` or `lock_timeout`. It takes only ACCESS SHARE locks.
6. The `release-gates` and `dob-enrichment-issues` runs predate the final head. The author says the later commits
   touch only layout and the outside count; I did not re-verify that commit by commit.
7. I could not confirm from the scripts that the UI run used separate `afldb_app`, `afldb_import` and `afldb_auth`
   logins. The grant conclusions below come from the migrations, not from that run.

## Answers to the six review areas

1. **Authorisation: sound.**
   - Both actions call `requireCapability` before reading the form (`actions.ts:37`, `:72`): `data.playerLinks` for
     the backlog, `data.dataEditor` for birth dates. Both are super-admin only (`capabilities.ts:80-81`).
   - The page is gated the same way (`page.tsx:69`), and the birth-date read runs only with `data.dataEditor`
     (`page.tsx:70,85`).
   - No IDOR: each mutation filters by `issue_type`, so a wrong-kind id returns "Unknown issue". A resolved row, a
     non-player row, an unkeyed row, a linked person and a non-backlog person are all refused under lock.
   - Input: the id is a bounded positive bigint, games is 1 to 6 digits, the token is 32 hex characters, the reason
     is 10 to 1,000 characters after trimming. The reason is always a bound parameter.
   - SQL: every `unsafe()` text is built from module constants, with quotes doubled at `:171`; request values are
     bound.
   - CSRF: no admin Server Action in this repository adds its own origin check, and `next.config` sets no
     `serverActions.allowedOrigins`. This page is consistent with them. I did not read the Next 16 docs on the
     built-in origin check; that reliance is an assumption shared with every other admin action.

2. **Integrity: sound, with LOW-1 and LOW-2.**
   - Exactly one row: the update is `WHERE id = ... AND resolved_at IS NULL` on a row locked `FOR UPDATE`; the backlog
     path also checks one row was returned (`:567`).
   - Stale-evidence refusal is race-safe: lock, re-read and compare happen in one transaction (`:537-555`, `:588-596`).
   - Lock order matches the writers (person then issue; issue then player), so I see no deadlock with them.
   - `dob_disputed` is recomputed with the writers' own rule for the one player (`:613-620`).
   - It never writes `players.dob`, `draft_persons`, `draft_picks` or `player_link_resolutions`.
   - Writer alignment holds on reading the writers:
     - backlog: `backlog_issues.sql:44-61` skips a person whose latest resolved row is a non-writer resolution with
       equal `reported_games`; the acceptance leaves that figure alone, and a changed figure opens a new row.
     - birth date: `enrich_birth_dates_afltables.py:203-209,231` skips any fingerprint found in a resolved row; the
       acceptance leaves `disputed_by` alone. The two legacy passes apply the same rule for their own keys.
     - every `DELETE FROM data_issues` in the three birth-date passes is limited to open rows.
   - Ledger stays at 119: the diff touches no migration.
   - Grants at 119 are sufficient:
     - `afldb_app` reads: `player_link_resolutions` since migration 119, the others from the 039 seed.
     - `afldb_import` writes: full DML on `data_issues`, `players` and `draft_persons` (045, 019); `INSERT` on
       `data_edits` (066).
     - No trigger on `players`, `data_issues` or `data_edits` turned up in the migrations.

3. **Q3: confirmed, MED, pre-existing.** See MED-1.

4. **Pre-check SQL: read-only.** One `BEGIN TRANSACTION READ ONLY ... ROLLBACK`, `ON_ERROR_STOP` on, seven `SELECT`
   statements, built-in functions only, no DML, DDL, `nextval` or advisory locks. Safe for the owner to run on
   production. Block [0] needs a role that can read `afldb_meta.schema_migrations`, as OWNER-PRECHECKS.md says.

5. **Performance fix: correct.** The outside count is open keyed rows minus backlog people classified open
   (`:241-244`, `:293`). It is exact because `uq_data_issues_open_by_key` (076) gives one open row per key and
   `draft_persons_source_uq` (069) gives one person per key. Both indexes exist at 119; the fix assumes no other index.

6. **Tests and UI evidence: discriminating.**
   - The nine DB-free cases assert the exact write set, bound values, lock order and each refusal; they import symbols
     that do not exist on base, and each refusal case fails if its check is removed.
   - The integration cases run the real writers around a committed acceptance.
   - Not covered: a true concurrent race, and LOW-1.
   - Screenshots viewed: `00-plain-admin-refused`, `01-before-open`, `03-after-all`. They show the redirect to
     `/admin`, the forms on screen at 1440 px, and the accepted state with reason and admin id. `ui-capture.log`
     reports 0 console errors in each phase.
