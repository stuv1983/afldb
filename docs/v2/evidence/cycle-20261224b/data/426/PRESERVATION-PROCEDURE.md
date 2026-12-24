# AFLDB-ISSUE-426: count and preserve `dob_internal_conflict` before the first promotion

**Operator-run on production, read-only on the database. Prepared and rehearsed on an isolated database with synthetic rows; production was not contacted.**
Why: the first rebuild-and-promotion removes every row of this type, and nothing files it again. After that the rows exist only in the pre-cutover backup.

Tool: [`scripts/i426-preserve.sh`](scripts/i426-preserve.sh).

## What is exported, where, and who can read it

| File | Content |
|---|---|
| `counts.txt` | counts only. The one file that may be reported or copied into the repository |
| `issues.jsonl` | one record per issue, open, resolved or reopened: the complete `data_issues` row; the player's identifiers and stored birth-date columns; every source identity; every birth-evidence row; the player's overrides and edits; the player's `dob_conflict` rows |
| `decisions.tsv` | one line per resolved row (reason included), with an empty `owner_disposition` column |
| `SHA256SUMS` | sums of the three |

- **Place:** a new directory on the production host, `/home/<app user>/backups/afldb-426-preserve-<UTC stamp>`; directory 700, files 600.
- **Host only.** The last three files hold birth dates of real people. They never go into the repository, a ticket, a chat or a report. An off-host copy
  goes only where the production database backups go, with the same protection.
- **Keep** it at least as long as the pre-cutover backup. Never delete it as part of a cleanup.

## Procedure

When: once well before the freeze (to leave time for section "If resolved decisions exist"), and again immediately before the freeze. Do not run
`tools/migration/enrich_birth_dates.py` after the export: it may withdraw or refresh open rows.

```bash
S=<checkout of the merge carrying this file>/docs/v2/evidence/cycle-20261224b/data/426/scripts/i426-preserve.sh
# reads AFLDB_BACKUP_DATABASE_URL from ~/projects/afldb/.env (I426_ENV to override); accepts afldb_prod only
bash $S count
OUT=/home/$(id -un)/backups/afldb-426-preserve-$(date -u +%Y%m%dT%H%M%SZ)
bash $S export "$OUT"      # PASS: EXPORT-OK
bash $S verify "$OUT"      # PASS: VERIFY-OK, exit 0. Exit 3: verified, but resolved decisions exist
```

`verify` checks modes and sums, that the three files agree with one another, and then reads the database again: the second read must equal the export
byte for byte.

## STOP rules

- Any line starting `STOP:` (exit 2). An export that did not reach `VERIFY-OK` is not a preservation.
- `verify` exit 3: no freeze and no promotion until every line of `decisions.tsv` has a disposition.
- `with_legacy_player_id` above 0 means the legacy pass can still file rows on that database: make sure nobody runs it before the promotion.
- `player_missing` above 0, or a column error: stop and report the counts. Production's schema has not been read, so an older column set fails closed here.

## Reading the counts

| Counts | Meaning |
|---|---|
| open 0, resolved 0 | Nothing to preserve. Keep `counts.txt` as the record; the retirement condition on preservation is met |
| open above 0, resolved 0 | No decision to lose. The export is the historical evidence. The owner looks through the open rows once before they go |
| resolved above 0 | Decisions exist: next section |

## If resolved decisions exist

The owner records one disposition per line of `decisions.tsv`:

1. **The stored date was kept.** The promotion must leave the player with the same date (compare the rebuilt candidate with `player.dob` in the
   record). If the canonical stage files the same disagreement as a `dob_conflict`, accept that one on the page after the promotion, citing the old
   issue number and reason. That decision is then in the ledger and survives later promotions.
2. **The stored date was changed because of it.** The change survives only as a `data_overrides` row. If the record's `overrides` list has none for the
   date, enter it through the data editor **before the freeze**, so that the promotion carries it.
3. **Reopened, or no longer relevant.** The export is its record.

Only then is `--acknowledge-unledgered-resolutions <count>` given at `--phase pre-cutover`. The acknowledgement means "exported, verified and disposed of",
not "accepted as lost". If any decision fits none of the three, the promotion waits and the retirement is not finalised.

## Rehearsal

[`results/rehearsal.txt`](results/rehearsal.txt): private database `afldb_v2_i426_test`, six synthetic players, 3 open and 3 resolved rows (one version-1
row, one reopened, one with a corrected date). All checks passed: exact counts; the empty case; reasons with tabs, line breaks and quotation marks kept;
overrides and source identities carried; modes; refusal of another database, a reused directory, an altered file, an altered file with a recomputed
sum, a readable file, and a database changed after the export; the backup role cannot write; no `data_issues` row changed; and after deleting every
row of the type (what a promotion does) the export still held all 3 decisions and 6 records.
