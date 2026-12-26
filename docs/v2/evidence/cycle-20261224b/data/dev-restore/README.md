# Restoring `afldb_dev`: DEV adaptation of Procedure A (cycle 24 Dec 2026 (b), stream data)

`docs/backup-restore.md` §6 Procedure A is written for production. This is the same candidate-first order for the shared DEV database. It
closes the gap in the ISSUE-419 packet (§3 item 2: "No restore procedure for `afldb_dev` is documented") and is the last-resort rollback for
ISSUE-409. **Rehearsed on a private stand-in only. It has never been run on shared DEV, and using it there needs the owner's approval.**

Tool: [`scripts/dev-restore.sh`](scripts/dev-restore.sh). No phase drops anything.

```bash
S=<this directory>/scripts/dev-restore.sh
# 0. BEFORE the change this protects against: once just before the dump and once just after it, to two new files (an existing file is refused).
bash $S facts afldb_dev /home/arm/<ops dir>/facts-before.txt                     # PASS: FACTS-OK … ledger=120 120_data_issue_adjudications.sql
#    … take the dump …, then:
bash $S facts afldb_dev /home/arm/<ops dir>/facts-after-dump.txt && cmp /home/arm/<ops dir>/facts-before.txt /home/arm/<ops dir>/facts-after-dump.txt
#    PASS: no output from cmp. A difference means DEV was written to during the dump: dump again. (ISSUE-409's `capture` does all of this itself.)
# 1. To restore: stop every writer and prove none runs (the site is down from here to step 4).
sudo systemctl stop afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer afldb.service
systemctl is-active afldb.service afldb-settle-afl-api.service afldb-settle-afl-api-brownlow.service   # PASS: inactive three times
# 2. Restore into a new database beside the live one. The live database is not touched.
bash $S candidate <dump> <its sha256> /home/arm/<ops dir>/facts-before.txt       # PASS: CANDIDATE-OK <stamp> (fingerprint equal, … lines)
# 3. Swap. Refuses while any session is connected to either database.
bash $S swap <stamp>                                                             # PASS: SWAP-OK
# 4. Start and check.
sudo systemctl start afldb.service && curl -s --retry 30 --retry-delay 1 --retry-connrefused http://127.0.0.1:3100/api/health   # PASS: "status":"ok","database":"ok"
sudo systemctl start afldb-settle-afl-api.timer afldb-settle-afl-api-brownlow.timer
# To go back: stop as in step 1, then: bash $S unswap <stamp>
```

STOP: any other output. `CANDIDATE-DIFFERS` lists the differing lines and leaves the live database alone; do not swap until every line is explained.
Keep `afldb_dev_replaced_<stamp>` until the owner has accepted the result.

If `swap` says the first rename was **not** reversed, there is no `afldb_dev`: keep the app stopped and run the one command it prints.

**What it costs.** Everything written to `afldb_dev` after the dump is lost, administrator sessions, audit rows and settled results included (the settle timers
fetch results again on their next run). The restored database has
a new OID, so an ISSUE-409 plan or approval made before it is refused (observed). Cached pages do not follow a restore: a restart keeps the release's
prerendered files, so `/coaches` can show the undone data for up to 1 hour and `/clubs/…` and `/records/coaches` for up to 24 hours, or until the next deploy.
`candidate` and `swap` need `sudo -u postgres psql`.

**What the fingerprint covers.** Ledger; owners and grants of schemas and relations; row count of every table; constraints, triggers, functions and
indexes; sequence values. It does **not** compare row contents (the dump's SHA-256 and `pg_restore --exit-on-error` carry that) and, as in Procedure A,
`--no-comments` leaves table comments out of the restored database. It also does not cover database-level grants, per-database settings or function owners; on
24 Dec DEV had only the defaults, no such setting, and `afldb_owner` for every application function, which is what a restore produces.

## Rehearsal (24 Dec, private cluster `127.0.0.1:55931`, database named `afldb_dev`)

Source: a fresh read-only dump of shared DEV (07:11:23Z, SHA-256 `56868899…20b6c9`). Expected fingerprint: read from shared DEV itself (read-only,
308 lines), with one line adapted: the stand-in cluster's locale is `C`, DEV's `en_US.UTF-8`.

| Case | Result | Evidence |
|---|---|---|
| Restore over a database carrying the 436 ISSUE-409 rows | candidate and swapped database equal to DEV's fingerprint; 2026 coach rows 436 → 0 | [`results/rehearsal.txt`](results/rehearsal.txt) |
| `unswap` | the replaced database back, its fingerprint equal | same |
| Wrong dump digest; swap with a session connected | refused, exit 2 | same |
| Rollback of a complete ISSUE-419 writer run with decisions made on the page | 9 fingerprint lines differed before, none after | [`../419/results/verify.txt`](../419/results/verify.txt) |
| After review: the restore as the ISSUE-409 packet gives it, from the dump and `facts.txt` of its own `capture` | fingerprint equal (308 lines, nothing adapted); 2026 coach rows 436 → 0 | [`../409/results/packet-rehearsal.txt`](../409/results/packet-rehearsal.txt) |
| Existing facts file; wrong owner DSN | refused, exit 2 | [`../409/results/negatives.txt`](../409/results/negatives.txt) |
| **Simulated, not observed** (`psql` wrapped so that the chosen `ALTER DATABASE` fails): second rename failing; reversal failing too | stopped, exit 2; the printed command brings `afldb_dev` back | same |

The first attempt reported 8 differing lines. They were sort-order differences between the two locales in this tool's own fingerprint, not data; every
sort is now `COLLATE "C"`. Restore plus grants took under 40 s on the stand-in.

(26 Dec: rehearsed on a stand-in, and the health line corrected: [`cycle-20261226`](../../../cycle-20261226/data/dev-restore/README.md).)

**Not rehearsed:** the `systemctl` steps, the `curl` health check, and the sudo path. `candidate` and `swap` call `sudo -u postgres psql` inside the script; every
rehearsal replaced those calls (`DR_SU`) with the stand-in's own superuser. `packet-rehearsal.txt` leaves out some lines: see [`../409/README.md`](../409/README.md) section 3.
