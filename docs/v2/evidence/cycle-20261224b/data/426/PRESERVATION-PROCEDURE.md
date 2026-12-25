# AFLDB-ISSUE-426: count and preserve `dob_internal_conflict` before the first promotion

**Operator-run on production, read-only on the database. Prepared and rehearsed on an isolated database with synthetic rows; production was not contacted.**
Why: the first rebuild-and-promotion removes every row of this type, and nothing files it again. After that the rows exist only in the pre-cutover backup.

Tool: [`scripts/i426-preserve.sh`](scripts/i426-preserve.sh).

## What is exported, where, and who can read it

| File | Content |
|---|---|
| `counts.txt` | counts only. The one file that may be reported or copied into the repository |
| `issues.jsonl` | one record per issue, open, resolved or reopened: the complete `data_issues` row; the player's identifiers and stored birth-date columns; every source identity; every birth-evidence row; the player's overrides and edits; the player's `dob_conflict` rows |
| `decisions.tsv` | one line per resolved row (reason included) |
| `SHA256SUMS` | sums of the three |

These four files are never edited. The owner's dispositions go in a **separate sheet** outside every export directory; it holds issue ids, hashes and the
owner's own words.

- **Place:** a new directory on the production host, `/home/<app user>/backups/afldb-426-preserve-<UTC stamp>`; directory 700, files 600.
- **Host only.** `issues.jsonl` and `decisions.tsv` hold birth dates of real people, and the disposition sheet can, in the owner's own words. None of the three ever goes into the repository, a ticket, a chat or a report. An off-host copy
  goes only where the production database backups go, with the same protection.
- **Keep** it at least as long as the pre-cutover backup. Never delete it as part of a cleanup.
- **Temporary copy:** `verify` writes the records a second time to `TMPDIR` and removes them when it ends. Killed, or cut off by a lost connection, it can leave them behind, birth dates
  included. That is why `TMPDIR` is set to `/home/<app user>/backups/afldb-426-tmp` (700), which holds nothing else; the last two lines of the procedure clear it. Host only, like the exports.

## Procedure

**Two exports are always made:** one well before the freeze (to leave time for section "If resolved decisions exist"), and one immediately before the freeze, also when the first
found no decision. The freeze and the promotion need the **freeze condition** below. Do not run
`tools/migration/enrich_birth_dates.py` after the export: it may withdraw or refresh open rows.

```bash
S=<checkout of the merge carrying this file>/docs/v2/evidence/cycle-20261224b/data/426/scripts/i426-preserve.sh
# reads AFLDB_BACKUP_DATABASE_URL from ~/projects/afldb/.env (I426_ENV to override); accepts afldb_prod only
# verify makes a temporary copy of the records, birth dates included: keep it in a directory of its own, on the host's backup side, not in /tmp
export TMPDIR=/home/$(id -un)/backups/afldb-426-tmp; install -d -m 700 "$TMPDIR" && stat -c '%a %U %n' "$TMPDIR"   # PASS: 700 and your own user
bash $S count
OUT=/home/$(id -un)/backups/afldb-426-preserve-$(date -u +%Y%m%dT%H%M%SZ)
bash $S export "$OUT"      # PASS: EXPORT-OK
bash $S verify "$OUT"      # PASS: VERIFY-OK. Exit 0: no decision exists; go on to the second export when its time comes. Exit 3: verified, and resolved decisions exist
# only after exit 3:
N=/home/$(id -un)/backups/afldb-426-dispositions/sheet.tsv
bash $S sheet "$OUT" "$N"  # once: PASS SHEET-OK. The owner then fills in columns 3 and 4 of every line (section "If resolved decisions exist")
bash $S check "$OUT" "$N"  # PASS: DISPOSITIONS-OK, exit 0

# second export, immediately before the freeze. In a new shell, first run the S=, export TMPDIR= and N= lines above again, and set OUT to the FIRST export's existing directory, typed in full:
# running the OUT=...$(date ...) line again makes a new name, and the comparison below then stops
OUT2=/home/$(id -un)/backups/afldb-426-preserve-$(date -u +%Y%m%dT%H%M%SZ)
bash $S export "$OUT2"     # PASS: EXPORT-OK
bash $S verify "$OUT2"     # PASS: VERIFY-OK, exit 0 or 3 as above
bash $S check "$OUT2" "$N" # only after exit 3 (no sheet yet, because the first export had no decision: make it now with `sheet "$OUT2" "$N"`). PASS: DISPOSITIONS-OK, exit 0
# compare the two exports, always. PASS: two different directories, no id under "missing decisions", "cmp exit 0"
if A=$(realpath -e "$OUT") && B=$(realpath -e "$OUT2") && [ "$A" != "$B" ]; then
  echo "first:  $A"; echo "second: $B"
  echo "missing decisions (ids in the first export, not in the second):"
  comm -23 <(cut -f1 "$A/decisions.tsv" | sort) <(cut -f1 "$B/decisions.tsv" | sort)
  cmp "$A/issues.jsonl" "$B/issues.jsonl"; echo "cmp exit $?"
else echo "STOP: OUT and OUT2 must be two existing, different directories; nothing was compared"; fi

# only after cmp exit 1: which records differ. Prints issue ids and the names of the changed parts, no birth date
python3 -I -c 'import json,sys
a,b=({r["issue"]["id"]:r for r in map(json.loads,open(f,encoding="utf-8"))} for f in sys.argv[1:])
for i in sorted(a.keys()|b.keys()):
    if a.get(i)!=b.get(i): print(i,"only in the first" if i not in b else "only in the second" if i not in a else "changed: "+", ".join(k for k in b[i] if a[i].get(k)!=b[i][k]))' \
  "$OUT/issues.jsonl" "$OUT2/issues.jsonl"

# the last step before the freeze, after everything above is settled
bash $S verify "$OUT2"; echo "verify exit $?"   # PASS: VERIFY-OK and the same exit (0 or 3) as before. Exit 2: something changed; export again

# at the very end, and after any verify that was interrupted (Ctrl-C, killed, connection lost), when no verify is running: remove its leftover copies.
# It prints each directory it removes; printing nothing is normal. It looks in afldb-426-tmp only, so it cannot reach an export or the sheet
find "/home/$(id -un)/backups/afldb-426-tmp" -mindepth 1 -maxdepth 1 -type d -name 'tmp.??????????' -user "$(id -un)" -print -exec rm -r -- '{}' ';'
ls -A "/home/$(id -un)/backups/afldb-426-tmp"   # PASS: prints nothing
```

