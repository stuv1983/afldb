# DEV host maintenance: security updates, restarts and reboots (streamanator)

Status: **policy proposed, host change NOT installed** (c24, 24 Dec 2026). The host change is an owner decision:
`docs/v2/evidence/cycle-20261224/reboot/PROPOSED-HOST-CHANGE.md`. Investigation evidence:
`docs/v2/evidence/cycle-20261224/reboot/README.md`. Production is out of scope here (its patching policy is
`docs/deployment.md` §3a "Patching and restarts"; production configuration was not read in c24).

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
(24 Dec: the unattended-upgrades schedule fired, the owner-made unit's call found a reboot already in progress). Nothing
asks whether a release sitting, deploy, restore or long test is running.

## 2. Policy

1. **Security updates keep installing, unattended, daily.** Nothing here removes an origin, a timer or a package from
   unattended-upgrades. The owner-made dist-upgrade also stays, gated only by an explicit, time-limited hold.
2. **One reboot path, one window.** The only automatic reboot is the daily 03:00 window
   (`apt-auto-reboot-if-required.timer`), and it reboots only when `/var/run/reboot-required` exists. unattended-upgrades'
   own `Automatic-Reboot` is turned off so it cannot schedule a second, ungated reboot.
3. **No unplanned reboot during an active sitting, deploy or release operation.** Before the window acts, a root-owned
   gate (`ExecCondition=`) skips it while:
   - an operator **maintenance hold** is active (`/run/streamanator-maintenance/hold`, a line starting
     `until=<epoch>`; the `reason=<text>` after it is shown, sanitised and truncated, and never makes a hold invalid; at
     most 24 h after it was written and at most 24 h from the gate's own clock, and never if it is dated in the future;
     tmpfs, so it ends at boot), or
   - an AFLDB release operation holds `build.lock`/`links.lock` in the DEV release root (a lock older than 6 h is a crashed
     tool's leftover, and one dated in the future would never age: both are reported, not obeyed), or
   - a package manager is running.
   The same hold also skips the owner-made 48-hourly dist-upgrade (the run that restarts `afldb` and PostgreSQL).
4. **Advance notice.** Every DEV deploy preflight (`deploy/sync-dev-remote.sh` gate item 4, `release.mjs host-gate
   --window-min 120`) reports a pending reboot with its age, the next reboot-capable timer, any reboot logind already has
   scheduled and the predicted unattended-upgrades reboot, and **refuses** when one of them falls inside the window. Any
   time, read-only: `node deploy/release.mjs host-gate --window-min 1440` lists the next 24 hours (it exits 1 then, because
   the daily apt run always falls inside 24 hours; read its lines, not its exit code).
5. **Controlled maintenance window.** 03:00 daily is the window. To take a pending reboot at a time you choose instead,
   reboot by hand in a window you own (`sudo systemctl reboot`), after checking nothing long is running.
6. **Overdue restarts are detected.** The host gate warns when the running kernel is older than the newest installed one,
   and shows how long `/var/run/reboot-required` has existed. The window's gate logs `WARNING reboot pending since …` each
   night a hold defers it. No single write can hold for more than 24 h, whatever modification time the file carries; each renewal is a new,
   logged decision. If the gate itself cannot run (removed, not executable), systemd skips both units silently: the
   signs are a missing gate line in `journalctl -u apt-auto-reboot-if-required.service` and a pending-reboot age that
   keeps growing in the host gate (proposal §5).
7. **Host security is preserved.** A hold defers a kernel reboot (the host keeps running a kernel with fixed
   vulnerabilities) for at most 24 h per write, and only by someone who can already write as the operator account. Prefer
   short holds that cover the sitting only, and take a pending reboot in an owned window before a long sitting.

Why not the alternatives (detail and evidence in the README): a `systemd-inhibit` block lock is not honoured by either
root reboot path (systemctl 255 ignores inhibitors for non-interactive callers, and privileged callers may override them;
unattended-upgrades 2.9.1 calls `shutdown -r` with no inhibitor check); unattended-upgrades has no lock-file hook;
changing `Automatic-Reboot-Time` only moves the problem; an unconditional needrestart hold for `afldb`/PostgreSQL would
defer their library restarts indefinitely on DEV with no owned restart routine.

## 3. Operator use (once the host change is installed)

```bash
# before a sitting, deploy, restore or long run that may cross 03:00 (as arm; no sudo):
printf 'until=%s reason=%s\n' "$(date -d '+6 hours' +%s)" 'ISSUE-351 sitting' > /run/streamanator-maintenance/hold
# when it ends:
rm -f /run/streamanator-maintenance/hold
# what the 03:00 window would decide now (read-only; it never reboots):
sudo /usr/local/sbin/streamanator-maintenance-gate reboot; echo "exit $?"   # 0 = would reboot, 1 = skips
```

The release host gate does not read the hold: with a reboot pending, a promote within the gate window (120 min for the DEV
deploy) before 03:00 is still refused even while a hold would skip that night's reboot. That is deliberate (the gate cannot
prove the host change is installed); take the pending reboot first, or deploy outside that window.

Until the host change is installed there is **no** hold: plan sittings, restores and long runs so they finish before 03:00,
or take a pending reboot first; the DEV deploy preflight refuses a promote whose window contains a reboot it can see.

## 4. Long jobs and restores

A reboot kills every process: deploys, `pg_restore` into any database (a restore not run as one transaction is left
partial), disposable isolated clusters (they are not restarted), heavy-semaphore test runs and `tail -F` watchers. Before
starting anything that may cross 03:00: check `ls /var/run/reboot-required` and the host gate; if a reboot is pending,
set a hold (once installed) or finish first. The AFLDB 03:10 off-host pull is a ~10 s cron job; it runs after a normal
03:00 boot (~1.5 min), and a boot slower than ~9 min makes that day's pull miss (cron does not catch up).
