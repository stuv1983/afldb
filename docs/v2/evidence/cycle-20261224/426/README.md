# AFLDB-ISSUE-426: evidence (cycle 24 Dec 2026, stream J)

Administrative adjudication of internal birth-date conflicts (`dob_internal_conflict`). Everything here ran on
controlled fixtures in DISPOSABLE isolated databases on streamanator (cluster `afldb_v2_isolated`, 127.0.0.1:55965,
PostgreSQL 16, Node v22.23.2, clean checkouts), except the DEV census, which was READ-ONLY and COUNTS ONLY. No real
birth date was changed, no real discrepancy was resolved, nothing shared was written, production was not contacted.

| Branch | Code head | Content |
|---|---|---|
| **`claude/c24-426b`** (this branch) | `9ecc257f` | from origin/main `a49341ef`: the ledger-120 part below + review RJ's fixes (section 0). **The branch to merge** |
| `claude/c24-426` | `a21b5861` | superseded by `claude/c24-426b` (left untouched; review RJ: MERGE-WITH-FIXES) |
| `claude/c24-426-schema` | `3f31b54d` | provisional migration 122 + accept / reopen / replay / page forms. **BLOCKED by review RJ (HIGH-1)**, records updated there only |

## 0. Review RJ (24 Dec) and what this branch changes (rev 2)

**HIGH-1 (fact).**
- The legacy register pass (`tools/migration/enrich_birth_dates.py`) maps register rows to players only through
  `players.legacy_player_id`. Only `tools/migration/import_legacy_afl.py` sets that column.
- A canonically rebuilt database carries none: RJ counted 0 of 13,365 players on shared DEV (read-only,
  2026-12-24T00:53Z).
- On such a database the pass's population is empty and it refuses, so after the first rebuild-and-promotion no
  `dob_internal_conflict` row exists and none can be filed again.
- That is why this branch stays read-only for the type, and why the schema branch's ledger path is blocked. Sections
  1 and 4 below predate the review; section 1's characterisation is completed by this paragraph.

**Fixes on this branch (code head `9ecc257f`):**
- F1 (RJ MED-1): the promotion check's residual-loss gate no longer tells the operator to re-accept a
  `dob_internal_conflict` row, which has no ledger type under migration 120. The owner's accepted-loss acknowledgement
  is its only way through. Gate test extended (`tests/db-promotion-check.test.ts`).
- F2 (RJ MED-2): `docs/production-promotion.md` §3 states that the type cannot be filed again after a promotion, and
  gives the per-type remedy. The owner items are corrected in the cycle return (not in the repository).
- F3 (RJ LOW-1): `scripts/stage.sh`'s privacy grep uses one `-e` per pattern, so stream P's evidence check passes on
  this branch's range.
- F4 (RJ LOW-2): the read-only variant this branch ships is captured in `ui-ro/` (below). `ui/` holds the
  **schema-branch** build's screenshots (accept and reopen forms this branch does NOT have); they are kept as that
  branch's record.
- RJ LOW-3 / MED-4 (writer side): only the player's latest resolution holds, and a reopened latest resolution holds
  nothing. RJ LOW-10: open rows are locked before resolutions are read. RJ LOW-6: a hand-damaged (unhashable) row
  never holds. RJ LOW-4: an integration case for the plain-SQL resolution this branch really has. RJ LOW-5: the
  section states "Showing n of N".
- The page notice no longer promises a ledger change. It says the type is for review only and that neither a decision
  nor the conflict survives a rebuild and promotion.

**Validation at `9ecc257f`** (streamanator, Node v22.23.2, clean checkout, every heavy step through the cycle
semaphore; `checks.txt`, `pf.txt`, `appro.txt`, `reports/*b1*`):

