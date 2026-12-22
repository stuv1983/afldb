# Stream E return: AFLDB-ISSUE-419, player discrepancy administration without operator SQL

Branch `claude/on-419` (from origin/main `4c39faa9`; origin/main `921feecd` merged in at `d66816f7`). Pushed; no PR, no merge. Nothing ran against shared DEV or
production, and none of `issues.md`, `IssuesIndex.md` or `CHANGELOG.md` was edited. The ledger text is in
`LEDGER-PROPOSAL.md`. The owner pre-check procedure is in `OWNER-PRECHECKS.md`. Not part of CAND-M `3439bb3f`. No
migration; the ledger stays at 119.

## 0. Follow-up after independent review RE (`4321cbf1`, verdict MERGE, 0 CRIT/HIGH)

New head **`479731f2db8bc18172460286ccdebeb73683a709`** on `claude/on-419` (pushed, fast-forward from `4321cbf1`, never forced). It merges current
origin/main `921feecd` (ISSUE-414/417/418) with **no conflicts**. No ledger file was edited.

### Disposition

| Finding | Grade | Disposition | Where |
|---|---|---|---|
| MED-1: `data_issues` is not carried across promotion, so acceptances would reopen on a promoted rebuild and `data_edits`/`auth_audit_log` ids would dangle | MED (pre-existing) | **Recorded, not changed.** The coordinator opens it as a new tracked issue. Caution added: **do not accept on production until the promotion carry-over is decided** | `LEDGER-PROPOSAL.md` (top caution, Q3, index row), `OWNER-PRECHECKS.md` (top caution, steps 3 and 5) |
| LOW-1: the birth-date token did not cover the stored date, so "keep the stored date" could be recorded against a date the admin never saw | LOW | **Fixed.** The token is md5 over everything the decision row displays: `details`, `players.dob`, `dob_confidence`, and every `player_birth_evidence` row shown (including which one is the chosen evidence). One SQL fragment is shared by the read model and the mutation. The mutation recomputes the token only after locking the issue row and then the player row | `b66fb52b`, `479731f2`; tests `763e2947` |
| LOW-2: the backlog acceptance's `auth_audit_log` row is written after commit, best-effort | LOW | **Recorded, not changed** (the existing player-links pattern; a transactional record needs a migration admitting `data_issues` in `data_edits`). Owner question Q4 | `LEDGER-PROPOSAL.md` Q4 |
| LOW-3: an acceptance could wait indefinitely behind a running importer | LOW | **Fixed.** The first statement of every acceptance transaction sets `lock_timeout` 5 s and `statement_timeout` 30 s (`set_config(..., true)`, transaction-local). SQLSTATE 55P03 and 57014 map to: "Another process (usually an import or the birth-date stage) is updating this record right now. Nothing was changed; try again in a minute." | `b66fb52b`; tests `763e2947` |
| LOW-4: the accept form was offered on a birth-date row with no recorded assertion | LOW | **Fixed.** No form and no "Proposed" line for such a row; a muted note says there is nothing to accept. The mutation refuses it server-side too, counting the assertion array elements under `details.disputed_by` in the locked row | `b66fb52b`; tests `763e2947`; screenshots below |
| INFO-1: the source comment named `tests/player-discrepancies.test.ts` | INFO | Fixed: it now names `tests/player-link-mutations.test.ts` | `b66fb52b` |
| Other INFO (raw error text returned for unmapped errors; birth-date list capped at 100; the pre-checks set no timeouts; separate role logins unconfirmed) | INFO | Unchanged. The release-gates, dob-enrichment and draftguru-import evidence is now all on the new head (see below) | — |

### New commits

| SHA | Subject |
|---|---|
| `d66816f7` | Merge origin/main (921feecd: ISSUE-414/417/418) into claude/on-419 |
| `b66fb52b` | fix: review RE LOW-1/3/4: token covers the stored date, bounded waits, no form without an assertion |
| `763e2947` | test: review RE LOW-1/3/4: real race, real lock timeout, no-assertion refusal |
| `479731f2` | fix: readBirthDateEvidenceToken accepts a transaction (typecheck) |

### New tests

