# ISSUE-419: first use on DEV (owner-run, attended)

Three commands and one decision on the page. The birth-date stage files the existing disagreements for review; you decide **one**. No stored birth
date is changed. It works on the release DEV serves now (`ef78be21`) and on this cycle's. It replaces the
[26 Dec page](../../../cycle-20261226/data/419/FIRST-USE-DEV.md); nothing here has been run on DEV.

**Answer first, and write the answers with the date in the ISSUE-419 entry of `issues.md`:**

1. May the stage run on DEV? It files 2 disagreements, **fills 92 empty birth dates** and rewrites about 13,255 evidence rows. Recommended: yes. If you defer: no first use, nothing else is affected.
2. May `afldb_dev` be restored from the backup if a STOP needs it? Everything written to DEV after the backup is then lost. Recommended: yes, for this run only. If you defer: do not start.

The DraftGuru kind is not part of this: DEV has no unlinked DraftGuru person with games.

**When:** 30 quiet minutes, not 15:45Z to 16:30Z (possible reboot), not 04:45 to 06:00 Melbourne time (settle). You need your Super Admin sign-in, and `sudo` only for the rollback.
Do not edit birth dates while `run` or `after` is working.

```bash
C=/home/arm/projects/afldb/docs/v2/evidence; F=/home/arm/afldb-419-firstuse-27dec; install -d -m 700 $F
cp $C/cycle-20261227/data/419/scripts/i419-first-use.sh $C/cycle-20261224b/data/dev-restore/scripts/dev-restore.sh $F/
D=/home/arm/backups/afldb-419-firstuse-$(date -u +%Y%m%dT%H%MZ); echo $D | tee $F/dir.txt
```

## Steps: go on only after the PASS line

```bash
bash $F/i419-first-use.sh prepare $D    # PASS: PREPARE-OK. Checks, a backup restored and compared, a dry run with the expected figures. Changes no data
bash $F/i419-first-use.sh run $D        # PASS: "filed 2, updated 0, removed 0, unchanged 0", 2 open, RUN-OK     <- the only step that changes data
```

Sign in and open **Admin → Player links → Discrepancies** (`/admin/player-links/discrepancies`), birth-date section. Compare both dates with the AFL Tables page named beside
one row. If the stored date should stand, type your real reason (10 to 1,000 characters) and press **Accept: keep the stored date**. If you cannot tell, leave both open: also a valid result.

```bash
bash $F/i419-first-use.sh after $D      # PASS: AFTER-OK one accepted (or: nothing decided); nothing was filed again
```

To take a decision back: accepted view, a reason, **Reopen this acceptance**; then `after $D` again (PASS: AFTER-OK one accepted and reopened).

## STOP

- **Any `STOP:` line, or no PASS line.** During `prepare`: nothing was changed; a new try needs a new `D=`. During or after `run`: never repeat it. Read
  `bash $F/i419-first-use.sh state`. The stage stores all or nothing: 2 open = stored, go on; 0 open = not stored, start again with a new `D=`; anything else: stop and ask.
- **The page says the outcome is not known, or gives no answer:** reload. Accepted on the page means stored, with your name and reason. Still open means not stored: decide again.
- **The page says that the evidence changed or the record is busy:** nothing was stored. Reload and read the row again.
- **The page says that the activity audit failed:** the decision and its required record are stored. Do not submit it again.

## Rollback: only with answer 2, and only to undo the stage itself

A wrong decision needs no rollback: reopen it. Undoing the stage takes the site down for a few minutes:

```bash
sudo systemctl stop afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer afldb.service
systemctl is-active afldb.service afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service    # PASS: three lines, none "active" or "activating"
bash $F/dev-restore.sh candidate $D/afldb_dev.dump $(cut -d' ' -f1 $D/SHA256SUMS) $D/facts-before.txt   # PASS: CANDIDATE-OK <stamp>
bash $F/dev-restore.sh swap <stamp>                                                                    # PASS: SWAP-OK
sudo systemctl start afldb.service
curl -s --retry 30 --retry-delay 1 --retry-connrefused http://127.0.0.1:3100/api/health; echo           # PASS: "status":"ok","database":"ok"
sudo systemctl start afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer
```

Any other output: stop there and follow the [restore procedure](../../../cycle-20261224b/data/dev-restore/README.md), which also gives `unswap`, the way back.
The backup directory holds account rows: keep it private (mode 700), and delete it when you no longer need the way back.
