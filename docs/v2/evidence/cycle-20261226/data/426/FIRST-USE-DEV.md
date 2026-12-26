# ISSUE-426: first use on DEV (owner-run, read-only)

**What it does.** Counts the `dob_internal_conflict` rows on `afldb_dev` and, only if there are any, keeps a private copy of them. This issue type cannot be
accepted in the application (the page only lists it), and the pass that writes it does not run on a rebuilt database. So on DEV the first use is a **count
that should be zero**. It writes nothing to the database.

**You decide:** nothing, if the count is zero. The real use is on production, before the first rebuild-and-promotion, and needs your separate approval
([`PRESERVATION-PROCEDURE.md`](../../../cycle-20261224b/data/426/PRESERVATION-PROCEDURE.md)).

```bash
C=/home/arm/projects/afldb/docs/v2/evidence/cycle-20261224b/data/426/scripts; export I426_DB=afldb_dev      # without this the tool accepts only afldb_prod, and stops
bash $C/i426-preserve.sh count
```

PASS, all of: `database afldb_dev read_only on ledger 120_data_issue_adjudications.sql`; `internal_open 0 internal_resolved 0`; `internal_players 0`. Then open
`/admin/player-links/discrepancies`: the internal-conflict section says there is none. **Done: there is nothing to preserve on DEV.**

**If a count is not zero**, keep the rows before anybody rebuilds or promotes DEV:

```bash
# verify makes a temporary copy of the records, birth dates included: not in /tmp
export TMPDIR=/home/arm/backups/afldb-426-tmp; install -d -m 700 "$TMPDIR" && stat -c '%a %U %n' "$TMPDIR"   # PASS: 700 arm
E=/home/arm/backups/afldb-426-dev-$(date -u +%Y%m%dT%H%MZ)
bash $C/i426-preserve.sh export $E      # PASS: EXPORT-OK
bash $C/i426-preserve.sh verify $E      # PASS: VERIFY-OK, exit 0. Exit 3 = also right, and resolved decisions exist: follow "sheet" and "check" in the procedure above
# at the end, and after an interrupted verify, when none is running: remove its leftover copies (it prints what it removes; nothing is normal)
find /home/arm/backups/afldb-426-tmp -mindepth 1 -maxdepth 1 -type d -name 'tmp.??????????' -user arm -print -exec rm -r -- '{}' ';'
ls -A /home/arm/backups/afldb-426-tmp   # PASS: prints nothing
```

**STOP** on any `STOP:` line: the tool wrote nothing to the database, and an incomplete export directory must not be used. **Rollback:** none is needed; delete
only an export directory you made yourself. **Never** put an export in the repository or a report: it holds names, birth dates and reasons. Counts are safe.
