#!/bin/bash
# AFLDB-ISSUE-428 isolated qualification, run on streamanator as arm without sudo: qualify.sh <checkout> <empty workdir>.
# Nothing is installed and no message is sent. Every command that could change the host (reboot, shutdown, apt, systemctl
# writes) is a stub on PATH; installation happens in a fake root filled with copies of the host's real files.
set -u
repo="$(realpath "$1")"; work="$(realpath "$2")"
pol="$repo/deploy/host-policy"; inst="$pol/dev-streamanator-install.sh"
R="$work/root"; stubs="$work/stubs"; calls="$work/calls"; pass=0; fail=0
[[ -z "$(ls -A "$work")" ]] || { echo "workdir not empty"; exit 2; }
expect() { local name="$1" want="$2" got="$3"; if [[ "$got" == "$want" ]]; then pass=$((pass+1)); echo "PASS  $name ($got)"; else fail=$((fail+1)); echo "FAIL  $name: want $want, got $got"; fi; }
mkdir -p "$stubs" "$R"/{run,proc,var/run,var/log,var/lib/dpkg/updates,var/lib/apt/periodic,var/backups,usr/local/sbin,home/arm/afldb-releases,home/arm/afldb-ops,etc/tmpfiles.d,etc/needrestart/conf.d,etc/apt/apt.conf.d,etc/systemd/system,usr/lib/systemd/system}
: > "$calls"
for f in /etc/systemd/system/apt-auto-*.{service,timer} /usr/local/sbin/apt-auto-upgrade.sh /usr/lib/systemd/system/apt-daily-upgrade.{service,timer} /etc/apt/apt.conf.d/50unattended-upgrades; do cp "$f" "$R$f"; done
printf '#!/bin/sh\ncat\n' > "$R/home/arm/afldb-ops/alarm-email.sh"; chmod +x "$R/home/arm/afldb-ops/alarm-email.sh"; : > "$R/home/arm/afldb-ops/alarm-smtp.env"
for c in reboot shutdown apt-get apt; do printf '#!/bin/sh\necho "%s $*" >> "%s"\n' "$c" "$calls" > "$stubs/$c"; done
cat > "$stubs/systemctl" <<S
#!/bin/bash
case "\$1" in
  show) unit="\$2"; prop="\$4"
    case "\$prop" in
      ActiveState) [[ "\$unit" == *.timer ]] && echo active || echo "\${FAKE_ACTIVE:-inactive}" ;;
      Result) echo success ;;
      ExecCondition) cat "$R/etc/systemd/system/\$unit.d/"*.conf 2>/dev/null | grep ^ExecCondition ;;
    esac ;;
  cat) /usr/bin/systemctl "\$@" ;;
  *) echo "systemctl \$*" >> "$calls" ;;
