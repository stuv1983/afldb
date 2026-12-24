# PROPOSED HOST CHANGE — DEV host `streamanator` automatic reboots (c24 stream H)

> **Superseded (24 Dec 2026, cycle c24b): do not install from this file.** The completed policy and the only install, verify and
> rollback procedure are in [cycle-20261224b/428/INSTALL-PACKET.md](../../cycle-20261224b/428/INSTALL-PACKET.md). The files shown
> below are the earlier revision, kept as a record.

**Status: PROPOSED, NOT APPLIED. Owner approval required.** Nothing here has been run. DEV host only; production is not
covered (its configuration was not read this cycle). Evidence: `README.md` beside this file. Policy:
`docs/dev-host-maintenance.md`.

## 0. Decision asked

> Approve installing, on streamanator only, (1) `Unattended-Upgrade::Automatic-Reboot "false"`, (2) a root-owned
> maintenance gate as `ExecCondition=` of the two owner-made units `apt-auto-reboot-if-required.service` and
> `apt-auto-upgrade.service`, and (3) a group-`arm` hold directory in `/run`, exactly as below?

- **Why:** today two independent mechanisms reboot the host at 03:00 whenever `/var/run/reboot-required` exists
  (unattended-upgrades' `shutdown -r 03:00` and the owner-made oneshot's `/sbin/reboot`), and the owner-made 48-hourly
  `dist-upgrade` restarts `afldb` and PostgreSQL via needrestart. None of them can be held for a release sitting, deploy,
  restore or long test.
