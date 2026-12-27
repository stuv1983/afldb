# ISSUE-419: first use on DEV (owner-run, attended)

Three commands and one decision on the page. The birth-date stage files the existing disagreements for review; you decide **one**. No stored birth
date is changed. **Only after a release with this cycle's fixes is deployed on DEV**: the script comes with it, and it refuses an older one. It replaces the
[26 Dec page](../../../cycle-20261226/data/419/FIRST-USE-DEV.md); nothing here has been run on DEV.

**Answer first, and write the answers with the date in the ISSUE-419 entry of `issues.md`:**

1. May the stage run on DEV? It files 2 disagreements, **fills 92 empty birth dates** and rewrites about 13,255 evidence rows. Recommended: yes. If you defer: no first use, nothing else is affected.
2. May `afldb_dev` be restored from the backup if a STOP needs it? Everything written to DEV after the backup is then lost. Recommended: yes, for this run only. If you defer: do not start.

The DraftGuru kind is not part of this: DEV has no unlinked DraftGuru person with games.

**When:** 30 quiet minutes, not during or between deployments, not 15:45Z to 16:30Z (possible reboot), not 04:45 to 06:15 Melbourne time (settle). You need your Super Admin sign-in, and `sudo` only for the rollback.
Do not edit birth dates while `run` or `after` is working.

```bash
C=/home/arm/projects/afldb/docs/v2/evidence; F=/home/arm/afldb-419-firstuse-27dec; install -d -m 700 $F
cp $C/cycle-20261227/data/419/scripts/i419-first-use.sh $C/cycle-20261224b/data/dev-restore/scripts/dev-restore.sh $F/
D=/home/arm/backups/afldb-419-firstuse-$(date -u +%Y%m%dT%H%MZ); echo $D | tee $F/dir.txt
ID=FILL-IN    # the full id of the release that was deployed, from the deployment record. The script compares it with what DEV serves
```

In a new terminal, first: `F=/home/arm/afldb-419-firstuse-27dec; D=$(cat $F/dir.txt)`

## Steps: go on only after the PASS line

```bash
bash $F/i419-first-use.sh prepare $D $ID    # PASS: PREPARE-OK. Checks, a backup restored and compared, a dry run with the expected figures. Changes no data
bash $F/i419-first-use.sh run $D        # PASS: "filed 2, updated 0, removed 0, unchanged 0", 2 open, RUN-OK     <- the only step that changes data
```

Sign in and open **Admin → Player links → Discrepancies** (`/admin/player-links/discrepancies`), birth-date section. Compare both dates with the AFL Tables page named beside
one row. If the stored date should stand, type your real reason (10 to 1,000 characters) and press **Accept: keep the stored date**. If you cannot tell, leave both open: also a valid result.

```bash
bash $F/i419-first-use.sh after $D      # PASS: AFTER-OK one accepted (or: nothing decided); nothing was filed again
```

To take a decision back: accepted view, a reason, **Reopen this acceptance**; then `after $D` again (PASS: AFTER-OK one accepted and reopened).

## STOP

- **`STOP: ... is still running ... This step has not started`:** a settle job was in the way (a small one starts every 5 minutes; the script waits 2 minutes for it). Wait, then give the same command again
  (`run` and `after`: as they are; `prepare`: with a new `D=`). A `NOTE` that the last run of a settle job failed does not stop this procedure; report it separately.
- **Any other `STOP:` line, or no PASS line.** `prepare`: nothing was changed; a new try needs a new `D=`. `after`: may be repeated. `run`: once `$D/3-run.txt` exists, never repeat it (the script refuses too). Read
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

**Any other output: stop there.** The site and both timers are still off. Which database is live then:

- `candidate` stopped, or `swap` refused or put its first rename back: `afldb_dev` is the untouched old one. Start the site again with the block below.
- `swap` says that the first rename was **not** reversed: there is no `afldb_dev`. Run the one command it prints, then the block.
- The site is not healthy after `SWAP-OK`: `sudo systemctl stop afldb.service`, then `bash $F/dev-restore.sh unswap <stamp>` (PASS: UNSWAP-OK), then the block.

```bash
sudo systemctl start afldb.service
curl -s --retry 30 --retry-delay 1 --retry-connrefused http://127.0.0.1:3100/api/health; echo           # PASS: "status":"ok","database":"ok"
sudo systemctl start afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer
systemctl is-active afldb.service afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer        # PASS: active, three times
```

Then ask. Details: [restore procedure](../../../cycle-20261224b/data/dev-restore/README.md).
The backup directory holds account rows: keep it private (mode 700), and delete it when you no longer need the way back.
