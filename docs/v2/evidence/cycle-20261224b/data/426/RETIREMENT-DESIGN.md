# AFLDB-ISSUE-426: retiring `dob_internal_conflict` (design; NOT finalised)

**Owner decision (24 Dec 2026):** retirement is the preferred direction, on condition that existing legitimate decisions and historical evidence are kept.
Migration 122 is not adopted. This file says what retirement changes and when it may be finalised.

## Condition for finalising

All four, each with its evidence:

1. [`PRESERVATION-PROCEDURE.md`](PRESERVATION-PROCEDURE.md) was run on production and reached `VERIFY-OK`.
2. `check` exits 0 for the last export before the freeze: every resolved row has a recorded owner disposition (or there were none, `verify` exit 0).
   `cmp` of the two exports' `issues.jsonl` exits 0, or the `cmp` rule of the procedure is met: the owner has looked at each changed record again (`check` does not notice a changed stored birth date).
   No decision of the first export is missing from the last, and a final `verify` of the last export just before the freeze said `VERIFY-OK`.
3. The first rebuild-and-promotion is accepted, and the procedure's `count` on the promoted database shows 0 open, 0 resolved and
   `with_legacy_player_id 0`. Until then production can still hold or file rows.
4. The exports, the disposition sheet and the pre-cutover backup are all still held.

If a decision cannot be preserved, retirement stops and the owner chooses again.

## What replaces the type

Nothing new. The canonical birth-date stage (`enrich_birth_dates_afltables.py`) files a source disagreement as `dob_conflict`, which the page can accept
and the migration 120 ledger carries.

## Changes, by stage

**Now, on this branch (cannot lose a decision).**
- `tools/db/promotion-check.ts`: `--phase pre-cutover` reports the type's open, resolved and reopened counts as a WARN. Before, open and reopened rows
  disappeared without a word.
- `docs/production-promotion.md` §3 requires the preservation procedure.

**At finalisation (one reviewed change).**

| Path | Change |
|---|---|
| `tools/migration/enrich_birth_dates.py` | Remove the pass: it cannot run on a rebuilt database (it maps players only through `legacy_player_id`). Smaller alternative: remove only its internal-conflict half |
| `src/app/admin/player-links/discrepancies/page.tsx` | Remove the internal section, its row component and the `idob` parameter |
| `src/db/queries/player-discrepancies.ts` | Remove `listInternalBirthDateConflicts` and its types |
| `tests/player-link-mutations.test.ts`, `tests/integration/dob-enrichment-issues.test.ts` | Remove the ISSUE-426 cases of the removed code. Keep the migration 072 cases |
| Docs naming the pass | `docs/production-promotion.md`, `docs/production-cutover.md`, `docs/deployment.md`, `docs/v2/db-ownership-matrix.md`, `docs/v2/inventory.md`, `docs/v2/known-gaps.md` |

**Kept on purpose, also after finalisation.**
- `DOB_INTERNAL_ISSUE_TYPE`, `UNLEDGERED_RESOLUTIONS_SQL` and both promotion gates. An old backup restored into service would bring rows back, and these are
  what would notice.
- The type in every `dob_disputed` calculation (`player-discrepancies.ts`, the two club-list passes, `replay_data_issue_adjudications.ts`, the DraftGuru
  pre-check). With 0 rows it changes nothing; dropping it could clear a flag wrongly.
- Migration 072 and its unique index: published history.

**Not adopted.** Migration 122 (`claude/c24-426-schema`): not merged and not renumbered. The local branches and private bundles are kept; disposing of them is a
separate owner decision.

## Gate behaviour after finalisation

0 rows: both gates PASS. Any row: the residual-loss gate still refuses an unledgered resolution, and the count gate still warns. No gate is loosened.