- **Effect:** security updates keep installing daily, unchanged. A pending reboot still happens automatically at the next
  03:00, unless an operator hold (at most 24 h per write, whatever the file's modification time), an AFLDB release lock or a running package manager defers it;
  the dist-upgrade is skipped only while a hold or release lock is active.
- **Recommended:** approve (option A below). **If deferred:** the 03:00 reboots stay ungated; the repository-side gate
  (already on this branch) only refuses a DEV promote whose window contains a reboot it can see, and cannot protect a long
  test or restore; plan every sitting to finish before 03:00, or take a pending reboot first.

Options considered (detail: `docs/dev-host-maintenance.md` §2 and `README.md` §4):

| Option | Verdict |
|---|---|
| A. `Automatic-Reboot "false"` + the existing 03:00 owner-made timer as the single window, gated by `ExecCondition` (hold, release lock, apt) | **Recommended** |
| B. A different `Automatic-Reboot-Time` only | Rejected: still ungated, the owner-made timer still reboots |
| C. `systemd-inhibit --mode=block` during sittings | Rejected: root non-interactive reboots ignore it (systemctl 255 `--check-inhibitors=auto`), unattended-upgrades 2.9.1 does not check |
| D. A lock file unattended-upgrades honours | Not available: 2.9.1 checks only reboot-required, Automatic-Reboot, -WithUsers, -Time |
| E. needrestart `override_rc` holds for afldb/PostgreSQL (`deploy/host-policy/needrestart-afldb-hold.conf`) | Not for DEV now: defers their library restarts with no owned restart routine; the hold in A covers the dist-upgrade's restarts during sittings. unattended-upgrades' own needrestart restarts (06:00-07:00) stay; the release gate refuses promotes inside that window |
| F. Weekly instead of daily window (timer drop-in `OnCalendar=`) | Owner's choice; trade-off: up to 7 days on a superseded kernel. Not proposed |

## 1. Files (byte-identical to `deploy/host-policy/dev-streamanator/` on branch `claude/c24-reboot`)

### 1.1 `/usr/local/sbin/streamanator-maintenance-gate` (root:root 0755) — from `streamanator-maintenance-gate`

```bash
#!/bin/bash
# c24 stream H — PREPARED, NOT INSTALLED (owner approval required; see
# docs/v2/evidence/cycle-20261224/reboot/PROPOSED-HOST-CHANGE.md). Install as /usr/local/sbin/streamanator-maintenance-gate
# (root:root 0755) on the DEV host streamanator only.
#
# The ExecCondition= of the host's two owner-made maintenance units:
#   apt-auto-reboot-if-required.service  -> streamanator-maintenance-gate reboot
#   apt-auto-upgrade.service             -> streamanator-maintenance-gate upgrade
# Exit 0 lets the unit run; exit 1 skips it cleanly (systemd.service(5): ExecCondition exit 1-254 skips the remaining
# commands and does not fail the unit); exit 255 is a usage error (the unit fails, visibly).
#
# It never reboots, upgrades or writes anything itself. It skips the unit when:
#   - an operator maintenance hold is active: /run/streamanator-maintenance/hold, one line
#       until=<epoch seconds> reason=<text>
#     Only `until=` decides validity; any text after it is shown, sanitised and truncated, never required. The hold is
#     honoured only while `until` is in the future, at most 24 h after the file was last written, at most 24 h from the
#     gate's own clock, and only if the file was not written in the future. So no single write can hold for more than
#     24 h, whatever modification time it carries; every renewal is a new, logged decision. /run is tmpfs: holds end at
#     boot.
#   - an AFLDB release operation is in progress (deploy/release.mjs build.lock / links.lock in the DEV release root),
#     unless the lock is older than 6 h or has a modification time in the future (reported, not obeyed);
#   - reboot only: no reboot is required, or a package manager is running.
# The hold file is parsed, never sourced or executed.
set -u
export LC_ALL=C # the same parsing under systemd and in an operator's shell, whatever their locale
mode="${1:-}"
root="${STREAMANATOR_MG_TEST_ROOT:-}" # tests only: a fake filesystem root
hold="$root/run/streamanator-maintenance/hold"
flag="$root/var/run/reboot-required"
releases="$root/home/arm/afldb-releases"
max_hold_s=86400
stale_lock_s=21600
skew_s=60
say() { echo "streamanator-maintenance-gate($mode): $*"; }
iso() { date -d "@$1" -Iseconds; }
mtime() { local t; t="$(stat -c %Y "$1" 2>/dev/null)" && [[ "$t" =~ ^[0-9]+$ ]] && echo "$t"; }
case "$mode" in
  reboot|upgrade) ;;
  *) echo "usage: streamanator-maintenance-gate reboot|upgrade" >&2; exit 255 ;;
esac
now="$(date +%s)"
pending_note() {
  if [[ -f "$flag" ]]; then
    local since; since="$(mtime "$flag")" || return 0
    say "WARNING reboot pending since $(iso "$since") ($(( (now - since) / 3600 )) h)"
  fi
}

# 1. The operator's maintenance hold.
if [[ -e "$hold" || -L "$hold" ]]; then
  if [[ -L "$hold" || ! -f "$hold" ]]; then
    say "IGNORED hold: $hold is not a regular file"
  else
    line="$(head -c 512 "$hold" 2>/dev/null | head -n 1)"
    if [[ "$line" =~ ^until=([0-9]{9,11})([[:space:]]+(.*))?$ ]]; then
      until="${BASH_REMATCH[1]}"
      reason="${BASH_REMATCH[3]:-}"
      reason="${reason#reason=}"
      reason="${reason//[^[:print:]]/?}"
      (( ${#reason} > 200 )) && reason="${reason:0:200}..."
      if ! written="$(mtime "$hold")"; then
        say "IGNORED hold: its modification time could not be read"
      elif (( written > now + skew_s )); then
        say "IGNORED hold until $(iso "$until"): written in the future ($(iso "$written"))"
      elif (( until > written + max_hold_s )); then
        say "IGNORED hold until $(iso "$until"): more than 24 h after it was written ($(iso "$written"))"
      elif (( until > now + max_hold_s )); then
        say "IGNORED hold until $(iso "$until"): more than 24 h from now"
      elif (( until > now )); then
        say "SKIP: maintenance hold until $(iso "$until") (${reason:-no reason given})"
        [[ "$mode" == reboot ]] && pending_note
        exit 1
      else
        say "expired hold (until $(iso "$until")) ignored"
      fi
    else
      say "IGNORED hold: unrecognised content (expected: until=<epoch seconds> reason=<text>)"
    fi
  fi
fi

# 2. An AFLDB release operation in progress.
for name in build links; do
  lock="$releases/$name.lock"
  if [[ -e "$lock" ]] && lock_mtime="$(mtime "$lock")"; then
    age=$(( now - lock_mtime ))
    if (( age > stale_lock_s )); then
      say "WARNING $lock is $(( age / 3600 )) h old: treated as a crashed tool's leftover, not obeyed"
    elif (( age < -skew_s )); then
      say "WARNING $lock has a modification time in the future ($(iso "$lock_mtime")): not obeyed"
    else
      say "SKIP: AFLDB release operation in progress ($lock)"
      [[ "$mode" == reboot ]] && pending_note
      exit 1
    fi
  fi
done

# 3. reboot only: something to do, and nothing installing packages right now.
if [[ "$mode" == reboot ]]; then
  if [[ ! -f "$flag" ]]; then
    say "SKIP: no reboot required"
    exit 1
  fi
  if pgrep -x apt >/dev/null || pgrep -x apt-get >/dev/null || pgrep -x dpkg >/dev/null \
    || pgrep -f '(^|/)(unattended-upgrade( |$)|apt\.systemd\.daily)' >/dev/null; then
    say "SKIP: a package manager is running"
    pending_note
    exit 1
  fi
  pending_note
  say "PROCEED: reboot required; no hold, no release operation, no package manager"
else
  say "PROCEED: no hold, no release operation"
fi
exit 0
```

### 1.2 `/etc/tmpfiles.d/streamanator-maintenance.conf` (root:root 0644) — from `streamanator-maintenance.tmpfiles.conf`

```text
# c24 stream H — PREPARED, NOT INSTALLED (owner approval required). DEV host streamanator only.
# Install as /etc/tmpfiles.d/streamanator-maintenance.conf (root:root 0644), then
#   systemd-tmpfiles --create /etc/tmpfiles.d/streamanator-maintenance.conf
# The operator (group arm) writes /run/streamanator-maintenance/hold without sudo; tmpfs, so a hold never survives a boot.
d /run/streamanator-maintenance 0770 root arm -
```

### 1.3 `/etc/systemd/system/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf` (root:root 0644) — from `apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf`

```ini
# c24 stream H — PREPARED, NOT INSTALLED (owner approval required). DEV host streamanator only.
# Install as /etc/systemd/system/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf (root:root 0644), then
# `systemctl daemon-reload`. The owner-made unit's own ExecStart/ExecStartPost are kept unchanged: this only decides
# whether they run tonight (hold, AFLDB release operation, package manager, nothing pending -> skipped, unit not failed).
[Service]
ExecCondition=/usr/local/sbin/streamanator-maintenance-gate reboot
```

### 1.4 `/etc/systemd/system/apt-auto-upgrade.service.d/50-maintenance-gate.conf` (root:root 0644) — from `apt-auto-upgrade.service.d/50-maintenance-gate.conf`

```ini
# c24 stream H — PREPARED, NOT INSTALLED (owner approval required). DEV host streamanator only.
# Install as /etc/systemd/system/apt-auto-upgrade.service.d/50-maintenance-gate.conf (root:root 0644), then
# `systemctl daemon-reload`. The owner-made 48-hourly `apt-get dist-upgrade` (NEEDRESTART_MODE=a: it restarts afldb and
# PostgreSQL itself, as on 2026-12-13 03:17) is skipped while a maintenance hold or an AFLDB release operation is active.
# unattended-upgrades' daily security run (apt-daily-upgrade.timer) is NOT gated: security updates keep installing.
# A skipped run still counts as an activation for OnUnitActiveSec=48h; catch up after a hold with
# `sudo systemctl start apt-auto-upgrade.service` in a window you own.
[Service]
ExecCondition=/usr/local/sbin/streamanator-maintenance-gate upgrade
```

### 1.5 `/etc/apt/apt.conf.d/52-streamanator-no-auto-reboot` (root:root 0644) — from `apt-52-streamanator-no-auto-reboot.conf`

```text
// c24 stream H — PREPARED, NOT INSTALLED (owner approval required). DEV host streamanator only.
// Install as /etc/apt/apt.conf.d/52-streamanator-no-auto-reboot (root:root 0644).
//
// Why: /etc/apt/apt.conf.d/50unattended-upgrades sets Automatic-Reboot "true" with Automatic-Reboot-Time "03:00", so every
// unattended-upgrades run that finds /var/run/reboot-required schedules `shutdown -r 03:00` (unattended-upgrade 2.9.1,
// reboot_if_requested_and_needed). That reboot honours no hold and no deploy (it rebooted the host 24 Dec 2026 03:00 AEDT).
// After this file the ONLY automatic reboot is the gated 03:00 window (apt-auto-reboot-if-required.service with
// ExecCondition=/usr/local/sbin/streamanator-maintenance-gate reboot).
//
// Security updates are unchanged: Allowed-Origins, APT::Periodic::Unattended-Upgrade and the timers are not touched.
// apt reads apt.conf.d in lexical order and a later scalar assignment wins, so 52 overrides 50.
// Rollback: delete this file.
Unattended-Upgrade::Automatic-Reboot "false";
```

## 2. Install (owner, in an admin root session; arm's session never uses sudo)

Pick a time with no sitting, deploy or long job running. Nothing below reboots or restarts any service.

```bash
SRC=<a checkout of the approved commit>/deploy/host-policy/dev-streamanator
# 0. record the before state (read-only)
apt-config dump | grep -E '^Unattended-Upgrade::Automatic-Reboot'
systemctl cat apt-auto-reboot-if-required.service apt-auto-upgrade.service --no-pager
busctl get-property org.freedesktop.login1 /org/freedesktop/login1 org.freedesktop.login1.Manager ScheduledShutdown
ls -l /var/run/reboot-required 2>&1
# 1. the gate and the hold directory
install -o root -g root -m 0755 "$SRC/streamanator-maintenance-gate" /usr/local/sbin/streamanator-maintenance-gate
install -o root -g root -m 0644 "$SRC/streamanator-maintenance.tmpfiles.conf" /etc/tmpfiles.d/streamanator-maintenance.conf
systemd-tmpfiles --create /etc/tmpfiles.d/streamanator-maintenance.conf
# 2. the two drop-ins
install -d -o root -g root -m 0755 /etc/systemd/system/apt-auto-reboot-if-required.service.d /etc/systemd/system/apt-auto-upgrade.service.d
install -o root -g root -m 0644 "$SRC/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf" \
  /etc/systemd/system/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf
install -o root -g root -m 0644 "$SRC/apt-auto-upgrade.service.d/50-maintenance-gate.conf" \
  /etc/systemd/system/apt-auto-upgrade.service.d/50-maintenance-gate.conf
systemctl daemon-reload
# 3. unattended-upgrades stops scheduling its own reboot (security updates unchanged)
install -o root -g root -m 0644 "$SRC/apt-52-streamanator-no-auto-reboot.conf" /etc/apt/apt.conf.d/52-streamanator-no-auto-reboot
# 4. ONLY if step 0 showed a reboot already scheduled by unattended-upgrades, and you want the gated window to decide:
# shutdown -c
```

## 3. Verify (read-only; never `systemctl start apt-auto-reboot-if-required.service` while a reboot is pending)

```bash
apt-config dump | grep -E '^Unattended-Upgrade::Automatic-Reboot "'     # -> "false"
apt-config dump | grep -E '^Unattended-Upgrade::Allowed-Origins::'      # unchanged: noble, -security, ESM apps/infra
systemctl list-timers apt-daily-upgrade.timer apt-auto-upgrade.timer apt-auto-reboot-if-required.timer --no-pager  # unchanged
systemctl show apt-auto-reboot-if-required.service -p ExecCondition -p DropInPaths --no-pager
systemctl show apt-auto-upgrade.service -p ExecCondition -p DropInPaths --no-pager
ls -ld /run/streamanator-maintenance                                    # drwxrwx--- root arm
/usr/local/sbin/streamanator-maintenance-gate reboot; echo "exit $?"    # no reboot pending -> "SKIP: no reboot required", 1
# as arm: a 10-minute hold, then the gate skips both units; then remove it
printf 'until=%s reason=%s\n' "$(( $(date +%s) + 600 ))" 'install check' > /run/streamanator-maintenance/hold
/usr/local/sbin/streamanator-maintenance-gate upgrade; echo "exit $?"   # -> "SKIP: maintenance hold until …", 1
rm -f /run/streamanator-maintenance/hold
# the AFLDB gate, from any checkout of the branch (read-only), PATH with Node 22 first:
node deploy/release.mjs host-gate --window-min 1440                     # fact "unattended-upgrades Automatic-Reboot is off" (exit 1: the daily apt run is inside 24 h)
```

After the next unattended-upgrades run that finds a pending reboot, `/var/log/unattended-upgrades/unattended-upgrades.log`
must show no `Shutdown msg` line, and the next 03:00 `journalctl -u apt-auto-reboot-if-required.service` shows the gate's
`PROCEED`/`SKIP` line.

## 4. Rollback (returns the host to today's behaviour)

```bash
rm -f /etc/apt/apt.conf.d/52-streamanator-no-auto-reboot
rm -f /etc/systemd/system/apt-auto-reboot-if-required.service.d/50-maintenance-gate.conf \
      /etc/systemd/system/apt-auto-upgrade.service.d/50-maintenance-gate.conf
rmdir /etc/systemd/system/apt-auto-reboot-if-required.service.d /etc/systemd/system/apt-auto-upgrade.service.d  # only if empty
systemctl daemon-reload
rm -f /etc/tmpfiles.d/streamanator-maintenance.conf /run/streamanator-maintenance/hold
rmdir /run/streamanator-maintenance
rm -f /usr/local/sbin/streamanator-maintenance-gate
apt-config dump | grep -E '^Unattended-Upgrade::Automatic-Reboot "'     # -> "true" again
```

## 5. Residual risks

- A hold defers a kernel reboot (security) by up to 24 h per write; renewals are possible and logged. The cap is judged
  against the gate's own clock as well as the file's modification time, so a forged or clock-ahead modification time
  cannot stretch it; a release lock dated in the future is likewise reported, not obeyed.
- **The gate cannot run.** systemd treats any `ExecCondition=` exit of 1-254 as "skip, not failed", and its own exec
  failure (script missing or not executable: exit 203) and a bash syntax error (exit 2) fall in that range. If the script
  is later removed, loses its exec bit or is damaged while the drop-ins remain, both owner-made units are skipped every
  night with no failed unit: no automatic reboot and no dist-upgrade, indefinitely (security updates via
  unattended-upgrades still install; their kernel never loads). A second `ExecCondition=` cannot catch it: any non-zero
  exit skips the same way. Detection: `journalctl -u apt-auto-reboot-if-required.service --since -2d` shows no
  `streamanator-maintenance-gate(reboot):` line for a night the timer fired, and the release host gate's
  `reboot pending … since <time>` warning (and "overdue kernel restart") keeps ageing across deploys. Mitigation: the §3
  checks after install (both `ExecCondition` paths shown, the gate run by hand with exit 1 and its line); remove the
  drop-ins before the script, never the script alone (§4 does so); a reinstall or edit of the script is followed by
  `bash -n /usr/local/sbin/streamanator-maintenance-gate` and one manual run.
- unattended-upgrades' needrestart can still restart `afldb`/PostgreSQL at 06:00-07:00 when a library update lands; the
  release host gate refuses a promote inside that window, but a long job crossing it is not protected (option E).
- A crashed `release.mjs` that leaves a lock younger than 6 h defers that night's reboot (reported in the journal).
- The owner-made units remain the owner's; this change adds drop-ins and does not edit them.
