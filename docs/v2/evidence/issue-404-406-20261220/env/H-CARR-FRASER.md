# Decision H: Josh Carr (coach 243) and Josh Fraser (coach 293), source vs DEV vs production

W-ENV, 2026-12-20. Read-only throughout. Nothing was written for either coach anywhere; the corrections in section 5 are proposals only.
Raw evidence: `src/Josh_Carr.txt`, `src/Josh_Fraser.txt` (text extracted from the live AFL Tables pages), `h-dev-read.txt`, `h-prod-read.txt`.

## 1. Source: AFL Tables (fetched 2026-12-20, one GET per page, generic User-Agent, 5 s apart; both HTTP 200)

Page sha256 (HTML not stored here): Carr `0d9191d3c1ccb6e7b8e7cbda92b97e4d0bd17aecf9d79210125ce2a0add1c6e0`, Fraser `7886df64777573a56cb53a25267ccb013da3d440eb12a0bb28b81cfa80db106d`.

| Coach | Season | Club | Games | Home & Away W-D-L | Finals | Total W-D-L | Rounds |
|---|---|---|---|---|---|---|---|
| Josh Carr | 2026 | Port Adelaide | 23 | 7-0-16 (23) | none | 7-0-16 | R2-R12, R14-R25 (no R13 game; R1 absent too) |
| Josh Fraser | 2026 | Carlton | 16 | 11-1-2 (14) | 1-0-1 (2) | 12-1-3 | R11-R14, R16-R25 (no R15 game), then WF (W 74-55 v Melbourne), EF (L 74-107 v Geelong) |

Checked-in snapshot (`data/sources/afltables/coaches/coaches-20260905/parsed/coach_pages.csv` and `coaches_index.csv`; manifest `docs/rebuild-manifests/afltables_coaches/coaches-20260905.json`):
- Carr: 23 games, 7-0-16, page sha256 identical to today's page, so his page is unchanged since 5 Sep.
- Fraser: 15 games (H&A 11-1-2 = 14, finals 1-0-0 = 1, total 12-1-2); page sha256 `272afad2...` differs from today's. The snapshot predates the EF: it has the WF win but not the EF loss (WF and EF are the 2026 finals round labels on AFL Tables). So 15 becomes 16 with the EF, and the extra game is a loss (12-1-2 to 12-1-3).

## 2. DEV (`afldb_dev`, session `transaction_read_only = on` verified, role `afldb_backup`)

| Fact | Carr 243 | Fraser 293 |
|---|---|---|
| `coaches` row | id 243, `Josh Carr`, `coaches/Josh_Carr.html` | id 293, `Josh Fraser`, `coaches/Josh_Fraser.html` |
| `source_games_coached` (snapshot evidence, not a total) | 23 | 15 |
| `match_coaches` rows, season 2026 | 0 (no club, no side, no finals) | 0 |

DEV 2026 totals: 218 matches (11 finals); `match_coaches` rows for 2026 = 0; sides with no coach 436 (= 218 x 2). Port Adelaide 23 and Carlton 25 sides in 2026, all with no coach row. On DEV, therefore, both coaches show 0 games for 2026 through the application queries (which derive games from `match_coaches`).

## 3. Production (OB section 3 read; identity pin passed: afldb_prod, OID 66668, read-only session; `transaction_read_only = on` read first)

| Fact | Carr 243 | Fraser 293 |
|---|---|---|
| `coaches` row | id 243, same name and path as DEV | id 293, same |
| `source_games_coached` | 23 | 15 |
| `match_coaches` 2026 by club / regular season | Port Adelaide, 23 | Carlton, 14 |
| `match_coaches` 2026 finals | 0 | Carlton, 2 (rounds `WF` and `EF`, `round_number` NULL, `is_final` true) |
| Rounds | 2-12, 14-25 (23 rounds, R13 absent) | 11-14, 16-25 (14 rounds, R15 absent), WF, EF |

## 4. Comparison and cause

