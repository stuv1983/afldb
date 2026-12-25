#!/bin/bash
# AFLDB-ISSUE-428 rehearsal (c1226), run on streamanator as arm without sudo: rehearse.sh <checkout>.
# Adds to cycle-20261224b/428/qualify.sh: behaviour after a host reboot, the real calendar of 25-29 Dec, the 48-hourly
# timer after a skipped or failed run, and the installed unattended-upgrades' own reboot function.
# Nothing is installed; no reboot, shutdown, apt or alarm command can run. The fake root is on tmpfs, as the real /run is.
set -u
repo="$(realpath "$1")"; pol="$repo/deploy/host-policy/dev-streamanator"
G="$pol/streamanator-maintenance-gate"; C="$pol/streamanator-maintenance-check"
work="$(mktemp -d "$XDG_RUNTIME_DIR/r428-XXXXXX")"; R="$work/root"; stubs="$work/stubs"; units=()
cleanup() {
  for u in "${units[@]}"; do systemctl --user stop "$u.timer" "$u.service" 2>/dev/null; systemctl --user reset-failed "$u.service" 2>/dev/null; done
  rm -rf "$work"
}
trap cleanup EXIT
pass=0; fail=0
expect() { if [[ "$3" == "$2" ]]; then pass=$((pass+1)); echo "PASS  $1 ($3)"; else fail=$((fail+1)); echo "FAIL  $1: want $2, got $3"; sed 's/^/      /' "$work/out"; fi; }
says() { grep -cE "$1" "$work/out"; }
mkdir -p "$stubs" "$R"/{run,proc,etc,var/log,var/lib/dpkg/{info,updates},var/lib/apt/periodic,home/arm/afldb-releases,state}
ln -s ../run "$R/var/run"   # as on the host
getent passwd root arm > "$R/etc/passwd"; getent group root arm > "$R/etc/group"
touch "$R/var/lib/dpkg/info/linux-image-test."{list,md5sums}
: > "$work/out"
# Only what would show other streams' work, or could change the host, is a stub. dpkg and systemd-tmpfiles are the real ones.
cat > "$stubs/ps" <<'S'
#!/bin/sh
printf '1 9999 - systemd /sbin/init\n%s\n' "${FAKE_PS:-}"
S
printf '#!/bin/sh\nexit 1\n' > "$stubs/pgrep"
cat > "$stubs/date" <<'S'
#!/bin/sh
[ "$*" = +%s ] && [ -n "${FAKE_NOW:-}" ] && { echo "$FAKE_NOW"; exit; }
exec /usr/bin/date "$@"
S
cat > "$stubs/systemctl" <<'S'
#!/bin/sh
case "$2.$4" in *.timer.ActiveState) echo active ;; *.ActiveState) echo inactive ;; *.Result) echo success ;; esac
S
for c in reboot shutdown apt apt-get; do printf '#!/bin/sh\necho called >> "%s/forbidden"\n' "$work" > "$stubs/$c"; done
chmod +x "$stubs"/*
gate() { PATH="$stubs:$PATH" STREAMANATOR_MG_TEST_ROOT="$R" bash "$G" "$1" > "$work/out" 2>&1; echo $?; }
check() { PATH="$stubs:$PATH" STREAMANATOR_MG_TEST_ROOT="$R" STREAMANATOR_MG_GATE="$G" AFLDB_OPS_STATE="$R/state" AFLDB_ALARM_CMD="cat >> '$work/mail'" bash "$C" > "$work/out" 2>&1; echo $?; }
dpkg_state() { printf 'Package: linux-image-test\nStatus: install ok %s\nMaintainer: x\nArchitecture: amd64\nVersion: 1\nDescription: x\n' "$1" > "$R/var/lib/dpkg/status"; }
hold="$R/run/streamanator-maintenance/hold"; flag="$R/var/run/reboot-required"; lock="$R/home/arm/afldb-releases/build.lock"; log="$R/var/log/apt-auto-upgrade.log"
# The real tmpfiles rule by the real systemd-tmpfiles; only the owner is arm instead of root (no sudo here).
sed 's/0770 root arm/0770 arm arm/' "$pol/streamanator-maintenance.tmpfiles.conf" > "$work/tmpfiles.conf"
tmpfiles() { systemd-tmpfiles --root="$R" --create - < "$work/tmpfiles.conf" > "$work/out" 2>&1; echo $?; }
proc_stat() { mkdir -p "$R/proc/$1"; echo "$1 (node) S 1 1 1 0 -1 0 0 0 0 0 0 0 0 0 20 0 1 0 $2 0 0" > "$R/proc/$1/stat"; }
now="$(date +%s)"; stamp="$R/var/lib/apt/periodic/upgrade-stamp"

echo "== 1. the host reboots in the middle of maintenance and of a release"
expect "the tmpfiles rule creates the hold directory" 0 "$(tmpfiles)"
touch "$stamp"; echo x > "$flag"; dpkg_state half-configured
echo "until=$((now + 20 * 3600)) reason=sitting" > "$hold"
printf '{"pid":4242,"start":"777"}\n' > "$lock"; proc_stat 4242 777
printf '===== %s : Completed =====\n===== %s : Starting apt auto-upgrade (dist-upgrade) =====\n' "$(date -d "@$((now - 48 * 3600))" -Iseconds)" "$(date -d "@$((now - 60))" -Iseconds)" > "$log"
expect "before: the upgrade is deferred" 1 "$(gate upgrade)"; expect "before: by the hold" 1 "$(says 'SKIP: maintenance hold until .* .sitting')"
rm "$hold"; expect "before: live release obeyed" 1 "$(gate upgrade)"; expect "before: by its lock" 1 "$(says 'SKIP: AFLDB release operation')"
echo "until=$((now + 20 * 3600)) reason=sitting" > "$hold"
echo "   -- reboot: /run and /proc start empty; the lock file, the log and dpkg's state stay on disk"
find "$R/run" "$R/proc" -mindepth 1 -delete
expect "after: the hold directory is created again" 0 "$(tmpfiles)"
expect "after: group arm can write it" "770" "$(stat -c %a "${hold%/*}")"
expect "after: no hold survives" 0 "$(find "${hold%/*}" -type f | wc -l)"
expect "after: the 15-minute dist-upgrade runs (dead lock ignored)" 0 "$(gate upgrade)"
expect "after: it says why" 1 "$(says 'left by a process that no longer runs')"
proc_stat 4242 12; expect "after: the lock's pid reused by another process: still ignored" 0 "$(gate upgrade)"
expect "after: security updates run" 0 "$(gate security)"
expect "after: no reboot loop (the flag is gone)" 1 "$(gate reboot)"; expect "after: it says so" 1 "$(says 'SKIP: no reboot required')"
expect "after: the check alarms" 1 "$(check)"
expect "after: on the interrupted dist-upgrade" 1 "$(grep -c '^- the last dist-upgrade started but never completed' "$work/out")"
expect "after: on the half-configured package" 1 "$(grep -c '^- interrupted or inconsistent package state' "$work/out")"
echo x > "$flag"; expect "a new kernel over a half-configured package: no reboot" 1 "$(gate reboot)"; expect "it waits for the repair" 1 "$(says 'SKIP: interrupted or inconsistent package state')"
echo "   -- the dist-upgrade that runs 15 min after boot repairs and completes"
dpkg_state installed; printf '===== %s : Starting x =====\n===== %s : Completed =====\n' "$(date -Iseconds)" "$(date -Iseconds)" >> "$log"
expect "repaired: the next 03:00 window reboots" 0 "$(gate reboot)"
rm "$lock"; expect "repaired: the check is quiet" 0 "$(check)"
echo "until=$((now + 6 * 3600)) reason=sitting resumed" > "$hold"; expect "a hold must be written again after a reboot, and then counts" 1 "$(gate reboot)"; expect "by the hold" 1 "$(says 'SKIP: maintenance hold')"
rm "$hold"

echo "== 2. the calendar of the real 26 Dec reboot (flag set by the libc6 update, 25 Dec 06:43 AEDT)"
at() { TZ=Australia/Melbourne /usr/bin/date -d "$1" +%s; }
touch -d "@$(at '2026-12-25 06:43')" "$flag"
night() { # <window> <hold hours, 0 = none> <expected exit> <label>
  local t; t="$(at "$1")"; rm -f "$hold"
  if (( $2 )); then echo "until=$((t - 3600 + $2 * 3600)) reason=night" > "$hold"; touch -d "@$((t - 3600))" "$hold"; fi
  expect "$4" "$3" "$(FAKE_NOW=$t gate reboot)"
  if (( $3 )); then expect "   by the hold" 1 "$(says 'SKIP: maintenance hold')"; fi
}
night '2026-12-26 03:00' 0 0 "26 Dec, no hold: reboots, as it really did"
night '2026-12-26 03:00' 8 1 "26 Dec, hold: deferred"
night '2026-12-27 03:00' 8 1 "27 Dec, renewed hold: deferred (44 h)"
night '2026-12-28 03:00' 8 1 "28 Dec, renewed hold: deferred (68 h)"
night '2026-12-29 03:00' 8 0 "29 Dec, renewed hold: overruled (92 h)"
expect "it warns" 1 "$(says 'WARNING hold until .* overruled')"
t="$(at '2026-12-29 03:00')"; expect "29 Dec, a restore still running: deferred even then" 1 "$(FAKE_PS='9 60 - pg_restore pg_restore' FAKE_NOW=$t gate reboot)"; expect "   by the restore" 1 "$(says 'SKIP: pg_restore is running')"
rm -f "$hold" "$flag"

echo "== 3. real systemd timer (arm's user manager): the 48-hourly rule scaled to 4 s, the drop-in's exact ExecCondition"
u="r428-$$"; units+=("$u"); fg="$work/fakegate"
printf '#!/bin/sh\necho x >> "%s/asked"\nexit "$(cat "%s/rc")"\n' "$work" "$work" > "$fg"; chmod +x "$fg"; echo 1 > "$work/rc"; : > "$work/asked"
cond="$(sed -n 's/^ExecCondition=//p' "$pol/apt-auto-upgrade.service.d/50-maintenance-gate.conf" | sed "s#/usr/local/sbin/streamanator-maintenance-gate#$fg#")"
systemd-run --user --quiet -u "$u" --on-active=1s --on-unit-active=4s --timer-property=AccuracySec=100ms -p Type=oneshot -p "ExecCondition=$cond" /bin/sh -c "echo RAN >> $work/ran" 2>"$work/out"
asked() { local n="$1" i; for ((i = 0; i < 60; i++)); do (( $(wc -l < "$work/asked") >= n )) && { echo yes; return; }; sleep 0.5; done; echo no; }
expect "gate says skip: the timer asks again at the next interval" yes "$(asked 2)"
expect "nothing ran" no "$([[ -e "$work/ran" ]] && echo yes || echo no)"
echo 254 > "$work/rc"; n="$(wc -l < "$work/asked")"; expect "gate broken: the timer still asks again" yes "$(asked $((n + 2)))"; sleep 0.5
expect "gate broken: the unit shows as failed" failed "$(systemctl --user show "$u.service" -p ActiveState --value)"
expect "nothing ran" no "$([[ -e "$work/ran" ]] && echo yes || echo no)"
echo 0 > "$work/rc"; n="$(wc -l < "$work/asked")"; asked $((n + 1)) > /dev/null; sleep 1
expect "gate repaired: the job runs without help" yes "$([[ -s "$work/ran" ]] && echo yes || echo no)"
expect "and the failure is cleared" success "$(systemctl --user show "$u.service" -p Result --value)"

echo "== 4. the installed unattended-upgrades and apt with the new setting (the real function; its shutdown call is recorded, not run)"
cat > "$work/uu.py" <<'P'
import importlib.machinery, importlib.util, sys, apt_pkg
loader = importlib.machinery.SourceFileLoader("uu", "/usr/bin/unattended-upgrade")
uu = importlib.util.module_from_spec(importlib.util.spec_from_loader("uu", loader)); loader.exec_module(uu)
apt_pkg.init_config()
if len(sys.argv) > 2: apt_pkg.read_config_file(apt_pkg.config, sys.argv[2])
calls = []
def record(cmd, *a, **k): calls.append(" ".join(cmd)); return b""
for name in ("check_output", "call", "check_call", "run", "Popen"): setattr(uu.subprocess, name, record)
uu.REBOOT_REQUIRED_FILE = sys.argv[1]; uu.reboot_if_requested_and_needed()
print(calls[0] if calls else "no shutdown call")
P
echo x > "$work/reboot-required"; new="$pol/apt-52-streamanator-no-auto-reboot.conf"
uu() { python3 -I "$work/uu.py" "$work/reboot-required" "$@" 2>"$work/out" | tail -n 1; }
expect "today: a pending reboot is scheduled outside any gate" "/sbin/shutdown -r 03:00" "$(uu)"
expect "with the new file: not scheduled" "no shutdown call" "$(uu "$new")"
apt-config dump | sort > "$work/a"
mkdir "$work/parts"; cp /etc/apt/apt.conf.d/* "$work/parts/"; cp "$new" "$work/parts/52-streamanator-no-auto-reboot"
printf 'Dir::Etc::parts "%s";\n' "$work/parts" > "$work/apt.conf"
APT_CONFIG="$work/apt.conf" apt-config dump | grep -v '^Dir::Etc::parts ' | sort > "$work/b"; grep -v '^Dir::Etc::parts ' "$work/a" > "$work/a1"
diff "$work/a1" "$work/b" > "$work/out"
expect "apt configuration: one setting changes" 2 "$(grep -c '^[<>]' "$work/out")"
expect "and it is Automatic-Reboot" 2 "$(grep -c '^[<>] Unattended-Upgrade::Automatic-Reboot "' "$work/out")"
for k in 'APT::Periodic::Unattended-Upgrade "1"' 'APT::Periodic::Update-Package-Lists "1"' 'Unattended-Upgrade::Allowed-Origins:: "${distro_id}:${distro_codename}-security"'; do
  expect "still set: $k" 1 "$(grep -cF "$k" "$work/b")"
done
expect "reboot, shutdown and apt were never called" no "$([[ -e "$work/forbidden" ]] && echo yes || echo no)"
echo "== TOTAL: $pass passed, $fail failed"
(( fail == 0 ))
