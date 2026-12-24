# c24 stream H — DEV host automatic reboots: read-only investigation (24 Dec 2026)

Host: DEV `streamanator` (Ubuntu 24.04.5 LTS). Read-only as the operator account (groups include `adm`, so the journal
and `/var/log` were readable without sudo). No configuration was changed, nothing was restarted, no sudo was used.
Production was **not** contacted (no production contact this cycle); its configuration is not known from this work. The
last read-only production record (2026-11-14, `docs/deployment.md` §3a) found no `Automatic-Reboot` and stock needrestart.

Probes run at ~07:07-07:25 AEDT 24 Dec (20:07-20:25Z 23 Dec): `journalctl --list-boots`, time-windowed `journalctl`,
`systemctl list-timers --all`, `systemctl cat/show`, `apt-config dump`, `/etc/apt/apt.conf.d/*`, `/etc/needrestart/*`,
`/usr/bin/unattended-upgrade`, `/usr/sbin/needrestart`, `/var/log/unattended-upgrades/*`, `/var/log/apt/history.log*`,
installed man pages, `systemd-inhibit --list`, `docker ps` (names only). Raw outputs stayed on the host.

## 1. State now

- Running kernel `6.8.0-163-generic`; installed images 6.8.0-155 and 6.8.0-163. `/var/run/reboot-required`: **absent**.
  No scheduled shutdown (`/run/systemd/shutdown/scheduled` absent).
- Versions: unattended-upgrades 2.9.1+nmu4ubuntu1, needrestart 3.6-7ubuntu4.6, systemd 255.4-1ubuntu8.19, apt 2.8.4ubuntu0.1.
- Boots: `-2` 10 Dec 02:01 → 11 Dec 03:00:54; `-1` 11 Dec 03:01:37 → 24 Dec 03:00:49; `0` from 24 Dec 03:01:27 (AEDT).

## 2. The three mechanisms

**(1) unattended-upgrades** (`apt-daily-upgrade.timer`: `OnCalendar=*-*-* 6:00`, `RandomizedDelaySec=60m`,
`Persistent=true`; `apt-daily.timer` 06:00/18:00 + 12 h for downloads). `/etc/apt/apt.conf.d/20auto-upgrades`:
`APT::Periodic::Unattended-Upgrade "1"`. `/etc/apt/apt.conf.d/50unattended-upgrades`: line 94
`Unattended-Upgrade::Automatic-Reboot "true";`, line 103 `Unattended-Upgrade::Automatic-Reboot-Time "03:00";`,
`Automatic-Reboot-WithUsers` commented (default true). Allowed origins: `noble`, `noble-security`, ESM apps/infra
security; empty blacklist. `/usr/bin/unattended-upgrade` lines 1654-1685 (`reboot_if_requested_and_needed`): if
`/var/run/reboot-required` exists and Automatic-Reboot is true (and, when WithUsers is false, nobody is logged in), it
runs `/sbin/shutdown -r <Automatic-Reboot-Time>`. There is no inhibitor, lock-file or hook check.
Log, 23 Dec: `06:53:20 INFO No packages found that can be upgraded unattended` … `WARNING Found /var/run/reboot-required,
rebooting` … `Shutdown msg: b"Reboot scheduled for Thu 2026-12-24 03:00:00 AEDT, use 'shutdown -c' to cancel."`. The same
pair appears on 4 Sep, 11 Sep, 24 Sep, 1 Oct, 10 Oct, 20 Nov, 3 Dec, 6 Dec and 23 Dec.

**(2) `apt-auto-upgrade.timer`** (owner-made, `/etc/systemd/system/`): `OnBootSec=15min`, `OnUnitActiveSec=48h`,
`Persistent=true` → `apt-auto-upgrade.service` → `/usr/local/sbin/apt-auto-upgrade.sh`: `DEBIAN_FRONTEND=noninteractive`,
`NEEDRESTART_MODE=a`, `apt-get update`, `apt-get -y -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold
dist-upgrade`, `apt-get -y autoremove`, log `/var/log/apt-auto-upgrade.log`. Runs at ~03:16 every second day and 15 min
after every boot. **It installed the 6.8.0-163 kernel**: `/var/log/apt/history.log` `Start-Date: 2026-12-23 03:17:40`,
`Commandline: apt-get -y … dist-upgrade`, `Install: … linux-image-6.8.0-163-generic`. (The 23 Dec (b) record attributed
the kernel to unattended-upgrades; unattended-upgrades only scheduled the reboot.) Kernel installs by the same command:
1 Oct, 13 Oct, 7 Nov, 20 Nov, 6 Dec, 23 Dec.
needrestart: `/etc/apt/apt.conf.d/99needrestart` runs `apt-pinvoke -m u` after dpkg; `/etc/needrestart/conf.d/` holds only
the README (no local policy); `/usr/sbin/needrestart` lines 264-279: `NEEDRESTART_MODE` sets the mode, and Ubuntu mode
with no explicit `restart` resolves to `a`. `override_rc` (stock list, `needrestart.conf` lines 76-146) is honoured in
mode `a` (lines 1092-1101) and names neither `afldb` nor PostgreSQL. Journal 13 Dec 03:17:24 (`apt-auto-upgrade.sh`):
`Restarting services... systemctl restart afldb.service aqualog.service fwupd.service multipathd.service nmbd.service
packagekit.service postgresql@16-main.service smartmontools.service smbd.service streamanator-dashboard.service`;
`afldb` stopped/started 03:17:24-29, PostgreSQL 03:17:24-27. PostgreSQL also restarted 10 Dec 07:04 (run at 07:03) and
22 Dec 16:44 (an interactive `apt upgrade -y` by the operator account).