**Freeze condition.** All of these, on the last export: `verify` says `VERIFY-OK`; after `verify` exit 3, `check` exits 0; no decision of the first export is missing;
the `cmp` rule is met; and `verify` of the last export, run once more as the last step, still says `VERIFY-OK`. **The `cmp` rule:** `cmp` exits 0,
or, after exit 1, the owner has looked at every record the listing names, in both exports, and has corrected the sheet where a disposition no longer fits (then `check` again). The
owner notes the date and the ids looked at in the operator's private record. Looking at the records shows birth dates: do it on the host only.
A date entered under `changed` below is itself a difference (`overrides`, `edits`, `player`); the owner confirms that it is the intended one. If anything is changed after the last
export, export again and repeat these steps; the final `verify` shows such a change (exit 2), `check` does not. The whole procedure, comparison and listing included, was rehearsed on Linux with the real tool, on a private database with synthetic rows (25 Dec 2026).

**A decision of the first export is missing from the second: STOP.** `verify` can then exit 0, so only the comparison shows it. No freeze until the cause is found (what removed or
reopened it) and the owner has decided in writing how to go on. Keep the first export and the sheet with its line, unchanged, as the record. `check` refuses that line for the new export, so
after the owner's decision use a copy of the sheet (`cp -p`, a new name) without it, and set `N` to that copy.

**The second export, immediately before the freeze,** goes to a new directory: `export`, `verify`, then `check` with **the same sheet**. `check` passes only
if the export's decisions are exactly the disposed ones, unchanged (each line carries the hash of its decision). If a decision is new, `check` prints the
line to add; if one changed, it prints the new hash, and the owner looks at that decision again. Both exports are kept. `check` alone does not allow the freeze: see the freeze condition.

**`check` does not notice a changed stored birth date.** The hash covers the decision's line in `decisions.tsv` only, not the player record. If a stored date changes between
the two exports, `check` still passes, although a `kept` disposition is about that date. That is why `cmp` is part of the freeze condition.

`verify` checks modes and sums, that the three files agree with one another, and then reads the database again: the second read must equal the export
byte for byte.

## STOP rules

- Any line starting `STOP:` (exit 2). An export that did not reach `VERIFY-OK` is not a preservation.
- An export that was interrupted, or whose `verify` did not say `VERIFY-OK`: do not compare it, whatever the comparison prints (it can print `cmp exit 0`). Set a new `OUT2` (or `OUT`) and export
  again. The incomplete directory can hold birth dates too: same protection.
- The `ls -A` after the clean-up still prints something: it was not made by `verify`. Do not delete it unseen; look at it on the host.
- `verify` exit 3 is a **success** and the expected final state when decisions exist: it stays 3 after the dispositions. What then allows the freeze is
  the freeze condition: `check` exit 0 on the last export **and** the `cmp` rule.