esac
S
cat > "$stubs/systemd-tmpfiles" <<S
#!/bin/sh
echo "systemd-tmpfiles \$*" >> "$calls"; mkdir -p "$R/run/streamanator-maintenance"
S
cat > "$stubs/busctl" <<'S'
#!/bin/sh
[ -n "${FAKE_SHUTDOWN:-}" ] && echo '(st) "reboot" 1798214400000000' || echo '(st) "" 18446744073709551615'
S
cat > "$stubs/date" <<'S'
#!/bin/sh
[ "$*" = +%H%M ] && { echo "${FAKE_HM:-1200}"; exit; }
exec /usr/bin/date "$@"
S
# apt-config over the fake root's own files, by the real apt-config.
cat > "$stubs/apt-config" <<S
#!/bin/sh
printf 'Dir::Etc::parts "$R/etc/apt/apt.conf.d";\nDir::Etc::main "/dev/null";\n' > "$work/apt.conf"
APT_CONFIG="$work/apt.conf" exec /usr/bin/apt-config "\$@"
S
cat > "$stubs/ps" <<'S'
#!/bin/sh
printf '1 9999 systemd /sbin/init\n%s\n' "${FAKE_PS:-}"
S
printf '#!/bin/sh\nexit 1\n' > "$stubs/pgrep"
printf '#!/bin/sh\nexit 0\n' > "$stubs/dpkg"
chmod +x "$stubs"/*
run() { PATH="$stubs:$PATH" STREAMANATOR_MG_TEST_ROOT="$R" "$@" > "$work/out" 2>&1; local rc=$?; sed 's/^/      /' "$work/out" >> "$work/full.log"; echo "$rc"; }
tree() { (cd "$R" && find . -type f ! -path './var/backups/*' -exec sha256sum {} + | sort | sha256sum | cut -d' ' -f1); }
: > "$work/full.log"
echo "== 1. installer lifecycle in a fake root"
before="$(tree)"
expect "preflight" 0 "$(run bash "$inst" preflight)"
expect "preflight STOP inside the maintenance hours" 10 "$(FAKE_HM=0300 run bash "$inst" preflight)"
expect "preflight STOP with a scheduled reboot" 10 "$(FAKE_SHUTDOWN=1 run bash "$inst" preflight)"
expect "preflight STOP during a restore" 10 "$(FAKE_PS='9 60 pg_restore pg_restore' run bash "$inst" install)"
expect "preflight STOP while a job runs" 10 "$(FAKE_ACTIVE=activating run bash "$inst" install)"
echo '# edited' >> "$R/usr/local/sbin/apt-auto-upgrade.sh"
expect "preflight STOP on drift" 10 "$(run bash "$inst" install)"
cp /usr/local/sbin/apt-auto-upgrade.sh "$R/usr/local/sbin/apt-auto-upgrade.sh"
expect "every STOP changed nothing" "$before" "$(tree)"
expect "verify before installation" 10 "$(run bash "$inst" verify)"
expect "install" 0 "$(run bash "$inst" install)"; cat "$work/out"
expect "verify" 0 "$(run bash "$inst" verify)"; cat "$work/out"
expect "install again is a no-op" 0 "$(run bash "$inst" install)"
rm "$R/usr/local/sbin/streamanator-maintenance-gate"
expect "verify STOP when the gate is missing" 10 "$(run bash "$inst" verify)"
expect "install repairs it" 0 "$(run bash "$inst" install)"
echo "== 2. unit files"
# The host's own unit tree, with the installed copies first; only /usr/local/sbin is pointed at the fake root.
mkdir "$work/units"; cp -r "$R"/etc/systemd/system/. "$R"/usr/lib/systemd/system/. "$work/units/"
find "$work/units" -type f -exec sed -i "s#/usr/local/sbin/#$R/usr/local/sbin/#g" {} +
SYSTEMD_UNIT_PATH="$work/units:" systemd-analyze verify --man=no "$work"/units/*.{service,timer} > "$work/sa" 2>&1; rc=$?
cat "$work/sa"; expect "systemd-analyze verify, exit code" 0 "$rc"
expect "systemd-analyze verify, complaints about these units" 0 "$(grep -cE 'maintenance|apt-auto|apt-daily' "$work/sa")"
systemd-analyze calendar '*-*-* *:27:00' '*-*-* 03:00:00' | grep -E 'Normalized|Next'
echo "== 3. rollback"
echo '# edited' >> "$R/etc/tmpfiles.d/streamanator-maintenance.conf"
expect "rollback STOP on an edited file" 10 "$(run bash "$inst" rollback)"
expect "install STOP on an edited file" 10 "$(run bash "$inst" install)"
cp "$pol/dev-streamanator/streamanator-maintenance.tmpfiles.conf" "$R/etc/tmpfiles.d/streamanator-maintenance.conf"
expect "rollback" 0 "$(run bash "$inst" rollback)"; cat "$work/out"
expect "rollback restored the exact before-state" "$before" "$(tree)"
expect "rollback again is a no-op" 0 "$(run bash "$inst" rollback)"
expect "reboot, shutdown and apt were never called" 0 "$(grep -cE '^(reboot|shutdown|apt)' "$calls")"
echo "systemctl/tmpfiles writes attempted (stubbed):"; sort "$calls" | uniq -c
echo "== 4. the real systemd: the drop-ins' ExecCondition strings in arm's own user manager (/bin/echo only)"
for case in reboot:0:success reboot:1:exec-condition reboot:missing:exit-code upgrade:1:exec-condition upgrade:254:exit-code security:0:success security:1:exec-condition security:missing:success; do
  IFS=: read -r m rc want <<<"$case"
  declare -A unit=([reboot]=apt-auto-reboot-if-required [upgrade]=apt-auto-upgrade [security]=apt-daily-upgrade)
  g="$work/fakegate"; rm -f "$g"; [[ "$rc" == missing ]] || { printf '#!/bin/sh\nexit %s\n' "$rc" > "$g"; chmod +x "$g"; }
  cond="$(sed -n 's/^ExecCondition=//p' "$pol/dev-streamanator/${unit[$m]}.service.d/50-maintenance-gate.conf" | sed "s#/usr/local/sbin/streamanator-maintenance-gate#$g#")"
  u="q428-$m-$rc-$$"; d="$XDG_RUNTIME_DIR/systemd/transient"
  systemd-run --user --quiet -u "$u" -p Type=oneshot -p "ExecCondition=$cond" -p RemainAfterExit=no /bin/echo RAN > /dev/null 2>&1
  got="$(journalctl --user -u "$u" --no-pager -o cat | grep -oE "^RAN$|Skipped due to 'exec-condition'|Failed with result 'exit-code'" | head -n 1)"
  case "$got" in RAN) got=success ;; Skipped*) got=exec-condition ;; Failed*) got=exit-code ;; esac
  systemctl --user reset-failed "$u" 2>/dev/null
  expect "$m, gate exit $rc" "$want" "$got"
done
echo "== 5. the live host, read-only (real ps, dpkg, systemctl; state in the workdir; the alarm command is a file)"
g="$pol/dev-streamanator/streamanator-maintenance-gate"
for m in reboot upgrade security; do "$g" $m; echo "      exit $?"; done
STREAMANATOR_MG_GATE="$g" AFLDB_OPS_STATE="$work/state" AFLDB_ALARM_CMD="cat > '$work/mail'" bash "$pol/dev-streamanator/streamanator-maintenance-check"; echo "      exit $?"
echo "== TOTAL: $pass passed, $fail failed"
(( fail == 0 ))
