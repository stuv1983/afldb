# DEV host maintenance: security updates, restarts and reboots (streamanator)

Status: **policy approved (Option A, owner, 24 Dec 2026); host change prepared and qualified in isolation, NOT installed**
(ISSUE-428). Installation is separately attended by the owner:
`docs/v2/evidence/cycle-20261224b/428/INSTALL-PACKET.md`. Re-checked 26 Dec 2026 after a real reboot, no drift:
`docs/v2/evidence/cycle-20261226/428/README.md`. Investigation evidence:
`docs/v2/evidence/cycle-20261224/reboot/README.md`. Production is out of scope here (its patching policy is
`docs/deployment.md` §3a "Patching and restarts").

The DEV host `streamanator` is shared: it runs AFLDB DEV (`afldb`, `caddy`, `postgresql@16-main`), the AFLDB test
workspaces and disposable clusters of every cycle, and the owner's household services (media, photo library, monitoring,
file sharing, dashboards). Any reboot or service restart affects all of them.

## 1. What runs today (read-only, 24 Dec 2026)

| Mechanism | Schedule | What it does |
|---|---|---|
| `apt-daily-upgrade.timer` → unattended-upgrades | daily 06:00 + up to 60 min | security (and `noble`) updates; needrestart restarts services it judges stale; with `Automatic-Reboot "true"` + `Automatic-Reboot-Time "03:00"` it runs `shutdown -r 03:00` whenever `/var/run/reboot-required` exists |
| `apt-auto-upgrade.timer` (owner-made) | every 48 h (~03:16) and 15 min after every boot | `apt-get -y dist-upgrade` (all origins) + autoremove with `NEEDRESTART_MODE=a`: installs kernels and restarts `afldb`, PostgreSQL and other services (13 Dec 03:17) |
| `apt-auto-reboot-if-required.timer` (owner-made) | daily 03:00, no delay | `/sbin/reboot` if `/var/run/reboot-required` exists (11 Dec 03:00) |