| | Source (AFL Tables, 20 Dec) | Checked-in snapshot (5 Sep) | DEV | Production |
|---|---|---|---|---|
| Carr, games 2026 (Port Adelaide) | 23 (7-0-16), R2-R12, R14-R25 | 23 | **0** (`match_coaches`); `source_games_coached` 23 | 23, same 23 rounds |
| Fraser, games 2026 (Carlton) | 16 = 14 H&A + WF + EF | 15 = 14 + WF | **0** (`match_coaches`); `source_games_coached` 15 | 16 = 14 H&A + WF + EF, same rounds as source |

- **Production equals AFL Tables for both coaches**, match by match on round labels (the production read does not return scores, so W-D-L is not re-derived there; the games, clubs and round sets agree exactly). Nothing is missing on production and no final is absent: Fraser's WF and EF are both present.
- **Fraser 15 vs 16** is in the `coaches.source_games_coached` column only (15 on DEV and production). That column is documented as evidence retained from the 5 Sep coach page snapshot, "not a total" (migration `087_coaches.sql` comments); it predates the EF. The authoritative figure, derived from `match_coaches`, is 16 on production.
- **DEV lacks every 2026 assignment**: 0 of 436 rows. That is exactly the set of the ISSUE-333 O1 additions applied to production only on 2026-11-04 (CHANGELOG, "ISSUE-333 (O1) and O2 APPLIED to production": 436 missing 2026 `match_coaches` rows and one `import_batches` row, `add_match_coaches_2026.py`; "Josh Carr 23 games and Josh Fraser 16 (both were 0)"). DEV was never given that write, so it still shows the pre-O1 state (2026 sides without a coach 436), the same state production had before 4 Nov. The 436 on DEV equals `EXPECT_NEW = 436` over 218 matches in the writer.

## 5. Proposed corrections (NOT applied, NOT requested to be applied by this report)

1. **Production: none for match data.** No addition for a missing final is needed. Optionally leave `coaches.source_games_coached` (Fraser 15) alone: it is snapshot evidence by design, and the brief forbids any Carr/Fraser coaching-data write. A fresher coaches snapshot would be a separate import decision for the owner.
2. **DEV: apply the reviewed ISSUE-333 O1 writer (needs an explicit DEV-write approval from the owner/orchestrator).**
   - Tool: `tools/migration/add_match_coaches_2026.py` (narrow, additive; plain INSERT, no ON CONFLICT), normally driven by `tools/v2/issue333-coach-assignments-production.py` (`plan`, `apply`, `state`).
   - Counts it proves and writes: exactly 436 new `match_coaches` rows (both sides of all 218 season-2026 matches, none present), 1 new `import_batches` row, 0 rows changed or deleted, nothing else written (`pg_stat_xact_user_tables`). Expected DEV result: Carr 23 (Port Adelaide), Fraser 16 (Carlton: 14 + WF + EF), sides without a coach 436 to 0.
   - Guards that would carry over: hash-pinned `core.tar` (sha256 `9a989fdc...4db080`), freshly staged and manifest-verified; source must agree with every stored afltables assignment; every coach string must resolve to an existing `coaches` row (243 and 293 exist on DEV); one transaction with table locks, full-row baseline proof before and after, rollback on any failed check.
   - **Caveat:** the ceremony has no DEV mode as written. `rehearsal_target_ok` (`tools/v2/issue333_o2_common.py:82`) allows a rehearsal only on an isolated `afldb_v2_*_test` database and refuses a non-rehearsal plan on one, and the write-identity proof pins the reviewed target's database, system identifier, OID and cluster name. Applying it to `afldb_dev` therefore needs either a DEV target and identity variant (a small reviewed change plus tests), or a rehearsal on a restored copy and a decision to treat DEV data as a refreshable copy of production rather than a separate write. A fresh restore-verified DEV backup (S8) and the DEV settle timer window should be respected as the plan's ordering notes require. Without it, DEV stays 436 sides behind production for 2026, which also means DEV cannot reproduce Carr 23 / Fraser 16 in any visual or data check.
3. A DEV refresh from a restored production backup would give the same result but replaces far more than 436 rows; not recommended for this purpose.