| Check | Result |
|---|---|
| typecheck / `lint:gate` | rc 0 / rc 0 (ratchet 338 in 43 = baseline) |
| full DB-free suite | **14,901 passed / 0 failed / 24 skipped** (221 files; the 24 are the pre-existing static skips) |
| focused DB-free: db-promotion-check + player-link-mutations | 701 passed / 0 failed / 0 skipped |
| focused integration (per-file databases, copy of the seeded base at 120) | dob-enrichment-issues **37/0/0** (5 ISSUE-426 tests), privileges 46/0/0, release-gates 88/0/0 |
| stream P evidence check, `origin/main..HEAD` | PASS, 0 new findings (6 baselined) |
| read-only page check (`ui-ro/`) | production build rc 0 (BUILD_ID `NKouRoRlORW5CT9Um0nl7`, 1,520/1,520 pages), served on 127.0.0.1:3826 against a private copy (`afldb_v2_j426ro_test`, dropped after) with synthetic admins and the four synthetic fixtures: anonymous → 307 `/admin/login`; plain admin → `/admin`, section not rendered; light and dark at 1440 and 390, open and resolved views: **8/8 PASS** (no form, button or textarea in the section; the notice; "Showing 3 of 3" / "Showing 1 of 1"; section inside the viewport; no page-level horizontal overflow; at 390 the table scrolls inside its own wrap, as the ISSUE-419 section does); console errors 0, off-host requests 0, server log error lines 0 |

The screenshots also show the existing ISSUE-419 birth-date section above (rows the canonical rebuild filed on this
isolated copy from public AFL Tables data; its accept form is the existing 419 feature).

## Files