So a kernel installed by the 03:16 dist-upgrade is followed by a reboot at the next 03:00, from two independent triggers
(24 and 26 Dec: the unattended-upgrades schedule fired, the owner-made unit's call found a reboot already in progress). A
security update can do the same without a kernel: libc6, installed 25 Dec 06:42, rebooted the host 26 Dec 03:00. Nothing
asks whether a release sitting, deploy, restore or long test is running.

A fourth unit, `streamanator-apt-upgrade.service`, runs `apt-get upgrade` only when a person starts it from the host's
dashboard (`NEEDRESTART_MODE=l`, no timer; no run in the journal by 24 Dec). It is not gated: it is somebody's decision.

## 2. Policy (from the installation on)

Files: `deploy/host-policy/dev-streamanator/`. Everything below is decided by one root-owned script,
`streamanator-maintenance-gate`, which only answers run or skip.

1. **Security updates keep installing, daily.** No origin, timer or package is removed. unattended-upgrades is skipped only
   while live work runs (below), because a PostgreSQL package update stops the cluster itself, and only up to a hard limit; a
   hold never skips it.
2. **One reboot path, one window.** unattended-upgrades' own `Automatic-Reboot` is off. The only automatic reboot is the
   daily 03:00 window, when `/var/run/reboot-required` exists and nothing below defers it.
3. **What defers a job:**

| Condition | 03:00 reboot | 48-hourly dist-upgrade | daily security updates | `afldb`/PostgreSQL restart by needrestart |
|---|---|---|---|---|
| Maintenance hold | skip | skip | runs | left running |
| Live work (defined below) | skip | skip | skip, until 70 h after the last success | left running |
| Package manager running | skip | apt's own lock | apt's own lock | - |
| Interrupted dpkg (a half-configured kernel may not boot) | skip until repaired | runs | runs (it repairs) | - |
| State that cannot be read | skip | skip | runs | left running |

   Live work is: a release lock whose holder runs; a running `pg_restore`, `pg_dump`, `pg_dumpall` or `pg_basebackup`; or
   `node`, `python` or `R` running `deploy/release.mjs` (build, adopt, promote, rollback) or a script given by its path under
   `tools/` `aflw`, `current-season`, `db`, `maintenance`, `migration`, `rebuild`, `records` or `v2`. A script started from inside
   its own directory (`python import_x.py`) is not recognised. The 5-minute Brownlow poll is not counted: it coincides with
   every 03:00 and repeats itself.
4. **Deferral is time-limited.** One hold lasts at most 24 h from when it is written. In total, a hold or unreadable state no
   longer defers once the reboot has been pending 72 h, or the last completed dist-upgrade is 120 h old. Live work still
   does, but a lock older than 6 h, a lock whose process is gone and a process older than 12 h are leftovers, not live work.
   The gate prints when a hold will stop counting, if that is before the hold ends.
   **Security updates have a hard limit:** 70 h after the last successful run (in practice the third daily run after it), or
   when that time cannot be read, they run even during live work, with a `WARNING` in the journal and an alarm. **A
   PostgreSQL package update in that run stops the DEV cluster: a restore, importer or deploy using it fails at that moment.**
   The pending time counts from the first package that asked for a reboot, not the latest.
5. **Failed and overdue maintenance raises an alarm.** `streamanator-maintenance-check` runs hourly at :27 as `arm` and mails
   through the route the settle and disk checks already use (`/home/arm/afldb-ops/alarm-email.sh`), once per new finding and
   then daily. It alarms on: a reboot pending 30 h or more; a hold the gate ignores; a failed, stuck (3 h) or never completed
   run; a disabled timer; no completed dist-upgrade for 100 h or security run for 50 h; an interrupted dpkg; a gate that is
   missing or broken; anything it cannot read. An alarm that cannot be delivered leaves
   `streamanator-maintenance-check.service` failed in `systemctl --failed`.
6. **A pending reboot stays visible:** `/home/arm/afldb-ops/state/maintenance-status` (rewritten hourly), the gate's journal
   line each night, and the release host gate (`node deploy/release.mjs host-gate --window-min 1440`, read-only), which every
   DEV deploy preflight runs and which refuses a promote whose window contains a reboot or upgrade it can see.
7. **A broken gate fails towards visible.** If the script is missing or broken, the two owner-made units fail (systemd alone
   would skip them silently for ever) and security updates run.

Rejected alternatives (evidence in the README): a `systemd-inhibit` block lock (neither root reboot path honours it), another
`Automatic-Reboot-Time` (still ungated), an unconditional needrestart hold (defers library restarts for ever).

Limits:

- Work that starts after a job has started is not protected. The DEV deploy preflight refuses inside 120 min of one.
- Any other long job (a test run or cluster not run under `isolated-pg.ts run`, `psql -f`, an owner backup running past 03:00) needs a hold.
  `isolated-pg.ts start` returns at once and leaves only a `postgres` process, which does not count as live work.
- When the time a reboot became pending, or the last dist-upgrade, cannot be read, the total limit for holds cannot be judged:
  each hold still ends within 24 h, and the check alarms daily.
- A skipped dist-upgrade is not retried before the next 48-hourly run. To catch up sooner, run
  `sudo systemctl start apt-auto-upgrade.service` in a window you own.
- The check cannot report that the host is down or that it is itself switched off.
- **The release host gate does not read the hold, deliberately (reconsidered in c24b, kept).** With a reboot pending, a promote
  within 120 min before 03:00 is refused even under a hold. A hold can be overruled by the 72 h limit or removed meanwhile, and
  the refusal costs at most two hours; reading the hold could only turn a refusal into a promote.

## 3. Operator use (once installed)

```bash
# before a sitting or long job that may cross 03:00 or 03:16 (as arm; no sudo). One hold file: look first.
cat /run/streamanator-maintenance/hold 2>/dev/null
printf 'until=%s reason=%s\n' "$(date -d '+6 hours' +%s)" 'ISSUE-351 sitting' > /run/streamanator-maintenance/hold
# check that it counts (0 = the job would run, 1 = skipped, with the reason; read-only). A line "stops counting at" is a limit:
/usr/local/sbin/streamanator-maintenance-gate reboot; /usr/local/sbin/streamanator-maintenance-gate upgrade
# when it ends:
rm -f /run/streamanator-maintenance/hold
```

To take a pending reboot at a time of your choice: check that nothing long is running, then `sudo systemctl reboot`.

Until the host change is installed there is **no** hold: plan sittings, restores and long runs so they finish before 03:00,
or take a pending reboot first.

## 4. Long jobs and restores

A reboot kills every process: deploys, `pg_restore` into any database (a restore not run as one transaction is left
partial), disposable isolated clusters (they are not restarted), heavy-semaphore test runs and `tail -F` watchers. The AFLDB
03:10 off-host pull is a ~10 s cron job; it runs after a normal 03:00 boot (~1.5 min), and a boot slower than ~9 min makes
that day's pull miss (cron does not catch up).

## 5. When the check alarms

| Finding | Do |
|---|---|
| reboot overdue / past the 72 h limit | read the gate lines in the mail for what deferred it; finish that work and remove the hold, or reboot in a window you own |
| IGNORED hold, hold overruled | you are not protected: rewrite the hold (at most 24 h), or let the window run |
| this hold stops counting at … | the total limit ends before the hold: finish by then, or take the reboot first |
| security updates run despite live work | expected after 70 h: check that work using PostgreSQL survived (`systemctl status postgresql@16-main`), rerun it if not |
| lock or process treated as a leftover | check that it is dead; the next `release.mjs` command clears its own stale lock |
| interrupted or inconsistent package state | `sudo dpkg --configure -a`, then `sudo apt-get -f install`; confirm `dpkg --audit` prints nothing; only then reboot |
| dist-upgrade never completed or overdue | `tail /var/log/apt-auto-upgrade.log`; `sudo systemctl start apt-auto-upgrade.service` in a window you own (it may restart `afldb`) |
| unit failed or stuck, timer not active | `journalctl -u <unit> -n 50`; `sudo systemctl enable --now <timer>` |
| the gate cannot decide | rerun the installer's `verify`; reinstall or roll back |

After any reboot, planned or not, write your hold again if you still need one: `/run` starts empty, and the dist-upgrade runs
15 minutes after boot and may restart `afldb` and PostgreSQL.

After an unplanned stop in the middle of maintenance the host needs no reset: holds end at boot, a lock left by a killed
release is recognised as dead, the 48-hourly run starts again 15 min after boot, and the check reports whatever is still
half-done.