- DB-free (`tests/player-link-mutations.test.ts`, ISSUE-419 block, now 11 cases):
  - the token is read after the issue lock and then the player lock, over the displayed fields;
  - the timeouts are the transaction's first statement;
  - 55P03 and 57014 map to the retryable message with no writes, on both acceptance kinds; another error keeps the
    generic wording;
  - a no-assertion row is refused with no writes.
- Integration (`tests/integration/dob-enrichment-issues.test.ts`, the ISSUE-419 case):
  - the form token from the page's read model equals the mutation's recomputation;
  - **a real race:** another session changes the stored date and holds the player row while an acceptance is in
    flight. The acceptance waits on the player lock, then refuses with the stale message, and nothing changes;
  - **a real lock:** another session holds the issue row. The admin path (`acceptBirthDateDiscrepancy`, its own
    import-role connection) gives up after the lock timeout (measured between 4.5 s and 20 s) with the retryable
    message, and nothing changes.
- `tests/integration/release-gates.test.ts`: the case now presents the page's own token.

### Validation on Linux (streamanator, Node v22.23.2, private cluster 55680, heavy jobs through `heavy.sh`)

| Run | Revision | Passed / failed / skipped | Exit |
|---|---|---|---|
| typecheck | `763e2947` | 2 errors (my own narrowed parameter type in `readBirthDateEvidenceToken`) | 2 |
| typecheck | `479731f2` | no errors (`next typegen && tsc --noEmit`) | 0 |
| lint gate | `479731f2` | PASSED (ratchet 338 errors in 43 files = baseline) | 0 |
| DB-free focused (`player-link-mutations`, `auth`, `player-links-page`) | `479731f2` | **444 / 0 / 0** | **0** |
| release-gates (shared private DB) | `479731f2` | **87 / 0 / 0** | **0** |
| per-file integration: `draftguru-import`, `dob-enrichment-issues`, `admin-draft`, `draft-linkage`, `release-gates` | `763e2947` | **220 / 0 / 0** (draftguru-import 35/0, dob-enrichment-issues 31/0, release-gates 87/0, admin-draft 56/0, draft-linkage 11/0) | **0** |

`479731f2` differs from `763e2947` only in a TypeScript parameter annotation (`Pick<postgres.Sql, 'unsafe'>`), which
is erased at run time. The per-file integration result therefore stands for the head. The lint gate and the DB-free
run on `763e2947` were also PASSED and 444/0/0.

### Browser (LOW-4 removes a form for one row type)

The state is reachable in the private copy. On a fresh `afldb_v2_e419ui_test` (template copy, synthetic admins) I
added one synthetic open `dob_conflict` with a legacy-shape `details` (no `disputed_by`) on player 1. Production
build `wibo1AB57cvgDEdNUy2yb` (head `763e2947`; `479731f2` is type-only) on 127.0.0.1:3620, captured as the synthetic
super admin.

- **1440 px and 390 px:** exactly one no-assertion row, 0 forms in it, the note shown. The seeded control row keeps
  its form; 7 forms on the page. 0 console errors.
- Screenshots: `evidence\ui-legacy\07-legacy-no-assertion-{1440,390}-{row,view,full}.png`.
- **Observation, unchanged by this work:** at 390 px the table scrolls horizontally inside its wrapper, so the decision
  text and form need a sideways scroll. Earlier runs captured 1440 only. This is an admin page; noted, not fixed.


## 1. Findings

- **The gap.** ISSUE-416 round 2 made two writers record player discrepancies in `data_issues`:
  - `tools/rebuild/draftguru/backlog_issues.sql` writes `unlinked_player_with_games`, key `draftguru-person:<player_url>`;
  - `tools/migration/enrich_birth_dates_afltables.py` writes `dob_conflict`, pass key `afltables_club_list`.

  Both writers honour an adjudication, but recording one needed hand-written SQL. The only admin path that resolved
  such an issue was Player links' `applyLockedLink`, and only by linking the person.
- **No existing issue.** A narrow search of `issues.md` (`unlinked_player_with_games`, `dob_conflict` + accept,
  `data_issues` + accept, "discrepanc") found no tracked issue for this. ISSUE-416 records the writers and OD-G6, not an
  admin workflow.
