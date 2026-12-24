# ISSUE-428: DEV host reboot policy completed and qualified in isolation (24 Dec 2026, c24b)

Nothing is installed. No sudo, reboot, service change or e-mail; production not contacted. Policy:
`docs/dev-host-maintenance.md`. Owner procedure: `INSTALL-PACKET.md`. Files: `deploy/host-policy/dev-streamanator/` and
`dev-streamanator-install.sh`.

## What the c24 preparation lacked, and what was added

| Gap | Now |
|---|---|
| Holds could be renewed for ever | total limit: 72 h pending (reboot), 120 h since the last dist-upgrade |
| Pending age restarted with every later package (the flag's modification time) | the flag's birth time is used (`/run` is tmpfs and records it on this kernel) |
| Restores, dumps and database tools unprotected | detected from the process list; 12 h staleness limit |
| A lock from a killed release deferred the reboot for up to 6 h | the recorded pid and start time are checked, as `release.mjs` does |
| A reboot could follow an interrupted dpkg | the window waits for the repair |
| unattended-upgrades could stop PostgreSQL mid-restore (`postgresql-16.prerm` stops the cluster) | skipped while live work runs, until 70 h after the last success; never by a hold |
| needrestart restarted `afldb`/PostgreSQL during a sitting | both left running while a hold or live work is active |
| A missing or broken gate skipped both units silently for ever | the units fail visibly; security updates still run |
| No alarm at all | hourly check through the existing `alarm-email.sh` route; an undelivered alarm leaves a failed unit |
| Install and rollback were pasted commands | one script with automatic STOP, checked against SHA-256 and host drift |

The release host gate still does not read the hold. That was reconsidered and kept: `docs/dev-host-maintenance.md` section 2, Limits.

## Host facts on 24 Dec (read-only, about 18:06-18:20 AEDT)

- As c24 recorded: timers and schedules, `Automatic-Reboot "true"` at 03:00, allowed origins, unattended-upgrades 2.9.1, needrestart 3.6,
  systemd 255.4, no needrestart policy, kernel 6.8.0-163, no reboot pending or scheduled, none of the ten target files present.
- Not recorded by c24: `streamanator-apt-upgrade.service` (14 Aug), a person-started `apt-get upgrade` from the host dashboard. No timer, no run
  in the retained journal. Not gated.
- The hashes of the seven host files the policy builds on are in the installer; any later difference stops it.

## Validation

| Section 9 case | Where shown |
|---|---|
| Normal maintenance | nothing pending: skipped; healthy check is quiet |
| Pending kernel update | proceeds with no deferral; pending clock not restarted by a later package; alarm from 30 h |
| Active deployment, active restore | live release lock, `release.mjs`, `pg_restore`, `pg_dump`, `tools/db`: all three jobs skipped |
| Valid hold | reboot and dist-upgrade skipped, security updates run |
| Expired, stale, future-dated, malformed or symlinked hold | not obeyed; an ignored hold alarms |
| Hold beyond the total limit | overruled, with an alarm; live work still protected |
| Unreadable state | defers until the limit, and alarms |
| Interrupted maintenance | dead lock ignored at once; half-configured dpkg blocks the reboot and alarms; an uncompleted dist-upgrade alarms after a boot |
| Alarm failure | exit 4 (3 with no route, 5 with no state directory), retried hourly, never recorded as sent |

- `tests/deploy-release.test.ts` (fake root; stubbed `ps`, `pgrep`, `dpkg`, `systemctl`; `reboot`, `shutdown` and `apt-get` stubs that must never be called).
- `qualify.sh` on streamanator, output in `qualify-output.txt`: 51 passed, 0 failed, exit 0. Installer lifecycle in a fake root holding copies of
  the real host files (rollback restores the exact before-state), `systemd-analyze verify` and `calendar`, the exact `ExecCondition=` strings run by
  the real systemd in the operator's user manager around `/bin/echo`, and a live read-only run. During that run the gate correctly reported
  another stream's work as live.
- Full suite at `51eec882` (streamanator, Node 22.23.2; later commits change documentation only): typecheck exit 0; lint gate
  exit 0 (ratchet, 338 of 338); database-free suite 14,995 passed, 0 failed, 24 skipped (the 24 listed in `docs/testing.md`), exit 0.

## Review round 1 (`1effe73a`, MERGE-WITH-FIXES: 3 MED, 5 LOW), all fixed

| Finding | Fix |
|---|---|
| M1 live work could postpone security updates without a total limit | limit of 70 h after the last success, so the third daily run proceeds; an unreadable stamp counts as past the limit; warned and alarmed |
| M2 directly run Python tools not detected | `node`, `python` and `R` running a script under the listed `tools/` directories; the Brownlow poll's unit is excluded because it coincides with 03:00 |
| M3 a hold was confirmed that would be overruled before the window | the gate prints when it stops counting |
| L1 leading-zero `until` | not a valid hold |
| L2 rollback refused after a truncated install | each file is written under a temporary name and moved into place |
| L3 no time limit on the gate | `timeout 60` in every caller; a lock that is not a regular file is not read |
| L4 viewers of apt's scripts looked like a package manager | the pattern requires the interpreter |
| L5 packet block unsafe to paste; silent rollback failure | `sudo -i` has its own block; a failed timer disable prints STOP |

Not shown in isolation: real root installation, a real 03:00 window, and delivery of a real mail from the unit. Section 4 of the packet covers them.