| File | What |
|---|---|
| `dev-census-pre.txt` | DEV read-only census (counts only), 2026-12-23T20:12Z |
| `setup-src*.txt` | the two Linux checkouts: head, staged public snapshots (tree digests), npm ci, venv |
| `base.txt` | the seeded + bridged base at 120 (`afldb_v2_j426base_test`): rebuild rc 0, bridge, ANALYZE |
| `base122.txt` | `afldb_v2_j426b122_test` = base + migration 122 through the runner; constraint definitions after |
| `q122.txt` | migration 122 qualification; run **r2** is the complete one (r1's upgrade part was refused, see below) |
| `checks.txt` | typecheck, `lint:gate`, DB-free suite per head; targeted DB-free re-run at the schema head |
| `pf.txt` | focused integration (per-file databases) per head: m1, m2, m3 (main), s2, s3 (schema) |
| `app.txt` | production build of the schema branch and the page check on 127.0.0.1:3825 |
| `chain.txt`, `co.txt` | run chronology and the exact checkout (status 0 = clean) of every run |
| `reports/` | vitest JSON: integration in full; the two full DB-free reports as summaries (`*-summary.json`: counts, every failure, every ISSUE-426 test); full files retained on streamanator under `/mnt/ssd/afldb-cycle-20261224/J/evidence/reports/` |
| `ui/` | **schema-branch** UI (build `9acbeb50`, with accept / reopen forms): screenshots, `ui-capture-results.json`, `ui-fit-results.json`, logs |
| `ui-ro/` | **this branch's** read-only UI (build `9ecc257f`): 16 screenshots, `ui-ro-results.json`, `ui-ro.log`, `ui-seed.log` |
| `appro.txt` | the read-only build and page check (section 0) |
| `logs/` | selected step logs (migration runner, qualification probes, the refused 120 restore) |
| `scripts/` | the stream J scripts that produced all of the above (no secret is in them; the DSN is never in argv) |

## 1. Characterisation (code-traced)

- `dob_internal_conflict` is filed ONLY by the legacy register pass `tools/migration/enrich_birth_dates.py` (legacy
  SQLite via `AFLDB_LEGACY_SQLITE`): one player's club-register rows disagree with each other. No date is applied.
- The canonical rebuild (`tools/db/rebuild-test.ts`) never runs it: its birth-date stage
  `enrich_birth_dates_afltables.py` files source-internal disagreements as `dob_conflict` assertions, which
  AFLDB-ISSUE-419 already adjudicates. A promotion therefore drops open internal rows and loses resolved ones.
- Before this work the pass deleted and re-filed its open rows on every run (no resolution held, ids churned), and
  the ISSUE-421 residual-loss gate did not count the type.
- Duplicates were already impossible in the database (migration 072, one open row per player and type).
- DEV (`dev-census-pre.txt`): 0 `dob_internal_conflict` rows, 0 `dob_conflict`, 0 ledger rows, no
  `club_player_register` evidence, the legacy register pass never ran there. Production: not read (owner item).

## 2. Results (Linux, Node 22)

| Run | Head | Result |
|---|---|---|
| typecheck / `lint:gate` | main 9535056c, schema 9acbeb50 | rc 0 / rc 0 (ratchet 338 in 43 = baseline) on both |
| full DB-free suite | main 9535056c | **14,855 passed / 0 failed / 24 skipped** (pre-existing static skips) |
| full DB-free suite | schema 9acbeb50 | 14,850 passed / **6 failed** / 24 skipped: all 6 in `tests/gap029-ops.test.ts` (production profile / contiguous ledger: a provisional 122 with no 121). Expected by construction, NOT a pass; they clear on renumbering with the release that moves the profile |
| targeted DB-free | schema 23c83b32 | 1,473 passed / the same 6 gap029-ops failures / 0 skipped (docs-reading files, player-link-mutations, v2-season-seal, deploy-release) |
| integration m1 | main 9535056c | privileges 46/0/0, release-gates 87/0/0, dob-enrichment-issues 34 passed / 2 failed (test defects in the new tests: NULL compared with `=`; fixture date without its confidence) |
| integration m2 | main 21db9f16 | dob-enrichment-issues 35 passed / 1 failed (assumed row order of the residual-loss gate) |
| integration m3 | **main a21b5861 (final)** | dob-enrichment-issues **36 passed / 0 failed / 0 skipped** (all 4 ISSUE-426 tests) |
| integration s2 | schema 23c83b32 | see `pf.txt` |
| integration s3 | **schema 3f31b54d (final)** | see `pf.txt` |
| page check | schema 9acbeb50 build (page code unchanged since) | see section 4 |

## 3. Migration 122 qualification (`q122.txt` run r2; every probe `pass: true`)

- **Upgrade** (copy of the seeded base at 120): a 120 ledger refuses a `dob_internal_conflict` row (23514,
  `data_issue_adjudications_issue_type_check`); the runner applies 122 ("121 migration files, 120 applied"); a second
  run applies nothing. After: issue type admits the three types; the subject CHECK gives the internal type exactly the
  `dob_conflict` identity forms. Probes: afltables and manual_admin_edit subjects admitted; `player 1`, a draftguru
  subject, a backlog row with an afltables subject, an unknown type and a wrong fingerprint refused (23514); a second
  first decision and a second supersede refused (23505); a cross-type reopen refused by the composite foreign key
  (23503); a same-type reopen admitted; import role UPDATE / DELETE refused (42501); owner UPDATE / DELETE refused by
  the append-only trigger (P0001). The documented rollback succeeds with no internal row and FAILS CLOSED (23514) once
  one exists.
- **Precondition**: on a hand-altered 120 ledger (another issue-type CHECK; a missing subject CHECK) 122 raises
  (P0001) and leaves the database unchanged.
- **From scratch**: 001..120 + 122 (121 files) apply on an empty database; privileges rc 0; definitions as above.
- **Data-only reinstatement** (what a promotion does with this table): a `pg_dump -Fc --data-only` of a ledger holding
  internal rows restores into a 122 database and is refused by a 120 database (COPY, 23514; 0 rows).
- r1: an interrupted `create-db` (stream J stopped its own chain at 20:46Z) left `afldb_v2_j426qup_test` without the
  isolated-test marker; the tool rightly refused to use or drop it, so r2 used fresh names. r1's precondition and
  from-scratch parts passed identically.

## 4. Page check (isolated production build, synthetic administrators and fixtures only)

- Database `afldb_v2_j426app_test` = the 122 base + a synthetic `super_admin`, a synthetic plain `admin` and four
  synthetic fixture players (`J426 Fixture Alpha` dated, `Bravo` unknown date, `Charlie` a version-1 row, `Delta`
  resolved without a ledger link). Real login form, real TOTP, real Server Actions, loopback only.
- Anonymous → 307 `/admin/login`; plain admin → `/admin`, the section is not rendered.
- Light and dark (prefers-color-scheme), 1440 and 390: every decision block inside the viewport and no page-level
  horizontal overflow (8/8, `ui-fit-results.json`); at 390 the table scrolls inside its own wrap, as the ISSUE-419
  section does.
- A whitespace-only reason is refused by the server; Alpha and Bravo accepted with a reason (stored date kept /
  kept unknown); Charlie offers no form; history "standing"; audited reopen of Alpha → a new open row "reopened from
  issue …", history accepted (superseded) → reopened; Delta shows "no ledger record: a rebuild and promotion loses
  this resolution". Console errors 0, off-host requests 0.
- Screenshots also show the existing ISSUE-419 birth-date section with rows the canonical rebuild filed on this
  isolated copy (public AFL Tables data, not production).