- **The backlog writer's acceptance rule (OD-G6 rule 4), verified in source and by the real writer.** It files nothing
  for a person when all of these hold:
  - the person has no open row;
  - the latest resolved row's resolution is non-blank;
  - that resolution is not `linked to player ...` and not one of the writer's three fixed strings;
  - `details.reported_games` equals the current `reported_games`.

  A change in games opens a new issue (rule 5). The acceptance writes `accepted: <reason>` and leaves the writer's
  `details.reported_games` alone, so it meets rule 4 exactly.
- **The birth-date stage never refiles an adjudicated assertion.** `reconcile_disagreement_issues` reads every resolved
  `dob_conflict` row's `disputed_by.afltables_club_list` fingerprints `(external_id, asserted, existing_at_detection)`,
  whatever the resolution text. It refiles on a new asserted date, a new source page or a changed stored date (R-03).
  The acceptance leaves `details.disputed_by` unchanged (asserted in the integration test), so the fingerprints stand.
  Neither writer needed a change.
- **Q3, a promotion risk, not verified.** `data_issues` is not in `tools/db/promotion-inventory.ts`. If a rebuilt
  database is promoted, its writers file fresh open rows, and acceptances recorded on the old database may not carry
  across. This predates ISSUE-419 (it applies to any resolution), but acceptances make it matter more. Owner question
  Q3.
- **A layout defect, found and fixed through the production-mode capture.** The first capture run (`evidence/ui-r1/`)
  showed the six-column tables pushing the proposed resolution and the form off-screen at 1440 px (cells are `nowrap`
  by default). Fixed in `85b82067` and `d149d099`: one `tbody` per discrepancy, a full-width decision row, and
  `td.wide` wrapping. The second capture run (`evidence/ui/`) shows everything on screen.

- **A read-model performance defect, found by the per-file integration run and fixed in `c327ef7a`.** The page's
  "open outside the backlog" count joined issues to people on an expression. Straight after a DraftGuru reload the
  statistics are stale, and that join was planned as a nested-loop anti join over every open issue and every backlog
  person: 6.2M comparisons, 1.3-4.3 s at 3,516 people on a private copy, and past the app role's 5 s statement timeout
  in the integration run.
  - A first fix (`11f64e5c`, probe by the unique key) did not change the plan.
  - The count is now derived with no join: open keyed rows minus the people classified open, in the same snapshot
    (exact because both sides are unique per key). It is checked against an independent set difference before and
    straight after a real reload.
  - The read model now takes 59-151 ms on stale statistics and 39-120 ms analyzed (`evidence/perf-r1*`, `perf-r2*`
    against `perf.txt`, Linux).
- **Observation for ISSUE-416, not changed here.** The backlog writer `backlog_issues.sql` takes 7.6-9.1 s against
  3,516 unbridged backlog people, whether or not statistics are stale (measured, rolled back). That is harmless inside
  the importer, which has no statement timeout. Bridged DEV and production carry a small backlog. My test had run it
  on the app pool with its 5 s limit; it now lifts the limit for that rolled-back transaction, as the importer's
  environment does (`4321cbf1`).

## 2. Changes (files)

- `src/db/queries/player-discrepancies.ts` (new). Read models:
  - `listBacklogDiscrepancies`: status open / accepted / reopen_pending / not_recorded, counts, latest DraftGuru
    snapshot, keyset paging; one repeatable-read read-only transaction;
  - `listConfirmedUnlinkedIdentities`;
  - `listBirthDateDisagreements`: assertions from every pass key, `player_birth_evidence`, an evidence token.

  Mutations `acceptBacklogDiscrepancy[Locked]` and `acceptBirthDateDiscrepancy[Locked]`:
  - they run on the import role, in one transaction, locking the person or player and then the issue;
  - they refuse on stale evidence, a resolved row, a linked or non-backlog person, a non-player row, or a bad reason;
  - they write only the issue row; for birth dates also `players.dob_disputed` (D5 recompute) and one `data_edits` row
    on `players` (field group `dob_conflict_accepted`, reference seal).

  They never write `players.dob`, `draft_persons`, `draft_picks` or `player_link_resolutions`.
