# Restoring `afldb_dev`: the steps that were not rehearsed on 24 Dec

The tool is unchanged: [`dev-restore.sh`](../../../cycle-20261224b/data/dev-restore/scripts/dev-restore.sh). The rollback commands in
[`../419/FIRST-USE-DEV.md`](../419/FIRST-USE-DEV.md) were run line by line on a private stand-in. Transcript: [`../results/standin.txt`](../results/standin.txt).

**The stand-in.** A private PostgreSQL 16 cluster whose superuser is `postgres` over a peer socket; a fresh read-only dump of `afldb_dev` restored into a
database really named `afldb_dev`; the release DEV serves (`a654b3836a3d-mDnU2GK8vzyCLKgdwG1p2`) run as a systemd **user** unit on a loopback port. Two small
wrappers received the script's own `sudo -u postgres psql ...` and `sudo systemctl ...` commands; anything else was refused.

| Step, not rehearsed on 24 Dec | Result on the stand-in |
|---|---|
| `sudo systemctl stop` of the two timers and the app | app and both settle services `inactive` |
| `sudo -u postgres psql` inside `candidate` and `swap` | `CANDIDATE-OK` (fingerprint equal, 308 lines), `SWAP-OK` |
| `swap` while the app is connected | refused, exit 2, nothing renamed |
| The app starts on the restored database | health `ok`; `/`, `/players`, `/admin/login`, `/clubs` all 200; the run's changes gone; fingerprint equal to the backup's |
| `unswap` | `UNSWAP-OK`, the replaced database is back with its rows |
| The 24 Dec health line, straight after `systemctl start` | **failed 3 of 3 (curl exit 7)**: the app was not listening yet. With `--retry ... --retry-connrefused` it passed every time. Corrected in the 24 Dec README |

**Still not executed anywhere:** real `sudo` and the operating-system user `postgres`; the real system units, timers and port 3100; the real `afldb_dev` and its
cluster. Only the owner can run those, and only as an approved rollback.
