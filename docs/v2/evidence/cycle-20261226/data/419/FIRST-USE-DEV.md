# ISSUE-419: first use on DEV (owner-run)

**What it does.** Runs the birth-date stage once on `afldb_dev`, which files the existing disagreements for review, then you decide **one** of them on the
page. It never changes a stored birth date. Nothing here has been run on DEV. This page replaces sections 3 to 8 of the
[24 Dec packet](../../../cycle-20261224/open-issues/419-dev-first-use/DEV-FIRST-USE-PACKET.md) for the birth-date kind.

## You decide first

| | Question | Recommendation | If you defer |
|---|---|---|---|
| 1 | May the stage run on DEV? Besides filing 2 disagreements it **fills 92 empty birth dates** and rewrites about 13,255 evidence rows | Yes: it fills only empty dates, and the backup below undoes it | No first use; nothing else is affected |
| 2 | May `afldb_dev` be restored from the backup below if a STOP needs it? Everything written to DEV after the backup is then lost | Yes, limited to this run | Do not start: there would be no way back |
| 3 | O-419-DEV-1/-2: the DraftGuru (backlog) kind | Skip it. DEV has no backlog person, so it would show nothing, and its gate refuses | Same as skipping |

**Record your answers to 1 and 2, with the date, in the ISSUE-419 entry of `issues.md` before `pre`.** The script does not ask for them.

## Before

- The DEV release contains `claude/c1226-data` (`pre` checks this). Take 30 quiet minutes, not 15:45Z–16:30Z (possible reboot) and not 04:45–06:00 Melbourne time (daily settle).
- You need your own Super Admin sign-in and `sudo` on streamanator (`sudo` only for the rollback).

```bash
C=/home/arm/projects/afldb/docs/v2/evidence; F=/home/arm/afldb-419-firstuse-26dec; install -d -m 700 $F
cp $C/cycle-20261226/data/419/scripts/i419-first-use.sh $C/cycle-20261224b/data/dev-restore/scripts/dev-restore.sh $F/
D=/home/arm/backups/afldb-419-firstuse-$(date -u +%Y%m%dT%H%MZ); echo $D | tee $F/dir.txt
```

## Steps: one at a time, each only after the PASS line of the one before

```bash
bash $F/i419-first-use.sh pre           # PASS: PRE-OK release …, ledger 120, no discrepancy and no decision yet
bash $F/i419-first-use.sh backup $D     # PASS: BACKUP-OK … tables equal
bash $F/i419-first-use.sh dry $D        # PASS: DRY-OK, and: fill 92, disagree 2 (players 11043 and 6330), page-conflict 0
bash $F/i419-first-use.sh run $D        # PASS: "filed 2, updated 0, removed 0, unchanged 0", RUN-OK          <- the only step that changes data
bash $F/i419-first-use.sh state         # PASS: row "after run" of the table
```

Then sign in, open **Admin → Player links → Discrepancies** (`/admin/player-links/discrepancies`), birth-date section. Read both dates and the AFL
Tables page named beside one row. If the stored date should stand, type your real reason (10 to 1,000 characters) and press **Accept: keep the stored date**. If you cannot tell, leave
both open: that is a valid result, and the first use then ends here.

```bash
bash $F/i419-first-use.sh state         # PASS: row "after accepting one"
bash $F/i419-first-use.sh again $D      # PASS: "filed 0, updated 0, removed 0, unchanged 1", AGAIN-OK
```

To take the decision back, open the accepted view, type a reason, press **Reopen this acceptance**, and run `state` once more.

| `state` | dob_conflict open / accepted | ledger accepted / reopened | players disputed | flags that disagree |
|---|---|---|---|---|
| after run | 2 / 0 | 0 / 0 | 2 | 0 |
| after accepting one | 1 / 1 | 1 / 0 | 1 | 0 |
| after reopening it | 2 / 1 (the reopened row stays as history) | 1 / 1 | 2 | 0 |

## STOP

- Any line starting `STOP:`, or no PASS line. Do not repeat `run`: read `state`, which shows whether anything was stored (the stage commits all or nothing).
- `dry` shows other players, more than 2 disagreements, or a fill far from 92: find out why before `run`.
- The page says the evidence changed or the decision is busy: nothing was stored. Reload and read the row again.
- The page says the connection was lost and the outcome is **not known**: reload and look at the row. If it shows as accepted, it is stored.
- The page says a decision was recorded **but its activity audit failed**: it is stored. Do not submit it again.

**After an interrupted `run`** (connection lost, killed): wait until no `enrich_birth_dates_afltables.py` process is left, then read `state`.

- Row "after run": it was stored. Go on from there; do not run it again.
- 0 open, 0 accepted, 0 in the ledger: nothing was stored. Set a **new** backup directory (`D=…` in "Before") and do every step again from `pre`. The old
  directory refuses a second `run` on purpose.
- Anything else: stop and ask.

## Rollback (only with decision 2, and only if the stage's own changes must go)

A wrong decision needs no rollback: reopen it. To undo the run, the site goes down for a few minutes:

```bash
sudo systemctl stop afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer afldb.service
systemctl is-active afldb.service afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service    # PASS: three lines, none "active" or "activating"
bash $F/dev-restore.sh candidate $D/afldb_dev.dump $(cut -d' ' -f1 $D/SHA256SUMS) $D/facts-before.txt   # PASS: CANDIDATE-OK <stamp>
bash $F/dev-restore.sh swap <stamp>                                                                    # PASS: SWAP-OK
sudo systemctl start afldb.service
curl -s --retry 30 --retry-delay 1 --retry-connrefused http://127.0.0.1:3100/api/health; echo           # PASS: "status":"ok","database":"ok"
sudo systemctl start afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer
```

Any other output, `CANDIDATE-DIFFERS`, a refused `swap` or a failed health check: stop there and follow the
[restore procedure](../../../cycle-20261224b/data/dev-restore/README.md), which also gives `unswap`, the way back to the database as it was before the swap.
