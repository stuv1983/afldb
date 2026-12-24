# ISSUE-428 owner packet: DEV host maintenance policy on streamanator

**Status: PREPARED, NOT INSTALLED. Attended by the owner; DEV host only.** The owner approved Option A as the policy on
24 Dec 2026 and kept the installation separately attended. Policy and limits: `docs/dev-host-maintenance.md`. Qualification:
`README.md` beside this file.

- **Changes:** ten new files. No existing file is replaced, no service is restarted, nothing reboots.
- **Time:** about 10 minutes, outside 02:30-07:30 host time, with no deploy, restore or sitting running.
- **Undo:** `rollback` (section 5) at any point.

**STOP rule for every step:** the script prints `STOP` and exits 10 when something is not as expected. Do not work around it and
do not continue. After `install` has started, run `rollback`; before that, nothing has changed. Send back the output.

## 1. Files and SHA-256

Installer (`deploy/host-policy/`) and the manifest of the ten files:

```text
d77f36aa88a8c12d014be815f8a4370ab40785e14fd78b5596ff6a050873eeb7  dev-streamanator-install.sh
820395c5115772f5755433b7e9b7a35f6c6c8a5783ef23b0a5c1df94042b2012  SHA256SUMS
```

The ten files (`deploy/host-policy/dev-streamanator/`):

```text
bb6bd9e871449ab4d488850ec4c0f80072f4a13023f2f2c43aea50d24550fe4a  apt-52-streamanator-no-auto-reboot.conf
a06b939129b994e10131fde34c2522c42e64ae23996e0cd803adc5bbaee9a49b  apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf
bbe40fe37ae78809aa68becbc6baabeb5b2337e6469eeb45d120d41c345617a3  apt-auto-upgrade.service.d/50-maintenance-gate.conf
eaa32c3607b1d94a058589e6fd7c43709bd8064f9b89acc31fc3ec69eb316879  apt-daily-upgrade.service.d/50-maintenance-gate.conf
0ace227689a76c5ab6ad13301ae1f8413172af18026c85e370f9495c35e609ce  needrestart-streamanator.conf
4dfeefb283095c46063c2abcf0f80871019b7d2ab9165c0868fd44fdfd1fab45  streamanator-maintenance-check
0d916a3ea9973abf89bbca81366228462c707abb1a3a414140bc98b95f655e05  streamanator-maintenance-check.service
11c40d7c570342767b33a2c4746c8e7b1e57da23fd085503584934dcf02d331f  streamanator-maintenance-check.timer
b9ed4bb5f2e39fc479c851106c68440b2057cbe3a656073a376af1ea1243a1ec  streamanator-maintenance-gate
d9b3aa7cc9cd988cd09889f4af6624ec2783c4c9858ce7e93e9110941ebefea5  streamanator-maintenance.tmpfiles.conf
```

| File | Installed as (root:root) |
|---|---|
| `streamanator-maintenance-gate` | `/usr/local/sbin/` 0755 |
| `streamanator-maintenance-check` | `/usr/local/sbin/` 0755 |
| `streamanator-maintenance.tmpfiles.conf` | `/etc/tmpfiles.d/streamanator-maintenance.conf` |
| `apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf` | the same path under `/etc/systemd/system/` |
| `apt-auto-upgrade.service.d/50-maintenance-gate.conf` | the same path under `/etc/systemd/system/` |
| `apt-daily-upgrade.service.d/50-maintenance-gate.conf` | the same path under `/etc/systemd/system/` |
| `needrestart-streamanator.conf` | `/etc/needrestart/conf.d/50-streamanator-maintenance.conf` |
| `streamanator-maintenance-check.service`, `.timer` | `/etc/systemd/system/` |
| `apt-52-streamanator-no-auto-reboot.conf` | `/etc/apt/apt.conf.d/52-streamanator-no-auto-reboot` |

## 2. Prepare a root-owned copy

`REV` is the merged commit you reviewed. The copy is root-owned so that nothing can change between the check and the installation.

```bash
sudo -i
REV=<full merged commit SHA>
umask 077; mkdir /root/afldb-428 && cd /root/afldb-428
git clone --quiet --no-checkout https://github.com/stuv1983/afldb.git repo
git -C repo archive "$REV" deploy/host-policy | tar -x
cd deploy/host-policy
sha256sum dev-streamanator-install.sh dev-streamanator/SHA256SUMS
```

Expected: the first two hashes in section 1. **STOP** if either differs.

## 3. Preflight and install

```bash
bash dev-streamanator-install.sh preflight; echo "exit $?"
```

Expected: only `ok` lines, `preflight: GO`, `exit 0`. It stops on: another host; a target file that already exists; an owner-made
unit, `apt-auto-upgrade.sh` or `50unattended-upgrades` that differs from the version qualified on 24 Dec; a maintenance job, deploy or
restore running; a scheduled shutdown; 02:30-07:30; a missing alarm route. On a scheduled shutdown, decide first: let it
happen, or cancel it with `shutdown -c`, then rerun.

```bash
bash dev-streamanator-install.sh install; echo "exit $?"
```

Expected: the preflight again, `before-state saved in /var/backups/streamanator-maintenance-<UTC>` (the effective apt configuration and
copies of the units and files the policy builds on), ten `installed` lines, `install: DONE`, `exit 0`. **STOP** on
`install: FAILED part-way` or any other exit: run section 5.

## 4. Verify

```bash
bash dev-streamanator-install.sh verify; echo "exit $?"      # only ok lines, "verify: PASS", exit 0
bash dev-streamanator-install.sh test-alarm; echo "exit $?"  # "test-alarm: SENT", exit 0: confirm the mail arrived
systemctl start streamanator-maintenance-check.service; echo "exit $?"   # exit 0
cat /home/arm/afldb-ops/state/maintenance-status             # "DEV host maintenance OK on streamanator ..."
systemctl list-timers 'apt*' 'streamanator-maintenance*' --no-pager      # apt times as before, plus hourly :27
```

- `verify` writes a 10-minute test hold and removes it; if you already have a hold it leaves that alone.
- `ATTENTION` in the status file is a finding, not an installation fault: section 5 of `docs/dev-host-maintenance.md`.
- **STOP** if `verify` stops (roll back), or if the test mail does not arrive (the policy works, but an overdue reboot would
  then show only in `systemctl --failed`: repair the route or roll back).
- Never test with `systemctl start apt-auto-reboot-if-required.service`: with a reboot pending it reboots.

Then, over the next days (read-only, as arm; ISSUE-428 closes on this evidence):

```bash
journalctl -u apt-auto-reboot-if-required.service -u apt-auto-upgrade.service -u apt-daily-upgrade.service --since -3d --no-pager | grep maintenance-gate
grep -c 'Shutdown msg' /var/log/unattended-upgrades/unattended-upgrades.log   # does not grow
```

Expected: a `PROCEED` or `SKIP` line for every run, and at the first pending reboot one 03:00 reboot after `PROCEED`.

## 5. Reversal

```bash
cd /root/afldb-428/deploy/host-policy && bash dev-streamanator-install.sh rollback; echo "exit $?"
```

Expected: `removed` for each file, `ok    Automatic-Reboot "true" again`, `rollback: DONE`, `exit 0`. The host is then as before,
**including the ungated 03:00 reboots**. It refuses, and removes nothing, if an installed file was edited afterwards; compare that
file and decide. Left behind on purpose: the before-state in `/var/backups`, and `maintenance-status`, `maintenance-alerted` and
`alarms.log` in `/home/arm/afldb-ops/state`.

When finished: `rm -r /root/afldb-428` (keep it while you may still want `rollback`).