- `check` exit 2: no freeze and no promotion until it passes.
- The comparison prints `STOP`: `OUT` and `OUT2` are the same directory, or one does not exist. Nothing was compared; correct the variables.
- An id under "missing decisions": stop, find the cause, keep the first export and its sheet line.
- The final `verify` of the last export exits 2: something changed after the export. Export again and repeat the steps.
- `cmp` exit 1 (the two exports' records differ): no freeze and no promotion until the owner has looked at each changed record again. `cmp` exit 2 (a file could not be
  read): stop.
- `with_legacy_player_id` above 0 means the legacy pass can still file rows on that database: make sure nobody runs it before the promotion.
- `player_missing` above 0, or a column error: stop and report the counts. Production's schema has not been read, so an older column set fails closed here.

## Reading the counts

| Counts | Meaning |
|---|---|
| open 0, resolved 0, in both exports | Nothing to preserve. Keep `counts.txt` as the record; the retirement condition on preservation is met |
| open above 0, resolved 0 | No decision to lose; the `cmp` rule still applies. The export is the historical evidence. The owner looks through the open rows once before they go |
| resolved above 0 | Decisions exist: next section |

## If resolved decisions exist

For each line of the sheet the owner writes `kept`, `changed` or `closed` in column 3 and where or why in column 4 (tab-separated; the decision itself is in
`decisions.tsv` under the same issue id):

1. **`kept`: the stored date was kept.** The promotion must leave the player with the same date (compare the rebuilt candidate with `player.dob` in the
   record). If the canonical stage files the same disagreement as a `dob_conflict`, accept that one on the page after the promotion, citing the old
   issue number and reason. That decision is then in the ledger and survives later promotions.
2. **`changed`: the stored date was changed because of it.** The change survives only as a `data_overrides` row. If the record's `overrides` list has none for the
   date, enter it through the data editor **before the freeze**, so that the promotion carries it.
3. **`closed`: reopened, or no longer relevant.** The export is its record.

Once the freeze condition is met on the last export (`check` **and** the `cmp` rule), and only then, is `--acknowledge-unledgered-resolutions <count>` given at `--phase pre-cutover`. The
acknowledgement means "exported, verified, compared and disposed of", not "accepted as lost". If any decision fits none of the three, the promotion waits and the retirement is not finalised.

## Rehearsal

[`results/rehearsal.txt`](results/rehearsal.txt): private database `afldb_v2_i426_test`, six synthetic players, 3 open and 3 resolved rows (one version-1
row, one reopened, one with a corrected date). All checks passed: exact counts; the empty case; reasons with tabs, line breaks and quotation marks kept;
overrides and source identities carried; modes; refusal of another database, a reused directory, an altered file, an altered file with a recomputed
sum, a readable file, and a database changed after the export; the backup role cannot write; no `data_issues` row changed; and after deleting every
row of the type (what a promotion does) the export still held all 3 decisions and 6 records.

The dispositions were rehearsed with a filled-in sheet: an empty or partly filled sheet is refused; the filled one passes, and the export still verifies (exit
3); the same sheet passes for a second export; after one new and one changed decision it is refused, naming each; a sheet of other issues, or one inside an
export directory, is refused.

**The whole procedure on Linux, 25 December 2026.** The code block above was run with the real tool in an interactive shell, on a private database built from the 120 migrations, with synthetic players and
issues only. The changes between exports were made by SQL; the interruptions were real.

| Case | Result |
|---|---|
| Nothing changed, with and without decisions | every step passes, `cmp` 0 |
| Birth date changed between the exports | `check` still 0; `cmp` 1; the listing names the record. The same for a date entered as an override |
| Decision only in the second export, with and without an existing sheet | `check` refuses until it has its line, then passes; `cmp` 1 |
| Decision missing from the second: row deleted, or the only decision reopened | its id is listed as missing; in the second case `verify` exits 0, so only the comparison shows it |
| Export interrupted (Ctrl-C, killed, terminated, connection lost) | `verify` refuses it every time. The comparison can still print `cmp exit 0`, hence the STOP rule |
| Same directory twice, by value or by a link; `OUT` not set in a new shell, or set to a new name | `STOP`, nothing compared |
| Birth date changed after the second export | the final `verify` exits 2; `check` still 0 |
| `verify` interrupted | killed or cut off, it left its temporary copy behind. With `TMPDIR` set as above the copy stays in that directory, and the clean-up removed it and nothing else |

Directories were 700 and files 600. No output held a birth date. Checks:

- Main runs: 172 passed, 2 failed. Both failures were the leftover temporary copy, which had gone to the system's temporary directory. The `TMPDIR` line and the clean-up were added because of it.
- `TMPDIR` and clean-up runs: 63 passed, 1 failed. The failure was in the check, which read a late message of the database client as output of `ls`. That case repeated alone: 5 passed, 0 failed.

**Not covered:** production's schema and data, the real `/home/<app user>/backups` directory, the owner's own editor on the sheet (it could change the file's mode; `check` refuses anything but 600), and running as another user.