**(3) `apt-auto-reboot-if-required.timer`** (owner-made): `OnCalendar=*-*-* 03:00:00`, `Persistent=true`, no delay →
oneshot `ExecStart=/bin/bash -lc '[ -f /var/run/reboot-required ] && echo "Reboot required; rebooting." || echo "No reboot
needed."'`, `ExecStartPost=/bin/bash -lc '[ -f /var/run/reboot-required ] && /sbin/reboot || true'`. It logs daily
("No reboot needed." 15-23 Dec).

## 3. Who rebooted the host

- **24 Dec 03:00:00:** `systemd-logind: The system will reboot now!` (the reboot unattended-upgrades scheduled on 23 Dec
  06:53), then in the same second `apt-auto-reboot-if-required.service`: `Reboot required; rebooting.` and
  `reboot[…]: Call to Reboot failed: There's already a shutdown or sleep operation in progress`. So: **logind executing
  unattended-upgrades' scheduled reboot**, with the owner-made unit as a redundant second trigger, after a kernel the
  owner-made dist-upgrade installed. `afldb` stopped 03:00:00-05, PostgreSQL 03:00:05; boot 03:01:27; PostgreSQL 03:02:28,
  `afldb` 03:02:29; dist-upgrade (OnBootSec) 03:16:22-03:16:44.
- **11 Dec 03:00:15:** `apt-auto-reboot-if-required.service`: `Reboot required; rebooting.`, then logind `The system will
  reboot now!` (the owner-made unit first). Earlier unattended-upgrades schedules (for 4 Dec and 7 Dec 03:00, after
  `/var/run/reboot-required` appeared on 3 and 6 Dec) predate the boots inspected here.

## 4. Could an active deployment, restore or long test be interrupted?

Yes. At 03:00 everything stops: a DEV deploy, a `pg_restore` (left partial unless one transaction), disposable isolated
clusters (not restarted), test runs and watchers. The previous cycle's DEV deploy shows how close it runs: `events.log`
status-pass 16:13:55Z, build-start 16:21:53Z, promote 16:22:05Z, status-pass 16:22:19Z (24 Dec 03:13-03:22 AEDT), after the
03:00 reboot and around the 03:16:22-03:16:44 dist-upgrade (OnBootSec). The release host gate then knew only
`apt-daily-upgrade.timer`; it could not see the owner-made timers, a scheduled reboot or an overdue kernel.
- Inhibitors present: only `delay` locks (unattended-upgrades-shutdown, NetworkManager, ModemManager, UPower).
  `man systemctl` (255) `--check-inhibitors`: default `auto` behaves as `no` for non-interactive invocations, and privileged
  users may override locks; polkit `org.freedesktop.login1.reboot-ignore-inhibit` is `auth_admin_keep`. Neither root
  reboot path (logind's scheduled `shutdown -r`, the oneshot's `/sbin/reboot`) would be stopped by a block lock.
- Other scheduled AFLDB jobs: off-host pull (cron 03:10; 24 Dec run 16:10:01Z-16:10:10Z, rc 0), settle check (:17 hourly),
  disk check (:47 hourly), `afldb-settle-afl-api.timer` ~05:06, Brownlow poll (5-min, disabled outside the window). A normal
  boot (~1.5 min) leaves the 03:10 pull intact; a boot slower than ~9 min would miss that day (cron has no catch-up).
- Owner's other host jobs: `backup-nightly.timer` 02:00, `backup_min.timer` 02:00 + 5 min (finish before 03:00 so far).

## 5. Other applications on the host (names only; not touched)

Services: afldb, caddy, postgresql@16-main, aqualog, streamanator-dashboard, plexmediaserver, smbd, nmbd, docker,
containerd, snapd, ssh, cron, nvidia-persistenced, smartmontools, mdmonitor, fwupd, ModemManager, NetworkManager,
rsyslog, udisks2, upower. Containers (restart policy `unless-stopped`): immich-server, immich-microservices, immich-db,
immich-machine-learning, immich-redis; media-vpn-gluetun, -qbittorrent, -sabnzbd, -sonarr, -radarr, -prowlarr;
monitoring-grafana, -prometheus, -node-exporter, -cadvisor, -smartctl-exporter, -blackbox-exporter; vidlab-video-helper.

## 6. What changed in the repository (branch `claude/c24-reboot`)

- `deploy/release.mjs` host gate: also reads logind's ScheduledShutdown, unattended-upgrades' reboot settings, every
  `*reboot*`/`*upgrade*` timer, the age of `/var/run/reboot-required` and running vs newest installed kernel (read-only);
  refuses promote when a reboot it can see (scheduled, predicted, or a reboot timer with a reboot pending) or an upgrade
  timer falls inside the window; advance notice otherwise; warns of an overdue kernel. Tests: `tests/deploy-release.test.ts`.
- `deploy/host-policy/dev-streamanator/`: the prepared (not installed) host change; `PROPOSED-HOST-CHANGE.md` here.
- Policy: `docs/dev-host-maintenance.md`.
