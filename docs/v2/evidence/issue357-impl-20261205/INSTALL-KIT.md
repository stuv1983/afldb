# ISSUE-357 install kit: ISR prune job and pulled disk alarm (PREPARED; NOT INSTALLED; needs a separate owner approval)

Implements the owner-approved operating proposal P1–P11 (5 Dec 2026, for implementation and review only:
`docs/v2/evidence/open-issues-pass-20261205/ISSUE-357-OPERATING-PROPOSAL.md`, records PR #15). Nothing here has run on
production. **The beta gate stays on** throughout; retiring it needs the proposal's §5 acceptance and an owner record.

Take every file from one checkout of the merge commit of the implementation PR, and record its sha256 at install time.

| File (repository) | Installed as | Host |
|---|---|---|
| `tools/maintenance/prune-not-found.sh` (batched in this PR, sha256 `04e0c6a0…99fe2`) | `/home/arm/afldb-ops-prod/prune-not-found.sh` | production |
| `deploy/afldb-isr-prune.sh` | `/home/arm/afldb-ops-prod/afldb-isr-prune.sh` | production |
| `deploy/afldb-disk-status.sh` | `/home/arm/afldb-ops-prod/afldb-disk-status.sh` (forced command) | production |
| `deploy/afldb-isr-prune.service`, `deploy/afldb-isr-prune.timer` | `/etc/systemd/system/` | production (sudo) |
| `deploy/afldb-isr-prune.service.d/phase-b-delete.conf` | `/etc/systemd/system/afldb-isr-prune.service.d/` | production, **Phase B only** |
| `deploy/afldb-disk-check.sh` | `/home/arm/afldb-ops/afldb-disk-check.sh` | streamanator |

## 1. Before installing (production, read-only, as `arm`)

Measure the baselines P10 says are not yet recorded for production, so the thresholds can be confirmed or amended:

```
d=$(readlink /proc/$(systemctl show afldb.service -p MainPID --value)/cwd)/.next/standalone/.next/server/app
echo "$d"; find "$d" -type f | wc -l; du -sm "$d"; df -Pk "$d" | tail -1
```

If the file count is near or above 30,000 or the size near 2 GiB, set `AFLDB_DISK_MAX_APP_FILES` / `AFLDB_DISK_MAX_APP_MIB`
in the forced command (step 4) to the owner's amended values instead of shipping a permanently LOW alarm.

## 2. Production files (as `arm`, no sudo)

```
install -d -m 700 /home/arm/afldb-ops-prod /home/arm/afldb-ops-prod/state
install -m 644 tools/maintenance/prune-not-found.sh deploy/afldb-isr-prune.sh deploy/afldb-disk-status.sh /home/arm/afldb-ops-prod/
sha256sum /home/arm/afldb-ops-prod/*.sh   # prune-not-found.sh MUST be 04e0c6a07e0aef2a8fd8c0098e07b458554da08bb47c88756e267de502d99fe2
```

## 3. Units, Phase A (owner, sudo)

```
sudo install -m 644 -o root -g root deploy/afldb-isr-prune.service deploy/afldb-isr-prune.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemd-analyze verify /etc/systemd/system/afldb-isr-prune.service /etc/systemd/system/afldb-isr-prune.timer
sudo systemctl start afldb-isr-prune.service; systemctl show afldb-isr-prune.service -p Result -p ExecMainStatus
journalctl -u afldb-isr-prune -n 3 --no-pager
```

Expect `Result=success ExecMainStatus=0` and one line
`afldb-isr-prune: mode=dry-run rc=0 elapsed_s=N target=/home/arm/afldb-releases/releases/<running id>/.next/standalone/.next/server/app | would delete (dry run): entries=N disk_KiB=K`.
The `<running id>` must be the release `afldb.service` runs (`readlink /proc/<MainPID>/cwd`). **This first manual run is the
first test of the unit's sandbox** (`ProtectSystem=strict`, `ProtectHome=read-only`, `ReadWritePaths=`): the DEV trial ran
under a user manager, which cannot apply it (218/CAPABILITIES). Any other result: stop, do not enable the timer.
Then: `sudo systemctl enable --now afldb-isr-prune.timer; systemctl list-timers afldb-isr-prune.timer`.

## 4. Pulled disk alarm (P9)

streamanator, as `arm`: `ssh-keygen -t ed25519 -N '' -C afldb-disk-status -f ~/.ssh/afldb_disk_status`, then
`install -m 700 deploy/afldb-disk-check.sh /home/arm/afldb-ops/afldb-disk-check.sh`.
Production, as `arm`, append exactly one line to `~/.ssh/authorized_keys` (the public key from streamanator):

```
command="/bin/sh /home/arm/afldb-ops-prod/afldb-disk-status.sh",restrict ssh-ed25519 <key> afldb-disk-status
```

streamanator, first manual run: `sh /home/arm/afldb-ops/afldb-disk-check.sh; echo rc=$?` → expect `rc=0` and
`rc=0 AFLDB_DISK_STATUS OK …` in `/home/arm/afldb-ops/state/disk-check.log`. Then the hourly line (`crontab -e`, keep the
existing lines; minute 47, away from the settle check's 17):

```
47 * * * * AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh' /bin/sh /home/arm/afldb-ops/afldb-disk-check.sh
```

**Delivery test (§5 item 5; a log line is not delivery):**
`AFLDB_PROD_SSH=arm@afldb-disk-test.invalid AFLDB_ALARM_CMD='/bin/sh /home/arm/afldb-ops/alarm-email.sh' sh /home/arm/afldb-ops/afldb-disk-check.sh`
(no production contact) and the owner confirms the email **arrives**.

## 5. Phases and acceptance

- **Phase A (P6):** 14 days as installed (dry run). Per run, the journal line carries entries, KiB and `elapsed_s`:
  `journalctl -u afldb-isr-prune --since -14d -o cat | grep '^afldb-isr-prune:'`.
- **Phase B (P7), separate owner decision:**
  `sudo install -D -m 644 deploy/afldb-isr-prune.service.d/phase-b-delete.conf /etc/systemd/system/afldb-isr-prune.service.d/phase-b-delete.conf && sudo systemctl daemon-reload`;
  at least 7 consecutive days of `rc=0` lines with `mode=delete`. Back to Phase A: remove the drop-in, daemon-reload.
- §5 items 3 (seeded beta-cookie 404s removed and still 404) and 4 (`release.mjs` VERIFY PASS after a prune) are run on
  production during Phase B. Item 2 (timed cleanup) is the DEV trial in `README.md` here.

## 6. Rollback (P11)

`sudo systemctl disable --now afldb-isr-prune.timer`; remove the streamanator cron line and the `afldb-disk-status`
`authorized_keys` line; keep or restore the beta gate. Deleted entries regenerate on the next request; nothing to restore.