- `src/app/admin/player-links/discrepancies/{page.tsx,actions.ts,AcceptForm.tsx}` (new).
  - The page needs `data.playerLinks`. Birth-date acceptance needs `data.dataEditor`, checked server-side first.
  - Both actions write an `auth_audit_log` `data_issue.accepted` row after commit; an audit failure gives a warning,
    not a failure.
  - The client refreshes the route after it settles (the player-links pattern, no in-action revalidation).
- `src/app/admin/player-links/page.tsx`: one link, "Player discrepancies →". No nav-model change; prefix matching keeps
  Player links highlighted.
- `tools/rebuild/draftguru/issue419_discrepancy_prechecks.sql` (new): read-only F-005 / R-04 pre-checks.
- Tests (extended existing suites only):
  - `tests/player-link-mutations.test.ts`: 9 DB-free cases;
  - `tests/integration/draftguru-import.test.ts`: 1 case;
  - `tests/integration/dob-enrichment-issues.test.ts`: 1 case;
  - `tests/integration/release-gates.test.ts`: 1 case, making 87.

## 3. Commits (branch `claude/on-419`, pushed to origin, fast-forward only, never forced)

| SHA | Subject |
|---|---|
| `66f0521668306b263ad7a4b2cc930bb1fa0ca4be` | feat: player discrepancy review and acceptance without operator SQL |
| `a63d5d5800705154d709ae7d870cd68fbda55459` | test: acceptance boundary, real-writer round trips and gate admission |
| `3a0654e84660544e6d3e9a732354e0735511e62c` | chore: read-only pre-checks before a first writer run (F-005, R-04) |
| `bac5b4913dd6a37b494c50d3e3b7fa84ed6d1709` | test: the page's read model classifies an acceptance before and after re-import |
| `85b820670a317f69e520205f71733ec0671e2d2c` | fix: full-width decision row per discrepancy |
| `d149d099a3a421c8b4eb98edd99666510e9308dd` | fix: let the long cells wrap (td.wide) |
| `eb58b330186e8945e78ffdcd877acfc45cfca220` | test: compare the backlog acceptance case against the person's prior issue history |
| `11f64e5c9a8ee1ee29f6647cdb36dfa89569f3ef` | fix: probe draft_persons by its unique key in the outside count (did not change the plan) |
| `c327ef7a9bcc796e2b7b9e28f97b663358bee2d8` | fix: count open-outside-backlog issues without joining issues to people |
| `4321cbf124eaab6920a031d221f9c119aefc470f` | test: run the backlog writer without the app pool's statement timeout, as the importer does |

Head at the first hand-off: `4321cbf124eaab6920a031d221f9c119aefc470f`. Review follow-up commits and the new head: §0.

## 4. Tests

Host: `streamanator` (Linux). Node v22.23.2. Private cluster `127.0.0.1:55680`.

The base `afldb_v2_e419base_test` was built from a Tier S rebuild, `afldb_v2_rb_e419_test`:

- the rebuild: rc=0, 802 s, `AFLDB-FINAL-VALIDATION PASSED: 91 checks`;
- the DraftGuru bridge: resolve-against, child sha256 `ca21b5cd…`, import rc=0;
- then ANALYZE.

Every integration run used a fresh copy, dropped afterwards. Heavy jobs ran under `heavy.sh`.

| Run | Revision | Command (abridged) | Passed / failed / skipped | Exit |
|---|---|---|---|---|
| typecheck | `3a0654e8` | `npm run typecheck` | — | 0 |
| lint gate | `3a0654e8` | `npm run lint:gate` (ratchet 338 errors in 43 files = baseline) | PASSED | 0 |
| DB-free focused | `3a0654e8` | vitest `player-link-mutations`, `auth`, `player-links-page` | 442 / 0 / 0 | 0 |
| release-gates (shared DB) | `3a0654e8` | vitest `tests/integration/release-gates.test.ts` | 87 / 0 / 0 | 0 |
| focused integration (per-file DBs) | `bac5b491` | `draftguru-import`, `dob-enrichment-issues`, `admin-draft`, `draft-linkage`, `release-gates` | 219 / 1 / 0 | 1 |
| draftguru-import run 2 (per-file) | `eb58b330` | vitest `tests/integration/draftguru-import.test.ts` | 34 / 1 / 0 (statement timeout, see §1) | 1 |
| draftguru-import run 3 | `11f64e5c` | as above | cancelled while running (superseded by `c327ef7a`); its DB copies dropped | — |
| draftguru-import run 4 | `c327ef7a` | as above | 34 / 1 / 0 (statement timeout: the writer on the app pool, see §1) | 1 |
| **draftguru-import run 5** | **`4321cbf1` (final)** | as above | **35 / 0 / 0** (ISSUE-419 case passed, 51 s) | **0** |
| typecheck (final) | `c327ef7a` | `npm run typecheck` | — | 0 |
| lint gate (final) | `c327ef7a` | `npm run lint:gate` (338 errors in 43 files = baseline) | PASSED | 0 |
| DB-free focused (final) | `c327ef7a` | as above | 442 / 0 / 0 | 0 |

`4321cbf1` changes only one test line beyond `c327ef7a`. The release-gates and dob-enrichment results (`3a0654e8` and
`bac5b491`) predate `85b82067` through `c327ef7a`. Those commits touch only the page layout and the backlog read model's
outside count; neither test exercises either.

The DB-free focused run includes all 9 ISSUE-419 cases:

- reason rule;
- the writers' own strings as a source contract;
- the backlog write set and lock order;
- backlog refusals;
- the birth-date write set (never `dob`);
- birth-date refusals;
- capability checked first;
- no connection on a malformed form;
- the activity audit and its warning.

**The failure in the per-file run (fixed in `eb58b330`).** The new case assumed the chosen backlog person had
exactly one issue row. That person already carried a resolved row from an earlier case in the same file:
`expected [false, true] to deeply equal [true]`, `draftguru-import.test.ts:586`. The case now compares against the
person's prior history, which is stricter: refusals must leave the whole history unchanged; acceptance resolves only
the open row; the changed-games run appends exactly one open row after it. No product code changed and no
expectation was loosened.

Per-file breakdown of that run:

| File | Passed / failed |
|---|---|
| `admin-draft` | 56 / 0 |
| `dob-enrichment-issues` | 31 / 0 (incl. the ISSUE-419 case) |
| `draft-linkage` | 11 / 0 |
| `draftguru-import` | 34 / 1 |
| `release-gates` | 87 / 0 (incl. the ISSUE-419 case) |

What the integration cases prove:

- `draftguru-import`:
  - acceptance requires a reason and the figure shown;
  - after a committed acceptance, the **real importer re-run** leaves the issue rows and the person's identity
    (person row, picks, linking decisions, player count) unchanged;
  - the page's read model classifies the person as accepted before and after;
  - changed reported games make the **real writer** open a new issue (rolled back).
- `dob-enrichment-issues`: around a committed acceptance, the **real reconcile**:
  - files 0 on an unchanged re-run;
  - files 1 when the asserted date changes;
  - leaves `players.dob` unchanged;
  - leaves `dob_disputed` false;
  - writes exactly one `data_edits` row with the exact old and new values.
- `release-gates`: the backlog and birth-date gates admit an acceptance recorded through the admin path.

## 5. Production-mode build and UI evidence (synthetic admins, private copy only)

Builds used `AFLDB_ENV=production npm run build` (off-host typecheck, 1 worker) against the private copy
`afldb_v2_e419ui_test`:

| Run | BUILD_ID | Build | Source revision |
|---|---|---|---|
| 1 | `q7PG1nOdrf1CMwG6RTm8g` | rc=0, 969 s | `3a0654e8` |
| 2 | `D-R-Swz8L68nT6YfSC8mC` | rc=0, 217 s | `d149d099` |
| 3 | `ZooMyIBtAjRlT7-CIgxNF` | rc=0 | `c327ef7a` (application code identical to the final head) |

Build times include the wait for a shared heavy slot.

Each build was served on `127.0.0.1:3620` through `deploy/server-cluster.mjs`, with a random session secret held in
the environment. Synthetic administrators:

- `i419-ui-super@example.invalid` (`super_admin`);
- `i419-ui-plain@example.invalid` (`admin`).

Both were created only in the private copy, with random passwords and TOTP secrets in a 0600 file. Login went through
the real form with a real TOTP code. A loopback-only route guard was active: 0 off-host requests and 0 console errors
in every phase.

Fixture:

- four unmatched DraftGuru people given synthetic reported games (7, 3, 12, 1) and backlog status;
- one confirmed-unlinked decision;
- then the real backlog writer (`opened 4`).

The base already held 2 open `dob_conflict` rows from the rebuild (players 6356 Jack Hayes and 11113 Roan Steele).

All three runs gave the same results (run 3: `evidence/ui/state-*.json`, `ui-capture.log`):

- **Refusals:** an unauthenticated GET returns 307 to `/admin/login`; a plain admin is redirected to `/admin`.
- **Before:** 4 open backlog issues, 2 open birth-date issues, and Aaron Kite listed as confirmed unlinked with his
  issue still open.
- **Acceptance through the UI** of backlog person A (issue 3524) and the birth date of player 6356:
  - 3524 is resolved as `accepted: …`, and `dob_conflict` 1 is resolved;
  - `players.dob` of 6356 stays `1997-03-06`, and its `dob_disputed` becomes false;
  - 1 `data_edits` row records the old and new values;
  - 2 `auth_audit_log` `data_issue.accepted` rows name the synthetic admin;
  - `draft_persons` link state and the player count (13,365) are unchanged.
- **The real writers re-run unchanged:** backlog `{opened:0,refreshed:0,resolved:0,superseded:0}`; birth-date stage
  `filed 0, updated 0, removed 0, unchanged 1`.
- **Material change:** person A's reported games +1.
  - The page shows "Evidence changed: reopens on next import".
  - The writer then reports `{opened:1}`: new open issue 3531, and the acceptance stays in the history.

Screenshots (1440 px, full page):

- `evidence/ui/` (run 3, final code):
  - `00` plain-admin refusal;
  - `01` before;
  - `02a`/`02b` after each acceptance;
  - `03` after;
  - `05` evidence changed;
  - `06` reopened;
  - each state in both the "open" and the "all/accepted" views.
- `evidence/ui-r2/`: run 2, the layout fix before the read-model fix.
- `evidence/ui-r1/`: run 1, the original layout that showed the overflow.

## 6. Blockers and owner decisions

No blockers for the branch. Owner questions:

| # | Question | Why it matters | Recommended |
|---|---|---|---|
| Q1 | Offer an audited "adopt the source date" action? | The brief prefers no casual overwrite of `players.dob` | **No.** Corrections stay in the Data Editor with its own evidence rules |
| Q2 | A manual "reopen" of an acceptance? | Reopening is the writers' job on material change (rule 5 / R-03) | **Not now.** If needed later, add it as a second audited action |
| Q3 | Do acceptances survive a canonical rebuild and promotion? | `data_issues` is absent from the promotion inventory; a promoted rebuild might reopen every accepted discrepancy | **Verify before the first production acceptance**: classify `data_issues` resolutions in the inventory (reinstate) or plan re-application |
| Q4 | Is the in-row record plus `auth_audit_log` enough for backlog acceptance? | The `data_edits` CHECK does not admit `data_issues`/`draft_persons`; a `data_edits` row on `draft_picks` would make the DraftGuru reload guard treat picks as admin-edited | **Yes** for now; extending the table names needs a migration |
| Q5 | Cover `dob_internal_conflict`? | Its writer has no acceptance rule | **A separate issue**, if wanted |

The first writer run on DEV and production is owner-run, per `OWNER-PRECHECKS.md`. The pre-check SQL was validated
only on a private copy (all blocks ran, `psql exit 0`). The non-zero F-005/R-04 paths could not be exercised: a
canonical rebuild has no legacy rows.

## 7. Evidence locations

- Linux `/mnt/ssd/afldb-overnight-20261222/E/evidence/`:
  - `setup.txt`, `check-r1.txt` (first checks), `check-cancelled.txt` (a queued check chain I cancelled before it
    started), `check.txt` (final checks), `itest.txt`, `ui-r1.txt`, `ui-r2.txt`, `ui.txt`, `final.txt`;
  - `perf-r1*`, `perf-r2*`, `perf-r3*`, `perf*.txt`: read-model and writer timings and plans (a scratch spec copied in
    for each run and removed afterwards, never committed; its source is `scripts\zz-e419-perf.scratch.test.ts`);
  - `logs/`, `reports/*.json`;
  - `ui-r1/`, `ui-r2/`, `ui/` (PNG, `state-*.json`, `ui-capture.log`; `admins.json` holds the synthetic credentials,
    0600);
  - `prechecks-ui-copy.txt`.
- Windows `D:\tmp\overnight-20261222\returns\E\`:
  - `evidence\ui\`, `evidence\ui-r2\`, `evidence\ui-r1\` (screenshots, state JSON, capture log);
  - `scripts\`: every script used (`env.sh`, `setup.sh`, `check.sh`, `itest.sh`, `ui.sh`, `ui-seed.cjs`,
    `ui-capture.cjs`, `pre.sh`, `q.sh`, `final.sh`, `perf.sh`, `zz-e419-perf.scratch.test.ts`) and the git bundles.

## 8. Resources created (all Stream E's; status at hand-off)

| Resource | Status |
|---|---|
| Worktree `D:\dev\afldb-on-419` (branch `claude/on-419`) | kept; clean (everything committed and pushed; origin = `479731f2`) |
| Branch `claude/on-419` (local and origin) | kept; no PR |
| `D:\tmp\overnight-20261222\returns\E\` (this return, `scripts\` including bundles `e.bundle` about 300 MB, `inc*.bundle`; `evidence\`) | kept |
| Linux dir `/mnt/ssd/afldb-overnight-20261222/E` (src checkout at `479731f2` with `.venv` and `node_modules`, `.next` build, `pg/`, `bridge/`, `capture-root/`, `in/` bundles, `ui/` scripts, evidence; about 6.4 GB) | kept for review; safe to delete as a whole once the owner has the evidence |
| Private PG cluster `afldb_v2_isolated`, root `$X/pg`, `127.0.0.1:55680` | **stopped** at hand-off (port verified free); restart with `IR start` from `env.sh` |
| DBs in that cluster: `afldb_v2_rb_e419_test` (rebuild template), `afldb_v2_e419base_test` (bridged base), `afldb_v2_e419ui_test` (UI copy with synthetic admins; recreated for the review follow-up and now also holding the synthetic legacy-shape birth-date issue on player 1) | retained inside the cluster; the copies `e419rg`, `e419pf`, `e419dg` were dropped after their runs (review follow-up: `e419rg` twice and `e419pf` once, each dropped) |
| App port 3620 (production-mode server) | stopped after each UI run; verified free |
| Ports 55681-55689 and 3621-3629 | never used |
| Background processes | none left running (verified). The two remote `tail -F` processes left by my expired monitors were stopped. I cancelled my own queued `final.sh`/`check.sh` chain and the run-3 `dg` job (with its vitest, importer and per-file DB `afldb_v2_pf_20261222131738_3954755_cc161497_test`, dropped). `heavy.log` therefore shows `slot3 E:dg pid=3954679` with no rc line |
| Review follow-up | Bundles `scripts\inc8.bundle`, `scripts\inc9.bundle` (copies in `$X/in/`); scripts `scripts\ui-legacy.sh`, `scripts\ui-legacy-cap.sh`, with `ui-seed.cjs` (new `legacy` mode) and `ui-capture.cjs` (new `legacy` phase) updated; Linux evidence `check-r3.txt` (`763e2947`), `check.txt` (`479731f2`), `itest-r2.txt` (rg and pf on `763e2947`), `itest.txt` (rg on `479731f2`), `ui-legacy.txt`, `ui-legacy/`, `reports/*-r2.json`, `reports/unit-focused-r3.json`, `logs/typecheck-r3.log`; Windows `evidence\ui-legacy\` (6 PNG) and `evidence\ui-legacy.txt`. Cluster stopped again (55680 free), port 3620 free. I also stopped a leftover wait loop of mine (pid 3900778, from an earlier expired monitor, polling for `itest dg done`) |
| Stray files | none observed |
